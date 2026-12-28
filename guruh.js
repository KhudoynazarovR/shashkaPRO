'use strict';
// guruh.js — bosh sahifadagi «Shashka PRO guruhi» qatori (mijoz: guruhview.js) va guruhga qo'shilganga 100 tanga.
// Qoidalar: tanga har odamga bitta; 30 kun ichida chiqib ketsa qaytarib olinadi, balans yetmasa qolgani qarz (owe) — keyingi tangalardan ushlanadi;
// qaytib kirsa olingani qaytariladi (jami doim 100). Oldindan a'zo bo'lganlarga (old) berilmaydi va ulardan olinmaydi.
// Yozuv: store.db.grpJoin[uid] = { s: 'out' | 'old' | 'in' | 'left' | 'done', at, owe }. Bot guruhda admin bo'lmasa tanga berilmaydi. O'chirish: GURUH_OFF=1
const store = require('./store.js');
const CHAT = process.env.GURUH_CHAT || '@Shashka_PRO', LINK = 'https://t.me/' + CHAT.replace('@', ''), COIN = 100, HOLD = 30 * 86400e3, WEB_ID = 9e11;
const OFF = () => process.env.GURUH_OFF === '1';
let api = (m, p) => require('./gcard.js').tg(m, p), now = () => Date.now();
const eco = () => require('./economy.js'), db = () => store.db.grpJoin || (store.db.grpJoin = {}), user = id => store.users()[String(id)];
const tgId = id => /^\d{3,15}$/.test(String(id)) && Number(id) < WEB_ID;
const played = u => !!u && ((u.games || 0) > 0 || (u.wins || 0) + (u.losses || 0) + (u.draws || 0) > 0);
const call = (m, p) => Promise.race([Promise.resolve().then(() => api(m, p)).catch(() => null), new Promise(r => { const t = setTimeout(() => r(null), 6000); if (t.unref) t.unref(); })]);
const isIn = c => !!c && (/^(creator|administrator|member)$/.test(c.status) || (c.status === 'restricted' && !!c.is_member));
const dm = (id, text) => { call('sendMessage', { chat_id: String(id), text }); };

