'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), R=require('../swissrules'), C=require('../groupcleanup');
test('Swiss normal and optional bonus rules',()=>{
 const s=(x)=>R.score({winner:'white',plies:14,...x});
 assert.deepEqual([s({}).sw,s({winner:'black'}).sb,s({winner:'draw'}).sw],[2,2,1]);
 assert.equal(s({both:true}).sw,0);
 assert.equal(s({enabled:true,berserk:{white:true}}).sw,3);
 assert.equal(s({enabled:true,berserk:{white:true},plies:13}).sw,2);
 assert.equal(s({fire:true,streakW:2}).sw,4);
 assert.equal(s({fire:true,streakW:2,enabled:true,berserk:{white:true}}).sw,5);
 assert.equal(s({reason:'noshow',fire:true,streakW:2,enabled:true,berserk:{white:true}}).sw,2);
 assert.equal(s({winner:'draw',fire:true,streakW:2}).streakW,0);
 assert.equal(R.berserkTime('1+1'),false);assert.equal(R.berserkTime('0+1'),false);assert.equal(R.berserkTime('5+3'),true);
 assert.ok(R.compare({score:6,buch:10,sb:5,name:'A'},{score:6,buch:9,sb:10,name:'B'},true)<0);
});
test('message expiry survives checkpoint; 429 retries; private messages ignored',async()=>{
 let now=1000000,saved=[],calls=0,r={ok:true};
 const opts={now:()=>now,persist:async x=>{saved=JSON.parse(JSON.stringify(x))},remove:async()=>{calls++;return r}};
 let q=C.createQueue(opts);assert.equal(q.track('123',1,{due:now}),false);q.track('-1001',1,{due:now+C.RESULT_MS});await q.flush();
 q=C.createQueue({...opts,initial:saved});await q.tick();assert.equal(calls,0);now+=C.RESULT_MS;r={error_code:429,parameters:{retry_after:30}};await q.tick();assert.equal(calls,1);assert.equal(q.size(),1);now+=29000;await q.tick();assert.equal(calls,1);now+=1000;r={ok:true};await q.tick();assert.equal(calls,2);assert.equal(q.size(),0);
 assert.equal(C.cardDue({text:'🏁 x',cancelled:true},now).due,now+C.CANCEL_MS);
});

