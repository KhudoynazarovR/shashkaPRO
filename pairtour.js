'use strict';
const {randomUUID}=require('node:crypto');
const Swiss=require('./pairswiss');
const {swissTime,berserkTime}=require('./swissrules');
// 👥 Juftliklar turniri (2×2): Swiss va Arena. Faqat admin yaratadi; barcha amallar zalning tasdiqlangan ulanishidan keladi.
const INVITE_MS=300000,CAP=32,DELAY_MS=600000,NOSHOW_MS=120000,ARENA_NOSHOW_MS=90000,BUSY_MS=60000,EMPTY_MS=180000,BREAK_MS=20000,ARENA_GAP_MS=4000,ARENA_LAST_MS=60000,ARENA_GRACE_MS=180000,MAX_MISS=3,CHAT_MAX=100,BERSERK_PLIES=14,DRAW_PLIES=20,MERGE_MS=60000;
// Oddiy turnirdagi taqsimot (3–10 o'rin); 1 va 2 o'rin — juftlik turniri uchun
const SHARE={1:[100],2:[60,40],3:[50,30,20],4:[40,28,20,12],5:[35,25,18,13,9],6:[30,22,17,13,10,8],7:[28,20,15,12,10,8,7],8:[26,19,15,12,10,8,5,5],9:[24,18,14,11,10,8,6,5,4],10:[22,17,13,11,9,8,7,5,4,4]};
// Har bir o'yinchiga tushadigan tanga: o'rin ulushi ikki sherikka teng bo'linadi
function shares(prize,places){return (SHARE[places]||[]).map(p=>Math.floor(prize*p/200));}

