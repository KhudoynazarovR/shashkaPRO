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
  const r = spawnSync(process.execPath, ['-e', js], { cwd: ROOT, timeout: 110000, maxBuffer: 1e8, env: { ...process.env, ADMIN_IDS: '777', DATABASE_URL: '', BOT_TOKEN: '', LDM_TICK: '150', LDM_WAIT: '700', LDM_BACK: '900', LDM_IMP: '600000', LDM_GAP: '5', LD_IDLE: '2500', ARCHIVE_DIR: path.join(D, 'a'), DB_FILE: path.join(D, 'p.json') } });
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

test('Lidraughts natijani oqimda yubormasa ham hisob, rang, arxiv va xona to\'g\'ri', { timeout: 120000 }, () => {
  const o = run(TOK + `S.silent=true;await req('/api/ld/adm/start',{opp:'Adder',tc:'1+0',pos:'std',n:3,pub:false});await until(()=>!M.view().m.on,90000);out.m=M.view().m;out.open=[...api.rooms.values()].filter(r=>!r.finished).length;
    const A=require('./gamearchive');out.n=[];for(const g of out.m.games)out.n.push((await A.find(g.key)||{m:[]}).m.length);out.bots=(await A.list('bots','1')).list.map(g=>g.w+'-'+g.b);out.mine=(await A.list('mine','1')).list.length;`);
  assert.equal(o.m.note, 'Match tugadi'); assert.deepEqual(o.m.games.map(g => g.c), ['w', 'b', 'w']); assert.equal(o.open, 0); assert(o.n.every(n => n > 5), 'yopiq efir ham saqlanadi ' + o.n); assert.equal(o.bots.length, 3); assert.equal(o.mine, 0);
});
test('bugungi match o\'yinlari arxivga tiklanadi: bir marta, begona raqib va eski o\'yinlarsiz', { timeout: 60000 }, () => {
  const o = run(TOK + `const mk=(id,who,end,num,fen,st)=>S.games[id]={id,o:{who},me:1,num:num.split(' '),status:st||'draw',end,inc:1000,limit:60000,fen:fen||'startpos',moves:[]};const n=Date.now();await until(()=>require('./lidraughts.js').status().on,9000);
    mk('bugun001','coletteBOT',n-1000,'22-18 10-15 25-22 7-10 23-19 9-13 27-23 6-9 30-25 9-14 18x9 13x6 21-17');mk('begona01','odamzod',n-1000,'22-18 10-15');mk('eskii001','Adder',n-3*864e5,'22-18 10-15');mk('bekor001','Adder',n-900,'22-18','','aborted');
    out.a=await M.importToday();out.s=S.since;out.t0=M._t.today0(n);out.b=await M.importToday();const L=(await require('./gamearchive').list('bots','1')).list;out.l=L.map(g=>[g.w,g.b,g.tc,g.m.length]);`);
  assert.equal(o.a, 1); assert.equal(o.b, 0); assert.equal(o.s >= o.t0 - 36e5, true); assert.deepEqual(o.l, [['DragonBOT', 'coletteBOT', '1+1', 13]]);
  assert.equal(new Date(o.t0 + 18e6).toISOString().slice(11, 19), '00:00:00');
});
test('uzilgan efir xonasi osilib qolmaydi, dvigatel matchi arxiv ko\'rinishiga o\'tadi', { timeout: 60000 }, () => {
  const o = run(`const st=(x)=>({tc:'1+1',white:{uid:'bot_dragon',name:'D'},black:{uid:'bot_ld_x',name:'X'},steps:[],clock:{white:1000,black:1000}});const r=api.relay('ld_osilgan1',st());api.relayStale(Date.now()+60000);out.a=!!r.finished;api.relayStale(Date.now()+200000);out.b=!!r.finished;
    const R=require('./kkrules'),g=require('./dragonmatch').gameOf;let b=Array.from({length:64},(_,i)=>((i>>3)+(i&7))%2?i<24?-1:i>=40?1:0:0),s=1;const h=[{board:b,side:1}];for(let i=0;i<60;i++){const L=R.moves(b,s);if(!L.length)break;const m=L[i*7%L.length];b=m.board;s=-s;h.push({board:b,side:s,from:m.from,to:m.path[m.path.length-1],path:m.path,caps:m.caps})}
    const x=g({at:5e11,white:'Dragon',black:'King Kong',result:'King Kong',history:h,tc:'1+1'}),V=require('./vrules')._t;let q={b:V.startOf({opening:null}),dead:[],forced:null,turn:'white'};out.err=0;for(const a of x.m){const n=V.step(q,q.turn,{from:{r:a[0],c:a[1]},to:{r:a[2],c:a[3]},captures:a[4].map(c=>({r:c[0],c:c[1]}))},null);if(n.error){out.err=n.error;break}q=n.st}out.win=x.win;out.caps=x.m.filter(a=>a[4].length).length;`);
  assert.equal(o.a, false); assert.equal(o.b, true); assert.equal(o.err, 0); assert.equal(o.win, 'black'); assert(o.caps > 2);
});
test('15, 30 va 45 soniyali match: chaqiruv, efir va arxiv', { timeout: 120000 }, () => {
  const o = run(TOK + `out.m=[];for(const tc of ['0.25+0','0.5+0','0.75+0']){await req('/api/ld/adm/start',{opp:'coletteBOT',tc,pos:'std',n:1});await until(()=>!M.view().m.on,60000);out.m.push([M.view().m.tc,M.view().m.games.length]);}
    out.lim=S.chal.map(c=>c.limit+'+'+c.inc);out.bad=(await req('/api/ld/adm/start',{opp:'coletteBOT',tc:'0.3+0',pos:'std',n:1})).s;const L=(await require('./gamearchive').list('bots','1')).list;out.tc=L.map(g=>g.tc).sort();out.f=(await require('./lidraughts').fetchGame(Object.keys(S.games)[0])).tc;`);
  assert.ifError(o.err); assert.deepEqual(o.m, [['0.25+0', 1], ['0.5+0', 1], ['0.75+0', 1]]); assert.deepEqual(o.lim, ['15+0', '30+0', '45+0']); assert.equal(o.bad, 400); assert.deepEqual(o.tc, ['0.25+0', '0.5+0', '0.75+0']); assert.equal(o.f, '0.25+0');
});
test('Dragon yutqazmagan partiyasini eslab qoladi, xotira qoidaga mos', { timeout: 120000 }, () => {
  const o = run(TOK + `await req('/api/ld/adm/start',{opp:'Adder',tc:'1+0',pos:'std',n:4});await until(()=>!M.view().m.on,90000);const P=require('./dragonpath'),K=require('./kkrules'),q=P._t.SAFE.get('adder'),w=M.view().m;out.r=[w.w,w.d,w.l];out.n=q?q.size:0;out.bad=0;for(const k of q.keys())if(!P.safe([...k.slice(0,64)].map(v=>v-2),k[64]==='w'?1:-1,'ADDER'))out.bad++;out.log=S.log;`);
  assert.ifError(o.err); assert.equal(o.r[0] + o.r[1] + o.r[2], 4); assert.deepEqual(o.log, []); assert(o.r[0] + o.r[1] === 0 || o.n > 10, 'xotira ' + o.n); assert.equal(o.bad, 0);
});
test('yangi botlar: shartlar, reytingsiz TOPGMI, boshqa bot nomi, odam va yo‘q nom rad etiladi', { timeout: 120000 }, () => {
  const o = run(TOK + `out.e=[];for(const [opp,tc] of [['RipeCherry','0.25+0'],['bot-8x8','1+0'],['bot-8x8','5+3'],['odam','1+1'],['yoqbot','1+1'],['a b/c','1+1'],['','1+1']]){const x=await req('/api/ld/adm/start',{opp,tc,pos:'std',n:1});out.e.push([x.s,(x.j||{}).error]);}
    out.m=[];for(const [opp,tc] of [['TOPGMI','1+1'],['bot-8x8','0+1'],['yangi-bot','3+2'],['RipeCherry','1+1']]){const x=await req('/api/ld/adm/start',{opp,tc,pos:'std',n:1});await until(()=>!M.view().m.on,60000);out.m.push([M.view().m.opp,M.view().m.games.length]);}
    out.c=S.chal.map(c=>c.who+' '+c.rated);await req('/api/ld/adm/start',{opp:'TOPGMI',tc:'1+1',pos:'idf',n:2});await until(()=>!M.view().m.on,60000);out.idf=S.chal.slice(-1)[0].rated;const L=(await require('./gamearchive').list('bots','1')).list;out.names=L.map(g=>g.w==='DragonBOT'?g.b:g.w);`);
  assert.ifError(o.err); assert(o.e.every(x => x[0] === 400), JSON.stringify(o.e)); assert.match(o.e[0][1], /bu vaqtni/); assert.match(o.e[3][1], /bot emas/); assert.match(o.e[4][1], /topilmadi/);
  assert.deepEqual(o.m, [['TOPGMI', 1], ['bot-8x8', 1], ['Yangi-Bot', 1], ['RipeCherry', 1]]); assert.deepEqual(o.c, ['TOPGMI false', 'bot-8x8 true', 'Yangi-Bot true', 'RipeCherry true']); assert.equal(o.idf, 'false'); assert(o.names.includes('Yangi-Bot'));
});
test('raqib birinchi yurishini qilmasa o‘yin bekor qilinadi va match davom etadi', { timeout: 120000 }, () => {
  const o = run(TOK + `S.mute=true;await req('/api/ld/adm/start',{opp:'Adder',tc:'1+0',pos:'std',n:2});await until(()=>S.aborts,20000);await until(()=>!M.view().m.on,60000);out.m=M.view().m;out.a=S.aborts;
    S.noAbort=true;S.mute=true;const n=S.chal.length;await req('/api/ld/adm/start',{opp:'Adder',tc:'1+0',pos:'std',n:2});await until(()=>S.chal.length>n+1,30000);out.free=S.chal.length-n;`);
  assert.equal(o.m.games.length, 2); assert.equal(o.a, 1); assert(o.free >= 2, 'bekor qilib bo‘lmasa ham yangi o‘yin chaqiriladi');
});
test('saytda turnir ketayotganda ham match boshlanadi va tugaydi', { timeout: 120000 }, () => {
  const o = run(TOK + `global.__tRunning=()=>true;await req('/api/ld/adm/start',{opp:'sarmat777',tc:'1+1',pos:'std',n:2});await until(()=>!M.view().m.on,90000);out.m=M.view().m;`);
  assert.equal(o.m.games.length, 2); assert.equal(o.m.note, 'Match tugadi');
});
test('yangilanish kutilayotganda yangi o\'yin boshlanmaydi, dvigatel tayyor bo\'lmasa kutiladi', () => {
  const f = path.join(os.tmpdir(), 'pend-' + process.pid), js = `const fs=require('fs'),d=require('./ldmatch.js')._t.deploySoon,w=s=>fs.writeFileSync(${JSON.stringify(f)},'abc\\n'+Math.floor(Date.now()/1000-s)+'\\n');const o=[d(0)];w(60);o.push(d(0),d(2));w(1100);o.push(d(2));w(4000);o.push(d(0));fs.unlinkSync(${JSON.stringify(f)});o.push(d(0));console.log('NATIJA'+JSON.stringify(o));process.exit()`;
  const r = spawnSync(process.execPath, ['-e', js], { cwd: ROOT, env: { ...process.env, DEPLOY_PENDING: f, DATABASE_URL: '', BOT_TOKEN: '' }, timeout: 60000 }), l = r.stdout.toString().split('\n').find(x => x.startsWith('NATIJA'));
  assert.deepEqual(JSON.parse(l.slice(6)), [false, true, false, true, false, false]);
  const js2 = `const DG=require('./dragonai.js'),R=require('./russian-rules.js'),L=require('./lidraughts.js');const rd=DG.isReady,mv=DG.ldMove;let ok=false,early=0;DG.isReady=()=>ok;DG.ldMove=(j,cb)=>{if(!ok)early++;return cb({from:42,to:33,jumps:0})};setTimeout(()=>{ok=true},1500);const b=R.startPosition(),t=Date.now();L._t.dgMove({id:'x',color:R.WHITE,opp:'a'},{board:b,side:R.WHITE,plies:9},{wtime:30000,btime:30000,winc:1000,binc:1000},R.getAllMoves(b,R.WHITE)).then(m=>{console.log('NATIJA'+JSON.stringify([!!m,early,Date.now()-t]));process.exit()})`;
  const q = spawnSync(process.execPath, ['-e', js2], { cwd: ROOT, env: { ...process.env, DATABASE_URL: '', BOT_TOKEN: '', DRAGON_MASHQ: '0', DRAGON_DARS: '0' }, timeout: 60000 }), z = JSON.parse((q.stdout.toString().split('\n').find(x => x.startsWith('NATIJA')) || assert.fail(q.stdout + '' + q.stderr)).slice(6));
  assert.equal(z[0], true); assert.equal(z[1], 0); assert(z[2] >= 1400 && z[2] < 6000, String(z[2]));
});
test('Dragon vaqti: debyutda ko\'proq o\'ylaydi, soat hech qachon tugamaydi', () => {
  const js = `const f=require('./lidraughts.js')._t.dgSecs,o=[f(60,1,.35,24,9),f(60,1,.35,24,1),f(60,0,.35,24,9)];for(const [base,inc] of [[60,1],[0,1],[180,2],[300,3]]){let t=base||1,min=t;for(let i=0;i<120;i++){t-=f(t,inc,.35,Math.max(4,24-i*.5|0),i)+.35;min=Math.min(min,t);t+=inc}o.push(min)}console.log('NATIJA'+JSON.stringify(o));process.exit()`;
  const r = spawnSync(process.execPath, ['-e', js], { cwd: ROOT, env: { ...process.env, DATABASE_URL: '', BOT_TOKEN: '', DRAGON_MASHQ: '0', DRAGON_DARS: '0' }, timeout: 60000 }), o = JSON.parse(r.stdout.toString().split('\n').find(x => x.startsWith('NATIJA')).slice(6));
  assert(o[0] > 4 && o[0] < 6.5, String(o[0])); assert(o[1] <= 1); assert(o[2] < 2); for (const m of o.slice(3)) assert(m > 0, String(m));   // qo'shimchasiz vaqt (o[2]) eskicha
});
test('0+2: so\'rov osilsa, javob yo\'qolsa yoki oqim jim qolsa ham Dragon soniyalar ichida yuradi', { timeout: 120000 }, () => {
  const o = run(TOK + `S.osil=2;S.yutil=1;S.jim=1;let last=Date.now(),max=0,n=0,g0;const iv=setInterval(()=>{const g=Object.values(S.games)[0];if(!g)return;const k=g.moves.length+(g.s===g.me?0:.5);if(k!==n){n=k;last=Date.now()}else if(g.status==='started'&&g.s===g.me&&g.plies>1)max=Math.max(max,Date.now()-last)},20);
    await req('/api/ld/adm/start',{opp:'Adder',tc:'0+2',pos:'std',n:1});await until(()=>!M.view().m.on,90000);clearInterval(iv);out.max=max;out.left=[S.osil,S.yutil,S.jim];out.m=M.view().m;out.log=S.log;`);
  assert.deepEqual(o.left, [0, 0, 0]); assert.deepEqual(o.log, []); assert.equal(o.m.games.length, 1); assert.equal(o.m.l + o.m.w + o.m.d, 1); assert(o.max < 8000, 'eng uzun kutish ' + o.max); console.log('eng uzun kutish', o.max, 'ms');
});
test('0+2 va 0+1: qaytadigan vaqt to\'liq ishlatiladi, zaxira 1 soniyadan kam qolmaydi, 1+1 o\'zgarmagan', () => {
  const js = `const f=require('./lidraughts.js')._t.dgSecs,o=[f(3,2,.35,24,9),f(3,2,.35,24,9,0),f(60,1,.35,24,9)===f(60,1,.35,24,9,60),f(3,2,.35,24,1,0)];for(const inc of [2,1]){let t=3,min=9;for(let i=0;i<150;i++){t-=f(t,inc,.35,Math.max(4,24-i*.5|0),i+2,0)+.35;min=Math.min(min,t);t+=inc}o.push(min)}console.log('NATIJA'+JSON.stringify(o));process.exit()`;
  const r = spawnSync(process.execPath, ['-e', js], { cwd: ROOT, env: { ...process.env, DATABASE_URL: '', BOT_TOKEN: '', DRAGON_MASHQ: '0', DRAGON_DARS: '0' }, timeout: 60000 }), o = JSON.parse(r.stdout.toString().split('\n').find(x => x.startsWith('NATIJA')).slice(6));
  assert(o[0] < 0.5 && o[1] > 1.4, o.join()); assert.equal(o[2], true); assert(o[3] <= 1); assert(o[4] >= 0.99 && o[5] >= 0.7, o.join());
});

