'use strict';
// Permanent common draughts archive. PostgreSQL is authoritative when configured.
// Disk files are the fallback on a persistent volume and a retry journal for DB writes.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const rules = require('./vrules')._t;
const PAGE = 30;
// PostgreSQL jsonb rejects NUL and unpaired UTF-16 surrogate escapes.
// Keep the on-disk retry journal intact and normalize only the DB payload.
function archiveJson(rows) {
  return JSON.stringify(rows, (_, v) => typeof v === 'string'
    ? v.replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]|\u0000/g, '')
    : v);
}
function highlight(g) {
  if (g && (g.kind === 'ug' || g.kind === 'i100')) return null;
  try {
    let st = { b: rules.startOf({ opening: g.o ? { board: g.o } : null }), dead: [], forced: null, turn: g.f === 'black' ? 'black' : 'white' };
    let men = 0, kings = 0, start = 0, best = null;
    const seen = new Set();
    for (let i = 0; i < g.m.length; i++) {
      const a = g.m[i];
      const m = { from: { r: a[0], c: a[1] }, to: { r: a[2], c: a[3] }, captures: (a[4] || []).map(c => ({ r: c[0], c: c[1] })) };
      const side = st.turn, next = rules.step(st, side, m, null);
      if (next.error) return null;
      for (const c of m.captures) {
        const key = c.r * 8 + c.c, p = st.b[c.r][c.c];
        if (seen.has(key)) return null;
        seen.add(key);
        if (p === 3 || p === 4) kings++;
        else if (p === 1 || p === 2) men++;
        else return null;
      }
      if (!next.keep) {
        const total = men + kings;
        if (total >= 5 || (men >= 3 && kings >= 1)) {
          const h = { men, kings, total, side, start, end: i };
          if (!best || total > best.total || (total === best.total && kings > best.kings)) best = h;
        }
        men = 0; kings = 0; start = i + 1; seen.clear();
      }
      st = next.st;
    }
    return best;
  } catch (_) { return null; }
}
// Ugolki history is replayed by the same rule engine used in live rooms.
function ugTrace(moves) {
  const U=require('./ugcore'), st=U.start(); let best=null;
  if(!Array.isArray(moves)||!moves.length||moves.length>160)return null;
  for(let i=0;i<moves.length;i++){
    const p=moves[i];if(!Array.isArray(p)||p.length<2||p.length>64||!p.every(x=>Number.isInteger(x)&&x>=0&&x<64))return null;
    const side=st.turn, from=p[0],to=p[p.length-1];
    if(!U.play(st,from,to)||String(st.last)!==String(p))return null;
    const jumps=p.length-1, progress=(side===U.W?1:-1)*((to>>3)+(to&7)-(from>>3)-(from&7));
    if(jumps>=4&&progress>=4&&(!best||jumps>best.jumps))best={jumps,progress,ply:i+1,side:side===U.W?'white':'black'};
  }
  return {preview:st.b.join(''),highlight:best,st};
}
// 100 katak: m = [[yo'l (1..50)], [urilganlar]] — qoidalar bo'yicha qayta yurib tekshiriladi
function i100Trace(moves) {
  if (!Array.isArray(moves) || !moves.length || moves.length > 600) return null;
  try { const R = require('./intl100'); let s = R.create(); for (const x of moves) { s = R.play(s, x[0]); if (String(s.last.captures) !== String(x[1] || [])) return null; } return { preview: s.board.slice(1).join('') }; } catch (e) { return null; }
}
function typeMatch(g,scope){
  const ug=g.kind==='ug',i100=g.kind==='i100';
  if(scope==='i100')return i100;if(i100)return scope==='mine-games';
  return scope==='bots'?!ug&&botGame(g):scope==='ug'||scope==='ug-beautiful'?ug:scope==='mine-games'||scope==='beautiful-games'?true:!ug;
}
const botGame = g => /^bot_/.test(String(g.wu)) && /^bot_/.test(String(g.bu));   // «Botlar o‘yinlari»
function isMine(scope){return scope==='mine'||scope==='mine-games';}
function isBeautiful(scope){return scope==='beautiful'||scope==='beautiful-games'||scope==='ug-beautiful';}
function entryOf(g) {
  if (!g || !g.id || !Number.isSafeInteger(g.at) || g.at <= 0 || !Array.isArray(g.m) || !g.m.length || !g.wu || !g.bu) return null;
  const key = crypto.createHash('sha256').update(JSON.stringify([String(g.id), g.at, String(g.wu), String(g.bu)])).digest('hex');
  const game = { id: String(g.id), at: g.at, w: String(g.w || ''), b: String(g.b || ''), wu: String(g.wu), bu: String(g.bu), we: g.we, be: g.be, win: g.win, why: g.why, tc: g.tc, o: g.o, f: g.f, m: g.m, highlight: highlight(g) };
  if(g.kind==='ug'){const t=ugTrace(g.m);if(!t||(g.preview&&g.preview!==t.preview))return null;game.kind='ug';game.preview=t.preview;game.ugHighlight=t.highlight;}
  if(g.kind==='i100'){const t=i100Trace(g.m);if(!t)return null;game.kind='i100';game.preview=t.preview;}
  return { key, game };
}
function cursorOf(e) { return String(e.game.at) + ':' + e.key; }
function cursorRead(v) {
  const m = /^(\d{1,16}):([a-f0-9]{64})$/.exec(String(v || ''));
  return m && Number.isSafeInteger(+m[1]) ? { at: +m[1], key: m[2] } : null;
}
function compare(a, b) { return b.game.at - a.game.at || (a.key < b.key ? 1 : a.key > b.key ? -1 : 0); }
function pageOf(entries, scope, uid, before) {
  const c = cursorRead(before);
  const ids = new Set([uid].flat());
  const list = entries.filter(e => (!c || e.game.at < c.at || (e.game.at === c.at && e.key < c.key)) &&
    typeMatch(e.game,scope) && (!isMine(scope) || ids.has(e.game.wu) || ids.has(e.game.bu)) && (!isBeautiful(scope) || !!(e.game.highlight||e.game.ugHighlight))).sort(compare).slice(0, PAGE + 1);
  return response(list, scope);
}
function response(entries, scope) {
  const more = entries.length > PAGE, page = entries.slice(0, PAGE);
  return { list: page.map(e => {
    const { wu, bu, ...g } = e.game;
    return Object.assign({ key: e.key },scope === 'mine' ? e.game : g);
  }), next: more ? cursorOf(page[page.length - 1]) : null, scope };
}
function createArchive(store, dir, options = {}) {
  const db = typeof store.archiveQuery === 'function' ? store.archiveQuery : null;
  const pending = new Map();
  let loaded = false, seeded = false, migrated = false, running = null, schema = false;
  const log = e => { if (options.log !== false) console.error('[gamearchive]', e.message || e); };
  const filename = key => path.join(dir, key + '.json');
  function diskEntries() {
    let names;
    try { names = fs.readdirSync(dir); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
    const out = [];
    for (const name of names) {
      if (!/^[a-f0-9]{64}\.json$/.test(name)) continue;
      try {
        const e = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
        if (e && e.key === name.slice(0, -5) && e.game && Array.isArray(e.game.m)) out.push(e);
      } catch (e) { log(e); }
    }
    return out;
  }
  function stage(g) {
    const e = entryOf(g); if (!e) return false;
    if (db && !pending.has(e.key)) pending.set(e.key, e);
    try {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      const file = filename(e.key);
      if (!fs.existsSync(file)) {
        fs.writeFileSync(file + '.tmp', JSON.stringify(e), { mode: 0o600 });
        fs.renameSync(file + '.tmp', file);
      }
    } catch (err) { if (!db) throw err; log(err); return false; }
    return true;
  }
  function legacy() {
    const seen = new Set();
    for (const u of Object.values(store.users())) for (const g of (u && Array.isArray(u.arch) ? u.arch : [])) {
      if (!g || !Array.isArray(g.m) || !g.m.length) continue;
      const k = JSON.stringify([g.id, g.at, g.wu, g.bu]);
      if (!seen.has(k)) { seen.add(k); stage(g); }
    }
  }
  function seedLocal() {
    if (migrated || !store.isReady()) return;
    const marker = path.join(dir, '.legacy-v1');
    if (!fs.existsSync(marker)) {
      legacy();
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      fs.writeFileSync(marker, '1', { mode: 0o600 });
    }
    migrated = true;
  }
  async function syncInner() {
    if (!loaded) {
      for (const e of diskEntries()) if (!pending.has(e.key)) pending.set(e.key, e);
      loaded = true;
    }
    if (!schema) {
      await db('CREATE TABLE IF NOT EXISTS game_archive (game_key text PRIMARY KEY, at bigint NOT NULL, wu text NOT NULL, bu text NOT NULL, beautiful boolean NOT NULL, game jsonb NOT NULL)');
      await db('CREATE INDEX IF NOT EXISTS game_archive_recent ON game_archive (at DESC, game_key DESC)');
      await db("CREATE INDEX IF NOT EXISTS game_archive_room_lookup ON game_archive ((game->>'id'),wu,bu)");
      await db('CREATE INDEX IF NOT EXISTS game_archive_wu ON game_archive (wu, at DESC, game_key DESC)');
      await db('CREATE INDEX IF NOT EXISTS game_archive_bu ON game_archive (bu, at DESC, game_key DESC)');
      await db('CREATE INDEX IF NOT EXISTS game_archive_beautiful ON game_archive (at DESC, game_key DESC) WHERE beautiful');
      await db('CREATE TABLE IF NOT EXISTS game_archive_meta (k text PRIMARY KEY)');
      schema = true;
    }
    if (!seeded && store.isReady()) {
      const r = await db("SELECT k FROM game_archive_meta WHERE k = 'legacy-v1'");
      if (r.rows.length) migrated = true;
      else legacy();
      seeded = true;
    }
    while (pending.size) {
      const batch = Array.from(pending.values()).slice(0, 100);
      const rows = batch.map(e => ({ game_key: e.key, at: e.game.at, wu: e.game.wu, bu: e.game.bu, beautiful: !!(e.game.highlight||e.game.ugHighlight), game: e.game }));
      await db('INSERT INTO game_archive (game_key, at, wu, bu, beautiful, game) SELECT game_key, at, wu, bu, beautiful, game FROM jsonb_to_recordset($1::jsonb) AS x(game_key text, at bigint, wu text, bu text, beautiful boolean, game jsonb) ON CONFLICT (game_key) DO NOTHING', [archiveJson(rows)]);
      for (const e of batch) {
        pending.delete(e.key);
        try { fs.unlinkSync(filename(e.key)); } catch (err) { if (err.code !== 'ENOENT') log(err); }
      }
    }
    if (seeded && !migrated) {
      await db("INSERT INTO game_archive_meta(k) VALUES ('legacy-v1') ON CONFLICT DO NOTHING");
      migrated = true;
    }
  }
  function sync() {
    if (!db) return Promise.resolve().then(seedLocal);
    if (!running) running = syncInner().finally(() => { running = null; });
    return running;
  }
  function kick() { sync().catch(log); }
  if (options.background !== false) {
    const a = setTimeout(kick, 1000), b = setInterval(kick, 15000);
    if (a.unref) a.unref(); if (b.unref) b.unref();
  }
  function record(g) {
    if (!db) { try { seedLocal(); } catch (e) { log(e); } }
    const ok = stage(g);
    if (db) kick();
    return ok;
  }
  // A failed database write/migration must not hide already saved games.
  function readDisk(key) {
    try { const e=JSON.parse(fs.readFileSync(filename(key),'utf8'));return e.key===key&&e.game&&Array.isArray(e.game.m)?e.game:null; }
    catch(e){if(e.code!=='ENOENT')log(e);return null;}
  }
  function cachedGames(scope,uid) {
    const found=new Map();
    const add=e=>{if(e&&!found.has(e.key))found.set(e.key,e);};
    try { for(const e of diskEntries())add(e); } catch(e){log(e);}
    // Only the recent per-player cache is used if the authoritative store is unavailable.
    const users=store.users();
    const pool=isMine(scope)?[uid].flat().map(id=>users[id]):Object.values(users);
    for(const u of pool)for(const g of (u&&Array.isArray(u.arch)?u.arch:[])) {
      const e=entryOf(g);if(e)add(e);
    }
    return [...found.values()];
  }
  async function list(scope, uid, before) {
    scope = ['all', 'bots', 'beautiful', 'mine','ug','i100','mine-games','beautiful-games','ug-beautiful'].includes(scope) ? scope : 'mine';
    uid = [uid].flat().map(String);
    if (before && !cursorRead(before)) throw new Error('Invalid archive cursor');
    let syncError=false;
    try { await sync(); } catch(e){syncError=true;log(e);}
    if (!db) {
      if(!syncError) {try{return pageOf(diskEntries(),scope,uid,before);}catch(e){log(e);}}
      return {...pageOf(cachedGames(scope,uid),scope,uid,before),partial:true};
    }
    const c = cursorRead(before);
    try {
      const r = await db("SELECT game_key, game FROM game_archive WHERE ($1 NOT IN ('mine','mine-games') OR wu = ANY($2::text[]) OR bu = ANY($2::text[])) AND ($1 NOT IN ('beautiful','beautiful-games','ug-beautiful') OR beautiful) AND ($1 <> 'bots' OR (LEFT(wu, 4) = 'bot_' AND LEFT(bu, 4) = 'bot_')) AND ($1 IN ('mine-games','beautiful-games') OR CASE WHEN $1 = 'ug-beautiful' THEN game->>'kind' = 'ug' WHEN $1 IN ('ug','i100') THEN game->>'kind' = $1 ELSE COALESCE(game->>'kind','sh') NOT IN ('ug','i100') END) AND ($3::bigint IS NULL OR (at, game_key) < ($3::bigint, $4::text)) ORDER BY at DESC, game_key DESC LIMIT 31", [scope, uid, c ? c.at : null, c ? c.key : '']);
      const rows=r.rows.map(e=>({key:e.game_key,game:e.game}));
      if(!syncError)return response(rows,scope);
      const combined=new Map(cachedGames(scope,uid).map(e=>[e.key,e]));
      for(const e of rows)combined.set(e.key,e);
      return {...pageOf([...combined.values()],scope,uid,before),partial:true};
    } catch(e) {
      log(e);
      return {...pageOf(cachedGames(scope,uid),scope,uid,before),partial:true};
    }
  }
  // jami va bugungi (Toshkent) partiyalar soni: sh — shashka 64, bots — bot bilan bot, ug — ugolki, i100 — 100 katak. 5 daqiqalik kesh
  let cnt=null,cntAt=0,cntRun=null;
  function counts(now=Date.now()){
    if(cnt&&now-cntAt<3e5)return Promise.resolve(cnt);
    if(!cntRun)cntRun=(async()=>{
      const t0=Math.floor((now+18e6)/864e5)*864e5-18e6,o={sh:[0,0],bots:[0,0],ug:[0,0],i100:[0,0]};
      if(db){const r=await db("SELECT CASE WHEN game->>'kind' IN ('ug','i100') THEN game->>'kind' WHEN LEFT(wu,4)='bot_' AND LEFT(bu,4)='bot_' THEN 'bots' ELSE 'sh' END k, count(*)::int n, (count(*) FILTER (WHERE at >= $1))::int d FROM game_archive GROUP BY 1",[t0]);r.rows.forEach(x=>{if(o[x.k])o[x.k]=[x.n,x.d];});}
      else{seedLocal();for(const e of diskEntries()){const g=e.game,k=o[g.kind]?g.kind:botGame(g)?'bots':'sh';o[k][0]++;if(g.at>=t0)o[k][1]++;}}
      cnt=o;cntAt=now;return o;
    })().finally(()=>{cntRun=null;});
    return cntRun;
  }
  async function findRoom(id,wu,bu){
    id=String(id);wu=String(wu);bu=String(bu);
    if(!/^[A-Za-z0-9_-]{3,80}$/.test(id))return null;
    const matches=new Map(),add=e=>{if(e&&e.game.id===id&&e.game.wu===wu&&e.game.bu===bu)matches.set(e.key,e.game);};
    let failed=false;if(db){try{await sync();const r=await db("SELECT game_key,game FROM game_archive WHERE game->>'id'=$1 AND wu=$2 AND bu=$3 LIMIT 2",[id,wu,bu]);r.rows.forEach(x=>add({key:x.game_key,game:x.game}));}catch(e){failed=true;log(e);}}
    if(matches.size===1)return [...matches.values()][0];if(matches.size>1)return null;
    for(const e of cachedGames('all',''))add(e);
    if(!matches.size&&failed)throw Error('Archive temporarily unavailable');return matches.size===1?[...matches.values()][0]:null;
  }
  async function find(key) {
    key=String(key);
    if (!/^[a-f0-9]{64}$/.test(key)) return null;
    // The retry journal is durable even before PostgreSQL commits the row.
    const local=readDisk(key);
    if(local)return local;
    let failed=false;
    try{await sync();}catch(e){failed=true;log(e);}
    if(db)try{
      const r=await db('SELECT game FROM game_archive WHERE game_key = $1',[key]);
      if(r.rows[0]?.game)return r.rows[0].game;
    }catch(e){failed=true;log(e);}
    const retry=readDisk(key);if(retry)return retry;
    // Recover old links from the player's saved recent games, matching the exact original key.
    for(const u of Object.values(store.users()))for(const g of (u&&Array.isArray(u.arch)?u.arch:[])){
      if(!g||!g.id||!Number.isSafeInteger(g.at)||!g.wu||!g.bu||!Array.isArray(g.m)||!g.m.length)continue;
      const k=crypto.createHash('sha256').update(JSON.stringify([String(g.id),g.at,String(g.wu),String(g.bu)])).digest('hex');
      if(k===key){const e=entryOf(g);if(e){try{if(stage(g)&&db)kick();}catch(err){log(err);}return e.game;}}
    }
    if(failed)throw Error('Archive temporarily unavailable');
    return null;
  }
  return { record, list, counts, find, findRoom, sync, isMigrated: () => migrated };
}
let instance;
function get() {
  if (!instance) {
    const dir = process.env.ARCHIVE_DIR || path.join(path.dirname(process.env.DB_FILE || path.join(__dirname, 'data', 'players.json')), 'gamearchive');
    instance = createArchive(require('./store'), dir);
  }
  return instance;
}
module.exports = { createArchive, highlight, entryOf, pageOf, ugTrace, record: g => get().record(g), list: (...a) => get().list(...a), counts: () => get().counts(), i100Trace, find: key => get().find(key), findRoom:(...a)=>get().findRoom(...a), isMigrated: () => get().isMigrated() };
