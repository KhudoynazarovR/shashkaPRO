'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../pzcheck'),T=require('../pztopics'),imp=require('../pzimport12'),data=require('../heel_20261129.json');
const mock=(puzzles=[])=>({db:{puzzles,pzFolders:[],pzVer:1},save(){}});
const key=p=>JSON.stringify(p.board)+p.side;
test('heel strike: ten exact ordered legal lines, conditional variants explicitly identified, no duplicates',()=>{
 const s=mock(),r=imp(s);assert.equal(r.added,10);assert.equal(r.updated,0);assert.equal(new Set(r.ids).size,10);
 for(const p of s.db.puzzles){assert(P.legal(p).ok);assert.equal(P.play(p.board,p.side,p.sol).turn,'b');assert(p.topicOnly);}
 assert.deepEqual(s.db.puzzles.filter(p=>p.conditional).map(p=>p.no),[6,10]);assert(data.every(p=>p.engineEval>=300));
 const t=T.list(s)[0];assert.equal(t.id,'heel-strike');assert.deepEqual(t.ids,r.ids);assert.equal(t.available,10);assert.deepEqual(t.diagrams,['w:a1 w:b2 w:c3 w:b4 w:f2 b:e7 b:a5 b:e5 b:f4']);assert.match(t.description,/6- va 10-masalalarda/);
 assert.equal(imp(s).added,0);const restored={db:JSON.parse(JSON.stringify(s.db)),save(){throw Error('unexpected write')}};assert.deepEqual(T.list(restored),[t]);assert.equal(imp(restored).added,0);
});
test('reuse two existing source IDs, preserve previous three lessons and their progress',()=>{
 const old=require('../combos_import.json').filter(p=>data.some(d=>key(d)===key(p))).map(p=>({...p,id:'old'+p.n,folder:'Kombinatsiyalar',sol:p.sols[0]}));assert.equal(old.length,2);
 const first=require('../combos_screens_20261129.json').map((p,i)=>({...p,id:'first'+i,folder:'Kombinatsiyalar'}));
 const s=mock([...old,...first]);require('../pzimport10')(s);require('../pzimport11')(s);const prev=T.list(s), oldLines=JSON.stringify(s.db.puzzles);const r=imp(s);
 assert.equal(r.added,8);assert.equal(r.updated,0);assert(old.every(p=>r.ids.includes(p.id)));assert.deepEqual(T.list(s).slice(0,3),prev);assert.equal(T.list(s)[3].id,'heel-strike');assert.equal(JSON.stringify(s.db.puzzles.slice(0,JSON.parse(oldLines).length)),oldLines);
});
test('admin-edited record unchanged',()=>{const d=data[1],old={...d,id:'edited',folder:'Kombinatsiyalar',edited:1,title:'Admin',sols:[]};const s=mock([old]);const copy=JSON.stringify(old);const r=imp(s);assert.equal(r.ids[1],'edited');assert.equal(JSON.stringify(old),copy);});
