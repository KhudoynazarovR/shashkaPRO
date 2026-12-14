'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('home profile stays in initial scripts and noncritical boot APIs are excluded',()=>{
 const s=src('server.js'),m=s.match(/const BOOT_API = (\[[^\n]+\]);/),list=JSON.parse(m[1]);
 for(const p of ['/api/home','/api/balance','/api/uicfg'])assert(list.includes(p));
 for(const p of ['/api/archive','/api/shop','/api/league','/api/premium'])assert(!list.includes(p));
 const lazy=s.match(/const LAZY = (.*);/)[1];
 assert(!vm.runInNewContext(lazy).test('/arenaview.js?h=x'));
 assert(vm.runInNewContext(lazy).test('/roomclient.js?h=x'));
 assert(s.includes('The room renderer must not wait'));
 assert(s.includes('}},750);function tk(u)'));
});
test('hidden recent-games section no longer fetches archive on home startup',()=>{
 assert(!src('lobbyclient.js').includes('{ loadDaily(); loadRecent(); }'));
 assert(src('lobbyclient.js').includes('function loadRecent()'));
});
test('bot card fallback requests authenticated bot list and uses returned list',()=>{
 const s=src('homex.js');assert(s.includes("fetch('/api/rating?cat=bots', { headers: { 'x-init-data': idata() } })"));
 assert(s.includes('Array.isArray(d.list)'));assert(s.includes('hxBotFace._q = 0'));
});
test('home profile does not display fake zero balance or fake rating',()=>{
 const s=src('arenaview.js');assert(s.includes("d.diamonds == null ? '—'"));assert(s.includes("d.elo == null ? '—'"));assert(s.includes('mePending'));
});
function authHarness(hours, answer) {
 const raw=src('webauth.js'),start=raw.indexOf('  // Never block'),end=raw.indexOf('  // ---------- kirish ekrani',start);
 assert(start>=0&&end>start);
 const now=1e9, initial={initData:'old',refresh:'refresh',at:now-hours*3600000};
 let saved=initial,applied=null,reloaded=0,calls=0;
 const ctx={Date:{now:()=>now},load:()=>saved,save:a=>saved=a,sess:j=>j,apply:a=>applied=a,tg:{initData:''},W:{location:{reload:()=>reloaded++}},remove:()=>saved=null,startGuest:()=>{},KEY:'spAuth',document:{getElementById:()=>null},fetch:()=>{calls++;return Promise.resolve({json:()=>Promise.resolve(answer)})},setTimeout:()=>1,clearTimeout:()=>{},AbortController};
 vm.runInNewContext('(function(){'+raw.slice(start,end)+'})()',ctx);
 return {applied:()=>applied,reloaded:()=>reloaded,calls:()=>calls,saved:()=>saved};
}
test('valid session opens immediately with no blocking network call',()=>{
 const h=authHarness(21,{});assert.equal(h.applied().initData,'old');assert.equal(h.calls(),0);
});
test('expired session refreshes asynchronously without accepting expired credentials',async()=>{
 const h=authHarness(25,{initData:'new',refresh:'fresh'});assert.equal(h.applied(),null);assert.equal(h.calls(),1);
 await new Promise(setImmediate);assert.equal(h.saved().initData,'new');assert.equal(h.reloaded(),1);
});
test('session refresh failure does not grant access or reload',async()=>{
 const h=authHarness(25,{error:'relogin'});await new Promise(setImmediate);assert.equal(h.applied(),null);assert.equal(h.saved(),null);assert.equal(h.reloaded(),0);
});


