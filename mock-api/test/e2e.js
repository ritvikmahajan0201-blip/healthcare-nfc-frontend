// End-to-end test of the mock API: spawns the server, drives every new flow, prints PASS/FAIL.
const path = require('path');
const { spawn } = require('child_process');

const API_DIR = process.argv[2] || path.join(__dirname, '..');
const totp = require(path.join(API_DIR, 'lib', 'totp.js'));
const PORT = 3097;
const B = `http://localhost:${PORT}`;
let log = '';
let failures = 0;

const srv = spawn(process.execPath, ['server.js'], {
  cwd: API_DIR,
  env: { ...process.env, PORT: String(PORT), ADMIN_EMAIL: 'admin@test.local', ADMIN_PASSWORD: 'AdminPassword123!', NODE_ENV: 'development', ALLOW_DIRECT_PATIENT_SIGNUP: 'true' },
});
srv.stdout.on('data', d => { log += d; });
srv.stderr.on('data', d => { log += d; });

const check = (name, cond, extra = '') => {
  if (!cond) failures++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra && !cond ? '  -> ' + extra : ''}`);
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const codeFromLog = re => { const m = [...log.matchAll(new RegExp(re.source, "g"))]; return m.length ? m[m.length - 1][1] : null; };

async function call(method, url, { token, body, form, cookie } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(B + url, { method, headers, body: payload });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
  return { status: res.status, data, headers: res.headers };
}

const pdf = () => Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
const png = () => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200)]);
const jpeg = (size = 20000) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(size)]);
const blob = (buf, type) => new Blob([buf], { type });

async function uploadFile(token, buf, name, bodyParts, type = 'application/pdf', extra = {}) {
  const f = new FormData();
  f.append('file', blob(buf, type), name);
  f.append('bodyParts', bodyParts);
  f.append('category', 'lab_results');
  for (const [k, v] of Object.entries(extra)) f.append(k, v);
  return call('POST', '/patient/files', { token, form: f });
}

async function mfaLogin(email, password, role, secretHolder) {
  const r = await call('POST', '/auth/login', { body: { email, password, role } });
  if (r.data.data?.mfaSetupRequired) {
    const setup = await call('POST', '/auth/mfa/setup', { body: { mfaToken: r.data.data.mfaToken } });
    secretHolder.secret = setup.data.data.secret;
    secretHolder.step = totp.currentStep();
    const code = totp.hotp(secretHolder.secret, secretHolder.step);
    const en = await call('POST', '/auth/mfa/enable', { body: { mfaToken: r.data.data.mfaToken, code } });
    secretHolder.backup = en.data.data.backupCodes;
    return { first: r, setup, enable: en, token: en.data.data.token };
  }
  return { first: r };
}

(async () => {
  for (let i = 0; i < 40 && !log.includes('API running on'); i++) await sleep(250);

  // ---------- registration ----------
  await call('POST', '/auth/register', { body: { name: 'Pat Patient', email: 'pat@test.local', password: 'PatientPass1', role: 'patient' } });
  const noLicence = await call('POST', '/auth/register', { body: { name: 'Dr Doc', email: 'doc@test.local', password: 'DoctorPass1', role: 'doctor' } });
  check('doctor sign-up needs a licence number', noLicence.status === 400);
  const docReg = await call('POST', '/auth/register', { body: { name: 'Dr Doc', email: 'doc@test.local', password: 'DoctorPass1', role: 'doctor', licenseNumber: 'MCI-12345', hospital: 'City Hospital' } });
  check('doctor sign-up returns no session (pending verification)', docReg.status === 201 && docReg.data.data?.pendingVerification === true && !docReg.data.data?.token);
  check('unverified doctor cannot sign in', (await call('POST', '/auth/login', { body: { email: 'doc@test.local', password: 'DoctorPass1', role: 'doctor' } })).status === 403);

  // admin with MFA
  const adminSecret = {};
  const a1 = await mfaLogin('admin@test.local', 'AdminPassword123!', 'admin', adminSecret);
  const A = a1.token;
  check('admin login requires MFA setup', a1.first.data.data?.mfaSetupRequired === true && !!A);
  const st = await call('GET', '/admin/stats', { token: A });
  check('stats count pending doctors', st.data.data?.pendingDoctors === 1);
  const docUser = (await call('GET', '/admin/users?role=doctor', { token: A })).data.data.data.find(u => u.email === 'doc@test.local');
  check('admin sees licence number', docUser?.licenseNumber === 'MCI-12345' && docUser?.status === 'pending_verification');
  await call('PUT', `/admin/users/${docUser.id}`, { token: A, body: { status: 'active' } });
  const pat = await call('POST', '/auth/login', { body: { email: 'pat@test.local', password: 'PatientPass1', role: 'patient' } });
  const P = pat.data.data.token;
  check('patient logs in without MFA', !!P);
  check('wrong role tab rejected', (await call('POST', '/auth/login', { body: { email: 'pat@test.local', password: 'PatientPass1', role: 'doctor' } })).status === 401);

  // ---------- MFA ----------
  const docSecret = {};
  const d1 = await mfaLogin('doc@test.local', 'DoctorPass1', 'doctor', docSecret);
  check('doctor password alone gives no session (setup required)', d1.first.data.data?.mfaSetupRequired === true && !d1.first.data.data?.token);
  check('MFA setup returns otpauth URI', /^otpauth:\/\/totp\//.test(d1.setup.data.data?.otpauthUrl || ''));
  check('MFA enable returns session + 8 backup codes', !!d1.token && docSecret.backup?.length === 8);
  check('user JSON never contains MFA secret', !JSON.stringify(d1.enable.data).includes(docSecret.secret));
  check('pending-MFA token cannot be used as access token', (await call('GET', '/auth/me', { token: d1.first.data.data.mfaToken })).status === 401);

  const d2 = await call('POST', '/auth/login', { body: { email: 'doc@test.local', password: 'DoctorPass1', role: 'doctor' } });
  check('second login asks for code', d2.data.data?.mfaRequired === true);
  const resetup = await call('POST', '/auth/mfa/setup', { body: { mfaToken: d2.data.data.mfaToken } });
  check('password-only cannot re-enrol existing MFA', resetup.status === 401);
  const sameCode = totp.hotp(docSecret.secret, docSecret.step); // exact code used at enrolment
  const replay = await call('POST', '/auth/mfa/verify', { body: { mfaToken: d2.data.data.mfaToken, code: sameCode } });
  check('TOTP code replay rejected', replay.status === 400);
  const viaBackup = await call('POST', '/auth/mfa/verify', { body: { mfaToken: d2.data.data.mfaToken, code: docSecret.backup[0] } });
  const D = viaBackup.data.data?.token;
  check('backup code logs in', !!D);
  const d3 = await call('POST', '/auth/login', { body: { email: 'doc@test.local', password: 'DoctorPass1', role: 'doctor' } });
  check('backup code is single-use', (await call('POST', '/auth/mfa/verify', { body: { mfaToken: d3.data.data.mfaToken, code: docSecret.backup[0] } })).status === 400);
  let burned = 0;
  for (let i = 0; i < 5; i++) burned = (await call('POST', '/auth/mfa/verify', { body: { mfaToken: d3.data.data.mfaToken, code: '000000' } })).status;
  check('5 wrong codes burn the pending login', burned === 401);
  check('doctor cannot disable MFA', (await call('POST', '/auth/mfa/disable', { token: D, body: { code: '123456' } })).status === 403);

  // ---------- uploads ----------
  const heart = await uploadFile(P, pdf(), 'echo.pdf', 'heart');
  const knee = await uploadFile(P, png(), 'knee.png', 'joints', 'image/png', { source: 'nfc_tap' });
  check('PDF upload stored', heart.status === 201 && heart.data.data.mimeType === 'application/pdf');
  check('virtual-card tap upload tagged', knee.status === 201 && knee.data.data.source === 'nfc_tap');
  check('fake PDF (text) rejected by content sniffing', (await uploadFile(P, Buffer.from('not really a pdf'), 'x.pdf', 'heart')).status === 415);
  check('upload without body part rejected', (await uploadFile(P, pdf(), 'x.pdf', '')).status === 400);
  check('11 MB upload rejected', (await uploadFile(P, Buffer.concat([pdf(), Buffer.alloc(11 * 1024 * 1024)]), 'big.pdf', 'heart')).status === 413);
  const own = await call('GET', `/files/${heart.data.data.id}/download`, { token: P });
  check('patient downloads own file (decrypted intact)', own.status === 200 && Buffer.compare(own.data, pdf()) === 0);
  check('download forced as attachment', /attachment/.test(own.headers.get('content-disposition') || ''));

  // ---------- diagnostic consent ----------
  const card = (await call('GET', '/patient/nfc', { token: P })).data.data;
  const scan = await call('POST', '/doctor/nfc/scan', { token: D, body: { nfcCardId: card.nfcCardId, purpose: 'diagnostic', bodyParts: ['heart'], reason: 'Chest pain follow-up review' } });
  const reqId = scan.data.data?.accessRequest?.id;
  check('diagnostic scan creates pending request', scan.status === 201 && scan.data.data.accessRequest.status === 'pending');
  check('no data before patient consent', (await call('GET', `/doctor/access-requests/${reqId}/files`, { token: D })).status === 403);
  check('patient cannot approve without OTP', (await call('POST', `/patient/access-requests/${reqId}/respond`, { token: P, body: { action: 'approve' } })).status === 400);
  await call('POST', `/patient/access-requests/${reqId}/send-otp`, { token: P });
  await sleep(100);
  const consentCode = codeFromLog(new RegExp(`Consent OTP for ${reqId}: (\\d{6})`));
  const appr = await call('POST', `/patient/access-requests/${reqId}/verify-otp`, { token: P, body: { code: consentCode } });
  check('patient approves with OTP', appr.data.data?.status === 'approved');
  const scoped = await call('GET', `/doctor/access-requests/${reqId}/files`, { token: D });
  check('doctor sees only approved body part (heart, not knee)', scoped.data.data?.length === 1 && scoped.data.data[0].bodyParts.includes('heart'));
  check('doctor downloads in-scope file', (await call('GET', `/files/${heart.data.data.id}/download?requestId=${reqId}`, { token: D })).status === 200);
  check('doctor blocked from out-of-scope file', (await call('GET', `/files/${knee.data.data.id}/download?requestId=${reqId}`, { token: D })).status === 403);
  check('doctor blocked without request id', (await call('GET', `/files/${heart.data.data.id}/download`, { token: D })).status === 403);

  // ---------- emergency (full body) ----------
  const em = await call('POST', '/doctor/nfc/scan', { token: D, body: { nfcCardId: card.nfcCardId, purpose: 'emergency', emergencyReason: 'trauma', reason: 'Road traffic accident, unconscious' } });
  const emId = em.data.data?.accessRequest?.id;
  check('emergency scan creates full-body request', em.status === 201 && em.data.data.accessRequest.bodyParts[0] === 'full_body');
  await call('POST', `/patient/access-requests/${emId}/send-otp`, { token: P });
  await sleep(100);
  await call('POST', `/patient/access-requests/${emId}/verify-otp`, { token: P, body: { code: codeFromLog(new RegExp(`Consent OTP for ${emId}: (\\d{6})`)) } });
  const report = await call('GET', `/doctor/access-requests/${emId}/report`, { token: D });
  check('full-body report includes all files', report.data.data?.totalFiles === 2 && report.data.data.sections.length === 11);

  // ---------- vitals read from reports ----------
  const makePdf = require(path.join(API_DIR, 'test', 'makePdf.js'));
  check('report without text yields no vitals', heart.data.data.analysis?.vitals?.length === 0);
  check('image report is not read', knee.data.data.analysis?.readable === false);
  const lab = await uploadFile(P, makePdf(['Blood Pressure: 128/84 mmHg', 'Pulse Rate 76 bpm', 'Fasting Blood Sugar 5.8 mmol/L', 'Temperature 98.6 F']), 'lab.pdf', 'blood');
  const found = lab.data.data?.analysis?.vitals || [];
  const get = t => found.find(v => v.type === t);
  check('PDF report: vitals found', found.length === 4 && get('bloodPressure')?.value === 128 && get('bloodPressure')?.value2 === 84 && get('heartRate')?.value === 76);
  check('PDF report: units converted', get('bloodSugar')?.value === 104 && get('temperature')?.value === 37);
  check('vitals not saved before the patient confirms', (await call('GET', '/patient/vitals', { token: P })).data.data?.length === 0);
  const labId = lab.data.data.id;
  check('out-of-range reading rejected', (await call('POST', '/patient/vitals', { token: P, body: { fileId: labId, readings: [{ type: 'heartRate', value: 900 }] } })).status === 400);
  check('future report date rejected', (await call('POST', '/patient/vitals', { token: P, body: { fileId: labId, measuredAt: '2999-01-01', readings: [] } })).status === 400);
  check('cannot save vitals to another report owner', (await call('POST', '/patient/vitals', { token: D, body: { fileId: labId, readings: [] } })).status === 403);
  const saved = await call('POST', '/patient/vitals', { token: P, body: { fileId: labId, measuredAt: '2026-01-15', readings: [get('bloodPressure'), { type: 'heartRate', value: 80 }] } });
  check('patient saves checked and edited readings', saved.status === 200 && saved.data.data?.length === 2 && saved.data.data.some(r => r.type === 'heartRate' && r.value === 80));
  check('emergency doctor sees vitals', (await call('GET', `/doctor/access-requests/${emId}/vitals`, { token: D })).data.data?.length === 2);
  check('heart-only doctor does not see vitals from a blood report', (await call('GET', `/doctor/access-requests/${reqId}/vitals`, { token: D })).data.data?.length === 0);
  await call('DELETE', `/patient/files/${labId}`, { token: P });
  check('deleting the report removes its vitals', (await call('GET', '/patient/vitals', { token: P })).data.data?.length === 0);

  // ---------- revocation / card control ----------
  await call('POST', `/patient/access-requests/${reqId}/revoke`, { token: P });
  check('revoked consent blocks doctor immediately', (await call('GET', `/doctor/access-requests/${reqId}/files`, { token: D })).status === 403);
  await call('POST', '/patient/nfc/deactivate', { token: P });
  check('deactivated card cannot be scanned', (await call('POST', '/doctor/nfc/scan', { token: D, body: { nfcCardId: card.nfcCardId, purpose: 'diagnostic', bodyParts: ['heart'], reason: 'Routine review of reports' } })).status === 403);
  await call('POST', '/patient/nfc/activate', { token: P });
  await call('POST', '/auth/register', { body: { name: 'Other Patient', email: 'other@test.local', password: 'OtherPass1', role: 'patient' } });
  const O = (await call('POST', '/auth/login', { body: { email: 'other@test.local', password: 'OtherPass1', role: 'patient' } })).data.data.token;
  check('other patient sees none of these requests', (await call('GET', '/patient/access-requests', { token: O })).data.data.length === 0);
  check('other patient cannot download this file', (await call('GET', `/files/${heart.data.data.id}/download`, { token: O })).status === 403);
  check('other patient cannot approve this request', (await call('POST', `/patient/access-requests/${emId}/send-otp`, { token: O })).status === 404);

  // ---------- screening ----------
  const sendVerify = async (channel, target) => {
    const s = await call('POST', '/auth/screening/send-code', { body: { channel, target } });
    await sleep(100);
    const code = codeFromLog(new RegExp(`${channel} verification code for ${target.replace('+', '\\+')}: (\\d{6})`));
    const v = await call('POST', '/auth/screening/verify-code', { body: { verificationId: s.data.data.verificationId, code } });
    return { id: s.data.data.verificationId, ok: v.data.data?.verified === true };
  };
  const ev = await sendVerify('email', 'new@test.local');
  const pv = await sendVerify('phone', '+919876543210');
  check('email + phone codes verify', ev.ok && pv.ok);

  const validAadhaar = (() => { const base = '23456789012'; for (let d = 0; d < 10; d++) { const n = base + d; let c = 0; const D2 = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]]; const P2 = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]]; n.split('').reverse().map(Number).forEach((x, i) => { c = D2[c][P2[i % 8][x]]; }); if (c === 0) return n; } })();

  const submit = async (overrides = {}) => {
    const cap = await call('GET', '/auth/captcha');
    const [a, b] = cap.data.data.challenge.match(/\d+/g).map(Number);
    const f = new FormData();
    const fields = { name: 'New Patient', email: 'new@test.local', phone: '+919876543210', password: 'NewPatient123', dateOfBirth: '1990-05-01',
      idType: 'aadhaar', idNumber: validAadhaar, captchaId: cap.data.data.id, captchaAnswer: String(a + b),
      emailVerificationId: ev.id, phoneVerificationId: pv.id, ...overrides };
    for (const [k, v] of Object.entries(fields)) f.append(k, v);
    f.append('idDocument', blob(pdf(), 'application/pdf'), 'id.pdf');
    f.append('selfie', blob(jpeg(), 'image/jpeg'), 'selfie.jpg');
    return call('POST', '/auth/screening/submit', { form: f });
  };
  const badId = await submit({ idNumber: '234567890123' === validAadhaar ? '234567890124' : '234567890123' });
  check('invalid Aadhaar checksum rejected', badId.status === 400 && /Aadhaar/.test(badId.data.error));
  check('under-18 rejected', (await submit({ dateOfBirth: '2015-01-01' })).status === 400);
  check('unverified email rejected', (await submit({ email: 'other@test.local' })).status === 400);
  const good = await submit();
  check('valid screening accepted', good.status === 201, JSON.stringify(good.data));
  const scrId = good.data.data?.screeningId;

  const q = await call('GET', '/admin/screening', { token: A });
  const item = q.data.data.data.find(s => s.id === scrId);
  check('admin queue hides raw ID number and hash', item && item.governmentId.number.startsWith('********') && !('idNumberHash' in item));
  check('approve blocked before viewing documents', (await call('POST', `/admin/screening/${scrId}/review`, { token: A, body: { action: 'approve', identityConfirmed: true } })).status === 400);
  const idDoc = await call('GET', `/admin/screening/${scrId}/documents/idDocument`, { token: A });
  await call('GET', `/admin/screening/${scrId}/documents/selfie`, { token: A });
  check('admin opens decrypted ID document', idDoc.status === 200 && Buffer.compare(idDoc.data, pdf()) === 0);
  check('approve blocked without identity confirmation', (await call('POST', `/admin/screening/${scrId}/review`, { token: A, body: { action: 'approve' } })).status === 400);
  const ok = await call('POST', `/admin/screening/${scrId}/review`, { token: A, body: { action: 'approve', identityConfirmed: true } });
  check('admin approves after review', ok.data.data?.status === 'approved');
  check('approved applicant can log in', !!(await call('POST', '/auth/login', { body: { email: 'new@test.local', password: 'NewPatient123', role: 'patient' } })).data.data?.token);
  const ev2 = await sendVerify('email', 'dupe@test.local');
  const pv2 = await sendVerify('phone', '+919812345678');
  const dupe = await submit({ email: 'dupe@test.local', phone: '+919812345678', emailVerificationId: ev2.id, phoneVerificationId: pv2.id });
  check('same Aadhaar cannot register twice', dupe.status === 409, JSON.stringify(dupe.data));
  check('patient blocked from admin screening', (await call('GET', '/admin/screening', { token: P })).status === 403);
  const stats = await call('GET', '/admin/stats', { token: A });
  check('admin stats reflect real data', stats.data.data?.totalFiles === 2 && stats.data.data.totalAccessRequests === 2);
  // ---------- patient access log ----------
  const alog = await call('GET', '/patient/access-log', { token: P });
  check('patient sees doctor activity on their record', alog.status === 200 && alog.data.data.some(e => e.action === 'FULL_BODY_REPORT_VIEWED' && e.doctorName === 'Dr Doc'));
  check('doctor cannot read patient access log', (await call('GET', '/patient/access-log', { token: D })).status === 403);

  // ---------- password ----------
  check('change password needs current password', (await call('POST', '/auth/password/change', { token: P, body: { currentPassword: 'wrong', newPassword: 'Changed123A' } })).status === 400);
  check('change password enforces strength', (await call('POST', '/auth/password/change', { token: P, body: { currentPassword: 'PatientPass1', newPassword: 'weak' } })).status === 400);
  check('change password works', (await call('POST', '/auth/password/change', { token: P, body: { currentPassword: 'PatientPass1', newPassword: 'Changed123A' } })).status === 200);
  check('old password no longer works', (await call('POST', '/auth/login', { body: { email: 'pat@test.local', password: 'PatientPass1', role: 'patient' } })).status === 401);
  const unknown = await call('POST', '/auth/password/forgot', { body: { email: 'nobody@test.local' } });
  const known = await call('POST', '/auth/password/forgot', { body: { email: 'pat@test.local' } });
  check('forgot password does not reveal accounts', unknown.status === 200 && known.status === 200 && unknown.data.message === known.data.message);
  await sleep(50);
  const resetCode = codeFromLog(/Password reset code for pat@test\.local: (\d{6})/);
  check('wrong reset code rejected', (await call('POST', '/auth/password/reset', { body: { email: 'pat@test.local', code: resetCode === '000000' ? '111111' : '000000', newPassword: 'Reset12345A' } })).status === 400);
  const rs = await call('POST', '/auth/password/reset', { body: { email: 'pat@test.local', code: resetCode, newPassword: 'Reset12345A' } });
  check('reset with code works', rs.status === 200, rs.status + ' ' + JSON.stringify(rs.data) + ' code=' + resetCode);
  check('reset code is single-use', (await call('POST', '/auth/password/reset', { body: { email: 'pat@test.local', code: resetCode, newPassword: 'Another123A' } })).status === 400);
  check('new password signs in', !!(await call('POST', '/auth/login', { body: { email: 'pat@test.local', password: 'Reset12345A', role: 'patient' } })).data.data?.token);

  check('no server errors logged', !/\[[0-9a-f-]{36}\]/.test(log), log.slice(-500));

  console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
  srv.kill();
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); console.error(log.slice(-1500)); srv.kill(); process.exit(1); });
