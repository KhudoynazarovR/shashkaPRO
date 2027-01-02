"use strict";
const { spawn, execFile } = require("child_process");
const fs = require("fs"), path = require("path");
const DIR = path.join(__dirname, "engine"), BIN = process.env.KESTO_BIN || path.join(DIR, "bridge.bin");   // telefonda (Termux) alohida fayl
const SRC = [path.join(DIR, "bridge.c"), path.join(DIR, "KestoG.C")];
let ready = false, busy = 0;
let COLETTE = {}; try { COLETTE = JSON.parse(fs.readFileSync(path.join(__dirname, "partiyalar", "colette_moves.json"), "utf8")); console.log("[Colette uslubi] pozitsiyalar:", Object.keys(COLETTE).length); } catch (e) {}
let BOOK = {}; try { BOOK = require('./bookcache.js').get(); console.log("[Kitob] pozitsiyalar:", Object.keys(BOOK).length); } catch (e) { console.log("[Kitob] book.json yo'q"); }

function fresh() {
  try { const b = fs.statSync(BIN).mtimeMs; return SRC.every(f => fs.statSync(f).mtimeMs <= b); } catch (e) { return false; }
}

// 🐉 Botlar miyasi: so'rovda miya:1 bo'lsa (botlar o'yini) hisobni Dragon qiladi — kitob, saboq, xotira va navbat tartibi shu yerdagicha qoladi.
// Dragon tayyor bo'lmasa yoki xato bersa — o'sha yurishni KestoG hisoblaydi. O'chirish: BOT_MIYA=0
let dch = null, dbuf = "", dOff = 0;
const MIYA = { n: 0, err: 0 };
function miyaBin() {
  if (process.env.BOT_MIYA === "0" || Date.now() < dOff) return null;
  const m = require.cache[path.join(__dirname, "dragonai.js")];   // server yonganda o'zi yuklaydi (server.js)
  try { return m ? (m.exports.botBin || m.exports.bin)() : null; } catch (e) { return null; }
}
function spawnMiya(bin) {
  dbuf = "";
  const ch = dch = spawn(bin, [], { cwd: DIR, stdio: ["pipe", "pipe", "ignore"] });
  try { require("os").setPriority(ch.pid, 15); } catch (e) {}
  const end = e => { if (dch === ch) { dch = null; if (cur && cur.dg) finish(e); } };
  ch.on("error", () => end("spawn")); ch.on("close", () => end("noout")); ch.stdin.on("error", () => {});
  ch.stdout.on("data", d => {
    if (ch !== dch) return;
    dbuf += d; let i;
    while ((i = dbuf.indexOf("\n")) >= 0) {
      const line = dbuf.slice(0, i).trim(); dbuf = dbuf.slice(i + 1);
      if (cur && cur.dg && /^-?\d+( -?\d+){5,7}$/.test(line)) finish(null, line.split(" ").map(Number));
    }
  });
}
let child = null, buf = "", cur = null, queue = [];
function spawnEngine() {
  buf = "";
  const ch = spawn(BIN, [], { cwd: DIR, stdio: ["pipe", "pipe", "ignore"] });
  child = ch; if (process.env.KKLOG) console.log("[KK] ENGINE SPAWN");
  // ⚙️ dvigatel past ustuvorlikda: server (ulanishlar, yurishlar, turnir) protsessorni birinchi oladi
  try { require("os").setPriority(ch.pid, 15); } catch (e) {}
  ch.on("error", () => { if (child === ch) { child = null; if (!cur || !cur.dg) finish("spawn"); } });
  ch.on("close", () => { if (child === ch) { child = null; if (!cur || !cur.dg) finish("noout"); } });
  ch.stdin.on("error", () => {});
  ch.stdout.on("data", d => {
    if (ch !== child) return;
    buf += d; let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (cur && !cur.dg && /^-?\d+ -?\d+ -?\d+ -?\d+ -?\d+( -?\d+)?$/.test(line)) finish(null, line.split(" ").map(Number));
    }
  });
}
function finish(err, val) {
  if (!cur) return;
  const c = cur; cur = null; clearTimeout(c.tm);
  if (c.t0) { const d = Date.now() - c.t0; ENG.ms += d; ENG.n++; if (c.ponder) ENG.pon += d; else if (c.low) ENG.low += d; }
  if (c.dg) {
    if (!err) { MIYA.n++; MIYA.row = 0; }
    else {
      if (dch) { const o = dch; dch = null; try { o.kill("SIGKILL"); } catch (e) {} }
      if (err !== "preempt") {
        MIYA.err++; MIYA.row = (MIYA.row || 0) + 1; if (MIYA.row >= 3) { dOff = Date.now() + 60000; MIYA.row = 0; }
        console.log("[Bot miyasi] Dragon xato berdi, KestoG davom etadi:", err);
        if (!c.ponder) { c.dg = 0; c.secs = Math.min(c.secs, 1); c.pri = 0; queue.unshift(c); return next(); }
      }
    }
    c.cb(err, val);
    return next();
  }
  if (err && child && process.env.KKLOG) console.log("[KK] ENGINE KILL sabab:", err);
  if (err && child) { const o = child; child = null; try { o.kill("SIGKILL"); } catch (e) {} }
  c.cb(err, val);
  next();
}
// 🐉 yordamchi dvigatellar: asosiysi band bo'lsa, navbatdagi bot yurishini shular hisoblaydi (protsessor yadrosiga qarab 0–2 ta; BOT_YORDAM=0 — o'chiq).
// Uzun, bo'lakli o'ylash (slow) va fon ishlari asosiysida qoladi — xesh-jadvali uzilmasin. Xato bo'lsa so'rov asosiy navbatga qaytadi.
const LANES = Array.from({ length: Math.max(0, Math.min(3, process.env.BOT_YORDAM != null ? Number(process.env.BOT_YORDAM) || 0 : Math.min(2, require("os").cpus().length - 2))) }, () => ({ ch: null, buf: "", it: null }));
function laneEnd(w, err, val) {
  const c = w.it; if (!c) return; w.it = null; clearTimeout(c.tm);
  const d = Date.now() - c.t0; ENG.ms += d; ENG.n++; ENG.yor = (ENG.yor || 0) + 1;
  if (err) { if (w.ch) { const o = w.ch; w.ch = null; try { o.kill("SIGKILL"); } catch (e) {} } w.off = Date.now() + 30000; MIYA.err++; c.dg = 0; c.secs = Math.min(c.secs, 1); c.pri = 0; queue.unshift(c); return next(); }
  MIYA.n++; c.cb(null, val); next();
}
function laneSpawn(w, bin) {
  const ch = w.ch = spawn(bin, [], { cwd: DIR, stdio: ["pipe", "pipe", "ignore"] }); w.buf = "";
  try { require("os").setPriority(ch.pid, 15); } catch (e) {}
  const end = e => { if (w.ch === ch) { w.ch = null; laneEnd(w, e); } };
  ch.on("error", () => end("spawn")); ch.on("close", () => end("noout")); ch.stdin.on("error", () => {});
  ch.stdout.on("data", d => { if (w.ch !== ch) return; w.buf += d; let i; while ((i = w.buf.indexOf("\n")) >= 0) { const l = w.buf.slice(0, i).trim(); w.buf = w.buf.slice(i + 1); if (w.it && /^-?\d+( -?\d+){5,7}$/.test(l)) laneEnd(w, null, l.split(" ").map(Number)); } });
}
function lanes() {
  for (const w of LANES) {
    if (w.it || (w.off || 0) > Date.now()) continue; const i = queue.findIndex(q => q.dg && !q.low && !q.slow), bin = i < 0 ? null : miyaBin(); if (!bin) return;
    const c = w.it = queue.splice(i, 1)[0]; shape(c); c.t0 = Date.now(); c.tm = setTimeout(() => laneEnd(w, "timeout"), (c.secs + 2) * 1000);
    if (!w.ch) laneSpawn(w, bin); w.ch.stdin.write("7 -1\n8 60\n" + c.input);
  }
}
function shape(cur) {
  if (cur.mk) {   // o'ylash vaqti navbatdan chiqqanda hisoblanadi: kutilgan vaqt soatdan ayiriladi
    let s = cur.secs;
    if (cur.due) s = Math.min(s, Math.max(0.08, (cur.due - Date.now()) / 1000));
    // 🚦 server band (navbat uzun yoki server kechikyapti): o'ylash vaqti qisqaradi — hamma uchun qotish bo'lmasin
    const f = loadFactor();
    if (f < 1 && s > 0.3) { s = Math.max(0.3, s * f); ENG.cut++; }
    cur.secs = s; cur.input = cur.mk(s);
  }
}
function next() {
  if (!queue.length) return;
  if (cur) return LANES.length ? lanes() : undefined;
  cur = queue.shift();
  if (queue.length > ENG.qmax) ENG.qmax = queue.length;
  shape(cur);
  const db = cur.dg && miyaBin(); if (!db) cur.dg = 0;
  cur.t0 = Date.now();
  cur.tm = setTimeout(() => finish("timeout"), (cur.secs + (cur.dg ? 2 : 8)) * 1000);
  if (cur.dg) { if (!dch) spawnMiya(db); dch.stdin.write("7 -1\n8 60\n" + cur.input); }
  else { if (!child) spawnEngine(); child.stdin.write(cur.input); }
  if (queue.length && LANES.length) lanes();
}
const { backgroundAllowed } = require('./perfcontrol');
// 📊 dvigatel statistikasi (cpustat.js har daqiqada oladi va nolga qaytaradi)
const ENG = { ms: 0, n: 0, pon: 0, low: 0, cut: 0, qmax: 0 };
let LAG = 0;   // server kechikishi (ms) — cpustat.js yangilaydi
function loadFactor() {
  const q = queue.filter(x => !x.ponder && !x.low).length;
  let f = q >= 8 ? 0.35 : q >= 4 ? 0.5 : q >= 2 ? 0.75 : 1;
  if (LAG > 300) f = Math.min(f, 0.4); else if (LAG > 120) f = Math.min(f, 0.6);
  return f;
}
// navbat tartibi (pri — kichigi oldin): ⏱ vaqtli King Kong — javob kerak bo'lgan vaqt (due) bo'yicha, eng shoshilinchi birinchi;
// oddiy so'rovlar; vaqtsiz King Kong; fon ishlari (arena, ponder) — eng oxirida
function run(input, secs, cb, opt) {
  const pon = !!(opt && opt.ponder), now = Date.now(), low = !!(opt && opt.low) || pon;
  const it = { input: input, secs: secs, cb: cb, low, ponder: pon, mk: opt && opt.mk, dg: opt && opt.dg ? 1 : 0, due: opt && opt.due, slow: !!(opt && opt.slow) };
  it.pri = it.due ? it.due : low ? now + 1e12 : it.slow ? now + 60e3 : now + 3e3;
  const i = queue.findIndex(q => q.pri > it.pri); if (i < 0) queue.push(it); else queue.splice(i, 0, it);
  // haqiqiy so'rov kelsa — oldindan o'ylash (ponder) darhol to'xtatiladi
  if (!low && cur && cur.ponder) finish("preempt");
  next();
}
function newGame(b) { let n = 0; for (const v of b) if (Math.abs(v) === 1) n++; return n === 24 && !b.some(v => Math.abs(v) === 2); }

