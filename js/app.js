/* ==========================================================================
   O'zbekiston Bunyodkor Yoshlari Ensiklopediyasi - Unified App Engine v3
   ========================================================================== */

(function () {
  const STORAGE_KEY_MEMBERS = 'bunyodkorlar_members';
  const STORAGE_KEY_APPS = 'bunyodkorlar_applications';
  const STORAGE_KEY_QUOTES = 'bunyodkorlar_quotes';
  const STORAGE_KEY_CATS = 'bunyodkorlar_categories';
  const DATA_VERSION_KEY = 'bunyodkorlar_data_ver';
  const CURRENT_DATA_VER = 'v4-clean-empty';
  const FALLBACK_IMG = 'images/renessans-logo.png';

  const REGIONS = [
    'Toshkent', 'Toshkent vil.', 'Samarqand', 'Andijon', 'Farg‘ona', 'Namangan',
    'Buxoro', 'Navoiy', 'Qashqadaryo', 'Surxondaryo', 'Jizzax', 'Sirdaryo',
    'Xorazm', 'Qoraqalpog‘iston'
  ];

  const CATEGORIES = [
    { key: 'all', label: 'Barchasi' },
    { key: "Ta'lim", label: "Ta’lim" },
    { key: 'IT', label: 'IT va Startap' },
    { key: 'Sport', label: 'Sport' },
    { key: 'Valantyorlik', label: 'Volontyorlik' },
    { key: 'Siyosat', label: 'Siyosat' },
    { key: 'OAV', label: 'OAV va Media' },
    { key: 'Tibbiyot', label: 'Tibbiyot' },
    { key: 'Huquq', label: 'Huquq' },
    { key: "San'at", label: "San’at" },
    { key: 'Tashkilot', label: 'Tashkilot' },
    { key: 'Harbiy', label: 'Harbiy' }
  ];

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Strict input sanitizer: neutralizes HTML/SQL/script control payloads & enforces safe max length
  function sanitizeText(str, maxLen = 500) {
    if (str === null || str === undefined) return '';
    let s = String(str)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/<[^>]*>/g, '')
      .replace(/javascript\s*:/gi, '')
      .trim();
    if (maxLen && s.length > maxLen) s = s.slice(0, maxLen);
    return s;
  }

  function sanitizeUrl(url, fallback = FALLBACK_IMG) {
    if (typeof url === 'string' && /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(url.trim()) && url.length <= 500000) {
      return url.trim();
    }
    const clean = sanitizeText(url, 400);
    if (!clean) return fallback;
    if (/^(https?:\/\/|images\/)/i.test(clean) && !/["'<>`]/.test(clean)) {
      return clean;
    }
    return fallback;
  }

  function showToast(message) {
    let el = document.getElementById('appToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'appToast';
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function copyToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(successMsg || 'Nusxalandi!'));
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(successMsg || 'Nusxalandi!');
    }
  }

  // =========================================================================
  // DATA STORAGE
  // =========================================================================
  function getStoredBunyodkorlar() {
    const savedVer = localStorage.getItem(DATA_VERSION_KEY);
    if (savedVer !== CURRENT_DATA_VER) {
      try {
        localStorage.setItem(STORAGE_KEY_MEMBERS, JSON.stringify([]));
        localStorage.setItem(STORAGE_KEY_APPS, JSON.stringify([]));
        localStorage.setItem(DATA_VERSION_KEY, CURRENT_DATA_VER);
      } catch (_) {}
      return [];
    }

    const raw = localStorage.getItem(STORAGE_KEY_MEMBERS);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function getAdminToken() {
    try { return sessionStorage.getItem('uzb_admin_token') || ''; } catch (_) { return ''; }
  }
  function setAdminToken(tok) {
    try {
      if (tok) sessionStorage.setItem('uzb_admin_token', tok);
      else sessionStorage.removeItem('uzb_admin_token');
    } catch (_) {}
  }

  function mergeById(primary, secondary) {
    const map = new Map();
    [...(Array.isArray(primary) ? primary : []), ...(Array.isArray(secondary) ? secondary : [])].forEach(item => {
      if (item && item.id && !map.has(item.id)) map.set(item.id, item);
    });
    return Array.from(map.values());
  }

  async function syncMembersFromCloud() {
    try {
      const res = await fetch('/api/members?_t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return { mode: 'local', items: getStoredBunyodkorlar() };
      const data = await res.json();
      if (data && data.mode === 'cloud' && Array.isArray(data.items)) {
        const local = getStoredBunyodkorlar();
        // Never wipe locally-added admin items with an empty cloud array before admin auto-upload runs
        if (data.items.length === 0 && local.length > 0 && getAdminToken()) {
          return { mode: 'cloud', items: local };
        }
        localStorage.setItem(STORAGE_KEY_MEMBERS, JSON.stringify(data.items));
        localStorage.setItem(DATA_VERSION_KEY, CURRENT_DATA_VER);
        return { mode: 'cloud', items: data.items };
      }
      return { mode: 'local', items: getStoredBunyodkorlar() };
    } catch (_) {
      return { mode: 'local', items: getStoredBunyodkorlar() };
    }
  }

  async function syncApplicationsFromCloud(token) {
    const tok = token || getAdminToken();
    if (!tok) return { mode: 'local', items: getStoredApplications() };
    try {
      const res = await fetch('/api/applications?_t=' + Date.now(), {
        headers: { Authorization: 'Bearer ' + tok },
        cache: 'no-store'
      });
      if (!res.ok) return { mode: 'local', items: getStoredApplications() };
      const data = await res.json();
      if (data && data.mode === 'cloud' && Array.isArray(data.items)) {
        const merged = mergeById(data.items, getStoredApplications());
        localStorage.setItem(STORAGE_KEY_APPS, JSON.stringify(merged));
        localStorage.setItem(DATA_VERSION_KEY, CURRENT_DATA_VER);
        return { mode: 'cloud', items: merged };
      }
      return { mode: 'local', items: getStoredApplications() };
    } catch (_) {
      return { mode: 'local', items: getStoredApplications() };
    }
  }

  function saveBunyodkor(newMember) {
    const members = getStoredBunyodkorlar();
    const safeBio = Array.isArray(newMember.bio)
      ? newMember.bio.slice(0, 20).map(b => b.h ? { h: sanitizeText(b.h, 160) } : { p: sanitizeText(b.p, 1500) })
      : [{ p: sanitizeText(newMember.bio, 1500) || "«Uchinchi Renessans bunyodkorlari» ensiklopediyasi a’zosi." }];
    const enriched = {
      num: members.length + 1,
      id: 'bun-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      name: sanitizeText(newMember.name, 120) || "Noma’lum",
      soha: sanitizeText(newMember.soha, 60) || "Ta'lim",
      region: sanitizeText(newMember.region, 60) || "Toshkent",
      shior: sanitizeText(newMember.shior, 260),
      quote: sanitizeText(newMember.quote, 260),
      image: sanitizeUrl(newMember.image, FALLBACK_IMG),
      facts: Array.isArray(newMember.facts)
        ? newMember.facts.slice(0, 12).map(([k, v]) => [sanitizeText(k, 60), sanitizeText(v, 180)])
        : [],
      bio: safeBio,
      date: sanitizeText(newMember.date, 30) || new Date().toLocaleDateString('ru-RU')
    };
    members.unshift(enriched);
    localStorage.setItem(STORAGE_KEY_MEMBERS, JSON.stringify(members));

    const tok = getAdminToken();
    if (tok) {
      fetch('/api/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
        body: JSON.stringify({ member: enriched })
      }).then(res => {
        if (res.status === 401) showToast('Admin sessiyasi tugadi — qayta kirib sinxronlang!');
        else if (!res.ok) showToast('Bulutga saqlashda xatolik — «Sinxronlash» tugmasini bosing!');
      }).catch(() => {});
    }
    return enriched;
  }

  function updateBunyodkor(updated) {
    const members = getStoredBunyodkorlar();
    const idx = members.findIndex(m => m.id === updated.id);
    if (idx < 0) return saveBunyodkor(updated);
    const safeBio = Array.isArray(updated.bio)
      ? updated.bio.slice(0, 20).map(b => b.h ? { h: sanitizeText(b.h, 160) } : { p: sanitizeText(b.p, 1500) })
      : [{ p: sanitizeText(updated.bio, 1500) || members[idx].shior }];
    const next = {
      ...members[idx],
      name: sanitizeText(updated.name, 120) || members[idx].name,
      soha: sanitizeText(updated.soha, 60) || members[idx].soha,
      region: sanitizeText(updated.region, 60) || members[idx].region,
      shior: sanitizeText(updated.shior, 260),
      quote: sanitizeText(updated.quote, 260),
      image: sanitizeUrl(updated.image, members[idx].image || FALLBACK_IMG),
      facts: Array.isArray(updated.facts) ? updated.facts.slice(0, 12) : members[idx].facts,
      bio: safeBio
    };
    members[idx] = next;
    localStorage.setItem(STORAGE_KEY_MEMBERS, JSON.stringify(members));
    const tok = getAdminToken();
    if (tok) {
      fetch('/api/members', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
        body: JSON.stringify({ member: next })
      }).catch(() => {});
    }
    return next;
  }

  function getStoredQuotes() {
    const raw = localStorage.getItem(STORAGE_KEY_QUOTES);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveQuote(q) {
    const list = getStoredQuotes();
    const item = {
      id: 'qt-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      author: sanitizeText(q.author, 120) || 'Noma’lum',
      role: sanitizeText(q.role, 100) || 'Bunyodkor',
      text: sanitizeText(q.text, 500),
      image: sanitizeUrl(q.image, FALLBACK_IMG),
      date: new Date().toLocaleDateString('ru-RU')
    };
    if (!item.text) return null;
    list.unshift(item);
    localStorage.setItem(STORAGE_KEY_QUOTES, JSON.stringify(list));
    const tok = getAdminToken();
    if (tok) {
      fetch('/api/quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
        body: JSON.stringify({ quote: item })
      }).catch(() => {});
    }
    return item;
  }

  function deleteQuote(id) {
    const list = getStoredQuotes().filter(q => q.id !== id);
    localStorage.setItem(STORAGE_KEY_QUOTES, JSON.stringify(list));
    const tok = getAdminToken();
    if (tok) {
      fetch('/api/quotes', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
        body: JSON.stringify({ id })
      }).catch(() => {});
    }
  }

  function getCustomCategories() {
    const raw = localStorage.getItem(STORAGE_KEY_CATS);
    if (raw === null) {
      return CATEGORIES.filter(c => c.key !== 'all');
    }
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : CATEGORIES.filter(c => c.key !== 'all');
    } catch (_) {
      return CATEGORIES.filter(c => c.key !== 'all');
    }
  }

  function getCategories() {
    return [{ key: 'all', label: 'Barchasi' }, ...getCustomCategories()];
  }

  function saveCategory(labelRaw) {
    const label = sanitizeText(labelRaw, 60);
    if (!label) return null;
    const list = getCustomCategories();
    if (list.some(c => String(c.key || '').toLowerCase() === label.toLowerCase() || String(c.label || '').toLowerCase() === label.toLowerCase())) {
      return null;
    }
    const item = { key: label, label };
    list.push(item);
    localStorage.setItem(STORAGE_KEY_CATS, JSON.stringify(list));
    const tok = getAdminToken();
    if (tok) {
      fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
        body: JSON.stringify({ category: item })
      }).catch(() => {});
    }
    return item;
  }

  function deleteCategory(keyRaw) {
    const key = String(keyRaw || '').toLowerCase();
    const list = getCustomCategories().filter(c => String(c.key || '').toLowerCase() !== key);
    localStorage.setItem(STORAGE_KEY_CATS, JSON.stringify(list));
    const tok = getAdminToken();
    if (tok) {
      fetch('/api/categories', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
        body: JSON.stringify({ key: keyRaw })
      }).catch(() => {});
    }
  }

  async function syncCategoriesFromCloud() {
    try {
      const res = await fetch('/api/categories?_t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return { mode: 'local', items: getCustomCategories() };
      const data = await res.json();
      if (data && data.mode === 'cloud' && Array.isArray(data.items)) {
        if (data.initialized || localStorage.getItem(STORAGE_KEY_CATS) === null) {
          localStorage.setItem(STORAGE_KEY_CATS, JSON.stringify(data.items));
        }
        return { mode: 'cloud', items: getCustomCategories() };
      }
      return { mode: 'local', items: getCustomCategories() };
    } catch (_) {
      return { mode: 'local', items: getCustomCategories() };
    }
  }

  async function syncQuotesFromCloud() {
    try {
      const res = await fetch('/api/quotes?_t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return { mode: 'local', items: getStoredQuotes() };
      const data = await res.json();
      if (data && data.mode === 'cloud' && Array.isArray(data.items)) {
        localStorage.setItem(STORAGE_KEY_QUOTES, JSON.stringify(data.items));
        return { mode: 'cloud', items: data.items };
      }
      return { mode: 'local', items: getStoredQuotes() };
    } catch (_) {
      return { mode: 'local', items: getStoredQuotes() };
    }
  }

  function deleteBunyodkor(id) {
    const members = getStoredBunyodkorlar().filter(m => m.id !== id);
    localStorage.setItem(STORAGE_KEY_MEMBERS, JSON.stringify(members));
    const tok = getAdminToken();
    if (tok) {
      fetch('/api/members', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
        body: JSON.stringify({ id })
      }).catch(() => {});
    }
  }

  function getStoredApplications() {
    if (localStorage.getItem(DATA_VERSION_KEY) !== CURRENT_DATA_VER) {
      getStoredBunyodkorlar();
    }
    const raw = localStorage.getItem(STORAGE_KEY_APPS);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveApplication(appData) {
    const apps = getStoredApplications();
    const safeApp = {
      id: 'app-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      name: sanitizeText(appData.name, 120),
      phone: sanitizeText(appData.phone, 40),
      telegram: sanitizeText(appData.telegram, 80),
      region: sanitizeText(appData.region, 60) || 'Toshkent',
      soha: sanitizeText(appData.soha, 60) || "Ta'lim",
      gender: sanitizeText(appData.gender, 20),
      age: sanitizeText(appData.age, 20),
      promo: sanitizeText(appData.promo, 40).toUpperCase(),
      status: 'kutilmoqda',
      date: sanitizeText(appData.date, 30) || new Date().toLocaleDateString('ru-RU')
    };
    apps.unshift(safeApp);
    localStorage.setItem(STORAGE_KEY_APPS, JSON.stringify(apps));

    fetch('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(safeApp)
    }).catch(() => {});
    return safeApp;
  }

  function updateApplicationStatus(appId, status) {
    const apps = getStoredApplications();
    const found = apps.find(a => a.id === appId);
    if (found) {
      found.status = status;
      localStorage.setItem(STORAGE_KEY_APPS, JSON.stringify(apps));
    }
    const tok = getAdminToken();
    if (tok) {
      fetch('/api/applications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
        body: JSON.stringify({ id: appId, status })
      }).catch(() => {});
    }
  }

  function deleteApplication(appId) {
    const apps = getStoredApplications().filter(a => a.id !== appId);
    localStorage.setItem(STORAGE_KEY_APPS, JSON.stringify(apps));
    const tok = getAdminToken();
    if (tok) {
      fetch('/api/applications', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
        body: JSON.stringify({ id: appId })
      }).catch(() => {});
    }
  }

  function approveAndPublishApplication(appId) {
    const apps = getStoredApplications();
    const app = apps.find(a => a.id === appId);
    if (!app) return false;

    const soha = prompt(`${app.name} uchun soha / yo'nalishni kiriting:`, "Ta'lim");
    if (!soha) return false;
    const shior = prompt(`${app.name} uchun tavsif / shiorni kiriting:`, "O'zbekiston Bunyodkor yoshlari ensiklopediyasi a'zosi.");
    if (!shior) return false;

    saveBunyodkor({
      id: 'bun-' + Date.now(),
      name: app.name,
      soha,
      region: "O‘zbekiston",
      shior,
      quote: shior,
      image: FALLBACK_IMG,
      facts: [
        ["Telegram", app.telegram || "—"],
        ["Telefon", app.phone || "—"],
        ["Yosh guruhi", app.age || "—"],
        ["Jinsi", app.gender || "—"]
      ],
      bio: [{ p: `${app.name} — O‘zbekiston Bunyodkor Yoshlari Ensiklopediyasi a'zosi. Telegram: ${app.telegram || '—'} | Yosh guruhi: ${app.age || '—'}.` }],
      date: new Date().toLocaleDateString('ru-RU')
    });
    updateApplicationStatus(appId, 'tasdiqlandi');
    showToast(`${app.name} tasdiqlandi va ensiklopediyada e'lon qilindi!`);
    return true;
  }

  // =========================================================================
  // SHARED HEADER, MOBILE DRAWER, FOOTER
  // =========================================================================
  function getCurrentPage() {
    const p = (window.location.pathname || '/').replace(/\/+$/, '').toLowerCase();
    if (!p || p === '/' || p === '/index.html' || p === '/bosh-sahifa') return '/bosh-sahifa';
    if (p.includes('biz_haqimizda') || p === '/biz-haqimizda') return '/biz-haqimizda';
    if (p.includes('bunyodkorlar_sahifasi') || p === '/yoshlarimiz') return '/yoshlarimiz';
    if (p.includes('iqtiboslar_sahifasi') || p === '/iqtiboslar') return '/iqtiboslar';
    if (p.includes('page133818413') || p === '/jurnal') return '/jurnal';
    if (p.includes('page132773663') || p === '/tavsiyalar') return '/tavsiyalar';
    if (p.includes('ariza-qoldrish') || p === '/ariza') return '/ariza';
    if (p.includes('page134230603') || p === '/oferta') return '/oferta';
    return p;
  }

  function renderSharedChrome() {
    const current = getCurrentPage();
    const navItems = [
      { href: '/bosh-sahifa', label: 'Bosh sahifa' },
      { href: '/biz-haqimizda', label: 'Biz haqimizda' },
      { href: '/yoshlarimiz', label: 'Yoshlarimiz' },
      { href: '/iqtiboslar', label: 'Iqtiboslar' },
      { href: '/jurnal', label: 'Jurnal' },
      { href: '/tavsiyalar', label: 'Tavsiyalar' }
    ];

    const headerMount = document.getElementById('siteHeaderMount');
    if (headerMount) {
      headerMount.innerHTML = `
        <header class="site-header" id="mainHeader">
          <div class="container header-inner">
            <a href="/bosh-sahifa" class="brand-lockup">
              <div class="brand-mark"><img src="images/renessans-logo.png" alt="Uchinchi Renessans bunyodkorlari"></div>
              <div>
                <span class="brand-name">UCHINCHI RENESSANS</span>
                <span class="brand-tag">Bunyodkorlari ensiklopediyasi</span>
              </div>
            </a>

            <nav aria-label="Asosiy navigatsiya">
              <ul class="nav-links">
                ${navItems.map(item => `
                  <li><a href="${item.href}" class="${current === item.href ? 'active' : ''}">${item.label}</a></li>
                `).join('')}
              </ul>
            </nav>

            <div class="header-actions">
              <button class="theme-icon-btn" type="button" data-theme-toggle aria-pressed="false" onclick="window.UzbEffects && window.UzbEffects.toggleTheme(event)" title="Tungi rejim">
                <span class="theme-ico"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg></span>
              </button>
              <a href="/ariza" class="btn btn-primary btn-sm">Ariza qoldirish</a>
              <button class="burger-btn" type="button" onclick="BunyodkorApp.toggleDrawer(true)" aria-label="Menyu">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
              </button>
            </div>
          </div>
        </header>
        <div class="top-banner">
          <span class="top-banner-pill">bunyodkorlar.uz</span>
          <span>«Uchinchi Renessans bunyodkorlari» ensiklopediyasi — Online Jurnal 1-soni chiqdi!</span>
          <a href="/jurnal">Jurnalni o‘qish &rarr;</a>
        </div>

        <div class="mobile-drawer" id="mobileDrawer">
          <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:18px;border-bottom:1px solid var(--border);">
            <a href="/bosh-sahifa" class="brand-lockup">
              <div class="brand-mark"><img src="images/renessans-logo.png" alt="Logo"></div>
              <div>
                <span class="brand-name">UCHINCHI RENESSANS</span>
                <span class="brand-tag">bunyodkorlar.uz</span>
              </div>
            </a>
            <button class="burger-btn" style="display:inline-flex" type="button" onclick="BunyodkorApp.toggleDrawer(false)">&times;</button>
          </div>
          <div class="mobile-drawer-links">
            ${navItems.map(item => `
              <a href="${item.href}" class="${current === item.href ? 'active' : ''}">${item.label} <span>&rarr;</span></a>
            `).join('')}
            <a href="/ariza" style="color:var(--blue-500);">Ariza qoldirish <span>&rarr;</span></a>
            <a href="/oferta">Ommaviy oferta <span>&rarr;</span></a>
          </div>
          <div style="margin-top:auto;padding-top:20px;border-top:1px solid var(--border);display:flex;justify-content:center;">
            <button class="theme-icon-btn" style="width:48px;height:48px;" type="button" data-theme-toggle onclick="window.UzbEffects && window.UzbEffects.toggleTheme(event)" title="Rejimni almashtirish">
              <span class="theme-ico"></span>
            </button>
          </div>
        </div>
      `;
    }

    const footerMount = document.getElementById('siteFooterMount');
    if (footerMount) {
      footerMount.innerHTML = `
        <footer class="site-footer">
          <div class="container">
            <div class="footer-grid">
              <div>
                <a href="index.html" class="brand-lockup">
                  <div class="brand-mark"><img src="images/renessans-logo.png" alt="Logo"></div>
                  <div>
                    <span class="brand-name" style="color:#fff;">UCHINCHI RENESSANS</span>
                    <span class="brand-tag" style="color:var(--sky-400);">bunyodkorlar.uz</span>
                  </div>
                </a>
                <p class="footer-desc">
                  «Uchinchi Renessans bunyodkorlari» — O‘zbekistonning iqtidorli, izlanuvchan va faol yoshlarining hayoti, ta’limi, loyihalari hamda yutuqlarini yoritib boruvchi onlayn ensiklopediya.
                </p>
                <div class="social-row">
                  <a href="https://t.me/+55l1v9p7uVUwZjky" target="_blank" rel="noopener" class="social-btn">Telegram</a>
                  <a href="https://t.me/Kordinator2026" target="_blank" rel="noopener" class="social-btn">@Kordinator2026</a>
                </div>
              </div>

              <div>
                <div class="footer-col-title">Tezkor sahifalar</div>
                <ul class="footer-links">
                  <li><a href="/bosh-sahifa">Bosh sahifa</a></li>
                  <li><a href="/biz-haqimizda">Biz haqimizda</a></li>
                  <li><a href="/yoshlarimiz">Yoshlarimiz</a></li>
                  <li><a href="/iqtiboslar">Yoshlarimiz iqtiboslari</a></li>
                  <li><a href="/jurnal">Online Jurnal (1-son)</a></li>
                </ul>
              </div>

              <div>
                <div class="footer-col-title">Hujjatlar va Ariza</div>
                <ul class="footer-links">
                  <li><a href="/ariza">Ariza qoldirish</a></li>
                  <li><a href="/oferta">Ommaviy oferta</a></li>
                  <li><a href="/ogohlik">Firibgarlardan ogohlik</a></li>
                  <li><a href="/tavsiyalar">Foydali tavsiyalar</a></li>
                </ul>
              </div>

              <div>
                <div class="footer-col-title">Yangiliklarga a’zo bo‘ling</div>
                <p style="font-size:13.5px;color:#94A3B8;line-height:1.6;">
                  Eng so‘nggi yangiliklar va muvaffaqiyat hikoyalaridan xabardor bo‘ling.
                </p>
                <form class="footer-newsletter-form" onsubmit="event.preventDefault(); BunyodkorApp.subscribeNewsletter(this);">
                  <input type="text" maxlength="100" placeholder="Email yoki @telegram" required>
                  <button type="submit" class="btn btn-primary btn-sm">A’zo bo‘lish</button>
                </form>
              </div>
            </div>

            <div class="footer-bottom">
              <div><span id="secretAdminTrigger" style="cursor:default;user-select:none;">&copy; 2026</span> <strong>«Uchinchi Renessans bunyodkorlari» ensiklopediyasi</strong> (bunyodkorlar.uz). Barcha huquqlar himoyalangan.</div>
              <div style="display:flex;align-items:center;gap:12px;">
                <a href="#top" style="color:var(--sky-400);font-weight:700;">Yuqoriga qaytish &uarr;</a>
                <a href="/boshqaruv" class="footer-admin-stealth" aria-label="Boshqaruv" title="Boshqaruv">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                </a>
              </div>
            </div>
          </div>
        </footer>
      `;
    }

    window.addEventListener('scroll', () => {
      const h = document.getElementById('mainHeader');
      if (h) h.classList.toggle('scrolled', window.scrollY > 20);
    });

    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSpotlight();
      } else if (e.key === 'Escape') {
        closeSpotlight();
        closeMemberModal();
        toggleDrawer(false);
      }
    });
  }

  function toggleDrawer(open) {
    const d = document.getElementById('mobileDrawer');
    if (d) d.classList.toggle('open', open);
  }

  function subscribeNewsletter(form) {
    form.reset();
    showToast("Rahmat! Yangiliklarimizga muvaffaqiyatli a'zo bo‘ldingiz.");
  }

  // =========================================================================
  // SMART UZBEK FUZZY & FULL-TEXT SEARCH (Latin + Cyrillic + Typo-Tolerant)
  // =========================================================================
  const CYR_MAP = {
    'а':'a','б':'b','в':'v','г':'g','ғ':'g','д':'d','е':'e','ё':'yo','ж':'j','з':'z',
    'и':'i','й':'y','к':'k','қ':'q','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r',
    'с':'s','т':'t','у':'u','ў':'o','ф':'f','х':'x','ҳ':'h','ц':'s','ч':'ch','ш':'sh',
    'щ':'sh','ъ':'','ы':'i','ь':'','э':'e','ю':'yu','я':'ya'
  };

  function normalizeSearchText(str) {
    let s = String(str || '').toLowerCase();
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      out += CYR_MAP[ch] !== undefined ? CYR_MAP[ch] : ch;
    }
    return out
      .replace(/[‘’`´ʼ']/g, '')
      .replace(/h/g, 'x')
      .replace(/k/g, 'q')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function editDistance(a, b, maxDist) {
    if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
    const prev = new Array(b.length + 1);
    const curr = new Array(b.length + 1);
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      curr[0] = i;
      let rowMin = curr[0];
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
        if (curr[j] < rowMin) rowMin = curr[j];
      }
      if (rowMin > maxDist) return maxDist + 1;
      for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
    }
    return prev[b.length];
  }

  function getMemberSearchBlob(m) {
    const bioStr = Array.isArray(m.bio) ? m.bio.map(b => b.p || b.h || '').join(' ') : String(m.bio || '');
    const factsStr = Array.isArray(m.facts) ? m.facts.map(f => f.join(' ')).join(' ') : '';
    const commonTags = 'bunyodkor yoshlar oquvchi talaba ensiklopediya renessans uchinchi renessans ozbekiston iqtidorli biografiya profil';
    return normalizeSearchText([m.name, m.soha, m.region, m.shior, m.quote, bioStr, factsStr, commonTags].join(' '));
  }

  function scoreMemberMatch(m, rawQuery) {
    const nq = normalizeSearchText(rawQuery);
    if (!nq) return 1;
    const tokens = nq.split(' ').filter(Boolean);
    if (!tokens.length) return 1;

    const nameNorm = normalizeSearchText(m.name);
    const blob = getMemberSearchBlob(m);
    const words = blob.split(' ').filter(w => w.length >= 2);
    let score = 0;

    for (let t = 0; t < tokens.length; t++) {
      const tok = tokens[t];
      if (nameNorm.includes(tok)) {
        score += 10;
        continue;
      }
      if (blob.includes(tok)) {
        score += 5;
        continue;
      }
      if (tok.length >= 3) {
        const maxD = tok.length >= 7 ? 2 : 1;
        let matched = false;
        for (let i = 0; i < words.length; i++) {
          const w = words[i];
          if (w.startsWith(tok.slice(0, 3)) && w.length >= tok.length - 1) {
            if (editDistance(tok, w.slice(0, tok.length + 1), maxD) <= maxD || editDistance(tok, w, maxD) <= maxD) {
              matched = true;
              break;
            }
          } else if (editDistance(tok, w, maxD) <= maxD) {
            matched = true;
            break;
          }
        }
        if (matched) {
          score += 2;
          continue;
        }
      }
      return 0;
    }
    return score;
  }

  function smartFilterMembers(members, rawQuery) {
    const q = (rawQuery || '').trim();
    if (!q) return members;
    const scored = [];
    for (let i = 0; i < members.length; i++) {
      const s = scoreMemberMatch(members[i], q);
      if (s > 0) scored.push({ m: members[i], s });
    }
    scored.sort((a, b) => b.s - a.s);
    return scored.map(x => x.m);
  }

  // =========================================================================
  // GLOBAL SPOTLIGHT SEARCH (CTRL+K)
  // =========================================================================
  function openSpotlight(initialQuery) {
    let modal = document.getElementById('spotlightModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'spotlightModal';
      modal.className = 'modal-backdrop';
      modal.addEventListener('click', e => { if (e.target === modal) closeSpotlight(); });
      modal.innerHTML = `
        <div class="spotlight-box">
          <div class="spotlight-input-wrap">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2563EB" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input id="spotlightInput" type="text" placeholder="Ism, soha, universitet yoki viloyat bo‘yicha qidiring (187+ bunyodkor)...">
            <button type="button" onclick="BunyodkorApp.closeSpotlight()" style="background:none;border:none;color:var(--text-muted);font-size:22px;cursor:pointer;">&times;</button>
          </div>
          <div class="spotlight-results" id="spotlightResults"></div>
        </div>
      `;
      document.body.appendChild(modal);
      document.getElementById('spotlightInput').addEventListener('input', e => renderSpotlightResults(e.target.value));
    }
    modal.classList.add('open');
    const inp = document.getElementById('spotlightInput');
    inp.value = initialQuery || '';
    renderSpotlightResults(inp.value);
    setTimeout(() => inp.focus(), 50);
  }

  function closeSpotlight() {
    const modal = document.getElementById('spotlightModal');
    if (modal) modal.classList.remove('open');
  }

  function renderSpotlightResults(query) {
    const box = document.getElementById('spotlightResults');
    if (!box) return;
    const members = getStoredBunyodkorlar();
    const q = (query || '').trim();
    const list = q ? smartFilterMembers(members, q).slice(0, 18) : members.slice(0, 8);

    if (!list.length) {
      box.innerHTML = `<div style="padding:28px;text-align:center;color:var(--text-muted);">Hech narsa topilmadi. Boshqa so‘z bilan urinib ko‘ring.</div>`;
      return;
    }

    box.innerHTML = list.map(m => `
      <div class="spotlight-item" onclick="BunyodkorApp.closeSpotlight(); BunyodkorApp.openMemberModal('${escapeHtml(m.id)}')">
        <img src="${escapeHtml(m.image || FALLBACK_IMG)}" alt="${escapeHtml(m.name)}" onerror="this.src='${FALLBACK_IMG}'">
        <div style="flex:1;min-width:0;">
          <div class="spotlight-item-name">${escapeHtml(m.name)}</div>
          <div class="spotlight-item-sub">${escapeHtml(m.soha)} • ${escapeHtml(m.region || "O‘zbekiston")} — ${escapeHtml(m.shior)}</div>
        </div>
        <span style="color:var(--blue-600);font-weight:700;">&rarr;</span>
      </div>
    `).join('');
  }

  // =========================================================================
  // SPLIT-SCREEN BIOGRAPHY MODAL
  // =========================================================================
  function openMemberModal(id) {
    if (!id) return;
    window.location.href = `/profil?id=${encodeURIComponent(id)}`;
  }

  function closeMemberModal() {
    const modal = document.getElementById('memberProfileModal');
    if (modal) modal.classList.remove('open');
    document.body.style.overflow = '';
  }

  function openRandomMember() {
    const members = getStoredBunyodkorlar();
    if (!members.length) {
      showToast("Hozircha o‘quvchilar ro‘yxati bo‘sh!");
      return;
    }
    const pick = members[Math.floor(Math.random() * members.length)];
    openMemberModal(pick.id);
  }

  // =========================================================================
  // DIRECTORY RENDERER
  // =========================================================================
  const dirState = { category: 'all', region: 'all', query: '', limit: 12, isFullPage: false, view: 'grid' };

  function initDirectory(options = {}) {
    const grid = document.getElementById('bunyodkorlarGrid');
    if (!grid) return;

    dirState.isFullPage = !!options.fullPage;
    dirState.limit = options.initialLimit || (dirState.isFullPage ? 24 : 12);

    const params = new URLSearchParams(window.location.search);
    const urlRegion = params.get('region');
    const urlCat = params.get('cat');

    const members = getStoredBunyodkorlar();

    const pillsWrap = document.getElementById('categoryPills');
    if (pillsWrap) {
      if (urlCat) dirState.category = urlCat;
      pillsWrap.innerHTML = getCategories().map(cat => {
        const count = cat.key === 'all'
          ? members.length
          : members.filter(m => (m.soha || '').toLowerCase() === cat.key.toLowerCase()).length;
        const isActive = cat.key.toLowerCase() === dirState.category.toLowerCase();
        return `
          <button type="button" class="pill-btn ${isActive ? 'active' : ''}" data-cat="${escapeHtml(cat.key)}">
            <span>${escapeHtml(cat.label)}</span>
            <span class="pill-count">${count}</span>
          </button>
        `;
      }).join('');

      pillsWrap.querySelectorAll('.pill-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          pillsWrap.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          dirState.category = btn.dataset.cat;
          dirState.limit = dirState.isFullPage ? 24 : 12;
          renderDirectoryGrid();
        });
      });
    }

    const regionSel = document.getElementById('regionFilter');
    if (regionSel) {
      const regions = Array.from(new Set(members.map(m => m.region).filter(Boolean))).sort();
      regionSel.innerHTML = `<option value="all">Barcha hududlar</option>` +
        regions.map(r => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('');
      if (urlRegion && regions.includes(urlRegion)) {
        dirState.region = urlRegion;
        regionSel.value = urlRegion;
      }
      regionSel.addEventListener('change', () => {
        dirState.region = regionSel.value;
        dirState.limit = 24;
        renderDirectoryGrid();
      });
    }

    const searchInput = document.getElementById('directorySearch');
    if (searchInput) {
      searchInput.addEventListener('input', e => {
        dirState.query = e.target.value.trim();
        dirState.limit = dirState.isFullPage ? 24 : 12;
        renderDirectoryGrid();
      });
    }

    renderDirectoryGrid();

    if (window.location.hash && window.location.hash.startsWith('#member-')) {
      const targetId = window.location.hash.replace('#member-', '');
      setTimeout(() => openMemberModal(targetId), 240);
    }
  }

  function toggleViewMode(mode) {
    dirState.view = mode;
    const grid = document.getElementById('bunyodkorlarGrid');
    if (grid) grid.classList.toggle('list-view', mode === 'list');
    document.querySelectorAll('[data-view-btn]').forEach(b => {
      b.classList.toggle('active', b.dataset.viewBtn === mode);
    });
  }

  function renderDirectoryGrid() {
    const grid = document.getElementById('bunyodkorlarGrid');
    if (!grid) return;

    const members = getStoredBunyodkorlar();
    const baseFiltered = members.filter(m => {
      const catOk = dirState.category === 'all' || (m.soha || '').toLowerCase() === dirState.category.toLowerCase();
      const regOk = dirState.region === 'all' || (m.region || '').toLowerCase() === dirState.region.toLowerCase();
      return catOk && regOk;
    });
    const filtered = dirState.query ? smartFilterMembers(baseFiltered, dirState.query) : baseFiltered;

    const counter = document.getElementById('resultsCounter');
    if (counter) {
      counter.innerHTML = `Topildi: <strong>${filtered.length}</strong> / ${members.length}`;
    }

    if (!filtered.length) {
      const emptyMsg = members.length === 0
        ? "Hozircha o‘quvchilar ro‘yxati bo‘sh. Admin panel orqali yangi bunyodkor qo‘shing yoki ariza qoldiring."
        : "Ushbu qidiruv yoki yo‘nalish bo‘yicha bunyodkor topilmadi.";
      grid.innerHTML = `
        <div style="grid-column:1/-1;text-align:center;padding:56px 20px;border:1.5px dashed var(--border-strong);border-radius:var(--r-lg);color:var(--text-muted);background:var(--surface);">
          ${emptyMsg}
        </div>
      `;
    } else {
      const shown = filtered.slice(0, dirState.limit);
      grid.innerHTML = shown.map(m => {
        const numStr = String(m.num || 1).padStart(3, '0');
        return `
          <article class="youth-card" id="member-${escapeHtml(m.id)}" onclick="BunyodkorApp.openMemberModal('${escapeHtml(m.id)}')">
            <div class="youth-card-media">
              <img src="${escapeHtml(m.image || FALLBACK_IMG)}" alt="${escapeHtml(m.name)}" loading="lazy" onerror="this.src='${FALLBACK_IMG}'">
              <span class="card-soha-badge">${escapeHtml(m.soha)}</span>
              <span class="card-region-tag">● ${escapeHtml(m.region || "O‘zbekiston")}</span>
            </div>
            <div class="youth-card-body">
              <h3 class="youth-card-name">${escapeHtml(m.name)}</h3>
              <p class="youth-card-shior">${escapeHtml(m.shior)}</p>
              <div class="youth-card-footer">
                <span class="youth-card-date">${escapeHtml(m.date || '')}</span>
                <span class="youth-card-cta">Biografiya &rarr;</span>
              </div>
            </div>
          </article>
        `;
      }).join('');
    }

    const ctaWrap = document.getElementById('directoryFooterCta');
    if (ctaWrap) {
      if (dirState.isFullPage) {
        ctaWrap.innerHTML = filtered.length > dirState.limit
          ? `<button type="button" class="btn btn-dark" onclick="BunyodkorApp.loadMore()">Yana ko‘rsatish (${filtered.length - dirState.limit} ta qoldi) &darr;</button>`
          : '';
      } else {
        ctaWrap.innerHTML = `<a href="bunyodkorlar_sahifasi.html" class="btn btn-primary">Barcha ${members.length} bunyodkorni ko‘rish &rarr;</a>`;
      }
    }
  }

  function loadMore() {
    dirState.limit += 24;
    renderDirectoryGrid();
  }

  // =========================================================================
  // QUOTES ENGINE
  // =========================================================================
  function initQuotesPage(options = {}) {
    const wrap = document.getElementById('quotesContainer');
    if (!wrap) return;

    const standaloneQuotes = getStoredQuotes().map(q => ({
      id: q.id,
      isStandalone: true,
      name: q.author,
      soha: q.role || 'Bunyodkor',
      region: 'O‘zbekiston',
      quote: q.text,
      image: q.image || FALLBACK_IMG
    }));
    const memberQuotes = getStoredBunyodkorlar()
      .filter(m => m.quote && m.quote.length >= 10)
      .map(m => ({ ...m, isStandalone: false }));
    const allQuotes = [...standaloneQuotes, ...memberQuotes];
    const limit = options.limit || allQuotes.length;
    let activeCat = 'all';

    const render = () => {
      const list = activeCat === 'all'
        ? allQuotes
        : allQuotes.filter(m => (m.soha || '').toLowerCase() === activeCat.toLowerCase());
      const slice = list.slice(0, limit);
      if (!slice.length) {
        wrap.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:44px;border:1.5px dashed var(--border-strong);border-radius:var(--r-lg);background:var(--surface);">Hozircha iqtiboslar ro‘yxati bo‘sh.</div>`;
        return;
      }
      wrap.innerHTML = slice.map(m => `
        <article class="quote-card" ${m.isStandalone ? '' : `onclick="BunyodkorApp.openMemberModal('${escapeHtml(m.id)}')"`} style="${m.isStandalone ? 'cursor:default;' : ''}">
          <div>
            <div class="quote-mark">“</div>
            <p class="quote-text">${escapeHtml(m.quote)}</p>
          </div>
          <div class="quote-author">
            <img src="${escapeHtml(m.image || FALLBACK_IMG)}" alt="${escapeHtml(m.name)}" loading="lazy" onerror="this.src='${FALLBACK_IMG}'">
            <div>
              <div class="quote-author-name">${escapeHtml(m.name)}</div>
              <div class="quote-author-soha">${escapeHtml(m.soha)}${m.isStandalone ? '' : ' • ' + escapeHtml(m.region || "O‘zbekiston")}</div>
            </div>
          </div>
        </article>
      `).join('');
    };

    const filterWrap = document.getElementById('quotesCategoryPills');
    if (filterWrap) {
      const cats = ['all', "Ta'lim", 'IT', 'Sport', 'Valantyorlik', 'Siyosat', 'OAV', 'Tibbiyot'];
      filterWrap.innerHTML = cats.map(c => `
        <button type="button" class="pill-btn ${c === 'all' ? 'active' : ''}" data-qcat="${escapeHtml(c)}">
          ${c === 'all' ? 'Barcha iqtiboslar' : escapeHtml(c)}
        </button>
      `).join('');
      filterWrap.querySelectorAll('.pill-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          filterWrap.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          activeCat = btn.dataset.qcat;
          render();
        });
      });
    }

    render();
  }

  function initScrollReveal() {
    const els = document.querySelectorAll('.reveal');
    if (!els.length || !('IntersectionObserver' in window)) {
      els.forEach(el => el.classList.add('visible'));
      return;
    }
    const io = new IntersectionObserver(entries => {
      entries.forEach(ent => {
        if (ent.isIntersecting) {
          ent.target.classList.add('visible');
          io.unobserve(ent.target);
        }
      });
    }, { threshold: 0.08 });
    els.forEach(el => io.observe(el));
  }

  function initHiddenAdminTrigger() {
    let taps = 0;
    let timer = null;
    const trigger = document.getElementById('secretAdminTrigger');
    if (trigger) {
      trigger.addEventListener('click', () => {
        taps++;
        clearTimeout(timer);
        if (taps >= 5) {
          taps = 0;
          window.location.href = 'admin.html';
          return;
        }
        timer = setTimeout(() => { taps = 0; }, 2500);
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        window.location.href = 'admin.html';
      }
    });
  }

  function initSmartHeader() {
    const header = document.getElementById('mainHeader');
    if (!header) return;
    let lastY = window.scrollY || 0;
    let ticking = false;

    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY || 0;
        const delta = y - lastY;
        header.classList.toggle('scrolled', y > 24);
        if (y <= 90) {
          header.classList.remove('header-hidden');
        } else if (delta > 6) {
          header.classList.add('header-hidden');
        } else if (delta < -4) {
          header.classList.remove('header-hidden');
        }
        lastY = y;
        ticking = false;
      });
    }, { passive: true });
  }

  function refreshPublicViewsAfterCloudSync() {
    // Auto-refresh directory, category pills, quotes, and hero counts on EVERY page
    if (document.getElementById('bunyodkorlarGrid')) {
      initDirectory({ fullPage: dirState.isFullPage, initialLimit: dirState.limit || 12 });
    }
    if (document.getElementById('quotesContainer')) {
      const isHome = document.getElementById('heroCinema') !== null;
      initQuotesPage(isHome ? { limit: 3 } : {});
    }
    const mEl = document.getElementById('heroCountMembers');
    if (mEl) mEl.textContent = getStoredBunyodkorlar().length;
    const cEl = document.getElementById('heroCountSoha');
    if (cEl) cEl.textContent = getCategories().filter(c => c.key !== 'all').length;
    if (typeof window._onCloudMembersSynced === 'function') window._onCloudMembersSynced(getStoredBunyodkorlar());
    if (typeof window._onCloudCategoriesSynced === 'function') window._onCloudCategoriesSynced();
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderSharedChrome();
    initSmartHeader();
    initHiddenAdminTrigger();
    initScrollReveal();
    if (window.UzbEffects) {
      window.UzbEffects.initFairyLights();
      window.UzbEffects.updateThemeButtons(window.UzbEffects.getTheme());
    }
    Promise.all([
      syncMembersFromCloud(),
      syncQuotesFromCloud(),
      syncCategoriesFromCloud()
    ]).then(() => {
      refreshPublicViewsAfterCloudSync();
    });
  });

  window.BunyodkorApp = {
    REGIONS, CATEGORIES, getCategories, getCustomCategories, saveCategory, deleteCategory, syncCategoriesFromCloud,
    getStoredBunyodkorlar, saveBunyodkor, updateBunyodkor, deleteBunyodkor,
    getStoredQuotes, saveQuote, deleteQuote, syncQuotesFromCloud,
    getStoredApplications, saveApplication, updateApplicationStatus, deleteApplication, approveAndPublishApplication,
    syncMembersFromCloud, syncApplicationsFromCloud, getAdminToken, setAdminToken,
    initDirectory, initQuotesPage, openMemberModal, closeMemberModal, openRandomMember,
    openSpotlight, closeSpotlight, toggleDrawer, toggleViewMode, loadMore,
    showToast, copyToClipboard, subscribeNewsletter, escapeHtml, sanitizeText, sanitizeUrl, smartFilterMembers
  };
  window.getStoredBunyodkorlar = getStoredBunyodkorlar;
  window.saveBunyodkor = saveBunyodkor;
  window.deleteBunyodkor = deleteBunyodkor;
  window.getStoredApplications = getStoredApplications;
  window.saveApplication = saveApplication;
  window.updateApplicationStatus = updateApplicationStatus;
  window.approveAndPublishApplication = approveAndPublishApplication;
  window.escapeHtml = escapeHtml;
})();
