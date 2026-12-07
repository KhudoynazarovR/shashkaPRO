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
        if(kind==='rows' && process.env.SP_DB_TRANSFER!=='clone'){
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
if(!isMainThread&&parentPort)parentPort.once('message',m=>{
  try{
    if(m.format==='json')m.db=JSON.parse(Buffer.from(m.data).toString('utf8'));
    parentPort.postMessage({ok:true,value:execute(m)});
  }
  catch(e){parentPort.postMessage({ok:false,error:String(e.message)});}
});
module.exports={packRows,run,bucketOf};