function encode(board, side, secs) {
  const rows = [];
  for (let y = 0; y < 8; y++) {
    const vals = [];
    for (let x = (y % 2 === 0 ? 7 : 6); x >= 0; x -= 2) {
      const p = board[y * 8 + x];
      vals.push(p === 0 ? 0 : (p > 0 ? (p === 1 ? 5 : 9) : (p === -1 ? 6 : 10)));
    }
    rows.push(vals.join(" "));
  }
  return (side > 0 ? 1 : 2) + " " + secs.toFixed(2) + "\n" + rows.join("\n") + "\n";
}

// ---------- Tez javob va o'rganish (asosan Monster uchun)
// CACHE: chuqur hisoblangan pozitsiyalar xotirasi — takrorlanganda darhol javob.
// DEEP: bot yutqazgan o'yinlardagi pozitsiyalar — keyingi safar 2 barobar chuqurroq o'ylaydi (xatoni takrorlamaydi).
const CFILE = path.join(__dirname, 'data', 'engcache.json');
const CACHE = new Map(), DEEP = new Set(), ROOMK = new Map();
try { const o = JSON.parse(fs.readFileSync(CFILE, 'utf8')); (o.c || []).forEach(x => CACHE.set(x[0], x[1])); (o.d || []).forEach(k => DEEP.add(k)); console.log('[KestoG] xotira:', CACHE.size, 'pozitsiya,', DEEP.size, 'saboq'); } catch (e) {}
let cDirty = false, cWriting = false, memRevision = 0;
setInterval(async () => {
  if (!cDirty || cWriting) return;
  cDirty = false; cWriting = true;
  try {
    const snapshot = JSON.stringify({ c: [...CACHE.entries()].slice(-60000), d: [...DEEP].slice(-20000) });
    await fs.promises.mkdir(path.dirname(CFILE), { recursive: true });
    await fs.promises.writeFile(CFILE + '.tmp', snapshot);
    await fs.promises.rename(CFILE + '.tmp', CFILE);
  } catch (e) { cDirty = true; console.log('[KestoG] xotira saqlash xato:', e.message); }
  finally { cWriting = false; }
}, 5 * 60 * 1000).unref();
function remember(key, secs, r) {
  CACHE.delete(key); CACHE.set(key, { secs, r });
  if (CACHE.size > 60000) CACHE.delete(CACHE.keys().next().value);
  cDirty = true; memRevision++;
}
// bot yutqazdi → o'sha o'yindagi pozitsiyalarni "saboq" sifatida belgilaymiz
function learn(roomId) {
  const ks = ROOMK.get(String(roomId)); ROOMK.delete(String(roomId));
  if (!ks || !ks.length) return 0;
  const last = ks.slice(-LEARN_LAST);   // xato odatda yutqazishdan oldingi oxirgi yurishlarda — butun partiyani emas
  last.forEach(k => { CACHE.delete(k); DEEP.add(k); });
  while (DEEP.size > 20000) DEEP.delete(DEEP.values().next().value);
  cDirty = true; memRevision++;
  console.log('[KestoG] saboq olindi:', roomId, last.length, 'pozitsiya');
  return last.length;
}
const LEARN_LAST = 10;
function clearDeep() { const n = DEEP.size; DEEP.clear(); cDirty = true; memRevision++; return n; }   // 🧹 ustaxonadan: hamma saboqlarni o'chirish
function track(roomId, key) {
  if (!roomId) return;
  const id = String(roomId).slice(0, 40); let a = ROOMK.get(id);
  if (!a) { a = []; ROOMK.set(id, a); if (ROOMK.size > 500) ROOMK.delete(ROOMK.keys().next().value); }
  if (a.length < 200 && a[a.length - 1] !== key) a.push(key);
}

