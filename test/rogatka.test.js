'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../pzcheck'),T=require('../pztopics'),imp=require('../pzimport11'),data=require('../rogatka_20261129.json');
const mock=(puzzles=[])=>({db:{puzzles,pzFolders:[],pzVer:1},save(){}});
test('Rogatka: 10 legal winning-evaluation lines, ordered stable references, no duplicate import',()=>{
 const s=mock();const r=imp(s);assert.equal(r.added,10);assert.equal(r.updated,0);
 assert.equal(new Set(r.ids).size,10);assert.equal(s.db.puzzles.length,10);
 for(const p of s.db.puzzles){assert(P.legal(p).ok);assert.equal(P.play(p.board,p.side,p.sol).turn,'b');assert(p.topicOnly);}
 const t=T.list(s)[0];assert.equal(t.id,'rogatka');assert.deepEqual(t.ids,r.ids);assert.equal(t.available,10);assert.deepEqual(t.diagrams,['a1 b2 a3 c3','f4 h4 g3 h2']);
 assert.equal(imp(s).added,0);const restored={db:JSON.parse(JSON.stringify(s.db)),save(){throw Error('unexpected write')}};assert.deepEqual(T.list(restored),[t]);assert.equal(imp(restored).added,0);
});
test('existing source positions preserve IDs, exact old source #10 repaired, first two lessons preserved',()=>{
 const key=p=>JSON.stringify(p.board)+p.side, old=require('../combos_import.json').filter(p=>data.some(d=>key(d)===key(p))).map(p=>({...p,id:'old'+p.n,folder:'Kombinatsiyalar',sol:p.sols[0]}));
 assert.equal(old.length,3);
 const a=require('../combos_screens_20261129.json').map((p,i)=>({...p,id:'first'+i,folder:'Kombinatsiyalar'}));const s=mock([...old,...a]);require('../pzimport10')(s);
 const prev=T.list(s);const ids=old.map(p=>p.id);const r=imp(s);assert.equal(r.added,7);assert.equal(r.updated,1);assert(ids.every(id=>r.ids.includes(id)));assert.deepEqual(T.list(s).slice(0,2),prev);assert.equal(T.list(s)[2].id,'rogatka');
 const p=s.db.puzzles.find(p=>p.id==='old547');assert.deepEqual(p.sols,data[9].sols);assert(P.legal(p).ok);
});
test('admin-edited puzzle not overwritten',()=>{const d=data[9],old={...d,id:'edited',folder:'Kombinatsiyalar',edited:1,sols:[],title:'Admin'};const s=mock([old]);const copy=JSON.stringify(old);const r=imp(s);assert.equal(r.ids[9],'edited');assert.equal(JSON.stringify(old),copy);});
