"use strict";
/* dragonai.js — DragonBOT dvigateli bilan ko'prik.
   Asosiysi engine/dragon2.c (2-avlod: bitli doska, chuqur qidiruv, partiyalardan o'rgatilgan baho dragon2.w, ichida 5 donali baza tb5.wld).
   U yig'ilmasa yoki ketma-ket xato bersa, eski engine/dragon.c ga o'zi qaytadi (baholari bir xil o'lchovda: 200 = dona, oq nuqtai nazaridan).
   Interfeys kestoai.js bilan bir xil: move({ board, side, time }, cb) → { from, to, jumps, ev, ms }.
   3-avlod: engine/dragon3 — grok-rs/draughts (MIT) asosidagi dvigatel, tayyor yig'ilgan (manbasi GitHub'dagi dragon3 shoxida); ishlamasa 2-avlodga o'zi qaytadi.
   Oddiy botlar (kestoai.js «miya») 2-avlodda qoladi: kuchi o'zgarmasin. O'chirish: DRAGON3=0. */
const { spawn, execFile } = require("child_process");
const fs = require("fs"), path = require("path");
const DIR = path.join(__dirname, "engine");
const ENGINES = process.env.DRAGON_BIN ? [{ bin: process.env.DRAGON_BIN, src: path.join(DIR, "dragon.c") }] : [
  ...(process.env.DRAGON3 === "0" ? [] : [{ v: 3, pre: 1, bin: path.join(DIR, "dragon3", "dragon3"), src: path.join(DIR, "dragon3", "MANBA.md") }]),
  { v: 2, bin: path.join(DIR, "dragon2.bin"), src: path.join(DIR, "dragon2.c"), flags: ["-march=native"], link: ["-pthread"] },
  { v: 1, bin: path.join(DIR, "dragon-book-v2.bin"), src: path.join(DIR, "dragon.c") }];
let EI = 0, BIN = ENGINES[0].bin, SRC = ENGINES[0].src, fails = 0;
const BOOK_PROTOCOL = !process.env.DRAGON_BIN || process.env.DRAGON_BOOK_PROTOCOL === "1";
const Opening = require("./dragonbook");
const TBF = path.join(DIR, "tb5.wld"), TBSIZE = 93555150;
const TBF6 = path.join(DIR, "tb6.wld"), TB6SIZE = 359429376;   // 4 ta donaga qarshi 2 damka (engine/tb6.c)
let KITOB = {}; try { KITOB = JSON.parse(fs.readFileSync(path.join(DIR, "dragon2-kitob.json"), "utf8")); } catch (e) {}   // sarmat777, coletteBOT, Adder yurishlari
const LINE = /^-?\d+ -?\d+ -?\d+ -?\d+ -?\d+( -?\d+){0,3}$/;

let reload = false;
let ready = false, child = null, buf = "", cur = null, queue = [], trainingChild=null;
const TRAIN_TOKEN=Symbol('internal Dragon training'), DEEP_TOKEN=Symbol('Dragon deep review');
const ENG = { ms: 0, n: 0, qmax: 0 };

function fresh() {
  if (ENGINES[EI].pre) return true;
  try { return fs.statSync(SRC).mtimeMs <= fs.statSync(BIN).mtimeMs; } catch (e) { return false; }
}

