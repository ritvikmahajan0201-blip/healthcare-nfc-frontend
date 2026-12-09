const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const crypto = require('crypto');
const { createVault } = require('./lib/vault');
const totp = require('./lib/totp');

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const IS_PROD = process.env.NODE_ENV === 'production';
// Prototype switch: new patients/doctors are approved at once; never honoured in production
const DEMO_AUTO_APPROVE = process.env.DEMO_AUTO_APPROVE === 'true' && !IS_PROD;
if (DEMO_AUTO_APPROVE) console.warn('DEMO_AUTO_APPROVE is on: sign-ups skip admin verification');

// Secrets come from the environment. In development a random per-process secret
// is generated (tokens are invalidated on restart); production refuses to start without them.
function requireSecret(name) {
  const value = process.env[name];
  if (value && value.length >= 32) return value;
  if (IS_PROD) {
    console.error(`FATAL: ${name} must be set (>= 32 chars) in production`);
    process.exit(1);
  }
  return crypto.randomBytes(48).toString('hex');
}
const JWT_SECRET = requireSecret('JWT_SECRET');
const JWT_REFRESH_SECRET = requireSecret('JWT_REFRESH_SECRET');

const ALLOWED_ORIGINS = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:5173,http://localhost:5188')
  .split(',').map(s => s.trim()).filter(Boolean);

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security headers (helmet-equivalent subset for a JSON API)
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Cross-Origin-Resource-Policy': 'same-site',
    'Cache-Control': 'no-store',
  });
  if (IS_PROD) res.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
  next();
});

app.use(cors({
  origin: (origin, cb) => cb(null, !origin || ALLOWED_ORIGINS.includes(origin)),
  credentials: true
}));
app.use(express.json({ limit: '100kb' }));
// Express 5 leaves req.body undefined when there is no JSON body
app.use((req, res, next) => { if (req.body == null) req.body = {}; next(); });

// Simple fixed-window in-memory rate limiter (use Redis-backed limiter when scaled out)
function rateLimit({ windowMs, max, keyFn = req => req.ip, message = 'Too many requests, please try again later' }) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  }, windowMs).unref();
  return (req, res, next) => {
    const now = Date.now();
    const key = keyFn(req);
    let entry = hits.get(key);
    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs };
      hits.set(key, entry);
    }
    entry.count++;
    res.set('RateLimit-Remaining', String(Math.max(0, max - entry.count)));
    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.reset - now) / 1000)));
      return res.status(429).json({ success: false, error: message });
    }
    next();
  };
}
const apiLimiter = rateLimit({ windowMs: 60_000, max: 300 });
const authLimiter = rateLimit({ windowMs: 15 * 60_000, max: 20 });
const loginAccountLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: 5,
  keyFn: req => `acct:${String(req.body?.email || '').toLowerCase()}`,
  message: 'Too many login attempts for this account. Try again in 15 minutes.',
});
app.use(apiLimiter);
app.use('/auth/login', authLimiter);
app.use('/auth/register', authLimiter);
app.use('/auth/refresh', authLimiter);

// Refresh token lives only in an HttpOnly cookie scoped to /auth: JavaScript (and XSS) cannot read it.
// SameSite=Strict blocks cross-site requests from sending it (CSRF).
const REFRESH_COOKIE = 'hnfc_rt';
const REFRESH_MAX_AGE_S = 7 * 24 * 60 * 60;
function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function cookieAttrs(maxAge) {
  return ['HttpOnly', 'SameSite=Strict', 'Path=/auth', IS_PROD ? 'Secure' : null, maxAge != null ? `Max-Age=${maxAge}` : null]
    .filter(Boolean).join('; ');
}
function setRefreshCookie(res, token, persistent) {
  // persistent ('remember me') survives browser restarts; otherwise it is a session cookie
  res.append('Set-Cookie', `${REFRESH_COOKIE}=${encodeURIComponent(token)}; ${cookieAttrs(persistent ? REFRESH_MAX_AGE_S : null)}`);
}
function clearRefreshCookie(res) {
  res.append('Set-Cookie', `${REFRESH_COOKIE}=; ${cookieAttrs(0)}`);
}

const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 12);
// Unguessable NFC card IDs: NFC-XXXX-XXXX-XXXX (48 bits of CSPRNG output)
const newNfcCardId = () => `NFC-${crypto.randomBytes(6).toString('hex').toUpperCase().match(/.{4}/g).join('-')}`;
// Explicit allow-list: never serialize password hashes, MFA secrets or backup codes
// Only 'active' accounts may hold sessions; 'pending_verification' doctors wait for an admin
const isActive = u => !u.status || u.status === 'active';
function publicUser(u) {
  return {
    id: u.id, name: u.name, email: u.email, phone: u.phone ?? null, role: u.role,
    nfcCardId: u.nfcCardId ?? null, avatar: u.avatar ?? null, status: u.status || 'active',
    mfaEnabled: !!u.mfaEnabled, createdAt: u.createdAt, updatedAt: u.updatedAt,
    ...(u.role === 'doctor' ? { licenseNumber: u.licenseNumber ?? null, specialization: u.specialization ?? null, hospital: u.hospital ?? null } : {}),
    ...(u.role === 'patient' ? { profile: u.profile ?? {} } : {}),
  };
}
function parsePaging(page, limit) {
  const pg = Math.max(1, parseInt(page, 10) || 1);
  const lim = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  return { page: pg, limit: lim };
}
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

