'use strict';
/* lidraughts.js — 👹 Monster BOT'ni lidraughts.org ga ulash (rasmiy Bot API).
   Render Environment: LIDRAUGHTS_TOKEN (bot:play, challenge:read, challenge:write)
   Ixtiyoriy: LIDRAUGHTS_AUTO=1 — bo'sh paytda boshqa botlarni o'zi chaqiradi
              LIDRAUGHTS_TARGETS=RipeCherry,Adder,coletteBOT  LIDRAUGHTS_TC=3+2  LIDRAUGHTS_RATED=1
   Faqat Russian variant o'ynaydi. Kataklar lidraughts raqamlashida (1..32, 1 = b8). */
const https = require('https');
const R = require('./russian-rules.js');
const K = require('./kestoai.js');

let TOKEN = process.env.LIDRAUGHTS_TOKEN || '';   // yoki «Dragon ustaxonasi → Lidraughts» da kiritiladi (ldmatch.js, kv `ldtok`)
const HOOK = {};   // ldmatch.js: full, state, end — jonli efir va match hisobi
const HOST = process.env.LIDRAUGHTS_HOST || 'lidraughts.org', PORT_ = Number(process.env.LIDRAUGHTS_PORT || 443), WEB = process.env.LIDRAUGHTS_HTTP === '1' ? require('http') : https;
const MAX_GAMES = Number(process.env.LIDRAUGHTS_MAX || 1);
// 🦍 sukut bo'yicha lidraughts'da haqiqiy King Kong o'ynaydi (o'rgatilgan yurishlar, Colette, baza, qo'riqchi — serverdagi bilan bir xil).
// Eski Monster rejimi: LIDRAUGHTS_BOT=monster
// 🐉 endi sukut bo'yicha Dragon o'ynaydi; King Kong — LIDRAUGHTS_BOT=kingkong
const BOT_MODE = String(process.env.LIDRAUGHTS_BOT || 'dragon').toLowerCase(), KKMODE = BOT_MODE === 'kingkong', DGMODE = BOT_MODE !== 'kingkong' && BOT_MODE !== 'monster';
const DG = DGMODE ? require('./dragonai.js') : null;
const DP = require('./dragonpath.js'), IDLE = Number(process.env.LD_IDLE || 90000);
const tRun = () => { try { return !!(global.__tRunning && global.__tRunning()); } catch (e) { return false; } };
// King Kong yurishi — rooms.js dagi bilan bir xil vaqt hisobi (qisqa nazoratda qo'shimcha vaqtdan foydalanadi)
function kkMove(G, pos, state, moves) {
  return new Promise(async res => {
    const my = ((G.color === R.WHITE ? state.wtime : state.btime) || 0) / 1000, inc = ((G.color === R.WHITE ? state.winc : state.binc) || 0) / 1000, base = G.base || 0;
    let secs = Math.max(my < 4 ? 0.05 : 0.1, Math.min(Number(process.env.LIDRAUGHTS_KKSEC || 15), my / 60 + inc * 0.6, my / 12));
    if (inc >= 1 && my > inc * 1.5) secs = Math.max(secs, Math.min(inc * 0.7, my * 0.35));
    if (base + inc * 40 <= 30 || my < 1.2) secs = 0.05;
    // ⏱ kafolat: javob kechiksa xavfsiz yurish (birinchi yurishda — 1 s; o'yin bekor qilinmasin)
    const t0 = Date.now(), cap = pos.plies < 2 ? 1000 : Math.max(700, Math.min(my * 1000 * 0.3, secs * 1000 + 1500));
    let done = false;
    const fin = (m, why) => { if (done) return; done = true; clearTimeout(tm); log('🦍 yurish', G.id, '#' + pos.plies, why, ((Date.now() - t0) / 1000).toFixed(2) + 's', '| o‘ylash', secs.toFixed(2) + 's', '| soat', my.toFixed(1) + 's'); res(m); };
    const tm = setTimeout(() => fin(null, '⏱ kechikdi — xavfsiz yurish'), cap);
    for (let i = 0; i < 30 && !done; i++) {
      const r = await new Promise(rs => K.move({ board: to64(pos.board), side: pos.side === R.WHITE ? 1 : -1, time: secs, maxTime: secs, kk: true, book: true, tbAlways: true, room: 'ld_' + G.id, rem: Math.max(0.1, my), opp: G.opp, oppElo: G.oppElo || 0, tcs: base + 40 * inc, tour: false }, rs));
      if (done) return;
      if (r && !r.error) {
        const fr = r.from >> 3, fc = r.from & 7, tr = r.to >> 3, tc = r.to & 7; const c = moves.filter(m => m.from[0] === fr && m.from[1] === fc && m.to[0] === tr && m.to[1] === tc);
        const src = r.tb ? 'baza' : r.admin ? 'o‘rgatilgan' : r.colette ? 'Colette' : r.etude ? 'etyud' : r.book ? 'kitob' : r.cached ? 'xotira' : 'dvigatel';
        return fin(c.find(m => (m.captures || []).length === r.jumps) || c[0] || null, src + (r.guard ? ' 🛡' : ''));
      }
      if (r && (r.error === 'busy' || r.error === 'notready')) { await sleep(150); continue; }
      return fin(null, 'dvigatel xato: ' + (r && r.error));
    }
    fin(null, 'dvigatel band');
  });
}
// Dragon yurishi: soat, qo'shimcha vaqt va internet kechikishi hisobga olinadi; javob kechiksa — xavfsiz yurish
// Dragon bir yurishga qancha o'ylaydi (soniya). Bo'luvchi donalar soniga qarab: debyut va o'rta o'yinda ko'proq, oxirida kam (u yerda baza bor).
// 1+1 simulyatsiyasi (tools/dragon-train/mtidf.c, c1500:25): eski my/32 ga qarshi 10 046 o'yin +1310 =7944 -792
// base — boshlang'ich vaqt (soniya). 0+2, 0+1 da soat 3 soniyadan boshlanadi, lekin har yurishda vaqt qaytadi: qo'shimcha to'liq ishlatiladi, 1 soniya zaxira qoladi.
// 0+2 simulyatsiyasi: eski bo'linishga qarshi 1338 o'yin +202 =1024 -112, vaqtdan yutqazish 0
function dgSecs(my, inc, net, pcs, plies, base) {
  if (inc >= 1 && base != null && base < 10) { const s = Math.max(0.05, Math.min(12, (inc - net) * 1.3 + (my - inc * 1.25) / 3, my - net - 1)); return plies < 2 ? Math.min(s, 1) : s; }
  let secs = Math.max(0.05, Math.min(12, my / (pcs >= 16 ? 12 : pcs >= 10 ? 18 : 30) + Math.max(0, inc - net) * 0.8, Math.max(0.05, (my - net) / 6)));
  // 30 soniya, 1 daqiqa (qo'shimchasiz): ilgari soatning yarmi ishlatilmay qolardi. 6,5 soniya zaxira — uzun o'yin va aloqa uzilishiga
  if (!inc && base != null && base >= 15 && base <= 60) { const q = my - Math.max(6.5, net * 25), s = Math.max(0.05, Math.min(q / (pcs >= 16 ? 12 : pcs >= 10 ? 10 : 14), q / 7)); return plies < 2 ? Math.min(s, 1) : s; }
  if (!inc) secs = Math.min(secs, Math.max(0.05, (my - net * 20) / 30));   // qo'shimchasiz qisqa vaqt: yo'lga ketadigan soniyalar uchun zaxira
  return plies < 2 ? Math.min(secs, 1) : secs;
}
function dgMove(G, pos, state, moves) {
  return new Promise(async res => {
    const w = G.color === R.WHITE, my0 = ((w ? state.wtime : state.btime) || 0) / 1000, inc = ((w ? state.winc : state.binc) || 0) / 1000, net = G.net || 0.35, w0 = Date.now();
    while (!DG.isReady() && Date.now() - w0 < Math.min(15000, my0 * 400)) await sleep(100);   // server endi yongan: dvigatel tayyor bo'lguncha kutamiz, aks holda o'ylanmagan zaxira yurish ketadi
    const my = Math.max(0.1, my0 - (Date.now() - w0) / 1000);
    const secs = dgSecs(my, inc, net, to64(pos.board).filter(Boolean).length, pos.plies, G.base);
    const cap = Math.max(500, Math.min(inc >= 1 && G.base < 10 ? (my - net - 0.4) * 1000 : my * 1000 * 0.4, secs * 1000 + 1500));
    try {   // tekshirilgan teng yo'llardan shu raqib bilan kam o'ynalgani
      const b = to64(pos.board), sd = pos.side === R.WHITE ? 1 : -1, x = DP.choose(b, sd, G.opp, G.dp || (G.dp = [])), xy = a => Array.isArray(a) ? a[0] * 8 + a[1] : a, ks = a => a.map(xy).sort((p, q) => p - q).join();
      const m = x && moves.find(m => xy(m.from) === x.from && xy(m.to) === x.path[x.path.length - 1] && ks(m.captures || []) === ks(x.caps));
      if (m) return res(m);
    } catch (e) { log('yo‘l', e.message); }
    let done = false; const fin = (m, why) => { if (done) return; done = true; clearTimeout(tm); if (why) log('🐉', G.id, '#' + pos.plies, why); res(m); };
    const tm = setTimeout(() => fin(null, 'javob kechikdi — xavfsiz yurish'), cap);
    for (let i = 0; i < 40 && !done; i++) {
      const r = await new Promise(rs => DG.ldMove({ board: to64(pos.board), side: pos.side === R.WHITE ? 1 : -1, time: secs, maxTime: secs, workshop: true, openingBook: true }, rs));
      if (done) return;
      if (r && !r.error) {
        const fr = r.from >> 3, fc = r.from & 7, tr = r.to >> 3, tc = r.to & 7, c = moves.filter(m => m.from[0] === fr && m.from[1] === fc && m.to[0] === tr && m.to[1] === tc && (m.captures || []).length === r.jumps);
        const key = a => a.map(x => Array.isArray(x) ? x[0] * 8 + x[1] : x).sort((a, b) => a - b).join();
        return fin((c.length > 1 && r.caps ? c.find(m => key(m.captures) === key(r.caps)) : null) || c[0] || null, c.length ? '' : 'yurish topilmadi');
      }
      if (r && (r.error === 'busy' || r.error === 'notready')) { await sleep(100); continue; }
      return fin(null, 'dvigatel xato: ' + (r && r.error));
    }
    fin(null, 'dvigatel band');
  });
}
// tugagan o'yin King Kong paneliga (tahlil → ⚡ tuzatishlar)
function kkRecord(G, state, res) {
  try {
    const p0 = parseFen(G.fen); if (p0.side !== R.WHITE) return;
    const moves = String(state.moves || '').trim().split(/\s+/).filter(Boolean).map(t => { const q = (t.match(/\d\d/g) || []).map(Number); const a = locToRC(q[0]), b = locToRC(q[1]); return { from: { r: a[0], c: a[1] }, to: { r: b[0], c: b[1] } }; });
    let opening = null;
    if (G.fen && G.fen !== 'startpos') { let s = ''; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { if ((r + c) % 2 !== 1) continue; const v = p0.board[r][c]; s += v === 'w' ? 'w' : v === 'W' ? 'W' : v === 'b' ? 'b' : v === 'B' ? 'B' : '0'; } opening = { board: s }; }
    const kk = { uid: 'bot_kingkong', name: 'King Kong' }, op = { uid: 'ld_' + G.opp, name: '🌐 ' + G.opp };
    const room = { id: 'ld_' + G.id, moves, white: G.color === R.WHITE ? kk : op, black: G.color === R.WHITE ? op : kk, tc: '🌐 ' + (G.tcTxt || ''), opening };
    require('./kkadm.js').record(room, res);
  } catch (e) { log('panelga yozilmadi', e.message); }
}
const ST = { on: false, me: null, games: {}, results: [], log: [], started: Date.now() };
const sleep = ms => new Promise(r => setTimeout(r, ms));
function log(...a) { const s = a.join(' '); console.log('[lidraughts]', s); ST.log.unshift(new Date().toISOString().slice(11, 19) + ' ' + s); ST.log.length = Math.min(ST.log.length, 60); }

