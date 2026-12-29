'use strict';
// gboard.js — 🎲 guruhda tugmali doska: odamlar xabar ichidan bosib o'ynaydi.
// /doska — doska tushadi, ikki kishi joy oladi (yoki 🤖 KingKong bilan).
// Yurish ikki bosish: avval o'z donangiz, keyin boradigan katak (• bilan ko'rsatiladi).
// Qoidalar russian-rules.js dan (majburiy urish, uchuvchi damka, turk urishi) — bot kestoai (KingKong).
// Raqib boshqa guruhdan topilsa — doska ikkala guruhga tushadi va bitta o'yin sifatida ishlaydi;
// har bir guruhda doska o'sha guruh o'yinchisining tomonidan chiziladi (qora pastda bo'lsa teskari).
// Natija guruh TOP iga yoziladi (grp.record), asosiy ELO ga tegmaydi.
const G = require('./gcard.js');
const RR = require('./russian-rules.js');
const DRAW = require('./draw-rules.js');   // IDF durang qoidalari (8.2.3 – 8.2.25)
const store = require('./store.js');

const PC = { w: '⚪', W: '⬜', b: '⚫', B: '⬛' };
const EMPTY = '·', LIGHT = '⠀', MARK = '•', LAST = '×';   // × — oxirgi yurish qayerdan boshlangani
const IDLE = 30 * 60e3;        // shuncha jim tursa — o'yin bekor
const BOT = { uid: 'bot_kingkong', name: 'KingKong' };
const TC = { base: 300000, inc: 3000, name: '5+3' };   // qidiruv orqali topilgan o'yin soati
const mmss = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const pendingBoards = new Map(), openingBoards = new Set();
const topPanels = new Map(); // one TOP per chat/requester
const closingPanels = new Set();
const games = new Map();       // gid -> o'yin
const seekDeletes = new Map();
let seekDeleteTimer = null, seekDeleteBusy = false, seekSeq = 0;
const esc = s => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const sq = (r, c) => 'abcdefgh'[c] + (8 - r);
const rid = () => require('crypto').randomBytes(4).toString('hex').slice(0, 6);
const nameOf = u => String((u && (u.first_name || u.username)) || 'O‘yinchi').slice(0, 16);

function nw() {
  return { id: rid(), b: RR.startPosition(), turn: RR.WHITE, w: null, k: null, sel: null, st: 'wait', over: null, at: Date.now(), chat: 0, mid: 0, ci: '', n: 0, v: [] };
}
// 💾 o'yinlar bazaga yoziladi — server qayta ishga tushsa ham davom etadi
const FLD = ['id', 'b', 'turn', 'w', 'k', 'st', 'over', 'at', 'chat', 'mid', 'ci', 'ci2', 'n', 'v', 'rating', 'startRating', 'rematch', 'dst', 'tc', 'clk', 'cat', 'last', 'sel', 'chain', 'private', 'seek', 'smids', 'smid', 'cmdSeek'];
let svTmr = null, loaded = false, checkpoint = Promise.resolve(), stamp = 0;
function persistCheckpoint(o) {
  if (typeof store.kvSet !== 'function') return;
  const snapshot = JSON.parse(JSON.stringify({ at: stamp, games: o, seekDeletes: Array.from(seekDeletes.values()) }));
  checkpoint = checkpoint.catch(() => false).then(() => store.kvSet('gboardCheckpoint', snapshot));
}
function save(now) {
  if (!loaded) return;
  const put = () => {
    svTmr = null;
    try {
      const o = store.db.gb = {};
      for (const g of games.values()) { const x = {}; for (const f of FLD) if (g[f] !== undefined) x[f] = g[f]; o[g.id] = x; }
      store.db.gbAt = stamp = Math.max(Date.now(), stamp + 1);
      // store.save() CHAQIRILMAYDI: u butun bazani (hamma foydalanuvchilarni) JSON ga
      // aylantirib yozadi va asosiy oqimni bloklaydi — ilovadagi jonli o'yinlar qotadi.
      // Doska holati alohida kichik yozuvga (kv) saqlanadi, bu yetarli.
      store.db.gbSeekDeletes = Array.from(seekDeletes.values());
      persistCheckpoint(o);
      if (!store.archiveQuery) store.save();
    } catch (e) { console.log('[gboard]', e.message); }
  };
  if (now) { if (svTmr) { clearTimeout(svTmr); svTmr = null; } return put(); }
  if (!svTmr) { svTmr = setTimeout(put, 1500); svTmr.unref && svTmr.unref(); }
}
async function load() {
  try {
    const cp = typeof store.kvGet === 'function' ? await store.kvGet('gboardCheckpoint') : null;
    stamp = Number(store.db.gbAt) || 0;
    const useCp = cp && cp.games && cp.at >= stamp;
    const o = useCp ? (stamp = cp.at, cp.games) : store.db.gb || {}, t = Date.now();
    for (const x of (useCp ? cp.seekDeletes || store.db.gbSeekDeletes : store.db.gbSeekDeletes) || []) {
      if (x && x.chat && x.mid) seekDeletes.set(seekDeleteKey(x.chat, x.mid), x);
    }
    for (const k of Object.keys(o)) {
      const x = o[k]; if (!x || !x.id) continue;
      if (x.seek || x.smid || (x.smids || []).length) seekOff(x);
      if (t - (x.at || 0) > IDLE) continue;
      if (!x.chain || !x.chain.length) { x.sel = null; x.chain = []; } x.v = x.v || []; games.set(x.id, x);
    }
    if (games.size) console.log('[gboard] tiklandi:', games.size, 'doska');
  } catch (e) { console.log('[gboard]', e.message); }
  loaded = true;
  if (seekDeletes.size) { save(true); scheduleSeekDeletes(); }
  const pending = [...pendingBoards.values()]; pendingBoards.clear();
  for (const msg of pending) cmd(msg).catch(e => console.log('[gboard] pending:', e.message));
  for (const g of games.values()) if (g.st === 'play') {
    if(!g.v.some(v=>String(v.chat)===String(g.chat))) {
      const remote=g.v.find(v=>v.uid); const owner=remote ? (g.w?.uid===remote.uid?g.k:g.w) : null;
      viewSlot(g,g.chat,owner?.uid||null,g.ci);
    }
    syncBoardClock(g); repairMissing(g); scheduleBot(g);
  }
}
if (store.onShutdown) store.onShutdown(async () => { save(true); await checkpoint; });
function boot(k) {   // baza tayyor bo'lgach o'qiymiz
  try { if (store.isReady()) return load(); } catch (e) { return load(); }
  setTimeout(() => boot((k || 0) + 1), 1000).unref();
}
setTimeout(() => boot(0), 0).unref();
function moves(g) { try { return RR.getAllMoves(g.b, g.turn) || []; } catch (e) { return []; } }
function seat(g, side) { return side === RR.WHITE ? g.w : g.k; }
function turnSeat(g) { return seat(g, g.turn); }

