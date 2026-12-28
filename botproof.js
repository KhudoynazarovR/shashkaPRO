'use strict';
// botproof.js — bot bilan o'yinda botning yurishini ilova yuboradi (dvigatel javobini serverdan olib). Bu yerda server o'sha javobni eslab qoladi:
// ilova boshqa yurish yuborsa, u «isbotsiz» deb belgilanadi va odam yutsa tanga berishdan oldin dvigatelda tekshiriladi.
const KK = require('./kkrules.js');
const SEEN = new Map(), KEEP = 6, MAX_USERS = 5000, CHECK = 40, LOSS = 200, DONE = 600;   // 200 = bitta dona. Bot vaqti 4 soniyadan kam qolgandagi yurish (ilovaning kuchsiz zaxira hisobi) yarim hisoblanadi

const flat = b8 => { const o = []; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const p = b8[r][c]; o.push(p === 1 ? 1 : p === 2 ? -1 : p === 3 ? 2 : p === 4 ? -2 : 0); } return o; };
const keyOf = (b, side) => (side > 0 ? 'w' : 'b') + b.join(',');

function note(uid, board, side, r) {
  if (!r || !Number.isInteger(r.from) || !Number.isInteger(r.to) || !Array.isArray(board) || board.length !== 64) return;
  uid = String(uid); const a = SEEN.get(uid) || []; SEEN.delete(uid);
  a.push({ k: keyOf(board, side), f: r.from, t: r.to }); if (a.length > KEEP) a.shift();
  SEEN.set(uid, a); if (SEEN.size > MAX_USERS) SEEN.delete(SEEN.keys().next().value);
}
// yurish boshlanishi: yagona yurish yoki dvigatel aytgan yurish — isbotlangan
function proven(uid, b, side, mv) {
  if (KK.moves(b, side).length <= 1) return true;
  if (!mv || !mv.from || !mv.to) return false;
  const f = mv.from.r * 8 + mv.from.c, t = mv.to.r * 8 + mv.to.c, cap = !!(mv.captures && mv.captures.length), k = keyOf(b, side);
  return (SEEN.get(String(uid)) || []).some(x => x.k === k && x.f === f && (cap || x.t === t));
}
// tomonning bahosi. Yagona yurishni dvigatel hisoblamaydi (0 qaytaradi) — o'zimiz yurib o'tamiz
function evalOf(move, b, side, d, done) {
  const L = KK.moves(b, side);
  if (!L.length) return done(-9999);
  if (L.length === 1 && d < 8) return evalOf(move, L[0].board, -side, d + 1, v => done(v == null ? null : -v));
  move({ board: b.slice(), side, time: 0.15, maxTime: 0.15, book: false, tbAlways: true, arena: true }, r => done(!r || r.error ? null : r.tb === 'win' ? 3000 : r.tb === 'loss' ? -3000 : r.tb === 'draw' ? 0 : Number.isFinite(r.ev) ? r.ev : null));
}
// isbotsiz yurishlar: dona yoki o'yinni berib yuboradigani ko'p bo'lsa — false. O'lchov: halol tez hisobda bunday yurish ~7%, tasodifiyda ~45%,
// shuning uchun bitta xato emas, ulushi ham qaraladi. Dvigatel tayyor bo'lmasa o'yinchi foydasiga hal qilinadi.
function check(odd, move, cb) {
  const L = (odd || []).slice(-CHECK); let i = 0, n = 0, bad = 0, big = 0;
  const end = () => cb(!((bad >= 2 && bad >= n * 0.25) || (big && n <= 8)));   // n — hali hal bo'lmagan holatdagi yurishlar, big — o'yinni birdan berib yuborgan yurish
  (function next() {
    if (i >= L.length) return end();
    const [b, a, side, lo] = L[i++];
    evalOf(move, b, side, 0, x => {
      if (x == null) return cb(true);
      if (Math.abs(x) >= DONE) return next();   // o'yin allaqachon hal bo'lgan
      n++;
      evalOf(move, a, -side, 0, y => { if (y == null) return cb(true); const d = x + y; if (d >= LOSS) { bad += lo ? 0.5 : 1; if (d >= LOSS * 2 && x > -LOSS && !lo) big = 1; } next(); });
    });
  })();
}
// g'alabani tekshirish: shubhali yurishlar va ilovada yuradigan bot vaqtdan yutqazgan o'yin (bot yurishi yuborilmay qolgan bo'lishi mumkin —
// odamning ustunligi bo'lsagina hisob). Tekshiruv kerak bo'lmasa false qaytaradi.
function need(room, winner) {
  if (!room.vsBot || room.etude || (winner !== 'white' && winner !== 'black') || ['bot_easy', 'bot_mid'].includes((room.botCfg || {}).id)) return false;
  if (/^bot(_|$)/.test(String((room[winner] || {}).uid || ''))) return false;
  return !!((room.botOdd || []).length || (room.reason === 'timeout' && !room._srvBot));
}
function verify(room, winner, cb) {
  const move = require('./kestoai.js').move;
  check(room.botOdd, move, ok => {
    if (!ok || room.reason !== 'timeout' || room._srvBot) return cb(ok);
    let s = null; try { s = require('./vrules.js').stateOf(room); } catch (e) {}
    if (!s) return cb(true);
    evalOf(move, flat(s.b), s.turn === 'white' ? 1 : -1, 0, v => cb(v == null || v <= -LOSS / 2));   // navbat botda edi: bot yutqazayotgan bo'lsa — haqiqiy g'alaba
  });
}
module.exports = { need, verify, note, proven, check, flat };
