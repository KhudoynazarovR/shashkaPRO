'use strict';
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const crypto=require('node:crypto');
const {performance}=require('node:perf_hooks');
const BAD=/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]|\u0000/g;
function clean(s){return BAD.test(s)?(BAD.lastIndex=0,s.replace(BAD,'')):(BAD.lastIndex=0,s);}
const digest=s=>crypto.createHash('sha1').update(s).digest('hex');
function bucketOf(id,ub){let h=0;const s=String(id);for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h%ub;}
function packRows(db,opts={}){
  const ub=opts.ub||16, hashes=new Map(opts.hashes||[]), known=new Set(opts.blobs||[]);
  const seen=new Map(), blobs=new Map(), rows=[];
  function pack(v){return JSON.stringify(v,(k,x)=>{
    if(typeof x==='string')x=clean(x);
    if(typeof x==='string'&&x.length>1500&&x.startsWith('data:')){
      let h=seen.get(x);if(!h){h=digest(x);seen.set(x,h);}
      if(!known.has(h))blobs.set(h,JSON.stringify(x));
      return '@@blob:'+h;
    }
    return x;
  });}
  function row(k,v){const s=pack(v),h=digest(s);if(hashes.get(k)!==h)rows.push([k,s,h]);}
  const keys=Object.keys(db).filter(k=>k!=='users'&&db[k]!==undefined);
  for(const k of keys)row('s:'+k,db[k]);
  const users=Object.keys(db.users),buckets=Array.from({length:ub},()=>({}));
  for(const id of users)buckets[bucketOf(id,ub)][id]=db.users[id];
  for(let i=0;i<ub;i++)row('u:'+i,buckets[i]);
  return {keys,rows,blobs:[...blobs],nUsers:users.length,puzzles:(db.puzzles||[]).length};
}
function execute({kind,db,opts}){
  if(kind==='rows')return packRows(db,opts);
  if(kind==='snapshot')return JSON.stringify(db);
  throw Error('Unknown database serialization job');
}

// Capture one logical point in time before yielding. Strings (including avatars)
// are immutable: copy only the JSON container graph, not their bytes.
function capture(value, active = new Set()) {
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') throw Error('Non-JSON snapshot');
    return value;
  }
  const array = Array.isArray(value), proto = Object.getPrototypeOf(value);
  if ((!array && proto !== Object.prototype && proto !== null) || active.has(value) || typeof value.toJSON === 'function') throw Error('Non-plain snapshot');
  active.add(value);
  const out = array ? new Array(value.length) : Object.create(null);
  for (const k of Object.keys(value)) {
    const d = Object.getOwnPropertyDescriptor(value,k);
    if (!d || !('value' in d)) throw Error('Accessor snapshot');
    out[k] = capture(d.value,active);
  }
  active.delete(value);
  return out;
}
// Encode small pieces, yielding to timers and WebSockets between batches.
function* jsonParts(v) {
  if (v === null || typeof v !== 'object') { yield JSON.stringify(v) ?? 'null'; return; }
  if (Array.isArray(v)) {
    yield '[';
    for (let i=0;i<v.length;i++) { if(i) yield ','; yield* jsonParts(v[i]); }
    yield ']'; return;
  }
  yield '{'; let first=true;
  for (const k of Object.keys(v)) {
    if (v[k] === undefined) continue;
    if (!first) yield ','; first=false;
    yield JSON.stringify(k); yield ':'; yield* jsonParts(v[k]);
  }
  yield '}';
}
async function sendChunks(worker, snapshot, kind, opts, alive) {
  let parts=[], chars=0, since=performance.now(), max=0, count=0;
  const flush=()=>{
    if (!parts.length) return;
    const data=new TextEncoder().encode(parts.join(''));
    worker.postMessage({format:'chunk',data},[data.buffer]);
    parts=[]; chars=0;
  };
  worker.postMessage({format:'begin'});
  for(const part of jsonParts(snapshot)) {
    if(!alive()) return;
    parts.push(part); chars+=part.length;
    if(chars>=262144 || (++count%512===0 && performance.now()-since>=8)) {
      flush(); max=Math.max(max,performance.now()-since);
      await new Promise(setImmediate); since=performance.now();
    }
  }
  if(!alive()) return;
  flush(); max=Math.max(max,performance.now()-since);
  worker.postMessage({format:'end',kind,opts});
  if(max>50) console.log('[db-perf] '+kind+' max transfer slice '+Math.round(max)+' ms');
}


