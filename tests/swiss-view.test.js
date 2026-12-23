'use strict';
// Swiss ichi: juftliklar kartasi, jonli doska soati tomoshabinlar soni bilan yopilmasin
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const s=fs.readFileSync(path.join(__dirname,'..','lobbyclient.js'),'utf8');
const a=s.indexOf('  function mixLabel(b) {'),b=s.indexOf('  // ---------- asosiy sikl ----------',a);
function make(t,peek){
 const els={},g=id=>els[id]||(els[id]={style:{},innerHTML:'',textContent:'',querySelector:()=>null});
 const esc=v=>String(v??'').replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';');
 const api=vm.runInNewContext('(function(){var pairRound=0,lastL="",tab="l";'+s.slice(a,b)+';peekData=P;peekAt=Date.now();return {renderPairs,renderLive,round:n=>{pairRound=n}}})()',{P:peek||{},g,esc,me:()=>'1',findT:()=>t,window:{__tvCur:'x'},fmtC:ms=>Math.ceil(ms/1000)+'s',document:{getElementById:()=>null}});
 return {api,els};
}
const pl=(uid,grid,score)=>({uid,name:'N'+uid,elo:1500,score,grid});
const T=()=>({id:'x',type:'swiss',status:'running',round:2,rounds:3,players:[pl('1',[{rd:1,pts:2,opp:'2',col:'w',rid:'r1'}],2),pl('3',[{rd:1,pts:1,opp:'4',col:'w',rid:'r2'}],1),pl('4',[{rd:1,pts:1,opp:'3',col:'b',rid:'r2'}],1),pl('2',[{rd:1,pts:0,opp:'1',col:'b',rid:'r1'}],0)],
 boards:[{board:1,roomId:'a',white:'1',black:'3',whiteName:'N1',blackName:'<N3>',done:false},{board:2,roomId:'b',white:'4',black:'2',whiteName:'N4',blackName:'N2',done:true,winner:'white'}]});
const PK=()=>({a:{id:'a',moves:[],turn:'white',running:true,finished:false,spectators:7,clock:{white:60000,black:50000}}});

test('joriy tur: jonli soat va Kuzatish, tugaganida ochko va Takrorlash; ism xavfsiz',()=>{
 const {api,els}=make(T(),PK());api.renderPairs(T());const h=els.tvPairs.innerHTML;
 assert.equal(els.tvTabPn.textContent,2);assert.equal((h.match(/data-ck="a"/g)||[]).length,2);assert.match(h,/data-tv="watch" data-room="a"/);assert.match(h,/data-rid="b" data-round="2"/);
 assert.match(h,/swC w">2</);assert.match(h,/swC l">0</);assert.ok(!h.includes('<N3>'));assert.match(h,/data-rd="2" class="on"/);
});
test('oldingi tur 2-1-0 hisobda chiqadi',()=>{
 const {api,els}=make(T());api.round(1);api.renderPairs(T());const h=els.tvPairs.innerHTML;
 assert.equal(els.tvTabPn.textContent,2);assert.equal((h.match(/swC d">1</g)||[]).length,2);assert.ok(!h.includes('Kuzatish'));
});
test('jonli: ikkala soat ham bor, tomoshabinlar soni sarlavhada',()=>{
 const {api,els}=make(T(),PK());api.renderLive();const h=els.tvLiveB.innerHTML;
 assert.equal(els.tvTabLn.textContent,1);assert.equal((h.match(/data-ck="a"/g)||[]).length,2);
 const head=h.slice(h.indexOf('swH'),h.indexOf('swL'));assert.match(head,/Yetakchi/);assert.match(head,/7<\/span>/);
});
