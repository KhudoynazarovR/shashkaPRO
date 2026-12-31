// Video sinovlari uchun qonuniy partiya (har safar bir xil): videoview.js tayyorlagan __spVid ko'rinishida
const fs = require('fs'), path = require('path'), vm = require('vm'), R = require('../russian-rules.js');
module.exports = (uzun = 50, urug = 7) => {
  let s = urug; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, M = []; let b = R.startPosition(), side = 'white';
  for (let i = 0; i < uzun; i++) { const A = R.getAllMoves(b, side); if (!A.length) break; const m = A[Math.floor(rnd() * A.length)], p = m.path.map(q => Array.isArray(q) ? q : [q.r, q.c]), f = m.from ? [m.from.r ?? m.from[0], m.from.c ?? m.from[1]] : p[0]; M.push({ path: p[0][0] === f[0] && p[0][1] === f[1] ? p : [f, ...p], caps: (m.captures || []).map(q => Array.isArray(q) ? q : [q.r, q.c]) }); b = R.applyMove(b, m); side = side === 'white' ? 'black' : 'white'; }
  const w = {}, doc = { getElementById: () => null, createElement: () => ({ style: {} }), body: { appendChild() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../videoview.js'), 'utf8'), { window: w, document: doc, alert() {}, Telegram: undefined });
  w.spVideo({ white: 'Sadirdinov M🔥 1460', black: 'Ramazon 2080', winner: 'black', moves: M }); const v = JSON.parse(JSON.stringify({ ...w.__spVid, tg: undefined, close: undefined })); return v;
};
// muharrir.js dagi boshlang'ich sozlama (sinov uchun)
module.exports.P = (v, o = {}) => { const src = fs.readFileSync(path.join(__dirname, '../public/video/muharrir.js'), 'utf8'), fx = {}; for (const k of ['iz', 'uchqun', 'portlash', 'nur']) fx[k] = 1; const d = /const DEF=(\{.*\});/.exec(src)[1]; const P = new Function('VD', 'LG', 'BF', 'MB', 'return ' + d)(v, v.moves.length - 1, { ...fx, portlash: .7, nur: .1 }, 0); return Object.assign(P, { lh: { s: 3, z: 4, d: 2, q: 1, b: 1, y: 5 } }, o); };