// 📊 navbatda kutish (odamlar bilan o'yinlar): /kesh da ko'rinadi
const QS = { n: 0, sum: 0, max: 0, slow: 0 };
function qNote(ms) { QS.n++; QS.sum += ms; if (ms > QS.max) QS.max = ms; if (ms > 1500) QS.slow++; }
function move(j, cb) {
  if (j && j.kk && process.env.KKLOG) { const _c = cb; cb = r => { try { console.log("[KK]", JSON.stringify({ room: j.room, t: j.time, rem: j.rem, from: r.from, to: r.to, ev: r.ev, ms: r.ms, book: r.book, colette: r.colette, admin: r.admin, tb: r.tb, cached: r.cached, deep: r.deep, err: r.error })); } catch (e) {} return _c(r); }; }
  const lowNow = !!(j && j.arena);
  if (process.env.KDEBUG) console.log("[KestoG] request", j && j.time);
  if (!ready) return cb({ error: "notready", code: 503 });
  const b = j && j.board, side = (j && j.side > 0) ? 1 : -1;
  if (!Array.isArray(b) || b.length !== 64 || !b.every(v => Number.isInteger(v) && v >= -2 && v <= 2)) return cb({ error: "bad", code: 400 });
  if (!j.arena && (j.kk || j.safe || (j.room && Number(j.time) >= 1)) && !(Number(j.rem) > 0 && Number(j.rem) < 5)) {   // faqat botlar o'yini (tahlil so'rovlariga tegmaydi)   // 🛡 qo'pol xato qo'riqchisi (kkadm.js) + King Kong yurishlari manbasi
    const _cb = cb, gb = b.slice(), gs = side;
    cb = r => { let out = r; try { const K = require('./kkadm.js'); if (!r || !r.dg) out = K.guard(gb, gs, r); if (j.kk && j.room) K.note(j.room, gb, gs, out); } catch (e) {} _cb(out); };
  }
  let secs = Math.min(30, Math.max(0.05, Number(j.time) || 1));
  // ♟ endshpil bazasi: kam dona qolganda kuchli botlar mukammal o'ynaydi (hisoblamasdan)
  if ((secs >= 2 || j.tbAlways) && TBP && TBP.ready()) {
    try { const t = TBP.best(b, side); if (t) return cb({ from: t.from, to: t.to, jumps: 0, ev: t.res === 'win' ? 3000 - t.d : t.res === 'loss' ? -3000 + t.d : 0, ms: 0, tb: t.res }); } catch (e) { console.log('[TB]', e.message); }
  }
  if (j.kk) { try { const rp = require('./kkrep.js').pick(b, side, { room: j.room, opp: j.opp, elo: +j.oppElo || 0, tcs: +j.tcs || 0, tour: !!j.tour }); if (rp) return cb({ from: rp.from, to: rp.to, jumps: 0, ev: null, ms: 0, book: 1, rep: rp.sc }); } catch (e) {} }   // 📖 repertuar foizlari — birinchi (o'rgatilgan yurishdan ham ustun)
  if (j.kk) { try { const ab = require('./kkbook.js').get(b, side, j.room); if (ab) return cb({ from: ab.f, to: ab.t, jumps: 0, ev: null, ms: 0, book: 1, admin: 1 }); } catch (e) {} }   // 🦍 admin o'rgatgan yurish — birinchi
  try { const eb = require('./etudes.js').bookMove(b, side); if (eb) return cb({ from: eb.from, to: eb.to, jumps: 0, ev: null, ms: 0, book: 1, etude: 1 }); } catch (e) {}
  const bk = BOOK[b.join("") + side];
  const cm = j.book && !(j.kk && process.env.KK_NOBOOK === "1") && (secs >= 2 || j.tbAlways) && b.filter(v => v).length >= 18 && COLETTE[b.join("") + side];   // faqat ochilish/erta o'rta o'yin (18+ dona) — keyin dvigatel o'zi hisoblaydi   // coletteBOT (2300) o'yin uslubi — saboq (DEEP) uni chetga surmaydi
  if (cm) return cb({ from: cm[0], to: cm[1], jumps: 0, ev: null, ms: 0, book: 1, colette: 1 });
  if (bk && j.book && !(j.kk && process.env.KK_NOBOOK === "1")) return cb({ from: bk.from, to: bk.to, jumps: 0, ev: null, ms: 0, book: 1 });
  const dg = !!(j.miya && miyaBin()), key = b.join(",") + "|" + side + (dg ? "|d" : "");   // Dragon va KestoG hisoblari xotirada aralashmaydi
  if (j.room && secs >= 1) track(j.room, key);
  const deep = secs >= 1 && DEEP.has(key);
  const dcap = secs >= 12 ? 30 : 18;   // King Kong saboq joylarida 30 s gacha o'ylaydi
  if (deep) secs = Math.min(dcap, secs * 2, Number(j.maxTime) > 0 ? Number(j.maxTime) : dcap);   // bu yerda avval yutqazgan — chuqurroq o'ylaymiz (vaqt imkon bergancha)
  const hit = (secs >= 1 || j.tbAlways) && CACHE.get(key);   // tez o'yinda ham oldindan o'ylangan (ponder) javobdan foydalanamiz
  if (hit && hit.secs >= secs * 0.9) { cDirty = true; return cb(Object.assign({}, hit.r, { ms: 0, cached: 1 })); }
  // bitta dvigatel jarayoni: so'rovlar navbatga qo'yiladi (rad etilmaydi). Arena (bot va bot) faqat navbat bo'sh bo'lsa.
  if (j && j.arena ? (busy >= 1) : (queue.length >= 12)) return cb({ error: "busy", code: 429 });
  busy++; const t0 = Date.now();
  const due = j.kk && Number(j.rem) > 0 ? t0 + Math.round(secs * 1000) : Number(j.wait) > 0 ? t0 + Math.round(Math.max(secs, Math.min(60, Number(j.wait))) * 1000) : 0;   // ⏱ ilova shu vaqtgacha kutadi: navbatda kutilsa o'ylash qisqaradi, javob kechikmaydi (ilova zaif zaxiraga tushmaydi)   // ⏱ vaqtli King Kong: shu vaqtgacha javob berilishi shart (navbat kutish ham shunga kiradi)
  const ng = newGame(b), mk = s => (ng ? "9 0\n" : "") + encode(b, side, s);
  let used = secs, capped = false;
  // uzoq o'ylash (vaqtsiz o'yin) 1 s lik bo'laklarga bo'linadi: oraliqda vaqtli o'yinlar navbatsiz o'tib ketadi,
  // dvigatel xesh-jadvali saqlangani uchun keyingi bo'lak oldingisidan davom etadi
  const CH = lowNow ? 0.4 : 1.0;   // fon ishlari (arena bot-bot) 0.4 s lik bo'laklarda — odamning o'yini 0.4 s dan ko'p kutmaydi
  const go = (left, cb2) => {
    if (due || left <= CH + 0.3) return run(mk(left), left, cb2, { mk: s => { used = s; capped = s < left - 0.01; return mk(s); }, due, slow: !!(j.kk && !due), low: lowNow, dg });
    run(mk(CH), CH, (err, v) => { if (err) return cb2(err, v); go(left - CH, (e2, v2) => cb2(null, e2 ? v : v2)); }, { slow: true, low: lowNow, dg });
  };
  go(secs, (err, v) => {
    busy--;
    if (err) { console.log('[KestoG] xato:', err, '| kirish:', JSON.stringify(encode(b, side, secs))); return cb({ error: err, code: 500 }); }
    const from = v[1] * 8 + (7 - v[0]), to = v[3] * 8 + (7 - v[2]);
    if (!(from >= 0 && from < 64 && to >= 0 && to < 64) || (from === to && !(v.length > 6 && v[4] > 0))) return cb({ error: "nomove", code: 500 });
    if (process.env.KDEBUG) console.log('[KestoG] vaqt', secs, 'sek soralgan,', Date.now() - t0, 'ms'); const res = { bk: bk ? { from: bk.from, to: bk.to } : null, from: from, to: to, jumps: v[4], ev: (v.length > 5 ? v[5] : null) };
    if (v.length > 6) { res.dg = 1; const m = RULES && miyaPath(b, side, res, v[7]); if (m) { res.path = m.path; res.caps = m.caps; } }
    if (!ng && (capped ? used : secs) >= 1) remember(key, capped ? used : secs, res);
    const tot = Date.now() - t0; if (!lowNow) qNote(Math.max(0, tot - Math.round((capped ? used : secs) * 1000)));
    cb(Object.assign({ ms: tot, deep: deep ? 1 : 0 }, res));
  });
}

