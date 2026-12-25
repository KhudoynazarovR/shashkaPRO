'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
process.env.DB_FILE=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'lv-')),'players.json');delete process.env.DATABASE_URL;process.env.ADMIN_IDS='900';
const store=require('../store.js'),L=require('../levels.js'),X=require('../ratingx.js'),us=store.users();
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test.after(()=>setImmediate(()=>process.exit(process.exitCode||0)));
test('100 ta har xil nom, kerakli g‘alabalar',()=>{
 assert.equal(L.NAMES.length,100);assert.equal(new Set(L.NAMES).size,100);
 const at=n=>[L.NAMES[n-1],L.NEED[n-1]];
 assert.deepEqual([1,2,10,11,12,13,14,15,21,51,91,100].map(at),[['Granit',0],['Kvars',3],['Oltin',27],['Platina',30],['Legend',35],['Usta',40],['Afsona',45],['Grossmeyster',50],['Titan',80],['Shtorm',370],['Favorit',1150],['Absolyut chempion',1420]]);
 for(const n of [1,15,57,100]){assert.equal(L.levelOf(L.NEED[n-1]),n);if(n>1)assert.equal(L.levelOf(L.NEED[n-1]-1),n-1);}
 assert.equal(L.levelOf(5000),100);
});
test('eski liga nomi saqlanadi, yangi o‘yinchi Granitdan boshlaydi',()=>{
 us['1']={name:'A',lg:{tier:2,xp:50}};us['2']={name:'B',lg:{tier:4,xp:0,best:4}};us['3']={name:'C'};us['4']={name:'D',lg:{tier:0,xp:0,best:0}};
 assert.equal(L.view('1').name,'Oltin');assert.equal(L.view('2').name,'Usta');assert.equal(L.view('3').name,'Granit');assert.equal(L.view('4').name,'Granit');
 us['5']={name:'E',lg:{tier:0,xp:9}};assert.equal(L.view('5').n,1,'ko‘chirish bir marta');
});
test('3 g‘alabada keyingi bosqich, bitta raqibdan va botdan kuniga 3 ta',()=>{
 us['10']={name:'Y'};
 assert.deepEqual([1,2,3,4].map(()=>L.win('10','99',false)),[0,0,2,0]);assert.equal(us['10'].lv.w,3);
 assert.deepEqual([1,2,3,4].map(()=>L.win('10','bot_easy',true)),[0,0,3,0]);assert.equal(us['10'].lv.w,6);
 us['10'].lv.d='2020-01-01';L.win('10','99',false);assert.equal(us['10'].lv.w,7);
 assert.equal(L.view('10').up.name,'Nikel');assert.equal(L.view('10').up.big,false);assert.equal(L.seen('10'),true);assert.equal(L.view('10').up,null);
});
test('Grossmeyster — katta oyna',()=>{us['11']={name:'G',lv:{w:49}};assert.equal(L.win('11','7',false),15);const u=L.view('11').up;assert.equal(u.name,'Grossmeyster');assert.equal(u.big,true);assert.equal(u.w,50);});
test('Reyting → Liga: g‘alaba bo‘yicha TOP-100, taqiqlangan va yashirin chiqmaydi',()=>{
 us['20']={name:'Ban',lv:{w:999},banned:true};us['21']={name:'Yash',lv:{w:998},hid:1};for(let i=0;i<120;i++)us[String(1000+i)]={name:'P'+i,lv:{w:100+i}};
 const r=X.liga('all','10',(id,u)=>!!u.hid);assert.equal(r.list.length,100);assert.equal(r.list[0].name,'P119');assert.equal(r.levels.length,100);assert(r.me.pos>100);
 for(let i=1;i<100;i++)assert(r.list[i-1].r>=r.list[i].r);
 const w=X.liga('week','1',()=>false);assert.equal(w.week.name,'Oltin');
});
test('g‘alaba o‘yin xonasidan keladi, server fayli berilmaydi',()=>{assert(src('rooms.js').includes("require('./levels.js').win(id, o, isBotUid(o))"));assert(src('server.js').includes('"levels.js"'));assert(src('leagueview.js').includes('window.__rcLive()'));});
