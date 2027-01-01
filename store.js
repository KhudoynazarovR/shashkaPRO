'use strict';
const fs = require('fs');
const path = require('path');
const dbSerialize = require('./dbserialize');

const FILE = process.env.DB_FILE || path.join(__dirname, 'data', 'players.json');
let db = { users: {} };
try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
if (!db.users) db.users = {};
if (!Array.isArray(db.groups)) db.groups = [];

const URL_ = process.env.DATABASE_URL;
let pool = null, ready = false, timer = null;
let masterQueue=Promise.resolve(true),masterDirty=null,masterLast='',masterClosing=false;
const shutdownHooks=[];

// Rasmlar (data:image...) alohida "blob:<hash>" qatorlarida bir marta saqlanadi,
// asosiy "players" qatori kichik bo'ladi. Bazaga ko'pi bilan har 10 soniyada yoziladi.
const crypto = require('crypto');
const BLOB = '@@blob:';
const hashOf = new Map(); // string -> hash
let lastMain = '', writing = false, lastVac = 0, writes = 0;
// Postgres json turi yolg'iz surrogat (yarim emoji — masalan ism .slice() bilan kesilganda) va \u0000 ni qabul qilmaydi:
// bitta shunday belgi butun yozuvni to'xtatardi ("invalid input syntax for type json"). Yozishdan oldin tozalaymiz.
const BAD = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]|\u0000/g;
function clean(s) { return BAD.test(s) ? (BAD.lastIndex = 0, s.replace(BAD, '')) : (BAD.lastIndex = 0, s); }
function rep(k, v) { return typeof v === 'string' ? clean(v) : v; }
function packJson(blobs) {
  return JSON.stringify(db, (k, v) => {
    if (typeof v === 'string') v = clean(v);
    if (typeof v === 'string' && v.length > 1500 && v.startsWith('data:')) {
      let h = hashOf.get(v);
      if (!h) { h = crypto.createHash('sha1').update(v).digest('hex'); hashOf.set(v, h); }
      blobs.set(h, v);
      return BLOB + h;
    }
    return v;
  });
}
function unpack(v, blobs) {
  if (typeof v === 'string') return v.startsWith(BLOB) ? (blobs.get(v.slice(BLOB.length)) || '') : v;
  if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) v[i] = unpack(v[i], blobs); return v; }
  if (v && typeof v === 'object') { for (const k of Object.keys(v)) v[k] = unpack(v[k], blobs); return v; }
  return v;
}
const savedBlobs = new Set();
// ---- admin ogohlantirish (Telegram), soatiga ko'pi bilan bir marta har turi uchun
const ADMINS = (process.env.ADMIN_IDS || '').split(',').map(x => x.trim()).filter(Boolean);
const alertAt = {};
function tg(method, body, isForm) {
  if (!process.env.BOT_TOKEN) return Promise.resolve(null);
  return fetch('https://api.telegram.org/bot' + process.env.BOT_TOKEN + '/' + method, isForm ? { method: 'POST', body } :
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()).catch(e => ({ ok: false, description: e.message }));
}
function alertAdmin(kind, text) {
  if (Date.now() - (alertAt[kind] || 0) < 3600e3) return;
  alertAt[kind] = Date.now();
  for (const id of ADMINS) tg('sendMessage', { chat_id: id, text: '⚠️ ShashkaPRO baza: ' + text });
}