test('stalled lobby connections recover and stale events cannot restart the current connection',()=>{
 const raw=src('lobbyclient.js'),a=raw.indexOf('    function connect() {'),b=raw.indexOf('    function onMsg(m) {',a);
 assert(a>=0&&b>a);
 const timers=new Map(), sockets=[];let seq=0,refresh=0;
 class WS{constructor(){this.readyState=0;sockets.push(this)}send(){}close(){this.readyState=3;if(this.onclose)this.onclose()}}
 const ctx={WebSocket:WS,setTimeout:(fn,ms)=>{timers.set(++seq,{fn,ms});return seq},clearTimeout:id=>timers.delete(id),location:{protocol:'https:',host:'example.invalid'},refreshPresence:()=>refresh++,onMsg:()=>{}};
 const h=vm.runInNewContext('(function(){var ws,ready=false,hasLobbyState=false,initialCounts=null,retry=0,initData="",gid="test",myName="",inRoom=false,outbox=[];'+raw.slice(a,b)+'connect();return {socket:()=>ws,ready:()=>ready}})()',ctx);
 const run=ms=>{const e=[...timers].find(x=>x[1].ms===ms);assert(e,'timer '+ms);timers.delete(e[0]);e[1].fn()};
 run(5000);assert.equal(h.socket(),null);assert.equal(refresh,1);run(1000);
 const second=h.socket();second.onopen();run(5000);assert.equal(h.socket(),null);assert.equal(refresh,2);run(2500);
 const third=h.socket();third.onopen();third.onmessage({data:'{"type":"lbState"}'});
 assert.equal(timers.size,0);assert.equal(h.ready(),true);second.onclose();assert.equal(h.socket(),third);assert.equal(timers.size,0);
});
test('home request is shared, aborted on timeout, retryable and scoped to the auth value',async()=>{
 const raw=src('arenaview.js'),a=raw.indexOf('  var homeRequest = null;'),b=raw.indexOf('  function loadMe()',a);
 assert(a>=0&&b>a);const timers=new Map();let seq=0,calls=0,aborts=0,resolveFetch;
 class AC{constructor(){this.signal={}}abort(){aborts++}}
 const ctx={window:{},AbortController:AC,Date:{now:()=>10000},fetch:()=>{calls++;return new Promise(r=>resolveFetch=r)},setTimeout:(fn,ms)=>{timers.set(++seq,{fn,ms});return seq},clearTimeout:id=>timers.delete(id)};
 const load=vm.runInNewContext('(function(){'+raw.slice(a,b)+'return loadHome})()',ctx);
 const p=load('a');assert.equal(load('a'),p);await Promise.resolve();assert.equal(calls,1);
 const timer=[...timers][0];assert.equal(timer[1].ms,5000);timers.delete(timer[0]);timer[1].fn();await assert.rejects(p,/Home request timeout/);assert.equal(aborts,1);
 const q=load('a');await Promise.resolve();assert.equal(calls,2);resolveFetch({ok:true,json:()=>Promise.resolve({elo:123})});assert.equal((await q).elo,123);assert.equal(load('a'),q);assert.equal(timers.size,0);
 const other=load('b');await Promise.resolve();assert.equal(calls,3);assert.notEqual(other,q);resolveFetch({ok:true,json:()=>Promise.resolve({elo:999})});assert.equal((await other).elo,999);
 assert(src('homex.js').includes('window.spLoadHome(auth)'));assert(src('server.js').includes('o.spBootHome&&!o.signal.aborted'));
});
test('ordinary home preloads use content hashes and exclude game frames',()=>{
 const s=src('server.js');assert(s.includes('if (!flags[0] && !flags[1] && !flags[2])'));
 assert(s.includes('["appmain.js", "arenaview.js", "lobbyclient.js", "homex.js"]'));
 assert(s.includes('rel="preload" as="script"'));assert(s.includes('fileHash(f)'));
});
test('online list cache: compact save, 15 minute age and same user only',()=>{
 const raw=src('lobbyclient.js'),a=raw.indexOf('    var PL_KEY = "lbPlCache"'),b=raw.indexOf('    function presenceLabel(',a);
 assert(a>=0&&b>a);
 const store={};let now=1e9;
 const ls={getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=String(v);}};
 const run=(uid,S)=>vm.runInNewContext('(function(){'+raw.slice(a,b)+';return {get:function(){return plCache},save:savePlCache}})()',{localStorage:ls,Date:{now:()=>now},tg:{initDataUnsafe:{user:{id:uid}}},S});
 run(7,{me:{uid:'7'},players:[{uid:'7',name:'Men',elo:1200,room:'x',sec:90,busy:false},{uid:'g_1',name:'Mehmon',elo:null},{uid:'bot_x',name:'X',adm:1}]}).save();
 const saved=JSON.parse(store.lbPlCache);
 assert.deepEqual(saved.p,[{uid:'7',name:'Men',elo:1200},{uid:'g_1',name:'Mehmon',elo:null}]);assert.equal(saved.me,'7');
 assert.equal(run(7,{}).get().p.length,2);assert.equal(run(8,{}).get(),null);
 now+=15*60000+1;assert.equal(run(7,{}).get(),null);
 assert(raw.includes('S = m; savePlCache();'));assert(raw.includes('(fromCache ? all.slice() : displayPresence(all, Date.now()))'));
 assert(raw.includes("(fromCache ? (p.uid === me ? \"<i class='muted'>Bu siz</i>\" : \"\") :"));
});
test('live tables use the lobby connection, not a second WebSocket',()=>{
 const raw=src('lobbyclient.js'),a=raw.indexOf('  var list = [], sig = "", box = null, n = 0;'),b=raw.indexOf('})();',a);
 assert(a>=0&&b>a);const live=raw.slice(a,b);
 assert(!live.includes('new WebSocket'));assert(live.includes('window.__lbLiveAsk'));assert(live.includes('window.__lvLive = function'));
 assert(raw.includes('if (m.type === "roomLive") { if (window.__lvLive) window.__lvLive(m); return; }'));
 assert(raw.includes("window.__lbLiveAsk = function () { if (ws && ws.readyState === 1 && ready)"));
 assert.equal((raw.match(/new WebSocket\(/g)||[]).length,2);
});
test('home decorations stop after a few plays and daily pulse avoids box-shadow',()=>{
 const h=src('homex.js'),d=src('dailyq.js');
 assert.deepEqual(h.match(/animation:[^;}'"]*infinite/g),['animation:hxTk 40s linear infinite']);
 assert(!/animation:dqP[^;}']*infinite/.test(d));const kf=d.match(/@keyframes dqP\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/);assert(kf&&!kf[0].includes('box-shadow'),'dqP keyframes');assert(d.includes('@keyframes dqP{50%{opacity:.72}}'));
});