const eq = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1];
const pathOf = m => m.path && m.path.length ? m.path : [m.to];
function selectedMoves(g, mv) {
  const chain = g.chain || [];
  return g.sel ? mv.filter(m => eq(m.from, g.sel) && chain.every((p, i) => eq(p, pathOf(m)[i]))) : [];
}
function preview(g, mv) {
  const chain = g.chain || [];
  if (!chain.length || !g.sel) return g.b;
  const m = selectedMoves(g, mv)[0];
  if (!m) return g.b;
  const b = g.b.map(row => row.slice());
  let p = b[g.sel[0]][g.sel[1]];
  b[g.sel[0]][g.sel[1]] = null;
  chain.forEach((t, i) => {
    const cap = (m.captures || [])[i];
    if (cap) b[cap[0]][cap[1]] = null;
    if (p === 'w' && t[0] === 0) p = 'W';
    if (p === 'b' && t[0] === 7) p = 'B';
  });
  const t = chain[chain.length - 1]; b[t[0]][t[1]] = p;
  return b;
}
function inlineView(g) { return (g.v || []).find(v => v.imid); }
function playerRating(p) {
  if (!p) return null;
  const r=Number((store.db.grpElo || {})[String(p.uid)]);
  return Number.isFinite(r) && r>0 ? Math.round(r) : 1000;
}
function freezeRatings(g) {
  if (!g.startRating && g.w && g.k) g.startRating={w:playerRating(g.w),k:playerRating(g.k)};
  return g.startRating;
}
function shortBoardName(p) {
  const name=String(p?.name || 'O‘yinchi').replace(/\s+/g,' ').trim() || 'O‘yinchi';
  const a=Array.from(name); return esc(a.length>12?a.slice(0,11).join('')+'…':name);
}
function displayRating(g,side) {
  return (g.startRating || {})[side] ?? playerRating(g[side]);
}
function inlineTC(value) {
  const m = /^(\d{1,2})\+(\d{1,2})$/.exec(String(value || ''));
  if (!m || +m[1] > 60 || (+m[1] === 0 && +m[2] === 0)) return TC;
  return { name: m[1] + '+' + m[2], base: +m[1] ? +m[1]*60000 : 3000, inc: +m[2]*1000 };
}
function inlineResult(id, opt, thumb) {
  const tc = inlineTC(opt.tc), col = ['w','b','r'].includes(opt.col) ? opt.col : 'w';
  const r = { type:'article', id:'gb_'+id, title:'⚪⚫ Shashka · Telegram doskasi · '+tc.name,
    description:'Chat ichida o‘ynash · O‘yin yaratish → Qo‘shilish',
    input_message_content:{message_text:'⚪⚫ <b>ShashkaPRO</b> · ⏱ '+tc.name+'\nO‘yin yaratish uchun tugmani bosing.',parse_mode:'HTML'},
    reply_markup:{inline_keyboard:[[{text:'O‘yin yaratish',callback_data:'g:gb:'+id+':ic:'+tc.name+':'+col}]]} };
  if (thumb && thumb.startsWith('http')) r.thumbnail_url=thumb;
  return r;
}
function kb(g, flip) {
  if (inlineView(g) && g.st === 'wait') return {inline_keyboard:[[{text:'O‘yinga qo‘shilish',callback_data:'g:gb:'+g.id+':ij'}],[{text:'Bekor qilish',callback_data:'g:gb:'+g.id+':x'}]]};
  const rows = [], mv = g.st === 'play' ? moves(g) : [];
  if(inlineView(g) && g.st === 'play' && g.clk) {
    const active = side => g.turn === side ? '▶ ' : '　';
    const timer = (side, icon) => ({text:active(side)+icon+' '+mmss(clockLeft(g,side)),callback_data:'g:gb:'+g.id+':clock'});
    rows.push([timer(RR.WHITE,'⚪'),timer(RR.BLACK,'⚫')]);
  }
  // Faqat navbatdagi qonuniy qo'nish katagi.
  const step = (g.chain || []).length;
  const tg = step ? selectedMoves(g, mv).map(m => pathOf(m)[step]).filter(Boolean) : [];
  const board = preview(g, mv);
  for (let y = 0; y < 8; y++) {
    const row = [];
    for (let x = 0; x < 8; x++) {
      const r = flip ? 7 - y : y, c = flip ? 7 - x : x;      // ko'rinish -> haqiqiy katak
      const dark = (r + c) % 2 === 1;
      if (!dark) { row.push({ text: LIGHT, callback_data: 'g:gb:' + g.id + ':n' }); continue; }
      const p = board[r][c], hit = tg.some(t => t[0] === r && t[1] === c);
      const lf = g.last && g.last.f[0] === r && g.last.f[1] === c;
      row.push({ text: hit ? MARK : (p ? (PC[p] || EMPTY) : (lf ? LAST : EMPTY)), callback_data: 'g:gb:' + g.id + ':' + r + c });
    }
    rows.push(row);
  }
  if (g.st === 'wait') {
    const btn = (s, ic, lb) => ic + ' ' + (s ? '✅ ' + String(s.name).slice(0, 12) : lb);
    rows.push([{ text: btn(g.w, '⚪', 'Oq bo‘lib kirish'), callback_data: 'g:gb:' + g.id + ':jw' },
               { text: btn(g.k, '⚫', 'Qora bo‘lib kirish'), callback_data: 'g:gb:' + g.id + ':jb' }]);
    rows.push([{ text: g.seek ? '🛑 Qidirishni to‘xtatish' : '🔍 Raqib qidirish', callback_data: 'g:gb:' + g.id + (g.seek ? ':stop:' + g.seek : ':find') },
               { text: '🤖 KingKong bilan', callback_data: 'g:gb:' + g.id + ':bot' }]);
    rows.push([{ text: '👤 Profil', callback_data: 'g:p' }]);
    rows.push([{ text: '📊 TOP 50', callback_data: 'g:gb:' + g.id + ':top' },
               { text: '✖ Bekor', callback_data: 'g:gb:' + g.id + ':x' }]);
  } else if (g.st === 'play') {
    rows.push([{ text: '🏳', callback_data: 'g:gb:' + g.id + ':gv' },
               { text: '🤝', callback_data: 'g:gb:' + g.id + ':dr' }]);
    rows.push([{ text: 'Reyting rejimi', callback_data: 'g:gb:' + g.id + ':ri' }]);
  } else {
    if (g.w && g.k) rows.push([{ text: g.rematch && g.rematch.length ? '🔁 Revanshni tasdiqlash' : '🔁 Revansh', callback_data: 'g:gb:' + g.id + ':re' }]);
    rows.push(inlineView(g) ? [{text:'➕ Yangi o‘yin',callback_data:'g:gb:'+g.id+':new'}] : [{ text: '➕ Yangi doska', callback_data: 'g:gb:' + g.id + ':new' },
               { text: '📊 TOP 50', callback_data: 'g:gb:' + g.id + ':top' }]);
  }
  return { inline_keyboard: rows };
}
function head(g) {
  if (g.st === 'play') {
    if (inlineView(g)) {
      freezeRatings(g);
      // Keep the message text stable; only the keyboard changes during play.
      return '⚪ '+shortBoardName(g.w)+' · '+displayRating(g,'w')+'\n⚫ '+shortBoardName(g.k)+' · '+displayRating(g,'k');
    }
    const who = turnSeat(g);
    const w = esc(g.w ? g.w.name : 'O‘yinchi'), b = esc(g.k ? g.k.name : 'O‘yinchi');
    const wt = g.clk ? ' · ' + (g.turn === RR.WHITE ? (g.cat ? '⏳ ' : '⏸ ') : '⏱ ') + mmss(clockLeft(g, RR.WHITE)) : '';
    const bt = g.clk ? ' · ' + (g.turn === RR.BLACK ? (g.cat ? '⏳ ' : '⏸ ') : '⏱ ') + mmss(clockLeft(g, RR.BLACK)) : '';
    return '⚪ ' + w + wt + '\n⚫ ' + b + bt + '\nNavbat: ' + (g.turn === RR.WHITE ? '⚪ ' : '⚫ ') + '<b>' + esc(who ? who.name : 'O‘yinchi') + '</b>';
  }
  const w = g.w ? esc(g.w.name) : 'bo‘sh', k = g.k ? esc(g.k.name) : 'bo‘sh';
  if (g.st === 'over') {
    const rt = (p, side) => { const r = g.rating && g.rating[side]; return p && r ? ' · ' + r.after + ' (' + (r.delta >= 0 ? '+' : '') + r.delta + ')' : ''; };
    return '⚪ ' + w + rt(g.w, 'w') + '\n⚫ ' + k + rt(g.k, 'k') + '\n' + (g.over || 'Tugadi');
  }
  if (inlineView(g)) return '⚪⚫ <b>ShashkaPRO</b> · ⏱ ' + esc(g.tc) + '\n' + (g.w?'⚪ ':'⚫ ') + '<b>' + shortBoardName(g.w || g.k) + '</b> · ' + playerRating(g.w || g.k) + '\nRaqib kutilmoqda…';
  return g.seek ? '🔍 Raqib izlanmoqda…' : '⚪ ' + w + ' · ⚫ ' + k;
}
const flipFor = (g, v) => !!(v && v.uid && g.k && String(g.k.uid) === String(v.uid));

