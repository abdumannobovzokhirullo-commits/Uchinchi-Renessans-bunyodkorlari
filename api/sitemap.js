const sec = require('./_security');

const KEY_MEMBERS = 'bunyodkor:members';
const BASE = 'https://bunyodkorlar.uz';

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');

  const staticPages = [
    '/',
    '/biz_haqimizda.html',
    '/bunyodkorlar_sahifasi.html',
    '/iqtiboslar_sahifasi.html',
    '/ariza-qoldrish.html',
    '/page133818413.html',
    '/page132773663.html',
    '/page134230603.html'
  ];

  const memberUrls = [];
  const cfg = sec.getRedisConfig();
  if (cfg) {
    try {
      const raw = await sec.redisCmd(cfg, ['GET', KEY_MEMBERS]);
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) {
        list.forEach(m => {
          if (m && m.id) memberUrls.push(`/bunyodkor/${encodeURIComponent(m.id)}`);
        });
      }
    } catch (_) {}
  }

  const urls = [...staticPages, ...memberUrls].map(p =>
    `  <url><loc>${BASE}${p}</loc><changefreq>weekly</changefreq></url>`
  ).join('\n');

  res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`);
};
