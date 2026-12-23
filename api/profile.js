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

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: canonical,
    name: `${member.name} — «Uchinchi Renessans bunyodkorlari» ensiklopediyasi`,
    mainEntity: {
      '@type': 'Person',
      name: member.name,
      description: member.shior || `${member.name} — O‘zbekistonning faol bunyodkor yoshlaridan biri.`,
      image: imgUrl,
      homeLocation: { '@type': 'Place', name: `${member.region || "O‘zbekiston"}, Uzbekistan` },
      knowsAbout: member.soha || "Ta'lim",
      url: canonical
    },
    publisher: {
      '@type': 'Organization',
      name: '«Uchinchi Renessans bunyodkorlari» ensiklopediyasi',
      url: 'https://bunyodkorlar.uz'
    }
  };

  res.status(200).send(`<!DOCTYPE html>
<html lang="uz">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${name} — «Uchinchi Renessans bunyodkorlari» ensiklopediyasi | bunyodkorlar.uz</title>
  <meta name="description" content="${name} (${region}, ${soha}) — ${shior}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${canonical}">
  <meta property="og:type" content="profile">
  <meta property="og:title" content="${name} | bunyodkorlar.uz">
  <meta property="og:description" content="${shior}">
  <meta property="og:image" content="${sec.escapeHtml(imgUrl)}">
  <meta property="og:url" content="${canonical}">
  <link rel="icon" type="image/png" href="/images/renessans-logo.png">
  <link rel="stylesheet" href="/css/design-system.css">
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
  <main class="container" style="padding:48px 20px 72px;max-width:920px;">
    <a href="/bunyodkorlar_sahifasi.html" class="btn btn-outline btn-sm" style="margin-bottom:24px;">&larr; Barcha bunyodkorlar</a>
    <article class="form-card" style="padding:36px;">
      <div style="display:flex;gap:28px;align-items:center;flex-wrap:wrap;margin-bottom:26px;padding-bottom:24px;border-bottom:1px solid var(--border);">
        <img src="${sec.escapeHtml(imgUrl)}" alt="${name}" style="width:128px;height:128px;border-radius:20px;object-fit:cover;object-position:top;border:2px solid var(--border-strong);">
        <div style="flex:1;min-width:220px;">
          <span class="eyebrow">${soha} • ${region}</span>
          <h1 style="font-family:var(--font-display);font-size:clamp(1.6rem,3vw,2.3rem);margin:10px 0 8px;color:var(--text);">${name}</h1>
          <p style="font-size:15px;color:var(--text-secondary);line-height:1.6;">${shior}</p>
        </div>
      </div>
      ${quote ? `<blockquote class="modal-pullquote">“${quote}”</blockquote>` : ''}
      <div class="modal-bio-content">${bioHtml}</div>
    </article>
  </main>
</body>
</html>`);
};
