'use strict';
// Checkers Arena va Swiss: admin ochadi, ikki o'yinchi juftlanadi, xona Checkers qoidasida, yurish va natija qabul qilinadi
const test = require('node:test'), assert = require('node:assert/strict'), { spawn } = require('node:child_process'), crypto = require('node:crypto'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), WS = require('ws'), V = require('../vrules.js')._t;
const TOK = '1:sinov', PORT = 3993, D = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-')), wait = ms => new Promise(r => setTimeout(r, ms));
const ini = (id, n) => { const o = { auth_date: String(Math.floor(Date.now() / 1000)), query_id: 'q', user: JSON.stringify({ id, first_name: n }) }, s = Object.keys(o).sort().map(k => k + '=' + o[k]).join('\n'), k = crypto.createHmac('sha256', 'WebAppData').update(TOK).digest(); return new URLSearchParams({ ...o, hash: crypto.createHmac('sha256', k).update(s).digest('hex') }).toString(); };
const srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, NODE_TEST_CONTEXT: '', PORT, BOT_TOKEN: TOK, ADMIN_IDS: '801', DATABASE_URL: '', REQUIRE_TG: '', DB_FILE: path.join(D, 'p.json'), DATA_DIR: D, GAME_ARCHIVE_DIR: path.join(D, 'a'), DRAGON_MASHQ: '0', DRAGON_DARS: '0', KUZATUV: '0' }, stdio: 'ignore' });
test.after(() => { srv.kill('SIGKILL'); setTimeout(() => process.exit(), 50).unref(); });
function cli(id, n) {
  const w = new WS('ws://127.0.0.1:' + PORT), c = { id: String(id), i: ini(id, n), M: [], w, send: m => w.send(JSON.stringify(m)) }; w.on('message', d => { try { c.M.push(JSON.parse(d)); } catch (e) {} });
  c.get = async (f, ms = 15000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(40)) { const x = c.M.find(f); if (x) { c.M.splice(c.M.indexOf(x), 1); return x; } } throw Error('kutildi: ' + f + ' ' + JSON.stringify(c.M.slice(-4)).slice(0, 500)); };
  return new Promise((ok, no) => { w.on('error', no); w.on('open', () => { c.send({ type: 'lbHello', initData: c.i }); ok(c); }); });
}
const T = (c, id) => { for (let i = c.M.length - 1; i >= 0; i--) { const t = (c.M[i].tournaments || []).find(x => id ? x.id === id : x.pos === 'chk'); if (t) return t; } };
async function play(A, B) {   // juftlangan xona: uch yurish, keyin navbatdagi taslim bo'ladi
  const g = await A.get(m => m.type === 'lbGo' && m.roomId, 40000); await B.get(m => m.type === 'lbGo' && m.roomId === g.roomId, 40000); const P = {}, N = {};
  for (const c of [A, B]) { c.send({ type: 'roomJoin', roomId: g.roomId, initData: c.i }); const s = await c.get(m => m.type === 'roomState' && m.roomId === g.roomId); assert.equal(s.opening.id, 'chk'); assert.equal(s.turn, 'black'); P[s.color] = c; N[s.color] = s; }
  assert(P.white && P.black); let st = { b: V.startOf({ opening: N.white.opening }), dead: [], forced: null, turn: 'black' };
  for (const [f, t] of [[[2, 1], [3, 2]], [[5, 0], [4, 1]], [[2, 3], [3, 4]]]) {
    const col = st.turn, mv = { from: { r: f[0], c: f[1] }, to: { r: t[0], c: t[1] }, captures: [] }, must = V.step(st, col, mv, null);
    if (must.error) break; P[col].send({ type: 'roomMove', roomId: g.roomId, move: mv }); const r = await P[col === 'white' ? 'black' : 'white'].get(m => m.type === 'roomMove' && m.roomId === g.roomId && m.color === col); assert.equal(r.color, col); st = must.st;
  }
  assert(st.turn === 'white' || st.forced === null); const L = P[st.turn]; L.send({ type: 'roomResign', roomId: g.roomId }); const e = await L.get(m => m.type === 'roomFinished' && m.roomId === g.roomId); assert.notEqual(e.winner, st.turn); return e.winner === 'white' ? P.white.id : P.black.id;
}
for (const kind of ['arena', 'swiss']) test('Checkers ' + kind, { timeout: 120000 }, async () => {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/health')).ok) break; } catch (e) {} await wait(500); }
  const A = await cli(801, 'Ali'), B = await cli(802, 'Vali'), K = kind === 'swiss' ? await cli(803, 'Soli') : null; await wait(1500);
  A.send({ type: 'lbTCreate', kind, name: 'Chk ' + kind, pos: 'chk', tc: '3+2', duration: 30, startIn: 2, rounds: 3, interval: 10 }); let t; for (let i = 0; i < 100 && !t; i++) { await wait(100); t = [A, B].map(c => c.M.flatMap(m => m.tournaments || []).filter(x => x.name === 'Chk ' + kind).pop()).find(Boolean); }
  assert(t, JSON.stringify(A.M.slice(-3)).slice(0, 600)); assert.equal(t.pos, 'chk'); B.send({ type: 'lbTJoin', tid: t.id, id: t.id }); if (K) K.send({ type: 'lbTJoin', tid: t.id }); await wait(600); A.send({ type: 'lbTStart', tid: t.id }); await wait(300); if (!K) for (const c of [A, B]) c.send({ type: 'lbArenaHall', tid: t.id, ready: true, epoch: 0 });
  const L = [A, B, K].filter(Boolean), q = await Promise.all(L.map(c => c.get(m => m.type === 'lbGo' && m.roomId, 40000).then(g => { c.M.push(g); return [c, g.roomId]; }, () => [c, null]))), rid = q.map(x => x[1]).find((r, i, a) => r && a.indexOf(r) !== i), two = q.filter(x => x[1] === rid).map(x => x[0]); assert.equal(two.length, 2);
  const win = await play(...two); await wait(1500); const z = [...two[1].M, ...two[0].M].flatMap(m => m.tournaments || []).filter(x => x.id === t.id).pop(); const p = (z.players || z.standings || []).find(x => String(x.uid) === win);
  assert(p && p.score > 0, JSON.stringify(z).slice(0, 600)); L.forEach(c => c.w.close());
});
