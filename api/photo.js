const sec = require('./_security');

const KEY_MEMBERS = 'bunyodkor:members';

module.exports = async function handler(req, res) {
  const rawId = sec.sanitizeText((req.query && req.query.id) || '', 100);
  const id = rawId.replace(/\.(jpg|jpeg|png|webp)$/i, '');

  const cfg = sec.getRedisConfig();
  let member = null;

  if (cfg && id) {
    try {
      const raw = await sec.redisCmd(cfg, ['GET', KEY_MEMBERS]);
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) {
        member = list.find(m => m && m.id === id) || null;
      }
    } catch (_) {}
  }

  if (!member || !member.image) {
    res.writeHead(302, { Location: '/images/renessans-logo.png' });
    return res.end();
  }

  const img = String(member.image).trim();
  const dataMatch = img.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i);
  if (dataMatch) {
    const ext = dataMatch[1].toLowerCase() === 'jpg' ? 'jpeg' : dataMatch[1].toLowerCase();
    const buf = Buffer.from(dataMatch[2], 'base64');
    res.setHeader('Content-Type', `image/${ext}`);
    res.setHeader('Content-Length', buf.length);
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(buf);
  }

  if (/^https?:\/\//i.test(img)) {
    res.writeHead(302, { Location: img });
    return res.end();
  }

  const localPath = '/' + img.replace(/^\/+/, '');
  res.writeHead(302, { Location: localPath });
  return res.end();
};
