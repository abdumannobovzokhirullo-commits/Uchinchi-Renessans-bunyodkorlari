const crypto = require('crypto');

const ADMIN_CRED_HASH = '1ac1866644d63c25d87b703b3d5790552715032be37dd0f6166e6eaf334c4447';
const SIGNING_SECRET = process.env.ADMIN_SESSION_SECRET || crypto.createHash('sha256').update(ADMIN_CRED_HASH + '::bunyodkor-uz-v2').digest('hex');

const rateMap = new Map();

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.length) return xff.split(',')[0].trim().slice(0, 64);
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

function checkRateLimit(key, maxReqs, windowMs) {
  const now = Date.now();
  const entry = rateMap.get(key) || { count: 0, resetAt: now + windowMs };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + windowMs;
  }
  entry.count += 1;
  rateMap.set(key, entry);
  if (rateMap.size > 2000) {
    for (const [k, v] of rateMap.entries()) {
      if (now > v.resetAt) rateMap.delete(k);
    }
  }
  return entry.count <= maxReqs;
}

function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch (_) {
    return false;
  }
}

function verifyCredentials(username, password) {
  const u = String(username || '').trim().slice(0, 64);
  const p = String(password || '').slice(0, 64);
  const computed = crypto.createHash('sha256').update(`renessans::${u}::${p}`).digest('hex');
  return safeEqualHex(computed, ADMIN_CRED_HASH);
}

function signSessionToken(username) {
  const payload = Buffer.from(JSON.stringify({
    sub: String(username || 'Omadbek'),
    iat: Date.now(),
    exp: Date.now() + 24 * 60 * 60 * 1000
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SIGNING_SECRET).update(payload).digest('base64url');
  if (!safeEqualHex(sig, expected)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data && typeof data.exp === 'number' && Date.now() < data.exp;
  } catch (_) {
    return false;
  }
}

function isAdminAuthorized(req) {
  const authHeader = String(req.headers.authorization || '');
  if (authHeader.startsWith('Bearer ')) {
    if (verifySessionToken(authHeader.slice(7).trim())) return true;
  }
  const tokenHeader = String(req.headers['x-admin-token'] || '').trim();
  if (tokenHeader && verifySessionToken(tokenHeader)) return true;
  return false;
}

function sanitizeText(str, maxLen = 250) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/data\s*:\s*text\/html/gi, '')
    .trim()
    .slice(0, maxLen);
}

function sanitizeUrl(url, fallback = 'images/renessans-logo.png') {
  if (typeof url === 'string' && /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(url.trim()) && url.length <= 500000) {
    return url.trim();
  }
  const clean = sanitizeText(url, 400);
  if (!clean) return fallback;
  if (/^(https?:\/\/|images\/)/i.test(clean) && !/["'<>`\s]/.test(clean)) return clean;
  return fallback;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getRedisConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/+$/, ''), token } : null;
}

async function redisCmd(cfg, args) {
  const res = await fetch(cfg.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(args)
  });
  if (!res.ok) throw new Error('Redis HTTP ' + res.status);
  const data = await res.json();
  return data.result;
}

function parseBodySafe(req, maxBytes = 16384) {
  if (req.body && typeof req.body === 'object') {
    const rawSize = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
    if (rawSize > maxBytes) throw new Error('PAYLOAD_TOO_LARGE');
    return req.body;
  }
  const str = String(req.body || '{}');
  if (Buffer.byteLength(str, 'utf8') > maxBytes) throw new Error('PAYLOAD_TOO_LARGE');
  return JSON.parse(str);
}

function setSecurityHeaders(res, contentType = 'application/json; charset=utf-8') {
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

module.exports = {
  getClientIp,
  checkRateLimit,
  verifyCredentials,
  signSessionToken,
  verifySessionToken,
  isAdminAuthorized,
  sanitizeText,
  sanitizeUrl,
  escapeHtml,
  getRedisConfig,
  redisCmd,
  parseBodySafe,
  setSecurityHeaders
};