// ---------- HTTP
// tez — kutish chegarasi (ms): shu vaqtda javob kelmasa so'rov uziladi. Har so'rov yangi ulanishda: uzilib qolgan eski ulanish yurishni ushlab turmaydi
function req(method, path, body, cb, tez) {
  const data = body ? new URLSearchParams(body).toString() : null;
  let hard = null; const done = (...a) => { clearTimeout(hard); const f = cb; cb = null; if (f) f(...a); };
  const r = WEB.request({ host: HOST, port: PORT_, path, method, ...(tez ? { agent: false } : {}), headers: Object.assign({ Authorization: 'Bearer ' + TOKEN, 'User-Agent': 'ShashkaPRO-Monster/1.0' }, data ? { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(data) } : {}) }, res => {
    let t = ''; res.on('data', d => t += d); res.on('end', () => { let j = null; try { j = JSON.parse(t); } catch (e) {} done(res.statusCode, j, t); });
    res.on('error', e => done(0, null, String(e.message)));
  });
  r.on('error', e => done(0, null, String(e.message)));
  r.setTimeout(tez || 15000, () => r.destroy(new Error('timeout')));
  if (tez) hard = setTimeout(() => { r.destroy(new Error('timeout')); done(0, null, 'timeout'); }, tez);
  if (data) r.write(data);
  r.end();
}
const post = (p, b, tez) => new Promise(res => req('POST', p, b, (s, j, t) => res({ s, j, t }), tez));
const get = (p, tez) => new Promise(res => req('GET', p, null, (s, j, t) => res({ s, j, t }), tez));
// ndjson oqimi: har bir qator — alohida JSON; uzilsa qayta ulanadi
function stream(path, onObj, onEnd) {
  const r = WEB.get({ host: HOST, port: PORT_, path, headers: { Authorization: 'Bearer ' + TOKEN, 'User-Agent': 'ShashkaPRO-Monster/1.0' } }, res => {
    if (res.statusCode !== 200) { log('oqim xato', path, res.statusCode); res.resume(); return onEnd && onEnd(res.statusCode); }
    let buf = '';
    res.setEncoding('utf8');
    res.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line) { try { onObj(JSON.parse(line)); } catch (e) { log('xato', e.message); } } } });
    res.on('end', () => onEnd && onEnd(200));
    res.on('error', () => onEnd && onEnd(0));
  });
  r.on('error', () => onEnd && onEnd(0));
  return r;
}

// ---------- katak raqamlari
function locToRC(n) { const r = Math.floor((n - 1) / 4), k = (n - 1) % 4; return [r, r % 2 === 0 ? 2 * k + 1 : 2 * k]; }
function rcToLoc(r, c) { return r * 4 + Math.floor(c / 2) + 1; }
const two = n => (n < 10 ? '0' : '') + n;
function parseFen(fen) {   // "W:W21,22,K30:B1,2" → board, side
  if (!fen || fen === 'startpos') return { board: R.startPosition(), side: R.WHITE };
  const b = R.emptyBoard(), parts = String(fen).split(':');
  const side = /^B/i.test(parts[0]) ? R.BLACK : R.WHITE;
  for (const p of parts.slice(1)) {
    const col = p[0] === 'W' ? 'w' : p[0] === 'B' ? 'b' : null; if (!col) continue;
    p.slice(1).split(',').forEach(x => {
      x = x.trim(); if (!x) return;
      const king = /^K/i.test(x); if (king) x = x.slice(1);
      const put = (r, c) => { if (r >= 0 && r < 8 && c >= 0 && c < 8) b[r][c] = king ? col.toUpperCase() : col; };
      const al = /^([a-h])([1-8])$/i.exec(x);   // algebraik (a1, c3 …) ko'rinishidagi FEN
      if (al) return put(8 - Number(al[2]), al[1].toLowerCase().charCodeAt(0) - 97);
      const m = /^(\d+)(?:-(\d+))?$/.exec(x); if (!m) return;
      for (let n = +m[1]; n <= +(m[2] || m[1]); n++) { const [r, c] = locToRC(n); put(r, c); }
    });
  }
  return { board: b, side };
}
// "2823" yoki "282319" — ketma-ket qadamlar; urilgan dona olib tashlanadi
function applyToken(board, tok) {
  // lidraughts ko'p urishni shunday yuboradi: "111825 1825" — birinchi token to'liq yo'l, keyingilari qolgan qadamlar.
  // Shuning uchun har tokendan faqat BIRINCHI qadam olinadi (lidraughts-bot/pydraughts ham shunday qiladi).
  const sq = (tok.match(/\d\d/g) || []).map(Number).slice(0, 2); let wasCap = false, last = null;
  for (let i = 1; i < sq.length; i++) {
    const [fr, fc] = locToRC(sq[i - 1]), [tr, tc] = locToRC(sq[i]);
    let p = board[fr][fc]; if (!p) continue;
    const dr = Math.sign(tr - fr), dc = Math.sign(tc - fc);
    for (let r = fr + dr, c = fc + dc; r !== tr; r += dr, c += dc) if (board[r][c]) { board[r][c] = null; wasCap = true; }
    board[fr][fc] = null;
    if (p === 'w' && tr === 0) p = 'W'; if (p === 'b' && tr === 7) p = 'B';
    board[tr][tc] = p; last = [tr, tc];
  }
  return { wasCap, last };
}
const VT = require('./vrules.js')._t, V2R = ['', 'w', 'b', 'W', 'B'], R2V = { w: 1, b: 2, W: 3, B: 4 };
function position(fen, moves) {   // urilgan donalar zanjir oxirigacha doskada turadi (turk urishi) — navbat ham shunga qarab aniqlanadi
  const { board, side } = parseFen(fen), toks = String(moves || '').trim().split(/\s+/).filter(Boolean);
  let st = { b: board.map(r => r.map(p => R2V[p] || 0)), dead: [], forced: null, turn: side === R.WHITE ? 'white' : 'black' };
  for (const t of toks) {
    const q = (t.match(/\d\d/g) || []).map(Number); if (q.length < 2) continue;
    const [fr, fc] = locToRC(q[0]), [tr, tc] = locToRC(q[1]), dr = Math.sign(tr - fr), dc = Math.sign(tc - fc), captures = [];
    for (let r = fr + dr, c = fc + dc; r !== tr; r += dr, c += dc) if (st.b[r][c]) captures.push({ r, c });
    const x = VT.step(st, st.turn, { from: { r: fr, c: fc }, to: { r: tr, c: tc }, captures }, null);
    if (x.error) { log('yurish o‘qilmadi', t, x.error); return positionOld(fen, moves); }
    st = x.st;
  }
  for (const d of st.dead) st.b[d.r][d.c] = 0;
  return { board: st.b.map(r => r.map(p => V2R[p] || null)), side: st.turn === 'white' ? R.WHITE : R.BLACK, plies: toks.length };
}
function positionOld(fen, moves) {
  let { board, side } = parseFen(fen);
  const toks = String(moves || '').trim().split(/\s+/).filter(Boolean);
  for (const t of toks) {
    const { wasCap, last } = applyToken(board, t);
    let more = false;
    if (wasCap && last) { try { more = R.allCaptures(board, side).some(m => m.from[0] === last[0] && m.from[1] === last[1]); } catch (e) {} }
    if (!more) side = side === R.WHITE ? R.BLACK : R.WHITE;
  }
  return { board, side, plies: toks.length };
}
// lidraughts qadamlari → xona qadamlari (jonli efir uchun)
function stepsOf(fen, moves) {
  const { board } = parseFen(fen), out = [];
  for (const t of String(moves || '').trim().split(/\s+/).filter(Boolean)) {
    const q = (t.match(/\d\d/g) || []).map(Number); if (q.length < 2) continue;
    const [fr, fc] = locToRC(q[0]), [tr, tc] = locToRC(q[1]), dr = Math.sign(tr - fr), dc = Math.sign(tc - fc), captures = [];
    for (let r = fr + dr, c = fc + dc; r !== tr; r += dr, c += dc) if (board[r][c]) captures.push({ r, c });
    out.push({ from: { r: fr, c: fc }, to: { r: tr, c: tc }, captures }); applyToken(board, t);
  }
  return out;
}
function to64(b) { const o = []; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const p = b[r][c]; o.push(p === 'w' ? 1 : p === 'W' ? 2 : p === 'b' ? -1 : p === 'B' ? -2 : 0); } return o; }
function engine(board, side, secs, room, maxTime, maxWait, fast, noBook) {
  const until = Date.now() + (maxWait || 32000);   // dvigatel tayyor bo'lmasa — soatga qarab cheklangan kutish
  return new Promise(async res => {
    for (let i = 0; i < 40 && Date.now() < until; i++) {
      const r = await new Promise(rs => K.move({ board: to64(board), side: side === R.WHITE ? 1 : -1, time: secs, book: !noBook, room, maxTime, tbAlways: !!fast }, rs));
      if (r && !r.error) return res(r);
      if (r && (r.error === 'busy' || r.error === 'notready')) { await sleep(800); continue; }
      return res(null);
    }
    res(null);
  });
}

