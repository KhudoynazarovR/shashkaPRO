'use strict';
// Dragon 2-avlod: qoidalar saytniki bilan bir xil, baza to'g'ri, ko'prik va zaxira ishlaydi
const test = require('node:test'), assert = require('node:assert/strict'), { spawnSync } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const ROOT = path.resolve(__dirname, '..'), R = require('../kkrules.js'), D = fs.mkdtempSync(path.join(os.tmpdir(), 'dg2-')), BIN = path.join(D, 'd2');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const cc = spawnSync('gcc', ['-O2', '-w', '-o', BIN, path.join(ROOT, 'engine/dragon2.c'), '-pthread', '-lm']), skip = cc.error ? 'gcc yo\'q' : false;
const wire = (b, s, t) => { let o = (s > 0 ? 1 : 2) + (t == null ? '' : ' ' + t) + '\n'; for (let y = 0; y < 8; y++) { for (let x = y % 2 ? 6 : 7; x >= 0; x -= 2) { const p = b[y * 8 + x]; o += (p === 0 ? 0 : p > 0 ? (p === 1 ? 5 : 9) : p === -1 ? 6 : 10) + ' '; } o += '\n'; } return o; };
const init = () => Array.from({ length: 64 }, (_, i) => ((i >> 3) + (i & 7)) % 2 ? (i < 24 ? -1 : i >= 40 ? 1 : 0) : 0);
let sd = 7; const rn = n => (sd = (sd * 1103515245 + 12345) & 0x7fffffff, (sd >> 8) % n);
const uniq = L => new Map(L.map(m => [m.from + '|' + m.to + '|' + m.caps.slice().sort((a, b) => a - b) + '|' + m.board.join(''), m]));
const perft = (b, s, d) => { const U = uniq(R.moves(b, s)); if (d === 1) return U.size; let n = 0; for (const m of U.values()) n += perft(m.board, -s, d - 1); return n; };
test('kompilyatsiya bo\'ladi', { skip }, () => assert.equal(cc.status, 0, String(cc.stderr)));
test('yurishlar soni kkrules.js bilan bir xil (damkali va ko\'p urishli pozitsiyalar ham)', { skip }, () => {
  const P = [[init(), 1]];
  while (P.length < 120) { let b = init(), s = 1; for (let i = rn(70); i > 0; i--) { const L = R.moves(b, s); if (!L.length) break; b = L[rn(L.length)].board; s = -s; } P.push([b, s]); }
  const out = spawnSync(BIN, ['perft', '3'], { input: P.map(p => wire(...p)).join('') }).stdout.toString().trim().split('\n');
  P.forEach((p, i) => { const e = out[i].trim().split(' ').map(Number); for (const d of [1, 2, 3]) { const n = perft(p[0], p[1], d); assert.equal(e[d - 1], n, 'pozitsiya ' + i + ' chuqurlik ' + d); if (!n) break; } });
});
test('protokol: qonuniy yurish, og\'irliklar o\'qiladi, yutuqni topadi', { skip }, () => {
  const run = (b, s) => spawnSync(BIN, [], { cwd: path.join(ROOT, 'engine'), input: '9 0\n7 -1\n8 20\n' + wire(b, s, 0.2) }).stdout.toString().trim();
  for (const s of [1, -1]) { const v = run(init(), s).split(' ').map(Number); assert.equal(v.length, 8); assert(R.moves(init(), s).some(m => m.from === v[1] * 8 + 7 - v[0] && m.to === v[3] * 8 + 7 - v[2])); assert(Math.abs(v[5]) < 100, 'boshlang\'ich pozitsiya teng'); }
  const b = Array(64).fill(0); b[56] = 2; b[62] = 2; b[1] = 1; b[3] = -1; assert(+run(b, 1).split(' ')[5] > 100);
  assert.equal(fs.statSync(path.join(ROOT, 'engine/dragon2.w')).size, 4 + 15 * 6561 * 2 * 2 + 16 * 2 * 4);
});
test('kitobdagi hamma yurish qonuniy', () => {
  const K = JSON.parse(fs.readFileSync(path.join(ROOT, 'engine/dragon2-kitob.json'))); let n = 0;
  for (const [k, e] of Object.entries(K)) { const b = [...k.slice(0, 64)].map(x => x - 2), q = e[0].split('-').map(Number); assert(R.moves(b, k[64] === 'w' ? 1 : -1).some(m => m.from === q[0] && m.path.join() === q.slice(1).join()), k); n++; }
  assert(n > 1500);
});
test('ko\'prik: yurish, noaniq urish, zaxira dvigatel', { skip, timeout: 120000 }, () => {
  const T = path.join(D, 'sayt'); fs.mkdirSync(path.join(T, 'engine'), { recursive: true });
  for (const f of ['dragonai.js', 'dragonbook.js', 'dragonlearn.js', 'dragonfix.js', 'kkrules.js', 'debyut.js']) if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(T, f));
  for (const f of ['dragon.c', 'dragon2.c', 'dragon2.w', 'dragon2-kitob.json']) fs.copyFileSync(path.join(ROOT, 'engine', f), path.join(T, 'engine', f));
  fs.writeFileSync(path.join(T, 'store.js'), 'module.exports={db:{},save(){},isReady:()=>false}');
  const js = `const E=require('./dragonai.js'),R=require('./kkrules.js');const go=j=>new Promise(r=>E.move(j,r));let n=0;const iv=setInterval(async()=>{if(!E.isReady()){if(++n>400)process.exit(3);return}clearInterval(iv);
    const b=Array.from({length:64},(_,i)=>((i>>3)+(i&7))%2?(i<24?-1:i>=40?1:0):0),o={v:E.version()};
    o.a=await go({board:b,side:1,time:.1,eng:'dragon',dragonMode:'Bullet',dragonRemaining:50,dragonIncrement:1});
let q=5;const rn=n=>(q=(q*1103515245+12345)&0x7fffffff,(q>>8)%n);let amb=0,ring=0;o.bad=[];
    for(let t=0;t<200000&&(amb<4||ring<4);t++){const z=Array(64).fill(0);z[[1,3,5,7,8,10,12,14,17,19,21,23,24,26,28,30,33,35,37,39,40,42,44,46,49,51,53,55,56,58,60,62][rn(32)]]=2;for(let i=0;i<7;i++){const c=rn(64);if(((c>>3)+(c&7))%2&&!z[c]&&c<56)z[c]=-1}
      const L=R.moves(z,1);if(!L.length||!L[0].caps.length)continue;const A=L.some(m=>L.some(k=>k!==m&&k.from===m.from&&k.to===m.to&&k.caps.length===m.caps.length&&k.board.join()!==m.board.join())),C=L.some(m=>m.from===m.to);
      if(!(A&&amb<4)&&!(C&&ring<4))continue;if(A)amb++;if(C)ring++;const r=await go({board:z,side:1,time:.05,workshop:true});if(r.error||!L.some(m=>m.from===r.from&&m.path.join()===r.path.join()))o.bad.push([z.join(''),r])}
    o.amb=amb;o.ring=ring;console.log('NATIJA'+JSON.stringify(o));process.exit()},100)`;
  const run = env => { const r = spawnSync(process.execPath, ['-e', js], { cwd: T, env: { ...process.env, ...env } }), l = r.stdout.toString().split('\n').find(x => x.startsWith('NATIJA')); assert(l, r.stdout + '' + r.stderr); return JSON.parse(l.slice(6)); };
  const x = run({}); assert.equal(x.v, 2); assert(Number.isInteger(x.a.from) && !x.a.error); assert.deepEqual(x.bad, []); assert(x.amb >= 4 && x.ring >= 4, 'noaniq ' + x.amb + ', aylanma ' + x.ring);
  fs.writeFileSync(path.join(T, 'engine/dragon2.c'), 'buzuq'); fs.utimesSync(path.join(T, 'engine/dragon2.c'), new Date(Date.now() + 5000), new Date(Date.now() + 5000));
  const y = run({}); assert.equal(y.v, 1, 'eski dvigatelga qaytadi'); assert(!y.a.error);
});
test('6 donali baza: 4 ta donaga qarshi 2 damka yutiladi, ikkala rangda (baza yaratilgan bo\'lsa)', { skip: skip || !fs.existsSync(path.join(ROOT, 'engine/tb6.wld')) }, () => {
  const run = (b, s) => spawnSync(BIN, [], { cwd: path.join(ROOT, 'engine'), input: '9 0\n7 -1\n8 20\n' + wire(b, s, 0.05) }).stdout.toString().trim().split(' ').map(Number), mir = b => b.map((_, i) => -b[63 - i] || 0);
  const D = Array.from({ length: 64 }, (_, i) => i).filter(i => ((i >> 3) + (i & 7)) % 2); let win = 0;
  for (let t = 0; t < 60; t++) { const b = Array(64).fill(0); for (let j = 0; j < 6; j++) { let q; do q = D[rn(32)]; while (b[q] || (j < 2 && q < 8)); b[q] = j < t % 3 ? 1 : j < 4 ? 2 : -2; }
    const x = run(b, 1), y = run(mir(b), -1); assert.equal(x[5] > 39000, y[5] < -39000, 'ranglar farq qiladi'); if (x[5] > 39000) win++; }
  assert(win > 20, 'yutuqlar ' + win);
});
test('neyron tarmoq o\'qiladi, bahoga ta\'sir qiladi va fayl bo\'lmasa dvigatel eskicha ishlaydi', { skip }, () => {
  const inp = '8 9\n1 5\n' + Array.from({ length: 8 }, (_, y) => Array(4).fill(y < 3 ? 6 : y > 4 ? 5 : 0).join(' ')).join('\n') + '\n', go = nn => { const r = spawnSync(BIN, [], { cwd: path.join(ROOT, 'engine'), input: inp, env: { ...process.env, DRAGON_NN: nn } }); return [r.stdout.toString().trim(), +(/n(\d+)/.exec(r.stderr.toString()) || [])[1]]; };
  const a = go('yoq.nn'), b = go('dragon2.nn'); for (const x of [a, b]) assert.match(x[0], /^\d \d \d \d 0 -?\d+ 9 0$/); assert.notEqual(a[1], b[1], 'tarmoq ishlamayapti');
});
