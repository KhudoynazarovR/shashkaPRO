'use strict';
// chk.js — Checkers (ingliz shashkasi, WCDF qoidalari) 64 katakda. Belgisi — boshlang'ich holat: room.opening.id === 'chk' (turnir, taklif va xonada pos: 'chk').
// Shashkadan farqi: oddiy dona faqat oldinga oladi, damka bir katak yuradi va yonidagini oladi, damkaga chiqqan dona shu yurishda to'xtaydi,
// birinchi yurish qorada, olish majburiy (qaysi yo'l bilan — ixtiyoriy). Qadam: vrules.js va rules-bridge.js; durang sanog'i: draw-rules.js.
const START = { id: 'chk', board: 'b'.repeat(12) + '.'.repeat(8) + 'w'.repeat(12), side: 'b' };
const ON = () => process.env.CHEKERS !== '0';
const is = o => !!o && (o === 'chk' || o.id === 'chk');
const pos = p => p === 'idf' ? 'idf' : p === 'chk' && ON() ? 'chk' : 'std';
const open = (p, pick) => p === 'idf' ? pick() : p === 'chk' ? START : null;
const label = p => p === 'idf' ? 'IDF 780' : p === 'chk' ? 'Checkers' : 'Standart';
module.exports = { START, ON, is, pos, open, label };