// zaxira: raqibga eng kam dona urdiradigan yurish (dvigatel hali tayyor bo'lmagan qisqa paytlar uchun)
function safeMove(board, side, moves) {
  const opp = side === R.WHITE ? R.BLACK : R.WHITE;
  let best = moves[0], bs = -1e9;
  for (const m of moves) {
    const nb = R.applyMove(board, m), om = R.getAllMoves(nb, opp);
    const loss = om.reduce((a, x) => Math.max(a, (x.captures || []).length), 0);
    const sc = (m.captures || []).length * 2 - loss * 2 - (om.length ? 0 : -50) + Math.random() * 0.1;
    if (sc > bs) { bs = sc; best = m; }
  }
  return best;
}

// ma'lum botlarga qarshi maxsus kitob: ularning o'yinlaridan yutuq/durang bilan tugagan yo'llar (bot bir xil pozitsiyada odatda bir xil yuradi)
const ANTI = {};
// ⚡ coletteBOT'ga qarshi tez o'yin daraxti: Colette'ning tez o'yinlardagi haqiqiy javoblari bo'yicha — Marynenko (Colette'ni yutgan) va Monster yutqazmagan o'yinlardagi yurishlar, qolgan joyda dvigatel 5 s o'ylab topgan yurish (oldindan hisoblangan)
let CTREE = {}; try { CTREE = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'partiyalar', 'colette_tree.json'), 'utf8')); log('Colette daraxti:', Object.keys(CTREE).length); } catch (e) {}
// 🎯 debyut repertuari (Colette'ga qarshi): har o'yinda boshqa debyut — natijasi yaxshilari ko'proq tanlanadi, yutqazilgani ketma-ket takrorlanmaydi
let OPEN = { w: [], b: [] }; try { OPEN = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'partiyalar', 'colette_open.json'), 'utf8')); log('debyut repertuari: oq', OPEN.w.length, '· qora', OPEN.b.length); } catch (e) {}
function opStats(opp) { try { const st = require('./store.js'); if (!st.db) return null; const a = st.db.ldOpen = st.db.ldOpen || {}; return a[String(opp).toLowerCase()] = a[String(opp).toLowerCase()] || { s: {}, last: {} }; } catch (e) { return null; } }
function pickOpening(opp, color) {
  const list = OPEN[color === R.WHITE ? 'w' : 'b'] || []; if (!list.length) return null;
  const S = opStats(opp) || { s: {}, last: {} }, ck = color === R.WHITE ? 'w' : 'b', last = S.last[ck];
  let cand = list.filter(v => !(last && last.res === 'l' && last.id === v.id)); if (!cand.length) cand = list;
  const N = cand.reduce((a, v) => { const x = S.s[v.id] || {}; return a + (x.w || 0) + (x.d || 0) + (x.l || 0); }, 0);
  let best = null, bs = -1e9;
  for (const v of cand) {
    const x = S.s[v.id] || {}, n = (x.w || 0) + (x.d || 0) + (x.l || 0);
    const sc = ((x.w || 0) + 0.5 * (x.d || 0) + 0.5) / (n + 1) + 0.6 * Math.sqrt(Math.log(N + 2) / (n + 1)) + Math.random() * 0.01;
    if (sc > bs) { bs = sc; best = v; }
  }
  return best;
}
function opResult(G, res) {
  if (!G.op) return;
  try { const S = opStats(G.opp); if (!S) return; const x = S.s[G.op] = S.s[G.op] || { w: 0, d: 0, l: 0 }; x[res]++; S.last[G.color === R.WHITE ? 'w' : 'b'] = { id: G.op, res, at: Date.now() }; require('./store.js').save(); log('🎯 debyut natijasi', G.op, res, JSON.stringify(x)); } catch (e) {}
}
function treeMove(opp, board, side, moves, G) {
  if (String(opp || '').toLowerCase() !== 'colettebot') return null;
  const key = to64(board).join('') + (side === R.WHITE ? 1 : -1);
  const fx = fixGet(key);   // 🧠 avvalgi mag'lubiyatdagi xato o'rniga topilgan to'g'ri yurish
  if (fx) { const m = moves.find(m => m.from[0] * 8 + m.from[1] === fx[0] && m.to[0] * 8 + m.to[1] === fx[1]); if (m) return m; }
  const v = G && G.op && (OPEN[side === R.WHITE ? 'w' : 'b'] || []).find(x => x.id === G.op);
  const ph = v && v.pre[key];
  const hit = ph || CTREE[key]; if (!hit) return null;
  return moves.find(m => m.from[0] * 8 + m.from[1] === hit[0] && m.to[0] * 8 + m.to[1] === hit[1]) || null;
}
try { ANTI.colettebot = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'partiyalar', 'anti_colette.json'), 'utf8')); log('anti-kitob coletteBOT:', Object.keys(ANTI.colettebot).length); } catch (e) {}
// istalgan bot uchun avtomatik: uning lidraughts'dagi o'yinlarini yuklab, raqiblari durang/yutuq qilgan yo'llardan kitob tuzamiz
function fetchText(path, ms) {
  return new Promise(res => {
    const r = WEB.get({ host: HOST, port: PORT_, path, headers: { Authorization: 'Bearer ' + TOKEN, 'User-Agent': 'ShashkaPRO-Monster/1.0', Accept: 'application/x-chess-pgn' } }, rs => {
      if (rs.statusCode !== 200) { rs.resume(); return res(null); }
      let t = ''; rs.setEncoding('utf8'); rs.on('data', d => { t += d; if (t.length > 30e6) r.destroy(); }); rs.on('end', () => res(t)); rs.on('error', () => res(t || null));
    });
    r.on('error', () => res(null)); r.setTimeout(ms || 180000, () => r.destroy(new Error('timeout')));
  });
}
const sqA = s => [8 - +s[1], s.charCodeAt(0) - 97];
const LONG = {};
function buildAnti(pdn, botName) {
  const me = String(botName).toLowerCase(), st = {}, lst = {};
  for (const g of String(pdn).split(/\n(?=\[Event )/)) {
    if (!/\[GameType "25"\]/.test(g)) continue;
    const fen = (g.match(/\[FEN "([^"]*)"\]/) || [])[1];
    if (fen && !/^W:Wa3,c3,e3,g3,b2,d2,f2,h2,a1,c1,e1,g1:Bb8,d8,f8,h8,a7,c7,e7,g7,b6,d6,f6,h6/.test(fen)) continue;
    const w = String((g.match(/\[White "([^"]*)"\]/) || [])[1] || '').toLowerCase(), res = (g.match(/\[Result "([^"]*)"\]/) || [])[1];
    if (!res || res === '*') continue;
    const botWhite = w === me, good = res === '1-1' || ((res === '2-0') !== botWhite);   // raqib durang qildi yoki yutdi
    const tc = (g.match(/\[TimeControl "(\d+)\+(\d+)"\]/) || []), fast = tc[1] && +tc[1] <= 60;
    const flag = /Time forfeit/i.test(g) && good && res !== '1-1';   // bot vaqtdan yutqazgan
    const plies = (g.split(/\n\n/).slice(1).join(' ').match(/[a-h][1-8](?:[-x][a-h][1-8])+/g) || []).length;
    const mv = g.split(/\n\n/).slice(1).join(' ').match(/[a-h][1-8](?:[-x][a-h][1-8])+/g) || [];
    let b = R.startPosition(), side = R.WHITE, pl = 0;
    for (const m of mv) {
      const ps = m.split(/[-x]/).map(sqA), f = ps[0], t = ps[ps.length - 1];
      const lm = R.getAllMoves(b, side).find(x => x.from[0] === f[0] && x.from[1] === f[1] && x.to[0] === t[0] && x.to[1] === t[1]);
      if (!lm) break;
      if ((side === R.WHITE) !== botWhite) {   // raqib yurishi
        const k = to64(b).join('') + (side === R.WHITE ? 1 : -1), mk = (lm.from[0] * 8 + lm.from[1]) + '-' + (lm.to[0] * 8 + lm.to[1]);
        const e = st[k] || (st[k] = {}), v = e[mk] || (e[mk] = [0, 0]); v[good ? 0 : 1]++;
        if (fast && pl < 40) { const e2 = lst[k] || (lst[k] = {}), u = e2[mk] || (e2[mk] = { n: 0, bad: 0, len: 0, flag: 0 }); u.n++; if (!good) u.bad++; u.len += plies; if (flag) u.flag++; }
      }
      b = R.applyMove(b, lm); side = side === R.WHITE ? R.BLACK : R.WHITE; pl++;
    }
  }
  // ⚡ "uzoq o'yin" kitobi (faqat tez o'yinlar uchun): raqib bot hech qachon yutmagan, o'yin eng uzun bo'lgan / u vaqtdan yutqazgan yo'llar
  const long = {};
  for (const k in lst) { let best = null; for (const m in lst[k]) { const u = lst[k][m]; if (u.bad || u.n < 2) continue; const sc = u.len / u.n + u.flag * 40 + Math.min(u.n, 5) * 3; if (!best || sc > best.sc) best = { m, sc }; } if (best) long[k] = best.m.split('-').map(Number); }
  LONG[me] = Object.assign({}, LONG[me] || {}, long);
  const book = {};
  for (const k in st) { let best = null; for (const m in st[k]) { const [gd, ls] = st[k][m]; if (gd && gd >= ls && (!best || gd > best.gd || (gd === best.gd && ls < best.ls))) best = { m, gd, ls }; } if (best) book[k] = best.m.split('-').map(Number); }
  return book;
}
const LEARNED = {};
async function learnBot(name) {
  const key = String(name || '').toLowerCase(); if (!key || LEARNED[key] && Date.now() - LEARNED[key] < 12 * 3600e3) return;
  LEARNED[key] = Date.now();
  const pdn = await fetchText('/api/games/user/' + encodeURIComponent(name) + '?max=2000');
  if (!pdn) { log('anti-kitob: o‘yinlar yuklanmadi', name); return; }
  const book = buildAnti(pdn, name), n = Object.keys(book).length;
  if (n) { ANTI[key] = Object.assign({}, ANTI[key] || {}, book); log('anti-kitob yangilandi:', name, n, 'pozitsiya'); }
}
function longMove(opp, board, side, moves) {
  const A = LONG[String(opp || '').toLowerCase()]; if (!A) return null;
  const hit = A[to64(board).join('') + (side === R.WHITE ? 1 : -1)]; if (!hit) return null;
  return moves.find(m => m.from[0] * 8 + m.from[1] === hit[0] && m.to[0] * 8 + m.to[1] === hit[1]) || null;
}
// ⚡ almashinuvdan qochish (tez o'yin, teng pozitsiya, dona ko'p): raqibga urish imkonini bermaydigan boshqa xavfsiz yurish
function noTrade(board, side, moves, mv, ev) {
  if (ev == null || Math.abs(ev) > 20 || (mv.captures || []).length) return mv;
  let pieces = 0; for (const row of board) for (const p of row) if (p) pieces++;
  if (pieces < 12) return mv;
  const opp = side === R.WHITE ? R.BLACK : R.WHITE;
  const oppCaps = m => { const nb = R.applyMove(board, m); return R.getAllMoves(nb, opp).reduce((a, x) => Math.max(a, (x.captures || []).length), 0); };
  if (!oppCaps(mv)) return mv;   // almashinuv taklif qilinmagan
  const safe = moves.filter(m => m !== mv && !(m.captures || []).length && !oppCaps(m) && (() => {
    // 2-qadam tekshiruvi: raqibning har qanday javobidan keyin ham biz dona yo'qotmaymiz
    const nb = R.applyMove(board, m);
    return R.getAllMoves(nb, opp).every(r => { const b2 = R.applyMove(nb, r); return R.getAllMoves(b2, side).every(x => { const b3 = R.applyMove(b2, x); return R.getAllMoves(b3, opp).reduce((a, y) => Math.max(a, (y.captures || []).length), 0) <= (x.captures || []).length; }); });
  })());
  return safe.length ? safe[Math.floor(Math.random() * safe.length)] : mv;
}
function antiMove(opp, board, side, moves) {
  const A = ANTI[String(opp || '').toLowerCase()]; if (!A) return null;
  const hit = A[to64(board).join('') + (side === R.WHITE ? 1 : -1)]; if (!hit) return null;
  return moves.find(m => m.from[0] * 8 + m.from[1] === hit[0] && m.to[0] * 8 + m.to[1] === hit[1]) || null;
}

// ⚡ tez o'yinda durangdan qochish: takrorlanadigan pozitsiyaga olib boradigan yurish o'rniga — xavfsiz boshqa yurish
function histKeys(fen, moves) {
  let { board, side } = parseFen(fen); const seen = {};
  const add = () => { const k = to64(board).join('') + side; seen[k] = (seen[k] || 0) + 1; };
  add();
  for (const t of String(moves || '').trim().split(/\s+/).filter(Boolean)) {
    const { wasCap, last } = applyToken(board, t); let more = false;
    if (wasCap && last) { try { more = R.allCaptures(board, side).some(m => m.from[0] === last[0] && m.from[1] === last[1]); } catch (e) {} }
    if (!more) { side = side === R.WHITE ? R.BLACK : R.WHITE; add(); }
  }
  return seen;
}
function tbFor(board, sideToMove, me) {   // endshpil bazasi bo'yicha natija "me" nuqtai nazaridan: 'win' | 'draw' | 'loss' | null
  try { const TB = require('./tbprobe.js'); const v = TB.value(to64(board), sideToMove === R.WHITE ? 1 : -1); if (v == null || v === 255) return null;
    const stmWins = v >= 1 && v <= 127, stmLoses = v >= 128 && v <= 254; if (!stmWins && !stmLoses) return 'draw';
    return (sideToMove === me) === stmWins ? 'win' : 'loss'; } catch (e) { return null; }
}
function antiRepeat(G, state, board, side, moves, mv) {
  const seen = histKeys(G.fen, state.moves), opp = side === R.WHITE ? R.BLACK : R.WHITE;
  const keyOf = m => to64(R.applyMove(board, m)).join('') + opp;
  if (!seen[keyOf(mv)]) return mv;   // takrorlanmaydi — o'zgartirmaymiz
  const rank = { win: 3, draw: 2, loss: 0 };
  const after = m => { const nb = R.applyMove(board, m), om = R.getAllMoves(nb, opp); return { nb, loss: om.reduce((a, x) => Math.max(a, (x.captures || []).length), 0), tb: tbFor(nb, opp, side) }; };
  const base = after(mv);
  let best = null, bs = -1e9;
  for (const m of moves) {
    if (m === mv || seen[keyOf(m)]) continue;
    const a = after(m);
    if (base.tb && a.tb && rank[a.tb] < rank[base.tb]) continue;   // bazaga ko'ra natijani yomonlashtirmaymiz
    if (!base.tb && a.loss > base.loss) continue;                   // ko'proq dona bermaymiz
    const sc = (m.captures || []).length * 3 - a.loss * 2 + (a.tb ? rank[a.tb] : 1) + Math.random() * 0.1;
    if (sc > bs) { bs = sc; best = m; }
  }
  return best || mv;
}

// 🧠 mag'lubiyat kitobi: yurish bilan yutqazilgan o'yinlarda Monster qilgan yurishlar (10–60-yarim yurishlar) — keyingi safar o'sha pozitsiyada boshqa yurish tanlanadi
// ma'lumotlar bazasida saqlanadi (Render qayta deploy qilinganda ham yo'qolmaydi)
let AVOID = {}; function avStore() { try { const st = require('./store.js'); if (st.db) { st.db.ldAvoid = st.db.ldAvoid || {}; AVOID = st.db.ldAvoid; return st; } } catch (e) {} return null; }
setTimeout(avStore, 5000);
function replayKeys(fen, moves) {
  let { board, side } = parseFen(fen); const out = []; let cur = { k: to64(board).join('') + side, side };
  for (const t of String(moves || '').trim().split(/\s+/).filter(Boolean)) {
    const { wasCap, last } = applyToken(board, t); let more = false;
    if (wasCap && last) { try { more = R.allCaptures(board, side).some(m => m.from[0] === last[0] && m.from[1] === last[1]); } catch (e) {} }
    if (!more) { side = side === R.WHITE ? R.BLACK : R.WHITE; const nk = to64(board).join('') + side; out.push({ before: cur.k, side: cur.side, after: nk }); cur = { k: nk, side }; }
  }
  return out;
}
// 🧠 mag'lubiyat tahlili: har bir o'z yurishimizdan oldingi pozitsiya baholanadi (1 s), baho birinchi keskin tushgan joy — haqiqiy xato;
// o'sha pozitsiyada chuqurroq (3 s) eng yaxshi yurish topilib, keyingi o'yinlarda o'sha ishlatiladi. Debyutdagi yaxshi yurishlarga tegilmaydi.
// KestoG o'ziga qarshi sekin o'yinlaridan topilgan xatolar va to'g'ri yurishlar (oldindan hisoblangan)
let EFIX = {}; try { EFIX = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'partiyalar', 'engine_fix.json'), 'utf8')); log('dvigatel saboqlari:', Object.keys(EFIX).length); } catch (e) {}
function fixGet(key) { return FIXES()[key] || EFIX[key] || null; }
function FIXES() { try { const st = require('./store.js'); if (st.db) return st.db.ldFix = st.db.ldFix || {}; } catch (e) {} return {}; }
function fixMove(board, side, moves) {
  const fx = fixGet(to64(board).join('') + (side === R.WHITE ? 1 : -1)); if (!fx) return null;
  return moves.find(m => m.from[0] * 8 + m.from[1] === fx[0] && m.to[0] * 8 + m.to[1] === fx[1]) || null;
}
function evalPos(b64, side, secs) {
  return new Promise(async res => {
    for (let i = 0; i < 60; i++) {
      const r = await new Promise(rs => K.move({ board: b64, side, time: secs, book: false, maxTime: secs, tbAlways: true }, rs));
      if (r && (r.error === 'busy' || r.error === 'notready')) { await sleep(1000); continue; }
      if (!r || r.error) return res(null);
      return res({ from: r.from, to: r.to, ev: r.ev != null ? r.ev : r.tb === 'win' ? 3000 : r.tb === 'loss' ? -3000 : 0 });
    }
    res(null);
  });
}
async function analyzeLoss(G, state, id) {
  if (ST.analyzing) return; ST.analyzing = true;
  try {
    // o'yinni qayta o'ynab, bizning navbatimizdagi pozitsiyalar va qilingan yurishlar
    let { board, side } = parseFen(G.fen); const ours = [];
    let start = { b: board.map(r => r.slice()), side };
    for (const t of String(state.moves || '').trim().split(/\s+/).filter(Boolean)) {
      const { wasCap, last } = applyToken(board, t); let more = false;
      if (wasCap && last) { try { more = R.allCaptures(board, side).some(m => m.from[0] === last[0] && m.from[1] === last[1]); } catch (e) {} }
      if (!more) {
        const nside = side === R.WHITE ? R.BLACK : R.WHITE;
        if (start.side === G.color) { const ms = R.getAllMoves(start.b, start.side), after = to64(board).join(''); const m = ms.find(x => to64(R.applyMove(start.b, x)).join('') === after); if (m && ms.length > 1) ours.push({ b: start.b, side: start.side, m }); }
        side = nside; start = { b: board.map(r => r.slice()), side };
      }
    }
    const S = s => s === R.WHITE ? 1 : -1;
    const ev = [];
    for (const p of ours) { const r = await evalPos(to64(p.b), S(p.side), 1); ev.push(r); }
    let fixed = 0;
    for (let i = 3; i + 1 < ours.length && fixed < 1; i++) {
      if (!ev[i] || !ev[i + 1]) continue;
      const drop = ev[i].ev - ev[i + 1].ev;
      if (!(drop >= 60 && ev[i + 1].ev <= 30)) continue;
      const p = ours[i], deep = await evalPos(to64(p.b), S(p.side), 3); if (!deep) continue;
      const played = p.m.from[0] * 8 + p.m.from[1] === deep.from && p.m.to[0] * 8 + p.m.to[1] === deep.to;
      if (played) continue;   // dvigatel ham shu yurishni tanlaydi — xato bu yerda emas
      const F = FIXES(); F[to64(p.b).join('') + S(p.side)] = [deep.from, deep.to];
      const ks = Object.keys(F); if (ks.length > 3000) ks.slice(0, ks.length - 3000).forEach(k => delete F[k]);
      require('./store.js').save(); fixed++;
      log('🧠 xato topildi', id, (i + 1) + '-yurishimiz: baho', ev[i].ev, '→', ev[i + 1].ev, '| to‘g‘ri yurish saqlandi');
    }
    if (!fixed) log('🧠 tahlil:', id, 'aniq xato topilmadi (' + ours.length + ' yurish)');
  } catch (e) { log('tahlil xato', e.message); }
  ST.analyzing = false;
}
function learnLoss(G, state) {
  try { avStore();
    const L = replayKeys(G.fen, state.moves); let n = 0;
    L.forEach((x, i) => { if (x.side === G.color && i >= 6 && i <= 90) { const a = AVOID[x.before] || (AVOID[x.before] = []); if (!a.includes(x.after)) { a.push(x.after); n++; } } });
    const st = avStore();
    const ks = Object.keys(AVOID); if (ks.length > 4000) ks.slice(0, ks.length - 4000).forEach(k => delete AVOID[k]);
    if (st) st.save();
    log('🧠 mag‘lubiyatdan saboq:', n, 'ta yurish endi qilinmaydi');
  } catch (e) { log('saboq xato', e.message); }
}
async function avoidCheck(board, side, moves, mv, id, fast) {
  avStore();
  const opp = side === R.WHITE ? R.BLACK : R.WHITE, key = to64(board).join('') + side, A = AVOID[key];
  if (!A || moves.length < 2) return mv;
  const after = m => to64(R.applyMove(board, m)).join('') + opp;
  if (!A.includes(after(mv))) return mv;
  // boshqa yurishlarni tez baholaymiz (raqib nuqtai nazaridan baho — kichigi biz uchun yaxshi)
  let best = null, bv = 1e9;
  for (const m of moves) {
    if (A.includes(after(m))) continue;
    const r = await new Promise(rs => K.move({ board: to64(R.applyMove(board, m)), side: opp === R.WHITE ? 1 : -1, time: fast ? 0.05 : 0.15, book: false, maxTime: fast ? 0.05 : 0.15, tbAlways: true }, rs));
    const v = r && r.ev != null ? r.ev : (r && r.tb ? (r.tb === 'win' ? 3000 : r.tb === 'loss' ? -3000 : 0) : 0);
    if (v < bv) { bv = v; best = m; }
  }
  if (best) log('🧠 avvalgi mag‘lubiyat yo‘lidan qochildi', id);
  return best || mv;
}

