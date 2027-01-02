'use strict';
// kuzatuv.js — kirish va qotish kuzatuvi. Botda: /kirish (admin), ro'yxatni tozalash: /kirish tozala. O'chirish: KUZATUV=0.
// 1) server bosh sahifani necha marta bergani → telefonda sahifa boshlangani (b) → ilova to'liq ochilgani (k): farqi — yo'lda qolganlar;
// 2) sahifa 8 soniya qotsa, alohida oqim (telefondagi kichik Worker) qayerda va nima qilayotganda qotganini yuboradi (q), tiklansa (t) necha soniya turgani.
// Telegram ichidagi brauzer oldindan osilib qolgan bo'lsa, so'rov serverga yetib kelmaydi — bunday kirish sanoqqa tushmaydi.
const fs = require('fs'), path = require('path');
const ON = process.env.KUZATUV !== '0', CHEK = +process.env.KUZATUV_CHEK || 45000, KUN = 24 * 3600e3;
const FILE = process.env.KUZATUV_FILE || path.join(__dirname, 'data', 'kuzatuv.json');
let H = {}, Q = [], dirty = false; const och = new Map(), bir = new Map();
try { const j = JSON.parse(fs.readFileSync(FILE, 'utf8')); H = j.H || {}; Q = Array.isArray(j.Q) ? j.Q : []; } catch (e) {}
const soat = t => String(Math.floor(t / 3600e3));
function qosh(k, n) { const s = soat(Date.now()), o = H[s] = H[s] || {}; o[k] = (o[k] || 0) + (n === undefined ? 1 : n); dirty = true; }
const toza = (s, n) => String(s == null ? '' : s).replace(/[^\p{L}\p{N} ‘.,:#_\-/=+>()]/gu, '').slice(0, n);
function tel(ua) {
  ua = String(ua || ''); let m;
  if ((m = /Telegram-Android[^(]*\(([^;)]+)/.exec(ua))) return toza(m[1], 30);
  if ((m = /Android [\d.]+; (?:wv; )?([^;)]+?)(?: Build|\)|;)/.exec(ua))) return toza(m[1], 30);
  return /iPhone|iPad/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : 'Kompyuter';
}
function sahifa(req) {   // bosh sahifa so'raldi (server.js); ichki oyna va xona sahifalari sanalmaydi
  if (!ON || (req.method && req.method !== 'GET') || /[?&](emb|pad|sw)=1|[?&]room=/.test(req.url || '')) return;
  if (/bot\b|crawl|spider|curl|python|node|uptime|monitor/i.test(req.headers['user-agent'] || 'curl')) return;
  qosh('s');
}
function yopil(id) { const o = och.get(id); if (!o) return; och.delete(id); clearTimeout(o.t); return o; }
function qabul(b, ua) {
  const id = toza(b.id, 24), x = String(b.x || ''); if (!id) return;
  const now = Date.now(), tg = b.tg ? 1 : 0;
  if (x === 'b') {
    if (och.has(id) || och.size > 3000) return; qosh('b'); if (tg) qosh('bt');
    const o = { at: now, tg, tel: tel(ua), t: setTimeout(() => { if (!och.has(id)) return; och.delete(id); qosh('c'); yoz({ x: 'c', at: now, tel: o.tel, tg, iz: '', e: o.p || 'faqat boshi keldi' }); }, CHEK) }; o.t.unref(); och.set(id, o);
  } else if (x === 'k') { const o = yopil(id); if (!o) return; const ms = Math.max(0, Math.min(120000, +b.ms || 0)); qosh('k'); qosh('ms', ms); if (ms > 10000) qosh('u'); }
  else if (x === 'p') { const o = och.get(id); if (o) o.p = toza(b.n, 40); }   // qaysi bosqichga yetdi
  else if (x === 'y') { if (yopil(id)) qosh('y'); }   // ochilib bo'lmasdan o'zi yopdi
  else if (x === 'q') { yopil(id); qosh('q'); yoz({ x: 'q', id, at: now, tel: tel(ua), tg, e: toza(b.e, 40), iz: toza(b.iz, 220), s: 8 }); }
  else if (x === 't') { const q = Q.slice().reverse().find(z => z.id === id && z.x === 'q' && !z.ok); if (q) { q.ok = 1; q.s = Math.min(3600, Math.round(+b.s || 8)); dirty = true; } }
}
function yoz(o) { Q.push(o); if (Q.length > 80) Q.splice(0, Q.length - 80); dirty = true; }
function saqla() {
  if (!dirty) return; dirty = false; const eng = Math.floor(Date.now() / 3600e3) - 7 * 24; for (const k of Object.keys(H)) if (+k < eng) delete H[k];
  try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE + '.tmp', JSON.stringify({ H, Q })); fs.renameSync(FILE + '.tmp', FILE); } catch (e) {}
}
function serve(req, res, url) {
  if (url.pathname !== '/api/kuzatuv') return false;
  const tugat = c => { if (!res.headersSent) { res.writeHead(c, { 'Cache-Control': 'no-store' }); res.end(); } };
  if (!ON || req.method !== 'POST') { tugat(204); return true; }
  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || '').split(',')[0].trim(), m = Math.floor(Date.now() / 60000), r = bir.get(ip);
  if (bir.size > 5000) bir.clear(); if (r && r.m === m) { if (++r.n > 120) { req.resume(); tugat(204); return true; } } else bir.set(ip, { m, n: 1 });
  let t = '', big = false; req.on('data', d => { if (big) return; t += d; if (t.length > 2000) { big = true; t = ''; } });
  req.on('end', () => { if (!big) try { qabul(JSON.parse(t) || {}, req.headers['user-agent']); } catch (e) {} tugat(204); }); req.on('error', () => {});
  return true;
}
function jami(davr) { const a = Date.now() - davr, o = { s: 0, b: 0, bt: 0, k: 0, ms: 0, u: 0, c: 0, y: 0, q: 0 }; for (const k of Object.keys(H)) if ((+k + 1) * 3600e3 > a) for (const z of Object.keys(o)) o[z] += H[k][z] || 0; return o; }
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const vaqt = t => new Date(t + 5 * 3600e3).toISOString().slice(5, 16).replace(/^(\d\d)-(\d\d)T/, '$2.$1 ');
function matn() {
  const blok = (n, o) => '<b>' + n + '</b>\nSahifa so‘raldi: ' + o.s + '\nTelefonda boshlandi: ' + o.b + ' (Telegramda ' + o.bt + ')\nTo‘liq ochildi: ' + o.k + (o.k ? ', o‘rtacha ' + (o.ms / o.k / 1000).toFixed(1) + ' s' : '') +
    '\n10 soniyadan uzoq ochildi: ' + o.u + '\nKutmay yopdi: ' + o.y + '\nOchilmay qoldi: ' + o.c + '\nQotdi (8 s dan uzoq): ' + o.q;
  const L = Q.filter(z => Date.now() - z.at < 3 * KUN).slice(-10).reverse();
  return '<b>Kirish va qotish</b>\n\n' + blok('Oxirgi 1–2 soat', jami(3600e3)) + '\n\n' + blok('Oxirgi 24 soat', jami(KUN)) +
    '\n\n<b>Oxirgi holatlar</b>\n' + (L.length ? L.map(z => vaqt(z.at) + ' · ' + esc(z.tel) + (z.tg ? ' · Telegram' : ' · brauzer') + '\n' + (z.x === 'c' ? 'ilova ochilmay qoldi' + (z.e ? ' · ' + esc(z.e) : '') : (z.ok ? z.s + ' s qotib, tiklandi' : 'qotdi, tiklanmadi') + ' · ' + esc(z.e || 'bosh') + (z.iz ? '\n<code>' + esc(z.iz) + '</code>' : ''))).join('\n') : 'hozircha yo‘q') + '\n\n/kirish tozala — sanoqni noldan boshlash';
}
async function cmd(msg, text) {
  if (!(process.env.ADMIN_IDS || '').split(',').map(x => x.trim()).filter(Boolean).includes(String(msg.from && msg.from.id))) return false;
  let t; if (/\stozala\b/.test(text || '')) { H = {}; Q = []; dirty = true; saqla(); t = 'Kuzatuv noldan boshlandi.'; } else t = matn();
  await fetch('https://api.telegram.org/bot' + process.env.BOT_TOKEN + '/sendMessage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: msg.chat.id, text: t, parse_mode: 'HTML' }) }); return true;
}
if (ON) setInterval(saqla, 30000).unref(); process.once('exit', saqla);
module.exports = { sahifa, serve, cmd, matn, jami, qabul, _t: { get Q() { return Q; }, saqla } };