// ---------- 🦍 King Kong: raqib o'ylayotganda o'ylash (ponder)
// 1) raqibning eng ehtimolli javobini qisqa hisoblaymiz, 2) shu javobdan keyingi pozitsiyani King Kong vaqtidan 1.6 barobar uzoq
// hisoblab CACHE ga yozamiz. Raqib shu yurishni qilsa — King Kong darhol, chuqur hisoblangan javob beradi.
// Haqiqiy so'rov kelishi bilan to'xtatiladi (boshqa o'yinchilar kutmaydi).
let RULES = null; try { RULES = require("./kkrules.js"); } catch (e) {}
let TBP = null; try { TBP = require("./tbprobe.js"); } catch (e) { console.log("[TB] yuklanmadi:", e.message); }
let ponderTok = 0;
const PONDER = { n: 0, hit: 0 };
// Dragon bir joydan bir joyga har xil yo'l bilan urishda aynan qaysi donalarni urganini aytadi (32 bit)
function miyaPath(b, side, r, mask) {
  const L = RULES.moves(b, side).filter(m => m.from === r.from && m.to === r.to && m.caps.length === r.jumps);
  return L.length < 2 ? L[0] : L.find(m => m.caps.reduce((x, c) => (x | 1 << ((7 - (c >> 3)) * 4 + ((c & 7) >> 1))) >>> 0, 0) === mask) || L[0];
}
function engMove(v) { return { from: v[1] * 8 + (7 - v[0]), to: v[3] * 8 + (7 - v[2]), jumps: v[4], ev: v.length > 5 ? v[5] : null }; }
function ponder(b, humanSide, kkSecs, room, predict) {
  if (!ready || !RULES || !Array.isArray(b) || b.length !== 64 || !backgroundAllowed() || busy > 0 || queue.some(q => !q.low)) return;
  const tok = ++ponderTok;
  queue = queue.filter(q => !q.ponder);   // eski ponderlar bekor
  if (cur && cur.ponder) finish("preempt");
  const legal = RULES.moves(b, humanSide); if (!legal.length) return;
  const go2 = mv => {
    if (tok !== ponderTok || !mv || !backgroundAllowed() || busy > 0 || queue.some(q => !q.low)) return;
    const b2 = mv.board, side2 = -humanSide, dg = !!miyaBin(), key2 = b2.join(",") + "|" + side2 + (dg ? "|d" : ""), secs2 = Math.min(30, kkSecs * 1.6);
    if (BOOK[b2.join("") + side2] || COLETTE[b2.join("") + side2]) return;
    const h = CACHE.get(key2); if (h && h.secs >= secs2 * 0.9) return;
    const deep = DEEP.has(key2), s2 = deep ? 30 : secs2;
    run(encode(b2, side2, s2), s2, (err, v) => {
      if (err || tok !== ponderTok) return;
      const r = engMove(v); if (!(r.from >= 0 && r.to >= 0 && r.from !== r.to)) return;
      remember(key2, s2, { bk: null, from: r.from, to: r.to, jumps: r.jumps, ev: r.ev, ...(v.length > 6 ? { dg: 1, path: (miyaPath(b2, side2, r, v[7]) || {}).path } : {}) }); PONDER.n++;
      if (room) track(room, key2);
    }, { ponder: true, dg });
  };
  if (legal.length === 1) return go2(legal[0]);   // majburiy javob — taxmin shart emas
  const ps = predict > 0 ? predict : 0.5;   // raqib javobini taxmin qilish vaqti (tez o'yinda qisqaroq)
  run(encode(b, humanSide, ps), ps, (err, v) => {
    if (err || tok !== ponderTok) return;
    const r = engMove(v);
    go2(legal.find(m => m.from === r.from && m.to === r.to) || legal.find(m => m.to === r.to) || null);
  }, { ponder: true, dg: !!miyaBin() });
}