let ME = null; const G = { at: 0, n: 0, adm: false }, SEEN = new Map(); let gp = null;
async function group() {   // a'zolar soni va bot adminmi — 10 daqiqada bir
  if (now() - G.at < 600e3) return G;
  if (!gp) gp = (async () => {
    try {
      if (!ME) { const m = await call('getMe', {}); if (m && m.ok) ME = m.result.id; }
      const [c, a] = await Promise.all([call('getChatMemberCount', { chat_id: CHAT }), ME ? call('getChatMember', { chat_id: CHAT, user_id: ME }) : null]);
      if (c && c.ok) G.n = c.result; if (a && a.ok) G.adm = /^(administrator|creator)$/.test(a.result.status);
      G.at = c && a ? now() : now() - 540e3;   // Telegram javob bermasa — 1 daqiqadan keyin yana
    } finally { gp = null; }
  })();
  await gp; return G;
}
async function member(id, fresh) {   // true / false, bilib bo'lmasa null
  const k = String(id), q = SEEN.get(k); if (q && now() - q[1] < (fresh ? 2000 : 300e3)) return q[0];
  const r = await call('getChatMember', { chat_id: CHAT, user_id: Number(id) }); if (!r || !r.ok || !r.result) return null;
  const v = isIn(r.result); if (SEEN.size > 5000) SEEN.clear(); SEEN.set(k, [v, now()]); return v;
}
// Yagona o'tish joyi (kutishsiz — ikki so'rov bir vaqtda kelsa ham tanga ikki marta berilmaydi). gone — «chiqdi» hodisasi. Javob: 'got' | 'took' | ''
function apply(id, inside, adm, gone) {
  id = String(id); const D = db(), r = D[id], t = now(), set = (s, x) => { D[id] = Object.assign({ s, at: t }, x); store.save(); };
  if (!r) { if (inside && !gone) set('old'); else set(gone ? 'old' : 'out'); return ''; }
  if (r.s === 'out' && inside) { if (!adm || !played(user(id)) || !eco().add(id, COIN, 'guruh')) return ''; set('in'); dm(id, 'Guruhga qo‘shildingiz: +' + COIN + ' tanga.\n\n30 kun ichida guruhdan chiqsangiz, tanga qaytarib olinadi.'); return 'got'; }
  if (r.s === 'in' && t - r.at >= HOLD) { set('done'); return ''; }
  if (r.s === 'in' && !inside) {
    const take = Math.min(COIN, Math.max(0, Math.floor(eco().balance(id)))); if (take) eco().spend(id, take, 'guruh-back'); const owe = COIN - take; set('left', { owe });
    dm(id, 'Guruhdan chiqdingiz: −' + take + ' tanga.' + (owe ? '\nQolgan ' + owe + ' tanga keyingi yutuqlaringizdan ushlanadi.' : '') + '\n\nQaytsangiz, tangangiz ham qaytadi: ' + LINK); return 'took';
  }
  if (r.s === 'left' && inside) { const back = COIN - (r.owe || 0); if (!adm) return ''; if (back) eco().add(id, back, 'guruh'); set('in'); dm(id, 'Guruhga qaytdingiz' + (back ? ': +' + back + ' tanga.' : '. Qarzingiz bekor qilindi.')); return 'got'; }
  return '';
}
function collect() {   // qarzlar: balansda tanga paydo bo'lsa, qarz miqdoricha ushlanadi
  const D = store.db.grpJoin || {}; let n = 0;
  for (const id of Object.keys(D)) { const r = D[id]; if (r.s !== 'left' || !(r.owe > 0)) continue; const k = Math.min(r.owe, Math.max(0, Math.floor(eco().balance(id)))); if (k && eco().spend(id, k, 'guruh-back')) { r.owe -= k; n += k; store.save(); } }
  return n;
}
function onMember(u) {   // Telegram: chat_member (bot guruhda admin bo'lsa keladi)
  const c = u && u.chat, m = u && u.new_chat_member; if (OFF() || !c || !m || !m.user || m.user.is_bot || String(c.username || '').toLowerCase() !== CHAT.slice(1).toLowerCase()) return '';
  if (!store.isReady() || !tgId(m.user.id)) return '';
  const id = String(m.user.id), inside = isIn(m), was = isIn(u.old_chat_member); if (inside === was) return '';
  SEEN.set(id, [inside, now()]); if (inside && !db()[id]) { db()[id] = { s: 'out', at: now() }; store.save(); }
  G.adm = true; return apply(id, inside, true, !inside);
}
async function sweep() {   // o'tkazib yuborilgan hodisalar uchun: tanga olganlar 6 soatda bir tekshiriladi
  if (OFF() || !store.isReady() || !(await group()).adm) return 0; let n = 0;
  for (const id of Object.keys(db())) { const r = db()[id]; if (!r || r.s !== 'in') continue; const v = await member(id, true); if (v !== null) { apply(id, v, G.adm); n++; } await new Promise(x => setTimeout(x, api === sweep._fast ? 0 : 1100)); }
  return n;
}
async function http(req, res, url, { send, verifyInitData }) {
  if (url.pathname !== '/api/guruh' || req.method !== 'GET') { send(res, 404, { error: 'nf' }); return true; }
  try {
    if (OFF() || !store.isReady()) { send(res, 200, { show: false }); return true; }
    const t = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN), id = t ? String(t.id) : '', g = await group(), o = { show: false, n: g.n, coin: g.adm ? COIN : 0, link: LINK };
    if (id && tgId(id) && played(user(id))) {
      const v = await member(id, url.searchParams.get('f') === '1');
      if (v !== null) { if (apply(id, v, g.adm) === 'got') o.got = COIN; const s = (db()[id] || {}).s; o.show = !v; if (s === 'old' || s === 'done') o.coin = 0; else if (s === 'left' && o.coin) o.coin = COIN - (db()[id].owe || 0); }
    }
    send(res, 200, o);
  } catch (e) { console.log('[guruh]', e.message); send(res, 500, { error: 'guruh' }); }
  return true;
}
function start() { const a = setInterval(() => { try { if (store.isReady()) collect(); } catch (e) {} }, 300e3), b = setInterval(() => sweep().catch(() => {}), 6 * 3600e3); for (const x of [a, b]) if (x.unref) x.unref(); }
module.exports = { http, onMember, start, sweep, collect, apply, COIN, HOLD, _t: { set: (f, n) => { api = sweep._fast = f; now = n || now; ME = null; G.at = 0; G.adm = false; SEEN.clear(); } } };
