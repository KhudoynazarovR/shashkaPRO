'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const import9=require('../pzimport9.js'), P=require('../pzcheck.js'), data=require('../combos_screens_20261129.json');
const cp=x=>JSON.parse(JSON.stringify(x));
const mock=(puzzles=[])=>({db:{puzzles,pzFolders:[],pzVer:5},calls:0,save(){this.calls++}});
const key=p=>JSON.stringify(p.board)+p.side;
test('ten positions, legal solutions, idempotent import',()=>{
 const s=mock(); assert.deepEqual(import9(s),{added:10,updated:0});
 assert.equal(s.db.puzzles.length,10); assert.equal(s.db.pzVer,6);
 assert.equal(new Set(s.db.puzzles.map(p=>p.id)).size,10);
 assert.deepEqual(s.db.puzzles.map(p=>p.no),[1,2,3,4,5,6,7,8,9,10]);
 for(const p of s.db.puzzles){assert.equal(p.folder,'Kombinatsiyalar');assert.equal(P.legal(p).ok,true);}
 assert.deepEqual(import9(s),{added:0,updated:0}); assert.equal(s.calls,1);assert.equal(s.db.puzzles.length,10);
});
test('existing library: 3 existing in target, 4 in other folder, preserve IDs and extend #8',()=>{
 const s=mock(); require('../pzimport.js')(s);require('../pzimport2.js')(s);require('../pzimport5.js')(s);
 const matching=()=>s.db.puzzles.filter(p=>p.folder==='Kombinatsiyalar'&&data.some(d=>key(d)===key(p)));
 const before=matching();assert.equal(before.length,3);
 const oldIds=before.map(p=>p.id), otherBefore=cp(s.db.puzzles.filter(p=>p.folder!=='Kombinatsiyalar'));
 const result=import9(s);assert.equal(result.added,7);assert.equal(result.updated,1);
 assert.equal(matching().length,10);assert(oldIds.every(id=>matching().some(p=>p.id===id)));
 assert.deepEqual(s.db.puzzles.filter(p=>p.folder!=='Kombinatsiyalar'),otherBefore);
 for(const p of matching())assert.equal(P.legal(p).ok,true);
 const p8=matching().find(p=>key(p)===key(data[7]));assert.deepEqual(p8.sols,data[7].sols);
});
test('admin-edited existing item stays untouched',()=>{
 const p={...cp(data[7]),folder:'Kombinatsiyalar',id:'admin-edit',no:20,edited:true,title:'Admin',sol:data[7].sols[0]};
 const copy=cp(p),s=mock([p]);assert.equal(import9(s).added,9);assert.deepEqual(s.db.puzzles[0],copy);
});