// In-memory storage (replace with database in production)
const users = [];
const refreshTokens = [];
const auditLogs = [];

// Generate tokens
const generateAccessToken = (user) => {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '15m' }
  );
};

const generateRefreshToken = (user, persistent = false) => {
  const token = jwt.sign(
    { id: user.id, persistent, jti: crypto.randomUUID() },
    JWT_REFRESH_SECRET,
    { expiresIn: '7d' }
  );
  refreshTokens.push(token);
  return token;
};

// Auth middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ success: false, error: 'Access token required' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(401).json({ success: false, error: 'Invalid or expired token' });
    // Re-check the account on every request so deleted/suspended users lose access immediately
    const account = users.find(u => u.id === user.id);
    if (!account || !isActive(account)) {
      return res.status(401).json({ success: false, error: 'Account unavailable' });
    }
    req.user = { ...user, role: account.role, name: account.name };
    next();
  });
};

// ==================== AUTH ROUTES ====================

// Register
app.post('/auth/register', async (req, res) => {
  try {
    const { name, password, phone, role } = req.body;
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';

    // Validation
    if (typeof name !== 'string' || !email || typeof password !== 'string' || !role) {
      return res.status(400).json({ success: false, error: 'Missing required fields' });
    }

    if (name.trim().length < 2 || name.length > 100 || /[<>]/.test(name)) {
      return res.status(400).json({ success: false, error: 'Invalid name' });
    }

    if (!EMAIL_RE.test(email) || email.length > 254) {
      return res.status(400).json({ success: false, error: 'Invalid email address' });
    }

    if (phone != null && phone !== '' && !/^\+?[0-9\s()-]{7,20}$/.test(String(phone))) {
      return res.status(400).json({ success: false, error: 'Invalid phone number' });
    }

    if (password.length < 8 || password.length > 128 ||
        !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      return res.status(400).json({ success: false, error: 'Password must be 8-128 characters with upper, lower case and a number' });
    }

    if (!['patient', 'doctor'].includes(role)) {
      return res.status(400).json({ success: false, error: 'Invalid role' });
    }

    // Patients must go through identity screening; direct sign-up is only for local seeding/tests
    if (role === 'patient' && process.env.ALLOW_DIRECT_PATIENT_SIGNUP !== 'true') {
      return res.status(403).json({ success: false, code: 'SCREENING_REQUIRED', error: 'Patients register through identity verification.' });
    }

    // Doctors must give a licence number; an admin verifies it before the account can sign in
    let doctorFields = {};
    if (role === 'doctor') {
      const licenseNumber = typeof req.body.licenseNumber === 'string' ? req.body.licenseNumber.replace(/\s+/g, '').toUpperCase() : '';
      const clean = v => (typeof v === 'string' ? v.trim().slice(0, 100) : '');
      const specialization = clean(req.body.specialization);
      const hospital = clean(req.body.hospital);
      if (!/^[A-Z0-9/-]{4,20}$/.test(licenseNumber)) {
        return res.status(400).json({ success: false, error: 'Enter your medical registration number (4-20 letters, digits, / or -)' });
      }
      if (hospital.length < 2 || /[<>]/.test(hospital + specialization)) {
        return res.status(400).json({ success: false, error: 'Enter your hospital or clinic' });
      }
      if (users.some(u => u.role === 'doctor' && u.licenseNumber === licenseNumber)) {
        return res.status(409).json({ success: false, error: 'This registration number is already in use' });
      }
      doctorFields = { licenseNumber, specialization: specialization || null, hospital, status: DEMO_AUTO_APPROVE ? 'active' : 'pending_verification' };
    }

    // Check if user exists
    const existingUser = users.find(u => u.email === email);
    if (existingUser) {
      return res.status(409).json({ success: false, error: 'Email already registered' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user
    const user = {
      id: `usr_${crypto.randomUUID()}`,
      name: name.trim(),
      email,
      password: hashedPassword,
      phone: phone || null,
      role,
      nfcCardId: role === 'patient' ? newNfcCardId() : null,
      avatar: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...doctorFields,
    };

    users.push(user);

    if (user.status === 'pending_verification') {
      mfaAudit(req, user, 'DOCTOR_REGISTERED', 'info', { licenseNumber: user.licenseNumber });
      return res.status(201).json({
        success: true,
        data: { pendingVerification: true },
        message: 'Account created. An administrator will verify your licence before you can sign in.',
      });
    }

    // Generate tokens
    const accessToken = generateAccessToken(user);
    setRefreshCookie(res, generateRefreshToken(user), false);

    // Return user without password
    const userWithoutPassword = publicUser(user);

    res.status(201).json({
      success: true,
      data: {
        user: userWithoutPassword,
        token: accessToken
      },
      message: 'Account created successfully'
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ success: false, error: 'Registration failed' });
  }
});

// Login
app.post('/auth/login', loginAccountLimiter, async (req, res) => {
  try {
    const { email, password, remember, role } = req.body;

    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password || password.length > 128) {
      return res.status(400).json({ success: false, error: 'Email and password required' });
    }

    const user = users.find(u => u.email === email.trim().toLowerCase());
    // Always run bcrypt so response time does not reveal whether the account exists
    const validPassword = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
    // The selected login tab must match the account's role (same generic error to avoid account probing)
    if (!user || !validPassword || (role && role !== user.role)) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    if (user.status === 'pending_verification') {
      return res.status(403).json({ success: false, error: 'Your account is waiting for an administrator to verify your medical licence.' });
    }
    if (!isActive(user)) {
      return res.status(403).json({ success: false, error: 'Account suspended. Contact support.' });
    }

    const persistent = remember === true;

    // Second factor: mandatory for doctors and admins, optional (opt-in) for patients
    if (MFA_REQUIRED_ROLES.has(user.role) || user.mfaEnabled) {
      const mfaToken = issueMfaToken(user, persistent);
      return res.json({
        success: true,
        data: user.mfaEnabled
          ? { mfaRequired: true, mfaToken }
          : { mfaSetupRequired: true, mfaToken },
        message: user.mfaEnabled ? 'Enter the code from your authenticator app' : 'Set up your authenticator app to continue',
      });
    }

    completeLogin(res, user, persistent, 'Login successful');
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, error: 'Login failed' });
  }
});