// ---------- tezkor tahlil: butun partiya ~10 soniyada (har pozitsiya qisqa hisob), so'rovlar orasida botlar navbati kutmaydi
let reviews = 0;
function review(list, cb) {
  if (!ready) return cb({ error: "notready", code: 503 });
  if (!Array.isArray(list) || !list.length || list.length > 220) return cb({ error: "bad", code: 400 });
  if (reviews >= 2) return cb({ error: "busy", code: 429 });
  for (const x of list) if (!x || !Array.isArray(x.board) || x.board.length !== 64 || !x.board.every(v => Number.isInteger(v) && v >= -2 && v <= 2)) return cb({ error: "bad", code: 400 });
  reviews++;
  const per = Math.max(0.05, Math.min(0.3, 8.5 / list.length)), out = [], t0 = Date.now();
  (function step(i) {
    if (i >= list.length || Date.now() - t0 > 25000) { reviews--; return cb({ res: out, ms: Date.now() - t0, per: per }); }
    const x = list[i], side = x.side > 0 ? 1 : -1, key = x.board.join(",") + "|" + side, h = CACHE.get(key);
    if (h && h.r && typeof h.r.ev === "number") { out.push({ from: h.r.from, to: h.r.to, ev: h.r.ev }); return step(i + 1); }
    run(encode(x.board, side, per), per, (err, v) => {
      if (err) out.push(null); else { const r = engMove(v); out.push({ from: r.from, to: r.to, ev: r.ev }); }
      step(i + 1);
    });
  })(0);
}