// ⏱ Telegram bitta guruhga tez-tez yozishga yo'l qo'ymaydi (429). Shuning uchun har xabar
// uchun navbat: ketma-ket bosishlar bitta yangilanishga qo'shiladi, doim eng oxirgi holat ketadi.
// Kutish doim emas: odatda darhol ketadi. Faqat 429 kelsa yoki bir daqiqada
// BURST dan ko'p yangilanish bo'lsa — kutish yoqiladi.
const MINGAP = 750, BURST = 18, WIN = 60e3, BUDGET = 8;   // guruhga bir daqiqada ruxsat etilgan tahrir
const chatHits = new Map();   // chat -> [vaqtlar]
const chatRun = new Map(); // one in-flight board edit per chat
const chatCool = new Map();   // chat -> 429 tugaydigan vaqt
const coolLeft = chat => Math.max(0, Math.ceil(((chatCool.get(String(chat)) || 0) - Date.now()) / 1000));
function chatBusy(chat) {
  chat = String(chat); const now = Date.now(), a = (chatHits.get(chat) || []).filter(t => now - t < WIN);
  chatHits.set(chat, a); return a.length >= BUDGET;
}
function chatHit(chat) { chat = String(chat); const now = Date.now(), a = (chatHits.get(chat) || []).filter(t => now - t < WIN); a.push(now); chatHits.set(chat, a); }
const q = new Map();   // "chat:mid" -> { g, v, last, tmr, busy, hits, cool }
const ST = { n: 0, ms: 0, e429: 0, wait: 0, max: 0, cb: 0, lag: 0, lagMax: 0, lagN: 0, el: 0, elMax: 0, elN: 0 };
// ⏱ asosiy oqim band bo'lsa, hamma narsa sekinlashadi — buni o'lchaymiz
(function elMon() {
  let t = Date.now();
  setInterval(() => { const d = Date.now() - t - 200; t = Date.now(); if (d > 0) { ST.el += d; ST.elN++; if (d > ST.elMax) ST.elMax = d; } }, 200).unref();
})();
const LOG = [];   // oxirgi bosishlar — sababni aniqlash uchun
const t4 = x => String(x || '').slice(-4);
function note(g, u, cell, why) {
  if (LOG.length) LOG[LOG.length - 1] += ' -> ' + why;
}
function boardLane(chat) {
  const key = String(chat);
  if (!chatRun.has(key)) chatRun.set(key, { busy: false, next: 0 });
  return chatRun.get(key);
}
function push(g, v) {
  const k = v.chat + ':' + v.mid; let s = q.get(k);
  if (!s) { s = { last: 0, tmr: null, busy: false, cool: 0 }; q.set(k, s); }
  s.g = g; s.v = v; s.dirty = true;
  if (!s.tmr && !s.busy) flush(k, s);
}
function deferBoard(k, s, ms) {
  if (s.tmr) return;
  ST.wait++;
  s.tmr = setTimeout(() => { s.tmr = null; flush(k, s); }, Math.max(1, ms));
  s.tmr.unref();
}
async function flush(k, s) {
  if (s.busy || !s.dirty) return;
  const g = s.g, v = s.v;
  if (games.get(g.id) !== g) { q.delete(k); return; }
  const text = head(g), reply_markup = kb(g, flipFor(g, v));
  const sig = JSON.stringify([text, reply_markup]);
  if (s.sent === sig) { s.sentGame = g.id; s.sentPly = g.n; s.dirty = false; ST.skipped = (ST.skipped || 0) + 1; return; }
  const chat = String(v.chat), lane = boardLane(chat), now = Date.now();
  const wait = Math.max(0, s.cool - now, (chatCool.get(chat) || 0) - now, lane.next - now, lane.busy ? 100 : 0);
  if (wait) { deferBoard(k, s, wait); return; }
  lane.busy = true; lane.next = now + MINGAP;
  s.busy = true; s.dirty = false; s.last = now; chatHit(v.chat);
  const ply = g.n, gid = g.id, t0 = now;
  if (g._t) { const lg = t0 - g._t; g._t = 0; ST.lag += lg; ST.lagN++; if (lg > ST.lagMax) ST.lagMax = lg; }
  try {
    const sameText = s.sentText === text;
    const target = v.imid ? {inline_message_id:v.imid} : {chat_id:v.chat,message_id:v.mid};
    const r = await G.tg(sameText ? 'editMessageReplyMarkup' : 'editMessageText', sameText
      ? {...target, reply_markup}
      : {...target, parse_mode:'HTML', text, reply_markup});
    const ms = Date.now() - t0; ST.n++; ST.ms += ms; if (ms > ST.max) ST.max = ms;
    if (r && r.error_code === 429) {
      ST.e429++; const ra = Math.max(1, Number(r.parameters && r.parameters.retry_after) || 2) * 1000;
      s.cool = Date.now() + ra + 250; chatCool.set(chat, Math.max(chatCool.get(chat) || 0, s.cool)); s.dirty = true;
      for (const game of games.values()) syncBoardClock(game);
    } else if (!r || r.error_code >= 500) { s.cool = Date.now() + 2000; s.dirty = true; }
    else if (r.ok || /message is not modified/i.test(r.description || '')) {
      s.sent = sig; s.sentText = text; s.sentPly = ply; s.sentGame = gid; s.cool = 0;
      if (sameText) ST.markup = (ST.markup || 0) + 1;
      else ST.full = (ST.full || 0) + 1;
    } else if (/message to edit not found|message can.t be edited/i.test(r.description || '')) {
      q.delete(k); s.dirty = false; console.log('[gboard] view unavailable:', r.description);
      if (v.imid) { if(g.st !== 'over') finish(g,'Doska mavjud emas',undefined); }
      else if (g.st === 'play' && g.v.includes(v)) { markMissing(g, v); }
    } else console.log('[gboard] edit:', r.description);
  } catch (e) { console.log('[gboard]', e.message); s.cool = Date.now() + 2000; s.dirty = true; }
  finally {
    s.busy = false; lane.busy = false; s.last = Date.now();
    if (s.dirty && q.get(k) === s) flush(k, s);
  }
}
function boardViewState(chat, mid) { return q.get(chat + ':' + mid); }
function draw(g) {
  save();
  if (!g._t) g._t = Date.now();   // holat o'zgardi — tahrir boshlangunicha qancha ketdi
  const vs = g.v && g.v.length ? g.v : [{ chat: g.chat, mid: g.mid, uid: null }];
  vs.filter(v => v.mid).forEach(v => push(g, v));
}
function addView(g, chat, uid, ci) {   // doskani yana bir guruhga qo'yish
  const v = { chat, mid: 0, uid: uid || null, ci: ci || '' }; g.v.push(v);
  return G.tg('sendMessage', { chat_id: chat, parse_mode: 'HTML', text: head(g), reply_markup: kb(g, flipFor(g, v)) })
    .then(r => { if (r && r.ok) v.mid = r.result.message_id; else g.v = g.v.filter(x => x !== v); return v; });
}
// Persist required board slots even when Telegram refuses message delivery.
const recoveringViews = new WeakSet();
function viewSlot(g, chat, uid, ci) {
  let v = g.v.find(x => String(x.chat) === String(chat));
  if (!v) { v = { chat, mid: 0, uid: uid || null, ci: ci || '', retryAt: 0, tries: 0 }; g.v.push(v); }
  else { v.uid = uid || null; if(ci) v.ci = ci; }
  return v;
}
function missingViews(g) { return !g.v.length || g.v.some(v => !v.mid); }
function markMissing(g, v) {
  const old=v.mid;
  if(old) q.delete(v.chat+':'+old);
  v.mid=0; v.retryAt=0; v.tries=0;
  if(String(v.chat)===String(g.chat))g.mid=0;
  syncBoardClock(g); save(true);
}
async function recoverView(g,v) {
  if(g.st!=='play'||games.get(g.id)!==g||v.mid||recoveringViews.has(v)||(v.retryAt||0)>Date.now()||coolLeft(v.chat))return false;
  const lane=boardLane(v.chat);
  if(lane.busy||lane.next>Date.now())return false;
  recoveringViews.add(v); lane.busy=true; lane.next=Date.now()+MINGAP; chatHit(v.chat);
  let recovered=false;
  try {
    const text=head(g), reply_markup=kb(g,flipFor(g,v)), ply=g.n;
    const r=await G.tg('sendMessage',{chat_id:v.chat,parse_mode:'HTML',text,reply_markup});
    if(r?.ok&&r.result?.message_id) {
      if(games.get(g.id)!==g||!g.v.includes(v)||g.st!=='play'){queueSeekDelete(v.chat,r.result.message_id);return false;}
      v.mid=r.result.message_id;v.retryAt=0;v.tries=0;
      if(String(v.chat)===String(g.chat))g.mid=v.mid;
      q.set(v.chat+':'+v.mid,{g,v,last:Date.now(),tmr:null,busy:false,cool:0,dirty:false,sent:JSON.stringify([text,reply_markup]),sentText:text,sentPly:ply,sentGame:g.id});
      ST.recovered=(ST.recovered||0)+1; recovered=true;
    } else {
      v.tries=(v.tries||0)+1;
      const delay=r?.error_code===429?Math.max(1,Number(r.parameters?.retry_after)||2)*1000+250:Math.min(60000,2000*Math.pow(2,Math.min(v.tries,5)));
      v.retryAt=Date.now()+delay;
      if(r?.error_code===429){ST.e429++;const k=String(v.chat);chatCool.set(k,Math.max(chatCool.get(k)||0,v.retryAt));}
      ST.repairFail=(ST.repairFail||0)+1;
    }
  } catch(e) {
    v.tries=(v.tries||0)+1;v.retryAt=Date.now()+Math.min(60000,2000*Math.pow(2,Math.min(v.tries,5)));ST.repairFail=(ST.repairFail||0)+1;
  } finally {recoveringViews.delete(v);lane.busy=false;}
  if(games.get(g.id)===g&&g.st==='play'){syncBoardClock(g);save(true);if(recovered){draw(g);scheduleBot(g);}}
  return recovered;
}
function repairMissing(g) {
  if(g.st!=='play')return;
  for(const v of g.v)if(!v.mid)recoverView(g,v).catch(e=>console.log('[gboard] repair:',e.message));
}
async function resumePlayerBoard(g,msg) {
  const uid=String(msg.from.id),chat=msg.chat.id;
  let v=g.v.find(x=>String(x.chat)===String(chat));
  if(!v&&String(g.chat)===String(chat)){
    const other=g.v.find(x=>x.uid&&x.uid!==uid);
    v=viewSlot(g,chat,other?uid:null,g.ci);syncBoardClock(g);save(true);
  }
  if(!v&&g.v.length===1&&g.v[0].uid&&String(g.v[0].uid)!==uid&&[g.w?.uid,g.k?.uid].includes(uid)){
    g.ci2=g.ci2||String(chat);v=viewSlot(g,chat,uid,g.ci2);syncBoardClock(g);save(true);
  }
  if(!v)return sendSeekStatus(chat,'Sizda davom etayotgan o‘yin bor. O‘yin boshlangan guruhga qayting.');
  if(!v.mid){repairMissing(g);return;}
  const state=boardViewState(chat,v.mid);if(state)state.sent=null;
  push(g,v);
  return sendSeekStatus(chat,'Davom etayotgan o‘yin doskasi.',{reply_parameters:{message_id:v.mid,allow_sending_without_reply:true}});
}
function optionalClockTick(g) {
  if(g.st!=='play'||!g.cat||g._bw||missingViews(g))return;
  const left=clockLeft(g,g.turn), interval=left<=30000?5000:15000, now=Date.now();
  for(const v of g.v){
    if(!v.mid||coolLeft(v.chat)||chatBusy(v.chat))continue;
    const lane=boardLane(v.chat),s=boardViewState(v.chat,v.mid);
    if(lane.busy||lane.next>now||(s&&(s.busy||s.dirty||s.tmr||now-s.last<interval)))continue;
    if(!s&&now-g.at<interval)continue;
    ST.clockRefresh=(ST.clockRefresh||0)+1;push(g,v);
  }
}

