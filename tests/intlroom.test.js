'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const R=require('../intl100'),{createService}=require('../intlroom');
function harness(extra={}){
 let t=1000;const rated=[];
 const s=createService({now:()=>t,enabled:()=>true,allowed:()=>true,visible:()=>true,rate:r=>rated.push(r.id),send:(c,m)=>c.out.push(JSON.parse(JSON.stringify(m))),...extra});
 const client=id=>({lb:{uid:String(id),name:'P'+id,tg:true},ws:{readyState:1},out:[]});
 const a=client(1),b=client(2),c=client(3);
 function call(c,m){assert(s.handle(c,m));return c.out.at(-1);}
 function start(tc='3+2'){call(a,{type:'i100Queue',tc});call(b,{type:'i100Queue',tc});return a.out.at(-1);}
 return {s,a,b,c,client,call,start,rated,advance:n=>t+=n};
}
test('100-square online match validates turns, move path, stale messages, clock and reconnection',()=>{
 const {s,a,b,c,client,call,start,rated,advance}=harness();
 assert.equal(call(a,{type:'i100Queue',tc:'bad'}).type,'i100Error');
 const x=start();assert.equal(x.side,1);assert.equal(b.out.at(-1).side,2);assert.equal(x.board.length,51);
 assert.equal(call(c,{type:'i100Watch',id:x.id}).side,0);
 assert.equal(call(c,{type:'i100Move',id:x.id,ply:0,path:[31,26]}).type,'i100Error');
 assert.equal(call(b,{type:'i100Move',id:x.id,ply:0,path:[31,26]}).type,'i100Error');
 assert.equal(call(a,{type:'i100Move',id:x.id,ply:0,path:[1,2]}).type,'i100Error');
 const m=R.legal(x.board,1)[0];advance(1500);call(a,{type:'i100Move',id:x.id,ply:0,path:m.path});
 const y=b.out.at(-1);assert.equal(y.ply,1);assert.equal(y.turn,2);assert.equal(y.clock[1],180500);
 assert.equal(call(a,{type:'i100Move',id:x.id,ply:0,path:m.path}).type,'i100Error');
 s.onClose(b);const b2=client(2);assert.equal(call(b2,{type:'i100Sync'}).ply,1);
 advance(181000);s.tick();assert.deepEqual(b2.out.at(-1).result,{winner:1,reason:'time'});assert.equal(rated.length,1);
 s.tick();assert.equal(rated.length,1);assert.equal(s.active('1'),undefined);
 assert.deepEqual(call(a,{type:'i100Sync',id:x.id}).result,{winner:1,reason:'time'});
});
test('pilot is opt-in, guests and hidden spectator rooms are restricted, and queue expires',()=>{
 const off=harness({enabled:()=>false});assert.equal(off.call(off.a,{type:'i100Queue',tc:'3+2'}).type,'i100Error');
 const h=harness({visible:u=>u!=='1'});const guest=h.client(4);guest.lb.tg=false;
 assert.equal(h.call(guest,{type:'i100Queue',tc:'3+2'}).type,'i100Error');
 h.call(h.a,{type:'i100Queue',tc:'3+2'});h.advance(120001);h.s.tick();assert.equal(h.a.out.at(-1).queued,false);
 const x=h.start();assert.equal(h.call(h.c,{type:'i100Live'}).list.length,0);assert.equal(h.call(h.c,{type:'i100Watch',id:x.id}).type,'i100Error');
 h.call(h.b,{type:'i100Resign',id:x.id});assert.deepEqual(h.a.out.at(-1).result,{winner:1,reason:'resign'});
});
test('Scan bot practice accepts only a server-validated position and legal moves',async()=>{
 const h=harness({scanEnabled:()=>true,search:async(b,t)=>R.legal(b,t)[0]});
 h.call(h.a,{type:'i100BotStart'});const a=R.create(),p=R.legal(a.board,1)[0].path,b=R.play(a,p);
 assert.equal(h.call(h.a,{type:'i100Bot',path:p,position:'invalid'}).type,'i100Error');
 h.call(h.a,{type:'i100Bot',path:p,position:R.hubPosition(b.board,b.turn)});
 await new Promise(setImmediate);
 const m=h.a.out.at(-1);assert.equal(m.type,'i100BotMove');assert(R.legal(b.board,b.turn).some(x=>x.path.join()===m.path.join()));
});
test('100 ratings never alter 64-square stats, update once per qualifying match, and separate categories',()=>{
 const raw=fs.readFileSync(path.join(__dirname,'..','intlratings.js'),'utf8');
 let saves=0;const st={db:{users:{'1':{name:'A',elo:1700},'2':{name:'B',elo:1600}}},users(){return this.db.users},isReady:()=>true,isPremium:()=>false,avOf:()=>'',save:()=>saves++};
 const gl={fresh:()=>({r:1500,rd:350,v:.06,n:0,at:0}),age:p=>p,PROV:110,catOf:t=>t==='1+0'?'bullet':'blits',step:(a,b,s)=>({r:a.r+(s-.5)*40,rd:100,v:.06})};
 const ctx={module:{exports:{}},require:p=>p==='./glicko'?gl:p==='./store'?st:{isHidden:()=>false},Date};
 vm.runInNewContext(raw,ctx);const r=ctx.module.exports;
 r.rate({ids:[null,'1','2'],tc:'3+2',state:{ply:11},result:{winner:1}});assert.equal(saves,0);
 r.rate({ids:[null,'1','2'],tc:'3+2',state:{ply:12},result:{winner:1}});
 assert.equal(r.view('blits','1').me.r,1520);assert.equal(r.view('bullet','1').me.r,1500);
 assert.equal(st.db.users['1'].elo,1700);assert.equal(r.view('blits','2').me.r,1480);
 for(let i=0;i<4;i++)r.rate({ids:[null,'1','2'],tc:'3+2',state:{ply:12},result:{winner:1}});
 assert.equal(saves,3);assert.equal(r.view('blits','1').me.n,3);
});
