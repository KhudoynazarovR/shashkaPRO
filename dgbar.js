'use strict';
// dgbar.js — jonli o'yinlarda tomoshabinlar uchun baho ustuni: kim ustun turgani har yurishdan keyin o'zi yangilanadi (o'yinchilarga yuborilmaydi).
// Yoqish/o'chirish: admin «Dragon kuzatuvi» oynasidan hammaga (store.db.dgw.bar, standart — yoqilgan). Bahoni tahlil.js ning navbati beradi: bir vaqtda bitta pozitsiya,
// xonada tomoshabin bo'lmasa hisoblanmaydi, yurishlar tez kelsa oraliqdagilar tashlab ketiladi. O'chirish: DGBAR=0
const T = { secs: 0.4, retry: 1500, tries: 20 };
let A = (...a) => require('./tahlil').analyze(...a);
const cfg = () => { const s = require('./store'); return s.db.dgw || (s.db.dgw = { all: true, on: {}, off: {} }); };
const off = process.env.DGBAR === '0' || (!!process.env.NODE_TEST_CONTEXT && process.env.DGBAR !== '1');   // boshqa sinovlarda dvigatel yoqilmasin
const on = () => !off && cfg().bar !== false;
const hooks = new Set();   // rooms.js: sozlama o'zgarganda ochiq xonalarni yangilaydi
function set(v) { cfg().bar = !!v; require('./store').save(); for (const f of hooks) try { f(); } catch (e) { console.log('[baho ustuni]', e.message); } }
const Q = []; let cur = null;
// x: { pos() → { key, b, s } yoki null (kerak emas), put(key, ev) }
function kick(room, x) { if (!on()) return; room._barX = x; if (Q.includes(room)) return; Q.push(room); next(); }
function next() {
  if (cur || !Q.length) return; const room = cur = Q.shift(); let p = null;
  const end = () => { cur = null; setImmediate(next); };
  try { p = on() ? room._barX.pos() : null; } catch (e) {}
  if (!p || (room._bar && room._bar.key === p.key)) return end();
  A('efir', { board: p.b, side: p.s, time: T.secs, plies: 0, n: 1 }).then(r => {
    room._barN = 0; if (r && typeof r.ev === 'number') { room._bar = { key: p.key, ev: Math.round(r.ev * 200) }; room._barX.put(); }
    end(); kick(room, room._barX);   // hisoblayotganda yurish bo'lgan bo'lsa — yangisi
  }, () => {
    end(); room._barN = (room._barN || 0) + 1; if (room._barN > T.tries) { room._barN = 0; return; }   // dvigatel band: keyinroq qayta
    const t = setTimeout(() => kick(room, room._barX), T.retry); if (t.unref) t.unref();
  });
}
module.exports = { on, set, kick, hooks, _t: { T, Q, setA(f) { A = f; } } };