let loadedUsers = 0, lastBk = 0, failN = 0;
// ---- 🧩 bo'lak-bo'lak saqlash (v2): butun baza bitta katta qator emas —
// har bir bo'lim "s:<kalit>" qatorida, o'yinchilar UB ta "u:<n>" qatorida; faqat o'zgargan qator yoziladi (sha1 bilan solishtiriladi).
// "meta" qatori: qaysi bo'limlar bor va nechta o'yinchi/masala. Eski "players" qatori tegilmaydi (7 kun zaxira, keyin o'chiriladi).
const UB = 16;
const bucketOf = id => { let h = 0; const s = String(id); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h % UB; };
const lastHash = new Map();   // qator -> oxirgi yozilgan sha1
let v2 = false, v2Since = 0;
let persistedSections = new Set(), lastFullAt = 0;
let campaignSafe=false,campaignFinalDurable=false;
const CHECKPOINT_SECTIONS = new Set(['rSave','tSave','calRem','calSign']);
function packVal(val, blobs) {
  return JSON.stringify(val, (k, v) => {
    if (typeof v === 'string') v = clean(v);
    if (typeof v === 'string' && v.length > 1500 && v.startsWith('data:')) {
      let h = hashOf.get(v);
      if (!h) { h = crypto.createHash('sha1').update(v).digest('hex'); hashOf.set(v, h); }
      blobs.set(h, v);
      return BLOB + h;
    }
    return v;
  });
}
// vaqtinchalik ulanish uzilishlarida (Render DB qayta ulanish) 2 marta qayta urinish
const TRANSIENT = /terminated|ECONNRESET|ECONNREFUSED|timeout|encountered/i;
async function q(text, params) {
  for (let i = 0; ; i++) {
    try { return await pool.query(text, params); }
    catch (e) { if (i >= 2 || !TRANSIENT.test(String(e.message))) throw e; await new Promise(r => setTimeout(r, 1500 * (i + 1))); }
  }
}
async function putRow(k, str, h = crypto.createHash('sha1').update(str).digest('hex')) {
  if (lastHash.get(k) === h) return false;
  await q("insert into kv(k, v) values($1, $2) on conflict (k) do update set v = excluded.v", [k, str]);
  lastHash.set(k, h); return true;
}
// Only the two audited string checkpoints may skip unrelated rows.
// Full saves, new sections, daily backups and periodic reconciliation
// still use the original complete database snapshot.
function canSaveSections(sections, force, now=Date.now()) {
  return !force && v2 && Array.isArray(sections) && sections.length > 0 &&
    now-lastFullAt < 60000 && now-lastBk <= 24*3600e3 &&
    sections.every(k=>CHECKPOINT_SECTIONS.has(k)&&persistedSections.has(k)&&typeof db[k]==='string');
}
async function writeDb(force, sections) {
  if (!pool || !ready) return;
  if (writing) { setTimeout(writeDb, 3000); return; }
  const nUsers = Object.keys(db.users).length;
  if (!force && loadedUsers > 20 && nUsers < loadedUsers * 0.8) {
    console.log('DB: yozish to‘xtatildi — foydalanuvchilar keskin kamaydi', nUsers, '/', loadedUsers);
    alertAdmin('guard', 'foydalanuvchilar soni ' + loadedUsers + ' dan ' + nUsers + ' ga tushib ketdi — bazaga yozish to‘xtatildi (eski ma’lumot himoyalandi).');
    return;
  }
  writing = true;
  let success = false;
  try {
    if (force) { lastHash.clear(); dbSerialize.resetInc(); }
    let campaign=null; try{campaign=require('./campaign-live');}catch(e){}   // testlar require'siz ishlatadi
    if(campaign&&campaign.isLive()&&campaignSafe&&!campaignFinalDurable&&!db.campaignDec26Final&&Date.now()>=require('./campaign-settlement').end)campaign.prepare(db,Date.now());
    const settling=!!campaign&&campaign.isLive()&&campaignSafe&&!campaignFinalDurable&&!!db.campaignDec26Final;
    const partial = !settling&&canSaveSections(sections, force), startedAt = Date.now();
    const source = partial ? Object.assign({users:{}},Object.fromEntries(sections.map(k=>[k,db[k]]))) : db;
    const packed = await (partial ? dbSerialize.run.bind(null, 'rows') : dbSerialize.runInc)(source, {ub: UB, hashes: [...lastHash], blobs: [...savedBlobs]});
    if (partial) {
      // The user buckets in the small input are placeholders, never writes.
      // Metadata remains unchanged because these keys already exist in it.
      const allowed = new Set(sections.map(k=>'s:'+k));
      packed.rows = packed.rows.filter(([k])=>allowed.has(k));
    }
    const {keys, rows, blobs} = packed;
    for (const [h, value] of blobs) {
      if (savedBlobs.has(h)) continue;
      await q("insert into kv(k, v) values($1, $2) on conflict (k) do nothing", ['blob:' + h, value]);
      savedBlobs.add(h);
    }
    let n = 0;
    if(settling){
      if(!v2Since)v2Since=Date.now();
      const meta=JSON.stringify({v:2,since:v2Since,keys,ub:UB,users:packed.nUsers,puzzles:packed.puzzles});
      const client=await pool.connect();
      try{await campaign.atomicRows(client,rows,meta,db.campaignDec26Final);}
      finally{client.release();}
      for(const [k,str,h] of rows)lastHash.set(k,h);
      lastHash.set('meta',crypto.createHash('sha1').update(meta).digest('hex'));
      n=rows.length;campaignFinalDurable=true;persistedSections=new Set(keys);v2=true;writes++;
      if(packed.nUsers>loadedUsers)loadedUsers=packed.nUsers;
    }else{
      for (const [k, str, h] of rows) if (await putRow(k, str, h)) n++;
      if (!partial && (n || !v2 || keys.length !== persistedSections.size || keys.some(k=>!persistedSections.has(k)))) {
        if (!v2Since) v2Since = Date.now();
        await putRow('meta', JSON.stringify({ v: 2, since: v2Since, keys, ub: UB, users: packed.nUsers, puzzles: packed.puzzles }));
        persistedSections = new Set(keys);
        v2 = true; writes++;
        if (packed.nUsers > loadedUsers) loadedUsers = packed.nUsers;
      }
    }
    // kunlik zaxira nusxa bazaning o'zida (oxirgi 7 kun, to'liq)
    if (Date.now() - lastBk > 24 * 3600e3) {
      lastBk = Date.now();
      const day = new Date().toISOString().slice(0, 10), bl = new Map();
      await q("insert into kv(k, v) values($1, $2) on conflict (k) do update set v = excluded.v", ['backup:' + day, packVal(db, bl)]);
      await q("delete from kv where k like 'backup:%' and k not in (select k from kv where k like 'backup:%' order by k desc limit 7)");
      // eski bitta-qator "players" — yangi tuzilish 7 kun ishlagach o'chiriladi
      if (v2Since && Date.now() - v2Since > 7 * 24 * 3600e3) await q("delete from kv where k = 'players'");
      await q('vacuum kv');
    }
    if (failN) { failN = 0; alertAdmin('ok', '✅ bazaga yozish yana ishlayapti.'); }
    if (!partial) lastFullAt = Date.now();
    else console.log('[db-perf] checkpoint '+sections.join(',')+' rows '+n+' total '+(Date.now()-startedAt)+' ms');
    success = true;
  } catch (e) {
    dbSerialize.resetInc();   // keyingi saqlash hammasini boshidan tekshiradi
    console.log('DB yozish xatosi:', e.message);
    failN++;
    alertAdmin('write', 'bazaga yozib bo‘lmadi: ' + e.message + '\nRender → shashkapro_db ni tekshiring! O‘zgarishlar saqlanmayapti.');
  }
  writing = false;
  return success;
}

