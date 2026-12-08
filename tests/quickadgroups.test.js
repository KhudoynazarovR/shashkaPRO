'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const g=require('../quickadgroups');
test('default empty and numeric groups normalized',()=>{assert.deepEqual(g.selectedGroups({groups:[-1001,-1002]}),[]);assert.deepEqual(g.knownGroups({groups:[-1001,'-1001','@x',2]}),['-1001']);});
test('only chosen registered groups; new groups remain off',()=>{const db={groups:[-1001,-1002],quickAdGroups:['-1002','-1009']};assert.deepEqual(g.selectedGroups(db),['-1002']);db.groups.push(-1003);assert.equal(g.allowed(db,-1003),false);db.groups=[];assert.deepEqual(g.selectedGroups(db),[]);});
test('save persists including empty selection and rejects unknown IDs',()=>{let n=0;const s={db:{groups:[-1001,-1002]},isReady:()=>true,save:()=>n++};assert.deepEqual(g.saveSelection(s,['-1001','-1001']),['-1001']);assert.equal(n,1);assert.throws(()=>g.saveSelection(s,['-1003']));assert.deepEqual(g.saveSelection(s,[]),[]);assert.equal(n,2);});
test('API rejects ordinary user before loading store',()=>{let code;assert.equal(g.handle({headers:{},method:'GET'}, {}, '/api/quick-ad-groups',{verifyInitData:()=>({id:1}),isAdmin:()=>false,send:(_,c)=>code=c}),true);assert.equal(code,403);});
