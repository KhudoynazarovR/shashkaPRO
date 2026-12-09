'use strict';

const crypto = require('crypto');
const store = require('./store');

const ID = /^guest_[a-f0-9]{32}$/;
const TOKEN = /^spg\.(guest_[a-f0-9]{32})\.([a-f0-9]{64})$/;
const isGuest = id => ID.test(String(id));
const enabled = () => !!process.env.BOT_TOKEN && store.isReady();
const user = id => ({ id, first_name: 'Mehmon ' + id.slice(-6).toUpperCase() });

function sign(id) {
  return crypto.createHmac('sha256', process.env.BOT_TOKEN).update('shashkapro:guest:v1:' + id).digest();
}

function verify(value) {
  if (typeof value !== 'string' || value.length !== 107 || !enabled()) return null;
  const match = TOKEN.exec(value);
  if (!match) return null;
  const [, id, mac] = match;
  if (!crypto.timingSafeEqual(sign(id), Buffer.from(mac, 'hex')) || linked(id)) return null;
  return user(id);
}

function create(deviceKey) {
  if (!enabled() || typeof deviceKey !== 'string' || !/^[a-f0-9]{64}$/.test(deviceKey)) return null;
  const id = 'guest_' + crypto.createHmac('sha256', process.env.BOT_TOKEN)
    .update('shashkapro:device:v1:' + deviceKey).digest('hex').slice(0, 32);
  if (linked(id)) return null;
  return { initData: 'spg.' + id + '.' + sign(id).toString('hex'), user: user(id), guest: true };
}

function linked(id) {
  return isGuest(id) && !!store.db.guestLinks?.byGuest[id];
}

function player(id) {
  return store.users()[id] ||= { id, name: user(id).first_name };
}

function record(id, game, side) {
  const p = player(id);
  const s = p.guestStats ||= { games: 0, wins: 0, draws: 0, losses: 0 };
  s.games++;
  s[game.win === 'draw' ? 'draws' : game.win === side ? 'wins' : 'losses']++;
  return p;
}

function link(id, account) {
  if (!isGuest(id) || !Number.isSafeInteger(account?.id) || account.id <= 0 || !store.isReady()) return;
  if (linked(id)) return;
  const targetId = String(account.id);
  const links = store.db.guestLinks ||= { byGuest: {}, byAccount: {} };
  // Keep both indexes in one database section so they are persisted together.
  links.byGuest[id] = targetId;
  (links.byAccount[targetId] ||= []).push(id);
  store.save();
}

function identities(id) {
  id = String(id);
  return [id, ...(store.db.guestLinks?.byAccount[id] || [])];
}

function stats(id) {
  const totals = { games: 0, wins: 0, draws: 0, losses: 0 };
  for (const uid of identities(id)) {
    const s = store.users()[uid]?.guestStats;
    if (s) for (const k of Object.keys(totals)) totals[k] += s[k] || 0;
  }
  return totals;
}

module.exports = { create, verify, isGuest, linked, link, record, identities, stats };