// ---- to'liq zaxira Telegramga (rasmlar bilan, .json.gz)
async function tgBackup(chatId) {
  const to = chatId ? [String(chatId)] : ADMINS;
  if (!to.length || !process.env.BOT_TOKEN) return false;
  const zlib = require('zlib');
  const gz = await require('util').promisify(zlib.gzip)(Buffer.from(await dbSerialize.run('snapshot', db, {co:1})));
  const day = new Date().toISOString().slice(0, 16).replace('T', '_').replace(':', '-');
  let ok = false;
  for (const id of to) {
    const fd = new FormData();
    fd.append('chat_id', id);
    fd.append('caption', '💾 ShashkaPRO zaxira · ' + Object.keys(db.users).length + ' foydalanuvchi · ' + (db.puzzles || []).length + ' masala\nTiklash: shu faylni botga «/restore» izohi bilan yuboring.');
    fd.append('document', new Blob([gz]), 'shashkapro_' + day + '.json.gz');
    const r = await tg('sendDocument', fd, true);
    if (r && r.ok) ok = true; else console.log('Zaxira yuborilmadi:', r && r.description);
  }
  if (ok && !chatId) { db.tgBkAt = Date.now(); save(); }
  return ok;
}

// ---- zaxiradan tiklash (bot orqali admin yuboradi). Tiklangach server qayta ishga tushadi.
async function restore(obj) {
  if (!obj || typeof obj !== 'object' || !obj.users || typeof obj.users !== 'object') throw new Error('fayl noto‘g‘ri');
  if (pool && ready) {
    await pool.query("insert into kv(k, v) values('backup:pre-restore', $1) on conflict (k) do update set v = excluded.v", [packVal(db, new Map())]);
  }
  for (const k of Object.keys(db)) if (k !== 'users') delete db[k];
  for (const id of Object.keys(db.users)) delete db.users[id];
  for (const k of Object.keys(obj)) if (k !== 'users') db[k] = obj[k];
  Object.assign(db.users, obj.users);
  loadedUsers = 0; lastMain = ''; lastHash.clear();
  writeFile();
  await writeDb(true);
  setTimeout(() => process.exit(0), 1500);
  return { users: Object.keys(db.users).length, puzzles: (db.puzzles || []).length };
}

