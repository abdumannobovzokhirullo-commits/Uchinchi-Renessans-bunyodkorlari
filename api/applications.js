const sec = require('./_security');

const KEY_APPS = 'bunyodkor:applications';
const ALLOWED_REGIONS = new Set([
  'Toshkent', 'Toshkent vil.', 'Samarqand', 'Andijon', 'Farg‘ona', 'Namangan',
  'Buxoro', 'Navoiy', 'Qashqadaryo', 'Surxondaryo', 'Jizzax', 'Sirdaryo',
  'Xorazm', 'Qoraqalpog‘iston'
]);
const ALLOWED_SOHA = new Set([
  "Ta'lim", 'IT', 'Sport', 'Valantyorlik', 'Siyosat', 'OAV',
  'Tibbiyot', 'Huquq', "San'at", 'Tashkilot', 'Harbiy'
]);

async function notifyTelegram(app) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) return;
  const text = [
    'Yangi ariza — bunyodkorlar.uz',
    `Ism: ${app.name}`,
    `Telefon: ${app.phone}`,
    `Telegram: ${app.telegram}`,
    `Viloyat: ${app.region}`,
    `Yo‘nalish: ${app.soha}`,
    `Jinsi / Yoshi: ${app.gender} (${app.age})`,
    app.promo ? `Promokod: ${app.promo}` : null,
    `Sana: ${app.date}`
  ].filter(Boolean).join('\n');

  try {
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text })
    });
  } catch (_) {}
}

module.exports = async function handler(req, res) {
  sec.setSecurityHeaders(res);
  const cfg = sec.getRedisConfig();
  const ip = sec.getClientIp(req);

  if (req.method === 'GET') {
    if (!sec.isAdminAuthorized(req)) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }
    if (!cfg) {
      return res.status(200).json({ ok: true, mode: 'local', items: [] });
    }
    try {
      const raw = await sec.redisCmd(cfg, ['GET', KEY_APPS]);
      const items = raw ? JSON.parse(raw) : [];
      return res.status(200).json({ ok: true, mode: 'cloud', items: Array.isArray(items) ? items : [] });
    } catch (_) {
      return res.status(500).json({ ok: false, error: 'Storage read error' });
    }
  }

  if (req.method === 'POST') {
    if (!sec.checkRateLimit('app_post:' + ip, 10, 10 * 60 * 1000)) {
      return res.status(429).json({ ok: false, error: 'Juda ko‘p ariza yuborildi. Birozdan so‘ng qayta urinib ko‘ring.' });
    }

    let body;
    try {
      body = sec.parseBodySafe(req, 8192);
    } catch (_) {
      return res.status(400).json({ ok: false, error: 'Noto‘g‘ri so‘rov hajmi' });
    }

    const rawRegion = sec.sanitizeText(body.region, 60);
    const rawSoha = sec.sanitizeText(body.soha, 60);

    const item = {
      id: sec.sanitizeText(body.id, 60) || ('app-' + Date.now()),
      name: sec.sanitizeText(body.name, 120),
      phone: sec.sanitizeText(body.phone, 40),
      telegram: sec.sanitizeText(body.telegram, 80),
      region: ALLOWED_REGIONS.has(rawRegion) ? rawRegion : 'Toshkent',
      soha: ALLOWED_SOHA.has(rawSoha) ? rawSoha : "Ta'lim",
      gender: sec.sanitizeText(body.gender, 20) || '—',
      age: sec.sanitizeText(body.age, 20) || '—',
      promo: sec.sanitizeText(body.promo, 40).toUpperCase(),
      status: 'kutilmoqda',
      date: sec.sanitizeText(body.date, 30) || new Date().toLocaleDateString('ru-RU')
    };

    if (!item.name || !item.phone || !item.telegram) {
      return res.status(400).json({ ok: false, error: 'Majburiy maydonlar to‘ldirilmagan' });
    }

    await notifyTelegram(item);

    if (!cfg) {
      return res.status(200).json({ ok: true, mode: 'local', item });
    }

    try {
      const raw = await sec.redisCmd(cfg, ['GET', KEY_APPS]);
      const list = raw ? JSON.parse(raw) : [];
      const arr = Array.isArray(list) ? list : [];
      arr.unshift(item);
      await sec.redisCmd(cfg, ['SET', KEY_APPS, JSON.stringify(arr.slice(0, 500))]);
      return res.status(200).json({ ok: true, mode: 'cloud', item });
    } catch (_) {
      return res.status(500).json({ ok: false, error: 'Storage write error' });
    }
  }

  if (req.method === 'PATCH' || req.method === 'DELETE') {
    if (!sec.isAdminAuthorized(req)) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }
    if (!cfg) {
      return res.status(200).json({ ok: true, mode: 'local' });
    }
    let body;
    try {
      body = sec.parseBodySafe(req, 4096);
    } catch (_) {
      return res.status(400).json({ ok: false, error: 'Noto‘g‘ri so‘rov' });
    }
    try {
      const raw = await sec.redisCmd(cfg, ['GET', KEY_APPS]);
      let arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) arr = [];

      if (req.method === 'DELETE') {
        if (body.clearAll) arr = [];
        else if (body.id) arr = arr.filter(a => a.id !== body.id);
      } else if (body.id && body.status) {
        const allowedStatus = new Set(['kutilmoqda', 'korib_chiqildi', 'tasdiqlandi']);
        const st = sec.sanitizeText(body.status, 30);
        const found = arr.find(a => a.id === body.id);
        if (found && allowedStatus.has(st)) found.status = st;
      }

      await sec.redisCmd(cfg, ['SET', KEY_APPS, JSON.stringify(arr)]);
      return res.status(200).json({ ok: true, mode: 'cloud', count: arr.length });
    } catch (_) {
      return res.status(500).json({ ok: false, error: 'Storage update error' });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
};
