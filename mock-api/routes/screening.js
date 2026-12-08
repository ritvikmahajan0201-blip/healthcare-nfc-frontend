// Patient screening (self-registration with verification) and admin review.
// What is verified here, for real:
//   - email and phone ownership via one-time codes
//   - government ID number structure (Aadhaar Verhoeff checksum, PAN / passport / DL formats)
//   - duplicate identity (same ID number already registered or pending)
//   - uploaded ID document and selfie are real PDF/PNG/JPEG files (magic bytes), stored encrypted
//   - an admin must open both documents before approving
// Not done here (needs a licensed provider): UIDAI/DigiLocker e-KYC and automated face match.
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const { sniff, sendFile, MAX_BYTES } = require('../lib/vault');

// ---------- ID number validation ----------
const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5], [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7], [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3], [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4], [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7], [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];
function verhoeffValid(num) {
  let c = 0;
  const digits = num.split('').reverse().map(Number);
  for (let i = 0; i < digits.length; i++) c = VERHOEFF_D[c][VERHOEFF_P[i % 8][digits[i]]];
  return c === 0;
}

const ID_RULES = {
  aadhaar: {
    normalize: s => s.replace(/[\s-]/g, ''),
    validate: n => /^[2-9]\d{11}$/.test(n) && verhoeffValid(n),
    message: 'Invalid Aadhaar number (12 digits, checksum must match)',
  },
  national_id: { // PAN
    normalize: s => s.replace(/\s/g, '').toUpperCase(),
    validate: n => /^[A-Z]{3}[PCHFATBLJG][A-Z]\d{4}[A-Z]$/.test(n),
    message: 'Invalid PAN (format ABCPE1234F)',
  },
  passport: {
    normalize: s => s.replace(/\s/g, '').toUpperCase(),
    validate: n => /^[A-PR-WY][1-9]\d{5}[1-9]$/.test(n),
    message: 'Invalid Indian passport number (e.g. A1234567)',
  },
  drivers_license: {
    normalize: s => s.replace(/[\s-]/g, '').toUpperCase(),
    validate: n => /^[A-Z]{2}\d{2}(19|20)\d{2}\d{7}$/.test(n),
    message: 'Invalid driving licence number (e.g. MH1420110012345)',
  },
};

const maskId = n => n.length <= 4 ? '****' : `${'*'.repeat(n.length - 4)}${n.slice(-4)}`;

