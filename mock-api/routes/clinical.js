// Patient files, virtual NFC card, doctor scans (diagnostic / emergency), patient consent.
// Every doctor read is checked against an approved, unexpired access request whose scope covers the file.
const crypto = require('crypto');
const multer = require('multer');
const { sniff, sendFile, MAX_BYTES } = require('../lib/vault');
const { readReport, validReading, VITALS } = require('../lib/reportReader');

const BODY_PARTS = [
  { id: 'heart', name: 'Heart', category: 'cardiovascular', icon: 'heart', description: 'Cardiac system including chambers, valves, vessels' },
  { id: 'brain', name: 'Brain', category: 'neurological', icon: 'brain', description: 'Brain and brainstem' },
  { id: 'spine', name: 'Spine', category: 'musculoskeletal', icon: 'columns', description: 'Vertebral column and spinal cord' },
  { id: 'chest', name: 'Chest / Lungs', category: 'respiratory', icon: 'lungs', description: 'Thoracic cavity, lungs, pleura' },
  { id: 'abdomen', name: 'Abdomen', category: 'digestive', icon: 'circle', description: 'Abdominal organs and GI tract' },
  { id: 'liver', name: 'Liver', category: 'digestive', icon: 'circle', description: 'Hepatic system' },
  { id: 'kidney', name: 'Kidneys', category: 'renal', icon: 'circle', description: 'Renal system' },
  { id: 'thyroid', name: 'Thyroid', category: 'endocrine', icon: 'circle', description: 'Endocrine gland' },
  { id: 'joints', name: 'Joints / Bones', category: 'musculoskeletal', icon: 'git-branch', description: 'Knee, shoulder, hip and long bones' },
  { id: 'skin', name: 'Skin', category: 'integumentary', icon: 'circle', description: 'Dermatological system' },
  { id: 'blood', name: 'Blood / General', category: 'lymphatic', icon: 'droplet', description: 'Blood work, general health, vaccinations' },
];
const BODY_PART_IDS = new Set(BODY_PARTS.map(b => b.id));

const EMERGENCY_REASONS = [
  { value: 'cardiac_arrest', label: 'Cardiac arrest' },
  { value: 'stroke', label: 'Stroke / TIA' },
  { value: 'trauma', label: 'Major trauma' },
  { value: 'sepsis', label: 'Sepsis / septic shock' },
  { value: 'respiratory_failure', label: 'Respiratory failure' },
  { value: 'anaphylaxis', label: 'Anaphylaxis' },
  { value: 'poisoning', label: 'Poisoning / overdose' },
  { value: 'unconscious_unknown', label: 'Unconscious, unknown cause' },
  { value: 'other_life_threatening', label: 'Other life-threatening emergency' },
];
const EMERGENCY_REASON_IDS = new Set(EMERGENCY_REASONS.map(r => r.value));

const CATEGORIES = new Set(['lab_results', 'imaging', 'prescriptions', 'discharge_summary', 'insurance', 'vaccination', 'other']);
const ALLOWED_MIME = ['application/pdf', 'image/png', 'image/jpeg', 'application/dicom'];

// How long a request waits for consent, and how long approved access lasts
const TIMINGS = {
  diagnostic: { requestTtlMs: 24 * 3600e3, accessTtlMs: 24 * 3600e3 },
  emergency: { requestTtlMs: 2 * 3600e3, accessTtlMs: 4 * 3600e3 },
};

