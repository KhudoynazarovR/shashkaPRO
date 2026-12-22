'use strict';
const test = require('node:test'), assert = require('node:assert');
const N = require('../roomnote.js');

test('faqat to\'g\'ri shakllar qabul qilinadi, matn qisqaradi', () => {
  const r = N.clean({ shapes: [{ f: 1, t: 10, c: 0, x: 9 }, { f: -1, t: 2, c: 0 }, { f: 1, t: 64, c: 1 }, { f: 1, t: 1, c: 7 }, null], text: 'a'.repeat(500) });
  assert.deepStrictEqual(r.shapes, [{ f: 1, t: 10, c: 0 }]);
  assert.strictEqual(r.text.length, 140);
});

test('yurish yoki yangi o\'yindan keyin eski sharh ko\'rinmaydi', () => {
  const room = { moves: [] };
  assert.strictEqual(N.set(room, { ply: 1, shapes: [] }), false);
  assert.strictEqual(N.set(room, { ply: 0, shapes: [{ f: 0, t: 9, c: 2 }], text: 'x' }), true);
  assert.strictEqual(N.current(room).text, 'x');
  room.moves.push({});
  assert.strictEqual(N.current(room), null);
  room.moves = [];
  assert.strictEqual(N.current(room), null);
});

test('server: sharh faqat admindan qabul qilinadi va o\'yinchilarga bormaydi', () => {
  process.env.ADMIN_IDS = 'g_adminadmin1';
  const { createRooms } = require('../rooms.js');
  const clients = new Map(), got = {};
  const api = createRooms({ clients, send: (ws, d) => (got[ws] = got[ws] || []).push(d), onFinish() {} });
  const join = id => {
    const c = { id, ws: id }; clients.set(id, c);
    api.handle(c, { type: 'roomJoin', roomId: 'Ttest12345', guestId: id, name: id });
    return c;
  };
  const white = join('whiteplayer'), black = join('blackplayer'), adm = join('adminadmin1'), fan = join('viewer12345');
  const notes = c => (got[c.ws] || []).filter(d => d.type === 'roomNote');
  const msg = { type: 'roomNote', roomId: 'Ttest12345', ply: 0, shapes: [{ f: 42, t: 35, c: 0 }], text: 'sharh' };

  api.handle(fan, msg);
  assert.strictEqual(notes(adm).length, 0);
  api.handle(white, msg);
  assert.strictEqual(notes(fan).length, 0);

  api.handle(adm, msg);
  assert.strictEqual(notes(fan).length, 1);
  assert.strictEqual(notes(adm).length, 1);
  assert.strictEqual(notes(white).length + notes(black).length, 0);

  api.handle(white, { type: 'roomSync', roomId: 'Ttest12345' });
  assert.strictEqual(got[white.ws].filter(d => d.type === 'roomState').pop().note, null);
  api.handle(fan, { type: 'roomSync', roomId: 'Ttest12345' });
  assert.strictEqual(got[fan.ws].filter(d => d.type === 'roomState').pop().note.text, 'sharh');
});

test('variant yurishdan keyin ham turadi, saqlanadi, yangi o\'yinda o\'chadi', () => {
  const room = { moves: [] };
  const b = Array.from({ length: 8 }, () => Array(8).fill(0)); b[3][4] = 1;
  assert.strictEqual(N.set(room, { ply: 0, shapes: [], pos: { b, at: 0, v: true } }, 'A', 'c1'), true);
  room.moves.push({});
  assert.strictEqual(N.current(room).pos.b[3][4], 1);
  assert.strictEqual(N.save(room), true);
  assert.strictEqual(N.saved(room).length, 1);
  room.moves = [];
  assert.strictEqual(N.current(room), null);
  assert.deepStrictEqual(N.saved(room), []);
  assert.strictEqual(N.clean({ pos: { b: [[9]] } }).pos, null);
});

test('server: saqlash va e\'lon o\'yinchidan qabul qilinmaydi', () => {
  process.env.ADMIN_IDS = 'g_adminadmin1';
  const { createRooms } = require('../rooms.js');
  const clients = new Map(), got = {};
  const api = createRooms({ clients, send: (ws, d) => (got[ws] = got[ws] || []).push(d), onFinish() {} });
  const join = id => { const c = { id, ws: id }; clients.set(id, c); api.handle(c, { type: 'roomJoin', roomId: 'abcSave12345', guestId: id, name: id }); return c; };
  const white = join('whiteplayer'); join('blackplayer'); const adm = join('adminadmin1'), fan = join('viewer12345');
  const of = (c, t) => (got[c.ws] || []).filter(d => d.type === t);
  api.handle(adm, { type: 'roomNote', roomId: 'abcSave12345', ply: 0, shapes: [], text: 'x' });
  api.handle(white, { type: 'roomNoteSave', roomId: 'abcSave12345' });
  api.handle(white, { type: 'roomNoteAnn', roomId: 'abcSave12345' });
  assert.strictEqual(of(fan, 'roomNoteSaved').length + of(white, 'roomNoteAnn').length, 0);
  api.handle(adm, { type: 'roomNoteSave', roomId: 'abcSave12345' });
  assert.strictEqual(of(fan, 'roomNoteSaved')[0].saved.length, 1);
  assert.strictEqual(of(white, 'roomNoteSaved').length, 0);
});
