'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
function section(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j);}
test('home preserves complete draughts clock selection and removes duplicate friend action',()=>{
 const s=src('navbar.js');
 assert.match(s,/\['⚡', 'Bullet', \['0\+1', '1\+0', '1\+1', '2\+1'\]\]/);
 assert.match(s,/\['🔥', 'Blits', \['3\+0', '3\+2', '5\+0', '5\+3'\]\]/);
 assert.match(s,/\['⏱', 'Rapid', \['10\+0', '10\+5', '15\+10', '30\+0'\]\]/);
 assert(s.includes('min="0" max="60"'));assert(s.includes('min="0" max="30"'));assert(s.includes('IDF 780'));
 assert(s.includes("mb.setAttribute('aria-label', 'O‘yin turini tanlash')"));
 assert(!s.includes('mb.onclick = function () { friendSheet(); }'));
 assert(src('homex.js').includes('Do‘st bilan o‘ynash'));
});
test('mini-game dock starts and cancels existing free matchmaking with supported times',()=>{
 const s=src('mghub.js'),out=[],saved={};
 const w={};
 vm.runInNewContext(section(s,'  window.spMgQuickState =','  window.spMgHub ='),{
  window:w,G:{ug:{},mm:{}},qSt:null,tcs:g=>g==='ug'?['3+2','5+3','10+0']:['30'],tcOf:()=> '3+2',
  ls:(k,v)=>saved[k]=v,send:m=>out.push(JSON.parse(JSON.stringify(m))),render:()=>{},szOf:()=> '4x6',Date
 });
 w.spMgQuick('ug','5+3');assert.deepEqual(out[0],{type:'mgQueue',g:'ug',tc:'5+3',sz:''});assert.equal(saved.mgTc_ug,'5+3');
 assert.equal(w.spMgQuickState().g,'ug');w.spMgQuick('ug','5+3');assert.equal(out[1].type,'mgCancel');assert.equal(w.spMgQuickState(),null);
 w.spMgQuick('ug','99+99');assert.equal(out[2].tc,'3+2');
 w.spMgQuick('mm','30');assert.equal(out[3].type,'mgCancel');assert.equal(out[4].sz,'4x6');
});
test('live snapshot includes real Ugolki board and keeps original draughts list separate',()=>{
 const code=section(src('rooms.js'),'      // Separate mini-game list','      liveSnapshotAt = now;');
 const board=Array(64).fill(0);board[0]=1;board[63]=2;
 const r={code:'ABCDEF',status:'play',S:{b:board,ply:4},p:[{side:2,name:'B',ws:{}},{side:1,name:'W'}],tcK:'3+2',watch:new Map([[1,{}]])};
 const ctx={require:()=>({rooms:new Map([['active',r],['wait',{...r,status:'wait'}],['over',{...r,S:{...r.S,over:true}}],['offline',{...r,p:r.p.map(p=>({...p,ws:null}))}]])}),list:[{id:'draughts'}],liveSnapshot:null};
 vm.runInNewContext(code,ctx);
 assert.equal(ctx.liveSnapshot.list[0].id,'draughts');assert.equal(ctx.liveSnapshot.ugList.length,1);
 const ug=ctx.liveSnapshot.ugList[0];assert.equal(ug.id,'mx:ug:ABCDEF');assert.equal(ug.white,'W');assert.equal(ug.black,'B');assert.equal(ug.bd,board.join(''));assert.equal(ug.spectators,1);
});
test('home interleaves live boards and uses mini-game spectator route',()=>{
 const s=src('lobbyclient.js');assert(s.includes('if(ugList[j]&&mixed.length<10)mixed.push(ugList[j])'));
 assert(s.includes('ugList = (m && m.ugList) || []'));
 assert(s.includes('if (/^mx:ug:/.test(id) && window.mxOpen) window.mxOpen(id)'));
});

test('dock uses distinct accurate board previews and a shared responsive button height',()=>{
 const s=src('navbar.js');
 const icon=vm.runInNewContext(section(s,'  function dockGameIcon(g) {','  function miniTime(g) {')+'\ndockGameIcon',{});
 for(const g of ['sh','ug','mm','gomoku','go']){
  const h=icon(g);assert(h.startsWith('<svg'));assert(h.endsWith('</svg>'));assert(!h.includes('<img'));
 }
 const sh=icon('sh'),ug=icon('ug');
 assert.notEqual(sh,ug);
 for(const h of [sh,ug]){
  assert.equal((h.match(/r="4"/g)||[]).length,24);
  assert.equal((h.match(/fill="#fffaf2"/g)||[]).length,12);
  assert.equal((h.match(/fill="#242428"/g)||[]).length,12);
 }
 assert(s.includes('dockGameIcon(game)'));assert(s.includes('dockGameIcon(g)+'));
 assert(s.includes('chip.classList.toggle(\'nvSearching\',q)'));
 assert(s.includes('width:clamp(68px,20vw,82px)'));
 assert(s.includes('width:clamp(74px,21vw,84px)'));
 assert(s.includes('aria-pressed'));
});
