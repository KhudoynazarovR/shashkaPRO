'use strict';
// dragonpath.js — Dragon takrorlamaydi: chuqur tekshirilgan teng kuchli yo'llar (engine/dragon2-yol.json, tuzuvchi tools/dragon-train/yol.js) orasidan
// shu raqib bilan kam o'ynalganini tanlaydi. Yutgan yo'l qaytariladi, yutqazgani chetlab o'tiladi. Xotira arxivdagi o'yinlardan tiklanadi.
const fs = require('fs'), path = require('path'), KR = require('./kkrules');
let T = {}; try { T = JSON.parse(fs.readFileSync(path.join(__dirname, 'engine', 'dragon2-yol.json'), 'utf8')); } catch (e) { console.log('[dragonpath]', e.message); }
let J = {}; try { J = JSON.parse(fs.readFileSync(path.join(__dirname, 'engine', 'dragon2-tuzoq.json'), 'utf8')); } catch (e) { console.log('[dragonpath]', e.message); }   // bot → holat → [[yurish, tuzoqqa tushish ehtimoli, baho]]
const MEM = new Map(), SHUT = new Map(),   // SHUT: raqib bo'yicha yopilgan yo'llar
  low = s => String(s || '').toLowerCase(), keyOf = (b, s) => b.map(v => v + 2).join('') + (s > 0 ? 'w' : 'b'), idOf = m => m.from + '-' + m.path.join('-');
