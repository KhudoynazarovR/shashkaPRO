'use strict';
// «Video yaratish» oynasidagi effekt, kamera, filtr va lahza rasmlarini chizadi (qimirlaydigan lentalar): node tools/video-rasm.js
// Natija: public/video/kr/{fx,kam,fl,s,z,d,q,b,y}.webp — har qator bitta rasm, ustunlari kadrlar. sahna.js yoki lahza.js da effekt o'zgarsa qayta yurgiz.
const fs = require('fs'), path = require('path'), V = require('../videochiz.js'), mk = require('../tests/videopartiya.cjs');
const OUT = path.join(__dirname, '../public/video/kr'), Z = 112;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // kichik namuna partiya: qurbonlik, keyin o'rtadan o'tadigan uchta urish va damka
  const T = Array.from({ length: 64 }, () => '.'), qo = (s, L) => L.forEach(([a, b]) => { T[a * 8 + b] = s; }); qo('w', [[5, 0], [6, 1], [7, 0], [7, 4], [6, 7]]); qo('b', [[3, 0], [3, 4], [1, 6], [0, 1], [1, 2]]);
  const vd = { moves: [{ f: [5, 0], p: [[4, 1]], c: [], k: 0, t: 'a3-b4', ts: 'a3-b4' }, { f: [3, 0], p: [[5, 2]], c: [[4, 1]], k: 0, t: 'a5:c3', ts: 'a5:c3' }, { f: [6, 1], p: [[4, 3], [2, 5], [0, 7]], c: [[5, 2], [3, 4], [1, 6]], k: 1, t: 'b2:d4:f6:h8', ts: 'b2:h8' }], start: T.filter((_, i) => ((i >> 3) + i % 8) % 2).join(''), w: 'Ali', b: 'Vali', we: '1500', be: '1480', win: 'w', init: '' };
  const { R, kanvas, api } = V.muhit({ vd, port: 1 }), W = 432, H = 768, c = kanvas(W, H), g = c.getContext('2d'), yoq = { s: -1, z: -1, d: -1, q: -1, b: -1, y: -1 };
  const P0 = o => mk.P(vd, { style: 45, pc: 0, board: 24, mus: 0, muq: 0, punch: 0, cam: 0, tz: 0, on: {}, fx: {}, title: '', lh: yoq, ...o });
  const lenta = async (nom, L, n) => {
    const o = kanvas(Z * n, Z * L.length), q = o.getContext('2d'); q.imageSmoothingQuality = 'high';
    for (let y = 0; y < L.length; y++) {
      const [P, vaqt, kes] = L[y], S = api.build(P), T = vaqt(S, api.hits(P, S));
      for (let x = 0; x < n; x++) { const t = T[0] + (T[1] - T[0]) * x / n; do { await R.kut(); api.frame(P, S, t, g, W, H); } while (R.W.size); const k = kes || [14, 170, 404, 404]; q.drawImage(c, k[0], k[1], k[2], k[3], x * Z, y * Z, Z, Z); }
    }
    const b = await o.encode('webp', 74); fs.writeFileSync(path.join(OUT, nom + '.webp'), b); console.log(nom, L.length + '×' + n, (b.length / 1024 | 0) + ' KB');
  };
  const zarba = (S, h) => { const e = h.filter(x => x.N > 1); return [e[0].t - .12, e[e.length - 1].t + .35]; };
  const yaqin = [100, 250, 230, 230], butun = [14, 164, 404, 404], bosh = [0, 0, 432, 432], savol = [0, 44, 432, 432], yakun = [0, 150, 432, 432];
  await lenta('fx', api.FXN.map(([k]) => [P0({ fx: { [k]: 1 } }), zarba, { portlash: yaqin, uchqun: yaqin, halqa: yaqin, plazma: yaqin, neonr: bosh, kinoq: bosh }[k] || butun]), 12);
  await lenta('kam', api.TKAM.map((_, i) => [P0({ cam: i, fx: { iz: 1 } }), zarba, butun]), 12);
  await lenta('fl', api.FL.map((_, i) => [P0({ fl: i }), S => [2, 2.1], butun]), 1);
  const seg = k => S => { const s = S.find(x => x.k === k); return [s.t0 + s.d * .08, s.t0 + s.d]; };
  const qur = (S, h) => { const s = S.filter(x => x.k === 'mv' && x.i === api.qurI); return s.length ? [s[0].t0 + s[0].d * .5, s[0].t0 + s[0].d * .98] : zarba(S, h); };
  for (const [k, , a] of api.LGR) { const n = api.LAHZA[a].length, V0 = { s: seg('kut'), z: zarba, d: seg('dam'), q: qur, b: seg('bur'), y: seg('outro') }[k]; await lenta(k, Array.from({ length: n }, (_, i) => [P0({ lh: { ...yoq, [k]: i } }), V0, k === 's' ? savol : k === 'y' ? yakun : butun]), 8); }
  process.exit();
})().catch(e => { console.error(e); process.exit(1); });
