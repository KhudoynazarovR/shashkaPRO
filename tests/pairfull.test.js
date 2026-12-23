'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{createService,shares}=require('../pairtour'),S=require('../pairswiss');
function fix(n=8,o={}){
 const T={t:1e12},us=Object.fromEntries(Array.from({length:n},(_,i)=>['u'+i,{name:'U'+i,elo:1500-i*10}])),map=new Map(),paid={},off=new Set(),busy=new Set(),dms=[],idles=[];
 const rooms={restore:()=>true,get:i=>map.get(i),create:(id,x)=>{const r={id,plies:0,berserk:{white:false,black:false},...x};map.set(id,r);return r;},simulView:r=>({bd:'0'.repeat(64),clock:{white:1,black:1},turn:'white',clockRunning:true})};
 const store={db:{},users:()=>us,isReady:()=>true,save(){}};
 const deps={store,rooms,now:()=>T.t,eligible:u=>!!us[u],blocked:()=>false,available:u=>!busy.has(u),online:u=>!off.has(u),pay:(u,a)=>{paid[u]=(paid[u]||0)+a;return true;},dm:(u)=>dms.push(u),idle:b=>idles.push(b.roomId),...o};
 const s=createService(deps);
 const f={T,s,map,paid,off,busy,dms,idles,store,deps,ev:u=>s.snapshot(u||'u0').events.at(-1),
  create:x=>s.action('u0',true,{type:'lbPairCreate',name:'Kubok',tc:'5+3',rounds:3,startAt:T.t+600000,...x}),
  join:(id,a,b)=>{const i=s.action(a,false,{type:'lbPairInvite',tid:id,uid:b});return s.action(b,false,{type:'lbPairRespond',tid:id,id:i,accept:true});},
  go:ms=>{for(let k=0;k<ms;k+=1000){T.t+=1000;s.tick();}},
  live:()=>[...map.values()].filter(r=>!r.finished),
  end:(r,w,x={})=>{Object.assign(r,{finished:true,winner:w,plies:40,...x});s.onFinish(r);}};
 return f;
}
test('shares: every place splits evenly between two partners and never exceeds the fund',()=>{for(let n=1;n<=10;n++){const a=shares(5000,n);assert.equal(a.length,n);assert.ok(a.reduce((x,y)=>x+y*2,0)<=5000);assert.ok(a.every((x,i)=>!i||x<=a[i-1]));}assert.deepEqual(shares(5000,5),[875,625,450,325,225]);});
test('swiss: full cup pays prizes once and exposes rounds, podium',()=>{
 const f=fix(),id=f.create({prize:1000,places:2});for(let i=0;i<8;i+=2)f.join(id,'u'+i,'u'+(i+1));
 f.go(601000);
 for(let r=1;r<=3;r++){assert.equal(f.ev().round,r);assert.equal(f.live().length,4);for(const x of f.live()){const w=Math.min(+x.white.uid.slice(1),+x.black.uid.slice(1))===+x.white.uid.slice(1)?'white':'black';f.end(x,w);}f.go(25000);}
 const e=f.ev();assert.equal(e.status,'finished');assert.deepEqual(e.teams[0].players.map(p=>p.uid),['u0','u1']);assert.equal(e.teams[0].points,6);
 assert.deepEqual(f.paid,{u0:300,u1:300,[e.teams[1].players[0].uid]:200,[e.teams[1].players[1].uid]:200});
 f.go(5000);assert.equal(f.paid.u0,300);
 const d=f.s.action('u5',false,{type:'lbPairDetail',tid:id});assert.equal(d.rounds.length,3);assert.equal(f.s.podium(id).top[0].prize,300);
});
test('too few pairs: start moves by ten minutes once, then cancels',()=>{
 const f=fix(4),id=f.create();f.join(id,'u0','u1');f.go(601000);let e=f.ev();assert.equal(e.status,'reg');assert.ok(Math.abs(e.startAt-f.T.t-600000)<=1000);assert.ok(e.firstAt);
 f.join(id,'u2','u3');f.go(601000);assert.equal(f.ev().status,'running');
 const g=fix(4),j=g.create();g.join(j,'u0','u1');g.go(1202000);assert.equal(g.ev().status,'cancelled');
});
test('absent pair loses its round, tournament goes on, repeated absence removes it',()=>{
 const f=fix(6),id=f.create({rounds:5});f.join(id,'u0','u1');f.join(id,'u2','u3');f.join(id,'u4','u5');f.go(601000);
 for(let r=0;r<5&&f.ev().status==='running';r++){
  for(const x of f.live()){const lateW=['u4','u5'].includes(x.white.uid),lateB=['u4','u5'].includes(x.black.uid);if(lateW||lateB)f.end(x,lateW?'black':'white',{reason:'noshow',plies:0});else f.end(x,'draw');}
  f.off.add('u4');f.go(90000);
 }
 const e=f.ev();assert.notEqual(e.status,'blocked');const p=e.teams.find(t=>t.players[0].uid==='u4');assert.equal(p.out,true);
});
test('busy player does not stop the cup: pair skips the round with zero',()=>{
 const f=fix(6),id=f.create();f.join(id,'u0','u1');f.join(id,'u2','u3');f.join(id,'u4','u5');f.busy.add('u4');f.go(601000);assert.equal(f.ev().round,0);f.go(61000);
 assert.equal(f.ev().round,1);assert.equal(f.live().length,2);const d=f.s.action('u0',false,{type:'lbPairDetail',tid:id});assert.equal(d.rounds[0].missed.length,1);assert.equal(f.ev().teams.find(t=>t.players[0].uid==='u4').points,0);
});
test('late pair joins swiss before the last round with zero for past rounds',()=>{
 const f=fix(6),id=f.create();f.join(id,'u0','u1');f.join(id,'u2','u3');f.go(601000);assert.equal(f.ev().joinOpen,true);f.join(id,'u4','u5');
 for(const x of f.live())f.end(x,'white');f.go(25000);assert.equal(f.ev().round,2);assert.equal(f.ev().teams.length,3);
 for(const x of f.live())f.end(x,'white');f.go(25000);assert.equal(f.ev().round,3);assert.equal(f.ev().joinOpen,false);
});
test('leaving is refused during own match and allowed between matches',()=>{
 const f=fix(6),id=f.create();f.join(id,'u0','u1');f.join(id,'u2','u3');f.join(id,'u4','u5');f.go(601000);
 const inGame=f.live()[0].white.uid;assert.throws(()=>f.s.action(inGame,false,{type:'lbPairLeave',tid:id}),/tugating/);
 for(const x of f.live())f.end(x,'draw');f.s.action('u4',false,{type:'lbPairLeave',tid:id});assert.equal(f.s.playing('u5'),false);assert.equal(f.s.playing('u0'),true);f.go(25000);assert.equal(f.live().length,2);
});
test('resume reopens lost boards and keeps recorded results',()=>{
 const f=fix(4),id=f.create();f.join(id,'u0','u1');f.join(id,'u2','u3');f.go(601000);const [a]=f.live();f.end(a,'white');f.map.clear();f.go(1000);assert.equal(f.ev().status,'blocked');
 f.s.action('u0',true,{type:'lbPairResume',tid:id});f.go(3000);assert.equal(f.ev().status,'running');assert.equal(f.live().length,1);f.end(f.live()[0],'draw');f.go(25000);assert.equal(f.ev().round,2);
});
test('arena: everyone plays alone, points add up to the pair, bonuses count, ends on time and pays',()=>{
 const f=fix(12),id=f.create({kind:'arena',duration:30,berserk:true,fire:true,prize:600,places:3,tc:'3+2'});for(let i=0;i<12;i+=2)f.join(id,'u'+i,'u'+(i+1));f.go(605000);
 assert.equal(f.ev().solo,true);assert.equal(f.live().length,6);assert.ok(f.live().every(r=>r.swissBerserk&&!r.noBerserk));
 const mate=u=>'u'+(+u.slice(1)^1);let steps=0,alone=false;
 while(f.ev().status==='running'&&steps++<200){
  const seats=f.live().flatMap(r=>[r.white.uid,r.black.uid]);assert.equal(new Set(seats).size,seats.length,'player sits on one board');
  for(const x of f.live()){assert.notEqual(x.white.uid,mate(x.black.uid),'partners never meet');if((steps+x.id.length)%3===0)continue;const w=+x.white.uid.slice(1)<+x.black.uid.slice(1)?'white':'black';f.end(x,w,{berserk:{white:true,black:true}});}
  f.go(20000);
 }
 const e=f.ev(),u0=e.teams[0].players.find(p=>p.uid==='u0');assert.equal(e.status,'finished');assert.ok(f.T.t-e.endAt<=182000);
 assert.ok(u0.n>10);assert.equal(u0.pts,4+4*(u0.n-2)+u0.n,'2,2, then doubled; +1 for each berserk win');
 for(const t of e.teams){assert.equal(t.points,t.players[0].pts+t.players[1].pts);assert.equal(t.played,t.players[0].n+t.players[1].n);}
 assert.equal(Object.values(f.paid).reduce((a,b)=>a+b,0),600);
});
test('arena: a player goes on while the partner is still busy, absent or offline',()=>{
 const f=fix(8),id=f.create({kind:'arena',duration:30});for(let i=0;i<8;i+=2)f.join(id,'u'+i,'u'+(i+1));f.go(605000);
 const slow=f.live().find(r=>[r.white.uid,r.black.uid].includes('u1'));let n=0;
 for(let k=0;k<12;k++){for(const x of f.live())if(x!==slow)f.end(x,'white');f.go(30000);}
 n=f.ev().teams.flatMap(t=>t.players).find(p=>p.uid==='u0').n;assert.ok(n>=8,'u0 played '+n);assert.equal(slow.finished,undefined);
 const g=fix(6),j=g.create({kind:'arena',duration:30});for(let i=0;i<6;i+=2)g.join(j,'u'+i,'u'+(i+1));g.go(605000);
 const r=g.live().find(r=>[r.white.uid,r.black.uid].includes('u4'));g.off.add('u4');g.end(r,r.white.uid==='u4'?'black':'white',{reason:'noshow',plies:0});
 for(let k=0;k<6;k++){for(const x of g.live())g.end(x,'white');g.go(30000);}
 const t=g.ev().teams.find(t=>t.players.some(p=>p.uid==='u4'));assert.equal(t.out,false);assert.equal(t.players.find(p=>p.uid==='u4').n,1);assert.ok(t.players.find(p=>p.uid==='u5').n>=4);
});
test('arena: quick draw gives nothing, a real draw gives one',()=>{
 const f=fix(4),id=f.create({kind:'arena',duration:30});f.join(id,'u0','u1');f.join(id,'u2','u3');f.go(605000);const [a,b]=f.live();f.end(a,'draw',{plies:12});f.end(b,'draw',{plies:40});
 assert.equal(f.ev().teams.reduce((n,t)=>n+t.points,0),2);assert.equal(f.ev().teams.reduce((n,t)=>n+t.played,0),4);
});
test('arena: two pairs only, everybody keeps getting games; partners left over are re-paired',()=>{
 const f=fix(4),id=f.create({kind:'arena',duration:30});f.join(id,'u0','u1');f.join(id,'u2','u3');f.go(605000);
 for(let k=0;k<10;k++){assert.equal(f.live().length,2);for(const x of f.live())f.end(x,'white');f.go(40000);}
 const T=(id,...p)=>({id,players:p,elo:1500}),s=S.create([T('a','a1','a2'),T('b','b1','b2'),T('c','c1','c2')],1);S.startArena(s);
 const m=S.arenaPairs(s,['a1','b1','c1','c2'],{now:1});assert.equal(m.length,2);assert.ok(m.every(x=>x.a!==x.b));
});
test('arena: unfinished games at the end are void, late pair plays at once, admin removal forfeits both boards',()=>{
 const f=fix(8),id=f.create({kind:'arena',duration:10});f.join(id,'u0','u1');f.join(id,'u2','u3');f.go(605000);f.join(id,'u4','u5');f.join(id,'u6','u7');f.go(6000);assert.equal(f.live().length,4);
 f.go(800000);const e=f.ev();assert.equal(e.status,'finished');assert.ok(e.teams.every(t=>t.points===0));assert.ok(f.s.onFinish({...f.live()[0],winner:'white'}));assert.ok(f.ev().teams.every(t=>t.points===0));
 const g=fix(4),j=g.create({kind:'arena',duration:10});g.join(j,'u0','u1');g.join(j,'u2','u3');g.go(605000);const p=g.ev().teams.find(t=>t.players.some(x=>x.uid==='u0'));
 g.s.action('u3',true,{type:'lbPairKick',tid:j,team:p.id});assert.equal(g.ev().teams.find(t=>t.id!==p.id).points,4);
});
test('arena created before the update switches to the new system at its start',()=>{
 const f=fix(4),id=f.create({kind:'arena',duration:30});f.join(id,'u0','u1');f.join(id,'u2','u3');f.store.db=JSON.parse(JSON.stringify(f.store.db));f.go(605000);
 assert.equal(f.ev().solo,true);assert.ok(f.live().every(r=>r.id.endsWith('_0')));f.store.db=JSON.parse(JSON.stringify(f.store.db));for(const x of f.live())f.end(x,'white');assert.equal(f.ev().teams.reduce((n,t)=>n+t.points,0),4);
});
test('auto partner: closest rating at once, otherwise waits; lone players are merged in the last minute',()=>{
 const f=fix(9),id=f.create(),A=u=>f.s.action(u,false,{type:'lbPairAuto',tid:id}),S1=u=>f.s.action(u,false,{type:'lbPairSeat',tid:id});
 S1('u0');S1('u7');A('u6');let t=f.ev().teams;assert.equal(t.length,0);assert.equal(f.ev('u1').seats.find(x=>x.uid==='u6').auto,true);
 const inv=f.s.action('u6',false,{type:'lbPairSit',tid:id,uid:'u7'});f.s.action('u7',false,{type:'lbPairRespond',tid:id,id:inv,accept:true});
 t=f.ev().teams;assert.equal(t.length,1);assert.deepEqual(t[0].players.map(p=>p.uid).sort(),['u6','u7']);assert.throws(()=>A('u6'),/sherik bor/);
 S1('u1');S1('u4');S1('u5');f.go(500000);f.go(50000);assert.equal(f.ev().teams.length,1);assert.equal(f.ev().seats.length,4);
});
test('chat: censored, rate limited, only author or admin deletes',()=>{
 const f=fix(4,{censor:(u,x)=>u==='u3'?{error:'Yopiq'}:{text:x.replace('yomon','***')}}),id=f.create();
 const d=f.s.action('u1',false,{type:'lbPairChat',tid:id,text:' <b>yomon</b> '});const m=d.chat.at(-1);assert.equal(m.text,'b *** /b');assert.throws(()=>f.s.action('u1',false,{type:'lbPairChat',tid:id,text:'x'}),/tez/);assert.throws(()=>f.s.action('u3',false,{type:'lbPairChat',tid:id,text:'x'}),/Yopiq/);
 assert.throws(()=>f.s.action('u2',false,{type:'lbPairChatDel',tid:id,mid:m.id}));assert.equal(f.s.action('u0',true,{type:'lbPairChatDel',tid:id,mid:m.id}).chat.length,0);
});
test('create validates kind, clock, length and prize places',()=>{
 for(const x of [{tc:'0+0'},{tc:'x'},{rounds:2},{kind:'arena',duration:5},{prize:-1},{prize:100,places:11},{prize:1.5,places:1},{startAt:1},{name:' '}]){const f=fix(2);assert.throws(()=>f.create(x),undefined,JSON.stringify(x));}
 for(const x of [{tc:'4+1'},{tc:'0.5+0'},{kind:'arena',duration:45},{prize:100,places:1}]){const f=fix(2);f.create(x);assert.equal(f.ev().status,'reg');}
});
test('double no-show gives nobody points',()=>{const s=S.create([{id:'a',players:['1','2'],elo:1},{id:'b',players:['3','4'],elo:1}],3),r=S.nextRound(s);S.record(s,r.matches[0].id,0,'both');S.record(s,r.matches[0].id,1,'both');assert.ok(S.standings(s).every(t=>t.points===0));});
test('admin removes a pair: from the list before start, as a loss during play, no way back',()=>{
 const f=fix(8),id=f.create(),team=u=>f.ev().teams.find(t=>t.players.some(p=>p.uid===u));for(let i=0;i<8;i+=2)f.join(id,'u'+i,'u'+(i+1));
 assert.throws(()=>f.s.action('u1',false,{type:'lbPairKick',tid:id,team:team('u6').id}),/Faqat admin/);
 f.s.action('u0',true,{type:'lbPairKick',tid:id,team:team('u6').id});assert.equal(f.ev().teams.length,3);assert.equal(f.ev('u6').joinOpen,false);
 assert.throws(()=>f.s.action('u6',false,{type:'lbPairInvite',tid:id,uid:'u7'}),/chiqarilgan/);
 const g=fix(8),k=g.create();for(let i=0;i<8;i+=2)g.join(k,'u'+i,'u'+(i+1));g.go(601000);
 const x=g.ev().teams.find(t=>t.players[0].uid==='u4'),m=g.ev().matches.find(m=>m.a===x.id||m.b===x.id),foe=m.a===x.id?m.b:m.a;
 g.s.action('u0',true,{type:'lbPairKick',tid:k,team:x.id});let e=g.ev();assert.equal(e.teams.find(t=>t.id===x.id).out,true);assert.equal(e.teams.find(t=>t.id===foe).points,2);assert.equal(g.s.playing('u4'),false);
 for(const r of g.live())if(![r.white.uid,r.black.uid].some(u=>x.players.some(p=>p.uid===u)))g.end(r,'draw');
 g.go(25000);e=g.ev();assert.equal(e.round,2);assert.ok(e.matches.every(m=>m.a!==x.id&&m.b!==x.id));
});
test('open table: a lone player is visible, first to sit becomes the partner',()=>{
 const f=fix(6,{blocked:(a,b)=>a==='u0'&&b==='u5'}),id=f.create(),act=(u,type,x={})=>f.s.action(u,false,{type,tid:id,...x});
 act('u0','lbPairSeat');act('u0','lbPairSeat');act('u2','lbPairSeat');assert.deepEqual(f.ev('u1').seats.map(x=>x.uid),['u0','u2']);assert.deepEqual(f.ev('u5').seats.map(x=>x.uid),['u2']);
 assert.throws(()=>act('u5','lbPairSit',{uid:'u0'}));assert.throws(()=>act('u0','lbPairSit',{uid:'u0'}));
 const inv=act('u1','lbPairSit',{uid:'u0'});assert.equal(f.ev().teams.length,0);act('u0','lbPairRespond',{id:inv,accept:true});assert.deepEqual(f.ev().teams[0].players.map(p=>p.uid).sort(),['u0','u1']);assert.throws(()=>act('u3','lbPairSit',{uid:'u0'}),/band/);assert.throws(()=>act('u0','lbPairSeat'),/sherik bor/);
 act('u2','lbPairUnseat');assert.equal(f.ev('u3').seats.length,0);
 act('u2','lbPairSeat');f.join(id,'u2','u3');assert.equal(f.ev('u4').seats.length,0);f.go(601000);
 act('u4','lbPairSeat');const inv2=act('u5','lbPairSit',{uid:'u4'});act('u4','lbPairRespond',{id:inv2,accept:true});assert.equal(f.ev().teams.length,3);
});
test('announcement data: open list only, remembers sent places, links to the pair cup, cancel cleans up',()=>{
 const gone=[],f=fix(4,{cancelled:t=>gone.push({...t.annGrp})}),id=f.create({kind:'arena',duration:60,prize:1000,places:3}),p=f.s.promo(id),tp=require('../tposter');
 assert.equal(p.pair,true);assert.equal(p.endAt,p.startAt+3600000);p.annSentTo.g1=7;p.annGrp.g1=7;assert.equal(f.s.promo(id).annSentTo.g1,7);p.mark();assert.equal(f.s.promo(id).invitedAt,f.T.t);
 assert.match(tp.joinKb(p).inline_keyboard[0][0].url,new RegExp('startapp=pt_'+id+'$'));assert.match(tp.joinKb({id:'x'}).inline_keyboard[0][0].url,/startapp=lbt_x$/);assert.match(tp.pairCap(p),/1 000 tanga/);
 f.join(id,'u0','u1');assert.equal(p.entered('u0'),true);assert.equal(p.entered('u2'),false);
 f.s.action('u0',true,{type:'lbPairCancelEvent',tid:id});assert.deepEqual(gone,[{g1:7}]);assert.throws(()=>f.s.promo(id),/yopilgan/);
});

test('bir o‘yinchiga bir vaqtda faqat bitta kutilayotgan taklif (boshqa taklif qiluvchilardan ham)', ()=>{
 const f=fix(9),id=f.create();
 f.s.action('u1',false,{type:'lbPairInvite',tid:id,uid:'u5'});
 assert.throws(()=>f.s.action('u2',false,{type:'lbPairInvite',tid:id,uid:'u5'}),/kutilmoqda/);
 assert.throws(()=>f.s.action('u0',true,{type:'lbPairSit',tid:id,uid:'u5'}),/kutilmoqda|band|bo‘lib/);
});
