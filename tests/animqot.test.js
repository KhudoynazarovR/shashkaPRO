'use strict';
// Tez ketma-ket yurishlarda harakat navbati sahifani qotirib qo'ymaydi (cheksiz aylanish bo'lgan: 0+1 da sahifa va Telegram ichidagi brauzer osilardi)
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const s = fs.readFileSync(path.join(__dirname, '../roomclient.js'), 'utf8'), a = s.indexOf('var RC_ANIM_MS'), b = s.indexOf('// 🎯 Oldindan urish', a);
test('birdan kelgan 50 ta yurish: qotmaydi, navbatda 2 tadan ko‘p harakat qolmaydi', () => {
  assert(a > 0 && b > a);
  const c = vm.createContext({ performance, clearTimeout, st: {}, isWhite: p => p > 0 });
  vm.runInContext(s.slice(a, b) + ';this.req=rcAnimReq', c);
  const B = Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, () => r % 2 ? 1 : -1));
  vm.runInContext('this.yur=function(B){for(var i=0;i<50;i++)req({from:{r:i%8,c:0},to:{r:(i+1)%8,c:1},captures:[]},B);}', c); c.B = B;
  vm.runInContext('yur(B)', c, { timeout: 2000 });
  assert(c.st.ans.length <= 2, 'navbat ' + c.st.ans.length); assert.equal(c.st.ans[c.st.ans.length - 1].path[0].r, 49 % 8);
});