const dropViews = g => (g.v || []).forEach(v => !v.imid && v.mid && G.tg('deleteMessage', { chat_id: v.chat, message_id: v.mid }));

function finish(g, txt, winner) {
  if (g.st === 'over') return;
  if (g.clk && g.st === 'play') {
    const k = g.turn === RR.WHITE ? 'w' : 'k';
    g.clk[k] = clockLeft(g, g.turn); g.cat = 0;
  }
  g.st = 'over'; g.over = txt; g.sel = null; g.chain = []; g._bw = 0; g.at = Date.now();
  if (winner !== undefined && g.w && g.k) {   // ikkala guruh TOP iga ham yoziladi
    const old = store.db.grpElo || {}, a = old[g.w.uid] || 1000, b = old[g.k.uid] || 1000;
    const seen = {}, res = { profileGameId: 'gb:'+g.id+':'+g.at, white: g.w, black: g.k, winner };   // bitta obyekt — ball bir marta hisoblanadi
    for (const ci of [g.ci, g.ci2]) {
      if (!ci || seen[ci]) continue; seen[ci] = 1;
      try { require('./grp.js').record(ci, res); } catch (e) { console.log('[gboard]', e.message); }
    }
    const E = store.db.grpElo || {}, aw = E[g.w.uid] || 1000, bk = E[g.k.uid] || 1000;
    g.rating = { w: { after: aw, delta: aw - a }, k: { after: bk, delta: bk - b } };
  }
  save(true);
}
function endIfNoMoves(g) {
  if (moves(g).length) return false;
  const win = g.turn === RR.WHITE ? 'black' : 'white', s = win === 'white' ? g.w : g.k;
  finish(g, '🏁 G‘olib: <b>' + esc(s ? s.name : '') + '</b> 🏆 — raqibda yurish qolmadi', win);
  return true;
}
// 🤖 KingKong yurishi
function botMove(g) {
  const flat = []; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const p = g.b[r][c]; flat.push(p === 'w' ? 1 : p === 'b' ? -1 : p === 'W' ? 2 : p === 'B' ? -2 : 0); }
  const side = g.turn === RR.WHITE ? 1 : -1, L = moves(g);
  const ply = g.n, valid = () => games.get(g.id) === g && g.st === 'play' && g.n === ply && turnSeat(g)?.uid === BOT.uid;
  if (!valid() || !L.length) return;
  const play = m => { if (!valid() || flagged(g)) return; g._bw = 0; apply(g, m); draw(g); };
  const fail = () => { ST.enfail = (ST.enfail || 0) + 1; console.log('[gboard] KingKong fallback'); play(L[0]); };
  let done = false; const et0 = Date.now();
  const tm = setTimeout(() => { if (!done) { done = true; fail(); } }, 5000);
  try {
    require('./kestoai.js').move({ board: flat, side, time: 1, maxTime: 1, miya: 1, kk: true, book: true, tbAlways: true }, r => {
      if (done) return; done = true; clearTimeout(tm); ST.en = (ST.en || 0) + 1; ST.enms = (ST.enms || 0) + (Date.now() - et0);
      let m = null;
      if (r && typeof r.from === 'number') m = L.find(x => x.from[0] * 8 + x.from[1] === r.from && x.to[0] * 8 + x.to[1] === r.to);
      if (m) play(m); else fail();
    });
  } catch (e) { if (!done) { done = true; clearTimeout(tm); fail(); } }
}
// Only pause a human clock when that player's board is under a confirmed 429 cooldown.
function syncBoardClock(g) {
  if (!g.clk || g.st !== 'play') return;
  const me = turnSeat(g);
  if (!me) return;
  const views = (g.v || []).filter(v => v.mid);
  const own = views.filter(v => String(v.uid || '') === String(me.uid));
  const relevant = own.length ? own : views.filter(v => !v.uid);
  const blocked = missingViews(g) || (me.uid !== BOT.uid && (relevant.length ? relevant.every(v => coolLeft(v.chat) > 0) : coolLeft(g.chat) > 0));
  const now = Date.now(), key = g.turn === RR.WHITE ? 'w' : 'k';
  if (blocked && g.cat) {
    g.clk[key] = Math.max(0, g.clk[key] - (now - g.cat)); g.cat = 0; g._paused429 = true;
  } else if (!blocked && !g.cat) { g.cat = now; g._paused429 = false; }
}
function clockMove(g) {   // yurgan odamning vaqtidan o'tgani ayiriladi, ustiga qo'shimcha beriladi
  if (!g.clk) return;
  const now = Date.now(), k = g.turn === RR.WHITE ? 'w' : 'k';
  if (g.cat) g.clk[k] = Math.max(0, g.clk[k] - (now - g.cat));
  g.clk[k] += inlineView(g) ? inlineTC(g.tc).inc : g.tc === '3+2' ? 2000 : TC.inc; g.cat = now; g._paused429 = false;
}
function clockLeft(g, side) {
  if (!g.clk) return null;
  const k = side === RR.WHITE ? 'w' : 'k';
  const run = g.st === 'play' && g.turn === side && g.cat ? Date.now() - g.cat : 0;
  return Math.max(0, g.clk[k] - run);
}
function flagged(g) {   // vaqti tugaganini tekshirish
  if (!g.clk || g.st !== 'play') return false;
  syncBoardClock(g);
  if (clockLeft(g, g.turn) > 0) return false;
  const win = g.turn === RR.WHITE ? 'black' : 'white', sW = win === 'white' ? g.w : g.k;
  finish(g, '⏱ Vaqt tugadi · G‘olib: <b>' + esc(sW ? sW.name : '') + '</b> 🏆', win);
  draw(g); return true;
}
// Soat serverda ishlashda davom etadi; vaqt uchun Telegram xabari tahrirlanmaydi.
setInterval(() => {
  for (const g of games.values()) {
    try { if (g.st === 'play') { repairMissing(g); if (!flagged(g)) optionalClockTick(g); } }
    catch (e) { console.log('[gboard] clock:', e.message); }
  }
}, 1000).unref();
function apply(g, m) {
  if (g._selT) { clearTimeout(g._selT); g._selT = null; }
  clockMove(g);
  const b0 = g.b, mover = g.turn;
  g.last = { f: [m.from[0], m.from[1]], t: [m.to[0], m.to[1]], cap: (m.captures || []).length > 0 };
  g.b = RR.applyMove(g.b, m); g.n++; g.sel = null; g.chain = []; g.at = Date.now();
  g.turn = g.turn === RR.WHITE ? RR.BLACK : RR.WHITE;
  if (endIfNoMoves(g)) return;
  try {   // 🤝 IDF durang qoidalari: 3 marta takrorlanish, damkalar bilan 15 yurish va h.k.
    if (!g.dst) g.dst = DRAW.createDrawState(b0, mover);
    const dr = DRAW.updateDraw(g.dst, b0, { from: m.from, to: m.to, captures: m.captures || [] }, mover, g.b);
    if (dr && dr.draw) { finish(g, '🤝 ' + (dr.reason || 'Durang'), null); return; }
    g.dinfo = (dr && dr.info && dr.info.text) || '';
  } catch (e) { console.log('[gboard] durang:', e.message); }
  save(true);
  scheduleBot(g);
}
function scheduleBot(g) {
  if (g.st !== 'play' || turnSeat(g)?.uid !== BOT.uid || g._bw || missingViews(g)) return;
  g._bw = Date.now();
  setTimeout(() => { if (g.st === 'play' && games.get(g.id) === g) botMove(g); }, 0).unref();
  const ply = g.n; setTimeout(() => { if (g.st === 'play' && g.n === ply && g._bw) draw(g); }, 2500).unref();
}

const ans = (q, text, alert) => G.tg('answerCallbackQuery', { callback_query_id: q.id, text: text || '', show_alert: !!alert });

