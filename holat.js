'use strict';
// holat.js — zal holatining faqat o'zgargan qismini yuborish (ilova lbHello da dv:1 desa). To'liq holat (lbState, v raqami bilan) bir marta ketadi,
// keyin lbD: { b: oldingi raqam, v: yangi raqam, c: o'zgargan maydonlar, x: o'chganlari, l: {ro'yxat: [tartib|0, {id: qator}]}, t: [tartib|0, {id: {n: yangi turnir} | {f, x, l}}], me: shaxsiy qismdan o'zgargani }.
// Telefonda yig'ish: lobbyclient.js dagi spHolat. Ikkalasi natijasi to'liq holat bilan bir xil bo'lishi shart (tests/holat.test.js).
const KEEP = 24, J = x => { const s = JSON.stringify(x); return s === undefined ? 'null' : s; };
const LISTS = { players: 'uid', tables: 'id', simuls: 'id' }, TL = { players: 'uid', boards: 'roomId', chat: 'id' };
function rows(a, key) {   // ro'yxatni id bo'yicha qatorlarga bo'lish; id yo'q yoki takror bo'lsa — yaxlit
  if (!Array.isArray(a)) return null; const m = new Map(); for (const r of a) { if (!r || r[key] == null) return null; const k = String(r[key]); if (m.has(k)) return null; m.set(k, J(r)); } return m;
}
function listDiff(a, b) {   // '' — o'zgarmagan
  const ch = []; for (const [k, v] of b) if (a.get(k) !== v) ch.push(J(k) + ':' + v);
  let same = a.size === b.size; if (same) { const i = a.keys(); for (const k of b.keys()) if (i.next().value !== k) { same = false; break; } }
  return same && !ch.length ? '' : '[' + (same ? '0' : J([...b.keys()])) + ',{' + ch.join(',') + '}]';
}
function fieldDiff(a, b) { const c = [], x = []; for (const k in b) if (a[k] !== b[k]) c.push(J(k) + ':' + b[k]); for (const k in a) if (!(k in b)) x.push(k); return { c, x }; }
// obj: umumiy maydonlar; tours: jonli turnirlar (obyektlar)
function snap(obj, tours) {
  const s = { f: {}, l: {}, t: new Map() };
  for (const k in obj) { if (obj[k] === undefined) continue; const r = LISTS[k] ? rows(obj[k], LISTS[k]) : null; if (r) s.l[k] = r; else s.f[k] = J(obj[k]); }
  for (const o of tours) s.t.set(o.id, o);
  return s;
}
function tour(t) { const o = { f: {}, l: {} }; for (const k in t) { if (t[k] === undefined) continue; if (TL[k]) { const r = rows(t[k], TL[k]); if (r) { o.l[k] = r; continue; } } o.f[k] = J(t[k]); } o.id = String(t.id); return o; }
const body = o => Object.keys(o).map(k => J(k) + ':' + o[k]).join(',');
const tourText = o => '{' + full(o) + '}';
function full(s) { const a = []; if (Object.keys(s.f).length) a.push(body(s.f)); for (const k in s.l) a.push(J(k) + ':[' + [...s.l[k].values()].join(',') + ']'); return a.join(','); }
const toursText = s => [...s.t.values()].map(tourText);
// maydonlar va ro'yxatlar farqi (umumiy holat uchun ham, bitta turnir uchun ham)
function two(a, b, fk) {
  const out = [], l = [];
  for (const k of new Set([...Object.keys(a.l), ...Object.keys(b.l)])) { if (a.l[k] && b.l[k]) { const d = listDiff(a.l[k], b.l[k]); if (d) l.push(J(k) + ':' + d); } else if (b.l[k]) l.push(J(k) + ':' + listDiff(new Map(), b.l[k]).replace(/^\[0,/, '[[],')); }
  const d = fieldDiff(a.f, b.f); for (const k in a.l) if (!b.l[k] && !(k in b.f)) d.x.push(k);
  if (d.c.length) out.push('"' + fk + '":{' + d.c.join(',') + '}'); if (d.x.length) out.push('"x":' + J(d.x)); if (l.length) out.push('"l":{' + l.join(',') + '}');
  return out;
}
function diff(a, b) {   // ichki matn ('' — hech narsa o'zgarmagan)
  const out = two(a, b, 'c');
  const t = []; for (const [id, o] of b.t) {
    const p = a.t.get(id), r = p ? two(p, o, 'f') : null; if (!p) t.push(J(id) + ':{"n":' + tourText(o) + '}'); else if (r.length) t.push(J(id) + ':{' + r.join(',') + '}');
  }
  const ka = [...a.t.keys()], kb = [...b.t.keys()], same = ka.length === kb.length && ka.every((k, i) => k === kb[i]); if (!same || t.length) out.push('"t":[' + (same ? '0' : J(kb)) + ',{' + t.join(',') + '}]');
  return out.join(',');
}
function chain() {   // holatlar zanjiri: oxirgi KEEP ta farq saqlanadi, orqada qolgan ulanishga ketma-ket yuboriladi
  let v = 0, cur = null, D = new Map();
  return {
    get v() { return v; }, get cur() { return cur; },
    push(s) { if (cur) { const d = diff(cur, s); if (!d) { cur = s; return false; } v++; D.set(v, { t: d, b: null }); D.delete(v - KEEP); } else v = 1; cur = s; return true; },
    // ulanish `from` da turibdi: kerakli farqlar (oxirgisidan boshqasi tayyor Buffer) yoki null — to'liq yuborish kerak
    since(from) { if (!from || from > v) return null; const L = []; for (let i = from + 1; i <= v; i++) { const d = D.get(i); if (!d) return null; L.push({ i, d }); } return L; },
    buf(x) { return x.d.b || (x.d.b = Buffer.from('{"type":"lbD","b":' + (x.i - 1) + ',"v":' + x.i + ',' + x.d.t + '}')); },
    withMe(x, me) { return '{"type":"lbD","b":' + (x ? x.i - 1 : v) + ',"v":' + (x ? x.i : v) + (x ? ',' + x.d.t : '') + ',' + me + '}'; }
  };
}
// shaxsiy qism: oldingi yuborilgani bilan solishtiriladi; prev — { maydon: matn }
const STICKY = { clubs: 1, groupCups: 1 };   // bular faqat o'zgarganda keladi: yo'qligi «o'chdi» degani emas
function mine(prev, state) {
  const now = {}, c = [], x = []; for (const k in state) { if (k === 'type' || k === 'now' || state[k] === undefined) continue; now[k] = J(state[k]); if (!prev || prev[k] !== now[k]) c.push(J(k) + ':' + now[k]); } if (prev) for (const k in prev) if (!(k in now)) { if (STICKY[k]) now[k] = prev[k]; else x.push(k); }
  return { now, text: c.length || x.length ? '"me":{' + c.join(',') + '}' + (x.length ? ',"mx":' + J(x) : '') : '' };
}
module.exports = { snap, tour, diff, full, toursText, chain, mine };