// ---------- o'yin
// Qisqa o'yin (0+2, 0+1, 15 soniya…): aloqa qotsa 15 soniya kutib bo'lmaydi — yurish SEND_MS dan keyin yangi ulanishda qayta yuboriladi,
// raqib yurishi oqimda kelmay qolsa o'yin holati WATCH_MS da bir so'raladi
const SEND_MS = Number(process.env.LD_SEND) || 1800, WATCH_MS = Number(process.env.LD_WATCH) || 4000;
const shortGame = G => G.base != null && G.base <= 60, tokCount = st => String((st && st.moves) || '').trim().split(/\s+/).filter(Boolean).length;
function playGame(id) {
  if (ST.games[id]) return;
  const G = ST.games[id] = { id, color: null, fen: null, busy: false, lastPlies: -1, opp: '?', started: Date.now() };
  let greeted = false;
  const think = async (state) => {
    G.last = state;
    if (G.busy || state.status && state.status !== 'started' && state.status !== 'created') return;
    const pos = position(G.fen, state.moves);
    if (pos.side !== G.color || pos.plies === G.lastPlies) return;
    const moves = R.getAllMoves(pos.board, pos.side); if (!moves.length) return;
    G.busy = true; G.lastPlies = pos.plies; let hops = 1;
    try {
      let mv = moves[0];
      // tez o'yinda: umumiy kitob va anti-kitob ishlatilmaydi (ular sekin o'yinlardan — tez o'yinda bizni zaif tuzilmalarga olib kirdi); faqat oldindan hisoblangan daraxt va dvigatel
      const am = KKMODE || DGMODE ? null : moves.length > 1 ? (G.bullet ? (treeMove(G.opp, pos.board, pos.side, moves, G) || longMove(G.opp, pos.board, pos.side, moves)) : antiMove(G.opp, pos.board, pos.side, moves)) : null;
      if (am) { mv = am; G.lastEv = null; log(G.bullet ? 'yurish (daraxt)' : 'yurish (anti-kitob)', id, '#' + pos.plies, 'vs', G.opp); }
      else if (moves.length > 1 && DGMODE) mv = (await dgMove(G, pos, state, moves)) || safeMove(pos.board, pos.side, moves);
      else if (moves.length > 1 && KKMODE) {
        const k = await kkMove(G, pos, state, moves);
        mv = k || safeMove(pos.board, pos.side, moves);
      }
      else if (moves.length > 1 && G.bullet) {
        // ⚡ tez rejim (½+0, 1+0): har yurishga 0,05–0,4 s; kitob va endshpil bazasi — darhol; soat juda oz qolsa — dvigatelsiz xavfsiz yurish
        const my = (G.color === R.WHITE ? state.wtime : state.btime) || 30000;
        if (my < 2500) mv = safeMove(pos.board, pos.side, moves);
        else {
          // vaqt taqsimoti: debyutda tez (kitob), o'rta o'yinda (10–17 dona) ko'proq — taktik zarbalar shu yerda; endshpilda yana tez (baza bor, o'yin uzoq cho'ziladi)
          let pcs = 0; for (const row of pos.board) for (const q of row) if (q) pcs++;
          // o'yinlar uzun (70+ yurish) — Colette'dan tezroq o'ynashimiz kerak: o'rtacha ~0,4 s, o'rta o'yinda ko'pi bilan 0,8 s
          const secs = my <= 8000 ? Math.max(0.05, my / 1000 / 60) : pcs >= 18 ? 0.3 : pcs >= 10 ? Math.max(0.2, Math.min(0.8, my / 1000 / 35)) : Math.max(0.08, Math.min(0.3, my / 1000 / 50));
          const r = await engine(pos.board, pos.side, secs, 'ld_' + id, secs, Math.min(4000, my * 0.2), true, true);
          G.lastEv = r && r.ev != null && !r.tb ? r.ev : null;
          if (!r) mv = safeMove(pos.board, pos.side, moves);
          else { const fr = r.from >> 3, fc = r.from & 7, tr = r.to >> 3, tc = r.to & 7; const c = moves.filter(m => m.from[0] === fr && m.from[1] === fc && m.to[0] === tr && m.to[1] === tc); mv = c.find(m => (m.captures || []).length === r.jumps) || c[0] || mv; }
        }
        try { const fx = fixMove(pos.board, pos.side, moves); if (fx) { mv = fx; log('🧠 avvalgi xato tuzatildi', id, '#' + pos.plies); } } catch (e) {}
        // almashinuvlardan qochamiz (donalar ko'p qolsin), keyin durangdan qochamiz (o'yin cho'zilsa — raqibning vaqti tugaydi)
        try { if (G.lastEv != null) { const m1 = noTrade(pos.board, pos.side, moves, mv, G.lastEv); if (m1 !== mv) { mv = m1; log('⚡ almashinuvdan qochildi', id, '#' + pos.plies); } } } catch (e) {}
        try { const m2 = antiRepeat(G, state, pos.board, pos.side, moves, mv); if (m2 !== mv) { mv = m2; log('⚡ takrordan qochildi', id, '#' + pos.plies); } } catch (e) {}
      }
      else if (moves.length > 1) {
        const my = (G.color === R.WHITE ? state.wtime : state.btime) || 180000, inc = (G.color === R.WHITE ? state.winc : state.binc) || 0;
        const exit = (G.outBook || 0) < 4 && my > 90000;   // kitobdan chiqqan dastlabki yurishlar — eng xavfli joy, ko'proq o'ylaymiz
        const secs = Math.max(0.3, Math.min(exit ? 30 : Number(process.env.LIDRAUGHTS_MAXSEC || 20), exit ? my / 1000 / 7 : my / 1000 / (my > 40000 ? 14 : 25) + inc / 1000 * 0.9));   // kitob tejagan vaqtni o'rta o'yinga sarflaymiz (taktik zarbalar shu yerda)
        const t0 = Date.now();
        const r = await engine(pos.board, pos.side, secs, 'ld_' + id, Math.max(0.5, my / 1000 / 12), Math.max(1500, Math.min(32000, my * 0.25)));
        if (r && !r.book && !r.cached) G.outBook = (G.outBook || 0) + 1;
        log('yurish hisoblandi', id, '#' + pos.plies, ((Date.now() - t0) / 1000).toFixed(1) + 's', '| soat:', Math.round(my / 1000) + 's', r ? (r.cached ? '(xotira)' : r.book ? '(kitob)' : r.deep ? '(saboq)' : '') : '(dvigatel javob bermadi)');
        if (!r) mv = safeMove(pos.board, pos.side, moves);   // dvigatel javob bermasa — hech bo'lmasa dona bermaydigan yurish
        if (r) {
          const fr = r.from >> 3, fc = r.from & 7, tr = r.to >> 3, tc = r.to & 7;
          const c = moves.filter(m => m.from[0] === fr && m.from[1] === fc && m.to[0] === tr && m.to[1] === tc);
          mv = c.find(m => (m.captures || []).length === r.jumps) || c[0] || mv;
        }
      }
      if (DGMODE && moves.length > 1) { try { const xy = a => Array.isArray(a) ? a[0] * 8 + a[1] : a; DP.note(G.dall || (G.dall = []), to64(pos.board), pos.side === R.WHITE ? 1 : -1, xy(mv.from) + '-' + (mv.path && mv.path.length ? mv.path : [mv.to]).map(xy).join('-')); } catch (e) {} }
      const pts = [mv.from].concat(mv.path && mv.path.length ? mv.path : [mv.to]); hops = pts.length - 1;
      for (let i = 1; i < pts.length; i++) {
        const part = two(rcToLoc(pts[i - 1][0], pts[i - 1][1])) + two(rcToLoc(pts[i][0], pts[i][1]));
        const tp = Date.now(), tez = shortGame(G) ? Math.max(900, Math.min(SEND_MS, (G.net || 0.35) * 4000)) : 0, url = '/api/bot/game/' + id + '/move/' + part, bor = () => tokCount(G.last) >= tokCount(state) + i; let x = await post(url, null, tez);
        if (x.s === 200) G.net = Math.min(1, (G.net || 0.35) * 0.7 + (Date.now() - tp) / 1000 * 1.3 * 0.3);   // yo'lga ketgan vaqt
        for (let t = 0; t < 4 && (x.s === 0 || x.s >= 500 || x.s === 429); t++) { if (bor()) { x = { s: 200 }; break; } if (x.s === 0) log('yurish yetib bormadi, qayta yuborilmoqda', id, part, x.t || ''); await sleep(tez && x.s === 0 ? 50 : (G.bullet || tez ? 250 : 1500) * (t + 1)); if (bor()) { x = { s: 200 }; break; } x = await post(url, null, tez); if (x.s === 400 && tez) { await sleep(150); if (bor()) x = { s: 200 }; } }   // tarmoq uzilsa — qayta yuboramiz; javobi yo'qolib, yurish oqimda ko'ringan bo'lsa — qabul qilingan
        if (x.s !== 200) { log('yurish rad etildi', id, part, x.s, (x.t || '').slice(0, 120), '| fen:', String(G.fen).slice(0, 90), '| moves:', String(state.moves || '').slice(-80)); G.lastPlies = -1; break; }
      }
      // ⚡ tez o'yinda raqib o'ylayotganda biz ham o'ylaymiz: uning javobini taxmin qilib, o'z javobimizni oldindan hisoblab qo'yamiz
      if (DGMODE && G.lastPlies !== -1 && !G.done) { try { DG.ldPonder(to64(R.applyMove(pos.board, mv)), pos.side === R.WHITE ? -1 : 1, 20); } catch (e) {} }   // raqib o'ylayotganda Dragon ham hisoblaydi
      if (!DGMODE && G.bullet && G.lastPlies !== -1 && ((G.color === R.WHITE ? state.wtime : state.btime) || 0) > 12000) { try { const nb = R.applyMove(pos.board, mv); K.ponder(to64(nb), pos.side === R.WHITE ? -1 : 1, 0.15, 'ld_' + id, 0.1); } catch (e) {} }   // ponder qisqa: dvigatel bitta — uzun ponder bizning navbatdagi yurishimizni kechiktiradi
    } catch (e) { log('xato', e.message); }
    G.busy = false;
    if (G.lastPlies === -1 && !G.done && G.last && (G.rej = (G.rej || 0) + 1) <= 5) setTimeout(() => think(G.last), shortGame(G) ? 300 : 2000);
    else if (G.lastPlies !== -1 && !G.done && G.last !== state && position(G.fen, G.last.moves).plies > pos.plies + hops) { G.rej = 0; setImmediate(() => think(G.last)); }   // raqib bizning so'rov javobidan oldin yurib ulgurgan bo'lsa — o'sha holatni o'tkazib yubormaymiz
    else if (G.lastPlies !== -1) G.rej = 0;   // rad etildi — holatni qayta tekshirib, yana urinamiz
  };
  const onEnd = (state) => {
    if (G.done) return; G.done = true; clearTimeout(G.idle); if (DGMODE) DG.ldStop();
    // lidraughts ba'zan g'olibni (winner) yubormaydi — yurish qolmagan bo'lsa, navbatdagi tomon yutqazgan
    let w = state && state.winner;
    if (!w && state && /mate|nomoves|stalemate/i.test(String(state.status))) { try { const p = position(G.fen, state.moves); if (!R.getAllMoves(p.board, p.side).length) w = p.side === R.WHITE ? R.BLACK : R.WHITE; } catch (e) {} }
    const res = !w ? 'durang' : (w === G.color ? 'G‘ALABA' : 'mag‘lubiyat');
    ST.results.unshift({ id, opp: G.opp, res, at: Date.now(), url: 'https://lidraughts.org/' + id });
    ST.results.length = Math.min(ST.results.length, 50);
    log('o‘yin tugadi', id, 'vs', G.opp, '→', res, '| sabab:', state && state.status, '| yurishlar:', String(state && state.moves || '').split(' ').filter(Boolean).length);
    if (DGMODE && !/aborted|noStart/i.test(String(state && state.status))) { try { const r = !w ? 'd' : w === G.color ? 'w' : 'l'; DP.end(G.opp, G.dp, r); DP.keep(G.opp, G.dall, r); if (r === 'l') require('./dragondars.js').add('ld_' + id, G.dall); } catch (e) {} }
    try { if (HOOK.end) HOOK.end(G, !w ? 'd' : w === G.color ? 'w' : 'l', state || {}, w || null); } catch (e) { log('match hisobi', e.message); }
    if (!DGMODE && w && w !== G.color && !/noStart|aborted/i.test(String(state && state.status)) && (G.bullet || !/outoftime|timeout/i.test(String(state && state.status)))) { try { K.learn('ld_' + id); } catch (e) {} if (!/outoftime|timeout/i.test(String(state && state.status)) || G.bullet) analyzeLoss(G, state, id); }   // yutqazdi — o'yinni chuqur tahlil qilib, haqiqiy xatoni topadi va faqat o'shani tuzatadi
    if (!DGMODE && !/aborted|noStart/i.test(String(state && state.status))) opResult(G, !w ? 'd' : w === G.color ? 'w' : 'l');
    if (KKMODE && !/aborted|noStart/i.test(String(state && state.status))) kkRecord(G, state, !w ? 'd' : w === G.color ? 'w' : 'l');
  };
  // Raqib birinchi yurishini qilmasa soat yurmaydi va o'yin soatlab osilib qoladi: bekor qilamiz, bo'lmasa — band deb hisoblamaymiz
  const watch = st => {
    clearTimeout(G.idle); G.stuck = false; if (G.done || !st || String(st.moves || '').trim().split(/\s+/).filter(Boolean).length > 1) return;
    G.idle = setTimeout(async () => { if (G.done || ST.games[id] !== G) return; const x = await post('/api/bot/game/' + id + '/abort').catch(() => null); G.stuck = true; log('raqib boshlamadi, o‘yin bekor qilinmoqda', id, x && x.s); }, IDLE); if (G.idle.unref) G.idle.unref();
  };
  const nazorat = setInterval(async () => {
    if (G.done || ST.games[id] !== G) return clearInterval(nazorat);
    if (!shortGame(G) || G.busy || G.stuck || !G.last || G.asking || tokCount(G.last) < 2 || Date.now() - (G.seen || 0) < WATCH_MS) return;
    G.asking = true; const at = Date.now(), old = G.last, g = await fetchGame(id, SEND_MS).catch(() => null); G.asking = false;
    if (!g || G.done || G.last !== old || G.busy || g.status !== 'started' || !g.tokens) { if (g) G.seen = Date.now(); return; }
    if (tokCount({ moves: g.tokens }) <= tokCount(old)) { G.seen = Date.now(); return; }
    const me = G.color === R.WHITE ? 'wtime' : 'btime', st = Object.assign({}, old, { moves: g.tokens }); st[me] = Math.max(1500, Math.min(old[me] || 3000, 60000) - Math.max(0, at - (g.at || at)) - 500);
    log('oqim jim — raqib yurishi so‘rab olindi', id); G.seen = Date.now(); try { if (HOOK.state) HOOK.state(G, Object.assign({ type: 'gameState' }, st)); } catch (e) { log('efir', e.message); } think(st);
  }, 500); if (nazorat.unref) nazorat.unref();
  stream('/api/bot/game/stream/' + id, async o => {
    G.seen = Date.now();
    if (o.type === 'gameFull') watch(o.state || {}); else if (o.type === 'gameState') watch(o);
    if (o.type === 'gameFull') {
      G.color = o.white && ST.me && String(o.white.id).toLowerCase() === ST.me ? R.WHITE : R.BLACK;
      G.fen = o.initialFen || 'startpos';
      { const ck = o.clock || {}; G.base = (Number(ck.initial) || 0) / 1000; G.tcTxt = Math.round(G.base / 60 * 100) / 100 + '+' + Math.round((ck.increment || 0) / 1000); G.bullet = Number(ck.initial) > 0 && Number(ck.initial) <= 60000; if (G.bullet) log('⚡ tez rejim', id, Math.round(ck.initial / 1000) + 's+' + Math.round((ck.increment || 0) / 1000)); }
      log('fen:', String(G.fen).slice(0, 120), '| variant:', o.variant && (o.variant.key || o.variant.name));
      G.opp = (G.color === R.WHITE ? o.black : o.white) || {}; G.opp = G.opp.name || G.opp.id || '?';
      log('o‘yin boshlandi', id, G.color, 'vs', G.opp);
      if (!DGMODE && G.bullet && !G.op && String(G.opp).toLowerCase() === 'colettebot' && !(o.state && o.state.moves)) { const v = pickOpening(G.opp, G.color); if (v) { G.op = v.id; log('🎯 debyut tanlandi:', v.name); } }
      const ob = G.color === R.WHITE ? o.black : o.white; G.oppElo = (ob && +ob.rating) || 0; if (!DGMODE && ob && /BOT/i.test(ob.title || '')) learnBot(G.opp);
      G.myElo = +((G.color === R.WHITE ? o.white : o.black) || {}).rating || 0;
      try { if (HOOK.full) HOOK.full(G, o); } catch (e) { log('efir', e.message); }
      if (!greeted) { greeted = true; post('/api/bot/game/' + id + '/chat', { room: 'player', text: DGMODE ? '🐉 ShashkaPRO DragonBOT — omad! Rus shashkasi: t.me/DraughtsPRObot' : KKMODE ? '🦍 ShashkaPRO King Kong — omad! Rus shashkasi: t.me/DraughtsPRObot' : '👹 ShashkaPRO Monster — omad! Rus shashkasi: t.me/DraughtsPRObot' }); }
      if (o.state) { if (o.state.status && o.state.status !== 'started' && o.state.status !== 'created') onEnd(o.state); else think(o.state); }
    } else if (o.type === 'gameState') {
      try { if (HOOK.state) HOOK.state(G, o); } catch (e) { log('efir', e.message); }
      if (o.status && o.status !== 'started' && o.status !== 'created') onEnd(o); else think(o);
    }
  }, async code => {
    // Lidraughts vaqt, taslim va durangda yakuniy holatni yubormaydi — oqimni shunchaki yopadi. Natijani o'zimiz so'raymiz.
    if (!G.done && TOKEN) {
      for (let i = 0; i < 8 && !G.done; i++) {
        await sleep(i ? 2500 : 400);
        const g = await fetchGame(id); if (!g) continue;
        if (/^(started|created)$/.test(g.status)) { if (i < 1) continue; break; }   // o'yin davom etyapti: oqim uzilgan, qaytadan ulanamiz
        onEnd({ status: g.status, winner: g.winner, moves: g.tokens != null ? g.tokens : (G.last && G.last.moves) || '' });
      }
    }
    delete ST.games[id];
    if (!G.done && TOKEN && code !== 404) setTimeout(resume, 1500);
  });
}
// bitta o'yin: { id, status, winner, white, black, we, be, fen, tc, at, tokens } — tokens: bot oqimidagi ko'rinish ("2218 1015 ...")
async function fetchGame(id, tez) {
  const x = await get('/api/game/' + id + '?with_moves=1', tez), j = x.j; if (x.s !== 200 || !j || !j.status) return null;
  const P = j.players || {}, side = k => { const p = P[k] || {}; return { id: String(p.userId || (p.user && (p.user.id || p.user.name)) || '').toLowerCase(), r: +p.rating || 0 }; }, w = side('white'), b = side('black'), ck = j.clock || {};
  return { id, status: String(j.status), winner: j.winner || null, white: w.id, black: b.id, we: w.r, be: b.r, fen: j.initialFen || 'startpos', tc: Math.round((ck.initial || 0) / 0.6) / 100 + '+' + (ck.increment || 0), at: +j.lastMoveAt || +j.createdAt || 0, variant: j.variant, tokens: typeof j.moves === 'string' ? tokensOf(j.initialFen, j.moves) : null };
}
// "22-18 18x9" (raqamli) yoki "c3-d4" → oqim tokenlari; qoidaga to'g'ri kelmasa — null
function tokensOf(fen, moves) {
  const { board, side } = parseFen(fen), out = []; let b = board, s = side;
  for (const t of String(moves || '').trim().split(/\s+/).filter(Boolean)) {
    const p = t.split(/[-x:]/).map(q => /^\d+$/.test(q) ? locToRC(+q) : /^[a-h][1-8]$/.test(q) ? sqA(q) : null); if (p.length < 2 || p.some(q => !q)) return null;
    const f = p[0], e = p[p.length - 1], m = R.getAllMoves(b, s).find(q => q.from[0] === f[0] && q.from[1] === f[1] && q.to[0] === e[0] && q.to[1] === e[1]); if (!m) return null;
    const pts = [m.from].concat(m.path && m.path.length ? m.path : [m.to]);
    for (let i = 1; i < pts.length; i++) out.push(two(rcToLoc(pts[i - 1][0], pts[i - 1][1])) + two(rcToLoc(pts[i][0], pts[i][1])));
    b = R.applyMove(b, m); s = s === R.WHITE ? R.BLACK : R.WHITE;
  }
  return out.join(' ');
}
// berilgan vaqtdan keyingi o'yinlarimiz id lari
async function idsSince(since) {
  const t = await fetchText('/api/games/user/' + encodeURIComponent(ST.name || ST.me) + '?since=' + since + '&max=200', 90000); if (!t) return null;
  return [...new Set([...String(t).matchAll(/"id":"(\w{8})"|\[Site "[^"]*\/(\w{8})[^"]*"\]/g)].map(m => m[1] || m[2]))];
}

