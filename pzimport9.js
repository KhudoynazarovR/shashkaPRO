'use strict';
// 10 screenshot positions. King Kong analysis + pzcheck validation:
// GitHub Actions run 46188129522. One verified principal solution per position.
const data = require('./combos_screens_20261129.json');
const P = require('./pzcheck.js');
const FOLDER = 'Kombinatsiyalar';
const FLAG = 'pzComboScreens20261129V1';
const key = p => JSON.stringify(p.board) + p.side;
const old8 = [[5,2,4,1],[2,3,4,5],[4,5,6,3],[7,2,5,4],[5,0,3,2],[5,4,4,5]];
module.exports = function (store) {
  if (store.db[FLAG]) return { added: 0, updated: 0 };
  // Check the complete batch before touching the database.
  if (data.length !== 10 || new Set(data.map(key)).size !== 10 ||
      data.some(p => !P.legal(p).ok || !(p.engineEval >= 250))) throw Error('Invalid verified combination batch');
  const arr = store.db.puzzles = store.db.puzzles || [];
  const fl = store.db.pzFolders = store.db.pzFolders || [];
  if (!fl.includes(FOLDER)) fl.push(FOLDER);
  const existing = new Map(arr.filter(p => p.folder === FOLDER).map(p => [key(p), p]));
  const ids = new Set(arr.map(p => p.id));
  let no = arr.reduce((n,p) => p.folder === FOLDER ? Math.max(n, Number(p.no) || 0) : n, 0);
  let added = 0, updated = 0;
  const now = Date.now();
  for (const p of data) {
    const old = existing.get(key(p));
    if (old) {
      // Extend the previously incomplete #8 line only if it is unedited
      // and exactly matches the previous source, preserving its ID/history.
      if (p.n === 8 && !old.edited && JSON.stringify(old.sols || [old.sol]) === JSON.stringify([old8])) {
        old.sol = p.sols[0]; old.sols = p.sols; updated++;
      }
      continue;
    }
    // Same board in another collection is kept untouched: the requested
    // Kombinatsiyalar collection must contain all ten positions.
    const id = 'screen20261129_' + p.n;
    if (ids.has(id)) throw Error('Combination ID collision: ' + id);
    const item = { id, no: ++no, title: 'Kombinatsiya ' + no, level: p.level,
      side: p.side, board: p.board, sol: p.sols[0], sols: p.sols, at: now + p.n,
      folder: FOLDER, goal: 'win', src: '2026-11-29 · №' + p.n };
    arr.push(item); existing.set(key(item), item); ids.add(id); added++;
  }
  store.db[FLAG] = 1;
  if (added || updated) store.db.pzVer = (store.db.pzVer || 0) + 1;
  store.save();
  console.log('[Import9] Kombinatsiyalar:', added, 'new,', updated, 'updated');
  return { added, updated };
};
