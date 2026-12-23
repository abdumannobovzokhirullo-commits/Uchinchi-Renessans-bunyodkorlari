/* ==========================================================================
   «UCHINCHI RENESSANS BUNYODKORLARI» — Lightweight High-FPS Effects Engine
   - Zero-lag Light / Dark theme (data-theme + .dark on <html>)
   - Fast continuous snowfall using pre-rendered offscreen sprites (0.3ms/frame)
   - Lightweight hero video controller (preload="metadata" for slow internet)
   - Subtle twinkling fairy lights beneath navbar
   ========================================================================== */

(function () {
  const THEME_KEY = 'uzb_theme';
  const root = document.documentElement;
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function safeGet(key) { try { return localStorage.getItem(key); } catch (_) { return null; } }
  function safeSet(key, val) { try { localStorage.setItem(key, val); } catch (_) {} }

  // =========================================================================
  // 1. LIGHT / DARK THEME
  // =========================================================================
  function currentTheme() {
    return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function getTheme() {
    return safeGet(THEME_KEY) === 'dark' ? 'dark' : 'light';
  }

  function setThemeAttributes(t) {
    root.setAttribute('data-theme', t);
    root.classList.toggle('dark', t === 'dark');
    root.style.colorScheme = t;
  }

  function applyTheme(theme) {
    const t = theme === 'dark' ? 'dark' : 'light';
    setThemeAttributes(t);
    safeSet(THEME_KEY, t);
    updateThemeButtons(t);
  }

  function toggleTheme(ev) {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    const btn = ev && ev.currentTarget ? ev.currentTarget : document.querySelector('[data-theme-toggle]');

    // Subtle icon spin feedback
    document.querySelectorAll('[data-theme-toggle] .theme-ico').forEach(ico => {
      ico.classList.remove('theme-ico-spin');
      void ico.offsetWidth;
      ico.classList.add('theme-ico-spin');
    });

    // Smooth View Transitions radial reveal from toggle button (graceful fallback if unsupported)
    if (!reduceMotion && typeof document.startViewTransition === 'function') {
      let x = window.innerWidth - 60;
      let y = 36;
      if (btn && btn.getBoundingClientRect) {
        const r = btn.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = r.top + r.height / 2;
      }
      const endRadius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
      const vt = document.startViewTransition(() => applyTheme(next));
      vt.ready.then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`] },
          { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
        );
      }).catch(() => {});
    } else {
      root.classList.add('theme-anim');
      applyTheme(next);
      setTimeout(() => root.classList.remove('theme-anim'), 380);
    }
  }

  const MOON_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  const SUN_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';

  function updateThemeButtons(theme) {
    const isDark = (theme || currentTheme()) === 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(isDark));
      btn.setAttribute('aria-label', isDark ? 'Kunduzgi rejim' : 'Tungi rejim');
      btn.setAttribute('title', isDark ? 'Kunduzgi rejim' : 'Tungi rejim');
      const icon = btn.querySelector('.theme-ico');
      if (icon) icon.innerHTML = isDark ? SUN_SVG : MOON_SVG;
    });
  }

  setThemeAttributes(getTheme());

  // =========================================================================
  // 2. FAST, ZERO-LAG CONTINUOUS SNOWFALL (Pre-rendered Offscreen Sprites)
  // =========================================================================
  function makeSnowSprite(isDark) {
    const s = document.createElement('canvas');
    s.width = 12;
    s.height = 12;
    const c = s.getContext('2d');
    const g = c.createRadialGradient(6, 6, 0, 6, 6, 6);
    if (isDark) {
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.5, 'rgba(236,248,255,0.82)');
      g.addColorStop(1, 'rgba(224,242,254,0)');
    } else {
      g.addColorStop(0, 'rgba(255,255,255,0.98)');
      g.addColorStop(0.5, 'rgba(130,196,238,0.78)');
      g.addColorStop(0.85, 'rgba(20,140,180,0.22)');
      g.addColorStop(1, 'rgba(20,140,180,0)');
    }
    c.fillStyle = g;
    c.beginPath();
    c.arc(6, 6, 6, 0, Math.PI * 2);
    c.fill();
    return s;
  }

  function initGlobalSnowfall() {
    if (document.getElementById('globalSnowCanvas')) return;
    const canvas = document.createElement('canvas');
    canvas.id = 'globalSnowCanvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40;';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d', { alpha: true });
    const darkSprite = makeSnowSprite(true);
    const lightSprite = makeSnowSprite(false);

    let w = 0, h = 0;
    const count = reduceMotion ? 45 : (window.innerWidth < 640 ? 105 : 190);
    const flakes = Array.from({ length: count }, () => {
      const depth = 0.4 + Math.random() * 0.9;
      return {
        x: Math.random(),
        y: Math.random(),
        // Finer, delicate snowflakes (2.2px - 5.6px)
        size: (2.2 + Math.random() * 3.4) * depth,
        // Brisk, natural snowfall
        vy: (0.00085 + Math.random() * 0.00145) * depth,
        vx: (Math.random() - 0.5) * 0.00032,
        phase: Math.random() * Math.PI * 2,
        sway: 0.00018 + Math.random() * 0.00022,
        alpha: 0.45 + Math.random() * 0.5
      };
    });

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w;
      canvas.height = h;
    }
    resize();
    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 160); }, { passive: true });

    const hero = document.querySelector('.hero-cinema');
    let heroBottom = 0;
    function updateHeroBottom() {
      heroBottom = hero ? hero.getBoundingClientRect().bottom : 0;
    }
    updateHeroBottom();
    window.addEventListener('scroll', updateHeroBottom, { passive: true });

    let last = performance.now();
    function tick(now) {
      const dt = Math.min(now - last, 40);
      last = now;

      if (!document.hidden) {
        ctx.clearRect(0, 0, w, h);
        const isDark = currentTheme() === 'dark';

        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          f.phase += dt * 0.0018;
          f.y += f.vy * dt * 0.068;
          f.x += (f.vx + Math.sin(f.phase) * f.sway) * dt * 0.068;
          if (f.y > 1.03) { f.y = -0.03; f.x = Math.random(); }
          if (f.x < -0.03) f.x = 1.03;
          if (f.x > 1.03) f.x = -0.03;

          const px = f.x * w;
          const py = f.y * h;
          ctx.globalAlpha = f.alpha;
          ctx.drawImage(isDark || py < heroBottom ? darkSprite : lightSprite, px, py, f.size, f.size);
        }
        ctx.globalAlpha = 1;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // =========================================================================
  // 3. HERO VIDEO CONTROLLER (Low-bandwidth friendly)
  // =========================================================================
  function initHeroCinema(rootId) {
    const hero = document.getElementById(rootId);
    if (!hero) return;
    const playBtn = hero.querySelector('#cinemaPlayPause');
    const video = hero.querySelector('video.hero-cinema-video');
    if (!video) return;

    const PAUSE_ICON = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
    const PLAY_ICON = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';

    let playing = true;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;

    const tryPlay = video.play();
    if (tryPlay && typeof tryPlay.catch === 'function') tryPlay.catch(() => {});

    if (playBtn) {
      playBtn.addEventListener('click', () => {
        playing = !playing;
        if (playing) video.play().catch(() => {});
        else video.pause();
        playBtn.innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
        playBtn.setAttribute('aria-label', playing ? 'Videoni to‘xtatish' : 'Videoni davom ettirish');
      });
    }
  }

  // =========================================================================
  // 4. LIGHTWEIGHT FESTIVE FAIRY LIGHTS (Pure CSS dots, zero layout thrash)
  // =========================================================================
  function initFairyLights() {
    const header = document.getElementById('mainHeader');
    if (!header || header.querySelector('.fairy-lights')) return;

    const wrap = document.createElement('div');
    wrap.className = 'fairy-lights';
    wrap.setAttribute('aria-hidden', 'true');
    const colors = ['#F3D382', '#FFFFFF', '#EBC46E', '#F8FAFC'];
    const count = window.innerWidth < 640 ? 12 : 22;
    let html = '';
    for (let i = 0; i < count; i++) {
      const left = ((i + 0.5) / count) * 100;
      const c = colors[i % colors.length];
      const delay = ((i * 0.45) % 3.4).toFixed(2);
      html += `<span class="fairy-bulb" style="left:${left.toFixed(1)}%;--c:${c};--d:-${delay}s"></span>`;
    }
    wrap.innerHTML = html;
    header.appendChild(wrap);
  }

  // =========================================================================
  // 5. LIGHTWEIGHT SCROLL PROGRESS BAR
  // =========================================================================
  function initScrollProgress() {
    if (document.getElementById('scrollProgressBar')) return;
    const bar = document.createElement('div');
    bar.id = 'scrollProgressBar';
    bar.className = 'scroll-progress-bar';
    document.body.appendChild(bar);
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const docH = document.documentElement.scrollHeight - window.innerHeight;
        bar.style.width = (docH > 0 ? Math.min(100, (window.scrollY / docH) * 100) : 0) + '%';
        ticking = false;
      });
    }, { passive: true });
  }

  window.UzbEffects = {
    getTheme: currentTheme,
    applyTheme,
    toggleTheme,
    updateThemeButtons,
    initHeroCinema,
    initFairyLights
  };

  document.addEventListener('DOMContentLoaded', () => {
    initGlobalSnowfall();
    initScrollProgress();
    updateThemeButtons(currentTheme());
  });
})();
