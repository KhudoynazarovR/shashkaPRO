'use strict';
// «Yana urish majburiy!» yozuvi doska tepasida chiqmaydi (onlayn xona va bot doskasi).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
test('urish majburiy yozuvi yo‘q',()=>{
  for(const f of ['roomclient.js','check.js'])assert(!fs.readFileSync(path.join(__dirname,'..',f),'utf8').includes('"🔴 Yana urish majburiy!"'),f);
});
