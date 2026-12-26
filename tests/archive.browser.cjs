// Arxiv ko'rinishi (telefon o'lchami): kartalar, bo'limlar, qidiruv, sevimlilar, kunduzgi/tungi rang, «Yana ko'rsatish», Ugolki, haftalik tugmalar.
// CHROMIUM_PATH=/usr/bin/google-chrome node tests/archive.browser.cjs
const { chromium } = require('playwright'), { spawn } = require('node:child_process'), path = require('node:path'), assert = require('node:assert/strict'), os = require('node:os'), fs = require('node:fs');
const PORT = 3984, OUT = process.env.ARTIFACT_DIR || os.tmpdir(), U = 'http://127.0.0.1:' + PORT + '/', wait = ms => new Promise(r => setTimeout(r, ms));
const V = require('../vrules')._t, G = require('../ugcore');
function game(i) {   // qoidaga mos tasodifiy partiya
  let sd = i * 7919 + 13; const rnd = n => (sd = (sd * 1103515245 + 12345) % 2147483648) % n, R = require('../russian-rules'), m = [];
  let st = { b: V.startOf({}), dead: [], forced: null, turn: 'white' };
  for (let k = 0; k < 90; k++) {
    const all = []; for (let a = 0; a < 64; a++) for (let b = 0; b < 64; b++) { if (a === b || !st.b[a >> 3][a & 7] || st.b[b >> 3][b & 7]) continue; const df = Math.abs((a >> 3) - (b >> 3)); if (df !== Math.abs((a & 7) - (b & 7))) continue; const caps = [], dr = Math.sign((b >> 3) - (a >> 3)), dc = Math.sign((b & 7) - (a & 7)); for (let q = 1; q < df; q++) if (st.b[(a >> 3) + dr * q][(a & 7) + dc * q]) caps.push({ r: (a >> 3) + dr * q, c: (a & 7) + dc * q }); if (caps.length > 1) continue; const mv = { from: { r: a >> 3, c: a & 7 }, to: { r: b >> 3, c: b & 7 }, captures: caps }; let x; try { x = V.step(JSON.parse(JSON.stringify(st)), st.turn, mv, null); } catch (e) { continue; } if (x && !x.error) all.push([mv, x.st]); }
    if (!all.length) break; const [mv, n] = all[rnd(all.length)]; m.push([mv.from.r, mv.from.c, mv.to.r, mv.to.c, mv.captures.map(c => [c.r, c.c])]); st = n;
  }
  return { key: String(i).padStart(64, '0'), id: 'g' + i, at: Date.UTC(2026, 11, 26 - (i / 8 | 0), 6, 50 - i), w: i === 2 ? 'Juda uzun ismli o‘yinchi Abdurahmonov' : 'DragonBOT', b: i % 3 ? 'coletteBOT' : 'Adder', win: ['white', 'draw', 'black'][i % 3], tc: ['1+1', '0+2', '0.5+0'][i % 3], m, end: st.b.flat(), highlight: i === 1 ? { men: 4, kings: 1, total: 5 } : null };
}
(async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'arb-')), srv = spawn('node', ['server.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, PORT, BOT_TOKEN: '', DATABASE_URL: '', REQUIRE_TG: '', DB_FILE: path.join(D, 'p.json'), ARCHIVE_DIR: path.join(D, 'a') } });
  let log = ''; srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => log += d);
  for (let i = 0; i < 120; i++) { try { const j = await (await fetch(U + 'health')).json(); if (j.ok && j.dragon === 2) break; } catch (e) {} await wait(500); }
  const L = Array.from({ length: 40 }, (_, i) => game(i)), us = G.start(), um = []; L[3].weekly = { likes: 2, liked: false };
  for (const [f, t] of [[2, 3], [63, 61]]) um.push([f, t]);
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] }), errors = [], x = await b.newContext({ viewport: { width: 393, height: 740 }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' }), p = await x.newPage();
  p.on('pageerror', e => errors.push(e.message)); p.setDefaultTimeout(20000); await p.addInitScript(() => { try { localStorage.setItem('spLang', 'uz'); } catch (e) {} });
  await x.route(u => u.hostname !== '127.0.0.1', r => r.abort());
  await x.route('**/api/archive?**', r => { const q = new URL(r.request().url()).searchParams, s = q.get('scope'), n = q.get('before'); r.fulfill({ json: s === 'ug' ? { list: [{ key: 'u', id: 'u', at: L[0].at, kind: 'ug', w: 'Ali', b: 'Vali', win: 'white', m: um, preview: us.b.join('') }], next: null } : s === 'beautiful-games' ? { list: [], next: null } : n ? { list: L.slice(30), next: null } : { list: L.slice(0, 30), next: 'x' } }); });
  const shot = s => p.screenshot({ path: OUT + '/ar-' + s + '.png' }), cards = () => p.locator('#mnArch .arC').count(), cnt = () => p.innerText('#mnArch .arTop p b');
  try {
    await wait(3000); await p.goto(U, { timeout: 60000, waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.mnArchOpen); await wait(4500); await p.evaluate(() => window.mnArchOpen('all')); await p.waitForSelector('#mnArch .arC');
    await p.evaluate(() => { document.getElementById('mnArch').style.zIndex = 2147483000; });   // birinchi kirishdagi oynalar ustida
    assert.equal(await cards(), 30); assert.equal(await cnt(), '30+'); await shot('tun');
    const w = await p.evaluate(() => { const a = document.getElementById('mnArch'), c = a.querySelector('.arC').getBoundingClientRect(), f = a.querySelector('.arF').getBoundingClientRect(); return { ov: a.scrollWidth - a.clientWidth, l: c.left, r: a.clientWidth - c.right, f: f.width }; }); console.log(JSON.stringify(w)); assert(w.ov <= 0 && w.l === 0 && w.r === 0 && w.f >= 160);
    // kartadagi oxirgi holat partiyaning haqiqiy oxirgi holati bilan bir xil
    const got = await p.evaluate(() => [...document.querySelectorAll('#mnArch .arC')].map(c => [...c.querySelectorAll('.arN>span')].map(e => parseInt(e.textContent.replace(/\D/g, '')))));
    got.forEach((g, i) => assert.deepEqual(g, [L[i].end.filter(v => v === 1 || v === 3).length, L[i].end.filter(v => v === 2 || v === 4).length], 'partiya ' + i));
    assert.match(await p.innerText('#mnArch [data-i="1"]'), /5 ta urish \(4 dona, 1 damka\)/); assert.match(await p.innerText('#mnArch [data-i="0"]'), /DragonBOT\s+yutdi/); assert.match(await p.innerText('#mnArch [data-i="1"]'), /Durang/); assert.match(await p.innerText('#mnArch [data-i="3"]'), /♡ 2/);
    await p.click('#mnArTheme'); await shot('kun'); await p.click('#mnArTheme');
    await p.click('#mnArch [data-save="0"]'); await p.click('#mnArSaved'); assert.equal(await cards(), 1); await p.click('#mnArSaved');
    await p.fill('#mnArQ', 'adder'); assert.equal(await cards(), 10); assert.equal(await cnt(), '10'); assert.equal(await p.evaluate(() => document.activeElement.id), 'mnArQ'); await p.fill('#mnArQ', '');
    await p.evaluate(() => { document.getElementById('mnArch').scrollTop = 1500; }); await p.click('#mnArMore'); await p.waitForFunction(() => document.querySelectorAll('#mnArch .arC').length === 40); assert.equal(await cnt(), '40');
    await p.click('[data-arch-scope=beautiful-games]'); await p.waitForFunction(() => /Hozircha/.test(document.getElementById('mnArch').innerText));
    await p.click('[data-arch-scope=ug]'); await p.waitForSelector('#mnArch .arC'); assert.match(await p.innerText('#mnArch .arC'), /Ugolki/); assert((await p.evaluate(() => document.querySelector('#mnArch .arT').scrollLeft)) > 0, 'bo‘limlar joyida qoladi'); assert.equal(await p.locator('#mnArch .arB').count(), 0); await shot('ugolki');
    await p.click('[data-arch-scope=bots]'); await p.waitForSelector('#mnArch [data-i="5"]'); await p.click('#mnArch [data-i="0"] .arF'); await p.waitForSelector('#spBd'); assert.deepEqual(errors, []); console.log('OK');
  } catch (e) { console.log(e.stack, errors, log.slice(-600)); process.exitCode = 1; await shot('xato').catch(() => {}); }
  await b.close(); srv.kill(); process.exit();
})();
