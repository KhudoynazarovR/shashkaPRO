;(function () {
  // ⚠️ Ilgari bu yerda `if (window.spSettings) return;` turardi. `profile.js` ham shu nomni
  // ishlatadi, shuning uchun yuklanish tartibiga qarab menu.js butunlay ishga tushmay qolardi.
  if (window.spMenuReady) return; window.spMenuReady = 1;
  window.spNotify = function () {   // 🔔 bot xabarlari turlari
    var tw = window.Telegram && Telegram.WebApp, id = (tw && tw.initData) || "";
    var ov = document.createElement("div"); ov.style.cssText = "position:fixed;inset:0;z-index:100002;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center";
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    var bx = document.createElement("div"); bx.style.cssText = "width:100%;max-width:520px;background:#141040;color:#fff;border-radius:20px 20px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom));box-sizing:border-box;font-family:system-ui,sans-serif";
    ov.appendChild(bx); document.body.appendChild(ov);
    function draw(d) {
      if (!d || d.error) { bx.innerHTML = "<div style='padding:20px;text-align:center'>Faqat Telegram orqali kirganda ishlaydi</div>"; return; }
      var h = "<div style='display:flex;align-items:center;margin-bottom:6px'><b style='font-size:20px'>🔔 Bot xabarlari</b><span data-x style='margin-left:auto;font-size:24px;padding:4px 8px;cursor:pointer'>✕</span></div><div style='font-size:13px;opacity:.7;margin-bottom:8px'>To‘lov va xarid tasdiqlari har doim keladi.</div>";
      d.cats.forEach(function (c) { h += "<label style='display:flex;align-items:center;gap:12px;padding:13px 2px;border-bottom:1px solid #26305a;cursor:pointer'><span style='flex:1;font-size:15px'>" + c.n + "</span><input type='checkbox' data-k='" + c.k + "'" + (c.on ? " checked" : "") + " style='width:24px;height:24px'></label>"; });
      bx.innerHTML = h;
      bx.querySelector("[data-x]").onclick = function () { ov.remove(); };
      [].forEach.call(bx.querySelectorAll("[data-k]"), function (inp) {
        inp.onchange = function () { fetch("/api/notify", { method: "POST", headers: { "Content-Type": "application/json", "x-init-data": id }, body: JSON.stringify({ cat: inp.getAttribute("data-k"), on: inp.checked }) }).then(function (r) { return r.json(); }).then(draw); };
      });
    }
    bx.innerHTML = "<div style='padding:20px;opacity:.7;text-align:center'>Yuklanmoqda…</div>";
    fetch("/api/notify", { headers: { "x-init-data": id } }).then(function (r) { return r.json(); }).then(draw).catch(function () { draw(null); });
  };
  // 🛠 Ilova sozlamalari (til, ovoz, mavzu, AI). Profil sozlamasi — boshqa oyna (profile.js).
  // Nomlar ajratildi: ikkalasi `spSettings` deb atalganda biri ikkinchisini bosib ketardi.
  // 💬 yordam yozishmasi — supchat.js kerak bo'lganda yuklanadi
  window.spLoadSup = function (cb) { if (window.spSupport) return cb(); var s = document.createElement('script'); s.src = '/supchat.js?v=' + (window.__spD || '1'); s.onload = cb; s.onerror = function () { alert('Server bilan aloqa yo‘q'); }; document.head.appendChild(s); };
  window.spQuickAdGroups = function () {
    var old=document.getElementById('spQuickAdGroupsOv');if(old)old.remove();
    var ov=document.createElement('div');ov.id='spQuickAdGroupsOv';
    ov.style.cssText='position:fixed;inset:0;z-index:2147482600;background:#0008;display:flex;align-items:flex-end;justify-content:center';
    var box=document.createElement('div');box.style.cssText='width:100%;max-width:520px;max-height:86vh;overflow:auto;background:#141040;color:#fff;border-radius:20px 20px 0 0;padding:16px;box-sizing:border-box;font-family:system-ui,sans-serif;padding-bottom:calc(16px + env(safe-area-inset-bottom))';
    box.innerHTML='<div style="display:flex;align-items:center;gap:10px"><button data-back style="border:0;background:transparent;color:inherit;font-size:24px">‹</button><b style="flex:1;font-size:17px">Telegram guruhlari</b><button data-close style="border:0;background:transparent;color:inherit;font-size:22px">✕</button></div><p style="font-size:13px;opacity:.75">Har guruhda belgilangan o‘yinlarning raqib qidirish e’loni va natijasi yuboriladi.</p><div data-list>Yuklanmoqda…</div><p data-status style="font-size:13px;min-height:18px" role="status"></p><button data-save disabled style="width:100%;border:0;border-radius:10px;background:#26874e;color:#fff;padding:12px;font-size:15px;font-weight:700">Saqlash</button>';
    ov.appendChild(box);document.body.appendChild(ov);
    function q(s){return box.querySelector(s);}
    q('[data-close]').onclick=function(){ov.remove();};q('[data-back]').onclick=function(){ov.remove();window.spAppSettings();};ov.onclick=function(e){if(e.target===ov)ov.remove();};
    var tg=window.Telegram&&window.Telegram.WebApp,headers={'x-init-data':(tg&&tg.initData)||'','Content-Type':'application/json'},list=q('[data-list]'),status=q('[data-status]'),save=q('[data-save]');
    function api(method,body){return fetch('/api/quick-ad-groups',{method:method,headers:headers,body:body?JSON.stringify(body):undefined}).then(function(r){return r.json().then(function(j){if(!r.ok||j.error)throw Error(j.error||'Server xatosi');return j;});});}
    var GM=[['sh','Shashka','#26874e'],['intl','100 katakli','#6c5bbd'],['mm','Xotira','#2d5fd6'],['ug','Ugolki','#c0302f'],['gomoku','Gomoku','#11806f'],['go','Go','#c4730e']],rows=[];
    function chip(on,g){return 'border:1px solid '+(on?'transparent':'#3a3480')+';background:'+(on?g[2]:'#1d1858')+';color:#fff;opacity:'+(on?1:.6)+';border-radius:999px;padding:6px 11px;font-size:13px';}
    function paint(){
      rows.forEach(function(r){GM.forEach(function(g){var b=r.btn[g[0]],on=!!r.on[g[0]];b.style.cssText=chip(on,g);b.textContent=(on?'✓ ':'')+g[1];b.setAttribute('aria-pressed',on?'true':'false');});});
      allBox.textContent='';GM.forEach(function(g){var n=rows.filter(function(r){return r.on[g[0]];}).length,full=rows.length&&n===rows.length,b=document.createElement('button');b.type='button';b.style.cssText=chip(full,g);b.textContent=g[1]+' '+n+'/'+rows.length;b.onclick=function(){rows.forEach(function(r){r.on[g[0]]=!full;});paint();};allBox.appendChild(b);});
      status.textContent=GM.map(function(g){return g[1]+': '+rows.filter(function(r){return r.on[g[0]];}).length;}).join(' · ');
    }
    var allWrap=document.createElement('div');allWrap.innerHTML='<div style="font-size:12px;opacity:.7;margin:8px 0 6px">Hammasiga birdan:</div>';var allBox=document.createElement('div');allBox.style.cssText='display:flex;flex-wrap:wrap;gap:6px';allWrap.appendChild(allBox);
    api('GET').then(function(d){
      list.textContent='';(d.items||[]).forEach(function(g){
        var row=document.createElement('div');row.style.cssText='border-bottom:1px solid #ffffff1a;padding:12px 2px';
        var name=document.createElement('div');name.textContent=g.name;name.style.cssText='font-size:14px;overflow-wrap:anywhere;margin-bottom:8px';
        var chips=document.createElement('div');chips.style.cssText='display:flex;flex-wrap:wrap;gap:6px';
        var r={id:g.id,on:{sh:!!g.on},btn:{}};GM.slice(1).forEach(function(x){r.on[x[0]]=!!(g.mini&&g.mini[x[0]]);});
        GM.forEach(function(x){var b=document.createElement('button');b.type='button';b.onclick=function(){r.on[x[0]]=!r.on[x[0]];paint();};r.btn[x[0]]=b;chips.appendChild(b);});
        row.append(name,chips);list.appendChild(row);rows.push(r);
      });
      if(!rows.length)list.textContent='Bot admin bo‘lgan guruhlar topilmadi.';
      else list.parentNode.insertBefore(allWrap,list);
      paint();save.disabled=false;
    }).catch(function(e){list.textContent=e.message;});
    save.onclick=function(){save.disabled=true;var pick=function(k){return rows.filter(function(r){return r.on[k];}).map(function(r){return r.id;});},mini={};GM.slice(1).forEach(function(x){mini[x[0]]=pick(x[0]);});api('POST',{ids:pick('sh'),mini:mini}).then(function(){status.textContent='✓ Saqlandi';}).catch(function(e){status.textContent=e.message;}).finally(function(){save.disabled=false;});};
  };
  window.spTelegramInlineGames = function () {
    var old=document.getElementById('spTelegramInlineGamesOv');if(old)old.remove();
    var ov=document.createElement('div');ov.id='spTelegramInlineGamesOv';
    ov.style.cssText='position:fixed;inset:0;z-index:2147482600;background:#0008;display:flex;align-items:flex-end;justify-content:center';
    var box=document.createElement('div');box.style.cssText='width:100%;max-width:520px;max-height:88vh;overflow:auto;background:#141040;color:#fff;border-radius:20px 20px 0 0;padding:16px;box-sizing:border-box;font-family:system-ui,sans-serif;padding-bottom:calc(16px + env(safe-area-inset-bottom))';
    box.innerHTML='<div style="display:flex;align-items:center;gap:10px"><button data-back aria-label="Orqaga" style="border:0;background:transparent;color:inherit;font-size:24px">‹</button><div style="flex:1"><b style="font-size:20px">Telegram o‘yinlari</b><div style="font-size:13px;opacity:.7">@DraughtsPRObot</div></div><small data-count style="color:#8ee6ad"></small><button data-close aria-label="Yopish" style="border:0;background:transparent;color:inherit;font-size:22px">✕</button></div><p style="font-size:12px;opacity:.7">Faqat Telegram orqali yuboriladigan o‘yinlar. Boshlangan o‘yinlar davom etadi.</p><div data-list>Yuklanmoqda…</div><p data-status role="status" style="min-height:18px;font-size:13px"></p><div style="display:flex;gap:8px"><button data-all="off" disabled style="flex:1;border:1px solid #ffffff40;border-radius:12px;background:transparent;color:#fff;padding:12px;font-weight:600">Hammasini bloklash</button><button data-all="on" disabled style="flex:1;border:0;border-radius:12px;background:#238452;color:#fff;padding:12px;font-weight:600">Hammasini ochish</button></div>';
    ov.appendChild(box);document.body.appendChild(ov);
    function q(s){return box.querySelector(s);}
    q('[data-close]').onclick=function(){ov.remove();};q('[data-back]').onclick=function(){ov.remove();window.spAppSettings();};ov.onclick=function(e){if(e.target===ov)ov.remove();};
    var tg=window.Telegram&&window.Telegram.WebApp,headers={'x-init-data':(tg&&tg.initData)||'','Content-Type':'application/json'},list=q('[data-list]'),status=q('[data-status]'),items=[],busy=false;
    function api(method,body){return fetch('/api/telegram-inline-games',{method:method,headers:headers,body:body?JSON.stringify(body):undefined}).then(function(r){return r.json().then(function(j){if(!r.ok||j.error)throw Error(j.error||'Server xatosi');return j;});});}
    function draw(){list.textContent='';q('[data-count]').textContent=items.filter(function(x){return x.on;}).length+'/'+items.length+' faol';
      items.forEach(function(g){var row=document.createElement('div');row.style.cssText='display:flex;align-items:center;gap:12px;padding:13px 0;border-bottom:1px solid #ffffff18';
        var icon=document.createElement('span');icon.textContent=g.icon;icon.style.cssText='width:40px;height:40px;border-radius:12px;background:#ffffff12;display:grid;place-items:center;font-size:21px';
        var label=document.createElement('div');label.style.flex='1';var name=document.createElement('b');name.textContent=g.name;name.style.fontSize='15px';var sub=document.createElement('div');sub.textContent=g.on?'Ochiq':'Bloklangan';sub.style.cssText='font-size:12px;margin-top:3px;color:'+(g.on?'#8ee6ad':'#ff9d9d');label.append(name,sub);
        var sw=document.createElement('button');sw.type='button';sw.setAttribute('role','switch');sw.setAttribute('aria-label',g.name);sw.setAttribute('aria-checked',String(g.on));sw.disabled=busy;sw.style.cssText='width:46px;height:28px;border:0;border-radius:20px;padding:3px;display:flex;align-items:center;justify-content:'+(g.on?'flex-end':'flex-start')+';background:'+(g.on?'#24a16e':'#777')+';cursor:pointer';var dot=document.createElement('span');dot.style.cssText='width:22px;height:22px;border-radius:50%;background:#fff';sw.appendChild(dot);sw.onclick=function(){change(g.key,!g.on);};row.append(icon,label,sw);list.appendChild(row);
      });q('[data-all="off"]').disabled=busy||!items.length;q('[data-all="on"]').disabled=busy||!items.length;
    }
    function change(key,on){if(busy)return;if(key==='all'&&!on&&!confirm('Barcha Telegram o‘yinlari bloklansinmi?'))return;busy=true;draw();status.textContent='Saqlanmoqda…';api('POST',{key:key,on:on}).then(function(d){items=d.items;status.textContent='✓ Saqlandi';}).catch(function(e){status.textContent=e.message;return api('GET').then(function(d){items=d.items;}).catch(function(){});}).finally(function(){busy=false;draw();});}
    q('[data-all="off"]').onclick=function(){change('all',false);};q('[data-all="on"]').onclick=function(){change('all',true);};
    api('GET').then(function(d){items=d.items;draw();}).catch(function(e){list.textContent=e.message;});
  };

  window.spDailyQuizAdmin=function(){
    var old=document.getElementById('spDailyQuizOv');if(old)old.remove();
    var ov=document.createElement('div');ov.id='spDailyQuizOv';ov.style.cssText='position:fixed;inset:0;z-index:2147482600;background:#0008;display:flex;align-items:flex-end;justify-content:center';
    var b=document.createElement('div');b.style.cssText='width:100%;max-width:520px;max-height:90vh;overflow:auto;background:#141040;color:#fff;border-radius:20px 20px 0 0;padding:16px;box-sizing:border-box;font:14px system-ui,sans-serif;padding-bottom:calc(16px + env(safe-area-inset-bottom))';
    var inputStyle='background:#0f1330;color:#fff;border:1px solid #43406c;border-radius:8px;padding:8px;box-sizing:border-box;max-width:100%';
    b.innerHTML='<div style="display:flex;align-items:center;gap:12px"><button data-back style="border:0;background:none;color:inherit;font-size:24px">‹</button><b style="flex:1;font-size:18px">Kunlik viktorina</b><button data-close style="border:0;background:none;color:inherit;font-size:22px">✕</button></div><fieldset disabled style="border:0;padding:0;margin:10px 0"><label><input type="checkbox" data-enabled> Viktorina faol</label><hr style="opacity:.2"><b>Guruhlarni tanlash</b><div data-list style="max-height:210px;overflow:auto;margin:8px 0">Yuklanmoqda…</div><hr style="opacity:.2"><b>Yuborish vaqti (Toshkent)</b><div data-times></div><small style="opacity:.7">Boshlangan kun jadvali saqlanadi; yangi vaqt keyingi jadvalga qo‘llanadi.</small><hr style="opacity:.2"><b>Masalalarni tanlash</b><div data-puzzles></div><small style="opacity:.7">Tanlangan masala bir marta yuboriladi, keyin avtomatik.</small><hr style="opacity:.2"><label style="display:block;padding:7px 0"><input type="checkbox" data-reveal> Masala ostida to‘g‘ri javob</label><label style="display:block;padding:7px 0"><input type="checkbox" data-results> Kunlik natija (kim qancha yechgan)</label><p data-status role="status" style="min-height:18px"></p><button data-save style="width:100%;border:0;border-radius:10px;background:#7955d5;color:#fff;padding:12px;font-weight:700">Saqlash</button></fieldset>';
    ov.append(b);document.body.append(ov);function q(s){return b.querySelector(s);}
    q('[data-close]').onclick=function(){ov.remove();};q('[data-back]').onclick=function(){ov.remove();window.spAppSettings();};ov.onclick=function(ev){if(ev.target===ov)ov.remove();};
    var tg=window.Telegram&&window.Telegram.WebApp,headers={'x-init-data':tg&&tg.initData||'','Content-Type':'application/json'},status=q('[data-status]'),list=q('[data-list]'),manual=['',''],times=[];
    function api(method,body,query){return fetch('/api/daily-quiz-admin'+(query?'?q='+encodeURIComponent(query):''),{method:method,headers:headers,body:body?JSON.stringify(body):undefined}).then(function(r){return r.json().then(function(j){if(!r.ok||j.error)throw Error(j.error||'Server xatosi');return j;});});}
    ['1-masala','2-masala','Kunlik natija'].forEach(function(name){var row=document.createElement('label');row.style.cssText='display:flex;align-items:center;justify-content:space-between;padding:6px 0';row.textContent=name;var inp=document.createElement('input');inp.type='time';inp.style.cssText=inputStyle;row.append(inp);q('[data-times]').append(row);times.push(inp);});
    var chosen=[];
    [0,1].forEach(function(i){
      var row=document.createElement('div');row.style.cssText='margin:8px 0';
      var label=document.createElement('div');chosen[i]=label;label.style.cssText='font-size:13px;padding:4px 0';
      var search=document.createElement('input');search.placeholder='Masala nomi yoki raqami';search.style.cssText=inputStyle+';width:100%';
      var results=document.createElement('div');results.style.cssText='max-height:130px;overflow:auto';
      var auto=document.createElement('button');auto.type='button';auto.textContent='Avtomatik';auto.style.cssText=inputStyle+';margin:5px 0';
      function show(){label.textContent=(i+1)+'-masala: '+(manual[i]||'Avtomatik');}
      auto.onclick=function(){manual[i]='';show();results.textContent='';};
      var timer,seq=0;search.oninput=function(){clearTimeout(timer);var n=++seq,v=search.value.trim();results.textContent='';if(!v)return;timer=setTimeout(function(){api('GET',null,v).then(function(d){if(n!==seq)return;results.textContent='';d.items.forEach(function(p){var btn=document.createElement('button');btn.type='button';btn.style.cssText=inputStyle+';display:block;width:100%;margin:3px 0;text-align:left';btn.textContent=p.name;btn.onclick=function(){manual[i]=p.id;label.textContent=(i+1)+'-masala: '+p.name;results.textContent='';search.value='';};results.append(btn);});if(!d.items.length)results.textContent='Mos masala topilmadi';}).catch(function(e){if(n===seq)results.textContent=e.message;});},400);};
      row.append(label,search,results,auto);q('[data-puzzles]').append(row);
    });
    api('GET').then(function(d){var c=d.config;list.textContent='';d.items.forEach(function(g){var row=document.createElement('label');row.style.cssText='display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid #ffffff1a';var inp=document.createElement('input');inp.type='checkbox';inp.value=g.id;inp.checked=g.on;var name=document.createElement('span');name.textContent=g.name;row.append(inp,name);list.append(row);});if(!d.items.length)list.textContent='Guruhlar topilmadi';q('[data-enabled]').checked=c.enabled;q('[data-reveal]').checked=c.reveal;q('[data-results]').checked=c.results;times.forEach(function(x,i){x.value=c.times[i];});manual=c.manual.slice();chosen.forEach(function(x,i){x.textContent=(i+1)+'-masala: '+(manual[i]||'Avtomatik');});q('fieldset').disabled=false;}).catch(function(e){list.textContent=e.message;});
    q('[data-save]').onclick=function(){var save=q('[data-save]');save.disabled=true;api('POST',{enabled:q('[data-enabled]').checked,reveal:q('[data-reveal]').checked,results:q('[data-results]').checked,ids:Array.from(list.querySelectorAll('input:checked'),function(x){return x.value;}),times:times.map(function(x){return x.value;}),manual:manual}).then(function(){status.textContent='Saqlandi';}).catch(function(e){status.textContent=e.message;}).finally(function(){save.disabled=false;});};
  };

  window.spAppSettings = function () {
    var old = document.getElementById("spSetSheet"); if (old) old.remove();
    var ov = document.createElement("div"); ov.id = "spSetSheet";
    ov.style.cssText = "position:fixed;inset:0;z-index:2147482500;background:rgba(0,0,0,.55);display:flex;align-items:flex-end";
    var R = [
      ["🌐", "Til · Язык · Language", (window.spLangName ? window.spLangName() : "O‘zbekcha"), function () { if (window.spLangPicker) window.spLangPicker(); }],
      ["🔊", "Ovoz", "Ovoz balandligi, yurish va olish ovozlari", function () { if (window.SPSound && SPSound.openSettings) SPSound.openSettings(); }],
      ["🎤", "Ovozli boshqaruv", (function () { var off = false; try { off = localStorage.getItem("spMicOff") !== "0"; } catch (e) {} return !(window.spVoice && window.spVoice.supported()) ? "Bu brauzerda ishlamaydi (Chrome yoki ilovada ishlaydi)" : off ? "O‘chirilgan — yoqish uchun bosing" : "Yoqilgan — o‘chirish uchun bosing"; })(), function () { try { localStorage.setItem("spMicOff", localStorage.getItem("spMicOff") === "0" ? "1" : "0"); } catch (e) {} }],
      ["🎨", "Mavzu", "Fonlar, doskalar, toshlar va o‘z rasmingiz", function () { if (window.spThemePicker) window.spThemePicker(); else if (window.spBgPicker) window.spBgPicker(); }],
      ["🔔", "Bot xabarlari", "Qaysi xabarlar kelishini tanlang", function () { window.spNotify(); }],
      ["🤖", "AI o‘yin sozlamalari", "Doska, vaqt va AI bilan o‘yin sozlamalari", function () { if (window.aiShow) window.aiShow("set"); }]
    ];
    if (window.__isAdmin || (window.hzIsAdmin && window.hzIsAdmin())) R.push(['💬','Yordam xabarlari','Admin: foydalanuvchilar yozishmalari',function(){window.spLoadSup(function(){window.spSupportAdmin();});}]);
    if (window.__isAdmin || (window.hzIsAdmin && window.hzIsAdmin())) R.push(['👥','Telegram guruhlari','Admin: raqib qidirish va o‘yin e’lonlari',window.spQuickAdGroups]);
    if (window.__isAdmin || (window.hzIsAdmin && window.hzIsAdmin())) R.push(['🎮','Telegram o‘yinlari','Admin: o‘yinlarni ochish yoki bloklash',window.spTelegramInlineGames]);
    if (window.__isAdmin || (window.hzIsAdmin && window.hzIsAdmin())) R.push(['🧩','Kunlik viktorina','Admin: guruhlar, masalalar va natija',window.spDailyQuizAdmin]);
    // 🎨 Admin: hamma uchun standart fon
    if (window.hzIsAdmin && window.hzIsAdmin()) R.push(["🎨", "Platforma foni", "Admin: hamma uchun standart mavzu", function () { if (window.spPlatformThemePicker) window.spPlatformThemePicker(); }]);
    if (window.hzIsAdmin && window.hzIsAdmin()) R.push(["🛠", "Bosh sahifani tahrirlash", "Admin: tugmalar tartibi va ko‘rinishi", function () { var b = document.querySelector('#nvBar button[data-k="pl"]'); if (b) b.click(); setTimeout(function () { if (window.hzEdit) window.hzEdit(); }, 300); }]);
    if (window.SP_WEB && window.spOpenLogin && (window.SP_GUEST || !(window.Telegram && Telegram.WebApp && Telegram.WebApp.initData))) {
      R.push(["🔐", "Hisobga kirish", "Google yoki Telegram orqali", window.spOpenLogin]);
    } else if (window.SP_WEB && window.spLogout) {
      if (window.spLinkTelegram && window.spIsWebAccount && window.spIsWebAccount()) R.push(["✈️", "Telegram hisobimni ulash", "Tangalar, reyting va natijalar bitta hisobda", window.spLinkTelegram]);
      R.push(["🚪", "Hisobdan chiqish", "Bu qurilmada hisobdan chiqish", function () { if (confirm("Hisobdan chiqasizmi?")) window.spLogout(); }]);
    }
    var h = '<div style="width:100%;background:#141040;color:#fff;border-radius:20px 20px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom));box-sizing:border-box;font-family:system-ui,sans-serif">' +
      '<div style="display:flex;align-items:center;margin-bottom:10px"><b style="font-size:20px">⚙️ Sozlamalar</b><span id="spSetX" style="margin-left:auto;font-size:24px;padding:4px 8px">✕</span></div>';
    R.forEach(function (r, i) {
      h += '<div data-i="' + i + '" style="display:flex;align-items:center;gap:14px;padding:14px 4px;border-bottom:1px solid #26305a;cursor:pointer">' +
        '<span style="font-size:26px;width:34px;text-align:center">' + r[0] + '</span>' +
        '<span style="flex:1"><b style="display:block;font-size:17px">' + r[1] + '</b><small style="opacity:.65;font-size:13px">' + r[2] + '</small></span>' +
        '<span style="font-size:22px;opacity:.6">›</span></div>';
    });
    ov.innerHTML = h + '</div>';
    document.body.appendChild(ov);
    ov.onclick = function (e) { if (e.target === ov || e.target.id === "spSetX") ov.remove(); };
    Array.prototype.forEach.call(ov.querySelectorAll("[data-i]"), function (el) {
      el.onclick = function () { ov.remove(); R[+el.getAttribute("data-i")][3](); };
    });
  };
})();
(function () {
  "use strict";
  var tg = window.Telegram && window.Telegram.WebApp, initData = (tg && tg.initData) || "";
  var panel = null, bal = null, canDaily = false, open = null;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function isLite() { try { return localStorage.getItem("mnLite") === "1"; } catch (e) { return false; } }
  function lite(on) {
    var el = document.getElementById("mnLiteCss");
    if (on && !el) { el = document.createElement("style"); el.id = "mnLiteCss"; el.textContent = "*{animation:none!important;transition:none!important;box-shadow:none!important;text-shadow:none!important}"; document.head.appendChild(el); }
    else if (!on && el) el.remove();
  }
  lite(isLite());
  function css() {
    if (document.getElementById("mnStyle")) return;
    var st = document.createElement("style"); st.id = "mnStyle";
    st.textContent = "#mnPanel{position:fixed;left:0;right:0;top:0;bottom:64px;z-index:9000;background:#0b0e1a;color:#fff;overflow-y:auto;-webkit-overflow-scrolling:touch}" +
      ".mnh{display:flex;align-items:center;gap:12px;padding:18px 14px;background:linear-gradient(135deg,#2b2a78,#5a1f9a);border-radius:0 0 28px 28px}" +
      ".mnav{width:56px;height:56px;border-radius:50%;background:#2a1fc9;display:flex;align-items:center;justify-content:center;font-size:26px;overflow:hidden;flex:none;border:2px solid #fff}.mnav img{width:100%;height:100%;object-fit:cover}" +
      ".mnu{flex:1;min-width:0}.mnu b{display:block;font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      ".mnb{display:inline-block;margin-top:4px;padding:4px 10px;border-radius:12px;background:rgba(255,255,255,.15)}" +
      ".mnd{border:0;border-radius:14px;padding:10px 12px;background:#f5b82e;color:#222;font-weight:700}.mnd:disabled{opacity:.55}" +
      ".mnm{margin:8px 16px 0;font-size:13px;opacity:.8;min-height:16px}" +
      ".mns{margin:14px 16px 8px;font-size:12px;letter-spacing:1px;color:#8a8db8;font-weight:700}" +
      ".mnl{margin:0 14px;border-radius:18px;background:#161a3a;border:1px solid rgba(255,255,255,.08);overflow:hidden}" +
      ".mnr{display:flex;align-items:center;gap:12px;padding:12px;border-top:1px solid rgba(255,255,255,.07)}.mnl>.mnr:first-child{border-top:0}" +
      ".mni{width:46px;height:46px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:22px;flex:none}" +
      ".mnt{flex:1;min-width:0}.mnt b{display:block}.mnt small{opacity:.65}.mng{opacity:.6;font-size:20px}" +
      ".mnsw{width:46px;height:26px;border-radius:13px;background:#3a3f6e;position:relative;display:inline-block}.mnsw i{position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff}.mnsw.on{background:#6b5cf0}.mnsw.on i{left:23px}" +
      ".mnx{padding:12px 14px;background:#10142e;border-top:1px solid rgba(255,255,255,.07);font-size:14px;line-height:1.5}" +
      ".mnx textarea{width:100%;box-sizing:border-box;min-height:90px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:#161a3a;color:#fff;padding:10px}" +
      ".mnx button{margin-top:8px;border:0;border-radius:12px;padding:10px 16px;background:#6b5cf0;color:#fff}.mnp{height:24px}";
    st.textContent += ".mqU{display:flex;align-items:center;gap:10px;min-width:0}.mqA{width:46px;height:46px;border-radius:50%;overflow:hidden;flex:none;background:#2a2f63;display:flex;align-items:center;justify-content:center;font-size:24px;box-shadow:0 0 0 2px #f5b82e}.mqA img{width:100%;height:100%;object-fit:cover}" +
      ".mqU b{display:block;font-size:17px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:46vw}.mqU .mqC{font-size:14px;color:#f5d36a;font-weight:700}" +
      ".mqG{margin-left:8px;border:0;border-radius:10px;padding:3px 8px;background:#f5b82e;color:#222;font-weight:800;font-size:12px}" +
      ".mqH{font-size:24px;font-weight:900;color:#fff}.mqR{display:flex;gap:8px}.mqI{border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:9px 12px;background:rgba(255,255,255,.07);color:#fff;font-weight:700;font-size:14px}" +
      ".mqLs{margin:0 14px;border-radius:18px;overflow:hidden;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)}.mqLs .mnr{border-bottom:1px solid rgba(255,255,255,.06)}" +
      ".mqV{text-align:center;opacity:.45;font-size:12px;margin:22px 0 6px}#bpBtn{display:none!important}";
    st.textContent += "#mnPanel{background:radial-gradient(circle at 50% 0,#1a1450 0,#0b0e1a 55%)}.mqT{display:flex;align-items:center;justify-content:space-between;padding:14px 14px 6px}.mqL b{font-size:26px;font-weight:900;color:#fff}.mqL b i{font-style:normal;color:#f5b82e}.mqL small{display:block;font-size:12px;color:#a9b0ff}.mqR{display:flex;align-items:center;gap:8px}.mqC{padding:6px 12px;border-radius:14px;background:rgba(255,255,255,.1);border:1px solid #3d5bd9;font-weight:700}.mqP{margin:8px 14px;border-radius:22px;padding:14px;background:linear-gradient(135deg,#2b2a78,#4a1f8a 60%,#2a1050);border:1px solid #7a5cf0;box-shadow:0 0 18px rgba(122,92,240,.45)}.mqPh{display:flex;align-items:center;gap:12px}.mqav{width:64px;height:64px;border-radius:50%;border:3px solid #f5b82e;box-shadow:0 0 14px rgba(245,184,46,.6);background:#2a1fc9;display:flex;align-items:center;justify-content:center;font-size:28px;overflow:hidden;flex:none}.mqav img{width:100%;height:100%;object-fit:cover}.mqN{flex:1;min-width:0}.mqN b{display:block;font-size:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mqN small{opacity:.7}.mqG{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}.mqG.two{grid-template-columns:repeat(2,1fr);margin-top:8px}.mqG div{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:8px 4px;text-align:center}.mqG b{display:block;font-size:18px}.mqG small{font-size:11px;opacity:.7}.mqS{display:flex;align-items:center;gap:8px;margin:16px 16px 8px;font-size:17px;font-weight:800;letter-spacing:.5px}.mqS span{font-size:20px}.mqGr{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 14px}.mqK{position:relative;border-radius:16px;padding:10px 8px;min-height:96px;box-sizing:border-box;cursor:pointer;overflow:hidden}.mqK .ic{width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:20px;margin-bottom:6px}.mqK b{display:block;font-size:13px;line-height:1.2}.mqK small{display:block;font-size:10px;opacity:.7;margin-top:2px;line-height:1.2}.mqK em{position:absolute;right:8px;top:10px;font-style:normal;opacity:.6}.mqX{margin:8px 14px 0;border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,.1)}.mqB{margin:16px 14px 0;display:flex;align-items:center;gap:12px;padding:12px;border-radius:18px;background:linear-gradient(135deg,#3a1d12,#1a1440);border:1px solid #f5873b;box-shadow:0 0 14px rgba(245,135,59,.4)}.mqB>span{font-size:30px}.mqB b{display:block;font-size:14px}.mqB small{opacity:.75;font-size:11px}"; document.head.appendChild(st);
  }
  var SEC = [
    ["O‘YNASH", [
      ["📮", "Yozishma o‘yinlari", "Har yurishga 1 kun — bot navbatingizni aytadi", "@corr", "#7c3aed,#0ea5e9"],
      ["🎓", "Endshpil maktabi", "Bazada tekshirilgan mashqlar — King Kongga qarshi", "@eg", "#0f766e,#22c55e"],
      ["📖", "Debyutlar", "Mashhur ochilishlar va yod olish", "@deb", "#0ea5e9,#6366f1"],
      ], "🎮"],
    ["TOMOSHA VA TAHLIL", [
      ["📺", "Jonli efir", "Hozirgi o‘yinlarni kuzating", "@live", "#ff4d6d,#ff8fa3"],
      ["📁", "Arxiv", "O‘tgan o‘yinlar tarixi", "@arch", "#2fd27f,#1ea36a"],
      ["🔬", "Tahlil taxtasi", "Dragon dvigateli bilan pozitsiya tahlili", "@board", "#3b82f6,#06b6d4"]], "📺"],
    ["DO‘KON VA SOVRINLAR", [
      ["👑", "Premium", "2× tanga, chegirmalar va boshqalar", "@prem", "#b8860b,#ffd54a"],
      ["🪙", "Tosh do‘koni", "Donalar va o‘z donangiz", "@shop", "#7b3ff2,#d62f8f"],
      ["👥", "Do‘stlarni taklif qilish", "Har do‘st uchun 300 🪙 gacha", "@ref", "#2fd27f,#f5b72b"],
      ["🗺", "Viloyatlar jangi", "Viloyatingiz uchun o‘ynang — oylik sovrin", "@reg", "#16a34a,#0ea5e9"]], "💎"]
  ];
  var LIST = [
    ["⚙️", "Sozlamalar", "Til, ovoz, mavzu, AI o‘yin va boshqalar", "@set", "#6b7bff,#8fa0ff"],
    ["💬", "Taklif va shikoyatlar", "Dasturchiga yozing, skrinshot yuboring — javob shu yerda keladi", "@fb", "#f5873b,#f7c02d"]];
  function rowHtml(r) {
    var a = r[3], right = "›";
    if (a === "@lite") right = "<span class=\"mnsw" + (isLite() ? " on" : "") + "\"><i></i></span>";
    var h = "<div class=\"mnr\" onclick=\"mnA('" + a + "')\"><div class=\"mni\" style=\"background:linear-gradient(135deg," + r[4] + ")\">" + r[0] + "</div>" +
      "<div class=\"mnt\"><b>" + r[1] + "</b><small>" + r[2] + "</small></div><span class=\"mng\">" + right + "</span></div>";
    if (a === "@help" && open === "help") h += "<div class=\"mnx\">📱 <b>Pastki menyu:</b><br>👤 Profil: ma‘lumotlaringiz va balans<br>🎮 O‘yin: onlayn raqiblar va tezkor o‘yin<br>🏆 Turnir: turnirlar va klublar<br>📊 Reyting: eng kuchli o‘yinchilar<br>☰ Menyu: AI o‘yin, muharrir va sozlamalar</div>";
    if (a === "@fb" && open === "fb") h += "<div class=\"mnx\"><textarea id=\"mnFbT\" maxlength=\"1000\" placeholder=\"Taklif yoki shikoyatingizni yozing…\"></textarea><button id=\"mnFbB\" onclick=\"mnSend()\">Yuborish</button><div id=\"mnFbM\" class=\"mnm\" style=\"margin:8px 0 0\"></div></div>";
    return h;
  }
  var pst = null;
  function cardHtml(r) {
    var cs = r[4].split(","), c1 = cs[0], c2 = cs[1] || cs[0];
    return "<div class='mqK' data-a='" + r[3] + "' onclick='mnA(this.dataset.a)' style='background:linear-gradient(135deg," + c1 + "33," + c2 + "14);border:1px solid " + c1 + "99;box-shadow:0 0 12px " + c1 + "40'><em>›</em>" + (r[0] ? "<div class='ic' style='background:linear-gradient(135deg," + r[4] + ")'>" + r[0] + "</div>" : "") + "<b>" + r[1] + "</b><small>" + r[2] + "</small></div>";
  }
  function render() {
    if (!panel) return;
    var u = (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) || {};
    var name = ((u.first_name || "") + " " + (u.last_name || "")).trim() || "Mehmon";
    var av = u.id ? "<img src='/api/av/" + encodeURIComponent(u.id) + "?t=" + Date.now() + "' onerror=\"this.outerHTML='👤'\">" : "👤";
    function v(x) { return x == null ? "—" : x; }
    var P = pst || {};
    var lc = String(window.SP_LANG || "uz").toUpperCase();
    var tk = window.spThemeMode ? window.spThemeMode() : "dark";
    var ti = tk === "auto" ? "🌗" : tk === "light" ? "☀️" : "🌙";
    var h = "<div class='mqT'><div class='mqH'>☰ Menyu</div>" +
      "<div class='mqR'><button class='mqI' onclick='mnLang()'>🌐 " + lc + "</button><button class='mqI' onclick='mnTheme()' title='Tungi / kunduzgi / avto'>" + ti + "</button></div></div>";
    h += "<div class='mnm' id='mnMsg'></div>";
    SEC.forEach(function (s) { h += "<div class='mqS'><span>" + s[2] + "</span>" + s[0] + "</div><div class='mqGr'>" + s[1].map(cardHtml).join("") + "</div>"; });
    h += "<div class='mqS'><span>⚙️</span>ILOVA</div><div class='mqLs'>" + LIST.map(rowHtml).join("") + "</div>";
    if (window.__isAdmin && !window.__dgwF) { window.__dgwF = 1; fetch("/api/dgw", { headers: { "x-init-data": initData } }).then(function (r) { return r.json(); }).then(function (j) { if (j && !j.error) { window.__dgw = j; render(); } }).catch(function () {}); }
    if (window.__isAdmin) h += "<div class='mqS'><span>🛡</span>ADMIN</div><div class='mqGr'>" + cardHtml(["📊", "Statistika", "Faollik, iqtisod, Premium, tikish", "@stats", "#0ea5e9,#22c55e"]) + cardHtml(["", "Aksiya va reklama", "Tanga, aksiya va obunachilarga xabar", "@reklama", "#c92c7b,#6d4bd8"]) + cardHtml(["🦍", "King Kong xatolari", "O‘yinlardagi xatolarni topish va tuzatish", "@kkadm", "#b45309,#f59e0b"]) + cardHtml(["🐉", "Dragon ustaxonasi", "Tahlil, xotira va arena", "@dragonworkshop", "#172554,#b88636"]) + cardHtml(["🐉", "Dragon kuzatuvi", window.__dgw ? (window.__dgw.all ? "Hammaga yoqilgan" : "Hammadan o‘chirilgan") + (window.__dgw.list && window.__dgw.list.length ? " · " + window.__dgw.list.length + " ta istisno" : "") : "Tomoshabin tahlili kimga ochiq", "@dgw", "#16a34a,#0d9488"]) + cardHtml(["✨", "Jonli effektlar", window.hxFx === false ? "O‘chirilgan — bosib yoqing" : "Yoqilgan — bosib o‘chiring", "@fx", "#7c3aed,#ec4899"]) + cardHtml(["🏅", "Reyting lentasi", window.hxTick === false ? "O‘chirilgan — bosib yoqing" : "Yoqilgan — bosib o‘chiring", "@tick", "#f59e0b,#2563eb"]) + (document.getElementById("bpBtn") ? cardHtml(["🤖", "Bot kuchi", "Botlar kuchini 1–100% belgilash", "@bpow", "#8e6ff0,#c58bf2"]) : "") + "</div>";
    h += "<div class='mqV'>ShashkaPRO · v" + (window.SP_VER || "10.1") + "</div>";
    panel.innerHTML = h + "<div class='mnp'></div>";
  }
  function loadStats() {
    var u = (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) || {};
    if (!initData || !u.id) return;
    fetch("/api/user/" + encodeURIComponent(u.id), { headers: { "x-init-data": initData } })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d && !d.error) { pst = d; render(); } })
      .catch(function () {});
  }
  var _ld0 = load; load = function () { _ld0(); loadStats(); };
  function msgSet(t) { var m = document.getElementById("mnMsg"); if (m) m.textContent = t; }
  function load() {
    if (!initData) { msgSet("Balans va bonus uchun Telegram orqali kiring."); return; }
    fetch("/api/balance", { headers: { "x-init-data": initData } }).then(function (r) { return r.json(); }).then(function (d) {
      if (d && !d.error) { bal = d.diamonds; canDaily = !!d.canClaimDaily; render(); }
    }).catch(function () {});
  }
  function daily() {
    if (!initData) { msgSet("Bonus uchun Telegram orqali kiring."); return; }
    fetch("/api/daily", { method: "POST", headers: { "x-init-data": initData } }).then(function (r) { return r.json(); }).then(function (d) {
      load(); setTimeout(function () { msgSet(d && d.ok ? "+" + d.amount + " 🪙 olindi" : "Bugun olingan"); }, 400);
    }).catch(function () { msgSet("Server bilan aloqa yo‘q"); });
  }
  function close() { if (panel) panel.style.display = "none"; }
  window.refGo = window.refGo || function () { if (window.refOpen) return window.refOpen(); var s = document.createElement("script"); s.src = "/refpanel.js?v=" + Date.now(); s.onload = function () { window.refOpen(); }; document.head.appendChild(s); };
  window.rcIsPremium = window.rcIsPremium || function () { return window.__prem !== false; };   // noma'lum bo'lsa — cheklamaymiz
  window.premGo = window.premGo || function () { if (window.premOpen) return window.premOpen(); var s = document.createElement("script"); s.src = "/prempanel.js?v=" + Date.now(); s.onload = function () { window.premOpen(); }; document.head.appendChild(s); };
  setTimeout(function () {   // 🎁 sovg'a Premium oynasi + startapp=prem (bot eslatmasidagi tugma)
    try {
      var _tw = window.Telegram && Telegram.WebApp, _id = _tw && _tw.initData; if (!_id) return;
      if ((_tw.initDataUnsafe || {}).start_param === "prem") window.premGo();
      var _cs = /^corr_(\w*)$/.exec((_tw.initDataUnsafe || {}).start_param || ""); if (_cs) window.corrGo(_cs[1] || undefined);
      fetch("/api/premium", { headers: { "x-init-data": _id } }).then(function (r) { return r.json(); }).then(function (d) {
        if (d && !d.error) { window.__prem = !!d.premium; try { window.dispatchEvent(new Event("spPrem")); } catch (e) {} }
        function askRegion() {   // 🗺 viloyat tanlanmagan bo'lsa — tanlash oynasi (Viloyatlar jangiga qo'shilish)
          try { if (Date.now() < +(localStorage.getItem("spRegLater") || 0)) return; } catch (e) {}
          fetch("/api/region", { headers: { "x-init-data": _id } }).then(function (r) { return r.json(); }).then(function (v) {
            if (!v || v.error || v.my) return;
            var go = function () { if (window.regOpen) window.regOpen(true); else { var s = document.createElement("script"); s.src = "/regionpanel.js?v=" + Date.now(); s.onload = function () { window.regOpen(true); }; document.head.appendChild(s); } };
            var tries = 0, wt = setInterval(function () {   // kunlik vazifalar va boshqa oynalar yopilgach ko'rsatamiz
              if (++tries > 240) return clearInterval(wt);
              if (document.getElementById("dqOv") || document.getElementById("spRv") || [].some.call(document.querySelectorAll("[id$='Ov'],#spUo,#spRv"), function (x) { return x.offsetParent !== null || getComputedStyle(x).position === "fixed" && getComputedStyle(x).display !== "none"; }) || (document.getElementById("rcMenuBtn") && document.getElementById("rcMenuBtn").offsetParent)) return;   // boshqa oyna ochiq — kutamiz   // o'yin paytida emas
              clearInterval(wt); go();
            }, 1000);
          }).catch(function () {});
        }
        if (!d || !d.trialShow) return askRegion();
        fetch("/api/premium/seen", { method: "POST", headers: { "x-init-data": _id, "Content-Type": "application/json" }, body: "{}" });
        var ov = document.createElement("div");
        ov.style.cssText = "position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.75);display:flex;align-items:center;justify-content:center;padding:16px";
        ov.innerHTML = "<div style='width:100%;max-width:360px;background:linear-gradient(160deg,#3a2a00,#0b0e1a 60%);border:1px solid #ffd54a;border-radius:24px;padding:22px 16px;color:#fff;text-align:center;font-family:inherit'>" +
          "<div style='font-size:56px'>🎁</div><b style='font-size:21px;color:#ffd54a'>7 kunlik Premium sovg‘a!</b>" +
          "<div style='font-size:14px;line-height:1.7;margin:12px 0 16px;text-align:left'>👑 Toj va oltin ism<br>🤖 Legend, Monster, Terminator, King Kong<br>🪙 G‘alabadan 2× tanga<br>🖼 Profil rasmi<br>🏆 Turnirga kirish −50%</div>" +
          "<div style='font-size:12px;opacity:.7;margin-bottom:14px'>" + new Date(d.until).toLocaleDateString("ru") + " gacha amal qiladi</div>" +
          "<button id='trOk' style='width:100%;border:0;border-radius:14px;padding:13px;font-size:16px;font-weight:700;color:#2a1600;background:linear-gradient(135deg,#ffd54a,#b8860b)'>Ajoyib! 🎉</button></div>";
        document.body.appendChild(ov);
        ov.querySelector("#trOk").onclick = function () { ov.remove(); setTimeout(askRegion, 400); };
      }).catch(function () {});
    } catch (e) {}
  }, 2500);
  window.corrGo = window.corrGo || function (id) { if (window.corrOpen) return window.corrOpen(id); var s = document.createElement("script"); s.src = "/corrpanel.js?v=" + Date.now(); s.onload = function () { window.corrOpen(id); }; document.head.appendChild(s); };
  // 🐉 Dragon kuzatuvi (tomoshabin tahlili) — admin: hammaga yoqish / hammadan o'chirish, alohida odamlar (istisnolar)
  window.spDgwOpen = function () {
    var ov = document.createElement("div"); ov.style.cssText = "position:fixed;inset:0;z-index:100002;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center";
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    var bx = document.createElement("div"); bx.style.cssText = "width:100%;max-width:520px;max-height:82vh;overflow:auto;background:#141040;color:#fff;border-radius:20px 20px 0 0;padding:16px 16px calc(18px + env(safe-area-inset-bottom,0px));box-sizing:border-box;font-family:system-ui,sans-serif";
    ov.appendChild(bx); document.body.appendChild(ov);
    function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
    function post(o) { return fetch("/api/dgw", { method: "POST", headers: { "Content-Type": "application/json", "x-init-data": initData }, body: JSON.stringify(o) }).then(function (r) { return r.json(); }); }
    function btn(k, lab, bg, on) { return "<button data-k='" + k + "' style='flex:1;border:0;border-radius:14px;padding:13px 6px;font:700 15px system-ui,sans-serif;color:#fff;background:" + bg + ";" + (on ? "box-shadow:0 0 0 3px #fff6" : "opacity:.75") + "'>" + lab + "</button>"; }
    function draw(d) {
      if (!d || d.error) { bx.innerHTML = "<div style='padding:20px;text-align:center'>" + esc((d && d.error) || "Server bilan aloqa yo‘q") + "</div>"; return; }
      window.__dgw = d; try { render(); } catch (e) {}
      var L = d.list || [];
      var h = "<div style='display:flex;align-items:center;margin-bottom:6px'><b style='font-size:20px'>🐉 Dragon kuzatuvi</b><span data-x style='margin-left:auto;font-size:22px;padding:4px 8px;cursor:pointer'>✕</span></div>" +
        "<div style='font-size:13px;opacity:.75;margin-bottom:12px'>O‘yinni tomosha qilayotganda Dragon kuchli yurishni strelkada ko‘rsatadi, «Tahlil» bilan o‘yinni hozirgi pozitsiyadan taxtada yurib ko‘rish mumkin. Adminlar uchun doim yoniq.</div>" +
        "<div style='font-size:14px;margin-bottom:8px'>Hozir: <b style='color:" + (d.all ? "#7ee08a" : "#ff8a8a") + "'>" + (d.all ? "hammaga yoqilgan" : "hammadan o‘chirilgan") + "</b></div>" +
        "<div style='display:flex;gap:8px;margin-bottom:14px'>" + btn("all", "✅ Hammaga yoqish", "#2e7d32", d.all) + btn("none", "⛔ Hammadan o‘chirish", "#a3263a", !d.all) + "</div>" +
        "<div style='font-size:13px;font-weight:700;opacity:.8;margin-bottom:6px'>" + (d.all ? "O‘chirilgan odamlar" : "Yoqilgan odamlar") + " · " + L.length + "</div>";
      h += L.length ? L.map(function (x) { return "<div style='display:flex;align-items:center;gap:10px;padding:9px 2px;border-bottom:1px solid #26305a'><span style='flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap'>" + esc(x.name) + " <small style='opacity:.5'>" + esc(x.id) + "</small></span><button data-u='" + esc(x.id) + "' style='border:0;border-radius:10px;padding:7px 10px;font-size:13px;color:#fff;background:#3a3f6b'>" + (d.all ? "Yoqish" : "O‘chirish") + "</button></div>"; }).join("")
        : "<div style='font-size:13px;opacity:.6;padding:6px 2px'>Hech kim yo‘q</div>";
      h += "<div style='border-top:1px solid #26305a;margin-top:14px;padding-top:14px'><b style='font-size:17px'>Baho ustuni</b><div style='font-size:13px;opacity:.75;margin:4px 0 10px'>Jonli o‘yinlarda doska yonida kim ustun turgani ko‘rinadi. Faqat tomoshabinlarga, o‘ynayotganlarga ko‘rinmaydi.</div><div style='font-size:14px;margin-bottom:8px'>Hozir: <b style='color:" + (d.bar ? "#7ee08a" : "#ff8a8a") + "'>" + (d.bar ? "hammaga yoqilgan" : "hammadan o‘chirilgan") + "</b></div><div style='display:flex;gap:8px'>" + btn("bar1", "Hammaga yoqish", "#2e7d32", d.bar) + btn("bar0", "Hammadan o‘chirish", "#a3263a", !d.bar) + "</div></div>";
      h += "<div style='font-size:12px;opacity:.6;margin-top:12px'>Bitta odamga: o‘yinchi kartasini oching (reyting yoki zaldan) → 🛡 Admin → 🐉 Dragon kuzatuvi.</div>";
      bx.innerHTML = h;
      bx.querySelector("[data-x]").onclick = function () { ov.remove(); };
      [].forEach.call(bx.querySelectorAll("[data-k]"), function (b) {
        b.onclick = function () {
          var k = b.getAttribute("data-k"); if (k.indexOf("bar") === 0) { if ((k === "bar1") === !!d.bar) return; b.disabled = true; post({ act: "bar", on: k === "bar1" }).then(draw).catch(function () { draw(null); }); return; }
          if ((k === "all") === !!d.all && !L.length) return;
          if (!confirm(k === "all" ? "Dragon kuzatuvi HAMMAGA yoqilsinmi?" : "Dragon kuzatuvi HAMMADAN o‘chirilsinmi? (adminlardan tashqari)")) return;
          b.disabled = true; post({ act: k }).then(draw).catch(function () { draw(null); });
        };
      });
      [].forEach.call(bx.querySelectorAll("[data-u]"), function (b) {
        b.onclick = function () { b.disabled = true; post({ act: "user", uid: b.getAttribute("data-u"), on: !!d.all }).then(draw).catch(function () { draw(null); }); };
      });
    }
    bx.innerHTML = "<div style='padding:20px;opacity:.7;text-align:center'>Yuklanmoqda…</div>";
    fetch("/api/dgw", { headers: { "x-init-data": initData } }).then(function (r) { return r.json(); }).then(draw).catch(function () { draw(null); });
  };
  window.mnA = function (a) {
    if (a === "@dgw") { window.spDgwOpen(); return; }
    if (a === "@tick") {   // 🏅 bosh sahifadagi suzib yuruvchi reyting lentasi — hamma foydalanuvchi uchun (admin)
      var tv = window.hxTick === false;
      fetch("/api/hxfx", { method: "POST", headers: { "Content-Type": "application/json", "x-init-data": initData }, body: JSON.stringify({ tick: tv }) })
        .then(function (r) { return r.json(); })
        .then(function (j) { if (j && j.ok) { if (window.hxTickSet) window.hxTickSet(j.tick); render(); msgSet(j.tick ? "🏅 Reyting lentasi yoqildi — hamma foydalanuvchilarda" : "Reyting lentasi o‘chirildi — hamma foydalanuvchilarda"); } else msgSet("Xato: " + ((j && j.error) || "")); })
        .catch(function () { msgSet("Tarmoq xatosi"); });
      return;
    }
    if (a === "@fx") {   // ✨ bosh sahifa harakatlari — hamma foydalanuvchi uchun (admin)
      var nv = window.hxFx === false;
      fetch("/api/hxfx", { method: "POST", headers: { "Content-Type": "application/json", "x-init-data": initData }, body: JSON.stringify({ fx: nv }) })
        .then(function (r) { return r.json(); })
        .then(function (j) { if (j && j.ok) { if (window.hxFxSet) window.hxFxSet(j.fx); render(); msgSet(j.fx ? "✨ Jonli effektlar yoqildi — hamma foydalanuvchilarda" : "Jonli effektlar o‘chirildi — hamma foydalanuvchilarda"); } else msgSet("Xato: " + ((j && j.error) || "")); })
        .catch(function () { msgSet("Tarmoq xatosi"); });
      return;
    }
    if (a === "@corr") { close(); window.corrGo(); return; }
    if (a === "@stake") { close(); if (window.lbTables) window.lbTables(); else if (window.lbStakeOpen) window.lbStakeOpen(); return; }
    if (a === "@prem") { close(); window.premGo(); return; }
    if (a === "@eg") { close(); if (window.egOpen) window.egOpen(); else { var _eg = document.createElement("script"); _eg.src = "/egpanel.js?v=" + Date.now(); _eg.onload = function () { window.egOpen(); }; document.head.appendChild(_eg); } return; }
    if (a === "@reg") { close(); if (window.regOpen) window.regOpen(); else { var _rg = document.createElement("script"); _rg.src = "/regionpanel.js?v=" + Date.now(); _rg.onload = function () { window.regOpen(); }; document.head.appendChild(_rg); } return; }
    if (a === "@ref") { close(); window.refGo(); return; }
    if (a === "@gomoku") { close(); var _o = document.createElement("div"); _o.style.cssText = "position:fixed;inset:0;z-index:99999;background:#161512"; _o.innerHTML = "<iframe src='/gomoku.html' style='position:absolute;inset:0;width:100%;height:100%;border:0'></iframe><button style='position:absolute;top:8px;right:8px;z-index:2;width:40px;height:40px;border:0;border-radius:50%;background:#000a;color:#fff;font-size:20px'>✕</button>"; _o.querySelector("button").onclick = function () { _o.remove(); }; document.body.appendChild(_o); return; } if (a === "@set") { close(); if (window.spAppSettings) window.spAppSettings(); else if (window.spSettings) window.spSettings(); return; } if (a.indexOf("@ai:") === 0) { close(); if (window.aiShow) window.aiShow(a.slice(4)); return; }
    if (a === "@live") { close(); liveOpen(); return; }
    if (a === "@deb") { close(); if (window.spDebut) window.spDebut(); else { var _d = document.createElement('script'); _d.src = '/debyut.js?v=3'; _d.onload = function () { window.spDebut(); }; document.head.appendChild(_d); } return; }
    if (a === "@stats") { close(); if (window.spStats) window.spStats(); else { var _s = document.createElement('script'); _s.src = '/statsview.js?v=2'; _s.onload = function () { window.spStats(); }; document.head.appendChild(_s); } return; }
    if (a === "@dragonworkshop") { close(); if (window.spDragonWorkshopOpen) window.spDragonWorkshopOpen(); else { var ds = document.createElement("script"); ds.src = "/dragonworkshop.js?v=ws1"; ds.onload = function () { window.spDragonWorkshopOpen(); }; ds.onerror = function () { alert("Ustaxona yuklanmadi"); }; document.head.appendChild(ds); } return; }
    if (a === "@reklama") { close(); if (window.spReklama) window.spReklama(); else { var _rk = document.createElement("script"); _rk.src = "/reklamaview.js?v=1"; _rk.onload = function () { window.spReklama(); }; document.head.appendChild(_rk); } return; }
    if (a === "@kkadm") { var _go = function () { window.kkPanel(); }; if (window.kkPanel) _go(); else { var _s = document.createElement("script"); _s.src = "/kkpanel.js?v=3"; _s.onload = _go; document.head.appendChild(_s); } return; }
    if (a === "@bpow") { var _bp = document.getElementById("bpBtn"); if (_bp) _bp.click(); return; }
    if (a === "@arena") { close(); if (window.avOpen) window.avOpen(); return; }
    if (a === "@arch") { close(); archOpen(); return; }
    if (a === "@board") {
      close();
      var _go = function () { window.spBoard(); };
      if (window.spBoard) _go();
      else { var _s = document.createElement("script"); _s.src = "/board.js?v=" + Date.now(); _s.onload = _go; document.head.appendChild(_s); }
      return;
    }
    if (a === "@puz") { close(); if (window.spPuzzles) window.spPuzzles(); return; }
    if (a === "@shop") { close(); if (window.spShop) window.spShop(); return; }
    if (a === "@daily") { daily(); return; }
    if (a === "@lite") { var on = !isLite(); try { localStorage.setItem("mnLite", on ? "1" : "0"); } catch (e) {} lite(on); render(); return; }
    if (a === "@help") { open = open === "help" ? null : "help"; render(); return; }
    if (a === "@fb") { close(); window.spLoadSup(function () { window.spSupport(); }); return; }
    close();
    if (a === "btnAI") { var b = document.getElementById("btnAI"); if (b) b.click(); return; }
    if (window.openScreen) window.openScreen(a);
  };
  window.mnLang = function () { if (window.spLangPicker) window.spLangPicker(); };
  window.mnTheme = function () {
    if (window.spThemeToggle) window.spThemeToggle();
    render();
  };
  window.mnSend = function () {
    var t = document.getElementById("mnFbT"), m = document.getElementById("mnFbM"), b = document.getElementById("mnFbB");
    var v = t ? t.value.trim() : "";
    if (v.length < 5) { if (m) m.textContent = "Kamida 5 ta belgi yozing"; return; }
    if (b) b.disabled = true; if (m) m.textContent = "Yuborilmoqda…";
    fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json", "x-init-data": initData }, body: JSON.stringify({ text: v }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.ok) { if (t) t.value = ""; if (m) m.textContent = "✅ Rahmat! Xabaringiz yuborildi"; } else if (m) m.textContent = "⚠️ " + ((j && j.error) || "Xatolik"); if (b) b.disabled = false; })
      .catch(function () { if (m) m.textContent = "⚠️ Server bilan aloqa yo‘q"; if (b) b.disabled = false; });
  };
  window.mnOpen = function () {
    css();
    if (!panel) { panel = document.createElement("div"); panel.id = "mnPanel"; document.body.appendChild(panel); }
    panel.style.display = "block"; render(); load();
  };
  function liveOpen() {
    var old = document.getElementById("mnLive"); if (old) old.remove();
    var ov = document.createElement("div"); ov.id = "mnLive";
    ov.style.cssText = "position:fixed;left:0;right:0;top:0;bottom:64px;z-index:9500;background:#0b0e1a;color:#fff;overflow-y:auto;padding:14px;box-sizing:border-box;font-family:inherit";
    document.body.appendChild(ov);
    var ws, timer;
    function stop() { clearInterval(timer); try { ws.close(); } catch (e) {} ov.remove(); }
    function draw(list) {
      var h = "<div style=\"display:flex;justify-content:space-between;align-items:center;font-size:20px;font-weight:700;margin-bottom:12px\"><span>📺 Jonli efir</span><button id=\"mnLvX\" style=\"border:0;border-radius:12px;padding:8px 14px;background:#262b66;color:#fff\">⬅️</button></div>";
      if (!list.length) h += "<div style=\"padding:30px;text-align:center;opacity:.7\">Hozir o‘ynalayotgan o‘yin yo‘q</div>";
      list.forEach(function (r) {
        h += "<div style=\"background:#161a3a;border:1px solid #262b5a;border-radius:16px;padding:12px;margin-bottom:10px;display:flex;align-items:center;gap:10px\"><div style=\"flex:1;min-width:0\"><b>⚪ " + esc(r.white) + "</b> — <b>⚫ " + esc(r.black) + "</b><div style=\"font-size:12px;opacity:.65;margin-top:4px\">" + esc(r.tc || "") + " · " + (r.moves || 0) + " yurish · 📺 " + (r.spectators || 0) + "</div></div><button data-r=\"" + esc(r.id) + "\" style=\"border:0;border-radius:12px;padding:10px 14px;background:#6b5cf0;color:#fff\">📺 Kuzatish</button></div>";
      });
      ov.innerHTML = h;
      ov.querySelector("#mnLvX").onclick = stop;
      Array.prototype.forEach.call(ov.querySelectorAll("[data-r]"), function (b) {
        b.onclick = function () { var r = b.getAttribute("data-r"); if (window.rcOpen) { stop(); window.rcOpen(r); } else location.href = location.pathname + "?room=" + encodeURIComponent(r); };
      });
    }
    draw([]);
    var proto = location.protocol === "https:" ? "wss://" : "ws://";
    try { ws = new WebSocket(proto + location.host); } catch (e) { return; }
    function ask() { try { ws.send(JSON.stringify({ type: "roomLive" })); } catch (e) {} }
    ws.onopen = function () { ask(); timer = setInterval(ask, 5000); };
    ws.onmessage = function (ev) {
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m && m.type === "roomLive") draw(m.list || []);
    };
  }
  function archCss(){   // arxiv uslubi: rangli sarlavha, chetdan chetga kartalar (.arL — kunduzgi)
    if(document.getElementById('mnArCss'))return;var s=document.createElement('style');s.id='mnArCss';
    s.textContent='#mnArch{--c:#1C1D4A;--l:#2F3170;--i:#fff;--m:#B9B5EC;--h:#2B2E74;--g:#3FD08C}#mnArch.arL{--c:#fff;--l:#DCDFF2;--i:#17182F;--m:#565A7E;--h:#E8E7FB;--g:#12804F}#mnArch *{box-sizing:border-box}#mnArch .arW{max-width:640px;margin:0 auto}'+
      '#mnArch .arTop{background:linear-gradient(120deg,#4A3FE0,#6D38E8 55%,#9A35DC);color:#fff;border-radius:0 0 24px 24px;padding:10px 12px 13px}#mnArch .arTop>div{display:flex;align-items:center;gap:8px}#mnArch .arTop>div+div{margin-top:10px}#mnArch .arTop>div>b{flex:1;font-size:20px}#mnArch .arTop button{width:42px;height:42px;flex:none;border:0;border-radius:13px;background:#ffffff24;color:#fff;font-size:18px;padding:0}#mnArch .arTop button.on{background:#fff;color:#5B35D5}#mnArch .arTop input{flex:1;min-width:0;height:42px;border:0;outline:0;border-radius:21px;background:#ffffff24;color:#fff;padding:0 16px;font:600 16px system-ui}#mnArch .arTop input::placeholder{color:#ffffffc4}#mnArch .arTop p{margin:0;height:42px;border-radius:21px;background:#ffffff24;padding:0 14px;display:flex;align-items:center;gap:5px;white-space:nowrap;font-size:14px}#mnArch .arTop p b{font-size:17px}'+
      '#mnArch .arT{display:flex;gap:6px;overflow-x:auto;padding:11px 10px 3px;scrollbar-width:none}#mnArch .arT::-webkit-scrollbar{display:none}#mnArch .arT button{flex:none;height:38px;padding:0 14px;border:0;border-radius:19px;background:var(--h);color:var(--i);font:700 14px system-ui}#mnArch .arT .on{background:linear-gradient(120deg,#6D5BE8,#8B3FF0);color:#fff}#mnArch .arJ{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:9px 0 2px;background:var(--c);border:solid var(--l);border-width:1px 0;color:var(--i)}#mnArch .arJ>div{text-align:center;padding:8px 2px;cursor:pointer;border-left:1px solid var(--l)}#mnArch .arJ>div:first-child{border-left:0}#mnArch .arJ b{display:block;font-size:17px}#mnArch .arJ span{display:block;font-size:12px;font-weight:600}#mnArch .arJ small{font-size:11.5px;color:var(--m)}#mnArch .arD{padding:9px 14px 5px;color:var(--m);font-size:13px;font-weight:700}'+
      '#mnArch .arC{position:relative;background:var(--c);border:solid var(--l);border-width:1px 0;margin-bottom:8px;padding:11px 12px 11px 15px;cursor:pointer;color:var(--i)}#mnArch .arC:before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:#5D62A8}#mnArch .arC.w:before{background:linear-gradient(#27B07A,#16A99A)}#mnArch .arX{display:flex;gap:12px}#mnArch .arF{width:46%;max-width:196px;flex:none;align-self:flex-start;padding:5px;border-radius:12px;background:linear-gradient(135deg,#5D62A8,#434885)}#mnArch .w .arF{background:linear-gradient(135deg,#27B07A,#16A99A)}'+
      '#mnArch .arI{flex:1;min-width:0;display:flex;flex-direction:column;gap:7px}#mnArch .arH{display:flex;align-items:center;gap:7px;color:var(--m);font-size:13px}#mnArch .arH b{background:var(--h);color:var(--i);border-radius:9px;padding:2px 8px;font-size:12.5px}#mnArch .arH button{margin:-6px -6px -6px auto;border:0;background:none;color:#A98BFF;font-size:23px;line-height:1;padding:6px}#mnArch.arL .arH button{color:#6129AE}#mnArch .arP{display:flex;align-items:center;gap:7px;font-weight:700;font-size:15px}#mnArch .arP u{width:14px;height:14px;border-radius:50%;flex:none;background:#fff;box-shadow:0 0 0 1px #9A9AC0}#mnArch .arP u.k{background:#16161A}#mnArch .arP span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#mnArch .arP em{font-style:normal;font-size:17px;font-weight:800}#mnArch .arP.g em{color:var(--g)}'+
      '#mnArch .arB{height:7px;border-radius:4px;background:#26262E;overflow:hidden;box-shadow:0 0 0 1px var(--l)}#mnArch .arB i{display:block;height:100%;background:#F1F1F4}#mnArch .arN{display:flex;justify-content:space-between;font-size:12px;color:var(--m)}#mnArch .arG{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}#mnArch .arG>span{background:var(--h);border-radius:11px;padding:4px 10px;font-size:13px;font-weight:700;max-width:100%}#mnArch .arG .o{background:#1F7A55;color:#fff}#mnArch .arG .e{background:#4B4F94;color:#fff}#mnArch .arG .f{background:#6A3FD0;color:#fff}#mnArch .arG .v{border:0;background:#6aa22a;color:#fff;border-radius:11px;padding:4px 14px;font:700 13px inherit;font-family:inherit;margin-left:auto;cursor:pointer}';
    document.head.appendChild(s);
  }
  function archOpen(initialScope, ugGame) {
    var old=document.getElementById('mnArch');if(old)old.remove();
    var ov=document.createElement('div');ov.id='mnArch';
    ov.style.cssText='position:fixed;left:0;right:0;top:0;bottom:64px;z-index:9500;overflow-y:auto;box-sizing:border-box;font-family:Inter,system-ui,Arial,sans-serif';
    document.body.appendChild(ov);archCss();
    var dark=true;try{dark=localStorage.getItem('sp_archive_theme')!=='light';}catch(e){}
    var tabs=[['all','Shashka'],['bots','Botlar o‘yinlari'],['beautiful-games','✦ Chiroyli o‘yinlar'],['mine-games','O‘yinlarim'],['ug','Ugolki'],['i100','100 katak']],cnts=null;
    var ends={},scope=ugGame||initialScope==='ug'?'ug':initialScope==='mine'||window.SP_GUEST?'mine-games':'all',list=[],next=null,loading=false,error='',seq=0,admin=false,partial=false,q='',onlySaved=false;
    var bookmarks={};try{bookmarks=JSON.parse(localStorage.getItem('sp_archive_bookmarks')||'{}')||{};}catch(e){}
    function colors(){return dark?{bg:'#12122B',card:'#1C1D4A',ink:'#FFFFFF',muted:'#B9B5EC',line:'#2F3170',soft:'#2B2E74',accent:'#C6A5FF',win:'#77E4A0',gold:'#FFD079'}:{bg:'#EEF0FB',card:'#FFFFFF',ink:'#17182F',muted:'#565A7E',line:'#DCDFF2',soft:'#E8E7FB',accent:'#6129AE',win:'#126B36',gold:'#875400'};}
    function boardOf(g){
      if(g.kind==='ug'&&/^[012]{64}$/.test(g.preview||''))return g.preview.split('').map(Number);
      var b=[],k=0;for(var r=0;r<8;r++)for(var c=0;c<8;c++){var p=0;if(g.kind==='ug')p=r<3&&c<4?1:r>4&&c>3?2:0;else if((r+c)%2){p=g.o?({w:1,b:2,W:3,B:4}[String(g.o).charAt(k++)]||0):r<3?2:r>4?1:0;}b.push(p);}return b;
    }
    function endOf(g){   // oxirgi holat, oxirgi yurish, yurishlar soni va bitta yurishda eng ko‘p urilgan dona
      if(ends[g.key])return ends[g.key];
      var b=boardOf(g),L=null,M=g.m||[],turns=0,side=0,cap=0,top=0;
      if(g.kind==='ug')turns=M.length;
      else M.forEach(function(x){var f=x[0]*8+x[1],t=x[2]*8+x[3],p=b[f],w;if(!p)return;w=p%2?1:2;if(w!==side){side=w;turns++;cap=0;}b[f]=0;(x[4]||[]).forEach(function(y){b[y[0]*8+y[1]]=0;cap++;});top=Math.max(top,cap);if(p===1&&x[2]===0)p=3;if(p===2&&x[2]===7)p=4;b[t]=p;L=[f,t];});
      var z={b:b,last:L,moves:Math.ceil(turns/2),top:top};if(g.key)ends[g.key]=z;return z;
    }
    function board(b,size,last){
      var h='<div style="width:'+size+';aspect-ratio:1;display:grid;grid-template-columns:repeat(8,1fr);border-radius:4px;overflow:hidden;flex:none">';
      b.forEach(function(p,i){h+='<div style="display:grid;place-items:center;aspect-ratio:1;background:'+(((i>>3)+(i&7))%2?'#B58863':'#EBD7B3')+';'+(last&&last.indexOf(i)>=0?'box-shadow:inset 0 0 0 2px #FACC15;':'')+'">'+(p?'<i style="box-sizing:border-box;display:grid;place-items:center;font-style:normal;width:82%;height:82%;border-radius:50%;background:'+(p===1||p===3?'#F9F7F1':'#202126')+';border:1px solid '+(p===1||p===3?'#A8A49C':'#77777A')+';color:#B8860B;font-size:12px;line-height:1">'+(p>2?'♛':'')+'</i>':'')+'</div>';});return h+'</div>';
    }
    // 100 katak: holat — 50 ta raqam (1 oq, 2 qora, 3–4 damka)
    function hund(b,size,last){
      var h='<div style="width:'+size+';aspect-ratio:1;display:grid;grid-template-columns:repeat(10,1fr);border-radius:4px;overflow:hidden;flex:none">';
      for(var i=0;i<100;i++){var r=Math.floor(i/10),c=i%10,n=(r+c)%2?r*5+Math.floor(c/2)+1:0,p=n?b[n]:0;h+='<div style="display:grid;place-items:center;aspect-ratio:1;background:'+(n?'#B58863':'#EBD7B3')+';'+(n&&last&&last.indexOf(n)>=0?'box-shadow:inset 0 0 0 2px #FACC15;':'')+'">'+(p?'<i style="box-sizing:border-box;display:grid;place-items:center;font-style:normal;width:82%;height:82%;border-radius:50%;background:'+(p%2?'#F9F7F1':'#202126')+';border:1px solid '+(p%2?'#A8A49C':'#77777A')+';color:#B8860B;font-size:10px;line-height:1">'+(p>2?'♛':'')+'</i>':'')+'</div>';}
      return h+'</div>';
    }
    function replay100(g){
      var b=[0];for(var i=1;i<=50;i++)b.push(i<=20?2:i>30?1:0);var F=[b.slice()],M=g.m||[];
      M.forEach(function(x){var P=x[0],p=b[P[0]],t=P[P.length-1];b[P[0]]=0;(x[1]||[]).forEach(function(c){b[c]=0;});if(p===1&&t<=5)p=3;if(p===2&&t>45)p=4;b[t]=p;F.push(b.slice());});
      viewer(g,'100 KATAK',M.length,function(n){return hund(F[n],'min(94vw,480px)',n?M[n-1][0]:null);});
    }
    function result(g){return g.win==='white'?'1–0':g.win==='black'?'0–1':'½–½';}
    function replayUg(g){
      var moves=g.m||[],b=boardOf({kind:'ug'}),frames=[b.slice()];
      for(var i=0;i<moves.length;i++){var p=moves[i],f=p[0],t=p[p.length-1];if(!Number.isInteger(f)||!Number.isInteger(t)||f<0||f>63||t<0||t>63||!b[f]||b[t])return;b[t]=b[f];b[f]=0;frames.push(b.slice());}
      viewer(g,'UGOLKI · 12 dona',moves.length,function(n){return board(frames[n],'min(94vw,480px)',n?moves[n-1]:null);});
    }
    function viewer(g,title,total,pic){
      var v=document.createElement('div'),n=0,timer=null,C=colors();v.style.cssText='position:fixed;inset:0;z-index:2147483300;overflow:auto;padding:12px;background:'+C.bg+';color:'+C.ink+';text-align:center;font-family:inherit';document.body.appendChild(v);
      var stop=function(){if(timer){clearInterval(timer);timer=null;}};
      var closeReplay=function(){stop();v.remove();};
      function draw(){var btn='style="background:#7138C5;color:white;border:0;border-radius:8px;padding:10px;font-weight:800;font-size:15px"';v.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;font-size:15px;font-weight:800"><button data-step="close" '+btn+'>←</button>'+title+'<span>'+result(g)+'</span></div><p style="font-size:14px;font-weight:800">⚪ '+esc(g.w)+' — ⚫ '+esc(g.b)+'</p><div style="display:flex;justify-content:center">'+pic(n)+'</div><p style="font-size:13px;font-weight:800">'+n+' / '+total+' yurish</p><div style="display:flex;gap:6px;justify-content:center">'+[['first','⏮'],['prev','◀'],['auto',timer?'⏸':'▶ Avto'],['next','▶'],['last','⏭']].map(function(x){return '<button data-step="'+x[0]+'" '+btn+'>'+x[1]+'</button>';}).join('')+'</div><input aria-label="Yurish" type="range" min="0" max="'+total+'" value="'+n+'" style="width:min(90vw,480px);margin-top:14px">';v.querySelector('input').oninput=function(){stop();n=+this.value;draw();};}
      v.onclick=function(e){var el=e.target.closest('[data-step]');if(!el)return;var k=el.getAttribute('data-step');if(k==='close')return closeReplay();if(k==='auto'){if(timer)stop();else{if(n===total)n=0;timer=setInterval(function(){if(!v.isConnected||n>=total){stop();if(v.isConnected)draw();return;}n++;draw();},650);}}else{stop();n=k==='first'?0:k==='last'?total:k==='prev'?Math.max(0,n-1):Math.min(total,n+1);}draw();};
      draw();
    }
    function render(){
      if(!ov.isConnected)return;var C=colors();ov.style.background=C.bg;ov.style.color=C.ink;
      ov.className=dark?'':'arL';var old=ov.querySelector('.arT'),sx=old?old.scrollLeft:0;
      var button='border:0;border-radius:13px;color:'+C.ink+';background:'+C.soft+';font:700 14px system-ui;padding:13px;margin:4px 12px 14px;width:calc(100% - 24px);',h='';
      if(onlySaved)h+='<div class="arD" style="color:'+C.accent+'">Saqlangan partiyalar · shu qurilmada</div>';
      if(partial)h+='<div class="arD" style="color:'+C.gold+'">Arxivning saqlangan qismi ko‘rsatilmoqda.</div>';
      var day='',shown=0;
      function row(k,name,pt){return '<div class="arP'+(pt===1?' g':'')+'"><u class="'+k+'"></u><span>'+esc(name)+'</span><em>'+(pt===.5?'½':pt)+'</em></div>';}
      list.forEach(function(g,i){
        if((q&&!(g.w+' '+g.b).toLowerCase().includes(q.toLowerCase()))||(onlySaved&&!bookmarks[g.key]))return;
        shown++;var dt=new Date(g.at),d=dt.toLocaleDateString('uz-UZ',{timeZone:'Asia/Tashkent'}),tm=dt.toLocaleTimeString('uz-UZ',{timeZone:'Asia/Tashkent',hour:'2-digit',minute:'2-digit'}),x=g.highlight,ug=g.kind==='ug',hn=g.kind==='i100',z=hn?{b:[0].concat(String(g.preview||'').split('').map(Number)),last:g.m&&g.m.length?g.m[g.m.length-1][0]:null,moves:Math.ceil((g.m||[]).length/2),top:Math.max.apply(null,[0].concat((g.m||[]).map(function(x){return (x[1]||[]).length;})))}:endOf(g);
        if(d!==day){day=d;h+='<div class="arD">'+esc(d)+'</div>';}
        var mark=ug&&g.ugHighlight?'✦ '+g.ugHighlight.jumps+' karra samarali sakrash':x?'✦ '+x.total+' ta urish ('+x.men+' dona, '+x.kings+' damka)':z.top>3?'✦ '+z.top+' ta urish':'';
        var ww=g.win==='white',bw=g.win==='black',n=[0,0],v=[0,0];z.b.forEach(function(p){if(p){n[p%2?0:1]++;v[p%2?0:1]+=p>2?3:1;}});
        h+='<div data-i="'+i+'" class="arC'+(ww||bw?' w':'')+'"><div class="arX"><div class="arF">'+(hn?hund:board)(z.b,'100%',z.last)+'</div><div class="arI"><div class="arH"><b>#'+(i+1)+'</b><span>'+esc(tm)+'</span><button data-save="'+i+'" aria-label="Sevimlilarga saqlash" aria-pressed="'+!!bookmarks[g.key]+'">'+(bookmarks[g.key]?'★':'☆')+'</button></div>'+row('',g.w,ww?1:bw?0:.5)+row('k',g.b,bw?1:ww?0:.5)+
          (ug?'':'<div class="arB"><i style="width:'+Math.round(100*v[0]/(v[0]+v[1]||1))+'%"></i></div><div class="arN"><span><span>Oq</span> '+n[0]+' <span>dona</span></span><span><span>Qora</span> '+n[1]+' <span>dona</span></span></div>')+'</div></div>'+
          '<div class="arG">'+(ww||bw?'<span class="o"><span>'+esc(ww?g.w:g.b)+'</span> <span>yutdi</span></span>':'<span class="e">Durang</span>')+(ug?'<span>Ugolki</span>':hn?'<span>100 katak</span>':g.v==='chk'?'<span>Checkers</span>':'')+(g.tc?'<span>'+esc(g.tc)+'</span>':'')+'<span>'+z.moves+' <span>yurish</span></span>'+(mark?'<span class="f">'+esc(mark)+'</span>':'')+(ug||hn||g.v||!window.spVideo?'':'<button class="v" data-vid="'+i+'">Video</button>')+'</div></div>';
      });
      if(loading)h+='<div style="padding:12px;text-align:center;font-size:13px;font-weight:700">Yuklanmoqda…</div>';
      else if(error)h+='<div style="padding:8px;text-align:center">'+esc(error)+'</div><button id="mnArMore" style="'+button+'">Qayta urinish</button>';
      else if(!shown)h+='<div style="padding:20px;text-align:center;font-size:13px;font-weight:700">'+(q||onlySaved?'Yuklangan partiyalarda topilmadi':'Hozircha o‘yin yo‘q')+'</div>';
      if(!loading&&!error&&(next||partial&&!list.length))h+='<button id="mnArMore" style="'+button+'">'+(next?'Yana ko‘rsatish':'Qayta urinish')+'</button>';
      ov.innerHTML='<div class="arW"><div class="arTop"><div><button id="mnArX" aria-label="Orqaga">←</button><b>Arxiv</b><button id="mnArSaved" aria-label="Sevimlilar"'+(onlySaved?' class="on"':'')+'>🔖</button><button id="mnArTheme" aria-label="Rang rejimi">'+(dark?'☀':'☾')+'</button></div><div><input id="mnArQ" aria-label="Yuklangan o‘yinlarni qidirish" placeholder="O‘yinchini qidirish…" value="'+esc(q)+'"><p><b>'+(loading&&!list.length?'…':shown+(next&&!q&&!onlySaved?'+':''))+'</b> <span>o‘yin</span></p></div></div><div class="arT">'+tabs.map(function(t){return '<button data-arch-scope="'+t[0]+'"'+(scope===t[0]?' class="on"':'')+'>'+t[1]+'</button>';}).join('')+'</div>'+jami()+h+'</div>';
      ov.querySelector('.arT').scrollLeft=sx;var ton=ov.querySelector('.arT .on'),tb=ov.querySelector('.arT');if(ton&&(ton.offsetLeft<tb.scrollLeft||ton.offsetLeft+ton.offsetWidth>tb.scrollLeft+tb.clientWidth))tb.scrollLeft=ton.offsetLeft-tb.offsetLeft-12;
      ov.querySelector('#mnArX').onclick=function(){seq++;ov.remove();};
      ov.querySelector('#mnArTheme').onclick=function(){dark=!dark;try{localStorage.setItem('sp_archive_theme',dark?'dark':'light');}catch(e){}render();};
      ov.querySelector('#mnArSaved').onclick=function(){onlySaved=!onlySaved;render();};
      var field=ov.querySelector('#mnArQ');field.oninput=function(){q=this.value;var pos=this.selectionStart;render();var f=ov.querySelector('#mnArQ');f.focus();try{f.setSelectionRange(pos,pos);}catch(e){}};
      [].forEach.call(ov.querySelectorAll('[data-arch-scope]'),function(el){el.onclick=function(){var s=el.getAttribute('data-arch-scope');if(s===scope)return;scope=s;seq++;list=[];next=null;loading=false;error='';partial=false;q='';onlySaved=false;load();};});
      var more=ov.querySelector('#mnArMore');if(more)more.onclick=load;
      [].forEach.call(ov.querySelectorAll('[data-save]'),function(el){el.onclick=function(e){e.stopPropagation();var g=list[+el.getAttribute('data-save')];if(!g||!g.key)return;if(bookmarks[g.key])delete bookmarks[g.key];else bookmarks[g.key]=true;try{localStorage.setItem('sp_archive_bookmarks',JSON.stringify(bookmarks));}catch(e){}render();};});
      [].forEach.call(ov.querySelectorAll('[data-vid]'),function(el){el.onclick=function(e){e.stopPropagation();var g=list[+el.getAttribute('data-vid')];if(g)window.spVideo({white:g.w,black:g.b,winner:g.win,start:g.o,first:g.f,wu:g.wu,bu:g.bu,we:g.we,be:g.be,moves:g.m.map(function(x){return {from:{r:x[0],c:x[1]},to:{r:x[2],c:x[3]},captures:(x[4]||[]).map(function(y){return {r:y[0],c:y[1]};})};})});};});
      [].forEach.call(ov.querySelectorAll('[data-i]'),function(el){el.onclick=function(){var g=list[+el.getAttribute('data-i')];if(!g)return;if(g.kind==='ug'){replayUg(g);return;}if(g.kind==='i100'){replay100(g);return;}if(g.weekly&&window.spWeekly){window.spWeekly.open(g.key);return;}if(typeof window.spBoardOpen==='function')window.spBoardOpen({white:g.w,black:g.b,winner:g.win,start:g.o,first:g.f,rule:g.v,moves:g.m.map(function(x){return {from:{r:x[0],c:x[1]},to:{r:x[2],c:x[3]},captures:(x[4]||[]).map(function(y){return {r:y[0],c:y[1]};})};})});};var g=list[+el.getAttribute('data-i')];if(g&&g.kind!=='ug'&&g.kind!=='i100'&&window.spWeekly)window.spWeekly.actions(el,g,admin,function(v){if(v.current)list.forEach(function(other){if(other.weekly&&other.key!==v.key)other.weekly.current=false;});Object.assign(g.weekly||{},v);render();});});
    }
    // jami partiyalar soni (bosilsa — o'sha bo'lim)
    function jami(){
      if(!cnts)return '';var f=function(n){return String(n||0).replace(/\B(?=(\d{3})+$)/g,' ');};
      return '<div class="arJ">'+[['all','sh','Shashka 64'],['bots','bots','Bot – bot'],['ug','ug','Ugolki'],['i100','i100','100 katak']].map(function(x){var c=cnts[x[1]]||[0,0];return '<div data-arch-scope="'+x[0]+'"><b>'+f(c[0])+'</b><span>'+x[2]+'</span><small>bugun '+f(c[1])+'</small></div>';}).join('')+'</div>';
    }
    fetch('/api/archive/counts',{headers:{'x-init-data':initData}}).then(function(r){return r.ok?r.json():null;}).then(function(d){if(d&&d.sh){cnts=d;if(ov.isConnected&&document.activeElement!==ov.querySelector('#mnArQ'))render();}}).catch(function(){});
    function load(){if(loading)return;loading=true;error='';var n=++seq;render();fetch('/api/archive?scope='+encodeURIComponent(scope)+(next?'&before='+encodeURIComponent(next):''),{headers:{'x-init-data':initData}}).then(function(r){if(!r.ok)throw Error('archive');return r.json();}).then(function(d){if(n!==seq||!ov.isConnected)return;list=list.concat(d.list||[]);admin=!!d.admin;partial=!!d.partial;next=d.next||null;loading=false;render();}).catch(function(){if(n!==seq)return;error='Arxivga ulanib bo‘lmadi';loading=false;render();});}
    load();
    if(ugGame)replayUg(ugGame);   // 🏁 guruhdagi «O‘yinni ko‘rish» — Ugolki partiyasi
  }
  window.mnClose = close;
  window.mnArchOpen = archOpen;   // 🏠 bosh sahifadagi «O‘yinlarim › Arxiv»
})();

;(function () {
  if (window.spAnalyze) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function start() {
    var b = [], r, c;
    for (r = 0; r < 8; r++) { b.push([]); for (c = 0; c < 8; c++) b[r].push(r < 3 && (r + c) % 2 ? 2 : (r > 4 && (r + c) % 2 ? 1 : 0)); }
    return b;
  }
  function apply(b, m) {
    var n = b.map(function (x) { return x.slice(); }), p = n[m.from.r][m.from.c];
    n[m.from.r][m.from.c] = 0;
    (m.captures || []).forEach(function (x) { n[x.r][x.c] = 0; });
    if (p === 1 && m.to.r === 0) p = 3;
    if (p === 2 && m.to.r === 7) p = 4;
    n[m.to.r][m.to.c] = p;
    return n;
  }
  (function () {
    if (window.spPcImg) return;
    var ok = {};
    function chk(id) { if (ok[id] !== undefined) return; ok[id] = false; var im = new Image(); im.onload = function () { ok[id] = true; }; im.src = '/api/shop/img?id=' + encodeURIComponent(id) + '&k=w'; }
    window.spPcImg = function (p) {
      var id = window.spEqId !== undefined ? window.spEqId : 'def';
      if (!id) return '';
      chk(id);
      if (!ok[id]) return '';
      return '/api/shop/img?id=' + encodeURIComponent(id) + '&k=' + (p === 1 ? 'w' : p === 2 ? 'b' : p === 3 ? 'wk' : 'bk');
    };
    window.spPcImg(1);
  })();
  window.spAnalyze = function (g) {
    var mv = g.moves || [], bs = [start()], i;
    for (i = 0; i < mv.length; i++) bs.push(apply(bs[i], mv[i]));
    var cur = mv.length, auto = null, spd = 1, flip = false;
    function stopAuto() { if (auto) { clearInterval(auto); auto = null; } }
    function startAuto() {
      stopAuto();
      if (cur >= mv.length) cur = 0;
      auto = setInterval(function () {
        if (!document.body.contains(ov)) { stopAuto(); return; }
        if (cur < mv.length) { cur++; draw(); } else { stopAuto(); draw(); }
      }, 1500 / spd);
    }
    var old = document.getElementById('spAn'); if (old) old.remove();
    var ov = document.createElement('div'); ov.id = 'spAn';
    ov.style.cssText = 'position:fixed;left:0;right:0;top:0;bottom:0;z-index:100001;background:radial-gradient(circle at 30% 10%,#3a1a7a 0,#241058 50%,#140a33 100%);color:#fff;overflow-y:auto;padding:12px;box-sizing:border-box;font-family:Arial,sans-serif;text-align:center';
    document.body.appendChild(ov);
    var res = g.winner === 'white' ? '🏆 ⚪ ' + esc(g.white) : g.winner === 'black' ? '🏆 ⚫ ' + esc(g.black) : '🤝 Durang';
    function draw() {
      var b = bs[cur], m = cur > 0 ? mv[cur - 1] : null, h = '', r, c, p, bg, hl;
      if (flip) { b = b.slice().reverse().map(function (x) { return x.slice().reverse(); }); if (m) m = { from: { r: 7 - m.from.r, c: 7 - m.from.c }, to: { r: 7 - m.to.r, c: 7 - m.to.c } }; }
      h += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b>🔍 Tahlil</b><button id="anX" style="border:0;border-radius:12px;padding:8px 14px;background:#262b66;color:#fff;font-size:16px">⬅️</button></div>';
      h += '<div style="font-size:14px;margin-bottom:8px">⚪ ' + esc(g.white) + ' — ⚫ ' + esc(g.black) + '<br><span style="opacity:.8">' + res + '</span></div>';
      h += '<div style="width:min(94vw,480px);aspect-ratio:1;margin:0 auto;display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);border:4px solid #8a4a1c;border-radius:6px;overflow:hidden">';
      for (r = 0; r < 8; r++) for (c = 0; c < 8; c++) {
        bg = (r + c) % 2 ? '#7b2f13' : '#f3bb86';
        hl = m && ((m.from.r === r && m.from.c === c) || (m.to.r === r && m.to.c === c)) ? 'box-shadow:inset 0 0 0 3px #f5d92b;' : '';
        p = b[r][c];
        h += '<div style="background:' + bg + ';' + hl + 'display:flex;align-items:center;justify-content:center">';
        if (p) {
          var white = p === 1 || p === 3;
          var _im = window.spPcImg ? window.spPcImg(p) : '';
          if (_im) h += '<div style="width:88%;height:88%;background:url(' + _im + ') center/contain no-repeat;filter:drop-shadow(0 3px 2px #0007)"></div>';
          else h += '<div style="width:80%;height:80%;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;color:#f5b72b;border:2px solid ' + (white ? '#9a9a9a' : '#000') + ';background:' + (white ? 'radial-gradient(circle at 35% 28%,#fff,#bbb)' : 'radial-gradient(circle at 35% 28%,#888,#111)') + '">' + (p > 2 ? '♛' : '') + '</div>';
        }
        h += '</div>';
      }
      h += '</div>';
      h += '<div id="anL" style="margin:10px 0;font-size:15px">Yurish: ' + cur + ' / ' + mv.length + '</div>';
      h += '<div style="display:flex;gap:8px;justify-content:center">';
      var bst = 'border:0;border-radius:14px;padding:12px 18px;background:#6b5cf0;color:#fff;font-size:20px';
      h += '<button id="an0" style="' + bst + '">⏮</button><button id="an1" style="' + bst + '">◀</button><button id="an2" style="' + bst + '">▶</button><button id="an3" style="' + bst + '">⏭</button></div>';
      h += '<div style="display:flex;gap:8px;justify-content:center;margin-top:10px"><button id="anP" style="' + bst + '">' + (auto ? '⏸ To‘xta' : '▶️ Avto') + '</button><button id="anS" style="' + bst + '">' + spd + '×</button><button id="anF" style="' + bst + '">🔄</button></div>';
      h += '<input id="anR" type="range" min="0" max="' + mv.length + '" value="' + cur + '" style="width:min(86vw,420px);margin-top:14px">';
      ov.innerHTML = h;
      ov.querySelector('#anX').onclick = function () { stopAuto(); ov.remove(); };
      ov.querySelector('#an0').onclick = function () { cur = 0; draw(); };
      ov.querySelector('#an1').onclick = function () { if (cur > 0) cur--; draw(); };
      ov.querySelector('#an2').onclick = function () { if (cur < mv.length) cur++; draw(); };
      ov.querySelector('#an3').onclick = function () { cur = mv.length; draw(); };
      ov.querySelector('#anP').onclick = function () { if (auto) stopAuto(); else startAuto(); draw(); };
      ov.querySelector('#anS').onclick = function () { spd = spd % 3 + 1; if (auto) startAuto(); draw(); };
      ov.querySelector('#anF').onclick = function () { flip = !flip; draw(); };
      var rg = ov.querySelector('#anR');
      rg.oninput = function () { var l = ov.querySelector('#anL'); if (l) l.textContent = 'Yurish: ' + rg.value + ' / ' + mv.length; };
      rg.onchange = function () { cur = Number(rg.value); draw(); };
    }
    draw();
  };
})();


(function () {
  if (window.spPuzzles) return;
  var tg = window.Telegram && window.Telegram.WebApp;
  var initData = (tg && tg.initData) || '';
  var DIRS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  var LV = ['', '🟢 Oson', '🟡 O‘rta', '🔴 Qiyin'];
  var BS = 'border:0;border-radius:12px;padding:10px 14px;background:#6b5cf0;color:#fff;font-size:15px;margin:4px';
  var BG = 'border:0;border-radius:12px;padding:10px 14px;background:#262b66;color:#fff;font-size:15px;margin:4px';
  var ov = null, pending = null, S = { list: [], solved: [] };
  var dayIds = null; // kunlik vazifa rejimi: faqat bugungi 5 ta Petrova masalasi

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ins(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function sideOf(p) { return p === 1 || p === 3 ? 'w' : (p === 2 || p === 4 ? 'b' : null); }
  function blank() { var b = [], r; for (r = 0; r < 8; r++) b.push([0, 0, 0, 0, 0, 0, 0, 0]); return b; }
  function copy(b) { var n = b.map(function (x) { return x.slice(); }); if (b.dead) n.dead = b.dead.slice(); return n; }
  function std() { var b = blank(), r, c; for (r = 0; r < 8; r++) for (c = 0; c < 8; c++) if ((r + c) % 2) b[r][c] = r < 3 ? 2 : (r > 4 ? 1 : 0); return b; }

  // ---- qoidalar (rus shashkasi): majburiy urish, dama uzoqqa yuradi
  function caps(b, r, c) {
    var p = b[r][c], out = [], me = sideOf(p), dead = b.dead || [];
    function isD(a, e) { for (var i = 0; i < dead.length; i++) if (dead[i][0] === a && dead[i][1] === e) return true; return false; }
    DIRS.forEach(function (d) {
      var nr, nc;
      if (p < 3) {
        var mr = r + d[0], mc = c + d[1], lr = r + 2 * d[0], lc = c + 2 * d[1];
        if (ins(lr, lc) && b[mr][mc] && sideOf(b[mr][mc]) !== me && !isD(mr, mc) && !b[lr][lc]) out.push({ f: [r, c], t: [lr, lc], x: [mr, mc] });
      } else {
        nr = r + d[0]; nc = c + d[1];
        while (ins(nr, nc) && !b[nr][nc]) { nr += d[0]; nc += d[1]; }
        if (ins(nr, nc) && sideOf(b[nr][nc]) !== me && !isD(nr, nc)) {
          var er = nr, ec = nc; nr += d[0]; nc += d[1];
          while (ins(nr, nc) && !b[nr][nc]) { out.push({ f: [r, c], t: [nr, nc], x: [er, ec] }); nr += d[0]; nc += d[1]; }
        }
      }
    });
    return out;
  }
  function simple(b, r, c) {
    var p = b[r][c], out = [], me = sideOf(p);
    DIRS.forEach(function (d) {
      if (p > 2) {
        var nr = r + d[0], nc = c + d[1];
        while (ins(nr, nc) && !b[nr][nc]) { out.push({ f: [r, c], t: [nr, nc] }); nr += d[0]; nc += d[1]; }
      } else if (d[0] === (me === 'w' ? -1 : 1)) {
        var tr = r + d[0], tc = c + d[1];
        if (ins(tr, tc) && !b[tr][tc]) out.push({ f: [r, c], t: [tr, tc] });
      }
    });
    return out;
  }
  function legal(b, side, forced) {
    var cs = [], ss = [], r, c;
    for (r = 0; r < 8; r++) for (c = 0; c < 8; c++) {
      if (sideOf(b[r][c]) !== side) continue;
      if (forced && (forced[0] !== r || forced[1] !== c)) continue;
      cs = cs.concat(caps(b, r, c));
      if (!forced) ss = ss.concat(simple(b, r, c));
    }
    return cs.length ? cs : ss;
  }
  function adv(g, s) {
    var n = copy(g.b), p = n[s.f[0]][s.f[1]], dead = (g.b.dead || []).slice();
    n[s.f[0]][s.f[1]] = 0;
    if (p === 1 && s.t[0] === 0) p = 3;
    if (p === 2 && s.t[0] === 7) p = 4;
    n[s.t[0]][s.t[1]] = p;
    if (s.x) dead.push([s.x[0], s.x[1]]);
    n.dead = dead;
    var more = !!s.x && caps(n, s.t[0], s.t[1]).length > 0;
    if (!more) { dead.forEach(function (x) { n[x[0]][x[1]] = 0; }); n.dead = []; }
    return { b: n, side: more ? g.side : (g.side === 'w' ? 'b' : 'w'), forced: more ? [s.t[0], s.t[1]] : null };
  }
  function findStep(lg, f, t) {
    for (var i = 0; i < lg.length; i++) if (lg[i].f[0] === f[0] && lg[i].f[1] === f[1] && lg[i].t[0] === t[0] && lg[i].t[1] === t[1]) return lg[i];
    return null;
  }

  // ---- umumiy oyna
  function api(path, body) {
    return fetch(path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'x-init-data': initData }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json(); });
  }
  function on(sel, fn) { var e = ov.querySelector(sel); if (e) e.onclick = fn; }
  // 🧠 Viktorina navbati (admin): sozlamalar, navbat, javob variantlari
  function qzIn(id) { return (S.qz || []).indexOf(id) >= 0; }
  function qzTog(id, cb) {
    api('/api/quiz/tog', { id: id }).then(function (d) {
      if (d && d.ok) { S.qz = S.qz || []; var i = S.qz.indexOf(id); if (d.on && i < 0) S.qz.push(id); if (!d.on && i >= 0) S.qz.splice(i, 1); }
      cb(d || { error: 'Xato' });
    }).catch(function () { cb({ error: 'Server bilan aloqa yo‘q' }); });
  }
  function qzPanel() {
    var Q = null, qm = '', pf = 'Kombinatsiyalar', pq = '', pn = 24, keep = 0;
    function mb(b) { var h = '<div style="width:84px;height:84px;flex:none;display:grid;grid-template-columns:repeat(8,1fr);border-radius:4px;overflow:hidden">'; for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) { var v = b[r][c], d = (r + c) % 2 === 1; h += '<div style="background:' + (d ? '#b6695f' : '#f1d4cc') + ';display:flex;align-items:center;justify-content:center">' + (v ? '<i style="width:78%;height:78%;border-radius:50%;background:' + (v === 1 || v === 3 ? '#fff' : '#111') + ';box-shadow:inset 0 0 0 ' + (v > 2 ? '2px #f5b72b' : '1px #777') + '"></i>' : '') + '</div>'; } return h + '</div>'; }
    var IN = 'background:#0f1330;color:#fff;border:1px solid #2c3370;border-radius:10px;padding:8px;font-size:15px;width:70px;text-align:center';
    function ld(k) { api('/api/quiz').then(function (d) { if (d && !d.error) { Q = d; S.qz = d.q.map(function (x) { return x.id; }); } else qm = (d && d.error) || 'Xato'; keep = k ? ov.scrollTop : 0; dr(); }).catch(function () { qm = 'Server bilan aloqa yo‘q'; dr(); }); }
    function dr() {
      var h = head('Viktorina');
      if (qm) h += '<div style="margin:0 0 10px;padding:8px;border-radius:10px;background:#2a2560">' + esc(qm) + '</div>';
      if (!Q) { ov.innerHTML = h + '<div style="padding:24px;opacity:.7">Yuklanmoqda…</div>'; on('#pzBack', function () { list(); }); return; }
      var c = Q.cfg, dl = function (d) { return d === 0 ? 'bugun' : d === 1 ? 'ertaga' : (d + 1) + '-kun'; };
      h += '<div style="' + CARD + ';cursor:default">'
        + '<label style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b>Har kuni avtomatik</b><input id="qzOn" type="checkbox" ' + (c.on ? 'checked' : '') + ' style="width:22px;height:22px"></label>'
        + '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:10px"><span>Boshlanish</span><input id="qzHm" type="time" value="' + c.hm + '" style="' + IN + ';width:110px"><span>Savol</span><input id="qzN" type="number" min="1" max="20" value="' + c.n + '" style="' + IN + '"><span>Soniya</span><input id="qzSec" type="number" min="10" max="600" value="' + c.sec + '" style="' + IN + '"></div>'
        + '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px"><span>Mukofot 1/2/3</span><input id="qzP0" type="number" value="' + c.prz[0] + '" style="' + IN + '"><input id="qzP1" type="number" value="' + c.prz[1] + '" style="' + IN + '"><input id="qzP2" type="number" value="' + c.prz[2] + '" style="' + IN + '"><span>Qolganlarga</span><input id="qzR" type="number" value="' + c.rest + '" style="' + IN + '"></div>'
        + '<label style="display:flex;gap:10px;align-items:center;margin-bottom:10px"><input id="qzCh" type="checkbox" ' + (c.chOn ? 'checked' : '') + ' style="width:20px;height:20px">Kanalga ham yuborish (natijasiz)</label>'
        + '<div style="display:flex;gap:10px;align-items:center;margin-bottom:10px"><span>Tosh</span><select id="qzSk" style="' + IN + ';width:auto;flex:1"><option value="">Asosiy tosh</option>' + Q.skins.map(function (k) { return '<option value="' + esc(k.id) + '"' + (c.skin === k.id ? ' selected' : '') + '>' + esc(k.name) + (k.def ? ' (asosiy)' : '') + '</option>'; }).join('') + '</select></div>'
        + '<div style="display:flex;gap:10px;align-items:center;margin-bottom:10px"><span>Doska</span><select id="qzTh" style="' + IN + ';width:auto;flex:1">' + (Q.ths || []).map(function (k) { return '<option value="' + esc(k.id) + '"' + (c.th === k.id ? ' selected' : '') + '>' + esc(k.name) + '</option>'; }).join('') + '</select></div>'
        + '<button id="qzSave" style="' + BS + '">Saqlash</button>'
        + '<div style="font-size:13px;opacity:.7;margin-top:8px">Yuboriladi: ' + Q.chats + ' ta guruh/kanal' + (Q.run ? ' · Hozir ketyapti: ' + (Q.run.qi + 1) + '/' + Q.run.n : '') + '</div></div>';
      h += '<div style="margin-bottom:10px"><button id="qzNum" style="' + BG + '">Raqam bilan qo‘shish</button><button id="qzTest" style="' + BG + '">Sinov (o‘zimga)</button>' + (Q.run ? '<button id="qzStop" style="' + BG + ';background:#8a2b2b">To‘xtatish</button>' : '<button id="qzNow" style="' + BG + '">Hozir boshlash</button>') + '</div>';
      h += '<div style="text-align:left;font-weight:700;margin:6px 0 8px">Navbat: ' + Q.q.length + ' ta' + (Q.q.length < c.n ? ' <span style="color:#ff8a8a">(kuniga ' + c.n + ' ta kerak)</span>' : '') + '</div>';
      if (!Q.q.length) h += '<div style="padding:20px;opacity:.7">Navbat bo‘sh. Masalani ochib «Viktorinaga» tugmasini bosing yoki raqam bilan qo‘shing.</div>';
      Q.q.forEach(function (x, i) {
        h += '<div style="' + CARD + ';cursor:default"><div style="display:flex;justify-content:space-between;gap:6px"><b>' + (i + 1) + '. ' + esc(x.t) + '</b><span style="opacity:.6;font-size:13px;white-space:nowrap">' + dl(x.d) + '</span></div>'
          + '<div style="font-size:13px;margin-top:6px">' + (x.side === 'b' ? 'Qora yuradi' : 'Oq yuradi') + ' · To‘g‘ri: <b style="color:#5ee08a">' + esc(x.cor || '?') + '</b></div>'
          + '<div style="font-size:13px;opacity:.8;margin-top:4px">Noto‘g‘ri' + (x.man ? ' (qo‘lda)' : ' (avtomatik, 4 tasi tanlanadi)') + ': ' + esc(x.w.join(', ')) + '</div>'
          + '<div style="margin-top:6px"><button data-qu="' + esc(x.id) + '" style="' + BG + ';padding:6px 12px">↑</button><button data-qd="' + esc(x.id) + '" style="' + BG + ';padding:6px 12px">↓</button><button data-qo="' + esc(x.id) + '" style="' + BG + ';padding:6px 12px">Variantlar</button><button data-qx="' + esc(x.id) + '" style="' + BG + ';padding:6px 12px">Olib tashlash</button><button data-qt="' + esc(x.id) + '" style="' + BG + ';padding:6px 12px">Sinov</button></div></div>';
      });
      // masalalarni shu yerda tanlash
      var fos = (S.folders || []).filter(function (f) { return S.list.some(function (x) { return x.folder === f; }); });
      if (fos.indexOf(pf) < 0) pf = fos[0] || '';
      var all = S.list.filter(function (x) { return x.folder === pf && !x.et && x.board; });
      if (pq) all = all.filter(function (x) { var m = /(\d+)\s*$/.exec(x.title || ''); return (m && m[1].indexOf(pq) === 0) || String(x.title || '').toLowerCase().indexOf(pq.toLowerCase()) >= 0; });
      h += '<div style="text-align:left;font-weight:700;margin:16px 0 8px">Masalalardan tanlash</div>'
        + '<div style="display:flex;gap:8px;margin-bottom:10px"><select id="qzFo" style="' + IN + ';width:auto;flex:1">' + fos.map(function (f) { return '<option' + (f === pf ? ' selected' : '') + '>' + esc(f) + '</option>'; }).join('') + '</select><input id="qzQ" placeholder="Raqam" value="' + esc(pq) + '" style="' + IN + ';width:90px"></div>'
        + '<div style="font-size:13px;opacity:.65;text-align:left;margin-bottom:8px">' + all.length + ' ta masala</div>';
      all.slice(0, pn).forEach(function (x) {
        var a = qzIn(x.id);
        h += '<div style="' + CARD + ';cursor:default;display:flex;gap:10px;align-items:center">' + mb(x.board) + '<div style="flex:1;min-width:0"><b>' + esc(x.title) + '</b><div style="font-size:12px;opacity:.65;margin-top:4px">' + (x.side === 'b' ? 'Qora yuradi' : 'Oq yuradi') + '</div></div><button data-qa="' + esc(x.id) + '" style="' + BG + ';padding:8px 10px;font-size:13px' + (a ? ';background:#2b8a3e' : '') + '">' + (a ? 'Viktorinada' : 'Viktorinaga') + '</button></div>';
      });
      if (all.length > pn) h += '<button id="qzMore" style="' + BG + '">Yana ' + Math.min(24, all.length - pn) + ' ta</button>';
      ov.innerHTML = h; ov.scrollTop = keep; keep = 0;
      on('#pzBack', function () { list(); });
      var g = function (id) { return ov.querySelector(id); };
      var fo = g('#qzFo'); if (fo) fo.onchange = function () { pf = fo.value; pn = 24; keep = 0; dr(); };
      var qi = g('#qzQ'); if (qi) qi.onchange = function () { pq = qi.value.trim(); pn = 24; keep = ov.scrollTop; dr(); };
      on('#qzMore', function () { pn += 24; keep = ov.scrollTop; dr(); });
      Array.prototype.forEach.call(ov.querySelectorAll('[data-qa]'), function (b) {
        b.onclick = function () { var id = b.getAttribute('data-qa'); b.disabled = true; qzTog(id, function (d) { if (d.error) { qm = d.error; } else qm = ''; ld(1); }); };
      });
      var post = function (path, b, okMsg) { qm = '…'; api(path, b).then(function (d) { if (d && d.error) qm = d.error; else { if (d && d.cfg) { Q = d; S.qz = d.q.map(function (x) { return x.id; }); } qm = okMsg || ''; } if (d && d.ok && !d.cfg) return ld(); dr(); }).catch(function () { qm = 'Server bilan aloqa yo‘q'; dr(); }); };
      on('#qzSave', function () { post('/api/quiz/cfg', { on: g('#qzOn').checked, hm: g('#qzHm').value, n: +g('#qzN').value, sec: +g('#qzSec').value, prz: [+g('#qzP0').value, +g('#qzP1').value, +g('#qzP2').value], rest: +g('#qzR').value, chOn: g('#qzCh').checked, skin: g('#qzSk').value, th: g('#qzTh') ? g('#qzTh').value : undefined }, 'Saqlandi'); });
      on('#qzNum', function () { var v = prompt('Kombinatsiyalar raqamlari (masalan: 12, 15-20):', ''); if (!v) return; api('/api/quiz/nums', { nums: v }).then(function (d) { qm = d.error || ('Qo‘shildi: ' + d.add + ' ta' + (d.bad ? ' · yechimi o‘qilmadi: ' + d.bad : '')); ld(); }); });
      on('#qzTest', function () { post('/api/quiz/test', {}, 'Sinov savoli botda sizga yuborildi'); });
      on('#qzNow', function () { if (!confirm('Viktorina hozir barcha guruhlarda boshlansinmi?')) return; post('/api/quiz/now', {}, 'Boshlandi'); });
      on('#qzStop', function () { if (!confirm('Viktorina to‘xtatilib, natija e’lon qilinsinmi?')) return; post('/api/quiz/stop', {}, 'To‘xtatildi'); });
      Array.prototype.forEach.call(ov.querySelectorAll('[data-qu],[data-qd],[data-qx],[data-qo],[data-qt]'), function (b) {
        b.onclick = function () {
          var id = b.getAttribute('data-qu') || b.getAttribute('data-qd') || b.getAttribute('data-qx') || b.getAttribute('data-qo') || b.getAttribute('data-qt');
          if (b.hasAttribute('data-qt')) return post('/api/quiz/test', { id: id }, 'Sinov savoli botda sizga yuborildi');
          if (b.hasAttribute('data-qo')) { var x = Q.q.filter(function (y) { return y.id === id; })[0]; var v = prompt('Noto‘g‘ri variantlar, vergul bilan (masalan: g5-f6, h6-g7). Bo‘sh qoldirsangiz — avtomatik:', x && x.man ? x.w.join(', ') : ''); if (v === null) return; return post('/api/quiz/opts', { id: id, opts: v.split(',') }, 'Saqlandi'); }
          post('/api/quiz/mv', { id: id, d: b.hasAttribute('data-qu') ? -1 : b.hasAttribute('data-qd') ? 1 : 0 });
        };
      });
    }
    dr(); ld();
  }
  function head(t, extra) {
    return '<div style="display:flex;justify-content:space-between;align-items:center;font-size:20px;font-weight:700;margin-bottom:12px"><span>' + t + '</span><span>' + (extra || '') + '<button id="pzBack" style="' + BG + '">⬅️</button></span></div>';
  }
  function boardHtml(b, o) {
    o = o || {}; pzSkinCss();
    var F = 'abcdefgh', h = '<div id="pzB" class="pzBd" style="width:min(94vw,460px);aspect-ratio:1;margin:0 auto;display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);border-radius:8px;overflow:hidden">', r, c;
    for (r = 0; r < 8; r++) for (c = 0; c < 8; c++) {
      var dark = (r + c) % 2 === 1, p = b[r][c], sel = !!(o.sel && o.sel[0] === r && o.sel[1] === c);
      var dot = (o.hl || []).some(function (x) { return x[0] === r && x[1] === c; }) ? '<i class="pzDot"></i>' : '';
      h += '<div data-r="' + r + '" data-c="' + c + '" class="pzSq ' + (dark ? 'd' : 'l') + (sel ? ' sel' : '') + '">' + dot +
        (c === 0 ? '<span class="pzC rk">' + (8 - r) + '</span>' : '') + (r === 7 ? '<span class="pzC fl">' + F[c] + '</span>' : '');
      if (p) h += '<div class="pzPc ' + (p === 1 || p === 3 ? 'w' : 'b') + '">' + (p > 2 ? '<span class="kg">♛</span>' : '') + '</div>';
      h += '</div>';
    }
    return h + '</div>';
  }
  // ♟ chess.com darajasidagi masala ekrani: yashil doska, 3D toshlar, yuqori panel, pastki tugmalar
  function pzSkinCss() {
    if (document.getElementById('pzSkinCss')) return;
    var CARD = 'var(--spCard,rgba(255,255,255,.07))', LINE = 'var(--spLine,rgba(255,255,255,.11))', MUTE = 'var(--spMute,#c9c9d6)';
    var st = document.createElement('style'); st.id = 'pzSkinCss';
    st.textContent =
      // doska
      '.pzBd{box-shadow:0 14px 30px rgba(0,0,0,.6),0 0 0 1px rgba(0,0,0,.35)}' +
      '.pzSq{position:relative;display:flex;align-items:center;justify-content:center}.pzSq.l{background:#ebecd0}.pzSq.d{background:#739552}' +
      '.pzSq.sel{background-image:linear-gradient(rgba(255,255,51,.5),rgba(255,255,51,.5))}' +
      '.pzDot{position:absolute;width:30%;height:30%;border-radius:50%;background:rgba(0,0,0,.2);z-index:3;pointer-events:none}' +
      '.pzC{position:absolute;font:800 11px/1 system-ui,sans-serif;pointer-events:none;z-index:1}.pzC.rk{top:3px;left:4px}.pzC.fl{bottom:3px;right:4px}.pzSq.d .pzC{color:#ebecd0}.pzSq.l .pzC{color:#739552}' +
      // 3D toshlar
      '.pzPc{position:relative;width:82%;height:82%;border-radius:50%;z-index:2}' +
      '.pzPc.w{background:radial-gradient(circle at 50% 32%,#fff 0,#f4efe4 45%,#d6cdb9 100%);box-shadow:inset 0 -4px 0 rgba(0,0,0,.16),inset 0 2px 0 rgba(255,255,255,.9),0 3px 0 #a99f8b,0 6px 8px rgba(0,0,0,.45)}' +
      '.pzPc.b{background:radial-gradient(circle at 50% 32%,#666 0,#2b2b2b 50%,#0e0e0e 100%);box-shadow:inset 0 -4px 0 rgba(0,0,0,.5),inset 0 2px 0 rgba(255,255,255,.16),0 3px 0 #000,0 6px 8px rgba(0,0,0,.55)}' +
      '.pzPc::before{content:"";position:absolute;inset:19%;border-radius:50%;box-shadow:inset 0 0 0 2px rgba(0,0,0,.10),0 1px 0 rgba(255,255,255,.55)}.pzPc.b::before{box-shadow:inset 0 0 0 2px rgba(255,255,255,.10),0 1px 0 rgba(0,0,0,.6)}' +
      '.pzPc .kg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:clamp(16px,5vw,24px);color:#f5b72b;text-shadow:0 1px 0 #7a5200,0 0 6px rgba(245,183,43,.6)}' +
      // ekran
      '#spPz.pzSk{padding:12px 10px 18px!important}' +
      '#spPz .pzHdr{display:flex;align-items:center;gap:10px;margin:2px 2px 10px;text-align:left}' +
      '#spPz .pzHdr #pzBack,#spPz .pzHdr .pzMu{width:44px;height:44px;flex:none;margin:0!important;padding:0!important;border-radius:14px!important;background:' + CARD + '!important;border:1px solid ' + LINE + '!important;color:#fff!important;font-size:21px!important;line-height:1;display:flex;align-items:center;justify-content:center}' +
      '#spPz .pzHdr .pzMu{color:#ffe9a8!important;font-size:18px!important}' +
      '#spPz .pzTt{flex:1;min-width:0}#spPz .pzTt b{display:block;font-size:19px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#spPz .pzTt small{display:block;margin-top:2px;font-size:12.5px;font-weight:600;color:' + MUTE + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#spPz .pzTt .pzPb{display:block;height:4px;margin-top:5px;max-width:180px;border-radius:2px;overflow:hidden;background:rgba(255,255,255,.12)}#spPz .pzTt .pzPb i{display:block;height:100%;border-radius:2px;background:linear-gradient(90deg,#9bd462,#5d8a2f)}' +
      '#spPz .pzHdr #pzTm{flex:none;margin:0!important;padding:9px 12px;border-radius:12px;font-size:16px!important;font-weight:800!important;background:' + CARD + ';border:1px solid ' + LINE + ';font-variant-numeric:tabular-nums}' +
      'body:has(#spPz .pzHdr) #pzhFab{display:none!important}' +
      '#spPz .pzSide{display:flex;align-items:center;gap:10px;margin:0 2px 10px!important;padding:8px 12px;border-radius:14px;background:' + CARD + ';border:1px solid ' + LINE + ';text-align:left}' +
      '#spPz .pzSide .pc{width:26px;height:26px;border-radius:50%;flex:none}' +
      '#spPz .pzSide .pc.w{background:radial-gradient(circle at 50% 35%,#fff,#ece6d8 55%,#cfc6b3);box-shadow:inset 0 -3px 0 rgba(0,0,0,.18),0 2px 3px rgba(0,0,0,.4)}' +
      '#spPz .pzSide .pc.b{background:radial-gradient(circle at 50% 35%,#5c5c5c,#262626 55%,#0d0d0d);box-shadow:inset 0 -3px 0 rgba(0,0,0,.45),inset 0 2px 0 rgba(255,255,255,.15),0 2px 3px rgba(0,0,0,.5)}' +
      '#spPz .pzSide .t{flex:1;min-width:0}#spPz .pzSide .t b{display:block;font-size:16px}#spPz .pzSide .t small{display:block;margin-top:1px;font-size:12px;color:' + MUTE + '}' +
      '#spPz .pzSide .lv{flex:none;padding:5px 10px;border-radius:99px;border:1px solid;font-size:12px;font-weight:800}' +
      '#spPz .pzSide .lv.e{color:#bbf7d0;background:rgba(34,197,94,.16);border-color:rgba(34,197,94,.5)}#spPz .pzSide .lv.m{color:#fde68a;background:rgba(245,158,11,.16);border-color:rgba(245,158,11,.5)}#spPz .pzSide .lv.h{color:#fecaca;background:rgba(239,68,68,.16);border-color:rgba(239,68,68,.5)}' +
      '#spPz.pzSk #pzB{width:min(100%,520px)!important}' +
      '#spPz .pzMsg{margin:12px 2px 0!important;font-weight:700}#spPz .pzMsg:not(:empty){padding:10px 12px;border-radius:14px;background:' + CARD + ';border:1px solid ' + LINE + '}#spPz .pzMsg:empty{display:none}' +
      '#spPz .pzTools{display:grid;grid-template-columns:repeat(auto-fit,minmax(60px,1fr));gap:6px;margin-top:12px}' +
      '#spPz .pzTools button{display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:5px;min-width:0;margin:0!important;padding:10px 4px!important;border-radius:14px!important;font-size:11.5px!important;font-weight:700;color:#efe6da!important;background:' + CARD + '!important;border:1px solid ' + LINE + '!important}' +
      '#spPz .pzTools .i{font-size:20px;line-height:1}' +
      '#spPz .pzMain{margin:10px 0 0}#spPz .pzMain .pzWrap{display:block;margin:0}#spPz .pzMain .pzO{display:none}' +
      '#spPz .pzMain #pzNext{display:block;width:100%;margin:0!important;padding:16px!important;border-radius:14px!important;font-size:18px!important;font-weight:800!important;color:#fff!important;background:#81b64c!important;box-shadow:0 5px 0 #45753c!important;animation:none!important}' +
      '#spPz .pzAdm{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:12px}#spPz .pzAdm button{margin:0!important;padding:7px 10px!important;font-size:12px!important;border-radius:10px!important;background:rgba(0,0,0,.35)!important;color:' + MUTE + '!important}';
    document.head.appendChild(st);
  }
  // masala o‘yin ko‘rinishini yangi tartibga keltiradi (elementlar ko‘chiriladi — id va tugmalar o‘zgarmaydi)
  function pzSkin(ov) {
    var bd = ov.querySelector('#pzB'), kids = [].slice.call(ov.children); if (!bd || kids.length < 3) return;
    pzSkinCss(); ov.classList.add('pzSk');
    var hdr = kids[0], info = kids[1], tm = ov.querySelector('#pzTm'), back = ov.querySelector('#pzBack');
    var tsp = hdr.querySelector('span'), title = tsp ? tsp.textContent.replace(/^🧩\s*/, '') : '';
    var prog = kids.filter(function (k) { return /^\s*\d+\s*\/\s*\d+\s*$/.test(k.textContent) || /^📗 Kunlik masala \d+ \/ \d+/.test(k.textContent.trim()); })[0];
    var pm = prog && /(\d+)\s*\/\s*(\d+)/.exec(prog.textContent), daily = prog && /Kunlik masala/.test(prog.textContent);
    var top = document.createElement('div'); top.className = 'pzHdr';
    if (back) { back.textContent = '←'; top.appendChild(back); }
    var tt = document.createElement('div'); tt.className = 'pzTt';
    tt.innerHTML = '<b>' + esc(title) + '</b><small>' + (pm ? esc(daily ? prog.textContent.replace(/^📗\s*/, '').trim() : 'Masala ' + pm[1] + ' / ' + pm[2]) : '') + '</small>' +
      (pm ? '<span class="pzPb"><i style="width:' + Math.max(2, Math.round(pm[1] * 100 / pm[2])) + '%"></i></span>' : '');
    top.appendChild(tt);
    // 🎵 musiqa tugmasi tepada (pastdagi suzuvchi tugma shu ekranda yashiriladi va shu tugma orqali boshqariladi)
    var fab = document.getElementById('pzhFab'), mu = document.createElement('button'); mu.className = 'pzMu'; mu.setAttribute('aria-label', 'Musiqa');
    mu.textContent = (fab && fab.textContent) || '🎵';
    mu.onclick = function () { var f = document.getElementById('pzhFab'); if (f) { f.click(); mu.textContent = f.textContent; } };
    top.appendChild(mu); setTimeout(function () { var f = document.getElementById('pzhFab'); if (f && mu.isConnected) mu.textContent = f.textContent || '🎵'; }, 900);
    if (tm) top.appendChild(tm);
    ov.insertBefore(top, ov.firstChild); if (hdr.parentNode) hdr.remove();
    var it = info.textContent, parts = it.split('·').map(function (x) { return x.trim(); }), white = /Oq yuradi/.test(it);
    var lvl = (parts[1] || '').replace(/^[^0-9A-Za-zА-Яа-яЁёʻ‘’'O]+/, '').trim(), more = parts.slice(2).join(' · ');
    var lc = /Oson|Sodda|Yengil|^[23]-daraja|Durang/i.test(lvl) ? 'e' : /Qiyin|Murakkab|^MS$|^GM$/i.test(lvl) ? 'h' : 'm';
    info.className = 'pzSide'; info.removeAttribute('style');
    info.innerHTML = '<span class="pc ' + (white ? 'w' : 'b') + '"></span><span class="t"><b>' + (white ? 'Oq yuradi' : 'Qora yuradi') + '</b><small>' + (more ? esc(more) : 'Eng yaxshi yurishni toping') + '</small></span>' + (lvl ? '<span class="lv ' + lc + '">' + esc(lvl) + '</span>' : '');
    var msgEl = kids.filter(function (k) { return /min-height:28px/.test(k.getAttribute('style') || ''); })[0]; if (msgEl) msgEl.className = 'pzMsg';
    if (prog) prog.remove();
    var tools = document.createElement('div'); tools.className = 'pzTools';
    [['pzH', '💡', 'Ko‘rsatma'], ['pzR', '🔄', 'Qayta'], ['pzPrev', '⬅️', 'Oldingi'], ['pzS', '📤', 'Yuborish'], ['pzXR', '⚠️', 'Xato bor']].forEach(function (x) {
      var bt = ov.querySelector('#' + x[0]); if (!bt) return; bt.innerHTML = '<span class="i">' + x[1] + '</span><span>' + x[2] + '</span>'; tools.appendChild(bt);
    });
    var main = document.createElement('div'); main.className = 'pzMain';
    var nx = ov.querySelector('#pzNext'); if (nx) { var wrap = nx.closest('.pzWrap') || nx, wp = wrap.parentNode; nx.textContent = 'Keyingi masala →'; main.appendChild(wrap); if (wp && wp !== ov && !wp.children.length) wp.remove(); }
    var adm = document.createElement('div'); adm.className = 'pzAdm';
    ['pzE', 'pzN', 'pzD', 'pzQz', 'pzRl'].forEach(function (id) { var bt = ov.querySelector('#' + id); if (bt) adm.appendChild(bt); });
    ov.appendChild(tools); if (main.children.length) ov.appendChild(main); if (adm.children.length) ov.appendChild(adm);
  }
  function bindBoard(fn) {
    var e = ov.querySelector('#pzB'); if (!e) return;
    e.onclick = function (ev) { var c = ev.target.closest('[data-r]'); if (c) fn(Number(c.getAttribute('data-r')), Number(c.getAttribute('data-c'))); };
  }

  function open() {
    activeTopic = null; curBook = null; hub = !pending; view = '';
    var old = document.getElementById('spPz'); if (old) old.remove();
    ov = document.createElement('div'); ov.id = 'spPz';
    ov.style.cssText = 'position:fixed;left:0;right:0;top:0;bottom:64px;z-index:9500;background:#0b0e1a;color:#fff;overflow-y:auto;padding:14px;box-sizing:border-box;font-family:inherit;text-align:center';
    document.body.appendChild(ov);
    load();
  }
  function close() { activeTopic = null; window.__pzTok = (window.__pzTok || 0) + 1; curLv = 0; curFo = ''; curLv = 0; MG.on = false; MG.sel = []; var _mb = document.getElementById('pzMgBar'); if (_mb) _mb.remove(); if (ov) ov.remove(); }
  function load() {
    ov.innerHTML = head('🧩 Masalalar') + '<div style="padding:30px;opacity:.7">Yuklanmoqda…</div>';
    on('#pzBack', close);
    api('/api/puzzles').then(function (d) {
      if (d.error) { ov.innerHTML = head('🧩 Masalalar') + (window.spOpenLogin ? '<div style="margin:40px auto;max-width:300px"><b style="display:block;font-size:19px;margin-bottom:8px">Masalalar hisob bilan ochiladi</b><div style="opacity:.8;line-height:1.45;margin-bottom:18px">Yechganlaringiz va tangalaringiz saqlanadi. Kirish bepul.</div><button id="pzLogin" style="width:100%;min-height:50px;border:0;border-radius:14px;background:#5f9a2f;color:#fff;font:700 17px system-ui,sans-serif">Kirish</button></div>' : '<div style="padding:30px">Telegram orqali kiring</div>'); on('#pzBack', close); on('#pzLogin', function () { close(); window.spOpenLogin(); }); return; }
      delete d.etl;   // ♔ etyudlar bo'limi olib tashlandi
      S = d; var _pid = pending; pending = null; var _pz = _pid && S.list.filter(function (x) { return x.id === _pid; })[0]; if (_pz) play(_pz); else list();
    }).catch(function () { ov.innerHTML = head('🧩 Masalalar') + '<div style="padding:30px">Server bilan aloqa yo‘q</div>'; on('#pzBack', close); });
  }
  var curLv = 0, curFo = '', edLv = 0, edFolder = '';
  var shelf = 's', curBook = null; try { shelf = localStorage.getItem('pzShelf') || 's'; } catch (e) {}   // 📚 kutubxona: tanlangan javon (s/m/e/f) va ochiq kitob
  var hub = 0, view = '';
  // Thematic lessons reuse the existing puzzle player and persistent solved IDs.
  var activeTopic = null;
  function topicArr(t) {
    var by = byId();
    return (t.ids || []).map(function(id) { return by[id]; }).filter(Boolean);
  }
  function topicCancel() {
    window.__pzTok = (window.__pzTok || 0) + 1;
    window.__advRet = null; window.__pzMapKey = undefined;
    curBook = null; curLv = 0; curFo = ''; dayIds = null; hub = 0; shelf = ''; view = '';
  }
  function topicDiagram(s) {
    var b = blank();
    String(s).split(/\s+/).forEach(function(x) { var m=/^(?:([wb]k?):)?([a-h])([1-8])$/.exec(x); if(m)b[8-Number(m[3])][m[2].charCodeAt(0)-97]=({w:1,b:2,wk:3,bk:4})[m[1]]||1; });
    return '<div style="min-width:0;flex:1;max-width:180px">' + pzMini(b, 0) + '</div>';
  }
  function topicList() {
    topicCancel(); activeTopic = null; pzCss();
    var ts=S.topics || [], h=head('Kombinatsiyalar');
    h+='<div style="text-align:left;margin:8px 0 18px;opacity:.78">Mavzular bo‘yicha nazariya va amaliy mashqlar</div>';
    ts.forEach(function(t,i){var a=topicArr(t), d=nDone(a), n=t.ids.length, pc=n?Math.round(100*d/n):0;
      h+='<button data-topic="'+i+'" style="width:100%;text-align:left;border:1px solid #343965;background:#161a3a;color:#fff;border-radius:16px;padding:15px;margin:0 0 12px;font:inherit"><b style="display:block;font-size:17px">'+esc(t.title)+'</b><small style="display:block;margin:7px 0;opacity:.8">'+n+' ta masala · '+d+'/'+n+' yechildi'+(d===n&&n?' · ✓ Tugatildi':'')+'</small><span style="display:block;height:5px;background:#343965;border-radius:6px;overflow:hidden"><i style="display:block;height:100%;background:#59bd69;width:'+pc+'%"></i></span></button>';
    });
    if(!ts.length)h+='<p>Hozircha mavzu yo‘q.</p>';
    if(S.admin&&!userView())h+='<button id="pzTopicNew" style="'+BS+'">+ Yangi mavzu</button>';
    ov.innerHTML=h;ov.scrollTop=0;
    on('#pzBack',function(){activeTopic=null;list();});
    on('#pzTopicNew',function(){topicEditor(null);});
    Array.prototype.forEach.call(ov.querySelectorAll('[data-topic]'),function(e){e.onclick=function(){topicView(ts[Number(e.getAttribute('data-topic'))]);};});
  }
  function topicView(t) {
    if(!t)return topicList();
    topicCancel(); activeTopic=t; pzCss();
    var arr=topicArr(t), n=t.ids.length, d=nDone(arr), missing=arr.length!==n;
    var h=head('Mavzu')+'<div style="max-width:520px;margin:auto;text-align:left;padding:6px 0 26px"><div style="display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin:14px 0 22px">'+(t.diagrams||[]).map(topicDiagram).join('')+'</div>';
    h+='<h2 style="font-size:25px;line-height:1.25;margin:0 0 16px">'+esc(t.title)+'</h2><p style="font-size:16px;line-height:1.65;white-space:pre-wrap;opacity:.9">'+esc(t.description)+'</p>';
    h+='<div style="display:flex;justify-content:space-between;margin:20px 0 7px"><b>'+n+' ta masala</b><span>'+d+'/'+n+' bajarildi</span></div><div style="height:7px;background:#343965;border-radius:7px;overflow:hidden"><i style="display:block;height:100%;width:'+(n?Math.round(100*d/n):0)+'%;background:#59bd69"></i></div>';
    if(missing)h+='<p style="color:#fbbf24">Ayrim masalalar mavjud emas. Admin mavzuni tahrirlashi kerak.</p>';
    else if(n)h+='<button id="pzTopicStart" style="'+BS+';display:block;width:100%;margin:20px 0 16px;padding:14px;background:#218844;font-weight:bold">'+(d===n?'QAYTA MASHQ QILISH':d?'DAVOM ETTIRISH':'BOSHLASH')+'</button>';
    if(d===n&&n&&!missing)h+='<p style="color:#86efac;font-weight:bold">✓ Mavzu tugatildi!</p>';
    h+='<div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px">';
    t.ids.forEach(function(id,i){var p=byId()[id], ok=(S.solved||[]).indexOf(id)>=0;h+='<button '+(p&&!missing?'data-topic-p="'+i+'"':'disabled')+' style="'+BG+';margin:0;padding:12px 2px'+(ok?';background:#218844':'')+'">'+(ok?'✓ ':'')+(i+1)+'</button>';});
    h+='</div>';
    if(S.admin&&!userView())h+='<button id="pzTopicEdit" style="'+BG+';margin-top:18px">Mavzuni tahrirlash</button>';
    ov.innerHTML=h+'</div>';ov.scrollTop=0;
    on('#pzBack',topicList);
    on('#pzTopicStart',function(){var p=arr.find(function(x){return (S.solved||[]).indexOf(x.id)<0;})||arr[0];if(p)play(p);});
    on('#pzTopicEdit',function(){topicEditor(t);});
    Array.prototype.forEach.call(ov.querySelectorAll('[data-topic-p]'),function(e){e.onclick=function(){var p=byId()[t.ids[Number(e.getAttribute('data-topic-p'))]];if(p)play(p);};});
  }
  function topicEditor(t) {
    if(!S.admin||userView())return topicList();
    topicCancel();activeTopic=null;
    var ids=t?t.ids.slice():[], h=head(t?'Mavzuni tahrirlash':'Yangi mavzu')+
      '<div style="text-align:left;max-width:520px;margin:auto"><label>Mavzu nomi<input id="pzTTitle" maxlength="100" style="display:block;width:100%;box-sizing:border-box;margin:6px 0 14px;padding:10px;font:inherit" value="'+esc(t?t.title:'')+'"></label>'+
      '<label>Nazariy tushuntirish<textarea id="pzTDesc" maxlength="1500" rows="4" style="display:block;width:100%;box-sizing:border-box;margin:6px 0 14px;padding:10px;font:inherit">'+esc(t?t.description:'')+'</textarea></label>'+
      '<label>Diagrammalar (a1 b2 c3 yoki w:c3 b:c5; damka: wk:a1 bk:g3)<textarea id="pzTDiag" rows="3" style="display:block;width:100%;box-sizing:border-box;margin:6px 0 14px;padding:10px;font:inherit">'+esc(t?(t.diagrams||[]).join('\n'):'')+'</textarea></label>'+
      '<b>Tanlangan masalalar (tartib bo‘yicha)</b><div id="pzTSelected" style="margin:8px 0"></div><label>Masalani ID yoki nomi bo‘yicha topish<input id="pzTSearch" style="display:block;width:100%;box-sizing:border-box;margin:6px 0;padding:10px;font:inherit"></label><div id="pzTResults"></div><p id="pzTErr" role="status"></p><button id="pzTSave" style="'+BS+';width:100%">Saqlash</button></div>';
    ov.innerHTML=h;ov.scrollTop=0;
    function selected(){
      var a=ov.querySelector('#pzTSelected');a.innerHTML=ids.map(function(id,i){var p=byId()[id];return '<div style="display:flex;align-items:center;gap:4px;margin:4px 0"><span style="flex:1">'+(i+1)+'. '+esc(p?p.title:id)+'</span><button data-tu="'+i+'" '+(i?'':'disabled')+'>↑</button><button data-td="'+i+'" '+(i<ids.length-1?'':'disabled')+'>↓</button><button data-tr="'+i+'">×</button></div>';}).join('')||'Hali tanlanmagan';
      ['tu','td','tr'].forEach(function(k){Array.prototype.forEach.call(a.querySelectorAll('[data-'+k+']'),function(e){e.onclick=function(){var i=Number(e.getAttribute('data-'+k));if(k==='tr')ids.splice(i,1);else {var j=i+(k==='tu'?-1:1);if(j>=0&&j<ids.length){var tmp=ids[i];ids[i]=ids[j];ids[j]=tmp;}}selected();search();};});});
    }
    function search(){var q=ov.querySelector('#pzTSearch').value.trim().toLowerCase(), a=ov.querySelector('#pzTResults');if(!q){a.innerHTML='';return;}
      var ps=S.list.filter(function(p){return ids.indexOf(p.id)<0&&(String(p.id).toLowerCase().indexOf(q)>=0||String(p.title).toLowerCase().indexOf(q)>=0);}).slice(0,30);
      a.innerHTML=ps.map(function(p,i){return '<button data-ta="'+i+'" style="'+BG+';display:block;text-align:left;width:100%">'+esc(p.title)+' · '+esc(p.folder||'')+' · '+esc(p.id)+'</button>';}).join('')||'Topilmadi';
      Array.prototype.forEach.call(a.querySelectorAll('[data-ta]'),function(e){e.onclick=function(){if(ids.length<100)ids.push(ps[Number(e.getAttribute('data-ta'))].id);selected();search();};});
    }
    ov.querySelector('#pzTSearch').oninput=search;selected();
    on('#pzBack',function(){if(t)topicView(t);else topicList();});
    on('#pzTSave',function(){var btn=ov.querySelector('#pzTSave'),err=ov.querySelector('#pzTErr');btn.disabled=true;
      api('/api/puzzle/topic',{id:t?t.id:'',title:ov.querySelector('#pzTTitle').value,description:ov.querySelector('#pzTDesc').value,diagrams:ov.querySelector('#pzTDiag').value.split(/\n/),ids:ids.slice()}).then(function(d){if(!document.body.contains(btn))return;if(!d||!d.ok){err.textContent=(d&&d.error)||'Saqlanmadi';btn.disabled=false;return;}S.topics=d.topics;topicList();}).catch(function(){if(document.body.contains(btn)){err.textContent='Server bilan aloqa yo‘q';btn.disabled=false;}});
    });
  }
  function hubSoon(n) { var t = '🚧 ' + n + ' tez orada qo‘shiladi!'; if (tg && tg.showAlert) tg.showAlert(t); else alert(t); }
  function dailyPz() { var L = S.list || []; if (!L.length) return null; if (S.dayPz) { var x = L.filter(function (p) { return p.id === S.dayPz; })[0]; if (x) return x; } return L[Math.floor((Date.now() + 18e6) / 864e5) % L.length]; }   // kunini server tanlaydi (tanga tartibdan ozod)
  function hubView() {
    window.__pzMapKey = undefined;
    var go = function () {
      var dp = dailyPz();
      window.pzHub({
        ov: ov, coins: (S.coins != null ? S.coins : (S.bal != null ? S.bal : null)),
        dailyDone: !!(dp && (S.solved || []).indexOf(dp.id) >= 0),
        back: close, soon: hubSoon,
        daily: function () { var p = dailyPz(); if (!p) { hubSoon('Masalalar'); return; } hub = 0; view = ''; curBook = null; play(p); },
        custom: function () { hub = 0; view = 'custom'; list(); },
        solve: function () { hub = 0; view = ''; list(); },
        map: function () { hub = 0; view = 'map'; curFo = ''; curLv = 0; list(); }
      });
    };
    if (window.pzHub) go();
    else { var sc = document.createElement('script'); sc.src = '/pzhub.js?v=18'; sc.onload = go; sc.onerror = function () { hub = 0; list(); }; document.head.appendChild(sc); }
  }
  var CARD = 'text-align:left;background:#161a3a;border:1px solid #262b5a;border-radius:16px;padding:12px;margin-bottom:10px;cursor:pointer';
  function lvOf(p) { return [1, 2, 3].indexOf(p.level) >= 0 ? p.level : 1; }
  function foOf(p) { return (p.folder && (S.folders || []).indexOf(p.folder) >= 0) ? p.folder : ''; }
  function nDone(arr) { return arr.filter(function (p) { return (S.solved || []).indexOf(p.id) >= 0; }).length; }
  function cleanName(t) { return String(t || '').replace(/[<>]/g, '').trim().slice(0, 30); }
  function newPz(lv, fo) { edLv = lv || 0; edFolder = fo || ''; editor(); }
  function topBtns() { return '<button id="pzTop" style="' + BG + '">🏆 TOP</button>' + (S.admin ? '<button id="pzNew" style="' + BS + '">➕ Yangi</button><button id="pzQzP" style="' + BG + '">Viktorina</button>' : ''); }
  function moveDlg(p) {
    var fl = S.folders || [];
    var t = prompt('Papka nomi (bo‘sh qoldirsangiz papkadan chiqariladi).\nMavjud: ' + (fl.join(', ') || 'yo‘q'), foOf(p));
    if (t === null) return;
    t = cleanName(t);
    var go = function () { api('/api/puzzle/move', { id: p.id, folder: t }).then(function () { load(); }); };
    if (t && fl.indexOf(t) < 0) api('/api/puzzle/folder', { name: t }).then(go); else go();
  }
  // 🗺 Yangi sarguzasht xaritasi (sarguzasht.js): har kitob — o'lka, har 10 masala — bekat, oxiri — qal'a
  function advBooks() {
    var B = pzBooks(), o = { e: [] }, h36 = function (s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
    ranks().forEach(function (r) { var L = []; for (var i = 0, k = 0; i < r.arr.length; i += 100, k++) L.push({ key: r.key + '_' + k, kind: 'r', land: 1, rk: r.key, n: k + 1, title: r.title, from: i + 1, arr: r.arr.slice(i, i + 100) }); o[r.key] = L; });   // o'lka — daraja ichida 100 ta masala
    B.e.forEach(function (b) { o.e.push(Object.assign({}, b, { key: 'e' + h36(b.f || '') + '_' + b.k })); });
    return o;
  }
  function advOpen(land) {
    window.__advRet = null; window.__pzMapKey = undefined; hub = 0; view = 'map'; curFo = ''; curLv = 0; curBook = null;
    var go = function () {
      var bk = null;
      window.spAdv.open({ ov: ov, S: S, api: api, tg: tg, admin: !!S.admin && !userView(), land: land, cached: !!land, rankOpen: rankOpen, rkUnlock: unlockN(),
        books: function () { return bk || (bk = advBooks()); },
        play: function (p, b, ret) { curBook = b; window.__advRet = ret; window.__pzMapKey = undefined; play(p); },
        back: function () { window.__advRet = null; hub = 1; view = ''; list(); },
        enter: function () { window.__advRet = null; hub = 0; view = 'map'; curBook = null; },
        coins: function (n) { if (S.coins != null) S.coins += n; if (S.bal != null) S.bal += n; } });
    };
    var need = [];
    if (!window.spPzMap) need.push('/pzmapview.js?v=8');
    if (!window.spAdv) need.push('/sarguzasht.js?v=1');
    if (!need.length) return go();
    ov.innerHTML = '<div style="padding:40px;opacity:.7">Xarita yuklanmoqda…</div>';
    var left = need.length; need.forEach(function (src) { var sc = document.createElement('script'); sc.src = src; sc.onload = sc.onerror = function () { if (--left === 0) { if (window.spAdv) go(); else { ov.innerHTML = head('Xarita') + '<div style="padding:30px">Yuklanmadi</div>'; on('#pzBack', function () { hub = 1; view = ''; list(); }); } } }; document.head.appendChild(sc); });
  }
  // 🗺 Sarguzasht xaritasi (pzmapview.js): har 10 masala — bitta manzara, odamcha yechilgan masaladan keyingisiga qadam bosadi
  function mapJs(cb) {
    if (window.spPzMap) return window.spPzMap.load(cb);
    var sc = document.createElement('script'); sc.src = '/pzmapview.js?v=8';
    sc.onload = function () { window.spPzMap.load(cb); }; sc.onerror = function () {}; document.head.appendChild(sc);
  }
  // umumiy xarita tartibi: papkalar ketma-ket (Kombinatsiyalar → …), keyin papkasizlar
  // Bosh xarita — faqat Kombinatsiyalar (papkasiz, o'zi alohida turadi)
  var MAINF = 'Kombinatsiyalar';
  function mainOrder() {
    var o = S.list.filter(function (p) { return foOf(p) === MAINF; });
    if (o.length) return o;
    (S.folders || []).forEach(function (f) { S.list.forEach(function (p) { if (foOf(p) === f) o.push(p); }); });
    S.list.forEach(function (p) { if (!foOf(p)) o.push(p); });
    return o;
  }
  function heroSet() { if (window.spPzMap && window.spPzMap.setHero) window.spPzMap.setHero(S.heroAv, (S.solved || []).length, function (av) { S.heroAv = av; api('/api/pzmap/hero', { av: av }); }); }
  function pzMap(arr, key) {
    var sv = S.solved || [], n = arr.length, d = 0;
    var it = arr.map(function (p) { var ok = sv.indexOf(p.id) >= 0; if (ok) d++; return { i: S.list.indexOf(p), done: ok }; });
    var pc = n ? Math.round(d / n * 100) : 0;
    var h = '<div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:24px">' + d + '<span style="font-size:13px;opacity:.6"> / ' + n + ' yechildi</span></b><span style="opacity:.7">' + pc + '%</span></div>';
    if (!n) return h;
    heroSet();
    h += '<div id="pzMapBox">' + (window.spPzMap ? window.spPzMap.html(it, key, S.admin) : '<div style="height:min(66vh,620px);margin:10px 0;border-radius:18px;background:#0b1a33"></div>') + '</div>';
    if (!key) h += '<button id="pzGo" style="width:100%;padding:16px;border:0;border-radius:14px;background:#6fae3d;color:#fff;font-size:20px;font-weight:700;margin-bottom:14px;box-shadow:0 5px 0 #4b7f27">▶ Masalalar yechish</button>';
    var me = ov;
    setTimeout(function () {
      mapJs(function () {
        var bx = me.querySelector('#pzMapBox'); if (!bx || !document.body.contains(bx)) return;
        heroSet(); bx.innerHTML = window.spPzMap.html(it, key, S.admin);
        Array.prototype.forEach.call(bx.querySelectorAll('[data-pz]'), function (e) {
          e.onclick = function () {
            var i = Number(e.getAttribute('data-pz'));
            var c = key ? me.querySelector('[data-i="' + i + '"]') : null;   // papkada — kartani bosish (qulf qoidalari saqlanadi)
            window.__pzMapKey = key; if (c) c.click(); else if (S.list[i]) play(S.list[i]);
          };
        });
        window.spPzMap.after(bx, key, function () { list(); }, function () {
          // masala yechilgandan keyin: odamcha yetib borgach keyingi masala o'zi ochiladi
          if (!window.__pzAuto) return; window.__pzAuto = 0;
          var nx = null; for (var q = 0; q < arr.length; q++) if (sv.indexOf(arr[q].id) < 0 && (S.solved || []).indexOf(arr[q].id) < 0) { nx = arr[q]; break; }
          if (nx) { window.__pzMapKey = key; play(nx); }
        });
      });
    }, 0);
    return h;
  }
  function list() {
    window.__advRet = null;
    { var _mb0 = document.getElementById('pzMgBar'); if (_mb0) _mb0.remove(); }
    if (hub && !curLv && !curFo && !window.__pzPF) return hubView();
    if (window.__pzPF) { var _pf = window.__pzPF; window.__pzPF = ''; if ((S.folders || []).indexOf(_pf) >= 0) { curFo = _pf; curLv = 0; } }
    if (curFo && (S.folders || []).indexOf(curFo) < 0) curFo = '';
    if (curLv || curFo) return items();
    if (window.__advStart) { window.__advStart = false; view = 'map'; hub = 0; curFo = ''; }
    var fl = S.folders || [], _mapV = view === 'map', h;
    if (_mapV) return advOpen();
    if (_mapV) {
      h = head(view === 'custom' ? '🎨 Maxsus masalalar' : '🗺 Xarita', topBtns()) + '<div style="font-weight:800;font-size:18px;margin:2px 0 6px">🗺 ' + MAINF + '</div>' + pzMap(mainOrder(), '');
    } else {
      // ---- darajalar: «Darajangiz», «Davom ettirish», 6 daraja; Etyudlar, Durang va (admin) To'plamlar — alohida bo'limlar
      pzCss(); rkCss();
      var mix = S.list.filter(function (p) { return !foOf(p); }), all = [];
      fl.forEach(function (f, i) { all.push({ f: f, i: i, arr: S.list.filter(function (p) { return foOf(p) === f; }) }); });
      if (mix.length) all.push({ f: '', i: -1, arr: mix });
      all = all.filter(function (x) { return x.arr.length || S.admin; });
      var solvedN = (S.solved || []).length, AD = S.admin && !userView();   // AD: admin ko‘rinishi («Foydalanuvchi ko‘rinishi»da o‘yinchi nima ko‘rsa, shu)
      var RR = ranks(), DR = drRank(), BK = pzBooks();
      if (shelf === 'e') { shelf = ''; try { localStorage.setItem('pzShelf', ''); } catch (e) {} }   // ♔ etyudlar bo'limi yo'q
      if (shelf !== 'f') shelf = '';
      if (shelf === 'f' && !AD) shelf = '';
      // daraja qulflari umumiy holati (3-darajadan keyingilar): hammasi ochiq / hammasi qulf / oddiy qoida
      var gK = RR.slice(1).map(function (r) { return (S.bookAll || {})[r.key] || ''; });
      var gst = !gK.length ? '' : gK.every(function (v) { return v === 'open'; }) ? 'open' : gK.every(function (v) { return v === 'lock'; }) ? 'lock' : gK.every(function (v) { return !v; }) ? 'norm' : '';
      var ttl = shelf === 'e' ? 'Etyudlar' : shelf === 'f' ? 'To‘plamlar' : (view === 'custom' ? 'Maxsus masalalar' : 'Masalalar');
      h = '<div class="pzN rkPg"><div class="pzNh"><button id="pzBack" class="pzNb" aria-label="Orqaga">‹</button><div class="pzNt"><b>' + ttl + '</b><small>' + (AD ? S.list.length + ' ta masala · ' + all.length + ' ta to‘plam' : solvedN + ' ta yechildi') + '</small></div></div>' +
        (shelf ? '' : '<div class="pzNp"><button id="pzTop">TOP</button>' + (S.admin ? '<button id="pzUV"' + (userView() ? ' class="uv"' : '') + '>' + (userView() ? 'Admin ko‘rinishi' : 'Foydalanuvchi ko‘rinishi') + '</button>' : '') +
        (AD ? '<button id="pzAllO"' + (gst === 'open' ? ' class="on o"' : '') + '>Hammasini ochish</button><button id="pzAllL"' + (gst === 'lock' ? ' class="on l"' : '') + '>Hammasini qulflash</button><button id="pzAllN"' + (gst === 'norm' ? ' class="on n"' : '') + '>Oddiy qoida</button><button id="pzQzP">Viktorina</button><button id="pzPlus" class="pr">+ Yangi</button>' : '') + '</div>');
      if (!shelf) {
        var me = myRank(RR);
        h += '<div class="rkMe">' + rkEmb(me.cur ? me.cur.key : '', 30) + '<div class="t"><small>DARAJANGIZ</small><b>' + (me.cur ? esc(me.cur.title) : 'Hali yo‘q') + '</b></div>' +
          (me.next ? '<em>' + (me.cur ? 'Keyingisi' : 'Birinchisi') + ': ' + esc(me.next.title) + ' · ' + me.pct + '%</em>' : '<em>Hamma darajalar olingan</em>') + '</div>';
        // davom ettirish: boshlangan, tugamagan ochiq darajadagi birinchi yechilmagan masala
        var cr = null, svm = svMap();
        RR.forEach(function (r) { if (cr || !rankOpen(r.key)) return; var d = rkDone(r); if (d > 0 && d < r.arr.length) cr = r; });
        if (!cr) RR.forEach(function (r) { if (!cr && rankOpen(r.key) && rkDone(r) < r.arr.length) cr = r; });
        if (cr) {
          var cp = cr.arr.filter(function (p) { return !svm[p.id]; })[0];
          if (cp) { S._cont = { book: cr, p: cp }; h += '<button class="pzNc" id="pzCont">' + pzMini(cp.board, 0, 1) + '<span class="t"><small>DAVOM ETTIRISH · ' + esc(cr.title.toUpperCase()) + '</small><b>' + (cr.arr.indexOf(cp) + 1) + '-masala</b><span>' + (cp.side === 'w' ? 'Oq yuradi' : 'Qora yuradi') + '</span></span><span class="go">Yechish</span></button>'; }
        }
        var tot = 0; RR.forEach(function (r) { tot += r.arr.length; });
        h += '<div class="pzNs"><span>DARAJALAR</span><span>' + RR.length + ' ta daraja · ' + fmtN(tot) + ' ta</span></div><div class="rkL">' + RR.map(function (r) { return rkCard(r); }).join('') + '</div>';
        h += '<div class="pzNs" style="margin-top:18px"><span>ALOHIDA BO‘LIMLAR</span><span></span></div><div class="rkL">' +
          (DR.arr.length ? rkCard(DR) : '') +
          linkCard('deb', 'Kombinatsiyalar', 'Mavzular bo‘yicha o‘rganish', String((S.topics || []).length) + ' ta mavzu', 'data-go="topics"') +
          linkCard('deb', 'Debyutlar', 'Ochilishlarni ko‘ring va yod oling', '37 ta', 'data-go="deb"') +
          linkCard('trp', 'Debyut tuzoqlari', 'Xatoni jazolang · Kozirev kitobi', '208 ta', 'data-go="trap"') +
          (AD ? sideCard('fo', 'To‘plamlar', 'Papkalar · faqat admin', S.list, 'data-shv="f"') : '') + '</div>';
        h += '<div style="height:64px"></div></div>';
      } else if (shelf === 'e') {
        h += '<div class="pzNs"><span>ETYUDLAR</span><span>' + BK.e.length + ' ta kitob</span></div>';
        h += BK.e.length ? '<div class="pzSh3">' + BK.e.map(function (b, k) { return bookHtml(b, k); }).join('') + '</div>' : '<div style="opacity:.7;padding:20px 4px">Hozircha etyud yo‘q</div>';
        h += '<div style="height:64px"></div></div>';
      } else {
      if (!S.list.length && !fl.length) h += '<div style="padding:30px;opacity:.7">Hozircha masala yo‘q</div>';
      h += '<div class="pzNs"><span>TO‘PLAMLAR</span><span>' + all.length + ' ta</span></div><div class="pzNg">';
      var ACC = ['#6b5cf0', '#f59e0b', '#ec4899', '#0ea5e9', '#16a34a', '#a855f7', '#ef4444', '#14b8a6'];
      all.forEach(function (x, k) {
        var n = x.arr.length, d = nDone(x.arr), pc = n ? Math.round(d / n * 100) : 0, done = n && d === n, f = x.f;
        var tags = '';
        if (S.admin && f && S.dayFolder === f) tags += '<i class="tg2" style="background:#16a34a">Kunlik</i>';
        if (S.admin && f && (S.chanFolders || []).indexOf(f) >= 0) tags += '<i class="tg2" style="background:#2563eb">Kanal</i>';
        h += '<div class="pzNf" ' + (x.i >= 0 ? 'data-fo="' + x.i + '"' : 'data-mix="1"') + '><div class="cv">' + (n ? pzMini(x.arr[0].board, k) : '<div class="em">Bo‘sh</div>') + '<em' + (done ? ' class="ok"' : '') + '>' + (done ? 'Tugatilgan' : pc + '%') + '</em>' +
          (S.admin && f && mgOk(f) ? '<button class="mo" data-mo="' + x.i + '">⋯</button><span style="display:none"><button data-ch="' + x.i + '"></button><button data-dy="' + x.i + '"></button><button data-rf="' + x.i + '"></button><button data-df="' + x.i + '"></button></span>' : '') + (tags ? '<span class="tgs">' + tags + '</span>' : '') + '</div>' +
          '<div class="bd"><b>' + esc(f || 'Aralash masalalar') + '</b><small><span>' + n + ' ta masala</span><span>' + d + '/' + n + '</span></small><div class="pzbr"><i style="width:' + pc + '%;background:' + (done ? '#16a34a' : ACC[k % ACC.length]) + '"></i></div></div></div>';
      });
      h += '</div><div style="height:64px"></div></div>';
      }
    }
    if (!(S.admin && !userView())) h += '<div style="font-size:11px;opacity:.4;margin-top:16px">ID: ' + esc(S.myId) + '</div>';
    ov.innerHTML = h;
    on('#pzBack', function () { if (shelf) { shelf = ''; return list(); } hub = 1; view = ''; list(); }); on('#pzTop', pzTop); on('#pzQzP', qzPanel);
    Array.prototype.forEach.call(ov.querySelectorAll('[data-shv]'), function (e) { e.onclick = function () { shelf = e.getAttribute('data-shv'); list(); ov.scrollTop = 0; }; });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-go]'), function (e) {   // 📖 Debyutlar · 🪤 Tuzoqlar
      e.onclick = function () {
        var k = e.getAttribute('data-go');
        var run = function (fn, src) { if (window[fn]) window[fn](); else { var sc = document.createElement('script'); sc.src = src; sc.onload = function () { window[fn](); }; document.head.appendChild(sc); } };
        if (k === 'topics') return topicList();
        if (k === 'deb') run('spDebut', '/debyut.js?v=3'); else if (k === 'trap') run('spTraps', '/tuzoq.js?v=3');
      };
    });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-rk]'), function (e) { e.onclick = function (ev) { if (ev.target.closest('[data-rm]')) return; var r = rankByKey(e.getAttribute('data-rk')); if (r) rankView(r); }; });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-rm]'), function (e) { e.onclick = function (ev) { ev.stopPropagation(); var r = rankByKey(e.getAttribute('data-rm')); if (r) rankMenu(r); }; });
    function bkAllSet(st) { api('/api/puzzle/ball-all', { state: st }).then(function (r) { if (r && r.ok) { S.bookAll = r.bookAll || {}; list(); } else window.alert((r && r.error) || 'Xato'); }).catch(function () { window.alert('Xato'); }); }
    on('#pzAllO', function () { bkAllSet('open'); }); on('#pzAllL', function () { bkAllSet('lock'); }); on('#pzAllN', function () { bkAllSet(''); });
    on('#pzUV', function () { try { localStorage.setItem('pzUserView', userView() ? '0' : '1'); } catch (e) {} list(); });
    on('#pzGo', function () { var mo = mainOrder(), nx = mo.filter(function (p) { return (S.solved || []).indexOf(p.id) < 0; })[0] || mo[0]; window.__pzMapKey = ''; if (nx) play(nx); }); on('#pzNew', function () { newPz(0, ''); });
    on('#pzNF', function () {
      var n = cleanName(prompt('Yangi papka nomi:'));
      if (!n) return;
      api('/api/puzzle/folder', { name: n }).then(function () { load(); });
    });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-lv]'), function (e) {
      e.onclick = function () { curLv = Number(e.getAttribute('data-lv')); curFo = ''; list(); };
    });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-hl]'), function (e) {
      e.onclick = function (ev) { ev.stopPropagation(); var lv = Number(e.getAttribute('data-hl')); if (!confirm('"' + LV[lv] + '" papkasi yashirilsinmi? (Unga masala qo‘shsangiz qayta chiqadi)')) return; api('/api/puzzle/folder', { name: 'x', hideLv: lv }).then(function () { load(); }); };
    });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-ch]'), function (e) {   // 📣 kanal masalalari papkasi (bir nechta)
      e.onclick = function (ev) { ev.stopPropagation(); var f = fl[Number(e.getAttribute('data-ch'))], on = (S.chanFolders || []).indexOf(f) >= 0;
        if (!confirm(on ? '«' + f + '» kanal masalalari ro‘yxatidan olib tashlansinmi?' : 'Kanalga masalalar «' + f + '» papkasidan ham tushsinmi?\n\n(Bir nechta papka tanlash mumkin. Hech biri tanlanmasa — hamma papkalardan.)')) return;
        api('/api/puzzle/chanfolder', { folder: f }).then(function (d) { if (d && d.error) { alert(d.error); return; } load(); }); };
    });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-dy]'), function (e) {
      e.onclick = function (ev) { ev.stopPropagation(); var f = fl[Number(e.getAttribute('data-dy'))], off = S.dayFolder === f;
        if (!confirm(off ? '«' + f + '» kunlik masalalar papkasi bo‘lmay qolsinmi? (Petrova papkasiga qaytadi)' : 'Kunlik 5 ta masala endi «' + f + '» papkasidan kelsinmi?')) return;
        api('/api/puzzle/dayfolder', { folder: off ? '' : f }).then(function (d) { if (d && d.error) { alert(d.error); return; } load(); }); };
    });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-rf]'), function (e) {
      e.onclick = function (ev) { ev.stopPropagation(); var f = (S.folders || [])[Number(e.getAttribute('data-rf'))]; var n = cleanName(prompt('Papkaning yangi nomi:', f)); if (!n || n === f) return; api('/api/puzzle/folder', { name: f, ren: n }).then(function () { load(); }); };
    });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-df]'), function (e) {
      e.onclick = function (ev) { ev.stopPropagation(); var f = (S.folders || [])[Number(e.getAttribute('data-df'))]; if (!confirm('"' + f + '" papkasi o‘chirilsinmi? Masalalar saqlanadi.')) return; api('/api/puzzle/folder', { name: f, del: true }).then(function () { load(); }); };
    });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-fo]'), function (e) {
      e.onclick = function () { curFo = (S.folders || [])[Number(e.getAttribute('data-fo'))] || ''; curLv = 0; list(); };
    });
    on('#pzMG', function () { MG.on = !MG.on; MG.sel = []; list(); });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-mix]'), function (e) { e.onclick = function () { curLv = 9; curFo = ''; list(); }; });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-sh]'), function (e) { e.onclick = function () { shelf = e.getAttribute('data-sh'); try { localStorage.setItem('pzShelf', shelf); } catch (x) {} list(); }; });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-bk]'), function (e) { e.onclick = function () { var b = findBook(e.getAttribute('data-bk')); if (!b) return; if (bkLocked(b)) return pzSheet('Kitob qulflangan', [['Oldingi kitobdagi 100 ta masalani yeching', function () {}]]); bookView(b); }; });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-bm]'), function (e) { e.onclick = function (ev) { ev.stopPropagation(); var b = findBook(e.getAttribute('data-bm')); if (b) bookMenu(b); }; });
    on('#pzCont', function () {
      var c = S._cont; if (!c) return;
      if (c.book) { curBook = c.book; return play(c.p); }
      if (c.f) { curFo = c.f; curLv = 0; } else { curLv = 9; curFo = ''; }
      list(); var el = ov.querySelector('[data-i="' + S.list.indexOf(c.p) + '"]'); if (el) el.click(); else play(c.p);
    });
    on('#pzPlus', function () {
      pzSheet('Yangi', [['Tekshiruv va xatolar', pzChkView], ['Darajalarni qayta saralash', rerank], ['Yangi masala', function () { newPz(0, ''); }], ['Yangi papka', function () { var n = cleanName(prompt('Yangi papka nomi:')); if (n) api('/api/puzzle/folder', { name: n }).then(function () { load(); }); }]]
        .concat(fl.filter(mgOk).length >= 2 ? [['Papkalarni birlashtirish', function () { MG.on = true; MG.sel = []; list(); }]] : []));
    });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-mo]'), function (e) {
      e.onclick = function (ev) {
        ev.stopPropagation(); var i = Number(e.getAttribute('data-mo')), f = fl[i], q = function (a) { var b = ov.querySelector('[data-' + a + '="' + i + '"]'); if (b) b.click(); };
        pzSheet(f, [
          [((S.chanFolders || []).indexOf(f) >= 0 ? 'Kanaldan olib tashlash' : 'Kanalga yuborish'), function () { q('ch'); }],
          [(S.dayFolder === f ? 'Kunlik rejadan olib tashlash' : 'Kunlik rejaga qo‘shish'), function () { q('dy'); }],
          ['Nomini o‘zgartirish', function () { q('rf'); }],
          ['Boshqa papka bilan birlashtirish', function () { MG.on = true; MG.sel = [f]; list(); }],
          ['O‘chirish', function () { q('df'); }, 1]
        ]);
      };
    });
    mgUi(fl);
  }
  // 📚 etyudlar: papkalari shu yerda 100 tadan kitoblarga bo'linadi (Sodda/Murakkab kitoblari o'rniga — darajalar)
  function pzBooks() {
    var out = { s: [], m: [], e: [] };
    (S.folders || []).forEach(function (f, fi) {
      var et = S.list.filter(function (p) { return p.et && p.folder === f; }); if (!et.length) return;
      for (var i = 0, k = 0; i < et.length; i += 100, k++) {
        var b = { key: 'e' + fi + '_' + k, f: f, k: k, kind: 'e', n: k + 1, title: f + (et.length > 100 ? ' · ' + (k + 1) : ''), from: 1, arr: et.slice(i, i + 100) };
        out.e.push(b);
      }
    });
    return out;
  }
  // 🏅 darajalar (3-daraja … GM): ro'yxatlarni server beradi (qotirilgan tartib). Daraja ichida masalalar ketma-ket ochiladi.
  var RKV = {
    r3: { lb: '3', c1: '#e7a96b', c2: '#8a4f22' }, r2: { lb: '2', c1: '#e2e8f0', c2: '#64748b' }, r1: { lb: '1', c1: '#fde68a', c2: '#c27c0e' },
    kms: { lb: 'KMS', c1: '#6ee7b7', c2: '#047857', full: 'Sport ustasiligiga nomzod' }, ms: { lb: 'MS', c1: '#a5b4fc', c2: '#4338ca', full: 'Sport ustasi' },
    gm: { lb: 'GM', c1: '#fda4af', c2: '#9f1239', full: 'Grossmeyster' }, dr: { lb: '½', c1: '#93c5fd', c2: '#1d4ed8' },
    et: { lb: 'E', c1: '#e9d5ff', c2: '#7e22ce' }, fo: { lb: 'T', c1: '#fcd34d', c2: '#92400e' },
    deb: { lb: 'D', c1: '#8fb3ff', c2: '#1e40af' }, trp: { lb: '🪤', c1: '#ff8fa3', c2: '#9f1239' }, '': { lb: '–', c1: '#a8a29e', c2: '#57534e' }
  };
  var RKDEF = [{ k: 'r3', t: '3-daraja', min: 1, max: 3 }, { k: 'r2', t: '2-daraja', min: 4, max: 4 }, { k: 'r1', t: '1-daraja', min: 5, max: 5 }, { k: 'kms', t: 'KMS', min: 6, max: 6 }, { k: 'ms', t: 'MS', min: 7, max: 8 }, { k: 'gm', t: 'GM', min: 9, max: 999 }];
  function fmtN(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function byId() { if (S.__byL !== S.list || S.__byN !== S.list.length) { var m = {}; S.list.forEach(function (p) { m[p.id] = p; }); S.__by = m; S.__byL = S.list; S.__byN = S.list.length; } return S.__by; }
  function svMap() { var a = S.solved || []; if (S.__svL !== a || S.__svN !== a.length) { var m = {}; a.forEach(function (id) { m[id] = 1; }); S.__sv = m; S.__svL = a; S.__svN = a.length; } return S.__sv; }
  function ranks() {
    var B = S.books || {}, RR = B.r || {}, by = byId();
    if (S.__rkB === B && S.__rkM === by) return S.__rk;
    var L = ((S.rk && S.rk.list) || RKDEF).map(function (r, i) { return { key: r.k, kind: 'r', n: i + 1, title: r.t, min: r.min, max: r.max, from: 1, arr: (RR[r.k] || []).map(function (id) { return by[id]; }).filter(Boolean) }; });
    S.__rk = L; S.__rkB = B; S.__rkM = by; return L;
  }
  function drRank() { var by = byId(); return { key: 'dr', kind: 'r', n: 0, title: 'Durang masalalari', from: 1, arr: ((S.books || {}).dr || []).map(function (id) { return by[id]; }).filter(Boolean) }; }
  function rankByKey(k) { return k === 'dr' ? drRank() : ranks().filter(function (r) { return r.key === k; })[0] || null; }
  function rkDone(r) { var m = svMap(), c = 0; r.arr.forEach(function (p) { if (m[p.id]) c++; }); return c; }
  function unlockN() { return (S.rk && S.rk.unlock) || 100; }
  // daraja ochiqmi (serverdagi pzbooks.rankOpen bilan bir xil): 3-daraja va durang doim ochiq; admin qarori; oldingi darajadan 100 ta yechilgan
  function rankOpen(k) {
    if (S.admin && !userView()) return true;
    var R = ranks(), i = R.map(function (r) { return r.key; }).indexOf(k); if (i <= 0) return true;
    var a = (S.bookAll || {})[k]; if (a === 'open') return true; if (a === 'lock') return false;
    if ((S.bopen || {})[k]) return true;
    var pv = R[i - 1]; return rkDone(pv) >= Math.min(unlockN(), pv.arr.length);
  }
  function lockWhy(r) {
    if ((S.bookAll || {})[r.key] === 'lock') return 'Admin vaqtincha yopgan';
    var R = ranks(), i = R.map(function (x) { return x.key; }).indexOf(r.key), pv = R[i - 1]; if (!pv) return '';
    return pv.title + 'dan yana ' + Math.max(1, Math.min(unlockN(), pv.arr.length) - rkDone(pv)) + ' ta masala yeching';
  }
  // «Darajangiz»: boshidan ketma-ket to'liq yechilgan oxirgi daraja
  function myRank(R) {
    var cur = null, nx = null;
    for (var i = 0; i < R.length; i++) { var r = R[i]; if (r.arr.length && rkDone(r) >= r.arr.length) cur = r; else { nx = r; break; } }
    return { cur: cur, next: nx, pct: nx && nx.arr.length ? Math.floor(rkDone(nx) / nx.arr.length * 100) : 0 };
  }
  function rkSub(r) {
    if (r.key === 'dr') return 'Durang qiling · alohida bo‘lim';
    var V = RKV[r.key] || {}, mv = r.min === r.max ? r.min : r.max >= 99 ? r.min + ' va undan ko‘p' : r.min + '–' + r.max;
    return V.full ? V.full + ' · ' + mv + ' yurish' : mv + ' yurishda yechiladi';
  }
  var _rkE = 0;
  function rkEmb(k, w) {
    var V = RKV[k] || RKV[''], id = 'rkg' + (++_rkE), fs = V.lb.length > 2 ? 12.5 : V.lb.length > 1 ? 15 : 22;
    return '<svg class="rkE" viewBox="0 0 48 56" width="' + w + '" height="' + Math.round(w * 56 / 48) + '" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + V.c1 + '"/><stop offset="1" stop-color="' + V.c2 + '"/></linearGradient></defs>' +
      '<path d="M24 2 L44 9 V27 C44 40 35 49 24 54 C13 49 4 40 4 27 V9 Z" fill="url(#' + id + ')" stroke="rgba(255,255,255,.6)" stroke-width="1.6"/><path d="M24 6.5 L40.5 12.2 V27 C40.5 37.6 33.4 44.9 24 49.6 Z" fill="rgba(255,255,255,.16)"/>' +
      '<text x="24" y="' + (fs > 20 ? 36 : 33) + '" text-anchor="middle" font-family="Roboto,system-ui,sans-serif" font-size="' + fs + '" font-weight="900" fill="#fff" stroke="rgba(0,0,0,.28)" stroke-width="2.2" paint-order="stroke">' + V.lb + '</text></svg>';
  }
  var LOCK_IC = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2.5" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2.4" fill="none"/></svg>';
  function rkCard(r) {
    var V = RKV[r.key] || RKV[''], n = r.arr.length, d = rkDone(r), pc = n ? Math.round(d / n * 100) : 0, op = rankOpen(r.key), done = n && d === n, AD = S.admin && !userView(), ba = (S.bookAll || {})[r.key];
    return '<div class="rkC' + (op ? '' : ' lk') + '" data-rk="' + r.key + '" style="--rc:' + V.c2 + ';--rc1:' + V.c1 + '"><span class="ew">' + rkEmb(r.key, 46) + (done ? '<span class="done">✓</span>' : '') + '</span>' +
      '<div class="tx"><div class="h"><b>' + esc(r.title) + '</b><span>' + fmtN(n) + ' ta</span></div><div class="s">' + esc(rkSub(r)) + '</div>' +
      (op ? '<div class="br"><i style="width:' + pc + '%"></i></div><div class="f"><span>' + fmtN(d) + ' / ' + fmtN(n) + '</span>' + (done ? '<span class="ok">Tugatildi</span>' : d ? '<span>' + pc + '%</span>' : '<span class="nw">Ochiq</span>') + '</div>'
        : '<div class="lkT">' + LOCK_IC + esc(lockWhy(r)) + '</div>') + '</div>' +
      (AD && ba ? '<span class="ba ' + (ba === 'open' ? 'o' : 'l') + '">' + (ba === 'open' ? 'Ochiq' : 'Yopiq') + '</span>' : '') +
      (AD ? '<button class="mo" data-rm="' + r.key + '" aria-label="Sozlash">⋯</button>' : (op ? '<span class="gt">›</span>' : '')) + '</div>';
  }
  function sideCard(k, title, sub, arr, attr) {
    var V = RKV[k], n = arr.length, d = 0, m = svMap(); arr.forEach(function (p) { if (m[p.id]) d++; }); var pc = n ? Math.round(d / n * 100) : 0;
    return '<div class="rkC" ' + attr + ' style="--rc:' + V.c2 + ';--rc1:' + V.c1 + '"><span class="ew">' + rkEmb(k, 46) + '</span><div class="tx"><div class="h"><b>' + esc(title) + '</b><span>' + fmtN(n) + ' ta</span></div><div class="s">' + esc(sub) + '</div>' +
      '<div class="br"><i style="width:' + pc + '%"></i></div><div class="f"><span>' + fmtN(d) + ' / ' + fmtN(n) + '</span><span>' + pc + '%</span></div></div><span class="gt">›</span></div>';
  }
  // 📖 bo'limga o'tish kartasi (jarayon chizig'isiz) — Debyutlar va Debyut tuzoqlari uchun
  function linkCard(k, title, sub, badge, attr) {
    var V = RKV[k] || RKV[''];
    return '<div class="rkC" ' + attr + ' style="--rc:' + V.c2 + ';--rc1:' + V.c1 + '"><span class="ew">' + rkEmb(k, 46) + '</span><div class="tx"><div class="h"><b>' + esc(title) + '</b><span>' + esc(badge) + '</span></div><div class="s">' + esc(sub) + '</div></div><span class="gt">›</span></div>';
  }
  // yengil doska rasmi: katakchalar — bitta naqsh (#rkChk), donalar — doirachalar
  function rkThumb(b) {
    var g = '<svg viewBox="0 0 8 8" aria-hidden="true"><rect width="8" height="8" fill="url(#rkChk)"/>';
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) { var v = b && b[r] ? b[r][c] : 0; if (!v) continue; g += '<circle cx="' + (c + .5) + '" cy="' + (r + .5) + '" r=".37" class="' + (v === 1 || v === 3 ? 'w' : 'b') + '"/>' + (v > 2 ? '<circle cx="' + (c + .5) + '" cy="' + (r + .5) + '" r=".15" class="k"/>' : ''); }
    return g + '</svg>';
  }
  // daraja ichi: masalalar doskalar ko'rinishida; yechilganlar va navbatdagisi ochiq, qolganlari qulf
  function rankView(r) {
    pzCss(); rkCss(); curBook = r; window.__advRet = null;
    var V = RKV[r.key] || RKV[''], n = r.arr.length, d = rkDone(r), m = svMap(), st = S.stars || {}, AD = S.admin && !userView(), op = rankOpen(r.key);
    var nx = r.arr.filter(function (p) { return !m[p.id]; })[0], fi = nx ? r.arr.indexOf(nx) : -1, pc = n ? Math.round(d / n * 100) : 0;
    var h = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><pattern id="rkChk" width="2" height="2" patternUnits="userSpaceOnUse"><rect width="2" height="2" fill="#ebecd0"/><rect x="1" width="1" height="1" fill="#739552"/><rect y="1" width="1" height="1" fill="#739552"/></pattern></defs></svg>' +
      '<div class="pzN rkPg"><div class="rkHd"><button id="pzBack" class="pzNb" aria-label="Orqaga">‹</button>' + rkEmb(r.key, 44) + '<div class="tx"><b>' + esc(r.title) + '</b><small>' + esc(rkSub(r)) + ' · ' + fmtN(n) + ' ta masala</small></div></div>' +
      '<div class="rkPb"><i style="width:' + pc + '%;background:linear-gradient(90deg,' + V.c1 + ',' + V.c2 + ')"></i></div><div class="rkPf"><span>' + fmtN(d) + ' / ' + fmtN(n) + ' yechildi</span><b>★ ' + bookStars(r) + '</b></div>';
    if (!op) h += '<div class="rkLkN">' + LOCK_IC + '<span>Bu daraja hali yopiq: ' + esc(lockWhy(r)) + '</span></div>';
    else if (nx) h += '<button class="pzNc" id="pzBkGo">' + pzMini(nx.board, 0, 1) + '<span class="t"><small>' + (d ? 'DAVOM ETTIRISH' : 'BOSHLASH') + '</small><b>' + (fi + 1) + '-masala</b><span>' + (nx.side === 'w' ? 'Oq yuradi' : 'Qora yuradi') + '</span></span><span class="go">Yechish</span></button>';
    h += '<div class="pzNs"><span>MASALALAR</span><span>' + fmtN(n) + ' ta</span></div><div class="rkG" id="rkG"></div><div id="rkMore" style="height:30px"></div><div style="height:64px"></div></div>';
    ov.innerHTML = h; ov.scrollTop = 0;
    var G = ov.querySelector('#rkG'), shown = 0, io = null;
    function cell(p, i) {
      var ok = !!m[p.id], s3 = st[p.id] || (ok ? 1 : 0), lk = !AD && !ok && (!op || i !== fi);
      return '<button class="rkCl' + (ok ? ' ok' : '') + (i === fi && op ? ' nx' : '') + (lk ? ' lk' : '') + '" data-ri="' + i + '"><span class="bd">' + rkThumb(p.board) + (lk ? '<span class="lki">' + LOCK_IC + '</span>' : '') + '</span>' +
        '<span class="nm">' + (i + 1) + (ok ? '<i>' + '★★★'.slice(0, s3) + '</i>' : '') + '</span></button>';
    }
    function more(k) { var t = Math.min(n, shown + k), hh = ''; for (var i = shown; i < t; i++) hh += cell(r.arr[i], i); if (hh) G.insertAdjacentHTML('beforeend', hh); shown = t; if (shown >= n && io) io.disconnect(); }
    more(Math.max(48, fi + 24));
    if (shown < n) { if (window.IntersectionObserver) { io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) more(48); }, { root: ov, rootMargin: '600px 0px' }); io.observe(ov.querySelector('#rkMore')); } else more(n); }
    G.onclick = function (ev) {
      var c = ev.target.closest('[data-ri]'); if (!c) return; var i = +c.getAttribute('data-ri'), p = r.arr[i];
      if (c.classList.contains('lk')) { var t = !op ? 'Bu daraja hali yopiq: ' + lockWhy(r) : '🔒 Avval ' + (fi + 1) + '-masalani yeching'; if (tg && tg.showAlert) tg.showAlert(t); else alert(t); return; }
      play(p);
    };
    on('#pzBack', function () { if (io) io.disconnect(); curBook = null; list(); });
    on('#pzBkGo', function () { if (nx) play(nx); });
  }
  // admin: daraja qulfi (hamma uchun / shu o'yinchiga)
  function rankMenu(r) {
    var first = r.key === 'dr' || ranks().map(function (x) { return x.key; }).indexOf(r.key) === 0;
    pzSheet(r.title, first ? [['Bu daraja doim ochiq', function () {}]] : [['Hamma uchun ochiq', function () { bkAll(r, 'open'); }], ['Hamma uchun qulflangan', function () { bkAll(r, 'lock'); }], ['Hamma uchun oddiy qoida', function () { bkAll(r, ''); }],
      ['Foydalanuvchiga ochish', function () { bkGrant(r, true); }], ['Foydalanuvchidan yopish', function () { bkGrant(r, false); }]]);
  }
  function rerank() {
    if (!confirm('Darajalar qaytadan saralansinmi? Masalalar o‘rni o‘zgaradi, yechilganlar saqlanadi.')) return;
    api('/api/puzzle/rerank', {}).then(function (r) { if (r && r.ok) load(); else window.alert((r && r.error) || 'Xato'); }).catch(function () { window.alert('Xato'); });
  }
  function rkCss() {
    if (document.getElementById('rkCss')) return;
    var s = document.createElement('style'); s.id = 'rkCss';
    s.textContent = '#spPz .pzN.rkPg{background:transparent}.rkPg .pzNt small,.rkPg .pzNs{color:var(--spMute,#cdbfae)}' +
      '.rkMe{display:flex;align-items:center;gap:10px;margin:0 0 14px;padding:10px 12px;border-radius:16px;background:var(--spCard,rgba(38,27,19,.72));border:1px solid var(--spLine,rgba(255,255,255,.10))}' +
      '.rkMe .t{flex:1;min-width:0}.rkMe small{display:block;font-size:10.5px;letter-spacing:1.2px;font-weight:800;color:var(--spMute2,#a89886)}.rkMe b{display:block;font-size:17px;color:#fff}.rkMe em{font-style:normal;font-size:11.5px;color:var(--spMute,#cdbfae);text-align:right;max-width:48%;line-height:1.3}' +
      '.rkL{display:flex;flex-direction:column;gap:10px}' +
      '.rkC{display:flex;align-items:center;gap:12px;padding:12px 12px 12px 10px;border-radius:18px;background:var(--spCard,rgba(38,27,19,.72));border:1px solid var(--spLine,rgba(255,255,255,.10));position:relative;overflow:hidden;cursor:pointer;text-align:left}' +
      '.rkC::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--rc)}' +
      '.rkC .ew{position:relative;flex:none;display:flex}.rkC .rkE{filter:drop-shadow(0 3px 5px rgba(0,0,0,.45))}' +
      '.rkC .done{position:absolute;right:-5px;bottom:-3px;width:18px;height:18px;border-radius:50%;background:#22c55e;color:#fff;font:900 11px/18px system-ui;text-align:center;box-shadow:0 0 0 2px #1b130d}' +
      '.rkC .tx{flex:1;min-width:0}.rkC .h{display:flex;align-items:baseline;justify-content:space-between;gap:8px}.rkC .h b{font-size:17px;color:#fff}.rkC .h span{font-size:12px;color:var(--spMute2,#a89886);white-space:nowrap}' +
      '.rkC .s{font-size:12.5px;color:var(--spMute,#cdbfae);margin:2px 0 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.rkC .br{height:7px;border-radius:4px;background:rgba(255,255,255,.10);overflow:hidden}.rkC .br i{display:block;height:100%;border-radius:4px;background:linear-gradient(90deg,var(--rc1),var(--rc))}' +
      '.rkC .f{display:flex;justify-content:space-between;margin-top:6px;font-size:11.5px;color:var(--spMute,#cdbfae)}.rkC .f .ok{color:#86efac;font-weight:800}.rkC .f .nw{color:#fde68a;font-weight:800}' +
      '.rkC .gt{flex:none;font-size:24px;color:var(--spMute2,#a89886);margin-left:2px}' +
      '.rkC .mo{flex:none;width:34px;height:34px;border:0;border-radius:10px;background:rgba(0,0,0,.3);color:#fff;font-size:18px;line-height:1}' +
      '.rkC .ba{position:absolute;right:52px;top:10px;font-size:10.5px;font-weight:800;padding:2px 7px;border-radius:8px;color:#fff}.rkC .ba.o{background:#2e7d4f}.rkC .ba.l{background:#8a2a3a}' +
      '.rkC.lk{background:rgba(25,18,13,.72)}.rkC.lk .rkE{filter:grayscale(1) brightness(.7)}.rkC.lk .h b{color:#bdb3a7}.rkC.lk .lkT{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--spMute2,#a89886)}' +
      '.rkHd{display:flex;align-items:center;gap:12px;margin:0 0 12px}.rkHd .tx{min-width:0}.rkHd .tx b{display:block;font-size:22px;color:#fff;line-height:1.15}.rkHd .tx small{display:block;font-size:12.5px;color:var(--spMute,#cdbfae);margin-top:2px}' +
      '.rkPb{height:8px;border-radius:4px;background:rgba(255,255,255,.1);overflow:hidden;margin:0 2px 6px}.rkPb i{display:block;height:100%}' +
      '.rkPf{display:flex;justify-content:space-between;font-size:12px;color:var(--spMute,#cdbfae);margin:0 2px 14px}.rkPf b{color:#fbbf24}' +
      '.rkLkN{display:flex;align-items:center;gap:8px;margin:0 0 14px;padding:12px;border-radius:14px;background:rgba(0,0,0,.3);color:var(--spMute,#cdbfae);font-size:13px}' +
      '.rkG{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px 8px}' +
      '.rkCl{position:relative;border:0;padding:0;background:none;color:#fff;font-family:inherit;text-align:center;min-width:0}' +
      '.rkCl .bd{position:relative;display:block;aspect-ratio:1;border-radius:9px;overflow:hidden;border:2px solid rgba(0,0,0,.35);box-shadow:0 2px 6px rgba(0,0,0,.4)}.rkCl .bd svg{display:block;width:100%;height:100%}' +
      '.rkCl .bd .w{fill:#f6f1e6;stroke:#8f846f;stroke-width:.07}.rkCl .bd .b{fill:#262626;stroke:#000;stroke-width:.07}.rkCl .bd .k{fill:#e9c46a}' +
      '.rkCl.ok .bd{border-color:#5d8a2f}.rkCl.nx .bd{border-color:#e9c46a;box-shadow:0 0 0 2px rgba(233,196,106,.35),0 4px 10px rgba(0,0,0,.5)}' +
      '.rkCl.lk .bd svg{filter:grayscale(1) brightness(.42)}.rkCl .lki{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#e7e5e4}.rkCl .lki svg{width:22px;height:22px;filter:none!important}' +
      '.rkCl .nm{display:block;margin-top:4px;font-size:12px;font-weight:700;color:var(--spMute,#cdbfae)}.rkCl.nx .nm{color:#fde68a}.rkCl .nm i{font-style:normal;color:#fbbf24;font-size:10px;margin-left:3px;letter-spacing:.5px}';
    document.head.appendChild(s);
  }
  function bookStars(b) { var t = 0, sv = S.solved || [], st = S.stars || {}; b.arr.forEach(function (p) { if (sv.indexOf(p.id) >= 0) t += st[p.id] || 1; }); return t; }
  function findBook(key) { var B = pzBooks(), all = B.s.concat(B.m, B.e); return all.filter(function (b) { return b.key === key; })[0] || null; }
  // 🌿 muqova manzaralari (o'zimiz chizgan): tog', o'rmon, gullar, kapalaklar, oyli ko'l, sakura, kuz, sharshara, qumtepalar
  function natSvg(k, u) {
    var R = function (s) { return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }, g = '', r, i, x, y, c;
    switch (k % 9) {
      case 0: g = '<defs><linearGradient id="n' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb36b"/><stop offset=".6" stop-color="#ff6f61"/><stop offset="1" stop-color="#6b3a7a"/></linearGradient></defs><rect width="100" height="147" fill="url(#n' + u + ')"/><circle cx="62" cy="52" r="15" fill="#ffe9a8"/><path d="M0 95 L25 60 L45 88 L65 55 L100 98 V147 H0Z" fill="#4a2f5e"/><path d="M0 112 L30 85 L55 108 L80 90 L100 110 V147 H0Z" fill="#2d1d3d"/>'; break;
      case 1: g = '<rect width="100" height="147" fill="#bfe8ff"/><path d="M0 100 Q50 80 100 100 V147 H0Z" fill="#7cc576"/>'; r = R(3 + k); for (i = 0; i < 9; i++) { x = r() * 100; var sz = 14 + r() * 14; y = 88 + r() * 30; g += '<path d="M' + x + ' ' + (y - sz * 2) + ' L' + (x + sz * .6) + ' ' + y + ' L' + (x - sz * .6) + ' ' + y + 'Z" fill="' + ['#1f6b3a', '#2b8048', '#175a30'][i % 3] + '"/><rect x="' + (x - 1.2) + '" y="' + y + '" width="2.4" height="5" fill="#5a3b1e"/>'; } break;
      case 2: g = '<rect width="100" height="147" fill="#bfe6ff"/><circle cx="20" cy="25" r="9" fill="#fff6b0"/><path d="M0 80 Q50 65 100 80 V147 H0Z" fill="#8fd16a"/>'; r = R(7 + k); for (i = 0; i < 26; i++) { x = r() * 100; y = 85 + r() * 58; c = ['#ff5c8a', '#ffd23f', '#ffffff', '#c77dff', '#ff8c42'][i % 5]; g += '<line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + (y + 8) + '" stroke="#3f8f3a" stroke-width=".8"/>'; for (var q = 0; q < 5; q++) { var a = q * 72 * Math.PI / 180; g += '<circle cx="' + (x + Math.cos(a) * 2.2) + '" cy="' + (y + Math.sin(a) * 2.2) + '" r="1.7" fill="' + c + '"/>'; } g += '<circle cx="' + x + '" cy="' + y + '" r="1.2" fill="#ffb703"/>'; } break;
      case 3: g = '<rect width="100" height="147" fill="#ffe3ec"/>'; r = R(11 + k); for (i = 0; i < 6; i++) { x = 15 + r() * 70; y = 25 + r() * 95; var sc = .6 + r() * .7; c = ['#7b2cbf', '#ff6d00', '#0096c7', '#e63946', '#2a9d8f', '#f15bb5'][i]; g += '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ') rotate(' + (r() * 40 - 20) + ')"><ellipse cx="-6" cy="-4" rx="7" ry="9" fill="' + c + '"/><ellipse cx="6" cy="-4" rx="7" ry="9" fill="' + c + '"/><ellipse cx="-5" cy="7" rx="5" ry="6" fill="' + c + '" opacity=".8"/><ellipse cx="5" cy="7" rx="5" ry="6" fill="' + c + '" opacity=".8"/><circle cx="-6" cy="-5" r="2.2" fill="#fff" opacity=".7"/><circle cx="6" cy="-5" r="2.2" fill="#fff" opacity=".7"/><rect x="-1" y="-10" width="2" height="22" rx="1" fill="#2b2b2b"/></g>'; } break;
      case 4: g = '<rect width="100" height="147" fill="#13275e"/>'; r = R(5 + k); for (i = 0; i < 30; i++) g += '<circle cx="' + r() * 100 + '" cy="' + r() * 70 + '" r="' + (r() * .7 + .2) + '" fill="#fff" opacity="' + (.5 + r() * .5) + '"/>'; g += '<circle cx="70" cy="35" r="11" fill="#fdf3c4"/><path d="M0 78 L20 62 L38 76 L60 58 L100 80 V95 H0Z" fill="#0d1a3d"/><rect y="95" width="100" height="52" fill="#1d3570"/><rect x="62" y="98" width="16" height="2" fill="#fdf3c4" opacity=".6"/>'; break;
      case 5: g = '<rect width="100" height="147" fill="#fde2e4"/><path d="M0 120 Q50 110 100 120 V147 H0Z" fill="#a7c957"/><path d="M50 125 C48 105 52 95 46 80 M48 98 C40 90 34 88 28 84 M50 92 C58 84 66 82 72 76" stroke="#5e3b1e" stroke-width="3.5" fill="none" stroke-linecap="round"/>'; r = R(9 + k); for (i = 0; i < 60; i++) { var a2 = r() * Math.PI * 2, d2 = r() * 30; g += '<circle cx="' + (50 + Math.cos(a2) * d2 * 1.2) + '" cy="' + (70 + Math.sin(a2) * d2 * .8) + '" r="' + (2 + r() * 3) + '" fill="' + ['#ffafcc', '#ffc8dd', '#ff8fab', '#fff0f3'][i % 4] + '" opacity=".9"/>'; } break;
      case 6: g = '<rect width="100" height="147" fill="#ffe8c2"/><path d="M0 105 Q50 95 100 105 V147 H0Z" fill="#c9a26b"/>'; r = R(13 + k); for (i = 0; i < 5; i++) { x = 12 + i * 19 + r() * 6; y = 100 + r() * 8; g += '<rect x="' + (x - 1.5) + '" y="' + (y - 22) + '" width="3" height="24" fill="#5e3b1e"/><circle cx="' + x + '" cy="' + (y - 28) + '" r="' + (10 + r() * 4) + '" fill="' + ['#e76f51', '#f4a261', '#e9c46a', '#d62828', '#f77f00'][i] + '"/>'; } break;
      case 7: g = '<rect width="100" height="147" fill="#9be7d8"/><path d="M0 0 H35 V147 H0Z" fill="#4b6b5a"/><path d="M65 0 H100 V147 H65Z" fill="#4b6b5a"/><rect x="35" y="0" width="30" height="120" fill="#e0fbff"/>'; r = R(17 + k); for (i = 0; i < 14; i++) g += '<rect x="' + (36 + r() * 28) + '" y="' + r() * 110 + '" width="1" height="' + (8 + r() * 14) + '" fill="#7fd3e6"/>'; g += '<ellipse cx="50" cy="122" rx="30" ry="9" fill="#fff" opacity=".9"/><rect y="125" width="100" height="22" fill="#2a9d8f"/><circle cx="12" cy="20" r="9" fill="#2d6a4f"/><circle cx="88" cy="30" r="10" fill="#2d6a4f"/>'; break;
      default: g = '<rect width="100" height="147" fill="#ffc98b"/><circle cx="30" cy="40" r="13" fill="#fff1c1"/><path d="M0 90 Q30 70 60 92 T100 85 V147 H0Z" fill="#e9a35b"/><path d="M0 112 Q40 95 75 115 T100 110 V147 H0Z" fill="#c97b3b"/><path d="M78 92 v-14 m0 6 h-5 v-5 m5 9 h5 v-7" stroke="#2d6a4f" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    }
    return '<svg viewBox="0 0 100 147" preserveAspectRatio="xMidYMid slice">' + g + '</svg>';
  }
  // 🔒 kitob qulfi: oldingi kitob 100/100 bo'lmaguncha yopiq; admin ochgan kitob ochiq; etyud kitoblari ochiq qoladi
  var LOCK_BIG = '<svg viewBox="0 0 24 24" width="38" height="38"><rect x="4" y="10" width="16" height="11" rx="2.5" fill="#e2e8f0"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="#e2e8f0" stroke-width="2.4" fill="none"/><circle cx="12" cy="15" r="1.6" fill="#475569"/></svg>';
  var LOCK_SM = '<svg viewBox="0 0 24 24" width="13" height="13"><rect x="4" y="10" width="16" height="11" rx="2.5" fill="#94a3b8"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="#94a3b8" stroke-width="2.4" fill="none"/></svg>';
  function userView() { try { return localStorage.getItem('pzUserView') === '1'; } catch (e) { return false; } }
  function bkLocked(b) {
    if ((S.admin && !userView()) || b.kind === 'e' || b.n <= 1) return false;
    var _ba = (S.bookAll || {})[b.key];
    if (_ba === 'open') return false;
    if (_ba === 'lock') return true;
    if ((S.bopen || {})[b.key]) return false;
    var prev = (pzBooks()[b.kind] || [])[b.n - 2], sv = S.solved || [];
    if (!prev) return false;
    var prevFull = prev.arr.every(function (p) { return sv.indexOf(p.id) >= 0; });
    return !prevFull;   // oldingi kitob 100/100 bo‘lmaguncha yopiq
  }
  function bookHtml(b, k) {
    var lk = bkLocked(b), AD = S.admin && !userView();
    var n = b.arr.length, d = nDone(b.arr), done = n && d === n, cov = S.books && S.books.cov && S.books.cov[b.key];
    var seed = (b.kind === 's' ? 0 : b.kind === 'm' ? 4 : 2) + b.n - 1 + (b.kind === 'e' ? k : 0);
    return '<div class="pzBk' + (lk ? ' lk' : '') + '" data-bk="' + b.key + '"' + (lk ? ' style="position:relative;filter:grayscale(1) brightness(.6)"' : '') + '>' + (lk ? '<span style="position:absolute;inset:0;z-index:3;display:flex;align-items:center;justify-content:center;pointer-events:none">' + LOCK_BIG + '</span>' : '') + (cov ? '<img src="/api/pzbook/cov?k=' + b.key + '&v=' + cov + '" alt="">' : natSvg(seed, b.key)) + (done ? '<span class="rib"></span>' : '') +
      '<div class="fr"></div><div class="tt">' + (b.kind === 'e' ? (function () { var pt = b.title.split(' · '); return '<small>' + esc(pt.length > 1 ? pt[0].toUpperCase() : 'ETYUD') + '</small><span class="sm">' + esc(pt.length > 1 ? pt.slice(1).join(' · ') : b.title) + '</span>'; })() : '<small>' + (b.kind === 's' ? 'SODDA' : 'MURAKKAB') + '</small><span>' + b.n + '-kitob</span>') + '</div>' +
      (AD && (S.bookAll || {})[b.key] ? '<span style="position:absolute;left:8px;top:8px;z-index:4;font-size:14px;font-weight:800;color:#fff;width:26px;height:26px;line-height:26px;text-align:center;border-radius:13px;background:' + ((S.bookAll || {})[b.key] === 'open' ? '#2e7d4f' : '#8a2a3a') + '">' + ((S.bookAll || {})[b.key] === 'open' ? '✓' : '🔒') + '</span>' : '') +
      (AD ? '<button class="mo" data-bm="' + b.key + '">⋯</button>' : '') +
      '<div class="pl"><b>' + n + (b.kind === 'e' ? ' ta etyud' : ' ta masala') + '</b><i><u style="width:' + (n ? Math.round(d / n * 100) : 0) + '%"></u></i><small>' + (done ? 'Tugatilgan' : d + ' / ' + n) + (d ? ' · ★ ' + bookStars(b) : '') + '</small></div></div>';
  }
  // kitob ichi: mundarija (raqamlar to'ri)
  function bookView(b) {
    pzCss(); curBook = b; window.__advRet = null;
    var n = b.arr.length, d = nDone(b.arr), sv = S.solved || [], nx = b.arr.filter(function (p) { return sv.indexOf(p.id) < 0; })[0];
    var h = '<div class="pzN"><div class="pzNh"><button id="pzBack" class="pzNb">‹</button><div class="pzNt"><b>' + esc(b.title) + '</b><small>' + d + ' / ' + n + ' yechildi · <span style="color:#fbbf24">★ ' + bookStars(b) + ' / ' + n * 3 + '</span></small></div></div>';
    h += '<div class="pzbr" style="height:8px;border-radius:4px;background:rgba(255,255,255,.1);overflow:hidden;margin:0 2px 12px"><i style="display:block;height:100%;width:' + (n ? Math.round(d / n * 100) : 0) + '%;background:#e9c46a"></i></div>';
    if (nx) h += '<button class="pzNc" id="pzBkGo">' + pzMini(nx.board, 0, 1) + '<span class="t"><small>' + (d ? 'DAVOM ETTIRISH' : 'BOSHLASH') + '</small><b>' + (b.from + b.arr.indexOf(nx)) + '-masala</b><span>' + (nx.side === 'w' ? 'Oq yuradi' : 'Qora yuradi') + '</span></span><span class="go">Yechish</span></button>';
    var fi = b.arr.indexOf(nx);
    h += '<div class="pzMd">' + b.arr.map(function (p, i) { var ok = sv.indexOf(p.id) >= 0, st = (S.stars || {})[p.id] || 0, lk = !(S.admin && !userView()) && fi >= 0 && i > fi && !ok; return '<button data-bi="' + i + '" class="' + (ok ? 'ok s' + st : '') + (p === nx ? ' nx' : '') + (lk ? ' lk' : '') + '"' + (lk ? ' disabled' : '') + '>' + (lk ? LOCK_SM : (b.from + i) + (ok ? '<i>' + '★★★'.slice(0, st) + '<u>' + '★★★'.slice(st) + '</u></i>' : '')) + '</button>'; }).join('') + '</div><div style="height:64px"></div></div>';
    ov.innerHTML = h; ov.scrollTop = 0;
    on('#pzBack', function () { curBook = null; list(); });
    on('#pzBkGo', function () { play(nx); });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-bi]'), function (e) { e.onclick = function () { play(b.arr[+e.getAttribute('data-bi')]); }; });
  }
  // admin: muqova rasmi
  function bookMenu(b) {
    var has = S.books && S.books.cov && S.books.cov[b.key];
    pzSheet(b.title, [['Muqova rasmini qo‘yish', function () { coverPick(b); }], ['Foydalanuvchiga ochish', function () { bkGrant(b, true); }], ['Foydalanuvchidan yopish', function () { bkGrant(b, false); }], ['Hamma uchun ochiq', function () { bkAll(b, 'open'); }], ['Hamma uchun qulflangan', function () { bkAll(b, 'lock'); }], ['Hamma uchun oddiy qoida', function () { bkAll(b, ''); }]].concat(has ? [['Muqovani olib tashlash', function () { api('/api/pzbook/cov', { k: b.key, img: '' }).then(function (r) { if (r && r.cov) S.books.cov = r.cov; list(); }); }, 1]] : []));
  }
  function bkAll(b, st) {
    api('/api/puzzle/ball', { key: b.key, state: st }).then(function (r) { if (r && r.ok) { S.bookAll = S.bookAll || {}; if (st) S.bookAll[b.key] = st; else delete S.bookAll[b.key]; list(); } else window.alert((r && r.error) || 'Xato'); }).catch(function () { window.alert('Xato'); });
  }
  function bkGrant(b, on) {
    var q = window.prompt('Foydalanuvchi ismini yozing (kamida 2 harf):', '');
    if (!q || q.trim().length < 2) return;
    api('/api/puzzle/bfind', { q: q.trim() }).then(function (r) {
      var L = (r && r.list) || []; if (!L.length) { window.alert('Topilmadi'); return; }
      pzSheet('Topildi: ' + L.length, L.map(function (x) { return [x.name + ' (' + x.id + ')', function () {
        api('/api/puzzle/bopen', { uid: x.id, key: b.key, on: !!on }).then(function (rr) { if (rr && rr.ok) { window.alert((on ? 'Kitob ochildi: ' : 'Kitob yopildi: ') + x.name); } else window.alert((rr && rr.error) || 'Xato'); });
      }]; }));
    }).catch(function () { window.alert('Xato'); });
  }
  function coverPick(b) {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      var img = new Image(), url = URL.createObjectURL(f);
      img.onload = function () {
        var W = 340, H = 500, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        var x = cv.getContext('2d'), sc = Math.max(W / img.width, H / img.height), w = img.width * sc, hh = img.height * sc;
        x.drawImage(img, (W - w) / 2, (H - hh) / 2, w, hh); URL.revokeObjectURL(url);
        var data = cv.toDataURL('image/webp', .82); if (data.indexOf('data:image/webp') !== 0) data = cv.toDataURL('image/jpeg', .82);
        api('/api/pzbook/cov', { k: b.key, img: data }).then(function (r) { if (r && r.error) { alert(r.error); return; } if (r && r.cov) S.books.cov = r.cov; list(); });
      };
      img.src = url;
    };
    inp.click();
  }
  // ⚠️ o'yinchi: «Xato bor» — sabab tanlanadi, adminga xabar ketadi
  function pzReport(p) {
    var send = function (w, note) {
      api('/api/pzchk/report', { id: p.id, why: w, note: note || '' }).then(function (r) {
        var t = r && r.error ? '⚠️ ' + r.error : r && r.again ? 'Siz bu masalani avval belgilagansiz. Rahmat!' : 'Rahmat! Xabaringiz adminga yuborildi. Xato tasdiqlansa, sizga tanga beriladi.';
        if (tg && tg.showAlert) tg.showAlert(t); else alert(t);
      });
    };
    pzSheet('Masalada qanday xato bor?', [
      ['Yechim noto‘g‘ri', function () { send('sol'); }],
      ['Boshqa yo‘l ham yutadi', function () { send('alt'); }],
      ['Pozitsiya xato', function () { send('pos'); }],
      ['Boshqa (yozib berish)', function () { var n = prompt('Xatoni qisqa yozing:'); if (n && n.trim()) send('other', n.trim()); }]
    ]);
  }
  // 🧩 admin: tekshiruv va xatolar ro'yxati
  function pzChkView() {
    pzCss();
    ov.innerHTML = '<div class="pzN"><div class="pzNh"><button id="pzBack" class="pzNb">‹</button><div class="pzNt"><b>Tekshiruv va xatolar</b><small>Yuklanmoqda…</small></div></div></div>';
    on('#pzBack', function () { list(); });
    api('/api/pzchk').then(function (d) {
      if (!d || d.error) { ov.querySelector('.pzNt small').textContent = (d && d.error) || 'Xato'; return; }
      var s = d.status, pc = s.total ? Math.round(s.done / s.total * 100) : 0;
      var h = '<div class="pzN"><div class="pzNh"><button id="pzBack" class="pzNb">‹</button><div class="pzNt"><b>Tekshiruv va xatolar</b><small>' + s.done + ' / ' + s.total + ' tekshirildi · ' + d.total + ' ta topildi</small></div></div>';
      h += '<div class="pzCk"><div class="pzbr" style="height:8px;border-radius:4px;background:rgba(255,255,255,.1);overflow:hidden"><i style="display:block;height:100%;width:' + pc + '%;background:#6b5cf0"></i></div>' +
        '<small>' + (s.on ? (s.now ? 'Tekshiruv ketyapti (kunduzi sekin, tunda tez)' : 'Tunda 02:00–07:00 da tekshiriladi') : pc >= 100 ? 'Hammasi tekshirilgan. Yangi yoki o‘zgargan masalalar keyingi safar tekshiriladi.' : 'To‘xtatilgan') + '</small>' +
        '<div class="pzNp" style="margin:10px 0 0">' + (s.on ? '<button id="ckStop">To‘xtatish</button>' : '<button id="ckNight">Tunda tekshirish</button><button id="ckNow" class="pr">Hozir boshlash</button>') + '</div></div>';
      var lab = { err: ['Xato', '#be123c'], warn: ['Shubhali', '#b45309'], user: ['O‘yinchi', '#2563eb'] };
      h += (d.list.length ? d.list.map(function (x, k) {
        var L = lab[x.st] || lab.user;
        return '<div class="pzCkI"><div class="t"><b>' + esc(x.title) + '</b><span style="background:' + L[1] + '">' + L[0] + (x.n ? ' · ' + x.n + ' kishi' : '') + '</span></div><small>' + esc(x.folder || (x.etud ? 'Etyud' : 'Papkasiz')) + '</small>' +
          x.why.slice(0, 4).map(function (w) { return '<p>' + esc(w) + '</p>'; }).join('') +
          '<div class="a"><button data-ck-o="' + k + '">Ochish</button>' + (x.etud ? '' : '<button data-ck-d="' + k + '" class="del">O‘chirish</button>') + '<button data-ck-k="' + k + '">Xato emas</button></div></div>';
      }).join('') : '<div style="opacity:.7;padding:20px 4px">Hozircha xato topilmadi</div>') + '<div style="height:64px"></div></div>';
      ov.innerHTML = h;
      on('#pzBack', function () { list(); });
      var go = function (u, b) { api(u, b || {}).then(pzChkView); };
      on('#ckStop', function () { go('/api/pzchk/stop'); });
      on('#ckNight', function () { go('/api/pzchk/start', { now: false }); });
      on('#ckNow', function () { go('/api/pzchk/start', { now: true }); });
      Array.prototype.forEach.call(ov.querySelectorAll('[data-ck-o]'), function (b) { b.onclick = function () { var x = d.list[+b.getAttribute('data-ck-o')], q = S.list.filter(function (y) { return y.id === x.id; })[0]; if (q) { window.__pzChkBack = 1; play(q); } else alert('Masala topilmadi'); }; });
      Array.prototype.forEach.call(ov.querySelectorAll('[data-ck-d]'), function (b) { b.onclick = function () { var x = d.list[+b.getAttribute('data-ck-d')]; if (!confirm('«' + x.title + '» o‘chirilsinmi?' + (x.n ? '\n\nBelgilagan ' + x.n + ' kishiga 10 tangadan beriladi.' : ''))) return; api('/api/pzchk/act', { id: x.id, act: 'del' }).then(function () { load(); setTimeout(pzChkView, 600); }); }; });
      Array.prototype.forEach.call(ov.querySelectorAll('[data-ck-k]'), function (b) { b.onclick = function () { var x = d.list[+b.getAttribute('data-ck-k')]; go('/api/pzchk/act', { id: x.id, act: 'ok' }); }; });
    });
  }
  // pastdan chiqadigan tanlov menyusi
  function pzSheet(title, items) {
    var o = document.createElement('div'); o.id = 'pzSh';
    o.innerHTML = '<div class="pzShB"></div><div class="pzShC"><h4>' + esc(title) + '</h4>' + items.map(function (it, k) { return '<button data-k="' + k + '"' + (it[2] ? ' class="del"' : '') + '>' + esc(it[0]) + '</button>'; }).join('') + '</div>';
    document.body.appendChild(o);
    o.querySelector('.pzShB').onclick = function () { o.remove(); };
    Array.prototype.forEach.call(o.querySelectorAll('[data-k]'), function (b) { b.onclick = function () { o.remove(); items[+b.getAttribute('data-k')][1](); }; });
  }
  // kichik doska rasmi (papka muqovasi)
  var PZTH = [['#EFD9B1', '#B58863'], ['#F1D5CC', '#B5685D'], ['#FFFFDD', '#86A666'], ['#E3DAEE', '#8B72B5'], ['#DEE3E6', '#8CA2AD'], ['#D5F0EC', '#4A9A93']];
  function pzMini(b, k, sm) {
    var t = PZTH[k % PZTH.length], h = '<div class="pzMb' + (sm ? ' sm' : '') + '">';
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) { var d = (r + c) % 2, v = b && b[r] ? b[r][c] : 0; h += '<i class="' + (v === 1 ? 'w' : v === 2 ? 'b' : v === 3 ? 'w k' : v === 4 ? 'b k' : '') + '" style="background:' + (d ? t[1] : t[0]) + '"></i>'; }
    return h + '</div>';
  }
  function pzCss() {
    if (document.getElementById('pzNCss')) return;
    var c = document.createElement('style'); c.id = 'pzNCss';
    c.textContent = '#spPz .pzN{text-align:left;margin:-14px;padding:14px;min-height:100%;background:radial-gradient(120% 50% at 50% -10%,#2a2470 0,#0b0e1a 60%)}' +
      '.pzNh{display:flex;align-items:center;gap:10px;margin:2px 0 10px}.pzNb{width:40px;height:40px;flex:none;border:0;border-radius:12px;background:rgba(255,255,255,.08);color:#fff;font-size:22px}.pzNt b{display:block;font-size:23px}.pzNt small{display:block;opacity:.65;font-size:12.5px;margin-top:2px}' +
      '.pzNp{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}.pzNp button{border:1px solid rgba(255,255,255,.12);border-radius:20px;padding:8px 14px;background:rgba(255,255,255,.08);color:#fff;font-weight:700;font-size:13.5px}.pzNp .pr{background:#6b5cf0;border-color:#6b5cf0}.pzNp button.on{color:#fff;box-shadow:0 0 0 2px rgba(255,255,255,.55)}.pzNp button.on.o{background:#2e7d4f;border-color:#2e7d4f}.pzNp button.on.l{background:#8a2a3a;border-color:#8a2a3a}.pzNp button.on.n{background:#2563eb;border-color:#2563eb}.pzNp button.uv{background:#b45309;border-color:#b45309}' +
      '.pzNc{width:100%;border:0;color:#fff;text-align:left;display:flex;gap:12px;align-items:center;border-radius:20px;padding:12px;margin-bottom:16px;background:linear-gradient(135deg,#6b5cf0,#a855f7 60%,#ec4899);box-shadow:0 10px 26px rgba(107,92,240,.35);font-family:inherit}' +
      '.pzNc .t{flex:1;min-width:0}.pzNc small{display:block;font-size:11px;letter-spacing:1px;opacity:.85;font-weight:800}.pzNc b{display:block;font-size:16px;margin:3px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pzNc .t>span{font-size:12.5px;opacity:.9}.pzNc .go{background:#fff;color:#5b21b6;border-radius:14px;padding:10px 13px;font-weight:900;font-size:14px;flex:none}' +
      '.pzNs{display:flex;justify-content:space-between;font-size:12px;letter-spacing:1.2px;font-weight:800;color:#a9a4d8;margin:2px 2px 9px}' +
      '.pzNg{display:grid;grid-template-columns:1fr 1fr;gap:11px}.pzNf{border-radius:18px;background:#161a3a;border:1px solid rgba(255,255,255,.07);overflow:hidden;cursor:pointer;position:relative}' +
      '.pzNf .cv{padding:9px 9px 7px;position:relative}.pzNf .cv em{position:absolute;right:15px;top:15px;font-style:normal;font-size:11px;font-weight:900;padding:3px 7px;border-radius:8px;background:rgba(0,0,0,.6);color:#fff}.pzNf .cv em.ok{background:#16a34a}' +
      '.pzNf .em{aspect-ratio:1;border-radius:10px;background:rgba(255,255,255,.05);display:flex;align-items:center;justify-content:center;opacity:.6}' +
      '.pzNf .mo{position:absolute;left:15px;top:15px;width:32px;height:28px;border:0;border-radius:9px;background:rgba(0,0,0,.6);color:#fff;font-weight:900;font-size:16px;line-height:1}' +
      '.pzNf .tgs{position:absolute;left:15px;bottom:13px;display:flex;gap:4px}.pzNf .tg2{font-style:normal;font-size:10.5px;font-weight:800;border-radius:7px;padding:2px 6px;color:#fff}' +
      '.pzNf .bd{padding:2px 11px 11px}.pzNf .bd b{display:block;font-size:14px;line-height:1.25;min-height:35px;word-break:break-word}.pzNf .bd small{display:flex;justify-content:space-between;opacity:.75;font-size:12px;margin:5px 0 6px}' +
      '.pzNf .pzbr{height:6px;border-radius:3px;background:rgba(255,255,255,.1);overflow:hidden}.pzNf .pzbr i{display:block;height:100%;border-radius:3px}' +
      '.pzMb::before,.pzMb::after{content:none!important;display:none!important}.pzMb{display:grid;width:100%;grid-template-columns:repeat(8,minmax(0,1fr));border-radius:10px;overflow:hidden;box-shadow:0 6px 14px rgba(0,0,0,.4)}.pzMb.sm{width:78px!important;flex:none;border-radius:8px}' +
      '.pzMb i{aspect-ratio:1;position:relative;display:block;min-width:0;width:auto;height:auto;margin:0;padding:0;font-size:0;border:0}.pzMb i.w:after,.pzMb i.b:after{content:"";position:absolute;inset:13%;border-radius:50%}.pzMb i.w:after{background:radial-gradient(circle at 35% 30%,#fff,#cfc8b6)}.pzMb i.b:after{background:radial-gradient(circle at 35% 30%,#666,#111)}.pzMb i.k:after{box-shadow:inset 0 0 0 2px #e3b21c}' +
      '.pzTb{display:flex;gap:6px;margin:0 0 12px}.pzTb button{flex:1;border:1px solid rgba(233,196,106,.35);border-radius:12px;padding:9px 2px;background:rgba(255,255,255,.04);color:#e9d9a8;font-weight:700;font-size:13px;font-family:inherit}.pzTb .on{background:linear-gradient(180deg,#e9c46a,#b8862b);color:#2a1a05;border-color:#e9c46a}' +
      '.pzSh3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 10px}' +
      '.pzBk{position:relative;aspect-ratio:.68;border-radius:3px 7px 7px 3px;overflow:hidden;cursor:pointer;box-shadow:inset 4px 0 0 rgba(0,0,0,.35),3px 5px 10px rgba(0,0,0,.55);font-family:"DejaVu Serif",Georgia,serif}' +
      '.pzBk svg,.pzBk img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}.pzBk .fr{position:absolute;inset:5px 5px 5px 9px;border:1px solid rgba(255,240,200,.7);border-radius:3px;pointer-events:none}' +
      '.pzBk .tt{position:absolute;left:12px;right:8px;top:9px;text-align:center;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.8);font-weight:700;background:rgba(20,14,8,.45);border-radius:6px;padding:3px 2px 4px}.pzBk .tt small{display:block;font-size:8px;letter-spacing:1.5px}.pzBk .tt span{font-size:14px}.pzBk .tt .sm{font-size:10px;line-height:1.2;display:block;padding:0 3px}' +
      '.pzBk .pl{position:absolute;left:12px;right:8px;bottom:9px;background:rgba(20,14,8,.72);border-radius:6px;padding:5px 5px 6px;text-align:center}.pzBk .pl b{display:block;font-size:11px;color:#f6e7bf;white-space:nowrap}' +
      '.pzBk .pl i{display:block;height:3px;margin-top:4px;border-radius:2px;background:rgba(255,255,255,.2)}.pzBk .pl i u{display:block;height:100%;background:#e9c46a;border-radius:2px}.pzBk .pl small{display:block;font-size:9.5px;color:#e9c46a;margin-top:3px}' +
      '.pzBk .rib{position:absolute;right:12px;top:0;width:10px;height:24px;background:#2e9e5b;clip-path:polygon(0 0,100% 0,100% 100%,50% 75%,0 100%);z-index:2}' +
      '.pzBk .mo{position:absolute;right:10px;bottom:66px;width:30px;height:24px;border:0;border-radius:8px;background:rgba(0,0,0,.6);color:#fff;font-weight:900;z-index:3;line-height:1}' +
      '.pzMd{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:7px}.pzMd button{aspect-ratio:1;border:1px solid rgba(255,255,255,.08);border-radius:11px;background:#161a3a;color:#fff;font-weight:700;font-size:13px;font-family:inherit}' +
      '.pzMd .ok{background:#14532d;color:#bbf7d0;border-color:#16a34a}.pzMd .ok.s2{background:#1f4d2b}.pzMd .ok.s1{background:#26402f;color:#d1e7d6}.pzMd .nx{outline:2px solid #e9c46a;outline-offset:1px}' +
      '.pzMd button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;line-height:1.1}.pzMd button i{font-style:normal;font-size:10px;color:#fbbf24;letter-spacing:.5px}.pzMd button i u{text-decoration:none;opacity:.3;color:#fff}' +
      '.pzCk{background:#161a3a;border-radius:16px;padding:12px;margin-bottom:12px}.pzCk small{display:block;opacity:.75;font-size:12.5px;margin-top:6px}' +
      '.pzCkI{background:#161a3a;border:1px solid rgba(255,255,255,.07);border-radius:14px;padding:11px 12px;margin-bottom:9px}.pzCkI .t{display:flex;gap:8px;align-items:flex-start}.pzCkI .t b{flex:1;font-size:14.5px}.pzCkI .t span{font-size:11px;font-weight:800;border-radius:8px;padding:3px 7px;white-space:nowrap}' +
      '.pzCkI small{display:block;opacity:.6;font-size:12px;margin:2px 0 4px}.pzCkI p{margin:3px 0;font-size:13px;opacity:.9}.pzCkI .a{display:flex;gap:6px;margin-top:8px}.pzCkI .a button{flex:1;border:0;border-radius:10px;padding:9px 4px;background:#262b66;color:#fff;font-weight:700;font-size:13px;font-family:inherit}.pzCkI .a .del{background:#7f1d1d}' +
      '#pzSh{position:fixed;inset:0;z-index:100010}#pzSh .pzShB{position:absolute;inset:0;background:rgba(0,0,0,.55)}#pzSh .pzShC{position:absolute;left:0;right:0;bottom:0;background:#161a3a;border-radius:20px 20px 0 0;padding:14px 14px calc(18px + env(safe-area-inset-bottom,0px));color:#fff;text-align:left}' +
      '#pzSh h4{margin:0 0 10px;font-size:15px;opacity:.8}#pzSh button{display:block;width:100%;text-align:left;border:0;padding:13px 12px;border-radius:12px;background:#1d2250;color:#fff;margin-bottom:7px;font-size:15px;font-family:inherit}#pzSh .del{background:#3b0d18;color:#fca5a5}';
    document.head.appendChild(c);
  }
  // ---- admin: 🔗 papkalarni birlashtirish (belgilangan papkalardagi masalalar bitta papkaga, tartib bilan qayta raqamlanadi)
  var MG = { on: false, sel: [] };
  function mgOk(f) { return f.indexOf('Etyudlar · ') !== 0 && f.indexOf('Ustyanov · ') !== 0 && f.indexOf('Malamed') !== 0; }   // etyud papkalari birlashtirilmaydi
  function mgUi(fl) {
    var old = document.getElementById('pzMgBar'); if (old) old.remove();
    if (!MG.on || !S.admin) return;
    var cnt = function (f) { return S.list.filter(function (p) { return foOf(p) === f; }).length; };
    Array.prototype.forEach.call(ov.querySelectorAll('[data-fo]'), function (e) {
      var f = fl[Number(e.getAttribute('data-fo'))]; if (!mgOk(f)) { e.style.opacity = '.35'; e.onclick = null; return; }
      var k = MG.sel.indexOf(f);
      e.style.outline = k >= 0 ? '3px solid #a78bfa' : '2px dashed rgba(255,255,255,.25)'; e.style.outlineOffset = '-2px'; e.style.position = 'relative';
      var cb = document.createElement('span'); cb.style.cssText = 'position:absolute;left:-6px;top:-6px;z-index:3;width:30px;height:30px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-weight:900;color:#fff;border:2px solid ' + (k >= 0 ? '#7c3aed;background:#7c3aed' : '#fff;background:#141040');
      cb.textContent = k >= 0 ? String(k + 1) : ''; e.appendChild(cb);
      e.onclick = function (ev) { ev.stopPropagation(); var i = MG.sel.indexOf(f); if (i >= 0) MG.sel.splice(i, 1); else MG.sel.push(f); list(); };
    });
    var n = MG.sel.reduce(function (s, f) { return s + cnt(f); }, 0);
    var bar = document.createElement('div'); bar.id = 'pzMgBar';
    bar.style.cssText = 'position:fixed;left:10px;right:10px;bottom:calc(env(safe-area-inset-bottom,0px) + 74px);z-index:100005;display:flex;gap:8px;align-items:center;padding:10px;border-radius:16px;background:#141040;box-shadow:0 6px 24px rgba(0,0,0,.6);color:#fff;font-family:inherit';
    bar.innerHTML = '<b style="flex:1;font-size:14px">' + (MG.sel.length ? MG.sel.length + ' ta papka · ' + n + ' ta masala' : 'Birlashtiriladigan papkalarni belgilang (tartib bo‘yicha)') + '</b><button id="pzMgX" style="border:0;border-radius:12px;padding:10px 12px;font-size:15px;color:#fff;background:#352d86">Bekor</button><button id="pzMgGo" style="border:0;border-radius:12px;padding:10px 12px;font-size:15px;font-weight:700;color:#fff;background:#7c3aed"' + (MG.sel.length < 2 ? ' disabled' : '') + '>✅ Birlashtirish</button>';
    document.body.appendChild(bar);
    bar.querySelector('#pzMgX').onclick = function () { MG.on = false; MG.sel = []; list(); };
    bar.querySelector('#pzMgGo').onclick = function () {
      if (MG.sel.length < 2) return;
      var to = cleanName(prompt('Birlashtirilgan papka nomi (belgilanganlardan biri yoki yangi nom):', MG.sel[0])); if (!to) return;
      if (!confirm(MG.sel.length + ' ta papkani (' + n + ' ta masala) «' + to + '» papkasiga birlashtiramizmi?\n\nMasalalar tanlangan tartibda qayta raqamlanadi. Yechilganlar saqlanadi.')) return;
      var b = this; b.disabled = true; b.textContent = '⏳';
      api('/api/puzzle/merge', { from: MG.sel, to: to }).then(function (r) {
        if (r && r.error) { alert('⚠️ ' + r.error); b.disabled = false; b.textContent = '✅ Birlashtirish'; return; }
        MG.on = false; MG.sel = []; var x = document.getElementById('pzMgBar'); if (x) x.remove(); load();
      }).catch(function () { b.disabled = false; b.textContent = '✅ Birlashtirish'; });
    };
  }
  // ---- admin: ro'yxatda belgilab bir nechta masalani o'chirish /*PZBULK*/
  var bulk = { on: false, sel: {} };
  function bulkUi() {
    if (!S.admin) return;
    if (!document.getElementById('pzBulkCss')) {
      var cs = document.createElement('style'); cs.id = 'pzBulkCss';
      cs.textContent = '.pzBk{position:relative;outline:2px dashed rgba(255,255,255,.25);outline-offset:-2px}.pzBk.on{outline:3px solid #ff5a5a;background:rgba(179,52,48,.28)!important}' +
        '.pzBk .pzCb{position:absolute;left:-6px;top:-6px;z-index:3;width:30px;height:30px;border-radius:9px;background:#141040;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:900;color:#fff}.pzBk.on .pzCb{background:#e04a4a;border-color:#e04a4a}' +
        '#pzBar{position:fixed;left:10px;right:10px;bottom:calc(env(safe-area-inset-bottom,0px) + 74px);z-index:100005;display:flex;gap:8px;align-items:center;padding:10px;border-radius:16px;background:#141040;box-shadow:0 6px 24px rgba(0,0,0,.6)}' +
        '#pzBar b{flex:1;font-size:16px}#pzBar button{border:0;border-radius:12px;padding:10px 12px;font-size:15px;font-weight:700;color:#fff;background:#352d86}#pzBar #pzBDel{background:#b33430}#pzBar #pzBDel[disabled]{opacity:.45}';
      document.head.appendChild(cs);
    }
    var row = ov.querySelector('#pzAdd'), old = document.getElementById('pzBar');
    if (old) old.remove();
    if (row && !ov.querySelector('#pzSelB')) {
      var b = document.createElement('button'); b.id = 'pzSelB'; b.setAttribute('style', BG); b.textContent = bulk.on ? '✖ Tanlashni yopish' : '☑️ Tanlash';
      b.onclick = function () { bulk.on = !bulk.on; bulk.sel = {}; items(); };
      row.parentNode.appendChild(b);
      var rn = document.createElement('button'); rn.id = 'pzRenB'; rn.setAttribute('style', BG); rn.textContent = '🔢 Raqamlash';
      rn.onclick = function () {
        if (!confirm('Bu ro‘yxatdagi masalalar 1, 2, 3… tartibida qayta raqamlansinmi?')) return;
        rn.disabled = true; rn.textContent = '⏳';
        api('/api/puzzle/renum', { folder: curFo || '', level: curLv || 1 }).then(function () { load(); }).catch(function () { rn.disabled = false; rn.textContent = '🔢 Raqamlash'; });
      };
      if (curLv !== 9) row.parentNode.appendChild(rn);   // aralashda (turli qiyinlik) raqamlash yo'q
    }
    if (!bulk.on) return;
    var cards = ov.querySelectorAll('[data-i]');
    Array.prototype.forEach.call(cards, function (c) {
      var p = S.list[Number(c.getAttribute('data-i'))]; if (!p) return;
      c.classList.add('pzBk'); c.classList.toggle('on', !!bulk.sel[p.id]);
      var cb = document.createElement('span'); cb.className = 'pzCb'; cb.textContent = bulk.sel[p.id] ? '✓' : ''; c.insertBefore(cb, c.firstChild);
    });
    if (!ov.__bulkCap) {
      ov.__bulkCap = 1;
      ov.addEventListener('click', function (e) {
        if (!bulk.on) return;
        var c = e.target.closest('[data-i]'); if (!c || !ov.contains(c)) return;
        e.stopPropagation(); e.preventDefault();
        var p = S.list[Number(c.getAttribute('data-i'))]; if (!p) return;
        if (bulk.sel[p.id]) delete bulk.sel[p.id]; else bulk.sel[p.id] = 1;
        c.classList.toggle('on', !!bulk.sel[p.id]); var cb = c.querySelector('.pzCb'); if (cb) cb.textContent = bulk.sel[p.id] ? '✓' : '';
        upd();
      }, true);
    }
    var bar = document.createElement('div'); bar.id = 'pzBar';
    bar.innerHTML = '<b id="pzBN"></b><button id="pzBAll">Hammasi</button><button id="pzBDel">🗑 O‘chirish</button>';
    document.body.appendChild(bar);
    function visIds() { return Array.prototype.map.call(ov.querySelectorAll('[data-i]'), function (c) { var p = S.list[Number(c.getAttribute('data-i'))]; return p && p.id; }).filter(Boolean); }
    function upd() {
      var n = Object.keys(bulk.sel).length, e = document.getElementById('pzBN'), d = document.getElementById('pzBDel');
      if (e) e.textContent = 'Tanlandi: ' + n; if (d) d.disabled = !n;
      var all = document.getElementById('pzBAll'), v = visIds(); if (all) all.textContent = v.length && v.every(function (id) { return bulk.sel[id]; }) ? 'Hech biri' : 'Hammasi';
    }
    upd();
    bar.querySelector('#pzBAll').onclick = function () {
      var v = visIds(), allOn = v.length && v.every(function (id) { return bulk.sel[id]; });
      v.forEach(function (id) { if (allOn) delete bulk.sel[id]; else bulk.sel[id] = 1; });
      items();
    };
    bar.querySelector('#pzBDel').onclick = function () {
      var ids = Object.keys(bulk.sel); if (!ids.length) return;
      if (!confirm(ids.length + ' ta masala o‘chirilsinmi? Buni qaytarib bo‘lmaydi.')) return;
      this.disabled = true; this.textContent = '⏳';
      api('/api/puzzle/del', { ids: ids }).then(function (d) {
        bulk.on = false; bulk.sel = {}; var x = document.getElementById('pzBar'); if (x) x.remove();
        if (d && d.ok) { S.list = S.list.filter(function (p) { return ids.indexOf(p.id) < 0; }); }
        load();
      }).catch(function () { alert('Server bilan aloqa yo‘q'); upd(); });
    };
  }
  // ro'yxatdan chiqilganda pastki panelni olib tashlaymiz
  setInterval(function () { var x = document.getElementById('pzBar'); if (x && (!ov || !document.body.contains(ov) || !ov.querySelector('.pzBk'))) x.remove(); }, 400);
  function items() { window.__pzMapKey = undefined; window.pzLeft = window.pzLeft || function (ms) { var d = Math.floor(ms / 864e5), hh = Math.floor(ms % 864e5 / 36e5); return d > 0 ? d + ' kun ' + hh + ' soat' : Math.max(1, hh) + ' soat'; }; if (!document.getElementById('pzCss2')) { var _s2 = document.createElement('style'); _s2.id = 'pzCss2'; _s2.textContent = '.pzSpW{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;transform:scaleY(.7)}.pzSpW i{position:absolute;left:50%;top:50%;width:8px;height:8px;margin:-4px 0 0 -4px;background:#fff3c4;border-radius:50%;box-shadow:0 0 10px 4px #ffd86b;opacity:0;animation:pzSp 3.2s ease-in-out infinite both}@keyframes pzSp{0%{transform:rotate(var(--a)) translateX(var(--r)) scale(.3);opacity:0}20%{opacity:1}80%{opacity:1}100%{transform:rotate(calc(var(--a) + 360deg)) translateX(var(--r)) scale(.3);opacity:0}}.pzStars{position:fixed;left:0;top:0;right:0;bottom:0;pointer-events:none;z-index:1}.pzStars i{position:absolute;width:3px;height:3px;border-radius:50%;background:#ffe9a0;box-shadow:0 0 6px 1px #ffd86b;opacity:0;animation:pzTw 3s ease-in-out infinite}@keyframes pzTw{0%,100%{opacity:0;transform:translateY(0) scale(.5)}50%{opacity:.9;transform:translateY(-14px) scale(1.2)}}.pzBfs{position:fixed;left:0;top:0;right:0;bottom:0;pointer-events:none;z-index:1;overflow:hidden}.pzBf{position:absolute;line-height:1;animation:pzFly 18s ease-in-out infinite}.pzBf b{display:inline-block;font-weight:normal;animation:pzFlap .4s ease-in-out infinite alternate}@keyframes pzFly{0%,100%{transform:translate(0,0) rotate(-8deg)}25%{transform:translate(var(--x1),var(--y1)) rotate(14deg)}50%{transform:translate(var(--x2),var(--y2)) rotate(-10deg)}75%{transform:translate(var(--x3),var(--y3)) rotate(12deg)}}@keyframes pzFlap{from{transform:scaleX(1)}to{transform:scaleX(.3)}}@media (prefers-reduced-motion:reduce){.pzSpW,.pzStars,.pzBfs{display:none}}'; document.head.appendChild(_s2); }
    var h = head('🧩 Masalalar', '<button id="pzTop" style="' + BG + '">🏆 TOP</button>'), shown = 0;
    var _sp2 = ''; if (curFo && !curLv) { for (var _k = 0; _k < 18; _k++) _sp2 += '<i style="--a:' + (_k * 20) + 'deg;--r:' + (60 + (_k % 3) * 28) + 'px;animation-delay:' + (_k * 0.18) + 's"></i>'; _sp2 = '<span class="pzSpW">' + _sp2 + '</span>'; }
    h += '<div style="margin:6px 0 12px;font-weight:bold;position:relative;display:inline-block;padding:4px 14px">' + (curLv === 9 ? 'Aralash masalalar' : curLv ? LV[curLv] : '📁 ' + esc(curFo)) + _sp2 + '</div>';
    if (curFo && !curLv) h += '<div style="margin-bottom:12px">' + (S.link ? '<button id="pzShF" style="' + BS + '">🔗 Guruhga yuborish</button>' : '') + '<button id="pzHall" style="' + BG + '">🎮 O‘yin zaliga</button><button id="pzRk" style="' + BG + '">🏅 Unvonlar</button></div>';
    if (curFo && !curLv && S.promo && Date.now() < S.promo) h += '<div style="font-size:13px;margin:-4px 0 12px;padding:8px 10px;border-radius:10px;background:#2a2560">🎁 Aksiya (' + window.pzLeft(S.promo - Date.now()) + ' qoldi): havolangiz orqali kirgan har bir yangi o‘yinchi masala yechsa, sizga +100 🪙' + (S.inv ? '<br>👥 Taklif qilinganlar: ' + S.inv.total : '') + '</div>';
    if (S.admin) h += '<div style="margin-bottom:12px"><button id="pzAdd" style="' + BS + '">➕ Masala</button>' + (curFo ? '<button id="pzRF" style="' + BG + '">✏️ Nomi</button><button id="pzDF" style="' + BG + '">🗑 Papkani o‘chirish</button>' : '') + '</div>';
    S.list.forEach(function (p, i) {
      if (curLv === 9 ? foOf(p) : curLv ? (lvOf(p) !== curLv || foOf(p)) : foOf(p) !== curFo) return;
      shown++;
      var ok = (S.solved || []).indexOf(p.id) >= 0;
      h += '<div data-i="' + i + '" style="' + CARD + '">' + (S.admin ? '<button data-mv="' + i + '" style="float:right;background:#262b5a;color:#fff;border:0;border-radius:8px;padding:4px 8px;font-size:14px">📁</button>' : '') + '<b>' + (ok ? '✅ ' : '') + esc(p.title) + (S.admin && (S.reels || []).indexOf(p.id) >= 0 ? ' 🎬' : '') + '</b><div style="font-size:12px;opacity:.65;margin-top:4px">' + LV[lvOf(p)] + ' · 👥 ' + (p.cnt || 0) + ' · ' + (p.side === 'w' ? '⚪ Oq yuradi' : '⚫ Qora yuradi') + (p.author ? ' · ✍️ ' + esc(p.author) : '') + '</div></div>';
    });
    if (!shown) h += '<div style="padding:24px;opacity:.7">Bu papkada masala yo‘q</div>';
    if (curFo && !curLv) { var _stz = ''; for (var _q = 0; _q < 22; _q++) _stz += '<i style="left:' + Math.round(Math.random() * 96) + '%;top:' + Math.round(Math.random() * 92) + '%;animation-delay:' + (Math.random() * 3).toFixed(2) + 's;animation-duration:' + (2.4 + Math.random() * 2).toFixed(2) + 's"></i>'; h += '<div class="pzStars">' + _stz + '</div>';
      var _bf = '', _hu = [0, 60, 120, 180, 240, 300, 330], _rr = function (m) { return Math.round((Math.random() * 2 - 1) * m); };
      for (var _b2 = 0; _b2 < 7; _b2++) _bf += '<span class="pzBf" style="left:' + Math.round(5 + Math.random() * 85) + '%;top:' + Math.round(10 + Math.random() * 75) + '%;font-size:' + Math.round(22 + Math.random() * 14) + 'px;--x1:' + _rr(130) + 'px;--y1:' + _rr(110) + 'px;--x2:' + _rr(160) + 'px;--y2:' + _rr(140) + 'px;--x3:' + _rr(130) + 'px;--y3:' + _rr(110) + 'px;animation-duration:' + (14 + Math.random() * 10).toFixed(1) + 's;animation-delay:-' + (Math.random() * 10).toFixed(1) + 's"><b style="filter:hue-rotate(' + _hu[_b2] + 'deg) saturate(1.4)">🦋</b></span>';
      h += '<div class="pzBfs">' + _bf + '</div>'; }
    ov.innerHTML = h;
    on('#pzBack', function () { curLv = 0; curFo = ''; bulk.on = false; bulk.sel = {}; list(); });
    on('#pzTop', pzTop); on('#pzQzP', qzPanel);
    try { bulkUi(); } catch (e) {}
    // masaladan qaytganda ro'yxat oxirgi ochilgan masala yonida tursin
    try {
      var _lid = window.__pzLast;
      if (_lid) {
        var _cs = ov.querySelectorAll('[data-i]'), _el = null;
        for (var _q = 0; _q < _cs.length; _q++) { var _pp = S.list[Number(_cs[_q].getAttribute('data-i'))]; if (_pp && _pp.id === _lid) { _el = _cs[_q]; break; } }
        if (_el) {
          var _go = function () { _el.scrollIntoView({ block: 'center' }); };
          _go(); requestAnimationFrame(_go); setTimeout(_go, 60);
          _el.style.transition = 'box-shadow .3s'; _el.style.boxShadow = '0 0 0 3px #ffcf3f';
          setTimeout(function () { _el.style.boxShadow = ''; }, 1500);
        }
      }
    } catch (e) {}
    (function () {
      var cs = (S.settings || {})[curFo] || {}, inF = !curLv && curFo, lockOn = inF && cs.lock && !S.admin, blocked = false;
      function setDlg() {
        var cur = (S.settings || {})[curFo] || {}, T = [[0, 'Oʻchiq'], [20, '20 s'], [30, '30 s'], [60, '1 daq'], [120, '2 daq'], [180, '3 daq'], [240, '4 daq'], [300, '5 daq']];
        var h = head('⚙️ ' + esc(curFo));
        h += '<div style="margin:6px 0 8px">⏱ Vaqt chegarasi (har masalaga)</div><div>';
        T.forEach(function (x) { h += '<button data-t="' + x[0] + '" style="' + ((cur.time || 0) === x[0] ? BS : BG) + ';margin:0 6px 8px 0">' + x[1] + '</button>'; });
        h += '</div><div style="margin:14px 0 8px">🔒 Ketma-ket ochilish (oldingisini yechmasa keyingisi yopiq)</div><button id="pzLk" style="' + (cur.lock ? BS : BG) + '">' + (cur.lock ? 'Yoqiq' : 'Oʻchiq') + '</button>';
        ov.innerHTML = h;
        on('#pzBack', items);
        Array.prototype.forEach.call(ov.querySelectorAll('[data-t]'), function (e) {
          e.onclick = function () { api('/api/puzzle/settings', { folder: curFo, time: Number(e.getAttribute('data-t')) }).then(function (d) { if (d && d.settings) S.settings = d.settings; setDlg(); }); };
        });
        on('#pzLk', function () { api('/api/puzzle/settings', { folder: curFo, lock: !cur.lock }).then(function (d) { if (d && d.settings) S.settings = d.settings; setDlg(); }); });
      }
      var df = ov.querySelector('#pzDF');
      if (S.admin && df) {
        var sb = document.createElement('button'); sb.id = 'pzSet'; sb.setAttribute('style', df.getAttribute('style')); sb.textContent = '⚙️ Sozlamalar'; df.parentNode.appendChild(sb); sb.onclick = setDlg;
      }
      var cards = ov.querySelectorAll('[data-i]');
      if (inF && cards.length) {
        var info = document.createElement('div');
        info.style.cssText = 'font-size:13px;opacity:.75;margin:-2px 0 10px';
        info.textContent = (cs.time ? '⏱ ' + (cs.time >= 60 ? (cs.time / 60) + ' daqiqa' : cs.time + ' soniya') : '⏱ vaqt chegarasiz') + (cs.lock ? ' · 🔒 ketma-ket' : '');
        cards[0].parentNode.insertBefore(info, cards[0]);
      }
      Array.prototype.forEach.call(cards, function (e) {
        var q = S.list[Number(e.getAttribute('data-i'))], ok = (S.solved || []).indexOf(q.id) >= 0, bt = (S.best || {})[q.id], meta = e.querySelector('div'), b0 = e.querySelector('b');
        if (bt && meta) meta.textContent += ' · 🏅 ' + bt + ' s';
        if (lockOn && blocked) {
          e.style.opacity = '.45';
          if (b0) b0.textContent = '🔒 ' + b0.textContent;
          e.addEventListener('click', function (ev) { ev.stopImmediatePropagation(); var m = '🔒 Avval oldingi masalani yeching'; if (tg && tg.showAlert) tg.showAlert(m); else alert(m); }, true);
        }
        if (!ok) blocked = true;
        if (S.admin && !q.et) {
          var qb = document.createElement('button'), qs = function () { var a = qzIn(q.id); qb.textContent = a ? 'Viktorinada' : 'Viktorinaga'; qb.style.background = a ? '#2b8a3e' : '#262b5a'; };
          qb.setAttribute('style', 'float:right;color:#fff;border:0;border-radius:8px;padding:4px 8px;font-size:13px;margin-left:6px'); qs();
          qb.onclick = function (ev) { ev.stopPropagation(); qzTog(q.id, function (d) { if (d.error) alert(d.error); qs(); }); };
          e.insertBefore(qb, e.firstChild);
        }
        if (S.admin) {
          [['dn', '⬇️'], ['up', '⬆️']].forEach(function (x) {
            var bb = document.createElement('button');
            bb.textContent = x[1];
            bb.setAttribute('style', 'float:right;background:#262b5a;color:#fff;border:0;border-radius:8px;padding:4px 8px;font-size:14px;margin-left:6px');
            bb.onclick = function (ev) { ev.stopPropagation(); api('/api/puzzle/order', { id: q.id, dir: x[0] }).then(function () { load(); }); };
            e.insertBefore(bb, e.firstChild);
          });
        }
      });
    })();
    on('#pzAdd', function () { newPz(curLv === 9 ? 0 : curLv, curLv ? '' : curFo); });
    function rankDlg() {
      var t = (S.inv && S.inv.total) || 0, RK = S.ranks || [], cur = null, nxt = null;
      RK.forEach(function (r) { if (t >= r.n) cur = r; else if (!nxt) nxt = r; });
      var h = head('🏅 Unvonlar');
      h += '<div style="' + CARD + '"><div style="font-size:12px;opacity:.65">JORIY UNVON</div><b style="font-size:20px">' + (cur ? esc(cur.name) : 'Hali unvon yo‘q') + '</b><div style="font-size:13px;margin-top:6px">' + (nxt ? '⬆️ ' + esc(nxt.name) + ' bo‘lish uchun yana ' + (nxt.n - t) + ' ta do‘st kerak' : '🎉 Eng yuqori unvon!') + '</div>' + (nxt ? '<div style="height:8px;border-radius:4px;background:#2c3070;margin-top:8px"><div style="height:8px;border-radius:4px;background:#ffd86b;width:' + Math.min(100, Math.round(t / nxt.n * 100)) + '%"></div></div><div style="text-align:right;font-size:12px;margin-top:4px">' + t + ' / ' + nxt.n + '</div>' : '') + '</div>';
      if (S.promo && Date.now() < S.promo) h += '<div style="font-size:14px;margin:0 0 12px;padding:10px;border-radius:10px;background:#2a2560">⏰ Aksiya tugashiga: <b>' + window.pzLeft(S.promo - Date.now()) + '</b><br>Har bir yangi o‘yinchi uchun +100 🪙</div>';
      else h += '<div style="font-size:13px;opacity:.7;margin-bottom:12px">Aksiya tugagan</div>';
      h += '<div style="font-size:12px;opacity:.65;margin:8px 0">BARCHA UNVONLAR</div>';
      RK.slice().reverse().forEach(function (r) {
        h += '<div style="' + CARD + ';display:flex;justify-content:space-between;align-items:center;opacity:' + (t >= r.n ? 1 : 0.65) + '"><div><b>' + (t >= r.n ? '✅ ' : '') + esc(r.name) + '</b><div style="font-size:12px;opacity:.65">' + r.n + '+ taklif</div></div><b style="color:#ffb84d">' + r.gem + ' 🪙</b></div>';
      });
      h += '<div style="font-size:12px;opacity:.65;margin:14px 0 8px">🏆 ENG KO‘P TAKLIF QILGANLAR</div>';
      var tp = S.topInv || [];
      if (!tp.length) h += '<div style="opacity:.7;padding:8px 0">Hali hech kim taklif qilmagan</div>';
      tp.forEach(function (x, i) { h += '<div style="display:flex;justify-content:space-between;padding:6px 2px"><span>' + (i + 1) + '. ' + esc(x.name) + '</span><b>' + x.total + ' ta</b></div>'; });
      if (S.link) h += '<div style="margin-top:14px"><button id="pzInv" style="' + BS + '">🔗 Do‘stga taklif qilish</button></div>';
      ov.innerHTML = h;
      on('#pzBack', items);
      on('#pzInv', function () {
        var nm = curFo, e64 = btoa(unescape(encodeURIComponent(nm))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        var u = S.link + '?startapp=pf_' + S.myId + '_' + e64, tx = '🧩 Shashka masalalari: ' + nm;
        var sh = 'https://t.me/share/url?url=' + encodeURIComponent(u) + '&text=' + encodeURIComponent(tx);
        if (tg && tg.openTelegramLink) tg.openTelegramLink(sh); else window.open(sh, '_blank');
      });
    }
    on('#pzRk', rankDlg);
    on('#pzShF', function () {
      var nm = curFo, e64 = btoa(unescape(encodeURIComponent(nm))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      var u = S.link + '?startapp=pf_' + S.myId + '_' + e64, t = '🧩 Shashka masalalari: ' + nm;
      var sh = 'https://t.me/share/url?url=' + encodeURIComponent(u) + '&text=' + encodeURIComponent(t);
      if (tg && tg.openTelegramLink) tg.openTelegramLink(sh); else window.open(sh, '_blank');
    });
    on('#pzHall', function () {
      close();
      setTimeout(function () {
        var nb = document.querySelector('#nvBar button[data-k="pl"]'); if (nb) { nb.click(); return; }
        var t = Array.prototype.slice.call(document.querySelectorAll('*')).filter(function (e) { return /^\s*(🎮\s*)?O[‘'ʻ’]yin\s*$/.test(e.textContent || ''); });
        if (t.length) t[t.length - 1].click();
      }, 150);
    });
    on('#pzRF', function () {
      var f = curFo, n = cleanName(prompt('Papkaning yangi nomi:', f)); if (!n || n === f) return;
      api('/api/puzzle/folder', { name: f, ren: n }).then(function () { curFo = n; load(); });
    });
    on('#pzDF', function () {
      var f = curFo;
      if (!confirm('"' + f + '" papkasi o‘chirilsinmi? Masalalar saqlanadi.')) return;
      api('/api/puzzle/folder', { name: f, del: true }).then(function () { curFo = ''; load(); });
    });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-i]'), function (e) {
      e.onclick = function () { window.__pzMapKey = undefined; play(S.list[Number(e.getAttribute('data-i'))]); };
    });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-mv]'), function (e) {
      e.onclick = function (ev) { ev.stopPropagation(); moveDlg(S.list[Number(e.getAttribute('data-mv'))]); };
    });
  }

  // ---- yechish
  function pzTop() {
    ov.innerHTML = head('🏆 Masalalar TOP') + '<div style="padding:30px;opacity:.7">Yuklanmoqda…</div>';
    on('#pzBack', list);
    api('/api/puzzles/top').then(function (d) {
      var h = head('🏆 Masalalar TOP'), t = d.top || [];
      if (!t.length) h += '<div style="padding:30px;opacity:.7">Hozircha hech kim yechmagan</div>';
      t.forEach(function (x, i) {
        h += '<div style="text-align:left;background:' + (x.me ? '#262b66' : '#161a3a') + ';border:1px solid #262b5a;border-radius:14px;padding:10px 12px;margin-bottom:8px;display:flex;justify-content:space-between"><span>' + (['🥇', '🥈', '🥉'][i] || (i + 1) + '.') + ' ' + esc(x.name) + '</span><b>✅ ' + x.n + '</b></div>';
      });
      if (d.rank > 100) h += '<div style="margin-top:10px;opacity:.85">Sizning o‘rningiz: ' + d.rank + ' · ✅ ' + d.n + '</div>';
      ov.innerHTML = h; on('#pzBack', list);
    }).catch(function () { ov.innerHTML = head('🏆 TOP') + '<div style="padding:30px">Server bilan aloqa yo‘q</div>'; on('#pzBack', list); });
  }
  function play(p) {
    // ♔ etyud: yechim yo'llari (A/B/C variantlar) birinchi ochilganda yuklanadi
    if (p && p.et && !(p.sols && p.sols.length)) {
      var _orig = S.list.filter(function (x) { return x.id === p.id; })[0];
      if (_orig && _orig.sols) { p = _orig; } else {
        ov.innerHTML = head('🧩 ' + esc(p.title)) + '<div style="padding:30px;opacity:.7">Yuklanmoqda…</div>'; on('#pzBack', list);
        fetch('/api/etudes/pz/' + encodeURIComponent(p.id), { headers: { 'x-init-data': (tg && tg.initData) || '' } }).then(function (r) { return r.json(); }).then(function (d) {
          if (!d || !d.sols || !d.sols.length) { ov.innerHTML = head('🧩 ' + esc(p.title)) + '<div style="padding:30px">Yuklab bo‘lmadi</div>'; on('#pzBack', list); return; }
          if (_orig) { _orig.sols = d.sols; _orig.sol = d.sols[0]; }
          play(Object.assign({}, p, { sols: d.sols, sol: d.sols[0] }));
        }).catch(function () { ov.innerHTML = head('🧩 ' + esc(p.title)) + '<div style="padding:30px">Server bilan aloqa yo‘q</div>'; on('#pzBack', list); });
        return;
      }
    }
    var lesson = activeTopic && activeTopic.ids.indexOf(p.id)>=0 ? activeTopic : null;
    window.__pzLast = p && p.id; /*PZBACKPOS*/
    p = Object.assign({}, p);
    var lines = ((p.sols && p.sols.length) ? p.sols : [p.sol]).map(function (l) { return l.slice(); });
    if (p.et) { var _u = {}; lines = lines.filter(function (l) { var k = JSON.stringify(l); if (_u[k]) return false; _u[k] = 1; return true; }); }
    var alive = lines.map(function (_, i) { return i; });
    // ♔ etyud: har bir variant (qoraning har xil himoyasi) alohida yechiladi — hammasi tugagach "yechildi"
    var multi = !!p.et && lines.length > 1, doneL = {}, hist = [];
    // kitobdan tashqari (lekin to'g'ri) yo'l: server baza/dvigatel bilan tekshiradi, qora javobini ham o'sha beradi
    var free = false, fst = null, fn = 0, ext = false;
    // 🧩 chala kombinatsiya: kitob masalasida yechim tugagach, o'yinchi donalarni urib olguncha davom etadi (server: pzext.js)
    var extOk = !p.et && curBook && curBook.kind !== 'e' && curBook.arr.some(function (x) { return x.id === p.id; }) && (p.goal || 'win') !== 'draw' && !/^Petrova/.test(p.folder || '');   // Petrova — qadamma-qadam endshpil darslari, kombinatsiya emas
    function matN(b, sd) { var n = 0; for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) { var v = b[r][c]; if (sideOf(v) === sd && !(b.dead || []).some(function (x) { return x[0] === r && x[1] === c; })) n += v > 2 ? 2 : 1; } return n; }
    var OPP = p.side === 'w' ? 'b' : 'w';
    function took() { return { got: matN(p.board, OPP) - matN(g.b, OPP), gave: matN(p.board, p.side) - matN(g.b, p.side) }; }
    function combDone() {
      if (!matN(g.b, OPP)) return true;
      var t = took(), lg = legal(g.b, g.side, g.forced), cap = lg.some(function (s) { return !!s.x; });
      return t.got - t.gave >= 1 && !cap;
    }
    function extMsg(pre) { var t = took(); return (pre ? pre + ' · ' : '') + 'Olingan: ' + t.got + ' · berilgan: ' + t.gave; }
    function extStart() {
      ext = true; free = true; fn = 0;
      msg = '✅ Kombinatsiya to‘g‘ri! Endi uni oxiriga yetkazing — donalarni urib oling (raqib: King Kong) · ' + extMsg(); draw();
      if (g.side === p.side) return;
      busy = true; var mt = myT;
      fetch('/api/pzext/judge', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-init-data': (tg && tg.initData) || '' }, body: JSON.stringify({ id: p.id, mode: 'start', b: to64(g.b) }) })
        .then(function (r) { return r.json(); }).catch(function () { return null; }).then(function (d) {
          if (mt !== window.__pzTok) return;
          if (!d || !d.keep) { busy = false; ext = false; free = false; return freeDone(); }   // server javob bermasa — eskicha yakunlanadi
          if (d.solved && !d.reply) { busy = false; return freeDone(); }
          setTimeout(function () { applyReply(d.reply || []); busy = false; if (d.solved || combDone()) return freeDone(); msg = '✅ Kombinatsiya to‘g‘ri! Endi uni oxiriga yetkazing — donalarni urib oling · ' + extMsg(); draw(); }, 450);
        });
    }
    function applyReply(rp) { for (var i = 1; i < rp.length; i++) { var a = rp[i - 1], z = rp[i], s3 = findStep(legal(g.b, g.side, g.forced), [a >> 3, a & 7], [z >> 3, z & 7]); if (!s3) break; g = adv(g, s3); } }
    function to64(b8) { var o = []; for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) { var v = b8[r][c]; o.push(v === 1 ? 1 : v === 3 ? 2 : v === 2 ? -1 : v === 4 ? -2 : 0); } return o; }
    function judgeMove() {
      busy = true; sel = null; msg = '⏳ Tekshirilmoqda…'; draw();
      var mt = myT, f0 = fst;
      fetch(ext ? '/api/pzext/judge' : '/api/etudes/judge', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-init-data': (tg && tg.initData) || '' }, body: JSON.stringify({ id: p.id, b: to64(f0.b), path: f0.path, n: fn }) })
        .then(function (r) { return r.json(); }).catch(function () { return { keep: false, why: 'net' }; }).then(function (d) {
          if (mt !== window.__pzTok) return;
          fst = null;
          if (!d || !d.keep) {
            g = { b: f0.b, side: p.side, forced: null }; busy = false; errs++; markFail(); penErr();
            var why = d && d.why;
            if (ext && why === 'worse') { msg = '❌ Bu yurish kombinatsiyani buzadi — boshqasini sinang (xato: ' + errs + ') · ' + extMsg(); draw(); return; }
            msg = (why === 'busy' || why === 'eng' || why === 'err' || why === 'net') ? '⏳ Tekshirib bo‘lmadi — qaytadan urinib ko‘ring' : '❌ Noto‘g‘ri' + (why === 'loss' ? ' — bu yurishdan keyin oq yutqazadi' : why === 'draw' ? ' — bu yurish faqat durangga olib keladi' : ', boshqa yurishni sinang') + ' (xato: ' + errs + ')';
            draw(); return;
          }
          var was = free; free = true; fn++;
          if (d.solved && !(ext && d.reply)) { busy = false; return freeDone(); }
          msg = ext ? extMsg('✅ To‘g‘ri') : was ? '✅ To‘g‘ri' : '✅ To‘g‘ri — kitobdagidan boshqa yo‘l, natija saqlanadi'; draw();
          setTimeout(function () {
            if (mt !== window.__pzTok) return;
            var rp = d.reply || [];
            for (var i = 1; i < rp.length; i++) { var a = rp[i - 1], z = rp[i], s3 = findStep(legal(g.b, g.side, g.forced), [a >> 3, a & 7], [z >> 3, z & 7]); if (!s3) break; g = adv(g, s3); }
            busy = false; if (ext && (d.solved || combDone())) return freeDone(); if (ext) msg = extMsg('✅ To‘g‘ri · sizning navbatingiz'); draw();
          }, 450);
        });
    }
    function freeDone() { if (alive.length) doneL[alive[0]] = 1; free = false; fn = 0; if (ext) { var t = took(); window.__pzExtMsg = 'Kombinatsiya yakunlandi! ' + t.gave + ' ta berdingiz, ' + t.got + ' ta oldingiz'; } afterDone(); }
    function nDone() { return Object.keys(doneL).length; }
    p.sol = lines[0];
    var g = { b: copy(p.board), side: p.side, forced: null }, idx = 0, sel = null, msg = '', done = false, busy = false;
    var _fs = (S.settings || {})[foOf(p)] || {}, tLim = _fs.time || 0, t0 = Date.now(), errs = 0, hints = 0, failSent = false, tOut = false, fin = -1, myT = window.__pzTok = (window.__pzTok || 0) + 1;
    function pzEl() { return Math.floor((Date.now() - t0) / 1000); }
    function pzFmt(s) { return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
    function tmText() { var s = fin >= 0 ? fin : pzEl(); return (tLim && fin < 0) ? '⏱ ' + pzFmt(Math.max(0, tLim - s)) + (tOut ? ' · vaqt tugadi' : '') : '⏱ ' + pzFmt(s); }
    var _iv = setInterval(function () {
      var el = document.getElementById('pzTm');
      if (window.__pzTok !== myT || !el || done) { clearInterval(_iv); return; }
      if (tLim && pzEl() >= tLim) { tOut = true; done = true; msg = '⏰ Vaqt tugadi! «Qayta» tugmasini bosing'; clearInterval(_iv); draw(); return; }
      el.textContent = tmText();
    }, 500);
    function same(x, y) { return x && y && x[0] === y[0] && x[1] === y[1] && x[2] === y[2] && x[3] === y[3]; }
    function pick(st) {
      var m = null, keep = [], want = [st.f[0], st.f[1], st.t[0], st.t[1]];
      alive.forEach(function (i) { var x = lines[i][idx]; if (same(x, want)) { keep.push(i); m = x; } });
      // dama urganda boshqa (lekin teng kuchli) katakka tushsa ham qabul qilamiz: o'sha donani urgan va yechimning davomi ham to'g'ri bo'lsa /*ALTLAND*/
      if (!keep.length && st.x) alive.forEach(function (i) {
        if (keep.length) return;
        var x = lines[i][idx]; if (!x || x[0] !== st.f[0] || x[1] !== st.f[1]) return;
        var es = findStep(legal(g.b, g.side, g.forced), [x[0], x[1]], [x[2], x[3]]);
        if (!es || !es.x || es.x[0] !== st.x[0] || es.x[1] !== st.x[1]) return;
        var gg = adv(g, st), ok = true;
        for (var k = idx + 1; k < lines[i].length; k++) { var y = lines[i][k], s2 = findStep(legal(gg.b, gg.side, gg.forced), [y[0], y[1]], [y[2], y[3]]); if (!s2) { ok = false; break; } gg = adv(gg, s2); }
        if (ok) { lines[i][idx] = want; keep.push(i); m = want; }
      });
      if (keep.length) {
        alive = keep;
        var fin = keep.filter(function (i) { return lines[i].length === idx + 1; });
        p.sol = lines[fin.length ? fin[0] : keep[0]];
      }
      return m;
    }
    function oppPick() {
      var c = alive.filter(function (i) { return lines[i][idx]; });
      if (!c.length) return p.sol[idx];
      if (multi) { var c2 = c.filter(function (i) { return !doneL[i]; }); if (c2.length) c = c2; }
      var x = lines[c[Math.floor(Math.random() * c.length)]][idx];
      alive = c.filter(function (j) { return same(lines[j][idx], x); });
      p.sol = lines[alive[0]];
      return x;
    }
    function draw() {
      var tg2 = [];
      if (sel) tg2 = legal(g.b, g.side, g.forced).filter(function (s) { return s.f[0] === sel[0] && s.f[1] === sel[1]; }).map(function (s) { return s.t; });
      if (!document.getElementById('pzCss')) { var _st = document.createElement('style'); _st.id = 'pzCss'; _st.textContent = '.pzWrap{position:relative;display:inline-block;margin:18px 0 10px}.pzBig{position:relative;font-size:21px!important;padding:18px 38px!important;border-radius:18px!important;font-weight:700;animation:pzGlow 1.5s ease-in-out infinite}.pzO{position:absolute;left:0;right:0;top:0;bottom:0;pointer-events:none;transform:scaleY(.5)}.pzO i{position:absolute;left:50%;top:50%;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:#ffd86b;box-shadow:0 0 8px #ffd86b;animation:pzOrb 3s linear infinite}@keyframes pzOrb{from{transform:rotate(0deg) translateX(125px)}to{transform:rotate(360deg) translateX(125px)}}@keyframes pzGlow{0%,100%{box-shadow:0 0 14px #6b5cf0}50%{box-shadow:0 0 34px #a99bff}}'; document.head.appendChild(_st); }
      var _bi = curBook ? curBook.arr.findIndex(function (x) { return x.id === p.id; }) : -1;   // kitobda: nom ham kitob raqami bilan
      var h = head('🧩 ' + (lesson ? esc(lesson.title) + ' · ' + (lesson.ids.indexOf(p.id)+1) + '-masala' : _bi >= 0 ? (curBook.kind === 'e' || curBook.kind === 'r' ? esc(curBook.title) : curBook.n + '-kitob') + ' · ' + ((curBook.kind === 'r' ? (curBook.from || 1) : 1) + _bi) + '-masala' : esc(p.title)));
      h += '<div style="margin-bottom:8px">' + (p.side === 'w' ? '⚪ Oq yuradi' : '⚫ Qora yuradi') + ' · ' + (_bi >= 0 && curBook.kind === 'r' ? esc(curBook.title) : _bi >= 0 && curBook.kind !== 'e' ? (curBook.kind === 's' ? 'Sodda' : 'Murakkab') : LV[p.level]) + (multi ? ' · 🔀 ' + nDone() + ' / ' + lines.length + ' variant' : '') + '</div>' + '<div id="pzTm" style="font-size:20px;font-weight:bold;margin-bottom:6px">' + tmText() + '</div>';
      h += boardHtml(g.b, { sel: sel, hl: tg2 });
      h += '<div style="min-height:28px;margin:10px 0;font-size:16px">' + msg + '</div>';
      var _a = sibs(), _i = _a.findIndex(function (x) { return x.id === p.id; }), _day = isDay();
      if (_day) {
        var _sv = S.solved || [], _dn = _a.filter(function (x) { return _sv.indexOf(x.id) >= 0; }).length;
        h += '<div style="margin:4px 0 8px;font-weight:800;color:#ffcf3f">📗 Kunlik masala ' + (_i + 1) + ' / ' + _a.length + ' · ✅ ' + _dn + ' yechildi</div>';
        if (_dn >= _a.length && done) h += '<div style="margin:6px auto 10px;max-width:420px;padding:14px;border-radius:16px;background:linear-gradient(90deg,#16a34a,#0f8a63);font-weight:800;font-size:16px">🎉 Bugungi ' + _a.length + ' ta masala tugadi!<br><small style="font-weight:600;opacity:.9">Ertaga Petrova kitobidan yangi masalalar</small></div><button id="pzDayEnd" style="' + BS + '">📋 Vazifalarga qaytish</button>';
      } else
      h += '<div style="margin:4px 0 8px;opacity:.75">' + (_i + 1) + ' / ' + _a.length + '</div>';
      if (lesson && done && _i === _a.length-1) h += '<button id="pzLessonEnd" style="'+BS+'">Mavzuga qaytish</button>';
      if (_a.length > 1 && !(lesson && _i >= _a.length-1) && !(_day && _i >= _a.length - 1) && window.__pzMapKey !== '') h += done ? ('<div style="text-align:center"><span class="pzWrap"><span class="pzO">' + [0,1,2,3,4,5,6,7].map(function (k) { return '<i style="animation-delay:-' + (k * 0.375) + 's"></i>'; }).join('') + '</span><button id="pzNext" class="pzBig" style="' + BS + '">➡️ Keyingi masala</button></span></div>') : '<button id="pzNext" style="' + BG + '">➡️ Keyingi</button>';
      if (_i > 0) h += '<button id="pzPrev" style="' + BG + '">⬅️ Oldingi</button>';
      h += '<button id="pzR" style="' + BG + '">🔄 Qayta</button><button id="pzH" style="' + BS + '">💡 Ko‘rsatma</button><button id="pzXR" style="' + BG + '">Xato bor</button>';
      if (S.link) h += '<button id="pzS" style="' + BS + '">📤 Yuborish</button>'; if (S.admin && !p.et) h += '<button id="pzE" style="' + BS + '">🛠 Tahrirlash</button>'; if (S.admin && !p.et) h += '<button id="pzN" style="' + BG + '">✏️ Nomi</button>'; if (S.admin && !p.et) h += '<button id="pzD" style="' + BG + '">🗑 O‘chirish</button>'; if (S.admin && !p.et) h += '<button id="pzQz" style="' + BG + (qzIn(p.id) ? ';background:#2b8a3e' : '') + '">' + (qzIn(p.id) ? 'Viktorinada' : 'Viktorinaga') + '</button>'; if (S.admin) h += '<button id="pzRl" style="' + BG + '">🎬 Reel' + ((S.reels || []).indexOf(p.id) >= 0 ? ' ✓' : '') + '</button>';
      ov.innerHTML = h; try { pzSkin(ov); } catch (e) {}
      on('#pzLessonEnd', function(){topicView(lesson);});
      on('#pzBack', function () { if(lesson)return topicView(lesson); dayIds = null; if (window.__advRet) { var _ar = window.__advRet; window.__advRet = null; return advOpen({ k: _ar.k }); } if (window.__pzChkBack) { window.__pzChkBack = 0; return pzChkView(); } if (curBook && curBook.arr.some(function (x) { return x.id === p.id; })) { if (curBook.kind === 'r') { var _rb = curBook.land ? rankByKey(curBook.rk) : curBook; if (_rb) return rankView(_rb); } return bookView(curBook); } list(); });
      on('#pzDayEnd', function () { dayIds = null; close(); if (window.dqOpen) window.dqOpen(); });
      on('#pzXR', function () { pzReport(p); });
      on('#pzPrev', function () { var a = sibs(), i = a.findIndex(function (x) { return x.id === p.id; }); if (i > 0) play(a[i - 1]); });
      on('#pzNext', goNext);
      on('#pzR', function () { play(p); });
      on('#pzE', function () { window.__pzTok = (window.__pzTok || 0) + 1; editor(p); });
      on('#pzS', function () {
        var u = S.link + '?startapp=pz_' + p.id, t = '🧩 Shashka masalasi: ' + p.title;
        var sh = 'https://t.me/share/url?url=' + encodeURIComponent(u) + '&text=' + encodeURIComponent(t);
        if (tg && tg.openTelegramLink) tg.openTelegramLink(sh); else window.open(sh, '_blank');
      });
      on('#pzQz', function () { qzTog(p.id, function (d) { msg = d.error ? d.error : d.on ? 'Viktorina navbatiga qo‘shildi (' + d.pos + '-o‘rin)' : 'Viktorina navbatidan olindi'; draw(); }); });
      on('#pzRl', function () {   // 🎬 shu masaladan Instagram Reel videosi — bot Telegram'ga yuboradi
        if ((S.reels || []).indexOf(p.id) >= 0 && !confirm('Bu masaladan Reel avval yasalgan. Yana yasalsinmi?')) return;
        msg = '⏳ So‘rov yuborilmoqda…'; draw();
        api('/api/reel', { id: p.id }).then(function (d) {
          if (d && d.ok) { S.reels = S.reels || []; if (S.reels.indexOf(p.id) < 0) S.reels.push(p.id); msg = '🎬 Video tayyorlanmoqda (~' + (d.dur || 30) + ' s) — 1–3 daqiqada bot Telegram’da yuboradi'; }
          else msg = '⚠️ ' + ((d && d.error) || 'Video yasab bo‘lmadi');
          draw();
        }).catch(function () { msg = '⚠️ Server bilan aloqa yo‘q'; draw(); });
      });
      on('#pzN', function () {
        var n = prompt('Yangi nom:', p.title); if (n === null) return; n = n.trim(); if (!n) return;
        api('/api/puzzle/rename', { id: p.id, title: n }).then(function (d) {
          if (d && d.ok) { p.title = d.title; S.list.forEach(function (x) { if (x.id === p.id) x.title = d.title; }); msg = '✅ Nom o‘zgardi'; }
          else msg = '⚠️ Nom o‘zgarmadi';
          draw();
        });
      });
      on('#pzH', function () { if (ext) { msg = '💡 Urish majburiy — urish bo‘lsa uring, bo‘lmasa raqib donalarini olishga yo‘l oching · ' + extMsg(); draw(); return; } if (free) { msg = '💡 Siz kitobdagidan boshqa yo‘ldasiz — o‘zingiz davom eting yoki «Qayta» bosing'; draw(); return; } if (!done && !busy && g.side === p.side && p.sol[idx]) { hints++; markFail(); sel = [p.sol[idx][0], p.sol[idx][1]]; draw(); } });
      on('#pzD', function () {
        if (!confirm('Masala o‘chirilsinmi?')) return;
        api('/api/puzzle/del', { id: p.id }).then(function () { load(); });
      });
      bindBoard(tap);
    }
    function isDay() { return !!(dayIds && dayIds.indexOf(p.id) >= 0); }
    function sibs() { if(lesson)return topicArr(lesson); if (window.__advRet && window.__advRet.arr && window.__advRet.arr.some(function (x) { return x.id === p.id; })) return window.__advRet.arr.slice(); if (curBook && curBook.arr.some(function (x) { return x.id === p.id; })) return curBook.arr.slice(); if (isDay()) return dayIds.map(function (id) { return S.list.filter(function (x) { return x.id === id; })[0]; }).filter(Boolean); var f = foOf(p); return S.list.filter(function (x) { return foOf(x) === f; }).sort(function (x, y) { return (x.no || 0) - (y.no || 0); }); }
    function goNext() { if (_fs.lock && !done && !S.admin && (S.solved || []).indexOf(p.id) < 0) { msg = '🔒 Avval shu masalani yeching'; draw(); return; }
      var inBk = !S.admin && (S.solved || []).indexOf(p.id) < 0 && ((curBook && curBook.arr.some(function (x) { return x.id === p.id; })) || (window.__advRet && window.__advRet.arr && window.__advRet.arr.some(function (x) { return x.id === p.id; })));
      if (inBk) { msg = '🔒 Avval shu masalani yeching'; draw(); return; }
      var a = sibs(), i = a.findIndex(function (x) { return x.id === p.id; }), sv = S.solved || [], n = a.length, j, k;
      
      if (i < n - 1) return play(a[i + 1]);
      if(lesson)return topicView(lesson);
      msg = isDay() ? '📗 Bu bugungi oxirgi masala — qolganlari ertaga' : '🏁 Bu papkadagi oxirgi masala'; draw();
    }
    window.pzFan = window.pzFan || (function () {
      var A = null;
      function c() { if (!A) A = new (window.AudioContext || window.webkitAudioContext)(); if (A.state === 'suspended') A.resume(); return A; }
      document.addEventListener('pointerdown', function () { try { c(); } catch (e) {} }, true);
      function n(f, t, d, g) { var a = c(), o = a.createOscillator(), v = a.createGain(), t0 = a.currentTime + t; o.type = 'triangle'; o.frequency.setValueAtTime(f, t0); v.gain.setValueAtTime(0.0001, t0); v.gain.exponentialRampToValueAtTime(g, t0 + 0.012); v.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(v); v.connect(a.destination); o.start(t0); o.stop(t0 + d + 0.05); }
      return function () { [523.25, 659.25, 783.99, 1046.5].forEach(function (x, i) { n(x, i * 0.1, 0.35, 0.3); }); n(1318.5, 0.42, 0.5, 0.22); };
    })();
    function penErr() { if (!p || !p.id) return; try { api('/api/puzzle/err', { id: p.id }).catch(function () {}); } catch (e) {} }
    function markFail() { if (failSent || done) return; failSent = true; api('/api/puzzle/fail', { id: p.id }); }   // birinchi xato/ko'rsatma — bu masala uchun tanga yopiladi
    function solved() { if (tOut) return; try { window.pzFan(); } catch (e) {} var _el = pzEl(), _er = errs; fin = _el;
      done = true; msg = '🎉 Masala yechildi!'; draw();
      api('/api/puzzle/solved', { id: p.id, time: _el, errs: _er, hints: hints, ref: window.__pzRef || '', refP: window.__pzRefP || '' }).then(function (d) {
        if (d && d.stars) { S.stars = S.stars || {}; S.stars[p.id] = Math.max(S.stars[p.id] || 0, d.stars); msg += ' <span style="color:#fbbf24">' + '★★★'.slice(0, d.stars) + '<span style="opacity:.3">' + '★★★'.slice(d.stars) + '</span></span>'; }
        if (window.__pzExtMsg) { msg += '<div style="font-size:14px;margin:4px 0;color:#86efac">' + window.__pzExtMsg + '</div>'; window.__pzExtMsg = ''; }
        if (d && d.gain) msg += ' +' + d.gain + ' 🪙'; else if (d && d.noCoin) msg += '<div style="font-size:13px;opacity:.8;margin-top:4px">' + (d.order === false ? 'Tartib buzilgan: tanga berilmadi, yulduz yoziladi' : 'Xato yoki ko‘rsatma bo‘lgani uchun tanga berilmadi') + '</div>';
        msg += ' · ⏱ ' + _el + ' s · xato: ' + _er;
        if (d && d.best) { S.best = S.best || {}; S.best[p.id] = d.best; msg += ' · 🏅 eng yaxshi: ' + d.best + ' s'; }
        if (d && d.ok && (S.solved || []).indexOf(p.id) < 0) S.solved.push(p.id);
        if (myT !== window.__pzTok) return;
        if (window.__advRet && window.spAdv) { var _ar2 = window.__advRet; try { window.spAdv.solved(p, d, _ar2, function (x) { msg += x; draw(); }, function () { return myT === window.__pzTok && ov && document.body.contains(ov) && done && window.__advRet === _ar2; }); } catch (e) {} }
        if (window.__pzMapKey === '' && !isDay()) msg += '<div style="margin-top:8px;font-size:14px;opacity:.85">🗺 Xaritaga qaytilmoqda — qahramon keyingi masalaga yo‘l oladi…</div>';
        draw();
        // 🗺 xaritaga chiqib, odamcha keyingi masalaga yurib boradi
        setTimeout(function () {
          if (myT !== window.__pzTok || isDay() || window.__pzMapKey !== '' || !ov || !document.body.contains(ov) || !done) return;   // faqat xaritadan ochilganda
          window.__pzTok = (window.__pzTok || 0) + 1;
          window.__pzAuto = 1; hub = 0; curLv = 0; curFo = window.__pzMapKey != null ? window.__pzMapKey : foOf(p); if (curFo === '' && window.__pzMapKey === '') view = 'map'; list();
        }, 2200);
      });
    }
    function lineDone() {
      // yechim oxirgi oq yurish bilan tugaydi — qora yurmaydi (chala kombinatsiya davomi o'chirildi; qaytarish: shu qatorni tiklang)
      // if (extOk && !ext && !combDone()) return extStart();
      alive.forEach(function (i) { if (lines[i].length === idx) doneL[i] = 1; });
      afterDone();
    }
    function afterDone() {
      var left = lines.map(function (_, i) { return i; }).filter(function (i) { return !doneL[i]; });
      if (!multi || !left.length) return solved();
      // keyingi variant: o'ynalgan yo'l bilan eng uzun umumiy boshlanishga qaytamiz (qora boshqacha javob beradigan joy)
      var k = -1; left.forEach(function (i) { var j = 0; while (j < hist.length && j < lines[i].length && same(lines[i][j], hist[j])) j++; if (j > k) k = j; });
      msg = '✅ Variant ' + nDone() + ' / ' + lines.length + ' yechildi! Endi qora boshqacha himoyalanadi…'; busy = true; sel = null; draw();
      setTimeout(function () {
        if (myT !== window.__pzTok || done) return;
        var gg = { b: copy(p.board), side: p.side, forced: null };
        for (var t = 0; t < k; t++) { var h = hist[t], s2 = findStep(legal(gg.b, gg.side, gg.forced), [h[0], h[1]], [h[2], h[3]]); if (!s2) break; gg = adv(gg, s2); }
        g = gg; idx = k; hist = hist.slice(0, k);
        alive = left.filter(function (i) { for (var t = 0; t < k; t++) if (!same(lines[i][t], hist[t])) return false; return true; });
        if (!alive.length) alive = left;
        p.sol = lines[alive[0]]; busy = false; msg = '🔀 Variant ' + (nDone() + 1) + ' / ' + lines.length; draw(); next();
      }, 1600);
    }
    function next() {
      if (g.side === p.side || idx >= p.sol.length) return;
      busy = true;
      setTimeout(function () {
        var w = oppPick(), st = findStep(legal(g.b, g.side, g.forced), [w[0], w[1]], [w[2], w[3]]);
        if (!st) { busy = false; msg = '⚠️ Masalada xato'; draw(); return; }
        g = adv(g, st); idx++; busy = false; hist.push(w.slice(0, 4));
        if (idx >= p.sol.length) return lineDone();
        draw(); next();
      }, 500);
    }
    function tap(r, c) {
      if (done || busy || g.side !== p.side) return;
      var lg = legal(g.b, g.side, g.forced), p0 = g.b[r][c];
      if (sel) {
        var st = findStep(lg, sel, [r, c]);
        if (st) {
          if ((p.et || ext) && (free || fst)) { if (!fst) fst = { b: copy(g.b), path: [st.f[0] * 8 + st.f[1]] }; g = adv(g, st); fst.path.push(st.t[0] * 8 + st.t[1]); if (g.forced && g.side === p.side) { sel = [g.forced[0], g.forced[1]]; draw(); return; } return judgeMove(); }
          var w = pick(st);
          if (p.et && !(w && w[0] === st.f[0] && w[1] === st.f[1] && w[2] === st.t[0] && w[3] === st.t[1])) { fst = { b: copy(g.b), path: [st.f[0] * 8 + st.f[1]] }; g = adv(g, st); fst.path.push(st.t[0] * 8 + st.t[1]); if (g.forced && g.side === p.side) { sel = [g.forced[0], g.forced[1]]; draw(); return; } return judgeMove(); }
          if (w && w[0] === st.f[0] && w[1] === st.f[1] && w[2] === st.t[0] && w[3] === st.t[1]) {
            g = adv(g, st); idx++; hist.push(w.slice(0, 4)); sel = (g.forced && g.side === p.side) ? [g.forced[0], g.forced[1]] : null; msg = '✅ To‘g‘ri';
            if (idx >= p.sol.length) return lineDone();
            draw(); next();
          } else { sel = null; errs++; markFail(); penErr(); msg = '❌ Noto‘g‘ri, boshqa yurishni sinang (xato: ' + errs + ')'; draw(); }
          return;
        }
      }
      sel = (p0 && sideOf(p0) === g.side && lg.some(function (s) { return s.f[0] === r && s.f[1] === c; })) ? [r, c] : null;
      draw();
    }
    draw();
  }

  // ---- masala kiritish (faqat admin)
  function editor(src) {
    var b = blank(), tool = 1, side = 'w', title = '', level = (edLv || 1), mode = 'edit', g = null, hist = [], rec = [], recSides = [], sel = null, b0 = null, msg = '', extra = [], edId = null, dirty = false;
    if (src) { /*PZEDIT*/
      edId = src.id; b = copy(src.board); side = src.side; title = src.title || ''; level = [1, 2, 3].indexOf(src.level) >= 0 ? src.level : 1;
      extra = ((src.sols && src.sols.length) ? src.sols : [src.sol]).filter(function (l) { return l && l.length; }).map(function (l) { return l.map(function (x) { return x.slice(); }); });
      b0 = copy(src.board);
    }
    function sync() {
      var t = ov.querySelector('#pzT'); if (t) title = t.value;
      var l = ov.querySelector('#pzL'); if (l) level = Number(l.value);
    }
    function draw() {
      var sc = ov.scrollTop, h, tools = [[1, '⚪'], [2, '⚫'], [3, '⚪♛'], [4, '⚫♛'], [0, '🧽']];
      if (mode === 'edit') {
        h = head(edId ? '🛠 Masalani tahrirlash' : '➕ Yangi masala');
        if (edId) h += '<div style="font-size:14px;margin-bottom:8px;padding:8px 10px;border-radius:10px;background:#1d2250">' + (dirty ? '⚠️ Doska o‘zgardi — yechimni qayta kiriting' : (extra.length ? '✅ Saqlangan yechim: ' + extra.length + ' ta variant. Nom/darajani o‘zgartirib darhol saqlash mumkin yoki yechimni qayta kiriting.' : '⚠️ Yechim yo‘q — kiriting')) + '</div>';
        h += '<div style="font-size:13px;opacity:.7;margin-bottom:8px">Asbobni tanlang, to‘q katakka bosing</div>';
        h += boardHtml(b, {});
        h += '<div style="margin-top:8px">' + tools.map(function (t) { return '<button data-t="' + t[0] + '" style="' + (tool === t[0] ? BS : BG) + '">' + t[1] + '</button>'; }).join('') + '</div>';
        h += '<div>Yuradi: <button data-s="w" style="' + (side === 'w' ? BS : BG) + '">⚪ Oq</button><button data-s="b" style="' + (side === 'b' ? BS : BG) + '">⚫ Qora</button></div>';
        h += '<input id="pzT" maxlength="40" placeholder="Masala nomi" value="' + esc(title) + '" style="width:92%;box-sizing:border-box;margin:8px 0;padding:10px;border-radius:12px;border:1px solid #333a80;background:#161a3a;color:#fff;font-size:16px">';
        h += '<div><select id="pzL" style="padding:10px;border-radius:12px;background:#161a3a;color:#fff;border:1px solid #333a80;font-size:15px">' + [1, 2, 3].map(function (i) { return '<option value="' + i + '"' + (level === i ? ' selected' : '') + '>' + LV[i] + '</option>'; }).join('') + '</select></div>';
        h += '<div style="min-height:24px;margin:8px 0;color:#ffb3b3">' + msg + '</div>';
        h += '<button id="pzClr" style="' + BG + '">🧹 Tozalash</button><button id="pzStd" style="' + BG + '">📋 Boshlang‘ich</button><button id="pzRec" style="' + BS + '">▶ Yechimni ' + (edId ? 'qayta ' : '') + 'kiritish</button>' + (edId && !dirty && extra.length ? '<button id="pzQs" style="' + BS + '">💾 Saqlash</button>' : '');
      } else {
        var tg2 = [];
        if (sel) tg2 = legal(g.b, g.side, g.forced).filter(function (s) { return s.f[0] === sel[0] && s.f[1] === sel[1]; }).map(function (s) { return s.t; });
        h = head('🎯 Yechimni kiriting');
        h += '<div style="font-size:13px;opacity:.75;margin-bottom:8px">Avval yechuvchi (' + (side === 'w' ? '⚪' : '⚫') + ') yuradi, keyin raqib javobi va hokazo. Oxirgi yurish yechuvchiniki bo‘lsin.</div>';
        h += '<div style="margin-bottom:8px">Navbat: ' + (g.side === 'w' ? '⚪ Oq' : '⚫ Qora') + ' · yurishlar: ' + rec.length + '</div>';
        h += boardHtml(g.b, { sel: sel, hl: tg2 });
        h += '<div style="min-height:24px;margin:8px 0;color:#ffb3b3">' + msg + '</div>';
        h += '<button id="pzUn" style="' + BG + '">↩ Bekor</button><button id="pzEd" style="' + BG + '">✏️ Doska</button><button id="pzVar" style="' + BG + '">➕ Variant</button><button id="pzSv" style="' + BS + '">💾 Saqlash</button>';
      }
      ov.innerHTML = h; ov.scrollTop = sc;
      on('#pzBack', function () { if (mode === 'rec') { mode = 'edit'; msg = ''; draw(); } else list(); });
      if (mode === 'edit') {
        Array.prototype.forEach.call(ov.querySelectorAll('[data-t]'), function (e) { e.onclick = function () { sync(); tool = Number(e.getAttribute('data-t')); draw(); }; });
        Array.prototype.forEach.call(ov.querySelectorAll('[data-s]'), function (e) { e.onclick = function () { sync(); var ns = e.getAttribute('data-s'); if (ns !== side) dirty = true; side = ns; draw(); }; });
        bindBoard(function (r, c) { if ((r + c) % 2 !== 1) return; sync(); if (b[r][c] !== tool) dirty = true; b[r][c] = tool; msg = ''; draw(); });
        on('#pzClr', function () { sync(); b = blank(); dirty = true; draw(); });
        on('#pzStd', function () { sync(); b = std(); dirty = true; draw(); });
        on('#pzQs', function () { sync(); save(); });
        on('#pzRec', function () {
          sync();
          var w = 0, k = 0, r, c;
          for (r = 0; r < 8; r++) for (c = 0; c < 8; c++) { if (sideOf(b[r][c]) === 'w') w++; if (sideOf(b[r][c]) === 'b') k++; }
          if (!w || !k) { msg = 'Ikkala tomonda ham dona bo‘lsin'; return draw(); }
          if (!legal(b, side, null).length) { msg = 'Bu tomonda yurish yo‘q'; return draw(); }
          b0 = copy(b); g = { b: copy(b), side: side, forced: null }; hist = [g]; rec = []; recSides = []; sel = null; msg = ''; extra = []; mode = 'rec'; draw();
        });
      } else {
        bindBoard(recTap);
        on('#pzUn', function () { if (rec.length) { rec.pop(); recSides.pop(); hist.pop(); g = hist[hist.length - 1]; sel = null; msg = ''; draw(); } });
        on('#pzEd', function () { mode = 'edit'; msg = ''; draw(); });
        on('#pzVar', addVar); on('#pzSv', save);
      }
    }
    function addVar() {
      if (!rec.length) { msg = 'Avval yurishlarni kiriting'; return draw(); }
      if (recSides[recSides.length - 1] !== side || g.forced) { msg = '⚠️ Variant yechuvchi yurishi bilan tugashi kerak'; return draw(); }
      extra.push(rec.slice());
      g = { b: copy(b0), side: side, forced: null }; hist = [g]; rec = []; recSides = []; sel = null;
      msg = '✅ ' + extra.length + '-variant saqlandi. Endi ' + (extra.length + 1) + '-variantni kiriting';
      draw();
    }
    function recTap(r, c) {
      var lg = legal(g.b, g.side, g.forced), p0 = g.b[r][c];
      if (sel) {
        var st = findStep(lg, sel, [r, c]);
        if (st) {
          recSides.push(g.side); rec.push([st.f[0], st.f[1], st.t[0], st.t[1]]);
          g = adv(g, st); hist.push(g); sel = null; msg = ''; return draw();
        }
      }
      sel = (p0 && sideOf(p0) === g.side && lg.some(function (s) { return s.f[0] === r && s.f[1] === c; })) ? [r, c] : null;
      draw();
    }
    function save() {
      if (!rec.length && !extra.length) { msg = 'Avval yechim yurishlarini kiriting'; return draw(); }
      if (rec.length && (recSides[recSides.length - 1] !== side || g.forced)) { msg = '⚠️ Oxirgi yurish yechuvchiniki bo‘lishi va zarba tugallanishi kerak'; return draw(); }
      msg = 'Saqlanmoqda…'; draw();
      api(edId ? '/api/puzzle/edit' : '/api/puzzle', { id: edId || undefined, folder: edFolder, title: title || 'Masala', level: level, side: side, board: b0, sol: (extra.length ? extra[0] : rec), sols: (rec.length ? extra.concat([rec]) : extra) }).then(function (d) {
        if (d && d.ok) load(); else { msg = '⚠️ Saqlanmadi: ' + ((d && d.error) || ''); draw(); }
      }).catch(function () { msg = '⚠️ Server bilan aloqa yo‘q'; draw(); });
    }
    draw();
  }

  window.spPuzzles = function () { dayIds = null; open(); };
  window.spPuzzleOpenId = function (id) { dayIds = null; pending = String(id); open(); };
  window.spPuzzleDaily = function (ids, first) { dayIds = (ids || []).map(String); pending = String(first || dayIds[0] || ''); open(); }; // kunlik vazifa: 5 ta masala
  var _sp = tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param;
  if (_sp && _sp.indexOf('pz_') === 0) { var _pm = /^pz_([A-Za-z0-9_]+?)(?:-r(\d{3,15}))?$/.exec(_sp); pending = _pm ? _pm[1] : _sp.slice(3); if (_pm && _pm[2]) { window.__pzRef = _pm[2]; window.__pzRefP = _pm[1]; } setTimeout(open, 700); }   // 📤 kanal: pz_<id>-r<taklif qilgan>
  if (_sp && _sp.indexOf('pf_') === 0) { try { var _r = _sp.slice(3), _m = /^(\d{3,15})_(.+)$/.exec(_r); if (_m) { window.__pzRef = _m[1]; _r = _m[2]; } var _b = _r.replace(/-/g, '+').replace(/_/g, '/'); while (_b.length % 4) _b += '='; window.__pzPF = decodeURIComponent(escape(atob(_b))); } catch (e) {} setTimeout(open, 700); }
  if (/[?&]go=puz/.test(location.search || '') || _sp === 'go_puz') setTimeout(open, 700);
  if (_sp === 'adv') { window.__advStart = true; setTimeout(open, 700); }   // 🗺 guruhdagi «Xaritani ochish»: masalalar ochilib, xarita ko‘rinishi
})();


;(function () {
  if (window.spShop) return;
  var tg = window.Telegram && window.Telegram.WebApp;
  var initData = (tg && tg.initData) || '';
  var BS = 'border:0;border-radius:12px;padding:9px 12px;background:#6b5cf0;color:#fff;font-size:14px;margin:3px';
  var BG = 'border:0;border-radius:12px;padding:9px 12px;background:#262b66;color:#fff;font-size:14px;margin:3px';
  var BO = 'border:0;border-radius:12px;padding:9px 12px;background:linear-gradient(90deg,#f59e0b,#ea580c);color:#fff;font-size:14px;margin:3px';
  var KS = ['w', 'b', 'wk', 'bk'], KN = { w: 'Oq', b: 'Qora', wk: 'Oq damka', bk: 'Qora damka' };
  try { var _c0 = localStorage.getItem('spEqIdC'); if (window.spEqId === undefined && _c0) window.spEqId = _c0; } catch (e) {} var ov = null, S = { list: [], owned: [], equipped: '', diamonds: 0, admin: false, link: '' }, tab = 'app', msg = '', form = null; try { var _c = localStorage.getItem('spShopCss'); if (_c && !document.getElementById('spShopCss')) { var _s = document.createElement('style'); _s.id = 'spShopCss'; _s.textContent = _c; document.head.appendChild(_s); } } catch (e) {}

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api(path, body) {
    return fetch(path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'x-init-data': initData }, body: body ? JSON.stringify(body) : undefined }).then(function (r) { return r.json(); });
  }
  function imgUrl(id, k) { return '/api/shop/img?id=' + encodeURIComponent(id) + '&k=' + k; }
  function applyEq() {
    var o = document.getElementById('spShopCss'); if (o) o.remove();
    var eqId = S.equipped === '-' ? '' : (S.equipped || S.def || ''); window.spEqId = eqId;
    try { localStorage.setItem('spShopEquipped', eqId); localStorage.setItem('spEqIdC', eqId); if (!eqId) localStorage.removeItem('spShopCss'); } catch (e) {}
    // Room and analysis boards can already contain inline image overrides.
    Array.prototype.forEach.call(document.querySelectorAll('.pc, .i100P, .hzLvB s'), function (p) {
      if ((p.style.backgroundImage || '').indexOf('/api/shop/img?') < 0) return;
      if (eqId) {
        var white = p.classList.contains('w') || p.classList.contains('pw') || p.classList.contains('p1') || p.classList.contains('p3'), king = p.classList.contains('k') || p.classList.contains('p3') || p.classList.contains('p4');
        p.style.setProperty('background-image', 'url("' + imgUrl(eqId, (white ? 'w' : 'b') + (king ? 'k' : '')) + '")', 'important');
      } else {
        ['background-image', 'background-size', 'background-position', 'background-repeat', 'background-color', 'border', 'box-shadow'].forEach(function (k) { p.style.removeProperty(k); });
        p.classList.remove('spImg', 'spImgPc');
      }
    });
    if (!eqId) { if (window.spSkin) window.spSkin.refresh(); try { window.dispatchEvent(new Event('spEq')); } catch (e) {} return; }
    var id = eqId, B = 'html body #board[data-th][data-ps] .sq .pc';
    var css = B + '::before,' + B + '::after{display:none!important}'
      + B + '{background-color:transparent!important;background-size:contain!important;background-position:center!important;background-repeat:no-repeat!important;border:0!important;border-radius:0!important;box-shadow:none!important;color:transparent!important;font-size:0!important;filter:drop-shadow(0 3px 2px #0007)}'
      + B + '.w{background-image:url("' + imgUrl(id, 'w') + '")!important}'
      + B + '.b{background-image:url("' + imgUrl(id, 'b') + '")!important}'
      + B + '.w.k{background-image:url("' + imgUrl(id, 'wk') + '")!important}'
      + B + '.b.k{background-image:url("' + imgUrl(id, 'bk') + '")!important}';
    var baseCss = css;
    ['html body .cell.sq .pc', 'html body #spBdB .sq .pc', 'html body #i100Ov .i100P'].forEach(function (selector) { css += baseCss.split(B).join(selector); });
    try { localStorage.setItem('spShopCss', css); } catch (e) {} var st = document.createElement('style'); st.id = 'spShopCss'; st.textContent = css; document.head.appendChild(st);
    if (window.spSkin) window.spSkin.refresh();
    try { window.dispatchEvent(new Event('spEq')); } catch (e) {}
  }
  window.spSetEquippedPieces = function (id) { S.equipped = id || '-'; applyEq(); };
  try { window.spEqId = localStorage.getItem('spShopEquipped') || localStorage.getItem('spEqIdC') || ''; } catch (e) {}
  function merge(d) { S = d; applyEq(); }

  function open(yarat) {
    var old = document.getElementById('spShop'); if (old) old.remove();
    ov = document.createElement('div'); ov.id = 'spShop';
    ov.style.cssText = 'position:fixed;left:0;right:0;top:0;bottom:64px;z-index:9500;background:#0b0e1a;color:#fff;overflow-y:auto;padding:14px;box-sizing:border-box;font-family:inherit;text-align:center';
    document.body.appendChild(ov);
    form = null; msg = '';
    ov.innerHTML = '<div style="padding:30px;opacity:.7">Yuklanmoqda…</div>';
    api('/api/shop').then(function (d) {
      if (d.error) { ov.innerHTML = '<div style="padding:30px">Telegram orqali kiring</div>'; return; }
      merge(d); if (yarat === true) { tab = 'usr'; form = { name: '', price: '150', pics: {}, usr: true }; } draw();
    }).catch(function () { ov.innerHTML = '<div style="padding:30px">Server bilan aloqa yo‘q</div>'; });
  }
  function close() { if (ov) ov.remove(); }
  var shopFilter = 'popular';
  var TAB_ACTIVE = 'border:0;border-radius:12px;padding:12px 5px;background:linear-gradient(115deg,#793aeb,#d92b83);color:#fff;font-size:13px;font-weight:600;min-width:0;flex:1';
  var TAB_IDLE = 'border:0;border-radius:12px;padding:12px 5px;background:#202646;color:#cbd0e6;font-size:13px;min-width:0;flex:1';
  function head() {
    return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:12px 10px;margin-bottom:12px;border-radius:0 0 20px 20px;background:radial-gradient(ellipse at 90% 100%,#ae3c9b88,transparent 70%),linear-gradient(135deg,#222754,#452270 70%,#753676);font-weight:700"><button id="shBack" aria-label="Orqaga" style="border:1px solid #ffffff40;border-radius:10px;background:#ffffff20;color:#fff;padding:8px 10px;font-size:17px">←</button><span style="font-size:17px;flex:1;text-align:left">Tosh do‘koni</span><span style="font-size:13px;white-space:nowrap;border-radius:20px;padding:8px;background:#ffffff20">🪙 ' + esc(S.diamonds || 0) + '</span></div>';
  }
  function card(it) {
    var own = S.owned.indexOf(it.id) >= 0 || !!it.def || !!it.free, eq = (S.equipped === '-' ? '' : (S.equipped || S.def)) === it.id, id = esc(it.id);
    var h = '<article style="min-width:0;background:#161a32;border:1px solid #303653;border-radius:15px;padding:8px;box-sizing:border-box;overflow:hidden"><div style="min-height:18px;overflow-wrap:anywhere;font-weight:700;font-size:13px;color:#e0e3f4">' + esc(it.name) + '</div>';
    if (it.by) h += '<div style="font-size:11px;color:#a5acc5;overflow-wrap:anywhere;margin-top:2px">muallif: ' + esc(it.author || 'o‘yinchi') + '</div>';
    h += '<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));aspect-ratio:2;margin:8px 0;border-radius:8px;overflow:hidden">';
    var slots = {1:'w',3:'b',4:'wk',6:'bk'};
    for (var i = 0; i < 8; i++) {
      var dark = (i % 4 + Math.floor(i / 4)) % 2 !== 0, k = slots[i];
      h += '<div style="display:grid;place-items:center;min-width:0;min-height:0;background:' + (dark ? '#b58863' : '#f0d9b5') + '">';
      if (k) h += '<img src="' + esc(imgUrl(it.id,k)) + '" alt="' + KN[k] + '" loading="lazy" decoding="async" style="width:86%;height:auto;aspect-ratio:1;object-fit:contain;display:block">';
      h += '</div>';
    }
    h += '</div><div style="font-size:12px;display:flex;align-items:center;justify-content:space-between;gap:3px;margin:7px 0"><span style="font-weight:600;color:' + (Number(it.price) === 0 ? '#69deb0' : '#f5d06b') + '">' + (Number(it.price) === 0 ? '✓ Bepul' : '🪙 ' + esc(it.price)) + '</span><span style="color:#a5acc5">🛒 ' + esc(it.sold || 0) + '</span></div>';
    if (it.builtin) h += '<a href="https://github.com/RoepStoep/lidraughts/tree/c7feaf1810c34f44f9b5f2b719a4aa795f9c7618/public/piece/wide_crown" target="_blank" rel="noopener noreferrer" style="font-size:11px;color:#b7c5ff">LiDraughts · AGPL-3.0</a>';
    if (own) h += '<button data-a="eq" data-id="' + id + '" style="' + (eq ? BS : BG) + ';width:100%;margin:2px 0;font-size:13px">' + (eq ? '✅ Tanlangan' : 'Tanlash') + '</button>';
    else h += '<button data-a="buy" data-id="' + id + '" style="' + BO + ';width:100%;margin:2px 0;font-size:13px">' + (Number(it.price) === 0 ? 'Olish' : 'Sotib olish') + '</button>';
    if (S.link) h += '<button data-a="sh" data-id="' + id + '" style="' + BG + ';width:100%;margin:4px 0 0;font-size:12px;color:#c2adff">🔗 Ulashish</button>';
    if (S.admin && !it.builtin) h += '<details style="margin-top:5px;text-align:left;color:#aeb5d2;font-size:12px"><summary style="cursor:pointer;padding:6px;text-align:center">⋮ Boshqaruv</summary><button data-a="def" data-id="' + id + '" style="' + BG + ';width:100%;margin:3px 0;font-size:12px">' + (it.def ? '⭐ Asosiyni bekor qilish' : '⭐ Hamma uchun asosiy') + '</button><button data-a="del" data-id="' + id + '" style="' + BG + ';width:100%;margin:3px 0;font-size:12px;color:#ffc1c1">🗑 O‘chirish</button></details>';
    return h + '</article>';
  }
  function shopItems() {
    var items = S.list.filter(function (x) { return tab === 'app' ? !x.by : !!x.by; });
    if (shopFilter === 'new') return items.reverse();
    if (shopFilter === 'free') items = items.filter(function(x){return Number(x.price) === 0;});
    if (shopFilter === 'owned') return items.filter(function(x){return !!x.free || !!x.def || S.owned.indexOf(x.id) >= 0;});
    return items.sort(function(a,b){return (Number(b.sold)||0)-(Number(a.sold)||0);});
  }
  function draw() {
    if (form) return drawForm();
    var items = shopItems(), h = head();
    h += '<button id="shCreate" style="display:block;width:100%;box-sizing:border-box;text-align:left;border:0;border-radius:14px;background:linear-gradient(110deg,#7839ec,#d92586);color:white;padding:13px 12px;margin:0 0 12px"><strong style="font-size:14px">🎨 O‘z donangizni yarating</strong><span style="display:block;margin:5px 0 0 23px;font-size:12px;color:#f4dcff">' + (S.admin ? 'Yangi kolleksiya' : esc(S.cost || 600) + ' 🪙 · 4 ta rasm') + '</span></button>';
    h += '<div style="display:flex;gap:4px;padding:4px;background:#151a30;border:1px solid #303653;border-radius:15px;margin-bottom:10px"><button data-tab="app" style="' + (tab === 'app' ? TAB_ACTIVE : TAB_IDLE) + '">Dastur donalari</button><button data-tab="usr" style="' + (tab === 'usr' ? TAB_ACTIVE : TAB_IDLE) + '">Userlar donalari</button></div>';
    if (S.admin && tab === 'app') h += '<button id="shNew" style="' + BS + ';margin:0 0 9px">➕ Dastur donasi</button>';
    h += '<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:5px;margin:0 0 10px">' + [['popular','🔥 Mashhur'],['new','⚡ Yangi'],['free','Bepul'],['owned','Mening']].map(function(f){return '<button data-filter="' + f[0] + '" style="border:1px solid ' + (shopFilter===f[0]?'#896a38':'#303653') + ';border-radius:20px;padding:7px 9px;background:' + (shopFilter===f[0]?'#3e3024':'#181e35') + ';color:' + (shopFilter===f[0]?'#f6d16a':'#bfc5da') + ';font-size:12px">' + f[1] + '</button>';}).join('') + '</div>';
    if (msg) h += '<div role="status" style="margin:8px 0;color:#ffd27a">' + esc(msg) + '</div>';
    if (!items.length) h += '<div style="padding:24px;opacity:.7">Bu bo‘limda dona yo‘q</div>';
    h += '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px;align-items:start">' + items.map(card).join('') + '</div>';
    ov.innerHTML = h;
    ov.querySelector('#shBack').onclick = close;
    ov.querySelector('#shCreate').onclick = function(){tab='usr';form={name:'',price:'150',pics:{},usr:true};msg='';draw();};
    var nb=ov.querySelector('#shNew'); if(nb) nb.onclick=function(){form={name:'',price:'150',pics:{},usr:false};msg='';draw();};
    Array.prototype.forEach.call(ov.querySelectorAll('[data-tab]'),function(e){e.onclick=function(){tab=e.getAttribute('data-tab');msg='';draw();};});
    Array.prototype.forEach.call(ov.querySelectorAll('[data-filter]'),function(e){e.onclick=function(){shopFilter=e.getAttribute('data-filter');msg='';draw();};});
    Array.prototype.forEach.call(ov.querySelectorAll('[data-a]'),function(e){e.onclick=function(){act(e.getAttribute('data-a'),e.getAttribute('data-id'));};});
  }
  function reload() { return api('/api/shop').then(function (d) { if (!d.error) merge(d); }); }
  function act(a, id) {
    var it = S.list.filter(function (x) { return x.id === id; })[0]; if (!it) return;
    if (a === 'buy') {
      if (!confirm(it.name + ' donasini ' + it.price + ' 🪙 ga sotib olasizmi?')) return;
      api('/api/shop/buy', { id: id }).then(function (d) {
        if (d && d.ok) { msg = '✅ Sotib olindi'; return reload(); }
        msg = '⚠️ ' + ((d && d.error) || 'Xato');
      }).then(draw).catch(function () { msg = '⚠️ Server bilan aloqa yo‘q'; draw(); });
    } else if (a === 'eq') {
      api('/api/shop/equip', { id: ((S.equipped === '-' ? '' : (S.equipped || S.def)) === id) ? '-' : id }).then(function (d) {
        if (d && d.ok) { S.equipped = d.equipped; applyEq(); msg = (d.equipped && d.equipped !== '-') ? '✅ Dona doskada qo‘llandi' : 'Standart dona qaytdi'; } else msg = '⚠️ ' + ((d && d.error) || 'Xato');
        draw();
      });
    } else if (a === 'sh') {
      var u = S.link + '?startapp=shop_' + id, sh = 'https://t.me/share/url?url=' + encodeURIComponent(u) + '&text=' + encodeURIComponent('🪙 Shashka donasi: ' + it.name);
      if (tg && tg.openTelegramLink) tg.openTelegramLink(sh); else window.open(sh, '_blank');
    } else if (a === 'def') {
      api('/api/shop/default', { id: it.def ? '' : id }).then(reload).then(function () { msg = '✅ Saqlandi'; draw(); });
    } else if (a === 'del') {
      if (!confirm('Dona o‘chirilsinmi?')) return;
      api('/api/shop/del', { id: id }).then(reload).then(draw);
    }
  }

  function drawForm() {
    form.src = form.src || {}; form.t = form.t || {};
    var SB = 'border:0;border-radius:10px;padding:7px 11px;background:#262b66;color:#fff;font-size:15px;margin:2px';
    var h = head() + '<div style="font-size:17px;font-weight:700;margin-bottom:8px">➕ Yangi dona</div>';
    h += '<input id="fN" maxlength="30" placeholder="Nomi" value="' + esc(form.name) + '" style="width:92%;box-sizing:border-box;margin:6px 0;padding:10px;border-radius:12px;border:1px solid #333a80;background:#161a3a;color:#fff;font-size:16px">';
    h += '<input id="fP" type="number" min="0" placeholder="Narxi (🪙)" value="' + esc(form.price) + '" style="width:92%;box-sizing:border-box;margin:6px 0;padding:10px;border-radius:12px;border:1px solid #333a80;background:#161a3a;color:#fff;font-size:16px">';
    h += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0">';
    KS.forEach(function (k) {
      var has = !!form.src[k], dis = has ? '' : ';opacity:.35';
      h += '<div style="background:#161a3a;border:1px solid #262b5a;border-radius:14px;padding:8px;font-size:13px">' + KN[k];
      if (has) h += '<canvas data-c="' + k + '" width="120" height="120" style="display:block;margin:6px auto;width:120px;height:120px;border-radius:50%;background:#222;touch-action:none"></canvas>';
      else h += '<label style="display:flex;width:120px;height:120px;border-radius:50%;border:2px dashed #555;margin:6px auto;align-items:center;justify-content:center;cursor:pointer;font-size:12px;box-sizing:border-box">📷 Rasm tanlang<input type="file" accept="image/*" data-k="' + k + '" style="display:none"></label>';
      h += '<div>' + [['in', '＋'], ['out', '－'], ['rs', '↺'], ['ct', '🎯'], ['cl', '🧽']].map(function (z) {
        return '<button data-z="' + z[0] + '" data-k="' + k + '" style="' + SB + dis + '">' + z[1] + '</button>';
      }).join('') + '</div></div>';
    });
    h += '</div>';
    if (msg) h += '<div style="margin:8px 0;color:#ffb3b3">' + esc(msg) + '</div>';
    var pay = form.usr && !S.admin;
    if (form.usr) h += '<div style="margin:6px 0 10px;font-size:13px;color:#ffd27a">' + (pay ? 'Yaratish ' + (S.cost || 600) + ' 🪙. ' : '') + 'Har sotuvdan narxning 50% sizga tushadi.</div>';
    h += '<button id="fC" style="' + BG + '">Bekor</button><button id="fS" style="' + BS + '">💾 Saqlash' + (pay ? ' · ' + (S.cost || 600) + ' 🪙' : '') + '</button>';
    ov.innerHTML = h;
    ov.querySelector('#shBack').onclick = function () { form = null; msg = ''; draw(); };
    ov.querySelector('#fC').onclick = function () { form = null; msg = ''; draw(); };
    ov.querySelector('#fS').onclick = saveForm;
    Array.prototype.forEach.call(ov.querySelectorAll('input[type=file]'), function (inp) {
      inp.onchange = function () { sync(); pick(inp.getAttribute('data-k'), inp.files && inp.files[0]); };
    });
    Array.prototype.forEach.call(ov.querySelectorAll('canvas[data-c]'), function (cv) {
      var k = cv.getAttribute('data-c'), px = 0, py = 0, dn = false;
      paint(k, cv, 120);
      cv.onpointerdown = function (e) { dn = true; px = e.clientX; py = e.clientY; try { cv.setPointerCapture(e.pointerId); } catch (x) {} };
      cv.onpointermove = function (e) { if (!dn) return; var t = form.t[k]; t.x += (e.clientX - px) / 120; t.y += (e.clientY - py) / 120; px = e.clientX; py = e.clientY; paint(k, cv, 120); };
      cv.onpointerup = cv.onpointercancel = function () { dn = false; };
    });
    Array.prototype.forEach.call(ov.querySelectorAll('[data-z]'), function (b) {
      b.onclick = function () {
        sync();
        var k = b.getAttribute('data-k'), z = b.getAttribute('data-z'), t = form.t[k];
        if (!form.src[k]) return;
        if (z === 'in') t.s = Math.min(4, t.s * 1.15);
        else if (z === 'out') t.s = Math.max(0.3, t.s / 1.15);
        else if (z === 'rs') { t.s = 1; t.x = 0; t.y = 0; }
        else if (z === 'ct') { autoCenter(k); }
        else { delete form.src[k]; delete form.t[k]; draw(); return; }
        var cv = ov.querySelector('canvas[data-c="' + k + '"]'); if (cv) paint(k, cv, 120);
      };
    });
  }
  function paint(k, cv, sz) {
    var im = form.src[k], t = form.t[k], cx = cv.getContext('2d');
    cx.clearRect(0, 0, sz, sz); cx.save(); cx.beginPath(); cx.arc(sz / 2, sz / 2, sz / 2, 0, 6.2832); cx.clip();
    var m = Math.min(im.width, im.height), sc = sz / m * t.s, dw = im.width * sc, dh = im.height * sc;
    cx.drawImage(im, sz / 2 - dw / 2 + t.x * sz, sz / 2 - dh / 2 + t.y * sz, dw, dh); cx.restore();
    if (cv.getAttribute('data-c')) { cx.save(); cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(sz / 2, 0); cx.lineTo(sz / 2, sz); cx.moveTo(0, sz / 2); cx.lineTo(sz, sz / 2); cx.stroke(); cx.beginPath(); cx.arc(sz / 2, sz / 2, sz / 2 - 3, 0, 6.2832); cx.strokeStyle = 'rgba(80,220,160,.7)'; cx.stroke(); cx.restore(); }
  }
  function autoCenter(k) {
    var im = form.src[k], N = 200, c = document.createElement('canvas'); c.width = c.height = N;
    var x = c.getContext('2d', { willReadFrequently: true }), m = Math.min(im.width, im.height), sc = N / m;
    x.drawImage(im, N / 2 - im.width * sc / 2, N / 2 - im.height * sc / 2, im.width * sc, im.height * sc);
    var d = x.getImageData(0, 0, N, N).data, bg = [d[0], d[1], d[2], d[3]], x0 = N, y0 = N, x1 = -1, y1 = -1, i, j;
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
      var p = (j * N + i) * 4, a = d[p + 3];
      var solid = bg[3] < 40 ? a > 40 : (a > 40 && (Math.abs(d[p] - bg[0]) + Math.abs(d[p + 1] - bg[1]) + Math.abs(d[p + 2] - bg[2])) > 60);
      if (solid) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
    }
    if (x1 < 0) { msg = 'Donani aniqlab bo‘lmadi, qo‘lda sozlang'; return draw(); }
    var w = x1 - x0 + 1, h = y1 - y0 + 1, mid = [(x0 + x1) / 2, (y0 + y1) / 2], t = form.t[k];
    t.s = Math.max(0.3, Math.min(4, N * 0.92 / Math.max(w, h)));
    t.x = -(mid[0] - N / 2) / N * t.s; t.y = -(mid[1] - N / 2) / N * t.s;
    msg = ''; draw();
  }
  function edgeCut(k) {
    var N = 120, c = document.createElement('canvas'); c.width = c.height = N; paint(k, c, N);
    var d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, N, N).data, cnt = 0, tot = 0, a, i;
    for (a = 0; a < 360; a += 4) {
      var px = Math.round(N / 2 + (N / 2 - 3) * Math.cos(a * Math.PI / 180)), py = Math.round(N / 2 + (N / 2 - 3) * Math.sin(a * Math.PI / 180));
      i = (py * N + px) * 4; tot++; if (d[i + 3] > 200) cnt++;
    }
    return cnt / tot > 0.25;
  }
  function exportK(k) {
    var out = '', sz = 200;
    while (sz >= 100) {
      var cv = document.createElement('canvas'); cv.width = cv.height = sz; paint(k, cv, sz);
      out = cv.toDataURL('image/webp', 0.85);
      if (out.length <= 140000) break;
      sz -= 30;
    }
    return out;
  }
  function sync() { var n = ov.querySelector('#fN'), p = ov.querySelector('#fP'); if (n) form.name = n.value; if (p) form.price = p.value; }
  function pick(k, f) {
    if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      var im = new Image();
      im.onload = function () { form.src[k] = im; form.t[k] = { s: 1, x: 0, y: 0 }; msg = ''; draw(); };
      im.src = rd.result;
    };
    rd.readAsDataURL(f);
  }
  function saveForm() {
    sync();
    var nm = form.name.trim(), pr = Number(form.price);
    if (!nm) { msg = 'Nom yozing'; return draw(); }
    if (!Number.isInteger(pr) || pr < 0) { msg = 'Narx butun son bo‘lsin'; return draw(); }
    if (KS.some(function (k) { return !form.src[k]; })) { msg = '4 ta rasmni ham tanlang'; return draw(); }
    var cut = KS.filter(function (k) { return edgeCut(k); });
    if (cut.length && !form.warned) { form.warned = true; msg = '⚠️ Qirrasi kesilgan: ' + cut.map(function (k) { return KN[k]; }).join(', ') + '. 🎯 yoki － bilan sozlang. Baribir saqlash uchun yana 💾 bosing.'; return draw(); }
    var pics = {}, bad = false;
    KS.forEach(function (k) { pics[k] = exportK(k); if (pics[k].length > 150000) bad = true; });
    if (bad) { msg = '⚠️ Rasm juda og‘ir'; return draw(); }
    if (form.usr && !S.admin) {
      if ((S.diamonds || 0) < (S.cost || 600)) { msg = '⚠️ Tanga yetarli emas (' + (S.cost || 600) + ' kerak)'; return draw(); }
      if (!confirm('Tosh yaratish ' + (S.cost || 600) + ' 🪙 turadi. Davom etasizmi?')) return;
    }
    msg = 'Saqlanmoqda…'; draw();
    api('/api/shop/add', { name: nm, price: pr, imgs: pics, usr: !!form.usr }).then(function (d) {
      if (d && d.ok) { form = null; msg = '✅ Dona qo‘shildi'; return reload().then(draw); }
      msg = '⚠️ ' + ((d && d.error) || 'Saqlanmadi'); draw();
    }).catch(function () { msg = '⚠️ Server bilan aloqa yo‘q'; draw(); });
  }

  
window.spShop = open;
  var sp = tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param;
  if (sp && sp.indexOf('shop_') === 0) setTimeout(function () { open(sp === 'shop_yarat'); }, 700)   /* shop_yarat — «O‘z donangizni yarating» oynasi */;
  else if (initData) setTimeout(function () { api('/api/shop').then(function (d) { if (d && !d.error) merge(d); }).catch(function () {}); }, 900);
})();


;(function () {
  if (window.spBoardOpen) return;
  window.spBoardOpen = function (g) {
    var fallback = function () { if(g&&g.weekly){if(g.onError)g.onError();return;} if (window.spAnalyze) window.spAnalyze(g); };
    try {
      if (window.spBoard) { window.spBoard(g); return; }
      var s = document.createElement("script");
      s.src = "/board.js?v=" + Date.now();
      s.onload = function () { try { window.spBoard(g); } catch (e) { fallback(); } };
      s.onerror = fallback;
      document.head.appendChild(s);
    } catch (e) { fallback(); }
  };
})();

/* PBLINK — startapp=pb_<kod>: do'st yuborgan Puzzle Battle havolasi */
;(function () {
  var tg = window.Telegram && window.Telegram.WebApp, sp = '';
  try { sp = (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || ''; } catch (e) {}
  if (!/^pb_[a-z0-9]{3,12}$/.test(sp)) return;
  var code = sp.slice(3), key = 'pbDone_' + code;
  try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch (e) {}
  function ld(src, cb) { var s = document.createElement('script'); s.src = src; s.onload = cb; document.head.appendChild(s); }
  setTimeout(function () {
    var go = function () { window.spBattle({ join: code }); };
    var need = function () { if (window.spBattle) go(); else ld('/battleview.js?v=5', go); };
    if (window.spPzRules) need(); else ld('/rushview.js?v=4', need);
  }, 1200);
})();

/* PZTLINK — startapp=pzt_<id>: masala turniri havolasi (bot eslatmasidan) */
;(function () {
  var tg = window.Telegram && window.Telegram.WebApp, sp = '';
  try { sp = (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || ''; } catch (e) {}
  if (!/^pzt_[a-z0-9]{3,12}$/.test(sp)) return;
  var id = sp.slice(4), key = 'pztDone_' + id;
  try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch (e) {}
  function ld(src, cb) { var s = document.createElement('script'); s.src = src; s.onload = cb; document.head.appendChild(s); }
  setTimeout(function () {
    var go = function () { window.spPzt({ open: id }); };
    var need = function () { if (window.spPzt) go(); else ld('/pztview.js?v=12', go); };
    if (window.spPzRules) need(); else ld('/rushview.js?v=4', need);
  }, 1200);
})();

/* 🦍 ertalabki hisobotdagi «Ko'rib chiqish» tugmasi: /?kk=fix — admin bo'lsa tuzatishlar darhol ochiladi */
;(function () {
  if (!/[?&]kk=fix/.test(location.search)) return;
  var k = 0, iv = setInterval(function () {
    if (window.__isAdmin) { clearInterval(iv); var go = function () { window.kkPanel('fix'); }; if (window.kkPanel) go(); else { var s = document.createElement("script"); s.src = "/kkpanel.js?v=3"; s.onload = go; document.head.appendChild(s); } }
    else if (++k > 80) clearInterval(iv);
  }, 250);
})();

; (function(){
  var t=window.Telegram&&window.Telegram.WebApp,q=new URLSearchParams(location.search);
  var sp=q.get('tgWebAppStartParam')||(t&&t.initDataUnsafe&&t.initDataUnsafe.start_param)||'';
  var m=/^ar_([a-f0-9]{64})$/.exec(sp);
  if(!m||q.get('room')||window.__quickReplayLaunched)return;
  window.__quickReplayLaunched=true;
  function run(){
    var ov=document.createElement('div');ov.style.cssText='position:fixed;inset:0;z-index:100000;background:#10152b;color:white;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:16px;padding:20px;text-align:center';
    var msg=document.createElement('div'),close=document.createElement('button'),retry=document.createElement('button');
    close.textContent='Yopish';close.onclick=function(){ov.remove();};retry.textContent='Qayta urinish';retry.onclick=load;ov.append(msg,retry,close);document.body.appendChild(ov);
    function load(){
      if(!ov.isConnected)return;
      retry.style.display='none';msg.textContent='Partiya yuklanmoqda…';
      var web=window.Telegram&&window.Telegram.WebApp;
      fetch('/api/archive/replay?key='+m[1],{cache:'no-store',headers:{'x-init-data':(web&&web.initData)||''}}).then(function(r){if(!r.ok)throw Error(String(r.status));return r.json();}).then(function(g){
        if(!ov.isConnected)return;
        if(g&&g.kind==='ug'&&Array.isArray(g.m)&&g.m.length&&typeof window.mnArchOpen==='function'){ov.remove();window.mnArchOpen('ug',g);return;}
        if(typeof window.spBoardOpen!=='function'||!g||!Array.isArray(g.m)||!g.m.length)throw Error('player');
        var game={white:g.w,black:g.b,winner:g.win,start:g.o,first:g.f,rule:g.v,moves:g.m.map(function(x){return {from:{r:x[0],c:x[1]},to:{r:x[2],c:x[3]},captures:(x[4]||[]).map(function(y){return {r:y[0],c:y[1]};})};})};
        window.spBoardOpen(game);ov.remove();
      }).catch(function(e){if(!ov.isConnected)return;msg.textContent=e.message==='401'?'Telegram sessiyasi eskirgan. Mini-ilovani qayta oching.':e.message==='404'?'Bu partiya arxivdan topilmadi.':e.message==='503'?'Arxiv bazasi vaqtincha javob bermayapti.':'Partiyani yuklab bo‘lmadi.';retry.style.display='';});
    }
    load();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run,{once:true});else run();
})();
