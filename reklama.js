'use strict';
// reklama.js — admin paneli «Aksiya va reklama» (mijoz: reklamaview.js, Menyu → ADMIN). Faqat admin.
// GET /api/reklama → holat · POST /aksiya { on, coin, shart, kun:'2027-01-14' } — «Do'st olib keling» aksiyasi (aksiya.js, store.db.aks.cfg)
// POST /namuna { oz, coin, kun, inv, joy: oyna|dokon|masala, img } → adminning botiga namuna · POST /yubor { id } → hammaga (sovga.js) · POST /toxta
const store = require('./store.js'), S = require('./sovga.js'), A = require('./aksiya.js');
const DAY = 864e5, MAX_IMG = 1500 * 1024; let now = () => Date.now(), band = false;
const holat = () => ({ now: now(), max: S.MAX, aks: { on: A.on(), coin: A.coin(), shart: A.coin() > A.hoz() || !!((store.db.aks || {}).cfg || {}).shart, hoz: A.hoz(), end: A.end(), kun: A.kun(A.end()), odam: Object.values((store.db.aks || {}).c || {}).reduce((s, x) => s + (x.n || 0), 0) }, ...S.holat() });
const son = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
function http(req, res, url, { send, readBody, verifyInitData, isAdmin }) {
  const t = verifyInitData((req.headers || {})['x-init-data'] || '', process.env.BOT_TOKEN), p = url.pathname.slice('/api/reklama'.length);
  if (!t || !isAdmin(t.id)) { send(res, 403, { error: 'Faqat admin' }); return true; }
  if (!store.isReady()) { send(res, 503, { error: 'Baza hali tayyor emas, bir daqiqadan keyin urinib ko‘ring' }); return true; }
  if (req.method === 'GET' && !p) { send(res, 200, holat()); return true; }
  if (req.method !== 'POST') { send(res, 404, { error: 'nf' }); return true; }
  readBody(req, 2200 * 1024, async j => {
    const xato = e => send(res, 400, { error: e }), ok = o => send(res, 200, { ...holat(), ...o });
    if (p === '/aksiya') {
      if (process.env.AKSIYA_OFF === '1') return xato('Aksiya serverda o‘chirilgan');
      const a = store.db.aks || (store.db.aks = { c: {} });
      if (!j.on) { if (!A.on()) return xato('Aksiya allaqachon tugagan'); a.cfg = { ...a.cfg, end: now() }; store.save(); return ok(); }
      if (!son(j.coin, 1, S.MAX)) return xato('Tanga 1 dan ' + S.MAX + ' gacha bo‘lsin');
      const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(j.kun || '')), end = m ? Date.UTC(+m[1], m[2] - 1, +m[3], 19) : 0;   // shu kun 24:00, Toshkent vaqti
      if (!(end > now() && end < now() + 92 * DAY)) return xato('Tugash kuni bugundan 90 kungacha bo‘lsin');
      a.cfg = { coin: j.coin, shart: j.shart ? 1 : 0, end, at: now() }; store.save(); return ok();
    }
    if (process.env.SOVGA_OFF === '1') return xato('Xabar yuborish serverda o‘chirilgan');
    if (p === '/namuna') {
      const oz = typeof j.oz === 'string' ? j.oz.trim() : '', coin = j.coin || 0, inv = !!j.inv; let rasm = null;
      if (!oz || oz.length > 600) return xato('Matn 1 dan 600 belgigacha bo‘lsin');
      if (coin && !son(coin, 1, S.MAX)) return xato('Tanga 1 dan ' + S.MAX + ' gacha bo‘lsin');
      if (coin && !son(j.kun, 1, 30)) return xato('Sovg‘a muddati 1 dan 30 kungacha bo‘lsin');
      if (j.joy && !Object.hasOwn(S.JOY, j.joy)) return xato('Tugma noto‘g‘ri');
      if (inv && !A.on()) return xato('Avval do‘st aksiyasini boshlang');
      if (j.img) {
        if (typeof j.img !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(j.img)) return xato('Rasm noto‘g‘ri');
        rasm = Buffer.from(j.img, 'base64'); if (rasm.length > MAX_IMG || rasm.length < 100 || rasm[0] !== 0xff || rasm[1] !== 0xd8) return xato('Rasm noto‘g‘ri');
      }
      if (band) return xato('Namuna yuborilmoqda'); band = true;
      let r; try { r = await S.namuna(String(t.id), { coin, oz, kun: coin ? j.kun : 3, inv, joy: j.joy || 'oyna', rasm }); } finally { band = false; }
      return r.error ? xato(r.error) : ok({ id: r.id });
    }
    if (p === '/yubor') { const e = S.boshla(String(j.id || '')); return e ? xato(e) : ok(); }
    if (p === '/toxta') return S.toxta() ? ok() : xato('Hozir yuborilayotgan xabar yo‘q');
    send(res, 404, { error: 'nf' });
  });
  return true;
}
module.exports = { http, _t: { set(n) { now = n; } } };
