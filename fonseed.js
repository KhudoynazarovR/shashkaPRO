'use strict';
// Yangi bosh sahifa bilan birga standart fon «Bo‘ron» (f18) bo'ladi — bir marta.
// Fonni o'zi tanlagan odamga tegmaydi (theme.js spThUser); admin «Platforma foni» dan istalgan payt o'zgartiradi, qayta bosilmaydi.
// 30-dekabr: «Bo‘ron» o'rniga hammaga ilgarigi «Samarqand» (e) — bu ham bir marta; o'zi tanlaganlarga tegmaydi.
function samarqand(db) {
  if (!db || db.fonSeedE) return false;
  db.fonSeedE = { at: Date.now(), old: db.platformTheme || '' };
  db.platformTheme = 'e';
  return true;
}
function seed(db) {
  if (!db || db.fonSeed18) return false;
  db.fonSeed18 = { at: Date.now(), old: db.platformTheme || '' };   // eski fon — qaytarish kerak bo'lsa
  db.platformTheme = 'f18';
  return true;
}
// Baza o'qib bo'lingandan keyingina (shopseed.js dagidek): undan oldin yozilsa, bazadagi qiymat ustiga tushardi.
function init(store) {
  if (!store.archiveQuery) return;
  const t = setInterval(() => {
    if (!store.isReady()) return;
    clearInterval(t);
    const yangi = seed(store.db);
    if (samarqand(store.db)) { store.save(); console.log('[fonseed] standart fon: Samarqand, oldingisi:', store.db.fonSeedE.old || 'standart'); } else if (yangi) { store.save(); console.log('[fonseed] standart fon: Bo‘ron, oldingisi:', store.db.fonSeed18.old || 'standart'); }
  }, 2000);
  if (t.unref) t.unref();
}
module.exports = { init, seed, samarqand };
