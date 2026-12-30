'use strict';
// reccal.js — 📅 turnir kalendari (tcal.js) uchun server qismi: doimiy turnirlarning oldindagi sanalari, eslatma va ulashish.
// Turnirning o'zi boshlanishidan 1 soat oldin yaratiladi (lobby.js recTick), shu bois kalendar andozadan hisoblanadi.
const UZ = 5 * 3600e3, DAY = 86400e3, OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const f2 = n => String(n).padStart(2, '0'), num = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const skipped = (r, dk) => r.skip === dk || (r.skips || []).includes(dk);
// adm: o'tkazib yuborilgan kunlar ham (sk belgisi bilan) qaytadi — admin ularni qaytara olishi uchun
function upcoming(list, now, days, adm) {
  const out = [];
  for (const r of list || []) {
    if (!r || r.pause || !r.tpl || r.tpl.kind === 'olympic' || r.tpl.kind === 'ko') continue;
    for (let k = 0; k <= days; k++) {
      const d = new Date(now + UZ + k * DAY), dk = d.toISOString().slice(0, 10), sk = skipped(r, dk);
      if (!(r.days || []).includes(d.getUTCDay()) || (sk && !adm) || (r.made && r.made[dk])) continue;
      const at = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), r.hh, r.mm) - UZ;
      if (at <= now) continue;
      const e = { k: r.id + ':' + dk, r: r.id, n: r.name, at, tc: r.tpl.tc || '', g: r.tpl.kind || '', p: Number(r.tpl.prize) || 0, w: r.days.length };
      if (r.pair) { e.pr = 1; e.pl = Number(r.tpl.places) || 0; if (r.tpl.game === 'ug') e.gm = 'ug'; if (r.tpl.kind === 'swiss') e.rn = Number(r.tpl.rounds) || 0; }   // 👥 juftlik turniri
      if (r.tpl.kind === 'arena' || r.tpl.kind === 'mixArena') e.u = Number(r.tpl.duration) || 30;
      if (r.tpl.flag) e.f = 1; else if ((r.tpl.clubIds || []).length) e.f = 2;
      if (!r.pair && Number(r.tpl.places) > 3) e.pl = Math.min(10, Number(r.tpl.places));
      if (sk) e.sk = 1;
      out.push(e);
    }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, 400);
}