function spawnEngine() {
  buf = "";
  const ch = spawn(BIN, [], { cwd: DIR, stdio: ["pipe", "pipe", "ignore"] });
  child = ch;
  try { require("os").setPriority(ch.pid, 15); } catch (e) {}   // server protsessorni birinchi oladi
  ch.on("error", () => { if (child === ch) { child = null; finish("spawn"); } });
  ch.on("close", () => { if (child === ch) { child = null; finish("noout"); } });
  ch.stdin.on("error", () => {});
  ch.stdout.on("data", d => {
    if (ch !== child) return;
    buf += d;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (cur && LINE.test(line)) finish(null, line.split(" ").map(Number));
    }
  });
}
function finish(err, val) {
  if (!cur) return;
  const c = cur; cur = null; clearTimeout(c.tm);
  if (c.t0) { ENG.ms += Date.now() - c.t0; ENG.n++; }
  if (err && child) { const o = child; child = null; try { o.kill("SIGKILL"); } catch (e) {} }
  fails = err ? fails + 1 : 0;
  if (fails >= 3 && ready && EI + 1 < ENGINES.length) { console.log("[Dragon] dvigatel ketma-ket xato berdi:", err); ready = false; setTimeout(() => useEngine(EI + 1), 0); }
  c.cb(err, val);
  if (!cur && reload && child) { const o = child; child = null; reload = false; try { o.kill("SIGKILL"); } catch (e) {} }   // yangi baza fayli keyingi yurishda ulanadi
  next();
}
function next() {
  if (cur || !queue.length) return;
  cur = queue.shift();
  if (queue.length > ENG.qmax) ENG.qmax = queue.length;
  if (!child) spawnEngine();
  cur.t0 = Date.now();
  cur.tm = setTimeout(() => finish("timeout"), (cur.secs + 8) * 1000);
  child.stdin.write(cur.input);
}
function run(input, secs, cb) { queue.push({ input, secs, cb }); next(); }
// Training gets a separate low-priority process, preempted by a real engine request.
function runTraining(input,secs,cb){
  if(trainingChild)return cb('busy');
  let ch;try{ch=spawn(BIN,[],{cwd:DIR,stdio:['pipe','pipe','ignore']});}catch(e){return cb('spawn');}
  let settled=false,buffer='',timer;
  const task={cancel:()=>finishTraining('training_preempted')};trainingChild=task;
  function finishTraining(err,val){
    if(settled)return;settled=true;clearTimeout(timer);
    if(trainingChild===task)trainingChild=null;
    try{ch.kill('SIGKILL');}catch(e){}
    cb(err,val);
  }
  try{require('os').setPriority(ch.pid,19);}catch(e){}
  ch.on('error',()=>finishTraining('spawn'));
  ch.on('close',()=>finishTraining('noout'));
  ch.stdin.on('error',()=>{});
  ch.stdout.on('data',d=>{
    if(settled)return;buffer+=d;if(buffer.length>65536)return finishTraining('bad output');
    const nl=buffer.indexOf('\n');if(nl<0)return;
    const line=buffer.slice(0,nl).trim();
    if(!LINE.test(line))return finishTraining('bad output');
    finishTraining(null,line.split(' ').map(Number));
  });
  timer=setTimeout(()=>finishTraining('timeout'),(secs+8)*1000);
  ch.stdin.end(input);
}

// Uzoq tahlil (dragondars.js): alohida past ustuvorlikli jarayon, o'yinlardagi navbatni band qilmaydi
let deepChild=false;
function runDeep(input,secs,cb){
  if(deepChild)return cb('busy');
  let ch,out='',end=false;try{ch=spawn(BIN,[],{cwd:DIR,stdio:['pipe','pipe','ignore']});}catch(e){return cb('spawn');}
  deepChild=true;const fin=(e,v)=>{if(end)return;end=true;clearTimeout(tm);deepChild=false;try{ch.kill('SIGKILL');}catch(x){}cb(e,v);};
  const tm=setTimeout(()=>fin('timeout'),(secs*3+15)*1000);
  try{require('os').setPriority(ch.pid,19);}catch(e){}
  ch.on('error',()=>fin('spawn'));ch.on('close',()=>fin('noout'));ch.stdin.on('error',()=>{});
  ch.stdout.on('data',d=>{out+=d;const l=out.split('\n')[0].trim();if(out.includes('\n'))LINE.test(l)?fin(null,l.split(' ').map(Number)):fin('bad output');});
  ch.stdin.write(input);
}

/* Lidraughts matchi uchun alohida dvigatel jarayoni: saytdagi bot o'yinlari navbatida kutmaydi, raqib o'ylayotganda ham hisoblaydi (ldPonder),
   protsessorlar bo'sh bo'lsa bir necha oqimda ishlaydi. Saytda odamlar o'ynayotgan bo'lsa — bitta oqim. O'chirish: DRAGON_PONDER=0, DRAGON_OQIM=1. */