let fileGeneration = 0, backgroundWrite = null;
function writeFile() {
  fileGeneration++;
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE + '.tmp', JSON.stringify(db));
    fs.renameSync(FILE + '.tmp', FILE);
    return true;
  } catch (e) { console.log('Fayl yozish xatosi:', e.message); return false; }
}

function writeFileBackground() {
  if (backgroundWrite) return backgroundWrite.then(() => masterClosing ? false : writeFileBackground());
  const generation = ++fileGeneration, tmp = FILE + '.bg.tmp';
  backgroundWrite = (async () => {
    try {
      const snapshot = await dbSerialize.run('snapshot', db, {co:1});
      await fs.promises.mkdir(path.dirname(FILE), { recursive: true });
      await fs.promises.writeFile(tmp, snapshot);
      // A synchronous restore/shutdown snapshot always wins over an older background save.
      if (generation === fileGeneration) { fs.renameSync(tmp, FILE); return true; }
      await fs.promises.unlink(tmp).catch(() => {});
      return false;
    } catch (e) { console.log('Fayl yozish xatosi:', e.message); return false; }
  })().finally(() => { backgroundWrite = null; });
  return backgroundWrite;
}

if (URL_) {
  const { Pool } = require('pg');
  const external = /@[^/]*\./.test(URL_);
  pool = new Pool({ connectionString: URL_, ssl: external ? { rejectUnauthorized: false } : false, max: 3, keepAlive: true, idleTimeoutMillis: 20000, connectionTimeoutMillis: 10000 });
  pool.on('error', e => console.log('DB xato:', e.message));
  let tries = 0;
  const init = async () => {
    try {
      await pool.query('create table if not exists kv (k text primary key, v jsonb not null)');
      const bl = new Map();
      const br = await pool.query("select k, v from kv where k like 'blob:%'");
      for (const row of br.rows) { const h = row.k.slice(5); bl.set(h, row.v); savedBlobs.add(h); }
      // 1) yangi tuzilish (meta + bo'limlar), 2) bo'lmasa yoki shubhali bo'lsa — eski "players" qatori
      let src = null, how = '';
      const mr = await pool.query("select v from kv where k = 'meta'");
      const oldR = await pool.query("select v from kv where k = 'players'");
      const old = oldR.rows.length ? oldR.rows[0].v : null;
      if (mr.rows.length && mr.rows[0].v && mr.rows[0].v.v === 2) {
        const meta = mr.rows[0].v, o = { users: {} };
        const sr = await pool.query("select k, v from kv where k like 's:%' or k like 'u:%'");
        const got = new Map(sr.rows.map(r => [r.k, r.v]));
        // restartdan keyin hamma qatorni qayta yozmaslik uchun: bazadagi qatorlarning sha1 i eslab qolinadi (unpack dan OLDIN).
        // Faqat yoziladigan matn bazadagisi bilan aynan bir xil bo'lsa yozuv tashlab ketiladi; farq bo'lsa odatdagidek yoziladi.
        try { for (const [k0, v0] of got) lastHash.set(k0, crypto.createHash('sha1').update(packVal(v0, new Map())).digest('hex')); } catch (e) { lastHash.clear(); console.log('DB: hash eslab qolinmadi:', e.message); }
        for (const k of meta.keys || []) if (got.has('s:' + k)) o[k] = got.get('s:' + k);
        for (let i = 0; i < (meta.ub || UB); i++) Object.assign(o.users, got.get('u:' + i) || {});
        const nu = Object.keys(o.users).length, nOld = old && old.users ? Object.keys(old.users).length : 0;
        const okU = nu >= (meta.users || 0) * 0.98 && nu >= nOld * 0.95, okP = !meta.puzzles || (Array.isArray(o.puzzles) && o.puzzles.length >= meta.puzzles * 0.98);
        if (okU && okP) { src = o; how = 'v2'; v2 = true; v2Since = meta.since || Date.now(); }
        else if (old) {   // bo'limlardan biri yo'qolgan: eski qator ustiga yangi bo'limlar qo'yiladi (bori — yangiroq)
          console.log('DB: yangi tuzilish to‘liq emas', nu, '/', meta.users, nOld, '— eski qator bilan birlashtirildi');
          alertAdmin('v2bad', 'yangi tuzilishdagi baza to‘liq emas (' + nu + ' o‘yinchi, kutilgan ' + (meta.users || nOld) + ') — eski «players» qatori bilan birlashtirib yuklandi.');
          src = Object.assign({}, old, o, { users: Object.assign({}, old.users || {}, o.users) });
          if (!okP && Array.isArray(old.puzzles)) src.puzzles = old.puzzles;
          how = 'v2+players'; v2Since = meta.since || Date.now();
        } else { src = o; how = 'v2 (to‘liq emas)'; v2 = true; v2Since = meta.since || Date.now(); alertAdmin('v2bad', 'bazada ' + nu + ' o‘yinchi topildi, kutilgan ' + meta.users + '. Admin tekshirsin.'); }
      }
      if (!src && old) { src = old; how = 'players'; }
      const wasV2 = v2 || how === 'v2+players';
      if (src) {
        unpack(src, bl);
        const remote = src.users || {};
        Object.keys(src).forEach(k => { if (k !== 'users') db[k] = src[k]; });
        { const _fs = new Set(Array.isArray(db.pzFolders) ? db.pzFolders : []); (db.puzzles || []).forEach(x => { if (x.folder) _fs.add(x.folder); }); if (_fs.size) db.pzFolders = [..._fs]; }
        for (const id of Object.keys(db.users)) if (!remote[id]) remote[id] = db.users[id];
        for (const id of Object.keys(db.users)) delete db.users[id];
        Object.assign(db.users, remote);
        console.log('DB dan yuklandi (' + how + '), foydalanuvchilar:', Object.keys(db.users).length, 'masalalar:', (db.puzzles || []).length);
      } else {
        console.log('DB bo‘sh, mavjud ma‘lumot ko‘chirilmoqda:', Object.keys(db.users).length);
      }
      if (!wasV2 && src) {   // birinchi marta yangi tuzilishga o'tish: avval Telegramga to'liq zaxira
        try { const ok = await tgBackup(); console.log('DB: o‘tishdan oldin Telegram zaxira:', ok ? 'yuborildi' : 'yuborilmadi'); } catch (e) { console.log('zaxira xato:', e.message); }
      }
      // A Master-class checkpoint includes registrations and boards in one atomic row.
      const cp=await q("select v from kv where k = 'x:masterCheckpoint'");
      if(cp.rows.length && cp.rows[0].v && Array.isArray(cp.rows[0].v.events)){
        const v=cp.rows[0].v;
        db.masterCheckpoint=v;db.masterSimuls=v.events;masterLast=JSON.stringify(v,rep);
      }
      if (v2 && mr.rows.length && mr.rows[0].v) persistedSections = new Set(mr.rows[0].v.keys || []);
      loadedUsers = Object.keys(db.users).length;
      try { const bk = await pool.query("select k from kv where k like 'backup:2%' order by k desc limit 1"); if (bk.rows.length && bk.rows[0].k.slice(7) === new Date().toISOString().slice(0, 10)) lastBk = Date.now(); } catch (e) {}
      if(process.env.CAMPAIGN_DEC26_LIVE==='1'){
        const remoteReceipt=await q("select v from kv where k='x:campaignDec26Settlement'");
        // The authoritative database, not a stale local JSON file, decides finality.
        const final=src&&src.campaignDec26Final;
        if(!final)delete db.campaignDec26Final;
        campaignSafe=how==='v2'&&!!src&&!remoteReceipt.rows.length&&!final&&mr.rows[0].v.ub===UB&&Object.keys(src.users||{}).length>=Number(mr.rows[0].v.users||0);
        campaignFinalDurable=!!(final&&remoteReceipt.rows.length&&remoteReceipt.rows[0].v.settledAt===final.settledAt&&remoteReceipt.rows[0].v.coins===final.coins);
        if(!campaignSafe&&!campaignFinalDurable)console.log('[campaign] automatic payout blocked: database/receipt reconciliation required');
      }
      ready = true;
      if (tries) alertAdmin('ok2', '✅ baza qayta ulandi (' + loadedUsers + ' foydalanuvchi).');
      await writeDb();
      // Telegramga kunlik to'liq zaxira
      const tick = () => { if (Date.now() - (db.tgBkAt || 0) > 20 * 3600e3) tgBackup().catch(e => console.log('zaxira xato:', e.message)); };
      setTimeout(tick, 90e3); setInterval(tick, 3600e3);
    } catch (e) {
      tries++;
      console.log('DB ulanish xatosi:', e.message, '— 30 s dan keyin qayta urinish');
      alertAdmin('conn', 'bazaga ulanib bo‘lmadi: ' + e.message + '\nRender → shashkapro_db holatini tekshiring (Suspended bo‘lsa Resume bosing). Ulanmaguncha o‘zgarishlar saqlanmaydi.');
      setTimeout(init, 30000);
    }
  };
  init();
}
function saveMasterCheckpoint(value){
  if(!value||!Array.isArray(value.events)||!Array.isArray(value.rooms)||!isReady())return Promise.resolve(false);
  const json=JSON.stringify(value,rep);
  db.masterCheckpoint=JSON.parse(json);db.masterSimuls=db.masterCheckpoint.events;
  if(!pool){writeFile();return Promise.resolve(true);}
  masterDirty=json;
  masterQueue=masterQueue.catch(()=>false).then(async()=>{
    const pending=masterDirty;if(!pending||pending===masterLast){masterDirty=null;return true;}
    try{
      await q("insert into kv(k,v) values('x:masterCheckpoint',$1) on conflict(k) do update set v=excluded.v",[pending]);
      masterLast=pending;if(masterDirty===pending)masterDirty=null;return true;
    }catch(e){console.log('[master] checkpoint xato:',e.message);return false;}
  });
  return masterQueue;
}
function isReady(){return ready||!pool;}
function campaignStatus(){return {safe:!!(pool&&ready&&campaignSafe&&!campaignFinalDurable),paid:campaignFinalDurable};}
setInterval(()=>{if(process.env.CAMPAIGN_DEC26_LIVE==='1'&&pool&&ready&&campaignSafe&&!campaignFinalDurable&&Date.now()>=require('./campaign-settlement').end)save();},30000).unref();
function onShutdown(fn){if(typeof fn==='function')shutdownHooks.push(fn);}
async function shutdown(){
  if(masterClosing)return;masterClosing=true;
  for(const fn of shutdownHooks){try{await fn();}catch(e){console.log('[shutdown]',e.message);}}
  await masterQueue;
  if(masterDirty&&db.masterCheckpoint)await saveMasterCheckpoint(db.masterCheckpoint);
  writeFile();
  if(pool&&ready){
    const until=Date.now()+8000;
    while(writing&&Date.now()<until)await new Promise(r=>setTimeout(r,100));
    if(!writing)await writeDb();
  }
  process.exit(0);
}
process.once('SIGTERM',shutdown);process.once('SIGINT',shutdown);