module.exports = function registerScreeningRoutes(app, ctx) {
  const { users, auditLogs, authenticateToken, requireAdmin, IS_PROD, vault, rateLimit, newNfcCardId, EMAIL_RE, JWT_SECRET } = ctx;
  // Prototype switch: auto-approve sign-ups; never honoured in production
  const DEMO_AUTO_APPROVE = process.env.DEMO_AUTO_APPROVE === 'true' && !IS_PROD;

  const captchas = new Map();      // id -> { answer, expiresAt }
  const verifications = new Map(); // id -> { channel, target, hash, expiresAt, attempts, verified, used }
  const screeningRequests = [];
  const pendingPasswordHashes = new Map();
  const ID_HASH_KEY = crypto.createHmac('sha256', JWT_SECRET).update('id-number-hash').digest();
  const idHash = (type, n) => crypto.createHmac('sha256', ID_HASH_KEY).update(`${type}:${n}`).digest('hex');

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 2, fields: 20, fieldSize: 2000 } });
  const codeLimiter = rateLimit({ windowMs: 15 * 60e3, max: 5, keyFn: req => `scode:${req.ip}:${String(req.body?.target || '').toLowerCase()}` });
  const verifyLimiter = rateLimit({ windowMs: 15 * 60e3, max: 15, keyFn: req => `sverify:${req.ip}` });
  const submitLimiter = rateLimit({ windowMs: 60 * 60e3, max: 5, keyFn: req => `ssubmit:${req.ip}` });

  function audit(req, action, resourceId, details = {}, severity = 'info', actor) {
    auditLogs.push({
      id: `audit_${crypto.randomUUID()}`, userId: actor?.id || req.user?.id || 'anonymous',
      userRole: actor?.role || req.user?.role || 'applicant', action, resource: 'screening_request', resourceId,
      details, ipAddress: req.ip, userAgent: String(req.headers['user-agent'] || '').slice(0, 200), severity,
      createdAt: new Date().toISOString(),
    });
  }

  const normalizePhone = p => String(p || '').replace(/[\s()-]/g, '');
  const PHONE_RE = /^\+?[1-9]\d{9,14}$/;

  // ---------- CAPTCHA ----------
  app.get('/auth/captcha', (req, res) => {
    const a = crypto.randomInt(2, 13), b = crypto.randomInt(2, 13);
    const id = `captcha_${crypto.randomUUID()}`;
    const expiresAt = Date.now() + 5 * 60e3;
    captchas.set(id, { answer: String(a + b), expiresAt });
    for (const [k, v] of captchas) if (v.expiresAt < Date.now()) captchas.delete(k);
    res.json({ success: true, data: { id, type: 'math', challenge: `${a} + ${b} = ?`, expiresAt: new Date(expiresAt).toISOString() } });
  });

  // ---------- email / phone ownership ----------
  app.post('/auth/screening/send-code', codeLimiter, (req, res) => {
    const channel = req.body.channel === 'phone' ? 'phone' : 'email';
    const target = channel === 'email' ? String(req.body.target || '').trim().toLowerCase() : normalizePhone(req.body.target);
    if (channel === 'email' ? !EMAIL_RE.test(target) : !PHONE_RE.test(target)) {
      return res.status(400).json({ success: false, error: channel === 'email' ? 'Enter a valid email' : 'Enter a valid phone number with country code' });
    }
    const code = crypto.randomInt(100000, 1000000).toString();
    const id = `ver_${crypto.randomUUID()}`;
    verifications.set(id, {
      channel, target, hash: crypto.createHash('sha256').update(code).digest('hex'),
      expiresAt: Date.now() + 10 * 60e3, attempts: 0, verified: false, used: false,
    });
    for (const [k, v] of verifications) if (v.expiresAt < Date.now() - 60 * 60e3) verifications.delete(k);
    // Production: deliver via email/SMS provider. Development: printed to the API console only.
    if (!IS_PROD) console.log(`[dev] ${channel} verification code for ${target}: ${code}`);
    res.json({ success: true, data: { verificationId: id, expiresAt: new Date(Date.now() + 10 * 60e3).toISOString(), ...(IS_PROD ? {} : { devCode: code }) }, message: `Code sent to your ${channel}` });
  });

  app.post('/auth/screening/verify-code', verifyLimiter, (req, res) => {
    const v = verifications.get(String(req.body.verificationId || ''));
    const code = String(req.body.code || '');
    if (!v || v.used || v.expiresAt < Date.now() || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ success: false, error: 'Invalid or expired code' });
    }
    if (v.verified) return res.json({ success: true, data: { verified: true } });
    v.attempts++;
    const ok = crypto.timingSafeEqual(Buffer.from(v.hash, 'hex'), crypto.createHash('sha256').update(code).digest());
    if (!ok) {
      if (v.attempts >= 5) verifications.delete(String(req.body.verificationId));
      return res.status(400).json({ success: false, error: 'Invalid or expired code' });
    }
    v.verified = true;
    v.expiresAt = Date.now() + 30 * 60e3; // proof valid for 30 min to finish the form
    res.json({ success: true, data: { verified: true } });
  });

  // ---------- submission ----------
  app.post('/auth/screening/submit', submitLimiter,
    upload.fields([{ name: 'idDocument', maxCount: 1 }, { name: 'selfie', maxCount: 1 }]),
    async (req, res, next) => {
      try {
        const b = req.body;
        const fail = (status, error) => res.status(status).json({ success: false, error });

        // CAPTCHA (single use)
        const cap = captchas.get(String(b.captchaId || ''));
        captchas.delete(String(b.captchaId || ''));
        if (!cap || cap.expiresAt < Date.now() || cap.answer !== String(b.captchaAnswer || '').trim()) {
          return fail(400, 'CAPTCHA incorrect or expired. Please solve a new one.');
        }

        const name = String(b.name || '').trim();
        const email = String(b.email || '').trim().toLowerCase();
        const phone = normalizePhone(b.phone);
        const password = String(b.password || '');
        if (name.length < 2 || name.length > 100 || /[<>]/.test(name)) return fail(400, 'Enter your full name');
        if (!EMAIL_RE.test(email)) return fail(400, 'Enter a valid email');
        if (!PHONE_RE.test(phone)) return fail(400, 'Enter a valid phone number with country code');
        if (password.length < 10 || password.length > 128 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
          return fail(400, 'Password must be 10+ characters with upper, lower case and a number');
        }

        // Date of birth: real date, 18+
        const dob = new Date(String(b.dateOfBirth || ''));
        if (Number.isNaN(dob.getTime())) return fail(400, 'Enter a valid date of birth');
        const age = (Date.now() - dob.getTime()) / (365.25 * 24 * 3600e3);
        if (age < 18 || age > 120) return fail(400, 'You must be at least 18 years old to register');

        // Email and phone ownership must have been proven with codes, for these exact values
        const ev = verifications.get(String(b.emailVerificationId || ''));
        const pv = verifications.get(String(b.phoneVerificationId || ''));
        const proofOk = (v, ch, target) => v && v.verified && !v.used && v.channel === ch && v.target === target && v.expiresAt > Date.now();
        if (!proofOk(ev, 'email', email)) return fail(400, 'Verify your email address first');
        if (!proofOk(pv, 'phone', phone)) return fail(400, 'Verify your phone number first');

        // Government ID
        const idType = String(b.idType || '');
        const rule = ID_RULES[idType];
        if (!rule) return fail(400, 'Choose an ID type');
        const idNumber = rule.normalize(String(b.idNumber || ''));
        if (!rule.validate(idNumber)) return fail(400, rule.message);
        const idNumberHash = idHash(idType, idNumber);

        // Duplicates: same email or same identity already registered or pending
        if (users.some(u => u.email === email)) return fail(409, 'Email already registered');
        const dup = screeningRequests.find(s => s.idNumberHash === idNumberHash && !['rejected'].includes(s.status));
        if (dup) {
          audit(req, 'SCREENING_DUPLICATE_ID', dup.id, { email }, 'critical');
          return fail(409, 'This ID is already registered or pending review');
        }

        // Documents: real files, identified by content
        const idFile = req.files?.idDocument?.[0];
        const selfieFile = req.files?.selfie?.[0];
        if (!idFile) return fail(400, 'Upload a photo or PDF of your ID');
        if (!selfieFile) return fail(400, 'Upload a selfie');
        const idKind = sniff(idFile.buffer, ['application/pdf', 'image/png', 'image/jpeg']);
        const selfieKind = sniff(selfieFile.buffer, ['image/png', 'image/jpeg']);
        if (!idKind) return fail(415, 'ID document must be a PDF, PNG or JPEG file');
        if (!selfieKind) return fail(415, 'Selfie must be a PNG or JPEG photo');
        if (selfieFile.size < 10 * 1024) return fail(400, 'Selfie image is too small to verify');

        // Risk signals for the reviewer
        const signals = [];
        const domain = email.split('@')[1];
        if (['tempmail.com', '10minutemail.com', 'guerrillamail.com', 'mailinator.com', 'yopmail.com'].includes(domain)) signals.push('Disposable email domain');
        if (screeningRequests.filter(s => s.ipAddress === req.ip && Date.now() - Date.parse(s.submittedAt) < 24 * 3600e3).length >= 3) signals.push('Several applications from the same network today');
        if (screeningRequests.some(s => s.phone === phone)) signals.push('Phone number used in another application');
        const riskScore = Math.min(100, signals.length * 30);

        const idDoc = vault.store(idFile.buffer);
        const selfie = vault.store(selfieFile.buffer);
        ev.used = true;
        pv.used = true;

        const request = {
          id: `screen_${crypto.randomUUID()}`, userId: `usr_${crypto.randomUUID()}`,
          name, email, phone, dateOfBirth: dob.toISOString().slice(0, 10),
          governmentId: { type: idType, number: maskId(idNumber), verified: true, checks: ['format', idType === 'aadhaar' ? 'verhoeff_checksum' : null, 'duplicate_check'].filter(Boolean) },
          idNumberHash,
          documents: {
            idDocument: { blobId: idDoc.blobId, mimeType: idKind.mime, size: idFile.size, sha256: idDoc.sha256 },
            selfie: { blobId: selfie.blobId, mimeType: selfieKind.mime, size: selfieFile.size, sha256: selfie.sha256 },
          },
          documentsViewedBy: {},
          emailVerified: true, phoneVerified: true, captchaPassed: true,
          livenessCheck: { passed: false, method: 'manual_review', checkedAt: null },
          riskSignals: signals, riskScore,
          status: riskScore >= 60 ? 'flagged_suspicious' : 'pending',
          submittedAt: new Date().toISOString(), ipAddress: req.ip,
        };
        screeningRequests.push(request);
        pendingPasswordHashes.set(request.id, await bcrypt.hash(password, 12));
        audit(req, 'SCREENING_SUBMITTED', request.id, { email, riskScore, signals }, riskScore >= 60 ? 'warning' : 'info');

        // Prototype only: DEMO_AUTO_APPROVE=true skips admin review so new patients can sign in at once
        if (DEMO_AUTO_APPROVE && !users.some(u => u.email === email)) {
          users.push({
            id: request.userId, name, email, password: pendingPasswordHashes.get(request.id), phone, role: 'patient',
            nfcCardId: newNfcCardId(), avatar: null, verifiedIdentity: true,
            createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
          });
          pendingPasswordHashes.delete(request.id);
          request.status = 'approved';
          request.reviewNotes = 'Auto-approved (demo mode)';
          request.reviewedAt = new Date().toISOString();
          return res.status(201).json({
            success: true,
            data: { screeningId: request.id, status: request.status, message: 'Account approved (demo mode). You can sign in now.' },
          });
        }

        res.status(201).json({
          success: true,
          data: { screeningId: request.id, status: request.status, message: 'Application submitted. An administrator will verify your documents.' },
        });
      } catch (e) { next(e); }
    });

  // ---------- admin review ----------
  const adminView = s => {
    const { idNumberHash: _h, documents, ipAddress: _ip, ...rest } = s;
    return {
      ...rest,
      documents: Object.fromEntries(Object.entries(documents).map(([k, d]) => [k, { mimeType: d.mimeType, size: d.size, sha256: d.sha256 }])),
    };
  };

  app.get('/admin/screening', authenticateToken, requireAdmin, (req, res) => {
    const status = req.query.status;
    const list = screeningRequests.filter(s => !status || s.status === status)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)).map(adminView);
    res.json({ success: true, data: { data: list, total: list.length, page: 1, limit: list.length, totalPages: 1 } });
  });

  app.get('/admin/screening/:id', authenticateToken, requireAdmin, (req, res) => {
    const s = screeningRequests.find(x => x.id === req.params.id);
    if (!s) return res.status(404).json({ success: false, error: 'Screening request not found' });
    res.json({ success: true, data: adminView(s) });
  });

  app.get('/admin/screening/:id/documents/:kind', authenticateToken, requireAdmin, (req, res, next) => {
    try {
      const s = screeningRequests.find(x => x.id === req.params.id);
      const doc = s?.documents?.[req.params.kind];
      if (!doc) return res.status(404).json({ success: false, error: 'Document not found' });
      s.documentsViewedBy[req.user.id] = { ...(s.documentsViewedBy[req.user.id] || {}), [req.params.kind]: new Date().toISOString() };
      audit(req, 'SCREENING_DOCUMENT_VIEWED', s.id, { kind: req.params.kind });
      sendFile(res, vault.read(doc.blobId), { mimeType: doc.mimeType, filename: `${req.params.kind}.${doc.mimeType.split('/')[1]}` });
    } catch (e) { next(e); }
  });

  app.post('/admin/screening/:id/review', authenticateToken, requireAdmin, (req, res) => {
    const { action } = req.body;
    const notes = String(req.body.notes || '').replace(/[<>]/g, '').slice(0, 1000) || undefined;
    const rejectionReason = String(req.body.rejectionReason || '').replace(/[<>]/g, '').slice(0, 1000) || undefined;
    const s = screeningRequests.find(x => x.id === req.params.id);
    if (!s) return res.status(404).json({ success: false, error: 'Screening request not found' });
    if (!['approve', 'reject', 'request_info'].includes(action)) return res.status(400).json({ success: false, error: 'Invalid action' });
    if (['approved', 'rejected'].includes(s.status)) return res.status(409).json({ success: false, error: 'Request already processed' });

    if (action === 'approve') {
      // Four-eyes on documents: the approving admin must have opened both the ID and the selfie
      const viewed = s.documentsViewedBy[req.user.id] || {};
      if (!viewed.idDocument || !viewed.selfie) {
        return res.status(400).json({ success: false, error: 'Open and check both the ID document and the selfie before approving' });
      }
      if (req.body.identityConfirmed !== true) {
        return res.status(400).json({ success: false, error: 'Confirm that the selfie matches the ID photo' });
      }
      const hashed = pendingPasswordHashes.get(s.id);
      if (!hashed) return res.status(409).json({ success: false, error: 'Registration data expired; ask the user to re-apply' });
      if (users.some(u => u.email === s.email)) return res.status(409).json({ success: false, error: 'Email already registered' });
      users.push({
        id: s.userId, name: s.name, email: s.email, password: hashed, phone: s.phone, role: 'patient',
        nfcCardId: newNfcCardId(), avatar: null, verifiedIdentity: true,
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      });
      pendingPasswordHashes.delete(s.id);
      s.status = 'approved';
      s.livenessCheck = { passed: true, method: 'manual_review', checkedAt: new Date().toISOString(), checkedBy: req.user.id };
      s.reviewNotes = notes;
    } else if (action === 'reject') {
      if (!rejectionReason) return res.status(400).json({ success: false, error: 'Give a rejection reason' });
      pendingPasswordHashes.delete(s.id);
      s.status = 'rejected';
      s.rejectionReason = rejectionReason;
    } else {
      if (!notes) return res.status(400).json({ success: false, error: 'Say what information is needed' });
      s.status = 'requires_additional_info';
      s.reviewNotes = notes;
    }
    s.reviewedAt = new Date().toISOString();
    s.reviewedBy = req.user.id;
    audit(req, `SCREENING_${action.toUpperCase()}`, s.id, { email: s.email }, action === 'approve' ? 'info' : 'warning');
    res.json({ success: true, data: adminView(s), message: 'Review saved' });
  });

  return {
    stats: () => ({ pendingScreening: screeningRequests.filter(s => ['pending', 'under_review', 'flagged_suspicious'].includes(s.status)).length }),
  };
};
