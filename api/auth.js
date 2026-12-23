const sec = require('./_security');

module.exports = async function handler(req, res) {
  sec.setSecurityHeaders(res);

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const ip = sec.getClientIp(req);
  if (!sec.checkRateLimit('auth:' + ip, 8, 15 * 60 * 1000)) {
    return res.status(429).json({ ok: false, error: 'Juda ko‘p urinish. 15 daqiqadan so‘ng qayta urinib ko‘ring.' });
  }

  let body;
  try {
    body = sec.parseBodySafe(req, 2048);
  } catch (_) {
    return res.status(400).json({ ok: false, error: 'Noto‘g‘ri so‘rov' });
  }

  const username = sec.sanitizeText(body.username, 64);
  const password = String(body.password || '').slice(0, 64);

  if (!sec.verifyCredentials(username, password)) {
    return res.status(401).json({ ok: false, error: 'Login yoki parol noto‘g‘ri' });
  }

  const token = sec.signSessionToken(username);
  return res.status(200).json({
    ok: true,
    token,
    admin: 'Omadbek',
    mode: sec.getRedisConfig() ? 'cloud' : 'local'
  });
};
