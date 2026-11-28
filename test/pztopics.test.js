'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const T=require('../pztopics'), seed=require('../combos_screens_20261129.json');
const mock=()=>({db:{puzzles:seed.map((p,i)=>({...p,id:'p'+i,folder:'Kombinatsiyalar',no:900+i,sol:p.sols[0]}))},writes:0,save(){this.writes++}});
test('initial lesson: source order, exact ID links, no clones or modifications, restart stable',()=>{
 const s=mock(), before=JSON.stringify(s.db.puzzles);s.db.puzzles.reverse();const reversed=JSON.stringify(s.db.puzzles);
 const a=T.list(s);assert.equal(a.length,1);assert.equal(a[0].ids.length,10);assert.deepEqual(a[0].ids,seed.map((p,i)=>'p'+i));assert.deepEqual(a[0].diagrams,['a1 b2 c3','f4 g3 h2']);assert.equal(a[0].available,10);assert.equal(JSON.stringify(s.db.puzzles),reversed);
 const r={db:JSON.parse(JSON.stringify(s.db)),save(){throw Error('unexpected write')}};assert.deepEqual(T.list(r),a);assert.equal(s.writes,1);
});
test('missing or deleted puzzles never resurrect and are reported',()=>{const s=mock();const x=s.db.puzzles.pop();assert.deepEqual(T.list(s),[]);s.db.puzzles.push(x);T.list(s);s.db.puzzles.pop();assert.equal(T.list(s)[0].available,9);assert.equal(T.list(s)[0].ids.length,10);});
test('admin topic data: add/edit with ordered IDs; reject duplicates, invalid board, missing IDs',()=>{const s=mock();T.list(s);let r=T.save(s,{title:'Yangi',description:'Izoh',diagrams:['a1 b2'],ids:['p2','p1']});const id=r[1].id;assert.deepEqual(r[1].ids,['p2','p1']);r=T.save(s,{id,title:'Yangi 2',description:'Izoh',ids:['p1']});assert.deepEqual(r[1].ids,['p1']);assert.throws(()=>T.save(s,{title:'X',ids:['p1','p1']}));assert.throws(()=>T.save(s,{title:'X',ids:['missing']}));assert.throws(()=>T.save(s,{title:'X',ids:['p1'],diagrams:['a8']}));assert.throws(()=>T.save(s,{title:'Yangi 2',ids:['p1']}));});
test('UI topic flow renders lesson, resumes unsolved, uses original IDs and keeps ordered prev/next group',()=>{
 const code=fs.readFileSync(require.resolve('../menu.js'),'utf8'), start=code.indexOf('  var activeTopic = null;'), end=code.indexOf('  function hubSoon(n)',start);
 assert(start>0&&end>start);
 const s=mock(), t=T.list(s)[0], events={}, calls=[], by=Object.fromEntries(s.db.puzzles.map(p=>[p.id,p])), nodes=[];
 const ctx={S:{topics:[t],solved:['p0','p1'],admin:false,list:s.db.puzzles},window:{},ov:{innerHTML:'',scrollTop:10,querySelectorAll(sel){return sel==='[data-topic]'?[{getAttribute(){return '0'}}]:[];}},byId:()=>by,pzCss(){},blank:()=>Array.from({length:8},()=>Array(8).fill(0)),pzMini:(b)=>{assert.equal(b.flat().filter(Boolean).length,3);return '<board>'},nDone:a=>a.filter(p=>ctx.S.solved.includes(p.id)).length,head:t=>t,esc:String,on:(k,f)=>events[k]=f,BS:'',BG:'',list:()=>calls.push('list'),play:p=>calls.push(p.id),userView:()=>false,curBook:null,curLv:0,curFo:'',dayIds:null,hub:0,shelf:'',view:''};
 vm.createContext(ctx);vm.runInContext(code.slice(start,end),ctx);
 ctx.topicList();assert.match(ctx.ov.innerHTML,/2\/10/);ctx.topicView(t);assert.match(ctx.ov.innerHTML,/DAVOM ETTIRISH/);assert.match(ctx.ov.innerHTML,/2\/10/);assert.equal((ctx.ov.innerHTML.match(/<board>/g)||[]).length,2);events['#pzTopicStart']();assert.deepEqual(calls,['p2']);assert.deepEqual(Array.from(ctx.topicArr(t),p=>p.id),t.ids);events['#pzBack']();assert.match(ctx.ov.innerHTML,/Mavzular bo/);
 assert(code.includes('if(lesson)return topicArr(lesson)'));assert(code.includes('if(lesson)return topicView(lesson)'));assert(code.includes('lesson && _i >= _a.length-1'));
});
