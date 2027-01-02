'use strict';
// Jamoa: yaratish, so'rov, kapitanlik; jamoaviy Arena va Swiss: jamoadoshlar uchrashmaydi, jamoa qotiriladi, hisobga N kishi; juftlik va mini o'yin turnirini hamma ochadi
const test = require('node:test'), assert = require('node:assert/strict'), { spawn } = require('node:child_process'), crypto = require('node:crypto'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), WS = require('ws');
const TOK = '1:sinov', PORT = 3989, D = fs.mkdtempSync(path.join(os.tmpdir(), 'jv-')), wait = ms => new Promise(r => setTimeout(r, ms)), U = 'http://127.0.0.1:' + PORT, ROOT = path.join(__dirname, '..');
const ini = (id, n) => { const o = { auth_date: String(Math.floor(Date.now() / 1000)), query_id: 'q', user: JSON.stringify({ id, first_name: n }) }, s = Object.keys(o).sort().map(k => k + '=' + o[k]).join('\n'), k = crypto.createHmac('sha256', 'WebAppData').update(TOK).digest(); return new URLSearchParams({ ...o, hash: crypto.createHmac('sha256', k).update(s).digest('hex') }).toString(); };
const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, NODE_TEST_CONTEXT: '', PORT, BOT_TOKEN: TOK, ADMIN_IDS: '901', DATABASE_URL: '', REQUIRE_TG: '', CLUBS_FILE: path.join(D, 'c.json'), DB_FILE: path.join(D, 'p.json'), DATA_DIR: D, GAME_ARCHIVE_DIR: path.join(D, 'a'), DRAGON_MASHQ: '0', DRAGON_DARS: '0', KUZATUV: '0' }, stdio: 'ignore' });
test.after(() => { srv.kill('SIGKILL'); setTimeout(() => process.exit(), 50).unref(); });
function cli(id, n) {
  const w = new WS('ws://127.0.0.1:' + PORT), c = { id: String(id), i: ini(id, n), M: [], w, send: m => w.send(JSON.stringify(m)) }; w.on('message', d => { try { const m = JSON.parse(d); c.M.push(m); if (m.tournaments) c.T = m.tournaments; } catch (e) {} });
  c.get = async (f, ms = 9000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(40)) { const x = c.M.find(f); if (x) { c.M.splice(0, c.M.indexOf(x) + 1); return x; } } throw Error('kutildi: ' + f + ' ' + JSON.stringify(c.M.slice(-3)).slice(0, 400)); };
  c.say = re => c.get(m => re.test(JSON.stringify(m)) && !m.tournaments); c.one = async cid => { c.M.length = 0; c.send({ type: 'lbClubView', cid }); return (await c.get(m => m.clubOne && m.clubOne.id === cid)).clubOne; };
  c.tour = async (f, ms = 9000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(60)) { const x = (c.T || []).find(f); if (x) return x; } throw Error('turnir yo‘q: ' + f + JSON.stringify(c.M.slice(-4)).slice(0, 500)); };
  return new Promise((ok, no) => { w.on('error', no); w.on('open', () => { c.send({ type: 'lbHello', initData: c.i }); ok(c); }); });
}
let P = [], A, c1, c2;
test('jamoa: yopiq jamoaga so‘rov, hammasini qabul, kapitanlik, chiqish qoidasi', { timeout: 90000 }, async () => {
  for (let i = 0; i < 80; i++) { try { if ((await fetch(U + '/health')).ok) break; } catch (e) {} await wait(500); }
  A = await cli(901, 'Admin'); for (let i = 0; i < 6; i++) P.push(await cli(910 + i, 'O' + i)); await wait(1200);
  P[0].send({ type: 'lbClubCreate', name: 'Yulduz', open: false, col: '#7a4bb3' }); c1 = (await P[0].get(m => m.type === 'lbClubMade')).id;
  P[1].send({ type: 'lbClubJoin', cid: c1 }); P[2].send({ type: 'lbClubJoin', cid: c1 }); await wait(500); let o = await P[0].one(c1); assert.equal(o.pend.length, 2); assert(o.pend[0].elo > 0); assert.equal(o.col, '#7a4bb3'); assert.equal((await P[1].one(c1)).joined, false);
  P[1].send({ type: 'lbClubAcceptAll', cid: c1 }); await P[1].say(/Faqat klub adminlari/); P[0].send({ type: 'lbClubAcceptAll', cid: c1 }); await wait(300); o = await P[0].one(c1); assert.equal(o.count, 3); assert(o.members.every(m => m.on));
  P[0].send({ type: 'lbClubLeave', cid: c1 }); await P[0].say(/Avval kapitanlikni/); P[1].send({ type: 'lbClubCap', cid: c1, uid: '911' }); await P[1].say(/faqat kapitan/); P[0].send({ type: 'lbClubCap', cid: c1, uid: '999' }); await P[0].say(/jamoada yo/);
  P[0].send({ type: 'lbClubCap', cid: c1, uid: '911' }); await wait(300); o = await P[0].one(c1); assert.equal(o.cap.uid, '911'); assert.equal(o.isAdmin, true); P[1].send({ type: 'lbClubCap', cid: c1, uid: '910' }); await wait(200);
  P[3].send({ type: 'lbClubCreate', name: 'Burgut', open: true }); c2 = (await P[3].get(m => m.type === 'lbClubMade')).id; for (const i of [4, 5, 0]) P[i].send({ type: 'lbClubJoin', cid: c2 }); await wait(400); assert.equal((await P[3].one(c2)).count, 4);
});
const play = async (L, rounds) => {   // juftlangan xonalar: kim kim bilan; qora taslim bo'ladi
  const seen = new Set(), pr = []; for (const t0 = Date.now(); Date.now() - t0 < 40000 && pr.length < rounds; await wait(80)) for (const c of L) { const g = c.M.find(m => m.type === 'lbGo' && m.roomId && !seen.has(c.id + m.roomId)); if (!g) continue; seen.add(c.id + g.roomId); const o = pr.find(x => x.r === g.roomId); if (o) o.p.push(c); else pr.push({ r: g.roomId, p: [c] }); }
  await wait(500); for (const c of L) for (const m of c.M) if (m.type === 'lbGo' && m.roomId) { const o = pr.find(x => x.r === m.roomId); if (o && !o.p.includes(c)) o.p.push(c); } return pr;
};
for (const kind of ['arena', 'swiss']) test('jamoaviy ' + kind, { timeout: 120000 }, async () => {
  const nm = 'Jang ' + kind; P.forEach(c => { c.M.length = 0; }); P[0].send({ type: 'lbTCreate', kind, name: nm, tc: '0.25+1', pos: 'std', duration: 30, rounds: 3, interval: 10, startIn: 30, prize: 100, lead: 2, berserk: false, clubIds: [c1, c2], cid: c1 });
  let t = await P[0].tour(x => x.name === nm); assert.equal(t.lead, 2); assert.equal(t.team, true); assert.equal(t.players[0].cid, c1, 'ikki jamoali odam o‘zi tanlagan jamoada emas');
  for (let i = 1; i < 6; i++) P[i].send({ type: 'lbTJoin', tid: t.id, cid: i < 3 ? c1 : c2 }); await wait(900); P[0].send({ type: 'lbTStart', tid: t.id }); if (kind === 'arena') for (const c of P) c.hi = setInterval(() => c.send({ type: 'lbArenaHall', tid: t.id, ready: true, epoch: 0 }), 1500);
  const pr = await play(P, 3); P.forEach(c => clearInterval(c.hi)); assert(pr.length >= 2, 'juftlik kam ' + pr.length); const team = c => P.indexOf(c) < 3 ? 1 : 2; for (const x of pr) if (x.p.length === 2) assert.notEqual(team(x.p[0]), team(x.p[1]), 'jamoadoshlar uchrashdi');
  P[1].send({ type: 'lbClubLeave', cid: c1 }); await wait(300); t = await A.tour(x => x.id === t.id && x.status === 'running'); assert.equal(t.clubs.find(x => x.id === c1).players, 3, 'jamoadan chiqqan odam hisobdan tushib qoldi'); P[1].send({ type: 'lbClubJoin', cid: c1 }); await wait(200); P[0].send({ type: 'lbClubAcceptAll', cid: c1 });
  A.M.length = 0; A.send({ type: 'lbClubTours', cid: c2, off: 0 }); const h = await A.get(m => m.type === 'lbClubTours'); const r = h.open.find(x => x.id === t.id); assert(r); assert.equal(r.teams.length, 2); assert.equal(r.n, 6);
  A.send({ type: 'lbTOne', tid: t.id }); assert.equal((await A.get(m => m.type === 'lbTOne')).t.id, t.id);
});
test('turnir ketayotganda o‘yinchisiga taklif bormaydi; turnir ichidan so‘rov qabul qilinsa turnirga ham yoziladi', { timeout: 60000 }, async () => {
  const X = await cli(931, 'Xurshid'), Y = await cli(932, 'Yunus'); await wait(700); const t = X.T.find(x => x.name === 'Jang swiss'); assert.equal(t.status, 'running');
  X.send({ type: 'lbChallenge', toUid: '914', tc: '3+2' }); await X.say(/hozir turnirda/); X.send({ type: 'mgInvite', g: 'mm', to: '914' }); await X.say(/hozir turnirda/);
  X.send({ type: 'lbChallenge', toUid: '932', tc: '3+2' }); await Y.get(m => m.type === 'lbChallengeIn');
  P[0].M.length = 0; P[0].send({ type: 'lbTCreate', kind: 'arena', name: 'Kutish', tc: '3+2', duration: 30, startIn: 30, prize: 100, clubIds: [c1, c2], cid: c1 }); const k = await X.tour(x => x.name === 'Kutish').catch(e => { throw Error(JSON.stringify(P[0].M.filter(m => m.type !== 'lbState')).slice(0, 400)); });
  X.send({ type: 'lbClubJoin', cid: c1, tid: k.id }); await wait(300); assert(!X.T.find(x => x.id === k.id).players.some(p => p.uid === '931')); P[0].send({ type: 'lbClubAccept', cid: c1, uid: '931' }); await X.tour(x => x.id === k.id && x.players.some(p => p.uid === '931' && p.cid === c1));
  Y.send({ type: 'lbClubJoin', cid: c2, tid: k.id }); await Y.tour(x => x.id === k.id && x.players.some(p => p.uid === '932' && p.cid === c2)); assert.equal((await Y.one(c2)).joined, true);
  X.send({ type: 'lbClubJoin', cid: c2, tid: k.id }); await wait(300); assert.equal(X.T.find(x => x.id === k.id).players.find(p => p.uid === '931').cid, c1, 'jamoasi almashib qoldi');
  X.send({ type: 'lbClubLeave', cid: c2 }); X.w.close(); Y.w.close();
});
test('viloyat Swissi — faqat admin; oddiy o‘yinchi juftlik va Ugolki turnirini ocha oladi', { timeout: 60000 }, async () => {
  for (const [c, r] of [[P[0], 'Andijon'], [P[3], 'Buxoro']]) await fetch(U + '/api/region', { method: 'POST', headers: { 'x-init-data': c.i, 'Content-Type': 'application/json' }, body: JSON.stringify({ r }) });
  A.send({ type: 'lbTCreate', kind: 'swiss', name: 'Kubok', tc: '3+2', flag: true, startIn: 30, lead: 3 }); let t = await A.tour(x => x.name === 'Kubok'); assert.equal(t.flag, true); for (const c of [P[0], P[3]]) c.send({ type: 'lbTJoin', tid: t.id }); await wait(700); t = await A.tour(x => x.id === t.id && x.regs.length === 2); assert.deepEqual(t.regs.map(x => x.r).sort(), ['Andijon', 'Buxoro']);
  P[4].send({ type: 'lbTCreate', kind: 'swiss', name: 'Oddiy', tc: '3+2', flag: true, startIn: 30, prize: 100 }); assert.equal((await A.tour(x => x.name === 'Oddiy')).flag, false);
  P[4].send({ type: 'lbTCreate', kind: 'arena', game: 'ug', name: 'Ugolki arena', tc: '3+2', duration: 30, startIn: 30, prize: 100 }); assert.equal((await A.tour(x => x.name === 'Ugolki arena')).game, 'ug');
  const pc = (prize, r) => P[5].send({ type: 'lbPairCreate', requestId: r, kind: 'swiss', name: 'Juft', startAt: Date.now() + 3600e3, tc: '3+2', rounds: 3, prize, places: 3, pos: 'std' }); pc(50, 'a'); assert.match((await P[5].get(m => m.type === 'lbPairResult' && m.requestId === 'a')).error, /kamida 100/);
  const tan = async () => (await (await fetch(U + '/api/user/915', { headers: { 'x-init-data': P[5].i } })).json()).diamonds, b0 = await tan(); pc(150, 'b'); const g = await P[5].get(m => m.type === 'lbPairResult' && m.requestId === 'b'); assert(!g.error, g.error); assert.equal(await tan(), b0 - 150); pc(150, 'c'); assert.match((await P[5].get(m => m.type === 'lbPairResult' && m.requestId === 'c')).error, /o‘zingiz ochgan/);
  P[4].send({ type: 'lbPairCancelEvent', requestId: 'd', tid: g.tid }); assert((await P[4].get(m => m.type === 'lbPairResult' && m.requestId === 'd')).error); P[5].send({ type: 'lbPairCancelEvent', requestId: 'e', tid: g.tid }); assert(!(await P[5].get(m => m.type === 'lbPairResult' && m.requestId === 'e')).error); assert.equal(await tan(), b0, 'sovrin qaytmadi'); for (const c of [A, ...P]) c.w.close();
});
