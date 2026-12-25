const sec = require('./_security');

const KEY_MEMBERS = 'bunyodkor:members';

module.exports = async function handler(req, res) {
  sec.setSecurityHeaders(res);
  const cfg = sec.getRedisConfig();

  if (req.method === 'GET') {
    if (!cfg) {
      return res.status(200).json({ ok: true, mode: 'local', items: [] });
    }
    try {
      const raw = await sec.redisCmd(cfg, ['GET', KEY_MEMBERS]);
      const items = raw ? JSON.parse(raw) : [];
      return res.status(200).json({ ok: true, mode: 'cloud', items: Array.isArray(items) ? items : [] });
    } catch (_) {
      return res.status(500).json({ ok: false, error: 'Storage read error' });
    }
  }

  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE') {
    if (!sec.isAdminAuthorized(req)) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }
    if (!cfg) {
      return res.status(200).json({ ok: true, mode: 'local' });
    }
    let body;
    try {
      body = sec.parseBodySafe(req, 600000);
    } catch (_) {
      return res.status(400).json({ ok: false, error: 'Noto‘g‘ri so‘rov' });
    }
    try {
      const raw = await sec.redisCmd(cfg, ['GET', KEY_MEMBERS]);
      let arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) arr = [];

      if (req.method === 'DELETE') {
        if (body.clearAll) arr = [];
        else if (body.id) arr = arr.filter(m => m.id !== body.id);
      } else if (body.member) {
        const m = body.member;
        const clean = {
          num: m.num || (arr.length + 1),
          id: sec.sanitizeText(m.id, 60) || ('bun-' + Date.now()),
          name: sec.sanitizeText(m.name, 120) || 'Noma’lum',
          soha: sec.sanitizeText(m.soha, 60) || "Ta'lim",
          region: sec.sanitizeText(m.region, 60) || 'Toshkent',
          shior: sec.sanitizeText(m.shior, 260),
          quote: sec.sanitizeText(m.quote, 260),
          image: sec.sanitizeUrl(m.image, 'images/renessans-logo.png'),
          facts: Array.isArray(m.facts)
            ? m.facts.slice(0, 12).map(([k, v]) => [sec.sanitizeText(k, 60), sec.sanitizeText(v, 180)])
            : [],
          bio: Array.isArray(m.bio)
            ? m.bio.slice(0, 20).map(b => b.h ? { h: sec.sanitizeText(b.h, 160) } : { p: sec.sanitizeText(b.p, 1500) })
            : [{ p: sec.sanitizeText(m.shior, 260) }],
          date: sec.sanitizeText(m.date, 30) || new Date().toLocaleDateString('ru-RU')
        };
        const idx = arr.findIndex(x => x.id === clean.id);
        if (idx >= 0) arr[idx] = clean;
        else arr.unshift(clean);
      }

      await sec.redisCmd(cfg, ['SET', KEY_MEMBERS, JSON.stringify(arr.slice(0, 1000))]);
      return res.status(200).json({ ok: true, mode: 'cloud', count: arr.length });
    } catch (_) {
      return res.status(500).json({ ok: false, error: 'Storage write error' });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
};