const OSM = require("os"), LD_TOKEN = Symbol("Lidraughts match"), LDS = { n: 0, ponder: 0, stop: 0, th: 1, err: 0 };
let ldCh = null, ldCur = null, ldIdle = null;
function ldKill() { const o = ldCh; ldCh = null; clearTimeout(ldIdle); if (o) try { o.kill("SIGKILL"); } catch (e) {} }
function ldFin(err, val) { const c = ldCur; if (!c) return; ldCur = null; clearTimeout(c.tm); if (err) { LDS.err++; ldKill(); } c.cb(err, val); }
function ldEngine() {
  clearTimeout(ldIdle); ldIdle = setTimeout(() => { if (!ldCur) ldKill(); }, 300000); if (ldIdle.unref) ldIdle.unref();
  if (ldCh) return ldCh;
  const ch = spawn(BIN, [], { cwd: DIR, stdio: ["pipe", "pipe", "ignore"] }); let out = ""; ldCh = ch;
  try { OSM.setPriority(ch.pid, 15); } catch (e) {}
  const end = e => { if (ldCh === ch) { ldCh = null; ldFin(e); } };
  ch.on("error", () => end("spawn")); ch.on("close", () => end("noout")); ch.stdin.on("error", () => {});
  ch.stdout.on("data", d => { if (ldCh !== ch) return; out += d; let i; while ((i = out.indexOf("\n")) >= 0) { const l = out.slice(0, i).trim(); out = out.slice(i + 1); if (ldCur && LINE.test(l)) ldFin(null, l.split(" ").map(Number)); } });
  return ch;
}
function ldThreads(cpus = OSM.cpus().length, load = OSM.loadavg()[0], live = global.__liveGames ? global.__liveGames() : 0) {
  if (process.env.DRAGON_OQIM) return Math.max(1, Math.min(8, Number(process.env.DRAGON_OQIM) || 1));
  return live > 0 ? 1 : Math.max(1, Math.min(4, Math.floor(cpus - load - 1)));   // bitta protsessor doim saytga qoladi
}
function runLd(input, secs, cb) {
  if (ldCur) return run(input, secs, cb);
  let n = 1; try { n = ldThreads(); } catch (e) {}
  LDS.n++; LDS.th = n;
  try { const ch = ldEngine(); ldCur = { cb, tm: setTimeout(() => ldFin("timeout"), secs * 1000 + 1200) }; ch.stdin.write("6 " + n + "\n" + input); }
  catch (e) { if (ldCur) { clearTimeout(ldCur.tm); ldCur = null; } ldKill(); run(input, secs, cb); }
}
// b — bizning yurishimizdan keyingi doska, side — raqib tomoni. Javob yo'q: keyingi buyruq kelishi bilan o'zi to'xtaydi
function ldPonder(b, side, secs) {
  if (!ready || ldCur || !(ENGINES[EI].v >= 2) || process.env.DRAGON_PONDER === "0" || OSM.loadavg()[0] > OSM.cpus().length) return false;
  try { ldEngine().stdin.write("6 1\n" + encode(b, side, Math.max(0.1, Math.min(20, secs || 20))).replace(/^\d/, side > 0 ? "10" : "11")); LDS.ponder++; return true; } catch (e) { return false; }
}
function ldStop() { if (ldCh && !ldCur) try { ldCh.stdin.write("6 1\n"); LDS.stop++; } catch (e) {} }

/* Tahlil taxtasi uchun alohida dvigatel jarayoni: uzoq hisob (10 s gacha) DragonBOT o'yinlari navbatini ushlamaydi, xeshi saqlanib keyingi bosqich chuqurroq ketadi.
   Javob kengaytirilgan («12 k»): holatlar soni va davomi; anStop — hisobni darhol to'xtatadi, topilgani qaytadi. */
