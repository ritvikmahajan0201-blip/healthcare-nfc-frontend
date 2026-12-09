// Reads vital signs out of an uploaded report.
// Only PDFs with real text are read (no OCR: scanned images need a new library).
// Values are matched with fixed rules and range-checked; the patient reviews them before they are saved.
const zlib = require('zlib');

const MAX_STREAMS = 400;
const MAX_TEXT = 200_000;

// ---------- PDF text ----------

function decodeLiteral(s) {
  return s.replace(/\\([nrtbf()\\]|[0-7]{1,3}|\r?\n)/g, (_, c) => {
    if (c === 'n' || c === 'r') return '\n';
    if (c === 't') return ' ';
    if (c === 'b' || c === 'f') return '';
    if (c === '(' || c === ')' || c === '\\') return c;
    if (/^[0-7]+$/.test(c)) return String.fromCharCode(parseInt(c, 8));
    return ''; // escaped line break
  });
}

function decodeHex(h) {
  const hex = h.replace(/\s+/g, '');
  const bytes = Buffer.from(hex.length % 2 ? hex + '0' : hex, 'hex');
  // Two-byte text (UTF-16BE with BOM) or plain single bytes
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return bytes.subarray(2).swap16().toString('utf16le');
  return bytes.toString('latin1');
}

// Pull shown text out of one content stream: strings drawn with Tj, TJ, ' and "
function textFromContent(content) {
  const out = [];
  const re = /\[((?:\\.|[^\]\\])*)\]\s*TJ|\(((?:\\.|[^)\\])*)\)\s*(?:Tj|'|")|<([0-9A-Fa-f\s]+)>\s*Tj|(ET|T\*|Td|TD|Tm)\b/g;
  let m;
  while ((m = re.exec(content))) {
    if (m[1] !== undefined) {
      // In a TJ array, big negative kerning means a word gap
      const parts = m[1].match(/\((?:\\.|[^)\\])*\)|<[0-9A-Fa-f\s]*>|-?\d+(?:\.\d+)?/g) || [];
      for (const p of parts) {
        if (p[0] === '(') out.push(decodeLiteral(p.slice(1, -1)));
        else if (p[0] === '<') out.push(decodeHex(p.slice(1, -1)));
        else if (Number(p) < -200) out.push(' ');
      }
    } else if (m[2] !== undefined) out.push(decodeLiteral(m[2]));
    else if (m[3] !== undefined) out.push(decodeHex(m[3]));
    else out.push(m[4] === 'ET' || m[4] === 'T*' ? '\n' : ' ');
  }
  return out.join('');
}

function pdfText(buffer) {
  const raw = buffer.toString('latin1');
  const chunks = [];
  const re = /stream\r?\n/g;
  let m;
  let count = 0;
  while ((m = re.exec(raw)) && count++ < MAX_STREAMS) {
    const start = m.index + m[0].length;
    const end = raw.indexOf('endstream', start);
    if (end === -1) break;
    const dict = raw.slice(Math.max(0, m.index - 300), m.index);
    let data = buffer.subarray(start, end);
    if (/FlateDecode/.test(dict.slice(dict.lastIndexOf('<<')))) {
      try { data = zlib.inflateSync(data); } catch {
        try { data = zlib.inflateSync(data, { finishFlush: zlib.constants.Z_SYNC_FLUSH }); } catch { data = null; }
      }
    }
    if (data) {
      const text = textFromContent(data.toString('latin1'));
      if (text.trim()) chunks.push(text);
    }
    re.lastIndex = end;
    if (chunks.join('').length > MAX_TEXT) break;
  }
  return chunks.join('\n').slice(0, MAX_TEXT);
}

// ---------- vitals ----------

// Units and limits the API accepts, shared with the save endpoint
const VITALS = {
  bloodPressure: { label: 'Blood pressure', unit: 'mmHg', min: 50, max: 260, min2: 25, max2: 160 },
  heartRate: { label: 'Heart rate', unit: 'bpm', min: 25, max: 250 },
  spo2: { label: 'Oxygen (SpO2)', unit: '%', min: 50, max: 100 },
  temperature: { label: 'Temperature', unit: '°C', min: 30, max: 45 },
  bloodSugar: { label: 'Blood sugar', unit: 'mg/dL', min: 20, max: 700 },
  cholesterol: { label: 'Total cholesterol', unit: 'mg/dL', min: 50, max: 600 },
  hemoglobin: { label: 'Haemoglobin', unit: 'g/dL', min: 3, max: 25 },
  weight: { label: 'Weight', unit: 'kg', min: 2, max: 400 },
  height: { label: 'Height', unit: 'cm', min: 40, max: 250 },
};

const NUM = '(\\d{1,3}(?:[.,]\\d{1,2})?)';
const GAP = '[^0-9\\n]{0,25}\\n?[^0-9\\n]{0,15}'; // label, then the value on the same or next line

const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const num = s => Number(String(s).replace(',', '.'));

