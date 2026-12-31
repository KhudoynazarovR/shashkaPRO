'use strict';
// sovga.js — bayram sovg'asi: admin botga rasmni «/sovga 1000» izohi bilan yuboradi (ikkinchi qatordan o'z matni bo'lishi mumkin) → namuna → «Yuborish».
// A'zolarga rasm va «1000 tangani olish» tugmasi boradi; tanga tugma bosilganda, har kimga bir marta, faqat yuborilguncha ro'yxatdan o'tganlarga.
// Muddati: yuborilgan kun va yana 2 kun (Toshkent vaqti 23:59). Tezlik 10/s dan oshmaydi; server qayta yonsa to'xtagan joyidan davom etadi.
// /sovga — holat, /sovga toxta — yuborishni to'xtatish. Yozuv: store.db.sovga (got: kim olgani). O'chirish: SOVGA_OFF=1
const store = require('./store.js');
const BOT = process.env.BOT_USERNAME || 'DraughtsPRObot', APP = process.env.APP_NAME || 'play', WEB_ID = 9e11, MAX = 5000;
let api = (m, p) => require('./gcard.js').tg(m, p), now = () => Date.now(), PACE = 100, pend = null, job = null;
const wait = ms => new Promise(r => setTimeout(r, ms)), eco = () => require('./economy.js');
const adm = id => (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean).includes(String(id));
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const ids = () => Object.keys(store.users()).filter(id => /^\d{3,15}$/.test(id) && Number(id) < WEB_ID).map(Number).sort((a, b) => a - b);
const oxiri = t => { const d = new Date(t + 5 * 36e5); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 3) - 5 * 36e5 - 1; };
const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const kun = t => { const d = new Date(t + 5 * 36e5); return d.getUTCDate() + '-' + OY[d.getUTCMonth()]; };
const matn = (coin, end, oz) => (oz ? esc(oz) : '<b>Yangi yil muborak, aziz shashkachi!</b>\n\nYangi yilda har bir o‘yiningiz chiroyli g‘alaba bilan tugasin.') + '\n\nSizga sovg‘a: <b>' + coin + ' tanga</b>. Tugmani bosing, tanga darhol hisobingizga tushadi.\n\nSovg‘a ' + kun(end) + ' kuni 23:59 gacha.';
const ochish = () => [{ text: 'O‘ynash', url: 'https://t.me/' + BOT + '/' + APP + '?startapp=go_main' }];
const tugma = (id, coin) => [[{ text: coin + ' tangani olish', callback_data: 'sv:ol:' + id }], ochish()];
const xabar = (chat, g, kb, cat) => { const p = { chat_id: chat, parse_mode: 'HTML', reply_markup: { inline_keyboard: kb } }; if (cat) p._cat = 'promo'; return api('sendPhoto', { ...p, photo: g.photo, caption: g.text }); };
const say = (id, text) => api('sendMessage', { chat_id: id, text });
const hisobot = g => 'Sovg‘a: ' + g.coin + ' tanga\n' + (g.done ? (g.stop ? 'Yuborish to‘xtatilgan' : 'Yuborish tugagan') : 'Yuborilmoqda: ' + (g.ok + g.off + g.bad) + ' / ' + g.jami) + '\n\nYetib bordi: ' + g.ok + '\nBunday xabarlarni o‘chirgan: ' + g.off + '\nYetmadi (botni bloklagan yoki ochmagan): ' + g.bad + '\n\nSovg‘ani oldi: ' + g.n + ' kishi, jami ' + g.n * g.coin + ' tanga\nMuddati: ' + kun(g.end) + ' 23:59';

