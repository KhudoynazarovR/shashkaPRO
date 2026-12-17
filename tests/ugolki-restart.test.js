'use strict';
// Ugolki: server yangilanganda davom etayotgan o'yin saqlanadi va o'yinchi qaytganda tiklanadi; baza yuklanguncha «qayta urinish».
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
function load(db,ready){
  const hooks=[],root=path.join(__dirname,'..');
  const put=(f,exp)=>{const k=path.join(root,f);require.cache[k]={id:k,filename:k,loaded:true,exports:exp};};
  put('store.js',{db,isReady:()=>ready.v,onShutdown:f=>hooks.push(f),save(){},saveSection(){}});
  put('auth.js',{verifyInitData:s=>s?{id:Number(String(s).split(':')[0]),first_name:String(s).split(':')[1]}:null});
  const nop={allowed:()=>true,MESSAGE:'',rated:()=>null,rtView:()=>null,tg:()=>null,isMuted:()=>false,censor:t=>t};
  for(const f of ['mgplay.js','gcard.js','mod.js','telegraminlinegames.js'])put(f,nop);
  delete require.cache[path.join(root,'ugroom.js')];
  return {U:require(path.join(root,'ugroom.js')),hooks};
}
const ws=()=>{const out=[];return {readyState:1,send:x=>out.push(JSON.parse(x)),out};};
test('yangilanishdan keyin o‘yin qaytadi, doska va vaqt saqlanadi',()=>{
  const db={},ready={v:true};let {U,hooks}=load(db,ready);
  const a=ws(),b=ws();
  U.handle({id:'c1',ws:a},{type:'ugCreate',init:'1:Ali',tc:'5+3'});
  const code=a.out.at(-1).code;
  U.handle({id:'c2',ws:b},{type:'ugJoin',code,init:'2:Vali'});
  const r=U.rooms.get(code);assert.equal(r.status,'play');
  const mover=r.p.find(p=>p.side===1);
  const mv=require('../ugcore.js').moves(r.S)[0];
  U.handle({id:mover.cid,ws:mover.ws},{type:'ugMove',code,from:mv.from,to:mv.to});
  assert.equal(r.S.ply,1,'ply');
  for(const f of hooks)f();
  assert.equal(db.ugLive[code]&&db.ugLive[code].S.ply,1,'saved');
  clearTimeout(r.tmr);
  ready.v=false;({U}=load(db,ready));   // server qayta yondi: xotira bo'sh, baza hali yuklanmagan
  const a2=ws();U.handle({id:'n1',ws:a2},{type:'ugJoin',code,init:'1:Ali'});
  assert.equal(a2.out.at(-1).type,'ugErr');assert.equal(a2.out.at(-1).retry,1,'retry:'+JSON.stringify(a2.out.at(-1)));
  ready.v=true;U.handle({id:'n1',ws:a2},{type:'ugJoin',code,init:'1:Ali'});
  const v=a2.out.at(-1);assert.equal(v.type,'ugState');assert.equal(v.status,'play');assert.equal(v.ply,1);assert.equal(v.players.length,2);
  assert.ok(v.clk[0]>290000&&v.clk[1]>290000,'vaqt server o‘chiq turganda yurmagan');
  assert.equal(db.ugLive[code],undefined,'bir marta tiklanadi');
  clearTimeout(U.rooms.get(code).tmr);
});