let dbTimer = null, fullPending = false;
const sectionPending = new Set();
const fullSaveCauses = new Map();
let fullSaveSamples = 0;
function noteFullSave() {
  // Bounded, code-only diagnostics: never include arguments or user data.
  if (fullSaveSamples >= 32) return;
  fullSaveSamples++;
  const frame = String(new Error().stack || '').split('\n')[3] || '';
  const m = /(?:^|[(/\\])([A-Za-z0-9_.-]+\.js):(\d+):\d+\)?$/.exec(frame);
  const key = m ? m[1]+':'+m[2] : 'unknown';
  fullSaveCauses.set(key,(fullSaveCauses.get(key)||0)+1);
}
function scheduleFile() {
  if (!timer) timer = setTimeout(() => { timer = null; writeFileBackground().then(ok => { if (!ok && !masterClosing) scheduleFile(); }); }, URL_ ? 600000 : 5000);
}
function scheduleDb(delay=10000) {
  if (!URL_ || masterClosing || dbTimer) return;
  dbTimer = setTimeout(flushScheduled,delay);
}
async function flushScheduled() {
  dbTimer=null;
  if (masterClosing) return;
  if (writing || !ready) { scheduleDb(3000); return; }
  if (!fullPending && !sectionPending.size) return;
  const full=fullPending, sections=[...sectionPending];
  fullPending=false; sectionPending.clear();
  if(full) {
    console.log('[db-perf] full save causes '+JSON.stringify(Object.fromEntries(fullSaveCauses))+' samples '+fullSaveSamples);
    fullSaveCauses.clear(); fullSaveSamples=0;
  }
  const ok=await writeDb(false,full?null:sections);
  // Changes arriving during the await stay queued. Failures restore the
  // old work as well, with unknown/full changes always taking priority.
  if (!ok) {
    fullPending=fullPending||full;
    for(const k of sections)sectionPending.add(k);
  }
  if(fullPending||sectionPending.size)scheduleDb();
}
function save() {
  noteFullSave();
  fullPending=true;
  scheduleFile(); scheduleDb();
}
function saveSection(key) {
  if(!CHECKPOINT_SECTIONS.has(key))return save();
  sectionPending.add(key);
  scheduleFile(); scheduleDb();
}


