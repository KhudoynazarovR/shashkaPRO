'use strict';
// videochiz.js — «Video yaratish» videosini serverda chizadi: alohida past ustuvorli jarayon (videosrv.js ochadi).
// Telefondagi bilan bir xil kod ishlaydi: public/video/{partiya,dunyo,sahna,lahza,ovoz}.js; brauzer o'rniga @napi-rs/canvas, shriftlar video-shrift/ da.
// Ishga tushirish: node videochiz.js vazifa.json chiqish.mp4   (vazifa: { P, vd, tosh, fmt, mb, rasm, kuy, port }) ; holati stdout ga foizda yoziladi
const fs = require('fs'), path = require('path'), vm = require('vm'), { spawn, spawnSync } = require('child_process');
const PUB = path.join(__dirname, 'public'), FPS = 30, SR = 44100;
const FM = [[9, 16], [1, 1], [4, 5], [16, 9]], MAXT = 300;
const lib = () => { try { return require('@napi-rs/canvas'); } catch (e) { return require(process.env.CANVAS_PATH || '@napi-rs/canvas'); } };
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

function shriftlar(G) {
  const d = path.join(__dirname, 'video-shrift');
  for (const [f, n] of [['M-700', 'M'], ['M-800', 'M'], ['M-900', 'M'], ['Oswald', 'Oswald'], ['Russo', 'Russo One'], ['Playfair', 'Playfair Display'], ['Lobster', 'Lobster'], ['DejaVu', 'SPd'], ['Emoji', 'SPe'], ['Thai', 'SPt'], ['Math', 'SPm'], ['Symbols', 'SPs']]) G.registerFromPath(path.join(d, f + '.ttf'), n);
}
const ZAX = ',M,SPe,SPd,SPt,SPm,SPs';   // telefondagi tizim shriftlari o'rniga
const shrift = s => String(s).replace(/,?\s*(system-ui|Georgia|serif|ui-monospace|Menlo|monospace)\b/g, '') + ZAX;

// sahna yuklaydigan rasmlar: faqat public/ dagi fayllar, do'kon toshlari va avatarlar
function rasmchi(C, port) {
  const W = new Set(), keep = new Map();
  const olish = async u => {
    if (/^\/api\/(av\/|shop\/img\?|pchat\/tgav\?)/.test(u)) { const r = await fetch('http://127.0.0.1:' + port + u, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw Error('rasm'); return Buffer.from(await r.arrayBuffer()); }
    const p = path.normalize(path.join(PUB, u[0] === '/' ? u : 'video/' + u)); if (!p.startsWith(PUB + path.sep)) throw Error('yo‘l'); return fs.promises.readFile(p);
  };
  class Image extends C.Image {
    get src() { return this._u || ''; }
    set src(u) {
      this._u = u; if (!keep.has(u)) keep.set(u, olish(u));
      const p = keep.get(u).then(b => C.loadImage(b)).then(m => {   // o'lchami bor tayyor rasm: kanvasga ko'chiriladi
        this._m = m; if (this.onload) this.onload();
      }).catch(() => { if (this.onerror) this.onerror(); }).finally(() => W.delete(p)); W.add(p);
    }
    get width() { return this._m ? this._m.width : 0; } get height() { return this._m ? this._m.height : 0; }
    get naturalWidth() { return this.width; } get naturalHeight() { return this.height; }
  }
  return { Image, W, kut: async () => { while (W.size) await Promise.all([...W]); } };
}

function muhit(J) {
  const C = lib(); shriftlar(C.GlobalFonts);
  const R = rasmchi(C, J.port || 8080), sozlangan = new WeakSet(), tez = { on: false, soya: new WeakMap() };
  const kanvas = (w = 300, h = 150) => {
    const c = C.createCanvas(w, h), gc = c.getContext.bind(c);
    c.getContext = (...a) => {
      const g = gc(...a); if (sozlangan.has(g)) return g; sozlangan.add(g);
      const d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(g), 'font'), dr = g.drawImage.bind(g);
      let xom = ''; Object.defineProperty(g, 'font', { configurable: true, get: () => xom, set: v => { xom = v; d.set.call(g, shrift(v)); } });
      g.drawImage = (i, ...b) => {
        const m = i && i._m || i; if (!m || !(m.width > 0 && m.height > 0)) return;
        if (tez.on && b.length === 4 && b[2] > m.width * 4 && g.imageSmoothingQuality !== 'low') { const q = g.imageSmoothingQuality; g.imageSmoothingQuality = 'low'; dr(m, ...b); g.imageSmoothingQuality = q; return; }   // xira nur qatlami: ko'rinishi bir xil, 3 baravar tez
        if (tez.on && b.length === 4 && g.shadowBlur > 20 && m.width === m.height && m.width > 400 && m.getContext) {   // doska soyasi har kadrda qayta hisoblanmaydi
          const x = g.shadowBlur, y = g.shadowOffsetY, z = g.shadowOffsetX, cr = g.shadowColor, k = [b[2], b[3], x, y, z, cr].join(), L = Math.ceil(x * 2 + Math.max(Math.abs(y), Math.abs(z))); let e = tez.soya.get(m);
          if (!e || e.k !== k) { const n = C.createCanvas(Math.ceil(b[2]) + L * 2, Math.ceil(b[3]) + L * 2), q = n.getContext('2d'); q.imageSmoothingQuality = 'high'; q.shadowBlur = x; q.shadowOffsetX = z; q.shadowOffsetY = y; q.shadowColor = cr; q.drawImage(m, L, L, b[2], b[3]); tez.soya.set(m, e = { k, n }); }
          g.save(); g.shadowColor = '#0000'; g.shadowBlur = 0; g.imageSmoothingEnabled = true; dr(e.n, b[0] - L, b[1] - L); g.restore(); return;
        }
        dr(m, ...b);
      };
      return g;
    };
    return c;
  };
  const doc = { createElement: () => kanvas(), querySelector: () => null, addEventListener() {} };
  const w = { document: doc, Image: R.Image, parent: { __spVid: J.vd }, console, setTimeout, clearTimeout, location: { protocol: 'https:' } }; w.window = w;
  vm.createContext(w);
  for (const f of ['partiya', 'dunyo', 'sahna', 'muqova', 'lahza', 'ovoz']) vm.runInContext(fs.readFileSync(path.join(PUB, 'video', f + '.js'), 'utf8'), w, { filename: f + '.js' });
  const api = vm.runInContext('({frame,build,hits,duck,TOSHLAR,rasm:i=>{UIMG=i;UIN++},muq:i=>{MIMG=i},ava:(q,i)=>{AVI[q]=i},TAXTA,TKAM,FL,FXN,LAHZA,LGR,qurI:GAME.findIndex((_,i)=>QB(i)),n:GAME.length,uslub:ST.length})', w);
  return { C, R, kanvas, api, tez };
}

