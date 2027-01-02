'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { memoryLimitMB, pressureGate, encoding, createCompressor } = require('../perfcontrol');
test('memory limit uses host or lower cgroup, not old 512 MB fallback', () => {
  assert.equal(memoryLimitMB(12*1024**3, ['max']), 12288);
  assert.equal(memoryLimitMB(12*1024**3, [512*1024**2]), 512);
  assert.equal(memoryLimitMB(12*1024**3, ['9223372036854771712']), 12288);
});
test('background pauses under lag and recovers after cooldown', () => {
  let t=1000; const g=pressureGate(()=>t);
  assert.equal(g.allowed(), true); g.sample(912,2982); assert.equal(g.allowed(), false);
  t+=4999; assert.equal(g.allowed(),false); t++; assert.equal(g.allowed(),true);
  g.sample(20,400); assert.equal(g.allowed(),false);
});
test('encoding respects explicit refusal and quality', () => {
  assert.equal(encoding('br;q=0, gzip'), 'gzip');
  assert.equal(encoding('gzip;q=0'), null);
  assert.equal(encoding('gzip;q=1, br;q=0.5'), 'gzip');
  assert.equal(encoding('br, gzip'), 'br');
});
test('async compression roundtrip, deduplication and bounded cache', async () => {
  const cache=new Map(), compress=createCompressor(cache,2,1024*1024);
  const input=Buffer.from('ShashkaPRO '.repeat(10000));
  const a=compress('a','gzip',input), b=compress('a','gzip',input);
  assert.equal(a,b); assert.deepEqual(zlib.gunzipSync(await a),input);
  assert.deepEqual(zlib.brotliDecompressSync(await compress('a','br',input)),input);
  await compress('b','gzip',input);
  assert.equal(cache.size,2); assert.equal(cache.has('gzip:a'),false);
});

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const crypto = require('node:crypto');
const perf = require('../perfcontrol');
const source = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
function section(s, first, last) {
  const a=s.indexOf(first), b=s.indexOf(last,a+first.length);
  assert.ok(a>=0 && b>a, first); return s.slice(a,b);
}
test('actual sendSmart uses async compression, ETag and identity responses', async () => {
  const _gzc=new Map();
  const send=vm.runInNewContext(section(source('server.js'),'function sendSmart(', 'function serveFile(')+'\nsendSmart', {_gzc,_perf:perf,_compress:perf.createCompressor(_gzc),Buffer});
  const input=Buffer.from('test ShashkaPRO '.repeat(5000));
  function req(headers, tag='asset') {
    return new Promise(resolve=>{
      let status,head;
      const res={writeHead(s,h){status=s;head=h;},end(body){resolve({status,head,body});}};
      send({headers},res,{'Content-Type':'text/plain','Cache-Control':'no-cache'},tag,()=>input);
    });
  }
  const a=await req({'accept-encoding':'br'});
  assert.equal(a.status,200);assert.equal(a.head['Content-Encoding'],'br');
  assert.deepEqual(zlib.brotliDecompressSync(a.body),input);
  const b=await req({'accept-encoding':'gzip;q=0'});
  assert.equal(b.head['Content-Encoding'],undefined);assert.deepEqual(b.body,input);
  const c=await req({'if-none-match':a.head.ETag});
  assert.equal(c.status,304);assert.equal(c.body,undefined);
});
test('actual tournament persistence skips unchanged files and preserves map serialization', async () => {
  const tournaments=new Map([['a',{id:'a',status:'reg',players:new Map([['u',1]])}],['b',{id:'b',status:'running',type:'swiss',round:2,players:new Map([['u',2]])}]]);
  const timer={};timer.self=timer;tournaments.get('b').timer=timer;
  const db={},files=[];let saves=0;
  const code=section(source('lobby.js'),'  let lastTournamentFile = null;','  try { for (const t of JSON.parse(fs.readFileSync(T_FILE')+'\nsaveTournaments';
  const save=vm.runInNewContext(code,{tReady:true,tournaments,T_FILE:'tournaments.json',_rep:(k,v)=>v instanceof Map?{__map:[...v]}:v,fs:{writeFileSync(f,s){files.push(s);},renameSync(){},promises:{writeFile:async(f,s)=>{files.push(s);}}},require:()=>({db,saveSection(key){assert.equal(key,'tSave');saves++;}}),console});
  const tick=()=>new Promise(setImmediate);save();await tick();save();await tick();
  assert.equal(files.length,1);assert.equal(saves,1);
  assert.deepEqual(JSON.parse(files[0]),[{id:'a',status:'reg',players:{__map:[['u',1]]}},{id:'b',status:'running',type:'swiss',round:2,players:{__map:[['u',2]]}}]);
  tournaments.get('a').players.set('v',2);save();await tick();
  assert.equal(files.length,2);assert.equal(saves,2);assert.equal(db.tSave,files[1]);
  // tugagan turnir: belgisi o'zgarmasa tayyor matn, o'chishda (all) hammasi yangidan
  tournaments.set('c',{id:'c',status:'finished',finishedAt:1,note:1,players:new Map()});save();await tick();tournaments.get('c').note=2;save();await tick();
  assert.equal(JSON.parse(db.tSave)[2].note,1);save(true);assert.equal(JSON.parse(db.tSave)[2].note,2);assert.equal(JSON.parse(files.at(-1))[2].note,2);
  tournaments.get('c').hiddenAt=5;tournaments.get('c').note=3;save();assert.equal(JSON.parse(db.tSave)[2].note,3);
});
test('actual async store snapshot cannot overwrite a newer synchronous snapshot', async () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sp-perf-')), FILE=path.join(dir,'players.json');
  let release, started;const written=new Promise(r=>started=r), wait=new Promise(r=>release=r);
  const db={users:{one:1}};
  const wrapped={...fs,promises:{...fs.promises,writeFile:async(...args)=>{await fs.promises.writeFile(...args);started();await wait;}}};
  const code=section(source('store.js'),'let fileGeneration = 0, backgroundWrite = null;','\nif (URL_) {')+'\n({writeFile,writeFileBackground})';
  try {
    const p=vm.runInNewContext(code,{fs:wrapped,path,FILE,db,masterClosing:false,console,dbSerialize:{run:async(kind,v)=>JSON.stringify(v)}});
    const older=p.writeFileBackground();await written;
    db.users.two=2;assert.equal(p.writeFile(),true);release();
    assert.equal(await older,false);assert.deepEqual(JSON.parse(fs.readFileSync(FILE,'utf8')),db);
  } finally {release();fs.rmSync(dir,{recursive:true,force:true});}
});
test('actual HTML cache separates normal, room, pad, embedded and theme variants', () => {
  const s=source('server.js');
  const dir='/fixture', file=dir+'/index.html', db={platformTheme:'original'};
  let reads=0;
  const base='<html><head><script src="https://telegram.org/js/telegram-web-app.js"></script></head><body></body></html>';
  const fakeFs={existsSync:f=>f===file,readFileSync(f){if(f===file){reads++;return base;}throw Error('missing');}};
  const serve=vm.runInNewContext(section(s,'function serveFile(', 'const server = http.createServer')+'\nserveFile',{
    fs:fakeFs,path,__dirname:dir,VER:'test',_htmlCache:new Map(),_cr:crypto,BLOCKED:new Set(),BOOT_API:[],Buffer,URL,process:{env:{}},require:()=>({db,swap:h=>h}),fileHash:()=>null,lazyHashes:()=>({}),sendSmart:(req,res,h,tag,getBuf)=>({html:getBuf().toString(),tag})
  });
  const normal=serve({url:'/'},{}), again=serve({url:'/?t=abc'},{});
  assert.equal(normal.tag,again.tag);assert.equal(reads,1);
  const room=serve({url:'/?room=abc'},{}), room2=serve({url:'/?room=xyz'},{});
  assert.notEqual(room.tag,normal.tag);assert.equal(room.tag,room2.tag);assert.equal(reads,2);
  assert.match(room.html,/<script src="\/roomclient\.js[^>]*defer><\/script>/);
  assert.notEqual(serve({url:'/?pad=1'},{}).tag,normal.tag);
  assert.notEqual(serve({url:'/?emb=1'},{}).tag,normal.tag);
  db.platformTheme='new';const next=serve({url:'/'},{});
  assert.notEqual(next.tag,normal.tag);assert.ok(next.html.includes('window.spPlatformTheme="new"'));
  assert.equal(reads,5);
});
