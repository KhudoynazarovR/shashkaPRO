'use strict';
// Tosh do'koniga tayyor to'plamlarni bir marta qo'shadi (oddiy dastur donasi bo'lib tushadi:
// admin o'chirsa qaytib chiqmaydi, chunki qo'shilgan id'lar store.db.shopSeeded da saqlanadi).
const fs = require('node:fs');
const path = require('node:path');

const DIR = path.join(__dirname, 'public', 'pieces', 'shop');
const KEYS = ['w', 'b', 'wk', 'bk'];
const SETS = [
  ['yangi-yil', 'Yangi yil', 150],
  ['yuraklar', 'Yuraklar', 150],
  ['gullar', 'Gullar', 150],
  ['oqqush', 'Oqqush', 150],
  ['ozbekiston', 'O‘zbekiston', 0],
  ['sport-mashina', 'Sport mashina', 150],
  ['samuray-ninja', 'Samuray va Ninja', 150],
  ['donat', 'Donat', 150],
  ['muz-olov', 'Muz va Olov', 150],
  ['registon', 'Registon', 150],
  ['koinot', 'Koinot', 150],
  ['tovus', 'Tovus', 150],
  ['atlas', 'Atlas', 150],
  ['gavhar', 'Gavhar', 150]
];

function images(slug) {
  const out = {};
  KEYS.forEach(k => { out[k] = 'data:image/webp;base64,' + fs.readFileSync(path.join(DIR, slug + '-' + k + '.webp')).toString('base64'); });
  return out;
}

function seed(store) {
  const shop = store.db.shop = store.db.shop || [];
  const done = store.db.shopSeeded = store.db.shopSeeded || {};
  let n = 0;
  for (const [slug, name, price] of SETS) {
    if (done[slug]) continue;
    // Admin shu nomdagi to'plamni qo'lda qo'shib ulgurgan bo'lsa, takrorlanmaydi.
    if (!shop.some(x => x.id === 'sp-' + slug || (!x.by && x.name === name))) {
      shop.push({ id: 'sp-' + slug, name, price, imgs: images(slug), by: '', at: Date.now() });
      n++;
    }
    done[slug] = 1;
  }
  store.save();
  return n;
}

// Baza o'qib bo'lingandan keyingina ishlaydi: undan oldin qo'shilsa, bazadagi do'kon ustiga yozilib qolardi.
function init(store) {
  if (!store.archiveQuery) return;
  const tm = setInterval(() => {
    if (!store.isReady()) return;
    clearInterval(tm);
    if (SETS.every(s => store.db.shopSeeded && store.db.shopSeeded[s[0]])) return;
    try { console.log('[shopseed] qo‘shildi:', seed(store)); } catch (e) { console.log('[shopseed]', e.message); }
  }, 2000);
  if (tm.unref) tm.unref();
}

module.exports = { SETS, seed, init };
