'use strict';
// gboard.js — 🎲 guruhda tugmali doska: odamlar xabar ichidan bosib o'ynaydi.
// /doska — doska tushadi, ikki kishi joy oladi (yoki 🤖 KingKong bilan).
// Yurish ikki bosish: avval o'z donangiz, keyin boradigan katak (✳ bilan ko'rsatiladi).
// Qoidalar russian-rules.js dan (majburiy urish, uchuvchi damka, turk urishi) — bot kestoai (KingKong).
// Doska doim oq pastda turadi: bitta xabar hammaga bir xil ko'rinadi.
// Natija guruh TOP iga yoziladi (grp.record), asosiy ELO ga tegmaydi.
const G = require('./gcard.js');
const RR = require('./russian-rules.js');
const store = require('./store.js');

const PC = { w: '⚪', W: '⬜', b: '⚫', B: '⬛' };
const EMPTY = '·', LIGHT = '⠀', MARK = '✳';
const IDLE = 30 * 60e3;        // shuncha jim tursa — o'yin bekor
const BOT = { uid: 'bot_kingkong', name: 'KingKong' };
const games = new Map();       // gid -> o'yin
const esc = s => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const sq = (r, c) => 'abcdefgh'[c] + (8 - r);
const rid = () => require('crypto').randomBytes(4).toString('hex').slice(0, 6);
const nameOf = u => String((u && (u.first_name || u.username)) || 'O‘yinchi').slice(0, 16);

function nw() {
  return { id: rid(), b: RR.startPosition(), turn: RR.WHITE, w: null, k: null, sel: null, st: 'wait', over: null, at: Date.now(), chat: 0, mid: 0, ci: '', n: 0 };
}
function moves(g) { try { return RR.getAllMoves(g.b, g.turn) || []; } catch (e) { return []; } }
function seat(g, side) { return side === RR.WHITE ? g.w : g.k; }
function turnSeat(g) { return seat(g, g.turn); }

function kb(g) {
  const rows = [], mv = g.st === 'play' ? moves(g) : [];
  const tg = g.sel ? mv.filter(m => m.from[0] === g.sel[0] && m.from[1] === g.sel[1]).map(m => m.to) : [];
  for (let r = 0; r < 8; r++) {
    const row = [];
    for (let c = 0; c < 8; c++) {
      const dark = (r + c) % 2 === 1;
      if (!dark) { row.push({ text: LIGHT, callback_data: 'g:gb:' + g.id + ':n' }); continue; }
      const p = g.b[r][c], hit = tg.some(t => t[0] === r && t[1] === c);
      row.push({ text: hit ? MARK : (p ? (PC[p] || EMPTY) : EMPTY), callback_data: 'g:gb:' + g.id + ':' + r + c });
    }
    rows.push(row);
  }
  if (g.st === 'wait') {
    rows.push([{ text: (g.w ? '✅ ' : '') + '⚪ Oq', callback_data: 'g:gb:' + g.id + ':jw' },
               { text: (g.k ? '✅ ' : '') + '⚫ Qora', callback_data: 'g:gb:' + g.id + ':jb' }]);
    rows.push([{ text: '🤖 KingKong bilan', callback_data: 'g:gb:' + g.id + ':bot' },
               { text: '✖ Bekor', callback_data: 'g:gb:' + g.id + ':x' }]);
  } else if (g.st === 'play') {
    rows.push([{ text: '🏳 Taslim', callback_data: 'g:gb:' + g.id + ':gv' },
               { text: '🤝 Durang', callback_data: 'g:gb:' + g.id + ':dr' }]);
  } else {
    rows.push([{ text: '🔄 Yangi doska', callback_data: 'g:gb:' + g.id + ':new' }]);
  }
  return { inline_keyboard: rows };
}
function head(g) {
  const w = g.w ? esc(g.w.name) : '—', k = g.k ? esc(g.k.name) : '—';
  let t = '🎲 <b>Doska</b>\n⚪ ' + w + '   ⚫ ' + k + '\n';
  if (g.st === 'wait') return t + 'Joy oling — tugmani bosing.';
  if (g.st === 'over') return t + (g.over || 'Tugadi');
  const who = turnSeat(g);
  t += (g.turn === RR.WHITE ? '⚪ ' : '⚫ ') + esc(who ? who.name : '') + ' yuradi · ' + Math.ceil(g.n / 2 + 0.5) + '-yurish';
  if (g.sel) t += '\nTanlandi: <b>' + sq(g.sel[0], g.sel[1]) + '</b> — ✳ katakni bosing';
  if (moves(g).some(m => (m.captures || []).length)) t += '\n⚠️ Urish majburiy';
  return t;
}
const draw = g => G.tg('editMessageText', { chat_id: g.chat, message_id: g.mid, parse_mode: 'HTML', text: head(g), reply_markup: kb(g) });