module.exports = function registerClinicalRoutes(app, ctx) {
  const { users, auditLogs, authenticateToken, IS_PROD, vault, newNfcCardId, rateLimit } = ctx;

  const files = [];          // metadata; contents live encrypted in the vault
  const accessRequests = [];
  const scanEvents = [];
  const vitalReadings = [];  // readings the patient confirmed from their reports
  const consentOtps = new Map(); // requestId -> { hash, expiresAt, attempts }

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_BYTES, files: 1, fields: 10, fieldSize: 2000 },
  });

  const requireRole = role => (req, res, next) =>
    req.user.role === role ? next() : res.status(403).json({ success: false, error: `${role[0].toUpperCase() + role.slice(1)} access required` });

  const otpLimiter = rateLimit({ windowMs: 10 * 60e3, max: 5, keyFn: req => `consent:${req.user?.id}:${req.params.id}` });
  const scanLimiter = rateLimit({ windowMs: 60e3, max: 20, keyFn: req => `scan:${req.user?.id}` });

  function audit(req, action, resource, resourceId, details = {}, severity = 'info') {
    auditLogs.push({
      id: `audit_${crypto.randomUUID()}`,
      userId: req.user?.id || 'anonymous',
      userRole: req.user?.role || 'none',
      action, resource, resourceId, details,
      ipAddress: req.ip,
      userAgent: String(req.headers['user-agent'] || '').slice(0, 200),
      severity,
      createdAt: new Date().toISOString(),
    });
  }

  const publicFile = f => ({
    id: f.id, patientId: f.patientId, name: f.name, originalName: f.originalName, type: f.type,
    category: f.category, size: f.size, mimeType: f.mimeType, bodyParts: f.bodyParts,
    description: f.description, source: f.source, uploadedAt: f.uploadedAt, uploadedBy: f.uploadedBy,
    tags: f.bodyParts, isEncrypted: true, status: 'uploaded', url: `/files/${f.id}/download`,
  });

  // Lazily expire requests and grants
  function refresh(r) {
    const now = Date.now();
    if ((r.status === 'pending' || r.status === 'otp_sent') && Date.parse(r.expiresAt) < now) r.status = 'expired';
    if (r.status === 'approved' && r.accessExpiresAt && Date.parse(r.accessExpiresAt) < now) r.status = 'expired';
    return r;
  }

  const inScope = (r, f) => r.purpose === 'emergency' || f.bodyParts.some(b => r.bodyParts.includes(b));

  function activeGrantFor(doctorId, requestId) {
    const r = accessRequests.find(a => a.id === requestId && a.doctorId === doctorId);
    return r && refresh(r).status === 'approved' ? r : null;
  }

  // ---------- shared ----------
  app.get('/body-parts', authenticateToken, (req, res) => res.json({ success: true, data: BODY_PARTS }));
  app.get('/doctor/emergency/reasons', authenticateToken, requireRole('doctor'), (req, res) =>
    res.json({ success: true, data: EMERGENCY_REASONS }));

  // Download: owner patient, or doctor holding an approved grant that covers this file
  app.get('/files/:id/download', authenticateToken, (req, res, next) => {
    try {
      const f = files.find(x => x.id === req.params.id);
      if (!f) return res.status(404).json({ success: false, error: 'File not found' });
      let allowed = req.user.role === 'patient' && f.patientId === req.user.id;
      if (!allowed && req.user.role === 'doctor') {
        const grant = activeGrantFor(req.user.id, String(req.query.requestId || ''));
        allowed = !!grant && grant.patientId === f.patientId && inScope(grant, f);
      }
      if (!allowed) {
        audit(req, 'FILE_ACCESS_DENIED', 'medical_file', f.id, {}, 'warning');
        return res.status(403).json({ success: false, error: 'You do not have access to this file' });
      }
      audit(req, 'FILE_DOWNLOADED', 'medical_file', f.id, { requestId: req.query.requestId || null, patientId: f.patientId, fileName: f.name });
      sendFile(res, vault.read(f.blobId), { mimeType: f.mimeType, filename: f.originalName });
    } catch (e) { next(e); }
  });

  // ---------- patient: files ----------
  app.get('/patient/files', authenticateToken, requireRole('patient'), (req, res) => {
    const q = String(req.query.search || '').toLowerCase().slice(0, 100);
    const category = String(req.query.category || '');
    const bodyPart = String(req.query.bodyPart || '');
    const mine = files
      .filter(f => f.patientId === req.user.id)
      .filter(f => !category || f.category === category)
      .filter(f => !bodyPart || f.bodyParts.includes(bodyPart))
      .filter(f => !q || f.name.toLowerCase().includes(q) || (f.description || '').toLowerCase().includes(q))
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
      .map(publicFile);
    res.json({ success: true, data: { data: mine, total: mine.length, page: 1, limit: mine.length, totalPages: 1 } });
  });

  app.post('/patient/files', authenticateToken, requireRole('patient'), upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ success: false, error: 'No file uploaded' });
    const kind = sniff(req.file.buffer, ALLOWED_MIME);
    if (!kind) return res.status(415).json({ success: false, error: 'Only PDF, PNG, JPEG or DICOM files are accepted' });

    const category = CATEGORIES.has(req.body.category) ? req.body.category : 'other';
    const bodyParts = String(req.body.bodyParts || '').split(',').map(s => s.trim()).filter(b => BODY_PART_IDS.has(b));
    if (bodyParts.length === 0) return res.status(400).json({ success: false, error: 'Select at least one body part for this report' });
    const original = String(req.file.originalname || 'report').replace(/[^\w.\- ]+/g, '_').slice(0, 120);
    const name = String(req.body.name || original).replace(/[<>]/g, '').trim().slice(0, 120) || original;
    const description = String(req.body.description || '').replace(/[<>]/g, '').slice(0, 500);
    const source = req.body.source === 'nfc_tap' ? 'nfc_tap' : 'upload';

    const { blobId, sha256 } = vault.store(req.file.buffer);
    const record = {
      id: `file_${crypto.randomUUID()}`, patientId: req.user.id, name, originalName: original,
      type: kind.type, category, size: req.file.size, mimeType: kind.mime, bodyParts, description, source,
      uploadedAt: new Date().toISOString(), uploadedBy: req.user.id, blobId, sha256,
    };
    files.push(record);
    if (source === 'nfc_tap') {
      const u = users.find(x => x.id === req.user.id);
      if (u) u.nfcLastTappedAt = record.uploadedAt;
    }
    audit(req, 'FILE_UPLOADED', 'medical_file', record.id, { category, bodyParts, source, size: record.size });
    // Suggested readings only: nothing is saved until the patient confirms them
    const { readable, vitals } = readReport(req.file.buffer, kind);
    res.status(201).json({
      success: true,
      data: { ...publicFile(record), analysis: { readable, vitals } },
      message: 'File uploaded and encrypted',
    });
  });

  app.delete('/patient/files/:id', authenticateToken, requireRole('patient'), (req, res) => {
    const i = files.findIndex(f => f.id === req.params.id && f.patientId === req.user.id);
    if (i === -1) return res.status(404).json({ success: false, error: 'File not found' });
    vault.remove(files[i].blobId);
    for (let j = vitalReadings.length - 1; j >= 0; j--) if (vitalReadings[j].fileId === files[i].id) vitalReadings.splice(j, 1);
    audit(req, 'FILE_DELETED', 'medical_file', files[i].id);
    files.splice(i, 1);
    res.json({ success: true, message: 'File deleted' });
  });

  // ---------- vitals read from reports ----------
  const publicReading = r => {
    const f = files.find(x => x.id === r.fileId);
    return {
      id: r.id, type: r.type, value: r.value, value2: r.value2, unit: r.unit,
      measuredAt: r.measuredAt, fileId: r.fileId, fileName: f ? f.name : null,
    };
  };
  const byDate = (a, b) => a.measuredAt.localeCompare(b.measuredAt) || a.createdAt.localeCompare(b.createdAt);

  app.get('/patient/vitals', authenticateToken, requireRole('patient'), (req, res) => {
    const list = vitalReadings.filter(r => r.patientId === req.user.id).sort(byDate).map(publicReading);
    res.json({ success: true, data: list });
  });

  // Save the readings the patient checked for one report (replaces earlier ones from that report)
  app.post('/patient/vitals', authenticateToken, requireRole('patient'), (req, res) => {
    const { fileId, measuredAt, readings } = req.body || {};
    const file = files.find(f => f.id === fileId && f.patientId === req.user.id);
    if (!file) return res.status(404).json({ success: false, error: 'Report not found' });
    if (!Array.isArray(readings) || readings.length > Object.keys(VITALS).length) {
      return res.status(400).json({ success: false, error: 'Invalid readings' });
    }
    const day = typeof measuredAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(measuredAt) ? measuredAt : file.uploadedAt.slice(0, 10);
    const when = new Date(`${day}T12:00:00.000Z`);
    if (Number.isNaN(when.getTime()) || when.getTime() > Date.now() + 36 * 3600e3 || when.getFullYear() < 1900) {
      return res.status(400).json({ success: false, error: 'Report date must be a real date, not in the future' });
    }
    const clean = [];
    const seen = new Set();
    for (const r of readings) {
      const ok = r && typeof r === 'object' ? validReading(r.type, r.value, r.value2) : null;
      if (!ok) {
        const spec = VITALS[r && r.type];
        return res.status(400).json({
          success: false,
          error: spec ? `${spec.label} is outside the range a report could show (${spec.min}–${spec.max} ${spec.unit})` : 'Unknown reading type',
        });
      }
      if (seen.has(ok.type)) return res.status(400).json({ success: false, error: 'Each reading can appear once per report' });
      seen.add(ok.type);
      clean.push(ok);
    }
    for (let j = vitalReadings.length - 1; j >= 0; j--) if (vitalReadings[j].fileId === file.id) vitalReadings.splice(j, 1);
    const now = new Date().toISOString();
    for (const r of clean) {
      vitalReadings.push({ id: `vital_${crypto.randomUUID()}`, patientId: req.user.id, fileId: file.id, ...r, measuredAt: when.toISOString(), createdAt: now });
    }
    audit(req, 'VITALS_SAVED', 'medical_file', file.id, { types: clean.map(r => r.type) });
    const list = vitalReadings.filter(r => r.patientId === req.user.id).sort(byDate).map(publicReading);
    res.json({ success: true, data: list, message: clean.length ? 'Vitals updated' : 'No readings saved' });
  });

  // ---------- patient: virtual NFC card ----------
  const cardView = u => ({
    nfcCardId: u.nfcCardId, isActive: u.nfcActive !== false, lastTappedAt: u.nfcLastTappedAt || null,
    holderName: u.name, createdAt: u.createdAt,
  });

  app.get('/patient/nfc', authenticateToken, requireRole('patient'), (req, res) => {
    const u = users.find(x => x.id === req.user.id);
    if (!u.nfcCardId) u.nfcCardId = newNfcCardId();
    res.json({ success: true, data: cardView(u) });
  });

  for (const [path, active] of [['/patient/nfc/activate', true], ['/patient/nfc/deactivate', false]]) {
    app.post(path, authenticateToken, requireRole('patient'), (req, res) => {
      const u = users.find(x => x.id === req.user.id);
      u.nfcActive = active;
      audit(req, active ? 'NFC_CARD_ACTIVATED' : 'NFC_CARD_DEACTIVATED', 'nfc_card', u.nfcCardId);
      res.json({ success: true, data: cardView(u) });
    });
  }

  app.post('/patient/nfc/regenerate', authenticateToken, requireRole('patient'), (req, res) => {
    const u = users.find(x => x.id === req.user.id);
    const old = u.nfcCardId;
    u.nfcCardId = newNfcCardId();
    u.nfcActive = true;
    audit(req, 'NFC_CARD_REGENERATED', 'nfc_card', u.nfcCardId, { previous: old }, 'warning');
    res.json({ success: true, data: cardView(u), message: 'New card issued; the old card no longer works' });
  });

  // ---------- patient: consent ----------
  app.get('/patient/access-requests', authenticateToken, requireRole('patient'), (req, res) => {
    const list = accessRequests.filter(r => r.patientId === req.user.id).map(refresh)
      .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
    res.json({ success: true, data: list });
  });

  const ownRequest = (req, res) => {
    const r = accessRequests.find(a => a.id === req.params.id && a.patientId === req.user.id);
    if (!r) { res.status(404).json({ success: false, error: 'Request not found' }); return null; }
    return refresh(r);
  };

  app.post('/patient/access-requests/:id/send-otp', authenticateToken, requireRole('patient'), otpLimiter, (req, res) => {
    const r = ownRequest(req, res); if (!r) return;
    if (r.status !== 'pending' && r.status !== 'otp_sent') {
      return res.status(409).json({ success: false, error: `Request is ${r.status}` });
    }
    const code = crypto.randomInt(100000, 1000000).toString();
    consentOtps.set(r.id, { hash: crypto.createHash('sha256').update(code).digest('hex'), expiresAt: Date.now() + 10 * 60e3, attempts: 0 });
    r.status = 'otp_sent';
    r.otpExpiresAt = new Date(Date.now() + 10 * 60e3).toISOString();
    // Delivered by SMS/email in production. Dev only: printed to the API console.
    if (!IS_PROD) console.log(`[dev] Consent OTP for ${r.id}: ${code}`);
    res.json({ success: true, data: { expiresAt: r.otpExpiresAt, ...(IS_PROD ? {} : { devCode: code }) }, message: 'OTP sent to your registered phone/email' });
  });

  app.post('/patient/access-requests/:id/verify-otp', authenticateToken, requireRole('patient'), otpLimiter, (req, res) => {
    const r = ownRequest(req, res); if (!r) return;
    const code = String(req.body.code || '');
    const entry = consentOtps.get(r.id);
    if (r.status !== 'otp_sent' || !entry || entry.expiresAt < Date.now() || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ success: false, error: 'Invalid or expired OTP' });
    }
    entry.attempts++;
    const ok = crypto.timingSafeEqual(Buffer.from(entry.hash, 'hex'), crypto.createHash('sha256').update(code).digest());
    if (!ok) {
      if (entry.attempts >= 3) { consentOtps.delete(r.id); r.status = 'pending'; }
      audit(req, 'CONSENT_OTP_FAILED', 'access_request', r.id, { attempts: entry.attempts }, 'warning');
      return res.status(400).json({ success: false, error: 'Invalid or expired OTP' });
    }
    consentOtps.delete(r.id);
    r.status = 'approved';
    r.respondedAt = new Date().toISOString();
    r.accessExpiresAt = new Date(Date.now() + TIMINGS[r.purpose].accessTtlMs).toISOString();
    r.approvedFiles = ['scope'];
    audit(req, 'CONSENT_GRANTED', 'access_request', r.id, { doctorId: r.doctorId, purpose: r.purpose, bodyParts: r.bodyParts });
    res.json({ success: true, data: r, message: 'Access approved' });
  });

  app.post('/patient/access-requests/:id/respond', authenticateToken, requireRole('patient'), (req, res) => {
    const r = ownRequest(req, res); if (!r) return;
    if (req.body.action !== 'reject') {
      return res.status(400).json({ success: false, error: 'Approval requires OTP verification' });
    }
    if (r.status !== 'pending' && r.status !== 'otp_sent') {
      return res.status(409).json({ success: false, error: `Request is ${r.status}` });
    }
    r.status = 'rejected';
    r.respondedAt = new Date().toISOString();
    r.rejectionReason = String(req.body.rejectionReason || '').replace(/[<>]/g, '').slice(0, 300) || undefined;
    consentOtps.delete(r.id);
    audit(req, 'CONSENT_DENIED', 'access_request', r.id, { doctorId: r.doctorId });
    res.json({ success: true, data: r });
  });

  app.post('/patient/access-requests/:id/revoke', authenticateToken, requireRole('patient'), (req, res) => {
    const r = ownRequest(req, res); if (!r) return;
    if (r.status !== 'approved') return res.status(409).json({ success: false, error: 'Only active access can be revoked' });
    r.status = 'revoked';
    r.revokedAt = new Date().toISOString();
    audit(req, 'CONSENT_REVOKED', 'access_request', r.id, { doctorId: r.doctorId }, 'warning');
    res.json({ success: true, data: r });
  });

  // ---------- doctor ----------
  app.post('/doctor/nfc/scan', authenticateToken, requireRole('doctor'), scanLimiter, (req, res) => {
    const nfcCardId = String(req.body.nfcCardId || '').trim().toUpperCase();
    const purpose = req.body.purpose === 'emergency' ? 'emergency' : 'diagnostic';
    const reason = String(req.body.reason || '').replace(/[<>]/g, '').trim().slice(0, 500);
    const location = String(req.body.location || '').replace(/[<>]/g, '').slice(0, 120) || 'Not specified';

    if (!/^NFC-[A-Z0-9][A-Z0-9-]{6,22}[A-Z0-9]$/.test(nfcCardId)) {
      return res.status(400).json({ success: false, error: 'Invalid NFC card ID' });
    }
    if (reason.length < 10) return res.status(400).json({ success: false, error: 'Give a clinical reason (at least 10 characters)' });

    let bodyParts = [];
    let emergencyReason;
    if (purpose === 'diagnostic') {
      bodyParts = Array.isArray(req.body.bodyParts) ? [...new Set(req.body.bodyParts.filter(b => BODY_PART_IDS.has(b)))] : [];
      if (bodyParts.length === 0) return res.status(400).json({ success: false, error: 'Select the body parts you need data for' });
    } else {
      emergencyReason = req.body.emergencyReason;
      if (!EMERGENCY_REASON_IDS.has(emergencyReason)) return res.status(400).json({ success: false, error: 'Select an emergency reason' });
      bodyParts = ['full_body'];
    }

    const patient = users.find(u => u.role === 'patient' && u.nfcCardId === nfcCardId);
    if (!patient) {
      audit(req, 'NFC_SCAN_UNKNOWN_CARD', 'nfc_card', nfcCardId, {}, 'warning');
      return res.status(404).json({ success: false, error: 'No patient found for this card' });
    }
    if (patient.nfcActive === false) {
      audit(req, 'NFC_SCAN_INACTIVE_CARD', 'nfc_card', nfcCardId, {}, 'warning');
      return res.status(403).json({ success: false, error: 'This card has been deactivated by the patient' });
    }
    const open = accessRequests.filter(r => r.doctorId === req.user.id && r.patientId === patient.id && ['pending', 'otp_sent'].includes(refresh(r).status));
    if (open.length >= 3) return res.status(429).json({ success: false, error: 'You already have pending requests for this patient' });

    const now = Date.now();
    const accessRequest = {
      id: `req_${crypto.randomUUID()}`,
      patientId: patient.id, patientName: patient.name,
      doctorId: req.user.id, doctorName: req.user.name || 'Doctor',
      doctorSpecialization: 'General Medicine', hospital: 'Not specified',
      purpose, bodyParts, reason, emergencyReason,
      requestedFiles: purpose === 'emergency' ? ['all'] : bodyParts,
      status: 'pending',
      requestedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + TIMINGS[purpose].requestTtlMs).toISOString(),
    };
    accessRequests.push(accessRequest);

    const scanEvent = {
      id: `scan_${crypto.randomUUID()}`, nfcCardId, scannedBy: req.user.id, patientName: patient.name, purpose,
      scannedAt: accessRequest.requestedAt, location,
      deviceInfo: String(req.headers['user-agent'] || '').slice(0, 200), accessRequestId: accessRequest.id,
    };
    scanEvents.push(scanEvent);
    audit(req, purpose === 'emergency' ? 'EMERGENCY_ACCESS_REQUESTED' : 'DIAGNOSTIC_ACCESS_REQUESTED', 'access_request',
      accessRequest.id, { patientId: patient.id, bodyParts, emergencyReason }, purpose === 'emergency' ? 'critical' : 'info');

    res.status(201).json({
      success: true,
      data: { accessRequest, scanEvent, patient: { id: patient.id, name: patient.name } },
      message: 'Request sent. The patient must approve it before you can see any data.',
    });
  });

  app.get('/doctor/nfc/history', authenticateToken, requireRole('doctor'), (req, res) => {
    res.json({ success: true, data: scanEvents.filter(s => s.scannedBy === req.user.id).sort((a, b) => b.scannedAt.localeCompare(a.scannedAt)) });
  });

  app.get('/doctor/access-requests', authenticateToken, requireRole('doctor'), (req, res) => {
    const purpose = req.query.purpose;
    const status = req.query.status;
    const list = accessRequests
      .filter(r => r.doctorId === req.user.id)
      .map(refresh)
      .filter(r => !purpose || r.purpose === purpose)
      .filter(r => !status || r.status === status)
      .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
    res.json({ success: true, data: list });
  });

  app.get('/doctor/access-requests/:id/files', authenticateToken, requireRole('doctor'), (req, res) => {
    const grant = activeGrantFor(req.user.id, req.params.id);
    if (!grant) return res.status(403).json({ success: false, error: 'No active patient consent for this request' });
    const list = files.filter(f => f.patientId === grant.patientId && inScope(grant, f)).map(publicFile);
    audit(req, 'FILES_LISTED', 'access_request', grant.id, { count: list.length, patientId: grant.patientId });
    res.json({ success: true, data: list });
  });

  // Readings from the reports this consent covers
  app.get('/doctor/access-requests/:id/vitals', authenticateToken, requireRole('doctor'), (req, res) => {
    const grant = activeGrantFor(req.user.id, req.params.id);
    if (!grant) return res.status(403).json({ success: false, error: 'No active patient consent for this request' });
    const allowed = new Set(files.filter(f => f.patientId === grant.patientId && inScope(grant, f)).map(f => f.id));
    const list = vitalReadings.filter(r => r.patientId === grant.patientId && allowed.has(r.fileId)).sort(byDate).map(publicReading);
    audit(req, 'VITALS_VIEWED', 'access_request', grant.id, { count: list.length, patientId: grant.patientId });
    res.json({ success: true, data: list });
  });

  // Report grouped by body part: scoped for diagnostic, full body for emergency
  app.get('/doctor/access-requests/:id/report', authenticateToken, requireRole('doctor'), (req, res) => {
    const grant = activeGrantFor(req.user.id, req.params.id);
    if (!grant) return res.status(403).json({ success: false, error: 'No active patient consent for this request' });
    const patientFiles = files.filter(f => f.patientId === grant.patientId && inScope(grant, f));
    const parts = grant.purpose === 'emergency' ? BODY_PARTS : BODY_PARTS.filter(b => grant.bodyParts.includes(b.id));
    const sections = parts.map(bp => ({
      bodyPart: bp,
      files: patientFiles.filter(f => f.bodyParts.includes(bp.id)).map(publicFile),
    }));
    audit(req, grant.purpose === 'emergency' ? 'FULL_BODY_REPORT_VIEWED' : 'DIAGNOSTIC_REPORT_VIEWED', 'access_request', grant.id,
      { patientId: grant.patientId }, grant.purpose === 'emergency' ? 'critical' : 'info');
    res.json({
      success: true,
      data: {
        requestId: grant.id, purpose: grant.purpose, patientName: grant.patientName,
        accessExpiresAt: grant.accessExpiresAt, generatedAt: new Date().toISOString(),
        totalFiles: patientFiles.length, sections,
      },
    });
  });

  app.post('/doctor/access-requests/:id/revoke', authenticateToken, requireRole('doctor'), (req, res) => {
    const r = accessRequests.find(a => a.id === req.params.id && a.doctorId === req.user.id);
    if (!r) return res.status(404).json({ success: false, error: 'Request not found' });
    if (!['pending', 'otp_sent', 'approved'].includes(refresh(r).status)) {
      return res.status(409).json({ success: false, error: `Request is ${r.status}` });
    }
    r.status = 'revoked';
    r.revokedAt = new Date().toISOString();
    audit(req, 'ACCESS_RELINQUISHED', 'access_request', r.id);
    res.json({ success: true, data: r });
  });

  // Patient-facing log of what doctors did with their record (requests, report views, downloads)
  const ACCESS_LOG_LABELS = {
    DIAGNOSTIC_ACCESS_REQUESTED: 'Requested diagnostic access',
    EMERGENCY_ACCESS_REQUESTED: 'Requested emergency access',
    DIAGNOSTIC_REPORT_VIEWED: 'Viewed your diagnostic report',
    FULL_BODY_REPORT_VIEWED: 'Viewed your full-body report',
    FILES_LISTED: 'Viewed your file list',
    FILE_DOWNLOADED: 'Downloaded a file',
    VITALS_VIEWED: 'Viewed your vitals',
  };
  app.get('/patient/access-log', authenticateToken, requireRole('patient'), (req, res) => {
    const data = auditLogs
      .filter(l => l.userRole === 'doctor' && l.details?.patientId === req.user.id && ACCESS_LOG_LABELS[l.action])
      .map(l => {
        const doc = users.find(u => u.id === l.userId);
        return {
          id: l.id,
          at: l.createdAt || l.timestamp,
          doctorName: doc?.name || 'Former doctor account',
          hospital: doc?.hospital || null,
          action: l.action,
          label: ACCESS_LOG_LABELS[l.action],
          fileName: l.details.fileName || null,
          critical: l.severity === 'critical',
        };
      })
      .sort((a, b) => String(b.at).localeCompare(String(a.at)))
      .slice(0, 200);
    res.json({ success: true, data });
  });

  // For admin stats
  return {
    stats: () => ({
      totalFiles: files.length,
      totalAccessRequests: accessRequests.length,
      activeEmergencyAccess: accessRequests.filter(r => r.purpose === 'emergency' && refresh(r).status === 'approved').length,
      scansLast24h: scanEvents.filter(s => Date.now() - Date.parse(s.scannedAt) < 24 * 3600e3).length,
    }),
  };
};