// A native JSON snapshot is faster for history-heavy databases. Split only
// the UTF-8 encoding/transfer, keeping the snapshot consistent across yields.
async function sendJsonChunks(worker, json, kind, opts, alive) {
  const encoder=new TextEncoder(), size=262144;
  worker.postMessage({format:'begin'});
  for(let i=0;i<json.length;) {
    if(!alive()) return;
    let end=Math.min(json.length,i+size);
    const c=json.charCodeAt(end-1);
    if(end<json.length && c>=0xd800 && c<=0xdbff) end++;
    const data=encoder.encode(json.slice(i,end));
    worker.postMessage({format:'chunk',data},[data.buffer]);
    i=end;
    if(i<json.length) await new Promise(setImmediate);
  }
  if(alive()) worker.postMessage({format:'end',kind,opts});
}
// Tezkor nusxa: bir lahzada (sinxron) olinadi, lekin o'zgarmaydigan katta qismlar qayta hisoblanmaydi:
//  - users[x].arch dagi tugagan o'yinlar matni eslab qolinadi (GAME; biror maydoni yoki yurishlar soni o'zgarsa qayta yasaladi);
//  - uzun satrlar (rasm, tSave…) shu yerda o'girilmaydi, { s } bo'lib o'tadi — satr o'zgarmas, uni sendParts bo'lib-bo'lib yuboradi.
const GAME=new WeakMap(), LONG=65536;
const KEYS=new Map(), keyText=k=>{ let t=KEYS.get(k); if(t===undefined) { t=JSON.stringify(k)+':'; if(KEYS.size<20000) KEYS.set(k,t); } return t; };
function gameText(g) {
  if(!g || typeof g!=='object' || !Array.isArray(g.m)) return JSON.stringify(g) ?? 'null';
  const c=GAME.get(g); let n=0; for(const k in g) { n++; if(c && k!=='m') { const v=g[k]; if((v!==null && typeof v==='object') || c.v[k]!==v) { n=-1; break; } } }
  if(c && n===c.n && c.m===g.m && c.len===g.m.length) return c.t;
  const t=JSON.stringify(g); let flat=true; n=0; for(const k in g) { n++; if(k!=='m' && g[k]!==null && typeof g[k]==='object') flat=false; }
  if(flat) GAME.set(g,{m:g.m,len:g.m.length,n,v:{...g,m:0},t});   // ichida boshqa obyekt bo'lsa eslab qolinmaydi
  return t;
}
// arch ro'yxatining o'zi: tarkibi (uzunligi, birinchi va oxirgi o'yini) o'zgarmagan bo'lsa tayyor matn; har 8-saqlashda o'yinlar bittalab tekshiriladi
const ARCH=new WeakMap(); let turn=0;
function archText(a) {
  const n=a.length, c=ARCH.get(a);
  if(c && c.n===n && c.a===a[0] && c.z===a[n-1] && --c.left>0 && (!n || gameText(a[0])===c.t0)) return c.t;
  const L=a.map(gameText), t='['+L.join(',')+']'; ARCH.set(a,{n,a:a[0],z:a[n-1],t,t0:L[0],left:4+(turn=(turn+1)%8)}); return t;
}
// rasm (data:…;base64) — o'girish kerak bo'lmagan satr; tekshiruvi bir marta
const SAFE=new Set();
function safeImage(v) { if(v.length<1500 || !v.startsWith('data:')) return false; if(SAFE.has(v)) return true; if(!/^[\x20\x21\x23-\x5b\x5d-\x7e]*$/.test(v)) return false; if(SAFE.size>50000) SAFE.clear(); SAFE.add(v); return true; }
function plain(o) { if(!o||typeof o!=='object'||Array.isArray(o)||typeof o.toJSON==='function') return false; const p=Object.getPrototypeOf(o); return p===Object.prototype||p===null; }
function fastParts(db) {
  const out=[]; let buf='';
  const long=s=>{ if(buf){out.push(buf);buf='';} out.push({s}); };
  function value(v,depth,key) {   // undefined — JSON.stringify kabi tashlab ketiladi
    if(typeof v==='string') { if(v.length>LONG) long(v); else if(safeImage(v)) buf+='"'+v+'"'; else buf+=JSON.stringify(v); return; }
    if(depth>0 && plain(v)) {
      let first=true; buf+='{';
      for(const k of Object.keys(v)) {
        const x=v[k]; if(x===undefined||typeof x==='function'||typeof x==='symbol') continue;
        if(!first) buf+=','; first=false; buf+=keyText(k); value(x,k==='users'&&depth===3?2:depth===3?1:depth-1,k);
        if(buf.length>LONG) { out.push(buf); buf=''; }
      }
      buf+='}'; return;
    }
    if(key==='arch' && Array.isArray(v)) { buf+=archText(v); return; }
    buf+=JSON.stringify(v) ?? 'null';
  }
  value(db,3,''); if(buf) out.push(buf);
  return out;
}
async function sendParts(worker, parts, kind, opts, alive) {
  const encoder=new TextEncoder(), size=262144; let hold='';
  const post=async t=>{ const data=encoder.encode(t); worker.postMessage({format:'chunk',data},[data.buffer]); await new Promise(setImmediate); };
  worker.postMessage({format:'begin'});
  for(const p of parts) {
    if(!alive()) return;
    if(typeof p==='string') { hold+=p; if(hold.length>=size) { const t=hold; hold=''; await post(t); } continue; }
    if(hold) { const t=hold; hold=''; await post(t); }
    await post('"');
    for(let i=0;i<p.s.length;) {
      if(!alive()) return;
      let end=Math.min(p.s.length,i+size); const c=p.s.charCodeAt(end-1); if(end<p.s.length && c>=0xd800 && c<=0xdbff) end++;
      await post(JSON.stringify(p.s.slice(i,end)).slice(1,-1)); i=end;
    }
    await post('"');
  }
  if(hold) await post(hold);
  if(alive()) worker.postMessage({format:'end',kind,opts});
}
// ---- Faqat o'zgargan qismni saqlash (runInc) ----
// Har saqlashda hamma o'yinchi va bo'lim matni bir lahzada olinib, oldingisi bilan solishtiriladi; alohida oqimga faqat o'zgargani boradi.
// Oqim qolganlarining tayyor matnini eslab turadi, shuning uchun natija packRows(db) bilan bir xil. Har 10 daqiqada va har xatodan keyin hammasi boshidan.
// Eski yo'lga qaytish: SP_DB_INC=0.
const FULL_MS=600000;
// matn ichida katta satrlar o'rnida belgi turadi (JSON matnida bunday belgi uchramaydi): \x01 — tayyor (rasm), \x02 — o'girish kerak, \x03 — o'yinlar matni
function unit(v,depth,key,refs) {
  if(typeof v==='string') { if(safeImage(v)) { refs.push(v); return '\x01'; } if(v.length>LONG) { refs.push(v); return '\x02'; } return JSON.stringify(v); }
  if(depth>0 && plain(v)) {
    let t='{', first=true;
    for(const k of Object.keys(v)) { const x=v[k]; if(x===undefined||typeof x==='function'||typeof x==='symbol') continue; t+=(first?'':',')+keyText(k)+unit(x,depth-1,k,refs); first=false; }
    return t+'}';
  }
  if(key==='arch' && Array.isArray(v)) { refs.push(archText(v)); return '\x03'; }
  return JSON.stringify(v) ?? 'null';
}
function unitParts(u,out) {
  let n=0, from=0; const t=u.t;
  for(let i=0;n<u.r.length;i++) { const c=t.charCodeAt(i); if(c>3) continue; if(i>from) out.push(t.slice(from,i)); from=i+1; const x=u.r[n++]; if(c===2) out.push({s:x}); else if(c===1) out.push('"',x,'"'); else out.push(x); }
  if(from<t.length) out.push(t.slice(from));
}
function sameUnit(a,b) { if(!a||a.r.length!==b.r.length||a.t!==b.t) return false; for(let i=0;i<a.r.length;i++) if(a.r[i]!==b.r[i]) return false; return true; }
const live=v=>v!==undefined&&typeof v!=='function'&&typeof v!=='symbol';
const INC={worker:null,busy:false,u:new Map(),s:new Map(),ids:[],at:0,last:null};
function resetInc() { INC.u.clear(); INC.s.clear(); INC.ids=[]; INC.at=0; }
function dropWorker() { const w=INC.worker; INC.worker=null; resetInc(); if(w) void w.terminate(); }
// Server oqimi uzoq band bo'lmasin: har SLICE ms dan keyin navbat boshqalarga (yurishlar, xabarlar) beriladi. Bitta o'yinchi yoki bo'lim doim yaxlit olinadi;
// ular orasida o'zgargani keyingi saqlashda (10 s) ketadi, chunki har saqlash hamma matnni qaytadan solishtiradi. Yaxlit (eski) yo'l: SP_DB_SLICE=0.
const SLICE=Number(process.env.SP_DB_SLICE ?? 8);
function pacer() {
  let t=performance.now(), max=0, name='';
  return {
    async step(k) { const ms=performance.now()-t; if(ms>max) { max=ms; name=k; } if(SLICE>0&&ms>=SLICE) { await new Promise(setImmediate); t=performance.now(); } else if(SLICE<=0) return; },
    get max() { return max; }, get name() { return name; }
  };
}
async function coParts(db,pace) {   // JSON.stringify(db) bilan bir xil matn, bo'lib-bo'lib
  const out=[]; let first=true;
  const add=(k,v)=>{ const r=[], u={t:unit(v,1,k,r),r}; out.push((first?'':',')+JSON.stringify(k)+':'); first=false; unitParts(u,out); };
  out.push('{');
  for(const k of Object.keys(db)) {
    if(!live(db[k])) continue;
    if(k!=='users'||!plain(db[k])) { add(k,db[k]); await pace.step(k); continue; }
    out.push((first?'':',')+'"users":{'); first=true;
    for(const id of Object.keys(db.users)) { if(!live(db.users[id])) continue; add(id,db.users[id]); await pace.step('users'); }
    out.push('}'); first=false;
  }
  out.push('}'); return out;
}
async function diff(db,pace) {
  const reset=!INC.at||Date.now()-INC.at>FULL_MS; if(reset) { resetInc(); INC.at=Date.now(); }
  const out=[]; let sent=0;
  const scan=async(o,old,skip)=>{
    const keys=[]; let first=true;
    for(const k of Object.keys(o)) {
      if(k===skip||!live(o[k])) continue; keys.push(k);
      const r=[], u={t:unit(o[k],1,k,r),r}; if(sameUnit(old.get(k),u)) { await pace.step(skip?k:'users'); continue; }
      old.set(k,u); out.push((first?'':',')+JSON.stringify(k)+':'); first=false; unitParts(u,out); sent++; await pace.step(skip?k:'users');
    }
    if(old.size!==keys.length) { const now=new Set(keys); for(const k of old.keys()) if(!now.has(k)) old.delete(k); }
    return keys;
  };
  out.push('{"s":{'); const keys=await scan(db,INC.s,'users');
  out.push('},"u":{'); const ids=await scan(db.users,INC.u); out.push('}}');
  const same=!reset&&ids.length===INC.ids.length&&ids.every((x,i)=>x===INC.ids[i]); INC.ids=ids;
  return {out,sent,extra:{reset,keys,ids:same?null:ids}};
}
async function runInc(db,opts={}) {
  if(process.env.SP_DB_INC==='0'||process.env.SP_DB_WORKER==='0'||INC.busy) return run('rows',db,opts);
  INC.busy=true; const start=performance.now();
  try {
    const pace=pacer(), d=await diff(db,pace), ms=performance.now()-start;
    const value=await new Promise((resolve,reject)=>{
      let done=false; const w=INC.worker||(INC.worker=new Worker(__filename));
      const finish=(err,v)=>{ if(done) return; done=true; clearTimeout(timer); w.off('message',msg); w.off('error',bad); w.off('exit',bad); w.unref(); err?reject(err):resolve(v); };
      const msg=m=>m.ok?finish(null,m.value):finish(Error(m.error)), bad=e=>finish(e instanceof Error?e:Error('Serialization worker exited: '+e));
      const timer=setTimeout(()=>finish(Error('Serialization worker timeout')),30000);
      w.ref(); w.on('message',msg); w.on('error',bad); w.on('exit',bad);
      sendParts(w,d.out,'inc',{...opts,...d.extra},()=>!done).catch(finish);
    });
    INC.last={sent:d.sent,ms,max:pace.max,total:performance.now()-start,reset:d.extra.reset};
    if(pace.max>50) console.log('[db-perf] inc eng uzun bo‘lak '+Math.round(pace.max)+' ms ('+pace.name+'), jami '+Math.round(ms)+' ms, '+d.sent+' qism');
    return value;
  } catch(e) {
    dropWorker(); console.log('[db-perf] inc xato, eski yo‘l: '+e.message);
    return run('rows',db,opts);
  } finally { INC.busy=false; }
}
// oqim tomoni: P.u / P.s — kalit -> {p: tayyor matn, b: ichidagi rasmlar}
const P={u:new Map(),s:new Map(),ids:[],buckets:[],h:new Map()};
function applyInc(d,o) {
  const ub=o.ub||16, hashes=new Map(o.hashes||[]), known=new Set(o.blobs||[]), blobs=new Map(), rows=[], dirty=new Set();
  if(o.reset) { P.u.clear(); P.s.clear(); P.h.clear(); P.ids=[]; P.buckets=[]; }
  const pack=v=>{ const b=[]; const p=JSON.stringify(v,(k,x)=>{
    if(typeof x==='string') { x=clean(x); if(x.length>1500&&x.startsWith('data:')) { const h=digest(x); b.push(h); if(!known.has(h)) blobs.set(h,JSON.stringify(x)); return '@@blob:'+h; } }
    return x; }); return {p,b}; };
  for(const k of Object.keys(d.s)) { P.s.set(k,pack(d.s[k])); P.h.delete('s:'+k); }
  for(const id of Object.keys(d.u)) { P.u.set(id,pack(d.u[id])); dirty.add(bucketOf(id,ub)); }
  if(o.ids) {
    const old=P.buckets; P.ids=o.ids; P.buckets=Array.from({length:ub},()=>[]); for(const id of o.ids) P.buckets[bucketOf(id,ub)].push(id);
    for(let i=0;i<ub;i++) if(!old[i]||old[i].length!==P.buckets[i].length||old[i].some((x,j)=>x!==P.buckets[i][j])) dirty.add(i);
    if(P.u.size!==o.ids.length) { const now=new Set(o.ids); for(const id of P.u.keys()) if(!now.has(id)) P.u.delete(id); }
  }
  const row=(k,make)=>{ let s, h=P.h.get(k); if(!h) { s=make(); h=digest(s); P.h.set(k,h); } if(hashes.get(k)!==h) rows.push([k,s??make(),h]); };
  const check=e=>{ if(!e) throw Error('kesh to‘liq emas'); for(const h of e.b) if(!known.has(h)&&!blobs.has(h)) throw Error('rasm keshda yo‘q'); return e.p; };
  for(const k of o.keys) { check(P.s.get(k)); row('s:'+k,()=>P.s.get(k).p); }
  if(P.s.size!==o.keys.length) { const now=new Set(o.keys); for(const k of P.s.keys()) if(!now.has(k)) { P.s.delete(k); P.h.delete('s:'+k); } }
  for(const id of P.ids) check(P.u.get(id));
  for(const i of dirty) P.h.delete('u:'+i);
  for(let i=0;i<ub;i++) row('u:'+i,()=>'{'+P.buckets[i].map(id=>JSON.stringify(id)+':'+P.u.get(id).p).join(',')+'}');
  let pz=0; if(P.s.has('puzzles')) { if('puzzles' in d.s) P.pz=(d.s.puzzles||[]).length; pz=P.pz||0; }
  return {keys:o.keys,rows,blobs:[...blobs],nUsers:P.ids.length,puzzles:pz};
}
let jobs=0;
async function run(kind,db,opts={}){
  const start=performance.now();
  if(process.env.SP_DB_WORKER==='0')return execute({kind,db,opts});
  // At most two concurrent jobs (one database save and one file snapshot).
  // Rare backup callers wait for a slot; no unbounded worker creation.
  while(jobs>=2)await new Promise(r=>setTimeout(r,25));
  jobs++;
  let worker;
  try{
    return await new Promise((resolve,reject)=>{
      let timer,done=false;
      const finish=(err,value)=>{if(done)return;done=true;clearTimeout(timer);if(worker)void worker.terminate();err?reject(err):resolve(value);};
      try{
        worker=new Worker(__filename);
        worker.once('error',e=>finish(e));
        worker.once('exit',code=>finish(Error('Serialization worker exited: '+code)));
        worker.once('message',m=>m.ok?finish(null,m.value):finish(Error(m.error)));
        timer=setTimeout(()=>finish(Error('Serialization worker timeout')),30000);
        const t=performance.now();
        // Contabo's real-data benchmark favors JSON + transferable bytes for row packing.
        // Keep the full-object snapshot protocol for other jobs and an emergency override.
        if(process.env.SP_DB_TRANSFER==='cooperative'){
          let snapshot;
          try { snapshot=capture(db); } catch(e) {
            // Non-plain data keeps the previous compatibility path.
            worker.postMessage({kind,db,opts}); return;
          }
          const captureMs=performance.now()-t;
          if(captureMs>50) console.log('[db-perf] '+kind+' capture '+Math.round(captureMs)+' ms');
          sendChunks(worker,snapshot,kind,opts,()=>!done).catch(e=>finish(e));
        }else if(!process.env.SP_DB_TRANSFER){   // odatiy yo'l; eskisiga qaytish: SP_DB_TRANSFER=split
          const pace=pacer();
          (SLICE>0&&opts.co?coParts(db,pace):Promise.resolve(fastParts(db))).then(parts=>{
            if(pace.max>50) console.log('[db-perf] '+kind+' eng uzun bo‘lak '+Math.round(pace.max)+' ms ('+pace.name+')');
            return sendParts(worker,parts,kind,opts,()=>!done);
          }).catch(e=>finish(e));
        }else if(process.env.SP_DB_TRANSFER!=='clone' && process.env.SP_DB_TRANSFER!=='json'){
          const json=JSON.stringify(db);
          const encodeMs=performance.now()-t;
          if(encodeMs>50) console.log('[db-perf] '+kind+' JSON capture '+Math.round(encodeMs)+' ms');
          sendJsonChunks(worker,json,kind,opts,()=>!done).catch(e=>finish(e));
        }else if(kind==='rows' && process.env.SP_DB_TRANSFER!=='clone'){
          const data=new TextEncoder().encode(JSON.stringify(db));
          worker.postMessage({kind,format:'json',data,opts},[data.buffer]);
        }else worker.postMessage({kind,db,opts});
        const clone=performance.now()-t;
        if(clone>100)console.log('[db-perf] '+kind+' snapshot transfer '+Math.round(clone)+' ms');
      }catch(e){finish(e);}
    });
  }catch(e){
    // Preserve previous durability behavior when worker startup or cloning fails.
    console.log('[db-perf] '+kind+' worker failed; synchronous compatibility fallback: '+e.name);
    return execute({kind,db,opts});
  }finally{
    jobs--;const ms=performance.now()-start;
    if(ms>300)console.log('[db-perf] '+kind+' total '+Math.round(ms)+' ms');
  }
}
if(!isMainThread&&parentPort){
  let chunks=null;
  parentPort.on('message',m=>{
    try{
      if(m.format==='begin'){chunks=[];return;}
      if(m.format==='chunk'){chunks.push(Buffer.from(m.data));return;}
      if(m.format==='end'){m.db=JSON.parse(Buffer.concat(chunks).toString('utf8'));chunks=null;}
      if(m.format==='json')m.db=JSON.parse(Buffer.from(m.data).toString('utf8'));
      parentPort.postMessage({ok:true,value:m.kind==='inc'?applyInc(m.db,m.opts):execute(m)});
    }
    catch(e){chunks=null;parentPort.postMessage({ok:false,error:String(e.message)});}
  });
}
module.exports={coParts,pacer,runInc,resetInc,incLast:()=>INC.last,fastParts,packRows,run,bucketOf,capture,jsonParts};
