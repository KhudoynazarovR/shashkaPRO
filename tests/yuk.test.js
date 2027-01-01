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
test('hech narsa o‘zgarmasa hech qaysi qism yuborilmaydi; saqlash paytidagi o‘zgarish yo‘qolmaydi',async()=>{
 D.resetInc();const db=mk(),o={ub:16,hashes:[],blobs:[]},H=new Map(),B=new Set(),K=new Map(),ol=r=>{for(const [k,v,h] of r.rows){H.set(k,h);K.set(k,v);}for(const b of r.blobs)B.add(b[0]);},opt=()=>({ub:16,hashes:[...H],blobs:[...B]});
 const p=D.runInc(db,o);db.users['1002'].elo=1;db.n=5;ol(await p);
 ol(await D.runInc(db,opt()));const t=eski(db,{ub:16,hashes:[],blobs:[...B]});for(const [k,v] of t.rows)assert.equal(K.get(k),v,k);   // ikkinchi saqlashdan keyin baza aynan hozirgi holat
 assert.equal((await D.runInc(db,opt())).rows.length,0);assert.equal(D.incLast().sent,0);
});
test('katta bazada saqlash server oqimini uzoq ushlamaydi; nusxa matni JSON.stringify bilan bir xil',async()=>{
 D.resetInc();const db={users:{},a:{b:1},t:[1,,2],u0:undefined};for(let i=0;i<9000;i++){const q={};for(let j=0;j<40;j++)q['m'+j]={a:j,b:'x'.repeat(20),c:[1,2,i]};db.users[i]={id:i,name:'o‘y'+i,q};}
 await D.runInc(db,{ub:16});await D.runInc(db,{ub:16});const L=D.incLast();assert(L.ms>20);assert(L.max<Math.max(40,L.ms/2),'eng uzun bo‘lak '+L.max+' / '+L.ms);
 const parts=await D.coParts(db,D.pacer());assert.equal(parts.map(x=>typeof x==='string'?x:JSON.stringify(x.s)).join(''),JSON.stringify(db));assert.equal((await D.coParts({users:{},x:1},D.pacer())).join(''),'{"users":{},"x":1}');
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