// ---------- xotira (saboqlar + chuqur hisoblar) bazada saqlanadi — deploydan keyin ham yo'qolmaydi
const zlib = require("zlib");
async function packMem() {
  const c = [...CACHE.entries()].filter(e => e[1].secs >= 5).slice(-12000);
  const snapshot = Buffer.from(JSON.stringify({ c: c, d: [...DEEP].slice(-8000) }));
  return (await require('util').promisify(zlib.gzip)(snapshot)).toString("base64");
}
setTimeout(() => {
  let st = null; try { st = require("./store.js"); } catch (e) { return; }
  if (!st.kvGet) return;
  st.kvGet("engmem").then(async v => {
    if (typeof v === "string") {
      try {
        const o = JSON.parse((await require("util").promisify(zlib.gunzip)(Buffer.from(v, "base64"))).toString());
        (o.c || []).forEach(x => { if (!CACHE.has(x[0])) CACHE.set(x[0], x[1]); }); (o.d || []).forEach(k => DEEP.add(k));
        console.log("[KestoG] bazadan xotira:", (o.c || []).length, "chuqur hisob,", (o.d || []).length, "saboq");
      } catch (e) { console.log("[KestoG] xotira o'qilmadi:", e.message); }
    }
    let lastRevision = -1, saving = false;
    setInterval(async () => {
      if (saving || lastRevision === memRevision) return;
      const rev = memRevision; saving = true;
      try { if (await st.kvSet("engmem", await packMem())) lastRevision = rev; }
      catch (e) { console.log("[KestoG] bazaga xotira saqlash xato:", e.message); }
      finally { saving = false; }
    }, 10 * 60 * 1000).unref();
  });
}, 5000).unref();

