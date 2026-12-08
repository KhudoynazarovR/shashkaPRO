'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {qconfig,qvalidate,qallowed,qschedule}=require('../kanal')._t;
const valid={enabled:true,ids:['-1001'],times:['12:00','17:00','22:00'],manual:['',''],reveal:true,results:true};
test('daily quiz defaults preserve the existing schedule',()=>{const c=qconfig({});assert.equal(c.enabled,true);assert.equal(c.ids,null);assert.deepEqual(c.times,valid.times);assert.equal(qallowed(c,'-1002'),true);});
test('explicit empty selection sends to no groups',()=>{const c=qvalidate({...valid,ids:[]},['-1001']);assert.equal(qallowed(c,'-1001'),false);});
test('only known groups and increasing valid times accepted',()=>{assert.throws(()=>qvalidate({...valid,ids:['-1002']},['-1001']));assert.throws(()=>qvalidate({...valid,times:['17:00','12:00','22:00']},['-1001']));assert.throws(()=>qvalidate({...valid,times:['12:00','24:00','22:00']},['-1001']));assert.deepEqual(qvalidate(valid,['-1001']),valid);});
test('existing daily schedule remains stable',()=>{assert.deepEqual(qschedule({times:valid.times},{times:['10:00','15:00','21:00']}),valid.times);});
