'use strict';
// Dragonning Lidraughts matchi: soxta server bilan to'liq — kalit, IDF juftligi, rang almashish, efir xonasi, arxiv, rad etish
const test = require('node:test'), assert = require('node:assert/strict'), { spawnSync } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
function run(body) {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'ldm-'));
  const js = `(async()=>{const S=require(${JSON.stringify(path.join(ROOT, 'tests/ldmock.cjs'))})({maxPlies:26});const port=await S.listen();Object.assign(process.env,{LIDRAUGHTS_HOST:'127.0.0.1',LIDRAUGHTS_PORT:String(port),LIDRAUGHTS_HTTP:'1',LIDRAUGHTS_TOKEN:''});
  const wait=ms=>new Promise(r=>setTimeout(r,ms)),until=async(f,ms)=>{for(let t=Date.now();Date.now()-t<ms;){const v=f();if(v)return v;await wait(40)}throw Error('kutish tugadi: '+f+' '+JSON.stringify(M.view().m)+' '+S.log)};
  const clients=new Map(),got={};const api=require('./rooms.js').createRooms({clients,send:(w,d)=>(got[w]=got[w]||[]).push(JSON.parse(JSON.stringify(d))),onFinish(){out.fin=(out.fin||0)+1}});const M=require('./ldmatch.js');M.setRooms(api);
  const join=(u,id)=>{const c={id:u,ws:u};clients.set(u,c);api.handle(c,{type:'roomJoin',roomId:id,guestId:u,name:u});return c};
  const req=(p,b)=>new Promise(r=>M.http({method:b?'POST':'GET',headers:{'x-init-data':'a'}},null,p,{send:(x,s,j)=>r({s,j}),verifyInitData:()=>({id:'777'}),readBody:(q,n,cb)=>cb(JSON.stringify(b))}));
  const out={};try{${body}}catch(e){out.err=e.stack}console.log('NATIJA'+JSON.stringify(out));process.exit()})()`;
  const r = spawnSync(process.execPath, ['-e', js], { cwd: ROOT, timeout: 110000, maxBuffer: 1e8, env: { ...process.env, ADMIN_IDS: '777', DATABASE_URL: '', BOT_TOKEN: '', LDM_TICK: '150', LDM_WAIT: '700', LDM_BACK: '900', ARCHIVE_DIR: path.join(D, 'a'), DB_FILE: path.join(D, 'p.json') } });
  const l = r.stdout.toString().split('\n').find(x => x.startsWith('NATIJA')); assert(l, r.stdout.toString().slice(-1500) + r.stderr); fs.rmSync(D, { recursive: true, force: true }); const o = JSON.parse(l.slice(6)); o.efir = r.stdout.toString().split('\n').filter(x => x.includes('[efir]')); assert(!o.err, o.err + r.stdout.toString().slice(-1500)); return o;
}
const TOK = `out.bad=await req('/api/ld/adm/token',{t:'lip_xatokalit000'});out.nokey=await req('/api/ld/adm/start',{opp:'coletteBOT',tc:'1+1',pos:'std',n:2});out.tok=await req('/api/ld/adm/token',{t:'lip_togrikalit123'});`;
test('IDF match: har pozitsiya oq va qorada, efir va arxiv', { timeout: 120000 }, () => {
  const o = run(TOK + `out.st=await req('/api/ld/adm/start',{opp:'coletteBOT',tc:'1+1',pos:'idf',ids:['VII-3','XIX-14','YO-1'],pub:true});
    const rm=await until(()=>{const v=M.view().m;return v.room&&api.get(v.room)&&api.get(v.room).moves.length>4&&v.room},30000);const f=join('viewer1234',rm);const s=got.viewer1234.find(x=>x.type==='roomState');
    out.snap={w:s.white,b:s.black,op:s.opening&&s.opening.id,n:s.moves.length};out.live=M.live();const k=got.viewer1234.length;await until(()=>got.viewer1234.slice(k).filter(x=>x.type==='roomMove').length>3||api.get(rm).finished,20000);
    api.handle(f,{type:'roomLive'});out.list=got.viewer1234.filter(x=>x.type==='roomLive').pop().list.length;
    await until(()=>!M.view().m.on,90000);out.m=M.view().m;out.ch=S.chal;out.log=S.log;out.live2=M.live();out.games=M.pubGames();out.res=api.results.length;
    const A=require('./gamearchive');out.arc=[];for(const g of out.m.games){const a=await A.find(g.key);out.arc.push(a&&{o:!!a.o,n:a.m.length})}`);
  assert.equal(o.bad.s, 400); assert.equal(o.nokey.s, 400); assert.equal(o.tok.s, 200, JSON.stringify(o.tok)); assert(!JSON.stringify(o.tok).includes('lip_'), 'kalit qaytarilmaydi');
  assert.equal(o.st.j.m.n, 4); assert.equal(o.live.on, 1); assert.equal(o.live.g.bd.length, 64); assert.equal(o.live2.on, 0); assert(o.list >= 1);
  assert.deepEqual(o.m.games.map(g => g.p), ['VII-3', 'VII-3', 'XIX-14', 'XIX-14']); assert.deepEqual(o.m.games.map(g => g.c), ['w', 'b', 'w', 'b']);
  assert.equal(o.ch.length, 2); assert(o.ch.every(c => c.micro && c.variant === 'russian' && c.limit === 60 && c.inc === 1 && c.rated === 'true')); assert.deepEqual(o.log, []);
  assert.deepEqual(o.efir, []); assert.equal(o.m.w + o.m.d + o.m.l, 4); assert.equal(o.arc.length, 4); assert(o.arc.every(a => a && a.o && a.n > 5), JSON.stringify(o.arc) + JSON.stringify(o.m.games)); assert.equal(o.games[0].games.length, 4); assert(!o.fin, 'reytingga tegmaydi'); assert.equal(o.res, 0);
});
test('standart match: ranglar almashadi, yopiq efirni begona ko\'rmaydi, istalgan son', { timeout: 120000 }, () => {
  const o = run(TOK + `out.e=[];for(const j of [{n:0},{n:201},{n:3,opp:'begona'},{n:3,tc:'99+99'}])out.e.push((await req('/api/ld/adm/start',Object.assign({opp:'Adder',tc:'1+0',pos:'std'},j))).s);
    await req('/api/ld/adm/start',{opp:'Adder',tc:'1+0',pos:'std',n:3,pub:false});const rm=await until(()=>M.view().m.room,20000);join('viewer1234',rm);out.v=got.viewer1234.map(x=>x.type);out.live=M.live();const f=join('viewer5678','boshqa1');api.handle(f,{type:'roomLive'});out.list=got.viewer5678.find(x=>x.type==='roomLive').list.length;
    await until(()=>!M.view().m.on,90000);out.m=M.view().m;out.pub=M.pubGames().length;out.log=S.log;`);
  assert.deepEqual(o.e, [400, 400, 400, 400]); assert(!o.v.includes('roomState')); assert.equal(o.live.on, 0); assert.equal(o.list, 0); assert.equal(o.pub, 0);
  assert.deepEqual(o.m.games.map(g => g.c), ['w', 'b', 'w']); assert.deepEqual(o.log, []); assert.equal(o.m.note, 'Match tugadi');
});
test('raqib rad etsa yoki javob bermasa match to\'xtaydi va sababi yoziladi', { timeout: 120000 }, () => {
  const o = run(TOK + `require('./ldmatch.js');const F=Date.now;let sh=0;Date.now=()=>F()+sh;S.decline=true;await req('/api/ld/adm/start',{opp:'sarmat777',tc:'1+1',pos:'idf',n:2});await until(()=>{sh+=300;return !M.view().m.on},60000);out.a=M.view().m;S.decline=false;S.ignore=true;const n=S.chal.length;out.n=n;
    await req('/api/ld/adm/start',{opp:'sarmat777',tc:'1+1',pos:'std',n:2});await until(()=>{sh+=300;return !M.view().m.on},60000);out.b=M.view().m;`);
  assert.equal(o.n, 5); assert.match(o.a.note, /rad etdi.*Standart/); assert.match(o.b.note, /javob bermadi/); assert.equal(o.b.games.length, 0);
});
test('780 pozitsiyaning hammasi FEN ga o\'girilib, qayta taniladi', () => {
  const o = run(`const I=require('./idf780.js'),t=M._t;out.bad=I.filter(x=>{const b=t.boardOf(t.fenOf(x));return b.s+b.side!==t.kOf(x)}).map(x=>x.id);out.n=I.length;`);
  assert.equal(o.n, 780); assert.deepEqual(o.bad, []);
});
