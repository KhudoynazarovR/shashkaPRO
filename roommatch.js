'use strict';
// roommatch.js — Match (1–10): bitta pozitsiya ikki marta, ranglar almashib o'ynaladi. gamesTotal = match soni × 2.
// Hisob uid bo'yicha room.pts da, o'ynalgan o'yinlar room.played da. rooms.js, gcard.js va grp.js shu yerdan foydalanadi.
const MAX = 10;
const NOMOVE_MS = 60000;      // matchdagi har o'yinda birinchi yurish uchun vaqt
const GAP_MS = 5000;          // o'yinlar orasi
const GAP_ADMIN_MS = 30000;   // sharhlovchi admin xonada bo'lsa
const isMatch = r => !!(r && (r.gamesTotal || 1) > 1 && !r.arena && !r.locked);
const okGames = n => n === 1 || (Number.isInteger(n) && n >= 2 && n <= MAX * 2 && n % 2 === 0);
const pts = (r, seat) => (seat && r.pts && r.pts[seat.uid]) || 0;
const over = r => isMatch(r) && (!!r.matchDone || (r.played || 0) >= r.gamesTotal);
const pending = r => isMatch(r) && !!r.finished && !over(r);   // o'yin tugagan, match davom etadi
// match (yoki oddiy o'yin) tugadimi — sharh va tomoshabinlar chati o'yinchilarga shundan keyin ochiladi
const open = r => !!r.finished && (!isMatch(r) || over(r));
// match g'olibi hozirgi ranglar bo'yicha: 'white' | 'black' | 'draw'
function leader(r) { const a = pts(r, r.white), b = pts(r, r.black); return a > b ? 'white' : b > a ? 'black' : 'draw'; }
function add(r, winner) {   // tugagan o'yinni hisobga qo'shadi
  const wu = r.white.uid, bu = r.black.uid;
  r.pts = r.pts || {}; r.pts[wu] = r.pts[wu] || 0; r.pts[bu] = r.pts[bu] || 0;
  if (r.reason === 'abort' && !(r.played || 0)) { r.matchDone = true; return; }   // birinchi o'yin boshlanmay bekor qilindi — match ham bekor
  if (winner === 'white') r.pts[wu]++; else if (winner === 'black') r.pts[bu]++; else { r.pts[wu] += 0.5; r.pts[bu] += 0.5; }
  r.played = (r.played || 0) + 1;
  const left = r.gamesTotal - r.played, loser = winner === 'white' ? bu : winner === 'black' ? wu : null;
  // bir o'yinchi ketma-ket ikki o'yinda yurish qilmadi — kelmagan hisoblanadi, qolgan o'yinlar raqibga
  if (loser && (r.plies || 0) < 2 && /^(timeout|noshow|abandon)$/.test(r.reason || '')) {
    if (r.missed === String(loser)) { r.pts[loser === wu ? bu : wu] += left; r.matchDone = true; r.matchWalk = true; return; }
    r.missed = String(loser);
  } else r.missed = null;
  if (left <= 0 || Math.abs(r.pts[wu] - r.pts[bu]) > left) r.matchDone = true;   // quvib yetib bo'lmaydi
}
function reset(r) { r.played = 0; r.pts = {}; r.matchDone = false; r.matchWalk = false; r.missed = null; r.noteSaved = null; r.matchPaused = false; }
const num = x => String(x).replace('.', ',');
function title(r) { const p = Math.min(r.played || 0, r.gamesTotal - 1), g = r.finished ? Math.max(0, (r.played || 0) - 1) : p; return 'Match ' + (Math.floor(g / 2) + 1) + '/' + r.gamesTotal / 2 + ' · ' + (g % 2 + 1) + '-o‘yin'; }
module.exports = { MAX, NOMOVE_MS, GAP_MS, GAP_ADMIN_MS, isMatch, okGames, pts, over, pending, open, leader, add, reset, num, title };
