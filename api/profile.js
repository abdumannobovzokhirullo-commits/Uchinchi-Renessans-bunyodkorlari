const sec = require('./_security');

const KEY_MEMBERS = 'bunyodkor:members';

module.exports = async function handler(req, res) {
  sec.setSecurityHeaders(res, 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');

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
<title>Bunyodkor profili | bunyodkorlar.uz</title>
<meta http-equiv="refresh" content="0;url=/bunyodkorlar_sahifasi.html${id ? '#member-' + encodeURIComponent(id) : ''}">
</head><body><p>Yuklanmoqda... <a href="/bunyodkorlar_sahifasi.html">Yoshlarimiz sahifasiga o‘tish</a></p></body></html>`);
    return;
  }

  const name = sec.escapeHtml(member.name);
  const soha = sec.escapeHtml(member.soha || "Ta'lim");
  const region = sec.escapeHtml(member.region || "O‘zbekiston");
  const shior = sec.escapeHtml(member.shior || '');
  const quote = sec.escapeHtml(member.quote || '');
  const imgUrl = member.image && /^https?:\/\//i.test(member.image)
    ? member.image
    : ('https://bunyodkorlar.uz/' + String(member.image || 'images/renessans-logo.png').replace(/^\/+/, ''));
  const canonical = `https://bunyodkorlar.uz/bunyodkor/${encodeURIComponent(member.id)}`;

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
        mainEntity: {
          '@type': 'Person',
          name: member.name,
          alternateName: altNames,
          description: member.shior || bioPlain || `${member.name} — O‘zbekistonning faol bunyodkor yoshlaridan biri.`,
          image: imgUrl,
          jobTitle: `${member.soha || "Ta’lim"} yo‘nalishi bunyodkori`,
          homeLocation: { '@type': 'Place', name: `${member.region || "O‘zbekiston"}, Uzbekistan` },
          nationality: { '@type': 'Country', name: 'Uzbekistan' },
          knowsAbout: member.soha || "Ta’lim",
          memberOf: {
            '@type': 'Organization',
            name: '«Uchinchi Renessans bunyodkorlari» ensiklopediyasi',
            url: 'https://bunyodkorlar.uz'
          },
          url: canonical
        },
        publisher: {
          '@type': 'Organization',
          name: '«Uchinchi Renessans bunyodkorlari» ensiklopediyasi',
          url: 'https://bunyodkorlar.uz',
          logo: 'https://bunyodkorlar.uz/images/renessans-logo.png'
        }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Bosh sahifa', item: 'https://bunyodkorlar.uz/' },
          { '@type': 'ListItem', position: 2, name: 'Yoshlarimiz', item: 'https://bunyodkorlar.uz/yoshlarimiz' },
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
  <title>${name} — «Uchinchi Renessans bunyodkorlari» ensiklopediyasi | bunyodkorlar.uz</title>
  <meta name="description" content="${metaDesc}">
  <meta name="keywords" content="${name}, ${soha}, ${region}, Uchinchi Renessans bunyodkorlari, bunyodkorlar.uz, O‘zbekiston yoshlari">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="${canonical}">
  <meta property="og:type" content="profile">
  <meta property="og:site_name" content="«Uchinchi Renessans bunyodkorlari» ensiklopediyasi">
  <meta property="og:title" content="${name} | bunyodkorlar.uz">
  <meta property="og:description" content="${metaDesc}">
  <meta property="og:image" content="${sec.escapeHtml(imgUrl)}">
  <meta property="og:url" content="${canonical}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${name} | bunyodkorlar.uz">
  <meta name="twitter:description" content="${metaDesc}">
  <link rel="icon" type="image/png" href="/images/renessans-logo.png">
  <script>(function(){var t=localStorage.getItem('uzb_theme')||'light';document.documentElement.setAttribute('data-theme',t);document.documentElement.classList.toggle('dark',t==='dark');})();</script>
  <link rel="stylesheet" href="/css/design-system.css">
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
  <main class="container" style="padding:48px 20px 72px;max-width:920px;">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:24px;">
      <a href="/yoshlarimiz" class="btn btn-outline btn-sm">&larr; Barcha yoshlarimiz</a>
      <a href="/ariza" class="btn btn-primary btn-sm">Ariza qoldirish &rarr;</a>
    </div>
    <article class="form-card" style="padding:36px;">
      <div style="display:flex;gap:28px;align-items:center;flex-wrap:wrap;margin-bottom:26px;padding-bottom:24px;border-bottom:1px solid var(--border);">
        <img src="${sec.escapeHtml(imgUrl)}" alt="${name}" style="width:136px;height:136px;border-radius:20px;object-fit:cover;object-position:top;border:2px solid var(--border-strong);">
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
