require('./kestoai.js');
require('./botarena.js');
try { require('./lidraughts.js'); } catch (e) { console.log('[lidraughts] yuklanmadi:', e.message); }
'use strict';
const store = require('./store');
const { verifyInitData } = require('./auth');
const guests = require('./guests');
const builtinPieces = require('./builtin-pieces');
require('./shopseed').init(store);
require('./fonseed').init(store);
setTimeout(() => { try { require('./pztour.js').init(store); } catch (e) { console.log('[pzt init]', e.message); } }, 3000);
setTimeout(() => { try { require('./quests.js').init(store); } catch (e) { console.log('[quests init]', e.message); } }, 4000);
setTimeout(() => { try { require('./leagues.js').init(store); } catch (e) { console.log('[leagues init]', e.message); } }, 4500);

const CFG = {
  CREATE_COST: 100,
  JOIN_FEE: 10,
  DAILY_BONUS: 20,
  WIN_CASUAL: 1,
  WIN_TOURNAMENT: 3,
  CASUAL_WINS_PER_DAY: 20,
  SAME_OPPONENT_PER_DAY: 3,
  TOURNAMENT_WINS_CAP: 10,
  HOST_TIERS: [[100, 1500], [70, 1000], [30, 500]],
};

const PZ_PAID_DAY = 100;   // bir kunda shuncha masala uchun tanga beriladi (yechish cheklanmaydi)
const _pzDay = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
const today = () => new Date().toISOString().slice(0, 10);
const user = (id) => store.users()[String(id)] || null;

function note(u, d, why) {
  u.log = u.log || [];
  u.log.push({ t: Date.now(), d, why });
  if (u.log.length > 30) u.log.shift();
  try { require('./eco.js').coin(d, why); } catch (e) {}
}
const SHOP_MAKE = 600;   // o'yinchi toshini yaratish narxi
function shopTg(id, text) { try { require('./gcard.js').tg('sendMessage', { chat_id: id, text }).catch(() => {}); } catch (e) {} }
function add(id, n, why) {
  const u = user(id);
  if (!u || n <= 0) return false;
  u.diamonds = (u.diamonds || 0) + n;
  note(u, n, why);
  store.save();
  return true;
}
function spend(id, n, why) {
  const u = user(id);
  if (!u || (u.diamonds || 0) < n) return false;
  u.diamonds -= n;
  note(u, -n, why);
  store.save();
  return true;
}
function balance(id) { const u = user(id); return u ? (u.diamonds || 0) : 0; }
// 🪙 jarima: har bir xato uchun 1 tanga; balans manfiy bo'lmaydi; ayirilgan tanga daraxtga tushadi
function penalty(id, why) {
  const x = Math.min(1, balance(id));
  if (x <= 0) return 0;
  spend(id, x, why);
  try { require('./daraxtsrv.js').feed(x, String(id)); } catch (e) {}
  return x;
}
// 🏅 daraja tartibi: daraja yopiq bo‘lsa (oldingi darajadan 100 ta yechilmagan) — tanga yo‘q; daraja ichida masalalar ketma-ket
function bookOrder(u, id) {
  let PB, B; try { PB = require('./pzbooks.js'); B = PB.build(); } catch (e) { return { ok: true }; }
  const sv = new Set(u.solved || []);
  for (const k of PB.RK.concat(['dr'])) {
    const ids = (k === 'dr' ? B.dr : B.r[k]) || [], idx = ids.indexOf(id);
    if (idx < 0) continue;
    if (!PB.rankOpen(k, u, B)) return { ok: false, why: 'locked' };
    const f = ids.findIndex(x => !sv.has(x));
    if (f >= 0 && idx > f && !sv.has(id)) return { ok: false, why: 'order' };
    return { ok: true };
  }
  return { ok: true };
}
// 📅 kunlik masala: mijozdagi ro‘yxat tartibida (no bo‘yicha + etyudlar), kuni UTC+5. Kitob tartibidan ozod — tanga beriladi.
function dayPzId() {
  const L = (store.db.puzzles || []).slice().sort((x, y) => (x.no || 0) - (y.no || 0)).map(x => x.id);
  try { require('./etudes.js').puzzleList().forEach(x => L.push(x.id)); } catch (e) {}
  return L.length ? L[Math.floor((Date.now() + 18e6) / 864e5) % L.length] : '';
}

function claimDaily(id) {
  const u = user(id);
  if (!u) return { ok: false, error: 'no_user' };
  // kunlik bonus endi 🔥 kirish seriyasi bilan bir (quests.js): 1..7-kun 20…150 tanga
  const r = require('./quests.js')._t.claimStreak(u);
  if (r.error) return { ok: false, error: 'already', diamonds: u.diamonds };
  note(u, r.amount, 'daily_streak_' + r.day);
  return { ok: true, amount: r.amount, day: r.day, diamonds: u.diamonds };
}

function dayState(u) {
  const d = today();
  if (!u.eco || u.eco.day !== d) u.eco = { day: d, wins: 0, opp: {}, tw: {} };
  return u.eco;
}

// G'alaba mukofoti. tournamentId berilsa turnir g'alabasi (+3), bo'lmasa oddiy (+1).
// Qancha tanga berilganini qaytaradi (0 = limit yoki aldash himoyasi).
function rewardWin(winnerId, loserId, tournamentId) {
  const u = user(winnerId);
  if (!u || String(winnerId) === String(loserId)) return 0;
  const e = dayState(u);
  const X = store.isPremium(u) ? 2 : 1;   // 👑 Premium: 2× tanga, kunlik limit ham 2×
  if (tournamentId) {
    const k = String(tournamentId);
    if ((e.tw[k] || 0) >= CFG.TOURNAMENT_WINS_CAP) return 0;
    e.tw[k] = (e.tw[k] || 0) + 1;
    add(winnerId, CFG.WIN_TOURNAMENT * X, 'tournament_win');
    return CFG.WIN_TOURNAMENT * X;
  }
  const o = String(loserId);
  if (e.wins >= CFG.CASUAL_WINS_PER_DAY * X) return 0;
  if ((e.opp[o] || 0) >= CFG.SAME_OPPONENT_PER_DAY) return 0;
  e.wins++;
  e.opp[o] = (e.opp[o] || 0) + 1;
  add(winnerId, CFG.WIN_CASUAL * X, 'win');
  return CFG.WIN_CASUAL * X;
}

// Turnir yaratish / qatnashish to'lovi. { ok:false, error:'no_diamonds' } qaytarishi mumkin.
function chargeCreate(id) {
  return spend(id, CFG.CREATE_COST, 'tournament_create') ? { ok: true } : { ok: false, error: 'no_diamonds', need: CFG.CREATE_COST };
}
function joinFee(id) { return store.isPremium(user(id) || {}) ? Math.ceil(CFG.JOIN_FEE / 2) : CFG.JOIN_FEE; }   // 👑 50% chegirma

// 🎟 CHIPTA: 20 🪙 — 24 soat davomida turnirlarga cheksiz kirish (Premiumga yarim narx)
const TKT = { PRICE: 20, HOURS: 24, HOST: 5, HOST_FEE: 3 };
function ticketPrice(id) { return store.isPremium(user(id) || {}) ? Math.ceil(TKT.PRICE / 2) : TKT.PRICE; }
function ticketLeft(id) { const u = user(id); const t = u && u.tkt ? u.tkt - Date.now() : 0; return t > 0 ? t : 0; }
function buyTicket(id) {
  const u = user(id); if (!u) return { ok: false, error: 'no_user' };
  if (ticketLeft(id)) return { ok: true, until: u.tkt, already: true };
  const p = ticketPrice(id);
  if (!spend(id, p, 'ticket')) return { ok: false, error: 'no_diamonds', need: p };
  u.tkt = Date.now() + TKT.HOURS * 3600e3; store.save();
  return { ok: true, until: u.tkt, paid: p };
}
function chargeJoin(id) {
  if (ticketLeft(id)) return { ok: true, fee: 0, tkt: true };   // 🎟 chipta bor — kirish bepul
  const f = joinFee(id);
  return spend(id, f, 'tournament_join') ? { ok: true, fee: f } : { ok: false, error: 'no_diamonds', need: f };
}
// Tashkilotchiga ulush: chipta bilan kirgan uchun 5 🪙, to'lov bilan kirgan uchun 3 🪙
function hostShare(creatorId, byTicket) {
  if (!creatorId || creatorId === 'sys') return 0;
  const n = byTicket ? TKT.HOST : TKT.HOST_FEE;
  return add(creatorId, n, 'host_share') ? n : 0;
}
function refund(id, n, why) { return add(id, n, why || 'refund'); }

function isAdmin(id) { return (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean).includes(String(id)); }
// Yashirin admin: reyting va o'yinchilar ro'yxatida boshqalarga ko'rinmaydi
function isHidden(id, u) { if (u === undefined) { try { u = store.users()[String(id)]; } catch (e) { u = null; } } return !!(u && u.hiddenAdm && isAdmin(id)); }
function hostBonus(n) {
  for (const [min, amt] of CFG.HOST_TIERS) if (n > min) return amt;
  return 0;
}
// Turnir tugaganda chaqiring. participantIds = to'lov qilib qatnashganlar.
function finishTournament(creatorId, participantIds) {
  const set = new Set(participantIds.map(String));
  set.delete(String(creatorId));
  const bonus = hostBonus(set.size);
  if (bonus) add(creatorId, bonus, 'host_bonus_' + set.size);
  return { participants: set.size, bonus };
}