let botProfileQueue = Promise.resolve();
function saveBotProfile(uid, patch) {
  const task = botProfileQueue.then(async () => {
    if (pool && !ready) return false;
    const deadline = Date.now() + 20000;
    while (writing && Date.now() < deadline) await new Promise(r => setTimeout(r, 100));
    if (writing) return false;
    const changes = [];
    for (const [field, value] of [['botNames', patch.name], ['botAv', patch.img]]) {
      if (value == null) continue;
      const map = db[field] || (db[field] = {});
      changes.push([map, Object.prototype.hasOwnProperty.call(map, uid), map[uid]]);
      map[uid] = value;
    }
    try {
      const ok = pool ? await writeDb() : writeFile();
      if (ok) {
        if (pool) writeFile(); // local backup, PostgreSQL is authoritative
        return true;
      }
    } catch (e) { console.log('[bot profile]', e.message); }
    for (const [map, had, old] of changes) {
      if (had) map[uid] = old; else delete map[uid];
    }
    save(); // retry the previous state if a DB write partially completed
    return false;
  });
  botProfileQueue = task.catch(() => false);
  return botProfileQueue;
}

function getOrCreate(tg, saveUnchanged = true) {
  const id = String(tg.id);
  const name = String(tg.first_name || tg.username || 'Player').slice(0, 20);
  let u = db.users[id];
  const changed = !u || (!u.cn && u.name !== name);   // cn — ismni o'zi tanlagan (Premium): Telegramdagi ism ustiga yozilmaydi
  if (!u) {
    u = db.users[id] = {
      id, name, elo: 1500, diamonds: 500, premiumUntil: 0,
      wins: 0, losses: 0, games: 0, lastDaily: '', created: Date.now()
    };
    if(tg._campaignStart) { try { if(process.env.CAMPAIGN_DEC26_PREVIEW==='1'||process.env.CAMPAIGN_DEC26_LIVE==='1') require('./campaign-preview').capture(u,tg._campaignStart); } catch(e) { if(typeof console!=='undefined') console.log('[campaign-preview]',e.message); } }
    try { require('./premium.js').giveTrial(u); } catch (e) {}
    try { require('./quiz.js').claim(u); } catch (e) {}   // 🧠 viktorinada yutgan tangasi   // 🎁 yangi o'yinchiga 7 kunlik Premium
  } else if (!u.cn) {
    u.name = name;
  }
  if (changed || saveUnchanged) save();
  return u;
}