function finish(g, txt, winner) {
  g.st = 'over'; g.over = txt; g.sel = null;
  if (winner !== undefined && g.ci && g.w && g.k) {
    try { require('./grp.js').record(g.ci, { white: g.w, black: g.k, winner }); } catch (e) { console.log('[gboard]', e.message); }
  }
}
function endIfNoMoves(g) {
  if (moves(g).length) return false;
  const win = g.turn === RR.WHITE ? 'black' : 'white', s = win === 'white' ? g.w : g.k;
  finish(g, '🏁 G‘olib: <b>' + esc(s ? s.name : '') + '</b> — raqibda yurish qolmadi', win);
  return true;
}
// 🤖 KingKong yurishi
function botMove(g) {
  const flat = []; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const p = g.b[r][c]; flat.push(p === 'w' ? 1 : p === 'b' ? -1 : p === 'W' ? 2 : p === 'B' ? -2 : 0); }
  const side = g.turn === RR.WHITE ? 1 : -1, L = moves(g);
  const play = m => { apply(g, m); draw(g); };
  let done = false;
  const tm = setTimeout(() => { if (!done) { done = true; play(L[Math.floor(Math.random() * L.length)]); } }, 9000);
  try {
    require('./kestoai.js').move({ board: flat, side, time: 5, maxTime: 5, kk: true, book: true, tbAlways: true }, r => {
      if (done) return; done = true; clearTimeout(tm);
      let m = null;
      if (r && typeof r.from === 'number') m = L.find(x => x.from[0] * 8 + x.from[1] === r.from && x.to[0] * 8 + x.to[1] === r.to);
      play(m || L[Math.floor(Math.random() * L.length)]);
    });
  } catch (e) { if (!done) { done = true; clearTimeout(tm); play(L[Math.floor(Math.random() * L.length)]); } }
}
function apply(g, m) {
  g.b = RR.applyMove(g.b, m); g.n++; g.sel = null; g.at = Date.now();
  g.turn = g.turn === RR.WHITE ? RR.BLACK : RR.WHITE;
  if (endIfNoMoves(g)) return;
  const nx = turnSeat(g);
  if (nx && nx.uid === BOT.uid) setTimeout(() => { try { botMove(g); } catch (e) { console.log('[gboard]', e.message); } }, 400);
}

const ans = (q, text, alert) => G.tg('answerCallbackQuery', { callback_query_id: q.id, text: text || '', show_alert: !!alert });