const RULES = [
  {
    type: 'bloodPressure',
    re: new RegExp(`(?:blood\\s*pressure|\\bB\\.?\\s?P\\b)${GAP}(\\d{2,3})\\s*\\/\\s*(\\d{2,3})`, 'i'),
    read: m => ({ value: num(m[1]), value2: num(m[2]) }),
  },
  {
    type: 'heartRate',
    re: new RegExp(`(?:heart\\s*rate|pulse(?:\\s*rate)?|\\bH\\.?R\\b)${GAP}(\\d{2,3})(?![\\d.]|\\s*\\/)`, 'i'),
    read: m => ({ value: num(m[1]) }),
  },
  {
    type: 'spo2',
    re: new RegExp(`(?:SpO\\s?2|SpO₂|oxygen\\s*saturation|O2\\s*sat\\w*)${GAP}${NUM}`, 'i'),
    read: m => ({ value: round(num(m[1])) }),
  },
  {
    type: 'temperature',
    re: new RegExp(`(?:body\\s*temperature|temperature|\\btemp\\b)${GAP}${NUM}\\s*°?\\s*([CF])?\\b`, 'i'),
    read: m => {
      const v = num(m[1]);
      const f = (m[2] || '').toUpperCase() === 'F' || v > 50;
      return { value: round(f ? (v - 32) * 5 / 9 : v) };
    },
  },
  {
    type: 'bloodSugar',
    re: new RegExp(`(?:fasting\\s*(?:blood\\s*)?(?:sugar|glucose)|random\\s*(?:blood\\s*)?(?:sugar|glucose)|blood\\s*(?:sugar|glucose)|plasma\\s*glucose|glucose|\\bFBS\\b|\\bRBS\\b)${GAP}${NUM}\\s*(mg\\s*\\/\\s*dl|mmol\\s*\\/\\s*l)?`, 'i'),
    read: m => {
      const v = num(m[1]);
      const mmol = /mmol/i.test(m[2] || '') || v < 30;
      return { value: Math.round(mmol ? v * 18 : v) };
    },
  },
  {
    type: 'cholesterol',
    re: new RegExp(`(?:total\\s*cholesterol|cholesterol,?\\s*total|serum\\s*cholesterol|cholesterol)${GAP}${NUM}\\s*(mg\\s*\\/\\s*dl|mmol\\s*\\/\\s*l)?`, 'i'),
    read: m => {
      const v = num(m[1]);
      const mmol = /mmol/i.test(m[2] || '') || v < 20;
      return { value: Math.round(mmol ? v * 38.67 : v) };
    },
  },
  {
    type: 'hemoglobin',
    re: new RegExp(`(?:ha?emoglobin|\\bHb\\b|\\bHGB\\b)${GAP}${NUM}\\s*(g\\s*\\/\\s*dl|g\\s*\\/\\s*l)?`, 'i'),
    read: m => {
      const v = num(m[1]);
      const perL = /g\s*\/\s*l/i.test(m[2] || '') && !/dl/i.test(m[2] || '');
      return { value: round(perL || v > 30 ? v / 10 : v) };
    },
  },
  {
    type: 'weight',
    re: new RegExp(`(?:body\\s*weight|weight)${GAP}${NUM}\\s*(kg|kgs|lbs?|pounds)?`, 'i'),
    read: m => {
      const v = num(m[1]);
      return { value: round(/lb|pound/i.test(m[2] || '') ? v * 0.4536 : v) };
    },
  },
  {
    type: 'height',
    re: new RegExp(`height${GAP}${NUM}\\s*(cm|m|in|inches)?\\b`, 'i'),
    read: m => {
      const v = num(m[1]);
      const u = (m[2] || '').toLowerCase();
      return { value: round(u === 'm' || v < 3 ? v * 100 : u.startsWith('in') ? v * 2.54 : v, 0) };
    },
  },
];

/** Check one reading against the limits; returns a clean copy or null */
function validReading(type, value, value2) {
  const spec = VITALS[type];
  if (!spec) return null;
  const v = Number(value);
  if (!Number.isFinite(v) || v < spec.min || v > spec.max) return null;
  if (type === 'bloodPressure') {
    const d = Number(value2);
    if (!Number.isFinite(d) || d < spec.min2 || d > spec.max2 || d >= v) return null;
    return { type, value: Math.round(v), value2: Math.round(d), unit: spec.unit };
  }
  return { type, value: round(v), unit: spec.unit };
}

function findVitals(text) {
  const flat = text.replace(/[ \t\xa0]+/g, ' ');
  const found = [];
  for (const rule of RULES) {
    const m = flat.match(rule.re);
    if (!m) continue;
    const r = rule.read(m);
    const ok = validReading(rule.type, r.value, r.value2);
    if (ok) found.push(ok);
  }
  return found;
}

/** Vitals found in an uploaded file. Never throws: an unreadable report just yields none. */
function readReport(buffer, kind) {
  if (kind.type !== 'pdf') return { readable: false, vitals: [] };
  try {
    const text = pdfText(buffer);
    return { readable: text.trim().length > 0, vitals: findVitals(text) };
  } catch {
    return { readable: false, vitals: [] };
  }
}

module.exports = { readReport, findVitals, pdfText, validReading, VITALS };
