'use strict';
// roomnote.js — admin sharhi: o'yin doskasidagi o'q, doira, matn, variant holati va saqlangan lahzalar.
// Faqat tomoshabinlarga boradi; o'yinchilar o'yin tugagunicha ko'rmaydi (yordam bo'lib qolmasligi uchun).
const MAX_SHAPES = 24, MAX_TEXT = 140, MAX_SAVED = 20;
const int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
const sq = v => int(v, 63);
const xy = p => p && int(p.r, 7) && int(p.c, 7) ? { r: p.r, c: p.c } : null;
// variant yoki orqaga qaytilgan holat: 8x8 doska (0..4), at — qaysi yurishdan boshlangan
function cleanPos(p) {
  if (!p || !Array.isArray(p.b) || p.b.length !== 8 || !p.b.every(row => Array.isArray(row) && row.length === 8 && row.every(v => int(v, 4)))) return null;
  const from = p.last && xy(p.last.from), to = p.last && xy(p.last.to);
  return { b: p.b.map(r => r.slice()), at: int(p.at, 2000) ? p.at : 0, v: !!p.v, t: p.t === 1 || p.t === -1 ? p.t : undefined, last: from && to ? { from, to } : null };
}
function clean(m) {
  const shapes = (Array.isArray(m.shapes) ? m.shapes : [])
    .filter(z => z && sq(z.f) && sq(z.t) && [0, 1, 2, 3].includes(z.c))
    .slice(0, MAX_SHAPES).map(z => ({ f: z.f, t: z.t, c: z.c }));
  const text = String(m.text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, MAX_TEXT);
  return { shapes, text, pos: cleanPos(m.pos) };
}
const pub = n => ({ ply: n.ply, shapes: n.shapes, text: n.text, pos: n.pos, name: n.name });
// jonli sharh yangi yurishdan keyin eskiradi; variant (pos) esa sharhlovchi qaytarguncha turadi; yangi o'yinda ikkalasi ham o'chadi
function current(room) {
  const n = room.note;
  return n && n.arr === room.moves && (n.pos || n.ply === room.moves.length) ? pub(n) : null;
}
function set(room, m, name, by) {
  const c = clean(m);
  if (!c.pos && m.ply !== room.moves.length) return false;
  room.note = Object.assign({ arr: room.moves, ply: room.moves.length, name: String(name || '').slice(0, 40), by }, c);
  return true;
}
// matchda lahzalar butun match davomida qoladi (yangi matchda rooms.js tozalaydi)
const matchOf = room => require('./roommatch.js').isMatch(room);
function saved(room) { return room.noteSaved && (matchOf(room) || room.noteSaved.arr === room.moves) ? room.noteSaved.list : []; }
function save(room, m) {
  const n = current(room), mt = matchOf(room);
  if (!n || saved(room).length >= MAX_SAVED * (mt ? 3 : 1)) return false;
  if (!room.noteSaved || (!mt && room.noteSaved.arr !== room.moves)) room.noteSaved = { arr: room.moves, list: [] };
  if (mt) { n.g = (room.played || 0) + (room.finished ? 0 : 1); if (!n.pos) n.pos = cleanPos(m && m.pos); }   // boshqa o'yinda ham ochilishi uchun doskasi bilan
  room.noteSaved.list.push(n);
  return true;
}
module.exports = { set, current, clean, cleanPos, save, saved };
