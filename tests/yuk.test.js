'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),D=require('../dbserialize.js');
let sd=7;const R=n=>{sd=(sd*1103515245+12345)&0x7fffffff;return sd%n;};
const img=i=>'data:image/jpeg;base64,'+('Qx'+i+'/').repeat(700);
const game=i=>({id:'g'+i,r:'w',at:i,m:['c3-d4','f6-e5']});
function mk(){const users={};for(let i=0;i<120;i++)users[i%9===0?'bot_'+i:String(i%2?900000000000+i:1000+i)]={name:'O‘yin "chi" '+i,elo:1500+i,av:i%5?'':img(i),q:{a:i,b:{c:[1,2]}},arch:[game(i)],no:undefined};
 return {users,tSave:'x'.repeat(70000)+'"\\\n'+'😀',shop:[{img:img(1)}],botAv:{b1:img(500)},puzzles:[1,2,3],n:0,bad:'a\ud800b\u0000',nol:null,fn(){}};}
function step(db,i){const ids=Object.keys(db.users);for(let j=0;j<R(6);j++){const id=ids[R(ids.length)],u=db.users[id];if(!u)continue;
 [()=>u.elo++,()=>u.av=img(R(40)),()=>u.arch.push(game(1000+i*10+j)),()=>{delete db.users[id];},()=>u.q.b.c.push(i),()=>u['k'+i]={z:'\n'},()=>{db.users['7'+i+j]={name:'yangi',arch:[]};}][R(7)]();}
 if(i%4===0)db.tSave+='q'+i;if(i%5===0)db.shop.push({img:img(i+60)});if(i===9)delete db.nol;if(i===12)db.yangi={a:1};if(i%6===0)db.puzzles.push(i);if(i===15)db.botAv.b1=img(501);}
const teng=(b,a,m)=>{const f=x=>JSON.stringify({...x,blobs:[...x.blobs].sort((p,q)=>p[0]<q[0]?-1:1)});assert.ok(f(a)===f(b),'farq bor: '+m+' '+JSON.stringify([a,b].map(x=>[x.keys,x.nUsers,x.puzzles,x.rows.map(r=>[r[0],r[2]]),x.blobs.length])));};   // rasmlar tartibi ahamiyatsiz
const eski=(db,o)=>D.packRows(JSON.parse(JSON.stringify(db)),o);
test('o‘zgargan qismni saqlash natijasi to‘liq saqlash bilan har safar bir xil',async()=>{
 D.resetInc();const db=mk();let H=new Map(),B=new Set(),wrote=0;
 for(let i=0;i<60;i++){
  if(i)step(db,i);
  if(i===20)D.resetInc();                       // to'liq tekshiruv
  if(i===30)H.clear();                          // majburiy saqlash: hamma qator qayta yoziladi
  if(i===40)H.delete('u:3');                    // bitta qator yozilmay qolgan
  if(i===45)B=new Set();                        // rasmlar yozilmagan: keshda matni yo'q, zaxira yo'l ishlaydi
  const o={ub:16,hashes:[...H],blobs:[...B]},a=eski(db,o),b=await D.runInc(db,o);
  teng(b,a,'qadam '+i);
  for(const [k,,h] of b.rows){H.set(k,h);wrote++;}for(const [h] of b.blobs)B.add(h);
 }
 assert.ok(wrote>60);
});
test('hech narsa o‘zgarmasa hech qaysi qism yuborilmaydi; nusxa olingandan keyingi o‘zgarish shu saqlashga tushmaydi',async()=>{
 D.resetInc();const db=mk(),o={ub:16,hashes:[],blobs:[]},a=eski(db,o),p=D.runInc(db,o);db.users['1002'].elo=1;db.n=5;
 const r=await p;teng(r,a,'nusxa');const o2={ub:16,hashes:r.rows.map(x=>[x[0],x[2]]),blobs:r.blobs.map(x=>x[0])};
 const r2=await D.runInc(db,o2);assert.equal(D.incLast().sent,2);teng(r2,eski(db,o2),'ikkinchi');
 const o3={...o2,hashes:[...new Map([...o2.hashes,...r2.rows.map(x=>[x[0],x[2]])])]};assert.equal((await D.runInc(db,o3)).rows.length,0);assert.equal(D.incLast().sent,0);
});
test('uzun to‘xtash sababi yoziladi, taymerlar odatdagidek ishlaydi',async()=>{
 const st=setTimeout,si=setInterval,Q=require('../qotish.js');Q.install();
 try{const w=ms=>{const t=performance.now();while(performance.now()-t<ms);};
  await new Promise(r=>{setTimeout(function ogir(x){assert.equal(x,3);w(320);r();},1,3);});
  await require('util').promisify(setTimeout)(2);const c=setTimeout(()=>assert.fail(),5);clearTimeout(c);
  await new Promise(r=>{const t=setInterval(()=>{clearInterval(t);w(310);r();},1);assert.equal(typeof t.unref,'function');});
  await new Promise(r=>st(r,20));
  assert.ok(Q.list().some(x=>/ogir/.test(x.name)));assert.ok(Q.list().some(x=>/yuk\.test\.js:\d+/.test(x.name)));assert.match(Q.report(),/Uzun to‘xtashlar sababi/);
 }finally{global.setTimeout=st;global.setInterval=si;}
});
test('bo‘sh baza ham, keyin qo‘shilgan birinchi o‘yinchi ham to‘g‘ri saqlanadi',async()=>{
 D.resetInc();const db={users:{},a:1},o={ub:16,hashes:[],blobs:[]};teng(await D.runInc(db,o),eski(db,o),'bo‘sh');assert.ok(D.incLast().reset);
 db.users['5']={name:'a'};teng(await D.runInc(db,o),eski(db,o),'bitta');assert.equal(D.incLast().reset,false);
});
