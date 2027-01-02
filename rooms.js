// rooms.js — guruh o'yinlari uchun xonalar (Mini App orqali).
// Birinchi kirgan = oq (white), ikkinchi = qora (black), qolganlar = tomoshabin.
const crypto = require("crypto");
const guests = require("./guests");
const CHK = require("./chk"), DRAW = require("./draw-rules"); // IDF durang qoidalari (8.2.3 - 8.2.25)

const ROOM_RE = /^[A-Za-z0-9_-]{3,64}$/;
const MAX_MOVES = 1000;
const ARENA_FIRST_MS = Number(process.env.ARENA_NOSHOW_MS || 60000); // arena: birinchi yurishgacha kutish (lobby.js bilan bir xil)
const IDLE_MS = 6 * 60 * 60 * 1000;
// Vaqt rejimlari: [boshlang'ich soniya, har yurishdan keyin qo'shiladigan soniya]
const TCS = { "1+1": [60, 1], "2+2": [120, 2], "3+2": [180, 2], "5+3": [300, 3], "7+5": [420, 5], "0.5+0": [30, 0] };
const DEFAULT_TC = "5+3";
// erkin vaqt: "daqiqa+soniya" (1–60 daq, 0–30 s qo'shimcha)
function tcParse(k) { if (TCS[k]) return TCS[k]; const m = /^(\d{1,3}(?:\.\d{1,2})?)\+(\d{1,2})$/.exec(String(k || "")); if (!m) return null; const a = +m[1], b = +m[2]; if (a === 0) return b > 0 && b <= 60 ? [Math.max(3, b), b] : null; return (a >= 0.25 && a <= 180 && b <= 60 && (a * 60) % 1 === 0) ? [a * 60, b] : null; }
const CHAT_KEEP = 50;
const CHAT_MAX = 200;
// 🤖 ShashkaBot: serverda faqat "o'rindiq", yurishlarni o'yinchining telefoni hisoblaydi (roomBotMove)
const isBotUid = u => typeof u === "string" && (u === "bot" || u.indexOf("bot_") === 0);
const BOT_TCS = ["∞", "1+1", "2+2", "3+2", "5+3"];
const BOT_INF_MS = 600000;   // vaqtsiz o'yinda bot o'ylash vaqtini hisoblash uchun

// Telegram Mini App initData imzosini tekshirish (BOT_TOKEN Render'da Environment'ga yoziladi)
function verifyInitData(initData) {
  const token = process.env.BOT_TOKEN;
  if (!token || !initData) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const dcs = [...params.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([k, v]) => k + "=" + v)
    .join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(token).digest();
  const calc = crypto.createHmac("sha256", secret).update(dcs).digest("hex");
  if (calc.length !== hash.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(hash))) return null;
  const age = Date.now() / 1000 - Number(params.get("auth_date") || 0);
  if (age > 86400) return null;
  try {
    const u = JSON.parse(params.get("user") || "null");
    if (!u || !u.id) return null;
    const name =
      [u.first_name, u.last_name].filter(Boolean).join(" ") || u.username || "Player";
    const own = (() => { try { const x = require('./store').users()[String(u.id)]; return x && x.cn && x.name; } catch (e) { return ''; } })();
    return { id: String(u.id), name: String(own || name).slice(0, own ? 28 : 20), ...((process.env.CAMPAIGN_DEC26_PREVIEW==='1'||process.env.CAMPAIGN_DEC26_LIVE==='1')?{_campaignStart:params.get("start_param")||''}:{}) };
  } catch {
    return null;
  }
}

