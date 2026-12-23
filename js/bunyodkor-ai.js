/* ==========================================================================
   BUNYODKOR AI — Floating Uzbek Youth Platform Assistant Widget
   Pluggable architecture: set window.BUNYODKOR_AI_CONFIG.endpoint to connect
   a real LLM backend / API key anytime without changing the UI.
   ========================================================================== */

(function () {
  window.BUNYODKOR_AI_CONFIG = window.BUNYODKOR_AI_CONFIG || {
    endpoint: '', // Optional: '/api/chat' or custom LLM proxy URL
    apiKey: ''
  };

  const QUICK_PROMPTS = [
    'Ariza qanday topshiriladi?',
    'Sayt haqida',
    'Admin bilan bog‘lanish',
    'Ommaviy oferta va badal',
    'Kelajak bunyodkori medali'
  ];

  function getBuiltInReply(input) {
    const q = (input || '').toLowerCase();

    if (q.includes('ariza') || q.includes('qo‘shil') || q.includes("qo'shil") || q.includes('topshir') || q.includes('ro‘yxat')) {
      return "Ariza topshirish juda oson:\n1) Yuqoridagi “Ariza qoldirish” sahifasiga (ariza-qoldrish.html) o‘ting.\n2) Ism-familiya (lotin alifbosida), telefon raqami, Telegram username, jinsingiz va yoshingizni kiriting.\n3) Yuborish tugmasini bosing — arizangiz to‘g‘ridan-to‘g‘ri admin panelga tushadi va Telegram orqali siz bilan bog‘lanamiz!";
    }
    if (q.includes('haqida') || q.includes('nima') || q.includes('platforma') || q.includes('maqsad')) {
      return "«Uchinchi Renessans bunyodkorlari» ensiklopediyasi (bunyodkorlar.uz) — O‘zbekistonning iqtidorli, izlanuvchan va faol yoshlarining hayoti, ta’limi, loyihalari hamda yutuqlarini yoritib boruvchi zamonaviy onlayn ensiklopediya.\n\n14–38 yoshdagi barcha faol yoshlar ariza topshirishi mumkin.";
    }
    if (q.includes('admin') || q.includes('bog‘lan') || q.includes("bog'lan") || q.includes('aloqa') || q.includes('telegram')) {
      return "Admin bilan bog‘lanish:\n• Telegram admin: @Kordinator2026 (t.me/Kordinator2026)\n• Rasmiy Telegram kanal: https://t.me/+55l1v9p7uVUwZjky\n• To‘lov kartasi: 9860 0121 1888 1445 (50 000 so‘m)\n\nShuningdek, “Ariza qoldirish” sahifasi orqali ham murojaat qoldirishingiz mumkin.";
    }
    if (q.includes('oferta') || q.includes('to‘lov') || q.includes("to'lov") || q.includes('narx') || q.includes('badal') || q.includes('pul')) {
      return "Ommaviy oferta shartlari:\n• Yillik badal: 50 000 so‘m (10 kalendar kuni ichida bo‘lib to‘lash imkoniyati bor).\n• Maqola kelishuvdan keyingi ish kunida e’lon qilinadi.\n• 7 kun ichida barcha tahrirlar bepul.\nBatafsil ma’lumot “Ommaviy oferta” sahifasida joylashgan.";
    }
    if (q.includes('medal') || q.includes('nishon') || q.includes('kelajak') || q.includes('tavsiya')) {
      return "“Kelajak bunyodkori” ko‘krak nishoni 14–30 yoshli faol va iqtidorli yoshlarga beriladi.\n\n“Tavsiyalar” sahifamizda (page132773663.html) hujjatlar ro‘yxati, 6 qadamli tartib, ariza namunasi va amaliy misol to‘liq keltirilgan.";
    }
    if (q.includes('jurnal')) {
      return "“Bunyodkorlar Online Jurnali” 1-soni chiqdi! Yuqori menyudagi “Jurnal” bo‘limiga o‘tib, tanlangan qahramonlar maqolalarini o‘qishingiz mumkin.";
    }
    if (q.includes('salom') || q.includes('assalom') || q.includes('qalay')) {
      return "Assalomu alaykum! Men Bunyodkor AI — «Uchinchi Renessans bunyodkorlari» (bunyodkorlar.uz) bo‘yicha yordamchingizman. Ariza topshirish, sayt haqida, ommaviy oferta yoki admin bilan bog‘lanish haqida bemalol so‘rashingiz mumkin.";
    }

    return "Savolingiz uchun rahmat! Quyidagi mavzulardan birini tanlashingiz yoki aniqroq yozishingiz mumkin:\n• Ariza qanday topshiriladi?\n• Sayt haqida\n• Ommaviy oferta va badal\n• Admin bilan bog‘lanish (@bunyodkor_admin)";
  }

  async function resolveReply(message) {
    const cfg = window.BUNYODKOR_AI_CONFIG || {};
    if (cfg.endpoint) {
      try {
        const res = await fetch(cfg.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {})
          },
          body: JSON.stringify({ message })
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.reply) return data.reply;
        }
      } catch (_) {}
    }
    return getBuiltInReply(message);
  }

  function mountWidget() {
    if (document.getElementById('bunyodkorAiFab')) return;

    const fab = document.createElement('button');
    fab.id = 'bunyodkorAiFab';
    fab.type = 'button';
    fab.className = 'bai-fab';
    fab.setAttribute('aria-label', 'Bunyodkor AI yordamchisini ochish');
    fab.innerHTML = `
      <span class="bai-fab-badge" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg>
      </span>
      <span>Bunyodkor AI</span>
    `;

    const drawer = document.createElement('aside');
    drawer.id = 'bunyodkorAiDrawer';
    drawer.className = 'bai-drawer';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-label', 'Bunyodkor AI yordamchi');
    drawer.innerHTML = `
      <div class="bai-header">
        <div class="bai-header-info">
          <span class="bai-fab-badge" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg>
          </span>
          <div>
            <span class="bai-title">Bunyodkor AI</span>
            <span class="bai-status"><span class="live-dot"></span> Online yordamchi</span>
          </div>
        </div>
        <button type="button" class="bai-close" id="baiCloseBtn" aria-label="Yopish">&times;</button>
      </div>
      <div class="bai-messages" id="baiMessages"></div>
      <div class="bai-chips" id="baiChips"></div>
      <form class="bai-form" id="baiForm">
        <input type="text" id="baiInput" maxlength="250" placeholder="Savolingizni yozing..." autocomplete="off" required>
        <button type="submit" class="bai-send" aria-label="Yuborish">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>
        </button>
      </form>
    `;

    document.body.appendChild(fab);
    document.body.appendChild(drawer);

    const messagesEl = drawer.querySelector('#baiMessages');
    const chipsEl = drawer.querySelector('#baiChips');
    const formEl = drawer.querySelector('#baiForm');
    const inputEl = drawer.querySelector('#baiInput');
    const closeBtn = drawer.querySelector('#baiCloseBtn');

    function addBubble(text, who) {
      const div = document.createElement('div');
      div.className = `bai-msg bai-msg--${who}`;
      div.textContent = text;
      messagesEl.appendChild(div);
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    addBubble("Salom! Men Bunyodkor AI — «Uchinchi Renessans bunyodkorlari» (bunyodkorlar.uz) bo‘yicha yordamchingizman. Sizga qanday yordam bera olaman?", 'bot');

    chipsEl.innerHTML = QUICK_PROMPTS.map(p =>
      `<button type="button" class="bai-chip">${p}</button>`
    ).join('');

    async function sendUserMessage(text) {
      const clean = (text || '').replace(/<[^>]*>/g, '').trim().slice(0, 250);
      if (!clean) return;
      addBubble(clean, 'user');
      const reply = await resolveReply(clean);
      setTimeout(() => addBubble(reply, 'bot'), 220);
    }

    chipsEl.querySelectorAll('.bai-chip').forEach(btn => {
      btn.addEventListener('click', () => sendUserMessage(btn.textContent));
    });

    formEl.addEventListener('submit', e => {
      e.preventDefault();
      const val = inputEl.value;
      inputEl.value = '';
      sendUserMessage(val);
    });

    function toggle(force) {
      const open = typeof force === 'boolean' ? force : !drawer.classList.contains('open');
      drawer.classList.toggle('open', open);
      if (open) setTimeout(() => inputEl.focus(), 120);
    }

    fab.addEventListener('click', () => toggle());
    closeBtn.addEventListener('click', () => toggle(false));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
  }

  document.addEventListener('DOMContentLoaded', mountWidget);
})();