function selfTest() {
  const b = Array(64).fill(0);
  for (let i = 0; i < 64; i++) { const r = i >> 3, c = i & 7; if ((r + c) % 2 === 1) { if (r < 3) b[i] = -1; else if (r > 4) b[i] = 1; } }
  ready = true;
  move({ board: b, side: 1, time: 0.3 }, w => {
    move({ board: b, side: -1, time: 0.3 }, k => {
      const okW = w.from != null && (w.from >> 3) === 5 && (w.to >> 3) === 4;
      const okB = k.from != null && (k.from >> 3) === 2 && (k.to >> 3) === 3;
      ready = okW && okB;
      console.log(ready ? "[KestoG] tayyor" : "[KestoG] orientatsiya mos kelmadi, o'chirildi", JSON.stringify([w, k]));
    });
  });
}

function build() {
  if (!SRC.every(f => fs.existsSync(f))) return console.log("[KestoG] engine/ papkasida bridge.c yoki KestoG.C yo'q");
  if (fresh()) return selfTest();
  console.log("[KestoG] kompilyatsiya boshlandi...");
  const CCS = [process.env.CC, "gcc", "clang", "cc"].filter(Boolean);   // Termux'da gcc yo'q — clang ishlatiladi
  (function tryCc(i) {
    if (i >= CCS.length) return console.log("[KestoG] kompilyator topilmadi (gcc/clang)");
    execFile(CCS[i], ["-O3", "-w", "-o", BIN, SRC[0], "-lm"], { cwd: DIR, timeout: 240000 }, err => {
      if (err) { if (err.code === "ENOENT") return tryCc(i + 1); return console.log("[KestoG] kompilyatsiya bo'lmadi:", String(err.message).slice(0, 200)); }
      selfTest();
    });
  })(0);
}
build();
// 🦍 King Kong shu pozitsiyada nima qiladi (dvigatelni ishga tushirmasdan): manba va yurish
function peek(b, side) {
  const k = b.join('') + side, key = b.join(',') + '|' + side, o = { src: 'engine' };
  try { const cm = COLETTE[k]; if (cm) o.colette = { from: cm[0], to: cm[1] }; } catch (e) {}
  try { const bk = BOOK[k]; if (bk) o.book = { from: bk.from, to: bk.to }; } catch (e) {}
  let ad = null; try { ad = require('./kkbook.js').peek(b, side); } catch (e) {}
  if (ad) o.admin = { from: ad.f, to: ad.t };
  let tb = null; try { if (TBP && TBP.ready()) tb = TBP.best(b, side); } catch (e) {}
  let et = null; try { et = require('./etudes.js').bookMove(b, side); } catch (e) {}
  const hit = CACHE.get(key);
  if (tb) Object.assign(o, { src: 'tb', from: tb.from, to: tb.to, res: tb.res });
  else if (ad) Object.assign(o, { src: 'admin', from: ad.f, to: ad.t });
  else if (et) Object.assign(o, { src: 'etude', from: et.from, to: et.to });
  else if (o.colette) Object.assign(o, { src: 'colette' }, o.colette);
  else if (o.book) Object.assign(o, { src: 'book' }, o.book);
  else if (hit && hit.r && hit.r.from != null) Object.assign(o, { src: 'cache', from: hit.r.from, to: hit.r.to });
  if (DEEP.has(key)) o.deep = 1;
  return o;
}
// 🔬 tahlil taxtasi uchun KestoG varianti: eng yaxshi yurish + davomi (n yarim yurish)
const PVCACHE = new Map();
function pv(b, side, secs, plies, cb, rest) {
  rest = rest || 0.3;
  const key = b.join('') + side + '|' + secs + '|' + plies + '|' + rest, c = PVCACHE.get(key); if (c) return cb(c);
  if (!RULES) return cb({ error: 'norules' });
  const line = []; let ev = null, cur = b.slice(), s = side, i = 0, tries = 0;
  (function step() {
    const L = RULES.moves(cur, s);
    if (!L.length || i >= plies) {
      const out = { pv: line, ev, d: line.length };
      if (line.length) { PVCACHE.set(key, out); if (PVCACHE.size > 3000) PVCACHE.delete(PVCACHE.keys().next().value); }
      return cb(out);
    }
    if (L.length === 1) { const m = L[0]; line.push({ path: [m.from].concat(m.path || [m.to]), caps: m.caps.length }); cur = m.board; s = -s; i++; return setImmediate(step); }
    move({ board: cur, side: s, time: i === 0 ? secs : rest, maxTime: i === 0 ? secs : rest, book: false, tbAlways: true }, r => {
      if (r && r.error === 'busy' && tries++ < 8) return setTimeout(step, 700);
      if (!r || r.from == null) return cb(line.length ? { pv: line, ev, d: line.length } : { error: (r && r.error) || 'x' });
      const m = L.find(x => x.from === r.from && x.to === r.to); if (!m) return cb({ pv: line, ev, d: line.length });
      if (i === 0 && typeof r.ev === 'number') ev = side * r.ev / 200;   // oq nuqtai nazaridan
      line.push({ path: [m.from].concat(m.path || [m.to]), caps: m.caps.length }); cur = m.board; s = -s; i++; step();
    });
  })();
}
module.exports = { engStat: () => { const o = Object.assign({}, ENG, { q: queue.length, pid: child ? child.pid : 0 }); ENG.ms = ENG.n = ENG.pon = ENG.low = ENG.cut = ENG.qmax = 0; return o; }, setLag: v => { LAG = v; }, qstat: () => ({ n: QS.n, avg: QS.n ? Math.round(QS.sum / QS.n) : 0, max: QS.max, slow: QS.slow, queue: queue.length }), pv, peek, clearDeep, move, learn, ponder, review, ponderStat: () => PONDER, miya: () => Object.assign({ on: !!miyaBin() }, MIYA), load: () => busy, mem: () => ({ cache: CACHE.size, deep: DEEP.size }) };
