'use strict';
// botlock.js — 🔒 bitta nusxa qoidasi: Telegramdan yangilanishni faqat bitta server so'raydi.
// Bir xil BOT_TOKEN bilan ikkita nusxa ishlasa, Telegram 409 qaytaradi va yangilanishlar
// ikkisiga bo'linib ketadi: bosilgan tugma goh u, goh bu serverga tushib, o'yin buziladi.
// Qulf umumiy bazada turadi va atomik yangilanadi; egasi uni muntazam yangilab turadi.
// Baza yo'q bo'lsa (bitta mahalliy nusxa) qulf kerak emas — doim ruxsat.
const store = require('./store.js');
const KEY = 'x:botPoller';
const TTL = 20000;        // shuncha vaqt yangilanmasa, qulf bo'sh hisoblanadi
const REFRESH = 7000;     // egasi shu oraliqda yangilab turadi
const ME = require('crypto').randomBytes(6).toString('hex');
const weight = () => { try { return global.__spClients ? global.__spClients.size : 0; } catch (e) { return 0; } };
const QTIME = 5000;      // bazadan javob shuncha kutiladi, keyin kutmaymiz
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('baza javob bermadi')), ms).unref())]);

let own = false, lastOk = 0;
const S = { tries: 0, taken: 0, lost: 0, owner: '' };
// BOT_POLL=off — bu nusxa Telegramdan yangilanish so'ramaydi (masalan mini-app xizmati).
// BOT_POLL=on — doim so'raydi (qulfsiz). Belgilanmasa — qulf hal qiladi.
const MODE = String(process.env.BOT_POLL || '').trim().toLowerCase();
const OFF = /^(0|off|false|no|yo'q|yoq)$/.test(MODE), ON = /^(1|on|true|yes|ha)$/.test(MODE);

async function claim() {
  if (OFF) { own = false; return false; }
  if (ON) { own = true; return true; }
  const Q = store.archiveQuery;
  // Baza ko'rinmasa, boshqa nusxa bilan kelisha olmaymiz. Shu holatda so'ramaymiz:
  // aks holda ikkita nusxa bir vaqtda so'rab, Telegram 409 beradi va yangilanishlar
  // ikkiga bo'linib ketadi. Yagona nusxa bo'lsa — BOT_POLL=on qo'yiladi.
  if (typeof Q !== 'function') { if (own) S.lost++; own = false; S.owner = 'baza yo‘q'; return false; }
  S.tries++;
  const now = Date.now();
  try {
    const r = await withTimeout(Q(
      "insert into kv(k, v) values($1, $2::jsonb) " +
      "on conflict (k) do update set v = excluded.v " +
      "where (kv.v->>'at')::bigint < $3 or kv.v->>'id' = $4 " +
      "   or (coalesce((kv.v->>'w')::int, 0) = 0 and $5::int > 0) " +
      "returning v",
      [KEY, JSON.stringify({ id: ME, at: now, w: weight() }), now - TTL, ME, weight()]
    ), QTIME);
    const got = !!(r && r.rows && r.rows.length);
    if (got) { if (!own) S.taken++; own = true; lastOk = now; S.owner = ME; }
    else {
      if (own) S.lost++;
      own = false;
      try { const c = await withTimeout(Q('select v from kv where k = $1', [KEY]), QTIME); S.owner = (c && c.rows[0] && c.rows[0].v && c.rows[0].v.id) || '?'; } catch (e) {}
    }
    return got;
  } catch (e) {
    S.errs = (S.errs || 0) + 1; console.log('[botlock]', e.message);
    // baza bilan gaplasha olmasak, oxirgi muvaffaqiyatli qulf hali amal qilsa — davom etamiz
    return own && (now - lastOk) < TTL;
  }
}
// egasi bo'lsak — qulfni yangilab turamiz, bo'lmasa qaytadan urinamiz
function start() {
  if (start._t) return;
  claim();
  start._t = setInterval(claim, REFRESH);
  start._t.unref && start._t.unref();
}
// to'xtayotganda qulfni bo'shatamiz — yangi nusxa kutib qolmasin
let released = false;
async function release() {
  if (released) return; released = true;
  if (start._t) { clearInterval(start._t); start._t = null; }
  own = false;
  const Q = store.archiveQuery;
  if (typeof Q !== 'function') return;
  try { await withTimeout(Q("delete from kv where k = $1 and v->>'id' = $2", [KEY, ME]), 3000); } catch (e) {}
}
for (const sig of ['SIGTERM', 'SIGINT']) {
  try { process.on(sig, () => { release(); }); } catch (e) {}
}
try { if (store.onShutdown) store.onShutdown(() => release()); } catch (e) {}
const held = () => own;
const stat = () => '🔒 Qulf: ' + (OFF ? 'o‘chirilgan (BOT_POLL=off)' : ON ? 'majburiy yoqilgan (BOT_POLL=on)' : own ? 'bizda' : (S.owner === 'baza yo‘q' ? 'baza ko‘rinmadi — so‘ralmayapti (BOT_POLL=on kerak bo‘lsa)' : 'boshqa nusxada (' + (S.owner || '?') + ')'))
  + ' · men ' + ME + ' · olindi ' + S.taken + ' · yo‘qotildi ' + S.lost + ' · urinish ' + S.tries + (S.errs ? ' · baza xatosi ' + S.errs : '');

module.exports = { claim, start, held, stat, release, ME };
