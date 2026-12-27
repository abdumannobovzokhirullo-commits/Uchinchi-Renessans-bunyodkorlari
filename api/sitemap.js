const sec = require('./_security');

const KEY_MEMBERS = 'bunyodkor:members';

function getBaseUrl(req) {
  const host = (req.headers['x-forwarded-host'] || req.headers.host || 'bunyodkorlar.uz').split(',')[0].trim();
  const proto = (req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  return `${proto}://${host}`;
}

function xmlEsc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');

  const BASE = getBaseUrl(req);
  const today = new Date().toISOString().slice(0, 10);
  const staticPages = [
    { path: '/', priority: '1.0', freq: 'daily' },
    { path: '/biz-haqimizda', priority: '0.8', freq: 'monthly' },
    { path: '/yoshlarimiz', priority: '0.9', freq: 'daily' },
    { path: '/iqtiboslar', priority: '0.8', freq: 'weekly' },
    { path: '/ariza', priority: '0.8', freq: 'monthly' },
    { path: '/jurnal', priority: '0.8', freq: 'monthly' },
    { path: '/tavsiyalar', priority: '0.7', freq: 'monthly' },
    { path: '/oferta', priority: '0.5', freq: 'monthly' }
  ];

  const staticXml = staticPages.map(u =>
    `  <url>\n    <loc>${xmlEsc(BASE + u.path)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${u.freq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
  );

  const memberXml = [];
  const cfg = sec.getRedisConfig();
  if (cfg) {
    try {
      const raw = await sec.redisCmd(cfg, ['GET', KEY_MEMBERS]);
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) {
        list.forEach(m => {
          if (m && m.id) {
            const loc = `${BASE}/bunyodkor/${encodeURIComponent(m.id)}`;
            const imgLoc = `${BASE}/rasm/${encodeURIComponent(m.id)}.jpg`;
            const title = `${m.name || 'Bunyodkor'} — «Uchinchi Renessans bunyodkorlari»`;
            const caption = `${m.name || ''} (${m.region || "O‘zbekiston"}, ${m.soha || "Ta’lim"}) — ${m.shior || 'O‘zbekiston bunyodkor yoshlari ensiklopediyasi'}`;
            memberXml.push(
              `  <url>\n    <loc>${xmlEsc(loc)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n    <image:image>\n      <image:loc>${xmlEsc(imgLoc)}</image:loc>\n      <image:title>${xmlEsc(title)}</image:title>\n      <image:caption>${xmlEsc(caption)}</image:caption>\n    </image:image>\n  </url>`
            );
          }
        });
      }
    } catch (_) {}
  }

  res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${[...staticXml, ...memberXml].join('\n')}
</urlset>`);
};
