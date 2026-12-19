'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
function section(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j);}
test('mini-game leaderboard respects visibility, uses actual rating, and ranks independently',()=>{
 const code=section(src('economy.js'),'    const miniCat = url.searchParams.get(\'cat\');','    const G = require(\'./glicko.js\'); G.ensure();');
 const users={'1':{name:'B'},'2':{name:'A',hidden:true},'3':{name:'C',banned:true},'4':{name:'D'},'5':{name:'E'}};
 const board=[{uid:'2',name:'A',r:1800,n:8,p:0,av:1},{uid:'3',name:'C',r:1750,n:4,p:0},{uid:'1',name:'B',r:1650,n:5,p:1,av:0},{uid:'4',name:'D',r:1500,n:3,p:1}];
 const calls=[];let sent;
 const ctx={require:id=>{assert.equal(id,'./mgplay.js');return {board:g=>{calls.push(g);return board;},pub:(g,u)=>({r:board.find(x=>x.uid===u)?.r||1500,n:u==='1'?5:u==='5'?0:3,w:u==='1'?0:1,l:2,d:1,p:1})};},store:{users:()=>users,avOf:()=>'',isPremium:()=>false},isHidden:(id,u)=>!!u.hidden,res:{},send:(r,c,x)=>{assert.equal(c,200);sent=JSON.parse(JSON.stringify(x));}};
 const run=vm.runInNewContext('(function(url,_tg){'+code+'})',ctx);
 for(const cat of ['ug','mm','go','gomoku']){
  assert.equal(run(new URL('https://example.invalid/?cat='+cat),{id:1}),true);
  assert.equal(sent.cat,cat);assert.deepEqual(sent.list.map(x=>x.id),['1','4']);assert.equal(sent.me.pos,1);assert.equal(sent.list[0].pct,0);assert.equal(sent.list[0].dr,1);assert.equal(sent.list[0].d,undefined);
 }
 assert.equal(run(new URL('https://example.invalid/?cat=blits'),{id:1}),undefined);
 run(new URL('https://example.invalid/?cat=ug'),{id:5});assert.equal(sent.me.pos,null);assert.equal(sent.me.n,0);
});
test('rating page removes redundant filters and correspondence tab but retains other game types',()=>{
 const s=src('ratings.js'),tabs=section(s,'  var TABS =','  var MINI =');
 for(const g of ['bullet','blits','rapid','ug','mm','go','gomoku','puz','bots'])assert(tabs.includes('"'+g+'"'));
 assert(!tabs.includes('"corr"'));assert(!s.includes('var FLT ='));
 const render=section(s,'  function render() {','  function body() {');
 assert(!render.includes('rkF('));assert(render.includes('rkWeek()'));assert(render.includes('esc(lead.name)'));
 assert(s.includes('prefers-reduced-motion:reduce'));assert(s.includes('tab === "bots" || isMini(tab) ? "" : dlt(p.d)'));
});
test('changing rating category ignores delayed responses from an old selection',async()=>{
 const code=section(src('ratings.js'),'  function load() {','  window.rkOpen');
 const pending=[],ctx={tab:'puz',flt:'all',loadSeq:0,CACHE:{},D:null,loading:false,render:()=>{},idata:()=>'',fetch:url=>new Promise(resolve=>pending.push({url,resolve})),Date,encodeURIComponent};
 const load=vm.runInNewContext(code+'\nload',ctx);
 load();ctx.tab='ug';load();
 pending[1].resolve({ok:true,json:()=>Promise.resolve({cat:'ug',list:[{id:'1',r:1700}]})});
 await new Promise(setImmediate);
 assert.equal(ctx.D.cat,'ug');
 pending[0].resolve({ok:true,json:()=>Promise.resolve({top:[{id:'2',name:'P',n:10}]})});
 await new Promise(setImmediate);
 assert.equal(ctx.D.cat,'ug');assert.equal(ctx.CACHE['puz|all'].d.list[0].n,10);
});
