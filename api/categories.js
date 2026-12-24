const sec = require('./_security');

const KEY_CATS = 'bunyodkor:categories';

module.exports = async function handler(req, res) {
  sec.setSecurityHeaders(res);
  const cfg = sec.getRedisConfig();

  if (req.method === 'GET') {
    if (!cfg) return res.status(200).json({ ok: true, mode: 'local', items: [] });
    try {
      const raw = await sec.redisCmd(cfg, ['GET', KEY_CATS]);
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
      body = sec.parseBodySafe(req, 4096);
    } catch (_) {
      return res.status(400).json({ ok: false, error: 'Noto‘g‘ri so‘rov' });
    }

    try {
      const raw = await sec.redisCmd(cfg, ['GET', KEY_CATS]);
      let arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) arr = [];

      if (req.method === 'DELETE') {
        const key = sec.sanitizeText(body.key, 60).toLowerCase();
        arr = arr.filter(c => String(c.key || '').toLowerCase() !== key);
      } else if (body.category) {
        const label = sec.sanitizeText(body.category.label || body.category.key, 60);
        const key = sec.sanitizeText(body.category.key || label, 60);
        if (label && !arr.some(c => String(c.key || '').toLowerCase() === key.toLowerCase())) {
          arr.push({ key, label, custom: true });
        }
      }

      await sec.redisCmd(cfg, ['SET', KEY_CATS, JSON.stringify(arr.slice(0, 100))]);
      return res.status(200).json({ ok: true, mode: 'cloud', count: arr.length });
    } catch (_) {
      return res.status(500).json({ ok: false, error: 'Storage write error' });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
};
