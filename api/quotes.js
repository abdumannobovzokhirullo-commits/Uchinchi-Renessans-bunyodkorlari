const sec = require('./_security');

const KEY_QUOTES = 'bunyodkor:quotes';

module.exports = async function handler(req, res) {
  sec.setSecurityHeaders(res);
  const cfg = sec.getRedisConfig();

  if (req.method === 'GET') {
    if (!cfg) return res.status(200).json({ ok: true, mode: 'local', items: [] });
    try {
      const raw = await sec.redisCmd(cfg, ['GET', KEY_QUOTES]);
      const items = raw ? JSON.parse(raw) : [];
      return res.status(200).json({ ok: true, mode: 'cloud', items: Array.isArray(items) ? items : [] });
    } catch (_) {
      return res.status(500).json({ ok: false, error: 'Storage read error' });
    }
  }

  if (req.method === 'POST' || req.method === 'DELETE') {
    if (!sec.isAdminAuthorized(req)) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }
    if (!cfg) return res.status(200).json({ ok: true, mode: 'local' });

    let body;
    try {
      body = sec.parseBodySafe(req, 16384);
    } catch (_) {
      return res.status(400).json({ ok: false, error: 'Noto‘g‘ri so‘rov' });
    }

    try {
      const raw = await sec.redisCmd(cfg, ['GET', KEY_QUOTES]);
      let arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) arr = [];

      if (req.method === 'DELETE') {
        if (body.clearAll) arr = [];
        else if (body.id) arr = arr.filter(q => q.id !== body.id);
      } else if (body.quote) {
        const q = body.quote;
        const clean = {
          id: sec.sanitizeText(q.id, 60) || ('qt-' + Date.now()),
          author: sec.sanitizeText(q.author, 120) || 'Noma’lum',
          role: sec.sanitizeText(q.role, 100) || 'Bunyodkor',
          text: sec.sanitizeText(q.text, 500),
          image: sec.sanitizeUrl(q.image, 'images/renessans-logo.png'),
          date: sec.sanitizeText(q.date, 30) || new Date().toLocaleDateString('ru-RU')
        };
        if (clean.text) arr.unshift(clean);
      }

      await sec.redisCmd(cfg, ['SET', KEY_QUOTES, JSON.stringify(arr.slice(0, 500))]);
      return res.status(200).json({ ok: true, mode: 'cloud', count: arr.length });
    } catch (_) {
      return res.status(500).json({ ok: false, error: 'Storage write error' });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
};