async function onCallback(q, d, uid) {
  const g = games.get(d[2]);
  if (!g) return ans(q, 'Bu doska eskirgan — /doska yozing'), true;
  const a = d[3] || '', u = { uid: String(uid), name: nameOf(q.from) };
  if (!g.ci) g.ci = q.chat_instance || '';
  if (a === 'n') return ans(q, ''), true;

  if (g.st === 'wait') {
    if (a === 'x') { if (g.w && g.w.uid !== u.uid && g.k) return ans(q, 'Boshqa o‘yinchi joy olgan'), true; games.delete(g.id); G.tg('deleteMessage', { chat_id: g.chat, message_id: g.mid }); return ans(q, 'Bekor qilindi'), true; }
    if (a === 'bot') {
      if (!g.w && !g.k) g.w = u; else if (g.w && g.w.uid === u.uid) { } else if (!g.w) g.w = u;
      if (g.w && g.w.uid === u.uid) g.k = BOT; else return ans(q, 'Joylar band'), true;
      g.st = 'play'; g.at = Date.now(); await draw(g); return ans(q, 'KingKong bilan o‘ynaysiz'), true;
    }
    if (a === 'jw' || a === 'jb') {
      const mine = a === 'jw' ? 'w' : 'k', other = a === 'jw' ? 'k' : 'w';
      if (g[mine] && g[mine].uid === u.uid) return ans(q, 'Siz allaqachon shu tomondasiz'), true;
      if (g[mine]) return ans(q, 'Bu tomon band'), true;
      if (g[other] && g[other].uid === u.uid) return ans(q, 'Siz boshqa tomondasiz'), true;
      g[mine] = u;
      if (g.w && g.k) { g.st = 'play'; g.at = Date.now(); }
      await draw(g); return ans(q, g.st === 'play' ? 'Boshladik!' : 'Joy oldingiz — raqib kutilmoqda'), true;
    }
    return ans(q, 'Avval joy oling'), true;
  }
  if (g.st === 'over') {
    if (a === 'new') { const n2 = nw(); n2.chat = g.chat; n2.ci = g.ci; games.set(n2.id, n2); const r = await G.tg('sendMessage', { chat_id: g.chat, parse_mode: 'HTML', text: head(n2), reply_markup: kb(n2) }); if (r && r.ok) { n2.mid = r.result.message_id; } return ans(q, ''), true; }
    return ans(q, 'O‘yin tugagan'), true;
  }

  // o'yin ketyapti
  const me = turnSeat(g), mine = (g.w && g.w.uid === u.uid) || (g.k && g.k.uid === u.uid);
  if (a === 'gv') {
    if (!mine) return ans(q, 'Faqat o‘yinchilar'), true;
    const win = (g.w && g.w.uid === u.uid) ? 'black' : 'white', s = win === 'white' ? g.w : g.k;
    finish(g, '🏳 Taslim · G‘olib: <b>' + esc(s ? s.name : '') + '</b>', win); await draw(g); return ans(q, ''), true;
  }
  if (a === 'dr') {
    if (!mine) return ans(q, 'Faqat o‘yinchilar'), true;
    if (g.k && g.k.uid === BOT.uid) return ans(q, 'Bot durangga rozi emas'), true;
    g.dr = g.dr || {}; g.dr[u.uid] = 1;
    if (Object.keys(g.dr).length >= 2) { finish(g, '🤝 Durang', null); await draw(g); return ans(q, ''), true; }
    return ans(q, 'Durang taklif qilindi — raqib tasdiqlasin'), true;
  }
  if (!/^\d\d$/.test(a)) return ans(q, ''), true;
  if (!me || me.uid !== u.uid) return ans(q, mine ? 'Navbat raqibda' : 'Siz bu o‘yinda emassiz'), true;
  const r = +a[0], c = +a[1], mv = moves(g);

  if (g.sel) {
    if (g.sel[0] === r && g.sel[1] === c) { g.sel = null; await draw(g); return ans(q, 'Bekor qilindi'), true; }
    const m = mv.find(x => x.from[0] === g.sel[0] && x.from[1] === g.sel[1] && x.to[0] === r && x.to[1] === c);
    if (m) { apply(g, m); await draw(g); return ans(q, ''), true; }
  }
  if (mv.some(x => x.from[0] === r && x.from[1] === c)) { g.sel = [r, c]; await draw(g); return ans(q, sq(r, c)), true; }
  return ans(q, mv.some(x => (x.captures || []).length) ? 'Urish majburiy' : 'Bu dona yura olmaydi'), true;
}
// /doska
async function cmd(msg) {
  if (!msg.chat || msg.chat.type === 'private') return G.tg('sendMessage', { chat_id: msg.chat.id, text: 'Tugmali doska guruh uchun — guruhda /doska yozing.' });
  const g = nw(); g.chat = msg.chat.id; games.set(g.id, g);
  const r = await G.tg('sendMessage', { chat_id: g.chat, parse_mode: 'HTML', text: head(g), reply_markup: kb(g) });
  if (r && r.ok) g.mid = r.result.message_id; else games.delete(g.id);
}
setInterval(() => { const t = Date.now(); for (const [id, g] of games) if (t - g.at > IDLE) games.delete(id); }, 5 * 60e3).unref();

module.exports = { cmd, onCallback, games };