const cost = q => q ? q[0] + 3 * q[3] - 4 * q[1] : 0;   // [o'yin, yutuq, durang, mag'lubiyat]
function stat(opp, k) { const o = MEM.get(low(opp)); return (o && o.get(k)) || {}; }
function pick(b, side, opp, trace) {   // trace: shu o'yinda tanlanganlar — oxirida end() ga beriladi
  const k = keyOf(b, side), L = T[k]; if (!L) return null;
  const st = stat(opp, k), C = SHUT.get(low(opp)), open = C ? L.filter(x => !C.has(k + x[0])) : L, U = open.length ? open : L, top = Math.max(...L.map(x => x[1])), sc = x => cost(st[x[0]]) + (top - x[1]) / 20 - (x[2] ? 1 : 0);
  const best = U.slice().sort((x, y) => sc(x) - sc(y))[0], m = KR.moves(b, side).find(m => idOf(m) === best[0]);
  if (m && trace && !trace.some(x => x[0] === k)) trace.push([k, best[0]]);
  return m || null;
}
function end(opp, trace, res) {   // res: 'w' | 'd' | 'l' (Dragon uchun)
  const i = { w: 1, d: 2, l: 3 }[res]; if (!i || !trace || !trace.length) return;
  let o = MEM.get(low(opp)); if (!o) MEM.set(low(opp), o = new Map());
  for (const [k, m] of trace) { const s = o.get(k) || {}, q = s[m] || (s[m] = [0, 0, 0, 0]); q[0]++; q[i]++; o.set(k, s); }
  if (res === 'l') {   // yutqazgan yo'lning oxirgi tanlovi yopiladi; holatda boshqa ochiq yo'l qolmasa — undan oldingisi ham
    let c = SHUT.get(low(opp)); if (!c) SHUT.set(low(opp), c = new Set());
    for (let j = trace.length - 1; j >= 0; j--) { const [k, m] = trace[j]; c.add(k + m); if ((T[k] || []).concat((J[low(opp)] || {})[k] || []).some(x => !c.has(k + x[0]))) break; }
  }
}
// Xavfsiz takror: shu raqib bilan yutqazilmagan partiyadagi holat yana chiqsa, o'sha yurish qaytariladi (yutgani afzal). Yutqazilsa, eng oxirgi takror unutiladi.
const SAFE = new Map();
// Tuzoq: bot oldin adashgan holatga tekshirilgan yurishlar bilan olib borish. Yutuq bermagan har urinish ehtimolni kamaytiradi, tugagach xavfsiz takrorga o'tiladi.
function trap(b, side, opp, trace) {
  const k = keyOf(b, side), L = (J[low(opp)] || {})[k]; if (!L) return null;
  const C = SHUT.get(low(opp)), st = stat(opp, k), sc = x => { const q = st[x[0]] || [0, 0, 0, 0]; return x[1] * Math.pow(0.8, Math.max(0, q[0] - 5 * q[1])); };
  const x = L.filter(x => !(C && C.has(k + x[0]))).sort((x, y) => sc(y) - sc(x))[0]; if (!x || sc(x) < 0.008) return null;
  const m = KR.moves(b, side).find(m => idOf(m) === x[0]); if (m && trace && !trace.some(z => z[0] === k)) trace.push([k, x[0]]); return m || null;
}
// Saboq (dragondars.js): mag'lubiyatdan keyin chuqur tahlilda topilgan to'g'ri yurish, hamma raqibga; holat → [to'g'ri, baho, xato]
const DARS = new Map(), MASHQ = new Set();   // MASHQ: engine/dragon2-mashq.json — o'yinda sinalgan yo'llar, saboq ularni almashtirmaydi
try { for (const [k, id] of Object.entries(JSON.parse(fs.readFileSync(path.join(__dirname, 'engine', 'dragon2-mashq.json'), 'utf8')))) { DARS.set(k, [id, 0, '', 0, 'mashq']); MASHQ.add(k); } } catch (e) { console.log('[dragonpath]', e.message); }
// Litayushi kitobi (Naumik, Parchuk: 184 ta IDF pozitsiyasining asosiy variantlari): dvigatel tekshirgan yurishlar, hamma raqibga; saboq, mashq va xavfsiz takror undan ustun
let LET = {}; try { LET = JSON.parse(fs.readFileSync(path.join(__dirname, 'engine', 'dragon2-letayushi.json'), 'utf8')); } catch (e) { console.log('[dragonpath]', e.message); }
function kitob(b, side) { const id = LET[keyOf(b, side)]; return (id && KR.moves(b, side).find(m => idOf(m) === id)) || null; }
// Partiyalardan olingan yurishlar (tools/dragon-train/davra.js, dvigatel tekshirgan): bot → holat → o'sha botni yutgan yurish; '*' — kuchli botlarning (sarmat777, coletteBOT, Adder) IDF'dagi yutqazmagan yurishlari, hamma raqibga
let USTA = {}; try { USTA = JSON.parse(fs.readFileSync(path.join(__dirname, 'engine', 'dragon2-usta.json'), 'utf8')); } catch (e) {}
function usta(b, side, opp) { const id = (USTA[opp === '*' ? opp : low(opp)] || {})[keyOf(b, side)]; return (id && KR.moves(b, side).find(m => idOf(m) === id)) || null; }
// Dragon 3-avlod 2-avlod mashqida yodlangan yo'llarni ('mashq') o'ynamaydi, o'zi o'ylaydi: namunada 111 tadan 27 tasi yomonroq chiqqan, sarmat777 ga yutqazilgan o'yinda d2-e3 shundan edi.
// Qaytarish: DRAGON_ESKI_YOL=1. 3-avlodning o'z mashqi belgisi — 'mashq3'.
function eskiYol(q) {
  if (!q || q[4] !== 'mashq' || process.env.DRAGON_ESKI_YOL === '1') return false;
  const A = require.cache[require.resolve('./dragonai.js')]; try { return !!A && A.exports.version() === 3; } catch (e) { return false; }
}
function darsOf(k) { const q = DARS.get(k); return eskiYol(q) ? undefined : q; }
function dars(b, side) { const q = darsOf(keyOf(b, side)); return (q && KR.moves(b, side).find(m => idOf(m) === q[0])) || null; }
function choose(b, side, opp, trace) {   // tartib: yutgan yo'l, saboq, tuzoq, xavfsiz takror, litayushi kitobi, teng yo'llar
  const k = keyOf(b, side), o = SAFE.get(low(opp)), q = o && o.get(k), s = safe(b, side, opp), x = darsOf(k);
  return (q && q[1] && !(x && x[2] === q[0]) && s) || dars(b, side) || trap(b, side, opp, trace) || usta(b, side, opp) || s || kitob(b, side) || usta(b, side, '*') || pick(b, side, opp, trace);
}
function safe(b, side, opp) { const o = SAFE.get(low(opp)), q = o && o.get(keyOf(b, side)); return (q && KR.moves(b, side).find(m => idOf(m) === q[0])) || null; }
function note(all, b, side, id) { all.push([keyOf(b, side), id]); }
function keep(opp, all, res) {   // all: Dragonning o'yindagi hamma tanlovi [[holat, yurish], ...]
  if (!all || !all.length) return; let o = SAFE.get(low(opp)); if (!o) SAFE.set(low(opp), o = new Map());
  if (res === 'l') { for (let i = all.length - 1; i >= 0; i--) { const q = o.get(all[i][0]); if (q && q[0] === all[i][1]) { o.delete(all[i][0]); break; } } return; }
  const w = res === 'w' ? 1 : 0; for (const [k, id] of all) { const q = o.get(k); if (!q || w > q[1]) o.set(k, [id, w]); }
}
function traceOf(m, side, all, o, f) {   // arxiv yozuvi (har sakrash alohida: [r,c,r,c,urilganlar]) → Dragon tanlagan yurishlar
  let b = Array.from({ length: 64 }, (_, i) => ((i >> 3) + (i & 7)) % 2 ? (i < 24 ? -1 : i >= 40 ? 1 : 0) : 0), s = f === 'black' ? -1 : 1; const out = [];
  if (o) { let j = 0; b = b.map((_, i) => ((i >> 3) + (i & 7)) % 2 ? { w: 1, b: -1, W: 2, B: -2 }[o[j++]] || 0 : 0); }
  for (let i = 0; i < m.length;) {
    const L = KR.moves(b, s).filter(x => x.from === m[i][0] * 8 + m[i][1]); let g = null;
    for (const x of L) if (x.path.every((p, j) => m[i + j] && m[i + j][2] * 8 + m[i + j][3] === p)) if (!g || x.path.length > g.path.length) g = x;
    if (!g) break;
    if (s === side && (all ? KR.moves(b, s).length > 1 : T[keyOf(b, s)])) out.push([keyOf(b, s), idOf(g)]);
    i += g.path.length; b = g.board; s = -s;
  }
  return out;
}
let seeded = null;
function seed(list) {   // arxivdagi Lidraughts o'yinlari (server qayta yonganda)
  let n = 0;
  for (const g of list.slice().sort((x, y) => (x.at || 0) - (y.at || 0))) {
    const w = g.w === 'DragonBOT', b = g.b === 'DragonBOT'; if (w === b || !/^ld_/.test(String(g.id)) || g.o || !Array.isArray(g.m)) continue;
    const r = g.win === 'white' ? (w ? 'w' : 'l') : g.win === 'black' ? (w ? 'l' : 'w') : 'd';
    end(w ? g.b : g.w, traceOf(g.m, w ? 1 : -1), r); keep(w ? g.b : g.w, traceOf(g.m, w ? 1 : -1, true), r); n++;
  }
  return n;
}
function init() {
  return seeded || (seeded = (async () => { const A = require('./gamearchive'); let next = null, all = []; for (let i = 0; i < 15; i++) { const p = await A.list('bots', '1', next || undefined); all = all.concat(p.list || []); next = p.next; if (!next) break; } try { require('./dragondars').past(all); } catch (e) {} console.log('[dragonpath] o‘yinlar:', seed(all), 'yo‘llar:', Object.keys(T).length); })().catch(e => { seeded = null; console.log('[dragonpath]', e.message); }));
}
module.exports = { choose, dars, general: (b, s) => kitob(b, s) || usta(b, s, '*'), traceOf, trap, pick, end, safe, note, keep, init, darsOf, _t: { T, J, LET, USTA, DARS, MASHQ, MEM, SHUT, SAFE, seed, traceOf, keyOf, idOf, cost } };
