'use strict';
// roomnote.js — admin sharhi: o'yin doskasidagi o'q, doira va qisqa matn.
// Faqat tomoshabinlarga boradi; o'yinchilar o'yin tugagunicha ko'rmaydi (yordam bo'lib qolmasligi uchun).
const MAX_SHAPES = 24, MAX_TEXT = 140;
const sq = v => Number.isInteger(v) && v >= 0 && v < 64;
function clean(m) {
  const shapes = (Array.isArray(m.shapes) ? m.shapes : [])
    .filter(z => z && sq(z.f) && sq(z.t) && [0, 1, 2, 3].includes(z.c))
    .slice(0, MAX_SHAPES).map(z => ({ f: z.f, t: z.t, c: z.c }));
  const text = String(m.text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, MAX_TEXT);
  return { shapes, text };
}
// yangi yurish yoki yangi o'yin bo'lsa eski chizmalar ko'rsatilmaydi
function current(room) {
  const n = room.note;
  return n && n.arr === room.moves && n.ply === room.moves.length ? { ply: n.ply, shapes: n.shapes, text: n.text } : null;
}
function set(room, m) {
  if (m.ply !== room.moves.length) return false;
  room.note = Object.assign({ arr: room.moves, ply: m.ply }, clean(m));
  return true;
}
module.exports = { set, current, clean };
