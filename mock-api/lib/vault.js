// Encrypted file vault: content-type sniffing + AES-256-GCM at rest.
// Files are stored as <id>.bin = iv(12) | authTag(16) | ciphertext, outside any web root.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data', 'vault');
fs.mkdirSync(DATA_DIR, { recursive: true });

const MAX_BYTES = 10 * 1024 * 1024;

function loadKey(isProd) {
  const hex = process.env.FILE_ENCRYPTION_KEY;
  if (hex && /^[0-9a-fA-F]{64}$/.test(hex)) return Buffer.from(hex, 'hex');
  if (isProd) {
    console.error('FATAL: FILE_ENCRYPTION_KEY (64 hex chars) must be set in production');
    process.exit(1);
  }
  return crypto.randomBytes(32); // dev: per-process key (metadata is in-memory too)
}

// Identify the real type from magic bytes; the client-supplied MIME type is never trusted.
const SIGNATURES = [
  { mime: 'application/pdf', ext: 'pdf', type: 'pdf', test: b => b.subarray(0, 5).toString('latin1') === '%PDF-' },
  { mime: 'image/png', ext: 'png', type: 'image', test: b => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: 'image/jpeg', ext: 'jpg', type: 'image', test: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'application/dicom', ext: 'dcm', type: 'image', test: b => b.length > 132 && b.subarray(128, 132).toString('latin1') === 'DICM' },
];

function sniff(buffer, allowed) {
  const match = SIGNATURES.find(s => s.test(buffer));
  if (!match) return null;
  if (allowed && !allowed.includes(match.mime)) return null;
  return match;
}

function createVault({ isProd }) {
  const key = loadKey(isProd);

  function store(buffer) {
    const id = crypto.randomUUID();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const ciphertext = Buffer.concat([cipher.update(buffer), cipher.final()]);
    fs.writeFileSync(path.join(DATA_DIR, `${id}.bin`), Buffer.concat([iv, cipher.getAuthTag(), ciphertext]), { mode: 0o600 });
    return { blobId: id, sha256: crypto.createHash('sha256').update(buffer).digest('hex') };
  }

  function read(blobId) {
    if (!/^[0-9a-f-]{36}$/.test(blobId)) throw new Error('bad blob id');
    const raw = fs.readFileSync(path.join(DATA_DIR, `${blobId}.bin`));
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
  }

  function remove(blobId) {
    if (!/^[0-9a-f-]{36}$/.test(blobId)) return;
    fs.rmSync(path.join(DATA_DIR, `${blobId}.bin`), { force: true });
  }

  return { store, read, remove };
}

/** Send a decrypted file as a download that the browser will never render inline. */
function sendFile(res, buffer, { mimeType, filename }) {
  const safeName = String(filename || 'file').replace(/[^\w.\- ]+/g, '_').slice(0, 120);
  res.set({
    'Content-Type': mimeType,
    'Content-Length': String(buffer.length),
    'Content-Disposition': `attachment; filename="${safeName}"`,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  });
  res.end(buffer);
}

module.exports = { createVault, sniff, sendFile, MAX_BYTES };