function createService({store,rooms,notify=()=>{},go=()=>{},changed=()=>{},eligible,blocked,available,opening=()=>null,idle=()=>{},now=Date.now,
 ugRooms=null,soon=()=>{},hour=()=>{},online=()=>true,dm=()=>{},pay=()=>true,charge=()=>true,refund=()=>{},censor=(u,x)=>({text:x}),announce=()=>{},cancelled=()=>{}}){
 const key='pairToursV1';
 let cache=null;
 const db=()=>{if(!store.isReady())throw Error('Baza hali tayyor emas');return store.db[key]||(store.db[key]=[]);};
 const name=u=>String(store.users()[u]?.name||'O‘yinchi');
 const rating=u=>Number(store.users()[u]?.elo)||1000;
 const find=id=>{const t=db().find(t=>t.id===id);if(!t)throw Error('Turnir topilmadi');return t;};
 const save=()=>{cache=null;store.save();changed();};
 const member=(t,u)=>t.teams.some(p=>!p.out&&p.players.includes(u));
 const entered=(t,u)=>t.teams.some(p=>p.players.includes(u));
 const usable=(a,b)=>a!==b&&eligible(a)&&eligible(b)&&!blocked(a,b)&&!blocked(b,a);
 const isArena=t=>t.type==='arena';
 const solo=t=>!!t.engine&&Swiss.isSolo(t.engine);
 const isUg=t=>t.game==='ug',RM=t=>isUg(t)?ugRooms:rooms;   // Ugolki doskalari — pairug.js
 const roomId=(t,m,j)=>{const x='PT'+t.id+'_'+m.id+'_'+j;return isUg(t)?ugRooms.idOf(x):x;};
 const current=t=>t.engine?.history.at(-1);
 const liveMatches=t=>(current(t)?.matches||[]).filter(m=>!m.void&&!Swiss.done(m));
 const seatOk=(r,b)=>!!r&&String(r.white?.uid)===b.white&&String(r.black?.uid)===b.black;
 const teamLabel=p=>p.players.map(name).join(' va ');
 // Bir vaqtda ikki juftlik turnirida bo'lgan odam: boshqasidagi doskasi tugaguncha band
 const inOther=(t,u)=>db().some(x=>x!==t&&x.status==='running'&&liveMatches(x).some(m=>m.boards.some((b,j)=>!m.results[j]&&(b.white===u||b.black===u))));
 const freeFor=t=>u=>available(u)&&!inOther(t,u);
 const playing=u=>store.isReady()&&db().some(t=>['running','blocked'].includes(t.status)&&member(t,u));
 // Ro'yxat ochiqmi: boshlanguncha; Swiss — oxirgi turgacha; Arena — tugashiga 2 daqiqa qolguncha
 function joinOpen(t){
  if(t.teams.length>=CAP)return false;
  if(t.status==='reg')return t.startAt>now();
  if(t.status!=='running'||!t.engine||t.ending)return false;
  return isArena(t)?t.endAt-now()>120000:t.engine.history.length<t.rounds;
 }
 // Ochiq stollar: sherik kutayotgan yolg'iz o'yinchilar. Boshqa o'yinchi o'tirsa, juftlik darhol tuziladi
 const openSeats=t=>joinOpen(t)?(t.seats||[]).filter(x=>!entered(t,x.uid)&&!(t.banned||[]).includes(x.uid)&&eligible(x.uid)&&(t.status==='reg'||online(x.uid))):[];
 function sys(t,text){(t.chat=t.chat||[]).push({id:randomUUID().slice(0,8),sys:1,text,at:now()});if(t.chat.length>CHAT_MAX)t.chat.splice(0,t.chat.length-CHAT_MAX);}
 const tell=(t,text)=>{for(const p of t.teams)if(!p.out)for(const u of p.players)notify(u,text);};

 function view(t){
  const rows=t.engine?Swiss.standings(t.engine):[...t.teams].sort((a,b)=>b.elo-a.elo),own=new Map(t.teams.map(p=>[p.id,p]));
  const r=current(t),ms=(isArena(t)?liveMatches(t):r?.matches||[]);
  return {id:t.id,name:t.name,type:t.type||'swiss',game:t.game||'sh',rec:t.rec||'',tc:t.tc,pos:t.pos,status:t.status,startAt:t.startAt,firstAt:t.firstAt||0,endAt:t.endAt||0,durationMin:t.durationMin||0,ending:!!t.ending,finishedAt:t.finishedAt||0,rounds:t.rounds,round:isArena(t)?0:t.engine?.history.length||0,nextAt:t.nextAt||0,reason:t.reason||'',
   by:t.by||'',byN:t.byN||'',prize:t.prize||0,places:t.places||0,berserk:!!t.berserk,fire:!!t.fire,awards:t.awards||[],solo:t.engine?solo(t):isArena(t),
   teams:rows.map(p=>{const o=own.get(p.id)||{};return {id:p.id,players:p.players.map(v=>({uid:v,name:name(v),elo:rating(v),...(p.solo?{pts:p.solo[v].points,n:p.solo[v].played,hot:!!t.fire&&p.solo[v].streak>=2}:{})})),elo:p.elo,points:p.points||0,buchholz:p.buchholz||0,boardPoints:p.boardPoints||0,played:p.played||0,wins:p.wins||0,hot:!p.solo&&!!t.fire&&(p.streak||0)>=2,out:!!o.out,sheet:(p.sheet||[]).slice(-12).map(x=>[x.p,x.hot||0,x.miss?1:x.bye?2:0])};}),
   matches:ms.map(m=>({id:m.id,a:m.a,b:m.b,boards:m.boards.map((b,j)=>({white:name(b.white),black:name(b.black),whiteUid:b.white,blackUid:b.black,roomId:roomId(t,m,j),result:m.results[j]}))}))};
 }
 // Ro'yxatda: barcha faol turnirlar + oxirgi 20 ta tugagan/bekor qilingan (eski tugaganlar yo'qolmasin)
 const LISTED_DONE=20;
 function listed(){
  const all=db(),active=all.filter(t=>['reg','running','blocked'].includes(t.status));
  const done=all.filter(t=>!['reg','running','blocked'].includes(t.status)).slice(-LISTED_DONE);
  return all.filter(t=>active.includes(t)||done.includes(t));
 }
 function snapshot(u){
  if(!store.isReady())return {events:[],inbox:[]};
  if(!cache||now()-cache.at>5000||now()<cache.at){const rows=listed();cache={at:now(),rows,events:rows.map(view)};}
  const inbox=[],events=cache.events.map(e=>({...e}));
  cache.rows.forEach((t,i)=>{
   events[i].seats=openSeats(t).filter(x=>x.uid===u||usable(u,x.uid)).map(x=>({uid:x.uid,name:name(x.uid),elo:rating(x.uid),on:!!online(x.uid),auto:!!x.auto}));
   events[i].joinOpen=joinOpen(t)&&!(t.banned||[]).includes(u);
   if(joinOpen(t))for(const x of t.invites)if(x.expiresAt>now()&&(x.from===u||x.to===u))inbox.push({...x,tid:t.id,tname:t.name,fromName:name(x.from),toName:name(x.to)});
  });
  return {events,inbox};
 }
 // Ochilgan turnir sahifasi uchun: barcha turlar, jonli doskalar va chat (umumiy holatga qo'shilmaydi — og'ir)
 function pairPlayers(t,hist){
  const P=new Map();
  for(const p of t.teams||[])for(const u of p.players)P.set(u,{uid:u,name:name(u),elo:rating(u),pts:0,n:0,w:0,d:0,l:0,sh:''});
  for(const h of hist)for(const m of h.matches||[]){
   if(m.void)continue;
   const a=(t.teams||[]).find(x=>x.id===m.a),b=(t.teams||[]).find(x=>x.id===m.b);
   if(!a||!b)continue;
   (m.boards||[]).forEach((bd,j)=>{
    const z=m.results?.[j];if(!z||!z.every(Number.isFinite))return;
    const [au,bu]=a.players.includes(bd.white)?[bd.white,bd.black]:[bd.black,bd.white];
    const A=P.get(au),B=P.get(bu);
    if(A){A.pts+=z[0];A.n++;A.sh+=String(Math.min(z[0],9));if(z[0]>z[1])A.w++;else if(z[0]===z[1])A.d++;else A.l++;}
    if(B){B.pts+=z[1];B.n++;B.sh+=String(Math.min(z[1],9));if(z[1]>z[0])B.w++;else if(z[0]===z[1])B.d++;else B.l++;}
   });
  }
  return [...P.values()].sort((x,y)=>y.pts-x.pts||y.n-x.n).slice(0,200);
 }
 function detail(t,u){
  const hist=t.engine?.history||[],r=current(t);
  const boards=!r||t.status==='finished'||t.status==='cancelled'?[]:(isArena(t)?liveMatches(t):r.matches);
  return {id:t.id,remind:(t.remind||[]).includes(u),players:pairPlayers(t,hist),
   rounds:hist.map(h=>({n:h.number,arena:!!h.arena,bye:h.bye||'',missed:h.missed||[],ms:(h.arena?h.matches.filter(m=>!m.void).slice(-80).reverse():h.matches).map(m=>({id:m.id,a:m.a,b:m.b,r:m.results,bz:m.bz||null,ns:m.ns||null,...(h.solo?{w:m.boards[0].white,k:m.boards[0].black,sh:m.sh||0}:{}),rm:m.boards.map((b,j)=>roomId(t,m,j))}))})),
   live:boards.map(m=>({id:m.id,a:m.a,b:m.b,bs:m.boards.map((b,j)=>{const R=RM(t),rm=R.get(roomId(t,m,j)),v=rm&&R.simulView?R.simulView(rm):null;return {rm:roomId(t,m,j),w:b.white,b:b.black,res:m.results[j],bd:v?.bd||'',clock:v?.clock||null,turn:v?.turn||'',run:!!v?.clockRunning,last:v?.lastMove||null};})})),
   chat:t.chat||[]};
 }

 // rec: doimiy turnir andozasidan (lobby.js recTick) — oldingisi tugamagan bo'lsa ham ochiladi
 // by — oddiy o'yinchi ochsa: sovrini kamida 100 tanga, o'zidan yechiladi; bir vaqtda bittadan, hammasi bo'lib 6 tagacha
 function giveBack(t){if(t.by&&t.paid&&!t.refunded){t.refunded=true;refund(t.by,t.paid);notify(t.by,'Sovrin qaytarildi: +'+t.paid+' tanga');}}
 function create(m,rec,by){
  const rows=db(),act=rows.filter(t=>!t.rec&&['reg','running','blocked'].includes(t.status));
  if(!rec&&!by&&act.some(t=>!t.by))throw Error('Avval oldingi juftlik turnirini yakunlang');
  if(by&&act.some(t=>t.by===by))throw Error('Avval o‘zingiz ochgan juftlik turniri tugasin');
  if(by&&act.length>=6)throw Error('Hozir juftlik turnirlari ko‘p, birozdan keyin oching');
  if(by)m=Object.assign({},m,{places:Number(m.places)||3});
  const t=build(m);if(rec)t.rec=String(rec);
  if(by){if(t.prize<100)throw Error('Sovrin kamida 100 tanga bo‘lsin');if(!charge(by,t.prize))throw Error('Turnir ochish uchun '+t.prize+' tanga kerak');t.by=by;t.byN=name(by);t.paid=t.prize;}
  rows.push(t);while(rows.length>40){const i=rows.findIndex(x=>['finished','cancelled'].includes(x.status));if(i<0)break;rows.splice(i,1);}save();return t.id;
 }
 // Tekshirilgan yangi turnir (bazaga yozilmaydi): bir martalik va doimiy uchun bir xil shartlar
 function build(m){
  const title=String(m.name||'').trim().slice(0,60),type=m.kind==='arena'?'arena':'swiss',tc=String(m.tc),game=m.game==='ug'?'ug':'sh',ug=game==='ug';
  if(m.delayMinutes!=null&&![5,15,30,60].includes(Number(m.delayMinutes)))throw Error('Boshlanish vaqti noto‘g‘ri');
  const startAt=m.delayMinutes==null?Number(m.startAt):now()+Number(m.delayMinutes)*60000;
  const rounds=type==='arena'?1:Number(m.rounds),durationMin=type==='arena'?Number(m.duration):0,prize=Number(m.prize||0),places=prize?Number(m.places):0;
  if(!title)throw Error('Turnir nomini yozing');
  if(ug&&(!ugRooms||!ugRooms.TCS.includes(tc)))throw Error('Ugolki vaqtini ro‘yxatdan tanlang');
  if(!swissTime(tc))throw Error('O‘yin vaqti noto‘g‘ri');
  if(type==='swiss'&&(!Number.isInteger(rounds)||rounds<3||rounds>11))throw Error('Turlar soni 3 dan 11 gacha bo‘lsin');
  if(type==='arena'&&(!Number.isInteger(durationMin)||durationMin<10||durationMin>300))throw Error('Arena 10 dan 300 daqiqagacha bo‘lsin');
  if(!Number.isSafeInteger(startAt)||startAt<now()+60000||startAt>now()+7*86400000)throw Error('Boshlanish vaqti hozirdan keyin va 7 kundan oldin bo‘lsin');
  if(!Number.isInteger(prize)||prize<0||prize>10000000)throw Error('Sovrin miqdori noto‘g‘ri');
  if(prize&&!SHARE[places])throw Error('Sovrinli o‘rinlar 1 dan 10 gacha bo‘lsin');
  return {id:randomUUID().replace(/-/g,'').slice(0,20),name:title,game,type,rounds,durationMin,tc,pos:!ug&&m.pos==='idf'?'idf':'std',prize,places,berserk:!ug&&m.berserk===true&&berserkTime(tc),fire:m.fire===true,startAt,status:'reg',teams:[],invites:[],chat:[],remind:[]};
 }
 function chatAct(t,u,admin,m){
  if(m.type==='lbPairChatDel'){const x=(t.chat||[]).find(x=>x.id===m.mid&&!x.sys);if(!x||(x.uid!==u&&!admin))throw Error('Ruxsat yo‘q');t.chat=t.chat.filter(y=>y!==x);store.save();return;}
  const raw=String(m.text||'').replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,200);if(!raw)throw Error('Xabar bo‘sh');
  if((t.chat||[]).some(x=>x.uid===u&&now()-x.at<800))throw Error('Juda tez yozyapsiz');
  const c=censor(u,raw);if(c.error)throw Error(c.error);
  (t.chat=t.chat||[]).push({id:randomUUID().slice(0,8),uid:u,name:name(u),text:c.text,at:now()});if(t.chat.length>CHAT_MAX)t.chat.splice(0,t.chat.length-CHAT_MAX);
  store.save();
 }
 function enter(t,p){
  if(t.engine){Swiss.addTeam(t.engine,p);sys(t,teamLabel(p)+' qo‘shildi');}
  t.teams.push(p);
 }
 function pairUp(t,a,b){
  const p={id:randomUUID(),players:[a,b],elo:Math.round((rating(a)+rating(b))/2)};enter(t,p);
  t.invites=t.invites.filter(x=>!p.players.includes(x.from)&&!p.players.includes(x.to));t.seats=(t.seats||[]).filter(x=>!p.players.includes(x.uid));save();return p;
 }
 // Tizim topgan sherik: ikkalasiga ham xabar boradi
 function matched(t,a,b){
  const p=pairUp(t,a,b);
  for(const [x,y] of [[a,b],[b,a]]){const text='Tizim sizga sherik topdi: '+name(y)+'. Juftligingiz tayyor!';notify(x,text);dm(x,'«'+t.name+'». '+text,t.id);}
  return p;
 }
 const near=(l,u)=>l.sort((a,b)=>(!!online(b.uid)-!!online(a.uid))||Math.abs(rating(a.uid)-rating(u))-Math.abs(rating(b.uid)-rating(u)))[0];
 // Boshlanishiga 1 daqiqa qolganda (va turnir ketayotganda) yolg'iz kutayotganlar reytingi yaqin odam bilan birlashtiriladi
 function mergeSeats(t){
  return; // roziliksiz juftlik tuzilmasin: o'yinchi o'zi taklifni qabul qilishi kerak
  if(t.status==='reg'&&t.startAt-now()>MERGE_MS)return;
  if((t.seats||[]).length<2)return;
  const skip=new Set();
  while(joinOpen(t)){
   const l=openSeats(t).filter(x=>!skip.has(x.uid)).sort((a,b)=>(!!online(b.uid)-!!online(a.uid))||rating(b.uid)-rating(a.uid));if(l.length<2)return;
   const a=l[0],b=near(l.slice(1).filter(x=>usable(a.uid,x.uid)),a.uid);
   if(b)matched(t,a.uid,b.uid);else skip.add(a.uid);
  }
 }
 function action(u,admin,m){
  const adminOnly=['lbPairResume','lbPairKick','lbPairUnban'].includes(m.type),read=['lbPairDetail','lbPairRemind'].includes(m.type);
  if(!read&&!(admin&&(adminOnly||['lbPairChatDel','lbPairCreate','lbPairCancelEvent'].includes(m.type)))&&!eligible(u))throw Error('Tasdiqlangan hisob kerak');
  if(adminOnly&&!admin)throw Error('Faqat admin');
  if(m.type==='lbPairCreate')return create(m,'',admin?'':u);
  const t=find(String(m.tid||''));
  if(m.type==='lbPairDetail')return detail(t,u);
  if(m.type==='lbPairChat'||m.type==='lbPairChatDel'){chatAct(t,u,admin,m);return detail(t,u);}
  if(m.type==='lbPairRemind'){if(t.status!=='reg')throw Error('Turnir boshlangan');t.remind=t.remind||[];const i=t.remind.indexOf(u);if(i>=0)t.remind.splice(i,1);else if(t.remind.length<2000)t.remind.push(u);store.save();return detail(t,u);}
  if(m.type==='lbPairCancelEvent'){
   if(!admin&&!(t.by&&t.by===u&&t.status==='reg'))throw Error('Faqat admin yoki tashkilotchi bekor qila oladi');
   if(!['reg','blocked'].includes(t.status))throw Error('Faqat admin, ro‘yxat yoki to‘xtatilgan holatda');
   if(t.status==='blocked'&&liveMatches(t).some(m=>m.boards.some((b,j)=>{const r=RM(t).get(roomId(t,m,j));return r&&!r.finished;})))throw Error('Avval jonli doskalar yakunlansin');
   for(const x of new Set([...t.teams.filter(p=>!p.out).flatMap(p=>p.players),...(t.seats||[]).map(s=>s.uid)])){notify(x,'Turnir bekor qilindi: '+t.name);dm(x,'«'+t.name+'» bekor qilindi.',t.id);}
   t.status='cancelled';t.invites=[];giveBack(t);save();cancelled(t);return;
  }
  if(m.type==='lbPairResume'){
   if(t.status!=='blocked'||!t.engine)throw Error('Faqat admin, to‘xtatilgan turnir uchun');
   t.status='running';t.reason='';t.waitSince=0;t.roundAt=now();
   // Yo'qolgan doskalar qayta ochiladi: natijasi yozilgan doskalarga tegilmaydi
   for(const x of liveMatches(t)){x.from=now();if(!openMatch(t,x))return;}
   save();return;
  }
  if(m.type==='lbPairUnban'){   // admin: chiqarilgan o'yinchini turnirga qayta ruxsat beradi (eski juftlikka qaytmaydi)
   const x=String(m.uid||'');if(!(t.banned||[]).includes(x))throw Error('Bu o‘yinchi chiqarilmagan');
   t.banned=t.banned.filter(y=>y!==x);save();return;
  }
  if(m.type==='lbPairKick'){   // admin juftlikni chiqaradi: joriy uchrashuvi yutqazilgan, qayta yozila olmaydi
   const p=t.teams.find(p=>p.id===m.team&&!p.out);if(!p)throw Error('Juftlik topilmadi');
   if(!['reg','running'].includes(t.status))throw Error('Hozir chiqarib bo‘lmaydi');
   t.banned=[...new Set([...(t.banned||[]),...p.players])];
   t.invites=t.invites.filter(i=>!t.banned.includes(i.from)&&!t.banned.includes(i.to));
   t.seats=(t.seats||[]).filter(x=>!t.banned.includes(x.uid));
   if(t.status==='reg')t.teams=t.teams.filter(x=>x!==p);
   else{
    p.out=true;sys(t,teamLabel(p)+' turnirdan chiqarildi');
    for(const x of liveMatches(t)){
     if(x.a!==p.id&&x.b!==p.id)continue;
     for(let j=0;j<x.boards.length;j++){
      if(x.results[j])continue;
      const w=p.players.includes(x.boards[j].white)?'black':'white',id=roomId(t,x,j);
      if(RM(t).forfeit)RM(t).forfeit(id,w,'resign');
      if(!x.results[j]){Swiss.record(t.engine,x.id,j,w,{now:now()});if(Swiss.done(x))settle(t,x);}
     }
    }
    if(!isArena(t)&&current(t)&&Swiss.complete(current(t))&&!(t.nextAt>now()))t.nextAt=now()+BREAK_MS;
   }
   for(const u of p.players)notify(u,'Admin juftligingizni «'+t.name+'» turniridan chiqardi');
   save();return;
  }
  if(m.type==='lbPairLeave'){
   const p=t.teams.find(p=>!p.out&&p.players.includes(u));if(!p)return;
   if(t.status==='reg')t.teams=t.teams.filter(x=>x!==p);
   else if(t.status==='running'){if(liveMatches(t).some(x=>x.a===p.id||x.b===p.id))throw Error(solo(t)?'Avval sizning va sherigingizning partiyasi tugasin':'Avval uchrashuvingizni tugating');p.out=true;sys(t,teamLabel(p)+' turnirdan chiqdi');}
   else throw Error('Hozir chiqib bo‘lmaydi');
   for(const x of p.players)if(x!==u)notify(x,name(u)+' juftlikdan chiqdi');
   save();return;
  }
  if(!joinOpen(t))throw Error('Ro‘yxat yopilgan');
  t.invites=t.invites.filter(i=>i.expiresAt>now());
  if((t.banned||[]).includes(u))throw Error('Siz bu turnirdan chiqarilgansiz');
  if(m.type==='lbPairSeat'){if(entered(t,u))throw Error('Sizda allaqachon sherik bor');t.seats=t.seats||[];if(!t.seats.some(x=>x.uid===u))t.seats.push({uid:u,at:now()});save();return;}
  if(m.type==='lbPairAuto'){   // «Tizim topib bersin»: kutayotganlardan reytingi eng yaqini, bo'lmasa navbatga turadi
   if(entered(t,u))throw Error('Sizda allaqachon sherik bor');
   t.seats=(t.seats||[]).filter(x=>x.uid!==u);t.seats.push({uid:u,at:now(),auto:1});save();return;
  }
  if(m.type==='lbPairUnseat'){t.seats=(t.seats||[]).filter(x=>x.uid!==u);save();return;}
  if(m.type==='lbPairSit'){
   const b=String(m.uid||'');if(!openSeats(t).some(x=>x.uid===b))throw Error('Joy band bo‘ldi yoki stol yopildi');
   if(!usable(u,b)||entered(t,u))throw Error('Bu o‘yinchiga sherik bo‘lib bo‘lmaydi');
   if(t.invites.some(i=>i.to===b))throw Error('Taklif kutilmoqda');
   const i={id:randomUUID(),from:u,to:b,expiresAt:now()+INVITE_MS};t.invites.push(i);save();   // b rozi bo'lmaguncha juftlik tuzilmaydi
   notify(b,'Juftlik turniriga yangi taklif: '+name(u));dm(b,name(u)+' sizni «'+t.name+'» juftlik turniriga sherik qilib chaqirdi. Taklif 5 daqiqa amal qiladi.',t.id);return i.id;
  }
  if(m.type==='lbPairInvite'){
   const b=String(m.uid||'');if((t.banned||[]).includes(b))throw Error('Bu o‘yinchi turnirdan chiqarilgan');if(!usable(u,b)||entered(t,u)||entered(t,b))throw Error('Sheriklik mavjud emas');
   if(t.invites.some(i=>i.from===u)||t.invites.some(i=>i.to===b))throw Error('Taklif kutilmoqda');
   t.cooldown=(t.cooldown||[]).filter(x=>x.until>now());if(t.cooldown.some(x=>x.uid===u))throw Error('Taklif yuborish uchun 30 soniya kuting');
   t.cooldown.push({uid:u,until:now()+30000});
   const i={id:randomUUID(),from:u,to:b,expiresAt:now()+INVITE_MS};t.invites.push(i);save();
   notify(b,'Juftlik turniriga yangi taklif: '+name(u));dm(b,name(u)+' sizni «'+t.name+'» juftlik turniriga sherik qilib chaqirdi. Taklif 5 daqiqa amal qiladi.',t.id);return i.id;
  }
  const i=t.invites.find(i=>i.id===m.id);if(!i)throw Error('Taklif eskirgan');
  if(m.type==='lbPairCancel'){if(i.from!==u)throw Error('Ruxsat yo‘q');t.invites=t.invites.filter(x=>x!==i);save();return;}
  if(m.type!=='lbPairRespond'||i.to!==u||typeof m.accept!=='boolean')throw Error('Ruxsat yo‘q');
  if(!m.accept){t.invites=t.invites.filter(x=>x!==i);save();notify(i.from,'Sheriklik taklifi rad etildi');return;}
  if(!usable(i.from,u)||entered(t,u)||entered(t,i.from))throw Error('Juftlikni tasdiqlab bo‘lmadi');
  const p=pairUp(t,i.from,u);notify(i.from,'Sheriklik tasdiqlandi: '+name(u));return p.id;
 }

 function fail(t,reason){t.status='blocked';t.reason=reason;save();}
 function goBoth(t,m,j){
  const b=m.boards[j],id=roomId(t,m,j),round=isArena(t)?0:t.engine.history.length;
  for(const [u,color,o] of [[b.white,'white',b.black],[b.black,'black',b.white]]){
   go(u,{roomId:id,tname:t.name,round,color,opponent:name(o),tc:t.tc});
   dm(u,'«'+t.name+'»: '+(round?round+'-tur':'yangi partiya')+' boshlandi. Raqibingiz: '+name(o)+'. O‘yin sizni kutyapti.',t.id);
  }
 }
 function openMatch(t,m){
  const op=t.pos==='idf'?opening():null;
  for(let j=0;j<m.boards.length;j++){
   if(m.results[j])continue;
   const b=m.boards[j],id=roomId(t,m,j),R=RM(t),had=R.get(id);
   const room=had||R.create(id,{noshowMs:isArena(t)?ARENA_NOSHOW_MS:NOSHOW_MS,tc:t.tc,locked:true,noBerserk:!t.berserk,swissBerserk:!!t.berserk,opening:op,white:{uid:b.white,name:name(b.white)},black:{uid:b.black,name:name(b.black)}});
   if(!seatOk(room,b)){fail(t,'Doska ochilmadi');return false;}
   if(!had)goBoth(t,m,j);
  }
  return true;
 }
 // Kelmagan juftlik: bu turda 0 ochko, turnir esa davom etadi. Ketma-ket MAX_MISS marta kelmasa — chiqariladi
 function missed(t,id){
  const p=t.teams.find(p=>p.id===id);if(!p||p.out)return;
  p.miss=(p.miss||0)+1;
  if(p.miss>=MAX_MISS){p.out=true;sys(t,teamLabel(p)+' kelmagani uchun turnirdan chiqarildi');for(const u of p.players)notify(u,'Ketma-ket kelmaganingiz uchun turnirdan chiqarildingiz');}
 }
 // Arena: kelmagan o'yinchi 0 ochko oladi va dam oladi, sherigi esa o'ynayveradi
 function settleSolo(t,m){
  const b=m.boards[0],P=t.pl=t.pl||{};
  [b.white,b.black].forEach((u,side)=>{const x=P[u]=P[u]||{miss:0};x.miss=m.ns?.[0]&&m.results[0][side]===0?x.miss+1:0;x.free=now();x.rest=x.miss?now()+60000*Math.min(5,x.miss):0;});
 }
 function settle(t,m){
  if(solo(t))return settleSolo(t,m);
  for(const [id,side] of [[m.a,0],[m.b,1]]){
   if((m.ns||[]).some((x,j)=>x&&m.results[j][side]===0))missed(t,id);
   else{const p=t.teams.find(p=>p.id===id);if(p)p.miss=0;}
  }
 }
 function finish(t){
  t.status='finished';t.finishedAt=now();t.invites=[];t.ending=false;
  if(!t.prizeDone){
   t.prizeDone=true;t.awards=[];
   const rows=Swiss.standings(t.engine).filter(x=>x.played>0&&!t.teams.find(p=>p.id===x.id)?.out);
   if(t.prize>0){
    shares(t.prize,Math.min(t.places||3,rows.length)).forEach((amt,i)=>{
     const x=rows[i];t.awards.push({team:x.id,place:i+1,amt});
     if(amt>0)for(const u of x.players)if(pay(u,amt,'pair_prize_'+(i+1)))notify(u,'🏆 '+(i+1)+'-o‘rin mukofoti: +'+amt+' tanga');
    });
   }
   if(!rows.length)giveBack(t);
   sys(t,rows[0]?'Turnir tugadi. G‘oliblar: '+teamLabel(rows[0]):'Turnir tugadi');
  }
  save();
 }
 function advance(t){
  if(t.engine.history.length>=t.rounds)return finish(t);
  const act=t.teams.filter(p=>!p.out),busy=act.filter(p=>!p.players.every(freeFor(t)));
  const away=act.filter(p=>p.miss>0&&!p.players.every(online));
  if(busy.length){t.waitSince=t.waitSince||now();if(now()-t.waitSince<BUSY_MS)return;}
  const skip=new Set([...busy,...away].map(p=>p.id));
  if(act.length-skip.size<2){
   t.waitSince=t.waitSince||now();if(now()-t.waitSince<EMPTY_MS)return;
   if(t.engine.history.length)return finish(t);
   t.status='cancelled';t.reason='O‘ynashga tayyor juftliklar yetmadi';giveBack(t);save();return;
  }
  t.waitSince=0;
  const out=t.teams.filter(p=>p.out).map(p=>p.id),r=Swiss.nextRound(t.engine,[...skip,...out]);
  current(t).missed=[...skip];
  t.roundAt=now();t.nextAt=0;
  for(const id of skip)missed(t,id);
  sys(t,r.number+'-tur boshlandi');
  if(r.bye){const p=t.teams.find(p=>p.id===r.bye);for(const u of p?.players||[])notify(u,t.name+': bu turda dam olasiz (+1 ochko)');}
  save();
  for(const m of current(t).matches)if(!openMatch(t,m))return;
  changed();
 }
 function onFinish(room){
  const ug=String(room?.id).startsWith('mx:ug:');if(!ug&&!String(room?.id).startsWith('PT'))return false;
  if(!store.isReady())return true;
  for(const t of db()){
   if(!['running','blocked'].includes(t.status)||!t.engine||(ug?!isUg(t):!String(room.id).startsWith('PT'+t.id+'_')))continue;
   for(const m of current(t)?.matches||[])for(let j=0;j<m.boards.length;j++)if(!m.void&&roomId(t,m,j)===room.id){
    if(!seatOk(room,m.boards[j])){fail(t,'Doska ishtirokchilari mos emas');return true;}
    const w=room.noshowBoth?'both':room.winner==='white'||room.winner==='black'?room.winner:'draw',noshow=!!room.noshowBoth||room.reason==='noshow';
    const berserk=!!t.berserk&&!noshow&&(w==='white'||w==='black')&&!!room.berserk?.[w]&&(room.plies||0)>=BERSERK_PLIES;
    if(Swiss.record(t.engine,m.id,j,w,{berserk,noshow,short:solo(t)&&w==='draw'&&(room.plies||0)<DRAW_PLIES,now:now()})){
     if(Swiss.done(m))settle(t,m);
     if(!isArena(t)&&Swiss.complete(current(t)))t.nextAt=now()+BREAK_MS;
     save();
    }
    return true;
   }
  }
  return !ug;
 }
 function start(t){
  if(t.teams.length<2){
   if(!t.delayed){t.delayed=true;t.firstAt=t.startAt;t.startAt=now()+DELAY_MS;t.reason='';tell(t,t.name+': juftliklar yetmadi, boshlanish 10 daqiqaga surildi');sys(t,'Boshlanish 10 daqiqaga surildi: kamida 2 juftlik kerak');save();return;}
   t.status='cancelled';t.reason='Kamida ikki juftlik kerak';t.invites=[];giveBack(t);save();cancelled(t);return;
  }
  t.engine=Swiss.create(t.teams,t.rounds,{fire:!!t.fire});t.status='running';t.startedAt=now();t.nextAt=now();
  if(isArena(t)){Swiss.startArena(t.engine);t.endAt=now()+t.durationMin*60000;sys(t,'Arena boshlandi, '+t.durationMin+' daqiqa');}
  save();announce(t);
  for(const u of t.remind||[])if(!member(t,u)){notify(u,'Turnir boshlandi: '+t.name);dm(u,'Turnir boshlandi: '+t.name,t.id);}
 }
 function boards(t,limit){
  for(const m of liveMatches(t))for(let j=0;j<m.boards.length;j++){
   if(m.results[j])continue;
   const b=m.boards[j],id=roomId(t,m,j),rm=RM(t).get(id);
   if(!seatOk(rm,b)){fail(t,'Tiklashda doska topilmadi; natija to‘qilmadi');return false;}
   if(rm.finished)onFinish(rm);else if(!isUg(t)&&now()-(m.from||t.roundAt)>=limit)idle({roomId:id,done:false});
  }
  return true;
 }
 function arenaTick(t){
  if(!boards(t,ARENA_NOSHOW_MS)||t.status!=='running')return;
  const live=liveMatches(t);
  if(now()>=t.endAt){
   if(!t.ending){t.ending=true;save();}
   if(live.length&&now()-t.endAt<ARENA_GRACE_MS)return;
   for(const m of live)m.void=true;
   return finish(t);
  }
  if(t.endAt-now()<ARENA_LAST_MS)return;
  const busy=new Set(live.flatMap(m=>[m.boards[0].white,m.boards[0].black])),P=t.pl||{};
  const free=t.teams.filter(p=>!p.out).flatMap(p=>p.players).filter(u=>!busy.has(u)&&now()-(P[u]?.free||0)>=ARENA_GAP_MS&&now()>=(P[u]?.rest||0)&&online(u)&&freeFor(t)(u));
  if(free.length<2)return;
  const made=Swiss.arenaPairs(t.engine,free,{now:now(),waited:u=>now()-(P[u]?.free||t.startedAt||now())});
  if(!made.length)return;
  save();for(const m of made)if(!openMatch(t,m))return;
  changed();
 }
 function tick(){
  if(!store.isReady()||(rooms.restore&&!rooms.restore()))return;
  for(const t of db()){try{
   if(t.status==='reg'||t.status==='running')mergeSeats(t);
   if(t.status==='reg'){
    const left=t.startAt-now();
    if(t.rec&&left<=3600000&&left>0&&!t.hourAt){t.hourAt=now();store.save();hour(t);}   // doimiy turnir: guruhlarga e'lon 1 soat oldin
    if(left<=0)start(t);
    else if(left<=900000&&!t.told){t.told=true;store.save();soon(t);for(const p of t.teams)for(const u of p.players)dm(u,'«'+t.name+'» '+Math.max(1,Math.round(left/60000))+' daqiqadan keyin boshlanadi. Tayyor turing!',t.id);}
   }
   if(t.status!=='running')continue;
   if(isArena(t)){arenaTick(t);continue;}
   const r=current(t);
   if(!r||Swiss.complete(r)){if((t.nextAt||0)<=now())advance(t);continue;}
   boards(t,NOSHOW_MS);
  }catch(e){fail(t,'Turnir xatosi: '+e.message);}}
 }
 function resume(u){
  if(!store.isReady())return;
  for(const t of db()){
   if(t.status!=='running')continue;
   for(const m of liveMatches(t))for(let j=0;j<m.boards.length;j++){
    if(m.results[j])continue;const b=m.boards[j],id=roomId(t,m,j),rm=RM(t).get(id);
    if(!seatOk(rm,b)||rm.finished||![b.white,b.black].includes(u))continue;
    const color=u===b.white?'white':'black';
    go(u,{roomId:id,tname:t.name,round:isArena(t)?0:t.engine.history.length,color,opponent:name(color==='white'?b.black:b.white),tc:t.tc});return;
   }
  }
 }
 // Shohsupa rasmi uchun birinchi uch juftlik
 function podium(tid){
  const t=find(String(tid||''));if(t.status!=='finished')throw Error('Turnir hali tugamagan');
  const rows=Swiss.standings(t.engine).filter(x=>x.played>0&&!t.teams.find(p=>p.id===x.id)?.out).slice(0,3);if(!rows.length)throw Error('Natija yo‘q');
  return {id:t.id,name:t.name,type:t.type||'swiss',tc:t.tc,teams:t.teams.length,top:rows.map((x,i)=>({points:x.points,prize:(t.awards||[]).find(a=>a.team===x.id)?.amt||0,players:x.players.map(u=>({uid:u,name:name(u)}))}))};
 }
 // Guruh e'loni va a'zolarga taklif uchun: yuborilgan joylar turnirning o'zida saqlanadi
 function promo(tid){
  const t=find(String(tid||''));if(!joinOpen(t))throw Error('Ro‘yxat yopilgan, e’lon yuborib bo‘lmaydi');
  t.annSentTo=t.annSentTo||{};t.annGrp=t.annGrp||{};
  return {pair:true,game:t.game||'sh',rec:t.rec||'',rated:false,id:t.id,name:t.name,type:t.type||'swiss',status:t.status,tc:t.tc,pos:t.pos,startAt:t.startAt,endAt:isArena(t)?(t.endAt||t.startAt+t.durationMin*60000):0,durationMin:t.durationMin||0,rounds:t.rounds,prize:t.prize||0,places:t.places||0,annSentTo:t.annSentTo,annGrp:t.annGrp,invitedAt:t.invitedAt||0,
   entered:u=>entered(t,u)||(t.banned||[]).includes(u),open:()=>joinOpen(t),mark:()=>{t.invitedAt=now();store.save();},saved:()=>store.save()};
 }
 // Oldindan «Qatnashaman» bosgan odam ro'yxat ochilganda sherik kutayotganlar qatoriga tushadi
 function seat(tid,u){
  const t=find(tid);if(!eligible(u)||!joinOpen(t)||entered(t,u)||(t.banned||[]).includes(u))return {};
  t.seats=t.seats||[];if(!t.seats.some(x=>x.uid===u))t.seats.push({uid:u,at:now()});save();return {ok:true};
 }
 // Eslatma va kalendar uchun qisqa ko'rinish; reminded — 15 daqiqalik eslatmada faqat juftligi borlar chiqarib tashlanadi
 function brief(tid,soonOnly){
  const t=find(tid);return {pair:true,id:t.id,rec:t.rec||'',name:t.name,startAt:t.startAt,tc:t.tc,prize:t.prize||0,watch:Object.fromEntries((t.remind||[]).map(u=>[u,1])),players:{has:u=>entered(t,u)||(!soonOnly&&(t.seats||[]).some(x=>x.uid===u))}};
 }
 return {snapshot,action,playing,tick,onFinish,resume,podium,promo,create,build,seat,brief};
}
module.exports={createService,shares};
