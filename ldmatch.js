'use strict';
// ldmatch.js — 🌐 Dragonning Lidraughts'dagi matchi: panel (kalit, raqib, vaqt, IDF 780 pozitsiyalari), jonli efir (rooms.js relay) va o'yinlar ro'yxati.
// Kalit kv `ldtok`, match holati kv `ldmatch`. Panel: dragonworkshop.js («Lidraughts»), bosh sahifa kartasi: ldlive.js, pozitsiya tanlash: idfpick.js
const store = require('./store.js'), LD = require('./lidraughts.js'), IDF = require('./idf780.js');
const OPP = ['coletteBOT', 'sarmat777', 'Adder', 'RipeCherry', 'TOPGMI', 'bot-8x8', 'sheraliyev0196'], NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{1,29}$/;
// Bot o'z sahifasida yozgan shartlar: tc — qabul qiladigan vaqtlar, m/i — boshlang'ich daqiqa va qo'shimcha soniya oralig'i, casual — faqat reytingsiz
const RULE = { ripecherry: { tc: ['0.5+0', '0.5+1', '1+0', '1+1', '3+1', '3+2', '5+1', '5+2'] }, 'bot-8x8': { m: [0, 3], i: [1, 3] }, topgmi: { casual: 1 } };
const fits = (opp, tc) => { const r = RULE[String(opp).toLowerCase()], [a, b] = String(tc).split('+').map(Number); return !r || (r.tc ? r.tc.includes(tc) : !r.m || (a >= r.m[0] && a <= r.m[1] && b >= r.i[0] && b <= r.i[1])); };
const MAXN = 200, FAILS = 5;
const T = { tick: Number(process.env.LDM_TICK || 2000), wait: Number(process.env.LDM_WAIT || 25000), back: Number(process.env.LDM_BACK || 12000), imp: Number(process.env.LDM_IMP || 60000), gap: Number(process.env.LDM_GAP || 1300) };
const BY = new Map(IDF.map(o => [o.id, o])), kOf = o => o.board.replace(/[^wbWB]/g, '.') + o.side, KEY = new Map(IDF.map(o => [kOf(o), o.id]));
let M = null, H = [], ARC = {}, impAt = 0, impRun = false, loaded = false, rooms = null, chal = null, nextAt = 0, timer = null, saveT = null;
const setRooms = r => { rooms = r; };
const adm = id => (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean).includes(String(id));
function save() { clearTimeout(saveT); saveT = setTimeout(() => { store.kvSet('ldmatch', { M, H, ARC, impAt }).catch(() => {}); }, 300); if (saveT.unref) saveT.unref(); }
const tcOk = s => { const m = /^(\d{1,2}|0\.25|0\.5|0\.75)\+(\d{1,2})$/.exec(String(s || '')); return !!m && +m[1] <= 60 && +m[2] <= 30 && (+m[1] > 0 || +m[2] > 0); };
function fenOf(o) {   // IDF pozitsiyasi → "W:Wa3,...:Bb8,..."
  const w = [], b = []; for (let i = 0; i < 32; i++) { const r = i >> 2, c = 2 * (i & 3) + (r % 2 ? 0 : 1), n = 'abcdefgh'[c] + (8 - r), p = o.board[i]; if (p === 'w') w.push(n); else if (p === 'b') b.push(n); }
  return (o.side === 'b' ? 'B' : 'W') + ':W' + w.join() + ':B' + b.join();
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
async function start(j) {
  if (!LD.hasToken()) throw Error('Avval Lidraughts kalitini kiriting');
  if (M && M.on) throw Error('Match ketyapti');
  let opp = OPP.find(x => x.toLowerCase() === String(j.opp || '').trim().toLowerCase());
  if (!tcOk(j.tc)) throw Error('Vaqt noto‘g‘ri');
  if (!opp) {   // boshqa bot: Lidraughts'da borligi va botligi tekshiriladi
    const nm = String(j.opp || '').trim(); if (!NAME.test(nm)) throw Error('Raqibni tanlang');
    const u = await LD.user(nm); if (u === null) throw Error('Lidraughts javob bermadi, qayta urinib ko‘ring'); if (!u) throw Error(nm + ' Lidraughts’da topilmadi');
    if (u.title !== 'BOT') throw Error(u.name + ' bot emas, faqat botlarni chaqirish mumkin'); opp = u.name;
    if (M && M.on) throw Error('Match ketyapti');
  }
  if (!fits(opp, String(j.tc))) throw Error(opp + ' bu vaqtni o‘ynamaydi');
  const idf = j.pos === 'idf'; let ids = [], n = Math.round(Number(j.n) || 0);
  if (idf && Array.isArray(j.ids) && j.ids.length) { ids = [...new Set(j.ids.map(String))].filter(x => BY.has(x)); if (!ids.length) throw Error('Pozitsiya tanlanmagan'); if (ids.length * 2 > MAXN) throw Error('Ko‘pi bilan ' + MAXN / 2 + ' ta pozitsiya tanlang'); n = ids.length * 2; }
  if (!(n >= 1 && n <= MAXN)) throw Error('O‘yinlar soni 1 dan ' + MAXN + ' gacha');
  if (idf && !ids.length) { n = Math.min(MAXN, n + n % 2); ids = shuffle(IDF).slice(0, n / 2).map(o => o.id); }
  if (M && M.games.length) { H.unshift(M); H.length = Math.min(H.length, 20); }
  M = { id: Date.now().toString(36), on: true, opp, tc: String(j.tc), pos: idf ? 'idf' : 'std', ids, n, pub: j.pub !== false, w: 0, d: 0, l: 0, games: [], cur: null, note: '', fails: 0, at: Date.now() };
  chal = null; nextAt = 0; save(); kick(); return view();
}
function stop(note) { if (!M) return view(); M.on = false; M.note = note || 'To‘xtatildi'; chal = null; save(); return view(); }
const count = id => M.games.filter(g => g.p === id).length;
const rated = () => !(RULE[M.opp.toLowerCase()] || {}).casual;
function nextGame() {   // nimani chaqiramiz: IDF — bitta pozitsiya ikki marta (micro-match), standart — ranglar navbat bilan
  if (M.pos === 'idf') {
    const id = M.ids.find(x => count(x) < 2); if (!id) return null;
    const had = M.games.filter(g => g.p === id)[0];
    return { p: id, fen: fenOf(BY.get(id)), micro: !had, color: had ? (had.c === 'w' ? 'black' : 'white') : 'white', rated: !had && rated() };
  }
  return M.games.length >= M.n ? null : { p: null, color: M.games.length % 2 ? 'black' : 'white', rated: rated() };
}
// Yangilanish kutilyaptimi (ops/contabo-deploy.sh yozadi: 1-qator — reliz, 2-qator — boshlangan soniya). Odamlar o'ynamayotgan bo'lsa yoki kutish tugay deb qolsa (20 daqiqa), keyingi o'yin yangilanishdan keyin boshlanadi
const PEND = process.env.DEPLOY_PENDING || '/var/lib/shashkapro-auto-deploy/pending-release';
function deploySoon(humans = global.__liveGames ? global.__liveGames() : 0) { try { const w = Date.now() / 1000 - Number(require('fs').readFileSync(PEND, 'utf8').split('\n')[1]); return w >= 0 && w < 1800 && (humans === 0 || w > 1050); } catch (e) { return false; } }
async function tick() {
  if (!M || !M.on || tick.busy) return; tick.busy = true;
  try {
    if (LD.playing()) { nextAt = Date.now() + T.back; return; }   // micro-matchda ikkinchi o'yinni Lidraughts o'zi boshlaydi — biroz kutamiz
    if (M.cur && Date.now() - (M.cur.seen || 0) > 90000) { M.cur = null; save(); }   // server o'chib turganda tugagan o'yin — hisobga olinmaydi
    if (Date.now() < nextAt) return;
    if (!chal && deploySoon()) { note('Sayt yangilanishi kutilmoqda'); nextAt = Date.now() + 5000; return; }
    if (chal) {
      if (Date.now() - chal.at < T.wait) return;
      LD.post('/api/challenge/' + chal.id + '/cancel').catch(() => {}); chal = null; failed(M.opp + ' chaqiruvga javob bermadi');
      return;
    }
    const g = nextGame(); if (!g) { stop('Match tugadi'); return; }
    if ((await LD.online(M.opp)) === false) { note(M.opp + ' hozir tarmoqda emas, kutilmoqda'); nextAt = Date.now() + 30000; return; }
    const [a, b] = M.tc.split('+').map(Number), body = { rated: String(g.rated), 'clock.limit': String(a * 60), 'clock.increment': String(b), variant: 'russian', color: g.color };
    if (g.fen) { body.fen = g.fen; if (g.micro) body.microMatch = 'true'; }
    const x = await LD.post('/api/challenge/' + M.opp, body);
    if (!M || !M.on) return;
    if (x.s === 200) { const c = (x.j && (x.j.challenge || x.j)) || {}; chal = { id: c.id, at: Date.now(), p: g.p }; note('Chaqiruv yuborildi'); }
    else if (x.s === 429) { note('Lidraughts biroz kutishni so‘radi'); nextAt = Date.now() + 65000; }
    else if (x.s === 401 || x.s === 403) stop('Kalitda chaqirish ruxsati yo‘q (challenge:write)');
    else failed('Lidraughts chaqiruvni qabul qilmadi (' + x.s + ')');
  } catch (e) { console.log('[ldmatch]', e.message); nextAt = Date.now() + 10000; } finally { tick.busy = false; }
}
function note(t) { if (M && M.note !== t) { M.note = t; save(); } }
function failed(t) { M.fails++; if (M.fails >= FAILS) return stop(t + (M.pos === 'idf' ? '. «Standart» pozitsiya bilan sinab ko‘ring' : '')); note(t + ', qayta chaqiriladi'); nextAt = Date.now() + 8000; }
function kick() { if (timer) return; timer = setInterval(tick, T.tick); if (timer.unref) timer.unref(); }
const mine = G => !!(M && M.on && String(G.opp).toLowerCase() === M.opp.toLowerCase() && (G.tcTxt === M.tc));
const boardOf = fen => { const p = LD._t.parseFen(fen); let s = ''; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2) s += p.board[r][c] || '.'; return { s, side: p.side === 'white' || p.side === 'w' || p.side === 1 ? 'w' : 'b' }; };
const START = 'bbbbbbbbbbbb........wwwwwwwwwwww';
function sync(G, st) {   // efir: Lidraughts holati → xona
  if (!rooms || !G.ldm) return null;
  const white = G.ldm.c === 'w', dg = { uid: 'bot_dragon', name: 'DragonBOT' }, op = { uid: 'bot_ld_' + G.opp, name: G.opp };
  return rooms.relay('ld_' + G.id, { tc: G.tcTxt, opening: G.ldm.op, white: white ? dg : op, black: white ? op : dg, priv: !G.ldm.pub, we: white ? G.myElo : G.oppElo, be: white ? G.oppElo : G.myElo,
    steps: LD.stepsOf(G.fen, st.moves), clock: Number.isFinite(st.wtime) ? { white: st.wtime, black: st.btime } : null });
}
LD.HOOK.busy = () => !!(M && M.on);
LD.HOOK.declined = () => { if (chal) { chal = null; failed(M.opp + ' chaqiruvni rad etdi'); } };
LD.HOOK.full = (G, o) => {
  if (!mine(G)) return;
  const b = boardOf(G.fen), k = b.s + b.side, id = b.s === START && b.side === 'w' ? null : M.ids.find(x => kOf(BY.get(x)) === k && count(x) < 2) || KEY.get(k) || null;   // bazada ikki juft pozitsiya aynan bir xil
  if ((M.pos === 'idf') !== !!id || M.games.some(g => g.id === G.id)) return;
  G.ldm = { m: M.id, pub: M.pub, c: String(G.color)[0] === 'w' ? 'w' : 'b', p: id, op: b.s === START ? null : { id: id || 'FEN', board: b.s, side: b.side } };
  chal = null; M.fails = 0; M.cur = { id: G.id, room: 'ld_' + G.id, c: G.ldm.c, p: id, seen: Date.now() }; M.note = ''; save();
  sync(G, o.state || {});
};
LD.HOOK.state = (G, st) => { if (!G.ldm || !M) return; if (M.cur && M.cur.id === G.id) M.cur.seen = Date.now(); sync(G, st); };
LD.HOOK.end = (G, res, st, w) => {
  if (!G.ldm || !M || M.games.some(g => g.id === G.id)) return;
  const bad = /noStart|aborted/i.test(String(st.status || '')); sync(G, st);
  const why = whyOf(st.status, w);
  const room = rooms && rooms.relayEnd('ld_' + G.id, !w ? 'draw' : String(w)[0] === 'w' ? 'white' : 'black', bad ? 'abort' : why);
  if (room && room.archiveKey) { ARC[G.id] = room.archiveKey; save(); }
  if (G.ldm.m !== M.id) return;   // eski match o'yini: yangisining hisobiga qo'shilmaydi
  if (M.cur && M.cur.id === G.id) M.last = M.cur.room, M.lastAt = Date.now(), M.cur = null;
  if (bad) return failed('O‘yin boshlanmay bekor bo‘ldi');
  M[res]++; M.games.push({ id: G.id, r: res, c: G.ldm.c, p: G.ldm.p, why, n: room ? room.plies : 0, key: (room && room.archiveKey) || null, at: Date.now() });
  if (!nextGame()) stop('Match tugadi'); else save();
};
const brief = m => m && { id: m.id, on: m.on, opp: m.opp, tc: m.tc, pos: m.pos, n: m.n, pub: m.pub, w: m.w, d: m.d, l: m.l, note: m.note, at: m.at, room: m.cur ? m.cur.room : null, games: m.games };
function view() { const s = LD.status(); return { opps: OPP, rule: RULE, max: MAXN, token: LD.hasToken(), on: s.on, me: s.name, m: brief(M), hist: H.map(brief) }; }
let LV = null, LVat = 0;
function live() {   // bosh sahifa: faqat ochiq match ketayotganda
  if (Date.now() - LVat < 700) return LV; LVat = Date.now(); LV = { on: 0 };
  if (M && M.on && M.pub && rooms) { const v = rooms.relayView(M.cur ? M.cur.room : Date.now() - (M.lastAt || 0) < 60000 ? M.last || '' : ''); if (v) LV = { on: 1, k: Math.min(M.n, M.games.length + (M.cur ? 1 : 0)), n: M.n, w: M.w, d: M.d, l: M.l, opp: M.opp, idf: M.pos === 'idf' ? (M.cur && M.cur.p) || '' : '', g: v }; }
  return LV;
}
const pubGames = () => [M, ...H].filter(m => m && m.pub && m.games.length).slice(0, 10).map(m => { const b = brief(m); b.games = b.games.filter(g => g.key).slice(-100); delete b.note; delete b.room; return b; });
async function setTok(t) {
  t = String(t || '').trim(); if (M && M.on) throw Error('Avval matchni to‘xtating');
  if (!/^[A-Za-z0-9_]{10,80}$/.test(t)) throw Error('Bu kalitga o‘xshamaydi');
  const r = await LD.setToken(t); if (r.error) throw Error(r.error);
  await store.kvSet('ldtok', { t }); return view();
}
async function load() {
  if (loaded) return; if (store.isReady && !store.isReady()) { const q = setTimeout(load, 1500); if (q.unref) q.unref(); return; } loaded = true;
  try { const v = await store.kvGet('ldmatch'); if (v && v.M !== undefined && !M) { M = v.M; H = v.H || []; ARC = v.ARC || {}; impAt = v.impAt || 0; if (M && M.cur) M.cur.seen = Date.now(); } } catch (e) {}
  try { const k = await store.kvGet('ldtok'); if (!LD.hasToken() && k && k.t) { const r = await LD.setToken(k.t); if (r.error) { console.log('[ldmatch]', r.error); if (M && M.on) stop(r.error); } } } catch (e) {}
  if (M && M.on) kick();
  require('./dragonpath').init();
  const q = setInterval(() => importToday().catch(e => console.log('[ldmatch] arxiv:', e.message)), T.imp); if (q.unref) q.unref();
}
// Arxivga tushmay qolgan match o'yinlari (server o'chgan, oqim uzilgan). Birinchi marta — bugun (Toshkent) boshidan, keyin oxirgi tekshiruvdan.
const today0 = now => Math.floor((now + 18e6) / 864e5) * 864e5 - 18e6;
const nameOf = id => id === String((LD.status() || {}).me || '').toLowerCase() ? { uid: 'bot_dragon', name: 'DragonBOT' } : (n => ({ uid: 'bot_ld_' + n, name: n }))(OPP.concat([M, ...H].filter(Boolean).map(m => m.opp)).find(o => o.toLowerCase() === id) || null);
async function importToday() {
  if (impRun || !LD.status().on || LD.playing() || (store.isReady && !store.isReady())) return 0; impRun = true; let add = 0;
  try {
    const now = Date.now(), ids = await LD.idsSince(impAt ? impAt - 36e5 : today0(now)); if (!ids) return 0; let ok = true;
    for (const id of ids) {
      if (ARC[id]) continue; if (LD.playing()) { ok = false; break; }
      const g = await LD.fetchGame(id); await new Promise(z => setTimeout(z, T.gap)); if (!g) { ok = false; continue; }
      if (/^(started|created)$/.test(g.status)) { ok = false; continue; }
      const w = nameOf(g.white), b = nameOf(g.black);
      if (/abort|noStart/i.test(g.status) || g.variant !== 'russian' || !w.name || !b.name || !g.tokens) { ARC[id] = '-'; continue; }   // faqat matchdagi botlar bilan
      const p = boardOf(g.fen), st = p.s === START && p.side === 'w', key = archive({ id: 'ld_' + id, at: g.at || now, w: w.name, b: b.name, wu: w.uid, bu: b.uid, we: g.we, be: g.be, win: g.winner || 'draw', why: whyOf(g.status, g.winner), tc: g.tc, o: st ? undefined : p.s, f: p.side === 'b' ? 'black' : undefined,
        m: LD.stepsOf(g.fen, g.tokens).map(x => [x.from.r, x.from.c, x.to.r, x.to.c, x.captures.map(c => [c.r, c.c])]) });
      if (key) { ARC[id] = key; add++; } else ok = false;
    }
    if (ok) impAt = now; const ks = Object.keys(ARC); ks.slice(0, Math.max(0, ks.length - 1500)).forEach(k => delete ARC[k]); save(); if (add) console.log('[ldmatch] arxivga tiklandi:', add);
  } finally { impRun = false; }
  return add;
}
function archive(g) { const A = require('./gamearchive.js'), e = A.entryOf(g); if (!e) return null; A.record(g); return e.key; }
const whyOf = (st, w) => /outoftime|timeout/i.test(String(st)) ? 'timeout' : /resign/i.test(String(st)) ? 'resign' : /draw/i.test(String(st)) || !w ? 'draw' : 'finish';
async function http(req, res, p, h) {   // /api/ld/live, /api/ld/games — hammaga; /api/ld/adm/* — admin
  if (p === '/api/ld/live') return h.send(res, 200, live());
  if (p === '/api/ld/games') return h.send(res, 200, { list: pubGames(), dars: require('./dragondars.js').stat(), mashq: require('./dragonmashq.js').stat() });
  const t = h.verifyInitData(req.headers['x-init-data'] || '', process.env.BOT_TOKEN); if (!t || !adm(t.id)) return h.send(res, 403, { error: 'Faqat admin' });
  if (p === '/api/ld/adm/state') return h.send(res, 200, view());
  if (req.method !== 'POST') return h.send(res, 405, { error: 'method' });
  h.readBody(req, 20000, async body => { try { const j = JSON.parse(body || '{}'); h.send(res, 200, p.endsWith('/token') ? await setTok(j.t) : p.endsWith('/start') ? await start(j) : p.endsWith('/stop') ? stop() : { error: 'route' }); } catch (e) { h.send(res, 400, { error: e.message }); } });
}
{ const q = setTimeout(load, 3000); if (q.unref) q.unref(); }
module.exports = { setRooms, start, stop, view, live, pubGames, http, load, importToday, _t: { deploySoon, today0, fenOf, boardOf, KEY, kOf, T, get M() { return M; }, reset() { M = null; H = []; chal = null; nextAt = 0; } } };