// 🔍 raqib izlash: joy olinadi, shu guruhda kutayotgan odam bo'lsa darhol juftlanadi
const seekDeleteKey = (chat, mid) => String(chat) + ':' + String(mid);
function queueSeekDelete(chat, mid) {
  if (!chat || !mid) return;
  const key = seekDeleteKey(chat, mid);
  if (!seekDeletes.has(key)) seekDeletes.set(key, { chat, mid, at: Date.now(), next: 0, tries: 0 });
  if (loaded) { save(true); scheduleSeekDeletes(); }
}
function scheduleSeekDeletes() {
  if (!loaded || seekDeleteBusy || seekDeleteTimer || !seekDeletes.size) return;
  const now = Date.now();
  const next = Math.min(...Array.from(seekDeletes.values(), x => x.next || 0));
  seekDeleteTimer = setTimeout(() => { seekDeleteTimer = null; drainSeekDeletes().catch(e => console.log('[seek delete]', e.message)); }, Math.max(0, next - now));
  seekDeleteTimer.unref();
}
async function drainSeekDeletes() {
  if (seekDeleteBusy) return;
  seekDeleteBusy = true;
  try {
    const now = Date.now();
    const jobs = Array.from(seekDeletes.entries()).filter(([, x]) => (x.next || 0) <= now).slice(0, 12);
    for (const [key, x] of jobs) {
      if (coolLeft(x.chat)) { x.next = Date.now() + coolLeft(x.chat) * 1000 + 250; continue; }
      let r = null;
      try { r = await G.tg('deleteMessage', { chat_id: x.chat, message_id: x.mid }); } catch (e) {}
      if (r && (r.ok || /message to delete not found/i.test(r.description || ''))) { seekDeletes.delete(key); continue; }
      if (r && r.error_code === 429) {
        const until = Date.now() + Math.max(1, Number(r.parameters && r.parameters.retry_after) || 2) * 1000 + 250;
        chatCool.set(String(x.chat), Math.max(chatCool.get(String(x.chat)) || 0, until));
        x.next = until; continue;
      }
      // Telegram eski xabarni o'chirishga ruxsat bermasa, tugmalarini olib tashlashga urin.
      if (r && (r.error_code === 400 || r.error_code === 403)) {
        let e = null;
        try { e = await G.tg('editMessageText', { chat_id: x.chat, message_id: x.mid, text: 'Qidiruv yakunlangan.', reply_markup: { inline_keyboard: [] } }); } catch (_) {}
        if (e && (e.ok || /message is not modified|message to edit not found/i.test(e.description || ''))) { seekDeletes.delete(key); continue; }
        if (e && e.error_code === 429) { x.next = Date.now() + Math.max(1, Number(e.parameters && e.parameters.retry_after) || 2) * 1000 + 250; continue; }
      }
      x.tries = (x.tries || 0) + 1;
      x.next = Date.now() + Math.min(3600000, 2000 * Math.pow(2, Math.min(x.tries, 11)));
    }
    if (jobs.length) save(true);
  } finally { seekDeleteBusy = false; scheduleSeekDeletes(); }
}
function seekOff(g) {
  const list = (g.smids && g.smids.length) ? g.smids : (g.smid ? [{ chat: g.chat, mid: g.smid }] : []);
  g.smid = 0; g.smids = []; g.seek = 0;
  for (const x of list) queueSeekDelete(x.chat, x.mid);
  if (loaded) save(true);
}
function seekRating(uid) {
  const n = Number((store.db.grpElo || {})[String(uid)] ?? 1000);
  return Number.isFinite(n) ? Math.round(n) : 1000;
}
function seekText(u) {
  return '🔍 <b>' + esc(u.name) + '</b> · <b>' + seekRating(u.uid) + ' ELO</b>\nRaqib qidirmoqda.';
}
// bot a'zo bo'lgan guruhlar
function allGroups() {
  try {
    return Array.from(new Set((store.db.groups || []).map(String)
      .concat(String(process.env.T_GROUPS || '').split(','))
      .map(z => z.trim()).filter(Boolean)));
  } catch (e) { return []; }
}
// /raqib — no board until an opponent joins. Reuse the same cross-chat queue.
function ownedSearch(g, uid) { return g.st === 'wait' && g.seek && [g.w?.uid, g.k?.uid].includes(uid); }
async function openMatchedViews(g,otherChat,otherUid,ci) {
  const first=g.w?.uid===otherUid?g.k:g.w;
  const same=String(g.chat)===String(otherChat);
  viewSlot(g,g.chat,same&&!g.private?null:first?.uid,g.ci);
  if(!same&&otherChat){g.ci2=ci||String(otherChat);viewSlot(g,otherChat,otherUid,g.ci2);}
  syncBoardClock(g);save(true);
  await Promise.all(g.v.filter(v=>!v.mid).map(v=>recoverView(g,v)));
  syncBoardClock(g);save(true);
}
// Commands always explain their status; retry only an explicit Telegram flood limit.
async function sendSeekStatus(chat, text, extra = {}) {
  const payload = { chat_id: chat, text, ...extra };
  let r = await G.tg('sendMessage', payload);
  if (r?.error_code === 429) {
    const delay = Math.max(1, Number(r.parameters?.retry_after) || 2);
    if (delay <= 60) {
      await new Promise(resolve => setTimeout(resolve, delay * 1000 + 250));
      r = await G.tg('sendMessage', payload);
    }
  }
  return r;
}
async function cmdSeek(msg) {
  if (!msg?.chat || !msg.from) return;
  const uid = String(msg.from.id), chat = msg.chat.id;
  if (!loaded) return G.tg('sendMessage', { chat_id: chat, text: 'Baza yuklanmoqda. /raqib ni qayta yozing.' });
  for (const g of games.values()) {
    if (ownedSearch(g, uid)) return sendSeekStatus(chat, '🔍 Raqib qidiruvi allaqachon faol. To‘xtatish: /stop');
    if (g.st === 'play' && [g.w?.uid, g.k?.uid].includes(uid)) {
      return resumePlayerBoard(g,msg);
    }
  }
  const g = nw(), u = { uid, name: nameOf(msg.from) };
  g.chat = chat; g.private = msg.chat.type === 'private'; g.ci = String(chat);
  g.tc = TC.name; g.cmdSeek = true; games.set(g.id, g);
  try { await find(g, u, { command: true, chat_instance: g.ci }); }
  catch (e) {
    console.log('[gboard] /raqib:', e.message);
    if (g.st === 'wait') { seekOff(g); if (!g.v.length) games.delete(g.id); save(true); }
    return sendSeekStatus(chat, 'Qidiruvni ochishda xato yuz berdi. /raqib ni qayta yozing.');
  }
}
async function cmdStop(msg) {
  if (!msg?.chat || !msg.from) return;
  if (!loaded) return G.tg('sendMessage', { chat_id: msg.chat.id, text: 'Baza yuklanmoqda. /stop ni qayta yozing.' });
  const uid = String(msg.from.id); let stopped = 0;
  for (const g of games.values()) {
    if (!ownedSearch(g, uid)) continue;
    seekOff(g); stopped++;
    if (g.cmdSeek && !g.v.length) games.delete(g.id); else draw(g);
  }
  if (stopped) save(true);
  return G.tg('sendMessage', { chat_id: msg.chat.id, text: stopped ? '🛑 Qidiruv to‘xtatildi.' : 'Faol qidiruv yo‘q.' });
}
async function find(g, u, q) {
  const reply = text => q.command ? Promise.resolve() : ans(q, text);
  if (g.seek) return reply('Raqib izlanmoqda…');
  const mine = (g.w && g.w.uid === u.uid) || (g.k && g.k.uid === u.uid);
  if (!mine) { if (!g.w) g.w = u; else if (!g.k) g.k = u; else return reply('Joylar band'); }
  if (g.w && g.k) { g.st = 'play'; g.at = Date.now(); g.tc = TC.name; g.clk = { w: TC.base, k: TC.base }; g.cat = Date.now(); seekOff(g); reply('Boshladik!'); return draw(g); }
  for (const o of games.values()) {   // kutayotgan doska — shu guruhda yoki boshqasida
    if (o.id === g.id || o.st !== 'wait' || !o.seek) continue;
    const free = !o.w ? 'w' : !o.k ? 'k' : null, has = o.w || o.k;
    if (!free || !has || has.uid === u.uid) continue;
    o[free] = u; o.st = 'play'; o.at = Date.now(); o.tc = TC.name; o.clk = { w: TC.base, k: TC.base }; o.cat = 0; seekOff(o);
    if (o.v[0]) o.v[0].uid = has.uid;                      // birinchi guruh — o'sha odamning tomoni
    games.delete(g.id); seekOff(g); dropViews(g);
    reply('Raqib topildi!');
    await openMatchedViews(o, g.chat, u.uid, q.chat_instance || g.ci || '');
    return draw(o);
  }
  // e'lon: o'z guruhiga va bot a'zo bo'lgan boshqa guruhlarga. Kim bossa — o'sha raqib.
  g.seek = seekSeq = Math.max(Date.now(), seekSeq + 1); g.at = Date.now(); reply('Raqib izlanmoqda…'); draw(g); save(true);
  if (g.private && !g.cmdSeek) {
    const seek = g.seek;
    setTimeout(() => {
      if (games.get(g.id) === g && g.st === 'wait' && g.seek === seek) { seekOff(g); draw(g); }
    }, 120000).unref();
    return;
  }
  const lbl = g.cmdSeek ? '🎮 O‘ynash' : (g.w ? '⚫ Qora' : '⚪ Oq') + ' bo‘lib o‘ynash';
  const txt = seekText(u);
  const kbx = { inline_keyboard: [[{ text: lbl, callback_data: 'g:gb:' + g.id + ':jx:' + g.seek }], [{ text: '🛑 Qidirishni to‘xtatish', callback_data: 'g:gb:' + g.id + ':sx:' + g.seek }]] };
  const targets = [String(g.chat)].concat(allGroups().filter(x => x !== String(g.chat))).slice(0, 12);
  const token = g.seek;
  const active = () => games.get(g.id) === g && g.st === 'wait' && g.seek === token;
  g.smids = [];
  setTimeout(() => { if (active()) { seekOff(g); draw(g); } }, 120000).unref();
  for (const chat of targets) {
    if (!active()) break;
    const origin = String(chat) === String(g.chat);
    if (coolLeft(chat) && !(origin && g.cmdSeek)) continue;
    const payload = { parse_mode: 'HTML', reply_markup: kbx, disable_notification: !origin };
    let r;
    if (origin && g.cmdSeek) r = await sendSeekStatus(chat, txt, payload);
    else r = await G.tg('sendMessage', { chat_id: chat, text: txt, ...payload });
    if (r && r.ok) {
      const mid = r.result.message_id;
      if (active()) { g.smids.push({ chat, mid }); save(true); }
      else queueSeekDelete(chat, mid);
    }
  }
  if (g.cmdSeek && active()) {
    if (!g.smids.length) {
      seekOff(g); games.delete(g.id); save(true);
      await sendSeekStatus(g.chat, '⚠️ Qidiruv e’lonini yuborib bo‘lmadi. /raqib ni qayta yozing.');
    } else if (!g.smids.some(v => String(v.chat) === String(g.chat))) {
      await sendSeekStatus(g.chat, '🔍 Qidiruv boshqa guruhlarda faol. To‘xtatish: /stop');
    }
  }
}