// deps: { list(): andozalar, tg(method, body), store, allowed(uid), appLink(), wait(fn, ms) }
function create(deps) {
  const { list, tg, store } = deps, wait = deps.wait || ((f, ms) => setTimeout(f, ms));
  // kim qaysi doimiy turnirga eslatma yoqqan: { turnir: { uid: 'o' (ro'yxat ochilganda) | '15' (15 daqiqa oldin) } }
  let raw = null, R = {};
  function rem() { const s = store().db.calRem; if (s !== raw) { try { R = JSON.parse(s || '{}') || {}; } catch (e) { R = {}; } raw = s; } return R; }
  function keep() { raw = JSON.stringify(R); store().db.calRem = raw; store().saveSection('calRem'); }
  const url = (p, id) => { const a = deps.appLink(); return a ? a.replace(/\/$/, '') + '?startapp=' + p + id : ''; };
  const find = id => list().find(r => r.id === String(id));

  // oldindan yozilganlar: { 'andoza:sana': { uid: vaqt } } — faqat o'sha kunga; tanga ro'yxat ochilganda (joinAll) olinadi
  let rawS = null, S = {};
  function sig() { const s = store().db.calSign; if (s !== rawS) { try { S = JSON.parse(s || '{}') || {}; } catch (e) { S = {}; } rawS = s; } return S; }
  function keepS() {
    const old = new Date(Date.now() + UZ - DAY).toISOString().slice(0, 10); for (const k of Object.keys(S)) if (k.split(':')[1] < old || !Object.keys(S[k]).length) delete S[k];
    rawS = JSON.stringify(S); store().db.calSign = rawS; store().saveSection('calSign');
  }
  const friendsOf = uid => new Set(((store().users()[String(uid)] || {}).friends || []).map(String));
  const seen = (uid, me) => { const u = store().users()[uid]; return !!u && !u.banned && (uid === String(me) || !(deps.hidden && deps.hidden(uid))); };
  function signed(k, me) { return Object.keys(sig()[k] || {}).filter(u => seen(u, me)); }
  function sign(uid, id, day, on) {
    uid = String(uid); const r = find(id), k = String(id) + ':' + String(day);
    if (!on) { if ((sig()[k] || {})[uid]) { delete S[k][uid]; keepS(); } return ''; }
    if (!r || !/^\d+$/.test(uid) || !upcoming([r], Date.now(), 60).some(e => e.k === k)) return 'Ro‘yxat allaqachon ochilgan yoki turnir topilmadi';
    const why = deps.canJoin ? deps.canJoin(uid, r.tpl) : ''; if (why) return why;
    if (Object.keys(sig()[k] || {}).length >= 2000) return 'Joylar to‘ldi';
    (S[k] = S[k] || {})[uid] = Date.now(); keepS(); return '';
  }
  function who(uid, id, day) {
    const r = find(id), k = String(id) + ':' + String(day), fr = friendsOf(uid), us = store().users(); uid = String(uid);
    const all = signed(k, uid).map(u => ({ uid: u, name: String(us[u].name || '?').slice(0, 32), elo: deps.elo(u) || 0, fr: fr.has(u) ? 1 : 0 })).sort((a, b) => b.elo - a.elo);
    const o = { type: 'lbCalWho', k, n: all.length, rank: all.findIndex(x => x.uid === uid) + 1, fr: all.filter(x => x.fr).length, list: all.slice(0, 100) };
    if (r && r.tpl.flag) { const my = deps.region(uid); o.reg = my || ''; o.rn = my ? all.filter(x => deps.region(x.uid) === my).length : 0; }
    return o;
  }
  // ro'yxat ochildi: oldindan yozilganlar turnirga qo'shiladi. join(uid) → { ok, fee } | { need } | {} — qaytgan to'plamga alohida eslatma kerak emas
  function joinAll(t, day, join) {
    const k = t.rec + ':' + day, L = Object.keys(sig()[k] || {}), done = new Set(); if (!L.length) return done;
    delete S[k]; keepS();   // avval ro'yxat o'chadi: xato bo'lsa ham tanga ikki marta olinmaydi
    const link = url(t.pair ? 'pt_' : 'lbt_', t.id), d = new Date(t.startAt + UZ), hm = f2(d.getUTCHours()) + ':' + f2(d.getUTCMinutes()); let i = 0, ok = 0;
    for (const u of L) {
      let q; try { q = join(u) || {}; } catch (e) { console.log('[kalendar] yozish xato:', u, e.message); continue; }
      if (q.ok) ok++; else if (!q.need) continue;
      done.add(u); if (!deps.allowed(u)) continue;
      const text = t.name + '\n' + (t.pair ? 'Ro‘yxat ochildi, ' + d.getUTCDate() + '-' + OY[d.getUTCMonth()] + ' ' + hm + ' da boshlanadi. Siz sherik kutayotganlar qatoridasiz. Sherigingizni hoziroq tanlang.' : q.ok ? 'Siz turnirga yozildingiz, ' + hm + ' da boshlanadi.' + (q.fee ? '\n' + q.fee + ' tanga olindi. Kela olmasangiz, boshlanguncha turnirdan chiqing — tanga qaytadi.' : '')
        : 'Tangangiz yetmagani uchun yozilmadingiz: ' + q.need + ' tanga kerak. ' + hm + ' gacha o‘zingiz qo‘shilishingiz mumkin.');
      const m = { chat_id: Number(u), text }; if (link) m.reply_markup = { inline_keyboard: [[{ text: t.pair ? 'Sherik tanlash' : q.ok ? 'Turnirni ochish' : 'Qatnashaman', url: link }]] };
      wait(() => { Promise.resolve(tg('sendMessage', m)).catch(() => {}); }, 60 * i++);
    }
    console.log('[kalendar] oldindan yozilgan:', L.length, 'qo‘shildi:', ok, t.name); return done;
  }

  function view(uid, isTg, adm, now) {
    const mine = {}, all = rem(); if (isTg) for (const id of Object.keys(all)) if (all[id][uid]) mine[id] = all[id][uid];
    const L = upcoming(list(), now || Date.now(), 60, adm), fr = isTg ? friendsOf(uid) : new Set();
    for (const e of L) { const a = sig()[e.k] ? signed(e.k, uid) : []; if (!a.length) continue; e.c = a.length; if (isTg && a.includes(String(uid))) e.me = 1; const n = a.filter(u => fr.has(u)).length; if (n) e.fr = n; }
    return { type: 'lbCal', list: L, rem: mine, bell: !!isTg, fee: isTg && deps.fee ? deps.fee(uid) : 0 };
  }
  // mode: 'o' | '15' | '' (o'chirish). Botga hali /start bosmagan odamga yoqilmaydi — xabar baribir bormaydi
  async function remind(uid, id, mode) {
    uid = String(uid); if (!find(id) || !/^\d+$/.test(uid)) return 'Turnir topilmadi';
    if (mode !== 'o' && mode !== '15') { const o = rem()[id]; if (o && o[uid]) { delete o[uid]; if (!Object.keys(o).length) delete R[id]; keep(); } return ''; }
    if (!(rem()[id] || {})[uid]) {
      let q = null; try { q = await tg('sendChatAction', { chat_id: Number(uid), action: 'typing' }); } catch (e) {}
      if (q && q.ok === false && (q.error_code === 403 || q.error_code === 400)) return 'Eslatma kelishi uchun avval botga kirib «Start» ni bosing';
      if (Object.keys(rem()[id] || {}).length >= 5000) return 'Eslatmalar soni to‘ldi';
    }
    rem(); (R[id] = R[id] || {})[uid] = mode; keep(); return '';
  }
  function forget(id) { if (rem()[id]) { delete R[id]; keep(); } let ch = 0; for (const k of Object.keys(sig())) if (k.split(':')[0] === id) { delete S[k]; ch = 1; } if (ch) keepS(); }
  // t — yaratilgan turnir; kind 'o': ro'yxat ochildi, '15': 15 daqiqa qoldi (yozilganlarga alohida eslatma bor)
  function notify(t, kind, not) {
    const o = t.rec && rem()[t.rec]; if (!o) return 0;
    const link = url(t.pair ? 'pt_' : 'lbt_', t.id), left = Math.max(1, Math.round((t.startAt - Date.now()) / 60000)), d = new Date(t.startAt + UZ), hm = f2(d.getUTCHours()) + ':' + f2(d.getUTCMinutes());
    const text = 'Eslatma: ' + t.name + '\n' + (kind === 'o' ? 'Ro‘yxat ochildi, ' + (t.pair ? d.getUTCDate() + '-' + OY[d.getUTCMonth()] + ' ' : '') + hm + ' da boshlanadi.' : left + ' daqiqadan keyin boshlanadi!') + '\n' + t.tc + (t.prize ? ' · ' + num(t.prize) + ' tanga' : '');
    const L = Object.keys(o).filter(u => o[u] === kind && !t.players.has(u) && !(t.watch || {})[u] && !(not && not.has(u)) && deps.allowed(u));
    L.forEach((u, i) => wait(() => {
      const m = { chat_id: Number(u), text }; if (link) m.reply_markup = { inline_keyboard: [[{ text: 'Qatnashaman', url: link }]] };
      Promise.resolve(tg('sendMessage', m)).then(q => { if (q && q.ok === false && q.error_code === 403) { const x = rem()[t.rec]; if (x && x[u]) { delete x[u]; keep(); } } }).catch(() => {});   // botni bloklagan
    }, i * 60));
    return L.length;
  }
  // guruhga e'lon uchun hali yaratilmagan turnir ko'rinishi: tid = cal:<andoza>:<sana>
  function tour(tid) {
    const m = /^cal:([0-9a-f]+):(\d{4}-\d\d-\d\d)$/.exec(String(tid || '')), r = m && find(m[1]); if (!r) return null;
    const e = upcoming([r], Date.now(), 60).find(x => x.k === r.id + ':' + m[2]); if (!e) return null;
    r.ann = r.ann || {}; for (const k of Object.keys(r.ann)) if (Date.parse(k) < Date.now() - 2 * DAY) delete r.ann[k];
    const p = r.tpl;
    return { id: tid, cal: r.id, pair: !!r.pair, game: p.game || 'sh', rounds: Number(p.rounds) || 0, name: r.name, type: p.kind === 'arena' || p.kind === 'mixArena' ? 'arena' : 'swiss', mix: p.kind === 'mix' && Array.isArray(p.mix) ? p.mix : null, mixArena: p.kind === 'mixArena', tc: e.tc, pos: p.pos || 'std', rated: p.rated !== false,
      startAt: e.at, endAt: e.u ? e.at + e.u * 60000 : 0, durationMin: e.u || 0, prize: e.p, places: Number(p.places) || 3, flag: !!p.flag, clubIds: p.clubIds || [], desc: p.desc || '', creatorUid: 'sys', players: new Map(), annSentTo: r.ann[m[2]] = r.ann[m[2]] || {} };
  }
  function share(id, reg) {   // do'st yoki guruhga havola matni
    const r = find(id), e = r && upcoming([r], Date.now(), 60)[0]; if (!e) return null;
    const d = new Date(e.at + UZ), k = e.pr ? 'Juftlik 2×2' + (e.gm ? ', Ugolki' : '') : e.g === 'swiss' ? 'Swiss' : e.g === 'mix' ? 'Miks' : 'Arena';
    return { title: r.name, text: r.name + (reg && r.tpl.flag ? '\n' + reg + ' jamoasiga qo‘shiling!' : '') + '\n' + d.getUTCDate() + '-' + OY[d.getUTCMonth()] + ', ' + f2(d.getUTCHours()) + ':' + f2(d.getUTCMinutes()) + (e.tc && e.g !== 'mix' ? ' · ' + e.tc : '') + ' · ' + k + (e.p ? '\nSovrin: ' + num(e.p) + ' tanga' : '') };
  }
  function skipDay(id, dk) {
    const r = find(id); if (!r || !/^\d{4}-\d\d-\d\d$/.test(String(dk))) return false;
    const old = new Date(Date.now() + UZ - DAY).toISOString().slice(0, 10), on = skipped(r, dk);
    r.skips = (r.skips || []).filter(x => x > old && x !== dk); if (r.skip === dk) r.skip = '';
    if (!on) {
      r.skips.push(dk); const k = r.id + ':' + dk, L = Object.keys(sig()[k] || {});
      if (L.length) { delete S[k]; keepS(); L.filter(u => deps.allowed(u)).forEach((u, i) => wait(() => { Promise.resolve(tg('sendMessage', { chat_id: Number(u), text: r.name + '\n' + Number(dk.slice(8)) + '-' + OY[Number(dk.slice(5, 7)) - 1] + ' kuni turnir bo‘lmaydi. Tanga olinmagan.' })).catch(() => {}); }, i * 60)); }
    }
    return true;
  }
  return { view, sign, who, joinAll, remind, forget, notify, tour, share, skipDay };
}
module.exports = { upcoming, skipped, create };
