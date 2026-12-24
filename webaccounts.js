'use strict';
// webaccounts.js — Telegramdan tashqarida ochilgan hisoblar (Google yoki login + parol).
// ID lar 9·10^11 dan boshlanadi, Telegram ID lari bilan to'qnashmaydi.
// store.db.webLink: { [saytdagi hisob]: Telegram hisobi } — ulangandan keyin kirish Telegram hisobini ochadi, eski hisob o'chirilmaydi.
const store = require('./store');
const FIRST = 900000000001, DAY = 864e5, PER_IP = 10;

const isWeb = id => Number(id) >= FIRST;
function nextId() { const db = store.db; db.gnext = db.gnext || FIRST; return db.gnext++; }
function resolve(id) { return Number((store.db.webLink || {})[String(id)] || id); }
function session(id) {   // sessiya uchun foydalanuvchi: ism bazadan olinadi
  const u = store.users()[String(id)];
  return u ? { id: Number(id), first_name: String(u.name || 'O‘yinchi') } : null;
}

// nginx oxirgi manzilni o'zi qo'shadi; oldingilarini mijoz yozib yuborishi mumkin
function clientIp(req) {
  const xff = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
  return xff[xff.length - 1] || (req.socket && req.socket.remoteAddress) || '';
}
const NEW = new Map();   // ip -> ochilgan hisoblar vaqti
function register(ip, login, pw) {
  const social = require('./social');
  const shown = String(login || '').trim(); login = shown.toLowerCase(); pw = String(pw || '');
  const bad = social.checkCreds('', login, pw); if (bad) return { error: bad };
  const now = Date.now(), made = (NEW.get(ip) || []).filter(t => now - t < DAY);
  if (made.length >= PER_IP) return { error: 'Bugun juda ko‘p hisob ochildi. Google yoki Telegram bilan kiring' };
  made.push(now); NEW.set(ip, made);
  if (NEW.size > 5000) NEW.delete(NEW.keys().next().value);
  const user = { id: nextId(), first_name: shown };
  store.getOrCreate(user);
  const r = social.setPass(String(user.id), login, pw);
  return r.error ? r : { user };
}

function pickName(id, name) {
  const u = store.users()[String(id)];
  if (!isWeb(id) || !u || !u.pickName) return { error: 'Ism allaqachon tanlangan' };
  name = String(name || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();
  name = Array.from(name).slice(0, 20).join('').slice(0, 20).trim();
  if (name.length < 2) return { error: 'Ism juda qisqa' };
  u.name = name; delete u.pickName; store.save();
  return { user: session(id) };
}

function link(from, tgUser) {
  if (!isWeb(from) || !tgUser || isWeb(tgUser.id)) return false;
  const db = store.db, users = store.users(), old = users[String(from)], to = String(tgUser.id);
  if (!old || (db.webLink && db.webLink[String(from)])) return false;
  const u = store.getOrCreate(tgUser);
  (db.webLink = db.webLink || {})[String(from)] = to;
  if (old.login) {   // login Telegram hisobiga o'tadi; unda o'zining logini bo'lsa, o'shanisi qoladi
    if (!u.login) { u.login = old.login; u.pw = old.pw; db.logins[old.login] = to; }
    else delete db.logins[old.login];
    delete old.login; delete old.pw;
  }
  store.save();
  return true;
}

module.exports = { isWeb, nextId, resolve, session, register, pickName, link, clientIp };