const AN_TOKEN = Symbol("tahlil taxtasi"), ANL = /^-?\d+( -?\d+)+$/; let anCh = null, anCur = null, anIdle = null;
function anKill() { const o = anCh; anCh = null; clearTimeout(anIdle); if (o) try { o.kill("SIGKILL"); } catch (e) {} }
function anFin(err, val) { const c = anCur; if (!c) return; anCur = null; clearTimeout(c.tm); if (err) anKill(); c.cb(err, val); }
function runAn(input, secs, cb, plies) {
  if (anCur) return cb("busy");
  clearTimeout(anIdle); anIdle = setTimeout(() => { if (!anCur) anKill(); }, 300000); if (anIdle.unref) anIdle.unref();
  try {
    if (!anCh) {
      const ch = spawn(BIN, [], { cwd: DIR, stdio: ["pipe", "pipe", "ignore"], env: { ...process.env, DRAGON_HASH: process.env.TAHLIL_HASH || "19" } }); let out = ""; anCh = ch;
      try { OSM.setPriority(ch.pid, 15); } catch (e) {}
      const end = e => { if (anCh === ch) { anCh = null; anFin(e); } };
      ch.on("error", () => end("spawn")); ch.on("close", () => end("noout")); ch.stdin.on("error", () => {});
      ch.stdout.on("data", d => { if (anCh !== ch) return; out += d; let i; while ((i = out.indexOf("\n")) >= 0) { const l = out.slice(0, i).trim(); out = out.slice(i + 1); if (anCur && ANL.test(l)) anFin(null, l.split(" ").map(Number)); } });
    }
    anCur = { cb, tm: setTimeout(() => anFin("timeout"), secs * 1000 + 2500) };
    anCh.stdin.write("12 " + plies + "\n" + input);
  } catch (e) { anFin("spawn"); }
}
function anStop() { if (anCh && anCur) try { anCh.stdin.write("6 1\n"); } catch (e) {} }

/* doska → dvigatel: kestoai bilan bir xil tartib (y qatorlar, x kamayib) */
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
function newGame(b) { return b.every((v,i) => v===(((i>>3)+(i&7))%2===1?(i<24?-1:i>=40?1:0):0)); }
function hintIndex(i){return (7-(i>>3))*4+((i&7)>>1);}

