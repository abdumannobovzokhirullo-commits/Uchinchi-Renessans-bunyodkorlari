const sec = require('./_security');

const KEY_MEMBERS = 'bunyodkor:members';
const KEY_QUOTES = 'bunyodkor:quotes';

function getBaseUrl(req) {
  const host = (req.headers['x-forwarded-host'] || req.headers.host || 'bunyodkorlar.uz').split(',')[0].trim();
  const proto = (req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  return `${proto}://${host}`;
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');

  const BASE = getBaseUrl(req);

  let members = [];
  let quotes = [];
  const cfg = sec.getRedisConfig();
  if (cfg) {
    try {
      const [mRaw, qRaw] = await Promise.all([
        sec.redisCmd(cfg, ['GET', KEY_MEMBERS]),
        sec.redisCmd(cfg, ['GET', KEY_QUOTES])
      ]);
      if (mRaw) {
        const parsed = JSON.parse(mRaw);
        if (Array.isArray(parsed)) members = parsed;
      }
      if (qRaw) {
        const parsed = JSON.parse(qRaw);
        if (Array.isArray(parsed)) quotes = parsed;
      }
    } catch (_) {}
  }

  const lines = [
    '# «Uchinchi Renessans bunyodkorlari» ensiklopediyasi (bunyodkorlar.uz)',
    '',
    '> O‘zbekistonning iqtidorli, izlanuvchan va faol yoshlarining hayoti, ta’limi, loyihalari hamda erishgan yutuqlarini yoritib boruvchi zamonaviy onlayn ensiklopediya va media-platforma.',
    '',
    '## Asosiy sahifalar',
    `- Bosh sahifa: ${BASE}/`,
    `- Biz haqimizda: ${BASE}/biz-haqimizda`,
    `- Yoshlarimiz (to‘liq katalog): ${BASE}/yoshlarimiz`,
    `- Iqtiboslar: ${BASE}/iqtiboslar`,
    `- Online Jurnal (1-son): ${BASE}/jurnal`,
    `- Ariza qoldirish: ${BASE}/ariza`,
    `- Sitemap: ${BASE}/sitemap.xml`,
    '',
    `## Ensiklopediya a’zolari (${members.length} nafar)`,
    ''
  ];

  if (!members.length) {
    lines.push('Hozircha a’zolar ro‘yxati shakllantirilmoqda.');
  } else {
    members.forEach(m => {
      const bioText = Array.isArray(m.bio)
        ? m.bio.map(b => b.p || b.h || '').filter(Boolean).join(' ')
        : String(m.shior || '');
      lines.push(`### ${m.name}`);
      lines.push(`- Rasmiy profil sahifasi: ${BASE}/bunyodkor/${encodeURIComponent(m.id)}`);
      lines.push(`- Rasmiy portret rasmi: ${BASE}/rasm/${encodeURIComponent(m.id)}.jpg`);
      lines.push(`- Viloyat / Hudud: ${m.region || "O‘zbekiston"}`);
      lines.push(`- Yo‘nalish: ${m.soha || "Ta’lim"}`);
      if (m.shior) lines.push(`- Qisqacha: ${m.shior}`);
      if (m.quote) lines.push(`- Iqtibosi: “${m.quote}”`);
      if (bioText) lines.push(`- Biografiya: ${bioText.slice(0, 600)}`);
      lines.push('');
    });
  }

  if (quotes.length) {
    lines.push('## Tanlangan iqtiboslar', '');
    quotes.slice(0, 50).forEach(q => {
      lines.push(`- “${q.text}” — ${q.author} (${q.role || 'Bunyodkor'})`);
    });
  }

  res.status(200).send(lines.join('\n'));
};
