'use strict';
// Swiss «Jonli» bo'limi: tugagan o'yinning oxirgi holati — xona xotirada bo'lsa undan, bo'lmasa arxivdan (eski turlar va tugagan turnirlar ham)
const rules = require('./vrules')._t;
const CACHE = new Map(), MAX = 4000;   // rid -> { bd: 64 belgi, lm: [qayerdan, qayerga] }
function keep(rid, v) { if (CACHE.size >= MAX) CACHE.delete(CACHE.keys().next().value); CACHE.set(rid, v); return v; }
function fromGame(g) {
  if (!g || !Array.isArray(g.m) || (g.kind && g.kind !== 'sh')) return null;
  try {
    const op = g.o ? { board: g.o } : null; if (op && g.v === 'chk') op.id = 'chk';
    let st = { b: rules.startOf({ opening: op }), dead: [], forced: null, turn: g.f === 'black' ? 'black' : 'white' };
    for (const a of g.m) { const n = rules.step(st, st.turn, { from: { r: a[0], c: a[1] }, to: { r: a[2], c: a[3] }, captures: (a[4] || []).map(c => ({ r: c[0], c: c[1] })) }, null); if (n.error) return null; st = n.st; }
    const l = g.m[g.m.length - 1];
    return { bd: st.b.map(r => r.map(x => x || 0).join('')).join(''), lm: l ? [l[0] * 8 + l[1], l[2] * 8 + l[3]] : null };
  } catch (e) { return null; }
}
// t — turnir, rd — tur; room(rid) — xotiradagi xona ko'rinishi ({bd,lastMove}) yoki null
async function finals(t, rd, room, archive = require('./gamearchive')) {
  const out = {}, seen = new Set(), need = [];
  for (const p of t.players.values()) {
    const x = (p.res || []).find(z => z.rd === rd && !z.bye && z.rid && z.opp); if (!x || seen.has(x.rid)) continue; seen.add(x.rid);
    const rid = String(x.rid); if (CACHE.has(rid)) { out[rid] = CACHE.get(rid); continue; }
    const v = room(rid); if (v && /^[0-4]{64}$/.test(v.bd)) { out[rid] = keep(rid, { bd: v.bd, lm: v.lastMove || null }); continue; }
    need.push([rid, String(x.col === 'w' ? p.uid : x.opp), String(x.col === 'w' ? x.opp : p.uid), x.archiveKey]);
  }
  for (let i = 0; i < need.length; i += 4) await Promise.all(need.slice(i, i + 4).map(async ([rid, w, b, k]) => {   // bazaga to'rttadan
    try { let g = k ? await archive.find(k) : null; if (!g || g.id !== rid) g = await archive.findRoom(rid, w, b); const v = fromGame(g); if (v) out[rid] = keep(rid, v); } catch (e) {}
  }));
  return out;
}
module.exports = { finals, fromGame };