// ovoz.js dagi sfx() ning o'zi, faqat namunalarga hisoblanadi
const LP = (x, f, hp) => { const w = 2 * Math.PI * Math.min(f, SR * .45) / SR, a = Math.sin(w) / (2 * Math.SQRT1_2 * 1.0), c = Math.cos(w), k = 1 + a; const b0 = hp ? (1 + c) / 2 / k : (1 - c) / 2 / k, b1 = hp ? -(1 + c) / k : (1 - c) / k, a1 = -2 * c / k, a2 = (1 - a) / k; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } return x; };
function sfx(k, kind) {
  const out = new Float32Array(Math.ceil(SR * .42));
  const o = (fr, to, d, ty, v) => { let ph = 0; const n = Math.min(out.length, d * SR | 0); for (let i = 0; i < n; i++) { const q = i / n; ph += fr * Math.pow(to / fr, q) / SR; const p = ph % 1; out[i] += (ty === 'sine' ? Math.sin(p * 6.28319) : ty === 'square' ? (p < .5 ? 1 : -1) : ty === 'triangle' ? 1 - 4 * Math.abs(((p + .25) % 1) - .5) : 2 * ((p + .5) % 1) - 1) * v * Math.pow(.001 / v, q); } };
  const n = (d, fr, v, ty) => { const m = d * SR | 0, a = new Float32Array(m); for (let i = 0; i < m; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / m, 2); LP(a, fr, ty === 'highpass'); for (let i = 0; i < m; i++) out[i] += a[i] * v; };
  if (k === 'mv') [() => { o(420, 180, .07, 'triangle', .7); n(.04, 2600, .5); }, () => o(1900, 1700, .18, 'sine', .3), () => { o(900, 860, .2, 'square', .1); n(.03, 6000, .3, 'highpass'); }, () => o(600, 900, .07, 'square', .16)][kind]();
  else [() => { o(260, 70, .16, 'triangle', 1); n(.13, 1800, .9); }, () => { o(2600, 1400, .3, 'sine', .3); n(.25, 5200, .5, 'highpass'); o(160, 60, .2, 'sine', .8); }, () => { o(700, 640, .4, 'square', .14); o(1130, 1090, .35, 'square', .08); n(.09, 2600, .9); }, () => { o(900, 90, .22, 'sawtooth', .3); n(.12, 3000, .4); }][kind]();
  return out;
}
function ovoz(J, S, api, ff, chiq) {
  const P = J.P, N = Math.ceil(S.T * SR), A = new Float32Array(N * 2);
  const f = P.mus === 99 ? J.kuy : P.mus >= 0 && P.mus < 12 ? path.join(PUB, 'video/m', P.mus + '.mp3') : null;
  if (f && fs.existsSync(f)) {
    const r = spawnSync(ff, ['-v', 'error', '-protocol_whitelist', 'file,pipe', '-t', '900', '-i', f, '-vn', '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 4e8, timeout: 60e3 });
    if (r.stdout && r.stdout.length > 8000) {
      const M = new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + (r.stdout.length & ~7))), L = M.length / 2; let v = 0;
      for (let i = 0; i < N; i++) { if (i % 441 === 0) { const t = i / SR; v = P.mv / 100 * cl(t / .6) * cl((S.T - t) / 1.2) * Math.max(.45, api.duck(P, S, t)); } const j = i % L * 2; A[i * 2] = M[j] * v; A[i * 2 + 1] = M[j + 1] * v; }
    }
  }
  const T = {}, g = P.sv / 100;
  if (g > 0) for (const e of api.hits(P, S)) { const k = e.cap ? 'cap' : 'mv', b = T[k] = T[k] || sfx(k, P.sk), s = e.t * SR | 0; for (let i = 0; i < b.length && s + i < N; i++) { A[(s + i) * 2] += b[i] * g; A[(s + i) * 2 + 1] += b[i] * g; } }
  for (let i = 0; i < A.length; i++) A[i] = cl(A[i], -1, 1);
  fs.writeFileSync(chiq, Buffer.from(A.buffer));
}

