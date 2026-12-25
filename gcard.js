'use strict';
// gcard.js — guruhga tushadigan "doska kartasi" (inline rejim): rasm + jonli yangilanish.
// /api/gcard/<xona>.jpg — joriy pozitsiya rasmi. Inline xabar yuborilgach (chosen_inline_result),
// xonadagi har o'zgarishda xabar rasmi va yozuvi yangilanadi (editMessageMedia, ~3 s da bir marta).
const svgBoard = require('./puzimg.js').svgBoard, pcImgs = require('./puzimg.js').pcImgs;
const BASE = () => (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');
const msgs = new Map();   // xona -> { imid, from, at, last, tmr, ver, done }
const cache = new Map();  // kalit -> jpeg (eng ko'pi 100 ta)
try { require('./memguard.js').reg('karta_jpg', cache); } catch (e) {}
let ROOMS = null;

function tg(method, params) {
  const T = process.env.BOT_TOKEN; if (!T) return Promise.resolve(null);
  if (params && params._cat) { try { if (!require('./notify.js').decorate(params)) return Promise.resolve(null); } catch (e) { delete params._cat; } }   // 🔔 xabar turlari
  return fetch('https://api.telegram.org/bot' + T + '/' + method, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params), ...(/^(editMessageText|editMessageReplyMarkup|answerCallbackQuery)$/.test(method) ? { signal: AbortSignal.timeout(method === 'answerCallbackQuery' ? 6000 : 8000) } : {}) }).then(r => r.json()).catch(() => null);
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }
function startBoard(room) {
  const b = Array.from({ length: 8 }, () => Array(8).fill(null));
  const o = room && room.opening && room.opening.board;
  if (o) { let k = 0; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { if ((r + c) % 2 !== 1) continue; const ch = o.charAt(k++); b[r][c] = 'wbWB'.includes(ch) && ch ? ch : null; } return b; }
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) b[r][c] = r < 3 ? 'b' : r > 4 ? 'w' : null;
  return b;
}
function boardOf(room) {   // yurishlarni qayta o'ynab joriy pozitsiya
  if (!room) return startBoard(null);
  if (room.dr && room.dr.b) return room.dr.b;
  const b = startBoard(room);
  for (const mv of room.moves || []) {
    if (!mv || !mv.from || !mv.to) continue;
    let p = b[mv.from.r][mv.from.c]; b[mv.from.r][mv.from.c] = null;
    for (const x of mv.captures || []) b[x.r][x.c] = null;
    if (p === 'w' && mv.to.r === 0) p = 'W'; if (p === 'b' && mv.to.r === 7) p = 'B';
    b[mv.to.r][mv.to.c] = p;
  }
  return b;
}
const MT = require('./roommatch.js');
const NUM = { w: 1, b: 2, W: 3, B: 4 };
function info(room, from) {
  const w = room && room.white ? room.white.name : null, k = room && room.black ? room.black.name : null;
  const mt = !!(w && k) && MT.isMatch(room), gap = mt && MT.pending(room);   // match: bitta karta, hisob yangilanib boradi
  const st = !room || !w || !k ? 'wait' : room.finished && !gap ? 'over' : 'live';
  const wr = room && (mt ? MT.leader(room) : room.winner);
  let win = null; if (st === 'over') win = wr === 'white' ? w : wr === 'black' ? k : null;
  let v = 0; if (room && room.members) for (const id of room.members) { if (!(room.white && room.white.clientId === id) && !(room.black && room.black.clientId === id)) v++; }
  return { w, k, st, win, v, tc: room ? room.tc : '', turn: room ? room.turn : 'white', n: room ? Math.ceil((room.plies || 0) / 2) : 0, from, gap, mt: mt ? MT.title(room) : '', sc: mt ? MT.num(MT.pts(room, room.white)) + ' – ' + MT.num(MT.pts(room, room.black)) : '' };
}
async function render(roomId, from) {
  const room = ROOMS && ROOMS.get(roomId), I = info(room, from);
  const key = roomId + ':' + (room ? (room.moves || []).length + ':' + I.st + ':' + I.w + ':' + I.k + ':' + I.v + ':' + (I.mt ? I.mt + I.sc + I.gap : '') : 'x') + ':' + from;
  if (cache.has(key)) return cache.get(key);
  const sharp = require('sharp');
  const bd = boardOf(room).map(r => r.map(x => NUM[x] || 0));
  const inner = svgBoard(bd, 'w', null).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const F = 'DejaVu Sans,sans-serif';
  const pl = (y, nm, col, on, sub) => '<g transform="translate(730 ' + y + ')"><rect width="250" height="96" rx="18" fill="' + (on ? '#2b3a6b' : '#1c2547') + '" stroke="' + (on ? '#ffd54f' : '#33406e') + '" stroke-width="3"/><circle cx="46" cy="48" r="26" fill="url(#' + col + ')" stroke="#000" stroke-width="2"/>' +
    '<text x="86" y="44" font-size="' + (String(nm).length > 9 ? 21 : 26) + '" font-weight="700" fill="#fff" font-family="' + F + '">' + esc(String(nm).slice(0, 16)) + '</text><text x="86" y="74" font-size="18" fill="#9fb0d8" font-family="' + F + '">' + esc(sub) + '</text></g>';
  const wt = I.w || (!room && from ? from : 'Kutilmoqda…'), bk = I.k || 'Kutilmoqda…';
  const live = I.st === 'live';
  let badge = '', bc = '#2e9d3a';
  if (I.st === 'wait') badge = '▶ O‘YIN';
  else if (live) { badge = 'JONLI'; bc = '#c62828'; }
  else { badge = I.win ? 'G‘OLIB' : 'DURANG'; bc = '#b7791f'; }
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1000" height="700"><defs><linearGradient id="bgx" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#18224a"/><stop offset="1" stop-color="#0a0f26"/></linearGradient>' +
    '<radialGradient id="wpx" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#bdbdbd"/></radialGradient><radialGradient id="bpx" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#8a8a8a"/><stop offset="1" stop-color="#0b0b0b"/></radialGradient></defs>' +
    '<rect width="1000" height="700" fill="url(#bgx)"/><g transform="translate(2 2)">' + inner + '</g>' +
    '<text x="855" y="70" font-size="34" font-weight="800" fill="#ffd54f" text-anchor="middle" font-family="' + F + '">ShashkaPRO</text>' +
    '<text x="855" y="104" font-size="20" fill="#cbd5f5" text-anchor="middle" font-family="' + F + '">Rus shashkasi' + (I.tc ? ' · ' + esc(I.tc) : '') + '</text>' +
    pl(170, bk, 'bpx', live && I.turn === 'black', I.st === 'over' ? (I.win && I.win === I.k ? '★ g‘olib' : '') : live && I.turn === 'black' ? 'navbat' : '') +
    '<text x="855" y="330" font-size="26" text-anchor="middle" fill="#cbd5f5" font-family="' + F + '">' + (live ? I.n + '-yurish' + (I.v ? ' · ' + I.v + ' tomosha' : '') : I.st === 'over' ? (I.win ? '★ ' + esc(I.win.slice(0, 14)) : 'Durang') : 'vs') + '</text>' +
    (I.mt ? '<text x="855" y="366" font-size="30" font-weight="800" text-anchor="middle" fill="#ffd54f" font-family="' + F + '">' + esc(I.sc.split(' – ').reverse().join(' – ')) + '</text><text x="855" y="396" font-size="18" text-anchor="middle" fill="#9fb0d8" font-family="' + F + '">' + esc(I.st === 'over' ? 'Match tugadi' : I.mt) + '</text>' : '') +
    pl(420, wt, 'wpx', live && I.turn === 'white', I.st === 'over' ? '' : live && I.turn === 'white' ? 'navbat' : '') +
    '<rect x="740" y="575" width="230" height="80" rx="20" fill="' + bc + '"/>' + (live ? '<circle cx="785" cy="615" r="11" fill="#fff"/>' : '') +
    '<text x="' + (live ? 870 : 855) + '" y="626" font-size="30" font-weight="800" fill="#fff" text-anchor="middle" font-family="' + F + '">' + badge + '</text></svg>';
  const buf = await sharp(Buffer.from(svg)).jpeg({ quality: 86 }).toBuffer();
  cache.set(key, buf); if (cache.size > 100) cache.delete(cache.keys().next().value);
  return buf;
}
function url(roomId, from, v) { const b = BASE(); return b ? b + '/api/gcard/' + roomId + '.jpg?f=' + encodeURIComponent(from || '') + '&v=' + (v || 0) : ''; }
function caption(roomId, from) {
  const room = ROOMS && ROOMS.get(roomId), I = info(room, from), tc = I.tc ? ' · ⏱ ' + esc(I.tc) : '';
  const vt = room && room.votes ? Object.values(room.votes) : [], vw = vt.filter(x => x === 'w').length, vb = vt.length - vw;
  if (I.st === 'wait') {
    const who = room && (room.white || room.black), side = room && room.white ? '⚫ qora' : '⚪ oq';
    return '♟ <b>' + esc(from || (who && who.name) || 'Kimdir') + '</b> shashka o‘ynashga chaqiryapti!' + tc + '\nBosing — ' + side + ' bilan raqib bo‘lasiz. Qolganlar tomosha qiladi 👁';
  }
  if (I.st === 'live' && I.mt) return '🔴 <b>' + esc(I.mt) + '</b>' + (I.gap ? ' tugadi, tanaffus' : ' · ' + I.n + '-yurish') + tc + (I.v ? ' · ' + I.v + ' tomosha' : '') + '\n⚪ ' + esc(I.w) + ' <b>' + I.sc + '</b> ' + esc(I.k) + ' ⚫' + (vt.length ? '\n🗳 Kim yutadi? ⚪ ' + vw + ' · ⚫ ' + vb : '');
  if (I.st === 'live') return '🔴 <b>Jonli</b>: ⚪ ' + esc(I.w) + ' — ⚫ ' + esc(I.k) + ' · ' + I.n + '-yurish' + tc + (I.v ? ' · ' + I.v + ' tomosha' : '') + (vt.length ? '\n🗳 Kim yutadi? ⚪ ' + vw + ' · ⚫ ' + vb : '\n🗳 Kim yutadi? Ovoz bering — topganlarga +5 💰');
  if (I.mt) return '🏁 Match tugadi: ' + (I.win ? '🏆 G‘olib — <b>' + esc(I.win) + '</b>' : '🤝 durang') + '\n⚪ ' + esc(I.w) + ' <b>' + I.sc + '</b> ' + esc(I.k) + ' ⚫' + (vt.length ? '\n🗳 To‘g‘ri topganlar +5 💰 oldi' : '');
  return '🏁 O‘yin tugadi: ' + (I.win ? '🏆 G‘olib — <b>' + esc(I.win) + '</b>' : '🤝 durang') + '\n⚪ ' + esc(I.w) + ' — ⚫ ' + esc(I.k) + (vt.length ? '\n🗳 To‘g‘ri topganlar +5 💰 oldi' : '');
}
function markup(link, roomId) {
  const room = ROOMS && ROOMS.get(roomId), I = info(room, '');
  if (I.st === 'wait') return { inline_keyboard: [[{ text: '▶ O‘yinga kirish', url: link }]] };
  if (I.st === 'live') {
    const vt = room.votes ? Object.values(room.votes) : [], vw = vt.filter(x => x === 'w').length;
    const rows = [[{ text: (room.moves || []).length ? '👁 Tomosha qilish' : '▶ O‘yinga kirish', url: link }]];
    if ((room.plies || 0) < 20 && !(I.mt && room.played)) rows.push([{ text: '⚪ ' + String(I.w).slice(0, 12) + ' yutadi · ' + vw, callback_data: 'g:v:' + roomId + ':w' }, { text: '⚫ ' + String(I.k).slice(0, 12) + ' yutadi · ' + (vt.length - vw), callback_data: 'g:v:' + roomId + ':b' }]);
    return { inline_keyboard: rows };
  }
  return { inline_keyboard: [[{ text: '🔁 Revansh', callback_data: 'g:r:' + roomId }, { text: '📊 TOP 50', callback_data: 'g:t:' + roomId }]] };
}
// inline natijasi tanlandi — xabarni kuzatamiz
let API = null;
function parseOpt(q) {   // "3+2 qora" -> { tc, col }
  q = String(q || '').toLowerCase();
  const m = /(\d{1,2}(?:\.\d)?)\s*\+\s*(\d{1,2})/.exec(q), col = /qora|black|черн|чёрн|⚫/.test(q) ? 'b' : /tasodif|random|случ|🎲/.test(q) ? 'r' : 'w';
  return { tc: m ? m[1] + '+' + m[2] : '', col };
}
function chosen(roomId, imid, from, link, uid, tc, col) {
  if (!roomId || !imid) return;
  msgs.set(roomId, { imid, from, link, at: Date.now(), ver: 0, last: 0 });
  // chaqiruvchi taniladi: tanlangan rangdagi o'rindiq uniki, boshqalar "Qo'shilish" bilan raqib bo'ladi
  try {
    if (API && uid) {
      if (col === 'r') col = Math.random() < 0.5 ? 'w' : 'b';
      const seat = { uid: String(uid), name: String(from || 'O‘yinchi').slice(0, 20) }, o = { tc: tc || undefined };
      if (col === 'b') o.black = seat; else o.white = seat;
      const room = API.create(roomId, o); if (room && !(room.white && room.black)) { room.inline = true; room.casual = true; }
    }
  } catch (e) { console.log('[gcard]', e.message); }
}
function edit(room, m) {
  m.last = Date.now(); m.ver++;
  const u = url(room.id, m.from, m.ver + '_' + (room.moves || []).length); if (!u) return;
  tg('editMessageMedia', { inline_message_id: m.imid, media: { type: 'photo', media: u }, reply_markup: markup(m.link, room.id) });
}
function touch(room) {   // rooms.js dan: xonada o'zgarish bo'ldi
  const m = room && msgs.get(room.id); if (!m || m.done) return;
  if (!room.finished && !(room.white && room.black) && !(room.moves && room.moves.length)) return;
  const end = MT.open(room);
  if (end && !m.fin) { m.fin = true; try { require('./grp.js').gameOver(MT.isMatch(room) ? Object.assign({}, room, { winner: MT.leader(room) }) : room, m); } catch (e) { console.log('[grp]', e.message); } }
  if (m.tmr) return;
  const wait = Math.max(0, 3000 - (Date.now() - m.last));
  m.tmr = setTimeout(() => { m.tmr = null; edit(room, m); if (MT.open(room)) m.done = true; }, wait);
}
function now(room) { const m = room && msgs.get(room.id); if (m) { if (m.tmr) { clearTimeout(m.tmr); m.tmr = null; } edit(room, m); } }   // darhol yangilash (ovoz berilganda)
function msgOf(roomId) { return msgs.get(roomId); }
function move(oldId, newId) { const m = msgs.get(oldId); if (!m) return null; msgs.delete(oldId); const n = Object.assign({}, m, { at: Date.now(), ver: m.ver + 1, done: false, fin: false, tmr: null, link: m.mkLink ? m.mkLink(newId) : m.link }); msgs.set(newId, n); return n; }
setInterval(() => { const t = Date.now(); for (const [k, m] of msgs) if (t - m.at > 12 * 3600e3) msgs.delete(k); }, 600e3).unref();
// ================= 🧠 Xotira kartasi (guruhga)
function MR() { try { return require('./memroom.js').rooms; } catch (e) { return null; } }
function mmInfo(r) {
  const P = r ? r.p : [], S = r && r.S;
  const st = !r || r.status === 'wait' ? 'wait' : r.status === 'over' ? 'over' : 'live';
  const found = S ? Object.keys(S.done).length / 2 : 0;
  let v = r && r.watch ? r.watch.size : 0;
  return { st, a: P[0] ? P[0].name : '', b: P[1] ? P[1].name : '', sa: S ? S.sc[0] : 0, sb: S ? S.sc[1] : 0, turn: S ? S.turn : 0, win: r ? r.winner : null, size: r ? r.size : '4x6', tc: r ? r.tc : 0, found, v };
}
function tcTxt(tc) { return typeof tc === 'string' && tc.indexOf('+') > 0 ? tc : tc > 0 ? tc + ' s' : tc < 0 ? '⚡ ' + (-tc / 60) + ' daq' : 'vaqtsiz'; }   // '2+2' — har o'yinchining o'z soati
// emoji rasmlari (public/img/emo/<kod>.png) — server emoji shriftini chiza olmaydi
const EMO = new Map();
function emo(s) {
  const k = Array.from(String(s)).map(c => c.codePointAt(0).toString(16)).filter(h => h !== 'fe0f').join('-');
  if (EMO.has(k)) return EMO.get(k);
  let v = null; try { v = 'data:image/png;base64,' + require('fs').readFileSync(require('path').join(__dirname, 'public', 'img', 'emo', k + '.png')).toString('base64'); } catch (e) {}
  EMO.set(k, v); return v;
}
async function mmRender(codeX, from, romQ) {
  const r = MR() && MR().get(codeX), I = mmInfo(r); if (!r && from) I.a = from;
  const rom = r ? r.theme === 'romantic' : !!romQ;
  const DEMO = r && r.S ? {} : rom ? { 0: ['🌹', 1], 5: ['🌹', 1], 2: ['💌', 0], 9: ['🦋', 0], 14: ['🧸', 2], 19: ['🧸', 2], 22: ['💍', 0], 11: ['🌷', 0] } : { 0: ['🦊', 1], 5: ['🦊', 1], 2: ['🐼', 0], 9: ['🐸', 0], 14: ['🐱', 2], 19: ['🐱', 2], 22: ['🦁', 0] };
  const key = 'mm:' + codeX + ':' + (from || '') + ':' + (rom ? 'r' : '') + ':' + I.st + ':' + I.sa + ':' + I.sb + ':' + I.turn + ':' + I.found + ':' + I.v + ':' + I.a + ':' + I.b + ':' + (r && r.S ? r.S.up.join(',') : '');
  if (cache.has(key)) return cache.get(key);
  const sharp = require('sharp'), F = 'DejaVu Sans,sans-serif';
  const [w, h] = (I.size || '4x6').split('x').map(Number), S = r && r.S;
  const cell = Math.floor(Math.min(680 / w, 680 / h)), ox = 10 + (680 - cell * w) / 2, oy = 10 + (680 - cell * h) / 2;
  let g = '';
  for (let i = 0; i < w * h; i++) {
    const x = ox + (i % w) * cell + 4, y = oy + Math.floor(i / w) * cell + 4, z = cell - 8;
    let d = S && S.done[i], up = S && S.up.includes(i), sym = S ? S.deck[i] : null;
    if (!S && DEMO[i]) { sym = DEMO[i][0]; d = DEMO[i][1]; up = !d; }   // taklif kartasi: bir nechta karta ochiq (o'yin nima ekani ko'rinsin)
    const im = sym && emo(sym);
    if (im && (d || up)) { g += '<rect x="' + x + '" y="' + y + '" width="' + z + '" height="' + z + '" rx="12" fill="' + (d === 1 ? '#c8f7c5' : d === 2 ? '#ffd9cf' : '#fdf6e3') + '" stroke="' + (d === 1 ? '#3fa34d' : d === 2 ? '#e0533d' : '#ffd54f') + '" stroke-width="5"/><image href="' + im + '" x="' + (x + z * .17) + '" y="' + (y + z * .17) + '" width="' + (z * .66) + '" height="' + (z * .66) + '"/>'; continue; }
    if (d) g += '<rect x="' + x + '" y="' + y + '" width="' + z + '" height="' + z + '" rx="12" fill="' + (d === 1 ? '#3fa34d' : '#e0533d') + '"/><path d="M' + (x + z * .28) + ' ' + (y + z * .52) + ' l' + (z * .16) + ' ' + (z * .16) + ' l' + (z * .3) + ' -' + (z * .32) + '" stroke="#fff" stroke-width="' + (z * .09) + '" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
    else if (up) g += '<rect x="' + x + '" y="' + y + '" width="' + z + '" height="' + z + '" rx="12" fill="#fdf6e3" stroke="#ffd54f" stroke-width="4"/><text x="' + (x + z / 2) + '" y="' + (y + z * .66) + '" font-size="' + (z * .5) + '" text-anchor="middle" fill="#7a5a10" font-family="' + F + '">?</text>';
    else if (rom) { const cx = x + z / 2, cy = y + z * .54, k = z * .2; g += '<rect x="' + x + '" y="' + y + '" width="' + z + '" height="' + z + '" rx="12" fill="url(#cb)" stroke="#ffffff" stroke-width="2"/><path d="M' + cx + ' ' + (cy + k * 1.1) + ' C' + (cx - k * 2.2) + ' ' + (cy - k * .3) + ' ' + (cx - k * 1.1) + ' ' + (cy - k * 1.9) + ' ' + cx + ' ' + (cy - k * .8) + ' C' + (cx + k * 1.1) + ' ' + (cy - k * 1.9) + ' ' + (cx + k * 2.2) + ' ' + (cy - k * .3) + ' ' + cx + ' ' + (cy + k * 1.1) + ' Z" fill="#ff4d8d"/>'; }
    else g += '<rect x="' + x + '" y="' + y + '" width="' + z + '" height="' + z + '" rx="12" fill="url(#cb)" stroke="#ffffff33" stroke-width="2"/><text x="' + (x + z / 2) + '" y="' + (y + z * .64) + '" font-size="' + (z * .42) + '" text-anchor="middle" fill="#ffffff40" font-family="' + F + '">♛</text>';
  }
  const live = I.st === 'live';
  const pl = (y, nm, sc, col, on, crown) => '<g transform="translate(730 ' + y + ')"><rect width="250" height="96" rx="18" fill="' + (rom ? (on ? '#ffffff33' : '#ffffff1f') : on ? '#2b3a6b' : '#1c2547') + '" stroke="' + (on ? '#ffd54f' : rom ? '#ffffff55' : '#33406e') + '" stroke-width="3"/><circle cx="40" cy="48" r="20" fill="' + col + '"/>' +
    '<text x="72" y="44" font-size="' + (String(nm || 'Kutilmoqda…').length > 9 ? 18 : 25) + '" font-weight="700" fill="#fff" font-family="' + F + '">' + esc(String(nm || 'Kutilmoqda…').slice(0, 14)) + '</text><text x="72" y="78" font-size="24" font-weight="800" fill="#ffd54f" font-family="' + F + '">' + (I.st === 'wait' ? '' : sc + ' juftlik') + (crown ? '  ★' : '') + '</text></g>';
  const badge = I.st === 'wait' ? '▶ O‘YIN' : live ? 'JONLI' : I.win === -1 ? 'DURANG' : 'G‘OLIB', bc = I.st === 'wait' ? '#2e9d3a' : live ? '#c62828' : '#b7791f';
  const svg = (rom ? '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="700"><defs><radialGradient id="bgm" cx=".3" cy=".2" r="1"><stop offset="0" stop-color="#ff5c8a"/><stop offset=".55" stop-color="#b0124f"/><stop offset="1" stop-color="#3d0420"/></radialGradient><linearGradient id="cb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffd1e0"/></linearGradient></defs>' : '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="700"><defs><linearGradient id="bgm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1f4a8a"/><stop offset="1" stop-color="#060d22"/></linearGradient><linearGradient id="cb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b5ba8"/><stop offset="1" stop-color="#22397a"/></linearGradient></defs>') +
    '<rect width="1000" height="700" fill="url(#bgm)"/>' + g +
    '<text x="855" y="66" font-size="34" font-weight="800" fill="#ffd54f" text-anchor="middle" font-family="' + F + '">XOTIRA</text>' +
    '<text x="855" y="100" font-size="20" fill="#cbd5f5" text-anchor="middle" font-family="' + F + '">' + esc(I.size.replace('x', '×')) + ' · ' + esc(tcTxt(I.tc).replace('⚡ ', '')) + '</text>' +
    pl(150, I.a, I.sa, '#3fa34d', live && I.turn === 0, I.st === 'over' && I.win === 0) +
    '<text x="855" y="292" font-size="20" text-anchor="middle" fill="#cbd5f5" font-family="' + F + '">' + (live ? I.found + ' / ' + (w * h / 2) + ' topildi' + (I.v ? ' · ' + I.v + ' tomosha' : '') : I.st === 'over' ? 'O‘yin tugadi' : 'vs') + '</text>' +
    pl(330, I.b, I.sb, '#e0533d', live && I.turn === 1, I.st === 'over' && I.win === 1) +
    '<rect x="740" y="575" width="230" height="80" rx="20" fill="' + bc + '"/>' + (live ? '<circle cx="785" cy="615" r="11" fill="#fff"/>' : '') +
    '<text x="' + (live ? 870 : 855) + '" y="626" font-size="30" font-weight="800" fill="#fff" text-anchor="middle" font-family="' + F + '">' + badge + '</text></svg>';
  const buf = await sharp(Buffer.from(svg)).jpeg({ quality: 86 }).toBuffer();
  cache.set(key, buf); if (cache.size > 100) cache.delete(cache.keys().next().value);
  return buf;
}
const MM_CAP = 'O‘yla, izla, top — keng mushohada 🎮';
function mmUrl(codeX, v, from, rom) { const b = BASE(); return b ? b + '/api/mcard/' + codeX + '.jpg?v=' + (v || 0) + (from ? '&f=' + encodeURIComponent(from) : '') + (rom ? '&r=1' : '') : ''; }
function mmCaption(codeX, from) {
  const r = MR() && MR().get(codeX), I = mmInfo(r), sz = ' · ' + I.size.replace('x', '×') + ' · ⏱ ' + tcTxt(I.tc);
  const vt = r && r.votes ? Object.values(r.votes) : [], v0 = vt.filter(x => x === 0).length;
  if (I.st === 'wait') return I.b ? '🧠 <b>Xotira</b>' + sz + '\n⏳ <b>' + esc(I.b) + '</b> qo‘shildi — <b>' + esc(I.a) + '</b> kirishi bilan boshlanadi' : '🧠 <b>' + esc(I.a || from || 'Kimdir') + '</b> Xotira o‘yiniga chaqiryapti!' + sz + '\nBosing — raqib bo‘lasiz. Qolganlar tomosha qiladi 👁';
  if (I.st === 'live') return '🔴 <b>Jonli · Xotira</b>: 🟢 ' + esc(I.a) + ' ' + I.sa + ' : ' + I.sb + ' ' + esc(I.b) + ' 🔴' + sz + (I.v ? ' · ' + I.v + ' tomosha' : '') + (vt.length ? '\n🗳 Kim yutadi? 🟢 ' + v0 + ' · 🔴 ' + (vt.length - v0) : '\n🗳 Kim yutadi? Ovoz bering — topganlarga +5 💰');
  return '🏁 Xotira tugadi: ' + (I.win >= 0 ? '🏆 G‘olib — <b>' + esc(I.win === 0 ? I.a : I.b) + '</b>' : '🤝 durang') + '\n🟢 ' + esc(I.a) + ' ' + I.sa + ' : ' + I.sb + ' ' + esc(I.b) + ' 🔴' + (vt.length ? '\n🗳 To‘g‘ri topganlar +5 💰 oldi' : '');
}
function mmMarkup(link, codeX) {
  const r = MR() && MR().get(codeX), I = mmInfo(r);
  if (I.st === 'wait') return { inline_keyboard: [[{ text: '▶ O‘yinga kirish', url: link }]] };
  if (I.st === 'live') {
    const vt = r.votes ? Object.values(r.votes) : [], v0 = vt.filter(x => x === 0).length, rows = [[{ text: '👁 Tomosha qilish', url: link }]];
    if (I.found < 3) rows.push([{ text: '🟢 ' + String(I.a).slice(0, 12) + ' · ' + v0, callback_data: 'g:mv:' + codeX + ':0' }, { text: '🔴 ' + String(I.b).slice(0, 12) + ' · ' + (vt.length - v0), callback_data: 'g:mv:' + codeX + ':1' }]);
    return { inline_keyboard: rows };
  }
  return { inline_keyboard: [[{ text: '🔁 Revansh', callback_data: 'g:mr:' + codeX }, { text: '📊 Guruh TOP', callback_data: 'g:mt:' + codeX }]] };
}
function mmChosen(codeX, imid, from, link) { if (codeX && imid) msgs.set('mm:' + codeX, { imid, from, link, at: Date.now(), ver: 0, last: 0, mm: true }); }
function mmEdit(r, m) {
  m.last = Date.now(); m.ver++;
  const u = mmUrl(r.code, m.ver); if (!u) return;
  tg('editMessageText', { inline_message_id: m.imid, text: MM_CAP, link_preview_options: { url: mmUrl(r.code, m.ver + '_' + Date.now() % 1e6, m.from, r.theme === 'romantic'), prefer_large_media: true, show_above_text: true }, reply_markup: mmMarkup(m.link, r.code) });
}
// 🖼 Xotira kartasi — bitta o'zgarmas rasm.
// Ilgari har holatda yangi rasm chizilib, havola ko'rinishi qayta yuklanardi:
// server har safar rasm chizar, Telegram esa ulgurmay xira ko'rsatardi.
// Endi karta bir marta tushadi va o'zgarmaydi; jonli ko'rish — «Tomosha qilish» tugmasida.
function mmTouch(r) {
  const m = r && msgs.get('mm:' + r.code); if (!m) return;
  if (r.status === 'over' && !m.fin) { m.fin = true; try { require('./grp.js').mmOver(r, m); } catch (e) { console.log('[grp]', e.message); } }
  if (r.status !== 'over') m.fin = false;
}
function mmNow(r) { return; }
const gifCache = new Map();
try { require('./memguard.js').reg('karta_gif', gifCache); } catch (e) {}
async function gifBuild(id, from, tc) {
  const ck = id + '|' + from + '|' + tc;
  if (gifCache.has(ck)) return gifCache.get(ck);
  const sharp = require('sharp'), { GIFEncoder, quantize, applyPalette } = require('gifenc');
  const IM = await require('./puzimg.js').pcImgs(sharp);
  let ln; for (let i = 0; i < 10; i++) { ln = require('./gifopen').line(6); if (ln.moves.length >= 4) break; }
  const gif = GIFEncoder(), W = 640, H = 448, n = ln.frames.length, F = 'DejaVu Sans,sans-serif';
  const pl = (y, nm, col) => '<g transform="translate(730 ' + y + ')"><rect width="250" height="96" rx="18" fill="#1c2547" stroke="#33406e" stroke-width="3"/><circle cx="46" cy="48" r="26" fill="url(#' + col + ')" stroke="#000" stroke-width="2"/><text x="86" y="56" font-size="' + (String(nm).length > 9 ? 21 : 26) + '" font-weight="700" fill="#fff" font-family="' + F + '">' + esc(String(nm).slice(0, 16)) + '</text></g>';
  const panel = '<text x="855" y="70" font-size="34" font-weight="800" fill="#ffd54f" text-anchor="middle" font-family="' + F + '">ShashkaPRO</text>' +
    '<text x="855" y="104" font-size="20" fill="#cbd5f5" text-anchor="middle" font-family="' + F + '">Rus shashkasi' + (tc ? ' · ' + esc(tc) : '') + '</text>' +
    pl(170, 'Kutilmoqda…', 'bpx') +
    '<text x="855" y="330" font-size="26" text-anchor="middle" fill="#cbd5f5" font-family="' + F + '">vs</text>' +
    pl(420, from || 'Kutilmoqda…', 'wpx') +
    '<rect x="740" y="575" width="230" height="80" rx="20" fill="#2e9d3a"/><text x="855" y="626" font-size="30" font-weight="800" fill="#fff" text-anchor="middle" font-family="' + F + '">▶ O‘YIN</text>';
  const defs = '<defs><linearGradient id="bgx" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#18224a"/><stop offset="1" stop-color="#0a0f26"/></linearGradient><radialGradient id="wpx" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#bdbdbd"/></radialGradient><radialGradient id="bpx" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#8a8a8a"/><stop offset="1" stop-color="#0b0b0b"/></radialGradient></defs>';
  for (let i = 0; i < n; i++) {
    const bd = ln.frames[i].map(r => r.map(x => NUM[x] || 0));
    const inner = svgBoard(bd, 'w', IM, 'wood').replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1000" height="700">' + defs + '<rect width="1000" height="700" fill="url(#bgx)"/><g transform="translate(10 10) scale(1.0625)">' + inner + '</g>' + panel + '</svg>';
    const { data } = await sharp(Buffer.from(svg)).resize(W, H).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const pal = quantize(data, 256);
    gif.writeFrame(applyPalette(data, pal), W, H, { palette: pal, delay: i === n - 1 ? 1800 : 900 });
  }
  gif.finish();
  const buf = Buffer.from(gif.bytes());
  gifCache.set(ck, buf); if (gifCache.size > 5) gifCache.delete(gifCache.keys().next().value);
  return buf;
}
const gifPend = new Map();
function gifRender(id, from, tc) {
  const ck = id + '|' + from + '|' + tc;
  if (gifCache.has(ck)) return Promise.resolve(gifCache.get(ck));
  if (gifPend.has(ck)) return gifPend.get(ck);
  const p = gifBuild(id, from, tc).finally(() => gifPend.delete(ck));
  gifPend.set(ck, p); return p;
}
function gifUrl(roomId, from, tc) { const b = BASE(); return b ? b + '/api/gcard/pool' + Math.floor(Math.random() * 5) + '.gif?f=' + encodeURIComponent(from || '') + '&t=' + encodeURIComponent(tc || '') : ''; }
// Boshlang‘ich doska rasmi (inline karta uchun): do‘kondagi asosiy toshlar bilan, yashil taxta
const _startC = new Map();   // uid -> { buf, at }
function setOf(uid) {   // foydalanuvchining tanlangan (yoki asosiy) toshlar to‘plami
  try {
    const store = require('./store'), S = store.db.shop || [], U = store.users()[String(uid)] || {};
    const eq = U.equipped === '-' ? '' : (U.equipped || ((S.find(x => x.def) || {}).id) || '');
    return S.find(x => x.id === eq) || null;
  } catch (e) { return null; }
}
async function startCardJpg(uid) {
  const key = String(uid || '0'), hit = _startC.get(key);
  if (hit && Date.now() - hit.at < 600000) return hit.buf;
  const sharp = require('sharp');
  const b = Array.from({ length: 8 }, () => Array(8).fill(0));
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) b[r][c] = r < 3 ? 2 : r > 4 ? 1 : 0;
  const IM = await pcImgs(sharp, setOf(uid) || undefined);
  let svg = svgBoard(b, 'w', IM, 'wood');
  const green = { '#f3bb86': '#d8efb8', '#f6c493': '#e6f6cc', '#eaa874': '#b9dc96', '#eeb272': '#c4e6a4', '#e9a868': '#b0d88a', '#e8a970': '#a9d18a', '#f2bf8c': '#c9e7a8', '#f8d0a6': '#e3f3c9', '#7b2f13': '#2f6b3b', '#702a10': '#25582f', '#7d3114': '#33733f', '#6b2610': '#24552e', '#7c2f12': '#2f6b3b', '#94411d': '#3f8a4d' };
  for (const k in green) svg = svg.split(k).join(green[k]);
  const buf = await sharp(Buffer.from(svg)).resize(1000, 700, { fit: 'contain', background: '#1b1040' }).jpeg({ quality: 90 }).toBuffer();
  if (_startC.size > 200) _startC.clear();
  _startC.set(key, { buf, at: Date.now() }); return buf;
}
// Telegram tugmali doskasining kvadrat thumbnail'i (Mini App rasmidan alohida).
function telegramBoardSvg() {
  const size=512, pad=12, step=61, cell=57;
  const parts=['<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#f8faf7"/>'];
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    const x=pad+c*step,y=pad+r*step,dark=(r+c)%2===1;
    parts.push('<rect x="'+x+'" y="'+y+'" width="'+cell+'" height="'+cell+'" rx="9" fill="'+(dark?'#759a77':'#a3bca0')+'"/>');
    if(dark){
      if(r<3||r>4) parts.push('<circle cx="'+(x+cell/2)+'" cy="'+(y+cell/2)+'" r="18" fill="'+(r<3?'#252525':'#ffffff')+'"/>');
      else parts.push('<circle cx="'+(x+cell/2)+'" cy="'+(y+cell/2)+'" r="2.2" fill="#ffffff"/>');
    }
  }
  return parts.join('')+'</svg>';
}
let telegramBoardCache;
function telegramBoardJpg() {
  if(!telegramBoardCache) telegramBoardCache=Promise.resolve().then(()=>require('sharp')(Buffer.from(telegramBoardSvg())).jpeg({quality:92}).toBuffer()).catch(e=>{telegramBoardCache=null;throw e;});
  return telegramBoardCache;
}
function handleHttp(req, res, p) {
  if (p === '/api/gstart.jpg') { (new URL(req.url, 'http://x').searchParams.get('style') === 'telegram' ? telegramBoardJpg() : startCardJpg(new URL(req.url, 'http://x').searchParams.get('u'))).then(buf => { res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=600' }); res.end(buf); }).catch(e => { console.log('[gstart]', e.message); res.writeHead(500); res.end(); }); return true; }
  const mx = /^\/api\/mcard\/([A-Z0-9]{6})\.jpg$/.exec(p);
  if (mx) { mmRender(mx[1], String(new URL(req.url, 'http://x').searchParams.get('f') || '').slice(0, 30), new URL(req.url, 'http://x').searchParams.get('r') === '1').then(buf => { res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=60' }); res.end(buf); }).catch(e => { console.log('[mcard]', e.message); res.writeHead(500); res.end(); }); return true; }
  const mg = /^\/api\/gcard\/([a-z0-9]{4,16})\.gif$/.exec(p);
  if (mg) { gifRender(mg[1], String(new URL(req.url, 'http://x').searchParams.get('f') || '').slice(0, 30), String(new URL(req.url, 'http://x').searchParams.get('t') || '').slice(0, 10)).then(buf => { res.writeHead(200, { 'Content-Type': 'image/gif', 'Content-Length': buf.length, 'Cache-Control': 'public, max-age=600' }); res.end(buf); }).catch(e => { console.log('[gcard gif]', e.message); res.writeHead(500); res.end(); }); return true; }
  const mm = /^\/api\/gcard\/([a-z0-9]{4,16})\.jpg$/.exec(p); if (!mm) return false;
  const q = new URL(req.url, 'http://x').searchParams;
  render(mm[1], String(q.get('f') || '').slice(0, 30)).then(buf => { res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=60' }); res.end(buf); })
    .catch(e => { console.log('[gcard]', e.message); res.writeHead(500); res.end(); });
  return true;
}
module.exports = { MM_CAP, mmUrl, mmCaption, mmMarkup, mmChosen, mmTouch, mmNow, mmRender, setRooms: r => { ROOMS = r; }, setApi: a => { API = a; }, api: () => API, rooms: () => ROOMS, boardOf, url, gifUrl, caption, markup, chosen, touch, now, msgOf, move, parseOpt, handleHttp, render, tg };
