'use strict';
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const fs=require('node:fs'),path=require('node:path'),v8=require('node:v8'),assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const ser=require(path.resolve(process.cwd(),'dbserialize.js'));
if(!isMainThread){
  // Imported serializer registers its own worker handler; this isolated benchmark uses a different protocol.
  parentPort.removeAllListeners('message');
  parentPort.once('message',m=>{
    try{
      const db=m.format==='json'?JSON.parse(Buffer.from(m.data).toString('utf8')):v8.deserialize(Buffer.from(m.data));
      parentPort.postMessage({value:ser.packRows(db,m.opts)});
    }catch(e){parentPort.postMessage({error:String(e.message)});}
  });
}else{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  function fixture(){return {users:Object.fromEntries(Array.from({length:911},(_,i)=>[String(10000+i),{elo:1500,name:'Player '+i,avatar:'data:image/jpeg;base64,'+i+'A'.repeat(10000),hist:Array.from({length:100},(_,j)=>({at:j,moves:[1,2,3],winner:'draw'}))}])),puzzles:Array.from({length:20000},(_,i)=>({id:i,moves:[1,2,3]}))};}
  async function measure(fn){
    let last=performance.now(),max=0,transfer=0;
    const timer=setInterval(()=>{const t=performance.now();max=Math.max(max,t-last-5);last=t;},5);
    await sleep(30);
    const t=performance.now();let value;
    try{value=await fn(ms=>transfer=ms);}
    finally{await sleep(30);clearInterval(timer);}
    return {value,wall:Math.round(performance.now()-t-30),lag:Math.round(Math.max(0,max)),transfer:Math.round(transfer)};
  }
  function packedWorker(db,opts,format,mark){
    return new Promise((resolve,reject)=>{
      const w=new Worker(__filename);let done=false;
      const timer=setTimeout(()=>finish(Error('timeout')),45000);
      function finish(err,value){if(done)return;done=true;clearTimeout(timer);void w.terminate();err?reject(err):resolve(value);}
      w.once('error',e=>finish(e));w.once('exit',c=>finish(Error('exit '+c)));
      w.once('message',m=>m.error?finish(Error(m.error)):finish(null,m.value));
      try{
        const t=performance.now();
        const data=format==='json'?new TextEncoder().encode(JSON.stringify(db)):Uint8Array.from(v8.serialize(db));
        w.postMessage({format,data,opts},[data.buffer]);mark(performance.now()-t);
      }catch(e){finish(e);}
    });
  }
  const mibOf=d=>Math.round(Buffer.byteLength(JSON.stringify(d))/1048576*10)/10;
  (async()=>{
    const filename=process.argv[2]||'data/players.json';
    const db=filename==='--synthetic'?fixture():JSON.parse(fs.readFileSync(filename,'utf8'));
    const baseline=ser.packRows(db),opts={hashes:baseline.rows.map(([k,s,h])=>[k,h]),blobs:baseline.blobs.map(([h])=>h)};
    console.log('FIXTURE '+JSON.stringify({users:Object.keys(db.users).length,mib:Math.round(Buffer.byteLength(JSON.stringify(db))/1048576*10)/10}));
    // Compare an actual changed room/tournament checkpoint against the full
    // capture with the same persisted hashes. Does not write the database.
    const ck='rSave', oldValue=typeof db[ck]==='string'?db[ck]:'[]';
    const changed=Object.assign({},db,{[ck]:oldValue+' '});
    const subset={users:{},[ck]:changed[ck]};
    for(let round=1;round<=2;round++){
      const full=await measure(()=>ser.run('rows',changed,opts));
      const part=await measure(()=>ser.run('rows',subset,opts));
      const only=v=>v.rows.filter(([k])=>k==='s:'+ck);
      assert.deepEqual(only(part.value),only(full.value));
      console.log('CHECKPOINT '+JSON.stringify({round,full_wall_ms:full.wall,full_lag_ms:full.lag,partial_wall_ms:part.wall,partial_lag_ms:part.lag,full_mib:mibOf(changed),partial_kib:Math.round(Buffer.byteLength(JSON.stringify(subset))/1024)}));
    }
    if(process.argv.includes('--checkpoints-only'))return;
    const mode=async name=>{const old=process.env.SP_DB_TRANSFER;process.env.SP_DB_TRANSFER=name;try{return await ser.run('rows',db,opts);}finally{if(old===undefined)delete process.env.SP_DB_TRANSFER;else process.env.SP_DB_TRANSFER=old;}};
    const methods=[['split-json',()=>mode('split')],['cooperative',()=>mode('cooperative')],['sync',()=>ser.packRows(db,opts)],['current-worker',async()=>{const old=process.env.SP_DB_TRANSFER;process.env.SP_DB_TRANSFER='clone';try{return await ser.run('rows',db,opts);}finally{if(old===undefined)delete process.env.SP_DB_TRANSFER;else process.env.SP_DB_TRANSFER=old;}}],['json-transfer',mark=>packedWorker(db,opts,'json',mark)],['v8-transfer',mark=>packedWorker(db,opts,'v8',mark)]];
    for(let i=0;i<2;i++){
      for(const [method,fn] of methods){
        const m=await measure(fn);assert.deepEqual(m.value,ser.packRows(db,opts));
        console.log('COMPARE '+JSON.stringify({round:i+1,method,wall_ms:m.wall,main_lag_ms:m.lag,encode_and_transfer_ms:m.transfer}));
      }
      methods.reverse();
    }
  })().catch(e=>{console.error(e.message);process.exitCode=1;});
}