const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),os=require('node:os');
const src=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('compact podium order and safe text, no podium on second page',()=>{
 const code=src('lobbyclient.js').split('/* lobbyclient.js')[0],box={innerHTML:''},win={__tvPg:{}};
 vm.runInNewContext(code,{window:win,document:{getElementById:id=>id==='tvPod'?box:null}});
 const t={id:'x',status:'finished',players:[{uid:'a',name:'First',score:8,games:4},{uid:'b',name:'Second',score:7,games:4},{uid:'c',name:'<Third>',score:6,games:4}]};
 win.spPod(t);assert.ok(box.innerHTML.indexOf('Second')<box.innerHTML.indexOf('First'));assert.ok(box.innerHTML.indexOf('First')<box.innerHTML.indexOf('&lt;Third&gt;'));assert.ok(!box.innerHTML.includes('<Third>'));
 win.__tvPg.x=1;win.spPod(t);assert.equal(box.innerHTML,'');assert.ok(!src('tarena.js').includes('function fanfare()'));assert.ok(!src('lobbyclient.js').includes('src="/podium.jpg"'));
});
test('legacy game lookup survives restart and does not return wrong opponent',async()=>{
 const {createArchive}=require('../gamearchive'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'sp-tarchive-'));
 try{
 const store={users:()=>({}),isReady:()=>true},game={id:'TabcR1B1',at:1700000000000,wu:'1',bu:'2',w:'A',b:'B',win:'white',m:[[5,0,4,1,[]]]};
 let a=createArchive(store,dir,{background:false,log:false});assert.equal(a.record(game),true);await a.sync();
 a=createArchive(store,dir,{background:false,log:false});assert.equal((await a.findRoom(game.id,'1','2')).w,'A');assert.equal(await a.findRoom(game.id,'2','1'),null);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('Swiss recovery reattaches exact seats and blocks missing boards',()=>{
 const s=src('lobby.js'),i=s.indexOf('  function restoreSwiss('),j=s.indexOf('  function tLoad()',i),rooms=new Map(),links=new Map(),timers=[];
 const restore=vm.runInNewContext(s.slice(i,j)+'\nrestoreSwiss',{roomsApi:{get:id=>rooms.get(id)},roomToBoard:links,console:{log:()=>{}},NOSHOW_MS:120000,NEXT_ROUND_MS:1000,setTimeout:(fn,ms)=>{timers.push(ms);return{unref(){}}},finishT:()=>{},startRound:()=>{},checkNoShows:()=>{}});
 const t={id:'t',status:'running',round:1,rounds:2,cur:[{roomId:'r',white:'1',black:'2'}],players:new Map()};rooms.set('r',{white:{uid:'1'},black:{uid:'2'}});restore(t,100);assert.equal(t.recoveryBlocked,false);assert.equal(links.get('r').t,t);assert.equal(timers[0],120000);rooms.clear();restore(t,100);assert.equal(t.recoveryBlocked,true);assert.equal(timers.length,1);
});
test('finished results can be hidden by authenticated admin only',()=>{
 const s=src('lobby.js'),i=s.indexOf("    if(m.type==='lbTHide'){"),j=s.indexOf("    if(m.type==='lbTArchivePage'){",i);let saved=0,denied=0,acks=[];const t={id:'t',status:'finished',players:new Map()};
 const fn=vm.runInNewContext('(function(c,m){const uid=c.lb.uid;'+s.slice(i,j)+'})',{t0:t,archiveEpoch:1,economy:{isAdmin:id=>id==='admin'},err:()=>denied++,saveTournaments:()=>saved++,send:(_ws,msg)=>acks.push(msg),push:()=>{},Date});
 assert.equal(fn({lb:{uid:'owner',tg:true}},{type:'lbTHide'}),true);assert.equal(t.hiddenAt,undefined);assert.equal(fn({lb:{uid:'admin',tg:false}},{type:'lbTHide'}),true);assert.equal(t.hiddenAt,undefined);assert.equal(fn({lb:{uid:'admin',tg:true}},{type:'lbTHide'}),true);assert.ok(t.hiddenAt>0);assert.equal(saved,1);assert.equal(denied,2);assert.equal(acks.length,1);assert.equal(acks[0].type,'lbTHidden');assert.equal(acks[0].tid,'t');assert.equal(acks[0].epoch,2);
});

test('500 player Swiss result grid renders 50 pages of ten, opponent numbers and BH',()=>{
 const s=src('lobbyclient.js'),a=s.indexOf('  function renderMain(t){'),b=s.indexOf('  function renderChat(t){',a),els={},win={__tvPg:{},spPod(){}};
 const g=id=>els[id]||(els[id]={style:{},innerHTML:'',textContent:'',closest:()=>null,classList:{toggle(){}}});
 const render=vm.runInNewContext(s.slice(a,b)+'\nrenderMain',{g,window:win,esc:v=>String(v??''),meUid:()=> '499',St:()=>({me:{adm:false}}),tvAvS:()=>'',dTxt:String,SV:{},joined:()=>false,hm:String});
 const t={id:'test500',name:'500 players',type:'swiss',status:'finished',tc:'5+3',rounds:9,round:9,players:Array.from({length:500},(_,i)=>({uid:String(i+1),name:'P'+(i+1),elo:2400-i,score:18,buch:90,grid:Array.from({length:9},(_,r)=>({rd:r+1,pts:2,rid:'R'+(i+1)+'_'+r,opp:String((i+13)%500+1),col:'w'}))}))};
 for(let p=0;p<50;p++){win.__tvPg.test500=p;render(t);const h=g('tvTable').innerHTML;assert.equal((h.match(/data-tv="pl" data-uid="/g)||[]).length,10);assert.ok(h.includes((p*10+1)+'-'+(p*10+10)+' / 500'));assert.equal((h.match(/data-round="/g)||[]).length,90);assert.ok(h.includes('>BH<'));assert.ok(h.includes('#'+((p*10+13)%500+1)));}
 assert.equal(win.__tvNav.np,50);assert.equal(win.__tvNav.me,49);
});
test('finished tournaments are not removed by age and archive pages omit hidden entries',()=>{
 const s=src('lobby.js'),i=s.indexOf('  function archivedTours('),j=s.indexOf('  function sharedJson()',i);const old={id:'a',status:'finished',type:'swiss',finishedAt:1},hidden={id:'b',status:'finished',type:'swiss',hiddenAt:1},live={id:'c',status:'running',type:'swiss'};
 const fn=vm.runInNewContext(s.slice(i,j)+'\narchivedTours',{tournaments:new Map([['a',old],['b',hidden],['c',live]])});
 assert.deepEqual(Array.from(fn('swiss'),x=>x.id),['a']);assert.ok(!s.includes("t.status === 'finished' && now - t.finishedAt > KEEP_FINISHED"));
});

test('Swiss custom time matches supported room clock and late join closes before final pairing',()=>{const R=require('../swissrules');const s=src('rooms.js'),a=s.indexOf('function tcParse('),b=s.indexOf('\n',a);const parse=vm.runInNewContext(s.slice(a,b)+'\ntcParse',{TCS:{}});for(const tc of ['0+1','0.25+0','7+4','25+10','90+30','180+60','1.25+15','0+60']){assert.equal(R.swissTime(tc),true);assert.ok(parse(tc));}for(const tc of ['0+0','181+0','1+61','-1+0','0.1+0','bad','5+'])assert.equal(R.swissTime(tc),false);const t={status:'running',type:'swiss',rounds:7,round:6};assert.equal(R.lateJoin(t),true);assert.equal(R.lateJoin({...t,round:7}),false);assert.equal(R.lateJoin({...t,type:'olympic'}),false);assert.equal(R.lateJoin({...t,mix:['sh']}),false);assert.equal(R.lateJoin({...t,recoveryBlocked:true}),false);assert.equal(R.lateJoin({...t,status:'finished'}),false);});

test('Swiss create form defaults to 3+2 while allowing custom clock',()=>{const s=src('tlist.js');assert.match(s,/id="tfSwissBase" value="3"/);assert.match(s,/id="tfSwissInc" value="2"/);assert.equal(require('../swissrules').swissTime('3+2'),true);});

test('group directory validates links, persists edits, counts, ordering and hide/restore',async()=>{
 const D=require('../groupdirectory'),store={db:{},isReady:()=>true,saveSection:k=>assert.equal(k,'groupDirectory')};let now=10000000,calls=0;
 const tg=async(method,p)=>{calls++;return method==='getChat'?{ok:true,result:{type:'supergroup'}}:{ok:true,result:37};};
 let d=D.create(store,tg,()=>now);
 for(const bad of ['javascript:alert(1)','https://evil.example/t.me/abcde','https://t.me/share','https://t.me/abcde/12','https://t.me/abcde?x=1','https://t.me/abcde#x'])assert.equal(D.linkOf(bad),null);
 const a=d.change({action:'save',name:'Shashka UZ',link:'@ShashkaUZ',flag:'🇺🇿',order:2,official:true});
 const b=d.change({action:'save',name:'Private',link:'https://t.me/+ExampleInvite123',flag:'🌐',order:1});
 assert.equal(d.list()[0].id,b.id);assert.equal(d.list()[1].link,'https://t.me/shashkauz');
 assert.throws(()=>d.change({action:'save',name:'Duplicate',link:'https://t.me/shashkauz',order:2}),/avval/);
 assert.equal(d.list()[1].count,null);await d.refresh();assert.equal(d.list()[1].count,37);assert.equal(d.list()[0].count,null);assert.equal(calls,2);await d.refresh();assert.equal(calls,2);
 d.change({action:'hide',id:a.id});assert.equal(d.list().length,1);assert.equal(d.list(true).length,2);
 d=D.create(store,tg,()=>now);assert.equal(d.list().length,1);d.change({action:'restore',id:a.id});assert.equal(d.list()[1].count,37);assert.equal(d.list()[1].official,true);
 assert.ok(!Object.hasOwn(d.list()[1],'chatId'));assert.equal(d.list(true)[1].chatId,'@shashkauz');
 now+=1800001;const fail=D.create(store,async()=>{throw Error('offline')},()=>now);await fail.refresh();assert.equal(fail.list()[1].count,null);
});
test('group directory admin mutations require authenticated Telegram admin',()=>{
 const s=src('lobby.js'),i=s.indexOf("    if(m.type==='lbGroupsEdit'){"),j=s.indexOf("    if(m.type==='lbSMChat')",i);let changed=0,denied=0;
 const fn=vm.runInNewContext('(function(c,m){const uid=c.lb.uid;'+s.slice(i,j)+'})',{economy:{isAdmin:u=>u==='admin'},err:()=>denied++,groupDirectory:{change:()=>changed++,list:()=>[],revision:()=>1},send(){},push(){},refreshGroupDirectory(){}});
 const m={type:'lbGroupsEdit',action:'save'};fn({lb:{uid:'user',tg:true}},m);fn({lb:{uid:'admin',tg:false}},m);assert.equal(changed,0);assert.equal(denied,2);fn({lb:{uid:'admin',tg:true}},m);assert.equal(changed,1);
});

test('group reward banner uses existing capped reward and concurrent updates pay once',async()=>{const s=src('tlist.js'),r=src('ref.js');assert.ok(s.includes('Har bir a’zo uchun 1 tanga'));assert.ok(s.includes('1000 tangagacha'));assert.ok(s.includes('startgroup=true&admin=invite_users'));const a=r.indexOf('async function onGroupAdmin'),b=r.indexOf('// ---------- GET /api/ref',a),pays=[],store={db:{},save(){}};const fn=vm.runInNewContext(r.slice(a,b)+'\nonGroupAdmin',{store,users:()=>({'1':{}}),tg:async()=>({ok:true,result:1748}),GRP_MAX:1000,add:(uid,n)=>{pays.push(n);},dm:()=>{}});const m={chat:{id:-100123456,type:'supergroup',title:'Example'},from:{id:1},new_chat_member:{status:'administrator'}};await Promise.all([fn(m),fn(m)]);assert.deepEqual(pays,[1000]);assert.equal(store.db.grpRew['-100123456'].n,1000);});

test('premium group cards contain both actions and a safe personal invite link',()=>{
 const s=src('tlist.js'),a=s.indexOf('  function rewardCards(){'),b=s.indexOf('  function directoryHtml(',a);
 const {rewardCards,inviteUrl}=vm.runInNewContext(s.slice(a,b)+'\n({rewardCards,inviteUrl})');
 const html=rewardCards();assert.ok(html.includes('1000 tangagacha'));assert.ok(html.includes('+100 🪙'));assert.ok(html.includes('data-gd-bot'));assert.ok(html.includes('data-gd-invite'));assert.ok(!html.includes('<img'));assert.ok(!html.includes('animation:'));
 const u=new URL(inviteUrl('12345','https://t.me/DraughtsPRObot/play'));assert.equal(u.hostname,'t.me');assert.equal(u.searchParams.get('url'),'https://t.me/DraughtsPRObot/play?startapp=ref_12345');assert.equal(inviteUrl('bad','https://t.me/DraughtsPRObot/play'),'');assert.equal(new URL(inviteUrl('12345','https://evil.example')).searchParams.get('url'),'https://t.me/DraughtsPRObot/play?startapp=ref_12345');
});
test('tournament page: New lists Swiss and Arena together, Swiss/Arena buttons open a fixed-type create form',()=>{
 const s=src('tlist.js'),a=s.indexOf('  function categoryTabs(admin) {'),b=s.indexOf('  function selectCategory(',a);
 assert(a>=0&&b>a);const tabs=vm.runInNewContext(s.slice(a,b)+'\ncategoryTabs');
 assert.deepEqual(Array.from(tabs(false),x=>x[0]),['swiss','arena','pair','group','club']);assert.deepEqual(Array.from(tabs(true),x=>x[1]),['Swiss','Arena','Juftlik','Guruh','Klublar','Admin']);
 assert(s.includes("var tab = 'live', category = 'all'"));
 const c=s.indexOf('  function inList('),d=s.indexOf('\n',s.indexOf('  function archiveKind(',c));
 const {inList,archiveKind}=vm.runInNewContext(s.slice(c,d)+'\n({inList,archiveKind})');
 assert.equal(inList({type:'swiss'},'all'),true);assert.equal(inList({type:'arena'},'all'),true);assert.equal(inList({},'all'),true);
 assert.equal(inList({type:'olympic'},'all'),false);assert.equal(inList({type:'olympic'},'admin'),true);
 assert.equal(archiveKind('all'),'all');assert.equal(archiveKind('admin'),'admin');
 assert(s.includes("if (kind === 'swiss' || kind === 'arena') {"));assert(s.includes('typeFixed = true; openCreate(kind); formMode(); return;'));
 assert(s.includes('#lbT.tlFormOn>*:not(#lbTform){display:none!important}'));assert(s.includes("Turnir turi: <b>"));
 assert(s.includes("if (inT && !wasInT) { category = 'all'; tab = 'live';"));
 assert(!/Shveytsar/.test(s+src('tview.js')+src('lobbyclient.js')));
});
