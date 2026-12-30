'use strict';
// ugroom.js — 🏁 Ugolki: do'st bilan onlayn o'yin (WebSocket, "ug..." xabarlari). Qoidalar ugcore.js da, har yurish serverda tekshiriladi.
const crypto = require('crypto');
const { verifyInitData } = require('./auth');
const U = require('./ugcore.js');
const TCS = { '0': [0, 0], '3+2': [180, 2], '5+3': [300, 3], '10+5': [600, 5], '10+0': [600, 0] };
const PICK = ['3+2', '5+3', '10+0'];   // ⏱ o'yin boshlanguncha stolga birinchi kirgan tanlaydi
// raqib hali kirmagan (yoki ilovada emas) va o'yin boshlanmagan — shu o'yinchi vaqtni o'zgartira oladi
function cfgOk(r, pi) { const P = r.p[pi], O = r.p[1 - pi]; return r.status === 'wait' && !r.onEnd && !!P && !!P.ws && !(O && O.ws); }
const rooms = new Map();     // code -> xona
const byConn = new Map();    // conn id -> code
function code() { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.randomBytes(6); let s = ''; for (let i = 0; i < 6; i++) s += a[b[i] % a.length]; return s; }
function send(ws, o) { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) {} }
function who(m) {
  const t = verifyInitData(String(m.init || ''), process.env.BOT_TOKEN);
  return t ? { uid: String(t.id), name: String(t.first_name || t.username || 'O‘yinchi').slice(0, 20) } : null;
}
function clocks(r) {   // qolgan vaqt (ms), yurayotgan tomonning soati hozirgacha hisoblanadi
  if (!r.tc || !r.S) return null;
  const c = r.clk.slice(); if (r.status === 'play' && r.runAt && !r.hold) c[r.S.turn - 1] -= Date.now() - r.runAt;
  return c.map(x => Math.max(0, Math.round(x)));
}
// 👁 tomoshabinlar ro'yxati: bir odam bir marta, o'yinchilarning o'zi kirmaydi
function specs(r) {
  if (!r.wname) return [];
  const seen = new Set(r.p.map(x => x.uid)), out = [];
  for (const w of r.wname.values()) { if (seen.has(w.uid)) continue; seen.add(w.uid); out.push({ n: w.name, u: /^\d+$/.test(w.uid) ? w.uid : '' }); if (out.length >= 12) break; }
  return out;
}
function view(r, uid) {
  const S = r.S;
  return {
    type: 'ugState', code: r.code, tc: r.tcK, status: r.status,
    b: S ? S.b.join('') : '', turn: S ? S.turn : 1, ply: S ? S.ply : 0, last: S ? S.last : null, pend: S ? S.pend : false,
    res: S && S.over ? S.res : null, why: S ? S.why : '',
    players: r.p.map(x => ({ name: x.name, side: x.side || 0, on: !!x.ws, j: !!x.j })),
    me: (r.p.find(x => x.uid === uid) || {}).side || 0, mi: r.p.findIndex(x => x.uid === uid), inl: !!r.inline,
    cfg: cfgOk(r, r.p.findIndex(x => x.uid === uid)), tcs: PICK,   // ⏱ vaqtni tanlash mumkinmi
    clk: clocks(r), draw: r.draw || 0, chat: r.chat || [], tour: !!r.onEnd, again: r.again ? Object.keys(r.again).map(Number) : [],
    rt: r.rt ? MG().rtView(r.rt, uid) : null,   // ⭐ mini o'yin reytingi o'zgarishi (mgplay.js)
    specs: specs(r),   // 👁 tomoshabinlar (shashkadagidek tepada ko'rinadi)
    adm: isAdm(uid)   // 🗑 admin chat xabarini o'chira oladi
  };
}
function isAdm(uid) { try { return !!uid && require('./mod.js').isAdmin(uid); } catch (e) { return false; } }
function push(r) { r.p.forEach(x => send(x.ws, view(r, x.uid))); if (r.watch) for (const [id, ws] of r.watch) send(ws, view(r, ((r.wname && r.wname.get(id)) || {}).uid || '')); }
function arenaFirst(r) {
  clearTimeout(r.firstT);
  if (!r.arena || r.status !== 'play' || r.S.ply >= 2) return;
  const turn = r.S.turn, ply = r.S.ply;
  r.firstDeadline = Date.now() + 15000;
  r.firstT = setTimeout(() => {
    if (r.status !== 'play' || r.S.ply !== ply) return;
    const on = r.p.map(p => !!p.ws);
    end(r, !on[0] && !on[1] ? 0 : !on[0] ? 2 : !on[1] ? 1 : turn === 1 ? 2 : 1, 'noshow');
  }, 15000);
  if (r.firstT.unref) r.firstT.unref();
}
function arm(r) {
  clearTimeout(r.tmr); if (!r.tc || r.status !== 'play' || r.hold) return;
  const s = r.S.turn, left = r.clk[s - 1];
  r.tmr = setTimeout(() => { if (r.status === 'play' && r.S.turn === s) { r.clk[s - 1] = 0; end(r, s === 1 ? 2 : 1, 'time'); } }, Math.max(0, left) + 250);
}
function archiveEnd(r,res,why){
  if(r.archiveDone||!r.S||!Array.isArray(r.S.archiveMoves)||!r.S.ply||r.S.archiveMoves.length!==r.S.ply||why==='noshow')return;
  const w=r.p.find(x=>x.side===1),b=r.p.find(x=>x.side===2);if(!w||!b||!w.uid||!b.uid)return;
  try{
    const A=require('./gamearchive');
    const g={kind:'ug',id:'ug-'+r.code+'-'+(r.games||1),at:Date.now(),w:w.name,b:b.name,wu:w.uid,bu:b.uid,win:res===1?'white':res===2?'black':'draw',why,tc:r.tcK,f:'white',m:r.S.archiveMoves,preview:r.S.b.join('')};
    r.archiveDone=A.record(g);
    if(r.archiveDone){const e=A.entryOf(g);r.archiveKey=e?e.key:'';}
    if(!r.archiveDone)console.error('[ugolki archive] record failed',r.code);
  }catch(e){console.error('[ugolki archive]',e.message);}
}
function end(r, res, why) {
  clearTimeout(r.tmr); clearTimeout(r.nsT); clearTimeout(r.firstT); r.status = 'over';
  if (r.onEnd && !r.reported) { r.reported = 1; try { r.onEnd(res, { why, plies: r.S ? r.S.ply : 0, noshow: why === 'noshow', noshowBoth: why === 'noshow' && !r.p.some(p => p.ws) }); } catch (e) { console.log('[' + 'mix]', e.message); } }
  if (r.S && !r.S.over) { r.S.over = true; r.S.res = res; r.S.why = why; }
  archiveEnd(r,res,why);
  if (!r.arena) rateEnd(r, res, why);
  if (r.grp && !r.onEnd) { try { MG().ugResult(r, res, why); } catch (e) { console.log('[ugolki guruh]', e.message); } }   // 🏁 guruh kartasi → natija
  r.at = Date.now(); r.draw = 0; push(r);
  if (r.inline) { card(r); forget(r.code); }
}
function MG() { return require('./mgplay.js'); }
function rateEnd(r, res, why) {   // ⭐ o'yin tugadi — mini o'yin reytingi (1-tomon a, 2-tomon b)
  try { const a = r.p.find(x => x.side === 1), b = r.p.find(x => x.side === 2); r.rt = a && b ? MG().rated('ug', a.uid, b.uid, res, { why, plies: r.S ? r.S.ply : 0 }) : null; } catch (e) { r.rt = null; }
}
function begin(r) {
  if (r.fixed) { r.p[0].side = 1; r.p[1].side = 2; r.fixed = false; r.games = 1; } else {
  const flip = crypto.randomInt(2) === 1;   // ranglar tasodifiy (keyingi o'yinlarda almashadi)
  if (r.games) { r.p.forEach(x => { x.side = x.side === 1 ? 2 : 1; }); } else { r.p[0].side = flip ? 2 : 1; r.p[1].side = flip ? 1 : 2; }
  r.games = (r.games || 0) + 1; }
  r.rt = null;
  r.S = U.start(); r.S.archiveMoves=[]; r.archiveDone=false; r.archiveKey=''; r.startAt = Date.now(); r.status = 'play'; r.draw = 0; r.again = null;
  r.clk = [r.tc * 1000, r.tc * 1000]; r.runAt = Date.now(); r.at = Date.now();
  clearTimeout(r.stmr); r.pinged = 0;
  arm(r); if (r.inline) card(r);
}
function handle(c, m) {
  if (!m || typeof m.type !== 'string' || !m.type.startsWith('ug')) return false;
  if (m.type === 'ugCreate') {
    const u = who(m); if (!u) return send(c.ws, { type: 'ugErr', msg: 'O‘yinni Telegram ichida oching' }), true;
    const tcK = TCS[m.tc] ? String(m.tc) : '0';
    let k = code(); while (rooms.has(k)) k = code();
    const r = { code: k, tcK, tc: TCS[tcK][0], inc: TCS[tcK][1], p: [{ uid: u.uid, name: u.name, ws: c.ws, cid: c.id, offAt: 0 }], status: 'wait', at: Date.now(), S: null };
    rooms.set(k, r); byConn.set(c.id, k); push(r);
    return true;
  }
  let r = rooms.get(String(m.code || '').toUpperCase());
  if (!r && m.type === 'ugJoin') {
    let st = null; try { st = require('./store.js'); } catch (e) {}
    if (st && st.isReady && !st.isReady()) return send(c.ws, { type: 'ugErr', msg: 'Server yangilanmoqda — o‘yin bir necha soniyada qaytadi', retry: 1 }), true;   // baza yuklanguncha kutadi
    const k0 = String(m.code || '').toUpperCase();
    const pl = st && st.db && st.db.ugLive && st.db.ugLive[k0]; if (pl && (pl.pr || pl.pw) && Date.now() - (pl.at || 0) < 30 * 60e3) return send(c.ws, { type: 'ugErr', msg: 'Server yangilanmoqda — o‘yin bir necha soniyada qaytadi', retry: 1 }), true;   // juftlik turniri doskasini pairtour.js tiklaydi
    r = restoreLive(k0) || revive(k0);   // 🔄 yangilanishdan oldingi o'yin, yoki 📣 guruh kartasi (server qayta yongan bo'lsa ham)
  }
  if (!r) return send(c.ws, { type: 'ugErr', msg: 'O‘yin topilmadi yoki tugagan' }), true;
  if (r.inline && r.status === 'wait' && m.type === 'ugJoin' && !require('./telegraminlinegames').allowed('ug')) return send(c.ws,{type:'ugErr',msg:require('./telegraminlinegames').MESSAGE}),true;
  if (m.type === 'ugJoin') {
    const u = who(m); if (!u) return send(c.ws, { type: 'ugErr', msg: 'O‘yinni Telegram ichida oching' }), true;
    let p = r.p.find(x => x.uid === u.uid);
    if (!p) {
      if (r.p.length >= 2) { r.watch = r.watch || new Map(); r.wname = r.wname || new Map(); if (r.watch.size < 100) { r.watch.set(c.id, c.ws); r.wname.set(c.id, u); byConn.set(c.id, r.code); push(r); } else send(c.ws, view(r, '')); return true; }   // 👁 tomosha (hamma tomoshabin sonini ko'radi)
      p = { uid: u.uid, name: u.name }; r.p.push(p);
    }
    if (p.ws && p.ws !== c.ws && p.cid !== c.id) { send(p.ws, { type: 'ugErr', msg: 'O‘yin boshqa oynada ochildi' }); byConn.delete(p.cid); }   // eski oyna jim qolib, eskirgan doskani ko‘rsatmasin
    p.ws = c.ws; p.cid = c.id; p.offAt = 0; p.j = true; byConn.set(c.id, r.code);
    if (r.hold) { r.hold = false; r.runAt = Date.now(); arm(r); }   // server yangilangach soat birinchi qaytgan o'yinchi bilan yuradi
    if (r.status === 'play' && r.S && r.S.ply === 0 && r.p.length === 2 && r.p.every(x => x.ws)) { r.runAt = Date.now(); r.at = Date.now(); arm(r); }   // soat ikkala o‘yinchi kirgandan keyin boshlanadi (xona oldindan ochilgan bo‘lsa)
    if (r.p.length === 2 && r.status === 'wait' && (!(r.onEnd || r.inline) || r.p.every(x => x.ws))) begin(r);   // turnir / guruh kartasi — ikkalasi ham kirganda
    else if (r.inline && r.status === 'wait' && r.p.length === 2 && !r.p[0].ws) { pingHost(r); card(r); }
    else if (r.inline && r.status === 'wait' && r.p.length === 2 && r.p[0].ws && !r.p[1].ws) pingFriend(r);   // do'st chiqib ketgan — unga xabar
    if (r.arena && r.p.every(x => x.ws) && !r.firstDeadline && r.S && r.S.ply < 2) arenaFirst(r);
    push(r);
    return true;
  }
  const me = r.p.find(x => x.cid === c.id); if (!me) return true;
  if (m.type === 'ugChat') {   // 💬 chat (faqat o'yinchilar), sokinish filtri — mod.js
    const now = Date.now(); if (me.lastChat && now - me.lastChat < 400) return true;
    let t = String(m.text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120); if (!t) return true;
    try { const M = require('./mod.js'); if (M.isMuted(me.uid)) return true; t = M.censor(t); } catch (e) {}
    me.lastChat = now; r.chat = r.chat || []; r.chatN = (r.chatN || 0) + 1; r.chat.push({ i: r.chatN, name: me.name, text: t }); if (r.chat.length > 30) r.chat.shift();
    push(r); return true;
  }
  if (m.type === 'ugChatDel') {   // 🗑 faqat admin: chat xabarini hammada o'chiradi
    const u = who(m); if (!u || !isAdm(u.uid)) return true;
    const n = (r.chat || []).length; r.chat = (r.chat || []).filter(x => x.i !== Number(m.i));
    if (r.chat.length !== n) push(r);
    return true;
  }
  if (m.type === 'ugCfg') {   // ⏱ stolga birinchi kirgan: 3+2 · 5+3 · 10+0
    const k = String(m.tc || '');
    if (cfgOk(r, r.p.indexOf(me)) && PICK.includes(k)) { r.tcK = k; r.tc = TCS[k][0]; r.inc = TCS[k][1]; if (r.inline) { remember(r.code, { tc: k }); card(r); } push(r); }
    return true;
  }
  const S = r.S;
  if (m.type === 'ugMove') {
    if (r.status !== 'play' || S.turn !== me.side) { send(c.ws, view(r, me.uid)); return true; }   // rad etilgan yurish: mijoz doskasi qotib qolmasin
    const now = Date.now();
    const remaining = r.tc ? r.clk[me.side - 1] - (now - r.runAt) : 0;
    if (r.tc && remaining <= 0) { r.clk[me.side - 1] = 0; end(r, me.side === 1 ? 2 : 1, 'time'); return true; }
    if (!U.play(S, +m.from, +m.to)) { send(c.ws, view(r, me.uid)); return true; }
    if(S.ply===1&&!Array.isArray(S.archiveMoves))S.archiveMoves=[];
    if(Array.isArray(S.archiveMoves)&&S.last)S.archiveMoves.push(S.last.slice());
    if (r.tc) { r.clk[me.side - 1] = remaining + r.inc * 1000; r.runAt = now; }
    r.draw = 0; r.at = now;
    if (S.over) { end(r, S.res, S.why); return true; }
    arenaFirst(r); arm(r); push(r);
    return true;
  }
  if (m.type === 'ugResign') { if (r.status === 'play') end(r, me.side === 1 ? 2 : 1, 'resign'); return true; }
  if (m.type === 'ugDraw') {   // durang taklifi: ikkinchi tomon ham bossa — durang
    if (r.status !== 'play' || S.ply < 2) return true;
    if (r.draw && r.draw !== me.side) { end(r, 0, 'agree'); return true; }
    r.draw = me.side; push(r); return true;
  }
  if (m.type === 'ugAgain') {
    if (r.onEnd) return true;   // turnir o'yini — revansh yo'q   // 🔁 revansh — ikkalasi ham bosganda
    if (r.status !== 'over' || r.p.length !== 2) return true;
    r.again = r.again || {}; r.again[me.side] = 1;
    if (r.again[1] && r.again[2]) begin(r);
    push(r); return true;
  }
  if (m.type === 'ugLeave') {
    byConn.delete(c.id); me.ws = null; me.offAt = Date.now();
    if (r.status === 'wait' && r.inline) { if (me === r.p[1]) { r.p.pop(); clearTimeout(r.stmr); r.pinged = 0; card(r); } push(r); return true; }   // guruh kartasi: raqib chiqdi — o'rin bo'sh
    if (r.status === 'wait') { if (r.onEnd) { push(r); return true; } clearTimeout(r.tmr); rooms.delete(r.code); return true; }
    if (r.status === 'play') end(r, me.side === 1 ? 2 : 1, 'left'); else push(r);
    return true;
  }
  return true;
}
function onClose(c) {
  const k = byConn.get(c.id); if (!k) return; byConn.delete(c.id);
  const r = rooms.get(k); if (!r) return;
  if (r.watch) r.watch.delete(c.id);
  if (r.wname) r.wname.delete(c.id);
  const p = r.p.find(x => x.cid === c.id); if (p) { p.ws = null; p.offAt = Date.now(); }
  push(r);
}
// uzilganlar (60 s) va eski xonalar
setInterval(() => {
  const now = Date.now();
  for (const [k, r] of rooms) {
    if (r.status === 'play') { const off = r.p.find(x => !x.ws && x.offAt && now - x.offAt > (r.arena ? 30e3 : 60e3)); if (off && r.hold) end(r, 0, 'noshow'); else if (off) end(r, off.side === 1 ? 2 : 1, 'left'); }
    if (r.status === 'play' && !r.onEnd && !r.p.some(x => x.ws || x.offAt) && now - r.at > 90e3) end(r, 0, 'noshow');   // hech kim kirmagan eskirgan xona hech kimni band qilib turmasin
    if (r.inline && r.status === 'wait' && r.p.length === 2 && !r.p[1].ws && r.p[1].offAt && now - r.p[1].offAt > 180e3) { r.p.pop(); clearTimeout(r.stmr); r.pinged = 0; card(r); push(r); }
    const on = r.p.some(x => x.ws);
    if ((!on && now - r.at > 30 * 60e3) || now - r.at > 6 * 3600e3) { clearTimeout(r.tmr); rooms.delete(k); }
  }
}, 1000).unref();
// 🔀 Miks turnir: ikkala o'rin oldindan band (a — birinchi yuradi), natija onEnd(res 1|2|0, {why, plies, noshow, noshowBoth}) bilan qaytadi.
// noshowMs ichida o'yin boshlanmasa: kirgan yutadi, hech kim kirmasa — ikkalasi ham kelmadi.
// fixCode — juftlik turniri (pairug.js): kod oldindan ma'lum, o'yin server yangilanganda ham saqlanadi
function createPair(a, b, tcK, onEnd, noshowMs, g, waitForBoth, fixCode) {
  const tm = /^(\d{1,2}(?:\.\d{1,2})?)\+(\d{1,2})$/.exec(String(tcK));
  if (tm && +tm[1] >= 0.25 && +tm[1] <= 60 && +tm[2] <= 30) {
    tcK = String(tcK);
    if (!TCS[tcK]) TCS[tcK] = [+tm[1] * 60, +tm[2]];
  } else tcK = TCS[tcK] ? String(tcK) : '3+2';
  let k = fixCode || code(); while (!fixCode && rooms.has(k)) k = code();
  const r = { code: k, tcK, tc: TCS[tcK][0], inc: TCS[tcK][1], pair: !!fixCode, p: [{ uid: String(a.uid), name: a.name, ws: null, offAt: 0 }, { uid: String(b.uid), name: b.name, ws: null, offAt: 0 }], status: 'wait', at: Date.now(), S: null, fixed: true, arena: noshowMs === 15000, onEnd };
  if (g) r.g = g;
  r.nsT = setTimeout(() => {   // ⏱ 30 s: kirmagan — texnik mag'lubiyat (ikkalasi ham kirmasa — ikkalasiga ham)
    if (r.reported || r.status === 'over') return;
    const j = r.p.map(x => waitForBoth && !r.S ? !!x.ws : !!x.j);
    if (j[0] && j[1]) return;
    if (!r.S) begin(r);
    r.reported = 1; clearTimeout(r.tmr); r.status = 'over'; r.at = Date.now();
    const res = j[0] ? 1 : j[1] ? 2 : 0; clearTimeout(r.firstT);
    if (r.S && !r.S.over) { r.S.over = true; r.S.res = res; r.S.why = 'noshow'; }
    try { onEnd(res, { why: 'noshow', plies: 0, noshow: true, noshowBoth: !j[0] && !j[1] }); } catch (e) { console.log('[mix]', e.message); }
    push(r);
  }, noshowMs || 30000);
  if (r.nsT.unref) r.nsT.unref();
  rooms.set(k, r);
  if (!waitForBoth) begin(r);
  return r;
}
// ================= 📣 GURUH KARTASI (inline): yuboruvchining o'rni band, guruhdan birinchi bosgan — raqib, ikkalasi kirganda boshlanadi.
// Ma'lumot bazada 24 soat (server qayta yonsa yoki Telegram «tanlandi» xabarini yubormasa ham karta ishlaydi). Karta matni holatga qarab yangilanadi.
const GN = { ug: '🏁 Ugolki', chess: '♟ Shaxmat', go: '⚪ Go 9×9', gomoku: '⭕ Gomoku', pod: '🔄 Poddavki' };
function inl() { const d = require('./store.js').db; return d ? (d.ugInl || (d.ugInl = {})) : null; }
function remember(codeX, o) {
  const I = inl(); if (!I || !codeX) return;
  const now = Date.now();
  for (const k of Object.keys(I)) if (now - (I[k].at || 0) > 24 * 3600e3) delete I[k];
  const ks = Object.keys(I); if (ks.length > 500) ks.sort((a, b) => I[a].at - I[b].at).slice(0, ks.length - 500).forEach(k => delete I[k]);
  I[codeX] = Object.assign(I[codeX] || { at: now }, o);
  const r = rooms.get(codeX); if (r && o.imid) { r.imid = o.imid; card(r); }
  try { require('./store.js').save(); } catch (e) {}
}
function forget(codeX) { const I = inl(); if (I && I[codeX]) { delete I[codeX]; try { require('./store.js').save(); } catch (e) {} } }
function revive(codeX) {
  const I = inl(), o = I && I[codeX]; if (!o || !o.uid || Date.now() - (o.at || 0) > 24 * 3600e3) return null;
  const tcK = TCS[o.tc] ? String(o.tc) : '3+2';
  const r = { code: codeX, tcK, tc: TCS[tcK][0], inc: TCS[tcK][1], p: [{ uid: String(o.uid), name: String(o.name || 'O‘yinchi').slice(0, 20), ws: null, offAt: 0 }], status: 'wait', at: Date.now(), S: null, inline: true, imid: o.imid || '', link: o.link || '', img: o.img || '' };
  if (o.g) r.g = o.g;
  rooms.set(codeX, r); return r;
}
// 🔄 server yangilanganda (qayta ishga tushganda) davom etayotgan o'yinlar saqlanadi va o'yinchi qaytganda tiklanadi.
// Turnir o'yinlari (onEnd) bunga kirmaydi — ular o'z tizimida hisoblanadi. Vaqt server o'chiq turganda yurmaydi.
function snapLive() {
  const out = {}, now = Date.now();
  for (const [k, r] of rooms) {
    if (r.pair && r.status === 'wait') { out[k] = { pw: 1, tcK: r.tcK, p: r.p.map(x => ({ uid: String(x.uid), name: String(x.name || '') })), at: now }; continue; }
    if (r.status !== 'play' || (r.onEnd && !r.pair) || !r.S || r.S.over) continue;
    out[k] = { tcK: r.tcK, tc: r.tc, inc: r.inc, p: r.p.map(x => ({ uid: String(x.uid), name: String(x.name || ''), side: x.side || 0 })), S: r.S, clk: clocks(r) || [0, 0],
      games: r.games || 1, chat: (r.chat || []).slice(-30), chatN: r.chatN || 0, inline: !!r.inline, imid: r.imid || '', link: r.link || '', img: r.img || '', g: r.g || '', pr: r.pair ? 1 : 0, at: now };
  }
  return out;
}
function restorePair(codeX, onEnd) {   // juftlik turnirining doskasi: natija turnirga qaytadi, soat o'yinchi kirguncha turadi
  let d = null; try { d = require('./store.js').db; } catch (e) {}
  const o = d && d.ugLive && d.ugLive[codeX]; if (!o || Date.now() - (o.at || 0) > 30 * 60e3) return null;
  if (o.pw) { delete d.ugLive[codeX]; return createPair(o.p[0], o.p[1], o.tcK, onEnd, 120000, 'ug', true, codeX); }
  if (!o.pr) return null;
  const r = restoreLive(codeX, true); if (!r) return null;
  r.onEnd = onEnd; r.pair = true; r.hold = true; clearTimeout(r.tmr); return r;
}
// o'yin holati turnir sahifasidagi kichik doska uchun
function liveView(r) { const S = r.S; return { bd: S ? S.b.join('') : U.start().b.join(''), clk: r.S ? clocks(r) : [r.tc * 1000, r.tc * 1000], turn: S ? S.turn : 1, run: r.status === 'play' && !r.hold, last: S && S.last ? [S.last[0], S.last[S.last.length - 1]] : null }; }
function restoreLive(codeX, pairOk) {
  let d = null; try { d = require('./store.js').db; } catch (e) {}
  const L = d && d.ugLive, o = L && L[codeX];
  if (!o || o.pw || (o.pr && !pairOk) || !o.S || !Array.isArray(o.p) || o.p.length !== 2 || Date.now() - (o.at || 0) > 30 * 60e3) return null;
  delete L[codeX];
  const now = Date.now();
  const r = { code: codeX, tcK: o.tcK, tc: o.tc || 0, inc: o.inc || 0, p: o.p.map(x => ({ uid: String(x.uid), name: String(x.name || 'O‘yinchi').slice(0, 20), side: x.side, ws: null, offAt: now + 60e3 })),   // qaytish uchun 2 daqiqa
    status: 'play', at: now, S: o.S, clk: Array.isArray(o.clk) ? o.clk.slice(0, 2) : [0, 0], runAt: now, games: o.games || 1, chat: o.chat || [], chatN: o.chatN || 0 };
  if (o.inline) { r.inline = true; r.imid = o.imid || ''; r.link = o.link || ''; r.img = o.img || ''; }
  if (o.g) r.g = o.g;
  rooms.set(codeX, r); arm(r); return r;
}
// shutdown o'zi bazaga to'liq yozadi
try { const st0 = require('./store.js'); if (st0 && st0.onShutdown) st0.onShutdown(() => { try { st0.db.ugLive = snapLive(); } catch (e) { console.log('[ugolki] saqlash xato:', e.message); } }); } catch (e) {}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }
function TG(method, params) { try { return require('./gcard.js').tg(method, params); } catch (e) { return null; } }
function capOf(r) {
  const T = '🏁 Ugolki', tc = r.tcK === '0' ? '∞' : r.tcK, A = r.p[0] ? esc(r.p[0].name) : '', B = r.p[1] ? esc(r.p[1].name) : '';
  if (r.status === 'wait') return r.p.length < 2 ? T + ' · ⏱ ' + tc + '\n🎯 <b>' + A + '</b> raqib qidiryapti — bosing va o‘ynang! 👇' : T + ' · ⏱ ' + tc + '\n⏳ <b>' + B + '</b> qo‘shildi — <b>' + A + '</b> kirishi bilan boshlanadi';
  const W = r.p.find(x => x.side === 1), Bk = r.p.find(x => x.side === 2);
  if (r.status === 'play') return '🔴 <b>Jonli · ' + T + '</b> · ⏱ ' + tc + '\n' + esc(W ? W.name : '') + ' — ' + esc(Bk ? Bk.name : '') + '\n👁 Tomosha qilish uchun bosing';
  const res = r.S ? r.S.res : null, win = res === 1 ? W : res === 2 ? Bk : null;
  return T + ' — o‘yin tugadi\n' + (win ? '🏆 G‘olib — <b>' + esc(win.name) + '</b>' : '🤝 Durang') + '\n' + esc(W ? W.name : '') + ' — ' + esc(Bk ? Bk.name : '');
}
function card(r) {   // guruhdagi xabarni yangilash (imid — «tanlandi» xabaridan)
  if (!r.inline || !r.imid) return;
  const kb = r.status === 'over' ? { inline_keyboard: [[{ text: '🔁 Yana o‘ynash', switch_inline_query_current_chat: r.g || 'ugolki' }]] } : { inline_keyboard: [[{ text: r.status === 'play' ? '👁 Tomosha' : '▶ O‘yinga kirish', url: r.link }]] };
  const p = { inline_message_id: r.imid, text: capOf(r), parse_mode: 'HTML', reply_markup: kb };
  if (r.img) p.link_preview_options = { url: r.img, prefer_large_media: true, show_above_text: true };
  TG('editMessageText', p);
}
// do'st qo'shildi, yuboruvchi esa ilovada emas: botdan xabar + 3 daqiqa kutish
function pingHost(r) {
  const now = Date.now(); if (r.pinged && now - r.pinged < 60e3) return; r.pinged = now;
  try { global.spLobby && global.spLobby.pushUid(r.p[0].uid, { type: 'gmJoinIn', g: 'ug', code: r.code, name: String(r.p[1].name || ''), gn: '🏁 Ugolki' }); } catch (e) {}   // 📲 ilova ochiq bo'lsa — o'yin o'zi ochiladi
  TG('sendMessage', { chat_id: r.p[0].uid, parse_mode: 'HTML', text: '🏁 Ugolki' + ': <b>' + esc(r.p[1].name) + '</b> o‘yiningizga qo‘shildi!\nSiz kirishingiz bilan boshlanadi ⏳ (3 daqiqa kutadi)', reply_markup: { inline_keyboard: [[{ text: '▶ O‘yinga kirish', url: r.link || ('https://t.me/DraughtsPRObot/play?startapp=' + 'ug_' + r.code) }]] } });
  clearTimeout(r.stmr);
  r.stmr = setTimeout(() => {
    if (r.status !== 'wait' || r.p.length !== 2 || r.p[0].ws) return;
    const f = r.p.pop(); if (f.cid) byConn.delete(f.cid);
    send(f.ws, { type: 'ugErr', msg: 'Raqib 3 daqiqada kirmadi — keyinroq qayta urinib ko‘ring' });
    r.pinged = 0; card(r); push(r);
  }, 180e3);
}
// yuboruvchi kirdi, do'st esa ilovadan chiqib ketgan: do'stga xabar — ilova ochiq bo'lsa o'yin o'zi ochiladi, aks holda botdan tugma
function pingFriend(r) {
  const now = Date.now(), f = r.p[1]; if (!f || f.ws || (r.pingedF && now - r.pingedF < 60e3)) return; r.pingedF = now;
  try { global.spLobby && global.spLobby.pushUid(f.uid, { type: 'gmJoinIn', g: 'ug', code: r.code, name: String(r.p[0].name || ''), gn: '🏁 Ugolki', k: 'host' }); } catch (e) {}
  if (!/^\d+$/.test(String(f.uid))) return;
  try { TG('sendMessage', { chat_id: f.uid, parse_mode: 'HTML', text: '🏁 Ugolki' + ': <b>' + esc(r.p[0].name) + '</b> o‘yinga kirdi va sizni kutyapti!', reply_markup: { inline_keyboard: [[{ text: '▶ O‘yinga kirish', url: r.link || ('https://t.me/DraughtsPRObot/play?startapp=' + 'ug_' + r.code) }]] } }); } catch (e) {}
}
module.exports = { snapLive, restorePair, liveView, endPair: end, handle, onClose, rooms, createPair, remember, forget, GN };