test('30+0: vaqt to\'liq ishlatiladi, 50 yurishda ham soat tugamaydi', () => {
  const js = `const f=require('./lidraughts.js')._t.dgSecs,o=[];for(const n of [31,50]){let t=30,old=30;for(let i=0;i<n;i++){const p=Math.max(4,24-i*.6|0);t-=f(t,0,.2,p,i*2+2,30)+.2;old-=f(old,0,.2,p,i*2+2)+.2}o.push([t,old])}console.log('NATIJA'+JSON.stringify(o));process.exit()`;
  const r = spawnSync(process.execPath, ['-e', js], { cwd: ROOT, env: { ...process.env, DATABASE_URL: '', BOT_TOKEN: '', DRAGON_MASHQ: '0', DRAGON_DARS: '0' }, timeout: 60000 }), o = JSON.parse(r.stdout.toString().split('\n').find(x => x.startsWith('NATIJA')).slice(6));
  console.log('31 yurishdan keyin qolgan soniya: yangi', o[0][0].toFixed(1), 'eski', o[0][1].toFixed(1), '| 50 yurish: yangi', o[1][0].toFixed(1));
  assert(o[0][0] < 9 && o[0][0] < o[0][1] - 2, o.join()); assert(o[1][0] > 0.5, o.join());
});
