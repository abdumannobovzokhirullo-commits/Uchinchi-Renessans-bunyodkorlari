const sec = require('./_security');

const KEY_MEMBERS = 'bunyodkor:members';

function getBaseUrl(req) {
  const host = (req.headers['x-forwarded-host'] || req.headers.host || 'bunyodkorlar.uz').split(',')[0].trim();
  const proto = (req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  return `${proto}://${host}`;
}

module.exports = async function handler(req, res) {
  sec.setSecurityHeaders(res, 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');

  const BASE = getBaseUrl(req);
  const id = sec.sanitizeText((req.query && req.query.id) || '', 80);
  const cfg = sec.getRedisConfig();
  let member = null;

  if (cfg && id) {
    try {
      const raw = await sec.redisCmd(cfg, ['GET', KEY_MEMBERS]);
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) {
        member = list.find(m => m.id === id) || null;
      }
    } catch (_) {}
  }

  if (!member) {
    res.status(200).send(`<!DOCTYPE html>
<html lang="uz"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Bunyodkor profili | «Uchinchi Renessans bunyodkorlari»</title>
<meta http-equiv="refresh" content="0;url=/profil?id=${encodeURIComponent(id)}">
</head><body><p>Yuklanmoqda... <a href="/yoshlarimiz">Yoshlarimiz sahifasiga o‘tish</a></p></body></html>`);
    return;
  }

  const name = sec.escapeHtml(member.name);
  const soha = sec.escapeHtml(member.soha || "Ta’lim");
  const region = sec.escapeHtml(member.region || "O‘zbekiston");
  const shior = sec.escapeHtml(member.shior || '');
  const quote = sec.escapeHtml(member.quote || '');
  const canonical = `${BASE}/bunyodkor/${encodeURIComponent(member.id)}`;
  const photoUrl = `${BASE}/rasm/${encodeURIComponent(member.id)}.jpg`;

  const bioHtml = (Array.isArray(member.bio) ? member.bio : [])
    .map(b => b.h ? `<h2>${sec.escapeHtml(b.h)}</h2>` : `<p>${sec.escapeHtml(b.p)}</p>`)
    .join('');
  const bioPlain = (Array.isArray(member.bio) ? member.bio : [])
    .map(b => b.p || b.h || '').filter(Boolean).join(' ').slice(0, 300);
  const metaDesc = sec.escapeHtml(`${member.name} — ${member.region || "O‘zbekiston"}, ${member.soha || "Ta’lim"} yo‘nalishi bunyodkori. ${member.shior || bioPlain}`);

  const altNames = Array.from(new Set([
    member.name,
    String(member.name || '').replace(/[‘’']/g, ''),
    `${member.name} ${member.region || ''}`.trim(),
    `${member.name} ${member.soha || ''}`.trim(),
    `${member.name} bunyodkorlar`,
    `${member.name} Uchinchi Renessans`
  ].filter(Boolean)));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ProfilePage',
        url: canonical,
        name: `${member.name} — «Uchinchi Renessans bunyodkorlari» ensiklopediyasi`,
        inLanguage: 'uz',
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: photoUrl,
          contentUrl: photoUrl,
          caption: `${member.name} — «Uchinchi Renessans bunyodkorlari» ensiklopediyasi`,
          representativeOfPage: true
        },
        mainEntity: {
          '@type': 'Person',
          name: member.name,
          alternateName: altNames,
          description: member.shior || bioPlain || `${member.name} — O‘zbekistonning faol bunyodkor yoshlaridan biri.`,
          image: {
            '@type': 'ImageObject',
            url: photoUrl,
            contentUrl: photoUrl,
            caption: `${member.name} (${member.region || "O‘zbekiston"}, ${member.soha || "Ta’lim"})`
          },
          jobTitle: `${member.soha || "Ta’lim"} yo‘nalishi bunyodkori`,
          homeLocation: { '@type': 'Place', name: `${member.region || "O‘zbekiston"}, Uzbekistan` },
          nationality: { '@type': 'Country', name: 'Uzbekistan' },
          knowsAbout: member.soha || "Ta’lim",
          memberOf: {
            '@type': 'Organization',
            name: '«Uchinchi Renessans bunyodkorlari» ensiklopediyasi',
            url: BASE
          },
          url: canonical
        },
        publisher: {
          '@type': 'Organization',
          name: '«Uchinchi Renessans bunyodkorlari» ensiklopediyasi',
          url: BASE,
          logo: `${BASE}/images/renessans-logo.png`
        }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Bosh sahifa', item: `${BASE}/` },
          { '@type': 'ListItem', position: 2, name: 'Yoshlarimiz', item: `${BASE}/yoshlarimiz` },
          { '@type': 'ListItem', position: 3, name: member.name, item: canonical }
        ]
      }
    ]
  };

  res.status(200).send(`<!DOCTYPE html>
<html lang="uz">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${name} — «Uchinchi Renessans bunyodkorlari» ensiklopediyasi</title>
  <meta name="description" content="${metaDesc}">
  <meta name="keywords" content="${name}, ${soha}, ${region}, Uchinchi Renessans bunyodkorlari, bunyodkorlar.uz, O‘zbekiston yoshlari">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="${canonical}">
  <meta property="og:type" content="profile">
  <meta property="og:site_name" content="«Uchinchi Renessans bunyodkorlari» ensiklopediyasi">
  <meta property="og:title" content="${name} — «Uchinchi Renessans bunyodkorlari»">
  <meta property="og:description" content="${metaDesc}">
  <meta property="og:image" content="${sec.escapeHtml(photoUrl)}">
  <meta property="og:image:alt" content="${name}">
  <meta property="og:url" content="${canonical}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${name} — «Uchinchi Renessans bunyodkorlari»">
  <meta name="twitter:description" content="${metaDesc}">
  <meta name="twitter:image" content="${sec.escapeHtml(photoUrl)}">
  <link rel="icon" type="image/png" href="/images/renessans-logo.png">
  <script>(function(){var t=localStorage.getItem('uzb_theme')||'light';document.documentElement.setAttribute('data-theme',t);document.documentElement.classList.toggle('dark',t==='dark');})();</script>
  <link rel="stylesheet" href="/css/design-system.css?v=20261227">
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
  <main class="container" style="padding:48px 20px 72px;max-width:920px;">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:24px;">
      <a href="/yoshlarimiz" class="btn btn-outline btn-sm">&larr; Barcha yoshlarimiz</a>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <a href="/profil?id=${encodeURIComponent(member.id)}" class="btn btn-outline btn-sm">Guvohnoma (PNG)</a>
        <a href="/ariza" class="btn btn-primary btn-sm">Ariza qoldirish &rarr;</a>
      </div>
    </div>
    <article class="form-card" style="padding:36px;">
      <div style="display:flex;gap:28px;align-items:center;flex-wrap:wrap;margin-bottom:26px;padding-bottom:24px;border-bottom:1px solid var(--border);">
        <figure style="margin:0;text-align:center;">
          <img src="${sec.escapeHtml(photoUrl)}" alt="${name} — «Uchinchi Renessans bunyodkorlari» ensiklopediyasi" title="${name}" width="150" height="150" style="width:150px;height:150px;border-radius:20px;object-fit:cover;object-position:top;border:2px solid var(--border-strong);">
          <figcaption style="font-size:11.5px;color:var(--text-muted);margin-top:6px;">${name}</figcaption>
        </figure>
        <div style="flex:1;min-width:220px;">
          <span class="eyebrow">${soha} • ${region}</span>
          <h1 style="font-family:var(--font-display);font-size:clamp(1.6rem,3vw,2.35rem);margin:10px 0 8px;color:var(--text);">${name}</h1>
          <p style="font-size:15.5px;color:var(--text-secondary);line-height:1.6;">${shior}</p>
        </div>
      </div>
      ${quote ? `<blockquote class="modal-pullquote">“${quote}”</blockquote>` : ''}
      <div class="modal-bio-content">${bioHtml}</div>
    </article>
  </main>
</body>
</html>`);
};
