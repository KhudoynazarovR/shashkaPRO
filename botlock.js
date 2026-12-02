'use strict';
// botlock.js — 🔒 bitta nusxa qoidasi: Telegramdan yangilanishni faqat bitta server so'raydi.
// Bir xil BOT_TOKEN bilan ikkita nusxa ishlasa, Telegram 409 qaytaradi va yangilanishlar
// ikkisiga bo'linib ketadi: bosilgan tugma goh u, goh bu serverga tushib, o'yin buziladi.
// Qulf umumiy bazada turadi va atomik yangilanadi; egasi uni muntazam yangilab turadi.
// Baza yo'q bo'lsa (bitta mahalliy nusxa) qulf kerak emas — doim ruxsat.
const store = require('./store.js');
const KEY = 'x:botPoller';
const TTL = 45000;        // shuncha vaqt yangilanmasa, qulf bo'sh hisoblanadi
const REFRESH = 15000;    // egasi shu oraliqda yangilab turadi
const ME = require('crypto').randomBytes(6).toString('hex');

let own = false, lastOk = 0;
const S = { tries: 0, taken: 0, lost: 0, owner: '' };

async function claim() {
  const Q = store.archiveQuery;
  if (typeof Q !== 'function') { own = true; return true; }   // baza yo'q — bitta nusxa
  S.tries++;
  const now = Date.now();
  try {
    const r = await Q(
      "insert into kv(k, v) values($1, $2::jsonb) " +
      "on conflict (k) do update set v = excluded.v " +
      "where (kv.v->>'at')::bigint < $3 or kv.v->>'id' = $4 " +
      "returning v",
      [KEY, JSON.stringify({ id: ME, at: now }), now - TTL, ME]
    );
    const got = !!(r && r.rows && r.rows.length);
    if (got) { if (!own) S.taken++; own = true; lastOk = now; S.owner = ME; }
    else {
      if (own) S.lost++;
      own = false;
      try { const c = await Q('select v from kv where k = $1', [KEY]); S.owner = (c && c.rows[0] && c.rows[0].v && c.rows[0].v.id) || '?'; } catch (e) {}
    }
    return got;
  } catch (e) {
    console.log('[botlock]', e.message);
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
const held = () => own;
const stat = () => '🔒 Qulf: ' + (own ? 'bizda' : 'boshqa nusxada (' + (S.owner || '?') + ')')
  + ' · men ' + ME + ' · olindi ' + S.taken + ' · yo‘qotildi ' + S.lost + ' · urinish ' + S.tries;

module.exports = { claim, start, held, stat, ME };