// ==================== SOCIAL SIGN-IN (Google) ====================
// Real sign-in needs GOOGLE_CLIENT_ID. The browser gets an access token from Google's popup;
// the API asks Google which app it was issued to and whose verified email it carries.
// A first-time Google user on the Patient tab gets a patient account (ALLOW_GOOGLE_SIGNUP, on in
// development and in `npm start`). Doctors and admins must already exist and still need their
// authenticator code. Without a client ID, development offers a labelled demo stand-in.
const SOCIAL = { google: { clientId: process.env.GOOGLE_CLIENT_ID || '' } };
const GOOGLE_SIGNUP = process.env.ALLOW_GOOGLE_SIGNUP ? process.env.ALLOW_GOOGLE_SIGNUP === 'true' : !IS_PROD;

async function verifyGoogleAccessToken(accessToken) {
  const clientId = SOCIAL.google.clientId;
  const t = AbortSignal.timeout(5000);
  const infoRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`, { signal: t });
  const info = await infoRes.json().catch(() => ({}));
  if (!infoRes.ok) throw new Error(info.error_description || 'Token rejected by Google');
  // The token must have been issued to THIS app, otherwise any site's Google token could sign in here
  if (info.aud !== clientId && info.azp !== clientId) throw new Error('Token was issued to a different app');
  const meRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(5000) });
  const me = await meRes.json().catch(() => ({}));
  if (!meRes.ok || typeof me.email !== 'string') throw new Error('Could not read the Google profile');
  if (me.email_verified !== true && me.email_verified !== 'true') throw new Error('Google email is not verified');
  return { email: me.email.trim().toLowerCase(), name: typeof me.name === 'string' ? me.name.trim().slice(0, 100) : '', picture: typeof me.picture === 'string' ? me.picture : null };
}

app.get('/auth/social/config', (req, res) => {
  const g = SOCIAL.google;
  res.json({ success: true, data: { google: { enabled: !!g.clientId, demo: !g.clientId && !IS_PROD, signup: GOOGLE_SIGNUP } } });
});

app.post('/auth/social', authLimiter, async (req, res) => {
  try {
    const { provider, accessToken, demoEmail, role, remember } = req.body || {};
    const cfg = SOCIAL[provider];
    if (!cfg) return res.status(400).json({ success: false, error: 'Unknown sign-in provider' });
    if (!['patient', 'doctor', 'admin'].includes(role)) return res.status(400).json({ success: false, error: 'Invalid role' });

    let profile;
    if (cfg.clientId) {
      if (typeof accessToken !== 'string' || !accessToken || accessToken.length > 4096) return res.status(400).json({ success: false, error: 'Missing sign-in token' });
      try {
        profile = await verifyGoogleAccessToken(accessToken);
      } catch (e) {
        if (!IS_PROD) console.warn(`[dev] Google token rejected: ${e.message}`);
        return res.status(401).json({ success: false, error: 'Google sign-in could not be verified. Try again.' });
      }
    } else if (!IS_PROD && typeof demoEmail === 'string') {
      const email = demoEmail.trim().toLowerCase();
      if (!EMAIL_RE.test(email) || email.length > 254) return res.status(400).json({ success: false, error: 'Enter a valid email' });
      profile = { email, name: '', picture: null };
    } else {
      return res.status(503).json({ success: false, error: 'Google sign-in is not set up on this server' });
    }

    let user = users.find(u => u.email === profile.email);
    if (user && user.role !== role) {
      const tab = user.role === 'doctor' ? 'Doctor' : user.role === 'admin' ? 'Admin' : 'Patient';
      return res.status(409).json({ success: false, error: `${profile.email} is registered as a ${user.role}. Choose the ${tab} tab and try again.` });
    }
    if (!user) {
      if (role !== 'patient' || !GOOGLE_SIGNUP) {
        return res.status(404).json({
          success: false, code: 'NO_ACCOUNT',
          error: role === 'doctor'
            ? 'Doctors need a medical registration number. Create a doctor account first, then sign in with Google.'
            : `No ${role} account uses ${profile.email}.`,
        });
      }
      // First Google sign-in on the Patient tab: create the patient account from the Google profile
      const now = new Date().toISOString();
      user = {
        id: `usr_${crypto.randomUUID()}`,
        name: profile.name || profile.email.split('@')[0],
        email: profile.email,
        password: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10), // unusable: Google-only until reset
        phone: null, role: 'patient', nfcCardId: newNfcCardId(), avatar: profile.picture,
        verifiedIdentity: false, authProvider: 'google', createdAt: now, updatedAt: now,
      };
      users.push(user);
      mfaAudit(req, user, 'SOCIAL_SIGNUP', 'info', { provider, demo: !cfg.clientId });
    }
    if (user.status === 'pending_verification') {
      return res.status(403).json({ success: false, error: 'Your account is waiting for an administrator to verify your medical licence.' });
    }
    if (!isActive(user)) return res.status(403).json({ success: false, error: 'Account suspended. Contact support.' });

    mfaAudit(req, user, 'SOCIAL_LOGIN', 'info', { provider, demo: !cfg.clientId });
    const persistent = remember === true;
    // Same second-factor rules as password sign-in
    if (MFA_REQUIRED_ROLES.has(user.role) || user.mfaEnabled) {
      const mfaToken = issueMfaToken(user, persistent);
      return res.json({ success: true, data: user.mfaEnabled ? { mfaRequired: true, mfaToken } : { mfaSetupRequired: true, mfaToken } });
    }
    completeLogin(res, user, persistent, 'Login successful');
  } catch (error) {
    console.error('Social login error:', error);
    res.status(500).json({ success: false, error: 'Login failed' });
  }
});

// ==================== MULTI-FACTOR AUTHENTICATION (TOTP) ====================
const MFA_REQUIRED_ROLES = new Set(['doctor', 'admin']);
const MFA_ISSUER = process.env.MFA_ISSUER || 'HealthNFC';
// Pending-MFA tokens use a different key, so they can never be used as access tokens
const MFA_TOKEN_SECRET = crypto.createHmac('sha256', JWT_SECRET).update('mfa-pending').digest('hex');
const usedMfaJtis = new Map(); // jti -> expiry ms (single-use)
const mfaAttempts = new Map(); // jti -> failed attempts

function issueMfaToken(user, persistent) {
  return jwt.sign({ id: user.id, persistent, jti: crypto.randomUUID() }, MFA_TOKEN_SECRET, { expiresIn: '5m' });
}

function readMfaToken(token) {
  try {
    const payload = jwt.verify(String(token || ''), MFA_TOKEN_SECRET);
    if (usedMfaJtis.has(payload.jti)) return null;
    const user = users.find(u => u.id === payload.id);
    if (!user || !isActive(user)) return null;
    return { payload, user };
  } catch {
    return null;
  }
}

function consumeMfaToken(payload) {
  usedMfaJtis.set(payload.jti, payload.exp * 1000);
  mfaAttempts.delete(payload.jti);
  for (const [jti, exp] of usedMfaJtis) if (exp < Date.now()) usedMfaJtis.delete(jti);
}

function completeLogin(res, user, persistent, message) {
  setRefreshCookie(res, generateRefreshToken(user, persistent), persistent);
  return res.json({ success: true, data: { user: publicUser(user), token: generateAccessToken(user) }, message });
}

const hashBackupCode = c => crypto.createHash('sha256').update(c.replace(/-/g, '').toUpperCase()).digest('hex');
function generateBackupCodes() {
  return Array.from({ length: 8 }, () => {
    const raw = crypto.randomBytes(5).toString('hex').toUpperCase(); // 40 bits each
    return `${raw.slice(0, 5)}-${raw.slice(5)}`;
  });
}

function mfaAudit(req, user, action, severity = 'info', details = {}) {
  auditLogs.push({
    id: `audit_${crypto.randomUUID()}`, userId: user.id, userRole: user.role, action,
    resource: 'auth', resourceId: user.id, details, ipAddress: req.ip,
    userAgent: String(req.headers['user-agent'] || '').slice(0, 200), severity, createdAt: new Date().toISOString(),
  });
}

// Per-IP ceiling (hospital staff often share one NAT IP); per-login guessing is capped at 5 by mfaAttempts
const mfaLimiter = rateLimit({ windowMs: 15 * 60_000, max: 30, keyFn: req => `mfa:${req.ip}` });
app.use('/auth/mfa', mfaLimiter);

// Resolve the caller for enrolment: a pending-MFA token (first login) or a full session (patients opting in)
function enrolmentContext(req) {
  if (req.body.mfaToken) {
    const ctx = readMfaToken(req.body.mfaToken);
    if (!ctx) return { error: 'Session expired. Please sign in again.' };
    // A password alone must never be enough to replace an existing authenticator
    if (ctx.user.mfaEnabled) return { error: 'Authenticator already set up for this account' };
    return { user: ctx.user, payload: ctx.payload, viaLogin: true };
  }
  const auth = req.headers.authorization || '';
  try {
    const p = jwt.verify(auth.replace(/^Bearer /, ''), JWT_SECRET);
    const user = users.find(u => u.id === p.id);
    if (!user || !isActive(user)) return { error: 'Not authenticated' };
    if (user.mfaEnabled) return { error: 'Authenticator already enabled' };
    return { user, viaLogin: false };
  } catch {
    return { error: 'Not authenticated' };
  }
}

// Step 1 of enrolment: create a secret and return the otpauth:// URI for the QR code
app.post('/auth/mfa/setup', (req, res) => {
  const ctx = enrolmentContext(req);
  if (ctx.error) return res.status(401).json({ success: false, error: ctx.error });
  const secret = totp.generateSecret();
  ctx.user.mfaPendingSecret = secret;
  ctx.user.mfaPendingExpires = Date.now() + 10 * 60_000;
  res.json({
    success: true,
    data: { secret, otpauthUrl: totp.otpauthUrl({ secret, account: ctx.user.email, issuer: MFA_ISSUER }), issuer: MFA_ISSUER, account: ctx.user.email },
  });
});

// Step 2: confirm the first code, store the secret, hand out one-time backup codes
app.post('/auth/mfa/enable', (req, res) => {
  const ctx = enrolmentContext(req);
  if (ctx.error) return res.status(401).json({ success: false, error: ctx.error });
  const user = ctx.user;
  if (!user.mfaPendingSecret || user.mfaPendingExpires < Date.now()) {
    return res.status(400).json({ success: false, error: 'Setup expired. Start again.' });
  }
  const step = totp.verify(user.mfaPendingSecret, String(req.body.code || ''));
  if (step === null) {
    mfaAudit(req, user, 'MFA_ENROLL_FAILED', 'warning');
    return res.status(400).json({ success: false, error: 'Incorrect code. Check your phone clock and try again.' });
  }
  const backupCodes = generateBackupCodes();
  Object.assign(user, {
    mfaSecret: user.mfaPendingSecret, mfaEnabled: true, mfaLastStep: step,
    mfaBackupCodes: backupCodes.map(hashBackupCode), mfaPendingSecret: undefined, mfaPendingExpires: undefined,
    updatedAt: new Date().toISOString(),
  });
  mfaAudit(req, user, 'MFA_ENABLED');

  if (ctx.viaLogin) {
    consumeMfaToken(ctx.payload);
    setRefreshCookie(res, generateRefreshToken(user, ctx.payload.persistent === true), ctx.payload.persistent === true);
    return res.json({
      success: true,
      data: { user: publicUser(user), token: generateAccessToken(user), backupCodes },
      message: 'Authenticator enabled',
    });
  }
  res.json({ success: true, data: { backupCodes, user: publicUser(user) }, message: 'Authenticator enabled' });
});

// Login step 2: TOTP code or a one-time backup code
app.post('/auth/mfa/verify', (req, res) => {
  const ctx = readMfaToken(req.body.mfaToken);
  if (!ctx || !ctx.user.mfaEnabled) {
    return res.status(401).json({ success: false, error: 'Session expired. Please sign in again.' });
  }
  const { user, payload } = ctx;
  const code = String(req.body.code || '').trim();

  let ok = false;
  let usedBackup = false;
  if (/^\d{6}$/.test(code)) {
    const step = totp.verify(user.mfaSecret, code, { lastUsedStep: user.mfaLastStep ?? -1 });
    if (step !== null) { user.mfaLastStep = step; ok = true; }
  } else if (/^[0-9A-Fa-f]{5}-?[0-9A-Fa-f]{5}$/.test(code)) {
    const h = hashBackupCode(code);
    const idx = (user.mfaBackupCodes || []).indexOf(h);
    if (idx !== -1) { user.mfaBackupCodes.splice(idx, 1); ok = true; usedBackup = true; }
  }

  if (!ok) {
    const n = (mfaAttempts.get(payload.jti) || 0) + 1;
    mfaAttempts.set(payload.jti, n);
    mfaAudit(req, user, 'MFA_FAILED', n >= 5 ? 'critical' : 'warning', { attempt: n });
    if (n >= 5) {
      consumeMfaToken(payload); // burn the pending login; must re-enter password
      return res.status(401).json({ success: false, error: 'Too many incorrect codes. Please sign in again.' });
    }
    return res.status(400).json({ success: false, error: 'Incorrect or already-used code' });
  }

  consumeMfaToken(payload);
  mfaAudit(req, user, usedBackup ? 'MFA_BACKUP_CODE_USED' : 'MFA_VERIFIED', usedBackup ? 'warning' : 'info',
    usedBackup ? { remaining: user.mfaBackupCodes.length } : {});
  completeLogin(res, user, payload.persistent === true, 'Login successful');
});

app.get('/auth/mfa/status', authenticateToken, (req, res) => {
  const user = users.find(u => u.id === req.user.id);
  res.json({
    success: true,
    data: {
      enabled: !!user.mfaEnabled,
      required: MFA_REQUIRED_ROLES.has(user.role),
      backupCodesRemaining: (user.mfaBackupCodes || []).length,
    },
  });
});

// Patients may turn MFA off (with a valid code); doctors and admins cannot
app.post('/auth/mfa/disable', authenticateToken, (req, res) => {
  const user = users.find(u => u.id === req.user.id);
  if (MFA_REQUIRED_ROLES.has(user.role)) {
    return res.status(403).json({ success: false, error: 'Two-factor authentication is required for your role' });
  }
  if (!user.mfaEnabled) return res.status(400).json({ success: false, error: 'Authenticator is not enabled' });
  const step = totp.verify(user.mfaSecret, String(req.body.code || ''), { lastUsedStep: user.mfaLastStep ?? -1 });
  if (step === null) return res.status(400).json({ success: false, error: 'Incorrect code' });
  Object.assign(user, { mfaEnabled: false, mfaSecret: undefined, mfaBackupCodes: undefined, mfaLastStep: undefined });
  mfaAudit(req, user, 'MFA_DISABLED', 'warning');
  res.json({ success: true, message: 'Authenticator disabled' });
});

// Refresh token: read from the HttpOnly cookie, rotate it, and return a new access token + user.
// Used both for silent refresh and to restore the session after a page reload.
app.post('/auth/refresh', (req, res) => {
  const refreshToken = parseCookies(req)[REFRESH_COOKIE];

  if (!refreshToken || !refreshTokens.includes(refreshToken)) {
    clearRefreshCookie(res);
    return res.status(401).json({ success: false, error: 'Session expired' });
  }

  jwt.verify(refreshToken, JWT_REFRESH_SECRET, (err, payload) => {
    // Single use: always drop the presented token
    const index = refreshTokens.indexOf(refreshToken);
    if (index > -1) refreshTokens.splice(index, 1);

    const account = !err && users.find(u => u.id === payload.id);
    if (!account || !isActive(account)) {
      clearRefreshCookie(res);
      return res.status(401).json({ success: false, error: 'Session expired' });
    }

    const newAccessToken = generateAccessToken(account);
    const newRefreshToken = generateRefreshToken(account, payload.persistent === true);
    setRefreshCookie(res, newRefreshToken, payload.persistent);

    const userWithoutPassword = publicUser(account);
    res.json({
      success: true,
      data: { token: newAccessToken, user: userWithoutPassword }
    });
  });
});

// Logout: revoke the refresh token server-side and clear the cookie
app.post('/auth/logout', (req, res) => {
  const refreshToken = parseCookies(req)[REFRESH_COOKIE];
  if (refreshToken) {
    const index = refreshTokens.indexOf(refreshToken);
    if (index > -1) refreshTokens.splice(index, 1);
  }
  clearRefreshCookie(res);
  res.json({ success: true, message: 'Logged out successfully' });
});

// Get current user
app.get('/auth/me', authenticateToken, (req, res) => {
  const user = users.find(u => u.id === req.user.id);
  if (!user) {
    return res.status(404).json({ success: false, error: 'User not found' });
  }
  const userWithoutPassword = publicUser(user);
  res.json({ success: true, data: userWithoutPassword });
});

// Update own profile. Email, role, licence number and NFC card are not editable here.
const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;
const cleanText = (v, max) => (typeof v === 'string' ? v.replace(/[<>]/g, '').trim().slice(0, max) : '');
const cleanList = v => (Array.isArray(v) ? v.map(x => cleanText(x, 80)).filter(Boolean).slice(0, 30) : []);

app.patch('/auth/me', authenticateToken, (req, res) => {
  const user = users.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ success: false, error: 'User not found' });
  const b = req.body || {};

  if (b.name !== undefined) {
    const name = cleanText(b.name, 100);
    if (name.length < 2) return res.status(400).json({ success: false, error: 'Name must be at least 2 characters' });
    user.name = name;
  }
  if (b.phone !== undefined) {
    const phone = cleanText(b.phone, 20);
    if (phone && !PHONE_RE.test(phone)) return res.status(400).json({ success: false, error: 'Enter a valid phone number' });
    user.phone = phone || null;
  }
  if (user.role === 'doctor') {
    if (b.specialization !== undefined) user.specialization = cleanText(b.specialization, 100) || null;
    if (b.hospital !== undefined) {
      const hospital = cleanText(b.hospital, 100);
      if (hospital.length < 2) return res.status(400).json({ success: false, error: 'Enter your hospital or clinic' });
      user.hospital = hospital;
    }
  }
  if (user.role === 'patient' && b.profile && typeof b.profile === 'object') {
    const p = b.profile;
    const next = { ...(user.profile || {}) };
    if (p.dateOfBirth !== undefined) {
      const d = cleanText(p.dateOfBirth, 10);
      if (d && (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(Date.parse(d)) || Date.parse(d) > Date.now())) {
        return res.status(400).json({ success: false, error: 'Enter a valid date of birth' });
      }
      next.dateOfBirth = d || null;
    }
    if (p.bloodType !== undefined) {
      if (p.bloodType && !BLOOD_TYPES.includes(p.bloodType)) return res.status(400).json({ success: false, error: 'Invalid blood type' });
      next.bloodType = p.bloodType || null;
    }
    for (const k of ['allergies', 'medicalConditions', 'medications']) if (p[k] !== undefined) next[k] = cleanList(p[k]);
    if (p.emergencyContact !== undefined) {
      const ec = p.emergencyContact || {};
      const ecPhone = cleanText(ec.phone, 20);
      if (ecPhone && !PHONE_RE.test(ecPhone)) return res.status(400).json({ success: false, error: 'Enter a valid emergency contact phone' });
      next.emergencyContact = { name: cleanText(ec.name, 100), phone: ecPhone, relationship: cleanText(ec.relationship, 50) };
    }
    user.profile = next;
  }

  user.updatedAt = new Date().toISOString();
  res.json({ success: true, data: publicUser(user) });
});

// ==================== PASSWORD ====================
const strongPassword = p => typeof p === 'string' && p.length >= 8 && p.length <= 128 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /[0-9]/.test(p);
const PASSWORD_RULE = 'Password must be 8-128 characters with upper, lower case and a number';

// Sign the user out everywhere: drop every refresh token issued to them
function revokeSessionsFor(userId) {
  for (let i = refreshTokens.length - 1; i >= 0; i--) {
    const p = jwt.decode(refreshTokens[i]);
    if (p && p.id === userId) refreshTokens.splice(i, 1);
  }
}

// email -> { codeHash, expiresAt, attempts }. Codes: 6 digits, 15 minutes, 5 tries
const passwordResets = new Map();
// Per account (and per IP for the unauthenticated routes): 10 attempts per 15 minutes
const pwEmail = req => (typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '');
const passwordLimiter = rateLimit({ windowMs: 15 * 60_000, max: 10, keyFn: req => `pw:${req.ip}:${pwEmail(req)}` });
const passwordChangeLimiter = rateLimit({ windowMs: 15 * 60_000, max: 10, keyFn: req => `pwchange:${req.user?.id}` });
const sha256 = v => crypto.createHash('sha256').update(String(v)).digest('hex');

app.post('/auth/password/forgot', passwordLimiter, (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const generic = { success: true, message: 'If an account exists for that email, a reset code has been sent.' };
  if (!EMAIL_RE.test(email)) return res.json(generic);
  const user = users.find(u => u.email === email);
  // Same response whether or not the account exists, so the endpoint cannot be used to find accounts
  if (!user) return res.json(generic);
  const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
  passwordResets.set(email, { codeHash: sha256(code), expiresAt: Date.now() + 15 * 60e3, attempts: 0 });
  if (!IS_PROD) console.log(`[dev] Password reset code for ${email}: ${code}`);
  mfaAudit(req, user, 'PASSWORD_RESET_REQUESTED');
  res.json(generic);
});

app.post('/auth/password/reset', passwordLimiter, async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const code = String(req.body.code || '');
  const entry = passwordResets.get(email);
  const user = users.find(u => u.email === email);
  if (!entry || !user || entry.expiresAt < Date.now()) {
    passwordResets.delete(email);
    return res.status(400).json({ success: false, error: 'Code expired or invalid. Request a new one.' });
  }
  if (!crypto.timingSafeEqual(Buffer.from(sha256(code)), Buffer.from(entry.codeHash))) {
    entry.attempts += 1;
    if (entry.attempts >= 5) passwordResets.delete(email);
    mfaAudit(req, user, 'PASSWORD_RESET_FAILED', 'warning');
    return res.status(400).json({ success: false, error: entry.attempts >= 5 ? 'Too many attempts. Request a new code.' : 'Incorrect code' });
  }
  if (!strongPassword(req.body.newPassword)) return res.status(400).json({ success: false, error: PASSWORD_RULE });
  passwordResets.delete(email);
  user.password = await bcrypt.hash(req.body.newPassword, 12);
  user.updatedAt = new Date().toISOString();
  revokeSessionsFor(user.id);
  mfaAudit(req, user, 'PASSWORD_RESET', 'warning');
  // MFA stays on: a reset never bypasses the authenticator
  res.json({ success: true, message: 'Password updated. Sign in with your new password.' });
});

app.post('/auth/password/change', authenticateToken, passwordChangeLimiter, async (req, res) => {
  const user = users.find(u => u.id === req.user.id);
  const { currentPassword, newPassword } = req.body;
  if (!user || typeof currentPassword !== 'string' || !(await bcrypt.compare(currentPassword, user.password))) {
    if (user) mfaAudit(req, user, 'PASSWORD_CHANGE_FAILED', 'warning');
    return res.status(400).json({ success: false, error: 'Current password is incorrect' });
  }
  if (!strongPassword(newPassword)) return res.status(400).json({ success: false, error: PASSWORD_RULE });
  if (await bcrypt.compare(newPassword, user.password)) {
    return res.status(400).json({ success: false, error: 'Choose a password different from the current one' });
  }
  user.password = await bcrypt.hash(newPassword, 12);
  user.updatedAt = new Date().toISOString();
  // Other devices are signed out; this device gets a fresh refresh token
  revokeSessionsFor(user.id);
  setRefreshCookie(res, generateRefreshToken(user), false);
  mfaAudit(req, user, 'PASSWORD_CHANGED', 'warning');
  res.json({ success: true, message: 'Password changed. Other devices have been signed out.' });
});

// ==================== PATIENT & DOCTOR ROUTES ====================
// Real data with consent-scoped access: see routes/clinical.js
const vault = createVault({ isProd: IS_PROD });
const clinical = require('./routes/clinical')(app, { users, auditLogs, authenticateToken, IS_PROD, vault, newNfcCardId, rateLimit });

// ==================== ADMIN ROUTES ====================

const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Admin access required' });
  }
  next();
};

// Admin dashboard stats
app.get('/admin/stats', authenticateToken, requireAdmin, (req, res) => {
  const stats = {
    totalPatients: users.filter(u => u.role === 'patient').length,
    totalDoctors: users.filter(u => u.role === 'doctor').length,
    totalAdmins: users.filter(u => u.role === 'admin').length,
    pendingDoctors: users.filter(u => u.status === 'pending_verification').length,
    ...screening.stats(),
    ...clinical.stats(),
    systemHealth: 'healthy'
  };
  res.json({ success: true, data: stats });
});

// Get all users (admin)
app.get('/admin/users', authenticateToken, requireAdmin, (req, res) => {
  const { role, status, page = 1, limit = 20 } = req.query;

  let filteredUsers = users.map(u => {
    const userWithoutPassword = publicUser(u);
    return userWithoutPassword;
  });

  if (role) {
    filteredUsers = filteredUsers.filter(u => u.role === role);
  }
  if (status) {
    filteredUsers = filteredUsers.filter(u => (u.status || 'active') === status);
  }

  const { page: pg, limit: lim } = parsePaging(page, limit);
  const start = (pg - 1) * lim;
  const end = start + lim;

  res.json({
    success: true,
    data: {
      data: filteredUsers.slice(start, end),
      total: filteredUsers.length,
      page: pg,
      limit: lim,
      totalPages: Math.ceil(filteredUsers.length / lim)
    }
  });
});

// Get user details
app.get('/admin/users/:id', authenticateToken, requireAdmin, (req, res) => {
  const user = users.find(u => u.id === req.params.id);
  if (!user) {
    return res.status(404).json({ success: false, error: 'User not found' });
  }
  const userWithoutPassword = publicUser(user);
  res.json({ success: true, data: userWithoutPassword });
});

// Update user (admin)
app.put('/admin/users/:id', authenticateToken, requireAdmin, (req, res) => {
  const index = users.findIndex(u => u.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, error: 'User not found' });
  }

  // Whitelist editable fields to prevent mass assignment (id, password, nfcCardId, etc.)
  const updates = {};
  if (typeof req.body.name === 'string' && req.body.name.trim().length >= 2 && req.body.name.length <= 100) updates.name = req.body.name.trim();
  if (typeof req.body.phone === 'string' && /^\+?[0-9\s-]{7,20}$/.test(req.body.phone)) updates.phone = req.body.phone;
  if (['patient', 'doctor', 'admin'].includes(req.body.role)) updates.role = req.body.role;
  if (['active', 'suspended'].includes(req.body.status)) updates.status = req.body.status;
  users[index] = { ...users[index], ...updates, updatedAt: new Date().toISOString() };

  const userWithoutPassword = publicUser(users[index]);
  res.json({ success: true, data: userWithoutPassword, message: 'User updated' });
});

// Delete user (admin)
app.delete('/admin/users/:id', authenticateToken, requireAdmin, (req, res) => {
  const index = users.findIndex(u => u.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, error: 'User not found' });
  }

  if (users[index].id === req.user.id) {
    return res.status(400).json({ success: false, error: 'You cannot delete your own account' });
  }

  users.splice(index, 1);
  res.json({ success: true, message: 'User deleted' });
});

// ==================== SCREENING (self-registration + admin review) ====================
const screening = require('./routes/screening')(app, { users, auditLogs, authenticateToken, requireAdmin, IS_PROD, vault, rateLimit, newNfcCardId, EMAIL_RE, JWT_SECRET });

// ==================== AUDIT LOGS ====================

app.get('/admin/audit-logs', authenticateToken, requireAdmin, (req, res) => {
  const { userId, action, severity, page = 1, limit = 50 } = req.query;

  let filtered = [...auditLogs];
  if (userId) filtered = filtered.filter(a => a.userId === userId);
  if (action) filtered = filtered.filter(a => a.action.includes(action));
  if (severity) filtered = filtered.filter(a => a.severity === severity);

  // Sort by createdAt descending
  filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const { page: pg, limit: lim } = parsePaging(page, limit);
  const start = (pg - 1) * lim;
  const end = start + lim;

  res.json({
    success: true,
    data: {
      data: filtered.slice(start, end),
      total: filtered.length,
      page: pg,
      limit: lim,
      totalPages: Math.ceil(filtered.length / lim)
    }
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Optional admin bootstrap from environment (no credentials in source)
if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
  const adminEmail = process.env.ADMIN_EMAIL.trim().toLowerCase();
  if (process.env.ADMIN_PASSWORD.length < 12) {
    console.error('ADMIN_PASSWORD must be at least 12 characters; admin not created');
  } else if (!users.some(u => u.email === adminEmail)) {
    users.push({
      id: `usr_${crypto.randomUUID()}`,
      name: 'Administrator',
      email: adminEmail,
      password: bcrypt.hashSync(process.env.ADMIN_PASSWORD, 12),
      phone: null,
      role: 'admin',
      nfcCardId: null,
      avatar: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    console.log(`Admin account bootstrapped for ${adminEmail}`);
  }
}

// 404 for unknown routes
app.use((req, res) => {
  res.status(404).json({ success: false, error: 'Not found' });
});

// Central error handler: log details server-side, never leak stack traces or internals
app.use((err, req, res, next) => {
  if (err.name === 'MulterError') {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ success: false, error: err.code === 'LIMIT_FILE_SIZE' ? 'File too large (max 10 MB)' : 'Invalid upload' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, error: 'Request too large' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, error: 'Malformed JSON' });
  }
  const errorId = crypto.randomUUID();
  console.error(`[${errorId}]`, IS_PROD ? err.message : err);
  res.status(500).json({ success: false, error: 'Internal server error', errorId });
});

app.listen(PORT, () => {
  console.log(`Healthcare NFC API running on http://localhost:${PORT}`);
  if (!IS_PROD) console.log('Development mode: OTP and verification codes are printed to this console.');
});