// Papka (yoki papkasiz daraja) ichidagi masalalarni 1, 2, 3... qilib qayta raqamlash /*PZRENUM*/
function pzRenum(arr, folder, level) {
  const sib = arr.filter(x => (x.folder || '') === (folder || '') && (folder || x.level === level)).sort((a, b) => (a.no || 0) - (b.no || 0) || (a.at || 0) - (b.at || 0));
  let ch = 0;
  sib.forEach((x, i) => {
    const n = i + 1;
    if (x.no !== n) { x.no = n; ch++; }
    const m = /^(.*\S)\s+\d+$/.exec(String(x.title || '')) || /^(.*?\S)\s*#\d+(?:\s*·.*)?$/.exec(String(x.title || ''));   // "Masala 12" yoki "Damki #326 · muallif"
    if (m && x.title !== m[1] + ' ' + n) { x.title = m[1] + ' ' + n; ch++; }
  });
  return ch;
}
// guruh: papka bo'lsa — papka, bo'lmasa — daraja (Oson / O'rta / Qiyin)
function pzMaxNo(arr, folder, level, skip) { let m = 0; arr.forEach(x => { if (x !== skip && (x.folder || '') === (folder || '') && (folder || x.level === level) && x.no) m = Math.max(m, x.no); }); return m; }
function pzRenumAll(arr, folders) {
  let ch = 0; const fs = new Set((folders || []).concat(arr.map(x => x.folder).filter(Boolean)));
  fs.forEach(f => { ch += pzRenum(arr, f); });
  [1, 2, 3].forEach(lv => { ch += pzRenum(arr, undefined, lv); });
  return ch;
}
function readBody(req, max, cb) {
  let d = '', big = false;
  req.on('data', c => { d += c; if (d.length > max) { big = true; req.destroy(); } });
  req.on('end', () => {
    if (big) return;
    if (/^\s*(null|true|false|-?\d|")/.test(d)) d = '{}';   // JSON obyekt bo'lmasa — bo'sh so'rov
    const fail = e => { try { require('./alert.js').report(e, 'POST ' + String(req.url || '').split('?')[0].slice(0, 60)); } catch (x) {} const r = req._spRes; if (r && !r.headersSent && !r.writableEnded) send(r, 500, { error: 'server' }); };
    try { const x = cb(d); if (x && typeof x.catch === 'function') x.catch(fail); } catch (e) { fail(e); }   // xato bo'lsa ham javob qaytadi, so'rov osilib qolmaydi
  });
}

// ⚡ JSON javoblar gzip bilan beriladi (telefonga 5-8 barobar kam ma'lumot ketadi).
// Katta javoblar asinxron siqiladi — server boshqa o'yinchilarni kutdirib qo'ymaydi.
const _zl = require('zlib');
function send(res, code, obj) { return sendStr(res, code, JSON.stringify(obj)); }
function sendStr(res, code, str) {
  const body = Buffer.from(str);
  const h = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  const ae = String((res.req && res.req.headers && res.req.headers['accept-encoding']) || '');
  const raw = () => { if (res.destroyed || res.writableEnded) return; h['Content-Length'] = body.length; res.writeHead(code, h); res.end(body); };
  const kind = require('./perfcontrol').encoding(ae);
  h['Vary'] = 'Accept-Encoding';
  if (body.length < 1400 || !kind) return raw();
  const out = (e, packed) => {
    if (res.destroyed || res.writableEnded) return;
    if (e || !packed) return raw();
    h['Content-Encoding'] = kind; h['Content-Length'] = packed.length; res.writeHead(code, h); res.end(packed);
  };
  if (kind === 'br') _zl.brotliCompress(body, { params: { [_zl.constants.BROTLI_PARAM_QUALITY]: 4 } }, out);
  else _zl.gzip(body, { level: 5 }, out);
}

// HTTP: GET /api/economy, GET /api/balance, POST /api/daily (sarlavha: x-init-data)
var _ldC = null;   // 🏅 /api/leaders keshi (60 soniya)
var _pzCache = null; const PZ_CNT_MS = 60000;   // 🧩 masalalar ro'yxati keshi (yechuvchilar sanog'i 1 daqiqada yangilanadi)
function pzHeavy(store, etL) {
  const key = [(store.db.puzzles || []).length, store.db.pzVer || 0, (etL || []).length].join(':');
  if (_pzCache && _pzCache.key === key && Date.now() - _pzCache.at < PZ_CNT_MS) return _pzCache;
  const c = {};
  Object.values(store.users()).forEach(v => (v.solved || []).forEach(i => { c[i] = (c[i] || 0) + 1; }));
  const list = (store.db.puzzles || []).slice().sort((x, y) => (x.no || 0) - (y.no || 0)).map(x => Object.assign({}, x, { cnt: c[x.id] || 0 }));
  const etl = (etL || []).map(x => [x.id.slice(2), x.no, x.level, x.b32, x.t, c[x.id] || 0]);
  _pzCache = { key, at: Date.now(), list: JSON.stringify(list), etl: JSON.stringify(etl) };
  return _pzCache;
}
function handle(req, res, url) {
  const p = url.pathname; req._spRes = res;
  if (p.startsWith('/api/weekly')) return require('./weeklysrv').handle(req,res,url,{verifyInitData,send,readBody,isAdmin});
  if (p.startsWith('/api/quiz')) { try { if (require('./quiz.js').handle(req, res, url)) return true; } catch (e) { console.log('[quiz] api:', e.message); } }   // 🧠 viktorina (admin)
  try {
    if (p.startsWith('/api/')) {
      const _sg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
      if (_sg) { const _su = store.users()[String(_sg.id)]; if (_su && Date.now() - (_su.lastSeen || 0) > 60000) _su.lastSeen = Date.now(); }
    }
  } catch (e) {}
  if (p === '/api/season' && req.method === 'GET') { const _t = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN); if (!_t) { send(res, 401, { error: 'auth' }); return true; } send(res, 200, require('./season.js').view(_t.id)); return true; }
  if (p === '/api/wager' && req.method === 'GET') { const W = require('./wager.js'); send(res, 200, { stakes: W.STAKES, fee: W.FEE, top: W.top() }); return true; }
  if (p === '/api/name' && req.method === 'POST') {   // ✏️ ism o'zgartirish (Premium)
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    const u = store.getOrCreate(_tg);
    readBody(req, 4096, d => {
      let j = {}; try { j = JSON.parse(d || '{}'); } catch (e) { return send(res, 400, { error: 'bad' }); }
      const nm = String(j.name || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 28);
      if (nm.length < 2) return send(res, 400, { error: 'Ism juda qisqa' });
      if (!store.isPremium(u) && !isAdmin(String(_tg.id))) return send(res, 400, { error: 'Ism o‘zgartirish faqat Premium uchun', prem: true });
      u.name = nm; u.cn = 1; store.save();
      send(res, 200, { ok: true, name: nm });
    });
    return true;
  }
  if (p === '/api/caps' && req.method === 'GET') { send(res, 200, require('./flags.js').capsAll()); return true; }
  if (p === '/api/ticket') {   // 🎟 chipta: holati (GET) va sotib olish (POST)
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    const uid = String(_tg.id); store.getOrCreate(_tg, req.method !== 'GET');
    if (req.method === 'GET') { send(res, 200, { left: ticketLeft(uid), price: ticketPrice(uid), hours: TKT.HOURS, balance: balance(uid) }); return true; }
    if (req.method === 'POST') { const r = buyTicket(uid); send(res, r.ok ? 200 : 400, Object.assign(r, { left: ticketLeft(uid), price: ticketPrice(uid), balance: balance(uid) })); return true; }
  }
  if (p === '/api/pzext/judge') { if (require('./pzext.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }   // 🧩 chala kombinatsiyani oxirigacha o'ynash
  if (p.startsWith('/api/daraxt')) { if (require('./daraxtsrv.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }   // 🌳 tanga daraxti
  if (p.startsWith('/api/adv')) { if (require('./sarguzashtsrv.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }   // 🗺 sarguzasht xaritasi
  if (p.startsWith('/api/pzbook')) { if (require('./pzbooks.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }   // 📚 kitob muqovalari
  if (p.startsWith('/api/pzchk')) { if (require('./pzchk.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }   // 🧩 masalalar tekshiruvi va «Xato bor» xabarlari
  if (p === '/api/tuzoq/reel') { if (require('./tuzoqreel.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }   // 🎬 tuzoqdan Reel (admin)
  if (p === '/api/reel') { if (require('./reelgen.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }   // 🎬 masaladan Reel (admin)
  if (p.startsWith('/api/kkadm')) { if (require('./kkadm.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }
  if (p.startsWith('/api/ld/')) { require('./ldmatch.js').http(req, res, p, { verifyInitData, send, readBody }); return true; }
  if (p.startsWith('/api/dragonworkshop/')) return require('./dragonadm').handle(req,res,p,{verifyInitData,send,readBody});
  if (p.startsWith('/api/dragon')) { if (require('./dragonsrv.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }
  if (p.startsWith('/api/baza/')) { if (require('./bazapoz.js').handle(req, res, url, { send, readBody, auth: r => guests.verify(r.headers['x-init-data']) || verifyInitData(r.headers['x-init-data'] || '', process.env.BOT_TOKEN) })) return true; }   // partiyalar bazasi
  if (p === '/api/ai/tahlil') { if (require('./tahlil.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }   // 🐉 hammaning tahlil taxtasi
  if (p === '/api/explore' || p === '/api/ai/multipv') { if (require('./posdb.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }
  if (p.startsWith('/api/kkrep')) { if (require('./kkrep.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }
  if (p.startsWith('/api/kkbook')) { if (require('./kkbook.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }
  if (p === '/api/notify') { if (require('./notify.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }
  if (p.startsWith('/api/social/')) { if (require('./social.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }
  if (p === '/api/admin/eco') { if (require('./eco.js').handle(req, res, p, { verifyInitData, send })) return true; }
  if (p === '/api/gif') { if (require('./gif.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }
  if (p.startsWith('/api/corr')) { if (require('./corr.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }
  if (p === '/api/endgame') { if (require('./endgame.js').handle(req, res, p, { verifyInitData, send })) return true; }
  if (p === '/api/region') { if (require('./region.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }
  if (p.startsWith('/api/gift/')) { if (require('./gift.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }
  if (p.startsWith('/api/premium')) { if (require('./premium.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }
  if (p === '/api/campaign-preview') {
    if(!require('./campaign-live').enabled()){send(res,404,{error:'disabled'});return true;}
    if(req.method!=='GET'){send(res,405,{error:'read only'});return true;}
    const t=verifyInitData(req.headers['x-init-data']||'',process.env.BOT_TOKEN);
    if(!t||!t.id){send(res,401,{error:'auth'});return true;}
    if(!require('./campaign-live').isLive()&&!isAdmin(t.id)&&process.env.CAMPAIGN_DEC26_TEST_USERS!=='1'){send(res,403,{error:'admin preview only'});return true;}
    if(!store.isReady()){send(res,503,{error:'database not ready'});return true;}
    res.setHeader('Cache-Control','no-store');
    if(t._campaignStart&&!store.users()[String(t.id)])store.getOrCreate(t,false);
    const state=require('./campaign-preview').view(t.id);
    const live=require('./campaign-live').isLive(),status=store.campaignStatus();
    state.preview=!live;state.payoutsEnabled=live&&status.safe;state.paid=live&&status.paid;
    if(isAdmin(t.id)){const S=require('./campaign-settlement');state.adminSummary={...S.summary(S.plan(store.users())),ended:Date.now()>=S.end,automaticPayout:state.payoutsEnabled,paid:state.paid};}
    const bot=String(process.env.BOT_USERNAME||'DraughtsPRObot'),app=String(process.env.APP_NAME||'play');
    send(res,200,{...state,admin:isAdmin(t.id),link:'https://t.me/'+bot+'/'+app+'?startapp=promo_dec26_'+String(t.id)});return true;
  }
  if (p === '/api/ref') { if (require('./ref.js').handle(req, res, p, { verifyInitData, send })) return true; }
  if (p === '/api/report' || p === '/api/mod') { if (require('./mod.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }
  if (p === '/api/telegram-inline-games') return require('./telegraminlinegames').handle(req,res,p,{verifyInitData,send,readBody,isAdmin});
  if (p === '/api/daily-quiz-admin') return require('./kanal.js').qadmin(req,res,url,{verifyInitData,send,readBody,isAdmin});
  if (p === '/api/quick-ad-groups') return require('./quickadgroups').handle(req,res,p,{verifyInitData,send,readBody,isAdmin});
  if (p === '/api/pchat/last' || p === '/api/pchat/img' || p === '/api/pchat/aud' || p === '/api/pchat/up' || p === '/api/pchat/tgav') return require('./pchat').http(req,res,url,{send,verifyInitData,readBody});   // 💬 umumiy chat: o'qilmaganlar
  if (p === '/api/fon' || p === '/api/fon/img') return require('./fon').http(req,res,url,{send,readBody,verifyInitData});   // tanlangan fon, doska va o'z rasmi
  if (p === '/api/aksiya' || p === '/api/aksiya/dragon') return require('./aksiya.js').http(req, res, url, { send, verifyInitData });   // «Do‘st olib keling» aksiyasi
  if (p === '/api/reklama' || p.startsWith('/api/reklama/')) return require('./reklama.js').http(req, res, url, { send, readBody, verifyInitData, isAdmin });   // admin: aksiya va obunachilarga xabar
  if (p === '/api/video' || p.startsWith('/api/video/')) return require('./videosrv.js').http(req, res, url, { send, verifyInitData });   // «Video yaratish»: 50 tanga
  if (p === '/api/guruh') return require('./guruh').http(req,res,url,{send,verifyInitData});   // guruhga qo'shilish va 100 tanga
  if (p.startsWith('/api/ig/')) return require('./igsync').http(req,res,url,{send,verifyInitData});   // 🎬 Instagram videolari + izoh uchun tanga
  if (p.startsWith('/api/sup/')) return require('./support').handle(req,res,url,{verifyInitData,send,readBody,isAdmin});   // 💬 yordam yozishmasi
  if (p === '/api/dgw') { if (require('./dgwatch.js').handle(req, res, p, { verifyInitData, send, readBody })) return true; }   // 🐉 Dragon kuzatuvi kimga ochiq (admin)
  if (p.startsWith('/api/auth/')) { if (require('./weblogin.js').handle(req, res, p, { send, readBody })) return true; }
  if (p.startsWith('/api/pzt/')) { if (require('./pztour.js').handle(req, res, p, { store, verifyInitData, send, readBody })) return true; }
  if (p.startsWith('/api/battle/')) { if (require('./pzbattle.js').handle(req, res, p, { store, verifyInitData, send, readBody })) return true; }
  if (p === '/api/quests' || p.startsWith('/api/quests/') || p.startsWith('/api/share/') || p === '/api/admin/stats') { if (require('./quests.js').handle(req, res, p, { store, verifyInitData, send, readBody })) return true; }
  if (p === '/api/league' || p.startsWith('/api/league/')) { if (require('./leagues.js').handle(req, res, p, { store, verifyInitData, send, readBody })) return true; }
  if (p.startsWith('/api/etudes/')) { if (require('./etudes.js').handle(req, res, p, { verifyInitData, send })) return true; }
  if (p.startsWith('/api/rush/')) { if (require('./pzrush.js').handle(req, res, p, { store, verifyInitData, send, readBody })) return true; }
  if (p === '/api/economy' && req.method === 'GET') { send(res, 200, CFG); return true; }
  const _ADM = tg => !!(tg && (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean).includes(String(tg.id)));
  if (p === '/api/botadmin' && req.method === 'GET') { const tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN); send(res, 200, { admin: _ADM(tg) }); return true; }
  if (p === '/api/botpower' && req.method === 'GET') { send(res, 200, { power: (store.db && store.db.botPower) || {} }); return true; }
  // 🎨 Platforma foni — admin hamma uchun standart mavzuni belgilaydi.
  // O'zi mavzu tanlagan foydalanuvchi o'zinikida qoladi (theme.js dagi spThUser bayrog'i).
  const _THK = ['w', 'e', 'a', 'b', 'c', 'd', 'f18'];
  if (p === '/api/platformtheme' && req.method === 'GET') {
    const tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    send(res, 200, { theme: (store.db && store.db.platformTheme) || '', admin: _ADM(tg) }); return true;
  }
  // «Eski bosh sahifa» tugmasi: kim qaysi ko'rinishni tanlagani; sonini faqat admin ko'radi (eskibosh.js)
  if (p === '/api/eskibosh') {
    const tg = guests.verify(req.headers['x-init-data']) || verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN), id = tg ? String(tg.id) : '';
    if (!id) { send(res, 401, { error: 'auth' }); return true; }
    const son = () => { if (!_ADM(tg)) return { ok: 1 }; const o = { ok: 1, eski: 0, qaytgan: 0 }; Object.values(store.users()).forEach(u => { if (u && u.eskiB === 1) o.eski++; else if (u && u.eskiB === 0) o.qaytgan++; }); return o; };
    if (req.method !== 'POST') { send(res, 200, son()); return true; }
    readBody(req, 200, body => {
      let j = {}; try { j = JSON.parse(body) || {}; } catch (e) {}
      const u = store.users()[id], v = j.eski ? 1 : 0; if (u && u.eskiB !== v) { u.eskiB = v; store.save(); }
      send(res, 200, son());
    });
    return true;
  }
  if (p === '/api/platformtheme' && req.method === 'POST') {
    const tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_ADM(tg)) { send(res, 403, { error: 'admin emassiz' }); return true; }
    readBody(req, 500, body => {
      let j = {}; try { j = JSON.parse(body); } catch (e) {}
      const k = String(j.theme || '');
      if (k && !_THK.includes(k)) { send(res, 400, { error: 'noto‘g‘ri mavzu' }); return; }
      if (!store.db) { send(res, 400, { error: 'baza tayyor emas' }); return; }
      if (k) store.db.platformTheme = k; else delete store.db.platformTheme;
      store.save(); send(res, 200, { ok: 1, theme: k });
    });
    return true;
  }
  if (p === '/api/botpower' && req.method === 'POST') {
    const tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_ADM(tg)) { send(res, 403, { error: 'admin emassiz' }); return true; }
    readBody(req, 5000, body => {
      let j = {}; try { j = JSON.parse(body); } catch (e) {}
      const uid = String(j.uid || ''), pct = Math.round(+j.pct);
      if (!/^bot[a-z_]*$/.test(uid) || !store.db) { send(res, 400, { error: 'noto‘g‘ri so‘rov' }); return; }
      const d = store.db; if (!d.botPower) d.botPower = {};
      if (pct >= 1 && pct <= 100) d.botPower[uid] = pct; else delete d.botPower[uid];
      store.save(); send(res, 200, { ok: 1, power: d.botPower });
    });
    return true;
  }
  if (p === '/api/botedit' && req.method === 'POST') {
    const tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_ADM(tg)) { send(res, 403, { error: 'admin emassiz' }); return true; }
    readBody(req, 200000, async body => {
      try {
        let j; try { j = JSON.parse(body); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
        if (!j || typeof j !== 'object') return send(res, 400, { error: 'bad_json' });
        const uid = String(j.uid || '');
        if (!/^bot(?:_[a-z0-9]+)*$/.test(uid) || uid.length > 80) return send(res, 400, { error: 'bad_uid' });
        const patch = {};
        if (j.name != null) {
          const n = String(j.name).replace(/[\u0000-\u001f<>'"\\]/g, '').trim().slice(0, 24);
          if (n) patch.name = n;
        }
        if (j.img != null) {
          const a = String(j.img);
          if (!/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(a) || a.length > 150000) return send(res, 400, { error: 'Rasm formati yoki hajmi noto‘g‘ri' });
          patch.img = a;
        }
        if (!patch.name && !patch.img) return send(res, 400, { error: 'Nom yoki rasm tanlang' });
        if (!(await store.saveBotProfile(uid, patch))) return send(res, 503, { error: 'Bazaga saqlanmadi. Qayta urinib ko‘ring.' });
        if (patch.name) { try { global.__botRename && global.__botRename(uid, patch.name); } catch (e) {} }
        send(res, 200, { ok: true });
      } catch (e) { console.log('[botedit]', e.message); send(res, 500, { error: 'Saqlash xatosi' }); }
    });
    return true;
  }
  if (p.startsWith('/api/av/bot') && req.method === 'GET') {
    let uid; try { uid = decodeURIComponent(p.slice(8)); } catch (e) { res.writeHead(400, { 'Cache-Control': 'no-store' }); res.end(); return true; }
    const a = ((store.db.botAv || {})[uid]) || '';
    const m = /^data:image\/jpeg;base64,(.+)$/.exec(a);
    if (!m) { res.writeHead(404, { 'Cache-Control': 'public, max-age=300' }); res.end(); return true; }
    // 🗄 Ilgari no-store edi: botlar ro'yxati har ochilganda hamma rasm qaytadan yuklanardi.
    // Endi klub rasmi kabi 1 soat keshlanadi; admin rasmni almashtirsa ETag o'zgaradi va
    // brauzer yangisini oladi (shart bajarilmasa 304 — bayt ketmaydi).
    const etag = 'W/"' + require('crypto').createHash('md5').update(a).digest('hex').slice(0, 16) + '"';
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, { 'ETag': etag, 'Cache-Control': 'public, max-age=3600' }); res.end(); return true;
    }
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600', 'ETag': etag });
    res.end(Buffer.from(m[1], 'base64')); return true;
  }
  if (p.startsWith('/api/clubav/') && req.method === 'GET') {   // 🖼 klub rasmi — brauzer keshlaydi, holat yuborishda ketmaydi
    let a = ''; try { a = require('./clubs.js').imgOf(decodeURIComponent(p.slice(12).split('?')[0])); } catch (e) {}
    const m = /^data:image\/jpeg;base64,(.+)$/.exec(a || '');
    if (!m) { res.writeHead(404, { 'Cache-Control': 'public, max-age=300' }); res.end(); return true; }
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' }); res.end(Buffer.from(m[1], 'base64')); return true;
  }
  if (p.startsWith('/api/av/') && req.method === 'GET') {
    const _u = store.users()[decodeURIComponent(p.slice(8))];
    const _m = /^data:image\/jpeg;base64,(.+)$/.exec(store.avOf(_u));
    if (!_m) { res.writeHead(404, { 'Cache-Control': 'public, max-age=300' }); res.end(); return true; }   // rasmi yo'q — telefon 5 daqiqa qayta so'ramasin
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=300' });
    res.end(Buffer.from(_m[1], 'base64'));
    return true;
  }
  if ((p === '/api/avatar' || p === '/api/bio') && req.method === 'POST') {
    const tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!tg) { send(res, 401, { error: 'auth' }); return true; }
    const u = store.getOrCreate(tg);
    readBody(req, 200000, body => {
      let j = {};
      try { j = JSON.parse(body); } catch (e) {}
      if (p === '/api/avatar') {
        const a = String(j.img || '');
        if (!store.isPremium(u)) return send(res, 403, { error: 'premium' });   // 🖼 faqat Premium
        { const M = require('./mod.js'); if (M.isAvBanned(u.id)) return send(res, 403, { error: 'av_ban', text: M.avText(u.id) }); }
        if (!/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(a) || a.length > 150000) return send(res, 400, { error: 'bad_image' });
        u.avatar = a;
      } else {
        u.about = String(j.bio || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 120);
        if (typeof u.bio === 'string') u.bio = [];   // eski to'qnashuvni tozalash
      }
      store.save();
      send(res, 200, { ok: true });
    });
    return true;
  }

  if (p === '/api/feedback' && req.method === 'POST') {
    const tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    let raw = '';
    req.on('data', d => { raw += d; if (raw.length > 4000) req.destroy(); });
    req.on('end', () => {
      let text = '';
      try { text = String((JSON.parse(raw) || {}).text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 1000); } catch (e) {}
      if (text.length < 5) return send(res, 400, { error: 'Xabar juda qisqa' });
      const who = tg ? ((tg.first_name || tg.name || '') + ' #' + tg.id) : 'mehmon';
      global.__fbAt = global.__fbAt || {};
      const k = tg ? String(tg.id) : (require('./webaccounts').clientIp(req) || 'x');
      const now = Date.now(), arr = (global.__fbAt[k] || []).filter(t => now - t < 3600000);
      if (arr.length >= 5) return send(res, 429, { error: 'Juda ko‘p xabar. Keyinroq urinib ko‘ring' });
      arr.push(now); global.__fbAt[k] = arr;
      try { require('fs').appendFileSync(require('path').join(__dirname, 'feedback.txt'), new Date().toISOString() + ' | ' + who + ' | ' + text + '\n'); } catch (e) {}
      try {
        // 💬 barcha adminlarga (ADMIN_IDS, eski ADMIN_ID ham) — admin shu xabarga «Reply» qilsa, javob foydalanuvchiga boradi (bot.js)
        const ids = [...new Set(String((process.env.ADMIN_IDS || '') + ',' + (process.env.ADMIN_ID || '')).split(',').map(x => x.trim()).filter(Boolean))];
        if (process.env.BOT_TOKEN) ids.forEach(id => {
          const un = tg && tg.username ? ' @' + tg.username : '';
          const body = JSON.stringify({ chat_id: id, text: '💬 Taklif/shikoyat\n' + who + un + '\n\n' + text + '\n\n↩️ Javob berish uchun shu xabarga «Reply» qiling' });
          const r = require('https').request({ hostname: 'api.telegram.org', path: '/bot' + process.env.BOT_TOKEN + '/sendMessage', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } });
          r.on('error', () => {}); r.end(body);
        });
        // eski ilova versiyasidan kelgan xabar ham yangi yozishmaga tushadi
        try { if (tg && store.isReady()) { const sp = require('./support'), sr = sp.root(store.db), th = sp.thread(sr, tg.id, tg.first_name || tg.username || ''); th.m.push({ id: sr.seq++, f: 'u', t: Date.now(), x: text }); th.ua = (th.ua || 0) + 1; th.st = 'open'; th.last = Date.now(); } } catch (e) {}
        try { const d = store.db; if (d) { d.feedback = (d.feedback || []).concat([{ t: Date.now(), uid: tg ? String(tg.id) : null, name: who, text }]).slice(-300); if (store.save) store.save(); } } catch (e) {}
      } catch (e) {}
      send(res, 200, { ok: true });
    });
    return true;
  }
  if (p === '/api/hideme') {
    const _t = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_t) { send(res, 401, { error: 'auth' }); return true; }
    const _id = String(_t.id), _adm = isAdmin(_id), _u = store.users()[_id];
    if (req.method === 'GET') { send(res, 200, { admin: _adm, on: !!(_adm && _u && _u.hiddenAdm) }); return true; }
    if (req.method === 'POST') {
      if (!_adm || !_u) { send(res, 403, { error: 'admin emassiz' }); return true; }
      readBody(req, 200, body => {
        let j = {}; try { j = JSON.parse(body); } catch (e) {}
        if (j.on) _u.hiddenAdm = true; else delete _u.hiddenAdm;
        _ldC = null; store.save();
        send(res, 200, { ok: true, on: !!_u.hiddenAdm });
      });
      return true;
    }
  }
  if (p === '/api/leaderboard' && req.method === 'GET') {
    if (!guests.verify(req.headers['x-init-data']) && !verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN)) { send(res, 401, { error: 'auth' }); return true; }
    const all = Object.entries(store.users()).filter(([id, u]) => !isHidden(id, u)).map(([id, u]) => {
      const g = u.games || 0, w = u.wins || 0;
      return {
        id, name: u.name || 'Oyinchi', elo: u.elo || 1000, diamonds: u.diamonds || 0,
        games: g, wins: w, losses: u.losses || 0, draws: u.draws || 0,
        best: u.bestStreak || 0, tw: u.tournWins || 0, pct: g >= 20 ? Math.round(w * 100 / g) : 0,
        av: (store.avOf(u) && u.avatar.length < 500) ? u.avatar : '',
        hasAv: !!store.avOf(u), premium: !!store.isPremium(u)
      };
    });
    const top = (key, minGames) => all.filter(x => x.games >= (minGames || 0) && x[key] > 0)
      .sort((a, b) => b[key] - a[key] || b.elo - a.elo).slice(0, 200);
    send(res, 200, {
      total: all.length,
      elo: all.slice().sort((a, b) => b.elo - a.elo || b.games - a.games).slice(0, 200),
      wins: top('wins'), games: top('games'), diamonds: top('diamonds'),
      best: top('best'), tourn: all.filter(x => x.tw > 0).sort((a, b) => b.tw - a.tw || b.elo - a.elo).slice(0, 200), pct: top('pct', 20)
    });
    return true;
  }
  if (p.startsWith('/api/user/') && req.method === 'GET') {
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    const _id = decodeURIComponent(p.slice(10));
    const _u = store.users()[_id];
    if (!_u) { send(res, 404, { error: 'none' }); return true; }
    send(res, 200, {
      id: _id, name: _u.name || 'Oyinchi', elo: _u.elo || 1000, diamonds: _u.diamonds || 0,
      wins: _u.wins || 0, losses: _u.losses || 0, draws: _u.draws || 0, games: _u.games || 0,
      bestStreak: _u.bestStreak || 0, tournWins: _u.tournWins || 0,
      rt: (function () { try { return require('./glicko.js').view(_u); } catch (e) { return null; } })(),
      bio: (typeof _u.about === 'string' ? _u.about : (typeof _u.bio === 'string' ? _u.bio : '')), vip: isAdmin(String(_id)), hasAv: !!store.avOf(_u), premium: !!store.isPremium(_u), lastSeen: _u.lastSeen || 0, elchi: require('./ref.js').elchi(_u), aks: require('./aksiya.js').rank(_id), region: _u.region || '', country: _u.country || '', titles: (_u.titles || []).slice(-3).reverse().map(x => x.t), bhunt: (_u.bhunt || []).slice(-20).reverse(), ach: (require('./ach.js').sync(_id, { quiet: true }), require('./ach.js').list(_id, false)),
      stones: (() => { const S = store.db.shop || [], eq = _u.equipped === '-' ? '' : (_u.equipped || ((S.find(x => x.def) || {}).id) || ''); return S.filter(x => x.def || (_u.owned || []).includes(x.id)).slice(0, 24).map(x => ({ id: x.id, name: x.name, eq: x.id === eq })); })(),
      myDiamonds: ((store.users()[String(_tg.id)] || {}).diamonds) || 0, giftFee: [require('./gift.js').FEE_PCT, require('./gift.js').FEE_MIN],
      ...(isAdmin(_tg.id) ? { adm: true, regions: require('./region.js').REGIONS, countries: Object.entries(require('./flags.js').COUNTRIES).map(([k, v]) => [k, v[1]]), sanc: require('./mod.js').info(_id), cheat: require('./cheat.js').stats(_id), dgw: require('./dgwatch.js').allowed(_id), dgwAdm: require('./dgwatch.js').isAdmin(_id) } : {})
    });
    return true;
  }
  if (p === '/api/archive/replay' && req.method === 'GET') {
    const u = guests.verify(req.headers['x-init-data']) || verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!u) { send(res,401,{error:'auth'}); return true; }
    const key = url.searchParams.get('key') || '';
    if (!/^[a-f0-9]{64}$/.test(key)) { send(res,400,{error:'key'}); return true; }
    require('./gamearchive').find(key).then(g => {
      if (!g) return send(res,404,{error:'not_found'});
      const {wu,bu,...publicGame} = g;
      send(res,200,publicGame);
    }).catch(e=>{console.log('[archive replay]',e.message);send(res,503,{error:'archive_unavailable'});});
    return true;
  }
  if (p === '/api/archive/counts' && req.method === 'GET') {   // arxivdagi jami va bugungi partiyalar soni
    if (!guests.verify(req.headers['x-init-data']) && !verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN)) { send(res, 401, { error: 'auth' }); return true; }
    require('./gamearchive').counts().then(o => send(res, 200, o), e => { console.log('[archive counts]', e.message); send(res, 503, { error: 'archive_unavailable' }); });
    return true;
  }
  if (p === '/api/archive' && req.method === 'GET') {
    const _tg = guests.verify(req.headers['x-init-data']) || verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    const scope = url.searchParams.get('scope') || 'mine';
    const before = url.searchParams.get('before') || '';
    require('./gamearchive').list(scope, guests.identities(_tg.id), before).then(async d => { try { if (!guests.isGuest(_tg.id)) Object.assign(d,await require('./weeklysrv').listStats(d.list,String(_tg.id),isAdmin(_tg.id))); } catch(e) {} send(res,200,d); }).catch(e => {
      console.error('[gamearchive] list:', e.message);
      send(res, e.message === 'Invalid archive cursor' ? 400 : 503, { error: 'archive_unavailable' });
    });
    return true;
  }
  // 🏠 bosh sahifa: oxirgi o'yinlar, masalalar, reyting (yengil — bitta so'rov)
  if (p === '/api/home' && req.method === 'GET') {
    const _tg = guests.verify(req.headers['x-init-data']) || verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    const _id = String(_tg.id), _u = store.users()[_id] || {}, _dk = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10), _pd = store.db.pzDay;
    const ids = guests.identities(_id);
    const recent = new Map();
    for (const id of ids) for (const g of (store.users()[id]?.arch || []).slice(0, 5)) recent.set(JSON.stringify([g.id, g.at, g.wu, g.bu]), g);
    const arch = [...recent.values()].sort((a, b) => b.at - a.at).slice(0, 5).map(g => {
      const me = ids.includes(g.wu) ? 'white' : ids.includes(g.bu) ? 'black' : (g.w && g.w === _u.name ? 'white' : g.b && g.b === _u.name ? 'black' : null);
      return { id: g.id, at: g.at, w: g.w, b: g.b, win: g.win, tc: g.tc, me, oe: me === 'white' ? g.be : me === 'black' ? g.we : null, m: g.m, o: g.o, f: g.f, v: g.v };
    });
    if (guests.isGuest(_id)) {
      send(res, 200, { name: _tg.first_name, guest: true, diamonds: null, elo: null, arch, fx: store.db.hxFx !== false, tick: store.db.hxTick !== false });
      return true;
    }
    let _rt = null; try { _rt = require('./glicko.js').view(_u); } catch (e) {}
    send(res, 200, { name: _u.name || '', diamonds: _u.diamonds == null ? null : _u.diamonds, elo: _u.elo || 1500, rt: _rt, solved: (_u.solved || []).length, day: _pd && _pd.d === _dk ? (_pd.c[_id] || 0) : 0, arch, fx: store.db.hxFx !== false, tick: store.db.hxTick !== false,
      pzs: (_u.pzLastDay === _dk || _u.pzLastDay === new Date(Date.now() + 5 * 3600e3 - 864e5).toISOString().slice(0, 10)) ? (_u.pzStreak || 0) : 0 });
    return true;
  }
  // 🏅 bosh sahifa reyting lentasi: har yo'nalish bo'yicha faqat 1-o'rin (yengil javob, 60 soniya kesh)
  if (p === '/api/leaders' && req.method === 'GET') {
    if (!_ldC || Date.now() - _ldC.t > 60000) {
      const K = { elo: u => (u.games || 0) >= 10 ? (u.elo || 0) : 0, wins: u => u.wins || 0, games: u => u.games || 0, best: u => u.bestStreak || 0, diamonds: u => u.diamonds || 0, tw: u => u.tournWins || 0 };
      const top = {};
      for (const [id, u] of Object.entries(store.users())) {
        if (!u || /^bot/i.test(id) || isHidden(id, u)) continue;
        for (const k in K) { const v = K[k](u); if (v > 0 && (!top[k] || v > top[k].v)) top[k] = { name: u.name || 'O‘yinchi', v }; }
      }
      _ldC = { t: Date.now(), d: top };
    }
    send(res, 200, _ldC.d);
    return true;
  }
  // ✨ bosh sahifa sozlamalari — hamma foydalanuvchi uchun; admin yoqadi / o'chiradi: fx — jonli effektlar, tick — reyting lentasi
  if (p === '/api/hxfx') {
    if (req.method === 'GET') { send(res, 200, { fx: store.db.hxFx !== false, tick: store.db.hxTick !== false }); return true; }
    if (req.method === 'POST') {
      const _t = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
      if (!_t || !isAdmin(_t.id)) { send(res, 403, { error: 'admin emassiz' }); return true; }
      readBody(req, 1000, body => {
        let j = {}; try { j = JSON.parse(body); } catch (e) {}
        if ('fx' in j) store.db.hxFx = !!j.fx;
        if ('tick' in j) store.db.hxTick = !!j.tick;
        store.save(); send(res, 200, { ok: true, fx: store.db.hxFx !== false, tick: store.db.hxTick !== false });
      });
      return true;
    }
  }
  // ⭐ Reyting jadvali (faqat odamlar): ?cat=bullet|blits|rapid|corr & f=all|friends|region|week ; ?cat=bots — botlar
  if (p === '/api/rating' && req.method === 'GET') {
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN) ||
      (url.searchParams.get('cat') === 'bots' ? guests.verify(req.headers['x-init-data']) : null);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    const miniCat = url.searchParams.get('cat');
    if (['liga', 'clubs', 'rich', 'most', 'art'].includes(miniCat)) { require('./ratingx.js').send(res, send, miniCat, url.searchParams.get('f') || 'all', String(_tg.id), { isHidden }); return true; }   // 👥 klublar, tanga, o'yin soni, chiroyli o'yinlar
    if(['intl_bullet','intl_blits','intl_rapid'].includes(miniCat)&&require('./intlroom').online()){send(res,200,require('./intlratings').view(miniCat.slice(5),String(_tg.id)));return true;}
    if (['ug','mm','go','gomoku'].includes(miniCat)) {
      const MG = require('./mgplay.js'), us = store.users(), uid = String(_tg.id);
      const rows = MG.board(miniCat).filter(x => {
        const u = us[x.uid];
        return !!u && !u.banned && (String(x.uid) === uid || !isHidden(x.uid,u));
      }).map(x => {
        const v = MG.pub(miniCat,x.uid), u = us[x.uid];
        return { id:String(x.uid), name:x.name, r:x.r, prov:!!x.p, n:x.n,
          w:v.w, l:v.l, dr:v.d, pct:v.n ? Math.round(v.w*100/v.n) : 0,
          hasAv:!!x.av, premium:!!store.isPremium(u) };
      });
      const m = MG.pub(miniCat,uid), pos = rows.findIndex(x => x.id === uid);
      send(res,200,{cat:miniCat,list:rows.slice(0,100),total:rows.length,
        me:{pos:pos<0?null:pos+1,r:m.r,prov:!!m.p,n:m.n,hasAv:!!store.avOf(us[uid]||{}),name:(us[uid]||{}).name||''}});
      return true;
    }
    const G = require('./glicko.js'); G.ensure();
    const _q = new URL(req.url, 'http://x').searchParams, cat = G.CATS.includes(_q.get('cat')) || _q.get('cat') === 'chk' ? _q.get('cat') : (_q.get('cat') === 'bots' ? 'bots' : 'blits'), f = _q.get('f') || 'all';
    const _id = String(_tg.id), us = store.users(), me = us[_id] || {};
    if (cat === 'bots') {
      let L = []; try { const nm = store.db.botNames || {}; L = Object.keys(G.BOT0).map(id => Object.assign({ id, name: nm[id] || G.BOTN[id], bot: 1, hasAv: !!((store.db.botAv || {})[id]) }, G.botView(id))).sort((a, b) => b.r - a.r); } catch (e) {}
      send(res, 200, { cat, list: L }); return true;
    }
    const now = Date.now(), ACT = 14 * 864e5, fr = new Set((me.friends || []).map(String).concat([_id]));
    let rows = [];
    for (const [id, u] of Object.entries(us)) {
      if (!u || G.isBot(id) || u.banned || (id !== _id && isHidden(id, u))) continue;
      if (f === 'friends' && !fr.has(id)) continue;
      if (f === 'region' && (!me.region || u.region !== me.region)) continue;
      const p = u.rt && u.rt[cat]; if (!p || !p.n) continue;
      const v = G.view(u)[cat];
      const g = u.games || 0, w = u.wins || 0;
      rows.push({ id, name: u.name || 'O‘yinchi', r: v.r, prov: v.prov, n: v.n, d: v.d, pct: g ? Math.round(w * 100 / g) : 0, hasAv: !!store.avOf(u), premium: !!store.isPremium(u), act: now - (p.at || 0) < ACT });
    }
    const ok = x => !x.prov && x.act;   // jadvalga: «?»siz va oxirgi 2 haftada o'ynaganlar (do'stlar ro'yxatida hammasi)
    const byR = (a, b) => b.r - a.r || b.n - a.n;
    let list;
    if (f === 'week') list = rows.filter(x => x.d != null && x.d > 0).sort((a, b) => b.d - a.d || b.r - a.r);
    else if (f === 'friends') list = rows.sort(byR);
    else list = rows.filter(ok).sort(byR).concat(rows.filter(x => !ok(x) && x.act && x.n >= 3).sort(byR));   // «?» lilar — aniqlar ostida (yangi mavsum boshida jadval bo'sh qolmasin)
    const mi = list.findIndex(x => x.id === _id), mv = G.view(me)[cat];
    send(res, 200, { cat, f, region: me.region || '', list: list.slice(0, 100), me: { pos: mi >= 0 ? mi + 1 : null, r: mv.r, prov: mv.prov, n: mv.n, d: mv.d, hasAv: !!store.avOf(me), name: me.name || '' } });
    return true;
  }
  if (p === '/api/puzzles/day' && req.method === 'GET') {
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    const _dk = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10), _pd = store.db.pzDay, _us = store.users();
    const _rows = (_pd && _pd.d === _dk) ? Object.entries(_pd.c || {}).filter(([k, n]) => n > 0 && _us[k] && !isHidden(k, _us[k])).map(([k, n]) => ({ uid: k, name: _us[k].name || 'Foydalanuvchi', n })).sort((a, b) => b.n - a.n || String(a.name).localeCompare(String(b.name))) : [];
    send(res, 200, { day: _dk, top: _rows.slice(0, 3), me: _pd && _pd.d === _dk ? (_pd.c[String(_tg.id)] || 0) : 0 });
    return true;
  }
  if (p.indexOf('/api/h2hreset') === 0) {
    const _ht = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    const _hadm = !!(_ht && isAdmin(_ht.id));
    if (req.method === 'GET') { send(res, 200, { admin: _hadm }); return true; }
    if (req.method === 'POST') {
      if (!_hadm) { send(res, 403, { error: 'admin emassiz' }); return true; }
      const _sub = p.slice('/api/h2hreset'.length).replace(/^\//, '');
      const _hu = store.users()[String(_ht.id)]; let _hn = 0;
      if (_hu && _hu.h2h) {
        if (_sub) { if (/^bot(_[a-z]+)?$/.test(_sub) && _hu.h2h[_sub]) { delete _hu.h2h[_sub]; _hn = 1; } }
        else for (const k of Object.keys(_hu.h2h)) if (/^bot(_|$)/.test(k)) { delete _hu.h2h[k]; _hn++; }
      }
      store.save();
      send(res, 200, { ok: true, cleared: _hn });
      return true;
    }
  }
  if (p === '/api/arena') {
    const _ar = require('./botarena.js');
    const _t = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    const _adm = !!(_t && (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean).includes(String(_t.id)));
    if (req.method === 'GET') { send(res, 200, _ar.state(_adm)); return true; }
    if (req.method === 'POST') {
      if (!_adm) { send(res, 403, { error: 'admin emassiz' }); return true; }
      readBody(req, 2000, body => { let j = {}; try { j = JSON.parse(body); } catch (e) {} _ar.control(j); send(res, 200, { ok: true, enabled: _ar.state(true).enabled }); });
      return true;
    }
  }
  // [baza o'chirilgan]
  if (p === '/api/lidraughts/status' && req.method === 'GET') { send(res, 200, require('./lidraughts.js').status()); return true; }
  // 🃏 Memori: rekordlar va tanga
  if (p === '/api/memori/stat' && req.method === 'GET') {
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    const u = store.users()[String(_tg.id)] || {};
    const top = Object.entries(store.users()).filter(([k, v]) => !isHidden(k, v)).map(([, v]) => v).filter(v => v && v.mem && v.mem.best && v.mem.best[8]).map(v => ({ name: v.name || 'O‘yinchi', mv: v.mem.best[8].mv, ms: v.mem.best[8].ms }))
      .sort((a, b) => a.mv - b.mv || a.ms - b.ms).slice(0, 10);
    send(res, 200, { best: (u.mem && u.mem.best) || {}, top });
    return true;
  }
  if (p.startsWith('/api/memori/tour')) {   // 🏆 Xotira kunlik turniri
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    const MT = require('./memtour.js'), uid = String(_tg.id), nm = String(_tg.first_name || _tg.username || 'O‘yinchi').slice(0, 20);
    if (p === '/api/memori/tour' && req.method === 'GET') { send(res, 200, MT.info(uid)); return true; }
    if (req.method !== 'POST') return false;
    readBody(req, 500, body => {
      let j = {}; try { j = JSON.parse(body); } catch (e) {}
      if (p === '/api/memori/tour/start') return send(res, 200, MT.start(uid, nm));
      if (p === '/api/memori/tour/flip') return send(res, 200, MT.flip(uid, String(j.id || ''), j.i));
      send(res, 404, { error: 'none' });
    });
    return true;
  }
  if (p === '/api/memori/done' && req.method === 'POST') {
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    readBody(req, 2000, body => {
      let j = {}; try { j = JSON.parse(body); } catch (e) {}
      const P = { '4x6': 12, '6x6': 18 }[j.n], R = { '4x6': 3, '6x6': 5 }[j.n], mv = Math.round(+j.mv || 0), ms = Math.round(+j.ms || 0);
      if (!P || mv < Math.ceil(P / 2) || mv > 2000) return send(res, 400, { error: 'bad' });
      const u = store.getOrCreate(_tg); u.mem = u.mem || {};
      const now = Date.now();
      if (now - (u.mem.last || 0) < P * 1500 || ms < P * 1500) return send(res, 200, { ok: true, gain: 0 });   // juda tez — tanga yo'q
      u.mem.last = now;
      const day = new Date(now + 5 * 3600e3).toISOString().slice(0, 10);
      if (u.mem.day !== day) { u.mem.day = day; u.mem.coins = 0; }
      let gain = j.win && (+j.me || 0) > (+j.bot || 0) ? Math.round(R * [1, 1.5, 2][Math.max(0, Math.min(2, +j.lv || 0))]) : 0;
      const CAP = 60, capped = gain > 0 && u.mem.coins >= CAP;
      gain = Math.max(0, Math.min(gain, CAP - u.mem.coins));
      u.mem.coins += gain; u.diamonds = (u.diamonds || 0) + gain; u.mem.games = (u.mem.games || 0) + 1;
      store.save();
      send(res, 200, { ok: true, gain, capped, coins: u.diamonds });
    });
    return true;
  }
  if (p === '/api/ai/review' && req.method === 'POST') {
    const _tk = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tk) { send(res, 401, { error: 'auth' }); return true; }
    readBody(req, 90000, body => {
      let j = {};
      try { j = JSON.parse(body); } catch (e) {}
      require('./kestoai.js').review(j.list, r => send(res, r.code || 200, r));
    });
    return true;
  }
  if (p === '/api/ai/pv' && req.method === 'POST') {   // 🔬 tahlil taxtasi: KestoG eng yaxshi davomi
    const _tk = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tk) { send(res, 401, { error: 'auth' }); return true; }
    readBody(req, 4000, body => {
      let j = {}; try { j = JSON.parse(body); } catch (e) {}
      const b = j.board, side = j.side > 0 ? 1 : -1;
      if (!Array.isArray(b) || b.length !== 64 || !b.every(v => Number.isInteger(v) && v >= -2 && v <= 2)) return send(res, 400, { error: 'bad' });
      const secs = Math.min(2, Math.max(0.2, Number(j.time) || 1)), plies = Math.min(12, Math.max(2, Number(j.plies) || 10));
      require('./kestoai.js').pv(b, side, secs, plies, r => send(res, r.error ? 503 : 200, r));
    });
    return true;
  }
  if (p === '/api/ai/move' && req.method === 'POST') {
    const _tk = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tk) { send(res, 401, { error: 'auth' }); return true; }
    readBody(req, 4000, body => {
      let j = {};
      try { j = JSON.parse(body); } catch (e) {}
      // 🐉 DragonBOT alohida dvigatelda (Skifi); qolganlari KestoG da
      const _eng = j && j.eng === 'dragon' ? './dragonai.js' : './kestoai.js';
      const dragon=_eng==='./dragonai.js';
      let E;try{E=require(_eng);}catch(e){return send(res,503,{error:'notready',engine:dragon?'dragon':'kestog'});}
      if(dragon&&!(E.isReady&&E.isReady()))return send(res,503,{error:'notready',engine:'dragon'});
      if(!dragon){delete j.miya;try{if(j.room&&global.__botRoom&&global.__botRoom(j.room))j.miya=1;}catch(e){}}   // hamma botlar Dragon miyasida (kestoai.js)
      E.move(j,r=>{try{if(r&&!r.error)require('./botproof.js').note(_tk.id,j.board,j.side>0?1:-1,r);}catch(e){}send(res,r.code||200,{...r,engine:dragon?'dragon':'kestog'});});
    });
    return true;
  }
  // 🗺 Masalalar xaritasi: papka bo'yicha manzara rasmlari va bekatlar joyi
  if (p === '/api/pzmap' && req.method === 'GET') {
    const M = store.db.pzMaps || {}, out = {};
    Object.keys(M).forEach(k => { out[k] = (M[k] || []).map(z => ({ id: z.id, u: z.u, w: z.w, h: z.h, pts: z.pts })); });
    send(res, 200, { maps: out });
    return true;
  }
  if (p === '/api/pzmap/img' && req.method === 'GET') {
    const id = String(url.searchParams.get('id') || ''), d = (store.db.pzMapImg || {})[id];
    const m = /^data:(image\/(?:webp|jpeg|png));base64,(.+)$/.exec(d || '');
    if (!m) { res.writeHead(404); res.end(); return true; }
    res.writeHead(200, { 'Content-Type': m[1], 'Cache-Control': 'public, max-age=31536000, immutable' });
    res.end(Buffer.from(m[2], 'base64'));
    return true;
  }
  if (p === '/api/pzmap/hero' && req.method === 'POST') {   // xarita qahramoni (odamcha) tanlovi
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    readBody(req, 2000, body => {
      let j = {}; try { j = JSON.parse(body); } catch (e) {}
      const NEED = {}; [0, 50, 100, 150, 200, 250, 300, 350, 400, 450].forEach(n => { NEED['b' + n] = n; NEED['g' + n] = n; });
      const av = String(j.av || ''), u = store.getOrCreate(_tg);
      if (!(av in NEED)) return send(res, 400, { error: 'yo‘q' });
      if ((u.solved || []).length < NEED[av]) return send(res, 403, { error: 'hali ochilmagan' });
      u.pzHero = av; store.save(); send(res, 200, { ok: true });
    });
    return true;
  }
  if (p === '/api/pzmap/save' && req.method === 'POST') {
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    const adm = (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean).includes(String(_tg.id));
    if (!adm) { send(res, 403, { error: 'admin emassiz' }); return true; }
    readBody(req, 12e6, body => {
      let j = {}; try { j = JSON.parse(body); } catch (e) { return send(res, 400, { error: 'json' }); }
      const key = String(j.key || '').slice(0, 80), Z = Array.isArray(j.zones) ? j.zones.slice(0, 40) : [];
      const M = store.db.pzMaps = store.db.pzMaps || {}, I = store.db.pzMapImg = store.db.pzMapImg || {};
      const zs = [];
      for (const z of Z) {
        let id = String(z.id || '');
        if (z.img) {
          if (!/^data:image\/(webp|jpeg|png);base64,/.test(z.img) || z.img.length > 1.5e6) return send(res, 400, { error: 'rasm katta yoki noto‘g‘ri' });
          id = require('crypto').createHash('sha1').update(z.img).digest('hex').slice(0, 16); I[id] = z.img;
        }
        if (!z.img && /^\/img\/pzzone\d+\.webp(\?v=\d+)?$/.test(String(z.u || ''))) {   // standart rasm
          const pts = Array.isArray(z.pts) && z.pts.length === 10 ? z.pts.map(q => [Math.max(0, Math.min(100, +q[0] || 0)), Math.max(0, Math.min(100, +q[1] || 0))]) : [];
          zs.push({ u: String(z.u), w: Math.max(50, Math.min(4000, +z.w || 768)), h: Math.max(50, Math.min(8000, +z.h || 758)), pts }); continue;
        }
        if (!I[id]) continue;
        const pts = Array.isArray(z.pts) && z.pts.length === 10 ? z.pts.map(q => [Math.max(0, Math.min(100, +q[0] || 0)), Math.max(0, Math.min(100, +q[1] || 0))]) : [];
        zs.push({ id, w: Math.max(50, Math.min(4000, +z.w || 768)), h: Math.max(50, Math.min(8000, +z.h || 758)), pts });
      }
      if (zs.length) M[key] = zs; else delete M[key];
      // ishlatilmayotgan rasmlarni o'chirish
      const used = new Set(); Object.values(M).forEach(a => a.forEach(z => { if (z.id) used.add(z.id); }));
      Object.keys(I).forEach(k => { if (!used.has(k)) delete I[k]; });
      store.save();
      const out = {}; Object.keys(M).forEach(k => { out[k] = M[k].map(z => ({ id: z.id, u: z.u, w: z.w, h: z.h, pts: z.pts })); });
      send(res, 200, { ok: true, maps: out });
    });
    return true;
  }
  if ((p.startsWith('/api/gcard/') || p.startsWith('/api/mcard/') || p === '/api/gstart.jpg') && req.method === 'GET') { if (require('./gcard.js').handleHttp(req, res, p)) return true; }
  if (p === '/api/puzzles/top' && req.method === 'GET') {
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    const _ids = new Set((store.db.puzzles || []).map(x => x.id));
    const _rows = Object.entries(store.users()).filter(([k, v]) => k === String(_tg.id) || !isHidden(k, v)).map(([k, v]) => ({ k, name: v.name || 'Foydalanuvchi', n: (v.solved || []).filter(i => _ids.has(i)).length })).filter(x => x.n > 0).sort((a, b) => b.n - a.n || String(a.name).localeCompare(String(b.name)));
    const _i = _rows.findIndex(x => x.k === String(_tg.id));
    send(res, 200, { top: _rows.slice(0, 100).map(x => ({ id: x.k, name: x.name, n: x.n, me: x.k === String(_tg.id) })), rank: _i < 0 ? 0 : _i + 1, n: _i < 0 ? 0 : _rows[_i].n });
    return true;
  }
  if (p === '/api/uicfg') {
    const _t = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    const _a = !!(_t && (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean).includes(String(_t.id)));
    if (req.method === 'GET') { send(res, 200, { cfg: store.db.uiCfg || { hide: [] }, admin: _a }); return true; }
    if (req.method === 'POST') {
      if (!_a) { send(res, 403, { error: 'admin emassiz' }); return true; }
      readBody(req, 5000, body => {
        let j = {}; try { j = JSON.parse(body); } catch (e) {}
        const ok = ['undo', 'hint', 'flip', 'analyze', 'draw', 'resign'];
        store.db.uiCfg = { hide: Array.isArray(j.hide) ? j.hide.filter(k => ok.indexOf(k) >= 0) : [] };
        store.save();
        send(res, 200, { ok: true });
      });
      return true;
    }
  }
  if (p === '/api/layout') {
    const _t = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    const _a = !!(_t && (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean).includes(String(_t.id)));
    if (req.method === 'GET') { send(res, 200, { layout: store.db.lobbyLayout || null, admin: _a }); return true; }
    if (req.method === 'POST') {
      if (!_a) { send(res, 403, { error: 'admin emassiz' }); return true; }
      readBody(req, 50000, body => { let j = {}; try { j = JSON.parse(body); } catch (e) {} store.db.lobbyLayout = (j.layout && typeof j.layout === 'object') ? j.layout : null; store.save(); send(res, 200, { ok: true }); });
      return true;
    }
  }
  if (p === '/api/puzzles' && req.method === 'GET') {
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    store.db.puzzles = store.db.puzzles || []; try { require('./pzimport.js')(store); require('./pzimport2.js')(store); require('./pzimport3.js')(store); require('./pzimport4.js')(store); require('./pzimport5.js')(store); require('./pzimport6.js')(store); require('./pzimport7.js')(store); require('./pzimport8.js')(store); try { if (!store.db.pzTitleNumV1) { const _a = store.db.puzzles || [], _fs = new Set(); _a.forEach(x => { const t = String(x.title || '').trim(); if (t && !/\d$/.test(t) && x.no) { x.title = t + ' ' + x.no; _fs.add(x.folder || ''); } }); _fs.forEach(f => { if (f) pzRenum(_a, f, 1); }); store.db.pzTitleNumV1 = 1; if (_fs.size) store.db.pzVer = (store.db.pzVer || 0) + 1; store.save(); console.log('[pz] raqamsiz nomlar tuzatildi, papkalar:', _fs.size); } } catch (e) { console.log('[pz] raqam', e.message); } require('./pzfix.js')(store); require('./pzrenum.js')(store); require('./pzimport9.js')(store); require('./pzimport10.js')(store); require('./pzimport11.js')(store); require('./pzimport12.js')(store); require('./pzimport13.js')(store); require('./pzimport14.js')(store); require('./pzimport15.js')(store); require('./pzimport16.js')(store); require('./pzimport17.js')(store); } catch (e) { console.log('[Import] xato', e.message); }
    { let _mx = 0, _ch = false; const _a = store.db.puzzles; _a.forEach(x => { if (x.no) _mx = Math.max(_mx, x.no); }); _a.forEach(x => { if (!x.no) { x.no = ++_mx; _ch = true; } if (x.title === 'Masala') { x.title = 'Masala ' + x.no; _ch = true; } }); if (_ch) store.save(); } if (!store.db.pzNoV2) { const _c = {}; store.db.puzzles.slice().sort((p, q) => (p.at || 0) - (q.at || 0)).forEach(x => { const k = x.folder || ''; _c[k] = (_c[k] || 0) + 1; if (/^Masala \d+$/.test(x.title)) x.title = 'Masala ' + _c[k]; x.no = _c[k]; }); store.db.pzNoV2 = 1; store.save(); }
    if (!store.db.pzRenumV4) { try {   // "Damki #326 · muallif" → "Damki 1" (muallif alohida), keyin hamma papka 1, 2, 3…
      let _m4 = 0; (store.db.puzzles || []).forEach(x => { const t = String(x.title || ''), h = /^(?:🤝 Durang · )?(.*?\S)\s*#\d+(?:\s*·\s*(.+))?$/.exec(t); if (!h) return; if (h[2] && !x.author) x.author = h[2].trim().slice(0, 40); x.title = h[1] + ' ' + (x.no || 1); _m4++; });
      const _rc4 = pzRenumAll(store.db.puzzles, store.db.pzFolders); store.db.pzRenumV4 = 1; store.db.pzVer = (store.db.pzVer || 0) + 1; store.save(); console.log('[pz] nomlar raqamlandi:', _m4, '·', _rc4); } catch (e) { console.log('[pz] renum4', e.message); } }
    if (!store.db.pzRenumV3) { try { const _rc = pzRenumAll(store.db.puzzles, store.db.pzFolders); store.db.pzRenumV3 = 1; if (_rc) store.db.pzVer = (store.db.pzVer || 0) + 1; store.save(); console.log('[pz] barcha papkalar qayta raqamlandi:', _rc); } catch (e) { console.log('[pz] renum', e.message); } }
    const _u = store.users()[String(_tg.id)] || {};
    const _adm = (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean).includes(String(_tg.id));
    const _etF = [], _etL = [], _etN = {}, _etP = {};   // ♔ etyudlar bo'limi olib tashlandi
    const _fo = (store.db.pzFolders || []).slice(); { const _ki = _fo.indexOf('Kombinatsiyalar'); _fo.splice(_ki >= 0 ? _ki + 1 : 0, 0, ..._etF); }
    let _bk = null, _rk = null; try { const _B = require('./pzbooks.js'); _bk = Object.assign({ cov: _B.covers() }, _B.build()); _rk = { list: _B.RANKS, unlock: _B.UNLOCK }; } catch (e) { console.log('[kitob]', e.message); }
    { // ⚡ og'ir qismlar keshlanadi; etyudlar esa faqat so'ralganda yuboriladi (/api/etudes)
      const _hv = pzHeavy(store, _etL);
      const _head = JSON.stringify({ topics: require('./pztopics.js').list(store), dayPz: dayPzId(), rk: _rk, bookAll: store.db.pzBookAll || {}, books: _bk, qz: _adm ? (function () { try { return require('./quiz.js').ids(); } catch (e) { return []; } })() : undefined, reels: _adm ? (function () { try { return require('./reelgen.js').usedIds(); } catch (e) { return []; } })() : undefined, etf: _etN, etp: _etP, folders: _fo, settings: store.db.pzSettings || {}, dayFolder: (function () { try { return require('./quests.js').dayFolder(); } catch (e) { return ''; } })(), chanFolders: (function () { try { return require('./kanal.js').folders(); } catch (e) { return []; } })(), hideLv: store.db.pzHideLv || [], best: _u.pzBest || {}, inv: _u.pzInv || null, ranks: require('./pzranks.js').RANKS, topInv: (function () { const m = require('./pzranks.js'); m.watch(store); return m.top(store); })(), promo: Date.parse(process.env.PZ_PROMO_END || '2026-10-25T23:59:59+05:00'), admin: _adm, link: process.env.TG_APP_LINK || '', myId: String(_tg.id), solved: _u.solved || [], stars: _u.pzStars || {}, bopen: _u.pzOpenB || {}, heroAv: _u.pzHero || '' });
      sendStr(res, 200, _head.slice(0, -1) + ',"list":' + _hv.list + ',"etl":[]}');
    }
    return true;
  }
  if ((p === '/api/puzzle' || p === '/api/puzzle/del' || p === '/api/puzzle/solved' || p === '/api/puzzle/fail' || p === '/api/puzzle/rename' || p === '/api/puzzle/folder' || p === '/api/puzzle/move' || p === '/api/puzzle/settings' || p === '/api/puzzle/order' || p === '/api/puzzle/edit' || p === '/api/puzzle/renum' || p === '/api/puzzle/merge' || p === '/api/puzzle/dayfolder' || p === '/api/puzzle/chanfolder' || p === '/api/puzzle/err' || p === '/api/puzzle/bopen' || p === '/api/puzzle/bfind' || p === '/api/puzzle/ball-all' || p === '/api/puzzle/ball' || p === '/api/puzzle/rerank' || p === '/api/puzzle/topic') && req.method === 'POST') {
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    readBody(req, 100000, body => {
      let j = {};
      try { j = JSON.parse(body); } catch (e) {}
      const arr = store.db.puzzles = store.db.puzzles || [];
      if (p === '/api/puzzle/fail') {   // ❌ birinchi xato yoki ko'rsatma: bu masala uchun tanga yopiladi (qayta yechsa ham)
        const u = store.getOrCreate(_tg), id = String(j.id || '').slice(0, 40);
        if (id) { u.pzFail = u.pzFail || {}; if (!u.pzFail[id]) { u.pzFail[id] = 1; store.save(); } } try { require('./sarguzashtsrv.js').onFail(u, id); } catch (e) {}
        return send(res, 200, { ok: true });
      }
      if (p === '/api/puzzle/err') {   // 🪙 har bir xato yurish yoki xato javob uchun 1 tanga
        const pen = penalty(String(_tg.id), 'masala xatosi ' + String(j.id || '').slice(0, 40));
        return send(res, 200, { ok: true, pen });
      }
      if (p === '/api/puzzle/solved') {
        let pz = arr.find(x => x.id === j.id); if (!pz) { try { pz = require('./etudes.js').asPuzzle(j.id); } catch (e) {} }
        if (!pz) return send(res, 404, { error: 'none' });
        const u = store.getOrCreate(_tg);
        u.solved = u.solved || [];
        let gain = 0; j.__base = 0;
        // ⭐ yulduzlar: 3 — birinchi urinishda xatosiz va ko'rsatmasiz; 2 — 1–2 xato yoki 1 ko'rsatma; 1 — qolgani. Tanga faqat 3 yulduzda.
        const _er = Math.max(0, Number(j.errs) || 0), _hn = Math.max(0, Number(j.hints) || 0), _fl = !!(u.pzFail || {})[pz.id];
        const _clean = !_fl && !_er && !_hn, _st = _clean ? 3 : (_er <= 2 && _hn <= 1) ? 2 : 1;
        u.pzStars = u.pzStars || {}; if (!(u.pzStars[pz.id] >= _st)) u.pzStars[pz.id] = _st;
        if (!_clean) { u.pzFail = u.pzFail || {}; u.pzFail[pz.id] = 1; }
        if (u.solved.includes(pz.id)) { try { if (require('./quests.js').isDay(pz)) require('./quests.js').bump(_tg.id, 'petrova', 1, pz.id); } catch (e) {} }
        const _ord = ((process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).includes(String(_tg.id)) || pz.id === dayPzId()) ? { ok: true } : bookOrder(u, pz.id);   // kunlik masala — tartibdan ozod
        if (!u.solved.includes(pz.id)) { const _ln = Math.max(0, ...(Array.isArray(pz.sols) && pz.sols.length ? pz.sols : [pz.sol]).map(l => Array.isArray(l) ? l.length : 0)), _dp = u.pzPaid && u.pzPaid.d === _pzDay() ? u.pzPaid : (u.pzPaid = { d: _pzDay(), n: 0 }), _fast = Date.now() - (u.lastSolve || 0) < Math.max(3000, Math.min(10000, _ln * 500)) || _dp.n >= PZ_PAID_DAY; u.lastSolve = Date.now();
          try { const _rf = String(j.ref || ''); if (/^\d{3,15}$/.test(_rf) && _rf !== String(_tg.id) && !u.pzRef && !(u.solved || []).length && Date.now() <= Date.parse(process.env.PZ_PROMO_END || '2026-10-25T23:59:59+05:00')) { const _iv = store.users()[_rf]; if (_iv) { const _day = new Date().toISOString().slice(0, 10); _iv.pzInv = _iv.pzInv || { d: '', n: 0, total: 0 }; if (_iv.pzInv.d !== _day) { _iv.pzInv.d = _day; _iv.pzInv.n = 0; } if (_iv.pzInv.n < 30) { u.pzRef = _rf; _iv.pzInv.n++; _iv.pzInv.total++; _iv.diamonds = (_iv.diamonds || 0) + 100; try { require('./pzranks.js').onInvite(_iv, _rf); } catch (e) {} if (process.env.BOT_TOKEN) fetch('https://api.telegram.org/bot' + process.env.BOT_TOKEN + '/sendMessage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: _rf, text: '🎉 ' + (u.name || 'Yangi o‘yinchi') + ' havolangiz orqali masala yechdi! +100 🪙' }) }).catch(() => {}); } } } } catch (e) {}
          u.solved.push(pz.id); try { const _sd = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10), _yd = new Date(Date.now() + 5 * 3600e3 - 864e5).toISOString().slice(0, 10); if (u.pzLastDay !== _sd) { u.pzStreak = u.pzLastDay === _yd ? (u.pzStreak || 0) + 1 : 1; u.pzLastDay = _sd; } } catch (e) {}   // 🔥 masala seriyasi (ketma-ket kunlar)
          try { const _q = require('./quests.js'); _q.bump(_tg.id, 'puzzle'); if (require('./quests.js').isDay(pz)) _q.bump(_tg.id, 'petrova', 1, pz.id); } catch (e) {} gain = (_fast || !_clean || !_ord.ok) ? 0 : 5; if (gain) _dp.n++; j.__base = gain; if (_clean && !_fast) { try { gain += require('./pzranks.js').folderBonus(store, u, pz, _tg.id); } catch (e) {} } u.diamonds = (u.diamonds || 0) + gain; pz.sv = (pz.sv || []).concat([u.name || 'Foydalanuvchi']).slice(-200); try { const _dk = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10); if (!store.db.pzDay || store.db.pzDay.d !== _dk) store.db.pzDay = { d: _dk, c: {} }; const _us = store.users(), _uk = Object.keys(_us).find(k => _us[k] === u); if (_uk) store.db.pzDay.c[_uk] = (store.db.pzDay.c[_uk] || 0) + 1; } catch (e) {} store.save(); try { require('./grpupd.js')(pz, () => Object.values(store.users()).filter(v => (v.solved || []).includes(pz.id)).length); } catch (e) {} }
        let _adv = null; try { _adv = require('./sarguzashtsrv.js').onSolve(String(_tg.id), u, pz, j, gain); if (_adv && _adv.extra > 0) { gain += _adv.extra; u.diamonds = (u.diamonds || 0) + _adv.extra; } } catch (e) {}   // 🗺 qal'a sinovi, kunlik mehmon
        try { gain += require('./kanal.js').onSolve(_tg.id, u, pz, j); } catch (e) {}   // 📣 kanal masalasi: bonus, reyting, taklif mukofoti
        const _tm = Math.round(Number(j.time)); if (_tm > 0 && _tm < 36000) { u.pzBest = u.pzBest || {}; if (!u.pzBest[pz.id] || _tm < u.pzBest[pz.id]) { u.pzBest[pz.id] = _tm; store.save(); } } store.save(); return send(res, 200, { ok: true, gain, stars: _st, best3: u.pzStars[pz.id], noCoin: !_clean || !_ord.ok, order: _ord.ok, best: (u.pzBest || {})[pz.id] || 0, adv: _adv && _adv.out });
      }
      const adm = (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean).includes(String(_tg.id));
      if (!adm) return send(res, 403, { error: 'admin emassiz' });
      if (p === '/api/puzzle/topic') { try { return send(res, 200, { ok: true, topics: require('./pztopics.js').save(store, j) }); } catch(e) { return send(res, 400, { error: e.message }); } }
      if (p === '/api/puzzle/bfind') {   // admin: foydalanuvchini ism bo‘yicha topish (ID kerak emas)
        const q = String(j.q || '').trim().toLowerCase(); if (q.length < 2) return send(res, 200, { list: [] });
        const list = Object.values(store.users()).filter(v => String(v.name || '').toLowerCase().includes(q) || String(v.id) === q)
          .slice(0, 10).map(v => ({ id: String(v.id), name: String(v.name || 'Player') }));
        return send(res, 200, { list });
      }
      if (p === '/api/puzzle/ball-all') {   // admin: barcha kitoblar uchun 'open' / 'lock' / '' (oddiy qoida)
        const st = String(j.state || '');
        const A = store.db.pzBookAll = store.db.pzBookAll || {}, RKs = require('./pzbooks.js').RK;
        Object.keys(A).forEach(k => { if (/^[sm]:?\d+$/.test(k) || RKs.indexOf(k) >= 0) delete A[k]; });   // darajalar (eski Sodda/Murakkab yozuvlari ham)
        if (st === 'open' || st === 'lock') RKs.slice(1).forEach(k => { A[k] = st; });   // 3-daraja doim ochiq
        store.save(); return send(res, 200, { ok: true, bookAll: A });
      }
      if (p === '/api/puzzle/rerank') {   // admin: darajalarni qaytadan saralash (yechilganlar saqlanadi)
        const B = require('./pzbooks.js').rebuild(); store.db.pzVer = (store.db.pzVer || 0) + 1; store.save();
        return send(res, 200, { ok: true, n: Object.keys(B.r).reduce((s, k) => s + B.r[k].length, 0) + B.dr.length });
      }
      if (p === '/api/puzzle/ball') {   // admin: kitobni hamma uchun ochish ('open'), qulflash ('lock') yoki oddiy qoida ('')
        const key = String(j.key || '').slice(0, 20); if (!key) return send(res, 400, { error: 'key' });
        const st = String(j.state || ''); store.db.pzBookAll = store.db.pzBookAll || {};
        if (st === 'open' || st === 'lock') store.db.pzBookAll[key] = st; else delete store.db.pzBookAll[key];
        store.save(); return send(res, 200, { ok: true });
      }
      if (p === '/api/puzzle/bopen') {   // 🔓 admin: kitobni muayyan foydalanuvchi uchun ochadi yoki yopadi
        const tu = store.users()[String(j.uid || '')];
        if (!tu) return send(res, 404, { error: 'foydalanuvchi topilmadi' });
        const key = String(j.key || '').slice(0, 20); if (!key) return send(res, 400, { error: 'key' });
        tu.pzOpenB = tu.pzOpenB || {};
        if (j.on) tu.pzOpenB[key] = 1; else delete tu.pzOpenB[key];
        store.save(); return send(res, 200, { ok: true });
      }
      if (p === '/api/puzzle/chanfolder') {   // 📣 kanal masalalari qaysi papkalardan (bir nechta tanlash mumkin)
        const _cf = String(j.folder || '');
        if (!arr.some(x => x.folder === _cf)) return send(res, 400, { error: 'Bu papkada masala yo‘q' });
        return send(res, 200, { ok: true, chanFolders: require('./kanal.js').toggleFolder(_cf) });
      }
      if (p === '/api/puzzle/dayfolder') {   // 📅 kunlik 5 ta masala qaysi papkadan
        const _df = String(j.folder || '');
        if (_df && !arr.some(x => x.folder === _df)) return send(res, 400, { error: 'Bu papkada masala yo‘q' });
        store.db.pzDayFolder = _df; store.save();
        return send(res, 200, { ok: true, dayFolder: require('./quests.js').dayFolder() });
      }
      if (p === '/api/puzzle/settings') {
        const _fl0 = store.db.pzFolders || [], _nm0 = String(j.folder || '');
        if (!_fl0.includes(_nm0)) return send(res, 400, { error: 'papka yo‘q' });
        const _st0 = store.db.pzSettings = store.db.pzSettings || {};
        const _c0 = _st0[_nm0] = _st0[_nm0] || {};
        if (j.time !== undefined) { const _t0 = Math.round(Number(j.time)); _c0.time = (_t0 > 0 && _t0 <= 600) ? _t0 : 0; }
        if (j.lock !== undefined) _c0.lock = !!j.lock;
        store.save();
        return send(res, 200, { ok: true, settings: _st0 });
      }
      if (p === '/api/puzzle/renum') {
        const _fo = String(j.folder || ''), _lv = Number(j.level) || 1;
        const _ch = pzRenum(arr, _fo || undefined, _lv);
        if (_ch) { store.db.pzVer = (store.db.pzVer || 0) + 1; store.save(); }
        return send(res, 200, { ok: true, changed: _ch });
      }
      if (p === '/api/puzzle/order') {
        const _a0 = arr.find(x => x.id === j.id);
        if (!_a0) return send(res, 404, { error: 'none' });
        pzRenum(arr, _a0.folder, _a0.level);   // avval raqamlar takrorsiz bo'lsin
        const _sib = arr.filter(x => x.folder === _a0.folder && (_a0.folder || x.level === _a0.level)).sort((x, y) => (x.no || 0) - (y.no || 0));
        const _i0 = _sib.indexOf(_a0), _k0 = _i0 + (j.dir === 'up' ? -1 : 1);
        if (_k0 < 0 || _k0 >= _sib.length) return send(res, 200, { ok: true });
        const _b0 = _sib[_k0], _tn = _a0.no; _a0.no = _b0.no; _b0.no = _tn;
        pzRenum(arr, _a0.folder, _a0.level);   // nomlardagi raqam ham (Masala 5, Kombinatsiya 5 …)
        store.db.pzVer = (store.db.pzVer || 0) + 1; store.save();
        return send(res, 200, { ok: true });
      }
      if (p === '/api/puzzle/rename') {
        const pz2 = arr.find(x => x.id === j.id);
        const nt = String(j.title || '').replace(/[<>]/g, '').trim().slice(0, 40);
        if (!pz2 || !nt) return send(res, 400, { error: 'invalid' });
        pz2.title = nt; store.save();
        return send(res, 200, { ok: true, title: nt });
      }
      if (p === '/api/puzzle/folder') {
      { const _fl = store.db.pzFolders = store.db.pzFolders || [], _nm = String(j.name || '').replace(/[<>]/g, '').trim().slice(0, 30);
      if (j.hideLv) { const _h = store.db.pzHideLv = store.db.pzHideLv || []; const _lv = Number(j.hideLv); if (!_h.includes(_lv)) _h.push(_lv); store.save(); return send(res, 200, { ok: true }); }
      if (j.ren !== undefined) {
        const _nn = String(j.ren || '').replace(/[<>]/g, ' ').trim().slice(0, 30), _k = _fl.indexOf(_nm);
        if (!_nn || _k < 0 || (_nn !== _nm && _fl.includes(_nn))) return send(res, 400, { error: 'invalid' });
        _fl[_k] = _nn; arr.forEach(x => { if (x.folder === _nm) x.folder = _nn; }); if (store.db.pzDayFolder === _nm) store.db.pzDayFolder = _nn;
        const _st = store.db.pzSettings; if (_st && _st[_nm] !== undefined) { _st[_nn] = _st[_nm]; delete _st[_nm]; }
        store.save(); return send(res, 200, { ok: true, folders: _fl });
      } }
        const fl = store.db.pzFolders = store.db.pzFolders || [];
        const nm = String(j.name || '').replace(/[<>]/g, '').trim().slice(0, 30);
        if (!nm) return send(res, 400, { error: 'invalid' });
        if (j.del) {
          const k = fl.indexOf(nm); if (k >= 0) fl.splice(k, 1);
          arr.forEach(x => { if (x.folder === nm) delete x.folder; });
        } else if (!fl.includes(nm)) {
          if (fl.length >= 30) return send(res, 400, { error: 'ko‘p papka' });
          fl.push(nm);
        }
        store.save();
        return send(res, 200, { ok: true, folders: fl });
      }
      if (p === '/api/puzzle/merge') {   // 🔗 papkalarni birlashtirish
        const fl = store.db.pzFolders = store.db.pzFolders || [];
        const src = (Array.isArray(j.from) ? j.from : []).map(x => String(x || '')).filter((x, i, a) => fl.includes(x) && a.indexOf(x) === i);
        const to = String(j.to || '').replace(/[<>]/g, '').trim().slice(0, 30);
        if (!to) return send(res, 400, { error: 'Papka nomini yozing' });
        if (src.length < 2 && !(src.length === 1 && to !== src[0])) return send(res, 400, { error: 'Kamida 2 ta papka tanlang' });
        if (!fl.includes(to)) fl.splice(fl.indexOf(src[0]), 0, to);
        const order = (src.includes(to) ? [] : [to]).concat(src);
        let no = 0, moved = 0;
        order.forEach(f => {
          arr.filter(x => x.folder === f).sort((a, b) => (a.no || 0) - (b.no || 0) || (a.at || 0) - (b.at || 0)).forEach(x => { x.no = ++no; if (x.folder !== to) moved++; x.folder = to; });
        });
        pzRenum(arr, to);
        if (src.includes(store.db.pzDayFolder)) store.db.pzDayFolder = to;   // 📅 kunlik papka birlashtirilsa — yangi papkadan davom etadi
        src.filter(f => f !== to).forEach(f => { const k = fl.indexOf(f); if (k >= 0) fl.splice(k, 1); if (store.db.pzSettings) delete store.db.pzSettings[f]; });
        store.db.pzVer = (store.db.pzVer || 0) + 1; store.save();
        return send(res, 200, { ok: true, to, total: no, moved, folders: fl });
      }
      if (p === '/api/puzzle/move') {
        const fl = store.db.pzFolders = store.db.pzFolders || [];
        const pzm = arr.find(x => x.id === j.id);
        const nf = String(j.folder || '').replace(/[<>]/g, '').trim().slice(0, 30);
        if (!pzm) return send(res, 404, { error: 'none' });
        if (nf && !fl.includes(nf)) return send(res, 400, { error: 'papka yo‘q' });
        const _of = pzm.folder, _ol = pzm.level;
        if (nf) pzm.folder = nf; else delete pzm.folder;
        if ((_of || '') !== (pzm.folder || '')) {   // yangi papka oxiriga, eski papka qayta raqamlanadi
          pzm.no = pzMaxNo(arr, pzm.folder, pzm.level, pzm) + 1;
          pzRenum(arr, _of, _ol); pzRenum(arr, pzm.folder, pzm.level);
          store.db.pzVer = (store.db.pzVer || 0) + 1;
        }
        store.save();
        return send(res, 200, { ok: true });
      }
      if (p === '/api/puzzle/del') {
        if (Array.isArray(j.ids)) { /*PZBULK*/
          const _set = new Set(j.ids.slice(0, 1000).map(String)); let _n = 0;
          const _gr = new Map();
          for (let _i = arr.length - 1; _i >= 0; _i--) if (_set.has(arr[_i].id)) { const _x = arr[_i]; _gr.set((_x.folder || '') + '|' + (_x.folder ? 0 : _x.level), [_x.folder, _x.level]); arr.splice(_i, 1); _n++; }
          _gr.forEach(v => pzRenum(arr, v[0], v[1]));
          if (_n) { store.db.pzVer = (store.db.pzVer || 0) + 1; store.save(); }
          return send(res, 200, { ok: true, n: _n });
        }
        const i = arr.findIndex(x => x.id === j.id);
        if (i >= 0) { const _x = arr[i]; arr.splice(i, 1); pzRenum(arr, _x.folder, _x.level); store.save(); }
        return send(res, 200, { ok: true });
      }
      const b = j.board; const _sols = Array.isArray(j.sols) ? j.sols.slice(0, 10) : [j.sol]; const sol = _sols[0];
      const okB = Array.isArray(b) && b.length === 8 && b.every(r => Array.isArray(r) && r.length === 8 && r.every(v => Number.isInteger(v) && v >= 0 && v <= 4));
      const okS = _sols.length >= 1 && _sols.every(sl => Array.isArray(sl) && sl.length >= 1 && sl.length <= 60 && sl.every(s => Array.isArray(s) && s.length === 4 && s.every(v => Number.isInteger(v) && v >= 0 && v < 8)));
      if (!okB || !okS || (j.side !== 'w' && j.side !== 'b')) return send(res, 400, { error: 'noto‘g‘ri ma‘lumot' });
      if (p === '/api/puzzle/edit') { /*PZEDIT*/
        const pz = arr.find(x => x.id === j.id);
        if (!pz) return send(res, 404, { error: 'Masala topilmadi' });
        const _V = require('./pzrush.js')._t.validLine;
        if (!_sols.every(l => _V({ board: b, side: j.side }, l))) return send(res, 400, { error: 'Yechim qoidalarga to‘g‘ri kelmaydi' });
        const _dk2 = JSON.stringify(b) + j.side; if (arr.some(x => x !== pz && JSON.stringify(x.board) + x.side === _dk2)) return send(res, 400, { error: 'Bunday masala allaqachon mavjud' });
        const _t1 = String(j.title || '').replace(/[<>]/g, '').trim().slice(0, 40);
        pz.board = b; pz.side = j.side; pz.sols = _sols; pz.sol = sol;
        if ([1, 2, 3].includes(j.level)) pz.level = j.level;
        if (_t1) pz.title = _t1;
        pz.edited = Date.now(); store.db.pzVer = (store.db.pzVer || 0) + 1;
        store.save();
        return send(res, 200, { ok: true, id: pz.id, title: pz.title });
      }
      const _dk = JSON.stringify(b) + j.side; if (arr.some(x => JSON.stringify(x.board) + x.side === _dk)) return send(res, 400, { error: 'Bunday masala allaqachon mavjud' });
      const id = 'p' + Date.now().toString(36); const _fn = String(j.folder || '').replace(/[<>]/g, '').trim().slice(0, 30), _fo = (store.db.pzFolders || []).includes(_fn) ? _fn : undefined;
      let _mx = 0; arr.forEach(x => { if (x.folder === _fo && x.no) _mx = Math.max(_mx, x.no); });
      const _no = pzMaxNo(arr, _fo, [1, 2, 3].includes(j.level) ? j.level : 1) + 1, _t0 = String(j.title || '').replace(/[<>]/g, '').trim().slice(0, 40), _title = (!_t0 || _t0 === 'Masala') ? 'Masala ' + _no : /\d$/.test(_t0) ? _t0 : _t0 + ' ' + _no;   // raqamsiz nom (masalan "Kombinatsiya") — raqam qo'shiladi j.title = _title;
      arr.push({ id, no: _no, title: _title, level: [1, 2, 3].includes(j.level) ? j.level : 1, side: j.side, board: b, sol, sols: _sols, at: Date.now(), folder: _fo });
      store.save();
      try {
        const _gc = process.env.GROUP_CHAT_ID, _lk = process.env.TG_APP_LINK;
        if (_gc && _lk && process.env.BOT_TOKEN) {
          const _lv = ['', '🟢 Oson', '🟡 O‘rta', '🔴 Qiyin'][[1, 2, 3].includes(j.level) ? j.level : 1];
          const _pb = { chat_id: _gc, text: '🧩 Yangi shashka masalasi!\n' + String(j.title || 'Masala').replace(/[<>]/g, '').trim().slice(0, 40) + '\n' + _lv + ' · ' + (j.side === 'w' ? '⚪ Oq yuradi' : '⚫ Qora yuradi'),
            reply_markup: { inline_keyboard: [[{ text: '🧩 Yechish', url: _lk + '?startapp=pz_' + id }, { text: '🏆 TOP', callback_data: 'top10' }]] } };
          if (process.env.GROUP_TOPIC_ID) _pb.message_thread_id = Number(process.env.GROUP_TOPIC_ID);
          Array.from(new Set([String(_gc)].concat((store.db.groups || []).map(String), String(process.env.EXTRA_GROUP_IDS || '').split(',').map(x => x.trim()).filter(Boolean)))).forEach((_cid, _ix) => { const _pb2 = Object.assign({}, _pb, { chat_id: _cid }); if (_ix > 0) delete _pb2.message_thread_id; setTimeout(() => { require('./puzimg.js')(_pb2, b, j.side)
            .then(d => { if (!d || !d.ok) return console.log('Guruhga yuborilmadi:', d && d.description); const _pz = arr.find(x => x.id === id); if (_pz && d.result) { _pz.gs = _pz.gs || []; _pz.gs.push({ m: d.result.message_id, c: (d.result.chat && d.result.chat.id) || _cid, ph: !!d.result.photo, cap: d.result.photo ? String(_pb.text).split('\n\n')[0].slice(0, 1000) : _pb.text }); if (!_pz.g) _pz.g = _pz.gs[0]; store.save(); } }).catch(e => console.log('Guruh xatosi:', _cid, e.message)); }, _ix * 400); });
        }
      } catch (e) {}
      send(res, 200, { ok: true, id });
    });
    return true;
  }
  // 🖼 o'yin oynasi fonlari: kulrang, krem, jigarrang — bepul; qolganlari tangaga (bir marta sotib olinadi).
  // «self» — o'z rasmini fon qilish: hammaga bepul (ilgari 500 tanga edi; eski ochiq sahifa so'rasa ham tanga yechilmaydi; rasm serverga yuklanmaydi, faqat o'yinchi telefonida saqlanadi)
  if ((p === '/api/bg' && req.method === 'GET') || (p === '/api/bg/buy' && req.method === 'POST')) {
    const BG_PRICE = { n: 150, f: 150, v: 150, q: 150, o: 200, s: 200, m: 250, y: 300, a: 300 };
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    const _adm = isAdmin(_tg.id);
    if (p === '/api/bg') {
      const _u = store.users()[String(_tg.id)] || {};
      send(res, 200, { own: _u.bgOwn || [], self: true, admin: _adm, coins: _u.diamonds || 0 });
      return true;
    }
    readBody(req, 2000, body => {
      let j = {}; try { j = JSON.parse(body); } catch (e) {}
      const k = String(j.k || ''), price = BG_PRICE[k];
      if (k === 'self') return send(res, 200, { ok: true, coins: (store.users()[String(_tg.id)] || {}).diamonds || 0 });
      if (!price) return send(res, 400, { error: 'Fon topilmadi' });
      const u = store.getOrCreate(_tg); u.bgOwn = u.bgOwn || [];
      const has = _adm || u.bgOwn.includes(k);
      if (!has) {
        if (!spend(_tg.id, price, 'fon: ' + k)) return send(res, 400, { error: 'Tanga yetarli emas (' + price + ' 🪙 kerak)' });
        u.bgOwn.push(k);
        store.save();
      }
      send(res, 200, { ok: true, coins: u.diamonds || 0 });
    });
    return true;
  }
    if (p.split('?')[0] === '/api/shop/img' && req.method === 'GET') {
    const _q = new URL(req.url, 'http://x').searchParams;
    const _it = builtinPieces.get(_q.get('id')) || (store.db.shop || []).find(x => _q.get('id') === 'def' ? !!x.def : x.id === _q.get('id'));
    const _d = _it && _it.imgs && ['w', 'b', 'wk', 'bk'].includes(_q.get('k')) ? _it.imgs[_q.get('k')] : '';
    const _m = /^data:(image\/(?:png|webp|jpeg));base64,(.+)$/.exec(_d || '');
    if (!_m) { res.writeHead(404); res.end(); return true; }
    res.writeHead(200, { 'Content-Type': _m[1], 'Cache-Control': 'public, max-age=86400' });
    res.end(Buffer.from(_m[2], 'base64'));
    return true;
  }
  if (p === '/api/shop' && req.method === 'GET') {
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    store.db.shop = store.db.shop || [];
    const _u = store.users()[String(_tg.id)] || {};
    const _adm = (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean).includes(String(_tg.id));
    const _all = Object.values(store.users());
    send(res, 200, { admin: _adm, link: process.env.TG_APP_LINK || '', diamonds: _u.diamonds || 0, owned: _u.owned || [], equipped: _u.equipped || '', def: (store.db.shop.find(x => x.def) || {}).id || '',
      cost: SHOP_MAKE, list: builtinPieces.list(store.db.shop).map(x => ({ id: x.id, name: x.name, price: x.price, free: !!x.free, builtin: !!x.builtin, by: x.by || '', author: x.by ? ((store.users()[x.by] || {}).name || '') : '', def: !!x.def, sold: _all.filter(v => (v.owned || []).includes(x.id)).length })) });
    return true;
  }
  if (['/api/shop/buy', '/api/shop/equip', '/api/shop/add', '/api/shop/del', '/api/shop/default'].includes(p) && req.method === 'POST') {
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    readBody(req, 800000, body => {
      let j = {};
      try { j = JSON.parse(body); } catch (e) {}
      const arr = store.db.shop = store.db.shop || [];
      const u = store.getOrCreate(_tg);
      u.owned = u.owned || [];
      const adm = (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean).includes(String(_tg.id));
      if (p === '/api/shop/buy') {
        const it = arr.find(x => x.id === j.id);
        if (!it) return send(res, 404, { error: 'Dona topilmadi' });
        if (u.owned.includes(it.id)) return send(res, 400, { error: 'Allaqachon sotib olingan' });
        if ((u.diamonds || 0) < it.price) return send(res, 400, { error: 'Tanga yetarli emas' });
        u.diamonds = (u.diamonds || 0) - it.price;
        u.owned.push(it.id);
        if (it.by && it.by !== String(_tg.id) && it.price > 0 && !require('./gift.js').young(u)) {   // o'yinchi toshi: narxning 50% muallifga
          const part = Math.floor(it.price / 2);
          if (part > 0 && add(it.by, part, 'tosh sotildi: ' + it.name)) shopTg(it.by, (u.name || 'O‘yinchi') + ' «' + it.name + '» toshingizni sotib oldi · +' + part + ' tanga');
        }
        store.save();
        return send(res, 200, { ok: true, diamonds: u.diamonds });
      }
      if (p === '/api/shop/equip') {
        if (j.id) {
          if (j.id !== '-' && !builtinPieces.get(j.id) && !arr.find(x => x.id === j.id)) return send(res, 404, { error: 'Dona topilmadi' });
          if (j.id !== '-' && !builtinPieces.get(j.id) && !u.owned.includes(j.id) && !adm && !arr.some(x => x.id === j.id && x.def)) return send(res, 403, { error: 'Avval sotib oling' });
        }
        u.equipped = j.id ? String(j.id) : '';
        store.save();
        return send(res, 200, { ok: true, equipped: u.equipped });
      }
      const usr = p === '/api/shop/add' && (!adm || !!j.usr);   // o'yinchi toshi (hamma uchun ochiq)
      if (!adm && !usr) return send(res, 403, { error: 'admin emassiz' });
      if (builtinPieces.get(j.id)) return send(res, 400, { error: 'Dastur to‘plamini o‘zgartirib bo‘lmaydi' });
      if (p === '/api/shop/default') {
        arr.forEach(x => { delete x.def; });
        const t = arr.find(x => x.id === j.id);
        if (t) t.def = true;
        store.save();
        return send(res, 200, { ok: true });
      }
      if (p === '/api/shop/del') {
        const i = arr.findIndex(x => x.id === j.id);
        if (i >= 0) { const it = arr[i]; arr.splice(i, 1); store.save(); if (it.by) shopTg(it.by, '«' + it.name + '» toshingiz do‘kondan olib tashlandi.'); }
        return send(res, 200, { ok: true });
      }
      const nm = String(j.name || '').replace(/[<>]/g, '').trim().slice(0, 30);
      const imgs = {};
      let ok = !!nm && Number.isInteger(j.price) && j.price >= 0 && j.price <= 100000 && j.imgs && typeof j.imgs === 'object';
      ['w', 'b', 'wk', 'bk'].forEach(k => {
        const v = ok ? j.imgs[k] : '';
        if (typeof v === 'string' && /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(v) && v.length <= 150000) imgs[k] = v; else ok = false;
      });
      if (!ok) return send(res, 400, { error: 'Ma‘lumot noto‘g‘ri' });
      if (arr.filter(x => !!x.by === usr).length >= (usr ? 300 : 200)) return send(res, 400, { error: 'Do‘kon to‘ldi' });
      const uid = String(_tg.id);
      if (usr) {
        if (arr.filter(x => x.by === uid).length >= 10) return send(res, 400, { error: 'Bitta o‘yinchi 10 tagacha tosh yarata oladi' });
        if (!adm) {
          if ((u.diamonds || 0) < SHOP_MAKE) return send(res, 400, { error: 'Tanga yetarli emas (' + SHOP_MAKE + ' kerak)' });
          u.diamonds -= SHOP_MAKE; note(u, -SHOP_MAKE, 'tosh yaratish');
        }
      }
      const id = 's' + Date.now().toString(36);
      arr.push({ id, name: nm, price: j.price, imgs, by: usr ? uid : '', at: Date.now() });
      store.save();
      if (usr) {
        shopTg(uid, '«' + nm + '» toshingiz do‘konga chiqdi. Har sotuvdan narxning 50% sizga tushadi.');
        (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(x => x && x !== uid).forEach(a => shopTg(a, 'Yangi tosh: «' + nm + '» · muallif: ' + (u.name || uid) + ' (' + uid + ') · narx ' + j.price + '. Nomaqbul bo‘lsa: Tosh do‘koni → Userlar donalari → O‘chirish.'));
      }
      send(res, 200, { ok: true, id, diamonds: u.diamonds || 0 });
    });
    return true;
  }
  if (p === '/api/seen' && req.method === 'GET') {
    const _tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!_tg) { send(res, 401, { error: 'auth' }); return true; }
    const _id = String(url.searchParams.get('id') || '');
    if (/^bot(_|$)/.test(_id)) { send(res, 200, { bot: true }); return true; }
    const _u = store.users()[_id];
    send(res, 200, { t: (_u && _u.lastSeen) || 0 });
    return true;
  }
  if (p === '/api/profile' && req.method === 'GET') {
    const guest = guests.verify(req.headers['x-init-data']);
    if (guest) {
      send(res, 200, { guest: true, name: guest.first_name, ...guests.stats(guest.id) });
      return true;
    }
    const tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!tg) { send(res, 401, { error: 'auth' }); return true; }
    const u = store.getOrCreate(tg, false);
    const _fresh = require('./ach.js').sync(tg.id);
    send(res, 200, {
      ach: require('./ach.js').list(tg.id, true), achNew: _fresh.map(x => x.ic + ' ' + x.name + ' +' + x.coins),
      name: u.name, elo: u.elo || 1000, diamonds: u.diamonds || 0,
      wins: u.wins || 0, losses: u.losses || 0, draws: u.draws || 0, games: u.games || 0,
      guestStats: guests.stats(tg.id),
      streak: u.streak || 0, bestStreak: u.bestStreak || 0, hist: u.hist || [],
      created: u.created || 0, avatar: store.avOf(u), bio: (typeof u.about === 'string' ? u.about : (typeof u.bio === 'string' ? u.bio : '')), log: (u.log || []).slice(-10).reverse(), premium: store.isPremium(u), adm: isAdmin(String(tg.id))
    });
    return true;
  }
  if ((p === '/api/balance' && req.method === 'GET') || (p === '/api/daily' && req.method === 'POST')) {
    const tg = verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN);
    if (!tg) { send(res, 401, { error: 'auth' }); return true; }
    const u = store.getOrCreate(tg, p !== '/api/balance');
    if (p === '/api/daily') send(res, 200, claimDaily(tg.id));
    else { const _si = require('./quests.js')._t.streakInfo(u); send(res, 200, { diamonds: u.diamonds || 0, canClaimDaily: !_si.claimed, dailyAmount: _si.reward, streak: _si.n }); }
    return true;
  }
  return false;
}

module.exports = { pzRenum, CFG, balance, penalty, bookOrder, add, spend, claimDaily, rewardWin, chargeCreate, chargeJoin, joinFee, refund, finishTournament, hostBonus, isAdmin, isHidden, handle, TKT, ticketPrice, ticketLeft, buyTicket, hostShare };