// eski xabar bosilsa (server qayta ishga tushgan bo'lsa) — shu xabarda yangi doska ochiladi
function revive(q, id) {
  const m = q.message; if (!m) return ans(q, 'Doska yangilandi — /doska yozing'), null;
  const g = nw(); g.id = String(id || g.id); g.chat = m.chat.id; g.private = m.chat.type === 'private'; g.tc = TC.name; g.mid = m.message_id; g.ci = q.chat_instance || '';
  g.v = [{ chat: g.chat, mid: g.mid, uid: null, ci: g.ci }];
  games.set(g.id, g); save(true);
  return g;
}
// KingKong draw decision: actual side to move, tablebase first, engine second.
// No material-only automatic agreement and no agreement on analysis failure.
async function kingDrawDecision(g, TB, engine) {
  const map = { w: 1, W: 2, b: -1, B: -2 };
  const board = g.b.flat().map(p => map[p] || 0);
  const side = g.turn === RR.WHITE ? 1 : -1;
  const botSide = g.w?.uid === BOT.uid ? 1 : -1;
  const nw = board.filter(p => p > 0).length, nb = board.filter(p => p < 0).length;
  if (nw > 3 || nb > 3 || !nw || !nb) return { accept: false, reason: 'endgame' };
  function exact(result) {
    const botResult = side === botSide || result === 'draw' ? result : result === 'win' ? 'loss' : 'win';
    return { accept: botResult !== 'win', reason: 'tablebase', result: botResult };
  }
  try {
    if (TB.ready() && board.filter(Boolean).length <= TB.max()) {
      const v = TB.value(board, side);
      if (Number.isInteger(v) && v >= 0 && v < 255) return exact(v === 0 ? 'draw' : v < 128 ? 'win' : 'loss');
    }
  } catch (_) {}
  const result = await new Promise(resolve => {
    let done = false;
    const finish = v => { if (done) return; done = true; clearTimeout(timer); resolve(v); };
    const timer = setTimeout(() => finish(null), 4500);
    try { engine.move({ board, side, time: 2, maxTime: 2, wait: 4, book: false, tbAlways: true }, finish); }
    catch (_) { finish(null); }
  });
  if (!result || result.error) return { accept: false, reason: 'unavailable' };
  if (['win', 'loss', 'draw'].includes(result.tb)) return exact(result.tb);
  if (!Number.isFinite(result.ev)) return { accept: false, reason: 'unavailable' };
  const ev = result.ev * (side === botSide ? 1 : -1);
  // Same tolerance as the existing Mini App draw policy. This is an estimate.
  return { accept: ev <= 60, reason: 'engine', ev };
}
async function offerKingDraw(g, q) {
  if (g._drawCheck) return ans(q, 'KingKong vaziyatni tekshirmoqda');
  if ((g.chain || []).length) return ans(q, 'Avval urishni yakunlang');
  const token = {}; g._drawCheck = token;
  const ply = g.n, turn = g.turn;
  let verdict;
  try {
    verdict = await kingDrawDecision(g, require('./tbprobe.js'), require('./kestoai.js'));
  } catch (_) { verdict = { accept: false, reason: 'unavailable' }; }
  finally { if (g._drawCheck === token) g._drawCheck = null; }
  if (games.get(g.id) !== g || g.st !== 'play' || g.n !== ply || g.turn !== turn || (g.chain || []).length) return ans(q, 'Vaziyat o‘zgardi — qayta taklif qiling');
  if (flagged(g)) return ans(q, 'Vaqt tugadi');
  if (verdict.accept) {
    finish(g, '🤝 Durang — KingKong qabul qildi', null); draw(g); return ans(q, '🤝 Durang qabul qilindi');
  }
  if (verdict.reason === 'unavailable') return ans(q, 'Tahlil hozir mavjud emas — qayta urinib ko‘ring');
  if (verdict.reason === 'endgame') return ans(q, 'KingKong 3 ga 3 yoki kamroq donada durangni tekshiradi');
  return ans(q, 'KingKong durangga rozi emas');
}
function openInline(q, tc, col, previous) {
  if (!require('./telegraminlinegames').allowed('board')) return ans(q,require('./telegraminlinegames').MESSAGE),true;
  const imid = q.inline_message_id, u = {uid:String(q.from.id),name:nameOf(q.from)};
  if (!imid) return ans(q,'Inline orqali o‘yin yarating'),true;
  const current = [...games.values()].find(g=>inlineView(g)?.imid===imid);
  if (current && current!==previous) { draw(current); return ans(q,'O‘yin allaqachon yaratilgan'),true; }
  const g = nw(); while(games.has(g.id)) g.id=rid();
  const side = col==='r' ? (Math.random()<0.5?'w':'k') : col==='b'?'k':'w';
  g[side]=u; g.tc=inlineTC(tc).name; g.chat='inline:'+imid; g.mid=1; g.ci=q.chat_instance||g.chat;
  g.v=[{chat:g.chat,mid:1,imid,uid:null,ci:g.ci}];
  if(previous) games.delete(previous.id);
  games.set(g.id,g); save(true); ans(q,'Raqib kutilmoqda'); draw(g); return true;
}
async function onCallback(q, d, uid) {
  ST.cb++;
  if (!loaded) return ans(q, 'Baza yuklanmoqda — qayta bosing'), true;
  if (d[3] === 'ic') return openInline(q,d[4],d[5]);
  const g = games.get(d[2]);
  if (q.inline_message_id && (!g || inlineView(g)?.imid !== q.inline_message_id)) {
    const current=[...games.values()].find(x=>inlineView(x)?.imid===q.inline_message_id);
    if(current) draw(current);
    return ans(q,current?'Doska yangilandi — qayta bosing':'O‘yin eskirgan — yangi inline o‘yin yuboring'),true;
  }
  // TOP close is independent of game lifetime; never revive a board from a panel.
  if (d[3] === 'ok') {
    if (String(uid) !== d[2]) return ans(q, 'TOPni ochgan odam yopadi'), true;
    const m = q.message; if (!m) return ans(q, ''), true;
    const key = String(m.chat.id) + ':' + uid, lock = key + ':' + m.message_id;
    if (closingPanels.has(lock)) return ans(q, ''), true;
    closingPanels.add(lock); ans(q, '');
    try {
      const r = await G.tg('deleteMessage', { chat_id: m.chat.id, message_id: m.message_id });
      if (r && (r.ok || /message to delete not found/i.test(r.description || ''))) { if (topPanels.get(key)?.mid === m.message_id) topPanels.delete(key); }
    } finally { closingPanels.delete(lock); }
    return true;
  }
  // TOP does not require a live board; all chats use the same shared panel.
  if (d[3] === 'top') {
    const chat = q.message && q.message.chat && q.message.chat.id;
    if (!chat) return ans(q, 'TOP botda ochiladi'), true;
    ans(q, '');
    await require('./grp.js').showTop(chat, uid);
    return true;
  }
  if (d[3] === 'ri') return ans(q, 'Reyting: umumiy TOP 50 uchun hisoblanadi'), true;
  if (d[3] === 'sx' || d[3] === 'stop' || d[3] === 'jx') {
    const msg = q.message, ad = d[3] !== 'stop';
    const matching = g && g.st === 'wait' && g.seek && (d[4] ? String(g.seek) === d[4] :
      (ad && msg && (g.smids || []).some(v => String(v.chat) === String(msg.chat.id) && v.mid === msg.message_id)));
    if (!matching) {
      // Eski e'lon bosilsa, yangi qidiruvga yoki o'yinga ulanmasin.
      if (ad && msg) queueSeekDelete(msg.chat.id, msg.message_id);
      return ans(q, 'Qidiruv yakunlangan'), true;
    }
    if (d[3] !== 'jx') {
      if (![g.w?.uid, g.k?.uid].includes(String(uid))) return ans(q, 'Qidiruvni boshlagan odam to‘xtatadi'), true;
      seekOff(g); ans(q, 'Qidiruv to‘xtatildi'); draw(g); return true;
    }
  }
  try {
    LOG.push(new Date().toTimeString().slice(0, 8) + ' ' + (d[3] || '?') + ' ' + (g ? g.st : 'DOSKA-YO‘Q')
      + ' | …' + t4(uid) + (g && g.st === 'play' ? ' | navbat ' + (g.turn === RR.WHITE ? 'oq …' + t4(g.w && g.w.uid) : 'qora …' + t4(g.k && g.k.uid)) : ''));
    if (LOG.length > 12) LOG.shift();
  } catch (e) {}
  if (!g) {   // noma'lum doska: shu xabarda yangi doska ochiladi va bosilgan amal bajariladi
    const msg = q.message;
    const current = msg && [...games.values()].find(x => (x.v || []).some(v => String(v.chat) === String(msg.chat.id) && v.mid === msg.message_id));
    if (current) { draw(current); return ans(q, 'Doska yangilandi — yana bosing'), true; }
    const ng = revive(q, d[2]);
    if (!ng) return true;
    if (/^(jw|jb|jx|bot|find|top|\d\d)$/.test(d[3] || '')) return onCallback(q, d, uid);
    draw(ng); return ans(q, 'Yangi doska — joy oling'), true;
  }
  const a = d[3] || '', u = { uid: String(uid), name: nameOf(q.from) };
  if (!g.ci) g.ci = q.chat_instance || '';
  if (a === 'clock') return ans(q, g.st==='play' ? 'Navbat: '+(g.turn===RR.WHITE?'⚪ ':'⚫ ')+(turnSeat(g)?.name||'') : 'O‘yin tugagan'),true;
  if (a === 'n') return ans(q, 'Oq katak — bu yerda o‘ynalmaydi'), true;   // bo'sh bosish ham javob bersin

  if (g.st === 'wait') {
    if (inlineView(g)) {
      const owner=g.w||g.k;
      if(a==='x') {
        if(owner?.uid!==u.uid) return ans(q,'Faqat o‘yin yaratuvchisi'),true;
        finish(g,'Bekor qilindi',undefined); ans(q,'Bekor qilindi'); draw(g); return true;
      }
      if(a!=='ij') return ans(q,'Qo‘shilish tugmasini bosing'),true;
      if(!require('./telegraminlinegames').allowed('board')) return ans(q,require('./telegraminlinegames').MESSAGE),true;
      if(owner?.uid===u.uid) return ans(q,'O‘zingizga raqib bo‘la olmaysiz'),true;
      if(!owner || (g.w&&g.k)) return ans(q,'Joylar band'),true;
      g[g.w?'k':'w']=u; const tc=inlineTC(g.tc);
      g.st='play'; g.at=Date.now(); g.clk={w:tc.base,k:tc.base};g.cat=0; freezeRatings(g);
      save(true); ans(q,'Boshladik!'); draw(g); syncBoardClock(g); return true;
    }
    if (a === 'find') return find(g, u, q), true;
    if (a === 'x') { if (g.w && g.w.uid !== u.uid && g.k) return ans(q, 'Boshqa o‘yinchi joy olgan'), true; games.delete(g.id); seekOff(g); dropViews(g); return ans(q, 'Bekor qilindi'), true; }
    if (a === 'bot') {
      if (g.k && g.k.uid === u.uid && !g.w) g.w = BOT;
      else if ((!g.w || g.w.uid === u.uid) && !g.k) { g.w = u; g.k = BOT; }
      else return ans(q, 'Joylar band'), true;
      if (g.private && g.v[0]) g.v[0].uid = u.uid;
      seekOff(g); g.st = 'play'; g.at = Date.now(); g.tc = TC.name; g.clk = { w: TC.base, k: TC.base }; g.cat = Date.now(); save(true); ans(q, 'KingKong bilan o‘ynaysiz'); draw(g); scheduleBot(g); return true;
    }
    if (a === 'jx') {   // e'londan kirish — har qanday guruhdan
      if ((g.w && g.w.uid === u.uid) || (g.k && g.k.uid === u.uid)) return ans(q, 'Siz allaqachon shu o‘yindasiz'), true;
      const free = !g.w ? 'w' : !g.k ? 'k' : null;
      if (!free) return ans(q, 'Joylar band — kech qoldingiz'), true;
      g[free] = u; g.st = 'play'; g.at = Date.now();
      g.tc = TC.name; g.clk = { w: TC.base, k: TC.base }; g.cat = 0;
      if (g.v[0] && !g.v[0].uid) g.v[0].uid = (free === 'w' ? g.k : g.w).uid;   // birinchi guruh — izlagan odamniki
      const ch = q.message && q.message.chat && q.message.chat.id;
      seekOff(g);
      ans(q, 'Boshladik!');
      await openMatchedViews(g, ch, u.uid, q.chat_instance || '');
      draw(g); return true;
    }
    if (a === 'jw' || a === 'jb') {
      const mine = a === 'jw' ? 'w' : 'k', other = a === 'jw' ? 'k' : 'w';
      if (g[mine] && g[mine].uid === u.uid) return ans(q, 'Siz allaqachon shu tomondasiz'), true;
      if (g[mine]) return ans(q, 'Bu tomon band'), true;
      if (g[other] && g[other].uid === u.uid) return ans(q, 'Siz boshqa tomondasiz'), true;
      g[mine] = u;
      if (g.private && g.v[0]) g.v[0].uid = u.uid;
      if (g.w && g.k) { g.st = 'play'; g.at = Date.now(); g.tc = TC.name; g.clk = { w: TC.base, k: TC.base }; g.cat = Date.now(); seekOff(g); } save(true);
      ans(q, g.st === 'play' ? 'Boshladik!' : 'Joy oldingiz — raqib kutilmoqda'); draw(g); return true;
    }
    // donani bosish ham joy olish: oq donani bossangiz oq, qora donani bossangiz qora bo'lasiz
    if (/^\d\d$/.test(a)) {
      const p = g.b[+a[0]][+a[1]];
      if (!p) return ans(q, 'Bo‘sh katak — dona bosing yoki tugmadan joy oling'), true;
      return onCallback(q, [d[0], d[1], d[2], (p === 'w' || p === 'W') ? 'jw' : 'jb'], uid);
    }
    return ans(q, 'Avval joy oling'), true;
  }
  if (g.st === 'over') {
    if (a === 're') {
      if(inlineView(g)&&!require('./telegraminlinegames').allowed('board'))return ans(q,require('./telegraminlinegames').MESSAGE),true;
      if (!g.w || !g.k || ![g.w.uid, g.k.uid].includes(u.uid)) return ans(q, 'Revansh — faqat o‘yinchilar'), true;
      const bot = [g.w.uid, g.k.uid].includes(BOT.uid);
      g.rematch = [...new Set([...(g.rematch || []), u.uid])];
      if (!bot && g.rematch.length < 2) { ans(q, 'Revansh taklif qilindi'); draw(g); return true; }
      const tc = inlineView(g) ? inlineTC(g.tc) : TC;
      const next = nw(); next.w = g.k; next.k = g.w; next.st = 'play'; next.tc = tc.name; next.clk = { w: tc.base, k: tc.base }; next.cat = Date.now();
      next.chat = g.chat; next.private = g.private; next.mid = g.mid; next.ci = g.ci; next.ci2 = g.ci2; next.v = g.v;
      if(inlineView(next)) freezeRatings(next);
      games.delete(g.id); games.set(next.id, next);
      save(true); ans(q, 'Revansh boshlandi!'); draw(next); scheduleBot(next); return true;
    }
    if (a === 'new' && inlineView(g)) return openInline(q,g.tc,'w',g);
    if (a === 'new') { const n2 = nw(); n2.chat = (q.message && q.message.chat.id) || g.chat; n2.private = q.message && q.message.chat.type === 'private'; n2.tc = TC.name; n2.ci = q.chat_instance || g.ci; games.set(n2.id, n2); const v2 = await addView(n2, n2.chat, n2.private ? u.uid : null, n2.ci); if (v2 && v2.mid) { n2.mid = v2.mid; save(true); } else games.delete(n2.id); return ans(q, ''), true; }
    return ans(q, 'O‘yin tugagan'), true;
  }

  // o'yin ketyapti
  if (missingViews(g)) { repairMissing(g); return ans(q, 'Doska tiklanmoqda · vaqt to‘xtatilgan'), true; }
  if (flagged(g)) return ans(q, 'Vaqt tugadi'), true;
  const me = turnSeat(g), mine = (g.w && g.w.uid === u.uid) || (g.k && g.k.uid === u.uid);
  if (a === 'gv') {
    if (!mine) return ans(q, 'Faqat o‘yinchilar'), true;
    const win = (g.w && g.w.uid === u.uid) ? 'black' : 'white', s = win === 'white' ? g.w : g.k;
    finish(g, '🏳 Taslim · G‘olib: <b>' + esc(s ? s.name : '') + '</b> 🏆', win); ans(q, ''); draw(g); return true;
  }
  if (a === 'dr') {
    if (!mine) return ans(q, 'Faqat o‘yinchilar'), true;
    if ([g.w?.uid, g.k?.uid].includes(BOT.uid)) { await offerKingDraw(g, q); return true; }
    g.dr = g.dr || {}; g.dr[u.uid] = 1;
    if (Object.keys(g.dr).length >= 2) { finish(g, '🤝 Durang', null); ans(q, ''); draw(g); return true; }
    return ans(q, 'Durang taklif qilindi — raqib tasdiqlasin'), true;
  }
  if (!/^\d\d$/.test(a)) return ans(q, ''), true;
  if (!me || me.uid !== u.uid) { note(g, u, a, mine ? 'NAVBAT-RAQIBDA' : 'O‘YINCHI-EMAS'); return ans(q, mine ? 'Navbat raqibda' : 'Siz bu o‘yinda emassiz'), true; }
  const viewChat = q.message && q.message.chat ? q.message.chat.id : g.chat;
  const shown = q.inline_message_id ? boardViewState(g.chat,g.mid) : q.message && q.message.message_id && boardViewState(viewChat, q.message.message_id);
  if (coolLeft(viewChat) || (shown && shown.sentGame === g.id && shown.sentPly !== undefined && shown.sentPly !== g.n)) return ans(q, 'Doska yangilanmoqda'), true;
  const r = +a[0], c = +a[1], mv = moves(g);

  if (r > 7 || c > 7) return ans(q, 'Noto‘g‘ri katak'), true;
  if (g.sel) {
    const chain = g.chain || [];
    const next = selectedMoves(g, mv).filter(m => eq(pathOf(m)[chain.length], [r, c]));
    if (next.length) {
      g.chain = chain.concat([[r, c]]);
      const done = next.find(m => pathOf(m).length === g.chain.length);
      if (done) {
        const nt = sq(g.sel[0], g.sel[1]) + ((done.captures || []).length ? ':' : '–') + sq(r, c);
        apply(g, done); ans(q, nt); if (!g._bw) draw(g); return true;
      }
      g.at = Date.now();
      ans(q, 'Urishni davom ettiring'); draw(g); return true;
    }
    if (chain.length) return ans(q, 'Urishni davom ettiring — keyingi katakni bosing'), true;
    if (eq(g.sel, [r, c])) { g.sel = null; g.chain = []; ans(q, 'Bekor qilindi'); return true; }
  }
  const own = mv.filter(x => eq(x.from, [r, c]));
  if (own.length) {
    // Even a single legal move requires the destination tap.
    g.sel = [r, c]; g.chain = [];
    ans(q, sq(r, c) + ' → ' + [...new Set(own.map(x => { const p = pathOf(x)[0]; return sq(p[0], p[1]); }))].join(', '));
    return true;
  }
  const must = mv.filter(x => (x.captures || []).length);
  note(g, u, sq(r, c), must.length ? 'URISH-MAJBURIY' : 'YURA-OLMAYDI');
  const cd = coolLeft(viewChat);
  const hint = must.length
    ? 'Urish majburiy: ' + [...new Set(must.map(x => sq(x.from[0], x.from[1])))].join(', ')
    : 'Bu dona yura olmaydi';
  ans(q, cd ? 'Doska yangilanmoqda' : hint);
  // Noto‘g‘ri katak uchun yangi doska tahriri yuborilmaydi.
  return true;
}
// /doska — command is queued once while database loads.
async function cmd(msg) {
  if (!msg || !msg.chat) return;
  const key = String(msg.chat.id), priv = msg.chat.type === 'private';
  if (!loaded) {
    if (pendingBoards.has(key)) return;
    pendingBoards.set(key, msg);
    return G.tg('sendMessage', { chat_id: msg.chat.id, text: '⏳ Baza yuklanmoqda. Doska avtomatik ochiladi.' });
  }
  if (openingBoards.has(key)) return;
  openingBoards.add(key);
  try {
    const uid=String(msg.from?.id||'');
    const active=[...games.values()].find(o=>o.st==='play' && [o.w?.uid,o.k?.uid].includes(uid));
    if(active)return await resumePlayerBoard(active,msg);
    for (const [id, o] of games) {
      const ownChat = String(o.chat) === key;
      const hasView = (o.v || []).some(v => String(v.chat) === key);
      if (priv && (ownChat || hasView) && o.st === 'play') {
        const v = (o.v || []).find(v => String(v.chat) === key && v.mid);
        if (v) push(o, v);
        return G.tg('sendMessage', { chat_id: msg.chat.id, text: 'Sizda davom etayotgan doska bor. O‘yinni davom ettiring.' });
      }
      if (!ownChat) continue;
      if (o.cmdSeek && o.seek) continue;
      if (o.st === 'play' && o.w && o.k) continue;
      games.delete(id); seekOff(o); dropViews(o);
    }
    const g = nw(); g.chat = msg.chat.id; g.private = priv; g.tc = TC.name; games.set(g.id, g);
    const v = await addView(g, g.chat, priv && msg.from ? String(msg.from.id) : null, '');
    if (v && v.mid) { g.mid = v.mid; save(true); } else games.delete(g.id);
  } finally { openingBoards.delete(key); }
}
setInterval(() => { const t = Date.now(); let n = 0; for (const [id, g] of games) { const lim = g.st === 'wait' ? 10 * 60e3 : IDLE; if (t - g.at > lim) { games.delete(id); if (g.seek) seekOff(g); n++; } } if (n) save(true); }, 5 * 60e3).unref();