function isPremium(u) { return u.premiumUntil > Date.now(); }
// 🖼 profil rasmi faqat Premium faol bo'lsa ko'rinadi (rasm o'chirilmaydi — Premium yangilansa qaytadi)
function avOf(u) { return u && u.avatar && isPremium(u) ? u.avatar : ''; }

async function backups() {
  if (!pool || !ready) return [];
  return (await pool.query("select k from kv where k like 'backup:%' order by k desc")).rows.map(r => r.k.slice(7));
}
async function restoreDay(day) {
  if (!pool || !ready) throw new Error('baza ulanmagan');
  const r = await pool.query('select v from kv where k = $1', ['backup:' + day]);
  if (!r.rows.length) throw new Error('bunday zaxira yo‘q');
  const bl = new Map();
  for (const row of (await pool.query("select k, v from kv where k like 'blob:%'")).rows) bl.set(row.k.slice(5), row.v);
  return restore(unpack(r.rows[0].v, bl));
}

// alohida qatorlar (masalan dvigatel xotirasi) — asosiy "players" qatoriga tegmaydi
function kvGet(k) {
  return new Promise(res => {
    if (!pool) return res(null);
    const t0 = Date.now();
    (function w() {
      if (!ready) return Date.now() - t0 < 120e3 ? setTimeout(w, 1000) : res(null);
      pool.query('select v from kv where k = $1', ['x:' + k]).then(r => res(r.rows.length ? r.rows[0].v : null)).catch(() => res(null));
    })();
  });
}
async function kvSet(k, v) {
  if (!pool || !ready) return false;
  try { await pool.query("insert into kv(k, v) values($1, $2) on conflict (k) do update set v = excluded.v", ['x:' + k, JSON.stringify(v, rep)]); return true; }
  catch (e) { console.log('kv yozish xatosi:', e.message); return false; }
}

module.exports = { campaignStatus, archiveQuery: pool ? (sql, params) => q(sql, params) : null, isReady, saveMasterCheckpoint, saveBotProfile, onShutdown, kvGet, kvSet, backups, restoreDay, tgBackup, restore, db, getOrCreate, save, saveSection, isPremium, avOf, users: () => db.users };