const MT = require('./roommatch.js');
function createRooms({ send, clients, onFinish }) {
  const rooms = new Map();
  const results = []; // tugagan o'yinlar natijasi (bot olib turadi)

  const other = col => (col === "white" ? "black" : "white");
  const botColorOf = room => (room.vsBot ? (room.white && isBotUid(room.white.uid) ? "white" : (room.black && isBotUid(room.black.uid) ? "black" : null)) : null);
  // vaqt/pozitsiya/rangni kim tanlaydi: oddiy xonada oq, bot xonasida odam (qaysi rangda bo'lmasin)
  // 🔁 o'yin tugagach 10 soniyalik revansh paneli: do'stlar xonasi (casual) va zaldagi oddiy o'yin (L…), tikishsiz, turnir/arena emas
  const rmOk = room => !!((room.casual || /^L/.test(String(room.id))) && !room.vsBot && !room.arena && !room.locked && !room.etude && !room.stake && !(MT.isMatch(room) && !MT.over(room)));
  const isOwner = (room, col) => !!col && (room.vsBot ? col !== botColorOf(room) : col === "white");

  function colorOf(room, c) {
    if (room.white && room.white.clientId === c.id) return "white";
    if (room.black && room.black.clientId === c.id) return "black";
    return null;
  }

  function isOnline(seat) {
    return !!(seat && clients.get(seat.clientId));
  }
  // 🚪 raqib o'yindan chiqib ketsa: 15 soniyadan keyin qolgan o'yinchi g'alabani olishi mumkin
  const CLAIM_MS = 15000;
  const claimable = room => !!(room && room.white && room.black && !room.finished && !room.vsBot && !room.simul && !/^S/.test(String(room.id || '')) && (room.plies || 0) >= 2);
  setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (!claimable(room)) continue;
      let ch = false;
      for (const s of [room.white, room.black]) {
        const on = isOnline(s);
        if (!on && !s.offSince) { s.offSince = now; ch = true; }
        else if (on && s.offSince) { s.offSince = 0; ch = true; }
      }
      if (ch) pushState(room);
    }
    // 🤖 bot bilan o'yin: o'yin boshlangandan keyin odam 60 soniya qaytmasa — mag'lubiyat (lidraughts kabi; chiqib ketib reytingni saqlab bo'lmaydi)
    // Odam xonadan chiqib zalga qaytsa ham "o'ynayapti" bo'lib qolmasin: ulanish bor, lekin xonada yo'q = chiqib ketgan.
    // Birinchi yurishlargacha (plies < 2) — reytingsiz bekor qilinadi, keyin — mag'lubiyat.
    for (const room of rooms.values()) botAwayCheck(room, now);
  }, 1000).unref();
  function botAwayCheck(room, now) {
    if (!room.vsBot || room.finished || room.arena || room.masterTest || !room.white || !room.black) return;
    const hc = isBotUid(String(room.white.uid)) ? "black" : "white", h = room[hc];
    if (!h || isBotUid(String(h.uid))) return;
    if (isOnline(h) && room.members && room.members.has(h.clientId)) { h.offSince = 0; return; }
    if (!h.offSince) { h.offSince = now; return; }
    if (now - h.offSince < 60000) return;
    h.offSince = 0;
    if ((room.plies || 0) < 2) finish(room, "draw", "abort");
    else finish(room, hc === "white" ? "black" : "white", "abandon");
  }

  // Soat: har ikki tomonning birinchi yurishi bepul, undan keyin navbatdagi o'yinchi vaqti ketadi.
  function firstDeadline(room) {
    return room.quickFirst && !room.finished && room.plies < 2 ? room.quickDeadline || 0 : 0;
  }
  // Birinchi yurish muddati (turnir, juftlik, havola o'yinlari): navbatdagi o'yinchi xonada bo'lsa FM_MS, hali kirmagan bo'lsa xona ochilganidan FM_ABSENT_MS.
  // Ekrandagi hisob shu muddatni ko'rsatadi: 0 bo'lishi bilan mag'lubiyat (ilgari ekran 15 sanab, server 75 soniyagacha kutardi).
  const FM_MS = Number(process.env.FM_MS) || 15000, FM_ABSENT_MS = Number(process.env.FM_ABSENT_MS) || 60000;
  const fmOn = r => !(r.relay || MT.isMatch(r) || r.quickFirst || r.gt || r.arena || r.masterSimul || r.finished || r.vsBot || r.simul || /^S/.test(String(r.id || "")) || !r.white || !r.black || r.plies >= 2);
  function fmDeadline(r, now) {
    if (!r.masterSimul && !r.finished && r.white && r.black && r.plies < 2 && MT.isMatch(r)) return r._fmSince && r._fmKey === r.played + ":" + r.plies + ":" + r.turn ? r._fmSince + MT.NOMOVE_MS : now + MT.NOMOVE_MS;
    if (!fmOn(r)) return 0;
    if (r._fmP !== r.plies) { r._fmP = r.plies; r.waitSince = 0; r._fmAt = now; }
    if (!r._crAt) r._crAt = now;
    if (!r.waitSince && isOnline(r[r.turn])) r.waitSince = now;
    return r.waitSince ? r.waitSince + FM_MS : Math.max(r._crAt + FM_ABSENT_MS, (r._fmAt || now) + FM_MS);
  }
  function clockRunning(room) {
    if(room.masterPaused)return false;
    if (room.vsBot && room.tc === "∞") return false;   // bot bilan vaqtsiz o'yin
    if (room.gt || room.masterSimul) return !!(room.white && room.black && !room.finished && room.turnStartedAt > 0);   // 🏆 guruh kubogi: soat o'yin boshlanishi bilan yuradi (kelmagan vaqtdan yutqazadi)
    return !!(room.white && room.black && !room.finished && room.plies >= 2);
  }

  // 🦍 King Kong har qanday vaqt nazoratida to'liq kuch bilan o'ynaydi: uning soati yurmaydi (faqat odamniki yuradi)
  function kkFrozen(room, col) { return false; }   // King Kong soati endi yuradi
  function currentClock(room) {
    const c = { white: room.clock.white, black: room.clock.black };
    if (clockRunning(room) && !kkFrozen(room, room.turn)) {
      c[room.turn] = Math.max(0, c[room.turn] - (Date.now() - room.turnStartedAt));
    }
    return c;
  }

  const _rl = (room, k) => { const p = _pi(room[k], CHK.is(room.opening) ? 'chk' : room.tc); return room.relay && p ? { ...p, elo: k === 'white' ? room.relay.we : room.relay.be } : p; };   // efirda Lidraughts reytingi ko'rinadi
  function _pi(seat, tc) {
    try {
      if (!seat || !seat.uid) return null;
      if (guests.isGuest(seat.uid)) return { uid: String(seat.uid), elo: null, av: false };
      const G = require("./glicko.js");
      if (isBotUid(seat.uid)) { let be = 0; try { be = G.botView(seat.uid).r; } catch (e) {} return { uid: seat.uid, elo: be || 0, av: !!((require("./store.js").db.botAv || {})[seat.uid]), bot: true }; }   // 🤖 bot rasmi (admin yuklagan) va reytingi
      var u = require("./store.js").users()[String(seat.uid)] || {};
      let el = u.elo || 1000;
      if (tc) { try { const v = G.view(u)[G.catOf(tc)]; if (v && v.n) el = v.r; else if (tc === 'chk') el = 1500; } catch (e) {} }   // shu o'yin turidagi reyting (o'ynagan bo'lsa)
      return { uid: String(seat.uid), elo: el, av: !!require("./store").avOf(u) };
    } catch (e) { return null; }
  }
  // 🎯 Jonli stollar: botning haqiqiy reytingi (_pi botga 0 beradi → avval (1000) chiqardi)
  function _liveElo(seat) {
    if (seat && guests.isGuest(seat.uid)) return null;
    try {
      if (seat && seat.uid && isBotUid(seat.uid)) {
        const m = require("./store").db.botElo, e = (m && m[seat.uid] && m[seat.uid].elo) || 0;
        return Math.round(e) || 1500;
      }
    } catch (e) {}
    return (_pi(seat) || {}).elo || 1000;
  }
  // 🎯 jonli stol kartasidagi kichik doska: 64 belgi (0 bo'sh, 1 oq, 2 qora, 3 oq damka, 4 qora damka)
  function roomPosition(r) { try { const v=require('./vrules.js').stateOf(r); return v?{b:v.b,dead:v.dead,forced:v.forced,chk:v.b.chk}:null; } catch(e) { console.warn('[room-position]',e.message); return null; } }
  function _bd64(r) { try { const v = require("./vrules.js").stateOf(r); if (!v || !v.b) return ""; let o = ""; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) o += String(v.b[i][j] || 0); return o; } catch (e) { return ""; } }
  // 👁 tomoshabinlar: ism va rasm (o'yin oynasining tepasida kichik rasmlar)
  // 👁 o'yinchining o'zi (ikkinchi oyna yoki qayta ulanish — boshqa ulanish raqami bilan) tomoshabin emas
  function isSeatUser(room, cl) {
    const uid = String((cl && cl.roomUser && cl.roomUser.id) || "");
    return !!uid && ((room.white && String(room.white.uid) === uid) || (room.black && String(room.black.uid) === uid));
  }
  function isSpectator(room, cl) { return !!cl && !colorOf(room, cl) && !isSeatUser(room, cl); }
  // 🤫 tomoshabinlar chati va admin sharhi o'yinchilarga o'yin (matchda — butun match) tugagunicha yuborilmaydi
  function maySee(room, cl) { return MT.open(room) || isSpectator(room, cl); }
  function chatFor(room, cl) { return !cl || maySee(room, cl) ? room.chat : room.chat.filter(x => !x.spec); }
  function revealSecrets(room) {
    if (!MT.open(room)) return;
    const N = require('./roomnote.js'), note = N.current(room), saved = N.saved(room);
    if (!note && !saved.length && !room.chat.some(x => x.spec)) return;
    for (const id of room.members) { const cl = clients.get(id); if (cl && !isSpectator(room, cl)) send(cl.ws, { type: 'roomSecrets', roomId: room.id, chat: room.chat, note, saved }); }
  }
  function adminHere(room) {
    for (const id of room.members) { const cl = clients.get(id); if (cl && cl.roomUser && isSpectator(room, cl) && require('./mod.js').isAdmin(String(cl.roomUser.id || ''))) return true; }
    return false;
  }
  function _specList(room) {
    const out = [], seen = new Set();
    for (const id of room.members) {
      const cl = clients.get(id); if (!isSpectator(room, cl)) continue;
      const u = cl.roomUser || {}, uid = String(u.id || "");
      if (uid) { if (seen.has(uid)) continue; seen.add(uid); }
      let av = false; try { const S = require("./store"); av = !!(uid && !/^g_/.test(uid) && S.avOf(S.users()[uid])); } catch (e) {}
      out.push({ n: room.names.get(id) || u.name || "Mehmon", u: av ? uid : "", av });
      if (out.length >= 12) break;
    }
    return out;
  }
  function spectatorInfo(room) {
    const ids = [...room.members].filter(id => isSpectator(room, clients.get(id)));
    return {
      spectators: ids.length,
      spectatorNames: ids.slice(0, 8).map(id => room.names.get(id) || "Mehmon"),
      specList: _specList(room)
    };
  }

  // 🐉 Dragon bilan kuzatish: har to'liq yurishdan keyingi pozitsiyalar [{ b, turn, mv }] (urish zanjiri — bitta yurish)
  function evLine(room) {
    if (room._evL && room._evL.arr === room.moves && room._evL.n === room.moves.length) return room._evL.P;
    if (!room._evL || room._evL.arr !== room.moves) room._evC = new Map();   // yangi o'yin (seriya, revansh) — eski baholar o'chadi
    const V = require("./vrules.js")._t;
    let st = { b: V.startOf(room), dead: [], forced: null, turn: room.first || (room.opening && room.opening.side === 'b' ? 'black' : 'white') };
    const P = [{ b: st.b, turn: st.turn, mv: null }]; let cur = null;
    for (const mv of room.moves) {
      const col = st.turn, r = V.step(st, col, mv, null);
      if (r.error) { room._evL = { arr: room.moves, n: room.moves.length, P: null }; return null; }
      if (!cur) cur = { from: mv.from, to: mv.to, caps: 0, col };
      cur.to = mv.to; cur.caps += (mv.captures || []).length;
      st = r.st;
      if (!r.keep) { P.push({ b: st.b, turn: st.turn, mv: cur }); cur = null; }
    }
    room._evL = { arr: room.moves, n: room.moves.length, P };
    return P;
  }
  let EVN = 0;   // bir vaqtda dvigatelga ketgan tomoshabin so'rovlari (botlar navbatini to'ldirmaslik uchun)
  // s nuqtai nazaridan baho (dvigatel birligi, 200 = 1 dona). Yagona (majburiy) yurishni dvigatel hisoblamaydi (0 qaytaradi) — o'zimiz yurib o'tamiz
  function evSide(b, s, t, d, cb) {
    let L = []; try { L = require("./kkrules.js").moves(b, s); } catch (e) {}
    if (!L.length) return cb(-9999);
    if (L.length === 1 && d < 8) return evSide(L[0].board, -s, t, d + 1, v => cb(v == null ? null : -v));
    require("./kestoai.js").move({ board: b.slice(), side: s, time: t, tbAlways: true }, r => cb(r && !r.error && typeof r.ev === 'number' ? r.ev : null));
  }
  function evPos(room, i, cb) {   // i-pozitsiya bahosi (oq nuqtai nazaridan) va Dragon yurishi; xona bo'yicha keshlanadi
    if (CHK.is(room.opening)) return cb(null);   // dvigatel Checkersni bilmaydi
    const P = evLine(room); if (!P || !P[i]) return cb(null);
    evAt(room, P[i].b, P[i].turn === 'white' ? 1 : -1, cb);
  }
  const dgKey = (bd, side) => bd.map(r => r.join("")).join("") + (side > 0 ? "w" : "b");
  function evAt(room, bd, side, cb) { if (CHK.is(room.opening)) return cb(null);   // istalgan pozitsiya (jonli o'yin yoki sharhlovchi varianti): bir marta hisoblanadi, natija hammaga ketadi
    const C = room._evC || (room._evC = new Map()), key = dgKey(bd, side), h = C.get(key);
    if (h) { if (h.done) return cb(h.r); h.q.push(cb); return; }
    if (EVN >= 3) return cb({ busy: 1 });
    if (C.size >= 400) for (const [k, v] of C) if (v.done) { C.delete(k); break; }
    const b = [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const p = bd[r][c]; b.push(p === 1 ? 1 : p === 3 ? 2 : p === 2 ? -1 : p === 4 ? -2 : 0); }
    const it = { q: [cb], done: false }; C.set(key, it);
    const fin = r => { it.done = true; it.r = r; if (!r) C.delete(key); const q = it.q; it.q = []; q.forEach(f => { try { f(r); } catch (e) {} }); };
    let L = []; try { L = require("./kkrules.js").moves(b, side); } catch (e) {}
    if (!L.length) return fin({ ev: -side * 9999, best: null, end: 1 });   // yurish yo'q — navbatdagi tomon yutqazgan
    EVN++;
    let done = false; const tm = setTimeout(() => { if (!done) { done = true; EVN--; fin(null); } }, 20000);
    const end = r => { if (done) return; done = true; clearTimeout(tm); EVN--; fin(r); };
    // oe — yurishdan keyin raqib nuqtai nazaridan baho; oq nuqtai nazari = -side * oe
    const res = (m, oe, tb) => ({ ev: oe == null ? null : -side * oe, tb: tb ? 1 : 0, best: { from: m.from, path: m.path, caps: m.caps.length } });
    if (L.length === 1) return evSide(L[0].board, -side, 0.5, 1, oe => end(res(L[0], oe)));
    require("./kestoai.js").move({ board: b.slice(), side, time: 0.5, tbAlways: true }, r => {
      if (done) return;
      const c = r && !r.error && r.from != null ? L.find(x => x.from === r.from && x.to === r.to) : null;
      if (!c) return end(null);
      if (r.tb) return end(res(c, typeof r.ev === 'number' ? -r.ev : null, 1));   // endshpil bazasi — aniq
      // ✅ tekshiruv: Dragon yurishidan keyin raqibning eng yaxshi javobi. Dvigatel aytgan bahoga mos kelmasa (yurish rad etilgan) —
      // hamma yurishlar raqib javobi bo'yicha tekshiriladi va eng xavfsizi tanlanadi
      evSide(c.board, -side, 0.4, 1, oe => {
        if (done) return;
        if (oe == null) return end(res(c, typeof r.ev === 'number' ? -r.ev : null));
        if (oe + (typeof r.ev === 'number' ? r.ev : 0) <= 120) return end(res(c, oe));
        let bm = c, be = oe, k = 0;
        (function nx() {
          if (done) return;
          if (k >= L.length) return end(res(bm, be));
          const m = L[k++]; if (m === c) return nx();
          evSide(m.board, -side, 0.25, 1, e => { if (e != null && e < be) { be = e; bm = m; } nx(); });
        })();
      });
    });
  }
  // 🐉 sharhlash oynasidagi Dragon bahosi: ustun va strelka. O'yinchilarga o'yin (match) tugagunicha yuborilmaydi
  function dgState(room) { return room.dg || (room.dg = { pub: require("./dgwatch.js").view().all, arr: true, cur: null, seq: 0 }); }
  function dgFor(room, cl) {   // shu odamga ko'rsatiladigan holat; null — hech narsa
    if (!cl || !cl.roomUser || !maySee(room, cl)) return null;
    const W = require("./dgwatch.js"), id = String(cl.roomUser.id || ""), adm = require("./mod.js").isAdmin(id) && isSpectator(room, cl);
    const bar = isSpectator(room, cl) && room._bar && DB.on() ? { auto: 1, key: room._bar.key, ev: room._bar.ev } : null;   // jonli baho ustuni (dgbar.js)
    if (!adm && !room.dg) return bar;
    const d = dgState(room), cur = d.cur && d.moves === room.moves && room.members.has(d.by) ? d.cur : null;
    if (adm) return Object.assign({ pub: d.pub, arr: d.arr }, cur || bar);
    return cur && d.pub && !W.blocked(id) ? Object.assign({ arr: d.arr }, cur) : bar;
  }
  function dgSend(room) {
    for (const id of room.members) { const cl = clients.get(id); if (cl && maySee(room, cl)) send(cl.ws, { type: "roomDg", roomId: room.id, dgv: dgFor(room, cl) }); }
  }
  // jonli baho ustuni: har yurishdan va tomoshabin kirganda
  const DB = require("./dgbar.js");
  function barKick(room) { if (CHK.is(room.opening)) return;
    if (!DB.on() || !room.members.size) return;
    DB.kick(room, {
      pos() {
        if (rooms.get(room.id) !== room || !room.white || !room.black || (room.masterSimul && !room.finished) || ![...room.members].some(id => isSpectator(room, clients.get(id)))) return null;
        const P = evLine(room), p = P && P[P.length - 1]; if (!p) return null;
        const b = []; for (const r of p.b) for (const v of r) b.push(v === 1 ? 1 : v === 3 ? 2 : v === 2 ? -1 : v === 4 ? -2 : 0);
        const s = p.turn === "white" ? 1 : -1; return { key: dgKey(p.b, s), b, s };
      },
      put() { dgSend(room); }
    });
  }
  DB.hooks.add(() => { for (const r of rooms.values()) if (r.members.size) { if (!DB.on()) r._bar = null; dgSend(r); barKick(r); } });
  function berserkAllowed(room, color) {
    if (!color || (!room.arena && !room.swissBerserk) || (room.swissBerserk && (!Number.isFinite(room.timeMs) || room.timeMs <= 0 || !require('./swissrules.js').berserkTime(room.tc))) || room.noBerserk || room.finished || !room.white || !room.black || room.berserk[color]) return false;
    if (room.firstMoved && room.firstMoved[color]) return false;
    const first = room.first || (room.opening && room.opening.side === 'b' ? 'black' : 'white');
    if (color === first) return room.plies === 0 && room.moves.length === 0;
    return room.plies <= 1;
  }
  function seatName(seat) { return seat ? String(seat.name || '').trim() || 'O‘yinchi' : null; }
  function snapshot(room, color, cl) {
    const _du = !color && cl && cl.roomUser ? String(cl.roomUser.id || "") : "";   // 🐉 tomoshabinga Dragon kuzatuvi ochiqmi (admin boshqaradi)
    return {
      type: "roomState", dgOk: _du ? require("./dgwatch.js").allowed(_du) : false, dgAdm: _du ? require("./dgwatch.js").isAdmin(_du) : false,
      roomId: room.id,
      color: color || "spectator",
      white: seatName(room.white),
      wInfo: _rl(room, 'white'), bInfo: _rl(room, 'black'),
      h2h: h2hOf(room),
      black: seatName(room.black),
      whiteOnline: !!room.relay || isOnline(room.white), canSit: !!(room.inline && !room.finished && (!!room.white !== !!room.black)), sitColor: room.white ? 'black' : 'white',
      blackOnline: !!room.relay || isOnline(room.black),
      stake: room.stake || 0,
      whiteOff: (room.white && room.white.offSince) || 0, blackOff: (room.black && room.black.offSince) || 0, srvNow: Date.now(), claimMs: room.arena ? 30000 : CLAIM_MS,
      firstDeadline: firstDeadline(room), quickFirst: !!room.quickFirst,
      arenaFirstDeadline: room.arena && room.plies < 2 && !room.finished ? room.arenaFirstDeadline || 0 : fmDeadline(room, Date.now()),
      ...spectatorInfo(room),
      moves: room.moves,
      position: roomPosition(room), seq: room.moves.length,
      turn: room.turn,
      finished: room.finished,
      winner: room.winner,
      reason: room.reason,
      clock: currentClock(room),
      clockRunning: clockRunning(room), masterPaused:!!room.masterPaused, masterSimul:!!room.masterSimul,
      timeMs: room.timeMs,
      incMs: room.incMs,
      incByColor:room.incByColor||null,masterHostTc:room.masterHostTc||null,masterHostColor:room.masterHostColor||null,
      tc: room.tc,
      tcs: room.vsBot ? BOT_TCS : Object.keys(TCS).filter(k => k !== "0.5+0" && k !== "7+5"),
      vsBot: !!room.vsBot, etude: room.etude || null, botUid: (room.vsBot ? ((botColorOf(room) === 'white' ? room.white : room.black) || {}).uid : null) || null, botStarted: !!room.botStarted, botColor: botColorOf(room),
      masterTest:!!room.masterTest, srvBot: srvBotOn(room), botSecs: botSecsFor(room), botBlunder: room.botCfg ? room.botCfg.blunder : 0, botEng: (room.botCfg && room.botCfg.eng) || "",
      rmOk: rmOk(room), arena: !!room.arena, swissBerserk: !!room.swissBerserk, noBerserk: !!room.noBerserk, voice: !!room.voice, voiceSaid: room.voiceSaid || null,
      opening: room.opening,
      berserk: room.berserk, berserkAllowed: berserkAllowed(room, color),
      drawOffer: room.drawOffer,
      kingOnly: room.dr && room.dr.st ? room.dr.st.kingOnly : null,
      drawInfo: (room.dr && room.dr.st && room.dr.st.info) || null,
      drawText: room.drawText || null,
      canDraw: DRAW.canOfferDraw(room.dr && room.dr.st), drawMoves: (room.dr && room.dr.st && room.dr.st.moves) ? { w: room.dr.st.moves.white, b: room.dr.st.moves.black } : null,
      note: MT.open(room) || (cl && isSpectator(room, cl)) ? (room.note && room.note.by && !room.members.has(room.note.by) ? null : require('./roomnote.js').current(room)) : null,
      saved: MT.open(room) || (cl && isSpectator(room, cl)) ? require('./roomnote.js').saved(room) : [],
      dgv: dgFor(room, cl), chat: chatFor(room, cl), secret: !MT.open(room), adm: !!(cl && cl.roomUser && require('./mod.js').isAdmin(String(cl.roomUser.id || ''))), gamesTotal: room.gamesTotal || 1, played: room.played || 0, seriesScore: (room.gamesTotal > 1 ? { white: (room.white && room.pts && room.pts[room.white.uid]) || 0, black: (room.black && room.pts && room.pts[room.black.uid]) || 0 } : null), seriesDone: MT.over(room), matchWalk: !!room.matchWalk, matchPaused: !!room.matchPaused, nextMs: room.nextTimer ? Math.max(0, (room.nextAt || 0) - Date.now()) : 0, cfgLock: !!room.cfgLock, nextIn: !!room.nextTimer, rematch: room.rematch || null, casual: !!room.casual
    };
  }

  function broadcast(room, data, exceptId) {
    for (const id of room.members) {
      if (id === exceptId) continue;
      const cl = clients.get(id);
      if (cl) send(cl.ws, data);
    }
  }

  function pushSpectators(room, exceptId) {
    broadcast(room, { type: "roomSpectators", roomId: room.id, ...spectatorInfo(room) }, exceptId);
  }

  function pushState(room,exceptId) {
    if(!room.masterTest)try { require('./gcard.js').touch(room); } catch (e) {}
    if (srvBotOn(room)) setImmediate(() => srvBotKick(room));
    barKick(room);
    for (const id of room.members) {
      if(id===exceptId)continue;
      const cl = clients.get(id);
      if (cl) send(cl.ws, snapshot(room, colorOf(room, cl), cl));
    }
  }

  function startNextGame(room, swap, fresh) {
    if (room.nextTimer) { clearTimeout(room.nextTimer); room.nextTimer = null; }
    room.matchPaused = false;
    if (fresh) MT.reset(room);
    if (swap) {
      const t = room.white; room.white = room.black; room.black = t;
      if (!fresh && room.votes) for (const k in room.votes) room.votes[k] = room.votes[k] === 'w' ? 'b' : 'w';   // guruhdagi ovoz o'yinchiga berilgan, rangga emas
    }
    if (room.opening && !CHK.is(room.opening)) {
      if (fresh || (room.played || 0) % 2 === 0) {
        const o = pickIdf();
        if (o && o.board) room.opening = { id: String(o.id), board: String(o.board), side: o.side === "b" ? "b" : "w" };
      }
    }
    room.moves = []; room.botOdd = null; room._bp = null;
    room.finished = false; room.winner = null; room.reason = null; room.plies = 0; room.waitSince = 0; room._fmP = -1;
    room.clock = { white: room.timeMs, black: room.timeMs };
    room.berserk = { white: false, black: false }; room.firstMoved = {white:false,black:false};
    room.drawOffer = null; room.offerPly = { white: -1, black: -1 };
    room.dr = null; room.drawText = null; room.eloD = null; // yangi o'yin: durang sanog'i noldan
    room.turnStartedAt = 0; room.rematch = null; room.lastActive = Date.now();
    room.turn = room.opening && room.opening.side === "b" ? "black" : "white";
    room.first = room.turn;
    pushState(room);
  }

  function afterFinish(room, winner) {
    if (room.nextTimer) { clearTimeout(room.nextTimer); room.nextTimer = null; }
    room.rematch = null;
    if (!MT.isMatch(room)) return;
    if (!room.white || !room.black || !room.white.uid || !room.black.uid) return;
    MT.add(room, winner);
    if (!MT.over(room)) scheduleNext(room, adminHere(room) ? MT.GAP_ADMIN_MS : MT.GAP_MS);
    pushState(room);
  }
  // matchning keyingi o'yini: ranglar almashadi, har ikki o'yindan keyin yangi pozitsiya (startNextGame)
  function scheduleNext(room, ms) {
    if (room.nextTimer) clearTimeout(room.nextTimer);
    room.matchPaused = false; room.nextAt = Date.now() + ms;
    room.nextTimer = setTimeout(() => {
      room.nextTimer = null;
      if (rooms.get(room.id) !== room || !MT.pending(room) || !room.white || !room.black) return;
      startNextGame(room, true, false);
    }, ms);
    if (room.nextTimer.unref) room.nextTimer.unref();
  }

  const BOT_COINS = { bot_easy: 1, bot_mid: 2, bot: 3, bot_pro: 5, bot_gm: 8, bot_champ: 12, bot_monster: 25, bot_terminator: 40, bot_kingkong: 65, bot_dragon: 80 };
  const BOT_DAILY = 20, BOT_MIN_PLIES = 8;
  function botReward(room, winner, checked) {
    if (!room.vsBot || !winner || (room.moves || []).length < BOT_MIN_PLIES) return;
    if (!checked && require('./botproof.js').need(room, winner)) {
      const snap = Object.assign({}, room);   // tekshiruv paytida revansh boshlanib, ranglar almashishi mumkin
      require('./botproof.js').verify(snap, winner, ok => { if (ok) botReward(snap, winner, true); else console.log('[bot] tanga berilmadi, bot yurishi shubhali:', room.id); });
      return;
    }
    const wu = room.white && room.white.uid, bu = room.black && room.black.uid;
    const botUid = isBotUid(wu) ? wu : isBotUid(bu) ? bu : null;
    const human = isBotUid(wu) ? bu : wu;
    const humanColor = isBotUid(wu) ? 'black' : 'white';
    if (!botUid || !human || winner !== humanColor) return;
    const coins = BOT_COINS[botUid]; if (!coins) return;
    const eco = require('./economy'), u = require('./store').users()[String(human)];
    if (!u) return;
    if (!room.etude) { u.botWins = u.botWins || {}; u.botWins[botUid] = (u.botWins[botUid] || 0) + 1; try { require('./ach.js').sync(human); } catch (e) {} }   // 🏅 yutuqlar uchun
    const day = new Date().toISOString().slice(0, 10);
    if (!u.botDay || u.botDay.day !== day) u.botDay = { day, n: 0 };
    if (u.botDay.n >= BOT_DAILY) return;
    u.botDay.n++;
    eco.add(human, coins, 'bot_win');
    broadcast(room, { type: 'botCoins', roomId: room.id, n: coins });
  }
  // 🤝 o'zaro natija (odam-odam va odam-bot): har bir foydalanuvchida raqib bo'yicha saqlanadi
  function h2hRecord(room, winner) {
    if ((room.moves || []).length < 2 || room.reason === 'noshow') return;
    const wu = room.white && room.white.uid, bu = room.black && room.black.uid; if (!wu || !bu || wu === bu) return;
    const us = require('./store').users();
    [[wu, bu, 'white'], [bu, wu, 'black']].forEach(([me, op, col]) => {
      const u = us[String(me)]; if (!u) return;
      const h = u.h2h || (u.h2h = {}), e = h[String(op)] || (h[String(op)] = { w: 0, d: 0, l: 0, last: '' });
      const r = !winner || winner === 'draw' ? 'd' : winner === col ? 'w' : 'l';
      e[r]++; e.last = (e.last + r).slice(-20); e.at = Date.now();
    });
  }
  function h2hOf(room) {
    try {
      const wu = room.white && room.white.uid, bu = room.black && room.black.uid; if (!wu || !bu) return null;
      const us = require('./store').users(); let e = null, inv = false;
      if (us[String(wu)] && us[String(wu)].h2h) e = us[String(wu)].h2h[String(bu)];
      if (!e && us[String(bu)] && us[String(bu)].h2h) { e = us[String(bu)].h2h[String(wu)]; inv = true; }
      if (!e || !(e.w + e.d + e.l)) return null;
      const W = inv ? e.l : e.w, L = inv ? e.w : e.l;
      return { white: W + e.d / 2, black: L + e.d / 2, n: e.w + e.d + e.l, last: e.last.split('').map(c => c === 'd' ? 'd' : (c === 'w') !== inv ? 'w' : 'b') };
    } catch (e) { return null; }
  }
  function isGuestGame(room) {
    return [room.white, room.black].some(seat => seat && guests.isGuest(seat.uid));
  }
  function finish(room, winner, reason) {
    console.log('[finish]', room.id, winner, reason, 'yurish:', room.moves && room.moves.length, 'text:', room.drawText);
    if (room.finished) return;
    if (room.vsBot) room._srvBot = srvBotOn(room);
    room.clock = currentClock(room); // soatni to'xtatamiz
    room.finished = true;
    room.drawOffer = null;
    room.winner = winner;
    room.reason = reason || null;
    if (room.relay) {   // 🌐 Lidraughts efiri: reyting, tanga va guruh kartalariga tegmaydi, faqat arxivga tushadi
      room.unrated = true; if (winner === 'draw' && room.reason !== 'abort') room.drawText = 'Durang';
      if (room.moves.length && room.reason !== 'abort') try {
        const A = require('./gamearchive'), g = { id: room.id, at: Date.now(), w: room.white.name, b: room.black.name, wu: room.white.uid, bu: room.black.uid, we: room.relay.we, be: room.relay.be, win: winner || null, why: room.reason || '', tc: room.tc,
          o: room.opening && room.opening.board ? String(room.opening.board) : undefined, f: room.opening && room.opening.side === 'b' ? 'black' : undefined, v: CHK.is(room.opening) ? 'chk' : undefined, m: room.moves.map(m => [m.from.r, m.from.c, m.to.r, m.to.c, (m.captures || []).map(x => [x.r, x.c])]) };
        if (A.record(g)) room.archiveKey = A.entryOf(g).key;
      } catch (e) { console.log('[efir] arxiv:', e.message); }
      broadcast(room, { type: "roomFinished", roomId: room.id, winner, reason: room.reason, clock: room.clock, text: room.drawText || undefined });
      return;
    }
    const guestGame = isGuestGame(room);
    if (guestGame) room.unrated = true;
    if(room.masterTest){room.unrated=true;broadcast(room,{type:'roomFinished',roomId:room.id,winner,reason:room.reason,clock:room.clock});if(typeof onFinish==='function')onFinish(room);return;}
    if (room.reason === "quick_noshow") {
      room.unrated = true;
      room.quickDeadline = 0;
      broadcast(room, { type: "roomFinished", roomId: room.id, winner, reason: room.reason, clock: room.clock });
      if (typeof onFinish === "function") onFinish(room);
      return;
    }
    if (room.arena && room.reason === "arena_cancel") {
      room.unrated = true;
      broadcast(room, { type: "roomFinished", roomId: room.id, winner, reason: room.reason, clock: room.clock });
      if (typeof onFinish === "function") onFinish(room);
      return;
    }
    if (room.etude) { try { require('./etudes.js').done(room, winner); } catch (e) { console.log('etude:', e.message); } }
    else if (!guestGame) try { botReward(room, winner); } catch (e) { console.log('botReward:', e.message); }
    if (!guestGame) try { h2hRecord(room, winner); } catch (e) { console.log('h2h:', e.message); }
    try { require('./kkbook.js').result(room, winner); } catch (e) {}   // 🦍 ustaxona statistikasi va mag'lubiyat xabari
    try { // bot yutqazsa — o'sha o'yindan saboq oladi (keyingi safar shu pozitsiyalarda chuqurroq o'ylaydi)
      const bc = botColorOf(room);
      if (room.vsBot && !room.etude && bc && winner && winner !== 'draw' && winner !== bc) require('./kestoai.js').learn(room.id);
    } catch (e) {}
    try { // kunlik vazifalar: o'yin / g'alaba / botni yutish
      if (!guestGame && !room.etude && (room.moves || []).length >= 8 && room.reason !== 'noshow') {
        const q = require('./quests.js'), seats = { white: room.white && room.white.uid, black: room.black && room.black.uid };
        for (const c of ['white', 'black']) {
          const id = seats[c]; if (!id || isBotUid(id)) continue;
          q.bump(id, 'game');
          if (winner === c) { q.bump(id, 'win'); const o = seats[c === 'white' ? 'black' : 'white']; try { require('./levels.js').win(id, o, isBotUid(o)); } catch (e) { console.log('[unvon]', e.message); } if (isBotUid(o)) { q.bump(id, 'bot'); try { require('./leagues.js').event(id, 'beat_' + o); } catch (e) {} } }
          else if (winner === 'draw') { const o = seats[c === 'white' ? 'black' : 'white']; if (o === 'bot_kingkong') try { require('./leagues.js').event(id, 'draw_bot_kingkong'); } catch (e) {} }
        }
      }
    } catch (e) { console.log('quests:', e.message); }
    if (!room.vsBot) results.push({
      roomId: room.id,
      winner,
      reason: room.reason,
      white: room.white && room.white.uid,
      black: room.black && room.black.uid,
      whiteName: room.white && room.white.name,
      blackName: room.black && room.black.name,
      moves: room.moves.length,
      at: Date.now()
    });
    if (results.length > 500) results.shift();
    try {
      const st = require('./store'), us = st.users();
      if (room.moves.length) {
        const g = {
          id: room.id, at: Date.now(), w: room.white && room.white.name, b: room.black && room.black.name, wu: room.white && String(room.white.uid || ''), bu: room.black && String(room.black.uid || ''), we: _liveElo(room.white), be: _liveElo(room.black),
          win: winner || null, why: room.reason || '', tc: room.tc, o: room.opening && room.opening.board ? String(room.opening.board) : undefined, f: room.opening && room.opening.side === 'b' ? 'black' : undefined, v: CHK.is(room.opening) ? 'chk' : undefined,
          m: room.moves.map(m => [m.from.r, m.from.c, m.to.r, m.to.c, (m.captures || []).map(x => [x.r, x.c])])
        };
        const archive = require('./gamearchive');
        let archived = false;
        try { archived = archive.record(g); if (archived) {room.archiveKey=archive.entryOf(g).key;if(room.quickMeta)room.quickArchiveKey=room.archiveKey;} } catch (e) { console.error('[gamearchive] record:', e.message); }
        const ids = new Set([room.white && room.white.uid, room.black && room.black.uid].filter(Boolean).map(String));
        for (const uid of ids) {
          const u = guests.isGuest(uid) && winner && !['noshow', 'quick_noshow'].includes(room.reason)
            ? guests.record(uid, g, uid === g.wu ? 'white' : 'black') : us[uid];
          if (!u) continue;
          u.arch = u.arch || []; u.arch.unshift(g); if (archived && archive.isMigrated() && u.arch.length > 30) u.arch.length = 30;
        }
        try { if (!g.v) require('./posdb.js').onGame(g); } catch (e) {}
        st.save();
      }
    } catch (e) { console.log('Arxiv xatosi:', e.message); }
    broadcast(room, { type: "roomFinished", roomId: room.id, winner, reason: room.reason, clock: room.clock, text: room.drawText || undefined }); try { require('./gcard.js').touch(room); } catch (e) {} try { require('./grp.js').roomFinished(room); } catch (e) {} try { require('./chatrate.js').finished(room); } catch (e) { console.log('[chatrate]', e.message); } try { afterFinish(room, winner); } catch (e) { console.error("[afterFinish]", e); } try { revealSecrets(room); } catch (e) { console.error("[revealSecrets]", e); }
    if (typeof onFinish === "function") {
      try { onFinish(room); } catch (e) { console.error("[onFinish]", e); }
      setTimeout(function () { try { if (room.eloD) broadcast(room, { type: "roomElo", roomId: room.id, eloD: room.eloD, wu: room.white && room.white.uid, bu: room.black && room.black.uid }); } catch (e) {} }, 400);
    }
  }

  let _idf = null;
  function pickIdf() {
    try {
      if (!_idf) {
        const src = require("fs").readFileSync(require("path").join(__dirname, "idf780.js"), "utf8");
        try { _idf = new Function(src + "\n;return IDF780;")(); }
        catch (e) { _idf = JSON.parse(src.slice(src.indexOf("["), src.lastIndexOf("]") + 1)); }
      }
    } catch (e) { console.error("[idf780]", e.message); _idf = []; }
    return _idf.length ? _idf[Math.floor(Math.random() * _idf.length)] : null;
  }

  function newRoom(roomId, tcKey) {
    const t = tcParse(tcKey) || TCS[DEFAULT_TC];
    const key = tcParse(tcKey) ? tcKey : DEFAULT_TC;
    return {
      id: roomId,
      white: null,
      black: null,
      members: new Set(),
      moves: [],
      turn: "white",
      finished: false,
      winner: null,
      reason: null,
      plies: 0,
      tc: key,
      timeMs: t[0] * 1000,
      incMs: t[1] * 1000,
      clock: { white: t[0] * 1000, black: t[0] * 1000 },
      arena: false,
      berserk: { white: false, black: false },
      opening: null,
      first: "white",
      drawOffer: null,
      offerPly: { white: -1, black: -1 },
      chat: [],
      names: new Map(),
      turnStartedAt: 0,
      lastActive: Date.now()
    };
  }

  // Zal/turnir uchun: xonani oldindan ochib, o'yinchilarni uid bo'yicha o'rindiqqa qo'yadi
  function create(roomId, opts) {
    if (!ROOM_RE.test(String(roomId))) return null;
    let room = rooms.get(roomId);
    if (room) return room;
    room = newRoom(roomId, opts && opts.tc);
    room.arena = !!(opts && opts.arena);
    room.swissBerserk = !!(opts && opts.swissBerserk);
    room.noBerserk = !!(opts && opts.noBerserk);
    room.locked = !!(opts && opts.locked);
    room.masterSimul=!!(opts&&opts.masterSimul);
    room.masterTest=!!(opts&&opts.masterTest);if(room.masterTest)room.unrated=true;
    room.vsBot = !!(opts && opts.vsBot);
    room.voice = !!(opts && opts.voice);   // 🎤 ovozli bellashuv: noto'g'ri yurish aytgan yutqazadi
    room.botCfg = (opts && opts.botCfg) || null;
    room.etude = (opts && opts.etude) || null;   // ♔ etyud: { id, goal: 'win'|'draw', title } — King Kongga qarshi yechish
    room.botStarted = !!room.vsBot;   // bot bilan o'yin birdan boshlanadi
    if (srvBotOn(room)) setTimeout(() => srvBotKick(room), 1500);   // 🦍 King Kong oq bo'lsa — birinchi yurish
    if (room.vsBot && (opts.tc === "∞" || !tcParse(opts.tc))) { room.tc = "∞"; room.timeMs = BOT_INF_MS; room.incMs = 0; room.clock = { white: BOT_INF_MS, black: BOT_INF_MS }; }
    if (opts && opts.bonus && opts.bonus.ms > 0) {
      const bc = opts.bonus.color === "black" ? "black" : "white";
      room.clock[bc] += Number(opts.bonus.ms);
    }
    if(room.masterSimul&&opts.masterHostClock){
      const h=opts.masterHostClock, t=tcParse(h.tc);
      if(t){const col=h.color==='black'?'black':'white';room.clock[col]=t[0]*1000;room.incByColor={white:room.incMs,black:room.incMs};room.incByColor[col]=t[1]*1000;room.masterHostTc=h.tc;room.masterHostColor=col;}
    }
    if (opts && opts.opening && opts.opening.board) {
      room.opening = { id: String(opts.opening.id), board: String(opts.opening.board), side: opts.opening.side === "b" ? "b" : "w" };
      room.turn = room.opening.side === "b" ? "black" : "white";
      room.first = room.turn;
    }
    if (opts && opts.white) room.white = { uid: String(opts.white.uid), name: opts.white.name, clientId: opts.white.clientId || null };
    if (opts && opts.black) room.black = { uid: String(opts.black.uid), name: opts.black.name, clientId: opts.black.clientId || null };
    if (room.masterSimul && room.white && room.black) room.turnStartedAt = Date.now();
    rooms.set(roomId, room);
    return room;
  }

  function forfeit(roomId, winner, reason) {
    const room = rooms.get(roomId);
    if (!room || room.finished) return false;
    finish(room, winner, reason || "forfeit");
    return true;
  }

  function err(c, message) {
    if (c && c.ws) send(c.ws, { type: "error", message });
  }

  // 🦍 King Kong (vaqtli o'yin): yurishni server o'zi hisoblab, darhol qo'yadi — telefon orqali borib-kelish yo'q.
  // Yagona yurish yoki urish zanjiri — o'ylamasdan (avtohod). Server javob bermasa, odamning ilovasi zaxira sifatida yuradi.
  const SBC = { id: "srvbot", ws: null };
  function botSecsFor(room) {
  const cfg = room && room.botCfg, d = cfg ? cfg.secs : 1.2;
  try {
    if (!cfg || !room.tc || room.tc === '∞' || !(room.timeMs > 0)) return d;
    const bc = botColorOf(room); if (!bc) return d;
    const rem = Math.max(0, currentClock(room)[bc] / 1000), inc = (room.incMs || 0) / 1000, base = room.timeMs / 1000;
    let s = Math.max(rem < 4 ? 0.05 : 0.1, Math.min(d, rem / 60 + inc * 0.6, rem / 12));
    if (base <= 30 || rem < 3) s = Math.min(d, 0.05);
    return s;
  } catch (e) { return d; }
}
const srvBotOn = room => !!(room && room.vsBot && room.botCfg && (room.masterTest || ["bot_kingkong", "bot_admiral"].includes(room.botCfg.id)) && room.tc && room.tc !== "∞");
  function kkSteps(b, m) {   // kkrules yurishi → xona qadamlari (har sakrashda urilgan dona)
    const pts = [m.from].concat(m.path && m.path.length ? m.path : [m.to]), out = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], z = pts[i], ar = a >> 3, ac = a & 7, zr = z >> 3, zc = z & 7, dr = Math.sign(zr - ar), dc = Math.sign(zc - ac);
      let cap = [];
      if (m.caps && m.caps.length) for (let r = ar + dr, c = ac + dc; r !== zr; r += dr, c += dc) if (b[r * 8 + c] && !out.some(s => s.captures.some(x => x.r === r && x.c === c))) { cap = [{ r, c }]; break; }
      out.push({ from: { r: ar, c: ac }, to: { r: zr, c: zc }, captures: cap });
    }
    return out;
  }
  function srvBotKick(room) {
    try {
      if (!srvBotOn(room) || !room.botStarted || room.finished || room.masterPaused || !room.white || !room.black || room._sbBusy) return;
      const bc = botColorOf(room); if (!bc || room.turn !== bc) return;
      const vs = require("./vrules.js").stateOf(room); if (!vs || vs.turn !== bc || vs.forced) return;
      const b = []; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const p = vs.b[r][c]; b.push(p === 1 ? 1 : p === 2 ? -1 : p === 3 ? 2 : p === 4 ? -2 : 0); }
      const side = bc === "white" ? 1 : -1, L = require("./kkrules.js").moves(b, side);
      if (!L.length) {if(room.masterTest)finish(room,other(bc),"finish");return;}
      const n0 = room.moves.length, g0 = room.moves; room._sbBusy = 1;
      let done = false;
      const play = (m, why) => {
        if (done) return; done = true; clearTimeout(tm); room._sbBusy = 0;
        if (room.finished || room.masterPaused || room.moves !== g0 || room.moves.length !== n0 || room.turn !== bc) return;
        if(room.masterTest && why==="fallback")room.testFallback=(room.testFallback||0)+1;
        const st = kkSteps(b, m);
        for (let i = 0; i < st.length && !room.finished; i++) applyMove(SBC, room, room.id, bc, { move: st[i], keepTurn: i < st.length - 1 });
      };
      let tm = null;
      if (L.length === 1) return setImmediate(() => play(L[0], "only"));
      const rem = Math.max(0, currentClock(room)[bc] / 1000), inc = (room.incMs || 0) / 1000, base = (room.timeMs || 0) / 1000;
      let secs = Math.max(rem < 4 ? 0.05 : 0.1, Math.min(room.botCfg.secs || 4, rem / 60 + inc * 0.6, rem / 12));
      if (base <= 30 || rem < 3) secs = 0.05;   // juda qisqa o'yin: tayyor bilim (kitob, Colette, xotira, baza) yoki eng qisqa hisob
      const fb = () => play(L[Math.floor(Math.random() * L.length)], "fallback");
      tm = setTimeout(fb, Math.max(600, Math.min(secs * 1000 + 2500, rem * 1000 * 0.3)));

      if (room.botCfg.id === "bot_admiral" && !require("./kestoai.js").miya().on) {   // 🐉 Dragon tayyor bo‘lmasa — o‘z dvigateli
        require("./admiralai.js").move({
          board: b,
          side,
          time: secs
        }, r => {
          if (done) return;

          const m = r && !r.error && L.find(x => {
            if (x.from !== r.from || x.to !== r.to) return false;
            const pts = [x.from].concat(
              x.path && x.path.length ? x.path : [x.to]
            );
            return JSON.stringify(pts) === JSON.stringify(r.path);
          });

          if (m) return play(m, "admiral");

          console.error("[Admiral]", r);
          done = true;
          clearTimeout(tm);
          room._sbBusy = 0;
        });
        return;
      }

      const ask = (k) => require("./kestoai.js").move({ board: b, side, time: secs, maxTime: secs, miya: 1, wait: secs + 1, kk: room.botCfg.id==="bot_kingkong", book: true, tbAlways: true, room: room.masterTest?undefined:room.id, rem: Math.max(0.1, rem), opp: (room[bc === "white" ? "black" : "white"] || {}).name || "", oppElo: (() => { try { const u = require("./store").users()[String((room[bc === "white" ? "black" : "white"] || {}).uid)]; return (u && u.elo) || 0; } catch (e) { return 0; } })(), tcs: base + 40 * inc, tour: /^T.+R\d+B\d+|^A.+G\d+/.test(String(room.id)) || !!room.arena }, r => {
        if (done) return;
        if (r && typeof r.from === "number") { const M = L.filter(x => x.from === r.from && x.to === r.to); return play(M.find(x => r.path && x.path.join() === r.path.join()) || M[0] || L[0], "engine"); }
        if (r && (r.code === 429 || r.code === 503) && k < 6) return setTimeout(() => ask(k + 1), 120);
        fb();
      });
      ask(0);
    } catch (e) { room._sbBusy = 0; console.log("[srvbot]", e.message); }
  }

  // ---- Durang qoidalari: server doskani yuritib boradi ----
  // Hamma o'yin turi (do'stona, reytingli, turnir, arena, bot) shu yerdan o'tadi.
  function drawStartBoard(room) {
    const b = Array.from({ length: 8 }, () => Array(8).fill(null));
    const o = room.opening && room.opening.board;
    if (o) {
      let k = 0;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        if ((r + c) % 2 !== 1) continue;
        const ch = o.charAt(k++);
        b[r][c] = (ch === "w" || ch === "b" || ch === "W" || ch === "B") ? ch : null;
      }
      return b;
    }
    for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) b[r][c] = "b";
    for (let r = 5; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) b[r][c] = "w";
    return b;
  }

  // Har bir qadam (zanjirli urishning har bir bosqichi ham) shu yerga keladi.
  // To'liq yurish tugagandagina qoidalar tekshiriladi va natija qaytariladi.
  function drawTrack(room, col, m) {
    try {
      const mv = m.move;
      if (!mv || !mv.from || !mv.to) return null;
      let dr = room.dr;
      if (!dr) {
        if (room.moves.length > 1) return null; // kuzatuv boshlanmagan (o'yin o'rtasida server yangilangan)
        const b0 = drawStartBoard(room);
        dr = room.dr = { b: b0, pre: null, from: null, cap: false, st: DRAW.createDrawState(b0, room.first || "white", CHK.is(room.opening)) };
      }
      if (!dr.pre) { dr.pre = dr.b; dr.from = [mv.from.r, mv.from.c]; dr.cap = false; }
      const nb = dr.b.map(r => r.slice());
      let p = nb[mv.from.r][mv.from.c];
      nb[mv.from.r][mv.from.c] = null;
      for (const x of mv.captures || []) nb[x.r][x.c] = null;
      if (p === "w" && mv.to.r === 0) p = "W";
      if (p === "b" && mv.to.r === 7) p = "B";
      nb[mv.to.r][mv.to.c] = p;
      dr.b = nb;
      if ((mv.captures || []).length) dr.cap = true;
      if (m.keepTurn) return null; // zanjir davom etyapti
      const res = DRAW.updateDraw(dr.st, dr.pre, { from: dr.from, to: [mv.to.r, mv.to.c], captures: dr.cap ? [1] : [] }, col, dr.b);
      dr.pre = null;
      return res;
    } catch (e) {
      console.error("[draw]", e && e.message);
      return null;
    }
  }

  // yurishni qo'llash (odam yoki bot nomidan)
  function applyMove(c, room, roomId, col, m) {
      if (!col) return err(c, "Siz tomoshabinsiz"), true;
      if (room.finished) return err(c, "O‘yin tugagan"), true;
      if(room.masterPaused)return err(c,'Master-klass pauzada'),true;
      if (!room.white || !room.black) return err(c, "Raqib hali qo‘shilmagan"), true;
      if (col !== room.turn) { if (c && c.ws) send(c.ws, { type: "error", roomId, message: "Hozir navbat sizniki emas", resync: 1 }); return true; }   // ilova navbatni noto‘g‘ri ko‘rsa — doskani qayta oladi
      if (room.moves.length >= MAX_MOVES) return err(c, "Yurishlar limiti"), true;
      // 🛡 qadam qoida bo'yicha tekshiriladi (qoidaga zid yoki takroriy qadam — rad etiladi, ilova doskani serverdan qayta oladi)
      const rules = require("./vrules.js"), _vr = rules.check(room, col, m);
      if (_vr.skip && isGuestGame(room)) return err(c, "Doska holati tasdiqlanmadi"), true;
      if (_vr.error) { if (c && c.ws) send(c.ws, { type: "error", message: _vr.error, resync: 1 }); return true; }
      if (_vr.ok) m.keepTurn = _vr.keep;
      const now = Date.now();
      if (firstDeadline(room) && now >= firstDeadline(room)) { finish(room, other(room.turn), "quick_noshow"); return true; }
      const wasRunning = clockRunning(room);
      if (wasRunning) {
        // ⏱ kechikish kompensatsiyasi: o'yinchining tarmoq kechikishi soatidan yechilmaydi (eng ko'pi 700 ms)
        const lag = Math.min(700, Math.max(0, Number(c && c.lagMs) || 0));
        if (!kkFrozen(room, col)) room.clock[col] -= Math.max(0, (now - room.turnStartedAt) - lag);
        if (room.clock[col] <= 0) {
          room.clock[col] = 0;
          finish(room, other(col), "timeout");
          return true;
        }
      }
      if (wasRunning && !m.keepTurn && !room.berserk[col] && !kkFrozen(room, col)) room.clock[col] += room.incByColor ? room.incByColor[col] : room.incMs; // inkrement (berserkda yo'q)
      room.moves.push(m.move);
      if (!room.firstMoved) room.firstMoved = {white:false,black:false};
      room.firstMoved[col] = true;
      require("./vrules.js").commit(room, _vr);
      if (room.drawOffer) {
        room.drawOffer = null; // yurish bilan taklif rad etiladi
        broadcast(room, { type: "roomDraw", roomId, offer: null });
      }
      if (!m.keepTurn) {
        room.turn = other(room.turn); // ketma-ket olishda keepTurn:true yuboring
        room.plies++; room.waitSince = Date.now();
        if (room.quickFirst) room.quickDeadline = room.plies < 2 ? now + 15000 : 0;
        if (room.arena) room.arenaFirstDeadline = room.plies < 2 ? Date.now() + ARENA_FIRST_MS : 0;
      }
      room.turnStartedAt = now;
      const dres = drawTrack(room, col, m);
      // 🦍 King Kong: o'z yurishidan keyin raqib o'ylayotganda ham o'ylaydi (ponder)
      if (!m.keepTurn && room.vsBot && room.botCfg && room.botCfg.ponder && room.timeMs > 0 && room.timeMs <= 60000 && !(room.incMs > 0) && col === botColorOf(room) && room.dr && room.dr.b && !room.finished) {
        try { const b64 = []; for (let r = 0; r < 8; r++) for (let c2 = 0; c2 < 8; c2++) { const p = room.dr.b[r][c2]; b64.push(p === 'w' ? 1 : p === 'W' ? 2 : p === 'b' ? -1 : p === 'B' ? -2 : 0); } require('./kestoai.js').ponder(b64, col === 'white' ? -1 : 1, room.botCfg.secs, room.id); } catch (e) { console.log('[ponder]', e.message); }
      }
      broadcast(room, {
        type: "roomMove", roomId, move: m.move, turn: room.turn, color: col,
        seq: room.moves.length, position: roomPosition(room),
        firstDeadline: firstDeadline(room), arenaFirstDeadline: room.arena ? room.arenaFirstDeadline || 0 : fmDeadline(room, Date.now()), srvNow: Date.now(),
        clock: currentClock(room), clockRunning: clockRunning(room),
        kingOnly: room.dr && room.dr.st ? room.dr.st.kingOnly : null,
        drawInfo: dres ? (dres.info || null) : undefined,
        canDraw: DRAW.canOfferDraw(room.dr && room.dr.st)
      });
      if (!m.keepTurn) barKick(room);
      const endWinner = !m.keepTurn && !room.relay && _vr.ok && rules.winnerOf(_vr.st);   // yurish qolmadi — natijani server o'zi aniqlaydi
      if (endWinner) finish(room, endWinner, "finish");
      else if (dres && dres.draw && !room.relay) {
        room.drawText = dres.reason;
        finish(room, "draw", "rule");
      }
      if (!m.keepTurn && !room.masterTest && !room.relay) { try { require('./gcard.js').touch(room); } catch (e) {} }
      if (!m.keepTurn && room.etude && !room.finished) { try { const v = require('./etudes.js').check(room); if (v) finish(room, v.winner, v.reason); } catch (e) { console.log('etude check:', e.message); } }
      if (!m.keepTurn && !room.finished && srvBotOn(room)) setImmediate(() => srvBotKick(room));
      return true;
  }

  let liveSnapshot = null, liveSnapshotAt = 0;
  function handle(c, m) {
    if (!m || typeof m.type !== "string" || !m.type.startsWith("room")) return false;
    if (m.type === "roomLive") {
      const now = Date.now();
      if (liveSnapshot && now - liveSnapshotAt < 750) { send(c.ws, liveSnapshot); return true; }
      const list = [];
      for (const r of rooms.values()) {
        if (!r.white || !r.black || r.finished || r.masterTest || (r.relay && r.relay.priv)) continue;
        if (r.vsBot && !r.botStarted) continue;   // boshlanmagan bot xonasi jonli stollarda ko‘rinmaydi
        if (!r.relay && ![...r.members].some(id => { const cl = clients.get(id); return cl && colorOf(r, cl); })) continue;
        list.push({
          id: r.id, vsBot: !!r.vsBot, white: r.white.name, black: r.black.name, tc: r.tc, wElo: r.relay ? r.relay.we : _liveElo(r.white), bElo: r.relay ? r.relay.be : _liveElo(r.black), relay: r.relay ? 1 : undefined,
          moves: (r.moves || []).length, bd: _bd64(r),
          spectators: [...r.members].filter(id => isSpectator(r, clients.get(id))).length
        });
      }
      list.sort((a, b) => b.spectators - a.spectators || b.moves - a.moves);
      // Separate mini-game list keeps existing draughts spectators and next-game navigation compatible.
      const ugList = [];
      for (const r of require('./ugroom.js').rooms.values()) {
        if (r.status !== 'play' || !r.S || r.S.over || !r.p || r.p.length !== 2 || !r.p.some(p => p.ws)) continue;
        const w = r.p.find(p => p.side === 1), b = r.p.find(p => p.side === 2);
        if (!w || !b) continue;
        ugList.push({ id: 'mx:ug:' + r.code, g: 'ug', white: w.name, black: b.name, tc: r.tcK || '∞',
          moves: r.S.ply || 0, bd: r.S.b.join(''), spectators: r.watch ? r.watch.size : 0 });
      }
      ugList.sort((a,b) => b.spectators-a.spectators || b.moves-a.moves);
      liveSnapshot = { type: "roomLive", list: list.slice(0, 30), ugList: ugList.slice(0, 10) };
      liveSnapshotAt = now;
      try { liveSnapshot.intlList = require('./intlroom.js').home(); } catch (e) { liveSnapshot.intlList = []; }   // 100 katakli
      send(c.ws, liveSnapshot);
      return true;
    }
    if (m.type === "roomPeek") { /*TVPEEK*/
      const ids = Array.isArray(m.ids) ? m.ids.slice(0, 40) : [];
      const games = [];
      for (const id of ids) {
        const r = rooms.get(String(id));
        if (!r) { try { const bb = require('./arenabb.js').live(String(id)); if (bb) games.push({ id: bb.roomId, moves: bb.moves, turn: bb.turn, finished: !!bb.over, winner: bb.winner || null, clock: bb.clock, running: !bb.over, bb: 1 }); } catch (e) {} continue; }   // 🤖 arenadagi bot va bot o'yini
        if(r.masterTest&& !require("./economy").isAdmin(String((c.roomUser||{}).id||(c.lb||{}).uid||"")))continue;
        games.push({
          id: r.id, moves: r.moves || [], turn: r.turn, finished: !!r.finished, winner: r.winner || null,
          clock: currentClock(r), running: clockRunning(r),
          opening: r.opening && r.opening.board ? { id: r.opening.id, board: r.opening.board } : null,
          wElo: (_pi(r.white) || {}).elo || 0, bElo: (_pi(r.black) || {}).elo || 0,
          spectators: [...r.members].filter(x => isSpectator(r, clients.get(x))).length
        });
      }
      send(c.ws, { type: "roomPeek", games });
      return true;
    }

    const roomId = String(m.roomId || "");
    if (!ROOM_RE.test(roomId)) {
      err(c, "Xona raqami noto‘g‘ri");
      return true;
    }

    if (m.type === "roomJoin") {
      let user;
      if (m.initData) {
        const guest = guests.verify(m.initData);
        user = guest ? { id: guest.id, name: guest.first_name } : verifyInitData(String(m.initData));
        if (!user) {
          err(c, "Telegram tasdiqlash xatosi");
          return true;
        }
      } else if (process.env.REQUIRE_TG === "1") {
        err(c, "Faqat Telegram ichidan kirish mumkin");
        return true;
      } else {
        const nm = String(m.name || "Mehmon").trim().slice(0, 20) || "Mehmon";
        // Telegramsiz: brauzer oynasi o'z guestId'si bilan taniladi, qayta ulansa joyi saqlanadi
        const gid = /^[A-Za-z0-9]{8,32}$/.test(String(m.guestId || "")) ? "g_" + m.guestId : c.id;
        user = { id: gid, name: nm };
      }

      let room = rooms.get(roomId);
      if (!room && /^L[0-9a-f]{10}$/.test(roomId)) {
        const ready = restore();
        room = rooms.get(roomId);
        if (!room) {
          send(c.ws, { type: "error", roomId, code: ready ? "matchGone" : "matchLoading",
            message: ready ? "Bu jonli o‘yin endi ochiq emas. Guruhdagi natijadan «O‘yinni qayta ko‘rish»ni bosing." : "O‘yin doskasi yuklanmoqda…" });
          return true;
        }
      }
      if (/^A[0-9a-f]{6}G\d+$/.test(roomId) && (!room || !room.arena)) {
        // Arena IDs belong to the pairing service. A stale link must never claim a casual seat.
        const ready = restore();
        room = rooms.get(roomId);
        if (!room || !room.arena) {
          send(c.ws, { type: "error", roomId, code: ready ? "arenaGone" : "arenaLoading",
            message: ready ? "Bu turnir doskasi yopilgan." : "Turnir doskasi yuklanmoqda…" });
          return true;
        }
      }
      if (require('./chatrate').isChat(roomId) && (!room || (!room.finished && !(room.white && room.black))) && !require('./telegraminlinegames').allowed('mini')) { err(c,require('./telegraminlinegames').MESSAGE); return true; }
      if (room && room.relay && room.relay.priv && !require("./economy").isAdmin(user.id)) { err(c, "Bu efir hozircha yopiq"); return true; }
      if (!room && /^ld_[A-Za-z0-9]{8}$/.test(roomId)) { err(c, "Bu efir tugagan. O‘yinni arxivdan ko‘ring."); return true; }
      if(room&&room.masterTest&&!require("./economy").isAdmin(user.id)){err(c,"Yopiq admin sinovi");return true;}
      if(!room&&/^Sm[0-9a-f]{16}G\d+$/.test(roomId)){err(c,!require('./store').isReady()?"Baza yuklanmoqda. Qayta urinib ko‘ring.":"Master-klass doskasi topilmadi");return true;}
      if (m.assigned === true && (!room || ![room.white, room.black].some(s => s && String(s.uid) === String(user.id)))) {
        send(c.ws, {type:"error",roomId,code:"matchSeat",message:"Bu sizga tayinlangan doska emas. Zalga qaytib qayta urinib ko‘ring."});
        return true;
      }
      let previousColor = null;
      let previous=null;
      if(m.switchFrom){
        const from=String(m.switchFrom);
        const same=/^Sm[0-9a-f]{16}G\d+$/.test(from)&&/^Sm[0-9a-f]{16}G\d+$/.test(roomId)&&from.replace(/G\d+$/,"")===roomId.replace(/G\d+$/,"")&&from!==roomId;
        if(!same||!room||!room.masterSimul||!c.roomUser||String(c.roomUser.id)!==String(user.id)){err(c,"Doska almashtirish mumkin emas");return true;}
        const old=rooms.get(from);
        if(old&&old.masterSimul&&old.members.has(c.id)){
          previous = old; previousColor = colorOf(old, c); old.members.delete(c.id);old.names.delete(c.id);if(c.roomIds)c.roomIds.delete(from);
          for(const col of ["white","black"])if(old[col]&&old[col].clientId===c.id){old[col].clientId=null;old[col].offSince=Date.now();}
        }else if(!room.members.has(c.id)){err(c,"Avvalgi doska ulanishi topilmadi");return true;}
      }
      if (!room) {
        room = newRoom(roomId, DEFAULT_TC); room.casual = true; if (!rRestored) room._tmp = true; /*RTMP*/
        rooms.set(roomId, room);
      }

      c.hidden = true; // lobbidagi o'yinchilar ro'yxatida ko'rinmasin
      c.roomIds = c.roomIds || new Set();
      c.roomIds.add(roomId);
      room.members.add(c.id);
      room.names.set(c.id, user.name);
      room.lastActive = Date.now();

      const seat = { uid: user.id, name: user.name, clientId: c.id };
      c.roomUser = { id: user.id, name: user.name };
      const _pb = !room.vsBot && require("./mod.js").playText(user.id);   // ⛔ o'yin taqiqi — faqat tomoshabin
      if (room.white && String(room.white.uid) === String(user.id)) room.white = Object.assign({}, room.white, seat, {uid:String(user.id),name:String(user.name || "").trim() || seatName(room.white),offSince:0});
      else if (room.black && String(room.black.uid) === String(user.id)) room.black = Object.assign({}, room.black, seat, {uid:String(user.id),name:String(user.name || "").trim() || seatName(room.black),offSince:0});
      else if (room.watchers && room.watchers.includes(String(user.id))) { /* doskani ochgan admin — sharhlovchi, joy olmaydi */ }
      else if (_pb) { if (!room.finished && !(room.white && room.black)) err(c, _pb); }
      else if (guests.isGuest(user.id) && (room.inline || room.arena || room.locked || room.masterSimul || room.stake)) { /* spectator */ }
      else if (room.inline) {
        const own = room.white || room.black;
        if (own && !(room.white && room.black) && !room.finished && own.uid !== user.id) {
          if (room.white) room.black = seat; else room.white = seat;
        }
      }   // guruhdagi doska: chaqiruvchi o'z joyida, qolganlar "Qo'shilish" tugmasini bosguncha tomoshabin
      else if (!room.white) room.white = seat;
      else if (!room.black) room.black = seat;

      if (room.quickViewers instanceof Set && !room.finished && room.white && room.black &&
          String(user.id) !== String(room.white.uid) && String(user.id) !== String(room.black.uid) && room.quickViewers.size < 100000) room.quickViewers.add(String(user.id));
      // The joining device needs the board. Other devices only need the spectator list if seats are unchanged.
      const color = colorOf(room, c);
      send(c.ws, snapshot(room, color, c));
      setImmediate(() => {
        if (rooms.get(roomId) === room) {
          if (color) pushState(room, c.id);
          else { pushSpectators(room, c.id); barKick(room); }
        }
        if (previous && rooms.get(previous.id) === previous) {
          if (previousColor) pushState(previous);
          else pushSpectators(previous);
        }
      });
      return true;
    }

    const room = rooms.get(roomId);
    if (!room) {
      err(c, "Xona topilmadi");
      return true;
    }
    // 💓 yengil tiriklik so'rovi: ilova o'z holatini (yurishlar soni, navbat) server bilan solishtiradi
    if (m.type === "roomPing") {
      send(c.ws, { type: "roomPong", roomId, ply: room.moves.length, turn: room.turn, finished: !!room.finished });
      return true;
    }
    room.lastActive = Date.now();
    const col = colorOf(room, c);
    if(room.masterPaused&&['roomMove','roomBotMove','roomBotStart','roomFinish','roomResign','roomDrawOffer','roomDrawAccept','roomBerserk','roomClaim'].includes(m.type))return err(c,'Master-klass pauzada'),true;

    if (m.type === "roomSit") {   // guruh doskasi: tomoshabin raqib bo'lib o'tiradi
      const u = c.roomUser;
      if (require('./chatrate').isChat(roomId) && !require('./telegraminlinegames').allowed('mini')) return err(c,require('./telegraminlinegames').MESSAGE),true;
      if (!room.inline || room.finished || !u || guests.isGuest(u.id) || (!!room.white === !!room.black)) return true;
      const own = room.white || room.black; if (own.uid === u.id) return true;
      { const _pb = require("./mod.js").playText(u.id); if (_pb) return err(c, _pb), true; }
      const s = { uid: u.id, name: u.name, clientId: c.id };
      if (room.white) room.black = s; else room.white = s;
      pushState(room);
      return true;
    }
    if (m.type === "roomNote" || m.type === "roomNoteSave" || m.type === "roomNoteAnn") {   // sharh: faqat admin va faqat o'zi o'ynamayotgan o'yinda
      if (!room.members.has(c.id) || !c.roomUser || !require("./mod.js").isAdmin(String(c.roomUser.id || "")) || !isSpectator(room, c)) return true;
      const N = require("./roomnote.js");
      const toViewers = data => {
        for (const id of room.members) {
          const cl = clients.get(id);
          if (cl && maySee(room, cl)) send(cl.ws, data);
        }
      };
      if (m.type === "roomNoteAnn") {   // umumiy chatga e'lon
        const who = s => String((s && s.name) || "?").slice(0, 24);
        const ok = !!(room.white && room.black) && require("./pchat.js").announce("sharh:" + roomId,
          c.roomUser.name + " sharhlayapti: " + who(room.white) + " va " + who(room.black),
          (process.env.TG_APP_LINK || "https://t.me/DraughtsPRObot/play") + "?startapp=" + encodeURIComponent(roomId));
        send(c.ws, { type: "roomNoteAnn", roomId, ok });
        return true;
      }
      if (m.type === "roomNoteSave") {
        if (N.save(room, m)) toViewers({ type: "roomNoteSaved", roomId, saved: N.saved(room) });
        return true;
      }
      if (!N.set(room, m, c.roomUser.name, c.id)) { send(c.ws, snapshot(room, col, c)); return true; }   // yurish o'tib ketgan — yangi holat
      toViewers({ type: "roomNote", roomId, note: N.current(room) });
      return true;
    }
    if (m.type === "roomDg" || m.type === "roomDgSet") {   // sharhlovchi doskasidagi pozitsiya bahosi: faqat admin so'raydi, natija tomoshabinlarga ham ketadi
      if (!room.members.has(c.id) || !c.roomUser || !require("./mod.js").isAdmin(String(c.roomUser.id || "")) || !isSpectator(room, c)) return true;
      const d = dgState(room);
      if (m.type === "roomDgSet") {
        if (typeof m.pub === "boolean") d.pub = m.pub;
        if (typeof m.arr === "boolean") d.arr = m.arr;
        dgSend(room); return true;
      }
      if (m.off) { d.seq++; d.cur = null; dgSend(room); return true; }
      if (room.masterSimul && !room.finished) return true;
      const N = require("./roomnote.js"), ok = p => { const q = N.cleanPos(p); if (!q || !q.t) return null; let w = 0, b = 0; q.b.forEach((r, i) => r.forEach((v, j) => { if (!v) return; if ((i + j) % 2 === 0) w = 99; if (v % 2) w++; else b++; })); return w <= 12 && b <= 12 ? q : null; };
      const pos = ok(m.pos), prev = m.prev ? ok(m.prev) : null, mv = m.mv || {}, sq = v => Number.isInteger(v) && v >= 0 && v < 64;
      if (!pos) return true;
      const seq = ++d.seq, key = dgKey(pos.b, pos.t), moves = room.moves, stale = () => d.seq !== seq || room.moves !== moves || !room.members.has(c.id);
      evAt(room, pos.b, pos.t, z => {
        if (stale()) return;
        if (!z || z.busy) return send(c.ws, { type: "roomDg", roomId, busy: 1, key });
        const cur = { key, ev: z.ev, tb: z.tb || 0, end: z.end || 0, best: z.best, mv: prev && sq(mv.f) && sq(mv.t) ? { f: mv.f, t: mv.t, c: mv.c ? 1 : 0 } : null };
        const put = () => { d.cur = cur; d.moves = moves; d.by = c.id; dgSend(room); };
        put();
        if (cur.mv) evAt(room, prev.b, prev.t, a => {   // oldingi o'rin bahosi — oxirgi yurish belgisi uchun
          if (stale()) return;
          if (!a || a.busy) return send(c.ws, { type: "roomDg", roomId, busy: 1, key });
          const s1 = prev.t, same = !!(a.best && a.best.from === mv.f && a.best.path[a.best.path.length - 1] === mv.t);
          cur.loss = same ? 0 : a.ev == null || z.ev == null ? null : Math.max(0, s1 * (a.ev - z.ev)); put();
        });
      });
      return true;
    }
    if (m.type === "roomEval") {   // 🐉 Dragon bilan kuzatish — faqat tomoshabinga: hozirgi o'rindagi kuchli yurish (strelka) va oxirgi yurish bahosi
      const u = c.roomUser;
      if (!room.members.has(c.id)) return true;
      if(room.masterSimul&&!room.finished){send(c.ws,{type:"roomEval",roomId,off:1});return true;}
      if (!MT.open(room) && (col || (u && ((room.white && room.white.uid === u.id) || (room.black && room.black.uid === u.id))))) return true;   // o'yinchi (boshqa qurilmadan kirsa ham) — yo'q
      if (!u || !require("./dgwatch.js").allowed(u.id)) { send(c.ws, { type: "roomEval", roomId, off: 1 }); return true; }   // admin bu odamga (yoki hammaga) o'chirgan
      const P = evLine(room);
      if (!P) { send(c.ws, { type: "roomEval", roomId, err: 1 }); return true; }
      const N = P.length - 1, n = room.moves.length, fin = !!room.finished;
      evPos(room, N, z => {
        if (!z || z.busy) return send(c.ws, { type: "roomEval", roomId, k: N, n, busy: 1 });
        const base = { type: "roomEval", roomId, k: N, n, fin, ev: z.ev, tb: z.tb || 0, end: z.end || 0, best: z.best, turn: P[N].turn };
        if (N < 1) return send(c.ws, base);
        evPos(room, N - 1, a => {   // oxirgi yurish: oldingi o'rindagi baho bilan solishtiriladi (odatda keshda tayyor)
          const mv = P[N].mv || {}, ok = a && !a.busy;
          send(c.ws, Object.assign(base, { prev: ok ? a.ev : null, pbest: ok ? a.best : null, mv: { from: mv.from, to: mv.to, col: mv.col, caps: mv.caps || 0 } }));
        });
      });
      return true;
    }
    if (m.type === "roomMove") {
      if (m.expectedPly !== undefined && (!Number.isInteger(m.expectedPly) || m.expectedPly !== room.moves.length)) { if(c&&c.ws)send(c.ws,{type:'error',roomId,message:'Doska holati yangilandi',resync:1}); return true; }
      if (room.vsBot && !room.botStarted) return err(c, "Avval ‘Boshlash’ tugmasini bosing"), true;
      { const _b = room.moves.length; const _r = applyMove(c, room, roomId, col, m); if (col && room.moves.length > _b) { room.mvCount = room.mvCount || {}; room.mvCount[col] = (room.mvCount[col] || 0) + 1; } return _r; }
    }

    if (m.type === "roomBotMove") {
      if(room.masterTest)return true;
      if (!room.vsBot || !col || !room.botStarted) return true;
      const bc = botColorOf(room);
      if (!bc || col === bc) return true;   // faqat odam bot nomidan yubora oladi
      if (m.src) try { require("./memguard.js").botSrc(m.src, room.botCfg && room.botCfg.id); } catch (e) {}
      const BP = require("./botproof.js"), V = require("./vrules.js"), side = bc === "white" ? 1 : -1;
      try { const s0 = V.stateOf(room); if (s0 && !s0.forced && s0.turn === bc) { const b0 = BP.flat(s0.b); room._bp = BP.proven((c.roomUser || {}).id, b0, side, m.move) ? null : b0; } } catch (e) { room._bp = null; }
      const r0 = applyMove(c, room, roomId, bc, m);
      try { if (room._bp && room.turn !== bc) { const s1 = V.stateOf(room); if (s1) { (room.botOdd = room.botOdd || []).push([room._bp, BP.flat(s1.b), side, room.tc !== '∞' && room.clock[bc] < 4000]); if (room.botOdd.length > 40) room.botOdd.shift(); } room._bp = null; } } catch (e) { room._bp = null; }
      return r0;
    }

    if (m.type === "roomBotStart") {
      if (!room.vsBot || room.botStarted || room.finished || !isOwner(room, col)) return true;
      room.botStarted = true;
      room.lastActive = Date.now();
      pushState(room);
      return true;
    }

    if (m.type === "roomSetColor") {
      if (!room.vsBot) return true;
      if (!isOwner(room, col)) return err(c, "Rangni faqat o‘yinchi tanlaydi"), true;
      if (room.botStarted || room.moves.length > 0 || room.finished) return err(c, "O‘yin boshlangan, rangni o‘zgartirib bo‘lmaydi"), true;
      const want = m.color === "white" || m.color === "black" ? m.color : (Math.random() < 0.5 ? "white" : "black");
      if (want !== col) { const t = room.white; room.white = room.black; room.black = t; }
      pushState(room);
      return true;
    }

    if (m.type === "roomAbort") {
      if (!col) return err(c, "Siz tomoshabinsiz"), true;
      if (room.finished) return true;
      if ((room.plies || 0) >= 2) return err(c, "Ikki tomon ham yurgandan keyin chiqib bo‘lmaydi"), true;   // ikki tomon ham birinchi yurishni qilmaguncha bekor qilish mumkin
      if (MT.isMatch(room) && (room.played || 0) > 0) finish(room, other(col), "resign");   // match o'rtasida chiqib ketish — shu o'yin raqibga
      else finish(room, "draw", "abort");   // rc-menu-v1
      return true;
    }

    if (m.type === "roomVoiceFail") {   // ovozli bellashuvda noto'g'ri yurish aytildi — o'sha o'yinchi yutqazadi
      if (!col) return err(c, "Siz tomoshabinsiz"), true;
      if (!room.voice || room.finished || !room.white || !room.black) return true;
      room.voiceSaid = String(m.said || "").slice(0, 60);
      finish(room, other(col), "voice");
      return true;
    }
    if (m.type === "roomFinish" || m.type === "roomResign") {
      if (!col) return err(c, "Siz tomoshabinsiz"), true;
      if (m.type === "roomFinish" && isGuestGame(room)) return true;
      let winner = other(col);
      if (m.type === "roomFinish") {   // ilova «o'yin tugadi» desa — natija doskadan tekshiriladi, o'ziga g'alaba yoza olmaydi
        if (room.finished) return true;
        const V = require("./vrules.js"), w = V.winnerOf(V.stateOf(room));
        if (w) winner = w;
        else if (m.winner !== winner) { send(c.ws, { type: "error", roomId, message: "O‘yin hali tugamagan", resync: 1 }); return true; }
      }
      finish(room, winner, m.type === "roomResign" ? "resign" : "finish");
      return true;
    }

    if (m.type === "roomBerserk") {
      if (!col) return err(c, "Siz tomoshabinsiz"), true;
      if (!room.arena && !room.swissBerserk) return err(c, "Berserk bu o‘yinda mavjud emas"), true;
      if (room.noBerserk) return err(c, "Bu turnirda berserk o‘chirilgan"), true;
      if (room.finished || !room.white || !room.black) return true;
      if (room.berserk[col]) return true;
      if (!berserkAllowed(room, col)) return err(c, "Berserk faqat birinchi yurishdan oldin mumkin"), true;
      room.berserk[col] = true;
      room.clock[col] = Math.floor(room.timeMs / 2);
      broadcast(room, { type: "roomBerserk", roomId, color: col, clock: currentClock(room) });
      return true;
    }

    if (m.type === "roomSetTime") {
      if (room.arena || room.locked) return err(c, "Bu o‘yinda vaqtni o‘zgartirib bo‘lmaydi"), true;
      if (room.cfgLock) return err(c, "Sozlamalarni admin belgilagan"), true;
      if (!isOwner(room, col)) return err(c, "Vaqtni faqat xona egasi tanlaydi"), true;
      if (room.moves.length > 0 || room.finished || room.botStarted) return err(c, "O‘yin boshlangan, vaqtni o‘zgartirib bo‘lmaydi"), true;
      const t = room.vsBot && m.tc === "∞" ? [BOT_INF_MS / 1000, 0] : tcParse(m.tc);
      if (!t) return err(c, "Noma’lum vaqt rejimi"), true;
      room.tc = m.tc;
      room.timeMs = t[0] * 1000;
      room.incMs = t[1] * 1000;
      room.clock = { white: room.timeMs, black: room.timeMs };
      pushState(room);
      return true;
    }

    if (m.type === "roomSetPos") {
      if (room.arena || room.locked) return err(c, "Bu o‘yinda pozitsiyani o‘zgartirib bo‘lmaydi"), true;
      if (room.cfgLock) return err(c, "Sozlamalarni admin belgilagan"), true;
      if (!isOwner(room, col)) return err(c, "Pozitsiyani faqat xona egasi tanlaydi"), true;
      if (room.moves.length > 0 || room.finished || room.botStarted) return err(c, "O‘yin boshlangan, pozitsiyani o‘zgartirib bo‘lmaydi"), true;
      if (m.pos === "chk" && CHK.ON()) {
        if (room.vsBot) return err(c, "Botlar Checkers o‘ynamaydi"), true;
        room.opening = Object.assign({}, CHK.START);
      } else if (m.pos === "idf") {
        const o = pickIdf();
        if (!o || !o.board) return err(c, "IDF pozitsiyalari topilmadi"), true;
        room.opening = { id: String(o.id), board: String(o.board), side: o.side === "b" ? "b" : "w" };
      } else {
        room.opening = null;
      }
      room._vs = null;   // vrules.js keshi eski pozitsiyani ushlab qolmasin (yurishlar massivi o'zgarmagan)
      room.turn = room.opening && room.opening.side === "b" ? "black" : "white";
      room.first = room.turn;
      pushState(room);
      return true;
    }

    if (m.type === "roomSetGames") {
      if (!room.casual || room.arena || room.locked) return err(c, "Bu o‘yinda o‘yinlar sonini o‘zgartirib bo‘lmaydi"), true;
      if (room.cfgLock) return err(c, "Sozlamalarni admin belgilagan"), true;
      if (col !== "white") return err(c, "O‘yinlar sonini faqat xona egasi (oq) tanlaydi"), true;
      if (room.moves.length > 0 || room.finished || (room.played || 0) > 0) return err(c, "O‘yin boshlangan, o‘zgartirib bo‘lmaydi"), true;
      const n = Number(m.games);
      if (!MT.okGames(n)) return err(c, "Noto‘g‘ri son"), true;
      MT.reset(room); room.gamesTotal = n;
      pushState(room);
      return true;
    }

    if (m.type === "roomWatch") {   // doskani ochgan admin joyini bo'shatadi va sharhlovchi bo'ladi; tanlagan vaqt/pozitsiya/match qoladi
      const u = c.roomUser;
      if (!col || !u || !room.casual || !require("./mod.js").isAdmin(String(u.id || ""))) return true;
      if (room.white && room.black || room.moves.length || room.finished || room.vsBot) return err(c, "O‘yin boshlangan, joyni bo‘shatib bo‘lmaydi"), true;
      room[col] = null; room.watchers = [String(u.id)]; room.cfgLock = true;
      pushState(room);
      return true;
    }

    if (m.type === "roomMatchPause") {   // sharhlovchi admin: o'yinlar orasidagi tanaffusni ushlab turish / keyingi o'yinni boshlash
      if (!room.members.has(c.id) || !c.roomUser || !require("./mod.js").isAdmin(String(c.roomUser.id || "")) || !isSpectator(room, c) || !MT.pending(room)) return true;
      if (m.on) { if (room.nextTimer) { clearTimeout(room.nextTimer); room.nextTimer = null; } room.matchPaused = true; room.pauseSeen = Date.now(); pushState(room); }
      else startNextGame(room, true, false);
      return true;
    }

    if (m.type === "roomRematch") {
      if (!col) return err(c, "Siz tomoshabinsiz"), true;
      if ((!room.casual && !room.vsBot && !rmOk(room)) || room.arena || room.locked || !room.finished || room.nextTimer) return true;
      if (MT.isMatch(room) && !MT.over(room)) return true;
      if (!room.white || !room.black) return err(c, "Raqib yo‘q"), true;
      if (room.vsBot) { startNextGame(room, true, true); return true; }   // bot darhol rozi, ranglar almashadi
      if (room.rematch && room.rematch !== col) {
        if (!room.casual && typeof global.__lbRematch === 'function') { room.rematch = 'done'; pushState(room); global.__lbRematch(room); return true; }   // zal o'yini: yangi xona (ranglar almashadi)
        startNextGame(room, true, true); return true;
      }
      room.rematch = col;
      pushState(room);
      return true;
    }

    if (m.type === "roomRematchNo") {
      if (!col) return true;
      room.rematch = null;
      pushState(room);
      return true;
    }

    if (m.type === "roomDrawOffer") {
      if (!col) return err(c, "Siz tomoshabinsiz"), true;
      if (room.finished || !room.white || !room.black) return true;
      if (room.moves.length < 2) return err(c, "Avval kamida bittadan yurish qiling"), true;
      if (!DRAW.canOfferDraw(room.dr && room.dr.st)) return err(c, "Durang taklif qilish uchun har tomondan kamida 10 yurish bo‘lishi kerak (qoida 9.2)"), true;
      if (room.drawOffer) return true;
      if (room.offerPly[col] >= room.plies) return err(c, "Durang taklifini keyingi yurishdan so‘ng qayta yuboring"), true;
      room.drawOffer = col;
      room.offerPly[col] = room.plies;
      broadcast(room, { type: "roomDraw", roomId, offer: col });
      if (room.vsBot) {
        setTimeout(() => {
          if (room.drawOffer === col && !room.finished) {
            room.drawOffer = null;
            const bc = botColorOf(room);
            let ok = false;
            try { ok = !!(bc && room.dr && DRAW.botAcceptsDraw(room.dr.b, bc, room.dr.st)); } catch (e) { console.error("[botDraw]", e && e.message); }
                        if (ok && room.arena) { let nw = 0, nb = 0; for (const r of room.dr.b) for (const p of r) { if (p === "w" || p === "W") nw++; else if (p === "b" || p === "B") nb++; } if (nw > 3 || nb > 3) ok = false; }
            const reply = (yes) => { if (room.finished) return; if (yes) finish(room, "draw", "agreed"); else broadcast(room, { type: "roomDraw", roomId, offer: null, declined: true }); };
            if (!ok) return reply(false);
            // 📊 vaziyatga baho: donalar teng bo'lsa ham bot yutayotgan bo'lsa (endshpil bazasi yoki dvigatel bahosi) — rad etadi
            try {
              const fb = [], M = { w: 1, W: 2, b: -1, B: -2 }; for (const r of room.dr.b) for (const p of r) fb.push(M[p] || 0);
              const tSide = room.turn === "white" ? 1 : -1, bSide = bc === "white" ? 1 : -1;
              let answered = false; const tmo = setTimeout(() => { if (!answered) { answered = true; reply(true); } }, 4000);
              require("./kestoai.js").move({ board: fb, side: tSide, time: 1, maxTime: 1, book: false, tbAlways: true, arena: true }, r => {
                if (answered) return; answered = true; clearTimeout(tmo);
                if (!r || r.error) return reply(true);
                let ev = r.tb === "win" ? 3000 : r.tb === "loss" ? -3000 : r.tb === "draw" ? 0 : (r.ev != null ? r.ev : 0);
                if (tSide !== bSide) ev = -ev;   // bot nuqtai nazaridan
                if (ev > 60) console.log("[botDraw] rad etildi: baho " + ev + (r.tb ? " (baza: " + r.tb + ")" : ""));
                reply(ev <= 60);
              });
            } catch (e) { reply(true); }
          }
        }, 1500);
      }
      return true;
    }

    if (m.type === "roomDrawAccept") {
      if (!col || room.finished) return true;
      if (!room.drawOffer || room.drawOffer === col) return true;
      room.drawOffer = null;
      finish(room, "draw", "agreed");
      return true;
    }

    if (m.type === "roomClaimWin") {   // 🏆 raqib chiqib ketdi — g'alabani olish
      if (!col || !claimable(room)) return true;
      const opp = room[other(col)];
      if (!opp || isOnline(opp) || !opp.offSince || Date.now() - opp.offSince < (room.arena ? 30000 : CLAIM_MS)) return err(c, "Raqib hali qaytishi mumkin — biroz kuting"), true;
      finish(room, col, "abandon");
      return true;
    }

    if (m.type === "roomDrawDecline") {
      if (!col || !room.drawOffer || room.drawOffer === col) return true;
      room.drawOffer = null;
      broadcast(room, { type: "roomDraw", roomId, offer: null, declined: true });
      return true;
    }

    if (m.type === "roomChat") {
      if (!room.members.has(c.id)) return true;
      const text = String(m.text || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, CHAT_MAX);
      if (!text) return true;
      const now = Date.now();
      if (c.lastChat && now - c.lastChat < 700) return err(c, "Juda tez yozyapsiz"), true;
      const _M = require("./mod.js"), _cu = c.roomUser && c.roomUser.id;
      if (_cu && _M.isMuted(_cu)) return err(c, "🔇 " + _M.muteText(_cu)), true;
      c.lastChat = now;
      const msg = { uid: _cu || "", prem: !!(_cu && require("./store").isPremium(require("./store").users()[String(_cu)] || {})) || undefined, name: room.names.get(c.id) || "Mehmon", color: col || (isSeatUser(room, c) ? (String(room.white && room.white.uid) === String(_cu) ? "white" : "black") : "spectator"), text: _M.censor(text), at: now };
      if (msg.color === "spectator" && room.white && room.black) msg.spec = 1;   // faqat tomoshabinlarga
      room.chatN = (room.chatN || 0) + 1; msg.id = room.chatN;
      room.chat.push(msg);
      if (room.chat.length > CHAT_KEEP) room.chat.shift();
      for (const id of room.members) { const cl = clients.get(id); if (cl && (!msg.spec || maySee(room, cl))) send(cl.ws, { type: "roomChat", roomId, msg }); }
      return true;
    }

    if (m.type === "roomChatDel") {   // 🗑 faqat admin: xabarni hammada o'chiradi
      if (!room.members.has(c.id) || !c.roomUser || !require("./mod.js").isAdmin(String(c.roomUser.id || ""))) return true;
      const id = Number(m.id), n = room.chat.length;
      room.chat = room.chat.filter(x => x.id !== id);
      if (room.chat.length !== n) broadcast(room, { type: "roomChatDel", roomId, id });
      return true;
    }

    if (m.type === "roomSync") {
      send(c.ws, snapshot(room, col, c));
      return true;
    }

    return false;
  }

  function onClose(c) {
    if (!c.roomIds) return;
    for (const rid of c.roomIds) {
      const room = rooms.get(rid);
      if (!room || !room.members.delete(c.id)) continue;
      room.names.delete(c.id);
      const color = colorOf(room, c);
      // O'yinchi uzilsa, joyi saqlanadi.
      setTimeout(() => {
        if (rooms.get(rid) !== room) return;
        if (color) pushState(room);
        else pushSpectators(room);
        if (room.dg && room.dg.by === c.id && room.dg.cur) { room.dg.cur = null; dgSend(room); }   // sharhlovchi chiqib ketdi — baho ustuni yopiladi
      }, 0);
    }
  }

  // Vaqti tugaganini tekshirish
  setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) try {   // bitta xonadagi xato qolgan xonalar soatini to'xtatmasin
      if (room.relay) continue;   // efirda vaqtni Lidraughts hisoblaydi
      if (firstDeadline(room) && now >= firstDeadline(room)) { finish(room, other(room.turn), "quick_noshow"); continue; }
      // tanaffusni ushlab turgan admin chiqib ketsa — bir daqiqadan keyin match o'zi davom etadi
      if (room.matchPaused && MT.pending(room)) {
        if (adminHere(room)) room.pauseSeen = now;
        else if (now - (room.pauseSeen || 0) >= 60000) { scheduleNext(room, 10000); pushState(room); }
        continue;
      }
      // Matchning har o'yinida birinchi yurish uchun 60 soniya
      if (!room.masterSimul && room.white && room.black && !room.finished && room.plies < 2 && MT.isMatch(room)) {
        const k = room.played + ":" + room.plies + ":" + room.turn;
        if (room._fmKey !== k) { room._fmKey = k; room._fmSince = now; }
        else if (now - room._fmSince >= MT.NOMOVE_MS) { finish(room, other(room.turn), "timeout"); continue; }
      }
      // Arena: after both first moves, a disconnected player has 30s to return.
      if (room.arena && !room.finished && room.white && room.black && room.plies >= 2) {
        const offline = ["white", "black"].filter(c => {
          const seat = room[c];
          if (isBotUid(String(seat.uid)) || isOnline(seat)) { seat.offSince = 0; return false; }
          if (!seat.offSince) seat.offSince = now;
          return true;
        });
        if (offline.length === 1 && now - room[offline[0]].offSince >= 30000) {
          finish(room, other(offline[0]), "noshow"); continue;
        }
        if (offline.length === 2 && offline.every(c => now - room[c].offSince >= 30000)) {
          room.noshowBoth = true; finish(room, "draw", "noshow"); continue;
        }
      }
      if (!clockRunning(room)) continue;
      if (!kkFrozen(room, room.turn) && room.clock[room.turn] - (now - room.turnStartedAt) <= 0) {
        finish(room, other(room.turn), "timeout");
      }
    } catch (e) { tickErr(room, e); }
  }, 200).unref();
  function tickErr(room, e) {   // o'yin tugadi, lekin xabar ketmay qolgan bo'lsa — o'yinchilar holatni baribir oladi
    console.error('[xona] soat xatosi', room.id, e.stack || e.message); try { require('./alert.js').report(e, 'xona soati'); } catch (x) {}
    if (room.finished) try { pushState(room); } catch (x) {}
  }

  // Ordinary first-move checks must run immediately, not after the idle cleanup.
  setInterval(() => {
    const now = Date.now();
    for (const rm of rooms.values()) try {
      if (!fmOn(rm)) continue;
      const d = fmDeadline(rm, now);
      if (now >= d) {
        rm.waitSince = 0;
        // ikkala tomon ham umuman kirmagan — ikkalasi kelmagan hisoblanadi
        if (!rm.plies && !isOnline(rm.white) && !isOnline(rm.black) && /^[TP]/.test(String(rm.id))) { rm.noshowBoth = true; finish(rm, "draw", "noshow"); }
        else finish(rm, other(rm.turn), "noshow");
      } else if (rm._fmSent !== d) { rm._fmSent = d; broadcast(rm, { type: "roomFirst", roomId: rm.id, arenaFirstDeadline: d, srvNow: now }); }   // raqib kirdi — hisob 15 soniyaga o'tadi
    } catch (e) { tickErr(rm, e); }
  }, 200).unref();
  setInterval(() => {
    const now = Date.now();
    for (const [rid, room] of rooms) if (now - room.lastActive > IDLE_MS && !(room.masterSimul && !room.finished)) rooms.delete(rid);
  }, 10 * 60 * 1000).unref();

  // ---------- /*RSAVE*/ partiyalarni saqlash / tiklash ----------
  const _rrep = (k, v) => v instanceof Map ? { __map: [...v] } : v instanceof Set ? { __set: [...v] } : v;
  const _rrev = (k, v) => v && v.__map ? new Map(v.__map) : v && v.__set ? new Set(v.__set) : v;
  var rRestored = false, rReady = false, rSig = '';
  function roomSaveCopy(r){
    const o=Object.assign({},r);
    o.members=[];o.names=[];delete o.nextTimer;delete o._vs;
    o.white=Object.assign({},r.white,{clientId:null});
    o.black=Object.assign({},r.black,{clientId:null});
    o.clock=currentClock(r);
    return o;
  }
  function masterRoomSnapshots(ids){
    const out=[];
    for(const id of ids){const rm=rooms.get(id);if(rm&&rm.masterSimul&&(!rm.vsBot||rm.masterTest)&&rm.white&&rm.black)out.push(JSON.parse(JSON.stringify(roomSaveCopy(rm),_rrep)));}
    return out;
  }
  function restoreMasterRooms(arr){
    const now=Date.now();
    for(const raw of arr||[]){
      if(!raw||!/^Sm[0-9a-f]{16}G\d+$/.test(raw.id)||!raw.white||!raw.black||!Array.isArray(raw.moves)|| (raw.finished && !['white','black','draw'].includes(raw.winner)))continue;
      const o=JSON.parse(JSON.stringify(raw),_rrev),ex=rooms.get(o.id);
      o.members=ex?ex.members:new Set();o.names=ex?ex.names:new Map();
      for(const col of ['white','black']){
        o[col].clientId=null;o[col].offSince=0;
        if(ex&&ex[col]&&String(ex[col].uid)===String(o[col].uid))o[col].clientId=ex[col].clientId;
      }
      o.masterSimul=true;o._tmp=false;o.turnStartedAt=now;o.lastActive=now;o.nextTimer=null;delete o._vs;
      if(o.masterTest){const bc=botColorOf(o);if(bc)o[bc].clientId='ai_'+o[bc].uid;o._sbBusy=0;}
      rooms.set(o.id,o);
      if(!o.finished&&o.masterTest&&srvBotOn(o))setTimeout(()=>srvBotKick(o),1500);
    }
  }
  function rSnap() {
    const arr = [];
    for (const r of rooms.values()) {
      if ((r.finished && !MT.pending(r)) || !r.white || !r.black || r.vsBot || r._tmp) continue;   // match tanaffusi ham saqlanadi
      arr.push(roomSaveCopy(r));
    }
    return arr;
  }
  function saveRooms(force) {
    if (!rReady) return;
    try {
      const arr = rSnap();
      const sig = JSON.stringify(arr.map(o => [o.id, o.moves.length, o.turn, o.berserk, o.drawOffer, o.finished, o.played, o.matchPaused]));
      if (!force && sig === rSig) return;
      rSig = sig;
      const st = require('./store'), s = JSON.stringify(arr, _rrep);
      if (st.db.rSave !== s) { st.db.rSave = s; st.saveSection('rSave'); }
    } catch (e) { console.log('[xona] saqlash xato:', e.message); }
  }
  function restore() {
    if (rRestored) return true;
    try {
      const st = require('./store');
      if (!st.db||!st.isReady()) return false;
      if (typeof st.db.rSave === 'string') {
        const arr = JSON.parse(st.db.rSave, _rrev), now = Date.now();
        let n = 0;
        for (const o of arr) {
          const ex = rooms.get(o.id);
          if (ex && !ex._tmp) continue;
          o.members = new Set(); o.names = new Map();
          o.turnStartedAt = now; o.lastActive = now; o.nextTimer = null; o.drawOffer = null;
          o.waitSince = 0; o._crAt = now; o._fmP = -1; o._fmKey = null; o._fmSent = 0;   // server yondi: birinchi yurish muddati qaytadan, o'yinchi qayta ulanishga ulgursin
          if (ex) {
            o.members = ex.members; o.names = ex.names;
            for (const k of ['white', 'black']) for (const s2 of [ex.white, ex.black]) if (s2 && o[k] && String(s2.uid) === String(o[k].uid)) o[k].clientId = s2.clientId;
          }
          rooms.set(o.id, o); n++;
          if (o.relay && !o.finished) { const q = setTimeout(() => { if (rooms.get(o.id) === o && !o.finished && o.lastActive === now) rooms.delete(o.id); }, 90000); if (q.unref) q.unref(); }   // server o'chib turganda tugagan efir osilib qolmasin
          if (MT.pending(o)) { if (o.matchPaused) o.pauseSeen = now; else scheduleNext(o, MT.GAP_ADMIN_MS); }
          if (ex) pushState(o);
        }
        console.log('[xona] tiklandi:', n);
        rRestored = true; rReady = true; return true;
      }
      if (st.isReady()) { rRestored = true; rReady = true; return true; }
    } catch (e) { console.log('[xona] tiklash xato:', e.message); }
    return false;
  }
  (function tr() { if (restore()) return; setTimeout(tr,1500); })();
  setInterval(() => saveRooms(false), 3000).unref();
  require('./store').onShutdown(()=>saveRooms(true));

  // 🏆 guruh kubogi uchun: soatni ishga tushirish va durangdan keyin shu stolda tay-brek (ranglar almashadi, vaqt qisqaradi)
  // 🌐 Lidraughts efiri: tashqi o'yin shu xonada ko'rsatiladi. steps — boshidan hamma qadamlar [{from,to,captures}], clock — {white,black} ms
  function relay(id, o) {
    let room = rooms.get(id);
    if (!room) {
      room = create(id, { tc: o.tc, opening: o.opening, white: o.white, black: o.black });
      if (!room) return null;
      room.unrated = true; room.casual = true; room.relay = { priv: !!o.priv, we: o.we || 1500, be: o.be || 1500, info: o.info || null };
      room.turnStartedAt = Date.now();
    }
    if (room.finished) return room;
    room.lastActive = Date.now();
    const clk = o.clock || null;
    for (let i = room.moves.length; i < (o.steps || []).length; i++) {
      const n = room.moves.length, col = room.turn, st = o.steps[i], last = i === o.steps.length - 1;
      room.turnStartedAt = Date.now();
      if (clk && last) for (const c2 of ['white', 'black']) room.clock[c2] = Math.max(50, clk[c2] - (c2 === col && clockRunning(room) ? room.incMs : 0));
      else room.clock[col] = Math.max(1000, room.clock[col]);
      const move = { from: st.from, to: st.to, captures: st.captures }, ck = require("./vrules.js").check(room, col, { move });   // ko'p urish bir necha qadamda keladi: davomi bo'lsa navbat o'tmaydi
      applyMove(null, room, id, col, ck.error ? { move, keepTurn: true } : { move });
      if (room.moves.length === n) { console.log('[efir] yurish mos kelmadi', id, n, JSON.stringify(st)); return null; }
    }
    if (clk && !room.finished) { for (const c2 of ['white', 'black']) room.clock[c2] = Math.max(1, clk[c2]); room.turnStartedAt = Date.now(); }
    return room;
  }
  function relayStale(now) {   // Lidraughts oqimi uzilib qolgan efir: ikkala soat ham tugab bo'lgan bo'lsa, xona ro'yxatda osilib turmaydi
    for (const r of rooms.values()) if (r.relay && !r.finished && now - (r.lastActive || 0) > Math.max(r.clock.white || 0, r.clock.black || 0) + 120000) { console.log('[efir] eskirgan xona yopildi', r.id); finish(r, null, 'abort'); }
  }
  { const q = setInterval(() => { try { relayStale(Date.now()); } catch (e) { console.log('[efir]', e.message); } }, 30000); if (q.unref) q.unref(); }
  const relayEnd = (id, winner, reason) => { const room = rooms.get(id); if (!room || !room.relay || room.finished) return room || null; finish(room, winner, reason); return room; };
  function relayView(id) {   // bosh sahifa kartasi
    const r = rooms.get(id); if (!r || !r.relay) return null;
    const lm = r.moves[r.moves.length - 1];
    return { id, bd: _bd64(r), last: lm ? [lm.from.r * 8 + lm.from.c, lm.to.r * 8 + lm.to.c] : null, turn: r.turn, clock: currentClock(r), run: clockRunning(r), white: r.white.name, black: r.black.name, tc: r.tc, over: r.finished, n: r.plies, spec: [...r.members].filter(x => isSpectator(r, clients.get(x))).length };
  }
  function startClock(roomId) { const room = rooms.get(roomId); if (!room || room.finished) return false; room.turnStartedAt = Date.now(); pushState(room); return true; }
  function notice(roomId, text) { const room = rooms.get(roomId); if (!room) return; const msg = { name: "🏆 Kubok", color: "spectator", text: String(text).slice(0, CHAT_MAX), at: Date.now() }; room.chat.push(msg); if (room.chat.length > CHAT_KEEP) room.chat.shift(); broadcast(room, { type: "roomChat", roomId, msg }); }
  function tieBreak(roomId, tcKey, delayMs) {
    const room = rooms.get(roomId), t = tcParse(tcKey); if (!room || !t) return false;
    room.tc = tcKey; room.timeMs = t[0] * 1000; room.incMs = t[1] * 1000;
    startNextGame(room, true, false);
    room.turnStartedAt = 0;
    const g = room.moves;
    setTimeout(() => { if (rooms.get(roomId) === room && !room.finished && room.moves === g && !room.turnStartedAt) startClock(roomId); }, delayMs || 10000);
    return true;
  }
  function pauseMaster(id,pause){
    const room=rooms.get(id);if(!room||!room.masterSimul||room.finished)return false;
    if(!!room.masterPaused===!!pause)return true;
    room.clock=currentClock(room);room.masterPaused=!!pause;room.turnStartedAt=Date.now();
    pushState(room);if(!pause&&srvBotOn(room))srvBotKick(room);return true;
  }
  function simulView(room) {
    if(!room)return null;
    const lm=room.moves&&room.moves[room.moves.length-1];
    return {bd:_bd64(room),clock:room.finished?{...room.clock}:currentClock(room),turn:room.turn,clockRunning:clockRunning(room),lastMove:lm&&lm.from&&lm.to?[lm.from.r*8+lm.from.c,lm.to.r*8+lm.to.c]:null,steps:room.moves?room.moves.length:0};
  }
  // Hozir ketayotgan odamlar o'yini: ikki tomon ham odam, kamida bittasi ulangan, oxirgi yurish 2 daqiqadan yaqin. Deploy va Dragon mashqi shuni kutadi
  function liveGames() {
    const now = Date.now(); let n = 0;
    for (const r of rooms.values()) if (r.white && r.black && !r.finished && !r.relay && !r.vsBot && !r.masterTest && (r.plies || 0) > 0 && now - (r.turnStartedAt || 0) < 120000 && (isOnline(r.white) || isOnline(r.black))) n++;
    return n;
  }
  global.__liveGames = liveGames;
  global.__botRoom = id => { const r = rooms.get(String(id || "")); return !!(r && r.vsBot && !r.finished && r.botCfg); };   // /api/ai/move: so'rov bot o'yinidanmi (botlar miyasi — Dragon)
  return { liveGames, relay, relayStale, relayEnd, relayView, handle, onClose, rooms, results, create, forfeit, restore, get: id => rooms.get(id), startClock, notice, tieBreak, simulView, masterRoomSnapshots, restoreMasterRooms, pauseMaster };
}

module.exports = { createRooms, verifyInitData };
