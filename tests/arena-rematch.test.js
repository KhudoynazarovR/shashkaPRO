'use strict';
// Arena: bir raqib bilan ketma-ket qayta-qayta juftlanmaslik (oxirgi raqiblar eslab qolinadi, viloyat arenasida boshqa viloyatlar ham qidiriladi).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const s=fs.readFileSync(path.join(__dirname,'..','lobby.js'),'utf8');
const fn=n=>{const i=s.indexOf('  function '+n+'(');let d=0,j=s.indexOf('{',i);for(;;j++){if(s[j]=='{')d++;else if(s[j]=='}'&&--d==0)break;}return s.slice(i,j+1);};
const top=s.slice(s.indexOf('const ARENA_REMATCH_WAIT_MS'),s.indexOf('\n',s.indexOf('function arenaRemember'))+1);
const ctx=vm.createContext({process:{env:{}}});
vm.runInContext(top+fn('regionPairs')+';this.H={arenaRecentN,arenaIsRecent,arenaRematchOk,arenaRemember,regionPairs,W:ARENA_REMATCH_WAIT_MS};',ctx);
const {arenaRecentN,arenaIsRecent,arenaRematchOk,arenaRemember,regionPairs,W}=ctx.H;
const P=(uid,o={})=>Object.assign({uid,withdrawn:false,lastOpp:null,recent:[],waitingSince:0},o);
const T=n=>({players:new Map(Array.from({length:n},(_,i)=>[String(i),P(String(i))]))});

test('oxirgi 3 ta raqib eslab qolinadi, takrori oldinga chiqadi',()=>{
  const a=P('a');for(const u of ['b','c','d','b','e'])arenaRemember(a,P(u));
  assert.deepEqual([...a.recent],['e','b','d']);assert.equal(a.lastOpp,'e');
});
test('hisobga olinadigan raqiblar soni o‘yinchilar soniga mos',()=>{
  assert.equal(arenaRecentN(T(2)),1);assert.equal(arenaRecentN(T(3)),1);assert.equal(arenaRecentN(T(4)),2);assert.equal(arenaRecentN(T(9)),3);
  const a=P('a',{recent:['x','y','b']}),b=P('b');
  assert.equal(arenaIsRecent(a,b,3),true);assert.equal(arenaIsRecent(a,b,2),false);
  assert.equal(arenaIsRecent(P('a',{lastOpp:'b'}),b,1),true,'eski saqlangan turnirlar (faqat lastOpp) ham ishlaydi');
});
test('qayta juftlash: 2 kishida darhol, aks holda ikkalasi kutgandan keyin',()=>{
  assert(W>=60000);
  const a=P('a',{waitingSince:0}),b=P('b',{waitingSince:0});
  assert.equal(arenaRematchOk(T(2),a,b,1000),true);
  assert.equal(arenaRematchOk(T(6),a,b,W-1),false);assert.equal(arenaRematchOk(T(6),a,b,W),true);
});
test('viloyat arenasi: raqib uchinchi viloyatdan ham olinadi, oxirgi raqib bilan kutmasdan juftlanmaydi',()=>{
  const reg={a1:'A',a2:'A',b1:'B',c1:'C'};
  const a1=P('a1',{recent:['b1']}),a2=P('a2'),b1=P('b1',{recent:['a1']}),c1=P('c1');
  const rec=(x,y)=>arenaIsRecent(x,y,3);
  let out=regionPairs([a1,a2,b1,c1],u=>reg[u],rec,()=>false);
  assert(out.every(([x,y])=>!rec(x,y)),'yaqinda o‘ynaganlar juftlanmadi');
  assert(out.some(([x,y])=>[x.uid,y.uid].sort().join()==='a1,c1'),'a1 uchinchi viloyatdan raqib oldi');
  out=regionPairs([P('a1',{recent:['b1']}),P('b1',{recent:['a1']})],u=>reg[u],rec,()=>false);
  assert.equal(out.length,0,'boshqa raqib yo‘q — kutadi');
  out=regionPairs([P('a1',{recent:['b1']}),P('b1',{recent:['a1']})],u=>reg[u],rec,()=>true);
  assert.equal(out.length,1,'kutish tugagach ruxsat');
});
test('server o‘yin tugaganda raqibni eslab qoladi',()=>{
  assert(s.includes('arenaRemember(pw, pb); arenaRemember(pb, pw);'));
  assert(s.includes('if (arenaIsRecent(a, b, rn)) {'));
});
