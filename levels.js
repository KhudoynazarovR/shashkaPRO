'use strict';
// levels.js — 🏆 100 ta unvon: faqat g'alaba evaziga ko'tariladi, hech qachon tushmaydi.
// Har 10 bosqichda bitta bosqichga kerakli g'alaba oshadi (STEP). Ma'lumot: u.lv = { w: jami g'alaba, d: kun, o: {raqib: n}, b: botlardan, up: yangi bosqich }.
const NAMES = ('Granit,Kvars,Nikel,Po‘lat,Xrom,Kobalt,Volfram,Bronza,Kumush,Oltin,' +
  'Platina,Legend,Usta,Afsona,Grossmeyster,Super Grossmeyster,Elita,Professional,Ekspert,Virtuoz,' +
  'Titan,Palladiy,Iridiy,Ametist,Topaz,Safir,Zumrad,Rubin,Olmos,Qora olmos,' +
  'Kobra,Pantera,Lochin,Burgut,Grifon,Pegas,Gidra,Feniks,Semurg‘,Ajdar,' +
  'Turbo,Impuls,Neon,Lazer,Raketa,Kiber,Plazma,Reaktor,Atom,Kvant,' +
  'Shtorm,Tornado,Uragan,Lavina,Chaqmoq,Magma,Vulqon,Meteor,Asteroid,Kometa,' +
  'Gladiator,Samuray,Spartak,Komandor,General,Marshal,Generalissimus,Qirol,Imperator,Sezar,' +
  'Labirint,Sfinks,Kolizey,Akropol,Troya,Atlantida,Gerkules,Axilles,Everest,Olimp,' +
  'Merkuriy,Mars,Saturn,Yupiter,Orion,Sirius,Andromeda,Supernova,Galaktika,Koinot,' +
  'Favorit,Fenomen,Rekord,Triumf,Dominator,Chempion,Superchempion,Grand chempion,Ultra chempion,Absolyut chempion').split(',');
const STEP = [3, 5, 7, 10, 12, 15, 18, 20, 25, 30];
const NEED = NAMES.map((_, i) => { let s = 0; for (let k = 0; k < i; k++) s += STEP[Math.floor(k / 10)]; return s; });   // shu bosqich uchun jami g'alaba
const ICON = { 8: '🥉', 9: '🥈', 10: '🥇', 11: '💠' }, ICONS = ['🥉', '👑', '💠', '🔥', '⚡', '☄️', '⚔️', '🛡', '⭐', '🏆'];
const icon = n => ICON[n] || ICONS[Math.floor((n - 1) / 10)];
const BIG = n => n % 10 === 0 || [11, 12, 13, 15].includes(n);   // katta oyna chiqadigan nomdor bosqichlar
const SAME = 3, BOTS = 3;                                        // bir kunda: bitta raqibdan va botlardan ko'pi bilan
const OLD = [8, 9, 10, 11, 13];                                  // eski ligalar: Bronza, Kumush, Oltin, Platina, Usta → shu nomli bosqich
let store = null;
const S = () => store || (store = require('./store.js'));
const day = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
const levelOf = w => { let n = 1; while (n < NEED.length && w >= NEED[n]) n++; return n; };

// bir marta: ligada qatnashganlar o'z liga nomidan boshlaydi
function migrate() {
  const db = S().db;
  if (db.lvMig || !S().isReady()) return;
  for (const [id, u] of Object.entries(S().users())) {
    if (!u || u.lv || !/^\d+$/.test(id) || !u.lg || !(u.lg.xp > 0 || u.lg.last || u.lg.best > 0 || u.lg.tier > 0)) continue;
    u.lv = { w: NEED[OLD[Math.max(0, Math.min(4, u.lg.tier || 0))] - 1] };
  }
  db.lvMig = Date.now(); S().save();
}
// o'yin tugadi: uid yutdi. Yangi bosqichga o'tsa — raqamini qaytaradi
function win(uid, opp, bot) {
  migrate();
  const u = S().users()[String(uid)]; if (!u || !/^\d+$/.test(String(uid))) return 0;
  const v = u.lv = u.lv || { w: 0 }, d = day();
  if (v.d !== d) { v.d = d; v.o = {}; v.b = 0; }
  if (bot) { if (v.b >= BOTS) return 0; v.b++; }
  else { const o = String(opp || ''); if (!o || (v.o[o] || 0) >= SAME) return 0; v.o[o] = (v.o[o] || 0) + 1; }
  const a = levelOf(v.w); v.w++;
  const b = levelOf(v.w); if (b > a) v.up = b;
  S().save();
  return b > a ? b : 0;
}
const one = n => ({ n, name: NAMES[n - 1], need: NEED[n - 1], ic: icon(n) });
function view(uid) {
  migrate();
  const u = S().users()[String(uid)] || {}, w = (u.lv && u.lv.w) || 0, n = levelOf(w), up = u.lv && u.lv.up;
  return Object.assign(one(n), { w, next: n < NAMES.length ? one(n + 1) : null, max: NAMES.length, up: up ? Object.assign(one(up), { big: BIG(up), w }) : null });
}
function seen(uid) { const u = S().users()[String(uid)]; if (u && u.lv && u.lv.up) { delete u.lv.up; return true; } return false; }
const all = () => NAMES.map((_, i) => one(i + 1));
module.exports = { NAMES, NEED, STEP, levelOf, win, view, seen, all, one, migrate, BIG };