function tablebaseMove(b,side,t) {
  if(!t)return null;
  const matches=require("./kkrules.js").moves(b,side).filter(m=>m.from===t.from&&m.to===t.to);
  if(matches.length!==1)return null;
  const m=matches[0];
  return {from:m.from,to:m.to,jumps:m.caps.length,ev:t.res==="win"?3000-t.d:t.res==="loss"?-3000+t.d:0,ms:0,tb:t.res,path:m.path,caps:m.caps};
}
function move(j, cb) {
  if (!ready) return cb({ error: "notready", code: 503 });
  const b = j && j.board, side = (j && j.side > 0) ? 1 : -1;
  if (!Array.isArray(b) || b.length !== 64 || !b.every(v => Number.isInteger(v) && v >= -2 && v <= 2)) return cb({ error: "bad", code: 400 });
  const training=j.bookTrain===TRAIN_TOKEN, deep=j.deepRun===DEEP_TOKEN, ld=j.ldRun===LD_TOKEN&&ENGINES[EI].v>=2, an=j.anRun===AN_TOKEN&&ENGINES[EI].v>=2;
  if(!training&&!deep&&!an&&trainingChild)trainingChild.cancel();
  let profile=null;
  if (!j.workshop && j.eng === 'dragon' && typeof j.dragonMode === 'string') {
    const defaults={Bullet:[40,250],Blits:[44,300],Rapid:[50,500],Klassik:[60,1000]};
    if (Object.prototype.hasOwnProperty.call(defaults,j.dragonMode)) {
      const d=defaults[j.dragonMode];
      let saved={}; try { saved=require('./dragonlearn').db().profiles?.[j.dragonMode]||{}; } catch(e){}
      profile=Object.assign({depth:d[0],reserve:d[1],adaptive:true,base:true},saved);
      if(saved.v!==2)profile.depth=d[0];   // eski dvigatel uchun saqlangan chuqurlik yangisiga to'g'ri kelmaydi
    }
  }
  const done=cb; cb=r=>{try{require('./dragonlearn').record(j,r);}catch(e){} done(r);};
  if ((!profile || profile.base !== false) && process.env.DRAGON_TB !== "0" && b.filter(Boolean).length <= 5 && Number.isInteger(j.damkaPlies) && j.damkaPlies >= 0 && j.damkaPlies < 30) {
    try {
      const t = require("./damka_tb.js").best(b, side, j.damkaPlies);
      if (t && t.from !== t.to && require("./kkrules.js").moves(b,side).filter(m=>m.from===t.from && m.to===t.to).length===1)
        return cb({from:t.from,to:t.to,jumps:t.caps.length,ev:Math.sign(t.score)*3000,ms:0,tb:t.res,tbSource:"damka",path:t.path,caps:t.caps});
    } catch (e) { console.log("[Dragon Damka]", e.message); }
  }
  // Tablebase first; ambiguous capture paths stay with the engine protocol.
  if ((!profile || profile.base !== false) && process.env.DRAGON_TB !== "0" && b.reduce((n,v)=>n+(v!==0),0) <= 6) {
    let hit = null;
    try {
      const TB = require("./tbprobe.js");
      if (TB.ready()) {
        const t = TB.best(b, side);
        hit = tablebaseMove(b,side,t);
      }
    } catch (e) { console.log("[Dragon TB]", e.message); }
    if (hit) return cb(hit);
  }
  if (!j.workshop) { try { const t=require('./dragonlearn').pick(j); if(t)return cb(t); } catch(e){} }
  if(ENGINES[EI].v>=2&&Opening.options(j)){const e=KITOB[b.map(v=>v+2).join("")+(side>0?"w":"b")];if(e){const q=e[0].split("-").map(Number),m=require("./kkrules.js").moves(b,side).find(m=>m.from===q[0]&&m.path.join()===q.slice(1).join());if(m)return cb({from:m.from,to:m.to,jumps:m.caps.length,ev:null,ms:0,book:1,bookSource:"bots",path:m.path,caps:m.caps});}}
  let hint=null;
  if(Opening.options(j)){try{const hit=Opening.pick(b,side,j);if(hit)return cb(hit);hint=Opening.hint(b,side);}catch(e){console.log('[Dragon opening]',e.message);}}
  if (queue.length >= 12 && !deep && !ld && !an) return cb({ error: "busy", code: 429 });
  let secs = Math.min(30, Math.max(0.05, Number(j.time) || 1));
  if(profile && Number.isFinite(j.dragonRemaining) && j.dragonRemaining>0){
    const available=Math.max(0.05,j.dragonRemaining-profile.reserve/1000);
    const divisor=b.filter(Boolean).length<=8?18:28;
    const budget=profile.adaptive ? Math.max(0.05,available/divisor+Math.max(0,Number(j.dragonIncrement)||0)*0.8) : available;
    secs=Math.min(secs,available,budget);
  }
  const t0=Date.now();
  const depth = Number.isInteger(j.maxDepth) ? Math.max(1, Math.min(60, j.maxDepth)) : profile ? Math.max(1,Math.min(60,Number(profile.depth)||60)) : 60;
  const hintCmd=BOOK_PROTOCOL ? "7 "+(hint?hintIndex(hint.from)*32+hintIndex(hint.to):-1)+"\n" : "";
  (an?runAn:deep?runDeep:training?runTraining:ld?runLd:run)((((newGame(b)&&!an)||training||(j.workshop&&j.freshSearch===true)) ? "9 0\n" : "") + hintCmd + "8 " + (ENGINES[EI].v >= 2 ? depth : Math.min(40, depth)) + "\n" + encode(b, side, secs), secs, (err, v) => {
    if (err) return cb({ error: err, code: 500 });
    const from = v[1] * 8 + (7 - v[0]), to = v[3] * 8 + (7 - v[2]);
    if (!(from >= 0 && from < 64 && to >= 0 && to < 64) || (from === to && !(v[4] > 0))) return cb({ error: "nomove", code: 500 });
    const out={from,to,jumps:v[4],ev:v.length>5?v[5]:null,depth:v.length>6?v[6]:null,ms:Date.now()-t0};
    let legal=require("./kkrules.js").moves(b,side).filter(m=>m.from===from&&m.to===to&&m.caps.length===out.jumps);
    // bir joydan bir joyga har xil yo'l bilan urish: dvigatel aynan qaysi donalarni urganini aytadi (32 bit)
    if(legal.length>1&&v.length>7)legal=legal.filter(m=>m.caps.reduce((x,c)=>(x|1<<((7-(c>>3))*4+((c&7)>>1)))>>>0,0)===v[7]).slice(0,1);
    if(legal.length!==1)return cb({error:"illegal_or_ambiguous_move",code:422});
    out.path=legal[0].path;out.caps=legal[0].caps;
    if(v.length>11){out.nodes=v[8];out.rt=v[9];out.end=v[10];out.pv=[];for(let i=0;i<v[11];i++)out.pv.push([v[12+i*3],v[13+i*3],v[14+i*3]]);}
    cb(out);
  },j.anPlies||8);
}

