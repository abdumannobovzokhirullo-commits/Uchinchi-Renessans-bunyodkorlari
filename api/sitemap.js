const sec = require('./_security');

const KEY_MEMBERS = 'bunyodkor:members';
const BASE = 'https://bunyodkorlar.uz';

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');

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

  const memberEntries = [];
  const cfg = sec.getRedisConfig();
  if (cfg) {
    try {
      const raw = await sec.redisCmd(cfg, ['GET', KEY_MEMBERS]);
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) {
        list.forEach(m => {
          if (m && m.id) {
            memberEntries.push({
              path: `/bunyodkor/${encodeURIComponent(m.id)}`,
              priority: '0.9',
              freq: 'weekly'
            });
          }
        });
      }
    } catch (_) {}
  }

  const urls = [...staticPages, ...memberEntries].map(u =>
    `  <url>\n    <loc>${BASE}${u.path}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${u.freq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
  ).join('\n');

  res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`);
};