// 📈 /doskastat — haqiqiy o'lchov: yangilanish vaqti, kechikish, 429 soni
function stat() {
  const a = ST.n ? Math.round(ST.ms / ST.n) : 0;
  return '📈 Doska o‘lchovi\n'
    + 'Yangilanish: ' + ST.n + ' ta\n'
    + 'O‘rtacha: ' + a + ' ms · eng uzun: ' + ST.max + ' ms\n'
    + 'Navbatda kutgan: ' + ST.wait + ' ta\n'
    + 'Telegram cheklovi (429): ' + ST.e429 + ' ta\n'
    + 'Matn: ' + (ST.full || 0) + ' · Tugmalar: ' + (ST.markup || 0) + ' · Takrorlar tashlandi: ' + (ST.skipped || 0) + '\n'
    + 'Motor o‘rtacha: ' + (ST.en ? Math.round(ST.enms / ST.en) : 0) + ' ms (' + (ST.en || 0) + ' yurish)\n'
    + 'Motor zaxira yurishlari: ' + (ST.enfail || 0) + '\n'
    + 'Kelgan bosish: ' + ST.cb + '\n'
    + 'Asosiy oqim bandligi: o‘rt ' + (ST.elN ? Math.round(ST.el / ST.elN) : 0) + ' ms · eng uzun: ' + ST.elMax + ' ms\n'
    + 'Navbat kechikishi: ' + (ST.lagN ? Math.round(ST.lag / ST.lagN) : 0) + ' ms · eng uzun: ' + ST.lagMax + ' ms\n'
    + (() => { const L = global.__botLoop; if (!L) return ''; 
        return 'Halqa: ' + L.polls + ' so‘rov · bo‘sh oraliq o‘rt ' + (L.polls ? Math.round(L.gapSum / L.polls) : 0) + ' ms, eng uzun ' + L.gapMax + ' ms\n'
             + 'Yangilanish ishlovi: o‘rt ' + (L.hN ? Math.round(L.hSum / L.hN) : 0) + ' ms, eng uzun ' + L.hMax + ' ms · eng katta to‘p ' + L.batchMax + '\n'
             + 'Polling xatolari: ' + (L.errors || 0) + ' · 409: ' + (L.conflicts || 0) + ' · timeout: ' + (L.timeouts || 0) + ' · oxirgi: ' + (L.lastError || 'yo‘q') + '\n'
             + 'Callback ishlovi: o‘rt ' + (L.callbackN ? Math.round(L.callbackSum / L.callbackN) : 0) + ' ms · eng uzun ' + (L.callbackMax || 0) + ' ms\n'; })()
    + (() => { try { return require('./botlock.js').stat() + '\n'; } catch (e) { return ''; } })()
    + 'Soat yangilanishi: ' + (ST.clockRefresh||0) + ' · tiklangan: ' + (ST.recovered||0) + ' · tiklash xatosi: ' + (ST.repairFail||0) + '\n'
    + 'Faol doska: ' + games.size
    + (LOG.length ? '\n\nOxirgi bosishlar:\n' + LOG.join('\n') : '');
}
module.exports = { cmd, cmdSeek, cmdStop, onCallback, games, stat, inlineResult };