function selfTest() {
  const b = Array(64).fill(0);
  for (let i = 0; i < 64; i++) { const r = i >> 3, c = i & 7; if ((r + c) % 2 === 1) { if (r < 3) b[i] = -1; else if (r > 4) b[i] = 1; } }
  ready = true;
  move({ board: b, side: 1, time: 0.3, workshop: true }, w => {
    move({ board: b, side: -1, time: 0.3, workshop: true }, k => {
      const okW = w.from != null && (w.from >> 3) === 5 && (w.to >> 3) === 4;
      const okB = k.from != null && (k.from >> 3) === 2 && (k.to >> 3) === 3;
      ready = okW && okB;
      if (!ready && EI + 1 < ENGINES.length) { console.log("[Dragon] sinovdan o'tmadi, eski dvigatelga o'tiladi", JSON.stringify([w, k])); return useEngine(EI + 1); }
      if (ready && ENGINES[EI].v === 3) { makeDb(); second(); }
      if (ready && ENGINES[EI].v >= 2) makeTb();
      console.log(ready ? "[Dragon] tayyor (" + (ENGINES[EI].v || "?") + "-avlod)" : "[Dragon] orientatsiya mos kelmadi, o'chirildi", JSON.stringify([w, k]));
    });
  });
}
// 3-avlodning endshpil jadvali (≤5 dona, 145 MB, ~10 soniya, bir marta)
function makeDb() {
  const db = path.join(DIR, "dragon3", "db"), T = db + ".part"; if (fs.existsSync(db)) return;
  fs.rmSync(T, { recursive: true, force: true });
  const ch = execFile(BIN, ["tables", "build", "--pieces", "5", "--out", T], { cwd: DIR, timeout: 900000 }, err => {
    if (err) return console.log("[Dragon] 3-avlod jadvali tayyorlanmadi:", String(err.message).slice(0, 200));
    try { fs.renameSync(T, db); } catch (e) { return; }
    console.log("[Dragon] 3-avlod jadvali tayyor"); remap();
  });
  try { require("os").setPriority(ch.pid, 19); } catch (e) {}
}
// botlar uchun 2-avlod ham yig'ib qo'yiladi
let BIN2 = null;
function second() {
  const g = ENGINES.find(e => e.v === 2); if (!g || BIN2) return;
  try { if (fs.statSync(g.src).mtimeMs <= fs.statSync(g.bin).mtimeMs) { BIN2 = g.bin; return; } } catch (e) {}
  const T = g.bin + ".part", go = fl => execFile(process.env.CC || "gcc", ["-O3", ...fl, "-w", "-pthread", "-o", T, g.src, "-lm"], { cwd: DIR, timeout: 240000 }, err => {
    if (err) return fl.length ? go([]) : console.log("[Dragon] 2-avlod yig'ilmadi (botlar KestoG'da):", String(err.message).slice(0, 150));
    try { fs.renameSync(T, g.bin); BIN2 = g.bin; } catch (e) {}
  });
  go(g.flags);
}
function failed(why) { console.log("[Dragon]", why, path.basename(SRC)); if (EI + 1 < ENGINES.length) useEngine(EI + 1); }
function useEngine(i) { EI = i; BIN = ENGINES[i].bin; SRC = ENGINES[i].src; fails = 0; if (child) { const o = child; child = null; try { o.kill("SIGKILL"); } catch (e) {} } build(); }
// endshpil bazasining qidiruv uchun ixcham nusxasi: bir marta, past ustuvorlikda, alohida jarayonda. Bo'lmasa ham dvigatel ishlayveradi
function makeTb() {
  try { if (fs.statSync(TBF).size === TBSIZE) return makeTb6(); } catch (e) {}
  const ch = execFile(process.execPath, [path.join(DIR, "mktb5.js"), TBF], { timeout: 600000 }, err => {
    if (err) return console.log("[Dragon] baza nusxasi tayyorlanmadi:", String(err.message).slice(0, 200));
    console.log("[Dragon] qidiruv bazasi tayyor (≤5 dona)");
    remap(); makeTb6();
  });
  try { require("os").setPriority(ch.pid, 19); } catch (e) {}
}
function remap() { if (!ldCur) ldKill(); if (child && !cur) { const o = child; child = null; try { o.kill("SIGKILL"); } catch (e) {} } else reload = true; }
// 6 donali baza (~359 MB, 2-3 daqiqa, bir marta). DRAGON_TB6=0 — o'chirish. Bo'lmasa ham dvigatel ishlayveradi
function makeTb6() {
  if (process.env.DRAGON_TB6 === "0") return;
  try { if (fs.statSync(TBF6).size === TB6SIZE) return; } catch (e) {}
  try { const d = fs.statfsSync(DIR); if (d.bavail * d.bsize < 2e9) return console.log("[Dragon] 6 donali baza: diskda joy kam"); } catch (e) {}
  const gen = path.join(DIR, "tb6gen.bin"), T = TBF6 + ".part", bad = err => { console.log("[Dragon] 6 donali baza tayyorlanmadi:", String(err.message).slice(0, 200)); fs.unlink(T, () => {}); };
  execFile(process.env.CC || "gcc", ["-O3", "-w", "-o", gen, path.join(DIR, "tb6.c"), "-lm"], { cwd: DIR, timeout: 240000 }, err => {
    if (err) return bad(err);
    const ch = execFile(gen, [TBF, T], { cwd: DIR, timeout: 3600000 }, err => {
      if (err) return bad(err);
      try { fs.renameSync(T, TBF6); } catch (e) { return bad(e); }
      console.log("[Dragon] 6 donali baza tayyor"); remap();
    });
    try { require("os").setPriority(ch.pid, 19); } catch (e) {}
  });
}
function build() {
  if (!fs.existsSync(SRC)) return failed("manba yo'q");
  if (fresh()) return selfTest();
  console.log("[Dragon] kompilyatsiya boshlandi...");
  const FL = ENGINES[EI].flags || [], T = BIN + ".part";
  const CCS = []; for (const cc of [process.env.CC, "gcc", "clang", "cc"].filter(Boolean)) { if (FL.length) CCS.push([cc, FL]); CCS.push([cc, []]); }
  (function tryCc(i) {
    if (i >= CCS.length) return failed("kompilyatsiya bo'lmadi (gcc/clang)");
    execFile(CCS[i][0], ["-O3", ...CCS[i][1], "-w", ...(ENGINES[EI].link || []), "-o", T, SRC, "-lm"], { cwd: DIR, timeout: 240000 }, err => {
      if (err) { if (err.code !== "ENOENT") console.log("[Dragon] kompilyatsiya:", String(err.message).slice(0, 200)); return tryCc(i + 1); }
      try { fs.renameSync(T, BIN); } catch (e) { return failed(e.message); }
      selfTest();
    });
  })(0);
}
build();

