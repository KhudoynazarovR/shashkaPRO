'use strict';
// reccal.js — 📅 turnir kalendari (bosh sahifa, tcal.js): doimiy turnirlar andozasidan oldindagi sanalar.
// Turnirning o'zi boshlanishidan 1 soat oldin yaratiladi (lobby.js recTick), shu bois kalendar andozadan hisoblanadi.
const UZ = 5 * 3600e3, DAY = 86400e3;
function upcoming(list, now, days) {
  const out = [];
  for (const r of list || []) {
    if (!r || r.pause || !r.tpl || r.tpl.kind === 'olympic' || r.tpl.kind === 'ko') continue;
    for (let k = 0; k <= days; k++) {
      const d = new Date(now + UZ + k * DAY), dk = d.toISOString().slice(0, 10);
      if (!(r.days || []).includes(d.getUTCDay()) || r.skip === dk || (r.made && r.made[dk])) continue;
      const at = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), r.hh, r.mm) - UZ;
      if (at <= now) continue;
      out.push({ k: r.id + ':' + dk, n: r.name, at, tc: r.tpl.tc || '', g: r.tpl.kind || '', p: Number(r.tpl.prize) || 0 });
    }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, 200);
}
module.exports = { upcoming };