async function chiz(J, out, ff, foiz = () => {}) {
  const { C, R, kanvas, api, tez } = muhit(J), P = J.P;
  if (J.tosh) { api.TOSHLAR.push(J.tosh); P.pc = api.TOSHLAR.length - 1; }
  if (!api.TOSHLAR[P.pc]) P.pc = 0;
  if (J.rasm) { const m = await C.loadImage(Buffer.from(J.rasm, 'base64')); api.rasm({ width: m.width, height: m.height, _m: m }); }
  if (J.muq) { const m = await C.loadImage(Buffer.from(J.muq, 'base64')); api.muq({ width: m.width, height: m.height, _m: m }); }
  const S = api.build(P); if (!(S.T > 0) || S.T > MAXT) throw Error('uzun');
  const [a, b] = FM[P.fmt] || FM[0], k = 720 / Math.min(a, b), W = Math.round(a * k / 2) * 2, H = Math.round(b * k / 2) * 2, c = kanvas(W, H), g = c.getContext('2d');
  const wav = out + '.f32'; ovoz(J, S, api, ff, wav);
  for (let i = 0; i < S.length * 2 && i < 400; i++) { const s = S[i >> 1]; api.frame(P, S, s.t0 + s.d * (i % 2 ? .8 : .2), g, W, H); if (R.W.size) await R.kut(); }   // hamma rasm oldindan yuklanadi
  tez.on = process.env.VIDEO_TEZ !== '0';
  const br = Math.round(Math.min(8e6, Math.max(8e5, (J.mb || 12) * 8e6 / S.T - 16e4)) / 1000);
  const p = spawn(ff, ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', W + 'x' + H, '-r', String(FPS), '-i', 'pipe:0', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', wav, '-c:v', 'libx264', '-preset', 'veryfast', '-threads', '2', '-crf', '20', '-maxrate', br + 'k', '-bufsize', br * 2 + 'k', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', '-f', 'mp4', out], { stdio: ['pipe', 'ignore', 'inherit'] });
  const tam = new Promise((ok, no) => { p.on('close', c => c === 0 ? ok() : no(Error('ffmpeg ' + c))); p.on('error', no); }); const tugadi = tam.catch(() => {}); p.stdin.on('error', () => {});
  const n = Math.max(1, Math.round(S.T * FPS)); let f0 = -1;
  for (let i = 0; i < n; i++) {
    const t = Math.min(i / FPS, S.T - .01); api.frame(P, S, t, g, W, H); if (R.W.size) { await R.kut(); api.frame(P, S, t, g, W, H); }
    if (p.exitCode !== null) break;
    if (!p.stdin.write(Buffer.from(c.data()))) await Promise.race([new Promise(r => p.stdin.once('drain', r)), tugadi]);
    const f = Math.floor(i / n * 100); if (f !== f0) foiz(f0 = f);
  }
  p.stdin.end(); try { await tam; } finally { fs.unlink(wav, () => {}); }
  return { T: S.T, n, W, H };
}
module.exports = { chiz, muhit, sfx };
if (require.main === module) {
  const J = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  chiz(J, process.argv[3], process.env.FFMPEG_PATH || 'ffmpeg', f => process.stdout.write(f + '\n')).then(r => { process.stdout.write('tayyor ' + JSON.stringify(r) + '\n'); process.exit(0); }, e => { console.error(e && e.stack || e); process.exit(1); });
}