module.exports = {
  move,
  trainMove:(j,cb)=>BOOK_PROTOCOL?move({...j,bookTrain:TRAIN_TOKEN},cb):cb({error:'training protocol unavailable'}),
  deepMove:(j,cb)=>ENGINES[EI].v>=2?move({...j,workshop:true,freshSearch:true,deepRun:DEEP_TOKEN},cb):cb({error:'old engine'}),
  anMove:(j,cb)=>ENGINES[EI].v>=2?move({...j,workshop:true,anRun:AN_TOKEN},cb):move({...j,workshop:true},cb), anStop, _an:{kill:anKill,pid:()=>anCh&&anCh.pid},
  ldMove:(j,cb)=>move({...j,ldRun:LD_TOKEN},cb), ldPonder, ldStop, ldStat:()=>({...LDS,on:!!ldCh}), _ld:{ldThreads,kill:ldKill,pid:()=>ldCh&&ldCh.pid},
  bin: () => ready && ENGINES[EI].v >= 2 ? BIN : null,
  botBin: () => ready ? (ENGINES[EI].v === 2 ? BIN : BIN2) : null,   // oddiy botlar: 2-avlod
  isReady: () => ready,
  version: () => ENGINES[EI].v || 0,
  load: () => (cur ? 1 : 0) + queue.length,
  engStat: () => { const o = Object.assign({}, ENG, { q: queue.length, pid: child ? child.pid : 0 }); ENG.ms = ENG.n = ENG.qmax = 0; return o; }
};

if (BOOK_PROTOCOL) Opening.startWorker(module.exports);