async function cmd(msg) {   // bot.js: shaxsiy chatdagi matn yoki rasm izohi
  const t = String(msg.text || msg.caption || ''), m = /^\/sovga(?:@\w+)?(?:[ \t]+([^\s]+))?[^\n]*(?:\n([\s\S]*))?$/i.exec(t.trim()); if (!m) return false;
  if (!msg.from || !adm(msg.from.id) || process.env.SOVGA_OFF === '1') return false;
  const chat = msg.chat.id, g = store.db.sovga;
  if (!store.isReady()) { await say(chat, 'Baza hali tayyor emas, bir daqiqadan keyin qayta yuboring.'); return true; }
  if (/^to.?xta$/i.test(m[1] || '')) { if (g && !g.done) { g.stop = 1; await say(chat, 'Yuborish to‘xtatilyapti. Olingan sovg‘alar o‘z joyida qoladi.'); } else await say(chat, 'Hozir yuborilayotgan sovg‘a yo‘q.'); return true; }
  if (!msg.photo) { await say(chat, (g ? hisobot(g) + '\n\n' : '') + 'Yangi sovg‘a: rasmni /sovga 1000 izohi bilan yuboring. Ikkinchi qatordan o‘z tabrigingizni yozsangiz bo‘ladi.'); return true; }
  const coin = Number(m[1]); if (!Number.isInteger(coin) || coin < 1 || coin > MAX) { await say(chat, 'Miqdorni yozing: /sovga 1000 (1 dan ' + MAX + ' gacha).'); return true; }
  if (g && !g.done) { await say(chat, 'Oldingi sovg‘a hali yuborilmoqda. To‘xtatish: /sovga toxta'); return true; }
  const end = oxiri(now()), oz = (m[2] || '').trim().slice(0, 600), n = ids().length;
  pend = { id: now().toString(36), coin, oz, photo: msg.photo[msg.photo.length - 1].file_id, by: String(msg.from.id) };
  const r = await xabar(chat, { photo: pend.photo, text: matn(coin, end, oz) }, [[{ text: coin + ' tangani olish', callback_data: 'sv:namuna' }], ochish()]);
  if (!r || !r.ok) { pend = null; await say(chat, 'Namuna chiqmadi: ' + ((r && r.description) || 'Telegram javob bermadi')); return true; }
  await api('sendMessage', { chat_id: chat, text: 'Yuqoridagi xabar ' + n + ' kishiga yuboriladi.\nHamma olsa, jami ' + n * coin + ' tanga tarqaladi.\nYuborish taxminan ' + Math.max(1, Math.ceil(n * .15 / 60)) + ' daqiqa oladi.' + (g && now() < g.end ? '\n\nOldingi sovg‘aning tugmasi ishlamay qoladi.' : ''), reply_markup: { inline_keyboard: [[{ text: 'Yuborish', callback_data: 'sv:yubor:' + pend.id }, { text: 'Bekor qilish', callback_data: 'sv:yoq' }]] } });
  return true;
}
// kutishsiz: ikki marta bosilsa ham tanga bir marta tushadi
function ol(id, from) {
  const g = store.db.sovga, u = store.users()[String(from)];
  if (!g || g.id !== id || now() > g.end) return { t: 'Sovg‘aning muddati tugagan.' };
  if (g.got[from]) return { t: 'Siz bu sovg‘ani olgansiz.', bor: 1 };
  if (!u) return { t: 'Avval ilovani oching.' };
  if ((u.created || 0) >= g.at) return { t: 'Bu sovg‘a ' + kun(g.at) + ' gacha ro‘yxatdan o‘tganlar uchun.' };
  if (!eco().add(String(from), g.coin, 'sovga')) return { t: 'Tanga berilmadi, qayta urinib ko‘ring.' };
  g.got[from] = 1; g.n++; store.save(); return { t: '+' + g.coin + ' tanga! Hisobingizda ' + eco().balance(String(from)) + ' tanga bor.', bor: 1 };
}
async function onCallback(q) {
  const d = String(q.data || '').split(':'); if (d[0] !== 'sv') return false;
  const ans = (text, a) => api('answerCallbackQuery', { callback_query_id: q.id, text, show_alert: !!a });
  if (d[1] === 'ol') {
    if (!store.isReady()) { await ans('Bir daqiqadan keyin qayta bosing.', 1); return true; }
    const r = ol(d[2], q.from.id); await ans(r.t, 1);
    if (r.bor && q.message) await api('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [ochish()].concat(((q.message.reply_markup || {}).inline_keyboard || []).filter(x => x[0] && /^nf:/.test(x[0].callback_data || ''))) } });
    return true;
  }
  if (d[1] === 'namuna') { await ans('Bu namuna. A’zolarda shu tugma tanga beradi.', 1); return true; }
  if (!adm(q.from.id)) { await ans('Faqat admin'); return true; }
  const yop = () => q.message && api('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [] } });
  if (d[1] === 'yoq') { pend = null; await ans('Bekor qilindi'); await yop(); return true; }
  if (d[1] === 'yubor') {
    const P = pend, g = store.db.sovga; if (!P || P.id !== d[2]) { await ans('Namuna eskirgan, rasmni qayta yuboring', 1); return true; }
    if (g && !g.done) { await ans('Oldingi sovg‘a hali yuborilmoqda', 1); return true; }
    pend = null; const at = now(), end = oxiri(at);
    store.db.sovga = { id: P.id, coin: P.coin, photo: P.photo, text: matn(P.coin, end, P.oz), at, end, by: P.by, last: 0, jami: ids().length, ok: 0, off: 0, bad: 0, n: 0, got: {} }; store.save(); run();
    await ans('Yuborish boshlandi'); await yop(); await say(q.from.id, 'Yuborish boshlandi. Tugagach hisobot keladi, hozirgi holat: /sovga'); return true;
  }
  return true;
}
function run() {
  const g = store.db.sovga; if (job || !g || g.done) return job;
  job = (async () => {
    for (const id of ids()) {
      if (id <= g.last) continue; if (g.stop || now() > g.end) break;
      let r = null; for (let k = 0; k < 4; k++) { r = await xabar(id, g, tugma(g.id, g.coin), 1).catch(() => null); if (!r || r.error_code !== 429) break; await wait(((r.parameters && r.parameters.retry_after) || 3) * 1000 * (PACE ? 1 : 0)); }
      if (r === null) { if (require('./notify.js').allowed(id, 'promo')) g.bad++; else g.off++; } else if (r.ok) g.ok++; else g.bad++;
      g.last = id; if ((g.ok + g.off + g.bad) % 20 === 0) store.save(); await wait(PACE);
    }
    g.done = now(); store.save(); await say(g.by, hisobot(g));
  })().catch(e => console.log('[sovga]', e.message)).finally(() => { job = null; });
  return job;
}
module.exports = { cmd, onCallback, run, _t: { set(a, n, p) { api = a; now = n || now; PACE = p === undefined ? PACE : p; }, job: () => job } };
if (process.env.BOT_TOKEN && process.env.SOVGA_OFF !== '1') { const t = setInterval(() => { if (store.isReady()) { clearInterval(t); setTimeout(run, 20e3).unref(); } }, 5000); t.unref(); }
