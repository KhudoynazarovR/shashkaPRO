'use strict';
// Yuk sinovi: N ta sun'iy o'yinchi (200 tasi Arenada, bir qismi oddiy o'yinda, qolgani zalda) haqiqiy serverga ulanib o'ynaydi.
// node tools/yuk500.js [N=500] [soniya=60]   DV=0 — eski ilova (to'liq holat), BAZA=3000 — bazadagi o'yinchilar soni, PROF=1 — protsessor tahlili
const { spawn } = require('child_process'), crypto = require('crypto'), fs = require('fs'), os = require('os'), path = require('path'), WS = require('ws'), V = require('../vrules.js')._t;
const N = +process.argv[2] || 500, SEC = +process.argv[3] || 60, DV = process.env.DV !== '0', BAZA = +process.env.BAZA || 3000, PORT = 3977, TOK = '1:yuk', ROOT = path.join(__dirname, '..');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'yuk-')), wait = ms => new Promise(r => setTimeout(r, ms)), rnd = n => Math.floor(Math.random() * n);
const ini = (id, n) => { const o = { auth_date: String(Math.floor(Date.now() / 1000)), query_id: 'q', user: JSON.stringify({ id, first_name: n }) }, s = Object.keys(o).sort().map(k => k + '=' + o[k]).join('\n'), k = crypto.createHmac('sha256', 'WebAppData').update(TOK).digest(); return new URLSearchParams({ ...o, hash: crypto.createHmac('sha256', k).update(s).digest('hex') }).toString(); };
const users = {}; for (let i = 0; i < BAZA; i++) users[String(100000 + i)] = { name: 'O‘yinchi ' + i, elo: 1200 + i % 900, diamonds: 1000 + i, lastSeen: Date.now() - i * 6e4, friends: [1, 2, 3].map(k => String(100000 + (i + k) % BAZA)), arch: Array.from({ length: 50 }, (_, g) => ({ id: i + 'g' + g, at: Date.now() - g * 36e5, w: 'A', b: 'B', win: 'white', m: Array.from({ length: 50 }, (_, k) => [k % 8, (k + 1) % 8, k % 7, k % 5]) })) };
fs.writeFileSync(path.join(D, 'p.json'), JSON.stringify({ users }));
fs.writeFileSync(path.join(D, 'lag.js'), `if(require('worker_threads').isMainThread&&/server\\.js$/.test(process.argv[1]||'')){const h=require('perf_hooks').monitorEventLoopDelay({resolution:5});h.enable();let c=process.cpuUsage(),t=Date.now();setInterval(()=>{const d=process.cpuUsage(c),n=Date.now();c=process.cpuUsage();require('fs').appendFileSync(${JSON.stringify(path.join(D, 'lag'))},JSON.stringify({t:n,cpu:Math.round((d.user+d.system)/10/(n-t)),p99:Math.round(h.percentile(99)/1e6),max:Math.round(h.max/1e6),heap:Math.round(process.memoryUsage().heapUsed/1e6)})+'\\n');h.reset();t=n;},1000).unref();}`);
const log = fs.openSync(path.join(D, 'log'), 'w');
const srv = spawn(process.execPath, ['--max-old-space-size=3000', ...(process.env.GC ? ['--trace-gc'] : []), ...(process.env.PROF ? ['--cpu-prof', '--cpu-prof-dir=' + D] : []), '-r', path.join(D, 'lag.js'), 'server.js'], { cwd: ROOT, env: { ...process.env, PORT, BOT_TOKEN: TOK, ADMIN_IDS: '100000', DATABASE_URL: '', REQUIRE_TG: '', CLUBS_FILE: path.join(D, 'c.json'), DB_FILE: path.join(D, 'p.json'), DATA_DIR: D, GAME_ARCHIVE_DIR: path.join(D, 'a'), DRAGON_MASHQ: '0', DRAGON_DARS: '0', KUZATUV: '0', DGBAR: '0', WS_RATE: '400' }, stdio: ['ignore', log, log] });
const st = { rtt: [], bytes: 0, msgs: 0, moves: 0, games: 0, err: {}, full: 0, state: 0, lbBytes: 0 }, C = []; let on = false, tid = '', epoch = {}, paired = new Set();
function legal(s) {
  const own = [], W = s.turn === 'white'; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (s.b[r][c] && (r + c) % 2) own.push([r, c]); own.sort(() => Math.random() - .5); void W;
  for (const cap of [1, 0]) for (const [r, c] of own) for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]].sort(() => Math.random() - .5)) {
    let hit = null; for (let k = 1; k < 8; k++) { const nr = r + dr * k, nc = c + dc * k; if (nr < 0 || nc < 0 || nr > 7 || nc > 7) break; if (s.b[nr][nc]) { if (hit) break; hit = { r: nr, c: nc }; continue; } if (!!hit !== !!cap) { if (!cap) { } else continue; } const mv = { from: { r, c }, to: { r: nr, c: nc }, captures: hit ? [hit] : [] }; for (const kt of [false, true]) { const x = V.step(s, s.turn, mv, kt); if (!x.error) return { mv, kt, st: x.st }; } }
  } return null;
}
const games = new Map();
function room(c, id) {   // o'yin oynasi alohida ulanish (ilovadagidek)
  if (!id || c.room === id) return; c.room = id; c.send({ type: 'lbInRoom', v: true }); const w = c.rw = new WS('ws://127.0.0.1:' + PORT); let G = games.get(id); if (!G) games.set(id, G = { P: {}, n: 0, max: 24 + rnd(30), st: null, sent: 0 });
  const go = () => { if (G.over || !G.st || !G.P.white || !G.P.black) return; const col = G.st.turn, p = G.P[col]; setTimeout(() => { if (G.over || p.readyState !== 1) return; const m = G.n >= G.max ? null : legal(G.st); if (!m) { p.send(JSON.stringify({ type: 'roomResign', roomId: id })); return; } G.next = m; G.sent = performance.now(); p.send(JSON.stringify({ type: 'roomMove', roomId: id, move: m.mv, keepTurn: m.kt })); }, 500 + rnd(2500)); };
  w.on('open', () => { w.send(JSON.stringify({ type: 'lbHello', initData: c.i, inRoom: true, presenceV: 2, archV: 1, ...(DV ? { dv: 1 } : {}) })); w.send(JSON.stringify({ type: 'roomJoin', roomId: id, initData: c.i, assigned: true })); }); w.on('error', () => {});
  w.on('message', d => {
    count(d); const h = d.toString('latin1', 0, 40); if (!/"type":"(room|error)/.test(h)) return; const m = JSON.parse(d);
    if (m.type === 'error') { st.err[m.message] = (st.err[m.message] || 0) + 1; return; }
    if (m.type === 'roomState' && !G.P[m.color] && (m.color === 'white' || m.color === 'black')) { G.P[m.color] = w; if (!G.st) G.st = { b: V.startOf({ opening: m.opening }), dead: [], forced: null, turn: m.turn }; if (G.P.white && G.P.black) { st.games++; go(); } }
    if (m.type === 'roomMove' && G.next && w === G.P[m.color === 'white' ? 'black' : 'white']) { if (on) { st.rtt.push(performance.now() - G.sent); st.moves++; } G.st = G.next.st; G.next = null; G.n++; go(); }
    if (m.type === 'roomFinished' || (m.type === 'roomState' && m.finished)) { G.over = 1; w.close(); setTimeout(() => { c.room = ''; c.send({ type: 'lbInRoom', v: false }); if (c.q) setTimeout(() => c.send({ type: 'lbQuick', tc: '3+2' }), 500 + rnd(2000)); }, 300); }
  });
}
function count(d, lb) { if (!on) return; st.bytes += d.length; st.msgs++; if (lb) { st.lbBytes += d.length; } }
function cli(k) {
  const c = { k, id: String(100000 + k), i: ini(100000 + k, 'O‘yinchi ' + k), send: m => { if (w.readyState === 1) w.send(JSON.stringify(m)); } }, w = new WS('ws://127.0.0.1:' + PORT); c.w = w;
  w.on('message', d => { count(d, 1); const h = d.toString('latin1', 0, 60);
    if (/"type":"lb(State|D)"/.test(h)) { if (on) { st.state++; if (k === 5 && st.dump !== 0) { st.dump = (st.dump || 6) - 1; fs.appendFileSync('/tmp/dump.txt', d.toString() + '\n'); } } if (k === 1 && !tid) { const m = JSON.parse(d), t = (m.tournaments || []).find(x => x.name === 'Yuk'); if (t) tid = t.id; const T = m.t && m.t[1]; if (T) for (const x in T) if (T[x].n && T[x].n.name === 'Yuk') tid = x; } return; }
    if (/"type":"(lbGo|lbQuickReady)/.test(h)) { const m = JSON.parse(d); if (m.roomId) { c.ep = (c.ep || 0) + 1; room(c, m.roomId); } }
    else if (/"type":"error/.test(h)) { const m = JSON.parse(d); st.err[m.message] = (st.err[m.message] || 0) + 1; } });
  w.on('error', () => {}); w.on('close', () => { st.err['uzildi'] = (st.err['uzildi'] || 0) + 1; });
  return new Promise(ok => w.on('open', () => { c.send({ type: 'lbHello', initData: c.i, presenceV: 2, archV: 1, ...(DV ? { dv: 1 } : {}) }); ok(c); }));
}
(async () => {
  for (let i = 0; i < 120; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/health')).ok) break; } catch (e) {} await wait(500); }
  const t0 = Date.now(); for (let i = 0; i < N; i += 25) { C.push(...await Promise.all(Array.from({ length: Math.min(25, N - i) }, (_, k) => cli(i + k)))); await wait(60); } console.log(N + ' kishi ulandi: ' + (Date.now() - t0) + ' ms'); await wait(3000);
  C[0].send({ type: 'lbTCreate', kind: 'arena', name: 'Yuk', tc: '3+2', duration: 60, startIn: 30, prize: 0 }); for (let i = 0; i < 100 && !tid; i++) await wait(100); if (!tid) throw Error('turnir ochilmadi ' + JSON.stringify(st.err));
  const A = Math.min(200, Math.floor(N * .4)), Q = Math.floor(N * .7); for (let i = 1; i < A; i++) { C[i].send({ type: 'lbTJoin', tid }); if (i % 20 === 0) await wait(50); } await wait(2500); C[0].send({ type: 'lbTStart', tid }); for (let i = 0; i < A; i++) C[i].a = 1; for (let i = A; i < Q; i++) { C[i].q = 1; C[i].send({ type: 'lbQuick', tc: '3+2' }); }
  setInterval(() => { for (let i = 0; i < A; i++) if (!C[i].room) { const c = C[i]; for (const e of [c.ep || 0, (c.ep || 1) - 1]) c.send({ type: 'lbArenaHall', tid, ready: true, epoch: e }); } }, 1500);
  await wait(15000); on = true; const from = Date.now(); await wait(SEC * 1000); on = false;
  const L = fs.readFileSync(path.join(D, 'lag'), 'utf8').trim().split('\n').map(JSON.parse).filter(x => x.t > from && x.t <= from + SEC * 1000), pc = (a, p) => { a = a.slice().sort((x, y) => x - y); return Math.round(a[Math.min(a.length - 1, Math.floor(a.length * p))] || 0); }, av = a => Math.round(a.reduce((x, y) => x + y, 0) / (a.length || 1));
  console.log(JSON.stringify({ kishi: N, yangi: DV, oyinlar: st.games, yurish: st.moves, 'yurish ms (o‘rta/p95/p99/eng)': [pc(st.rtt, .5), pc(st.rtt, .95), pc(st.rtt, .99), pc(st.rtt, 1)].join('/'), 'server %': av(L.map(x => x.cpu)), 'server eng %': pc(L.map(x => x.cpu), 1), 'kechikish p99 o‘rta': av(L.map(x => x.p99)), 'eng uzun to‘xtash': pc(L.map(x => x.max), 1), 'MB/s': +(st.bytes / SEC / 1e6).toFixed(2), 'KB/kishi/s': +(st.bytes / SEC / N / 1e3).toFixed(1), holat: st.state, heap: pc(L.map(x => x.heap), 1), xato: st.err }, null, 1));
  if (process.env.PROF) { srv.kill('SIGINT'); await wait(6000); console.log('prof', fs.readdirSync(D).filter(x => /cpuprofile/.test(x)).map(x => path.join(D, x)).join('\n')); }
  else console.log('papka', D); srv.kill('SIGKILL'); process.exit();
})().catch(e => { console.error(e); srv.kill('SIGKILL'); process.exit(1); });
