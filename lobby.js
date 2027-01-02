'use strict';
// lobby.js — onlayn zal: o'yinchilar ro'yxati, chaqiruv, tezkor o'yin, Shveytsar va Arena turnirlari.
// O'yinning o'zi rooms.js dagi xonalarda o'tadi (soat, durang, chat shu yerda tayyor).
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { verifyInitData } = require('./rooms');
const economy = require('./economy'), CHK = require('./chk');
const guests = require('./guests');
const clubsApi = require('./clubs');
const friends = new Map();
const MIN_REWARD_PLIES = Number(process.env.REWARD_MIN_PLIES || 8);
function payWin(room, whiteUid, blackUid, tid) {
  if (guests.isGuest(whiteUid) || guests.isGuest(blackUid)) return;
  if (!room.noshowBoth && room.reason !== 'noshow' && (room.plies || 0) >= MIN_REWARD_PLIES) { if (!room.unrated) { const _d = require('./stats').record(whiteUid, blackUid, room.winner, CHK.is(room.opening) ? 'chk' : room.tc); if (_d) room.eloD = _d; } try { if (!CHK.is(room.opening)) require('./cheat.js').onFinish(room); } catch (e) {} }
  if (room.noshowBoth || room.reason === 'noshow' || (room.plies || 0) < MIN_REWARD_PLIES) return;
  if((process.env.CAMPAIGN_DEC26_PREVIEW==='1'||process.env.CAMPAIGN_DEC26_LIVE==='1')) { try { require('./campaign-preview').game(room,whiteUid,blackUid); } catch(e) { console.log('[campaign-preview]',e.message); } }
  if (room.winner === 'white') economy.rewardWin(whiteUid, blackUid, tid);
  else if (room.winner === 'black') economy.rewardWin(blackUid, whiteUid, tid);
}

const GUEST_LOBBY_ACTIONS = new Set(['lbCal','lbCalWho',
  'lbHello', 'lbInRoom', 'lbQuick', 'lbQuickCancel', 'lbQuickRetry', 'lbChallenge', 'lbRespond',
  'lbCancelTo', 'lbFriendNew', 'lbFriendJoin', 'lbFreeTblNew', 'lbFreeTblJoin', 'lbTblLeave',
  'lbGroupsList', 'lbTArchivePage'
]);
const TCS = ['1+1', '2+2', '3+2', '5+3'];
const DEFAULT_TC = '5+3';
const tcOk = s => { const m = /^(\d{1,2}(?:\.\d{1,2})?)\+(\d{1,2})$/.exec(String(s || '')); if (!m) return false; const a = +m[1], b = +m[2]; return (a === 0 && b > 0 && b <= 30) || ([0.25, 0.5, 0.75, 1.5].includes(a) || (Number.isInteger(a) && a >= 1 && a <= 60)) && b <= 30 && (a >= 1 || b <= 30); };
const tcOf = s => tcOk(s) ? String(s) : DEFAULT_TC;
// Master-class host controls are independent; legacy bonus records still work.
const smHostTcOk = s => { const m=/^(\d{1,3}(?:\.\d{1,2})?)\+(\d{1,2})$/.exec(String(s||'')); if(!m)return false;const a=+m[1],b=+m[2];return b<=30&&((a===0&&b>0)||(a>=0.25&&a<=180&&Number.isInteger(a*60))); };
const smHostTc = sm => { if(sm.hostTc)return sm.hostTc;const [a,b]=String(sm.tc).split('+').map(Number);return (a+(Number(sm.bonus)||0))+'+'+b; };
// 🤖 Botlar: kuch pog'onasi. secs = dvigatelga beriladigan o'ylash vaqti, blunder = tasodifiy yurish ehtimoli
const BOTS = [
  { uid: 'bot_easy', name: 'Shogird BOT', secs: 0.1, blunder: 0.08 },
  { uid: 'bot_mid', name: 'Jangchi BOT', secs: 0.3, blunder: 0.03 },
  { uid: 'bot', name: 'Yo‘lbars BOT', secs: 0.7, blunder: 0 },
  { uid: 'bot_pro', name: 'Arslon BOT', secs: 1.2, blunder: 0 },
  { uid: 'bot_gm', name: 'Sulton BOT', secs: 2, blunder: 0 },
  { uid: 'bot_champ', name: 'Legend BOT', secs: 3, blunder: 0 },
  { uid: 'bot_monster', name: 'Monster BOT', secs: 5, blunder: 0 },
  { uid: 'bot_terminator', name: 'Terminator BOT', secs: 10, blunder: 0 },
  { uid: 'bot_admiral', name: '⚓ Admiral BOT', secs: 15, blunder: 0, ponder: false },
  { uid: 'bot_kingkong', name: 'King Kong BOT', secs: 15, blunder: 0, ponder: true, soon: process.env.KINGKONG_OPEN !== '1' },   // 🦍 eng kuchli: raqib o'ylayotganda ham o'ylaydi, saboqlar bazada saqlanadi
  { uid: 'bot_dragon', name: 'DragonBOT', secs: 10, blunder: 0, eng: 'dragon', adm: true }   // 🐉 Skifi dvigateli. adm — hozircha faqat admin; admin ochganda hammaga (store.db.dragon.open)
];
// 🐉 DragonBOT hammaga ochilganmi (admin /api/dragon/open dan o'zgartiradi)
const dragOpen = () => { try { const d = require('./store').db.dragon; return !!(d && d.open); } catch (e) { return false; } };
const botSeen = (b, who) => !b.soon && (!b.adm || dragOpen() || economy.isAdmin(who) || require('./aksiya.js').dragon(who));   // adm bot: ochilmagan bo'lsa faqat adminga
const PREM_BOTS = new Set(['bot_champ', 'bot_monster', 'bot_terminator', 'bot_kingkong']);   // 👑 faqat Premium bilan
function botPow(b) {   // admin belgilagan foiz (1-100) → o'ylash vaqti va tasodifiy yurish ehtimoli
  try {
    const d = require('./store').db, p = d && d.botPower && +d.botPower[b.uid];
    if (p >= 1 && p <= 100) return { secs: Math.round(0.05 * Math.pow(300, p / 100) * 100) / 100, blunder: p < 70 ? Math.round((70 - p) / 70 * 0.3 * 1000) / 1000 : 0 };
  } catch (e) {}
  return { secs: b.secs, blunder: b.blunder };
}
const botByUid = (uid, who) => BOTS.find(b => b.uid === uid && botSeen(b, who)) || null;
const botAny = uid => BOTS.find(b => b.uid === uid) || null;   // faqat admin tanlovi uchun ('soon' ham bo'ladi)
   // 'soon' — hali e'lon qilingan, o'ynab bo'lmaydi
const BOT_TCS = ['1+1', '2+2', '3+2', '5+3'];
// bot bilan: '∞' (vaqtsiz) yoki 'daqiqa+soniya' (¼ daqiqadan 180 gacha, 0–60 s qo'shimcha)
const botTcOk = s => { if (s === '∞') return true; const m = /^(\d{1,3}(?:\.\d{1,2})?)\+(\d{1,2})$/.exec(String(s || '')); return !!m && +m[2] <= 60 && ((+m[1] === 0 && +m[2] > 0) || (+m[1] >= 0.25 && +m[1] <= 180 && (+m[1] * 60) % 1 === 0)); };
const NOSHOW_MS = Number(process.env.LOBBY_NOSHOW_MS || 120000);   // tur boshlangach kelmaganlar uchun kutish
const NEXT_ROUND_MS = Number(process.env.LOBBY_NEXT_MS || 20000);  // turlar orasidagi tanaffus
const CHALLENGE_TTL = 60000;
const MIN_T_PLAYERS = 3;
const MAX_T_PLAYERS = 64;
const MAX_TOURNAMENTS = 20;
const SIMUL_MAXES = [5, 10, 15, 20, 25, 30, 40, 50];          // simulda eng ko'p o'yinchi
const SIMUL_BONUS = [0, 1, 2, 3, 5, 10, 15, 20, 30, 60];               // xo'jayinga har taxtada qo'shimcha daqiqa
const SIMUL_NOSHOW_MS = Number(process.env.SIMUL_NOSHOW_MS || 120000);  // o'yinchi kelmasa, xo'jayin yutadi
const MAX_SIMULS = 10;
const GAMES_OPTS = [1, 2, 4];   // 1 o'yin, 1 match (2 o'yin), 2 match (4 o'yin)
const SERIES_GAP_MS = Number(process.env.SERIES_GAP_MS || 5000);  // seriyada o'yinlar orasidagi tanaffus
const SWISS_ROUNDS = [3, 4, 5, 6, 7, 8, 9, 10, 11];  // turlar soni
const SWISS_INTERVALS = [10, 20, 60, 120, 300];       // turlar orasidagi tanaffus (soniya)
const SWISS_STARTS = [2, 5, 10, 30, 60];              // rejalashtirilgan boshlanish (daqiqa); vaqtsiz turnir ochilmaydi
const SHORT_WAIT = 30 * 60 * 1000;                    // vaqti kelib o'yinchi yetmasa: shuncha kutiladi, keyin bekor va tangalar qaytadi
const REG_TTL = 24 * 3600 * 1000;
const KEEP_FINISHED = 24 * 3600 * 1000;

// ---- Arena sozlamalari ----
const ARENA_DURATIONS = [10, 20, 25, 30, 40, 45, 50, 60, 70, 80, 90, 100, 120];   // daqiqa
const ARENA_STARTS = [0, 2, 5, 10, 30];
// 🔀 Miks turnir o'yinlari va vaqti
const MIX_NOSHOW_MS = Number(process.env.MIX_NOSHOW_MS) || 30000;
const MIX_ARENA_GAMES = ['mm', 'sh', 'ug', 'gomoku', 'go'];
function mixArenaDuration(minutes) {
  const n = Number(minutes);
  return Number.isSafeInteger(n) && n > 0 && Date.now() + n * 60000 < 8640000000000000 ? n : 0;
}
function arenaGameAt(t, now) {
  if (!t.mixArena) return t.game || 'sh';
  const phase = Math.floor((now - t.startAt) * MIX_ARENA_GAMES.length / (t.endAt - t.startAt));
  return MIX_ARENA_GAMES[Math.min(4, Math.max(0, phase))];
}
const MIX_G = {
  mm: { ic: '🧠', t: 'Xotira', tc: '-120', tcTxt: '⚡ 2 daq' }, sh: { ic: '⚫', t: 'Shashka', tc: '3+2' }, ug: { ic: '🏁', t: 'Ugolki', tc: '3+2' },
  chess: { ic: '♟', t: 'Shaxmat', tc: '3+2' }, go: { ic: '⚪', t: 'Go 9×9', tc: '5+3' }, gomoku: { ic: '⭕', t: 'Gomoku', tc: '3+2' }, pod: { ic: '🔄', t: 'Poddavki', tc: '3+2' }
};
const validStart = v => { v = Number(v); const n = Date.now(); return v >= n + 60000 && v <= n + 183 * 86400000 ? Math.floor(v) : 0; };   // aniq boshlanish: 1 daqiqadan 6 oygacha             // boshlanishgacha kutish (daqiqa)
const ARENA_MAX_PLAYERS = 200;
const ARENA_FIRE_AFTER = 2;                          // ketma-ket shuncha g'alabadan keyin olov yonadi
const ARENA_PAIR_DELAY_MS = Number(process.env.ARENA_PAIR_DELAY_MS || 1500);       // o'yin tugagach juftlashgacha (tezroq: 5s → 1.5s)
const ARENA_REMATCH_WAIT_MS = Number(process.env.ARENA_REMATCH_WAIT_MS || 90000);  // yaqinda o'ynagan raqibga qaytishdan oldin kutish (15s → 90s)
// ⚔️ arena: takroriy juftlikdan himoya — oxirgi bir nechta raqib eslab qolinadi
const ARENA_RECENT_MAX = 3;
function arenaActiveN(t) { let n = 0; for (const p of t.players.values()) if (!p.withdrawn) n++; return n; }
// nechta oxirgi raqib hisobga olinadi: 3 kishida 1 ta, 4 kishida 2 ta, 5+ da 3 ta (aks holda hamma "yaqinda o'ynagan" bo'lib qoladi)
function arenaRecentN(t) { return Math.max(1, Math.min(ARENA_RECENT_MAX, arenaActiveN(t) - 2)); }
function arenaRecentList(p) { return p.recent && p.recent.length ? p.recent : (p.lastOpp != null ? [p.lastOpp] : []); }
function arenaIsRecent(a, b, n) { const has = (x, y) => arenaRecentList(x).slice(0, n).some(u => String(u) === String(y.uid)); return has(a, b) || has(b, a); }
// yaqinda o'ynagan raqib bilan faqat ikkalasi uzoq kutgan bo'lsa yoki turnirda atigi 2 kishi qolgan bo'lsa
function arenaRematchOk(t, a, b, now) { return arenaActiveN(t) <= 2 || (now - (a.waitingSince || 0) >= ARENA_REMATCH_WAIT_MS && now - (b.waitingSince || 0) >= ARENA_REMATCH_WAIT_MS); }
function arenaRemember(p, o) { p.lastOpp = o.uid; p.recent = [o.uid].concat(arenaRecentList(p).filter(u => String(u) !== String(o.uid))).slice(0, ARENA_RECENT_MAX); }
const ARENA_END_GRACE_MS = Number(process.env.ARENA_END_GRACE_MS || 60000);       // vaqt tugagach tugamagan o'yinlarni ko'pi bilan shuncha kutamiz
const ARENA_NOSHOW_MS = Number(process.env.ARENA_NOSHOW_MS || 60000);              // o'yinga kirmaganlar uchun kutish
const ARENA_MIN_DRAW_PLIES = Number(process.env.ARENA_MIN_DRAW_PLIES || 20);       // lidraughts: 10 yurishdan (20 yarim-yurish) oldingi durangga ochko yo'q
const ARENA_MIN_GAMES = [0, 5, 10, 20, 50];
const ARENA_BB_MAX = Number(process.env.ARENA_BB_MAX || 3);   // bir arenada bir vaqtda eng ko'pi shuncha bot–bot o'yini (dvigatel yuki)          // ishtirok sharti: kamida N ta reytingli o'yin
const ARENA_BERSERK_MIN_PLIES = Number(process.env.ARENA_BERSERK_MIN_PLIES || 14); // berserk bonusi uchun minimal yarim-yurishlar soni

const hex = n => crypto.randomBytes(n).toString('hex');
const cleanName = s => String(s || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 20);
const masterTitle = s => String(s || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 60);   // master-klass nomi (oynada ham 60)
const cleanTitle = s => String(s || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 30);

// ---- IDF 780 pozitsiyalari (idf780.js dan) ----
let IDF_LIST = null;
function idfList() {
  if (IDF_LIST) return IDF_LIST;
  try {
    const src = fs.readFileSync(path.join(__dirname, 'idf780.js'), 'utf8');
    try { IDF_LIST = new Function(src + '\n;return IDF780;')(); }
    catch (e) { IDF_LIST = JSON.parse(src.slice(src.indexOf('['), src.lastIndexOf(']') + 1)); }
  } catch (e) { console.error('[idf780]', e.message); IDF_LIST = []; }
  return IDF_LIST;
}
function pickOpening() {
  const L = idfList();
  return L.length ? L[Math.floor(Math.random() * L.length)] : null;
}

function createLobby({ send, clients, roomsApi }) {
  let pairSvc = null;
  // === PRESENCE: kim nima qilyapti (patch-presence.js) ===
  const _uidRooms = new Map();   // uid -> Set(roomId)  (lobbi orqali ochilgan xonalar)
  const _actSince = new Map();   // uid -> { act, since }
  try {
    if (roomsApi && typeof roomsApi.create === 'function' && !roomsApi.__presenceWrapped) {
      const _origCreate = roomsApi.create;
      roomsApi.create = function (roomId, opts) {
        try {
          for (const side of [opts && opts.white, opts && opts.black]) {
            if (side && side.uid != null) {
              const k = String(side.uid);
              if (!_uidRooms.has(k)) _uidRooms.set(k, new Set());
              _uidRooms.get(k).add(String(roomId));
            }
          }
        } catch (e) {}
        return _origCreate.apply(this, arguments);
      };
      roomsApi.__presenceWrapped = true;
    }
  } catch (e) {}
  function _liveRoomOf(uid) {
    const set = _uidRooms.get(String(uid));
    if (!set) return null;
    let best = null;
    for (const id of [...set]) {
      let r = null;
      try { r = roomsApi.get(id); } catch (e) {}
      if (!r || r.finished) { set.delete(id); continue; }
      best = r;
    }
    if (!set.size) _uidRooms.delete(String(uid));
    return best;
  }
  function _enrichPresence(list) {
    const now = Date.now();
    for (const p of list) {
      let act = 'idle', room = null, opp = null, plies = 0;
      const r = p.bot ? null : _liveRoomOf(p.uid);
      if (r) {
        act = r.arena ? 'arena' : 'game';
        const me = String(p.uid);
        const other = (r.white && String(r.white.uid) === me) ? r.black : r.white;
        opp = other && other.name ? String(other.name) : null;
        room = String(r.id).replace(/[^A-Za-z0-9_-]/g, '');
        plies = r.plies || (Array.isArray(r.moves) ? r.moves.length : 0);
        p.busy = true;
      } else if (p.busy) {
        act = 'room';
      } else {
        for (const t of tournaments.values()) {
          if (t.type === 'arena' && t.status === 'running') {
            const tp = t.players && t.players.get(p.uid);
            if (tp && !tp.withdrawn) { act = 'wait'; break; }
          }
        }
      }
      const prev = _actSince.get(p.uid);
      if (!prev || prev.act !== act) _actSince.set(p.uid, { act: act, since: now });
      p.act = act;
      if (room) p.room = room;
      if (opp) p.opp = opp;
      p.sa = _actSince.get(p.uid).since;   // qachondan beri (soniya emas: har soniyada hamma qator «o'zgargan» bo'lib qolmasin)
    }
    const live = new Set(list.map(function (x) { return x.uid; }));
    for (const k of [..._actSince.keys()]) if (!live.has(k)) _actSince.delete(k);
  }
  // Admin paneli uchun: global.__lbPresence() -> { total, byAct, rows }
  global.__lbPresence = function () {
    const list = playersList();
    const conns = {};
    for (const c of lbClients()) conns[c.lb.uid] = (conns[c.lb.uid] || 0) + 1;
    const rows = list.map(function (p) { return Object.assign({}, p, { conns: conns[p.uid] || 0 }); });
    const byAct = {};
    rows.forEach(function (p) { byAct[p.act] = (byAct[p.act] || 0) + 1; });
    return { total: rows.length, byAct: byAct, rows: rows, at: Date.now() };
  };
  // === /PRESENCE ===

  const queue = new Map();       // uid -> { uid, tc }
  // One search, whether the opponent is in the lobby or opens a Telegram group link.
  const groupQuick = new Map(), groupQuickCd = new Map(), groupQuickUserCd = new Map();
  const GROUP_QUICK_MS = 300000, GROUP_QUICK_DELAY = 5000, GROUP_QUICK_COOLDOWN = 60000;
  const groupCommandCd = new Map();
  const cleanup = require('./groupcleanup.js');
  const swissRules = require('./swissrules.js');
  const groupDeletes = cleanup.start(tgCall);
  function trackQuick(ad,x,card){const info=cleanup.cardDue(card);if(info.kind==='search')info.due=ad.expires+15000;groupDeletes.track(x.chat,x.mid,info);groupDeletes.flush();}
  function stageQuick(ad,x,card){const info=cleanup.cardDue(card);if(info.kind==='search')info.due=ad.expires+15000;if(!groupDeletes.stage(x.chat,x.mid,info.kind,info.due))groupDeletes.track(x.chat,x.mid,info);groupDeletes.flush();}
  const GROUP_TIMES = ['1+0','2+1','3+2','5+0','5+3','10+0'];
  // lenient: o'yinchi chiqib ketgan va 2 daqiqadan beri harakatsiz shashka xonasi band hisoblanmaydi (Ugolki qidiruvi uchun)
  const staleSeat = (r, id) => { const seat = String(r.white.uid) === id ? r.white : r.black; return !clients.get(seat.clientId) && Date.now() - (r.lastActive || 0) > 120e3; };
  // Nima uchun band ekanini aytadi ('' = bo'sh). Xabar o'yinchiga aniq sababni ko'rsatadi.
  function quickWhy(uid, connection, lenient) {
    const id = String(uid);
    if (typeof pairSvc !== 'undefined' && pairSvc && pairSvc.playing(id)) return 'Juftlik turniridagi o‘yiningiz tugamagan';
    if (guests.linked(id)) return 'Hisobingiz mehmon sessiyasi bilan bog‘langan';
    if (require('./intlroom.js').active(id)) return 'Xalqaro o‘yin davom etyapti';
    const cs = connection ? [connection] : connsOf(uid);
    if (!cs.some(c => c.lb && c.lb.uid === uid && c.ws && c.ws.readyState === 1 && !c.lb.inRoom)) return 'Zal bilan aloqa yo‘q yoki boshqa o‘yin oynasi ochiq';
    if (roomsApi.rooms) for (const r of roomsApi.rooms.values()) {
      if (!r.finished && r.white && r.black && [String(r.white.uid), String(r.black.uid)].includes(id)) { if (lenient && staleSeat(r, id)) continue; return 'Tugamagan shashka o‘yiningiz bor'; }
    }
    for (const t of tournaments.values()) {
      const p = t.players.get(uid);
      if (t.status === 'running' && p && !p.withdrawn) return 'Davom etayotgan turnirda qatnashyapsiz';
    }
    return '';
  }
  function quickAvailable(uid, connection, lenient) { return !quickWhy(uid, connection, lenient); }
  function ugWhy(uid, connection, hid) {
    if (queue.has(uid)) return 'Tezkor o‘yin qidiruvi ochiq';
    if (!hid && economy.isHidden(uid)) return 'Siz yashirin rejimdasiz';
    if (require('./mod.js').isPlayBanned(uid)) return 'O‘ynash cheklangan';
    if (require('./intlroom.js').active(uid)) return 'Xalqaro o‘yin davom etyapti';
    return quickWhy(uid, connection, true);
  }
  // 100 katakli: qidirish mumkinmi va zaldagi kimlarga taklif boradi
  function intlWhy(uid, connection) {
    const w = ugWhy(uid, connection, true);
    return w || (require('./mgplay.js').busyPlayers().has(String(uid)) ? 'Mini o‘yiningiz tugamagan' : '');
  }
  function intlTargets(from) {
    const inTour = new Set(), out = [];
    for (const t of tournaments.values()) if (t.status === 'reg' || t.status === 'running') for (const p of t.players.values()) if (!p.withdrawn) inTour.add(String(p.uid));
    const mini = require('./mgplay.js').busyPlayers();
    for (const p of playersList(true)) {
      const id = String(p.uid);
      if (!/^\d+$/.test(id) || id === String(from) || p.busy || p.bot || inTour.has(id) || tourBusy(id) || botByUid(p.uid) || mini.has(id) || quickBlocked(from, id) || ugWhy(p.uid)) continue;
      out.push(id);
    }
    return out;
  }
  function ugAvailable(uid, connection, hid) { return !ugWhy(uid, connection, hid); }
  const quickRetryPairs = new Map();
  const retryPairKey = (a,b) => JSON.stringify([String(a),String(b)].sort());
  function quickBlocked(a, b) {
    if ((quickRetryPairs.get(retryPairKey(a,b)) || 0) > Date.now()) return true;
    const us = require('./store').users();
    return ((us[String(a)] || {}).blocked || []).includes(String(b)) ||
      ((us[String(b)] || {}).blocked || []).includes(String(a));
  }
  function deleteQuickAd(chat, mid, tries = 0) {
    if (!mid) return;
    if (!groupDeletes.stage(chat,mid,'cancel',Date.now()))groupDeletes.track(chat,mid,{kind:'cancel',due:Date.now()});groupDeletes.flush();
    tgCall('deleteMessage', { chat_id: chat, message_id: mid }).then(r => {
      if(r&&(r.ok||/message to delete not found/i.test(r.description||''))){groupDeletes.forget(chat,mid);groupDeletes.flush();}
      if (r && !r.ok && r.error_code === 429 && tries < 2) {
        setTimeout(() => deleteQuickAd(chat, mid, tries + 1), Math.max(1, Number((r.parameters || {}).retry_after) || 1) * 1000).unref();
      }
    }).catch(() => {});
  }
  const quickAppLink = () => (process.env.TG_APP_LINK || process.env.APP_LINK || 'https://t.me/DraughtsPRObot/play').replace(/\/$/, '');
  const quickName = v => Array.from(String(v || 'O‘yinchi').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')).slice(0, 60).join('');
  function quickRating(uid, tc) {
    try { const G = require('./glicko.js'), u = require('./store').users()[String(uid)]; return u ? G.view(u)[G.catOf(tc)].r : null; } catch (_) { return null; }
  }
  function quickMode(tc) {
    try { return ({ bullet:'⚡ Bullet', blits:'⚡ Blits', rapid:'⏱ Rapid' })[require('./glicko.js').catOf(tc)] || '♟ Shashka'; } catch (_) { return '♟ Shashka'; }
  }
  function groupQuickSearchCard(ad, link) {
    const rating = quickRating(ad.uid, ad.row.pos === 'chk' ? 'chk' : ad.row.tc);
    const name = quickName(ad.name).trim() || 'O‘yinchi';
    return { text: '🔍 SHASHKAPRO — RAQIB QIDIRILMOQDA\n\n👤 ' + name +
      '\n🏆 Reyting: ' + (Number.isFinite(rating) ? String(rating) : '—') +
      '\n⏱ Vaqt: ' + ad.row.tc + describeOpts(ad.row) +
      '\n' + quickMode(ad.row.tc) + '\n\n' + (ad.pending ? '⌛ O‘yin egasi avval mini-ilovaga kiradi.' : '🟢 Raqib kutilmoqda...'),
      reply_markup: { inline_keyboard: [[{ text: '🎮 O‘yinga qo‘shilish', url: link + '?startapp=lbf_' + ad.id, style:'success' }],
        ...(ad.origin ? (ad.pickTime ? [GROUP_TIMES.slice(0,3).map(tc=>({text:(tc===ad.row.tc?'✓ ':'')+tc,callback_data:'spq:tc:'+ad.id+':'+tc,style:tc===ad.row.tc?'primary':undefined})),GROUP_TIMES.slice(3).map(tc=>({text:(tc===ad.row.tc?'✓ ':'')+tc,callback_data:'spq:tc:'+ad.id+':'+tc,style:tc===ad.row.tc?'primary':undefined}))] : []) : []),
        ...(ad.origin ? [[{text:'⏱ '+ad.row.tc,callback_data:'spq:time:'+ad.id,style:'primary'},{text:'✕ Bekor qilish',callback_data:'spq:cancel:'+ad.id,style:'danger'}]] : [])] } };
  }
  function groupQuickCard(room, finished, meta) {
    const W = quickName(room.white.name), B = quickName(room.black.name);
    const d = finished && room.eloD;
    const side = (n, col, rt) => {
      const delta = d && d[col], next = d && d[col === 'white' ? 'we' : 'be'];
      return n + ' · ' + (Number.isFinite(next) && Number.isFinite(delta) ? next + ' (' + (delta >= 0 ? '+' : '−') + Math.abs(delta) + ')' : Number.isFinite(rt) ? String(rt) : '—');
    };
    const label = (CHK.is(room.opening) ? 'Checkers · ' : '') + quickMode(room.tc) + ' · ' + room.tc + (meta.total > 1 ? ' · ' + meta.game + '/' + meta.total : '');
    if (!finished) return { text: '🔴 SHASHKAPRO — JONLI EFIR\n\n' + label + '\n\n⚪ ' + side(W,'white',meta.we) + '\n⚫ ' + side(B,'black',meta.be) + '\n\n🟢 Raqib topildi!', reply_markup: { inline_keyboard: [[{text:'👁 Tomosha qilish',url:quickAppLink()+'?startapp='+room.id,style:'success'}]] } };
    const cancelled = ['abort','arena_cancel','quick_noshow'].includes(room.reason) || room.noshowBoth;
    const score = cancelled ? '—' : room.winner === 'white' ? '1 : 0' : room.winner === 'black' ? '0 : 1' : '½ : ½';
    const status = cancelled ? 'O‘yin bekor qilindi' : room.winner === 'draw' ? '🤝 Durang' : '🏆 G‘olib: ' + (room.winner === 'white' ? W : B);
    const why = cancelled ? '' : ({timeout:'Vaqt bo‘yicha',noshow:'Birinchi yurish qilinmadi',resign:'Taslim bo‘ldi',abandon:'Raqib chiqib ketdi'})[room.reason] || '';
    const seconds = Math.max(0, Math.floor((Date.now()-meta.at)/1000));
    const dur = Math.floor(seconds/60)+' daq '+seconds%60+' son';
    const kb = [];
    const finalRow = [{text:'🔄 Yangi o‘yin',callback_data:'spq:new',style:'success'}];
    if (room.quickArchiveKey) finalRow.push({text:'▶ O‘yinni ko‘rish',url:quickAppLink()+'?startapp=ar_'+room.quickArchiveKey,style:'primary'});
    kb.push(finalRow);
    return { cancelled, text:'🏁 SHASHKAPRO — NATIJA\n\n'+label+'\n\n⚪ '+side(W,'white',meta.we)+'\n⚫ '+side(B,'black',meta.be)+'\n\n'+score+' · '+status+(why?'\n'+why:'')+(!d?'\nReyting o‘zgarmadi':'')+'\n\n⏱ '+dur+' · '+Math.ceil((room.plies||0)/2)+' yurish\n👁 '+(room.quickViewers ? room.quickViewers.size : 0)+' ta tomoshabin', reply_markup:{inline_keyboard:kb} };
  }
  // har guruhdagi «O'yinga qo'shilish» havolasiga shu guruh kodi qo'shiladi: lbf_<ad>_g<chat raqami>
  function chatCard(card, ad, chat) {
    const m = /^-(\d{5,16})$/.exec(String(chat || '')); if (!m || !card || !card.reply_markup) return card;
    const tail = '?startapp=lbf_' + ad.id;
    return Object.assign({}, card, { reply_markup: { inline_keyboard: card.reply_markup.inline_keyboard.map(r => r.map(b => b.url && b.url.endsWith(tail) ? Object.assign({}, b, { url: b.url + '_g' + m[1] }) : b)) } });
  }
  // o'yin qaysi guruhga tegishli bo'lsa, karta faqat o'sha guruhda qoladi; qolganlari o'chiriladi.
  // keep: { [ad.id]: chat } — guruh tugmasi orqali kirilganda; aks holda buyruq bilan ochilgan e'lon o'z guruhida qoladi.
  function narrowAds(ads, keep) {
    return (ads || []).filter(ad => {
      const k = keep && keep[ad.id], chat = k === '*' ? null : (k || ad.origin || '');
      ad.messages = ad.messages.filter(x => { if (k === '*' || x.chat === chat) return true; deleteQuickAd(x.chat, x.mid); return false; });
      return ad.messages.length > 0;
    });
  }
  function editGroupQuick(ad, x) {
    const card = ad.card;
    if (!card) return;
    if (!quickGroupAllowed(x.chat)) {deleteQuickAd(x.chat,x.mid);return;}
    x.chain = (x.chain || Promise.resolve()).catch(()=>{}).then(async () => {
      if (ad.card !== card) return;
      for (let i=0;i<3;i++) {
        if (ad.card !== card) return;
        if (!quickGroupAllowed(x.chat)) {deleteQuickAd(x.chat,x.mid);return;}
        let r;
        const {cancelled,...payload}=chatCard(card,ad,x.chat);
        try { r = await tgCall('editMessageText',{chat_id:x.chat,message_id:x.mid,...payload}); } catch (_) { continue; }
        if (r && (r.ok || /message is not modified/i.test(r.description||''))) return;
        if (r && r.error_code===429) {
          await new Promise(resolve=>setTimeout(resolve,Math.max(1,Number((r.parameters||{}).retry_after)||1)*1000));
        } else break;
      }
      if (ad.card === card) console.log('[group quick edit] could not edit', x.chat, x.mid);
    });
  }
  function setGroupQuickCard(ads, card) {
    for (const ad of ads || []) { ad.card = card; ad.ended = card.text.startsWith('🏁'); for (const x of ad.messages) {stageQuick(ad,x,card);editGroupQuick(ad,x);} }
  }
  function takeQuickAds(...uids) { return uids.map(uid=>dropQuick(uid,true)).filter(Boolean); }
  function dropQuick(uid, keepAd = false) {
    const row = queue.get(uid);
    queue.delete(uid);
    const ad = row && row.groupAd;
    if (ad) {
      groupQuick.delete(ad.id);
      if (keepAd) ad.claimed = true;
      else { for (const x of ad.messages) deleteQuickAd(x.chat, x.mid); ad.messages.length = 0; }
    }
    for (const [id, ch] of challenges) if (ch.grp && ch.fromUid === uid) challenges.delete(id);
    return keepAd ? ad : null;
  }
  function groupQuickActive(ad) {
    return groupQuick.get(ad.id) === ad && Date.now() < ad.expires && (ad.pending || (queue.get(ad.uid) === ad.row && quickAvailable(ad.uid)));
  }
  const quickAdGroups = require('./quickadgroups');
  const quickGroupAllowed = chat => quickAdGroups.allowed(require('./store').db,chat);
  // natija rasmidagi «Keyingi turnir» qatori uchun: eng yaqin ochiq (ro'yxatdagi) turnir, 24 soat ichida
  global.__spNextTour = (exceptId) => { const now = Date.now(); let b = null; for (const t of tournaments.values()) if (t.id !== exceptId && !t.hiddenAt && t.status === 'reg' && t.startAt > now && t.startAt < now + 24 * 3600e3 && (!b || t.startAt < b.startAt)) b = t; return b ? { name: b.name, startAt: b.startAt, tc: b.tc } : null; };
  global.__spQuickGroupsChanged = () => {
    for(const ad of groupQuick.values()) ad.messages = ad.messages.filter(x=>{ if(quickGroupAllowed(x.chat)) return true; deleteQuickAd(x.chat,x.mid); return false; });
  };
  async function publishGroupQuick(ad) {
    const st = require('./store');
    const link = (process.env.TG_APP_LINK || process.env.APP_LINK || 'https://t.me/DraughtsPRObot/play').replace(/\/$/, '');
    const groups = quickAdGroups.selectedGroups(st.db);
    for (const chat of groups) {
      if (!groupQuickActive(ad) && !(ad.claimed && ad.card && !ad.ended)) break;
      if (!quickGroupAllowed(chat) || chat === ad.origin) continue;
      if ((groupQuickCd.get(chat) || 0) > Date.now()) continue;
      groupQuickCd.set(chat, Date.now() + GROUP_QUICK_COOLDOWN);
      try {
        const searchCard = groupQuickSearchCard(ad, link);
        const sentCard = ad.card || searchCard;
        const {cancelled,...payload}=chatCard(sentCard,ad,chat);
        const r = await tgCall('sendMessage', { chat_id: chat, disable_notification:true, ...payload });
        const mid = r && r.ok && r.result && r.result.message_id;
        if (mid) {
          if (quickGroupAllowed(chat) && (groupQuickActive(ad) || ad.claimed)) {
            const x = { chat, mid }; ad.messages.push(x);trackQuick(ad,x,ad.card||sentCard);
            if (ad.card && ad.card !== sentCard) editGroupQuick(ad,x);
          } else deleteQuickAd(chat, mid);
        }
        if (r && r.error_code === 429) {
          const wait = Math.max(1, Number((r.parameters || {}).retry_after) || 1);
          await new Promise(resolve => setTimeout(resolve, wait * 1000));
        }
      } catch (e) { console.log('[group quick]', e.message); }
    }
  }
  function scheduleGroupQuick(me, row) {
    if (!me.tg || row.stake || row.voice) return;
    const now = Date.now();
    if ((groupQuickUserCd.get(me.uid) || 0) > now) return;
    if (!quickAdGroups.selectedGroups(require('./store').db).length) return;
    groupQuickUserCd.set(me.uid, now + GROUP_QUICK_COOLDOWN);
    const ad = { id: 'q' + hex(12), uid: me.uid, name: quickName(me.name), row, expires: now + GROUP_QUICK_MS, messages: [] };
    row.groupAd = ad;
    groupQuick.set(ad.id, ad);
    setTimeout(() => { if (groupQuickActive(ad) || (ad.claimed && ad.card && !ad.ended)) publishGroupQuick(ad).catch(e => console.log('[group quick]', e.message)); }, GROUP_QUICK_DELAY).unref();
    setTimeout(() => {
      if (queue.get(ad.uid) === row) { dropQuick(ad.uid); toast(ad.uid, 'Raqib topilmadi. Qayta urinib ko‘ring'); push(); }
    }, GROUP_QUICK_MS).unref();
  }
  function closeCommandAd(ad) {
    if (!ad || groupQuick.get(ad.id) !== ad) return;
    if (queue.get(ad.uid) === ad.row) { dropQuick(ad.uid); push(); }
    else { groupQuick.delete(ad.id); for (const x of ad.messages) deleteQuickAd(x.chat,x.mid); ad.messages.length=0; }
  }
  function renderCommandAd(ad) {
    ad.card = groupQuickSearchCard(ad,quickAppLink());
    for (const x of ad.messages) editGroupQuick(ad,x);
  }
  // Telegram-origin offers remain pending until their authenticated owner enters the mini app.
  global.__spGroupCommand = async function(msg) {
    if (!msg || !msg.from || msg.from.is_bot || !msg.chat || !['group','supergroup'].includes(msg.chat.type)) return 'Faqat guruhda ishlaydi';
    const uid=String(msg.from.id), chat=String(msg.chat.id), now=Date.now();
    if (!/^-\d+$/.test(chat) || !/^\d+$/.test(uid)) return 'Guruh yoki foydalanuvchi noto‘g‘ri';
    if (!quickGroupAllowed(chat)) return 'Bu guruhda o‘yin e’lonlari admin tomonidan yoqilmagan';
    if (require('./mod.js').playText(uid)) return 'Hozir o‘yin ochib bo‘lmaydi';
    if (_liveRoomOf(uid) || (roomsApi.rooms && [...roomsApi.rooms.values()].some(r=>!r.finished&&r.white&&r.black&&[String(r.white.uid),String(r.black.uid)].includes(uid)))) return 'Avval davom etayotgan o‘yinni tugating';
    const existing=[...groupQuick.values()].find(a=>a.origin&&a.uid===uid&&groupQuickActive(a));
    if(existing) {
      // Do not create duplicate cards when the same user taps twice.
      if(existing.messages.some(x=>x.chat===chat)||existing.origin===chat)return 'Sizning yangi o‘yin taklifingiz shu guruhda mavjud';
      return 'Boshqa guruhda faol taklifingiz bor. Avval uni bekor qiling';
    }
    const cooldown=chat+':'+uid;
    if ((groupCommandCd.get(cooldown)||0)>now) return 'Bir ozdan keyin qayta bosing';
    groupCommandCd.set(cooldown,now+3000);
    // An explicit new group game replaces an old lobby search, not a running game.
    if(queue.has(uid)){dropQuick(uid);push();}
    const ad={id:'q'+hex(12),uid,name:quickName([msg.from.first_name,msg.from.last_name].filter(Boolean).join(' ')||msg.from.username),row:{uid,tc:'3+2',pos:'std',games:1,voice:false,stake:0},origin:chat,pending:true,expires:now+GROUP_QUICK_MS,messages:[]};
    ad.row.groupAd=ad; groupQuick.set(ad.id,ad); renderCommandAd(ad);
    const sentCard=ad.card;
    try {
      const {cancelled:_c,...pl}=chatCard(sentCard,ad,chat);
      const r=await tgCall('sendMessage',{chat_id:chat,disable_notification:true,...pl});
      const mid=r&&r.ok&&r.result&&r.result.message_id;
      if (!mid) {console.log('[shashkapro send]',r&&r.error_code,r&&r.description);closeCommandAd(ad);return 'Telegram xabarni yubormadi. Qayta bosing';}
      if (!quickGroupAllowed(chat)||(!groupQuickActive(ad)&&!ad.claimed)) {deleteQuickAd(chat,mid);if(!ad.claimed)closeCommandAd(ad);return '';}
      const x={chat,mid};ad.messages.push(x);trackQuick(ad,x,ad.card||sentCard);if(ad.card!==sentCard)editGroupQuick(ad,x);
    } catch(e) {console.log('[shashkapro send]',e.message);closeCommandAd(ad);return 'Xabar yuborilmadi. Qayta bosing';}
    setTimeout(()=>{if(groupQuick.get(ad.id)===ad)closeCommandAd(ad);},Math.max(0,ad.expires-Date.now())).unref();
    return '';
  };
  global.__spGroupCallback = async function(q) {
    const d=String(q.data||'').split(':');
    if(d[1]==='new') return global.__spGroupCommand({chat:q.message&&q.message.chat,from:q.from});
    const ad=groupQuick.get(d[2]);
    if(!ad||!ad.origin||!groupQuickActive(ad))return 'Taklif yopilgan';
    if(String(q.from&&q.from.id)!==ad.uid)return 'Faqat o‘yinni ochgan foydalanuvchi sozlay oladi';
    if(d[1]==='cancel'){closeCommandAd(ad);return 'Qidiruv bekor qilindi';}
    if(d[1]==='time'){ad.pickTime=!ad.pickTime;renderCommandAd(ad);return '';}
    if(d[1]==='tc'&&GROUP_TIMES.includes(d[3])){ad.row.tc=d[3];ad.pickTime=false;renderCommandAd(ad);push();return 'Vaqt: '+d[3];}
    return 'Noto‘g‘ri amal';
  };
  function activateCommandAd(c,ad) {
    const me=c.lb;
    if(!quickAvailable(me.uid)||require('./mod.js').playText(me.uid))return err(c,'Avval davom etayotgan o‘yinni tugating'),true;
    if(queue.has(me.uid))dropQuick(me.uid);
    ad.pending=false;ad.name=me.name;ad.pickTime=false;queue.set(me.uid,ad.row);renderCommandAd(ad);
    const other=[...queue.values()].find(x=>x.uid!==me.uid&&x.tc===ad.row.tc&&x.pos==='std'&&x.games===1&&!x.voice&&!x.stake&&quickAvailable(x.uid)&&!quickBlocked(me.uid,x.uid)&&!require('./mod.js').playText(x.uid));
    if(other){const ads=narrowAds(takeQuickAds(other.uid,me.uid));makeMatch({uid:other.uid,name:connsOf(other.uid)[0].lb.name},{uid:me.uid,name:me.name},ad.row.tc,'quick',{pos:'std',games:1,voice:false,stake:0,groupAds:ads});}
    else {push();toast(me.uid,'Raqib kutilmoqda');publishGroupQuick(ad).catch(e=>console.log('[group command]',e.message));}
    return true;
  }
  function joinGroupQuick(c, id, chat) {
    const me = c.lb, ad = groupQuick.get(id);
    if (!ad || !groupQuickActive(ad)) { err(c, 'Qidiruv tugagan yoki raqib topilgan'); return true; }
    if (!me.tg) { err(c,'Telegram hisobingiz bilan kiring'); return true; }
    if (me.uid === ad.uid) {
      if(ad.origin&&ad.pending)return activateCommandAd(c,ad);
      if(ad.origin){toast(me.uid,'Raqib kutilmoqda');push();return true;}
      err(c,'Bu o‘zingizning taklifingiz');return true;
    }
    if(ad.pending){err(c,'O‘yin egasi hali mini-ilovaga kirmagan. Keyinroq qayta bosing');return true;}
    if (!quickAvailable(me.uid) || quickBlocked(ad.uid, me.uid) || require('./mod.js').playText(ad.uid)) { err(c, 'Bu o‘yinga hozir qo‘shilib bo‘lmaydi'); return true; }
    const host = connsOf(ad.uid)[0].lb;
    const opts = ad.row;
    // Claim synchronously before opening the room; subsequent clicks cannot claim it again.
    // guruh kodi bo'lsa — o'yin faqat o'sha guruhda; eski havola (kodsiz) — hozirgidek hamma joyda
    const via = chat && ad.messages.some(x => x.chat === chat) ? chat : (ad.origin || '*');
    const ads = narrowAds(takeQuickAds(ad.uid, me.uid), { [ad.id]: via });
    makeMatch({ uid: host.uid, name: host.name }, { uid: me.uid, name: me.name }, opts.tc, 'quick', {...opts, groupAds:ads});
    return true;
  }
  const challenges = new Map();  // id -> { id, fromUid, fromName, toUid, tc, at }
  // Stollar (playok kabi): egasi stol ochadi (vaqt, tikish), boshqasi bo'sh joyga o'tiradi, ikkalasi «Tayyor» — o'yin
  const tables = new Map(); let tblNo = 0;
  const TBL_ELO = [0, 1100, 1200, 1300, 1500, 1800];
  // 📨 oflayn do'stga bot orqali taklif: Telegram xabar + «O'ynash» tugmasi (startapp=lbf_<id>), 10 daqiqa amal qiladi
  const BINV_TTL = 10 * 60000, binvCd = new Map();
  async function botInvite(c, me, m) {
    const st = require('./store'), us = st.users(), to = String(m.toUid), mine = String(me.uid);
    const a = us[mine] || {}, b = us[to];
    if (!b) return err(c, 'O‘yinchi topilmadi');
    if (!(a.friends || []).includes(to)) return err(c, 'O‘yinchi hozir onlayn emas. Bot orqali taklifni faqat do‘stlarga yuborish mumkin');
    if ((a.blocked || []).includes(to)) return err(c, 'Avval blokdan chiqaring');
    if ((b.blocked || []).includes(mine)) return err(c, 'Bu o‘yinchi takliflarni qabul qilmaydi');
    { const cd = rejCd.get(mine + '>' + to); if (cd && cd > Date.now()) return err(c, (b.name || 'O‘yinchi') + ' taklifingizni rad etdi. Qayta taklif ' + Math.ceil((cd - Date.now()) / 60000) + ' daqiqadan keyin'); }
    { const cd = binvCd.get(mine + '>' + to); if (cd && cd > Date.now()) return err(c, 'Bu do‘stingizga bot orqali taklif ' + Math.ceil((cd - Date.now()) / 60000) + ' daqiqadan keyin yuborish mumkin'); }
    const appLink = (process.env.TG_APP_LINK || process.env.APP_LINK || 'https://t.me/DraughtsPRObot/play').replace(/\/$/, '');
    const fr = { id: 'f' + hex(4), fromUid: me.uid, fromName: me.name, toUid: to, tc: tcOf(m.tc), opts: cleanOpts(m), at: Date.now() };
    if (fr.opts && fr.opts.stake) fr.opts.stake = 0;   // bot orqali taklifda tikish yo'q
    binvCd.set(mine + '>' + to, Date.now() + BINV_TTL);
    friends.set(fr.id, fr);
    let r = null;
    try {
      r = await tgCall('sendMessage', { chat_id: Number(to), text: me.name + ' sizni shashka o‘yiniga taklif qilyapti · ' + fr.tc + describeOpts(fr.opts || {}) + '\nTaklif 10 daqiqa amal qiladi.', reply_markup: { inline_keyboard: [[{ text: 'O‘ynash', url: appLink + '?startapp=lbf_' + fr.id }]] } });
    } catch (e) {}
    if (!r || !r.ok) { friends.delete(fr.id); binvCd.delete(mine + '>' + to); push(); return err(c, 'Xabar yetib bormadi: do‘stingiz botni ishga tushirmagan yoki bloklagan'); }
    fr.msgId = r.result && r.result.message_id;
    toast(me.uid, 'Taklif bot orqali yuborildi. ' + (b.name || 'Do‘stingiz') + ' kirishini kuting (10 daqiqa)');
    setTimeout(() => { if (friends.get(fr.id) === fr) { friends.delete(fr.id); toast(fr.fromUid, (b.name || 'Do‘stingiz') + ' taklifga javob bermadi'); if (fr.msgId) tgCall('deleteMessage', { chat_id: Number(to), message_id: fr.msgId }).catch(() => {}); push(); } }, BINV_TTL);
    push();
  }
  const rejCd = new Map();   // 🚫 rad etilgan taklif: o'sha o'yinchiga 5 daqiqa qayta taklif yo'q
  setInterval(() => { const n = Date.now(); for (const [k, v] of rejCd) if (v < n) rejCd.delete(k); }, 10 * 60000).unref();
  const eloOf = uid => { try { return Number((require('./store').users()[String(uid)] || {}).elo) || 1000; } catch (e) { return 1000; } };
  const tblOf = uid => [...tables.values()].find(t => t.host.uid === uid || (t.guest && t.guest.uid === uid));
  const pubTbl = t => ({ id: t.id, no: t.no, host: t.host, guest: t.guest, tc: t.tc, stake: t.stake, pos: t.pos, minElo: t.minElo, ready: Object.keys(t.ready), playing: !!t.playing, roomId: t.roomId || null, games: t.games, simple: !!t.simple, rated: t.rated !== false, color: t.color || 'random' });
  const tournaments = new Map(); // tid -> t
  const callAt = new Map();      // 📣 klub chaqirig'i: cid -> oxirgi vaqt (10 daqiqada bir marta)
  global.__tRunning = () => { for (const t of tournaments.values()) if (t.status === 'running') return true; return false; };   // 🌐 lidraughts: turnir paytida yangi chaqiruv yo'q
  // ---- Turnirlarni faylga saqlash (qayta ishga tushganda yo'qolmasligi uchun) ----
  const T_FILE = path.join(__dirname, 'tournaments.json');
  const _rep = (k, v) => v instanceof Map ? { __map: [...v] } : v instanceof Set ? { __set: [...v] } : v;
  const _rev = (k, v) => v && v.__map ? new Map(v.__map) : v && v.__set ? new Set(v.__set) : v;
  const groupDirectory=require('./groupdirectory').create(require('./store'),tgCall);
  let groupRefreshBusy=false;function refreshGroupDirectory(force=false){if(groupRefreshBusy)return;groupRefreshBusy=true;groupDirectory.refresh(force).then(changed=>{if(changed)push();}).catch(e=>console.log('[groups]',e.message)).finally(()=>{groupRefreshBusy=false;});}
  let lastTournamentFile = null;
  let archiveEpoch=Date.now();

  // Tugagan turnir matni eslab qolinadi: ilgari har 5 soniyada hamma eski turnir qayta yozilardi (server qotardi).
  // Yangi tugagani (15 daqiqa) doim, eskisi — belgilari o'zgarsa yoki 2–4 daqiqada bir qayta yasaladi; server o'chayotganda hammasi.
  const tText = new WeakMap(); let tSaving = false, tGen = 0;
  const tStr = t => JSON.stringify(t, (k, v) => k === 'timer' ? undefined : _rep(k, v));
  function tCached(t, all) {
    const now = Date.now();
    if (t.status !== 'finished' || now - (t.finishedAt || now) < 900000) return tStr(t);
    const ch = t.chat || [], k = [ch.length, ch.length ? ch[ch.length - 1].id : '', t.hiddenAt || 0, (t.payReg || []).length, (t.awards || []).length, t.pin ? 1 : 0, t.chatOff ? 1 : 0, t.name, t.players ? t.players.size : 0, Object.keys(t).length].join('|');
    const c = tText.get(t); if (c && !all && c.k === k && now < c.till) return c.s;
    const s = tStr(t); tText.set(t, { k, s, till: now + 120000 + Math.random() * 120000 }); return s;
  }
  function saveTournaments(all) {
    if (!tReady) return;
    try {
      const items = [];
      for (const t of tournaments.values()) {
        if (t.status !== 'reg' && t.status !== 'finished' && !(t.status==='running'&&(t.type==='arena'||(!t.mix&&(!t.type||t.type==='swiss'))))) continue;
        /*TSAVE1*/ try { const s = tCached(t, all === true); items.push(s === undefined ? 'null' : s); } catch (e) {}
      }
      const _s = '[' + items.join(',') + ']';
      if (lastTournamentFile !== _s) {
        if (all === true) { tGen++; fs.writeFileSync(T_FILE + '.tmp', _s); fs.renameSync(T_FILE + '.tmp', T_FILE); lastTournamentFile = _s; } /*TSAVE2*/
        else if (!tSaving) {   // diskka yozish o'yinlarni to'xtatmasin
          tSaving = true; const gen = tGen;   // o'chish paytidagi yangi nusxa ustiga eskisi tushmasin
          fs.promises.writeFile(T_FILE + '.bg', _s).then(() => { if (gen === tGen) { fs.renameSync(T_FILE + '.bg', T_FILE); lastTournamentFile = _s; } }).then(null, e => console.log('[turnir] faylga yozish xato:', e.message)).finally(() => { tSaving = false; });
        }
      }
      if (tReady) { try { const _st = require('./store'); if (_st.db.tSave !== _s) { _st.db.tSave = _s; _st.saveSection('tSave'); } } catch (e) { console.log('[turnir] bazaga saqlash xato:', e.message); } }
    } catch (e) { console.log('[turnir] saqlashda xato:', e.message); }
  }
  try { for (const t of JSON.parse(fs.readFileSync(T_FILE, 'utf8'), _rev)) tournaments.set(t.id, t); } catch (e) {}
  console.log('[turnir] yuklandi:', tournaments.size); /*TSAVE3*/
  var tReady = false;
  function tFix() { /*TFIX2*/
    const now = Date.now();
    for (const t of tournaments.values()) if (t.type === 'arena' && t.status === 'running') {
      t.cur = (t.cur || []).filter(b => {
        const r = roomsApi.get(b.roomId);
        return !b.done && r && r.arena && !r.finished && r.white && r.black &&
          String(r.white.uid) === String(b.white) && String(r.black.uid) === String(b.black);
      });
      const busy = new Set();
      for (const b of t.cur) {
        roomToBoard.set(b.roomId, { t, b });
        busy.add(String(b.white)); busy.add(String(b.black));
        if (roomsApi.get(b.roomId).plies < 2) watchArenaOpening(t, b);
      }
      for (const p of t.players.values()) { p.busy = busy.has(String(p.uid)); if (!p.busy) p.waitingSince = now; }
    }
  }
  function restoreSwiss(t,now){
    const boards=Array.isArray(t.cur)?t.cur:[];t.timer=null;let missing=0;
    for(const b of boards){if(b.done)continue;const r=roomsApi.get(b.roomId);if(!r||r.finished||!r.white||!r.black||String(r.white.uid)!==String(b.white)||String(r.black.uid)!==String(b.black)){missing++;continue;}roomToBoard.set(b.roomId,{t,b});}
    t.recoveryBlocked=missing>0||!boards.length;
    if(t.recoveryBlocked){console.log('[swiss recovery] requires review',t.id,missing);return;}
    if(boards.every(b=>b.done)){if(t.round>=t.rounds||[...t.players.values()].filter(p=>!p.withdrawn).length<2){finishT(t);return;}const delay=Math.max(1000,(t.nextAt||now+(t.interval||NEXT_ROUND_MS))-now);t.nextAt=now+delay;t.timer=setTimeout(()=>{if(t.status==='running')startRound(t);},delay);}
    else t.timer=setTimeout(()=>checkNoShows(t,t.round),NOSHOW_MS);
    if(t.timer&&t.timer.unref)t.timer.unref();
  }
  function tLoad() {
    const st = require('./store');
    if (!st.isReady() || (roomsApi.restore && !roomsApi.restore())) {
      setTimeout(tLoad, 500);
      return;
    }
    if (!tournaments.size && typeof st.db.tSave === 'string') {
      try { for (const t of JSON.parse(st.db.tSave, _rev)) tournaments.set(t.id, t); }
      catch (e) { console.log('[turnir] bazadan o‘qish xato:', e.message); }
    }
    tFix();
    tReady = true;
    for(const t of tournaments.values())if(t.status==='running'&&!t.mix&&(!t.type||t.type==='swiss'))restoreSwiss(t,Date.now());
    push();
  }
  setTimeout(tLoad, 0);
  setInterval(() => saveTournaments(), 5000);
  require('./store').onShutdown(() => { tSaving = true; saveTournaments(true); });
  const roomToBoard = new Map(); // roomId -> { t, b }
  const roomToSeries = new Map();
  const simuls = new Map();       // sid -> simul
  const roomToSimul = new Map();  // roomId -> { sm, g } // roomId -> { s, w, k }  (o'yinchilar orasidagi seriya)

  let pushTimer = null;

  const lbClients = () => [...clients.values()].filter(c => c.lb);
  const connsOf = uid => lbClients().filter(c => c.lb.uid === uid);
  const toast = (uid, text) => connsOf(uid).forEach(c => send(c.ws, { type: 'lbToast', text }));
  const err = (c, message) => send(c.ws, { type: 'error', message });
  const sendUid = (uid, data) => connsOf(uid).forEach(c => send(c.ws, data));

  // ---------- holat ----------
  function botX(u) { try { const d = require('./store').db; return { n: (d.botNames || {})[u], a: !!(d.botAv || {})[u] }; } catch (e) { return {}; } }
  function botElo(u) { try { const _d = require('./store').db; if (_d && _d.botElo && !_d.botEloKK2500 && _d.botElo.bot_kingkong && _d.botElo.bot_terminator) { _d.botEloKK2500 = true; _d.botElo.bot_kingkong.elo = 2500; _d.botElo.bot_terminator.elo = 2400; } const m = _d.botElo; return (m && m[u] && m[u].elo) || 0; } catch (e) { return 0; } }
  function playersList(skipPresence) {
    const seen = new Map();
    for (const c of lbClients()) {
      const p = seen.get(c.lb.uid);
      if (!p) { let su = null; try { su = require('./store').users()[String(c.lb.uid)]; } catch (e) {} const _bd = c.isBot ? botAny(c.lb.uid) : null; seen.set(c.lb.uid, { uid: c.lb.uid, name: c.lb.name, busy: !!c.lb.inRoom, elo: guests.isGuest(c.lb.uid) ? null : (c.isBot ? botElo(c.lb.uid) : 0) || (su && su.elo) || 1000, gems: (su && su.diamonds) || 0, wins: (su && su.wins) || 0, hasAv: !!(su && require('./store').avOf(su)) || (!!c.isBot && !!botX(c.lb.uid).a), bot: !!c.isBot, prem: !!(su && require('./store').isPremium(su)), ...((_bd && _bd.adm && !dragOpen()) ? { adm: 1 } : {}) }); }   // adm: 1 — ro'yxatda faqat adminga ko'rinadi
      else { p.busy = p.busy && !!c.lb.inRoom; if (c.isBot) { p.elo = botElo(c.lb.uid) || p.elo; const x = botX(c.lb.uid); p.hasAv = !!x.a; if (x.n) p.name = x.n; } }
    }
    const _out = [...seen.values()].filter(p => !economy.isHidden(p.uid));
    { const _i = require('./intlroom.js'); for (const p of _out) if (!p.busy && _i.active(String(p.uid))) p.busy = true; }   // 100 katakli o'yinda
    if (skipPresence !== true) { try { _enrichPresence(_out); } catch (e) {} }
    return _out;
  }

  // Buxgols = raqiblar ochkolari yig'indisi.
  // Zonneborn-Berger (SB) = yutgan raqiblar ochkosi + durang raqiblar ochkosining yarmi.
  function swissStats(t, p) {
    let buch = 0, sb = 0;
    for (const r of (p.res || [])) {
      const o = t.players.get(r.opp);
      if (!o) continue;
      buch += o.score;
      sb += (r.basePts == null ? r.pts : r.basePts) * o.score;
    }
    return { buch: Math.round(buch * 100) / 100, sb: Math.round(sb * 100) / 100 };
  }

  function standings(t) {
    const arr = [...t.players.values()].map(p => {
      const st = swissStats(t, p);
      const rs = p.res || [];
      const _e = eloOf(p.uid); if (p.elo0 == null && t.status === 'running') p.elo0 = _e;
      return { uid: p.uid, name: p.name, elo: _e, d: (t.rated !== false && p.elo0 != null) ? (p.elo1 != null ? p.elo1 : _e) - p.elo0 : null, score: p.score, joinedRound:p.joinedRound||1, buch: st.buch, sb: st.sb, fire: t.fire===true&&(p.streak||0)>=2, games: rs.filter(x => !x.bye).length, withdrawn: p.withdrawn, grid: rs.map(x => ({ rd: x.rd || 0, pts: x.pts, rid: x.rid || null, bye: !!x.bye, opp: x.opp || null, col: x.col || null })) };
    });
    // Lichess tartibi: ochko, keyin SB, keyin Buxgols
    arr.sort((a,b)=>swissRules.compare(a,b,t.bhFirst===true));
    return arr;
  }

  // turnirdagi samaradorlik: raqiblar o'rtacha reytingi + 400·(G−M)/O
  function arenaPerf(p) { const n = p.games || 0; if (!n || !p.oppSum) return 0; return Math.round(p.oppSum / n + 400 * ((p.wins || 0) - (p.losses || 0)) / n); }
  function bhN(uid) { try { const u = require('./store').users()[String(uid)]; return u && u.bhunt ? u.bhunt.length : 0; } catch (e) { return 0; } }
  function arenaStandings(t) {
    const online = new Set(lbClients().map(c => c.lb.uid));
    const arr = [...t.players.values()].map(p => ({
      uid: p.uid, name: p.name, score: p.score, buch: 0, withdrawn: p.withdrawn, bot: !!p.bot,
      games: p.games, wins: p.wins, fire: !t.mixArena && p.streak >= ARENA_FIRE_AFTER, busy: p.busy, at: p.lastScoreAt, on: !!(p.bot || online.has(p.uid)),   // on: ilovada (juftlash mumkin)
      elo: olyElo(p.uid), d: p.elo0 ? olyElo(p.uid) - p.elo0 : 0, sheet: (p.sheet || '').slice(-120), perf: arenaPerf(p), bh: bhN(p.uid),
      hallEpoch: p.hallEpoch || 0, ready: !p.withdrawn && !p.busy && arenaHallReady(t,p)
    }));
    // lidraughts: ochko, teng bo'lsa turnirdagi samaradorlik (performance), keyin shu ochkoga birinchi yetgan
    // o'yin boshlanmagan bo'lsa — reyting bo'yicha, keyin ochko/samaradorlik bo'yicha
    const played = arr.some(x => x.games > 0 || x.score > 0);
    if (!played) arr.sort((a, b) => b.elo - a.elo || a.name.localeCompare(b.name));
    else arr.sort((a, b) => b.score - a.score || b.perf - a.perf || a.at - b.at || a.name.localeCompare(b.name));
    return arr;
  }

  // 🛡 o'yinchining shu turnirdagi jamoasi (viloyat nomi yoki klub id): qo'shilganda tanlanadi, turnir boshlangach o'zgarmaydi
  function clubOnline(o) { if (o) { const on = new Set(lbClients().map(c => String(c.lb.uid))); for (const x of o.members) if (on.has(String(x.uid)) && !economy.isHidden(x.uid)) x.on = 1; } return o; }
  const isTeam = t => !t.mixArena && !t.mix && (!!t.flag || (t.clubIds || []).length > 1);
  function teamOf(t, uid) {
    uid = String(uid); const k = t.tm && t.tm[uid];
    if (k && (t.status !== 'reg' || !t.flag)) return k;
    let v = ''; if (t.flag) { const b = require('./flags.js').badge(uid); v = b ? b.reg : ''; } else if ((t.clubIds || []).length) v = clubsApi.clubOfIn(uid, t.clubIds) || '';
    if (v && t.status === 'running') (t.tm = t.tm || {})[uid] = v;
    return v;
  }
  // 🔕 turnir ketayotganda uning o'yinchilariga o'yin taklifi bormaydi (pauzadagi yoki chiqqaniga boradi)
  function tourBusy(uid) { uid = String(uid); for (const t of tournaments.values()) if (t.status === 'running') { const p = t.players.get(uid); if (p && !p.withdrawn) return true; } return !!(pairSvc && pairSvc.playing(uid)); }
  function dropBusyInvites() {
    let n = 0; for (const [id, x] of challenges) if (!x.rm && /^\d+$/.test(String(x.toUid)) && tourBusy(x.toUid)) { challenges.delete(id); n++; if (!x.grp) toast(x.fromUid, 'O‘yinchi hozir turnirda'); }
    if (n) push(); try { require('./mgplay.js').dropInvites(tourBusy); } catch (e) {}
  }
  setInterval(dropBusyInvites, 2000).unref();
  // turnir ichidan jamoaga so'rov: qabul qilinsa, o'yinchi o'sha turnirga o'zi yoziladi
  const joinFor = new Map();
  function enrol(uid, name, t, cid) {
    if (!t || t.hiddenAt || t.status === 'finished' || t.ending || !(t.clubIds || []).includes(cid) || !clubsApi.inside(uid, cid)) return false;
    if (t.players.has(uid)) return false;
    if (t.minGames && ratedGames(uid) < t.minGames) return false;
    if (t.players.size >= (t.type === 'arena' ? ARENA_MAX_PLAYERS : MAX_T_PLAYERS)) return false;
    if (t.status === 'running' && !connsOf(uid).length) return false;   // ilovada yo'q odam ketayotgan turnirga majburan qo'shilmaydi
    if (t.type !== 'arena' && t.status === 'running' && !swissRules.lateJoin(t)) return false;
    pickTeam(t, uid, cid); const me2 = { uid, name };
    if (t.type === 'arena') t.players.set(uid, newArenaPlayer(me2));
    else { const p = newPlayer(me2); if (t.status === 'running') { p.elo0 = eloOf(uid); p.joinedRound = t.round + 1; } t.players.set(uid, p); }
    saveTournaments(); toast(uid, 'Siz «' + clubsApi.nameOf(cid) + '» jamoasi uchun turnirga yozildingiz: ' + t.name); return true;
  }
  function enrolWaiting(cid) { for (const [k, v] of joinFor) if (v.cid === cid) { if (Date.now() - v.at > 864e5) joinFor.delete(k); else if (clubsApi.inside(v.uid, cid)) { joinFor.delete(k); enrol(v.uid, v.name, tournaments.get(v.tid), cid); } } }
  function pickTeam(t, uid, cid) { if (t.flag || !(t.clubIds || []).length || (t.status !== 'reg' && t.tm && t.tm[uid])) return; cid = String(cid || ''); if (t.clubIds.includes(cid) && clubsApi.inside(uid, cid)) (t.tm = t.tm || {})[uid] = cid; }
  // jamoa sahifasidagi turnir qatori; tugagan turnir jadvali o'zgarmaydi — bir marta hisoblanadi
  const tourCache = new WeakMap();
  function tourTeams(t) {
    if (t.status === 'finished' && tourCache.has(t)) return tourCache.get(t);
    let R = []; try { R = t.flag ? require('./flags.js').regStandings(t.type === 'arena' ? arenaStandings(t) : standings(t), regOfT(t), leadOf(t)).map(r => ({ id: 'reg_' + String(r.k).toLowerCase(), name: r.r, col: r.c, score: r.score, n: r.n })) : clubStandings(t).map(x => ({ id: x.id, name: x.name, col: x.col, score: x.score, n: x.players })); } catch (e) {}
    if (t.status === 'finished') tourCache.set(t, R); return R;
  }
  function tourRow(t, cid) { const R = tourTeams(t), i = R.findIndex(x => x.id === cid); return { id: t.id, name: t.name, type: t.type === 'arena' ? 'arena' : 'swiss', tc: t.tc, pos: t.pos || 'std', status: t.status, startAt: t.startAt || 0, at: t.finishedAt || 0, dur: t.durationMin || 0, rounds: t.roundsWanted || t.rounds || 0, prize: t.prize || 0, n: t.players.size, place: i + 1, score: i < 0 ? 0 : R[i].score, teams: R.slice(0, 8) }; }
  function clubTours(cid) {
    const reg = /^reg_/.test(cid), A = [...tournaments.values()].filter(t => !t.hiddenAt && ((t.clubIds || []).includes(cid) || (reg && t.flag)));
    return { open: A.filter(t => t.status !== 'finished').sort((a, b) => (a.startAt || 0) - (b.startAt || 0)).slice(0, 10).map(t => tourRow(t, cid)), fin: A.filter(t => t.status === 'finished').sort((a, b) => (b.finishedAt || b.startAt || 0) - (a.finishedAt || a.startAt || 0)) };
  }
  const regOfT = t => u => teamOf(t, u), leadOf = t => t.lead || 5;
  function clubStandings(t) {
    if (!t.clubIds || !t.clubIds.length) return [];
    const st = t.type === 'arena' ? arenaStandings(t) : standings(t);
    const by = new Map(t.clubIds.map(id => [id, []]));
    for (const p of st) { const cid = teamOf(t, p.uid); if (by.has(cid)) by.get(cid).push({ uid: p.uid, name: p.name, s: +p.score || 0, e: olyElo(p.uid) || 0 }); }
    const out = [...by].map(([id, a]) => {
      const top = a.slice().sort((x, y) => y.s - x.s).slice(0, leadOf(t));                    // eng yaxshi 5 o'yinchi ochkosi
      const score = Math.round(top.reduce((s, x) => s + x.s, 0) * 10) / 10;
      const rsum = a.slice().sort((x, y) => y.e - x.e).slice(0, leadOf(t)).reduce((s, x) => s + x.e, 0);   // ⚔ eng yaxshi 5 reyting yig'indisi
      const lg = clubsApi.logoOf(id);
      return { id, col: (clubsApi.tag(id) || {}).rc || '', hasImg: lg.hasImg, iv: lg.iv, name: clubsApi.nameOf(id), players: a.length, score, rsum, elo: clubsApi.eloOf(id),
        top: top.map(x => ({ uid: x.uid, name: x.name, score: x.s })),
        avg: Math.round(score / Math.max(1, top.length) * 10) / 10 };                  // o'rtacha — a'zo soni ta'sir qilmasligi uchun
    });
    // standart saralash (viloyatlar bilan bir xil): ochko → eng yaxshi 5 reyting yig'indisi → ishtirokchi soni
    return out.sort((a, b) => b.score - a.score || b.rsum - a.rsum || b.players - a.players);
  }

  function promoInfo() {
    const st = require('./store');
    if (!st.db.promoEnd) { st.db.promoEnd = Date.now() + 10 * 86400000; st.save(); }
    return { end: st.db.promoEnd, on: Date.now() < st.db.promoEnd };
  }
  // 🛡 turnir kartasining har bir og'ir qismi alohida: biri xato bersa ham turnir ro'yxatdan yo'qolmaydi
  function plainStandings(t) {
    return [...t.players.values()].map(p => ({ uid: p.uid, name: String(p.name || '?'), score: +p.score || 0, buch: 0, withdrawn: !!p.withdrawn, bot: !!p.bot,
      games: p.games || 0, wins: p.wins || 0, fire: false, busy: !!p.busy, at: p.lastScoreAt || 0, on: false, elo: 0, d: 0, sheet: String(p.sheet || '').slice(-120), perf: 0, bh: 0 }))
      .sort((a, b) => b.score - a.score);
  }
  function pubT(t) {
    const st = safePart('pubT-standings', () => t.type === 'arena' ? arenaStandings(t) : standings(t), null) || safePart('pubT-plain', () => plainStandings(t), []);
    return {
      id: t.id, name: t.name, tc: t.tc, status: t.status, finishedAt:t.finishedAt||0, recoveryBlocked:!!t.recoveryBlocked, pos: t.pos || 'std', game: t.game || 'sh', mixArena: !!t.mixArena,
      roundsWanted: t.roundsWanted || 0, interval: t.interval || 0, canLateJoin: safePart('pubT-latejoin', () => swissRules.lateJoin(t), false),
      // 🪙 tanga taqsimoti — faqat turnir tugagach (ilovada ham ko'rinsin, nafaqat Telegramdagi posterda)
      pay: t.status === 'finished' ? { grp: t.payRegSum || [], top: t.payTop || [], mem: (t.payReg || []).filter(x => x.amt > 0).slice(0, 40) } : null,
      type: t.type || 'swiss', durationMin: t.durationMin || 0, awards: t.awards || [], prize: t.prize || 0, places: t.places || 0, berserk: t.type === 'arena' ? t.berserk !== false : (!t.mix && (!t.type || t.type === 'swiss') && t.berserk === true), rated: t.rated !== false, tc: t.tc || "", pos: t.pos || "std", startAt: t.startAt || 0, endAt: t.endAt || 0, ending: !!t.ending,
      creatorUid: t.creatorUid, creatorName: t.creatorName, created: t.created || 0, sponsors: (t.sponsors || []).slice(-10), clubIds: t.clubIds || [], clubs: safePart('pubT-clubs', () => clubStandings(t), []),
      round: t.round, rounds: t.rounds, waitingOnline: t.status === 'running' && !!t.mixWaitUntil, nextAt: t.nextAt || 0,
      lead: leadOf(t), team: isTeam(t),
      players: t.flag ? safePart('pubT-badges', () => st.map(p => Object.assign({}, p, require('./flags.js').badgeOf(teamOf(t, p.uid), p.uid) || {})), st) : (t.clubIds || []).length > 1 ? safePart('pubT-teams', () => st.map(p => { const k = teamOf(t, p.uid); return k ? Object.assign({}, p, { cid: k }, clubsApi.tag(k) || {}) : p; }), st) : st,
      flag: !!t.flag, fire: t.fire===true, desc: t.desc || '', rec: t.rec || null, regs: t.flag ? safePart('pubT-regs', () => require('./flags.js').regStandings(st, regOfT(t), leadOf(t)).map(r => ({ r: r.r, k: r.k, c: r.c, n: r.n, score: r.score, rsum: r.rsum, best: r.best, cap: r.cap, top: (r.all || r.top || []).slice(0, 40).map(x => ({ uid: x.uid, name: x.name, score: x.score, elo: x.elo, av: !!x.av })) })), []) : [],   // hamma a'zo (dastlabki 5 tasi hisobga kiradi)
      minGames: t.minGames || 0, mix: t.mix || null,
      boards: safePart('pubT-boards', () => (t.cur || []).map(b => ({
        board: b.board, roomId: b.roomId, white: b.white, black: b.black,
        whiteName: t.players.get(b.white)?.name || '?', blackName: t.players.get(b.black)?.name || '?',
        whiteElo: t.type === 'arena' ? olyElo(b.white) : 0, blackElo: t.type === 'arena' ? olyElo(b.black) : 0, bb: !!b.bb,
        done: b.done, winner: b.winner || null, g: b.g || null, noShow: b.noShow || null
      })), []),
      bye: t.curBye || null, hist: (t.hist || []).slice(-40), chat: (t.chat || []).slice(-60), pin: t.pin || null, remind: t.remind || [], chatOff: !!t.chatOff
    };
  }

  function friendState(uid, onSet) {
    let st, us;
    try { st = require('./store'); us = st.users(); } catch (e) { return { friends: [], freqIn: [] }; }
    const u = us[String(uid)] || {};
    if (us[String(uid)] && Date.now() - (u.lastSeen || 0) > 60000) u.lastSeen = Date.now();   // 🕒 lobbida turgan — oxirgi kirish
    const on = onSet || new Set(lbClients().map(x => String(x.lb.uid)));
    return {
      friends: (u.friends || []).map(id => { const f = us[id] || {}; return { uid: id, name: f.name || '?', elo: f.elo || 1000, gems: f.diamonds || 0, hasAv: !!st.avOf(f), online: on.has(id), ls: f.lastSeen || 0 }; }),
      freqIn: (u.fReq || []).map(id => { const f = us[id] || {}; return { uid: id, name: f.name || '?', hasAv: !!st.avOf(f) }; }),
      blocked: (u.blocked || []).slice()
    };
  }

  // ⚡ Holat yuborish: umumiy qism (turnirlar, o'yinchilar, simul, stollar) BIR MARTA hisoblanib, bir marta JSON qilinadi,
  // har kishiga faqat o'zining kichik qismi qo'shiladi. Avval har bir mijoz uchun hammasi qaytadan hisoblanardi (N² — turnirda qotish sababi).
  function smCanManage(sm,uid){return !!sm&&(String(sm.hostUid)===String(uid)||economy.isAdmin(uid));}
  function smRequests(sm){return Array.isArray(sm.requests)?sm.requests:(sm.requests=[]);}
  function smPrivate(uid){
    const out={};
    for(const sm of simuls.values()){
      if(!sm.master||sm.test||sm.status!=='reg')continue;
      const requests=smRequests(sm),mine=requests.some(p=>String(p.uid)===String(uid)),remind=(sm.subscribers||[]).includes(String(uid));
      const own=sm.players.get(String(uid));
      if(mine||remind||own||smCanManage(sm,uid))out[sm.id]={pending:mine,remind,ready:!!(own&&own.ready),...(smCanManage(sm,uid)?{requests}: {})};
    }
    return out;
  }
  function smDecision(sm,uid,accept){
    const req=smRequests(sm),idx=req.findIndex(p=>String(p.uid)===String(uid));
    if(idx<0)return 'So‘rov topilmadi';
    if(accept){
      if(sm.players.size>=sm.max)return 'Joylar to‘lgan';
      const elo=eloOf(uid);
      if((sm.minElo&&elo<sm.minElo)||(sm.maxElo&&elo>sm.maxElo))return 'Reyting talabga mos emas';
      sm.players.set(String(uid),{...req[idx],uid:String(uid),elo,ready:false});
    }
    req.splice(idx,1);return '';
  }
  // 🛡 Zal holati hech qachon to'liq yo'qolmasin: biror qism xato bersa, o'sha qism bo'sh ketadi,
  // xato esa adminga (/xatolar) aniq fayl:qator bilan yuboriladi. Aks holda ilova «Ulanmoqda…» da qolib, har 5 s qayta ulanadi.
  const lbFailAt = new Map();
  function lbFail(tag, e) {
    const now = Date.now(); if (now - (lbFailAt.get(tag) || 0) < 60000) return; lbFailAt.set(tag, now);
    console.error('[lobby] ' + tag + ' xato:', e && e.stack || e);
    try { require('./alert.js').report(e, 'lobby:' + tag); } catch (x) {}
  }
  function safePart(tag, fn, def) { try { return fn(); } catch (e) { lbFail(tag, e); return def; } }
  function statePer(c, onSet, ugHall) {
    try {
      const state = statePerFull(c, onSet);
      if (ugHall) {
        const offers = safePart('ug-offers', () => ugHall(c), []);
        if (offers.length) state.ugOffers = offers;
      }
      return state;
    } catch (e) {
      lbFail('statePer', e);
      const uid = c.lb.uid;
      return { type: 'lbState', now: Date.now(), me: { uid, name: c.lb.name }, friends: [], freqIn: [], inQueue: false, myQueueTc: null, seekers: {}, myStake: 0, incoming: [], outgoing: [], clubOne: null };
    }
  }
  function statePerFull(c, onSet) {
    const uid = c.lb.uid;
    return {
      type: 'lbState', now: Date.now(), pairPrivate: c.lb.tg && pairSvc ? safePart('pair-private',()=>pairSvc.snapshot(String(uid)),null):null, masterPrivate:smPrivate(uid), masterChatUnread:c.lb.tg?Object.fromEntries([...simuls.values()].filter(s=>s.master&&!s.test&&['reg','running','finished'].includes(s.status)&&(smCanManage(s,uid)||s.players.has(String(uid)))).sort((a,b)=>(b.created||0)-(a.created||0)).slice(0,60).map(s=>[s.id,(s.chat||[]).filter(x=>x.uid!==String(uid)).map(x=>Number(x.at)||0)])):{}, ...(economy.isAdmin(uid)?{testSimuls:visibleSimuls(true)}:{}),
      me: { uid, name: c.lb.name, adm: economy.isAdmin(uid) || undefined, prem: (() => { try { const st = require('./store'); return !!st.isPremium(st.users()[String(uid)] || {}); } catch (e) { return false; } })() }, ...friendState(uid, onSet),
      inQueue: queue.has(uid), myQueueTc: (queue.get(uid) || {}).tc || null,
      seekers: [...queue.values()].reduce((o, x) => { if (x.uid !== uid && onSet.has(String(x.uid))) { const k = x.tc + (x.voice ? 'v' : '') + (x.stake ? 's' + x.stake : ''); o[k] = (o[k] || 0) + 1; } return o; }, {}),
      myStake: (queue.get(uid) || {}).stake || 0,
      incoming: [...challenges.values()].filter(x => x.toUid === uid)
        .map(x => ({ id: x.id, fromName: x.fromName, fromUid: x.fromUid, elo: eloOf(x.fromUid), av: (() => { try { const st = require('./store'); return !!st.avOf(st.users()[String(x.fromUid)] || {}); } catch (e) { return false; } })(), at: x.at || 0, tc: x.tc + describeOpts(x), stake: x.stake || 0, rm: !!x.rm, grp: !!x.grp })),
      outgoing: [...challenges.values()].filter(x => x.fromUid === uid)
        .map(x => ({ id: x.id, toUid: x.toUid, tc: x.tc }))
        .concat([...friends.values()].filter(f => f.fromUid === uid && f.toUid && Date.now() - f.at < BINV_TTL).map(f => ({ id: f.id, toUid: f.toUid, tc: f.tc, bot: 1 }))),
      ...clubsPart(c, uid), ...groupCupPart(c,uid),
      clubOne: c.lb.cview ? clubOnline(clubsApi.one(uid, c.lb.cview, c.lb.cviewN)) : null   // 🔍 faqat ochib turgan klubning to'liq ma'lumoti
    };
  }
  function groupCupPart(c,uid){let rows=[];try{if(c.lb.tg)rows=require('./gcup.js').publicCups(uid,economy.isAdmin(uid));}catch(e){}const j=JSON.stringify(rows);if(c.lb.gcSent===j)return {};c.lb.gcSent=j;return {groupCups:rows};}
  // 👥 klublar ro'yxati o'zgarmagan bo'lsa qayta yuborilmaydi (mijoz oldingisini saqlab turadi)
  function clubsPart(c, uid) {
    let cl; try { cl = clubsApi.list(uid); } catch (e) { return {}; }
    const j = JSON.stringify(cl);
    if (c.lb.clSent === j) return {};
    c.lb.clSent = j;
    return { clubs: cl };
  }
  function visibleSimuls(test) { const list=[...simuls.values()].filter(x=>!x.hiddenAt&&!!x.test===test); return list.filter(x=>['reg','running'].includes(x.status)).concat(list.filter(x=>!['reg','running'].includes(x.status)).sort((a,b)=>(b.finishedAt||0)-(a.finishedAt||0)).slice(0,test?10:50)).map(pubSimul); }
  function archivedTours(kind) {
    return [...tournaments.values()].filter(t => {
      if (t.status !== 'finished' || t.hiddenAt) return false;
      const type = t.type || 'swiss';
      if (kind === 'all') return type === 'swiss' || type === 'arena';
      return kind === 'admin' || type === kind;
    }).sort((a,b)=>(b.finishedAt||b.created||0)-(a.finishedAt||a.created||0)||String(a.id).localeCompare(String(b.id)));
  }
  // Umumiy holat ikki bo'lakda: jonli qism (har push'da) va tugagan turnirlar arxivi (30 tagacha — holatning ~90%).
  // Arxiv faqat o'zgarganda yuboriladi: aks holda har 0,25–1,5 s da hammaga ~200 KB ketib, telefon navbati tiqilardi
  // va «Qatnashish»/«Pauza» javobi kechikardi.
  // A broken tournament must never block the shared lobby snapshot.
  const tourPublishErrors = new WeakMap();
  function safePublicTours(list, publish, wrap) {
    const out = [];
    for (const t of list) {
      try {
        const v = publish(t);
        const json = wrap ? wrap(v) : JSON.stringify(v); // isolate serialization failures as well
        if (!wrap && typeof json !== 'string') throw new Error('Invalid tournament snapshot');
        out.push(json);
        tourPublishErrors.delete(t);
      } catch (e) {
        const now = Date.now(), last = tourPublishErrors.get(t);
        if (last == null || now - last >= 60000) {
          tourPublishErrors.set(t, now);
          console.error('[lobby] tournament publish failed:', t.id, e.stack || e.message);
          try { require('./alert.js').report(e, 'lobby:turnir ' + t.id); } catch (x) {}
        }
      }
    }
    return out;
  }
  const HOLAT = require('./holat.js'), hChain = HOLAT.chain();
  let archLast = null;   // tugagan turnirlar matni: ro'yxat o'zgarmagan bo'lsa qayta yasalmaydi
  function archParts() {
    const ids = [], L = []; for (const t of ['swiss', 'arena', 'olympic'].flatMap(k => archivedTours(k).slice(0, 10))) { const v = safePart('arch-' + t.id, () => pubArch(t), null); if (v) { L.push(v); ids.push(t); } }
    if (archLast && archLast.L.length === L.length && L.every((v, i) => v === archLast.L[i])) return archLast;
    const J = '[' + safePublicTours(ids, t => pubArch(t)).join(',') + ']';
    return archLast = { L, J, key: require('crypto').createHash('md5').update(J).digest('hex') };
  }
  // Umumiy qism: { s — bo'laklangan holat, arch }; to'liq matnlar faqat kerak bo'lganda yasaladi (yangi ulangan yoki eski ilova)
  function sharedParts() {
    const tours = safePublicTours([...tournaments.values()].filter(t => !t.hiddenAt&&t.status!=='finished'&&!(t.rec && t.status === 'reg' && t.startAt > Date.now() + 3600e3)), pubT, HOLAT.tour);
    const s = HOLAT.snap({
      players: safePart('players', () => playersList(), []), archiveEpoch, groupDirectoryRevision: safePart('groups', () => groupDirectory.revision(), 0),
      promo: safePart('promo', () => promoInfo(), null),
      simuls: safePart('simuls', () => visibleSimuls(false), []),
      tables: safePart('tables', () => [...tables.values()].map(pubTbl), []),
      appLink: process.env.TG_APP_LINK || process.env.APP_LINK || ''
    }, tours), A = archParts(); let live = null, all = null;
    return {
      s, ugHall: safePart('ug-hall', () => require('./mgplay.js').ugHall(), null), arch: A.J, archKey: A.key,
      get live() { return live || (live = HOLAT.full(s) + ',"tournaments":[' + HOLAT.toursText(s).join(',') + ']'); },
      get json() { if (all) return all; const L = HOLAT.toursText(s).join(','), R = A.J.slice(1, -1); return all = HOLAT.full(s) + ',"tournaments":[' + L + (L && R ? ',' : '') + R + ']'; }
    };
  }
  // Tugagan turnir ko'rinishi 5 daqiqa saqlanadi (chat/yashirish/mukofot o'zgarsa darhol yangilanadi):
  // aks holda o'yinchilarning onlayn belgisi va reytingi har o'zgarganda arxiv "yangi" bo'lib qayta ketardi.
  const pubArchCache = new WeakMap();
  function pubArch(t) {
    const ch = t.chat || [], k = ch.length + '|' + (ch.length ? ch[ch.length - 1].id : '') + '|' + (t.hiddenAt || 0) + '|' + (t.payReg || []).length + '|' + (t.awards || []).length + '|' + (t.pin ? 1 : 0) + '|' + (t.chatOff ? 1 : 0);
    const now = Date.now(), c = pubArchCache.get(t);
    if (c && c.k === k && now - c.at < 300000) return c.v;
    const v = pubT(t); pubArchCache.set(t, { k, at: now, v }); return v;
  }
  // 📦 yangi ilova (archV) arxivni bir marta oladi va saqlaydi; eski ilovaga hammasi har safar
  function sharedFor(c, parts) {
    if (!c.lb || !c.lb.archV) return parts.json;
    if (c.lb.archKey === parts.archKey) return parts.live;
    c.lb.archKey = parts.archKey;
    return parts.live + ',"tArch":' + parts.arch;
  }
  let pushMs = 0;   // oxirgi yuborish qancha vaqt oldi — og'ir bo'lsa keyingisi kechroq (yuk ostida server bo'g'ilmasin)
  let sharedCache = null;   // { at, json } — oxirgi hisoblangan umumiy qism
  // ⚡ Yangi kirgan (yoki qayta ulangan) odamga holat DARHOL — push taymerini (250–1500 ms) kutmasdan.
  // Umumiy qism 2 s ichida hisoblangan bo'lsa qayta ishlatiladi (ko'p kishi birdan kirsa server bo'g'ilmasin);
  // undan keyingi push baribir eng yangisini yuboradi.
  function stateNow(c) {
    try {
      if (!c || !c.lb || c.isBot || c.lb.inRoom || !c.ws || c.ws.readyState !== 1 || c.ws.bufferedAmount > 512 * 1024) return;
      const now = Date.now();
      if (!sharedCache || now - sharedCache.at > 2000) { const sh = sharedParts(); sh.at = now; hChain.push(sh.s); sharedCache = sh; }
      sendFull(c, statePer(c, onSetOf(), sharedCache.ugHall), sharedCache);
    } catch (e) { if (c && c.lb) { c.lb.archKey = null; c.lb.dvV = 0; } lbFail('stateNow', e); }
  }
  const onSetOf = () => new Set(lbClients().map(x => String(x.lb.uid)));
  function sendFull(c, st, sh) {
    if (c.lb.dv) { c.lb.dvMe = HOLAT.mine(null, st).now; c.lb.dvV = hChain.v; st.v = hChain.v; }
    c.ws.send('{' + JSON.stringify(st).slice(1, -1) + ',' + sharedFor(c, sh) + '}');
  }
  // Bitta ulanishga: yangi ilova — faqat o'zgargani (holat.js), eski ilova yoki juda orqada qolgani — to'liq holat
  function sendState(c, onSet, sh) {
    const st = statePer(c, onSet, sh.ugHall), L = c.lb.dv ? hChain.since(c.lb.dvV) : null;
    if (!L) return sendFull(c, st, sh);
    const me = HOLAT.mine(c.lb.dvMe, st); let own = me.text;
    if (c.lb.archV && c.lb.archKey !== sh.archKey) { c.lb.archKey = sh.archKey; own += (own ? ',' : '') + '"tArch":' + sh.arch; }
    const last = L.length ? L[L.length - 1] : null;
    for (const x of L) if (x !== last || !own) c.ws.send(hChain.buf(x), { binary: false });
    if (own) c.ws.send(hChain.withMe(last, own));
    c.lb.dvMe = me.now; c.lb.dvV = hChain.v;
  }
  let lateTimer = null;
  function push() {
    if (pushTimer) return;
    pushTimer = setTimeout(() => {
      pushTimer = null;
      const t0 = Date.now();
      const L = lbClients().filter(c => !c.isBot && c.ws && c.ws.readyState === 1);
      if (!L.length) return;
      let sh;
      try { sh = sharedParts(); } catch (e) { console.error('[lobby] shared snapshot failed:', e.stack || e.message); return; }
      sh.at = t0; hChain.push(sh.s); sharedCache = sh; const onSet = onSetOf();
      // odam ko'p bo'lsa, o'yin oynasidagi ulanishga holat 4 soniyada bir boradi (u yerda ro'yxat ko'rinmaydi; muhim xabarlar alohida keladi)
      const slow = L.length > 120; let late = false;
      for (const c of L) { try { if (c.ws.bufferedAmount > 512 * 1024) continue; if (slow && c.lb.inRoom && c.lb.dvV && t0 - (c.lb.sentAt || 0) < 4000) { late = true; continue; } c.lb.sentAt = t0; sendState(c, onSet, sh); } catch (e) { if (c.lb) { c.lb.archKey = null; c.lb.dvV = 0; } lbFail('push-client', e); } }
      if (late && !lateTimer) { lateTimer = setTimeout(() => { lateTimer = null; push(); }, 4000); if (lateTimer.unref) lateTimer.unref(); }
      pushMs = Date.now() - t0;
      if (pushMs > 300) console.log('[lobby] holat yuborish ' + pushMs + ' ms, ' + L.length + ' kishi');
    }, pushMs > 150 ? 1500 : pushMs > 50 || clients.size > 300 ? 1000 : clients.size > 120 ? 600 : 250);
  }

  // ---------- xona ochish ----------
  function openRoom(roomId, tc, w, b, arena, opening, noBz, voice, swissBerserk) {
    roomsApi.create(roomId, { tc, arena: !!arena, swissBerserk: !!swissBerserk, locked: !!swissBerserk, noBerserk: !!noBz, voice: !!voice, opening: opening || null, white: { uid: w.uid, name: w.name }, black: { uid: b.uid, name: b.name } });
  }

  function cleanOpts(m) {
    const stake = require('./wager.js').STAKES.includes(Number(m && m.stake)) ? Number(m.stake) : 0;   // 💰 tikish
    return { pos: CHK.pos(m && m.pos), games: stake ? 1 : (GAMES_OPTS.includes(Number(m && m.games)) ? Number(m.games) : 1), voice: !!(m && m.voice), stake };
  }
  function describeOpts(o) {
    return (o.stake ? ' · 💰 ' + o.stake + ' 🪙' : '') + (o.pos === 'idf' || o.pos === 'chk' ? ' · ' + CHK.label(o.pos) : '') + (o.games > 1 ? ' · ' + o.games + ' o‘yin' : '') + (o.voice ? ' · 🎤 ovozli' : '');
  }
  const fmtPts = x => String(x);
  function seriesScore(s) {
    const [A, B] = s.p;
    return A.name + ' ' + fmtPts(s.pts[A.uid]) + ' – ' + fmtPts(s.pts[B.uid]) + ' ' + B.name;
  }

  // ⭐ bot bilan o'yin reytingli (lidraughts kabi): ikkala tomon kamida bir yurish qilgan bo'lsa. Etyud mashqlari — reytingsiz
  function botRated(room, checked) {
    try {
      if (!checked && require('./botproof.js').need(room, room.winner)) {   // bot nomidan shubhali yurish — reyting ham tekshiruvdan keyin
        const snap = Object.assign({}, room); room.rated = true;
        snap.rated = false; require('./botproof.js').verify(snap, room.winner, ok => { if (ok) botRated(snap, true); }); return;
      }
      if (room.rated || room.unrated || !room.white || !room.black || (room.plies || 0) < 2 || room.reason === 'noshow') return;
      if (room.opening && /^et/.test(String(room.opening.id || ''))) return;
      room.rated = true;
      const sw = room.winner === 'white' ? 1 : room.winner === 'black' ? 0 : 0.5;
      const G = require('./glicko.js').rate(room.white.uid, room.black.uid, sw, room.tc);
      if (G) room.eloD = { white: G.a.d, black: G.b.d, we: G.a.r, be: G.b.r, cat: G.cat, wp: G.a.prov, bp: G.b.prov };
    } catch (e) { console.log('[reyting bot]', e.message); }
  }
  // 🤖 Bot bilan o'yin: chaqiruv darhol qabul qilinadi, xona ochiladi, vaqt/rang/pozitsiya xonada tanlanadi
  function startBotGame(human, o, bot) {
    const roomId = 'B' + hex(5);
    const tc = o && botTcOk(o.tc) ? String(o.tc) : '∞';
    const opening = o && o.pos === 'idf' ? pickOpening() : null;
    const hw = o && o.color === 'black' ? false : o && o.color === 'random' ? Math.random() < 0.5 : true;
    const H = { uid: human.uid, name: human.name }, B = { uid: bot.uid, name: bot.name, clientId: 'ai_' + bot.uid };
    roomsApi.create(roomId, {
      tc, vsBot: true, opening, botCfg: Object.assign({ id: bot.uid, ponder: !!bot.ponder, eng: bot.eng || '' }, botPow(bot)),
      white: hw ? H : B,
      black: hw ? B : H
    });
    sendUid(human.uid, { type: 'lbGo', roomId, reason: 'challenge', color: hw ? 'white' : 'black', opponent: bot.name, tc, series: null });
  }

  // Seriya: 1 o'yin, yoki match = bir pozitsiya, ranglar almashgan 2 o'yin
  function makeMatch(a, b, tc, reason, o) {
    o = o || { pos: 'std', games: 1 };
    const guestGame = guests.isGuest(a.uid) || guests.isGuest(b.uid);
    if (guests.linked(a.uid) || guests.linked(b.uid)) return false;
    if (guestGame && o.stake) { toast(a.uid, 'Mehmon bilan tikib o‘ynab bo‘lmaydi'); toast(b.uid, 'Mehmon bilan tikib o‘ynab bo‘lmaydi'); return false; }
    const first = o.color === 'white' ? a : o.color === 'black' ? b : Math.random() < 0.5 ? a : b;
    for (const u of [a.uid,b.uid]) { const t = tblOf(u); if (t && t.simple) tables.delete(t.id); }
    if (o.stake) {   // 💰 ikkala tomon tangasi muzlatiladi
      if (!require('./wager.js').lock(a.uid, b.uid, o.stake)) { toast(a.uid, '💰 Tikib o‘ynash boshlanmadi: tanga yetmadi'); toast(b.uid, '💰 Tikib o‘ynash boshlanmadi: tanga yetmadi'); push(); return false; }
    }
    const s = { id: hex(4), p: [first, first === a ? b : a], tc, pos: o.pos, total: o.games, voice: !!o.voice, played: 0, pts: {}, opening: null, reason, stake: o.stake || 0, tbl: o.tbl || null, groupAds: o.groupAds || [], unrated: guestGame || o.unrated === true };
    s.pts[a.uid] = 0; s.pts[b.uid] = 0;
    startSeriesGame(s);
    push();
    return true;
  }

  // 🔁 zal o'yinida revansh (rooms.js chaqiradi): yangi match, ranglar almashadi
  global.__lbRematch = function (room) {
    try {
      const a = { uid: String(room.black.uid), name: room.black.name }, b = { uid: String(room.white.uid), name: room.white.name };
      const s = { id: hex(4), p: [a, b], tc: room.tc || '3+2', pos: CHK.is(room.opening) ? 'chk' : room.opening ? 'idf' : 'std', total: 1, voice: false, played: 0, pts: {}, opening: null, reason: 'rematch', stake: 0, tbl: null, unrated: !!room.unrated };
      s.pts[a.uid] = 0; s.pts[b.uid] = 0;
      startSeriesGame(s); push();
    } catch (e) { console.log('[revansh]', e.message); }
  };
  function startSeriesGame(s) {
    const g = s.played;                                   // 0 dan boshlanadi
    if (g % 2 === 0) s.opening = CHK.open(s.pos, pickOpening);   // har matchga yangi pozitsiya
    const w = g % 2 === 0 ? s.p[0] : s.p[1];
    const k = g % 2 === 0 ? s.p[1] : s.p[0];             // matchning 2-o'yinida ranglar almashadi
    const roomId = 'L' + hex(5);
    openRoom(roomId, s.tc, w, k, false, s.opening, false, s.voice);
    { const _r = roomsApi.get(roomId); if (_r) { if (s.stake) _r.stake = s.stake; _r.ser = { s: Object.assign({}, s, { groupAds: [], pts: Object.assign({}, s.pts) }), w: w.uid, k: k.uid }; } }   // server qayta yonsa ham hisob va tikilgan tanga yo'qolmaydi
    const quickRoom = roomsApi.get(roomId);
    if (quickRoom && s.unrated) quickRoom.unrated = true;
    if (quickRoom && s.reason === 'quick' && s.total === 1 && !s.stake && !s.voice) {
      quickRoom.quickFirst = true; quickRoom.quickDeadline = Date.now() + 15000;
      quickRoom.quickOptions = { tc: s.tc, pos: s.pos, games: 1, voice: false, stake: 0 };
    }
    if (quickRoom && s.groupAds && s.groupAds.length) {
      quickRoom.quickViewers = new Set();
      quickRoom.quickMeta = { at: Date.now(), we: quickRating(w.uid,s.pos === 'chk' ? 'chk' : s.tc), be: quickRating(k.uid,s.pos === 'chk' ? 'chk' : s.tc), game:g+1,total:s.total };
      setGroupQuickCard(s.groupAds, groupQuickCard(quickRoom,false,quickRoom.quickMeta));
    }
    roomToSeries.set(roomId, { s, w: w.uid, k: k.uid });
    if (s.tbl) { const _t = tables.get(s.tbl); if (_t) _t.roomId = roomId; }
    const series = s.total > 1 ? { game: g + 1, total: s.total, score: seriesScore(s) } : null;
    const reason = g === 0 ? s.reason : 'series';
    sendUid(w.uid, { type: 'lbGo', roomId, reason, color: 'white', opponent: k.name, tc: s.tc, series });
    sendUid(k.uid, { type: 'lbGo', roomId, reason, color: 'black', opponent: w.name, tc: s.tc, series });
  }

  function seriesGameDone(ref, room) {
    const { s, w, k } = ref;
    if (room.reason === 'quick_noshow') {
      quickRetryPairs.set(retryPairKey(w,k), Date.now() + 60000);
      room.quickRetryUntil = Date.now() + 60000;
      if (room.quickMeta && s.groupAds && s.groupAds.length) setGroupQuickCard(s.groupAds, groupQuickCard(room,true,room.quickMeta));
      push(); return;
    }
    s.played++;
    if (room.winner === 'white') s.pts[w] += 1;
    else if (room.winner === 'black') s.pts[k] += 1;
    else { s.pts[w] += 0.5; s.pts[k] += 0.5; }
    const [A, B] = s.p;
    if (s.stake && !s.settled) { s.settled = true; try { const o = require('./wager.js').settle(room, w, k, s.stake); for (const u in o) toast(u, o[u]); } catch (e) { console.log('[wager]', e.message); } }
    if (s.tbl) { const _t = tables.get(s.tbl); if (_t) { _t.playing = false; _t.roomId = null; _t.ready = {}; _t.at = Date.now(); } push(); }
    payWin(room, w, k, null);
    if (room.quickMeta && s.groupAds && s.groupAds.length) setGroupQuickCard(s.groupAds, groupQuickCard(room,true,room.quickMeta));
    if (s.total <= 1) return;
    if (s.played >= s.total) {
      const sa = s.pts[A.uid], sb = s.pts[B.uid];
      const res = sa === sb ? 'Durang' : 'G‘olib: ' + (sa > sb ? A.name : B.name);
      const txt = '🏁 Seriya tugadi: ' + seriesScore(s) + '. ' + res;
      toast(A.uid, txt); toast(B.uid, txt);
      return;
    }
    const txt = '🔁 Seriya ' + s.played + '/' + s.total + ': ' + seriesScore(s) + '. Keyingi o‘yin ' + Math.round(SERIES_GAP_MS / 1000) + ' soniyadan so‘ng';
    toast(A.uid, txt); toast(B.uid, txt);
    const timer = setTimeout(() => {
      if (!connsOf(A.uid).length || !connsOf(B.uid).length) {
        const left = connsOf(A.uid).length ? A : B;
        toast(left.uid, 'Raqib chiqib ketdi, seriya tugatildi: ' + seriesScore(s));
        return;
      }
      startSeriesGame(s);
      push();
    }, SERIES_GAP_MS);
    if (timer.unref) timer.unref();
  }

  // ---------- Shveytsar ----------
  // Rang ehtiyoji: dir +1 = oq kerak, -1 = qora kerak; strict = majburiy (ketma-ket 2 bir xil rang yoki farq 2)
  function colorNeed(p) {
    const d = p.colors.w - p.colors.b;
    const q = p.seq || [];
    const l = q.length;
    if (l >= 2 && q[l - 1] === q[l - 2]) return { dir: q[l - 1] === 'w' ? -1 : 1, strict: true };
    if (d >= 2) return { dir: -1, strict: true };
    if (d <= -2) return { dir: 1, strict: true };
    if (d > 0) return { dir: -1, strict: false };
    if (d < 0) return { dir: 1, strict: false };
    if (l) return { dir: q[l - 1] === 'w' ? -1 : 1, strict: false };
    return { dir: 0, strict: false };
  }

  function colorsOk(a, b) {
    const na = colorNeed(a), nb = colorNeed(b);
    return !(na.strict && nb.strict && na.dir !== 0 && na.dir === nb.dir);
  }

  function assignColors(a, b) {
    const na = colorNeed(a), nb = colorNeed(b);
    const str = n => (n.strict ? 2 : (n.dir ? 1 : 0));
    let first = a, fn = na, second = b, sn = nb;
    if (str(nb) > str(na) || (str(nb) === str(na) && Math.abs(b.colors.w - b.colors.b) > Math.abs(a.colors.w - a.colors.b))) {
      first = b; fn = nb; second = a; sn = na;
    }
    let firstWhite;
    if (fn.dir) firstWhite = fn.dir === 1;
    else if (sn.dir) firstWhite = sn.dir === -1;
    else firstWhite = Math.random() < 0.5;
    return firstWhite ? [first, second] : [second, first];
  }

  // Dutch: bir xil ochkodagi guruhda yuqori yarmi quyi yarmi bilan juftlanadi (1-3, 2-4 ...)
  function tryPair(list, allowRematch, enforceColor, team, max = 20000) {
    const n = list.length;
    const used = new Array(n).fill(false);
    const out = [];
    let steps = 0;
    function rec() {
      const i = used.indexOf(false);
      if (i < 0) return true;
      if (++steps > max) return false;
      used[i] = true;
      const a = list[i];
      const same = [];
      for (let j = i + 1; j < n; j++) if (!used[j] && list[j].score === a.score) same.push(j);
      const ideal = Math.floor((same.length + 1) / 2) - 1;
      const cand = [];
      for (let j = i + 1; j < n; j++) {
        if (used[j]) continue;
        const b = list[j];
        if (!allowRematch && a.opps.includes(b.uid)) continue;
        if (enforceColor && !colorsOk(a, b)) continue;
        if (team && team(a.uid) && team(a.uid) === team(b.uid)) continue;
        cand.push(j);
      }
      const rank = j => { const k = same.indexOf(j); return k >= 0 ? [0, Math.abs(k - ideal), k] : [1, j, 0]; };
      cand.sort((x, y) => { const rx = rank(x), ry = rank(y); return rx[0] - ry[0] || rx[1] - ry[1] || rx[2] - ry[2]; });
      for (const j of cand) {
        used[j] = true;
        out.push([a, list[j]]);
        if (rec()) return true;
        out.pop();
        used[j] = false;
      }
      used[i] = false;
      return false;
    }
    return rec() ? out : null;
  }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const LATE_JOIN_ROUNDS = 2;   // kech qo‘shilish: turnirning birinchi 2 turigacha (o‘tkazilgan turlar 0 ochko)
  function swissPair(players, team) {
    const sorted = players.slice().sort((a,b)=>b.score-a.score||(b.elo0||0)-(a.elo0||0)||String(a.uid).localeCompare(String(b.uid)));
    let bye = null;
    let pairs = null;
    // avval qat'iy qoidalar, keyin birin-ketin yumshatamiz: takror raqib, rang
    // jamoaviy turnir: avval jamoadoshlarni uchrashtirmaslikka harakat qilinadi (bitta jamoa yarmidan ko'p bo'lsa — imkonsiz)
    const tc = {}; if (team) for (const p of sorted) { const k = team(p.uid); if (k) tc[k] = (tc[k] || 0) + 1; }
    const ok = team && Math.max(0, ...Object.values(tc)) <= Math.ceil(sorted.length / 2);
    const levels = [...(ok ? [[false, true, team], [false, false, team], [true, false, team]] : []), [false, true], [false, false], [true, true], [true, false]];
    for (const [allow, color, tm] of levels) {
      if (sorted.length % 2 === 0) {
        pairs = tryPair(sorted, allow, color, tm, tm ? 4000 : undefined);
      } else {
        // dam olish: hali dam olmagan, eng kam ochkoli o'yinchi
        const cands = sorted.slice().reverse().sort((a, b) => (a.hadBye ? 1 : 0) - (b.hadBye ? 1 : 0) || a.score - b.score);
        for (const cand of tm ? cands.slice(0, 8) : cands) {
          const rest = sorted.filter(p => p !== cand);
          const r = tryPair(rest, allow, color, tm, tm ? 4000 : undefined);
          if (r) { pairs = r; bye = cand; break; }
        }
      }
      if (pairs) break;
    }
    if (!pairs) pairs = [];
    return { pairs: pairs.map(([a, b]) => assignColors(a, b)), bye };
  }

  // ---------- Olimpiya tizimi (yutgan o‘tadi) ----------
  const OLY_LADDER = ['5+3', '3+2', '2+2', '1+1', '0.5+0'];
  const olyLadder = tc => { const i = OLY_LADDER.indexOf(tc); return OLY_LADDER.slice(i < 0 ? 0 : i); };
  function ratedGames(uid) { try { const u = require('./store').users()[String(uid)]; return u ? (Number(u.games) || ((u.wins || 0) + (u.losses || 0) + (u.draws || 0))) : 0; } catch (e) { return 0; } }
  function olyElo(uid) { try { const u = require('./store').users()[String(uid)]; return u ? (Number(u.elo) || 1000) : 1000; } catch (e) { return 1000; } }

  function roundDm(uid, oppName, t, tcTxt) {   // 🔔 yangi tur: ilovada bo'lmagan o'yinchiga bot xabari
    try {
      if (!/^\d+$/.test(String(uid)) || connsOf(uid).length) return;
      try { if (!require('./notify.js').allowed(uid, 'arena')) return; } catch (e) {}
      const al = (process.env.TG_APP_LINK || process.env.APP_LINK || '').replace(/\/$/, '') || 'https://t.me/DraughtsPRObot/play';
      tgCall('sendMessage', { chat_id: Number(uid), text: '⚔️ ' + t.name + ' · ' + t.round + '-tur boshlandi!\nRaqibingiz: ' + String(oppName || '').replace(/^🤖\s*/, '').slice(0, 30) + (tcTxt ? '\n⏱ ' + tcTxt : '') + '\nKechiksangiz, texnik mag‘lubiyat berilishi mumkin.', reply_markup: { inline_keyboard: [[{ text: '▶ O‘yinga kirish', url: al + '?startapp=lbt_' + t.id }]] } }).catch(() => {});
    } catch (e) {}
  }
  function olyOpenBoard(t, b, tcN) {
    const W = t.players.get(b.white), B = t.players.get(b.black);
    if (!W || !B) return;
    openRoom(b.roomId, tcN, W, B, false, CHK.open(t.pos, pickOpening));
    sendUid(b.white, { type: 'lbGo', roomId: b.roomId, reason: 'tournament', tname: t.name, round: t.round, color: 'white', opponent: B.name, tc: tcN });
    sendUid(b.black, { type: 'lbGo', roomId: b.roomId, reason: 'tournament', tname: t.name, round: t.round, color: 'black', opponent: W.name, tc: tcN });
    roundDm(b.white, B.name, t, tcN); roundDm(b.black, W.name, t, tcN);
    const nid = b.roomId, rn = t.round;
    const to = setTimeout(() => { if (t.status === 'running' && t.round === rn && !b.done && b.roomId === nid) forfeitIdle(b); }, NOSHOW_MS);
    if (to.unref) to.unref();
  }

  function olyStartRound(t) {
    const alive = [...t.players.values()].filter(p => !p.withdrawn && !p.out);
    if (alive.length < 2) return finishT(t);
    if (t.round === 1) {
      alive.sort((a, b) => olyElo(b.uid) - olyElo(a.uid)).forEach((p, i) => { p.seed = i + 1; });
      t.rounds = Math.max(1, Math.ceil(Math.log2(alive.length)));
    }
    alive.sort((a, b) => (a.seed || 999) - (b.seed || 999));
    let k = 1; while (k < alive.length) k *= 2;
    const nb = k - alive.length, byes = alive.slice(0, nb), rest = alive.slice(nb);
    t.cur = []; t.nextAt = 0; t.curBye = byes.length ? byes[0].uid : null;
    byes.forEach(p => { p.score += 1; p.hadBye = true; toast(p.uid, '🏆 ' + t.name + ': bu turda dam olasiz, keyingi turga o‘tdingiz'); });
    const lad = olyLadder(t.tc);
    for (let i = 0; i < rest.length / 2; i++) {
      const w = rest[i], bl = rest[rest.length - 1 - i];
      const roomId = 'T' + t.id + 'R' + t.round + 'B' + (i + 1);
      w.opps.push(bl.uid); bl.opps.push(w.uid); w.colors.w++; bl.colors.b++; w.seq.push('w'); bl.seq.push('b');
      const board = { board: i + 1, roomId, white: w.uid, black: bl.uid, done: false, winner: null, level: 0, game: 1 };
      t.cur.push(board); roomToBoard.set(roomId, { t, b: board });
      olyOpenBoard(t, board, lad[0]);
    }
    push();
  }

  function olyGameDone(t, b, room) {
    const pw = t.players.get(b.white), pb = t.players.get(b.black);
    if (!pw || !pb) return;
    let winUid = room.winner === 'white' ? b.white : room.winner === 'black' ? b.black : null;
    const lad = olyLadder(t.tc);
    if (!winUid && !room.noshowBoth && b.level + 1 < lad.length) {
      // durang: keyingi pog‘ona vaqti bilan yana bitta partiya, ranglar almashadi
      if ((room.plies || 0) >= MIN_REWARD_PLIES && !room.unrated) { try { const _d = require('./stats').record(b.white, b.black, 'draw', room.tc); if (_d) room.eloD = _d; } catch (e) {} }   // ⭐ durang ham reytingga ta'sir qiladi
      roomToBoard.delete(room.id);
      b.level++; b.game++;
      const tmp = b.white; b.white = b.black; b.black = tmp;
      const nid = 'T' + t.id + 'R' + t.round + 'B' + b.board + 'G' + b.game, tcN = lad[b.level];
      b.roomId = nid; roomToBoard.set(nid, { t, b });
      toast(b.white, '🤝 ' + t.name + ': durang! Keyingi partiya ' + tcN);
      toast(b.black, '🤝 ' + t.name + ': durang! Keyingi partiya ' + tcN);
      setTimeout(() => { if (t.status === 'running' && !b.done && b.roomId === nid) { olyOpenBoard(t, b, tcN); push(); } }, 4000);
      push();
      return;
    }
    if (!winUid) {   // hamma partiya durang: reytingi yuqori o‘yinchi o‘tadi
      winUid = olyElo(b.white) >= olyElo(b.black) ? b.white : b.black;
      b.byElo = true;
      toast(b.white, '⚖️ ' + t.name + ': hamma partiya durang, reytingi yuqori o‘yinchi o‘tdi');
      toast(b.black, '⚖️ ' + t.name + ': hamma partiya durang, reytingi yuqori o‘yinchi o‘tdi');
    }
    b.done = true; b.winner = winUid === b.white ? 'white' : 'black';
    const winP = winUid === b.white ? pw : pb, loseP = winUid === b.white ? pb : pw;
    winP.score += 1; winP.res.push({ opp: loseP.uid, pts: 1 }); loseP.res.push({ opp: winP.uid, pts: 0 });
    loseP.out = true; loseP.outRound = t.round;
    try { payWin(room, b.white, b.black, t.id); } catch (e) {}   // ⭐ durang ham reytingli (mukofot faqat g'olibga — payWin ichida)
    toast(loseP.uid, '❌ ' + t.name + ': turnirdan chiqdingiz');
    toast(winP.uid, '✅ ' + t.name + ': keyingi turga o‘tdingiz');
    if (t.status === 'running' && !t.recoveryBlocked && t.cur.every(x => x.done)) {
      const left = [...t.players.values()].filter(p => !p.withdrawn && !p.out).length;
      if (t.round >= t.rounds || left < 2) finishT(t);
      else {
        const gap = t.interval || NEXT_ROUND_MS;
        t.nextAt = Date.now() + gap;
        t.timer = setTimeout(() => { if (t.status === 'running') startRound(t); }, gap);
        if (t.timer.unref) t.timer.unref();
      }
    }
    push();
  }

  // 🔀 MIKS TURNIR: har turda boshqa o'yin. Shashka — oddiy xona, qolganlari — o'z modullarida (natija mixDone ga qaytadi)
  function mixRoom(g, w, b, cb, opts = {}) {
    const A = { uid: w.uid, name: w.name }, B = { uid: b.uid, name: b.name }, NS = opts.noshowMs || MIX_NOSHOW_MS;   // 30 s ichida kirmagan — texnik mag'lubiyat
    try {
      if (g === 'mm') return 'mx:mm:' + require('./memroom.js').createTour(A, B, '4x6', -120, cb, NS).code;
      if (g === 'ug') return 'mx:ug:' + require('./ugroom.js').createPair(A, B, opts.tc || MIX_G.ug.tc, cb, NS, g, opts.waitForBoth).code;
      return 'mx:' + g + ':' + require('./duoroom.js').createPair(A, B, opts.tc || MIX_G[g].tc, cb, NS, g, opts.waitForBoth).code;
    } catch (e) { console.log('[mix] xona:', e.message); return ''; }
  }
  function mixDone(t, b, res, info) {
    if (b.done || t.status !== 'running') return;
    info = info || {};
    // shashka xonasidek «room» — onRoomFinished ochko, kelmaganlar va keyingi turni hal qiladi (reyting o'zgarmaydi, tanga — g'olibga)
    const room = { id: b.roomId, winner: res === 1 ? 'white' : res === 2 ? 'black' : 'draw', plies: info.plies || 0, reason: info.noshow ? 'noshow' : (info.why || ''), noshowBoth: !!info.noshowBoth, unrated: true, tc: '' };
    roomToBoard.set(b.roomId, { t, b });
    onRoomFinished(room);
    roomToBoard.delete(b.roomId);
  }
  // 💬 chatga tizim yozuvi (tur boshlandi, 1-doska natijasi, turnir tugadi)
  function sysChat(t, o) { try { t.chat = t.chat || []; t.chat.push(Object.assign({ id: hex(4), at: Date.now() }, o)); if (t.chat.length > 60) t.chat.splice(0, t.chat.length - 60); } catch (e) {} }
  function startRound(t) {
    t.round++;
    if (t.type === 'olympic') return olyStartRound(t);
    const registered = [...t.players.values()].filter(p => !p.withdrawn);
    if (registered.length < 2) return finishT(t);
    const active = t.mix ? registered.filter(p => connsOf(p.uid).some(c => c.ws.readyState === 1)) : registered;
    if (active.length < 2) {
      t.round--;
      if (!t.mixWaitUntil) t.mixWaitUntil = Date.now() + NOSHOW_MS;
      if (Date.now() >= t.mixWaitUntil) {
        sysChat(t, { sys: 'round', text: 'Juftlash uchun ikki onlayn o‘yinchi yig‘ilmadi' });
        return finishT(t);
      }
      t.nextAt = Math.min(t.mixWaitUntil, Date.now() + 5000);
      t.timer = setTimeout(() => { if (t.status === 'running') startRound(t); }, t.nextAt - Date.now());
      t.timer.unref();
      push();
      return;
    }
    t.mixWaitUntil = 0;
    const { pairs, bye } = swissPair(active, isTeam(t) ? regOfT(t) : null);
    if (!pairs.length) {   // juftlik topilmadi: turni qayta urinamiz, jim o'tib ketmaymiz
      t.round--;
      t.pairFail = (t.pairFail || 0) + 1;
      console.log('[turnir] juftlik topilmadi:', t.name, 'urinish', t.pairFail);
      if (t.pairFail >= 5) { toast(t.creatorUid, '⚠️ ' + t.name + ': juftlik topilmadi, turnir yakunlandi'); return finishT(t); }
      toast(t.creatorUid, '⚠️ ' + t.name + ': juftlik topilmadi, 20 soniyadan keyin qayta urinildi');
      setTimeout(() => { if (t.status === 'running') startRound(t); }, 20000);
      return;
    }
    t.pairFail = 0;
    t.cur = [];
    t.nextAt = 0;
    t.curBye = null;
    if (bye) { bye.score += 1; bye.streak=0; bye.hadBye = true; bye.res.push({ opp: null, pts: 1, rd: t.round, bye: true }); t.curBye = bye.uid; toast(bye.uid, '🏆 ' + t.name + ': bu turda dam olasiz (+1 ochko)'); }
    pairs.forEach(([w, b], i) => {
      const roomId = 'T' + t.id + 'R' + t.round + 'B' + (i + 1);
      w.opps.push(b.uid); b.opps.push(w.uid);
      w.colors.w++; b.colors.b++;
      w.seq.push('w'); b.seq.push('b');
      const mg = t.mix ? t.mix[t.round - 1] : null;
      if (mg && mg !== 'sh') {   // 🔀 miks: boshqa o'yin xonasi (Xotira / Ugolki / Shaxmat / Go / Gomoku / Poddavki)
        const board = { board: i + 1, roomId: '', white: w.uid, black: b.uid, done: false, winner: null, g: mg };
        const xid = mixRoom(mg, w, b, (res, info) => mixDone(t, board, res, info), { waitForBoth: true });
        if (!xid) { board.done = true; return; }
        board.roomId = xid; t.cur.push(board);
        const gt = MIX_G[mg];
        sendUid(w.uid, { type: 'lbGo', roomId: xid, reason: 'tournament', tname: t.name + ' · ' + gt.ic + ' ' + gt.t, round: t.round, color: 'white', opponent: b.name, tc: gt.tcTxt || gt.tc });
        sendUid(b.uid, { type: 'lbGo', roomId: xid, reason: 'tournament', tname: t.name + ' · ' + gt.ic + ' ' + gt.t, round: t.round, color: 'black', opponent: w.name, tc: gt.tcTxt || gt.tc });
        return;
      }
      const tcR = mg ? MIX_G.sh.tc : t.tc;
      openRoom(roomId, tcR, w, b, false, CHK.open(t.pos, pickOpening), false, false, !t.mix && (!t.type || t.type === 'swiss') && t.berserk === true);
      const board = { board: i + 1, roomId, white: w.uid, black: b.uid, done: false, winner: null };
      t.cur.push(board);
      roomToBoard.set(roomId, { t, b: board });
      sendUid(w.uid, { type: 'lbGo', roomId, reason: 'tournament', tname: t.name, round: t.round, color: 'white', opponent: b.name, tc: tcR });
      sendUid(b.uid, { type: 'lbGo', roomId, reason: 'tournament', tname: t.name, round: t.round, color: 'black', opponent: w.name, tc: tcR });
      roundDm(w.uid, b.name, t, tcR); roundDm(b.uid, w.name, t, tcR);
    });
    sysChat(t, { sys: 'round', text: t.round + '-tur boshlandi · ' + t.cur.length + ' ta doska' });
    if (t.round === 1) { try { require('./pchat.js').announce('t:' + t.id, '🏆 ' + String(t.name || 'Turnir') + ' boshlandi! Kuzatib boring', (process.env.TG_APP_LINK || 'https://t.me/DraughtsPRObot/play') + '?startapp=lbt_' + t.id); } catch (e) {} }
    const roundNo = t.round;
    t.timer = setTimeout(() => checkNoShows(t, roundNo), NOSHOW_MS);
    if (t.timer.unref) t.timer.unref();
    push();
  }

  function forfeitIdle(b) {
    if (b.done) return;
    const room = roomsApi.get(b.roomId);
    if (!room || room.finished || room.plies >= 2) return; // soat o'zi hal qiladi
    const on = seat => !!(seat && seat.clientId && clients.has(seat.clientId));
    const wOn = on(room.white), bOn = on(room.black);
    if (!wOn && !bOn) { room.noshowBoth = true; roomsApi.forfeit(b.roomId, 'draw', 'noshow'); }
    else if (wOn && !bOn) roomsApi.forfeit(b.roomId, 'white', 'noshow');
    else if (!wOn && bOn) roomsApi.forfeit(b.roomId, 'black', 'noshow');
    else roomsApi.forfeit(b.roomId, room.turn === 'white' ? 'black' : 'white', 'noshow'); // yurish navbatidagi jim o'tirdi
  }

  function checkNoShows(t, roundNo) {
    if (t.status !== 'running' || t.round !== roundNo) return;
    for (const b of t.cur.slice()) forfeitIdle(b);
  }

  function onRoomFinished(room) {
    if (pairSvc && pairSvc.onFinish(room)) return;
    if (room.vsBot && !room.masterTest && !room.arena && !roomToBoard.has(room.id)) botRated(room);
    const sim = roomToSimul.get(room.id);
    if (sim) { roomToSimul.delete(room.id); return simulGameDone(sim, room); }
    const sr = roomToSeries.get(room.id) || (/^L/.test(String(room.id)) && room.ser) || null; delete room.ser;
    if (sr) { roomToSeries.delete(room.id); return seriesGameDone(sr, room); }
    const ref = roomToBoard.get(room.id);
    if (!ref) return;
    if (ref.t && ref.t.rated === false) room.unrated = true;   // 🤝 reytingsiz turnir: ochko va mukofot bor, reyting o'zgarmaydi
    const { t, b } = ref;
    if (b.done) return;
    if (t.type === 'arena') return arenaGameDone(t, b, room);
    if (t.type === 'olympic') return olyGameDone(t, b, room);
    b.done = true;
    b.winner = room.winner;
    b.noShow = room.noshowBoth ? 'both' : room.reason === 'noshow' ? 'one' : null;
    const pw = t.players.get(b.white), pb = t.players.get(b.black);
    let sw = 0, sb = 0;
    if (room.noshowBoth) { sw = 0; sb = 0; }
    else if (room.winner === 'white') sw = 2;   // shashka: g‘alaba 2 ochko
    else if (room.winner === 'black') sb = 2;
    else { sw = 1; sb = 1; }                     // durang 1 ochko
    const standardSwiss=!t.mix&&(!t.type||t.type==='swiss');
    const result=swissRules.score({winner:room.winner==='white'||room.winner==='black'?room.winner:'draw',both:room.noshowBoth,reason:room.reason,plies:room.plies,berserk:room.berserk||{},enabled:standardSwiss&&t.berserk===true&&room.swissBerserk===true,fire:standardSwiss&&t.fire===true,streakW:pw.streak||0,streakB:pb.streak||0,minPlies:ARENA_BERSERK_MIN_PLIES});
    const {baseW,baseB}=result; sw=result.sw; sb=result.sb; pw.streak=result.streakW;pb.streak=result.streakB;
    pw.score += sw; pb.score += sb; payWin(room, b.white, b.black, t.id);
    pw.res.push({ opp: pb.uid, pts: sw, basePts: baseW, rd: t.round, rid: b.roomId, archiveKey: room.archiveKey||null, col: 'w' }); pb.res.push({ opp: pw.uid, pts: sb, basePts: baseB, rd: t.round, rid: b.roomId, archiveKey: room.archiveKey||null, col: 'b' });
    if (b.board === 1) sysChat(t, { sys: 'res', w: pw.name, b: pb.name, wu: pw.uid, bu: pb.uid, sw, sb });
    if (room.reason === 'noshow') {
      if (room.noshowBoth) { pw.noshows++; pb.noshows++; }
      else if (room.winner === 'white') { pb.noshows++; pw.noshows = 0; }
      else if (room.winner === 'black') { pw.noshows++; pb.noshows = 0; }
    } else { pw.noshows = 0; pb.noshows = 0; }
    for (const p of [pw, pb]) {
      if (p.noshows >= 2 && !p.withdrawn) { p.withdrawn = true; toast(p.uid, '⚠️ ' + t.name + ': ketma-ket 2 marta kelmadingiz, turnirdan chiqarildingiz'); }
    }
    if (t.status === 'running' && !t.recoveryBlocked && t.cur.every(x => x.done)) {
      const left = [...t.players.values()].filter(p => !p.withdrawn).length;
      if (t.round >= t.rounds || left < 2) finishT(t);
      else {
        const gap = t.interval || NEXT_ROUND_MS;
        t.nextAt = Date.now() + gap;
        t.timer = setTimeout(() => { if (t.status === 'running') startRound(t); }, gap);
        if (t.timer.unref) t.timer.unref();
      }
    }
    push();
  }

  // 🏆 turnir yaratish (qo'lda va 🔁 doimiy andozadan). Xato bo'lsa — matn qaytadi
  function makeT(me, m, sys) {
    if (['mix','mixArena','master'].includes(m.kind) && !sys && !economy.isAdmin(me.uid)) return 'Bu turnirni faqat admin yaratadi';
    if (m.kind === 'master') return 'Seans uchun Master-klass formasidan foydalaning';
    if(m.kind==='swiss'&&!swissRules.swissTime(m.tc))return 'Swiss vaqtini to‘g‘ri kiriting: 0–180 daqiqa, 0–60 soniya (0+0 mumkin emas)';
    const mixArena = m.kind === 'mixArena';
    if (mixArena) {
      if (!sys && !economy.isAdmin(me.uid)) return 'Miks Arenani faqat admin ochadi';
      if (!mixArenaDuration(m.duration)) return 'Davomiylikni musbat butun daqiqada kiriting';
      m = Object.assign({}, m, { kind: 'arena', game: 'sh', tc: '3+2', flag: false, berserk: false, botIds: [], pos: 'std', rated: false });
    }
    // Explicit game identifier; legacy tournaments remain draughts.
    const game = String(m.game || 'sh');
    if (!['sh', 'ug', 'mm', 'go', 'gomoku'].includes(game)) return 'Noma’lum o‘yin turi';
    if (game !== 'sh') {
      if (m.kind !== 'arena') return 'Bu o‘yin uchun hozircha faqat Arena mavjud';
      m = Object.assign({}, m, { rated: false, berserk: false, botIds: [], minGames: 0, pos: 'std', flag: false });
    }

    const adm0 = !!sys || economy.isAdmin(me.uid);
    const cl = clubsApi.check(me.uid, m.clubIds); if (cl.error) return cl.error;
    if ((mixArena || game !== 'sh' || CHK.pos(m.pos) === 'chk') && cl.ids.includes(clubsApi.SYS)) return 'Bu Arena botlarni qo‘llamaydi';
    if (cl.ids.includes(clubsApi.SYS) && m.kind !== 'arena') return 'Botlar klubi faqat arenada ishlaydi';
    if (!adm0 && [...tournaments.values()].filter(x => x.status !== 'finished').length >= MAX_TOURNAMENTS) return 'Turnirlar soni limitga yetdi';   // tugaganlar (24 soat saqlanadi) hisobga kirmaydi; admin va doimiy turnirlarga limit yo'q
    // (bir vaqtda bitta ochiq turnir cheklovi olib tashlandi)
    const adm = economy.isAdmin(me.uid) || !!sys;
    const extra = {
      rated: m.rated !== false, chatOff: m.chat === false, flag: adm && !!m.flag && (m.kind === 'arena' || m.kind === 'swiss'), lead: Math.max(1, Math.min(20, Math.floor(Number(m.lead)) || 5)), desc: String(m.desc || '').replace(/[\u0000-\u001f<>]/g, ' ') .trim().slice(0, 500),
      announce: adm && !!m.announce, rec: m._rec || null
    };
    if (m.kind === 'arena') {
      const dur = mixArena ? Number(m.duration) : ARENA_DURATIONS.includes(Number(m.duration)) ? Number(m.duration) : 30;
      const delay = ARENA_STARTS.includes(Number(m.startIn)) ? Number(m.startIn) : 5;
      const startAt = sys ? Number(m.startAt) : (validStart(m.startAt) || (Date.now() + delay * 60000));
      const at = Object.assign({
        id: hex(3), type: 'arena', game, mixArena, name: cleanTitle(m.name) || ((mixArena ? 'Miks Arena ' : 'Arena ') + me.name),
        tc: tcOf(m.tc),
        creatorUid: me.uid, creatorName: me.name, status: 'reg', created: Date.now(),
        players: new Map(), round: 0, rounds: 0, cur: [], curBye: null, nextAt: 0,
        durationMin: dur, startAt, endAt: startAt + dur * 60000, gameNo: 0, ending: false,
        pos: CHK.pos(m.pos), berserk: m.berserk !== false, botIds: (adm && Array.isArray(m.botIds)) ? [...new Set(m.botIds.map(String))].filter(id => botAny(id)).slice(0, 12) : [], prize: m._prize || 0, prizePaid: m._paid || 0,
        places: Math.max(3, Math.min(10, Math.floor(Number(m.places)) || 3)),
        minGames: ARENA_MIN_GAMES.includes(Number(m.minGames)) ? Number(m.minGames) : 0
      }, extra);
      if (!sys) at.players.set(me.uid, newArenaPlayer(me));
      at.clubIds = at.flag ? [] : cl.ids; pickTeam(at, me.uid, m.cid); tournaments.set(at.id, at);
      return at;
    }
    const swAt = sys ? Number(m.startAt) : (validStart(m.startAt) || (SWISS_STARTS.includes(Number(m.startIn)) ? Date.now() + Number(m.startIn) * 60000 : 0));
    if (!swAt) return 'Turnir boshlanish vaqtini tanlang';
    const t = Object.assign({
      id: hex(3), name: cleanTitle(m.name) || ('Turnir ' + me.name), tc: m.kind==='swiss'?String(m.tc):tcOf(m.tc),
      creatorUid: me.uid, creatorName: me.name, status: 'reg', created: Date.now(),
      players: new Map(), round: 0, rounds: 0, cur: [], curBye: null, nextAt: 0,
      pos: CHK.pos(m.pos),
      prize: m._prize || 0, prizePaid: m._paid || 0, places: Math.max(3, Math.min(10, Math.floor(Number(m.places)) || 3)),
      berserk: m.kind === 'swiss' && m.berserk === true && swissRules.berserkTime(String(m.tc)), fire: m.kind === 'swiss' && m.fire === true, bhFirst: m.kind === 'swiss',
      roundsWanted: SWISS_ROUNDS.includes(Number(m.rounds)) ? Number(m.rounds) : 0,
      interval: SWISS_INTERVALS.includes(Number(m.interval)) ? Number(m.interval) * 1000 : 0,
      startAt: swAt
    }, extra);
    if (!sys) t.players.set(me.uid, newPlayer(me));
    if (m.kind === 'mix') {   // 🔀 Miks: shveytsar, har tur — boshqa o'yin
      if (!adm) return 'Miks turnirni faqat admin ochadi';
      const L = (Array.isArray(m.mix) ? m.mix : []).map(String).filter(g => MIX_G[g]).slice(0, 9);
      if (L.length < 2) return 'Kamida 2 ta o‘yin tanlang';
      t.mix = L; t.roundsWanted = L.length; t.tc = MIX_G.sh.tc; t.pos = 'std';
    }
    t.clubIds = t.flag ? [] : cl.ids; pickTeam(t, me.uid, m.cid); tournaments.set(t.id, t);
    return t;
  }
  // 🔁 DOIMIY TURNIRLAR: andoza (store.db.tRec) — tanlangan hafta kunlari va soatda turnir o'zi yaratiladi, REC_LEAD_H soat oldin e'lon
  const REC_LEAD_H = 1, DN = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];
  function recList() { const st = require('./store'); st.db.tRec = st.db.tRec || []; return st.db.tRec; }
  const cal = require('./reccal').create({ list: recList, store: () => require('./store'), tg: (a, b) => tgCall(a, b), appLink: () => process.env.TG_APP_LINK || process.env.APP_LINK || '',
    allowed: u => { try { return require('./notify.js').allowed(u, 'arena'); } catch (e) { return true; } }, elo: u => eloOf(u), fee: u => economy.joinFee(u), hidden: u => economy.isHidden(u),
    region: u => (require('./flags.js').badge(u) || {}).reg || '',
    canJoin: (u, p) => p.clubIds && p.clubIds.length && !clubsApi.inAny(u, p.clubIds) ? 'Bu turnir faqat klub a‘zolari uchun' : p.minGames && ratedGames(u) < p.minGames ? 'Ishtirok sharti: kamida ' + p.minGames + ' ta reytingli o‘yin (sizda ' + ratedGames(u) + ' ta)' : '' });
  // oldindan «Qatnashaman» bosgan odam ro'yxat ochilganda qo'shiladi (lbTJoin bilan bir xil shart va to'lov)
  function calJoin(t, uid) {
    const u = require('./store').users()[uid], ar = t.type === 'arena';
    if (!u || u.banned || t.status !== 'reg' || t.players.has(uid) || t.players.size >= (ar ? ARENA_MAX_PLAYERS : MAX_T_PLAYERS)) return {};
    if ((t.clubIds && t.clubIds.length && !clubsApi.inAny(uid, t.clubIds)) || (t.minGames && ratedGames(uid) < t.minGames)) return {};
    const q = economy.chargeJoin(uid); if (!q.ok) return { need: q.need };
    const me = { uid, name: cleanName(u.name) || 'O‘yinchi' };
    t.players.set(uid, ar ? newArenaPlayer(me) : newPlayer(me));
    t.paid = t.paid || new Set(); t.paid.add(uid); t.fee = t.fee || {}; t.fee[uid] = q.fee;
    return { ok: true, fee: q.fee };
  }
  const calView = c => cal.view(String(c.lb.uid), !!c.lb.tg && /^\d+$/.test(String(c.lb.uid)), economy.isAdmin(c.lb.uid));
  function recSave(me, m) {
    const days = [...new Set((Array.isArray(m.recDays) ? m.recDays : []).map(Number).filter(d => d >= 0 && d <= 6))].sort();
    if (!days.length) return 'Kamida bitta kunni tanlang';
    const at = Number(m.startAt) || 0; if (!at) return 'Boshlanish soatini tanlang (📅 Aniq sana va vaqt)';
    const d = new Date(at + 5 * 3600e3), hh = d.getUTCHours(), mm = d.getUTCMinutes();
    const L = recList(); if (L.length >= 20) return 'Doimiy turnirlar ko‘p (20)';
    const tpl = Object.assign({}, m); ['type', 'rec', 'recDays', 'startAt', 'startIn', '_prize', '_paid', '_rec'].forEach(k => delete tpl[k]);
    tpl.prize = Math.max(0, Math.floor(Number(m.prize) || 0));
    const r = { id: hex(3), name: cleanTitle(m.name) || 'Haftalik turnir', days, hh, mm, tpl, n: 0, made: {}, pause: false, skip: '', by: me.uid, at: Date.now() };
    L.push(r); require('./store').save();
    return Object.assign({ daysTxt: days.map(x => DN[x]).join(', '), time: String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') }, r);
  }
  // 👥 doimiy juftlik turniri (pairview.js formasi): shartlar bir martalik turnirniki bilan bir xil tekshiriladi
  function recPair(uid, m) {
    const days = [...new Set((Array.isArray(m.recDays) ? m.recDays : []).map(Number).filter(d => d >= 0 && d <= 6))].sort(), h = /^(\d{1,2}):(\d{2})$/.exec(String(m.time || ''));
    if (!days.length) throw Error('Kamida bitta kunni tanlang');
    if (!h || +h[1] > 23 || +h[2] > 59) throw Error('Boshlanish soatini tanlang');
    const L = recList(); if (L.length >= 20) throw Error('Doimiy turnirlar ko‘p (20)');
    const t = pairSvc.build(Object.assign({}, m, { startAt: Date.now() + 3600e3, delayMinutes: null }));
    L.push({ id: hex(3), pair: true, name: t.name.slice(0, 50), days, hh: +h[1], mm: +h[2], tpl: { kind: t.type, game: t.game, tc: t.tc, rounds: t.rounds, duration: t.durationMin, pos: t.pos, prize: t.prize, places: t.places, berserk: t.berserk, fire: t.fire }, n: 0, made: {}, pause: false, skip: '', by: String(uid), at: Date.now() });
    require('./store').save();
  }
  function recPairMake(r, startAt, dk) {
    const id = pairSvc.create(Object.assign({}, r.tpl, { name: r.name + ' #' + r.n, startAt }), r.id);
    try { cal.notify(pairSvc.brief(id), 'o', cal.joinAll(pairSvc.brief(id), dk, u => pairSvc.seat(id, u))); } catch (e) { console.log('[kalendar] eslatma xato:', e.message); }
    return id;
  }
  function recTick() {
    const L = recList(); if (!L.length) return;
    const now = Date.now(); let ch = false;
    for (const r of L) {
      if (r.pause || r.tpl.kind === 'olympic' || r.tpl.kind === 'ko') continue;
      for (let k = 0; k <= 7; k++) {   // bugundan 7 kungacha
        const day = new Date(now + 5 * 3600e3 + k * 86400e3), dk = day.toISOString().slice(0, 10);
        if (!r.days.includes(day.getUTCDay())) continue;
        const startAt = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), r.hh - 5, r.mm, 0);
        if (startAt <= now + 2 * 60000 || startAt - now > (r.pair ? 24 : REC_LEAD_H) * 3600e3) continue;   // juftlikka sherik topish kerak: ro‘yxat 1 kun oldin ochiladi
        if (r.made[dk] || require('./reccal').skipped(r, dk) || (r.pair && !pairSvc)) continue;
        r.made[dk] = 'x'; r.n = (r.n || 0) + 1; ch = true;
        const m = Object.assign({}, r.tpl, { name: (r.name + ' #' + r.n).slice(0, 30), startAt, _prize: r.tpl.prize || 0, _paid: 0, _rec: r.id, announce: r.tpl.announce !== false });
        let t; if (r.pair) { try { t = { id: recPairMake(r, startAt, dk), name: r.name }; } catch (e) { t = e.message; } } else t = makeT({ uid: 'sys', name: 'ShashkaPRO' }, m, true);
        if (typeof t === 'string') {
          console.log('[doimiy] yaratilmadi:', r.name, t); r.n--; delete r.made[dk];
          if (r.errAt !== dk) { r.errAt = dk; ch = true; for (const a of (process.env.ADMIN_IDS || '').split(',').map(z => z.trim()).filter(Boolean)) tgCall('sendMessage', { chat_id: Number(a), text: '⚠️ Doimiy turnir yaratilmadi: ' + r.name + ' (' + dk + ')\nSabab: ' + t }).catch(() => {}); }
          continue;
        }
        r.made[dk] = t.id; if (r.pair) { console.log('[doimiy] juftlik yaratildi:', t.name, dk); continue; }
        console.log('[doimiy] yaratildi:', t.name, dk);
        if (t.announce) { try { require('./tposter.js').announce(t); } catch (e) {} }
        try { cal.notify(t, 'o', cal.joinAll(t, dk, u => calJoin(t, u))); } catch (e) { console.log('[kalendar] eslatma xato:', e.message); }
      }
      for (const k of Object.keys(r.made)) if (Date.parse(k) < now - 14 * 86400e3) delete r.made[k];
    }
    if (ch) { require('./store').save(); }
    push(); // oldindan yaratilgan turnirlar ham 1 soat qolganda ko‘rinadi
  }
  setInterval(() => { try { recTick(); } catch (e) { console.log('[doimiy] xato:', e.message); } }, 30000).unref();
  // admin: ro'yxat va boshqaruv (to'xtatish / bu safar o'tkazib yuborish / o'chirish)
  function recPub() {
    const now = Date.now();
    return recList().map(r => {
      let next = 0;
      for (let k = 0; k <= 7 && !next; k++) { const day = new Date(now + 5 * 3600e3 + k * 86400e3); if (!r.days.includes(day.getUTCDay())) continue; const s0 = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), r.hh - 5, r.mm, 0); if (s0 > now) next = s0; }
      return { id: r.id, name: r.name, days: r.days, hh: r.hh, mm: r.mm, n: r.n || 0, pause: !!r.pause, skip: next && require('./reccal').skipped(r, new Date(next + 5 * 3600e3).toISOString().slice(0, 10)) ? new Date(next + 5 * 3600e3).toISOString().slice(0, 10) : '', next, tc: r.tpl.tc, kind: r.tpl.kind, prize: r.tpl.prize || 0, flag: !!r.tpl.flag, pair: !!r.pair, game: r.tpl.game || 'sh' };
    });
  }
  function finishT(t) {
    if (t.status === 'finished') return;
    if (t.timer) clearTimeout(t.timer);
    t.status = 'finished';
    t.finishedAt = Date.now(); archiveEpoch++; groupDeletes.finishTournament(t.id,t.finishedAt);groupDeletes.flush(); if (!t.paidOut) { t.paidOut = true; const r = economy.finishTournament(t.creatorUid, [...(t.paid || [])]); if (r.bonus) toast(t.creatorUid, '🪙 Yaratuvchi bonusi: +' + r.bonus); }
    t.nextAt = 0;
    const st = t.type === 'arena' ? arenaStandings(t) : standings(t);
    if (t.type !== 'arena' && st[0]) sysChat(t, { sys: 'end', text: 'Turnir tugadi · G‘olib: ' + st[0].name });
    if (t.type !== 'arena') for (const p of t.players.values()) { try { if (p.elo0 != null) p.elo1 = eloOf(p.uid); } catch (e) {} }   // yakuniy reyting o‘zgarishi qotiriladi
    if (t.prize > 0 && !t.prizeDone) {
      t.prizeDone = true;
      const el = st.filter(x => x.games > 0 && !x.bot && (t.type === "arena" || !x.withdrawn));
      const PZT = { 3: [50,30,20], 4: [40,28,20,12], 5: [35,25,18,13,9], 6: [30,22,17,13,10,8], 7: [28,20,15,12,10,8,7], 8: [26,19,15,12,10,8,5,5], 9: [24,18,14,11,10,8,6,5,4], 10: [22,17,13,11,9,8,7,5,4,4] };
      let sh = el.length >= 3 ? PZT[Math.min(t.places || 3, el.length)] : el.length === 2 ? [60, 40] : el.length === 1 ? [100] : [];
      // 🏳️ viloyat yoki 👥 klub turniri: 60% jamoalarga (1-2-3 o'rin 60/25/15), 40% shaxsiy 1-2-3 (50/30/20)
      let grp = null, gIcon = '', gWord = '';
      if (t.flag && el.length) {
        grp = require('./flags.js').regStandings(el, regOfT(t), leadOf(t)).filter(r => r.score > 0).slice(0, 3).map(r => ({ name: r.r, k: r.k, score: r.score, top: r.top }));
        gIcon = '🏳️'; gWord = 'Viloyatingiz';
      } else if (t.clubIds && t.clubIds.length && el.length) {
        grp = clubStandings(t).filter(x => x.score > 0).slice(0, 3).map(x => ({ name: x.name, k: '', score: x.score, top: x.top }));
        gIcon = '👥'; gWord = 'Klubingiz';
      }
      if (grp && grp.length) {
        const gPool = Math.floor(t.prize * 0.6), topPool = t.prize - gPool;
        t.payReg = []; t.payTop = []; t.payRegSum = [];
        const RW = [60, 25, 15], wTot = grp.reduce((a2, r, i) => a2 + RW[i], 0) || 1;
        grp.forEach((r, i) => {
          const pool = Math.floor(gPool * RW[i] / wTot), md = ['g‘olib', '2-o‘rin', '3-o‘rin'][i];
          t.payRegSum.push({ r: r.name, k: r.k, place: i + 1, amt: pool });
          (r.top || []).forEach(p => {
            const amt = Math.floor(pool * (p.score || 0) / (r.score || 1));
            if (amt > 0 && economy.add(p.uid, amt, 'tournament_region')) toast(p.uid, gIcon + ' ' + gWord + ' ' + md + '! Mukofot: +' + amt + ' tanga');
            t.payReg.push({ uid: p.uid, name: p.name, amt, reg: r.name, k: r.k, place: i + 1 });
          });
        });
        const T3 = el.length >= 3 ? [50, 30, 20] : el.length === 2 ? [60, 40] : [100];
        T3.forEach((pc, i) => { const amt = Math.floor(topPool * pc / 100); t.payTop.push({ uid: el[i].uid, name: el[i].name, amt }); (t.awards = t.awards || []).push({ uid: el[i].uid, name: el[i].name, place: i + 1, amt }); if (amt > 0 && economy.add(el[i].uid, amt, 'tournament_prize_' + (i + 1))) toast(el[i].uid, '🏆 ' + (i + 1) + '-o‘rin mukofoti: +' + amt + ' tanga'); });
        // yaxlitlashdan qolgan tangalar yo'qolmasin — umumiy g'olibga qo'shiladi
        const rest = t.prize - t.payReg.reduce((a, x) => a + x.amt, 0) - t.payTop.reduce((a, x) => a + x.amt, 0);
        if (rest > 0 && t.payTop[0] && economy.add(t.payTop[0].uid, rest, 'tournament_prize_rest')) { t.payTop[0].amt += rest; if (t.awards && t.awards[0]) t.awards[0].amt += rest; }
        sh = [];
      }
      sh.forEach((pc, i) => {
        const amt = Math.floor(t.prize * pc / 100);
        (t.awards = t.awards || []).push({ uid: el[i].uid, name: el[i].name, place: i + 1, amt: amt }); if (amt > 0 && economy.add(el[i].uid, amt, 'tournament_prize_' + (i + 1))) toast(el[i].uid, '🏆 ' + (i + 1) + '-o‘rin mukofoti: +' + amt + ' tanga');
      });
      if (!sh.length && !t.flag && t.prizePaid) economy.refund(t.creatorUid, t.prizePaid, 'refund_prize');
      if (t.daily && el[0]) {   // 🌙 kunlik arena g'olibiga 7 kunlik Premium
        try { const _st = require('./store'), _u = _st.users()[String(el[0].uid)]; if (_u) { require('./premium.js').grant(_u, 7, 'daily_arena'); toast(el[0].uid, '👑 Kunlik arena g‘olibi: +7 kunlik Premium!'); } } catch (e) {}
      }
      if (t.daily || t.sched) { const _st = require('./store'); _st.db.dailyFans = _st.db.dailyFans || {}; for (const p of t.players.values()) if (/^\d+$/.test(String(p.uid))) _st.db.dailyFans[p.uid] = Date.now(); _st.save(); }
    }
    const top = st[0] ? st[0].name : '-';
    try { require('./pchat.js').annEnd('t:' + t.id, st[0] && st[0].score > 0 ? st[0].name : ''); } catch (e) {}
    if (t.clubIds && t.clubIds.length) {
      const cs = clubStandings(t);
      if (cs.length > 1) {
        clubsApi.award(cs);
        const rt = clubsApi.official(t) ? clubsApi.rate(cs) : [];   // 🏆 klub reytingi: o'ringa qarab ball (faqat rasmiy turnir)
        const rBy = new Map(rt.map(x => [x.id, x]));
        if (cs[0]) for (const p of t.players.values()) {
          let ln = '🏅 Klublar hisobida g‘olib: ' + cs[0].name + ' (' + cs[0].score + ')';
          const my = rBy.get(teamOf(t, p.uid));
          if (my) ln += '\n🏆 ' + my.name + ' reytingi: ' + my.before + ' → ' + my.after + ' (' + (my.d >= 0 ? '+' : '') + my.d + ')';
          toast(p.uid, ln);
        }
      }
    }
    try {
      if (st[0] && st[0].score > 0 && t.players.size >= MIN_T_PLAYERS) {
        const _st = require('./store'), _u = _st.users()[String(st[0].uid)];
        if (_u) { _u.tournWins = (_u.tournWins || 0) + 1; _st.save(); }
      }
    } catch (e) {}
    try {   // 🎖 «Botlar ovchisi»: Botlar va Insonlar turnirida umumiy 1-o'rin inson bo'lsa
      const P = require('./tposter.js'), w0 = st.find(x => x.games > 0);
      if (P.isHvb(t) && w0 && !w0.bot && /^\d+$/.test(String(w0.uid)) && w0.score > 0) {
        const _st = require('./store'), _u = _st.users()[String(w0.uid)];
        if (_u) {
          _u.bhunt = (_u.bhunt || []).concat([{ at: Date.now(), tid: t.id, n: String(t.name || '').slice(0, 60), s: w0.score }]).slice(-50); _st.save();
          toast(w0.uid, '🎖 Tabriklaymiz! Siz barcha botlarni ortda qoldirdingiz — «Botlar ovchisi» nishoni sizniki!');
          tgCall('sendMessage', { chat_id: Number(w0.uid), text: '🎖 Tabriklaymiz!\n\n' + t.name + ' turnirida barcha botlarni ortda qoldirib, 1-o‘rinni oldingiz.\n«Botlar ovchisi» nishoni profilingizga qo‘shildi (' + _u.bhunt.length + '-marta).' });
        }
      }
    } catch (e) { console.log('[bhunt]', e.message); }
    let regsF = [], regRt = new Map();
    if (t.flag) {
      try { regsF = require('./flags.js').regStandings(st, regOfT(t), leadOf(t)); } catch (e) {}
      try { if (clubsApi.official(t) && t.players.size >= MIN_T_PLAYERS) regRt = new Map(clubsApi.rateRegions(regsF).map(x => [x.reg, x])); } catch (e) { console.log('[viloyat reytingi]', e.message); }
    }
    for (const p of t.players.values()) {
      const rank = st.findIndex(x => x.uid === p.uid) + 1;
      toast(p.uid, '🏆 ' + t.name + ' tugadi. G‘olib: ' + top + '. Sizning o‘rningiz: ' + rank);
      if (t.flag && regsF.length && /^\d+$/.test(String(p.uid))) {   // 🛡 viloyatingiz natijasi — shaxsiy xabar
        const b = require('./flags.js').badgeOf(teamOf(t, p.uid), p.uid), ri = b ? regsF.findIndex(r => r.r === b.reg) : -1;
        const rr = b && regRt.get(b.reg);
        if (rr) toast(p.uid, '🏆 ' + rr.name + ' reytingi: ' + rr.before + ' → ' + rr.after + ' (+' + rr.d + ')');
        if (ri >= 0) { const R = regsF[ri]; tgCall('sendMessage', { chat_id: Number(p.uid), text: '🏁 ' + t.name + ' yakunlandi!\n\n👑 G‘olib viloyat: ' + regsF[0].k + ' ' + regsF[0].r + ' — ' + regsF[0].score + ' ochko\n🛡 Viloyatingiz: ' + (ri + 1) + '-o‘rin — ' + R.score + ' ochko\n⭐ Viloyatingiz yulduzlari: ' + R.top.slice(0, 3).map(x => x.name + ' — ' + x.score).join(' · ') + '\n\nSizning o‘rningiz: ' + rank }).catch(() => {}); }
      }
    }
    if (t.announce || t.flag) {   // 📣 natija kanalga (e'longa javob sifatida)
      try { const stB = st.filter(x => x.games > 0 && !x.bot).map(x => Object.assign({}, x, require('./flags.js').badge(x.uid) || {})); require('./tposter.js').result(t, stB, regsF.filter(r => r.score > 0), { reg: t.payReg || [], top: t.payTop || [], regSum: t.payRegSum || [] }, st.filter(x => x.games > 0)); } catch (e) { console.log('[tposter]', e.message); }
    }
    saveTournaments();push();
  }

  // ---------- Arena ----------
  // Arena readiness is authenticated, bound to a hall connection and assignment epoch.
  function arenaHallRequired(t) { return !t.mixArena && (!t.game || t.game === 'sh'); }
  function arenaHallReady(t,p,now=Date.now()) {
    if(p.bot || !arenaHallRequired(t)) return true;
    return connsOf(p.uid).some(c=>c.ws && c.ws.readyState===1 && !c.lb.inRoom &&
      c.lb.arenaHall===String(t.id) && c.lb.arenaHallEpoch===(p.hallEpoch||0) &&
      now-(c.lb.arenaHallAt||0)<8000);
  }
  function arenaHallConsume(t,p) {
    if(!arenaHallRequired(t)||p.bot)return;
    p.hallEpoch=(p.hallEpoch||0)+1;
    for(const c of connsOf(p.uid)){c.lb.arenaHall='';c.lb.arenaHallAt=0;}
  }
  function newArenaPlayer(me) {
    const now = Date.now();
    return {
      uid: me.uid, name: me.name, score: 0, streak: 0, games: 0, wins: 0, draws: 0, losses: 0,
      busy: false, withdrawn: false, lastOpp: null, recent: [], colors: { w: 0, b: 0 },
      waitingSince: now, lastScoreAt: now, hallEpoch: 0,
      elo0: olyElo(me.uid), sheet: '', oppSum: 0   // sheet: har o'yin ochkosi (lidraughts kabi), olovdagisi katta harf
    };
  }

  function startArena(t) {
    if (t.status !== 'reg') return;
    if ((t.game && t.game !== 'sh') || t.pos === 'chk') { t.botIds = []; t.clubIds = (t.clubIds || []).filter(x => x !== clubsApi.SYS); }   // botlar Checkersni bilmaydi
    for (const id of [...(t.botIds || []), ...((t.clubIds || []).includes(clubsApi.SYS) ? clubsApi.sysBots() : [])]) {
      const b = botAny(id); if (!b || t.players.has(b.uid)) continue;
      const p = newArenaPlayer({ uid: b.uid, name: '🤖 ' + b.name }); p.bot = true; t.players.set(b.uid, p);
    }
    t.status = 'running';
    try { require('./pchat.js').announce('t:' + t.id, '🏆 ' + String(t.name || 'Arena') + ' boshlandi! Hozir qo‘shiling', (process.env.TG_APP_LINK || 'https://t.me/DraughtsPRObot/play') + '?startapp=lbt_' + t.id); } catch (e) {}   // 📣 umumiy chatga e'lon
    const now = Date.now();
    for (const p of t.players.values()) {
      p.waitingSince = now - ARENA_PAIR_DELAY_MS;
      toast(p.uid, '⚔️ ' + t.name + ' boshlandi!');
    }
    push();
  }

  function nextArenaRoomId(t) {
    let id;
    do { id = 'A' + t.id + 'G' + (++t.gameNo); } while (roomsApi.get(id));
    return id;
  }

  function startArenaGame(t, a, b) {
    const game = arenaGameAt(t, Date.now());
    const tc = t.mixArena ? MIX_G[game].tc : t.tc;
    const da = a.colors.w - a.colors.b, db = b.colors.w - b.colors.b;
    let w = a, k = b;
    if (db < da || (da === db && Math.random() < 0.5)) { w = b; k = a; }
    const roomId = nextArenaRoomId(t);
    w.colors.w++; k.colors.b++;
    w.busy = true; k.busy = true;
    arenaHallConsume(t,w); arenaHallConsume(t,k);
    if (game !== 'sh') {
      const board = { board: t.gameNo, roomId: '', white: w.uid, black: k.uid, done: false, winner: null, g: game };
      const xid = mixRoom(game, w, k, (res, info) => {
        if (board.done) return;
        info = info || {};
        arenaGameDone(t, board, { id: board.roomId, winner: res === 1 ? 'white' : res === 2 ? 'black' : 'draw', plies: info.plies || 0, reason: info.noshow ? 'noshow' : (info.why || ''), noshowBoth: !!info.noshowBoth, unrated: true, tc });
      }, { tc, noshowMs: 15000, waitForBoth: t.mixArena });
      if (!xid) { w.busy = k.busy = false; w.colors.w--; k.colors.b--; w.waitingSince = k.waitingSince = Date.now(); return; }
      board.roomId = xid; t.cur.push(board);
      for (const [p, opp, color] of [[w,k,'white'],[k,w,'black']]) sendUid(p.uid, { type: 'lbGo', roomId: xid, reason: 'arena', mixArena: !!t.mixArena, tname: t.mixArena ? t.name + ' · ' + MIX_G[game].t : t.name, round: 0, color, opponent: opp.name, tc });
      return;
    }
    if (w.bot || k.bot) {
      const bt = botAny((w.bot ? w : k).uid), op = CHK.open(t.pos, pickOpening);
      const side = x => x.bot ? { uid: x.uid, name: x.name, clientId: 'ai_' + x.uid } : { uid: x.uid, name: x.name };
      roomsApi.create(roomId, { tc, arena: true, noBerserk: true, vsBot: true, opening: op, botCfg: Object.assign({ id: bt.uid, ponder: !!bt.ponder }, botPow(bt)), white: side(w), black: side(k) });
    } else openRoom(roomId, tc, w, k, true, CHK.open(t.pos, pickOpening), t.berserk === false);
    const board = { board: t.gameNo, roomId, white: w.uid, black: k.uid, done: false, winner: null };
    t.cur.push(board);
    roomToBoard.set(roomId, { t, b: board });
    watchArenaOpening(t, board);
    if (!w.bot) sendUid(w.uid, { type: 'lbGo', roomId, tid: t.id, regional: !!t.flag, reason: 'arena', mixArena: !!t.mixArena, tname: t.mixArena ? t.name + ' · ' + MIX_G[game].t : t.name, round: 0, color: 'white', opponent: k.name, tc });
    if (!k.bot) sendUid(k.uid, { type: 'lbGo', roomId, tid: t.id, regional: !!t.flag, reason: 'arena', mixArena: !!t.mixArena, tname: t.mixArena ? t.name + ' · ' + MIX_G[game].t : t.name, round: 0, color: 'black', opponent: w.name, tc });
  }

  function watchArenaOpening(t, board) {
    const roomId = board.roomId, initialRoom = roomsApi.get(roomId);
    const w = t.players.get(board.white), k = t.players.get(board.black);
    if (!initialRoom || !w || !k) return;
    let ply = initialRoom.plies, deadline = Date.now() + ARENA_NOSHOW_MS;
    initialRoom.arenaFirstDeadline = deadline;
    const timer = setInterval(() => {
      const room = roomsApi.get(roomId);
      if (board.done || !room || room.finished || room.plies >= 2) { clearInterval(timer); return; }
      const now = Date.now();
      if (ply !== room.plies) { ply = room.plies; deadline = room.arenaFirstDeadline || now + ARENA_NOSHOW_MS; }
      if (room.arenaFirstDeadline && room.arenaFirstDeadline !== deadline) deadline = room.arenaFirstDeadline;
      if (!room.arenaFirstDeadline) room.arenaFirstDeadline = deadline;
      if (now < deadline) return;
      const online = (p, seat) => !p.withdrawn && (p.bot || !!(seat && seat.clientId && clients.has(seat.clientId)));
      const wo = online(w, room.white), bo = online(k, room.black);
      clearInterval(timer);
      if (!wo && !bo) { room.noshowBoth = true; roomsApi.forfeit(roomId, 'draw', 'noshow'); }
      else if (!wo) roomsApi.forfeit(roomId, 'black', 'noshow');
      else if (!bo) roomsApi.forfeit(roomId, 'white', 'noshow');
      else roomsApi.forfeit(roomId, room.turn === 'white' ? 'black' : 'white', 'noshow');
    }, 100);
    if (timer.unref) timer.unref();
  }

  // arena: o‘yinchiga botdan xabar — faqat u ilovada ulanmagan bo‘lsa (spam bo‘lmasin)
  function arenaDm(p, text) {
    if (!p || p.bot || !/^\d+$/.test(String(p.uid)) || connsOf(p.uid).length) return;
    tgCall('sendMessage', { chat_id: Number(p.uid), text }).catch(() => {});
  }
  function regionPairs(avail, regOf, rec, ok) {
    rec = rec || ((a, b) => a.lastOpp === b.uid || b.lastOpp === a.uid); ok = ok || (() => true);
    const groups = new Map();
    for (const p of avail) {
      const reg = regOf(p.uid);
      const key = reg ? 'r:' + reg : 'u:' + p.uid;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    }
    const byWait = (a,b) => (a.waitingSince || 0) - (b.waitingSince || 0);
    for (const g of groups.values()) g.sort(byWait);
    const out = [];
    for (;;) {
      const gs = [...groups.values()].filter(g => g.length).sort((a,b) => b.length-a.length || byWait(a[0],b[0]));
      if (gs.length < 2) break;
      const a = gs[0].shift();
      // raqib barcha boshqa viloyatlardan qidiriladi; yaqinda o'ynagan raqib — faqat oxirgi variant va kutishdan keyin
      let pick = null, back = null;
      for (const g of gs.slice(1)) {
        const i = g.findIndex(b => !rec(a, b));
        if (i >= 0) { pick = g.splice(i, 1)[0]; break; }
        if (!back) { const k = g.findIndex(b => ok(a, b)); if (k >= 0) back = [g, k]; }
      }
      if (!pick && back) pick = back[0].splice(back[1], 1)[0];
      if (pick) out.push([a, pick]);   // mos raqib yo'q — a shu safar kutadi
    }
    return out;
  }
  function regionalArenaPair(t, regOf) {
    const occupied = new Set();
    for (const tour of tournaments.values()) if (tour.status === 'running') {
      for (const b of tour.cur || []) if (!b.done) {
        occupied.add(String(b.white)); occupied.add(String(b.black));
      }
    }
    if (roomsApi.rooms) for (const r of roomsApi.rooms.values()) {
      if (r.finished || !r.white || !r.black) continue;
      occupied.add(String(r.white.uid)); occupied.add(String(r.black.uid));
    }
    const now = Date.now();
    const avail = [...t.players.values()].filter(p => !p.withdrawn && !p.busy && !occupied.has(String(p.uid)) &&
      now - (p.waitingSince || 0) >= ARENA_PAIR_DELAY_MS && arenaHallReady(t,p,now) &&
      (p.bot || connsOf(p.uid).some(c => c.ws && c.ws.readyState === 1)));
    let made = false;
    const rn = arenaRecentN(t);
    for (const [a,b] of regionPairs(avail, regOf, (x, y) => arenaIsRecent(x, y, rn), (x, y) => arenaRematchOk(t, x, y, now))) {
      if (a.bot && b.bot) {
        if ((t.cur || []).filter(x => x.bb).length >= ARENA_BB_MAX) continue;
        startBotBot(t,a,b);
      } else startArenaGame(t,a,b);
      made = true;
    }
    if (made) push();
  }
  function arenaPair(t) {
    const now = Date.now();
    if (t.endAt && (t.mixArena ? now >= t.endAt : t.endAt - now < 60000)) return;   // oxirgi daqiqada yangi juftlik yo'q (lidraughts kabi)
    if (isTeam(t)) return regionalArenaPair(t, regOfT(t));   // viloyat va klublar jangi: jamoadoshlar o'zaro o'ynamaydi
    const avail = shuffle([...t.players.values()].filter(p =>
      !p.withdrawn && !p.busy && arenaHallReady(t,p,now) && (t.mixArena || now - p.waitingSince >= ARENA_PAIR_DELAY_MS) && (t.mixArena ? !p.bot && connsOf(p.uid).some(c => c.ws.readyState === 1) : p.bot || connsOf(p.uid).length)
    )).sort((a, b) => (t.mixArena ? a.waitingSince - b.waitingSince : 0) || b.score - a.score || (!a.games && !b.games ? olyElo(b.uid) - olyElo(a.uid) : 0));   // lichess: birinchi tur — reytingi yaqinlar, keyin — turnirdagi o'rni yaqinlar
    const used = new Set(), rn = arenaRecentN(t);
    let made = false;
    // 🏳️ viloyatlar kubogi: bir viloyat o'yinchilari o'zaro umuman o'ynamaydi
    const regOf = t.flag ? (u => { try { const b = require('./flags.js').badge(u); return b ? b.reg : ''; } catch (e) { return ''; } }) : null;
    for (let i = 0; i < avail.length; i++) {
      const a = avail[i];
      if (used.has(a)) continue;
      let pick = null, back = null;
      const ra = regOf ? regOf(a.uid) : '';
      for (let j = i + 1; j < avail.length; j++) {
        const b = avail[j];
        if (used.has(b)) continue;
      if (a.bot && b.bot) continue;   // bot–bot keyingi bosqichda (odamlar birinchi juftlanadi)
        if (regOf && ra && regOf(b.uid) === ra) continue;   // bir viloyat — hech qachon juftlanmaydi
        if (arenaIsRecent(a, b, rn)) {   // yaqinda o'ynagan — faqat boshqa raqib bo'lmasa va kutishdan keyin
          if (!back && arenaRematchOk(t, a, b, now)) back = b;
          continue;
        }
        pick = b; break;
      }
      if (!pick) pick = back;
      if (!pick) continue;   // boshqa viloyatdan raqib yo'q — kutadi
      used.add(a); used.add(pick);
      startArenaGame(t, a, pick);
      arenaDm(a, '⚔️ ' + t.name + ': yangi tur boshlandi!\nRaqibingiz: ' + String(pick.name || '').slice(0, 30) + '. U sizni kutyapti — ilovaga kirib o‘yinni boshlang.');
      arenaDm(pick, '⚔️ ' + t.name + ': yangi tur boshlandi!\nRaqibingiz: ' + String(a.name || '').slice(0, 30) + '. U sizni kutyapti — ilovaga kirib o‘yinni boshlang.');
      made = true;
    }
    // 🤖⚔️🤖 bo'sh qolgan botlar bir-biri bilan haqiqiy o'yin (serverda); bot o'yinlari ko'pi bilan ARENA_BB_MAX ta parallel
    const freeBots = avail.filter(p => p.bot && !used.has(p));
    let bbN = (t.cur || []).filter(x => x.bb).length;
    for (let i = 0; i < freeBots.length && bbN < ARENA_BB_MAX; i++) {
      const a = freeBots[i]; if (used.has(a)) continue;
      const b = freeBots.slice(i + 1).find(x => !used.has(x) && !(x.lastOpp === a.uid && a.lastOpp === x.uid)) || freeBots.slice(i + 1).find(x => !used.has(x));
      if (!b) break;
      used.add(a); used.add(b); bbN++;
      startBotBot(t, a, b); made = true;
    }
    if (made) push();
  }
  function startBotBot(t, a, b) {
    let w = a, k = b; if (Math.random() < 0.5) { w = b; k = a; }
    const roomId = nextArenaRoomId(t);
    w.colors.w++; k.colors.b++; w.busy = true; k.busy = true;
    const board = { board: t.gameNo, roomId, white: w.uid, black: k.uid, done: false, winner: null, bb: true };
    t.cur.push(board);
    const cfg = uid => { const bt = botAny(uid); return bt ? botPow(bt) : { secs: 1, blunder: 0 }; };
    require('./arenabb.js').play({ roomId, tc: t.tc, white: { uid: w.uid, cfg: cfg(w.uid) }, black: { uid: k.uid, cfg: cfg(k.uid) }, alive: () => tournaments.has(t.id) && t.status === 'running' && !board.done })
      .then(r => { if (board.done || !tournaments.has(t.id) || r.reason === 'stop') { w.busy = false; k.busy = false; t.cur = (t.cur || []).filter(x => x !== board); return; } arenaGameDone(t, board, { id: roomId, winner: r.winner, plies: r.plies, berserk: {}, reason: r.reason }); })
      .catch(e => { console.log('[arenabb]', e.message); w.busy = false; k.busy = false; t.cur = t.cur.filter(x => x !== board); });
  }

  // Ochko: g'alaba 2, durang 1. Olovda (ketma-ket 2 g'alabadan keyin) g'alaba 4, durang 2.
  // Durang yoki mag'lubiyat olovni o'chiradi.
  // Arena: o'yinga kirmaslik. Birinchi marta — faqat ogohlantirish, ketma-ket ikkinchi marta — pauza.
  function arenaNoshow(t, p) {
    if (!p || p.bot) return;
    p.arenaNoshows = (p.arenaNoshows || 0) + 1;
    if (p.arenaNoshows >= 2) { p.withdrawn = true; toast(p.uid, '⚠️ ' + t.name + ': ketma-ket 2 marta o‘yinga kirmadingiz, pauzadasiz. Qaytish uchun „Qatnashish“ni bosing'); }
    else toast(p.uid, '⚠️ ' + t.name + ': o‘yinga kirmadingiz. Yana bir marta kirmasangiz, pauzaga tushasiz');
  }
  function arenaGameDone(t, b, room) {
    b.done = true;
    b.winner = room.winner;
    t.cur = t.cur.filter(x => x !== b);
    roomToBoard.delete(room.id);
    if (room.reason === 'arena_cancel') {
      const w = t.players.get(b.white), k = t.players.get(b.black);
      for (const p of [w, k]) if (p) { p.busy = false; p.waitingSince = Date.now(); }
      if (w) w.colors.w = Math.max(0, w.colors.w - 1);
      if (k) k.colors.b = Math.max(0, k.colors.b - 1);
      push(); return;
    }
    if (t.status === 'finished') {   // ⏱ turnir allaqachon yakunlangan: ochko qo'shilmaydi, reyting va tanga odatdagidek
      const w = t.players.get(b.white), k = t.players.get(b.black);
      if (w) w.busy = false; if (k) k.busy = false;
      if (!(w && w.bot) && !(k && k.bot)) payWin(room, b.white, b.black, t.id); else if (!(w && w.bot && k && k.bot)) botRated(room);
      push(); return;
    }
    const pw = t.players.get(b.white), pb = t.players.get(b.black);
    const now = Date.now();
    (t.hist = t.hist || []).push({ white: b.white, black: b.black, whiteName: pw ? pw.name : '?', blackName: pb ? pb.name : '?', winner: b.winner || 'draw', at: now }); /*TVHIST*/
    if (t.hist.length > 60) t.hist.splice(0, t.hist.length - 60);
    // Berserk: rooms.js room.berserk = { white: bool, black: bool } ni to'ldiradi.
    // Berserk qilgan o'yinchi g'alaba qozonsa +1 ochko (kamida ARENA_BERSERK_MIN_PLIES yurishdan keyin).
    const eW = olyElo(b.white), eB = olyElo(b.black);
    const award = (p, kind, color) => {
      const fire = !t.mixArena && p.streak >= ARENA_FIRE_AFTER;
      p.oppSum = (p.oppSum || 0) + (color === 'white' ? eB : eW);
      let pts = 0;
      if (kind === 'win') {
        pts = fire ? 4 : 2; p.streak++; p.wins++;
        const bz = room.berserk && room.berserk[color];
        if (!t.mixArena && bz && room.plies >= ARENA_BERSERK_MIN_PLIES) pts += 1;
      }
      else if (kind === 'draw') {
        pts = (!t.mixArena && room.plies < ARENA_MIN_DRAW_PLIES) ? 0 : (fire ? 2 : 1);
        p.streak = 0; p.draws++;
      } else { p.streak = 0; p.losses++; }
      if (pts) { p.score += pts; p.lastScoreAt = now; }
      p.games++;
      { const ch = pts > 9 ? '9' : String(pts); p.sheet = ((p.sheet || '') + (fire && kind !== 'loss' ? ({ '0': 'o' }[ch] || String.fromCharCode(64 + Number(ch))) : ch)).slice(-120); }
      p.ag = (p.ag || []).concat([{ rid: room.id, opp: String(color === 'white' ? pb.uid : pw.uid), col: color === 'white' ? 'w' : 'b', r: kind[0], oe: color === 'white' ? eB : eW, pl: room.plies || 0, at: now }]).slice(-120);   // sheet bilan parallel: raqam bosilsa shu o'yin ochiladi   // olovdagi: B=2, D=4, E=5 …
    };
    if (room.noshowBoth) {
      for (const p of [pw, pb]) arenaNoshow(t, p);
    } else {
      if (room.winner === 'white') { award(pw, 'win', 'white'); award(pb, 'loss', 'black'); }
      else if (room.winner === 'black') { award(pb, 'win', 'black'); award(pw, 'loss', 'white'); }
      else { award(pw, 'draw', 'white'); award(pb, 'draw', 'black'); }
      if (room.reason === 'noshow') {
        const lost = room.winner === 'white' ? pb : room.winner === 'black' ? pw : null;
        if (lost) arenaNoshow(t, lost);
      }
      if (room.reason !== 'noshow') { pw.arenaNoshows = 0; pb.arenaNoshows = 0; }
      else { const here = room.winner === 'white' ? pw : room.winner === 'black' ? pb : null; if (here) here.arenaNoshows = 0; }
    }
    if (!(pw && pw.bot) && !(pb && pb.bot)) payWin(room, b.white, b.black, t.id); else if (!(pw && pw.bot && pb && pb.bot)) botRated(room);   // ⭐ arenada bot bilan o'yin ham reytingli
    arenaRemember(pw, pb); arenaRemember(pb, pw);
    pw.busy = false; pb.busy = false;
    pw.waitingSince = now; pb.waitingSince = now;
    push();
  }

  // Boshlanmagan turnir yopilganda: sovrin tashkilotchiga, chipta ishtirokchilarga qaytadi (bir marta)
  function refundTour(t) {
    if (t.refunded) return; t.refunded = true;
    if (t.prizePaid && t.creatorUid !== 'sys') economy.refund(t.creatorUid, t.prizePaid, 'refund_create');
    for (const p of (t.paid || [])) { const f = t.fee && t.fee[p] != null ? t.fee[p] : economy.CFG.JOIN_FEE; if (f) economy.refund(p, f, 'refund_join'); }
    for (const x of (t.sponsors || [])) if (x.sum > 0) economy.refund(x.uid, x.sum, 'refund_sponsor');
  }
  function dropTour(t, text) {
    console.log('[turnir] yopildi:', t.id, t.name); tournaments.delete(t.id); try { require('./pchat.js').annEnd('t:' + t.id, ''); } catch (e) {} refundTour(t);
    if (t.announce || t.annSentTo || t.annGrp || t.annMsg) { try { require('./tposter.js').cancelAnn(t); } catch (e) {} }
    for (const p of t.players.values()) toast(p.uid, text);
  }
  function arenaTick() {
    if (!tReady) return;
    const now = Date.now();
    for (const t of tournaments.values()) {
      if (t.type !== 'arena') {
        if (t.status === 'reg' && t.startAt && now >= t.startAt) {
          if (t.players.size >= MIN_T_PLAYERS) startT(t);
          else {
            if (!t.shortAt) { t.shortAt = t.startAt; toast(t.creatorUid, '⏳ ' + t.name + ': kamida ' + MIN_T_PLAYERS + ' o‘yinchi kerak. 30 daqiqa kutiladi, yetmasa bekor qilinadi va tangalar qaytariladi'); }
            if (now - t.shortAt >= SHORT_WAIT) dropTour(t, t.name + ': o‘yinchi yetmadi, turnir bekor qilindi. Tangalar qaytarildi');
            else t.startAt = now + 60000;
          }
          push();
        }
        continue;
      }
      if (t.status === 'reg' && now >= t.startAt) startArena(t);
      if (t.status !== 'running') continue;
      if (!t.ending && now >= t.endAt) { t.ending = true; t.endingAt = now; push(); }
      // ⏱ vaqt tugadi: boshlangan o'yinlar tugashini kutamiz, lekin ko'pi bilan ARENA_END_GRACE_MS.
      // Shundan keyin natija e'lon qilinadi — bitta cho'zilgan o'yin butun turnirni ushlab turmasin.
      if (t.ending) {
        if (!t.cur.length || (!t.mixArena && now - (t.endingAt || now) >= ARENA_END_GRACE_MS)) {
          if (t.cur.length) console.log('[arena] ' + t.name + ': ' + t.cur.length + ' o‘yin tugamadi, natija kutilmasdan e‘lon qilindi');
          finishT(t);
        }
        continue;
      }
      arenaPair(t);
    }
  }

  // ---------- Simul: bitta xo'jayin ko'p o'yinchi bilan bir vaqtda ----------
  const smStore = require('./store');
  let smReady = false;
  const smAmount = n => Math.max(0, Math.min(10000, Math.floor(Number(n) || 0)));
  function saveSimuls(){
    if(!smReady)return Promise.resolve(false);
    const all=[...simuls.values()].filter(x=>x.master);const tests=all.filter(x=>x.test&&x.status==='finished').sort((a,b)=>(b.finishedAt||0)-(a.finishedAt||0)).slice(0,10);const events=all.filter(x=>!x.test||x.status!=='finished'||tests.includes(x)).map(x=>({...x,players:[...x.players.entries()].map(([key,p])=>({...p,saveKey:key}))}));
    const ids=events.filter(x=>x.status==='running').flatMap(x=>x.games.filter(g=>!g.done).map(g=>g.roomId));
    const value={events,rooms:roomsApi.masterRoomSnapshots(ids)};
    smStore.db.masterSimuls=events;
    smStore.save();
    return smStore.saveMasterCheckpoint(value);
  }
  function restoreSimuls(){
    if(smReady||!smStore.isReady())return;
    if(roomsApi.restore&&!roomsApi.restore())return;
    const cp=smStore.db.masterCheckpoint;
    const source=cp&&Array.isArray(cp.events)?cp.events:(smStore.db.masterSimuls||[]);
    if(cp&&Array.isArray(cp.rooms))roomsApi.restoreMasterRooms(cp.rooms);
    smReady=true;
    const recovered=[];
    for(const raw of source){
      if(!raw||!raw.id||!Array.isArray(raw.players)||!Array.isArray(raw.games))continue;
      const sm={...raw,players:new Map(raw.players.map((p,i)=>[raw.test?(p.saveKey||'test_'+i):String(p.uid),p]))};
      simuls.set(sm.id,sm);
      if(sm.status==='running'){
        for(const g of sm.games){
          if(g.done)continue;
          const rm=roomsApi.get(g.roomId);
          if(rm&&!rm.finished){roomToSimul.set(g.roomId,{sm,g});if(!sm.master&&!sm.test){const timer=setTimeout(()=>simulNoShow(g,sm),SIMUL_NOSHOW_MS);if(timer.unref)timer.unref();}}
          else if(rm&&rm.finished&&['white','black','draw'].includes(rm.winner)){recovered.push({sm,g,room:rm});}
          else {g.done=true;g.result='none';g.reason='restore_missing';sm.interrupted=true;}
        }
        if(sm.games.every(g=>g.done)){sm.status='finished';sm.finishedAt=Date.now();}
      }
    }
    for(const x of recovered)simulGameDone(x,x.room,true);
    saveSimuls();push();
    masterSend.resume();
  }
  function masterCover(raw){
    if(raw==null||raw==='')return '';
    if(typeof raw!=='string'||raw.length>48000||!/^data:image\/jpeg;base64,\/[A-Za-z0-9+/]+={0,2}$/.test(raw))return null;
    const data=raw.slice(23);
    if(data.length%4!==0)return null;
    const bytes=Buffer.from(data,'base64');
    if(bytes.length<16||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217||bytes.toString('base64')!==data)return null;
    return raw;
  }
  function smStats(uid, period, now=Date.now()){
    const day=new Date(now+18000000),y=day.getUTCFullYear(),m=day.getUTCMonth(),d=day.getUTCDate();
    const from=period==='week'?Date.UTC(y,m,d-(day.getUTCDay()+6)%7)-18000000:period==='month'?Date.UTC(y,m,1)-18000000:period==='year'?Date.UTC(y,0,1)-18000000:0;
    const fresh=()=>({events:0,games:0,w:0,d:0,l:0,reward:0,pending:0,score:0});
    const all=fresh(),personal=fresh(),host=fresh();
    for(const sm of simuls.values()){
      if(!sm.master||sm.test)continue;
      let ae=false,pe=false,he=false;
      for(const g of sm.games){
        if(!g.done||!['host','draw','player'].includes(g.result))continue;
        const at=g.finishedAt||sm.finishedAt||sm.startedAt||0;if(at<from||at>now)continue;
        const result=g.result==='host'?'w':g.result==='draw'?'d':'l',inv=result==='w'?'l':result==='l'?'w':'d';
        const add=(o,k)=>{o.games++;o[k]++;o.reward+=g.reward||0;if(g.review==='pending')o.pending++;};
        add(all,result);ae=true;
        if(String(g.uid)===String(uid)){add(personal,inv);pe=true;}
        if(String(sm.hostUid)===String(uid)){add(host,result);he=true;}
      }
      if(ae)all.events++;if(pe)personal.events++;if(he)host.events++;
    }
    for(const o of [all,personal,host])o.score=o.games?Math.round((o.w+o.d/2)*1000/o.games)/10:0;
    return {period,all,personal,host};
  }
  function smPay(sm, g, room) {
    if (!sm.master || sm.test || !g.done || !['player','draw'].includes(g.result) || room.noshowBoth || room.reason === 'noshow' || (room.plies || 0) < MIN_REWARD_PLIES) return 0;
    if(g.review!=='approved')return 0;
    const n = g.result === 'player' ? sm.winReward : sm.drawReward;
    const u = smStore.users()[String(g.uid)];
    if (!u || !n) return 0;
    const ledger = u.masterRewards || (u.masterRewards = {});
    if (Object.prototype.hasOwnProperty.call(ledger, g.roomId)) return ledger[g.roomId];
    if (!economy.add(g.uid, n, 'master-simul:' + sm.id)) return 0;
    ledger[g.roomId] = n; smStore.save(); return n;
  }
  const masterSend=require('./mastersend');
  masterSend.bind({tg:(method,p)=>tgCall(method,p),simuls:()=>[...simuls.values()],save:()=>saveSimuls(),users:()=>smStore.users(),isAdmin:id=>economy.isAdmin(String(id))});
  function smNotify(sm, txt, groups) {
    if (sm.test || (groups && !sm.announce)) return;
    if (groups) { masterSend.group(sm,(smStore.db.groups || []).map(String)).catch(e=>console.log('[master-elon]',e.message)); return; }
    const url=require('./mastershare').link(sm,process.env.TG_APP_LINK||process.env.APP_LINK||'');
    const keyboard=url?{inline_keyboard:[[{text:'♟ Master-klassga qo‘shilish',url}]]}:undefined;
    for(const id of new Set([...sm.players.keys(), sm.hostUid,...(sm.subscribers||[])]))if(/^-?\d+$/.test(String(id)))tgCall('sendMessage',{chat_id:Number(id),text:txt,reply_markup:keyboard}).catch(()=>{});
  }
  function smTick() {
    restoreSimuls(); if (!smReady) return;
    const now = Date.now(); let changed = false;
    for (const sm of [...simuls.values()]) {
      if (!sm.master) continue;
      if(sm.status==='running') {
        for(const g of sm.games){
          if(g.done)continue;
          const room=roomsApi.get(g.roomId);
          if(room&&room.finished&&['white','black','draw'].includes(room.winner)){
            roomToSimul.delete(g.roomId);simulGameDone({sm,g},room);changed=true;
          }
        }
      }
      if(sm.test)continue;
      if (sm.status === 'reg' && sm.startAt) {
        const left = sm.startAt - now;
        if (left > 0) {
          const k = left <= 300000 ? '5' : left <= 3600000 ? '60' : left <= 86400000 ? '1440' : '';
          if (k && !(sm.reminded || []).includes(k)) { (sm.reminded || (sm.reminded = [])).push(k); smNotify(sm, '♛ ' + sm.name + ' — ' + k + ' daqiqagacha qoldi.', false); changed = true; }
        } else if (sm.players.size && connsOf(sm.hostUid).length) { startSimul(sm); changed = true; }
        // Keep an overdue event open; deploy/offline host must not cancel registration.
      }
      if (sm.weekly && sm.startAt && ['finished','cancelled'].includes(sm.status) && !sm.nextId) {
        let at = sm.startAt + 604800000; while (at <= now) at += 604800000;
        const next = {...sm,id:'m'+hex(8),status:'reg',created:now,startAt:at,players:new Map(),games:[],requests:[],subscribers:[],chat:[],chatBlocked:[],chatPin:null,paused:false,posts:[],dm:null,adText:'',lastAnnouncement:0,reminded:[],nextId:null,finishedAt:0,startedAt:0,interrupted:false};
        sm.nextId = next.id; simuls.set(next.id,next); changed = true;
        smNotify(next,'♛ '+next.name+' — yangi Master-klass: '+new Date(at+18000000).toISOString().slice(0,16).replace('T',' ')+' (Toshkent).',true);
      }
    }
    if (changed) { saveSimuls(); push(); }
  }
  function pubSimul(sm) {
    const now = Date.now();
    const games = sm.games.map(g => {
      const room = roomsApi.get(g.roomId);
      const view=room?roomsApi.simulView(room):g.finalView||null;
      let hostTurn = false, hostMs = view&&view.clock?view.clock[g.hc]:0, spectators=0;
      if(room&&room.members&&!room.finished)spectators=[...room.members].filter(id=>id!==(room.white&&room.white.clientId)&&id!==(room.black&&room.black.clientId)).length;
      if (room && !room.finished && !g.done) {
        hostTurn = !sm.paused && room.turn === g.hc && !!(room.white && room.black);
        hostMs = view&&view.clock?view.clock[g.hc]:0;
      }
      return {
        roomId: g.roomId, uid: g.uid, name: g.name, hc: g.hc, white: g.white, black: g.black,
        done: g.done, winner: g.winner, result: g.result, hostTurn, hostMs: Math.max(0, Math.round(hostMs)), view,
        plies: room ? room.plies : (g.plies || 0), reward: g.reward || 0, duration: g.duration || 0, elo: g.elo || 0, spectators,rewardPending:g.review==='pending', replay:!!g.replay, testReward:g.testReward||0, botFallback:room?room.testFallback||0:g.botFallback||0
      };
    });
    let w = 0, d = 0, l = 0;
    for (const g of sm.games) {
      if (!g.done || g.result === 'none') continue;
      if (g.result === 'host') w++; else if (g.result === 'draw') d++; else l++;
    }
    return {
      id: sm.id, name: sm.name, hostUid: sm.hostUid, hostName: sm.hostName, tc: sm.tc, bonus: sm.bonus, hostTc: sm.master ? smHostTc(sm) : undefined,
      color: sm.color, pos: sm.pos, max: sm.max, status: sm.status, hostTitle: sm.master ? require('./mastershare').hostLabel(sm) : undefined, dmAt: sm.dm ? sm.dm.at : undefined, master: !!sm.master, test:!!sm.test, coverUrl: sm.master&&sm.cover?'/api/master-cover?id='+encodeURIComponent(sm.id)+(sm.coverRev?'&v='+sm.coverRev:''):'', startAt: sm.startAt || 0, weekly: !!sm.weekly, winReward: sm.winReward || 0, drawReward: sm.drawReward || 0, interrupted: !!sm.interrupted, finishedAt: sm.finishedAt || 0, minElo: sm.minElo || 0, maxElo: sm.maxElo || 0,
      paused:!!sm.paused, pendingCount:sm.master?smRequests(sm).length:0, players: [...sm.players.values()].map(p => ({ uid: p.uid, name: p.name, elo:p.elo||eloOf(p.uid), ready:!!p.ready })),
      games, score: { w, d, l }
    };
  }

  function startSimul(sm) {
    const list = [...sm.players.values()];
    if (sm.status !== 'reg' || !list.length) return;
    sm.status = 'running';
    if(sm.master&&!sm.test){for(const q of smRequests(sm))toast(q.uid,'Master-klass boshlandi. So‘rovingiz tasdiqlanmadi.');sm.requests=[];}
    sm.startedAt = Date.now();
    const host = { uid: sm.hostUid, name: sm.hostName };
    let firstHostWhite = null;
    list.forEach((p, i) => {
      const hostWhite = sm.color === 'w' ? true : sm.color === 'b' ? false : i % 2 === 0;
      const roomId = 'S' + sm.id + 'G' + (i + 1);
      const w = hostWhite ? host : p, b = hostWhite ? p : host;
      const opening = sm.pos === 'idf' ? pickOpening() : null;
      const bt=sm.test?botAny(p.uid):null;
      const seat=x=>({uid:x.uid,name:x.name,...(bt&&x===p?{clientId:'ai_'+bt.uid}:{})});
      const room=roomsApi.create(roomId, {
        tc: sm.tc, locked: true, opening, masterSimul:!!sm.master,noBerserk:!!sm.master, masterTest:!!sm.test, vsBot:!!bt, botCfg:bt?Object.assign({id:bt.uid,ponder:false,eng:bt.eng||''},botPow(bt)):null,
        bonus: !sm.hostTc && sm.bonus ? { color: hostWhite ? 'white' : 'black', ms: sm.bonus * 60000 } : null,
        masterHostClock: sm.master && sm.hostTc ? {color:hostWhite?'white':'black',tc:sm.hostTc} : null,
        white:seat(w),black:seat(b)
      });
      if(!room)return;
      const g = { roomId, uid: p.uid, name: p.name, hc: hostWhite ? 'white' : 'black', white: w.uid, black: b.uid, done: false, winner: null, result: null, elo: eloOf(p.uid), startedAt: Date.now() };
      sm.games.push(g);
      roomToSimul.set(roomId, { sm, g });
      if (hostWhite && !firstHostWhite) firstHostWhite = roomId;
      if(!sm.test)sendUid(p.uid, { type: 'lbGo', roomId, reason: 'simul', tname: sm.name, round: 0, color: hostWhite ? 'black' : 'white', opponent: sm.hostName, tc: sm.tc });
      if(!sm.master&&!sm.test){const timer=setTimeout(()=>simulNoShow(g,sm),SIMUL_NOSHOW_MS);if(timer.unref)timer.unref();}
    });
    toast(sm.hostUid, '🎭 ' + sm.name + ': ' + list.length + ' ta taxta ochildi');
    const first = sm.games.find(g => g.roomId === firstHostWhite) || sm.games[0];
    if (first) sendUid(sm.hostUid,{type:'lbGo',roomId:first.roomId,reason:'simul',tname:sm.name,round:0,color:first.hc,opponent:first.name,tc:sm.tc});
    saveSimuls(); push();
  }

  // o'yinchi taxtaga umuman kirmagan bo'lsa, xo'jayin yutadi (xo'jayin hamma taxtada bir vaqtda bo'la olmaydi, shuning uchun faqat o'yinchi tekshiriladi)
  function simulNoShow(g, sm) {
    if (sm.master || g.done) return;
    if(sm.paused){const timer=setTimeout(()=>simulNoShow(g,sm),SIMUL_NOSHOW_MS);if(timer.unref)timer.unref();return;}
    const room = roomsApi.get(g.roomId);
    if (!room || room.finished || room.plies >= 1) return;
    const seat = room[g.hc === 'white' ? 'black' : 'white'];
    const online = !!(seat && seat.clientId && clients.has(seat.clientId));
    if (!online) roomsApi.forfeit(g.roomId, g.hc, 'noshow');
  }

  function simulGameDone(ref, room, restoring) {
    const { sm, g } = ref;
    if (g.done) return;
    g.done = true;
    g.winner = room.winner;
    if (room.noshowBoth || room.reason==='test_cancel') g.result = 'none';
    else if (room.winner === 'draw') g.result = 'draw';
    else g.result = room.winner === g.hc ? 'host' : 'player';
    g.plies = room.plies || 0; g.duration = Math.max(0, Date.now() - (g.startedAt || sm.startedAt));
    g.finishedAt=Date.now();g.reason=room.reason||'';g.reward=0;
    g.finalView=roomsApi.simulView(room);
    if(sm.master)g.replay={first:room.first,opening:room.opening||null,moves:(room.moves||[]).map(m=>({from:m.from,to:m.to,captures:m.captures||[],keepTurn:!!m.keepTurn})),winner:room.winner};
    if(sm.test){g.botFallback=room.testFallback||0;g.testReward=g.plies>=MIN_REWARD_PLIES?(g.result==='player'?sm.winReward:g.result==='draw'?sm.drawReward:0):0;}
    if(sm.master&&!sm.test&&['player','draw'].includes(g.result)&&!room.noshowBoth&&room.reason!=='noshow'&&g.plies>=MIN_REWARD_PLIES&&(g.result==='player'?sm.winReward:sm.drawReward)>0){
      g.review='pending';try{require('./cheat.js').onFinish(room,g.hc==='white'?'black':'white');}catch(e){}
    }
    if (sm.status === 'running' && sm.games.every(x => x.done)) {
      sm.status = 'finished';
      sm.finishedAt = Date.now();
      const sc = pubSimul(sm).score;
      const txt = '🎭 ' + sm.name + ' tugadi: +' + sc.w + ' =' + sc.d + ' −' + sc.l + ' (mezbon ' + sm.hostName + ' hisobida)';
      if(!restoring){toast(sm.hostUid, txt);for (const p of sm.players.values()) toast(p.uid, txt);}
    }
    if(!restoring){saveSimuls(); push();}
  }

  function startT(t) {
    const n = t.players.size;
    const auto = Math.min(9, Math.max(3, Math.ceil(Math.log2(n))));
    t.rounds = t.mix ? t.mix.length : Math.max(1, Math.min(n - 1, t.roundsWanted || auto));   // 🔀 miksda — har o'yin bitta tur
    t.startAt = 0;
    t.status = 'running';
    for (const p of t.players.values()) { try { p.elo0 = eloOf(p.uid); } catch (e) {} }   // reyting o‘zgarishini ko‘rsatish uchun boshlang‘ich reyting
    try {   // 🔔 eslatma so‘raganlarga (qatnashmayotgan va hozir onlayn bo‘lmaganlarga) botdan xabar
      for (const u of (t.remind || [])) { if (/^\d+$/.test(String(u)) && !t.players.has(String(u)) && !connsOf(String(u)).length) tgCall('sendMessage', { chat_id: Number(u), text: 'Turnir boshlandi: ' + t.name }).catch(() => {}); }
    } catch (e) {}
    startRound(t);
  }

  // ---------- xabarlar ----------
  // Count-only first reply; no tournament, room history or presence enrichment.
  function initialPresence(c, withPlayers) {
    const uid = c.lb.uid, admin = economy.isAdmin(uid);
    const players = playersList(true);
    const f = friendState(uid, new Set(lbClients().map(x => String(x.lb.uid)))).friends;
    const visible = players.filter(p => !p.adm || admin), odam = p => !/^bot(_|$)/.test(String(p.uid));   // onlayn soniga botlar kirmaydi
    return { type: 'lbPresence', visible: visible.filter(p => odam(p) && String(p.uid) !== String(uid)).length,
      all: players.filter(odam).length, friends: f.length, friendsOnline: f.filter(p => p.online).length,
      ...(withPlayers ? { me: uid, players: visible.slice(0, 80) } : {}) };
  }

  function hello(c, m) {
    let uid, name, tg = false, campaignStart;
    if (m.initData) {
      const guest = guests.verify(m.initData);
      const u = guest || verifyInitData(String(m.initData));
      if (!u) {
        if (String(m.initData).startsWith('spg.') && require('./store').isReady()) return send(c.ws, { type: 'spGuestExpired' });
        return err(c, 'Hisob tasdiqlanmadi');
      }
      uid = u.id; name = guest ? u.first_name : u.name; tg = !guest;
      if (tg) campaignStart = u._campaignStart;
    } else {
      if (process.env.REQUIRE_TG === '1') return err(c, 'Faqat Telegram ichidan kirish mumkin');
      if (!/^[A-Za-z0-9]{8,32}$/.test(String(m.guestId || ''))) return err(c, 'Noto‘g‘ri id');
      uid = 'g_' + m.guestId;
      name = cleanName(m.name) || 'Mehmon-' + String(m.guestId).slice(0, 3).toUpperCase();
    }
    c.lb = { uid, name, tg, inRoom: !!m.inRoom, archV: m.archV === 1, dv: m.dv === 1 && process.env.HOLAT_FARQ !== '0', dvV: 0, dvMe: null };
    if (tg) { try { require('./store').getOrCreate({ id: uid, first_name: name, _campaignStart:campaignStart }, false); } catch (e) {} }
    if ((m.presenceV === 1 || m.presenceV === 2) && !c.lb.inRoom) { try { send(c.ws, initialPresence(c, m.presenceV === 2)); } catch (e) { lbFail('initialPresence', e); } }
    for (const t of tournaments.values()) { try { const p = t.players.get(uid); if (p) p.name = name; } catch (e) { lbFail('hello-name', e); } }
    stateNow(c);   // o'yinchilar ro'yxati darhol (ilgari push taymeri 250–1500 ms kutilardi)
    push();
    if (!c.lb.inRoom) { safePart('resume', () => resumeDraughtsArena(c), false); if(pairSvc)safePart('pair-resume',()=>pairSvc.resume(String(uid)),null); }
    safePart('pending', () => pendingGame(c), null);
  }
  // Re-send the actual assignment on lobby return/reconnect, not a spectator board.
  function resumeDraughtsArena(c) {
    if (!tReady) return false;
    const uid = String(c.lb.uid);
    for (const t of tournaments.values()) {
      const arena=t.type==='arena'; if(t.status!=='running'||t.mix||t.mixArena||(t.game&&t.game!=='sh')||(!arena&&t.type&&t.type!=='swiss'))continue;
      const b = (t.cur || []).find(x => !x.done && !x.bb && (String(x.white) === uid || String(x.black) === uid));
      if (!b) continue;
      const room = roomsApi.get(b.roomId);
      if (!room || !!room.arena!==arena || room.finished || !room.white || !room.black ||
          String(room.white.uid) !== String(b.white) || String(room.black.uid) !== String(b.black)) continue;
      const color = String(b.white) === uid ? 'white' : 'black';
      const opp = t.players.get(color === 'white' ? b.black : b.white);
      send(c.ws, { type: 'lbGo', resume: true, roomId: b.roomId, tid: t.id, regional: !!t.flag, reason: arena?'arena':'tournament', mixArena: false, tname: t.name, round: arena?0:t.round, color, opponent: opp ? opp.name : '', tc: t.tc });
      return true;
    }
    return false;
  }
  // 📲 guruh kartasidagi o'yinga do'st qo'shilib, sizni kutyapti — ilova ochilishi (qayta ulanishi) bilan o'yinga o'tkazamiz
  function pendingGame(c) {
    try {
      if (!c.lb || c.lb.inRoom) return;
      const uid = String(c.lb.uid), GN = Object.assign({ mm: '🧠 Xotira', rp: '✊✌️✋ Tosh-qaychi-qog‘oz' }, require('./ugroom.js').GN);
      for (const [mod, gk] of [['./ugroom.js', () => 'ug'], ['./duoroom.js', r => r.g], ['./memroom.js', () => 'mm'], ['./rpsroom.js', () => 'rp']]) {
        for (const r of require(mod).rooms.values()) {
          if (!r.inline || r.status !== 'wait' || !r.p || r.p.length < 2 || !r.p[0] || !r.p[1]) continue;
          const g = gk(r); if (!g) continue;
          if (String(r.p[0].uid) === uid && !r.p[0].ws) { send(c.ws, { type: 'gmJoinIn', g, code: r.code, name: String(r.p[1].name || ''), gn: GN[g] || '' }); return; }   // siz yuboruvchi — do'st kutyapti
          if (String(r.p[1].uid) === uid && !r.p[1].ws && r.p[0].ws) { send(c.ws, { type: 'gmJoinIn', g, code: r.code, name: String(r.p[0].name || ''), gn: GN[g] || '', k: 'host' }); return; }   // siz do'st — yuboruvchi kutyapti
          continue;
        }
      }
    } catch (e) { console.log('[pendingGame]', e.message); }
  }

  const SM_REACTS=['👍','❤️','🔥','👏'];
  function smChatHandle(c,m){
    const uid=String(c.lb.uid),sm=simuls.get(String(m.sid||''));
    const reply=data=>send(c.ws,{type:'lbSMChatState',sid:String(m.sid||''),...data});
    if(!sm||!sm.master||sm.test||!c.lb.tg||(!smCanManage(sm,uid)&&!sm.players.has(uid)))return reply({error:'Chat faqat tasdiqlangan ishtirokchilar va mezbon uchun.'}),true;
    const manage=smCanManage(sm,uid),now=Date.now(),act=m.act||'get',md=require('./mod.js');
    const list=()=>Array.isArray(sm.chat)?sm.chat:[];
    const writable=()=>['reg','running'].includes(sm.status)&&!md.isMuted(uid)&&!(sm.chatBlocked||[]).includes(uid);
    const role=id=>String(id)===String(sm.hostUid)?'host':economy.isAdmin(id)?'admin':'player';
    const avatar=id=>{try{return /^\d+$/.test(String(id))&&smStore.avOf(smStore.users()[String(id)]||{})?'/api/av/'+encodeURIComponent(id):'';}catch(e){return '';}};
    const quote=x=>({id:x.id,name:x.name,text:String(x.text||'').slice(0,120)});
    const view=(extra={})=>{const pin=list().find(x=>x.id===sm.chatPin);reply({messages:list().map(x=>({id:x.id,name:x.name,text:x.text,at:x.at,mine:x.uid===uid,role:role(x.uid),avatar:avatar(x.uid),canDelete:manage||x.uid===uid,canBlock:manage&&x.uid!==uid&&role(x.uid)==='player',reply:x.reply||null,reactions:SM_REACTS.map(e=>{const a=x.reactions&&Array.isArray(x.reactions[e])?x.reactions[e]:[];return {emoji:e,count:a.length,mine:a.includes(uid)};})})),pin:pin?quote(pin):null,canWrite:writable(),manage,participants:sm.players.size+1,...extra});};
    const save=(extra={})=>{if(sm.chatPin&&!list().some(x=>x.id===sm.chatPin))sm.chatPin=null;saveSimuls();view(extra);push();};
    if(act==='get'){view();return true;}
    if(act==='send'){
      if(!writable())return view({error:'Chatga yozish mumkin emas.'}),true;
      if(now-(c.lb._smChatAt||0)<1500)return view({error:'Xabarlar orasida biroz kuting.'}),true;
      let tx=String(m.text||'').replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,200);
      if(!tx)return view({error:'Xabar bo‘sh.'}),true;
      if(/(?:https?:\/\/|www\.|t\.me\/|@[\w]{3,}|(?:\+?\d[\s().-]*){7,})/i.test(tx))return view({error:'Chatda havola va shaxsiy aloqa ma’lumotlarini yubormang.'}),true;
      tx=md.censor(tx);if(!tx)return view({error:'Xabar qabul qilinmadi.'}),true;
      const parent=m.re?list().find(x=>x.id===String(m.re)):null;
      if(m.re&&!parent)return view({error:'Javob berilayotgan xabar topilmadi.'}),true;
      c.lb._smChatAt=now;sm.chat=list();sm.chat.push({id:hex(8),uid,name:String(c.lb.name||'Ishtirokchi').slice(0,60),text:tx,at:now,reply:parent?quote(parent):null,reactions:{}});sm.chat=sm.chat.slice(-60);
      save({sent:true});return true;
    }
    const cm=list().find(x=>x.id===String(m.mid||''));
    if(!cm)return view({error:'Xabar topilmadi.'}),true;
    if(act==='react'){
      if(!writable()||!SM_REACTS.includes(m.emoji))return view({error:'Reaksiya mavjud emas.'}),true;
      if(now-(c.lb._smReactAt||0)<300)return true;
      c.lb._smReactAt=now;cm.reactions=cm.reactions||{};const a=Array.isArray(cm.reactions[m.emoji])?cm.reactions[m.emoji]:[];
      cm.reactions[m.emoji]=a.includes(uid)?a.filter(x=>x!==uid):[...a,uid].slice(-100);
      save();return true;
    }
    if(act==='pin'&&manage){sm.chatPin=sm.chatPin===cm.id?null:cm.id;save();return true;}
    if(act==='report'&&cm.uid!==uid){
      if(now-(c.lb._smReportAt||0)<5000)return view({error:'Qayta shikoyat yuborishdan oldin kuting.'}),true;
      c.lb._smReportAt=now;const rr=md.report(uid,cm.uid,['insult','spam','other'].includes(m.reason)?m.reason:'other','Master-klass chati: '+sm.name+' · '+String(cm.text).slice(0,80));
      return view(rr&&rr.error?{error:rr.error}:{notice:'Shikoyat yuborildi.'}),true;
    }
    if(act==='delete'&&(manage||cm.uid===uid)){sm.chat=list().filter(x=>x!==cm);for(const x of sm.chat)if(x.reply&&x.reply.id===cm.id)x.reply=null;save();return true;}
    if(act==='block'&&manage&&cm.uid!==uid&&role(cm.uid)==='player'){
      sm.chatBlocked=[...new Set([...(sm.chatBlocked||[]),cm.uid])].slice(-500);const removed=new Set(list().filter(x=>x.uid===cm.uid).map(x=>x.id));sm.chat=list().filter(x=>x.uid!==cm.uid);for(const x of sm.chat)if(x.reply&&removed.has(x.reply.id))x.reply=null;save({notice:'Ishtirokchining chatga yozishi bloklandi.'});return true;
    }
    return view({error:'Vakolat yo‘q.'}),true;
  }
  function pairPodium(m, reply) {
    const st = require('./store'), ann = m.mode === 'ann' || m.type === 'lbPairAnnounce' || m.type === 'lbPairInviteAll';
    const p = ann ? pairSvc.promo(m.tid) : pairSvc.podium(m.tid);
    const members = () => Object.keys(st.users()).filter(x => /^\d+$/.test(x) && !p.entered(x) && require('./notify.js').allowed(x, 'arena'));
    if (m.type === 'lbPairInviteAll') {   // botning barcha a'zolariga taklif (turnir xabarlarini o'chirganlarga bormaydi)
      if (Date.now() - p.invitedAt < 10 * 60e3) return reply({ error: 'Taklif yaqinda yuborilgan, 10 daqiqadan keyin qayta urinib ko‘ring' });
      const ids = members(), tp = require('./tposter.js'), text = tp.pairCap(p), kb = tp.joinKb(p); p.mark();
      (async () => { for (const id of ids) { if (!p.open()) break; tgCall('sendMessage', { chat_id: Number(id), text, parse_mode: 'HTML', reply_markup: kb }).catch(() => {}); await new Promise(r => setTimeout(r, 100)); } })().catch(() => {});
      return reply({ tid: p.id, note: ids.length + ' ta a’zoga taklif yuborilmoqda' });
    }
    if (m.type === 'lbPairGroups') {
      const ch = process.env.T_CHANNEL || process.env.PZ_CHANNEL || '@Draughts_uz';
      const ids = [...new Set([ch, ...(st.db.groups || []).map(String)])];
      Promise.all(ids.map(id => tgCall('getChat', { chat_id: id }).then(r => ({ id, title: (r && r.ok && r.result && (r.result.title || r.result.username)) || '' })).catch(() => ({ id, title: '' }))))
        .then(list => reply({ tid: p.id, groups: list.filter(x => x.title).map(x => Object.assign(x, { sent: !!(ann && p.annSentTo[x.id]) })), members: ann ? members().length : 0 }));
      return;
    }
    const known = new Set([process.env.T_CHANNEL || process.env.PZ_CHANNEL || '@Draughts_uz', ...(st.db.groups || []).map(String)]);
    const ids = (Array.isArray(m.ids) ? m.ids.map(String) : []).filter(id => known.has(id));
    if (!ids.length) return reply({ error: 'Guruh tanlanmadi' });
    if (m.type === 'lbPairAnnounce') return void require('./tposter.js').announceTo(p, ids).then(out => { p.saved(); const n = out.filter(x => x.ok).length; reply(n ? { tid: p.id, note: 'E’lon ' + n + ' ta joyga yuborildi' } : { error: 'E’lon yuborilmadi. Bot guruhda yozish huquqiga egaligini tekshiring.' }); }).catch(e => reply({ error: 'E’lon yuborilmadi: ' + e.message }));
    require('./podium.js').sendPairs(ids, p).then(n => reply(n ? { tid: p.id, sent: n } : { error: 'Rasm yuborilmadi. Bot guruhda yozish huquqiga egaligini tekshiring.' })).catch(e => reply({ error: 'Rasm yuborilmadi: ' + e.message }));
  }
  function handle(c, m) {
    if (!m || typeof m.type !== 'string' || !c.lb) return handleInner(c, m);
    const uid = c.lb.uid;
    if (m.type.startsWith('lbPair')) {
      const reply = result => send(c.ws,{type:'lbPairResult',action:m.type,requestId:String(m.requestId||'').slice(0,80),...result});
      if (!c.lb.tg || !pairSvc) return reply({error:'Juftlik turniri mavjud emas. Telegram orqali kirganingizni tekshiring.'}),true;
      try {
        if (['lbPairGroups','lbPairPodium','lbPairAnnounce','lbPairInviteAll'].includes(m.type)) {   // 📣 e'lon, a'zolarga taklif va shohsupa rasmi (faqat admin)
          if (!economy.isAdmin(uid)) return reply({error:'Faqat admin'}),true;
          pairPodium(m,reply); return true;
        }
        if (m.type === 'lbPairRec') {   // 🔁 doimiy juftlik turniri (faqat admin)
          if (!economy.isAdmin(uid)) return reply({error:'Faqat admin'}),true;
          recPair(uid,m); recTick(); push(); send(c.ws,{type:'lbRec',list:recPub()}); send(c.ws,calView(c)); return reply({}),true;
        }
        const id=pairSvc.action(String(uid),economy.isAdmin(uid),m);
        if (['lbPairDetail','lbPairChat','lbPairChatDel','lbPairRemind'].includes(m.type)) return reply({tid:m.tid,detail:id}),true;
        reply({tid:m.type==='lbPairCreate'?id:m.tid,pairPrivate:pairSvc.snapshot(String(uid))});
      } catch(e) { reply({error:e.message}); } return true;
    }
    if (pairSvc && pairSvc.playing(String(uid)) && ['lbQuick','lbQuickRetry','lbChallenge','lbRespond','lbTCreate','lbTJoin','lbSCreate','lbSJoin','lbTblNew','lbTblSit','lbTblReady','lbFreeTblNew','lbFreeTblJoin','lbFriendNew','lbFriendJoin'].includes(m.type)) return err(c,'Juftlik turnirida o‘ynayapsiz'),true;
    if (m.type.startsWith('lb') && guests.isGuest(uid) && m.type !== 'lbHello') {
      if (guests.linked(uid)) return send(c.ws, { type: 'spGuestExpired' }), true;
      if (!GUEST_LOBBY_ACTIONS.has(m.type)) return err(c, 'Bu amal uchun Google yoki Telegram orqali kiring'), true;
    }
    if(m.type==='lbGroupsList'){
      if(Date.now()-(c.lb.groupsListAt||0)<1000)return true;c.lb.groupsListAt=Date.now();
      const admin=!!c.lb.tg&&economy.isAdmin(uid);
      send(c.ws,{type:'lbGroupsList',admin,uid:String(uid),revision:groupDirectory.revision(),items:admin?groupDirectory.list(true):groupDirectory.snapshot()});
      refreshGroupDirectory();return true;
    }
    if(m.type==='lbGroupsEdit'){
      if(!c.lb.tg||!economy.isAdmin(uid))return err(c,'Faqat admin'),true;
      try{groupDirectory.change(m);send(c.ws,{type:'lbGroupsSaved',uid:String(uid),items:groupDirectory.list(true),revision:groupDirectory.revision()});push();refreshGroupDirectory(true);}catch(e){send(c.ws,{type:'lbGroupsError',error:e.message});}return true;
    }
    if(m.type==='lbSMChat')return smChatHandle(c,m);
    const t0 = tournaments.get(String(m.tid || ''));
    if(m.type==='lbSMHide'){if(!c.lb.tg||!economy.isAdmin(uid))return err(c,'Faqat admin'),true;const sm=simuls.get(String(m.sid||''));if(!sm||!['finished','cancelled'].includes(sm.status))return err(c,'Faqat tugagan yoki bekor qilingan turnir'),true;sm.hiddenAt=Date.now();saveSimuls();push();return true;}
    if(m.type==='lbTHide'){
      if(!c.lb.tg||!economy.isAdmin(uid))return err(c,'Faqat admin'),true;
      if(!t0||t0.status!=='finished')return err(c,'Faqat tugagan turnir'),true;
      t0.hiddenAt=Date.now();archiveEpoch++;saveTournaments();send(c.ws,{type:'lbTHidden',tid:String(t0.id||m.tid),epoch:archiveEpoch});push();return true;
    }
    if(m.type==='lbTArchivePage'){
      const kind=String(m.kind);if(!['all','swiss','arena','admin'].includes(kind)||kind==='admin'&&(!c.lb.tg||!economy.isAdmin(uid)))return true;
      const all=archivedTours(kind),page=Math.max(0,Math.min(Math.max(0,Math.ceil(all.length/10)-1),Math.floor(Number(m.page)||0)));
      send(c.ws,{type:'lbTArchivePage',kind,page,epoch:archiveEpoch,total:all.length,items:all.slice(page*10,page*10+10).map(pubT)});return true;
    }
    // 👤 arena: o'yinchi bosilganda — uning shu turnirdagi o'yinlari (raqib, rang, natija, ochko), oxirgisi birinchi
    if(m.type==='lbTPlayer'){
      const player=t0&&t0.players.get(String(m.uid));
      if(!player||t0.type!=='arena'||t0.hiddenAt&&!economy.isAdmin(uid)){send(c.ws,{type:'lbTPlayer',tid:String(m.tid),uid:String(m.uid),error:'O‘yinchi topilmadi'});return true;}
      if(Date.now()-(c.lb.tPlayerAt||0)<300)return true;c.lb.tPlayerAt=Date.now();
      const sh=String(player.sheet||''),ag=player.ag||[],n=sh.length,games=[];
      for(let k=0;k<n;k++){
        const ch=sh.charAt(n-1-k),fire=ch==='o'||(ch>='A'&&ch<='I'),v=ch==='o'?0:fire?ch.charCodeAt(0)-64:Number(ch)||0,x=ag[ag.length-1-k]||null;
        const r=x&&x.r?x.r:(v===0?'l':fire?(v>=4?'w':'d'):(v>=2?'w':'d'));   // eski yozuvlarda natija ochkodan topiladi
        const o=x&&x.opp?t0.players.get(String(x.opp)):null;
        games.push({ai:k,v,f:fire?1:0,r,c:x?x.col:'',oid:x?String(x.opp):'',on:o?o.name:(x?'?':''),oe:x&&x.oe?x.oe:(o?olyElo(o.uid):0),pl:x&&x.pl||0,at:x&&x.at||0,g:x&&x.rid?1:0});
      }
      send(c.ws,{type:'lbTPlayer',tid:String(m.tid),uid:String(m.uid),wins:player.wins||0,draws:player.draws||0,losses:player.losses||0,games});return true;
    }
    if(m.type==='lbTBoards'){   // Swiss «Jonli»: shu turdagi tugagan o'yinlarning oxirgi holati
      const rd=Math.floor(Number(m.rd))||0,now=Date.now();if(!t0||t0.type==='arena'||rd<1||t0.hiddenAt&&!economy.isAdmin(uid)||now-(c.lb.boardsAt||0)<400)return true;c.lb.boardsAt=now;
      require('./swissdoska.js').finals(t0,rd,id=>{const r=roomsApi.get(id);return r&&r.finished?roomsApi.simulView(r):null;}).then(games=>send(c.ws,{type:'lbTBoards',tid:String(t0.id),rd,games})).catch(()=>{});
      return true;
    }
    if(m.type==='lbTGame'){
      const player=t0&&t0.players.get(String(m.uid)),ai=m.ai==null?null:Number(m.ai),round=Number(m.round);
      let r=null;
      if(ai!==null){const ag=(player&&player.ag)||[],x=Number.isInteger(ai)&&ai>=0?ag[ag.length-1-ai]:null;r=x&&x.rid&&x.opp?x:null;}   // arena: oxiridan ai-o'yin
      else r=player&&(player.res||[]).find(x=>x.rd===round&&!x.bye&&x.rid&&x.opp);
      const reply=ai!==null?{type:'lbTGame',tid:String(m.tid),uid:String(m.uid),ai}:{type:'lbTGame',tid:String(m.tid),uid:String(m.uid),round};
      if(!r||t0.hiddenAt&&!economy.isAdmin(uid)){send(c.ws,{...reply,error:'Partiya topilmadi'});return true;}
      if(Date.now()-(c.lb.gameArchiveAt||0)<250)return true;c.lb.gameArchiveAt=Date.now();
      const wu=r.col==='w'?player.uid:r.opp,bu=r.col==='w'?r.opp:player.uid,archive=require('./gamearchive');
      (async()=>{let game=r.archiveKey?await archive.find(r.archiveKey):null;if(!game)game=await archive.findRoom(r.rid,String(wu),String(bu));if(game&&(game.id!==String(r.rid)||game.wu!==String(wu)||game.bu!==String(bu)))game=null;send(c.ws,{...reply,game,error:game?undefined:'Partiya saqlanmagan yoki yurish bo‘lmagan'});})().catch(()=>send(c.ws,{...reply,error:'Arxiv vaqtincha ishlamayapti'}));return true;
    }
    const FEE = economy.CFG;
    if(m.type==='lbSMDecision'||m.type==='lbSMReady'||m.type==='lbSMRemind'||m.type==='lbSMPause'||m.type==='lbSMEdit'||m.type==='lbSMAnnounce'||m.type==='lbSMAnnounceAll'){
      const sm=simuls.get(String(m.sid));if(!sm||!sm.master)return true;
      const key=String(uid),manage=smCanManage(sm,uid);
      if(m.type==='lbSMReady'){
        const own=sm.players.get(key);if(sm.status!=='reg'||sm.test||!own)return true;
        own.ready=m.ready===true;
      }else if(m.type==='lbSMRemind'){
        if(sm.status!=='reg'||sm.test)return true;
        const set=new Set(sm.subscribers||[]);if(m.on===true){if(set.size>=2000&&!set.has(key))return err(c,'Eslatma ro‘yxati to‘lgan'),true;set.add(key);}else set.delete(key);sm.subscribers=[...set];
      }else{
        if(!manage)return err(c,'Vakolat yo‘q'),true;
        if(m.type==='lbSMDecision'){
          if(sm.status!=='reg'||sm.test||typeof m.accept!=='boolean')return true;
          const target=String(m.uid),why=smDecision(sm,target,m.accept);if(why)return err(c,why),true;
          toast(target,sm.name+(m.accept?' — ishtirokingiz tasdiqlandi':' — so‘rovingiz rad etildi'));
        }else if(m.type==='lbSMPause'){
          if(sm.status!=='running'||typeof m.pause!=='boolean')return true;
          sm.paused=m.pause;
          for(const g of sm.games)if(!g.done)roomsApi.pauseMaster(g.roomId,sm.paused);
        }else if(m.type==='lbSMAnnounce'){
          if(!c.lb.tg||!economy.isAdmin(uid))return err(c,'Turnir e’lonini faqat admin yuborishi mumkin'),true;
          if(sm.status!=='reg'||sm.test)return true;
          if(sm.lastAnnouncement&&Date.now()-sm.lastAnnouncement<60000)return err(c,'E’lonni bir daqiqadan keyin takrorlang'),true;
          sm.lastAnnouncement=Date.now();sm.announce=true;smNotify(sm,'♛ '+sm.name+' · '+sm.hostName+' · '+sm.tc+' · G‘alaba '+sm.winReward+' / Durrang '+sm.drawReward,true);
          toast(uid,'E’lon yuborishga topshirildi');
        }else if(m.type==='lbSMAnnounceAll'){
          if(!c.lb.tg||!economy.isAdmin(uid))return err(c,'Bot a’zolariga faqat admin yuborishi mumkin'),true;
          const why=masterSend.start(sm,uid);if(why)return err(c,why),true;
          toast(uid,'Bot a’zolariga yuborish boshlandi. Tugagach bot hisobot beradi');
        }else if(m.type==='lbSMEdit'){
          if(sm.status!=='reg'||sm.test)return true;
          const at=Number(m.startAt)||0,max=Number(m.max),explicit=m.hostTc!==undefined,bonus=explicit?0:Number(m.bonus);
          if(explicit&&!smHostTcOk(m.hostTc))return err(c,'Mezbon vaqti noto‘g‘ri'),true;
          if(!explicit&&sm.hostTc)return err(c,'Vaqt sozlamalarini yangilash uchun ilovani qayta oching'),true;
          const keepLegacy=explicit&&!sm.hostTc&&String(m.tc)===sm.tc&&String(m.hostTc)===smHostTc(sm);
          if((at&&(!Number.isFinite(at)||at<=Date.now()||at>Date.now()+90*86400000))||!SIMUL_MAXES.includes(max)||max<sm.players.size||!SIMUL_BONUS.includes(bonus)||!tcOk(m.tc))return err(c,'Sana, vaqt yoki joylar soni noto‘g‘ri'),true;
          if(m.weekly&&!at)return err(c,'Haftalik sians uchun sana kerak'),true;
          const cover=m.cover===undefined?sm.cover:masterCover(m.cover);
          if(cover===null)return err(c,'Rasm noto‘g‘ri'),true;
          if(cover!==sm.cover)sm.coverRev=Date.now();
          Object.assign(sm,{name:masterTitle(m.name)||sm.name,adText:m.adText===undefined?sm.adText:String(m.adText||'').replace(/\r/g,'').replace(/[\u0000-\u0009\u000b-\u001f]/g,' ').trim().slice(0,1000),hostTitle:m.hostTitle===undefined?sm.hostTitle:String(m.hostTitle||'').replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,48),cover,startAt:at,weekly:!!m.weekly,tc:String(m.tc),bonus:keepLegacy?sm.bonus:bonus,hostTc:explicit&&!keepLegacy?String(m.hostTc):undefined,max,winReward:smAmount(m.winReward),drawReward:smAmount(m.drawReward),reminded:[]});
          for(const p of sm.players.values())p.ready=false;
          smNotify(sm,'♛ '+sm.name+' — sozlamalari yangilandi. Tayyorlikni qayta tasdiqlang.',false);
          send(c.ws,{type:'lbSMEdited',sid:sm.id});
          if((sm.posts||[]).length)masterSend.refresh(sm);   // guruhdagi e'lon ham yangilanadi
        }
      }
      saveSimuls();push();return true;
    }
    if(m.type==='lbSMReplay'){
      const sm=simuls.get(String(m.sid)),g=sm&&sm.games.find(x=>x.roomId===String(m.roomId));
      if(!sm||!g||!g.done||!g.replay||(sm.test&&!economy.isAdmin(uid)))return true;
      const replay=g.replay,vr=require('./vrules'),frames=[];
      let pos={b:vr._t.startOf(replay),dead:[],forced:null,turn:replay.first||(replay.opening&&replay.opening.side==='b'?'black':'white')};
      frames.push(pos.b.flat().join(''));
      for(const mv of replay.moves){const z=vr._t.step(pos,pos.turn,mv,null);if(z.error)break;pos=z.st;frames.push(pos.b.flat().join(''));}
      send(c.ws,{type:'lbSMReplay',name:g.name,replay,frames});return true;
    }
    if(m.type==='lbSMAdText'){   // Tahrirlash oynasi: hozirgi e'lon matni
      const sm=simuls.get(String(m.sid));if(!sm||!sm.master||sm.test||!smCanManage(sm,uid))return true;
      send(c.ws,{type:'lbSMAdText',sid:sm.id,text:require('./mastershare').caption(sm)});return true;
    }
    if(m.type==='lbSMStats'){
      const period=['week','month','year','all'].includes(m.period)?m.period:'all',data=smStats(uid,period);
      if(economy.isAdmin(uid)){
        data.reviews=[];
        for(const sm of simuls.values())if(sm.master)for(const g of sm.games)if(g.review==='pending'){
          const u=smStore.users()[String(g.uid)]||{},ev=((u.cheat||{}).g||[]).find(x=>x.r===g.roomId);
          data.reviews.push({sid:sm.id,roomId:g.roomId,name:g.name,event:sm.name,result:g.result,plies:g.plies,amount:g.result==='player'?sm.winReward:sm.drawReward,evidence:ev?{pct:ev.p,n:ev.n}:null});
        }
        data.reviews=data.reviews.slice(0,100);
      }
      send(c.ws,{type:'lbSMStats',data});return true;
    }
    if(m.type==='lbSMReview'){
      if(!economy.isAdmin(uid))return err(c,'Faqat admin tasdiqlaydi'),true;
      const sm=simuls.get(String(m.sid)),g=sm&&sm.games.find(x=>x.roomId===String(m.roomId));
      if(!sm||!sm.master||!g||g.review!=='pending')return true;
      if(m.approve===true){g.review='approved';g.reward=smPay(sm,g,{plies:g.plies,reason:g.reason});if(!g.reward){g.review='pending';return err(c,'Mukofot yozilmadi'),true;}toast(g.uid,'Master-klass mukofoti: '+g.reward+' tanga');}
      else if(m.approve===false)g.review='rejected';else return true;
      g.reviewedAt=Date.now();g.reviewedBy=String(uid);saveSimuls();push();return true;
    }
    if (m.type === 'lbTChatLike') { /*TVLIKE*/
      if (!t0 || !t0.chat) return true;
      const msg = t0.chat.find(x => x.id && x.id === String(m.mid || ''));
      if (!msg) return true;
      if (msg.sys) return true;
      const fld = m.k === 'l' ? 'ups' : 'likes';   // 'l' — yoqdi, aks holda yurak
      msg[fld] = msg[fld] || [];
      const k = msg[fld].indexOf(String(uid));
      if (k >= 0) msg[fld].splice(k, 1); else msg[fld].push(String(uid));
      push(); return true;
    }
    if (m.type === 'lbTChatReport' || m.type === 'lbTChatBlock' || m.type === 'lbTChatDel') {   // chat: shikoyat, bloklash (yaratuvchi), o‘chirish
      if (!t0 || !t0.chat) return true;
      const isCr = String(t0.creatorUid) === String(uid) || economy.isAdmin(uid);
      const cm = t0.chat.find(x => x.id && x.id === String(m.mid || '') && !x.sys);
      if (m.type === 'lbTChatReport') {
        if (!cm) return true;
        const R = require('./mod.js').report(String(uid), String(cm.uid), ['insult', 'spam', 'other'].includes(m.reason) ? m.reason : 'insult', 'Turnir chati: ' + t0.name + ' · «' + String(cm.text).slice(0, 80) + '»');
        err(c, R && R.error ? R.error : 'Shikoyat yuborildi');
        return true;
      }
      if (m.type === 'lbTChatBlock') {
        const bu = String(m.uid || '');
        if (!isCr || !bu || bu === String(t0.creatorUid)) return true;
        t0.blocked = t0.blocked || [];
        const bi = t0.blocked.indexOf(bu);
        if (bi >= 0) t0.blocked.splice(bi, 1); else if (t0.blocked.length < 500) t0.blocked.push(bu);
        push(); return true;
      }
      if (cm && (String(cm.uid) === String(uid) || isCr)) { t0.chat = t0.chat.filter(x => x !== cm); push(); }
      return true;
    }
    if (m.type === 'lbTChatPin') {   // 📌 tashkilotchi/admin xabarni chat tepasiga qadaydi (qayta bosilsa — olib tashlaydi)
      if (!t0 || (String(t0.creatorUid) !== String(uid) && !economy.isAdmin(uid))) return true;
      const pm = (t0.chat || []).find(x => x.id && x.id === String(m.mid || '') && !x.sys);
      if (!pm || (t0.pin && t0.pin.id === pm.id)) t0.pin = null;
      else t0.pin = { id: pm.id, name: pm.name, text: String(pm.text || '').slice(0, 140) };
      push(); return true;
    }
    if (m.type === 'lbTRemind') {   // 🔔 turnir boshlanganda botdan eslatma (yoqish/o‘chirish)
      if (!t0 || t0.status !== 'reg') return true;
      t0.remind = t0.remind || [];
      const ri = t0.remind.indexOf(String(uid));
      if (ri >= 0) t0.remind.splice(ri, 1); else if (t0.remind.length < 2000) t0.remind.push(String(uid));
      push(); return true;
    }
    if (m.type === 'lbTChat') { /*TVCHAT*/
      if (!t0) return true;
      if ((t0.blocked || []).includes(String(uid))) { err(c, 'Bu turnir chatidan bloklangansiz'); return true; }
      if (t0.chatOff) { err(c, 'Bu turnirda chat o‘chirilgan'); return true; }
      const now = Date.now();
      if (now - (c.lb._tvChatAt || 0) < 800) return true;
      let tx = String(m.text || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 200);
      if (!tx) return true;
      { const _md = require('./mod.js'); if (_md.isMuted(uid)) { err(c, _md.muteText ? (_md.muteText(uid) || 'Chatga yozish vaqtincha yopiq') : 'Chatga yozish vaqtincha yopiq'); return true; } try { tx = _md.censor(tx) || tx; } catch (e) {} }
      c.lb._tvChatAt = now;
      t0.chat = t0.chat || [];
      let re = null;
      if (m.re) { const rm = t0.chat.find(x => x.id && x.id === String(m.re) && !x.sys); if (rm) re = { id: rm.id, name: rm.name, text: String(rm.text || '').slice(0, 90) }; }
      t0.chat.push({ id: hex(4), uid: String(uid), name: c.lb.name, text: tx, at: now, likes: [], ups: [], re }); /*TVMID*/
      if (t0.chat.length > 60) t0.chat.splice(0, t0.chat.length - 60);
      push();
      return true;
    }

    if (m.type === 'lbTAnnList' || m.type === 'lbTAnnSend') {
      if (!c.lb.tg || !economy.isAdmin(uid)) { err(c, 'Turnir e’lonini faqat admin yuborishi mumkin'); return true; }
      const t0 = tournaments.get(String(m.tid || '')) || cal.tour(m.tid);   // kalendardagi hali ochilmagan turnir ham
      if (!t0) { err(c, 'Turnir topilmadi'); return true; }
      const tp = require('./tposter.js');
      if (m.type === 'lbTAnnList') {
        const st = require('./store');
        const CHN = process.env.T_CHANNEL || process.env.PZ_CHANNEL || '@Draughts_uz';
        const ids = Array.from(new Set([CHN].concat((st.db.groups || []).map(String), String(process.env.T_GROUPS || '').split(',').map(x => x.trim()).filter(Boolean))));
        Promise.all(ids.map(id => tgCall('getChat', { chat_id: id }).then(r => ({ id: String(id), title: (r && r.ok && r.result && (r.result.title || r.result.username)) || String(id) })).catch(() => ({ id: String(id), title: String(id) }))))
          .then(list => send(c.ws, { type: 'lbTAnnList', tid: t0.id, list: list.map(x => Object.assign(x, { sent: !!(t0.annSentTo && t0.annSentTo[x.id]) })) }));
        return true;
      }
      const ids = Array.isArray(m.ids) ? m.ids.map(String).filter(x => /^(-?\d+|@[\w]+)$/.test(x)) : [];
      if (!ids.length) { err(c, 'Hech qayerga tanlanmadi'); return true; }
      tp.announceTo(t0, ids).then(out => { if (t0.cal) require('./store').save(); return out; }).then(out => err(c, out.filter(x => x.ok).length + ' ta joyga e’lon yuborildi'));
      return true;
    }
    if (m.type === 'lbTInvite') {   // 📣 faqat admin: barcha foydalanuvchilarga botdan chaqiriq
      if (!c.lb.tg || !economy.isAdmin(uid)) { err(c, 'Turnir e’lonini faqat admin yuborishi mumkin'); return true; }
      const live = !!t0 && t0.status === 'running' && t0.type === 'arena' && !t0.ending;
      if (!t0 || (t0.status !== 'reg' && !live)) { err(c, 'Turnir topilmadi yoki ro‘yxat yopilgan'); return true; }
      if (t0.invitedAt && Date.now() - t0.invitedAt < 10 * 60e3) { err(c, 'Taklif yaqinda yuborilgan, 10 daqiqadan keyin qayta urinib ko‘ring'); return true; }
      t0.invitedAt = Date.now();
      const link = (process.env.TG_APP_LINK || process.env.APP_LINK || '').replace(/\/$/, '');
      const ids = Object.keys(require('./store').users()).filter(x => /^\d+$/.test(x));
      // Telegram taklif xabari: turnir ma'lumotlari dinamik, HTML xavfsiz.
      const escInvite = v => String(v == null ? '' : v).replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
      const title = String(t0.name || 'Shashka turniri').replace(/^(?:\s*(?:🏆|⚔️?|🏁|⚡|🌙|🎯|👑|🌱))+\s*/, '').trim() || 'Shashka turniri';
      const when = Number(t0.startAt) > 0 ? new Date(Number(t0.startAt) + 5 * 3600e3).toISOString().slice(11, 16) : '';
      const rows = ['🏆 <b>' + escInvite(title) + '</b>', '', live ? '🔥 <b>Turnir boshlandi — hali qo‘shilish mumkin!</b>' : '📣 <b>Turnirga taklif!</b>', ''];
      const leftMin = live && Number(t0.endAt) > 0 ? Math.max(1, Math.round((Number(t0.endAt) - Date.now()) / 60e3)) : 0;
      if (leftMin) rows.push('⌛ Tugashiga: <b>' + leftMin + ' daqiqa</b>');
      else if (when) rows.push('🕒 Boshlanish: <b>' + when + '</b> (Toshkent vaqti)');
      if (t0.tc) rows.push('⏱ Vaqt nazorati: <b>' + escInvite(t0.tc) + '</b>');
      if (!live && t0.type === 'arena' && Number(t0.durationMin) > 0) rows.push('⌛ Davomiyligi: <b>' + Number(t0.durationMin) + ' daqiqa</b>');
      if (Number(t0.prize) > 0) rows.push('💰 Sovrin fondi: <b>' + escInvite(t0.prize) + ' tanga</b>');
      rows.push('', 'O‘z mahoratingizni sinab ko‘ring!', 'ShashkaPRO · @DraughtsPRObot');
      const text = rows.join('\n');
      const extra = link ? { reply_markup: { inline_keyboard: [[{ text: '🏆 Turnirga qo‘shilish', url: link + '?startapp=lbt_' + t0.id }]] } } : {};
      ids.forEach((id, i) => setTimeout(() => tgCall('sendMessage', Object.assign({ chat_id: Number(id), text, parse_mode: 'HTML' }, extra)).catch(() => {}), i * 100));
      err(c, ids.length + ' ta foydalanuvchiga chaqiriq yuborilmoqda');
      return true;
    }
    if (m.type === 'lbTCreate') {
      if (m.kind === 'olympic' || m.kind === 'ko') return err(c, 'Olimpiya turnirini yaratish yopilgan'), true;
      { const cl0 = clubsApi.check(uid, m.clubIds); if (cl0.error) { err(c, cl0.error); return true; } }
      const before = tournaments.size;
      const adm = economy.isAdmin(uid);
      let pz = Math.floor(Number(m.prize) || 0);
      if (!adm && pz < 100) pz = 100;
      if (pz < 0) pz = 0;
      if (pz > 10000000) pz = 10000000;
      if (!adm && !economy.spend(uid, pz, 'tournament_prize')) { err(c, 'Turnir yaratish uchun ' + pz + ' 🪙 kerak'); return true; }
      m._prize = pz; m._paid = adm ? 0 : pz;
      const ret = handleInner(c, m);
      if (tournaments.size === before && m._paid) economy.refund(uid, m._paid, 'refund_create');
      return ret;
    }
    if (m.type === 'lbTJoin' && t0 && !t0.players.has(uid)) {
      if(t0.status==='finished'||t0.ending||t0.status==='running'&&t0.type!=='arena'&&!swissRules.lateJoin(t0))return err(c,'Qo‘shilish muddati tugagan'),true;
    if (t0.clubIds && t0.clubIds.length && !clubsApi.inAny(uid, t0.clubIds)) { err(c, 'Bu turnir faqat klub a‘zolari uchun'); return true; }
      t0.paid = t0.paid || new Set();
      const _cj = economy.chargeJoin(uid);
      if (!_cj.ok) { err(c, 'Qatnashish uchun ' + _cj.need + ' 🪙 kerak'); return true; }
      const ret = handleInner(c, m);
      t0.fee = t0.fee || {};
      if (t0.players.has(uid)) {
        t0.paid.add(uid); t0.fee[uid] = _cj.fee;
        // 🎟 tashkilotchi ulushi: har bir ishtirokchi uchun bir marta
        t0.hostPaid = t0.hostPaid || new Set();
        if (String(t0.creatorUid) !== String(uid) && !t0.hostPaid.has(uid)) {
          t0.hostPaid.add(uid);
          const hs = economy.hostShare(t0.creatorUid, !!_cj.tkt);
          if (hs) toast(t0.creatorUid, t0.name + ': yangi ishtirokchi · +' + hs + ' tanga');
        }
      } else if (_cj.fee) economy.refund(uid, _cj.fee, 'refund_join');
      return ret;
    }
    if (m.type === 'lbTLeave' && t0 && t0.status === 'reg' && t0.paid && t0.paid.has(uid)) {
      const ret = handleInner(c, m);
      if (!t0.players.has(uid)) { t0.paid.delete(uid); const _f = t0.fee && t0.fee[uid] != null ? t0.fee[uid] : FEE.JOIN_FEE; if (_f) economy.refund(uid, _f, 'refund_leave'); }
      return ret;
    }
    if (m.type === 'lbTCancel' && t0 && t0.status === 'reg' && (t0.creatorUid === uid || economy.isAdmin(uid))) {
      const ret = handleInner(c, m);
      if (!tournaments.has(t0.id)) refundTour(t0);
      return ret;
    }
    return handleInner(c, m);
  }
  function handleInner(c, m) {
    if (!m || typeof m.type !== 'string' || !m.type.startsWith('lb')) return false;
    if (m.type === 'lbHello') { hello(c, m); return true; }
    if (!c.lb) { err(c, 'Avval kirish kerak'); return true; }
    if(m.type==='lbArenaHall'){
      const tid=String(m.tid||''),old=c.lb.arenaHall||'';
      if(!m.ready){if(old===tid){c.lb.arenaHall='';c.lb.arenaHallAt=0;push();}return true;}
      const t=tournaments.get(tid),p=t&&t.players.get(c.lb.uid);
      if(!t||t.type!=='arena'||!arenaHallRequired(t)||!['reg','running'].includes(t.status)||
        t.ending||!p||p.withdrawn||p.busy||c.lb.inRoom||m.epoch!==(p.hallEpoch||0))return true;
      if(pairSvc&&pairSvc.playing(String(c.lb.uid)))return true;
      if(old!==tid&&require('./mod.js').playText(c.lb.uid))return true;
      const changed=old!==tid||c.lb.arenaHallEpoch!==m.epoch||Date.now()-(c.lb.arenaHallAt||0)>=8000;
      c.lb.arenaHall=tid;c.lb.arenaHallEpoch=m.epoch;c.lb.arenaHallAt=Date.now();
      if(changed)push();
      return true;
    }
    if (m.type === 'lbFull') { const n = Date.now(); if (n - (c.lb.fullAt || 0) > 1000) { c.lb.fullAt = n; c.lb.dvV = 0; c.lb.archKey = null; c.lb.clSent = null; stateNow(c); } return true; }   // telefon zanjirni yo'qotdi — to'liq holat
    if (m.type === 'lbInRoom') { const v = !!m.v; if(v){c.lb.arenaHall='';c.lb.arenaHallAt=0;} if (c.lb.inRoom !== v) { c.lb.inRoom = v; push(); } if (!v) resumeDraughtsArena(c); return true; }   // 🪟 zal ichida o'yin oynasi ochildi/yopildi (band holati)
    const me = c.lb;
    {   // ⛔ o'yin taqiqi: odamlar bilan o'yin, turnir, simul yopiq (botlar va masalalar ochiq)
      const PB = ['lbQuick', 'lbChallenge', 'lbTblNew', 'lbTblSit', 'lbTblReady', 'lbFreeTblNew', 'lbFreeTblJoin', 'lbFriendNew', 'lbFriendJoin', 'lbTJoin', 'lbTCreate', 'lbSJoin', 'lbSCreate'];
      if ((PB.includes(m.type) || (m.type === 'lbRespond' && m.accept)) && !(m.type === 'lbChallenge' && /^bot(_|$)/.test(String(m.toUid)))) { const _pb = require('./mod.js').playText(me.uid); if (_pb) return err(c, _pb), true; }
    }

    switch (m.type) {
      case 'lbBlock': {   // 🚫 bloklash / blokdan chiqarish (bitta tugma)
        const st = require('./store'), us = st.users();
        const to = String(m.uid), mine = String(me.uid);
        const uu = us[mine], ut = us[to];
        if (!uu || to === mine || /^bot(_|$)/.test(to)) break;
        uu.blocked = (uu.blocked || []).filter(x => x !== to);
        if (m.on) {
          uu.blocked.push(to); if (uu.blocked.length > 500) uu.blocked.shift();
          uu.friends = (uu.friends || []).filter(x => x !== to); uu.fReq = (uu.fReq || []).filter(x => x !== to);
          if (ut) { ut.friends = (ut.friends || []).filter(x => x !== mine); ut.fReq = (ut.fReq || []).filter(x => x !== mine); }
          for (const [k, x] of challenges) if ((x.fromUid === mine && x.toUid === to) || (x.fromUid === to && x.toUid === mine)) challenges.delete(k);
        }
        st.save(); push(); break;
      }
      case 'lbFriendRemove': {
        const st = require('./store'), us = st.users();
        const to = String(m.uid), mine = String(me.uid);
        const ut = us[to], uu = us[mine];
        if (!uu || to === mine) break;
        uu.friends = (uu.friends || []).filter(x => x !== to);
        if (ut) ut.friends = (ut.friends || []).filter(x => x !== mine);
        st.save(); push(); break;
      }
      case 'lbFriendReq': {
        const st = require('./store'), us = st.users();
        const to = String(m.uid), mine = String(me.uid);
        const ut = us[to], uu = us[mine];
        if (!ut || !uu || to === mine) break;
        if ((uu.blocked || []).includes(to)) { err(c, 'Avval blokdan chiqaring'); break; }
        if ((ut.blocked || []).includes(mine)) break;   // u sizni bloklagan — taklif yetib bormaydi
        uu.friends = uu.friends || []; ut.friends = ut.friends || [];
        ut.fReq = ut.fReq || []; uu.fReq = uu.fReq || [];
        if (uu.friends.includes(to)) break;
        if (uu.fReq.includes(to)) {
          uu.fReq = uu.fReq.filter(x => x !== to);
          uu.friends.push(to);
          if (!ut.friends.includes(mine)) ut.friends.push(mine);
        } else if (!ut.fReq.includes(mine)) {
          ut.fReq.push(mine);
          toast(to, '👥 ' + me.name + ' do‘stlikka taklif qildi');
        }
        st.save(); push(); break;
      }
      case 'lbFriendResp': {
        const st = require('./store'), us = st.users();
        const from = String(m.uid), mine = String(me.uid);
        const uu = us[mine], uf = us[from];
        if (!uu) break;
        uu.fReq = (uu.fReq || []).filter(x => x !== from);
        if (m.accept && uf) {
          uu.friends = uu.friends || []; uf.friends = uf.friends || [];
          if (!uu.friends.includes(from)) uu.friends.push(from);
          if (!uf.friends.includes(mine)) uf.friends.push(mine);
          toast(from, '✅ ' + me.name + ' do‘stlik taklifini qabul qildi');
        }
        st.save(); push(); break;
      }
      case 'lbName': {
        if (me.tg) break;
        const nm = cleanName(m.name);
        if (nm) {
          me.name = nm;
          for (const t of tournaments.values()) { const p = t.players.get(me.uid); if (p) p.name = nm; }
          push();
        }
        break;
      }
      case 'lbQuickRetry': {
        const r = roomsApi.get(String(m.roomId || ''));
        if (!r || r.reason !== 'quick_noshow' || !r.quickOptions || r.quickRetryUsed || !(r.quickRetryUntil > Date.now()) || !r[r.winner] || String(r[r.winner].uid) !== String(me.uid) || !quickAvailable(me.uid)) break;
        if (queue.has(me.uid)) break;
        r.quickRetryUsed = true;
        return handleInner(c, { type: 'lbQuick', ...r.quickOptions });
      }
      case 'lbQuick': {
        const tc = tcOf(m.tc);
        const o = cleanOpts(m);
        if (o.stake && guests.isGuest(me.uid)) return err(c, 'Mehmon rejimida tikish mavjud emas'), true;
        if (o.stake) { const e = require('./wager.js').can(me.uid, o.stake); if (e) return err(c, e), true; }
        if (!quickAvailable(me.uid)) return err(c, 'Avval davom etayotgan o‘yinni tugating'), true;
        const ownFree = tblOf(me.uid); if (ownFree && ownFree.simple) tables.delete(ownFree.id);
        for(const ad of groupQuick.values())if(ad.uid===me.uid&&ad.pending)closeCommandAd(ad);
        dropQuick(me.uid);
        const other = [...queue.values()].find(x => x.uid !== me.uid && guests.isGuest(x.uid) === guests.isGuest(me.uid) && x.tc === tc && x.pos === o.pos && x.games === o.games && !!x.voice === o.voice && (x.stake || 0) === o.stake && quickAvailable(x.uid) && !quickBlocked(me.uid, x.uid));
        if (other) {
          const ads = narrowAds(takeQuickAds(other.uid, me.uid));
          makeMatch({ uid: other.uid, name: connsOf(other.uid)[0].lb.name }, { uid: me.uid, name: me.name }, tc, 'quick', {...o, groupAds:ads});
        } else {
          const row = { uid: me.uid, tc, pos: o.pos, games: o.games, voice: o.voice, stake: o.stake };
          queue.set(me.uid, row); scheduleGroupQuick(me, row); push();
        }
        break;
      }
      case 'lbQuickCancel': dropQuick(me.uid); for (const [cid, x] of challenges) if (x.fromUid === me.uid && x.grp) challenges.delete(cid); push(); break;
      case 'lbCancelTo': {
        const tu = String(m.toUid);
        for (const [k, f] of friends) if (f.fromUid === me.uid && f.toUid === tu) { friends.delete(k); if (f.msgId) tgCall('deleteMessage', { chat_id: Number(tu), message_id: f.msgId }).catch(() => {}); }
        [...challenges.entries()].forEach(([cid, x]) => { if (x.fromUid === me.uid && x.toUid === tu) challenges.delete(cid); });
        push(); break;
      }
      case 'lbEtude': {   // ♔ etyudni King Kongga qarshi yechish
        const E = require('./etudes.js'), et = /^eg_/.test(String(m.id)) ? require('./endgame.js').get(m.id) : E.get(m.id);   // 🎓 endshpil maktabi ham shu yo'l bilan
        if (!et) return err(c, 'Etyud topilmadi'), true;
        const kk = BOTS.find(b => b.uid === 'bot_kingkong');
        if (!kk) return err(c, 'King Kong topilmadi'), true;
        dropQuick(me.uid);
        const roomId = 'E' + hex(5), H = { uid: me.uid, name: me.name }, B = { uid: kk.uid, name: kk.name, clientId: 'ai_' + kk.uid };
        roomsApi.create(roomId, {
          tc: '∞', vsBot: true, opening: { id: 'et' + et.id, board: et.b, side: 'w' },
          botCfg: { id: kk.uid, secs: 4, blunder: 0, ponder: true },
          etude: { id: et.id, goal: et.g === 'd' ? 'draw' : 'win', title: et.title || ('№' + et.n + ' · ' + (et.a || '')) },
          white: H, black: B
        });
        sendUid(me.uid, { type: 'lbGo', roomId, reason: 'challenge', color: 'white', opponent: kk.name, tc: '∞', series: null });
        break;
      }
      case 'lbBroadcast': {
        const search = queue.get(me.uid);
        if (!search || !quickAvailable(me.uid)) break;
        if (Date.now() - (me._bAt || 0) < 3000) break;
        me._bAt = Date.now();
        const tcv = search.tc;
        for (const [cid, x] of challenges) if (x.fromUid === me.uid && x.grp) challenges.delete(cid);
        if (challenges.size > 400) return err(c, 'Hozir band, keyinroq urinib ko‘ring'), true;
        const inTour = new Set();
        for (const t of tournaments.values()) if (t.status === 'reg' || t.status === 'running') for (const p of t.players.values()) if (!p.withdrawn) inTour.add(p.uid);
        if (pairSvc) for (const p of playersList()) if (pairSvc.playing(String(p.uid))) inTour.add(p.uid);
        const grp = 'g' + hex(4);
        let n = 0;
        for (const p of playersList()) {
          if (p.uid === me.uid || p.busy || inTour.has(p.uid) || botByUid(p.uid) || /^bot/.test(String(p.uid))) continue;
          const ch = { id: 'c' + hex(4), grp, fromUid: me.uid, fromName: me.name, toUid: p.uid, tc: tcv, ...cleanOpts(search), at: Date.now() };
          challenges.set(ch.id, ch);
          sendUid(ch.toUid, { type: 'lbChallengeIn', id: ch.id, fromName: ch.fromName, tc: ch.tc + describeOpts(ch) });
          n++;
        }
        toast(me.uid, n ? n + ' ta o‘yinchiga taklif yuborildi' : 'Hozir zalda bo‘sh o‘yinchi yo‘q');
        setTimeout(() => {
          for (const [id, x] of challenges) if (x.grp === grp) challenges.delete(id);
          if (queue.get(me.uid) === search && !search.groupAd) { dropQuick(me.uid); toast(me.uid, 'Hech kim qabul qilmadi. Botga qarshi o‘ynab ko‘ring'); }
          push();
        }, 30000);
        push();
        break;
      }
      case 'lbChallenge': {
        if (/^\d+$/.test(String(m.toUid)) && tourBusy(m.toUid)) return err(c, 'O‘yinchi hozir turnirda'), true;
        const to = connsOf(String(m.toUid))[0];
        if (!to && /^\d+$/.test(String(m.toUid)) && String(m.toUid) !== String(me.uid)) { botInvite(c, me, m); break; }   // 📨 oflayn do'st — bot orqali
        if (!to || to.lb.uid === me.uid) return err(c, 'O‘yinchi topilmadi'), true;
        try { const us = require('./store').users(), a = us[String(me.uid)] || {}, b = us[String(to.lb.uid)] || {};
          if ((a.blocked || []).includes(String(to.lb.uid))) return err(c, 'Avval blokdan chiqaring'), true;
          if ((b.blocked || []).includes(String(me.uid))) return err(c, 'Bu o‘yinchi takliflarni qabul qilmaydi'), true; } catch (e) {}
        if ([...challenges.values()].some(x => x.fromUid === me.uid && x.toUid === to.lb.uid)) return err(c, 'Chaqiruv allaqachon yuborilgan'), true;
        { const cd = rejCd.get(me.uid + '>' + to.lb.uid); if (cd && cd > Date.now()) return err(c, (to.lb.name || 'O‘yinchi') + ' taklifingizni rad etdi. Qayta taklif ' + Math.ceil((cd - Date.now()) / 60000) + ' daqiqadan keyin'), true; }
        if (challenges.size > 500) return err(c, 'Hozir band, keyinroq urinib ko‘ring'), true;
        const ch = { id: 'c' + hex(4), fromUid: me.uid, fromName: me.name, toUid: to.lb.uid, tc: tcOf(m.tc), ...cleanOpts(m), at: Date.now() };
        const _bAny = botAny(ch.toUid);
        if (_bAny && !botSeen(_bAny, me.uid)) return err(c, _bAny.name + ' hozircha yopiq'), true;   // 🐉 adm bot: ochilmaguncha faqat admin
        if (_bAny) ch.stake = 0;   // botga tikib bo'lmaydi
        if (ch.stake && (guests.isGuest(ch.fromUid) || guests.isGuest(ch.toUid))) return err(c, 'Mehmon bilan tikib o‘ynab bo‘lmaydi'), true;
        if (ch.stake) { const e = require('./wager.js').can(me.uid, ch.stake); if (e) return err(c, e), true; }
        if (_bAny) {   // bot taklifni darhol qabul qiladi
          if (PREM_BOTS.has(ch.toUid)) { const st = require('./store'); if (!st.isPremium(st.users()[String(me.uid)] || {})) { send(c.ws, { type: 'lbNeedPrem', bot: _bAny.name }); return err(c, '👑 ' + _bAny.name + ' bilan faqat Premium foydalanuvchilar o‘ynay oladi'), true; } }
          dropQuick(me.uid);
          ch.tc = botTcOk(m.tc) ? String(m.tc) : '∞'; ch.color = ['white', 'black', 'random'].includes(m.color) ? m.color : 'white';
          startBotGame({ uid: me.uid, name: me.name }, ch, _bAny);
          push();
          break;
        }
        challenges.set(ch.id, ch);
        sendUid(ch.toUid, { type: 'lbChallengeIn', id: ch.id, fromName: ch.fromName, tc: ch.tc + describeOpts(ch) });
        const toNm = (to.lb && to.lb.name) || 'O‘yinchi';   // nomni hozir olamiz: 60 soniyadan keyin u chiqib ketgan bo'lishi mumkin (c.lb = null)
        setTimeout(() => { if (challenges.get(ch.id) === ch) { challenges.delete(ch.id); toast(ch.fromUid, toNm + ' taklifga javob bermadi'); push(); } }, 60000);   // ⏱ taklif 60 soniya amal qiladi
        push();
        break;
      }
      // Oddiy ochiq stollar: tikishsiz, bir bosishda o'yin boshlanadi.
      case 'lbFreeTblNew': {
        const tr = text => (toast(me.uid, text), true);
        if (!quickAvailable(me.uid)) return tr('Avval davom etayotgan o‘yinni tugating');
        if (tblOf(me.uid)) return tr('Avval mavjud stolingizni yoping');
        if (tables.size >= 150) return tr('Stollar juda ko‘p, keyinroq urinib ko‘ring');
        if (!tcOk(m.tc)) return tr('O‘yin vaqti noto‘g‘ri');
        const rated = !guests.isGuest(me.uid) && m.rated !== false, pos = CHK.pos(m.pos);
        const color = !rated && pos === 'std' && ['white','black'].includes(m.color) ? m.color : 'random';
        const t = {id:'t'+hex(4), no:++tblNo, host:{uid:me.uid,name:me.name,elo:guests.isGuest(me.uid) ? null : eloOf(me.uid)}, guest:null,
          tc:String(m.tc), pos, rated, color, simple:true, stake:0, minElo:0, ready:{}, playing:false, roomId:null, games:0, at:Date.now()};
        dropQuick(me.uid); tables.set(t.id,t); push(); break;
      }
      case 'lbFreeTblJoin': {
        const tr = text => (toast(me.uid, text), true);
        const t = tables.get(String(m.id));
        if (!t || !t.simple || t.playing || t.guest) return tr('Stol yopilgan yoki band');
        if (t.rated && guests.isGuest(me.uid)) return tr('Mehmon faqat reytingsiz stolga qo‘shila oladi');
        if (String(t.host.uid) === String(me.uid)) return tr('Bu sizning stolingiz');
        if (tblOf(me.uid)) return tr('Avval o‘z stolingizni yoping');
        if (!quickAvailable(me.uid) || !quickAvailable(t.host.uid)) return tr('O‘yinchi hozir band yoki oflayn');
        if (quickBlocked(t.host.uid, me.uid)) return tr('Bu stolga qo‘shila olmaysiz');
        if (require('./mod.js').playText(t.host.uid)) return tr('Bu o‘yinchi bilan hozir o‘ynab bo‘lmaydi');
        // Synchronous claim: two simultaneous join requests cannot create two games.
        tables.delete(t.id); dropQuick(t.host.uid); dropQuick(me.uid);
        makeMatch({uid:t.host.uid,name:t.host.name},{uid:me.uid,name:me.name},t.tc,'freeTable',
          {pos:t.pos,games:1,voice:false,stake:0,color:t.color,unrated:!t.rated});
        break;
      }
      case 'lbTblNew': {   // stol ochish
        const tr = text => (toast(me.uid, text), true);
        if (tblOf(me.uid)) return tr('Siz allaqachon stoldasiz');
        if (tables.size >= 150) return tr('Stollar juda ko‘p, keyinroq urinib ko‘ring');
        const stake = require('./wager.js').STAKES.includes(Number(m.stake)) ? Number(m.stake) : 0;
        if (stake) { const e = require('./wager.js').can(me.uid, stake); if (e) return tr(e); }
        const t = { id: 't' + hex(4), no: ++tblNo, host: { uid: me.uid, name: me.name, elo: eloOf(me.uid) }, guest: null, tc: TCS.includes(String(m.tc)) ? String(m.tc) : '3+2',
          stake, pos: CHK.pos(m.pos), minElo: TBL_ELO.includes(Number(m.minElo)) ? Number(m.minElo) : 0, ready: {}, playing: false, roomId: null, games: 0, at: Date.now() };
        tables.set(t.id, t); dropQuick(me.uid);
        push(); break;
      }
      case 'lbTblSit': {
        const tr = text => (toast(me.uid, text), true);
        const t = tables.get(String(m.id)); if (!t || t.simple) return tr('Stol yopilgan');
        if (t.host.uid === me.uid) return true;
        if (t.guest) return tr('Bu stolda joy band');
        if (tblOf(me.uid)) return tr('Avval o‘z stolingizdan turing');
        try { const us = require('./store').users(), h = us[String(t.host.uid)] || {}; if ((h.blocked || []).includes(String(me.uid))) return tr('Bu stolga o‘tira olmaysiz'); } catch (e) {}
        const el = eloOf(me.uid); if (t.minElo && el < t.minElo) return tr('Bu stol ' + t.minElo + '+ reyting uchun (sizda ' + el + ')');
        if (t.stake) { const e = require('./wager.js').can(me.uid, t.stake); if (e) return tr(e); }
        t.guest = { uid: me.uid, name: me.name, elo: el }; t.ready = {}; t.at = Date.now();
        toast(t.host.uid, me.name + ' (' + el + ') stolingizga o‘tirdi — «Stollar»da ✅ Tayyor bosing');
        push(); break;
      }
      case 'lbTblReady': {
        const t = tables.get(String(m.id)); if (!t || !t.guest || t.playing) return true;
        if (t.host.uid !== me.uid && t.guest.uid !== me.uid) return true;
        t.ready[me.uid] = true; t.at = Date.now();
        if (t.ready[t.host.uid] && t.ready[t.guest.uid]) {
          t.ready = {};
          if (!connsOf(t.host.uid).length || !connsOf(t.guest.uid).length) { toast(me.uid, 'Raqib hozir onlayn emas'); push(); break; }
          dropQuick(t.host.uid); dropQuick(t.guest.uid);
          t.playing = true;
          const ok = makeMatch({ uid: t.host.uid, name: t.host.name }, { uid: t.guest.uid, name: t.guest.name }, t.tc, 'table', { pos: t.pos, games: 1, voice: false, stake: t.stake, tbl: t.id });
          if (ok === false) t.playing = false; else t.games++;
        } else toast(t.host.uid === me.uid ? t.guest.uid : t.host.uid, '✅ ' + me.name + ' tayyor — Stol #' + t.no);
        push(); break;
      }
      case 'lbTblKick': {
        const t = tables.get(String(m.id)); if (!t || t.host.uid !== me.uid || !t.guest || t.playing) return true;
        toast(t.guest.uid, 'Stol #' + t.no + ' egasi sizni stoldan chiqardi'); t.guest = null; t.ready = {};
        push(); break;
      }
      case 'lbTblLeave': {
        const t = tables.get(String(m.id)); if (!t) return true;
        if (t.host.uid === me.uid) { if (t.guest) toast(t.guest.uid, 'Stol #' + t.no + ' yopildi'); tables.delete(t.id); }
        else if (t.guest && t.guest.uid === me.uid) { toast(t.host.uid, '🚪 ' + me.name + ' stoldan turdi'); t.guest = null; t.ready = {}; }
        push(); break;
      }
      case 'lbStakeRematch': {   // 🔁 yutqazgan o'yinchi: revansh, tikish 2 barobar (eng ko'pi 1000)
        const r = roomsApi.get(String(m.roomId));
        if (!r || !r.finished || !r.stake || !r.white || !r.black) return err(c, 'Revansh mumkin emas'), true;
        const myCol = String(r.white.uid) === me.uid ? 'white' : String(r.black.uid) === me.uid ? 'black' : null;
        if (!myCol || !r.winner || r.winner === 'draw' || r.winner === myCol) return err(c, 'Revansh faqat yutqazgan o‘yinchi uchun'), true;
        if ((r.plies || 0) < 2) return err(c, 'O‘yin boshlanmagan edi — tanga qaytarilgan'), true;
        if (r.stakeRm) return err(c, 'Revansh allaqachon taklif qilingan'), true;
        const opp = String(r[myCol === 'white' ? 'black' : 'white'].uid), oppName = r[myCol === 'white' ? 'black' : 'white'].name;
        if (!connsOf(opp).length) return err(c, 'Raqib chiqib ketgan'), true;
        const W = require('./wager.js'), stake2 = Math.min(W.MAXX, r.stake * 2);
        { const e = W.can(me.uid, stake2); if (e) return err(c, e), true; }
        if ([...challenges.values()].some(x => x.fromUid === me.uid && x.toUid === opp)) return err(c, 'Chaqiruv allaqachon yuborilgan'), true;
        r.stakeRm = true;
        const ch = { id: 'c' + hex(4), fromUid: me.uid, fromName: me.name, toUid: opp, tc: r.tc || '3+2', pos: 'std', games: 1, voice: false, stake: stake2, rm: true, at: Date.now() };
        challenges.set(ch.id, ch);
        sendUid(opp, { type: 'lbChallengeIn', id: ch.id, fromName: ch.fromName, tc: ch.tc + describeOpts(ch) });
        toast(me.uid, '🔁 ' + (oppName || 'Raqib') + 'ga revansh taklif qilindi: 💰 ' + stake2 + ' 🪙');
        push();
        break;
      }
      case 'lbRespond': {
        const ch = challenges.get(String(m.id));
        if (!ch) { if (m.accept) toast(me.uid, 'Bu taklif allaqachon yopilgan'); break; }
        const mine = ch.toUid === me.uid, own = ch.fromUid === me.uid;
        if (!mine && !(own && !m.accept)) break;
        if (mine && m.accept && ch.grp && (!queue.has(ch.fromUid) || !quickAvailable(ch.fromUid) || !quickAvailable(me.uid) || quickBlocked(ch.fromUid, me.uid))) { challenges.delete(ch.id); toast(me.uid, 'Qidiruv tugagan yoki o‘yinchi band'); push(); break; }
        challenges.delete(ch.id);
        if (mine && m.accept && ch.grp) { for (const [oid, ox] of challenges) if (ox.grp === ch.grp) challenges.delete(oid); }
        if (mine && m.accept && ch.stake && (guests.isGuest(ch.fromUid) || guests.isGuest(me.uid))) return err(c, 'Mehmon bilan tikib o‘ynab bo‘lmaydi'), true;
        if (mine && m.accept && ch.stake) { const e = require('./wager.js').can(me.uid, ch.stake); if (e) { toast(me.uid, e); toast(ch.fromUid, '💰 ' + me.name + ' tikishni qabul qila olmadi'); push(); break; } }
        if (mine && m.accept) {
          // ilova ichidagi taklif qabul qilindi — guruhlardagi qidiruv kartasi o'chadi (buyruq bilan ochilgan e'lon o'z guruhida qoladi)
          const ads = ch.grp ? narrowAds(takeQuickAds(ch.fromUid,ch.toUid)) : [];
          if (!ch.grp) { dropQuick(ch.fromUid); dropQuick(ch.toUid); }
          if (connsOf(ch.fromUid).length) makeMatch({ uid: ch.fromUid, name: ch.fromName }, { uid: me.uid, name: me.name }, ch.tc, 'challenge', {...ch, groupAds:ads});
          else toast(me.uid, 'Chaqiruvchi chiqib ketgan');
        } else if (mine && !ch.grp) { rejCd.set(ch.fromUid + '>' + ch.toUid, Date.now() + 5 * 60000); toast(ch.fromUid, me.name + ' chaqiruvni rad etdi. Qayta taklif 5 daqiqadan keyin'); }
        push();
        break;
      }
      case 'lbTCreate': {
        if (m.rec && economy.isAdmin(me.uid)) {   // 🔁 doimiy turnir: andoza saqlanadi, turnirlar o'zi yaratiladi
          const r = recSave(me, m); if (typeof r === 'string') return err(c, r), true;
          toast(me.uid, '🔁 Doimiy turnir saqlandi: ' + r.name + ' · ' + r.daysTxt + ' ' + r.time + '. Har bir turnir boshlanishidan 1 soat oldin yaratiladi va e’lon qilinadi.');
          recTick(); push(); send(c.ws, { type: 'lbRec', list: recPub() }); break;
        }
        const t = makeT(me, m); if (typeof t === 'string') return err(c, t), true;
        if (t.announce) { try { require('./tposter.js').announce(t); } catch (e) {} }
        push();
        break;
      }
      case 'lbCal': {   // 📅 turnir kalendari: doimiy turnirlarning yaqin 60 kunlik sanalari (hammaga)
        send(c.ws, calView(c));
        return true;
      }
      case 'lbCalWho': { send(c.ws, cal.who(me.uid, String(m.id || ''), String(m.day || ''))); return true; }
      case 'lbCalSign': {   // kelgusi turnirga oldindan yozilish yoki bekor qilish (faqat o'sha kunga)
        if (!me.tg) return err(c, 'Oldindan yozilish Telegram orqali kirganlarga ishlaydi'), true;
        if (Date.now() - (me._calAt || 0) < 400) return true; me._calAt = Date.now();
        const why = cal.sign(me.uid, String(m.id || ''), String(m.day || ''), !!m.on); if (why) err(c, why);
        send(c.ws, calView(c)); send(c.ws, cal.who(me.uid, String(m.id || ''), String(m.day || '')));
        return true;
      }
      case 'lbCalRem': {   // kalendardagi doimiy turnirga eslatma: mode 'o' | '15' | ''
        if (!me.tg) return err(c, 'Eslatma Telegram orqali kirganlarga ishlaydi'), true;
        if (Date.now() - (me._calAt || 0) < 400) return true; me._calAt = Date.now();
        cal.remind(me.uid, String(m.id || ''), String(m.mode || '')).then(why => { if (why) err(c, why); send(c.ws, calView(c)); }).catch(e => console.log('[kalendar] eslatma xato:', e.message));
        return true;
      }
      case 'lbRecList': {   // 🔁 doimiy turnirlar (faqat admin)
        if (!economy.isAdmin(me.uid)) return true;
        send(c.ws, { type: 'lbRec', list: recPub() });
        return true;
      }
      case 'lbRecAct': {
        if (!economy.isAdmin(me.uid)) return true;
        const L = recList(), i = L.findIndex(r => r.id === String(m.id)); if (i < 0) return true;
        const r = L[i];
        if (m.act === 'pause') r.pause = !r.pause;
        else if (m.act === 'skip') { const p0 = recPub()[i]; const dk = p0 && p0.next ? new Date(p0.next + 5 * 3600e3).toISOString().slice(0, 10) : ''; if (dk) cal.skipDay(r.id, dk); }
        else if (m.act === 'skipday') { if (!cal.skipDay(r.id, m.day)) return err(c, 'Kun topilmadi'), true; }
        else if (m.act === 'del') { L.splice(i, 1); cal.forget(r.id); }
        if (r.pair && pairSvc && (m.act === 'skip' || m.act === 'skipday')) {   // ro‘yxati ochilib bo‘lgan kun: turnir bekor qilinadi, qaytarilsa yangidan ochiladi
          for (const dk of Object.keys(r.made)) if (require('./reccal').skipped(r, dk)) { try { pairSvc.action(String(me.uid), true, { type: 'lbPairCancelEvent', tid: r.made[dk] }); delete r.made[dk]; } catch (e) {} }
          recTick();
        }
        require('./store').save();
        send(c.ws, { type: 'lbRec', list: recPub() }); send(c.ws, calView(c));
        return true;
      }
      case 'lbTAddBots': {
        if (!(process.env.ADMIN_IDS || '').split(',').map(x => x.trim()).includes(String(me.uid))) return err(c, 'Faqat admin'), true;
        const t = tournaments.get(String(m.tid));
        if (!t || t.type !== 'arena' || t.status === 'finished') return err(c, 'Arena topilmadi yoki tugagan'), true;
        if (t.pos === 'chk') return err(c, 'Botlar Checkers o‘ynamaydi'), true;
        if (t.mixArena) return err(c, 'Miks Arenada faqat onlayn ishtirokchilar juftlanadi'), true;
        let ids = Array.isArray(m.botIds) ? m.botIds.map(String) : [];
        if (m.club) { ids = ids.concat(clubsApi.sysBots()); if (t.clubIds && t.clubIds.length && !t.clubIds.includes(clubsApi.SYS)) t.clubIds.push(clubsApi.SYS); }
        ids = [...new Set(ids)].filter(id => botAny(id));
        let n = 0;
        for (const id of ids) {
          const b = botAny(id); if (!b) continue;
          t.botIds = t.botIds || [];
          if (t.status === 'reg') { if (!t.botIds.includes(b.uid) && t.botIds.length < 12) { t.botIds.push(b.uid); n++; } continue; }
          if (t.players.has(b.uid)) continue;
          const p = newArenaPlayer({ uid: b.uid, name: '🤖 ' + b.name }); p.bot = true; p.waitingSince = Date.now() - ARENA_PAIR_DELAY_MS;
          t.players.set(b.uid, p); n++;
        }
        toast(me.uid, n ? n + ' ta bot qo‘shildi' : 'Hech narsa qo‘shilmadi');
        push();
        break;
      }
      case 'lbTJoin': {
        { const tt = tournaments.get(String(m.tid)); if (tt && tt.clubIds && tt.clubIds.length && !clubsApi.inAny(me.uid, tt.clubIds)) return err(c, 'Bu turnir faqat klub a‘zolari uchun'), true; }
        const t = tournaments.get(String(m.tid)); if (t && t.status !== 'finished') pickTeam(t, me.uid, m.cid);
        if (t && t.type === 'arena') {
          if (t.status === 'finished' || t.ending) return err(c, 'Arena tugagan'), true;
          const ex = t.players.get(me.uid);
          if (ex) { if (ex.withdrawn) { ex.withdrawn = false; ex.arenaNoshows = 0; ex.waitingSince = Date.now(); } }
          else {
            if (t.players.size >= ARENA_MAX_PLAYERS) return err(c, 'Arena to‘lgan'), true;
            if (t.minGames && ratedGames(me.uid) < t.minGames) return err(c, 'Ishtirok sharti: kamida ' + t.minGames + ' ta reytingli o‘yin (sizda ' + ratedGames(me.uid) + ' ta)'), true;
            t.players.set(me.uid, newArenaPlayer(me));
            arenaDm({ uid: me.uid, name: me.name }, '✅ ' + t.name + ' arenasiga qo‘shildingiz. Raqib topilganda botdan xabar olasiz.');
          }
          push();
          break;
        }
        if (!t) return err(c, 'Turnir topilmadi'), true;
        if (t.status === 'running') {
          // Swiss: last round must not have been paired; join only for the next round.
          const ex = t.players.get(me.uid);
          if (ex) { if (ex.withdrawn) { ex.withdrawn = false; ex.noshows = 0; } }
          else {
            if (!swissRules.lateJoin(t)) return err(c, 'Turnirga qo‘shilish muddati o‘tgan'), true;
            if (t.players.size >= MAX_T_PLAYERS) return err(c, 'Turnir to‘lgan'), true;
            const p=newPlayer(me);p.elo0=eloOf(me.uid);p.joinedRound=t.round+1;t.players.set(me.uid,p);toast(me.uid,'Siz '+p.joinedRound+'-turdan o‘ynaysiz. Oldingi turlar uchun 0 ochko.');saveTournaments();
          }
          push();
          break;
        }
        if (t.status !== 'reg') return err(c, 'Turnir tugagan'), true;
        if (t.players.size >= MAX_T_PLAYERS) return err(c, 'Turnir to‘lgan'), true;
        if (!t.players.has(me.uid)) t.players.set(me.uid, newPlayer(me));
        push();
        break;
      }
      case 'lbTLeave': {
        const t = tournaments.get(String(m.tid));
        if (t && t.type === 'arena' && t.status !== 'finished') {
          const p = t.players.get(me.uid);
          if (p) {
            if (t.status === 'reg' && t.creatorUid !== me.uid) t.players.delete(me.uid);
            else {
              p.withdrawn = true;
              arenaHallConsume(t,p);
              for (const b of t.cur.slice()) {
                if (t.mixArena) break; // Pause applies after the assigned game.
                if (b.done || (b.white !== p.uid && b.black !== p.uid)) continue;
                const room = roomsApi.get(b.roomId);
                if (room && !room.finished && room.plies === 0) roomsApi.forfeit(b.roomId, 'draw', 'arena_cancel');
              }
            }
          }
          push();
          break;
        }
        if (t && t.status === 'running') {
          const p = t.players.get(me.uid);
          if (p) { p.withdrawn = true; push(); }   // pauza: keyingi turda juftlanmaysiz
          break;
        }
        if (!t || t.status !== 'reg' || t.creatorUid === me.uid) break;
        t.players.delete(me.uid);
        push();
        break;
      }
      case 'lbTStart': {
        const t = tournaments.get(String(m.tid));
        if (!t || t.status !== 'reg') break;
        if (t.creatorUid !== me.uid) return err(c, 'Turnirni faqat uni ochgan o‘yinchi boshlay oladi'), true;
        if (t.type === 'arena') {
          if (t.players.size < 2) return err(c, 'Boshlash uchun kamida 2 o‘yinchi kerak'), true;
          t.startAt = Date.now(); t.endAt = t.startAt + t.durationMin * 60000;
          startArena(t);
          break;
        }
        if (t.players.size < MIN_T_PLAYERS) return err(c, 'Boshlash uchun kamida ' + MIN_T_PLAYERS + ' o‘yinchi kerak'), true;
        startT(t);
        break;
      }
      case 'lbSCreate': {
        if (!smReady) return err(c, 'Sians ma’lumotlari yuklanmoqda'), true;
        const master = !!m.master;
        if (!economy.isAdmin(me.uid)) return err(c, 'Seansni faqat admin yaratadi'), true;
        const test=master&&m.test===true;
        if(master&&m.hostTc!==undefined&&(!tcOk(m.tc)||!smHostTcOk(m.hostTc)))return err(c,'Ishtirokchi yoki mezbon vaqti noto‘g‘ri'),true;
        const cover=master&&!test?masterCover(m.cover):'';
        if(cover===null)return err(c,'Master-klass rasmi noto‘g‘ri yoki juda katta'),true;
        const startAt = master&&!test ? Number(m.startAt) || 0 : 0;
        if (startAt && (!Number.isFinite(startAt) || startAt <= Date.now() || startAt > Date.now()+90*86400000)) return err(c, 'Kelajakdagi sanani tanlang (90 kungacha)'), true;
        const hostUid = master&&!test && m.hostUid ? String(m.hostUid) : me.uid;
        const hostUser = smStore.users()[hostUid];
        if (hostUid !== me.uid && !hostUser) return err(c, 'Mezbon topilmadi'), true;
        if ([...simuls.values()].filter(x => ['reg','running'].includes(x.status)).length >= MAX_SIMULS) return err(c, 'Simullar soni limitga yetdi'), true;
        if ([...simuls.values()].some(x => x.hostUid === hostUid && !!x.test===test && ['reg','running'].includes(x.status))) return err(c, 'Sizda allaqachon faol simul bor'), true;
        const sm = {
          id: master ? 'm'+hex(8) : hex(3), name: (master ? masterTitle : cleanTitle)(m.name) || (master ? 'Master-klass' : 'Simul '+me.name), hostUid, hostName: hostUid === me.uid ? me.name : hostUser.name,
          master, test, cover, startAt, weekly: master&&!test && !!startAt && !!m.weekly, announce: master&&!test && !!m.announce, winReward: master ? smAmount(m.winReward) : 0, drawReward: master ? smAmount(m.drawReward) : 0, minElo: master ? smAmount(m.minElo) : 0, maxElo: master ? smAmount(m.maxElo) : 0,
          tc: tcOf(m.tc),
          bonus: master&&m.hostTc!==undefined?0:SIMUL_BONUS.includes(Number(m.bonus)) ? Number(m.bonus) : 0,
          hostTc: master&&m.hostTc!==undefined?String(m.hostTc):undefined,
          color: ['w', 'b', 'alt'].includes(m.color) ? m.color : 'alt',
          pos: m.pos === 'idf' ? 'idf' : 'std',
          max: SIMUL_MAXES.includes(Number(m.max)) ? Number(m.max) : 10,
          hostTitle: master ? ([...simuls.values()].filter(x => x.master && x.hostUid === hostUid && x.hostTitle).pop() || {}).hostTitle || '' : undefined,
          status: 'reg', created: Date.now(), players: new Map(), games: []
        };
        if (sm.maxElo && sm.minElo > sm.maxElo) return err(c, 'Reyting oralig‘i noto‘g‘ri'), true;
        if(test){
          const bots=[...new Set(Array.isArray(m.botIds)?m.botIds.map(String):[])].map(botAny).filter(b=>b&&b.uid!=='bot_dragon');
          if(!bots.length)return err(c,'Kamida bitta bot tanlang'),true;
          const n=Number(m.testCount);if(!Number.isInteger(n)||n<1||n>50||n>sm.max)return err(c,'Sinov doskalari soni noto‘g‘ri (1–50)'),true;
          sm.name='🧪 '+sm.name;sm.minElo=0;sm.maxElo=0;
          for(let i=0;i<n;i++){const b=bots[i%bots.length];sm.players.set('test_'+i,{uid:b.uid,name:b.name+' #'+(i+1),bot:true});}
        }
        simuls.set(sm.id,sm);
        if(master&&!test){
          saveSimuls().then(ok=>{if(ok)send(c.ws,{type:'lbSMCreated',sid:sm.id,test:false});else err(c,'Master-klass bazaga yozilmadi. Baza ulanishini tekshiring.');});
        }else if(master)send(c.ws,{type:'lbSMCreated',sid:sm.id,test:true});
        if(test){startSimul(sm);break;}
        if(master) smNotify(sm,'♛ '+sm.name+' · '+sm.hostName+' · '+sm.tc+' · G‘alaba: '+sm.winReward+' / Durrang: '+sm.drawReward+' tanga'+(startAt?' · '+new Date(startAt+18000000).toISOString().slice(0,16).replace('T',' ')+' (Toshkent)':''),true);
        push();
        break;
      }
      case 'lbSJoin': {
        const sm = simuls.get(String(m.sid));
        if (!sm || sm.status !== 'reg') return err(c, 'Simulga qo‘shilib bo‘lmaydi'), true;
        if(sm.test)return err(c,'Bu yopiq sinov'),true;
        if (String(sm.hostUid) === String(me.uid)) return err(c, 'Mezbon o‘z simuliga qo‘shila olmaydi'), true;
        if (sm.players.has(me.uid)) break;
        if (sm.players.size >= sm.max) return err(c, 'Simul to‘lgan'), true;
        const elo = eloOf(me.uid);
        if ((sm.minElo && elo < sm.minElo) || (sm.maxElo && elo > sm.maxElo)) return err(c, 'Reyting talabga mos emas'), true;
        if(sm.master){
          const req=smRequests(sm);if(req.some(x=>String(x.uid)===String(me.uid)))break;
          if(req.length>=200)return err(c,'So‘rovlar ro‘yxati to‘lgan'),true;
          req.push({uid:String(me.uid),name:me.name,elo,at:Date.now()});
          toast(me.uid,'So‘rov yuborildi. Tasdiqlanishini kuting.');
          toast(sm.hostUid,'♛ '+sm.name+': yangi ishtirokchi so‘rovi');
        }else{sm.players.set(me.uid,{uid:me.uid,name:me.name,elo});toast(me.uid,'✓ '+sm.name+' — ro‘yxatdan o‘tdingiz');}
        saveSimuls(); push();
        break;
      }
      case 'lbSLeave': {
        const sm = simuls.get(String(m.sid));
        if (!sm || sm.status !== 'reg') break;
        sm.players.delete(me.uid);if(sm.master)sm.requests=smRequests(sm).filter(x=>String(x.uid)!==String(me.uid));
        saveSimuls(); push();
        break;
      }
      case 'lbSKick': {
        const sm = simuls.get(String(m.sid));
        if (!sm || sm.status !== 'reg' || !smCanManage(sm,me.uid)) break;
        const uid = String(m.uid);
        if (sm.players.delete(uid)) toast(uid, '🎭 ' + sm.name + ': mezbon sizni ro‘yxatdan chiqardi');
        saveSimuls(); push();
        break;
      }
      case 'lbSStart': {
        const sm = simuls.get(String(m.sid));
        if (!sm || sm.status !== 'reg') break;
        if (sm.hostUid !== me.uid && !(sm.master && economy.isAdmin(me.uid))) return err(c, 'Simulni faqat mezbon yoki admin boshlay oladi'), true;
        if(sm.startAt && Date.now()<sm.startAt) return err(c,'Belgilangan vaqt hali kelmadi'),true;
        if (sm.players.size < 1) return err(c, 'Boshlash uchun kamida 1 o‘yinchi kerak'), true;
        startSimul(sm);
        break;
      }
      case 'lbSMStop': {
        const sm=simuls.get(String(m.sid));if(!sm||!sm.test||!economy.isAdmin(me.uid)||sm.status!=='running')break;
        for(const g of sm.games)if(!g.done)roomsApi.forfeit(g.roomId,'draw','test_cancel');
        if(sm.status==='running'){sm.status='finished';sm.finishedAt=Date.now();}push();break;
      }
      case 'lbSCancel': {
        const sm = simuls.get(String(m.sid));
        if (!sm || (sm.hostUid !== me.uid && !(sm.master && economy.isAdmin(me.uid))) || sm.status !== 'reg') break;
        if(sm.master){sm.status='cancelled';sm.weekly=false;sm.finishedAt=Date.now();}else simuls.delete(sm.id);
        for (const p of [...sm.players.values(),...smRequests(sm)]) toast(p.uid, '🎭 ' + sm.name + ' bekor qilindi');sm.requests=[];
        saveSimuls(); push();
        break;
      }
      case 'lbClubView': {   // 🔍 mijoz klub sahifasini ochdi/yopdi — to'liq ma'lumot faqat shunga yuboriladi
        c.lb.cview = m.cid ? String(m.cid).slice(0, 40) : ''; c.lb.cviewN = Number(m.n) || 60;
        push();
        break;
      }
      case 'lbClubFind': { send(c.ws, Object.assign({ type: 'lbClubFound' }, clubsApi.find(me.uid, m.q, m.off))); break; }   // 🔍 qidiruv / «Yana ko'rsatish»
      case 'lbClubCreate': case 'lbClubJoin': case 'lbClubLeave': case 'lbClubKick': case 'lbClubDisband': case 'lbClubAccept': case 'lbClubAcceptAll': case 'lbClubCap': case 'lbClubReject': case 'lbClubAdmin': case 'lbClubSet': case 'lbClubImg': case 'lbClubChat': {
        const r = clubsApi.act(me, m);
        if (r && r.error) err(c, r.error); else if (r && r.toast) toast(me.uid, r.toast);
        if (r && !r.error) {
          const cid = String(m.cid || ''), uid = String(me.uid), k = uid + '|' + cid;
          if (m.type === 'lbClubJoin' && m.tid && /^\d+$/.test(uid)) { if (joinFor.size > 5000) joinFor.clear(); joinFor.set(k, { uid, name: me.name, cid, tid: String(m.tid), at: Date.now() }); }
          if (m.type === 'lbClubLeave') joinFor.delete(k); if (m.type === 'lbClubReject') joinFor.delete(String(m.uid) + '|' + cid);
          if (['lbClubJoin', 'lbClubAccept', 'lbClubAcceptAll'].includes(m.type)) enrolWaiting(cid);
        }
        if (r && r.id) { c.lb.cview = r.id; send(c.ws, { type: 'lbClubMade', id: r.id }); }
        push();
        break;
      }
      case 'lbTOne': { const t = tournaments.get(String(m.tid || '')); if (t && !t.hiddenAt) send(c.ws, { type: 'lbTOne', t: pubT(t) }); break; }   // bitta eski turnir
      case 'lbClubTours': {   // jamoaning turnirlari: kutilayotgan va ketayotgani, keyin tugaganlari (o'rni va ochkosi bilan)
        const cid = String(m.cid || ''), off = Math.max(0, Math.floor(Number(m.off)) || 0), A = clubTours(cid);
        send(c.ws, { type: 'lbClubTours', cid, off, open: A.open, total: A.fin.length, fin: A.fin.slice(off, off + 10).map(t => tourRow(t, cid)) });
        break;
      }
      case 'lbTNotify': {
        if (!c.lb || !c.lb.tg) { toast(me.uid, 'Eslatma uchun Telegram orqali kiring'); break; }
        const tn = tournaments.get(String(m.tid));
        if (!tn || tn.status !== 'reg' || !tn.startAt || tn.startAt <= Date.now()) { toast(me.uid, 'Bu turnir uchun eslatma kerak emas'); break; }
        tn.watch = tn.watch || {};
        if (m.on === false) { delete tn.watch[String(me.uid)]; toast(me.uid, '🔕 Eslatma o‘chirildi'); break; }
        if (Object.keys(tn.watch).length >= 3000) break;
        tn.watch[String(me.uid)] = 1;
        toast(me.uid, '🔔 Eslatma yoqildi: turnirdan 15 daqiqa oldin xabar beramiz');
        break;
      }
      case 'lbTRef': {
        if (!c.lb || !c.lb.tg) break;
        const inv = String(m.ref || '').replace(/[^0-9]/g, '');
        if (!inv || inv === String(me.uid)) break;
        const rj = require('./ref.js').join(me.uid, inv);
        if (rj) { toast(rj.inviter, '👋 Do‘stingiz ' + rj.name + ' qo‘shildi! ' + (rj.ak ? 'Sizga ' + rj.coin + ' tanga berildi' : '3 ta o‘yin o‘ynasa +100 🪙')); push(); break; }
        const st0 = require('./store.js');
        if (!st0.users()[inv]) break;
        const db0 = st0.db, TR = db0.tRef = db0.tRef || { seen: {}, day: '', c: {} };
        const dy = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
        if (TR.day !== dy) { TR.day = dy; TR.c = {}; }
        const kk = inv + ':' + me.uid;
        if (TR.seen[kk] || (TR.c[inv] || 0) >= 50) break;
        TR.seen[kk] = 1; TR.c[inv] = (TR.c[inv] || 0) + 5;
        require('./economy.js').add(inv, 5, 'ref-tour');
        st0.save();
        const msg0 = '🏆 ' + (me.name || 'O‘yinchi') + ' havolangiz orqali turnirga keldi: +5 🪙';
        toast(inv, msg0);
        try { tgCall('sendMessage', { chat_id: Number(inv), text: msg0 }).catch(() => {}); } catch (e) {}
        break;
      }
      case 'lbRef': {
        if (!c.lb || !c.lb.tg) break;
        const r = require('./ref.js').join(me.uid, m.ref);   // 👥 bonus endi o'yinlar soniga qarab (ref.js)
        if (r) { toast(r.inviter, '👋 Do‘stingiz ' + r.name + ' qo‘shildi! ' + (r.ak ? 'Sizga ' + r.coin + ' tanga berildi' : '3 ta o‘yin o‘ynasa +100 🪙')); push(); }
        break;
      }
      case 'lbFriendNew': {
        for (const [k, f] of friends) if ((f.fromUid === me.uid && !f.toUid) || Date.now() - f.at > 1800000) friends.delete(k);
        const fr = { id: 'f' + hex(4), fromUid: me.uid, fromName: me.name, tc: tcOf(m.tc), opts: cleanOpts(guests.isGuest(me.uid) ? {...m, stake: 0} : m), at: Date.now() };
        friends.set(fr.id, fr);
        send(c.ws, { type: 'lbFriendLink', id: fr.id });
        break;
      }
      case 'lbFriendJoin': {
        const gq = /^(q[0-9a-f]{24})(?:_g(\d{5,16}))?$/.exec(String(m.id || ''));
        if (gq) {
          if (guests.isGuest(me.uid)) return err(c, 'Guruh e’lonidan o‘ynash uchun hisobingizga kiring'), true;
          return joinGroupQuick(c, gq[1], gq[2] ? '-' + gq[2] : '');
        }
        const fr = friends.get(String(m.id || ''));
        if (!fr || Date.now() - fr.at > 1800000) return err(c, 'Havola eskirgan. Do‘stingizdan yangisini so‘rang'), true;
        if (fr.fromUid === me.uid) return err(c, 'Bu sizning havolangiz'), true;
        if (fr.toUid && fr.toUid !== me.uid) return err(c, 'Bu taklif sizga yuborilmagan'), true;
        if (fr.toUid && Date.now() - fr.at > BINV_TTL) { friends.delete(fr.id); return err(c, 'Taklif eskirdi'), true; }
        if (!connsOf(fr.fromUid)[0]) { if (fr.toUid) friends.delete(fr.id); return err(c, fr.toUid ? 'Taklif eskirdi — ' + fr.fromName + ' hozir onlayn emas' : 'Do‘stingiz hozir onlayn emas'), true; }
        friends.delete(fr.id);
        if (fr.msgId) tgCall('deleteMessage', { chat_id: Number(me.uid), message_id: fr.msgId }).catch(() => {});
        const ch = { id: 'c' + hex(4), fromUid: fr.fromUid, fromName: fr.fromName, toUid: me.uid, tc: fr.tc, ...fr.opts, at: Date.now() };
        challenges.set(ch.id, ch);
        return handleInner(c, { type: 'lbRespond', id: ch.id, accept: true });
      }
      case 'lbShare': { handleShare(c, m); break; }
      case 'lbTEdit': {   // ✏️ tashkilotchi: nom, mukofot, davomiylik, boshlanish vaqtini o'zgartirish / uzaytirish
        const t = tournaments.get(String(m.tid));
        if (!t) break;
        if (t.creatorUid !== me.uid && !economy.isAdmin(me.uid)) { err(c, 'Faqat tashkilotchi o‘zgartira oladi'); break; }
        if (t.status === 'finished' || t.ending) { err(c, 'Turnir tugagan'); break; }
        if(t.status==='reg'&&!t.mix&&(!t.type||t.type==='swiss')&&m.tc!==undefined&&!swissRules.swissTime(m.tc)){err(c,'Swiss vaqti noto‘g‘ri');break;}
        if (m.startAt != null && t.status === 'reg') {   // 📅 aniq sana va vaqt
          const ts = Math.floor(Number(m.startAt) || 0);
          if (!ts || ts < Date.now() + 30e3) { err(c, 'Vaqt o‘tib ketgan yoki noto‘g‘ri'); break; }
          t.startAt = ts; t.shortAt = 0;
        }
        const addMin = Math.max(-720, Math.min(10080, Math.floor(Number(m.addMin) || 0)));
        if (addMin) {
          if (t.status === 'reg') {
            if (!t.startAt) { err(c, 'Bu turnir vaqtsiz — darhol boshlanadi'); break; }
            const nd = t.startAt + addMin * 60e3;
            if (nd < Date.now() + 60e3) { err(c, 'Vaqt o‘tib ketgan'); break; }
            t.startAt = nd; t.shortAt = 0;
          } else {
            if (!t.endAt) { err(c, 'Bu turnirda tugash vaqti yo‘q'); break; }
            t.endAt = Math.max(Date.now() + 60e3, t.endAt + addMin * 60e3);
          }
        }
        // mukofot o'zgarishi — avval to'lovni tekshiramiz, keyin hammasini qo'llaymiz
        if (m.prize != null && t.status === 'reg' && t.creatorUid !== 'sys') {
          const np = Math.max((t.sponsors || []).reduce((a, x) => a + (x.sum || 0), 0), Math.floor(Number(m.prize) || 0)), old = t.prize || 0, diff = np - old;
          if (diff > 0) {
            if (!economy.spend(me.uid, diff, 'tournament_prize_add')) { err(c, 'Tanga yetmadi: yana ' + diff + ' kerak'); push(); break; }
            t.prizePaid = (t.prizePaid || 0) + diff;
          } else if (diff < 0) {
            const back = Math.min(-diff, t.prizePaid || 0);
            if (back) { economy.refund(me.uid, back, 'refund_prize_cut'); t.prizePaid = (t.prizePaid || 0) - back; }
          }
          t.prize = np;
        }
        if (typeof m.name === 'string' && m.name.trim()) t.name = m.name.trim().slice(0, 30);
        if (m.duration != null && t.status === 'reg') t.durationMin = t.mixArena ? (mixArenaDuration(m.duration) || t.durationMin) : Math.max(5, Math.min(600, Math.floor(Number(m.duration) || 0)));
        // 🔧 boshqa sozlamalar — faqat ro'yxat ochiq paytda
        if (t.status === 'reg') {
          if (typeof m.tc === 'string' && m.tc) t.tc = !t.mix&&(!t.type||t.type==='swiss')?String(m.tc):tcOf(m.tc);
          if (m.pos != null) t.pos = CHK.pos(m.pos);
          if (m.berserk != null && (t.type === 'arena' || (!t.mix && (!t.type || t.type === 'swiss')))) t.berserk = !!m.berserk;
          if(!t.mix&&(!t.type||t.type==='swiss')){if(!swissRules.berserkTime(t.tc))t.berserk=false;if(typeof m.fire==='boolean')t.fire=m.fire;}
          if (m.rated != null) t.rated = !!m.rated;
          if (m.chat != null) t.chatOff = !m.chat;
          if (m.places != null) t.places = Math.max(3, Math.min(10, Math.floor(Number(m.places)) || 3));
          if (typeof m.desc === 'string') t.desc = m.desc.replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 500);
          if (m.flag != null && economy.isAdmin(me.uid) && t.status === 'reg' && !t.mix) t.flag = !!m.flag;   // 🏳️ viloyatlar rejimi — faqat admin
          if (t.startAt && t.type === 'arena') t.endAt = t.startAt + (t.durationMin || 30) * 60000;
        }
        for (const pp of t.players.values()) if (pp.uid !== me.uid) toast(pp.uid, '✏️ ' + t.name + ' yangilandi' + (addMin ? ' · vaqt ' + (addMin > 0 ? '+' : '') + addMin + ' daqiqa' : ''));
        push();
        break;
      }
      case 'lbClubCall': {   // 📣 kapitan klub a'zolarini turnirga chaqiradi
        const cl = clubsApi.callInfo(me.uid, m.cid);
        if (!cl) { err(c, 'Klub topilmadi'); break; }
        if (!cl.can) { err(c, 'Faqat klub kapitani chaqira oladi'); break; }
        const t0 = tournaments.get(String(m.tid));
        if (!t0 || t0.status === 'finished') { err(c, 'Turnir topilmadi'); break; }
        if (t0.clubIds && t0.clubIds.length && !t0.clubIds.includes(cl.id)) { err(c, 'Bu turnirda jamoangiz qatnashmaydi'); break; }
        const last = (callAt.get(String(m.cid)) || 0);
        if (Date.now() - last < 10 * 60000) { err(c, 'Chaqiriq 10 daqiqada bir marta yuboriladi'); break; }
        callAt.set(String(m.cid), Date.now());
        let n = 0;
        for (const mu of cl.members) {
          if (String(mu) === String(me.uid) || !/^\d+$/.test(String(mu))) continue;
          if (t0.players.has(String(mu))) continue;
          toast(mu, '📣 ' + cl.name + ': kapitan sizni turnirga chaqirdi — ' + t0.name); n++;
        }
        toast(me.uid, '📣 Chaqiriq yuborildi: ' + n + ' a‘zoga');
        push();
        break;
      }
      case 'lbTCap': {   // 👑 kapitan tayinlash (admin) yoki topshirish (kapitan)
        const F = require('./flags.js');
        const reg = String(m.reg || ''), to = String(m.uid || '');
        if (!reg) { err(c, 'Viloyat ko‘rsatilmagan'); break; }
        const cur = F.capOf(reg), adm = economy.isAdmin(me.uid);
        if (!adm && !(cur && String(cur.uid) === String(me.uid))) { err(c, 'Faqat admin tayinlaydi, kapitan esa topshira oladi'); break; }
        if (!to) { F.setCap(reg, '', '', me.uid); toast(me.uid, '👑 ' + reg + ': kapitan olib tashlandi'); push(); break; }
        const b = F.badge(to);
        if (!b || b.reg !== reg) { err(c, 'Bu o‘yinchi ' + reg + ' viloyatiga tegishli emas'); break; }
        const u = require('./store').users()[to] || {};
        const r2 = F.setCap(reg, to, u.name || 'Kapitan', me.uid);
        toast(to, '👑 Siz ' + reg + ' jamoasiga kapitan etib tayinlandingiz');
        if (String(me.uid) !== to) toast(me.uid, '👑 ' + reg + ' kapitani: ' + (r2 && r2.name));
        push();
        break;
      }
      case 'lbTSponsor': {   // 💰 homiylik: eng kami 100 tanga, mukofot jamg'armasiga qo'shiladi
        const t = tournaments.get(String(m.tid));
        if (!t || t.status === 'finished' || t.ending) { err(c, 'Turnir tugagan'); break; }
        const sum = Math.floor(Number(m.sum) || 0);
        if (sum < 100) { err(c, 'Homiylik eng kami 100 tanga'); break; }
        if (!economy.spend(me.uid, sum, 'tournament_sponsor')) { err(c, 'Tangangiz yetmaydi'); break; }
        t.prize = (t.prize || 0) + sum;
        t.sponsors = t.sponsors || [];
        const ex = t.sponsors.find(x => String(x.uid) === String(me.uid));
        if (ex) ex.sum += sum; else t.sponsors.push({ uid: me.uid, name: me.name || 'Homiy', sum });
        const _sp = ex || t.sponsors[t.sponsors.length - 1];
        const _top = t.sponsors.slice().sort((a2, b2) => b2.sum - a2.sum)[0];
        try { require('./tposter.js').sponsorSend(t, _sp, String(_top && _top.uid) === String(me.uid) && t.sponsors.length > 1); } catch (e) {}
        if (t.creatorUid && t.creatorUid !== 'sys' && String(t.creatorUid) !== String(me.uid))
          toast(t.creatorUid, '💰 ' + (me.name || 'Homiy') + ' turniringizga ' + sum + ' tanga homiylik qildi');
        push();
        break;
      }
      case 'lbTCancel': {
        const t = tournaments.get(String(m.tid));
        if (!t || (t.creatorUid !== me.uid && !economy.isAdmin(me.uid)) || t.status !== 'reg') break;
        console.log('[turnir] bekor qilindi:', t.id, t.name); tournaments.delete(t.id); try { require('./pchat.js').annEnd('t:' + t.id, ''); } catch (e) {}
        if (t.announce || t.annSentTo || t.annGrp || t.annMsg) { try { require('./tposter.js').cancelAnn(t); } catch (e) {} }
        for (const p of t.players.values()) toast(p.uid, t.name + ' bekor qilindi');
        push();
        break;
      }
      default: break;
    }
    return true;
  }

  // ---------- 🔗 tayyor xabar ulashish (savePreparedInlineMessage) ----------
  const https = require('https');
  function botToken() {
    return process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || process.env.TG_BOT_TOKEN || process.env.TOKEN || '';
  }
  function tgCall(method, payload) {
    return new Promise((resolve, reject) => {
      const token = botToken();
      if (!token) return reject(new Error('BOT_TOKEN yo‘q'));
      const body = JSON.stringify(payload);
      const req = https.request({
        hostname: 'api.telegram.org', path: '/bot' + token + '/' + method, method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }, timeout: 8000
      }, res => {
        let d = '';
        res.on('data', x => { d += x; });
        res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
      });
      req.on('timeout', () => req.destroy(new Error('timeout')));
      req.on('error', reject);
      req.end(body);
    });
  }
  function shareImageUrl() {
    if (process.env.SHARE_IMAGE_URL) return process.env.SHARE_IMAGE_URL;
    const base = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '';
    let v = ''; try { v = '?v=' + Math.floor(require('fs').statSync(require('path').join(__dirname, 'public', 'share.jpg')).mtimeMs); } catch (e) {} return base ? base.replace(/\/$/, '') + '/share.jpg' + v : ''; /*SHAREV*/
  }
  async function handleShare(c, m) {
    const me = c.lb;
    const fail = why => send(c.ws, { type: 'lbShareFail', kind: m.kind, id: String(m.id || ''), why });
    try {
      if (!me.tg || !/^\d+$/.test(String(me.uid))) return fail('tg');
      const appLink = process.env.TG_APP_LINK || process.env.APP_LINK || '';
      let img = shareImageUrl();
      if (!appLink) return fail('config');
      const id = String(m.id || '');
      let title, text, prefix, master=null;
      if (m.kind === 't') {   // turnir havolasini hamma ulasha oladi
        const t = tournaments.get(id);
        if (!t) return fail('notfound');
        prefix = 'lbt_';
        title = (t.type === 'arena' ? '⚔️ ' : '🏆 ') + t.name;
        let _hm = ''; if (t.startAt && t.startAt > Date.now()) { const _d = new Date(t.startAt + 5 * 3600e3).toISOString(), _n = new Date(Date.now() + 5 * 3600e3).toISOString(); _hm = '🕒 ' + (_d.slice(0, 10) !== _n.slice(0, 10) ? _d.slice(8, 10) + '.' + _d.slice(5, 7) + ' ' : '') + _d.slice(11, 16) + ' da boshlanadi · '; }
        text = title + ' ga qo‘shiling!\n' + _hm + t.tc + ' · ' + t.players.size + ' o‘yinchi';
      } else if (m.kind === 's') {
        const sm = simuls.get(id);
        if (!sm) return fail('notfound');
        prefix = 'lbs_';
        if(sm.master){
          if(!economy.isAdmin(me.uid))return fail('admin');
          if(sm.test||sm.status==='cancelled')return fail('notfound');
          master=sm;const ms=require('./mastershare');title='♛ Master-klass · '+sm.name;text=ms.caption(sm);
          img=ms.imageUrl(sm,process.env.PUBLIC_URL||process.env.RENDER_EXTERNAL_URL||'');
        }else{title='🎭 '+sm.name;text=title+' siansiga qo‘shiling!\nMezbon: '+sm.hostName+' · '+sm.tc;}
      } else if (m.kind === 'c') {   // kalendardagi kelgusi turnir — hamma ulasha oladi
        const s = cal.share(id, m.reg ? (require('./flags.js').badge(me.uid) || {}).reg : ''); if (!s) return fail('notfound');
        prefix = 'cal_'; title = s.title; text = s.text;
      } else return fail('kind');
      if(!img)return fail('config');
      const url = master?require('./mastershare').link(master,appLink):appLink.replace(/\/$/, '') + '?startapp=' + prefix + id;
      if(!url)return fail('config');
      const r = await tgCall('savePreparedInlineMessage', {
        user_id: Number(me.uid),
        result: {
          type: 'photo', id: hex(8), photo_url: img, thumbnail_url: img,
          title, caption: text,
          reply_markup: { inline_keyboard: [[{ text: master?'♟ Master-klassga qo‘shilish':m.kind==='c'?'Qatnashaman':'▶ Qo‘shilish', url }]] }
        },
        allow_user_chats: true, allow_bot_chats: false, allow_group_chats: true, allow_channel_chats: true
      });
      if (!r || !r.ok || !r.result || !r.result.id) {
        console.error('[share]', r && r.description);
        return fail('api');
      }
      send(c.ws, { type: 'lbShareReady', kind: m.kind, id, msgId: r.result.id });
    } catch (e) {
      console.error('[share]', e.message);
      fail('error');
    }
  }

  function newPlayer(me) {
    return { uid: me.uid, name: me.name, score: 0, opps: [], seq: [], res: [], colors: { w: 0, b: 0 }, hadBye: false, noshows: 0, withdrawn: false };
  }

  function onClose(c) {
    if (!c.lb) return;
    const uid = c.lb.uid;
    c.lb = null; // ro'yxatdan chiqdi
    if (!connsOf(uid).length) {
      dropQuick(uid);
      for (const [id, ch] of challenges) if (ch.fromUid === uid || ch.toUid === uid) challenges.delete(id);
    }
    push();
  }

  setInterval(() => {
    const now = Date.now();
    let changed = false;
    for (const ad of groupQuick.values()) if (!groupQuickActive(ad)) { if (queue.get(ad.uid) === ad.row) dropQuick(ad.uid); else if(ad.origin)closeCommandAd(ad); changed = true; }
    for (const cd of [groupQuickCd, groupQuickUserCd, groupCommandCd, quickRetryPairs]) for (const [k, v] of cd) if (v <= now) cd.delete(k);
    for (const [id, ch] of challenges) if (now - ch.at > CHALLENGE_TTL) { challenges.delete(id); changed = true; }
    for (const [id, t] of tables) {   // egasi chiqib ketgan (90 s) yoki 60 daqiqa harakatsiz stollar yopiladi
      if (t.playing) continue;
      const hOn = connsOf(t.host.uid).length > 0;
      t.hGone = hOn ? 0 : (t.hGone || now);
      if ((t.hGone && now - t.hGone > 90000) || now - t.at > 3600e3) { if (t.guest) toast(t.guest.uid, 'Stol #' + t.no + ' yopildi'); tables.delete(id); changed = true; continue; }
      if (t.guest) { const gOn = connsOf(t.guest.uid).length > 0; t.gGone = gOn ? 0 : (t.gGone || now); if (t.gGone && now - t.gGone > 90000) { t.guest = null; t.ready = {}; t.gGone = 0; changed = true; } }
    }
    for (const [id, t] of tournaments) {
      if (t.status === 'reg' && now - t.created > REG_TTL && !(t.startAt && t.startAt > now)) {
        dropTour(t, t.name + ': turnir boshlanmadi va yopildi. Tangalar qaytarildi'); changed = true;
      }
    }
    if (changed) push();
  }, 10000).unref();

  function remindTick() { /*TREMIND*/
    const now = Date.now(), appLink = (process.env.TG_APP_LINK || process.env.APP_LINK || '').replace(/\/$/, '');
    for (const t of tournaments.values()) {
      if (t.status !== 'reg' || !t.startAt || t.remind15) continue;
      const left = t.startAt - now;
      if (left > 15 * 60000 || left <= 0) continue;
      t.remind15 = true;
      const mins = Math.max(1, Math.round(left / 60000));
      const title = (t.type === 'arena' ? '⚔️ ' : '🏆 ') + t.name;
      const url = appLink ? appLink + '?startapp=lbt_' + t.id : '';
      for (const p of t.players.values()) {
        if (p.withdrawn || !/^\d+$/.test(String(p.uid))) continue;
        try { if (!require('./notify.js').allowed(p.uid, 'arena')) continue; } catch (e) {}
        const msg = { chat_id: Number(p.uid), text: '⏰ ' + title + '\n' + mins + ' daqiqadan keyin boshlanadi!\n⏱ ' + t.tc + (t.prize ? ' · 💰 ' + t.prize : '') + ' · 👥 ' + t.players.size + '\nTayyor turing 💪' };
        if (url) msg.reply_markup = { inline_keyboard: [[{ text: '▶ Turnirga kirish', url }]] };
        tgCall('sendMessage', msg).catch(() => {});
      }
      for (const wuid of Object.keys(t.watch || {})) {
        if (!/^\d+$/.test(wuid) || [...t.players.values()].some(p => String(p.uid) === wuid)) continue;
        try { if (!require('./notify.js').allowed(wuid, 'arena')) continue; } catch (e) {}
        const wm = { chat_id: Number(wuid), text: '🔔 ' + title + '\n' + mins + ' daqiqadan keyin boshlanadi!\n⏱ ' + t.tc + (t.prize ? ' · 💰 ' + t.prize : '') + ' · 👥 ' + t.players.size + '\nSiz eslatma yoqgan edingiz 💪' };
        if (url) wm.reply_markup = { inline_keyboard: [[{ text: '▶ Turnirga kirish', url }]] };
        tgCall('sendMessage', wm).catch(() => {});
      }
      try { cal.notify(t, '15'); } catch (e) {}
      console.log('[turnir] 15 daqiqa eslatmasi:', t.name);
    }
  }
  // 🌙 Kunlik arena: har kuni 19:00 da e'lon qilinadi, 20:00 da boshlanadi (Toshkent), 30 daqiqa, 3+2.
  // Sovrin fondi 1000 🪙 (TOP-3: 50/30/20%), 1-o'ringa qo'shimcha 7 kunlik 👑 Premium.
  const DAILY = { hour: 20, announce: 60, dur: 30, tc: '3+2', prize: 1000 };
  function dailyArenaTick() {
    const st = require('./store'), now = Date.now(), tz = new Date(now + 5 * 3600e3), dk = tz.toISOString().slice(0, 10);
    const startAt = Date.UTC(tz.getUTCFullYear(), tz.getUTCMonth(), tz.getUTCDate(), DAILY.hour - 5, 0, 0);
    if (now < startAt - DAILY.announce * 60000 || now >= startAt - 60000) return;
    const D = st.db.dailyArena || {};
    if (D.d === dk && tournaments.has(D.id)) return;
    if (D.d === dk && D.made) return;   // bugun yaratilgan va allaqachon tugagan/o'chgan
    const t = {
      id: hex(3), type: 'arena', name: '🌙 Kunlik arena', tc: DAILY.tc,
      creatorUid: 'sys', creatorName: 'ShashkaPRO', status: 'reg', created: now,
      players: new Map(), round: 0, rounds: 0, cur: [], curBye: null, nextAt: 0,
      durationMin: DAILY.dur, startAt, endAt: startAt + DAILY.dur * 60000, gameNo: 0, ending: false,
      pos: 'std', berserk: true, prize: DAILY.prize, prizePaid: 0, places: 3, daily: true
    };
    tournaments.set(t.id, t);
    st.db.dailyArena = { d: dk, id: t.id, made: now }; st.save();
    console.log('[arena] kunlik arena e\'lon qilindi:', t.id);
    // oldingi kunlik arenalarda qatnashganlarga taklif
    const appLink = (process.env.TG_APP_LINK || process.env.APP_LINK || '').replace(/\/$/, '');
    const fans = Object.keys(st.db.dailyFans || {}).filter(u => now - st.db.dailyFans[u] < 14 * 86400e3);
    if (false) fans.forEach((u, i) => setTimeout(() => {   // o'yinchilarga shaxsiy xabar o'chirilgan (kanal va guruh yetarli)
      try { if (!require('./notify.js').allowed(u, 'arena')) return; } catch (e) {}
      const msg = { chat_id: Number(u), parse_mode: 'HTML', text: '🌙 <b>Bugun soat 20:00 da — Kunlik arena!</b>\n\n⏱ 3+2 · 30 daqiqa\n💰 Sovrin fondi: <b>' + DAILY.prize + ' 🪙</b>\n🥇 G‘olibga qo‘shimcha <b>7 kunlik 👑 Premium</b>\n\nOldindan ro‘yxatdan o‘ting 👇' };
      if (appLink) msg.reply_markup = { inline_keyboard: [[{ text: '⚔️ Arenaga yozilish', url: appLink + '?startapp=lbt_' + t.id }]] };
      tgCall('sendMessage', msg).catch(() => {});
    }, i * 120));
    push();
  }
  // 📅 KUNLIK JADVAL (Toshkent vaqti = UTC+5). Yangi turnir qo'shish uchun SCHED ga qator qo'shing.
  const SCHED_ANNOUNCE = 60;   // daqiqa: boshlanishidan oldin e'lon qilinadi
  const SCHED = [
    { id: 'sw14', h: 14, m: 0, kind: 'swiss', name: '🏁 Shveytsar turnir', tc: '2+1', rounds: 5, interval: 60, pos: 'std', prize: 0 },
    { id: 'mm1515', h: 15, m: 15, kind: 'swiss', name: '⚡ Mikro match · IDF 780', tc: '1+1', rounds: 4, interval: 10, pos: 'idf', prize: 0 },
    { id: 'a18', h: 18, m: 0, kind: 'arena', name: '🌱 Havaskorlar arenasi', tc: '5+3', dur: 55, pos: 'std', prize: 100 },
    { id: 'a19', h: 19, m: 0, kind: 'arena', name: '⚔️ Blits arena', tc: '3+2', dur: 55, pos: 'std', prize: 100 },
    { id: 'a20', h: 20, m: 0, kind: 'arena', name: '🎯 Bullet arena · IDF 780', tc: '2+2', dur: 55, pos: 'idf', prize: 100 },
    { id: 'a21', h: 21, m: 0, kind: 'arena', name: '🎯 Bullet arena · IDF 780', tc: '1+1', dur: 55, pos: 'idf', prize: 100 },
    { id: 'a22', h: 22, m: 0, kind: 'arena', name: '👑 Super Arena', tc: '0.75+0', dur: 115, pos: 'std', prize: 100 }
  ];
  function schedTick() {
    const st = require('./store'), now = Date.now(), tz = new Date(now + 5 * 3600e3), dk = tz.toISOString().slice(0, 10);
    const Y = tz.getUTCFullYear(), M = tz.getUTCMonth(), D = tz.getUTCDate();
    let S = st.db.sched;
    if (!S || S.d !== dk) { S = st.db.sched = { d: dk, made: {}, note: 0 }; st.save(); }
    for (const s of SCHED) {
      const startAt = Date.UTC(Y, M, D, s.h - 5, s.m, 0);
      if (now < startAt - SCHED_ANNOUNCE * 60000 || now >= startAt - 60000) continue;
      if (S.made[s.id]) continue;
      const base = { id: hex(3), name: s.name, tc: s.tc, creatorUid: 'sys', creatorName: 'ShashkaPRO', status: 'reg', created: now, players: new Map(), round: 0, rounds: 0, cur: [], curBye: null, nextAt: 0, pos: s.pos || 'std', prize: s.prize || 0, prizePaid: 0, places: 3, startAt: startAt, sched: true };
      const t = s.kind === 'arena'
        ? Object.assign(base, { type: 'arena', durationMin: s.dur, endAt: startAt + s.dur * 60000, gameNo: 0, ending: false, berserk: true })
        : Object.assign(base, { roundsWanted: s.rounds, interval: s.interval * 1000 });
      tournaments.set(t.id, t);
      S.made[s.id] = t.id; st.save();
      console.log("[jadval] e'lon qilindi:", s.name, s.tc, t.id);
      push();
    }
    const noteAt = Date.UTC(Y, M, D, 12, 30, 0);   // 17:30 Toshkent
    if (!S.note && now >= noteAt && now < noteAt + 30 * 60000) {
      S.note = 1; st.save();
      const appLink = (process.env.TG_APP_LINK || process.env.APP_LINK || "").replace(/\/$/, "");
      const fans = Object.keys(st.db.dailyFans || {}).filter(u => now - st.db.dailyFans[u] < 14 * 86400e3);
      const text = "📅 <b>Bugungi turnirlar</b>\n\n🏁 14:00 · Shveytsar · 2+1\n⚡ 15:15 · Mikro match IDF 780 · 1+1\n🌱 18:00 · Havaskorlar · 5+3\n⚔️ 19:00 · Blits · 3+2\n🎯 20:00 · Bullet IDF 780 · 2+2\n🎯 21:00 · Bullet IDF 780 · 1+1\n👑 22:00 · Super Arena · 45 soniya\n\n💰 Har arenada 100 🪙 sovrin fondi";
      if (false) fans.forEach((u, i) => setTimeout(() => {   // o'yinchilarga shaxsiy xabar o'chirilgan
        try { if (!require("./notify.js").allowed(u, "arena")) return; } catch (e) {}
        const msg = { chat_id: Number(u), parse_mode: "HTML", text: text };
        if (appLink) msg.reply_markup = { inline_keyboard: [[{ text: "⚔️ Ochish", url: appLink }]] };
        tgCall("sendMessage", msg).catch(() => {});
      }, i * 120));
    }
  }
  // 📅 kunlik jadval o'chirilgan (admin so'rovi): turnirlar endi faqat qo'lda yoki 🔁 doimiy andozadan yaratiladi
  // setInterval(() => { try { schedTick(); } catch (e) { console.log("[jadval] xato:", e.message); } }, 30000).unref();
  setInterval(remindTick, 5000).unref();
  setInterval(arenaTick, 800).unref();   // juftlash tekshiruvi tez-tez

  // xo'jayin navbati va soatlari xonalarda o'zgaradi, shuning uchun ishlayotgan simullarni tez-tez yangilaymiz
  setInterval(smTick,2000).unref();
  setInterval(()=>{if(smReady&&[...simuls.values()].some(x=>x.master&&x.status==='running'))saveSimuls();},2000).unref();
  smStore.onShutdown(()=>saveSimuls());
  setInterval(() => { if ([...simuls.values()].some(x => x.status === 'running')) push(); }, 2000).unref();
  setInterval(() => {
    const now = Date.now();
    let ch = false;
    for (const [id, sm] of simuls) {
      if(sm.test&&sm.status==='finished'&&now-sm.finishedAt>24*3600000){simuls.delete(id);ch=true;continue;}
      if (!sm.master && ((sm.status === 'finished' && now - sm.finishedAt > KEEP_FINISHED) || (sm.status === 'reg' && now - sm.created > REG_TTL))) { simuls.delete(id); ch = true; }
    }
    if (ch) push();
  }, 10000).unref();

  // 🤖 ShashkaBot: lobbida doim onlayn turadi (soxta ulanish, unga hech narsa yuborilmaydi)
  const botWs = { readyState: 1, isAlive: true, send() {}, ping() {}, pong() {}, terminate() {}, close() {}, on() {} };
  global.__botRename = function (uid, name) { const b = BOTS.find(x => x.uid === uid); if (!b) return; b.name = name; const c = clients.get('ai_' + uid); if (c) { c.name = name; if (c.lb) c.lb.name = name; } };
  const _applyBN = () => { try { const bn = require('./store').db.botNames || {}; for (const k in bn) global.__botRename(k, bn[k]); } catch (e) {} };
  _applyBN(); setTimeout(_applyBN, 5000); setTimeout(_applyBN, 20000);
  for (const b of BOTS) {
    if (b.soon && b.uid !== 'bot_kingkong') continue;   // King Kong: faqat admin arenasi uchun mijoz yaratiladi (zalda yashirin)
    clients.set('ai_' + b.uid, { id: 'ai_' + b.uid, name: b.name, elo: 0, ws: botWs, isBot: true, hidden: true, lb: { uid: b.uid, name: b.name, tg: false, inRoom: false } });
  }

  const pushUid = (uid, msg) => { const cs = connsOf(String(uid)).filter(c => !c.lb.inRoom); cs.forEach(c => send(c.ws, msg)); return cs.length; };   // 📲 ilova ichidagi xabar (masalan: guruh kartasidagi o'yinga do'st qo'shildi)
  // Admin-created free pilot. Set PAIR_TOURNAMENTS=0 to disable.
  pairSvc = process.env.PAIR_TOURNAMENTS!=='0' ? require('./pairtour').createService({store:require('./store'),rooms:roomsApi,notify:toast,go:(uid,m)=>sendUid(uid,{type:'lbGo',reason:'tournament',...m}),changed:push,opening:pickOpening,idle:forfeitIdle,
    ugRooms:require('./pairug').create({onFinish:room=>pairSvc&&pairSvc.onFinish(room)}),soon:t=>{ if(t.rec)try{cal.notify(pairSvc.brief(t.id,true),'15');}catch(e){} },
    hour:t=>{ const tp=require('./tposter.js'); tp.tournamentGroups().then(g=>{const p=pairSvc.promo(t.id);return tp.announceTo(p,[...g]).then(()=>p.saved());}).catch(e=>console.log('[juftlik] e’lon xato',e.message)); },
    eligible:uid=>!guests.isGuest(uid)&&!/^bot(_|$)/.test(uid)&&Object.hasOwn(require('./store').users(),uid)&&!economy.isHidden(uid)&&!require('./mod.js').playText(uid),
    blocked:(a,b)=>(require('./store').users()[a]?.blocked||[]).includes(b),
    available:uid=>!require('./mod.js').playText(uid)&&!queue.has(uid)&&!tblOf(uid)&&!_liveRoomOf(uid)&&![...roomsApi.rooms.values()].some(r=>!r.finished&&[String(r.white?.uid),String(r.black?.uid)].includes(uid))&&![...tournaments.values()].some(t=>['reg','running'].includes(t.status)&&t.players.has(uid)),
    online:uid=>connsOf(uid).some(c=>c.ws.readyState===1),
    dm:(uid,text,tid)=>{ if(!/^\d+$/.test(uid)||connsOf(uid).length)return; try{if(!require('./notify.js').allowed(uid,'arena'))return;}catch(e){} const link=(process.env.TG_APP_LINK||process.env.APP_LINK||'').replace(/\/$/,''); tgCall('sendMessage',{chat_id:Number(uid),text,...(link?{reply_markup:{inline_keyboard:[[{text:'▶ Turnirga kirish',url:link+'?startapp=pt_'+tid}]]}}:{})}).catch(()=>{}); },
    pay:(uid,n,why)=>economy.add(uid,n,why),charge:(uid,n)=>economy.spend(uid,n,'pair_prize'),refund:(uid,n)=>economy.refund(uid,n,'refund_pair'),
    censor:(uid,text)=>{ const md=require('./mod.js'); if(md.isMuted(uid))return {error:md.muteText(uid)||'Chatga yozish vaqtincha yopiq'}; try{return {text:md.censor(text)||text};}catch(e){return {text};} },
    cancelled:t=>{ if(t.annGrp&&Object.keys(t.annGrp).length)require('./tposter.js').cancelAnn({annGrp:t.annGrp}).catch(()=>{}); },
    announce:t=>{ try{require('./pchat.js').announce('pt:'+t.id,'👥 '+t.name+' (juftliklar) boshlandi! Kuzatib boring',(process.env.TG_APP_LINK||'https://t.me/DraughtsPRObot/play')+'?startapp=pt_'+t.id);}catch(e){} }
  }):null;
  if(pairSvc)setInterval(()=>{try{pairSvc.tick();}catch(e){console.error('[pair]',e.message);}},1000).unref();
  return { handle, onClose, onRoomFinished, tournaments, arenaTick, pushUid, tourBusy, ugAvailable, ugWhy, intlWhy, intlTargets, quickBlocked, refreshUg: push, players: playersList };   // players — mgplay.js (mini o'yinlar: onlayn ro'yxat)
}

module.exports = { createLobby };