// ---------- hodisalar va chaqiruvlar
let EVS = null, GEN = 0;
function events() {
  const gen = GEN;
  EVS = stream('/api/stream/event', async o => {
    if (o.type === 'challenge') {
      const c = o.challenge || {}, v = c.variant && c.variant.key, sp = c.speed;
      if (c.challenger && ST.me && String(c.challenger.id).toLowerCase() === ST.me) return;   // o'zimizning chaqiruvimiz
      let why = null;
      if (v !== 'russian') why = 'variant';
      else if (sp === 'correspondence') why = 'timeControl';
      else if (Object.keys(ST.games).length >= MAX_GAMES || (HOOK.busy && HOOK.busy())) why = 'later';
      if (why) { post('/api/challenge/' + c.id + '/decline', { reason: why }); log('chaqiruv rad etildi', c.id, why); }
      else { const x = await post('/api/challenge/' + c.id + '/accept'); log('chaqiruv qabul qilindi', c.id, c.challenger && c.challenger.name, x.s); }
    } else if (/challenge(Declined|Canceled)/.test(String(o.type))) { try { if (HOOK.declined) HOOK.declined(o.challenge || {}); } catch (e) {}
    } else if (o.type === 'gameStart') {
      playGame(o.game && (o.game.id || o.game.gameId));
    }
  }, async () => { await sleep(5000); if (gen === GEN && TOKEN) events(); });
}
async function autoChallenge() {
  if (process.env.LIDRAUGHTS_AUTO !== '1') return;
  const targets = String(process.env.LIDRAUGHTS_TARGETS || 'RipeCherry,Adder,coletteBOT').split(',').map(s => s.trim()).filter(Boolean);
  const [lim, inc] = String(process.env.LIDRAUGHTS_TC || '3+2').split('+').map(Number);
  let i = 0;
  for (;;) {
    await sleep(4 * 60 * 1000);
    if (Object.keys(ST.games).length || ST.analyzing || tRun()) continue;   // turnir paytida dvigatel o'z o'yinchilarimizga
    // faqat hozir onlayn bo'lgan botlarni chaqiramiz
    let online = targets;
    try { const st = await get('/api/users/status?ids=' + encodeURIComponent(targets.join(','))); if (st.s === 200 && Array.isArray(st.j)) online = targets.filter(t => st.j.some(u => String(u.id || u.name).toLowerCase() === t.toLowerCase() && u.online)); } catch (e) {}
    if (!online.length) { if (!(i++ % 6)) log('hech qaysi bot onlayn emas:', targets.join(', ')); continue; }
    const who = online[i++ % online.length];
    // har bir raqib uchun alohida vaqt: LIDRAUGHTS_TC_COLETTEBOT=0.5+0 (coletteBOT uchun sukut bo'yicha ½+0 — u tez o'yinda vaqtini tejay olmaydi)
    const tcs = process.env['LIDRAUGHTS_TC_' + who.toUpperCase()] || (!KKMODE && who.toLowerCase() === 'colettebot' ? '0.5+0' : '');
    const [l2, i2] = tcs ? tcs.split('+').map(Number) : [lim, inc];
    const x = await post('/api/challenge/' + who, { rated: process.env.LIDRAUGHTS_RATED === '0' ? 'false' : 'true', 'clock.limit': String(Math.round((Number.isFinite(l2) ? l2 : 3) * 60)), 'clock.increment': String(i2 || 0), variant: 'russian', color: 'random' });
    log('chaqiruv yuborildi →', who, x.s, x.s === 200 ? '' : (x.t || '').slice(0, 100));
  }
}
// davom etayotgan o'yinlar (server qayta ishga tushganda yoki oqim uzilganda) — qaytadan ulanamiz
async function resume() {
  try {
    const x = await get('/api/account/playing');
    const list = (x.j && x.j.nowPlaying) || [];
    for (const g of list) { const id = g.gameId || g.id; if (id && !ST.games[id]) { log('davom etayotgan o‘yinga qaytildi', id); playGame(id); } }
  } catch (e) {}
}
async function start() {
  if (!TOKEN || ST.on) return;
  ST.on = true;
  await sleep(2500);   // server qayta yonganda davom etayotgan o'yinga tezroq qaytamiz (dvigatel build paytida kompilyatsiya qilinadi)
  const a = await get('/api/account');
  if (a.s !== 200 || !a.j) { log('token xato yoki lidraughts javob bermadi:', a.s); ST.on = false; return; }
  ST.me = String(a.j.id || a.j.username || '').toLowerCase(); ST.name = String(a.j.username || a.j.id || '');
  log('ulandi:', a.j.username, a.j.title ? '(' + a.j.title + ')' : '');
  events();
  resume(); if (!start.iv) { start.iv = setInterval(() => { if (TOKEN && ST.on) resume(); }, 60000); start.iv.unref(); }
  if (!DGMODE) (async () => { const tg = String(process.env.LIDRAUGHTS_TARGETS || 'RipeCherry,Adder,coletteBOT').split(',').map(x => x.trim()).filter(Boolean); for (const t of tg) { await learnBot(t); await sleep(3000); } })();   // server qayta yonganda davom etayotgan o'yinlarga qaytamiz
  if (!start.au) { start.au = 1; autoChallenge(); }
  // Render bepul tarifida server uxlab qolmasligi uchun (bot onlayn tursin)
  const base = process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_URL || '';
  if (base) setInterval(() => { try { https.get(base.replace(/\/$/, '') + '/api/auth/config', r => r.resume()).on('error', () => {}); } catch (e) {} }, 10 * 60 * 1000).unref();
}
// 🌐 eski o'yinlarni yuklash: lidraughts'dagi o'yinlarimiz (yutqazgan/durang) → King Kong paneli → ⚡ tuzatishlar
async function importOld(max) {
  if (!TOKEN || !ST.me) return { error: 'lidraughts ulanmagan' };
  const st = require('./store.js'), imp = st.db.ldImp = st.db.ldImp || {};
  const pdn = await fetchText('/api/games/user/' + encodeURIComponent(ST.me) + '?max=' + Math.max(10, Math.min(300, max || 120)), 60000);
  if (!pdn) return { error: 'o‘yinlar yuklanmadi' };
  let add = 0, seen = 0;
  for (const g of String(pdn).split(/\n(?=\[Event )/)) {
    if (!/\[GameType "25"\]/.test(g)) continue;
    const fen = (g.match(/\[FEN "([^"]*)"\]/) || [])[1];
    if (fen && !/^W:Wa3,c3,e3,g3,b2,d2,f2,h2,a1,c1,e1,g1:Bb8,d8,f8,h8,a7,c7,e7,g7,b6,d6,f6,h6/.test(fen)) continue;
    const id = ((g.match(/\[Site "[^"]*\/([A-Za-z0-9]{8})[^"]*"\]/) || [])[1]) || ''; if (!id || imp[id]) continue;
    const res0 = (g.match(/\[Result "([^"]*)"\]/) || [])[1]; if (!res0 || res0 === '*') continue;
    const wn = String((g.match(/\[White "([^"]*)"\]/) || [])[1] || ''), bn = String((g.match(/\[Black "([^"]*)"\]/) || [])[1] || ''), meW = wn.toLowerCase() === ST.me;
    const res = res0 === '1-1' ? 'd' : ((res0 === '2-0') === meW ? 'w' : 'l');
    seen++; imp[id] = 1;
    if (res === 'w') continue;   // faqat yutqazgan va durang — xatolar shu yerda
    const mv = g.split(/\n\n/).slice(1).join(' ').match(/[a-h][1-8](?:[-x][a-h][1-8])+/g) || [];
    let b = R.startPosition(), side = R.WHITE; const steps = [];
    for (const t of mv) {
      const ps = t.split(/[-x]/).map(sqA), f = ps[0], to = ps[ps.length - 1];
      const lm = R.getAllMoves(b, side).find(x => x.from[0] === f[0] && x.from[1] === f[1] && x.to[0] === to[0] && x.to[1] === to[1]); if (!lm) break;
      const pts = [lm.from].concat(lm.path && lm.path.length ? lm.path : [lm.to]);
      for (let i = 1; i < pts.length; i++) steps.push({ from: { r: pts[i - 1][0], c: pts[i - 1][1] }, to: { r: pts[i][0], c: pts[i][1] } });
      b = R.applyMove(b, lm); side = side === R.WHITE ? R.BLACK : R.WHITE;
    }
    if (steps.length < 8) continue;
    const opp = meW ? bn : wn, kk = { uid: 'bot_kingkong', name: 'King Kong' }, op = { uid: 'ld_' + opp, name: '🌐 ' + opp };
    const tc = (g.match(/\[TimeControl "(\d+)\+(\d+)"\]/) || []);
    try { require('./kkadm.js').record({ id: 'ldold_' + id, moves: steps, white: meW ? kk : op, black: meW ? op : kk, tc: '🌐 ' + (tc[1] ? Math.round(tc[1] / 0.6) / 100 + '+' + tc[2] : '') + ' (eski)' }, res); add++; } catch (e) {}
    if (add >= (max ? Math.ceil(max / 3) : 40)) break;
  }
  const ks = Object.keys(imp); if (ks.length > 5000) ks.slice(0, 1000).forEach(k => delete imp[k]);
  st.save(); log('🌐 eski o‘yinlar yuklandi:', add, '(ko‘rildi', seen + ')');
  return { add, seen };
}
function status() { return { on: ST.on, me: ST.me, name: ST.name || ST.me, games: Object.values(ST.games).map(g => ({ id: g.id, opp: g.opp, color: g.color })), results: ST.results.slice(0, 20), log: ST.log.slice(0, 30) }; }
async function challenge(user, tc, rated) {
  const [lim, inc] = String(tc || '3+2').split('+').map(Number);
  return post('/api/challenge/' + encodeURIComponent(user), { rated: rated ? 'true' : 'false', 'clock.limit': String(Math.round((Number.isFinite(lim) ? lim : 3) * 60)), 'clock.increment': String(inc || 0), variant: 'russian', color: 'random' });
}
// kalit panelda kiritildi: hisob tekshiriladi va qayta ulanadi
async function setToken(t) {
  GEN++; try { if (EVS) EVS.destroy(); } catch (e) {} EVS = null; ST.on = false; ST.me = null; TOKEN = String(t || '');
  if (!TOKEN) return { ok: true };
  const a = await get('/api/account');
  if (a.s !== 200 || !a.j) { TOKEN = ''; return { error: a.s === 401 ? 'Kalit noto‘g‘ri yoki o‘chirilgan' : 'Lidraughts javob bermadi (' + a.s + ')' }; }
  if (a.j.title !== 'BOT') { TOKEN = ''; return { error: '«' + a.j.username + '» bot hisobi emas' }; }
  await start(); return { ok: true, me: a.j.username };
}
async function user(name) { const x = await get('/api/user/' + encodeURIComponent(name)); return x.s === 200 && x.j && x.j.username && !x.j.closed && !x.j.disabled ? { name: String(x.j.username), title: String(x.j.title || '') } : x.s === 404 || x.s === 200 ? false : null; }   // false — topilmadi, null — aloqa yo'q
async function online(name) { const x = await get('/api/users/status?ids=' + encodeURIComponent(name)); return x.s === 200 && Array.isArray(x.j) ? x.j.some(u => u.online && String(u.id || u.name).toLowerCase() === String(name).toLowerCase()) : null; }
start();
module.exports = { HOOK, setToken, online, user, post, stepsOf, hasToken: () => !!TOKEN, playing: () => Object.values(ST.games).filter(g => !g.stuck).length, status, challenge, importOld, fetchGame, idsSince, _t: { tokensOf, kkRecord, kkMove, dgMove, dgSecs, pickOpening, opResult, analyzeLoss, fixMove, FIXES, OPEN: () => OPEN, treeMove, CT: () => CTREE, locToRC, rcToLoc, parseFen, position, antiRepeat, histKeys, buildAnti, LONG, noTrade, replayKeys, learnLoss, avoidCheck, AV: () => AVOID } };
