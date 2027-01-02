'use strict';
// Klub va viloyat: admin viloyatni to'g'rilaydi, viloyat turniri faqat adminda, chaqiriq ishlaydi, qidiruv, chat saqlanadi
const test = require('node:test'), assert = require('node:assert/strict'), { spawn } = require('node:child_process'), crypto = require('node:crypto'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), WS = require('ws');
const TOK = '1:sinov', PORT = 3991, D = fs.mkdtempSync(path.join(os.tmpdir(), 'jm-')), wait = ms => new Promise(r => setTimeout(r, ms)), U = 'http://127.0.0.1:' + PORT;
const ini = (id, n) => { const o = { auth_date: String(Math.floor(Date.now() / 1000)), query_id: 'q', user: JSON.stringify({ id, first_name: n }) }, s = Object.keys(o).sort().map(k => k + '=' + o[k]).join('\n'), k = crypto.createHmac('sha256', 'WebAppData').update(TOK).digest(); return new URLSearchParams({ ...o, hash: crypto.createHmac('sha256', k).update(s).digest('hex') }).toString(); };
const CF = path.join(D, 'c.json'), big = Array.from({ length: 75 }, (_, i) => ({ id: 'cx' + i, name: 'Jamoa ' + i, leaderUid: '5' + i, leaderName: 'L' + i, created: i + 1, members: [['5' + i, 'L' + i], ['6' + i, 'M' + i]], chat: i ? [] : [{ id: 'a', uid: '50', name: 'L0', text: 'eski xabar', at: 1 }] }));
big[1].members = Array.from({ length: 130 }, (_, i) => ['7' + String(i).padStart(3, '0'), 'A' + i]); big[0].members.push(['902', 'Vali']);
fs.writeFileSync(CF, JSON.stringify(big));
const srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, NODE_TEST_CONTEXT: '', PORT, BOT_TOKEN: TOK, ADMIN_IDS: '901', DATABASE_URL: '', REQUIRE_TG: '', CLUBS_FILE: CF, DB_FILE: path.join(D, 'p.json'), DATA_DIR: D, GAME_ARCHIVE_DIR: path.join(D, 'a'), DRAGON_MASHQ: '0', DRAGON_DARS: '0', KUZATUV: '0' }, stdio: 'ignore' });
test.after(() => { srv.kill('SIGKILL'); setTimeout(() => process.exit(), 50).unref(); });
function cli(id, n) {
  const w = new WS('ws://127.0.0.1:' + PORT), c = { id: String(id), i: ini(id, n), M: [], w, send: m => w.send(JSON.stringify(m)) }; w.on('message', d => { try { c.M.push(JSON.parse(d)); } catch (e) {} });
  c.get = async (f, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(40)) { const x = c.M.find(f); if (x) { c.M.splice(0, c.M.indexOf(x) + 1); return x; } } throw Error('kutildi: ' + f + ' ' + JSON.stringify(c.M.slice(-3)).slice(0, 400)); };
  c.api = (p, b) => fetch(U + p, { method: b ? 'POST' : 'GET', headers: { 'x-init-data': c.i, 'Content-Type': 'application/json' }, body: b && JSON.stringify(b) }).then(async r => ({ s: r.status, j: await r.json() }));
  return new Promise((ok, no) => { w.on('error', no); w.on('open', () => { c.send({ type: 'lbHello', initData: c.i }); ok(c); }); });
}
const txt = m => JSON.stringify(m);
test('klub va viloyat tuzatishlari', { timeout: 90000 }, async () => {
  for (let i = 0; i < 80; i++) { try { if ((await fetch(U + '/health')).ok) break; } catch (e) {} await wait(500); }
  const A = await cli(901, 'Admin'), B = await cli(902, 'Vali'), K = await cli(903, 'Soli'); await wait(1200);
  for (const [c, r] of [[A, 'Toshkent'], [B, 'Jizzax'], [K, 'Jizzax']]) assert.equal((await c.api('/api/region', { r })).j.my, r);
  // viloyatni o'zi 30 kunda bir marta, admin — istalgan payt
  assert.equal((await B.api('/api/region', { r: 'Andijon' })).s, 400);
  assert.equal((await B.api('/api/mod', { uid: '902', act: 'region', r: 'Andijon' })).s, 403);
  A.send({ type: 'lbTCap', reg: 'Jizzax', uid: '902' }); await wait(300);
  const inReg = async (c, id) => { c.M.length = 0; c.send({ type: 'lbClubView', cid: id }); return (await c.get(m => m.clubOne && m.clubOne.id === id)).clubOne; };
  assert.equal((await inReg(B, 'reg_jiz')).cap.uid, '902');
  assert.equal((await A.api('/api/mod', { uid: '902', act: 'region', r: 'Yo‘q' })).s, 400);
  const g = await A.api('/api/mod', { uid: '902', act: 'region', r: 'Andijon' }); assert.equal(g.s, 200); assert.equal(g.j.old, 'Jizzax');
  assert.equal((await A.api('/api/user/902')).j.region, 'Andijon');
  const j = await inReg(B, 'reg_jiz'), a = await inReg(B, 'reg_and');
  assert.equal(j.joined, false); assert.equal(j.cap, null, 'ketgan kapitan qoldi'); assert.equal(a.joined, true); assert(a.members.some(x => x.uid === '902'));
  // viloyat jamoalari bilan turnirni faqat admin ochadi
  B.send({ type: 'lbClubCreate', name: 'Vali klubi', open: true }); await wait(400); B.M.length = 0; B.send({ type: 'lbClubFind', q: 'vali' });
  const f = await B.get(m => m.type === 'lbClubFound'); assert.equal(f.rows[0].name, 'Vali klubi'); const my = f.rows[0].id;
  B.send({ type: 'lbTCreate', kind: 'arena', name: 'Yashirin', tc: '3+2', duration: 30, startIn: 5, prize: 100, clubIds: [my, 'reg_and', 'reg_jiz'] });
  await B.get(m => /faqat admin ochadi/.test(txt(m)) && !m.tournaments);
  A.send({ type: 'lbTCreate', kind: 'arena', name: 'Vil', tc: '3+2', duration: 30, startIn: 5, clubIds: ['reg_and', 'reg_jiz'] });
  const t = (await A.get(m => (m.tournaments || []).some(x => x.name === 'Vil'))).tournaments.find(x => x.name === 'Vil'); assert.deepEqual(t.clubIds, ['reg_and', 'reg_jiz']);
  // chaqiriq: kapitan — ishlaydi, oddiy a'zo — yo'q
  A.send({ type: 'lbTCap', reg: 'Jizzax', uid: '903' }); await wait(300); B.M.length = 0;
  B.send({ type: 'lbClubCall', cid: 'reg_and', tid: t.id }); await B.get(m => /Faqat klub kapitani/.test(txt(m)));
  A.M.length = 0; await A.api('/api/mod', { uid: '902', act: 'region', r: 'Jizzax' }); await wait(200); B.M.length = 0;
  K.send({ type: 'lbClubCall', cid: 'reg_jiz', tid: t.id }); await B.get(m => /kapitan sizni turnirga chaqirdi/.test(txt(m))); await K.get(m => /Chaqiriq yuborildi: 1 a/.test(txt(m)));
  // ro'yxat: viloyatlar doim bor, 60 tadan keyingilari so'ralganda keladi
  K.M.length = 0; K.send({ type: 'lbClubView', cid: '' }); const L = (await K.get(m => m.clubs)).clubs; assert.equal(L.length, 60); assert.equal(L.filter(x => /^reg_/.test(x.id)).length, 13);
  K.send({ type: 'lbClubFind', q: '', off: 60 }); const n = await K.get(m => m.type === 'lbClubFound'); assert(n.rows.length > 20); assert.equal(n.rows.length + 60, n.total); assert(!n.rows.some(x => L.some(y => y.id === x.id)));
  // a'zolar: 60 ta, so'ralsa hammasi; chat server yonganda o'chmaydi
  K.send({ type: 'lbClubView', cid: 'cx1' }); assert.equal((await K.get(m => m.clubOne && m.clubOne.id === 'cx1')).clubOne.members.length, 60);
  K.send({ type: 'lbClubView', cid: 'cx1', n: 180 }); assert.equal((await K.get(m => m.clubOne && m.clubOne.id === 'cx1' && m.clubOne.members.length > 60)).clubOne.members.length, 130);
  assert.equal((await inReg(B, 'cx0')).chat[0].text, 'eski xabar');
  for (const c of [A, B, K]) c.w.close();
});
