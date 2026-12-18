'use strict';
// Natija rasmi: o'yinlar ketma-ketligi va faqat belgidan iborat ism
const test = require('node:test'), assert = require('node:assert/strict');
const tp = require('../tposter.js');
test('varaqdan G/D/M', () => { assert.equal(tp._formOf('22D2C102Co').join(''), 'GGGGGDMGGM'); assert.deepEqual(tp._formOf(''), []); });
test('ism', () => { assert.equal(tp._posterName('✗', 20), '✗'); assert.equal(tp._posterName('Azizjon 🔥', 20), 'Azizjon'); assert.equal(tp._posterName('', 20), 'O‘yinchi'); });
