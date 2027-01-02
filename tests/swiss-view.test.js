'use strict';
// Swiss ichi: juftliklar kartasi, jonli doska soati tomoshabinlar soni bilan yopilmasin
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const s=fs.readFileSync(path.join(__dirname,'..','lobbyclient.js'),'utf8');
const a=s.indexOf('  function mixLabel(b) {'),b=s.indexOf('  // ---------- asosiy sikl ----------',a);
function make(t,peek,fin,sent){
 const els={},g=id=>els[id]||(els[id]={style:{},innerHTML:'',textContent:'',querySelector:()=>null});
 const esc=v=>String(v??'').replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';');
 const api=vm.runInNewContext('(function(){var pairRound=0,lastL="",tab="l",finData=F,finAsk={};'+s.slice(a,b)+';peekData=P;peekAt=Date.now();return {renderLive,askFinals,round:n=>{pairRound=n;lastL=""}}})()',{P:peek||{},F:fin||{},g,esc,me:()=>'1',findT:()=>t,window:{__tvCur:'x',__lb:{send:m=>(sent||[]).push(m)}},fmtC:ms=>Math.ceil(ms/1000)+'s',document:{getElementById:()=>null}});
 return {api,els};
}
const pl=(uid,grid,score)=>({uid,name:'N'+uid,elo:1500,score,grid});
const T=()=>({id:'x',type:'swiss',status:'running',round:2,rounds:3,players:[pl('1',[{rd:1,pts:2,opp:'2',col:'w',rid:'r1'}],2),pl('3',[{rd:1,pts:1,opp:'4',col:'w',rid:'r2'}],1),pl('4',[{rd:1,pts:1,opp:'3',col:'b',rid:'r2'}],1),pl('2',[{rd:1,pts:0,opp:'1',col:'b',rid:'r1'}],0)],
 boards:[{board:1,roomId:'a',white:'1',black:'3',whiteName:'N1',blackName:'<N3>',done:false},{board:2,roomId:'b',white:'4',black:'2',whiteName:'N4',blackName:'N2',done:true,winner:'white'}]});
const PK=()=>({a:{id:'a',moves:[],turn:'white',running:true,finished:false,spectators:7,clock:{white:60000,black:50000}}});

const FN='1'.repeat(1)+'0'.repeat(62)+'4';
test('joriy tur: jonli o‘yin soati bilan tepada, tugagani doskasi va ochkosi bilan qoladi; ism xavfsiz',()=>{
 const {api,els}=make(T(),PK(),{b:{bd:FN,lm:[0,63]}});api.renderLive();const h=els.tvLiveB.innerHTML;
 assert.equal(els.tvTabLn.textContent,1);assert.equal((h.match(/data-ck="a"/g)||[]).length,2);assert.match(h,/7<\/span>/);
 assert(h.indexOf('data-room="a"')<h.indexOf('data-rid="b"'));assert.match(h,/data-tv="game"[^>]*data-rid="b" data-round="2"/);
 assert.match(h,/swC w">2</);assert.match(h,/swC l">0</);assert.match(h,/pc pb kg/);assert.ok(!h.includes('<N3>'));assert.match(h,/data-rd="2" class="on"/);
});
test('oldingi tur ham ochiladi, hisob 2-1-0',()=>{
 const {api,els}=make(T());api.round(1);api.renderLive();const h=els.tvLiveB.innerHTML;
 assert.equal((h.match(/class="swB fn"/g)||[]).length,2);assert.equal((h.match(/swC d">1</g)||[]).length,2);assert.ok(!h.includes('data-ck'));
});
test('turnir tugagach doskalar qoladi; yetishmagan holat serverdan so‘raladi',()=>{
 const t=T(),S=[];t.status='finished';t.boards=[];t.players[0].grid.push({rd:2,pts:2,opp:'3',col:'w',rid:'a'});t.players[1].grid.push({rd:2,pts:0,opp:'1',col:'b',rid:'a'});t.players[2].grid.push({rd:2,pts:1,bye:true});
 const {api,els}=make(t,{}, {}, S);api.renderLive();assert.match(els.tvLiveB.innerHTML,/swB fn/);assert.match(els.tvLiveB.innerHTML,/O‘yinsiz tur/);api.askFinals();api.askFinals();assert.equal(JSON.stringify(S),'[{"type":"lbTBoards","tid":"x","rd":2}]');
});
test('yakuniy holat arxivdan: yurishlar qayta o‘ynaladi',async()=>{
 const {finals}=require('../swissdoska.js'),pl={uid:'1',res:[{rd:1,opp:'2',rid:'zz1',col:'w'}]},op={uid:'2',res:[{rd:1,opp:'1',rid:'zz1',col:'b'}]};let n=0;
 const A={find:async()=>null,findRoom:async(id,w,b)=>{n++;assert.deepEqual([id,w,b],['zz1','1','2']);return {id,m:[[5,2,4,3],[2,1,3,2]]};}},t={players:new Map([['1',pl],['2',op]])};
 const r=await finals(t,1,()=>null,A);assert.equal(r.zz1.bd.length,64);assert.equal(r.zz1.bd[4*8+3],'1');assert.equal(r.zz1.bd[5*8+2],'0');assert.equal(r.zz1.bd[3*8+2],'2');assert.deepEqual(r.zz1.lm,[17,26]);
 await finals(t,1,()=>null,A);assert.equal(n,1,'kesh ishlamadi');
});
test('jadval to‘liq ro‘yxat, Juftliklar bo‘limi yo‘q',()=>{assert(!s.includes('data-tab="p">'));assert(!s.includes('data-pg="next"'));assert.match(s,/PER = 1000, fin/);});
