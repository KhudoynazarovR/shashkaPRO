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
 const ctx={Date:{now:()=>now},load:()=>saved,save:a=>saved=a,sess:j=>j,apply:a=>applied=a,tg:{initData:''},W:{location:{reload:()=>reloaded++}},localStorage:{removeItem:()=>saved=null},KEY:'spAuth',document:{getElementById:()=>null},fetch:()=>{calls++;return Promise.resolve({json:()=>Promise.resolve(answer)})},setTimeout:()=>1,clearTimeout:()=>{},AbortController};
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
