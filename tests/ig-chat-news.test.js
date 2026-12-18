'use strict';
// Instagram izohi uchun tanga: umumiy chatda e'lon (bitta yoki bir nechta odam)
const test = require('node:test'), assert = require('node:assert/strict'), Module = require('module');
const said = [];
const users = { '11': { name: 'M' }, '12': { name: 'Senzora' }, '13': { name: 'Aziz' } };
const fake = { './store.js': { users: () => users, db: {}, kvGet: async () => null, kvSet: async () => {}, save() {} }, './pchat.js': { announce: (k, t, u) => { said.push([k, t, u]); return true; } } };
const orig = Module._load; Module._load = function (r) { if (fake[r]) return fake[r]; return orig.apply(this, arguments); };
const src = require('fs').readFileSync(require.resolve('../igsync.js'), 'utf8'), fnSrc = src.slice(src.indexOf('function chatNews'), src.indexOf('async function award'));
const store = fake['./store.js'], COIN = 50; const chatNews = new Function('store', 'COIN', 'require', fnSrc + ';return chatNews;')(store, COIN, require);
test('bitta odam', () => { chatNews(['11']); assert.match(said[0][1], /^M Instagram’dagi izohi uchun \+50 tanga oldi/); assert.match(said[0][2], /startapp=igr$/); });
test('bir nechta odam — bitta xabar', () => { chatNews(['11', '12', '13']); assert.match(said[1][1], /^3 kishi .* M, Senzora, Aziz/); });
