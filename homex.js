/* homex.js — 🏠 bosh sahifa (B variant: «Samarqand» uslubi).
   Tartib: profil kartasi + «Do‘st bilan o‘ynash» → Mini o‘yinlar | Kunlik masala | Botlar → jonli stollar → reytinglar →
   online o‘yinchilar / do‘stlar (lobbyclient). «O‘yinlarim» bosh sahifada yo‘q — arxiv Menyu'da.
   Mavjud bloklar (profil kartasi, jonli stollar, mini o‘yinlar / botlar) o‘z joyida ishlaydi — biz faqat joylashuv, uslub va
   bir nechta kichik elementni (do‘st tugmasi, masala tugmasi, reytinglar) qo‘shamiz. */
;(function () {
  if (window.__hx) return; window.__hx = 1;
  var tg = window.Telegram && window.Telegram.WebApp;
  function $(id) { return document.getElementById(id); }
  function idata() { var app = window.Telegram && window.Telegram.WebApp; return (app && app.initData) || ''; }
  // rangli fon ustidagi emoji ikonlar
  function em(ch, cls) { return '<span class="hxEm' + (cls ? ' ' + cls : '') + '">' + ch + '</span>'; }
  // karta uslubi: shaffof to‘q ko‘k + ingichka oltin chiziq (fon naqshidan ajralib turadi)
  var GL = 'background:var(--spCard,rgba(14,22,82,.84))!important;border:1px solid var(--spLine,rgba(232,196,106,.28))!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 8px 22px rgba(0,0,0,.28)!important';
  // 🪙 oltin tanga (SVG): tishli chet, markazda bo‘rtma toj, yaltiroq chiziq — hamma telefonda bir xil
  var COIN = (function () {
    var cr = function (dx, dy, c) { return '<path transform="translate(' + dx + ' ' + dy + ')" d="M19.5 39.5 L21.5 25.5 L27.6 31.6 L32 21.5 L36.4 31.6 L42.5 25.5 L44.5 39.5 Z" fill="' + c + '" stroke-linejoin="round"/><rect transform="translate(' + dx + ' ' + dy + ')" x="19.5" y="40.6" width="25" height="4.2" rx="1.6" fill="' + c + '"/>'; };
    var sv = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="f" cx="34%" cy="28%" r="80%"><stop offset="0" stop-color="#fff6c2"/><stop offset=".38" stop-color="#ffd54a"/><stop offset=".78" stop-color="#e3a31a"/><stop offset="1" stop-color="#b8780a"/></radialGradient>' +
      '<linearGradient id="r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe98a"/><stop offset=".45" stop-color="#e2a414"/><stop offset="1" stop-color="#7d5000"/></linearGradient></defs>' +
      '<circle cx="32" cy="32" r="31" fill="url(#r)"/><circle cx="32" cy="32" r="30.4" fill="none" stroke="#6e4600" stroke-width="1.2"/>' +
      '<circle cx="32" cy="32" r="28.2" fill="none" stroke="#9a6608" stroke-width="2.6" stroke-dasharray="1.1 1.9" opacity=".6"/>' +
      '<circle cx="32" cy="32" r="25.2" fill="url(#f)" stroke="#a86f05" stroke-width="1.6"/><circle cx="32" cy="32" r="21.5" fill="none" stroke="#f7c43a" stroke-width="1.1" opacity=".9"/>' +
      cr(0.9, 1.1, '#9c6400') + cr(0, 0, '#f1b52a') + '<path d="M21.5 25.5 L27.6 31.6 L32 21.5" stroke="#fff3b3" stroke-width="1.2" fill="none" stroke-linejoin="round" opacity=".9"/>' +
      '<path d="M13.5 24 A19.5 19.5 0 0 1 27 11.6" stroke="#fffdf0" stroke-width="3.2" stroke-linecap="round" fill="none" opacity=".8"/></svg>';
    return 'url("data:image/svg+xml;utf8,' + encodeURIComponent(sv) + '")';
  })();
  var H = '#lbPanel #hzHero', D3 = H + ' #nvDuo';
  var st = document.createElement('style'); st.id = 'hxCss';
  st.textContent =
    // ── setka: 1-qator profil | do‘st tugmasi, keyin to‘liq kenglikdagi bloklar
    'body:not(.nvT) ' + H + '.hz{display:grid!important;grid-template-columns:minmax(0,1fr) 112px;gap:10px!important;align-items:stretch!important;align-content:start!important}' +
    H + '.hz>*,' + H + '.hz #hzRow2>*{grid-column:1/-1;min-width:0}' +
    H + ' #nvKK{display:none!important}' +
    H + ' #nvDuo{order:2!important}' + H + ' #hxMaster{order:4!important;grid-column:1/-1!important;display:block!important;min-width:0;box-sizing:border-box;margin:0!important;padding:0!important;background:transparent!important;border:0!important;border-radius:0;color:#fff;box-shadow:none}' +
    H + ' #lbPl{order:3!important;grid-column:1/-1!important;min-width:0}' +   // 🌐 online o‘yinchilar — kartalardan keyin, yuqorida
    H + ' #hxRec{order:5!important}' + H + ' #hxLvW{order:6!important}' + H + ' #hxRt{order:7!important}' + H + ' #hxFrs{order:8!important}' +
    '#hxMaster .hmStrip{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;overscroll-behavior-x:contain;scrollbar-width:thin;scrollbar-color:#99834c transparent}#hxMaster .hmCard{box-sizing:border-box;flex:0 0 100%;min-width:0;scroll-snap-align:start;padding:8px;background:linear-gradient(125deg,#22291e,#343020 80%);border:1px solid #99834c;border-radius:12px;color:#fff}#hxMaster .hmStrip.multi .hmCard{flex-basis:94%}#hxMaster .hmTop{display:grid;grid-template-columns:64px minmax(0,1fr) minmax(0,auto);gap:7px;align-items:center;min-width:0}#hxMaster .hmArt{width:64px;height:64px;border-radius:8px;object-fit:contain;object-position:center;background:#1a2419;display:grid;place-items:center;color:#e8c46a;font-size:26px;overflow:hidden;border:1px solid #a48a5044;box-sizing:border-box}#hxMaster .hmTxt{min-width:0;display:flex;flex-direction:column;gap:3px;text-align:left}#hxMaster .hmK{font-size:10px;font-weight:800;color:#e6c675;letter-spacing:.15px;line-height:1.2}#hxMaster .hmName{font-size:15px;font-weight:750;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#hxMaster .hmMeta{font-size:11px;color:#d4cbb9;line-height:1.25;overflow-wrap:anywhere}#hxMaster .hmPr{font-size:10px;color:#f5d78c;font-weight:650;line-height:1.2;overflow-wrap:anywhere}#hxMaster .hmRow{display:flex;flex-direction:column;align-items:flex-end;gap:3px;font-size:11px;color:#d9d3c5;text-align:right;min-width:0;max-width:108px}#hxMaster .hmPeople{font-size:13px;color:#f4e4b5;white-space:nowrap}#hxMaster .hmStatus{color:#b6d597;text-align:right;min-width:0;max-width:100%}#hxMaster .hmTimeLabel{display:block;color:#c9c4b5;font-size:10px;font-weight:400;line-height:1.2}#hxMaster .hmTimeLabel:empty{display:none}#hxMaster .hmTimeValue{display:block;font-size:12px;font-variant-numeric:tabular-nums;line-height:1.2;overflow-wrap:anywhere}#hxMaster .hmStatus.countdown .hmTimeValue{font-size:16px;font-weight:750;letter-spacing:0}#hxMaster .hmStatus.urgent .hmTimeValue{color:#f2c46e}#hxMaster .hmStatus.live{color:#ffad91}#hxMaster .hmBar{height:3px;background:#ffffff16;border-radius:9px;overflow:hidden;margin-top:6px}#hxMaster .hmBar i{display:block;height:100%;background:#c9ad68;border-radius:9px}#hxMaster .hmActions{display:flex;align-items:stretch;gap:5px;margin-top:6px}#hxMaster .hmCTA,#hxMaster .hmWatch,#hxMaster .hmShare{box-sizing:border-box;margin:0!important;min-height:40px;padding:5px 7px!important;border-radius:8px!important;border:0!important;font-weight:750;font-size:12px;box-shadow:none!important;line-height:1.2}#hxMaster .hmCTA{flex:1;min-width:0;white-space:normal;overflow-wrap:anywhere;background:#80ae45!important;color:#fff!important}#hxMaster .hmCTA.secondary{background:#ffffff12!important;color:#e4d7b9!important}#hxMaster .hmCTA.pending{background:#b89b5126!important;color:#e8c675!important}#hxMaster .hmWatch{flex:0 0 auto;display:flex;align-items:center;justify-content:center;gap:4px;background:#ffffff12!important;color:#e8d3a0!important;white-space:nowrap}#hxMaster .hmWatch svg{width:15px;height:15px;flex:none}#hxMaster .hmShare{flex:0 0 40px;width:40px;display:grid;place-items:center;background:#ffffff12!important;color:#e8c675!important}#hxMaster .hmShare svg{width:18px;height:18px}@media(max-width:350px){#hxMaster .hmTop{grid-template-columns:48px minmax(0,1fr) minmax(0,auto);gap:5px}#hxMaster .hmArt{width:48px;height:48px}#hxMaster .hmRow{max-width:88px}#hxMaster .hmK{font-size:9px}#hxMaster .hmStatus.countdown .hmTimeValue{font-size:14px}#hxMaster .hmStrip.multi .hmCard{flex-basis:100%}}' +
    H + ' #hxLvW:not(:has(.hzLvC)){display:none!important}' +
    // ── 🏅 reyting lentasi (eng tepada, suzib yuradi; bosilsa — Reyting)
    H + ' #hxTick{grid-row:1;grid-column:1/-1;position:relative;overflow:hidden;height:36px;border-radius:12px;cursor:pointer;' + GL + '}' +
    H + '.hxTk #pfCard,' + H + '.hxTk #hxChips,' + H + '.hxTk #hxFrB,' + H + '.hxTk #hxSide{grid-row:2!important}' +
    H + ' #hxTick::before,' + H + ' #hxTick::after{content:""!important;display:block!important;position:absolute;top:0;bottom:0;width:22px;z-index:2;pointer-events:none}' +
    H + ' #hxTick::before{left:0;background:linear-gradient(90deg,var(--spFade,rgba(14,22,82,1)),transparent)}' + H + ' #hxTick::after{right:0;background:linear-gradient(270deg,var(--spFade,rgba(14,22,82,1)),transparent)}' +
    '@keyframes hxTk{from{transform:translateX(0)}to{transform:translateX(-50%)}}' +
    H + ' #hxTick .tr{display:flex;width:max-content;height:100%;align-items:center;animation:hxTk 40s linear infinite!important}' +
    H + ' #hxTick .it{display:flex;align-items:center;gap:7px;padding:0 14px;white-space:nowrap;font-size:13px;color:#fff}' +
    H + ' #hxTick .it .e{width:22px;height:22px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:12px;line-height:1;box-shadow:inset 0 1px 0 rgba(255,255,255,.45)}' +
    H + ' #hxTick .it small{font-size:12px;color:var(--spMute,#b6c4ee)}' + H + ' #hxTick .it b{font-weight:700;max-width:170px;overflow:hidden;text-overflow:ellipsis}' + H + ' #hxTick .it i{font-style:normal;font-weight:800;color:#ffc53d}' +
    H + ' #hxTick .sep{color:#e8c46a;opacity:.6;font-size:10px}' +
    '@media (prefers-reduced-motion: reduce){' + H + ' #hxTick .tr{animation:none!important}' + H + ' #hxTick{overflow-x:auto}}' +
    // ── mehmon qatori: hisobga kirish
    H + ' #hxGst{grid-row:1;grid-column:1/-1;display:flex;align-items:center;gap:10px;min-width:0;box-sizing:border-box;padding:8px 8px 8px 14px;border-radius:14px;background:#4a35b8;color:#fff}' +
    H + ' #hxGst>div{flex:1;min-width:0}' + H + ' #hxGst b{display:block;font-size:14px;line-height:1.3;color:#fff}' + H + ' #hxGst small{display:block;font-size:12px;line-height:1.3;color:#e2dcff}' +
    H + ' #hxGst button{flex:none;border:0;border-radius:11px;min-height:44px;padding:0 20px;font:700 15px system-ui,sans-serif;color:#2c1d86;background:#fff;cursor:pointer}' +
    // ── profil kartasi
    H + '.hz #pfCard{grid-row:1;grid-column:1;order:0!important;display:flex!important;align-items:flex-start!important;gap:10px!important;margin:0!important;padding:10px 12px 12px!important;min-height:92px;border-radius:16px!important;box-sizing:border-box;cursor:pointer;' + GL + '}' +
    H + ' #pfCard .pfA{width:44px!important;height:44px!important;border-radius:50%!important;flex:none;background:linear-gradient(150deg,#3b82f6,#1e3a8a)!important;box-shadow:0 0 0 2px #e8c46a!important;font-size:16px!important;font-weight:800;color:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden;margin:1px 0 0 1px}' +
    H + ' #pfCard .pfA img{width:100%;height:100%;object-fit:cover;border-radius:50%}' +
    H + ' #pfCard .pfB{flex:1;min-width:0}' +
    H + ' #pfCard .pfN{font-size:14px!important;font-weight:700!important;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    H + ' #pfCard .pfC{display:flex;align-items:center;gap:5px;margin-top:4px;font-size:16px!important;font-weight:800!important;line-height:1.2;color:#ffc53d!important;white-space:nowrap}' +
    H + ' #pfCard .pfCo{width:26px;height:26px;border-radius:50%;flex:none;background:' + COIN + ' center/contain no-repeat;box-shadow:0 2px 3px rgba(0,0,0,.45);margin-right:2px}' +   // 🪙 haqiqiy oltin tanga (tishli chet, toj, yaltiroq)
    H + ' #pfCard .pfE,' + H + ' #pfCard .pfG{display:none!important}' +
    // ── o‘rin va seriya belgilari: profil kartasi ichida, pastki qatorda
    H + ' #hxChips{grid-row:1;grid-column:1;align-self:end;display:flex!important;flex-wrap:wrap;align-items:center;gap:6px;margin:0 10px 10px 12px!important;padding:0!important;pointer-events:none;z-index:2;min-width:0;width:auto!important;height:auto!important;background:none!important}' +
    H + ' #hxChips:empty{display:none}' +
    H + '.hz #pfCard{min-height:143px!important;padding-bottom:79px!important}' +
    '@media(max-width:350px){' + H + '.hz #pfCard{min-height:167px!important;padding-bottom:105px!important}}' +
    H + ' #hxChips>#lgCard,' + H + ' #hxChips>#dqCard{pointer-events:auto;position:relative!important;top:auto!important;right:auto!important;left:auto!important;bottom:auto!important;flex:0 0 auto!important;width:auto!important;max-width:max-content!important;height:24px!important;margin:0!important;padding:0 8px!important;gap:4px!important;border-radius:99px!important;box-shadow:none!important;z-index:auto!important;box-sizing:border-box}' +
    H + ' #hxChips>#lgCard{background:rgba(255,255,255,.08)!important;border:1px solid var(--spLine,rgba(232,196,106,.25))!important}' +
    H + ' #hxChips .f{font-size:12px!important}' + H + ' #hxChips b{font-size:11.5px!important}' + H + ' #hxChips small{font-size:10.5px!important}' +
    H + ' #hxChips .dot{min-width:18px!important;height:18px!important;font-size:11px!important;line-height:18px!important;top:-7px!important;right:-6px!important}' +
    // ── Do‘st bilan o‘ynash
    H + ' #hxFrB{grid-row:1;grid-column:2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:8px 6px;border-radius:16px;text-align:center;color:#fff;cursor:pointer;box-sizing:border-box;min-width:0;background:linear-gradient(160deg,#8b5cf6,#5b21b6);box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 4px 0 #3b137f}' +
    H + ' #hxFrB:active{transform:translateY(2px);box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 2px 0 #3b137f}' +
    H + ' #hxFrB{position:relative;overflow:hidden}' + H + ' #hxFrB .hxEc{width:38px;height:38px;border-radius:50%;font-size:20px;background:linear-gradient(145deg,rgba(255,255,255,.45),rgba(255,255,255,.12));box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 3px 8px rgba(0,0,0,.25)}' +
    H + ' #hxFrB b{font-size:12.5px;line-height:1.2;font-weight:700}' + H + ' #hxFrB small{font-size:10px;line-height:1.2;color:#e4d9ff}' +
    // ── Mini o‘yinlar | Kunlik masala | Botlar
    D3 + '{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px!important;margin:0!important}' +
    D3 + ' #nvMemRow{order:1!important}' + D3 + ' #hxPzT{order:2!important}' + D3 + ' #nvBotRow{order:3!important}' + D3 + ' #nvStolRow{display:none!important}' +
    D3 + ' #wgHome{display:none!important}' + H + ' #wgHome{display:none!important}' +
    H + ' #hxMaster{display:none!important}' +
    D3 + ' #nvMemRow,' + D3 + ' #hxPzT,' + D3 + ' #nvBotRow{padding-left:5px!important;padding-right:5px!important}' +
    D3 + ' #nvMemRow b,' + D3 + ' #hxPzT b,' + D3 + ' #nvBotRow b{font-size:clamp(10px,2.9vw,13px)!important;white-space:normal!important}' +
    D3 + ' #nvMemRow small,' + D3 + ' #hxPzT small,' + D3 + ' #nvBotRow small{font-size:clamp(9px,2.6vw,11px)!important}' +
    D3 + ' #nvMemRow,' + D3 + ' #hxPzT,' + D3 + ' #nvBotRow{display:flex!important;flex-direction:column!important;align-items:flex-start!important;justify-content:space-between!important;gap:10px!important;min-width:0!important;min-height:96px!important;height:auto!important;margin:0!important;padding:12px 8px!important;border:0!important;border-radius:16px!important;color:#fff!important;cursor:pointer;box-sizing:border-box;flex:none!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 4px 0 rgba(0,0,0,.35)!important}' +
    D3 + ' #nvMemRow{background:linear-gradient(160deg,#7c3aed,#4c1d95)!important}' +
    D3 + ' #hxPzT{background:linear-gradient(160deg,#22c55e,#15803d)!important}' +
    D3 + ' #nvBotRow{background:linear-gradient(160deg,#fb923c,#c2410c)!important}' +
    D3 + ' .hxIc{width:42px;height:42px;border-radius:13px;flex:none;display:flex!important;align-items:center;justify-content:center;font-size:24px!important;line-height:1;box-shadow:inset 0 1px 0 rgba(255,255,255,.55),0 4px 8px rgba(0,0,0,.28)}' +
    D3 + ' #nvMemRow .hxIc{background:linear-gradient(145deg,#d8b4fe,#8b5cf6)}' + D3 + ' #hxPzT .hxIc{background:linear-gradient(145deg,#bbf7d0,#22c55e)}' + D3 + ' #nvBotRow .hxIc{background:linear-gradient(145deg,#fde68a,#f97316)}' +
    D3 + '>div:active,' + H + ' #hxFrB:active{transform:scale(.97)!important}' +
    D3 + ' #nvBotRow .ar,' + D3 + ' #nvMemRow div div{display:none!important}' +
    D3 + ' #nvBotRow .hxIc{display:none!important}' +
    // 🤖 yirik bot rasmli karta
    // 85-qatordagi `background: ...!important` qisqartmasi rasmni ham o'chiradi,
    // shuning uchun bu yerda background-color va rasm alohida, !important bilan beriladi.
    D3 + ' #nvBotRow.hxBotBig{background-color:#0b1e3a!important;background-size:132% auto!important;background-position:center 10%!important;background-repeat:no-repeat!important;position:relative;overflow:hidden}' +
    D3 + ' #nvBotRow.hxBotBig .st{display:none!important}' +
    D3 + ' #nvBotRow.hxBotBig::after{content:"";position:absolute;left:0;right:0;bottom:0;height:64%;background:linear-gradient(to top,rgba(4,12,26,.95) 16%,rgba(4,12,26,.55) 54%,transparent);pointer-events:none;z-index:0}' +
    D3 + ' #nvBotRow.hxBotBig>div{position:relative;z-index:1}' +
    D3 + ' #nvBotRow.hxBotBig b{text-shadow:0 1px 4px rgba(0,0,0,.85)}' +
    D3 + ' #nvBotRow.hxBotBig .hxBotElo{position:absolute;right:7px;top:7px;z-index:2;background:rgba(4,14,30,.62);border:1px solid rgba(255,255,255,.26);color:#eaf6ff;font-size:11px;font-weight:700;padding:3px 8px;border-radius:8px;line-height:1}' +
    D3 + ' #nvBotRow .st{display:flex!important;align-items:center;margin:0 0 auto!important;padding:0!important;height:34px}' +
    D3 + ' #nvBotRow .st>*:nth-child(n+4){display:none!important}' +
    D3 + ' #nvBotRow .st img,' + D3 + ' #nvBotRow .st i{width:30px!important;height:30px!important;min-width:30px;border-radius:50%!important;object-fit:cover;margin:0 -9px 0 0!important;border:2px solid rgba(26,19,13,.9)!important;box-shadow:0 2px 5px rgba(0,0,0,.45)!important;font-size:17px!important;display:flex!important;align-items:center;justify-content:center;background:#2a1f17}' +
    D3 + '>div>div{min-width:0;max-width:100%}' +
    D3 + ' b{display:block!important;font-size:clamp(12px,3.4vw,13px)!important;font-weight:700!important;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    D3 + ' small,' + D3 + ' small.hxSub{display:block!important;margin-top:2px;font-size:11px!important;opacity:.88;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    // ── 🔔 bildirishnomalar tugmasi (profil kartasining o‘ng yuqori burchagida)
    H + ' #hxBell{grid-row:1;grid-column:1;justify-self:end;align-self:start;margin:10px 10px 0 0!important;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;line-height:1;position:relative;z-index:3;cursor:pointer;background:linear-gradient(145deg,#fde68a,#f59e0b);box-shadow:inset 0 1px 0 rgba(255,255,255,.55),0 3px 8px rgba(0,0,0,.3)}' +
    H + '.hxTk #hxBell{grid-row:2!important}' + H + ' #pfCard .pfB{padding-right:38px}' +
    H + ' #hxBell i{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;border-radius:9px;background:#e11d48;color:#fff;font:800 11px/18px system-ui,sans-serif;text-align:center;padding:0 4px;font-style:normal;box-shadow:0 0 0 2px var(--spFade,#0e1650)}' +
    H + ' #hxBell i:empty{display:none}' +
    // ── 💬 adminga yozish tugmasi (qo‘ng‘iroqcha ostida)
    H + ' #hxMsg{grid-row:1;grid-column:1;justify-self:end;align-self:start;margin:52px 10px 0 0!important;width:36px;height:36px;border:0;padding:0;border-radius:50%;display:flex;align-items:center;justify-content:center;position:relative;z-index:3;cursor:pointer;color:#fff;background:linear-gradient(145deg,#60a5fa,#2563eb);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 3px 8px rgba(0,0,0,.3)}' +
    H + '.hxTk #hxMsg{grid-row:2!important}' +
    // ── o'ng ustun: tepada «Do‘st bilan o‘ynash» (kichik), pastda «Umumiy chat» kartasi (onlayn, o'qilmaganlar)
    H + ' #hxSide{grid-row:1;grid-column:2;display:flex;flex-direction:column;gap:8px;min-width:0}' +
    H + ' #hxSide #hxFrB{grid-row:auto;grid-column:auto;flex:1 1 62%;min-height:0;flex-direction:row;justify-content:flex-start;gap:6px;padding:6px 7px;text-align:left}' +
    H + ' #hxSide #hxFrB .hxEc{width:26px;height:26px;font-size:14px;flex:none}' + H + ' #hxSide #hxFrB b{font-size:11px;line-height:1.15;min-width:0}' + H + ' #hxSide #hxFrB small{display:none}' +
    H + ' #hxSide #hxMsg{margin:0!important;grid-row:auto;grid-column:auto;justify-self:stretch;align-self:stretch;width:auto;height:auto;flex:1 1 38%;min-height:42px;border-radius:16px;display:flex;flex-direction:column;align-items:stretch;justify-content:center;gap:4px;padding:7px 8px;text-align:left;font:inherit;background:linear-gradient(160deg,#315ca9,#244682)}' +
    H + ' #hxSide #hxMsg .t{display:flex;align-items:center;gap:4px;font-size:11px;padding-right:8px;font-weight:700;white-space:nowrap}' +
    H + ' #hxSide #hxMsg .on{font-size:10px;color:#bbf7d0}' + H + ' #hxSide #hxMsg .on:empty{display:none}' +
    H + ' #hxMsg i{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;border-radius:9px;background:#e11d48;color:#fff;font:800 11px/18px system-ui,sans-serif;text-align:center;padding:0 4px;font-style:normal;box-shadow:0 0 0 2px var(--spFade,#0e1650)}' +
    H + ' #hxMsg i:empty{display:none}' +
    '#hxNtf{position:fixed;inset:0;z-index:100500;background:rgba(0,0,0,.55);display:flex;align-items:flex-end}' +
    '#hxNtf .sh{width:100%;max-height:78%;overflow-y:auto;box-sizing:border-box;padding:16px 16px calc(18px + env(safe-area-inset-bottom));border-radius:20px 20px 0 0;color:#fff;background:var(--spFade,#141a3f);border-top:1px solid var(--spLine,rgba(232,196,106,.28))}' +
    '#hxNtf .hd{display:flex;align-items:center;margin-bottom:12px}#hxNtf .hd b{font-size:18px}#hxNtf .hd span{margin-left:auto;font-size:22px;padding:2px 8px;cursor:pointer}' +
    '#hxNtf .it{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid rgba(255,255,255,.08)}#hxNtf .it:first-of-type{border-top:0}' +
    '#hxNtf .ic{width:40px;height:40px;border-radius:12px;flex:none;display:flex;align-items:center;justify-content:center;font-size:20px;background:rgba(255,255,255,.08)}' +
    '#hxNtf .tx{flex:1;min-width:0;font-size:14px;line-height:1.3}#hxNtf .tx small{display:block;margin-top:2px;font-size:12px;color:var(--spMute,#b6c4ee)}' +
    '#hxNtf button{border:0;border-radius:10px;padding:8px 12px;font-weight:700;font-size:13px;color:#fff;cursor:pointer;flex:none}#hxNtf .ok{background:#16a34a}#hxNtf .no{background:rgba(255,255,255,.12)}' +
    '#hxNtf .em{padding:26px 0;text-align:center;color:var(--spMute,#b6c4ee);font-size:14px}' +
    // ── masala progressi: daraja belgisi va keyingi darajagacha chiziq
    D3 + ' #hxPzT .hxIc{position:relative}' +
    D3 + ' #hxPzT .hxLv{position:absolute;right:-7px;top:-7px;min-width:20px;height:20px;border-radius:10px;background:#fbbf24;color:#3b2300;font:900 11px/20px system-ui,sans-serif!important;text-align:center;padding:0 4px;box-sizing:border-box;box-shadow:0 0 0 2px #15803d}' +
    D3 + ' #hxPzT .hxBar{width:100%;height:6px;margin-top:6px;border-radius:3px;overflow:hidden;background:rgba(0,0,0,.25)}' +
    D3 + ' #hxPzT .hxBar i{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,#fde047,#f59e0b)}' +
    // ── avatarlar
    '.hxAvW{position:relative;flex:none;display:inline-block}' +
    '.hxAv{width:52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative;color:#fff;font-weight:800;font-size:18px;box-shadow:0 0 0 2px #e8c46a}' +
    '.hxAv img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}' +
    '.hxAvW .on{position:absolute;right:0;bottom:1px;width:12px;height:12px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 2px var(--spFade,#0e1650)}' +
    // ── tavsiya etilgan raqib
    H + ' #hxRec .hxH a,' + H + ' #hxFrs .hxH a{font-size:12px;font-weight:600;color:#e8c46a;cursor:pointer}' +
    H + ' #hxRec .cd{display:flex;align-items:center;gap:12px;padding:12px;min-height:90px;box-sizing:border-box;border-radius:16px;' + GL + '}' +
    H + ' #hxRec .tx{flex:1;min-width:0}' + H + ' #hxRec .tx b{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    H + ' #hxRec .tx small{display:block;margin-top:2px;font-size:12px;color:var(--spMute,#b6c4ee)}' +
    H + ' #hxRec .tg{display:inline-block;margin-top:5px;padding:2px 8px;border-radius:99px;font-size:10.5px;font-weight:800;letter-spacing:.4px}' +
    H + ' #hxRec .tg.eq{color:#bbf7d0;background:rgba(34,197,94,.18);border:1px solid rgba(34,197,94,.45)}' +
    H + ' #hxRec .tg.up{color:#fed7aa;background:rgba(249,115,22,.18);border:1px solid rgba(249,115,22,.45)}' +
    H + ' #hxRec .tg.dn{color:#bfdbfe;background:rgba(59,130,246,.18);border:1px solid rgba(59,130,246,.45)}' +
    H + ' #hxRec .go{flex:none;border:0;padding:11px 16px;border-radius:14px;font-weight:800;font-size:14px;color:#fff;cursor:pointer;background:linear-gradient(180deg,#8fe57a,#2fa83a 60%,#1f8a2b);box-shadow:0 3px 0 #14601c}' +
    H + ' #hxRec .go:disabled{background:rgba(255,255,255,.14);box-shadow:none;color:#d1fae5}' +
    // ── do‘stlar qatori
    H + ' #hxFrs .rw{display:flex;gap:12px;overflow-x:auto;padding:4px 2px 2px;scrollbar-width:none}' + H + ' #hxFrs .rw::-webkit-scrollbar{display:none}' +
    H + ' #hxFrs .f{flex:none;width:60px;text-align:center;font-size:11.5px;color:#efe6da;cursor:pointer}' +
    H + ' #hxFrs .f .hxAvW{display:block;width:54px;margin:0 auto 6px}' + H + ' #hxFrs .f .hxAv{width:54px;height:54px}' +
    H + ' #hxFrs .f.add .hxAv{background:rgba(255,255,255,.06)!important;box-shadow:none;border:2px dashed rgba(232,196,106,.6);box-sizing:border-box;font-size:24px;color:#e8c46a}' +
    H + ' #hxFrs .f>span:last-child{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    H + ' #hxFrs .nf{align-self:center;font-size:12.5px;color:var(--spMute,#b6c4ee);line-height:1.35;max-width:220px}' +
    // ── sarlavhalar
    '.hxEm{display:inline-flex;align-items:center;justify-content:center;line-height:1;filter:drop-shadow(0 2px 2px rgba(0,0,0,.28))}' +
    '.hxH{display:flex;justify-content:space-between;align-items:baseline;margin:6px 2px 10px;font-weight:700;font-size:16px}' +
    // ── jonli stollar
    '#lbPanel #hzLive.hzLv{margin:0!important;padding:0!important;background:none!important;box-shadow:none!important;border-radius:0!important}' +
    '#lbPanel #hzLive:not(:has(.hzLvC)){display:none!important}' +
    '#lbPanel #hzLive .hzLvH{display:flex;justify-content:space-between;align-items:baseline;margin:6px 2px 10px!important;font-size:16px!important;font-weight:700}' +
    '#lbPanel #hzLive .hzLvH>span{display:inline-flex;align-items:center;gap:8px}' +
    '#lbPanel #hzLive .hzLvH>span::before{content:""!important;display:inline-block!important;width:9px;height:9px;border-radius:50%;background:#ef4444}' +
    '#lbPanel #hzLive .hzLvH small{font-size:12px;font-weight:400;color:var(--spMute,#b6c4ee);opacity:1!important}' +
    '#lbPanel #hzLive .hzLvG{display:flex!important;gap:10px!important;overflow-x:auto;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding-bottom:2px}' +
    '#lbPanel #hzLive .hzLvG::-webkit-scrollbar{display:none}' +
    '#lbPanel #hzLive .hzLvC{flex:0 0 calc(50% - 5px)!important;scroll-snap-align:start;box-sizing:border-box;padding:8px!important;border-radius:16px!important;text-align:left!important;color:#fff!important;overflow:hidden;' + GL + '}' +
    '#lbPanel #hzLive .hzLvC>b{display:inline-flex!important;align-items:center;gap:4px;max-width:100%;margin:0 0 8px!important;padding:3px 8px!important;border-radius:99px;font-size:11px!important;font-weight:700;white-space:nowrap;color:#fff}' +
    '#lbPanel #hzLive .hzLvC>b .hzE,#lbPanel #hzLive .hzLvC u .hzE{font-size:12px;line-height:1;flex:none}' +
    '#lbPanel #hzLive .hzLvB{display:grid!important;grid-template-columns:repeat(8,1fr);width:100%!important;height:auto!important;aspect-ratio:1/1;margin:0!important;padding:0!important;border-radius:8px!important;overflow:hidden;box-shadow:none!important}' +
    'html body #lbPanel #hzLive .hzLvB.x100{grid-template-columns:repeat(10,1fr)!important}' +
    '.hzLvB i{display:flex!important;align-items:center;justify-content:center;padding:0!important}.hzLvB i.l{background:#ecd3a5}.hzLvB i.d{background:#9a6334}' +
    '.hzLvB s{display:block;width:78%;height:78%;border-radius:50%;text-decoration:none}.hzLvB s.p1,.hzLvB s.p3{background:#fafafa;box-shadow:inset 0 -1px 0 #bbb}.hzLvB s.p2,.hzLvB s.p4{background:#222}.hzLvB s.p3,.hzLvB s.p4{box-shadow:0 0 0 1.5px #f5b82e}' +
    '#lbPanel #hzLive .hzLp{display:flex!important;align-items:center;gap:6px;margin:0;padding:0!important;font-size:12px!important;line-height:1.5;white-space:nowrap;overflow:hidden;color:#fff}' +
    '#lbPanel #hzLive .hzLvB+.hzLp{margin-top:8px}' +
    '#lbPanel #hzLive .hzNm{min-width:0;overflow:hidden;text-overflow:ellipsis}' +
    '#lbPanel #hzLive .hzLp em{flex:none;font-style:normal;color:var(--spMute2,#8ea0d6)}' +
    '#lbPanel #hzLive .hzDw,#lbPanel #hzLive .hzDb{width:10px;height:10px;border-radius:50%;flex:none}' +
    '#lbPanel #hzLive .hzDw{background:#f8fafc;box-shadow:inset 0 0 0 1px #94a3b8}#lbPanel #hzLive .hzDb{background:#0f172a;box-shadow:inset 0 0 0 1px #64748b}' +
    '#lbPanel #hzLive .hzLvC u{display:flex!important;align-items:center;gap:5px;margin-top:6px;padding:0!important;text-decoration:none;font-size:11px!important;color:var(--spMute2,#8ea0d6)!important}' +
    // ── reytinglar: bitta kartada uchta ustun
    '#lbPanel #hxRt .rt{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));margin:0!important;border-radius:16px;overflow:hidden;' + GL + '}' +
    '#lbPanel #hxRt .rt>div{padding:11px 4px;text-align:center;cursor:pointer;border-left:1px solid var(--spLine,rgba(232,196,106,.22));min-width:0}' +
    '#lbPanel #hxRt .rt>div:first-child{border-left:0}' +
    '#lbPanel #hxRt .lab{display:flex;align-items:center;justify-content:center;gap:5px;font-size:12px;color:var(--spMute,#b6c4ee)}' +
    '#lbPanel #hxRt .hxRc{width:24px;height:24px;border-radius:50%;font-size:13px;flex:none}' +
    '#lbPanel #hxRt .rt>div:nth-child(1) .hxRc{background:linear-gradient(145deg,#fca5a5,#dc2626)}#lbPanel #hxRt .rt>div:nth-child(2) .hxRc{background:linear-gradient(145deg,#93c5fd,#2563eb)}#lbPanel #hxRt .rt>div:nth-child(3) .hxRc{background:linear-gradient(145deg,#86efac,#16a34a)}' +
    '#lbPanel #hxRt .rt b{display:block;margin-top:3px;font-size:20px;font-weight:800;color:#fff}' +
    '#lbPanel #hxRt .rt b i{font-style:normal;font-size:14px;opacity:.45;margin-left:1px}' +
    H + ' #hxChips>#hxRt{order:10!important;flex:0 0 100%!important;width:100%!important;min-width:0;pointer-events:auto;margin:0!important;box-sizing:border-box}' +
    H + ' #hxChips>#hxRt .rt{border-radius:9px!important;background:rgba(255,255,255,.045)!important;box-shadow:none!important;border:1px solid var(--spLine,rgba(232,196,106,.18))!important}' +
    H + ' #hxChips>#hxRt .rt>div{height:32px;box-sizing:border-box;padding:2px 1px!important;display:flex;flex-direction:column;justify-content:center;gap:1px}' +
    H + ' #hxChips>#hxRt .lab{font-size:9px!important;gap:2px;line-height:1;white-space:nowrap}' +
    H + ' #hxChips>#hxRt .hxRc{width:11px;height:11px;font-size:8px;line-height:1}' +
    H + ' #hxChips>#hxRt .rt b{font-size:12px!important;line-height:1.05;margin:0!important;white-space:nowrap;font-variant-numeric:tabular-nums}' +
    H + ' #hxChips>#hxRt .rt b i{font-size:9px!important}' +
    // ── online o‘yinchilar / do‘stlar (lobbyclient yozgan tugmalar)
    '#lbPanel #lbPl .tabs{display:grid!important;grid-template-columns:1fr 1fr;gap:8px!important;margin:0 0 8px!important}' +
    '#lbPanel #lbPl .tabs .lbtb{display:flex!important;align-items:center;gap:10px;min-width:0;padding:10px 12px!important;border-radius:16px!important;color:#fff!important;text-align:left;font:inherit;cursor:pointer;' + GL + '}' +
    '#lbPanel #lbPl .tabs .lbtb.on{background:var(--spOn,rgba(29,78,216,.5))!important;border-color:var(--spOnLine,rgba(232,196,106,.6))!important}' +
    '#lbPanel #lbPl .lbtb .lbtI{position:relative;width:34px;height:34px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:18px;line-height:1;background:linear-gradient(145deg,#93c5fd,#1d4ed8);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 3px 6px rgba(0,0,0,.25)}' +
    '#lbPanel #lbPl .lbtb[data-t="f"] .lbtI{background:linear-gradient(145deg,#e9d5ff,#7c3aed)}' +
    '#lbPanel #lbPl .lbtb .lbtOn{position:absolute;right:0;bottom:0;width:10px;height:10px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 2px #0e1650}' +
    '#lbPanel #lbPl .lbtb .lbtNew{position:absolute;right:-1px;top:-1px;width:10px;height:10px;border-radius:50%;background:#ef4444;box-shadow:0 0 0 2px #0e1650}' +
    '#lbPanel #lbPl .lbtb .lbtT{display:flex;flex-direction:column;min-width:0;line-height:1.2}' +
    '#lbPanel #lbPl .lbtb .lbtT small{font-size:11px;color:var(--spMute,#b6c4ee);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#lbPanel #lbPl .lbtb .lbtT b{font-size:16px;font-weight:800}' +
    // ── bo‘sh holat
    '#hxBot{padding:0 0 10px}#hxBot:empty{display:none}' +
    '#hxEmp{margin:4px 0 6px;padding:12px;border-radius:16px;border:1px dashed var(--spLine,rgba(232,196,106,.35));text-align:center;font-size:13.5px;color:#dfe6ff}#hxEmp small{display:block;margin-top:3px;opacity:.7}';
  st.textContent += "html[data-classic-mode=dark]{--cp-card:#2b2926;--cp-line:#3a3834;--cp-text:#f3f2ee;--cp-muted:#c9c5bc;--cp-accent:#6fa83b}html[data-classic-mode=light]{--cp-card:#fbf9f4;--cp-line:#e3ddd0;--cp-text:#1f2a1c;--cp-muted:#52604d;--cp-accent:#2f8f22}\nhtml[data-classic-mode] body #lbPanel #hzHero{--spCard:var(--cp-card);--spLine:var(--cp-line);--spMute:var(--cp-muted);--spFade:var(--cp-card)}\nhtml[data-classic-mode] body #lbPanel #hzHero :is(#pfCard,#hxFrB,#hxMsg,#nvMemRow,#hxPzT,#nvBotRow,#hxTick,#hxRt,#hxLvW){background:var(--cp-card)!important;border:1px solid var(--cp-line)!important;border-radius:8px!important;color:var(--cp-text)!important;box-shadow:none!important}\nhtml[data-classic-mode] body #lbPanel #hzHero :is(#hxFrB,#hxMsg,#nvMemRow,#hxPzT,#nvBotRow) :is(b,small,.t,.on){color:var(--cp-text)!important}\nhtml[data-classic-mode] body #lbPanel #hzHero #pfCard .pfA{box-shadow:0 0 0 2px var(--cp-accent)!important}\nhtml[data-classic-mode] body #nvBar button.on span.nvI{background:var(--cp-accent)!important}\nhtml[data-classic-mode] body #nvPlayBtn{background:var(--cp-accent)!important;border-radius:8px!important}\n@media(min-width:900px){html[data-classic-mode] body:not(.nvT) #lbPanel #hzHero.hz{max-width:1120px!important;margin-inline:auto!important;grid-template-columns:minmax(0,1fr) minmax(180px,240px)!important;gap:16px!important}html[data-classic-mode] body #lbPanel #hzHero #nvDuo{gap:14px!important}}\n@media(max-width:899px){html[data-classic-mode] body #lbPanel #hzHero #nvDuo{gap:8px!important}}\n";
  document.head.appendChild(st);

  // ✨ jonli effektlar (harakatlar) — admin Menyu'dan hamma uchun yoqadi / o‘chiradi (/api/home → fx).
  // Faqat transform / opacity: telefonni sekinlashtirmaydi; «harakatni kamaytirish» yoqilgan telefonda o‘chadi.
  var FX =
    '@keyframes hxFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}' +
    '@keyframes hxShine{0%{transform:translateX(-140%) skewX(-20deg)}60%,100%{transform:translateX(320%) skewX(-20deg)}}' +
    '@keyframes hxPulse{0%{transform:scale(1);opacity:.75}100%{transform:scale(2.6);opacity:0}}' +
    '@keyframes hxFlick{0%,100%{transform:scale(1) rotate(0)}50%{transform:scale(1.18) rotate(-7deg)}}' +
    '@keyframes hxIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}' +
    // ⚡ bezak animatsiyalari 3 marta o'ynab to'xtaydi (ilgari cheksiz edi — jim turgan bosh sahifada ham har kadr ish bo'lardi). Lenta (hxTk) — mazmun, cheksiz qoladi.
    '@keyframes hxGlow{0%,100%{opacity:.25}50%{opacity:.85}}' +
    '@keyframes hxCoin{0%,78%,100%{transform:rotateY(0)}89%{transform:rotateY(180deg)}}' +
    '@keyframes hxWig{0%,84%,100%{transform:rotate(0)}88%{transform:rotate(-14deg)}92%{transform:rotate(12deg)}96%{transform:rotate(-6deg)}}' +
    D3 + ' .hxIc{animation:hxFloat 3.2s ease-in-out 3!important}' + D3 + ' #hxPzT .hxIc{animation-delay:.5s!important}' + D3 + ' #nvBotRow .hxIc{animation-delay:1s!important}' +
    H + ' #pfCard,' + H + ' #hxFrB,' + D3 + '>div,' + H + ' #hxRec,' + H + ' #hxLvW,' + H + ' #hxRt,' + H + ' #hxFrs{animation:none!important}' +
    H + ' #hxRec{animation-delay:.28s!important}' + H + ' #hxFrs{animation-delay:.42s!important}' +
    H + ' #hxBell i:not(:empty){animation:hxFlick 1.6s ease-in-out 3!important}' +
    H + ' #hxFrB{animation-delay:.06s!important}' + D3 + ' #nvMemRow{animation-delay:.12s!important}' + D3 + ' #hxPzT{animation-delay:.18s!important}' + D3 + ' #nvBotRow{animation-delay:.24s!important}' + H + ' #hxLvW{animation-delay:.3s!important}' + H + ' #hxRt{animation-delay:.36s!important}' +
    H + ' #hxFrB::after{content:""!important;display:block!important;position:absolute;top:0;bottom:0;left:0;width:45%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.38),transparent);animation:hxShine 3.6s ease-in-out 3 forwards!important;pointer-events:none}' +
    H + ' #hxFrB .hxEc{animation:hxWig 4s ease-in-out 3!important}' +
    H + ' #hxChips #dqCard .f{display:inline-block!important;animation:hxFlick 1.8s ease-in-out 3!important}' +
    H + ' #pfCard .pfCo{animation:hxCoin 4.5s ease-in-out 3!important}' +
    '#lbPanel #lbPl .lbtb .lbtOn::after{content:""!important;display:block!important;position:absolute;inset:0;border-radius:50%;background:#22c55e;animation:hxPulse 1.6s ease-out 3 forwards!important}' +
    '#lbPanel #hzLive .hzLvH>span::before{animation:hxGlow 1.4s ease-in-out 3!important}' +
    '#nvPlayBtn{overflow:visible!important}#nvPlayBtn::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:0 0 20px 4px rgba(132,204,22,.6);animation:hxGlow 2.4s ease-in-out 3 forwards;pointer-events:none}';
  var fxSt = document.createElement('style'); fxSt.id = 'hxFx';
  var RM = false; try { RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
  function fxSet(on) {
    on = on !== false; window.hxFx = on;
    try { localStorage.setItem('hxFx', on ? '1' : '0'); } catch (e) {}
    var t = on && !RM ? FX : '';
    if (fxSt.textContent !== t) fxSt.textContent = t;
    if (!fxSt.parentNode) document.head.appendChild(fxSt);
  }
  window.hxFxSet = fxSet;
  // 🏅 reyting lentasi — admin hamma uchun yoqadi / o‘chiradi (/api/home → tick)
  function tickSet(on) { on = on !== false; window.hxTick = on; try { localStorage.setItem('hxTick', on ? '1' : '0'); } catch (e) {} }
  window.hxTickSet = function (v) { tickSet(v); if (v !== false) ldAt = 0; try { draw(); } catch (e) {} };
  (function () { var v = '1'; try { v = localStorage.getItem('hxTick') || '1'; } catch (e) {} tickSet(v !== '0'); })();
  (function () { var v = '1'; try { v = localStorage.getItem('hxFx') || '1'; } catch (e) {} fxSet(v !== '0'); })();

  var D = null, dAt = 0, LD = null, ldAt = 0, dPending = false, ldPending = false;
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var AVC = [['#60a5fa', '#1d4ed8'], ['#c084fc', '#7c3aed'], ['#fdba74', '#ea580c'], ['#86efac', '#16a34a'], ['#f9a8d4', '#db2777'], ['#fde68a', '#d97706'], ['#67e8f9', '#0891b2']];
  function avh(uid, name, hasAv, on) {
    var h = 0, k = String(uid || name || ''); for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0;
    var c = AVC[Math.abs(h) % AVC.length], ini = esc((String(name || '?').replace(/[^\p{L}\p{N}]/gu, '').charAt(0) || '?').toUpperCase());
    return '<span class="hxAvW"><span class="hxAv" style="background:linear-gradient(145deg,' + c[0] + ',' + c[1] + ')">' + ini +
      (hasAv ? '<img src="/api/av/' + encodeURIComponent(uid) + '" alt="" onerror="this.remove()">' : '') + '</span>' + (on ? '<i class="on"></i>' : '') + '</span>';
  }
  function snap() { try { return window.lbPlay && window.lbPlay.snap ? window.lbPlay.snap() : null; } catch (e) { return null; } }
  // 🤖 Botlar kartasi: uchta kichik medal o'rniga bitta yirik bot rasmi.
  // Qor Malikasi tanlanadi; topilmasa — rasmi bor eng kuchli bot.
  function hxBotFace(bt) {
    try {
      var s = snap(), L = ((s && s.players) || []).filter(function (p) { return p.bot && p.hasAv && !p.adm; });
      // Zal ro'yxati hali kelmagan bo'lsa — reyting API'sidan bir marta olamiz
      if (!L.length) {
        if (hxBotFace._l) L = hxBotFace._l;
        else if (idata() && !hxBotFace._q && Date.now() - (hxBotFace._at || 0) > 3000) {
          hxBotFace._q = 1; hxBotFace._at = Date.now();
          fetch('/api/rating?cat=bots', { headers: { 'x-init-data': idata() } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
            if (!d || !Array.isArray(d.list)) return;
            hxBotFace._l = d.list.filter(function (b) { return b.hasAv; })
              .map(function (b) { return { uid: b.id, name: b.name, elo: b.r || b.elo, bot: 1, hasAv: 1 }; });
            try { draw(); } catch (e) {}
          }).catch(function () {}).finally(function () { hxBotFace._q = 0; });
        }
        if (!L.length) return;
      }
      var pick = L.filter(function (p) { return /qor/i.test(p.name || ''); })[0];
      if (!pick) pick = L.slice().sort(function (a, b) { return (b.elo || 0) - (a.elo || 0); })[0];
      if (!pick || bt.__face === pick.uid) return;
      bt.__face = pick.uid;
      bt.classList.add('hxBotBig');
      // !important shart: #nvBotRow da background qisqartmasi !important bilan turibdi
      bt.style.setProperty('background-image', 'url(/api/av/' + encodeURIComponent(pick.uid) + '?botav=2)', 'important');
      var nm = String(pick.name || '').replace(/\s*BOT(?![A-Za-z])/gi, '').replace(/\s+/g, ' ').trim();
      var b1 = bt.querySelector('div b'); if (b1) b1.textContent = nm || 'Botlar';
      var sub = bt.querySelector('div div'); if (sub) sub.textContent = '10 ta botdan biri';
      var el = bt.querySelector('.hxBotElo');
      if (!el) { el = document.createElement('span'); el.className = 'hxBotElo'; bt.appendChild(el); }
      el.textContent = pick.elo ? String(pick.elo) : '';
    } catch (e) {}
  }
  // 🧩 masala darajalari: jami yechilgan masalalar soni bo‘yicha
  var LV = [0, 5, 15, 30, 50, 80, 120, 170, 230, 300, 400, 520, 660, 820, 1000, 1250, 1500, 2000, 2500, 3000, 4000, 5000, 7000, 10000];
  function lvOf(n) { var i = 0; while (i + 1 < LV.length && n >= LV[i + 1]) i++; var lo = LV[i], hi = LV[i + 1]; return { lv: i + 1, pct: hi ? Math.max(3, Math.round((n - lo) * 100 / (hi - lo))) : 100 }; }
  // 🔔 bildirishnomalar: o‘yinga takliflar, do‘stlik so‘rovlari, kunlik vazifa mukofotlari, yaqin turnirlar
  function ntfList() {
    var sn = snap(), L = []; if (!sn) return L;
    var me = sn.me && sn.me.uid, now = Date.now();
    sn.incoming.forEach(function (c) { L.push({ k: 'inv', id: c.id, ic: '🎮', t: '<b>' + esc(c.fromName || '?') + '</b> sizni o‘yinga taklif qildi', s: esc(c.tc || '') + (c.stake ? ' · ' + c.stake + ' 🪙' : '') }); });
    sn.freqIn.forEach(function (r) { L.push({ k: 'fr', id: r.uid, ic: '🤝', t: '<b>' + esc(r.name || '?') + '</b> do‘st bo‘lishni taklif qildi', s: '' }); });
    var dq = document.querySelector('#dqCard .dot'), dn = dq ? parseInt(dq.textContent, 10) || 0 : 0;
    try { var igb = window.spIgBell ? window.spIgBell() : []; if (igb.length) L.push({ k: 'ig', ic: '🪙', t: 'Instagram izohingiz uchun <b>+' + (igb.length * 50) + ' tanga</b> tushdi', s: 'Boshqa videolarga ham yozing' }); } catch (e) {}
    if (dn) L.push({ k: 'dq', ic: '📋', t: 'Kunlik vazifalar: <b>' + dn + ' ta</b> mukofot olinmagan', s: 'Bosib oling' });
    (sn.tournaments || []).filter(function (t) { return t.status === 'reg' && t.startAt > now && t.startAt - now < 3600e3; }).slice(0, 3).forEach(function (t) {
      var mine = (t.players || []).some(function (p) { return p.uid === me; });
      L.push({ k: 't', id: t.id, ic: '🏆', t: '<b>' + esc(t.name || 'Turnir') + '</b> ' + Math.max(1, Math.round((t.startAt - now) / 60000)) + ' daqiqadan keyin boshlanadi', s: mine ? 'Siz ro‘yxatdasiz' : 'Qo‘shilish uchun bosing' });
    });
    return L;
  }
  function ntfOpen() {
    var old = $('hxNtf'); if (old) old.remove();
    var ov = document.createElement('div'); ov.id = 'hxNtf'; ov.setAttribute('data-nott', '1');
    function render() {
      var L = ntfList(), h = '<div class="sh"><div class="hd"><b>🔔 Bildirishnomalar</b><span data-n="x">✕</span></div>';
      if (!L.length) h += '<div class="em">Yangi xabar yo‘q</div>';
      L.forEach(function (x, i) {
        h += '<div class="it" data-i="' + i + '"><span class="ic">' + x.ic + '</span><div class="tx">' + x.t + (x.s ? '<small>' + x.s + '</small>' : '') + '</div>' +
          (x.k === 'inv' || x.k === 'fr' ? '<button class="ok" data-n="ok" data-i="' + i + '">Qabul</button><button class="no" data-n="no" data-i="' + i + '">Rad</button>' : '') + '</div>';
      });
      ov.innerHTML = h + '</div>'; ov.__L = L;
    }
    render();
    ov.onclick = function (e) {
      if (e.target === ov) { ov.remove(); return; }
      var t = e.target; while (t && t !== ov && !(t.getAttribute && (t.getAttribute('data-n') || t.getAttribute('data-i')))) t = t.parentNode;
      if (!t || t === ov) return;
      var n = t.getAttribute('data-n'), x = (ov.__L || [])[+t.getAttribute('data-i')];
      if (n === 'x') { ov.remove(); return; }
      if (!x) return;
      if (x.k === 'inv' && (n === 'ok' || n === 'no')) { window.lbPlay.respond(x.id, n === 'ok'); ov.remove(); return; }
      if (x.k === 'fr' && (n === 'ok' || n === 'no')) { window.lbPlay.friendResp(x.id, n === 'ok'); setTimeout(render, 600); return; }
      if (x.k === 'ig') { ov.remove(); if (window.spIgBellClear) window.spIgBellClear(); if (window.spIgOpen) window.spIgOpen(); return; }
      if (x.k === 'dq') { ov.remove(); var c = $('dqCard'); if (c) c.click(); return; }
      if (x.k === 't') { ov.remove(); nav(/Turnir|Турнир|Tournament/); }
    };
    document.body.appendChild(ov);
  }
  var recI = 0, recSent = {}, recUid = null;
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function loadLd() {
    if (window.hxTick === false || ldPending || Date.now() - ldAt < (LD ? 60000 : 2500)) return;
    ldAt = Date.now(); ldPending = true;
    fetch('/api/leaders').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) { LD = j; draw(); } }).catch(function () {}).finally(function () { ldPending = false; });
  }
  // lenta: [kalit, emoji, rang, yozuv]
  var LDK = [['elo', '⚡', '#93c5fd,#2563eb', 'Reyting yetakchisi'], ['wins', '🏆', '#fde68a,#f59e0b', 'Eng ko‘p g‘alaba'], ['games', '🎮', '#d8b4fe,#8b5cf6', 'Eng ko‘p o‘yin'],
    ['best', '🔥', '#fdba74,#ea580c', 'Eng uzun seriya'], ['diamonds', '🪙', '#fef08a,#ca8a04', 'Boyvachcha'], ['tw', '👑', '#fbcfe8,#db2777', 'Turnir g‘olibi']];
  function load(force) {
    var auth = idata();
    if (!auth || dPending || (!force && Date.now() - dAt < (D ? 60000 : 2500))) return;
    dAt = Date.now(); dPending = true;
    (window.spLoadHome ? window.spLoadHome(auth) : fetch('/api/home', { headers: { 'x-init-data': auth } }).then(function (r) { return r.ok ? r.json() : null; })).then(function (j) { if (j && auth === idata()) { D = j; fxSet(j.fx); tickSet(j.tick); draw(); } }).catch(function () {}).finally(function () { dPending = false; });
  }
  function nav(rx) { var b = [].slice.call(document.querySelectorAll('#nvBar button')).find(function (x) { return rx.test(x.textContent || ''); }); if (b) b.click(); }
  function openDaily() {
    if (window.SP_GUEST && window.spOpenLogin) { window.spOpenLogin(); return; }
    if (!window.spPuzzles) { nav(/Masalalar|Задачи|Puzzles/); return; }
    window.spPuzzles();
    var n = 0, t = setInterval(function () { var d = document.querySelector('[data-pzh="daily"]'); if (d) { clearInterval(t); d.click(); } else if (++n > 30) clearInterval(t); }, 200);
  }
  function el(id, html) {
    var e = $(id); if (!e) { e = document.createElement('div'); e.id = id; }
    if (e.__h !== html) { e.innerHTML = html; e.__h = html; }
    return e;
  }
  window.pcBadge = function () { supUnread(); };
  // 💬 chat yopiq turganda yangi xabar kelsa — ko'k belgidagi raqam darhol bittaga oshadi (o'zingiz yozgan xabar sanalmaydi)
  window.pcNew = function (m) {
    try {
      var t = window.Telegram && window.Telegram.WebApp, me = t && t.initDataUnsafe && t.initDataUnsafe.user;
      var b = $('hxMsg');
      if ((me && m.u && String(me.id) === String(m.u)) || localStorage.getItem('pcQuiet') === '1' || document.getElementById('spPcOv')) return;
      var i = b && b.querySelector('i'); if (!i) return;
      var n = (parseInt(i.textContent, 10) || 0) + 1; i.textContent = n > 9 ? '9+' : String(n);
    } catch (e) {}
  };
  function supUnread() {
    try {
      var t = window.Telegram && window.Telegram.WebApp; if (!t || !t.initData || document.hidden) return;
      var get = function (u, o) { return fetch(u, o).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); };
      var seenPc = 0, quiet = false; try { seenPc = Number(localStorage.getItem('pcSeen')) || 0; quiet = localStorage.getItem('pcQuiet') === '1'; } catch (e) {}
      Promise.all([get('/api/sup/unread', { headers: { 'x-init-data': t.initData } }), get('/api/pchat/last?since=' + seenPc, { headers: { 'x-init-data': t.initData } })]).then(function (a) {
        var b = $('hxMsg'), i = b && b.querySelector('i'); if (!i || document.getElementById('spPcOv')) return;
        window.pcSupN = (a[0] && a[0].n) || 0; window.pcSupAdm = a[0] && a[0].adm != null ? a[0].adm : null;   // adm — faqat adminga keladi
        var L = a[1] || {}, on = b.querySelector('.on');
        if (on && L.on != null) on.textContent = L.on + ' onlayn';
        var n = window.pcSupN + ((!quiet && L.n) || 0), v = n ? String(n > 9 ? '9+' : n) : ''; if (i.textContent !== v) i.textContent = v;
      });
    } catch (e) {}
  }
  function mk(id, tag) { var e = $(id); if (!e) { e = document.createElement(tag || 'div'); e.id = id; } return e; }
  function pickHomeMaster(sn){
    if(!sn)return [];
    var list=(sn.simuls||[]).filter(x=>x.master&&!x.test&&['reg','running'].includes(x.status));
    var rank=x=>x.status==='running'?0:1;
    list.sort((a,b)=>rank(a)-rank(b)||(a.startAt||Infinity)-(b.startAt||Infinity));
    if(list.length)return list;
    // Private preview for admins only; server sends these only to authorized admins.
    if(sn.me&&sn.me.adm){
      var own=(sn.simuls||[]).filter(x=>x.master&&x.test&&x.status==='running'&&String(x.hostUid)===String(sn.me.uid));
      if(own.length)return own;
    }
    return [];
  }
  function masterTime(ms,now){
    if(ms.status==='running')return {label:'',value:'🔴 JONLI',countdown:false};
    var at=Number(ms.startAt);
    if(!Number.isFinite(at)||at<=0)return {label:'',value:'Ro‘yxat ochiq',countdown:false};
    var left=Math.ceil((at-now)/1000);
    if(left<=0)return {label:'',value:'Boshlanishi kutilmoqda',countdown:false};
    var day=Math.floor(left/86400),hour=Math.floor(left%86400/3600),minute=Math.floor(left%3600/60),second=left%60;
    var pad=n=>String(n).padStart(2,'0');
    return {label:'Boshlanishiga',value:(day?day+' kun ':'')+pad(hour)+':'+pad(minute)+':'+pad(second),countdown:true,urgent:left<=60};
  }
  function tickHomeMaster(root,now){
    if(root)root.querySelectorAll('.hmCard').forEach(card=>tickMasterCard(card,now));
  }
  function tickMasterCard(mc,now){
    if(!mc||!mc.__masterClock)return;
    var el=mc.querySelector('.hmStatus');if(!el)return;
    var t=masterTime(mc.__masterClock,now),label=el.querySelector('.hmTimeLabel'),value=el.querySelector('.hmTimeValue');
    if(!label||!value)return;
    if(label.textContent!==t.label)label.textContent=t.label;
    if(value.textContent!==t.value)value.textContent=t.value;
    el.classList.toggle('countdown',t.countdown);el.classList.toggle('urgent',!!t.urgent);
  }
  function renderHomeMaster(hero,sn){
    var list=pickHomeMaster(sn),root=$('hxMaster');
    if(!list.length){if(root)root.remove();return;}
    if(!root){root=mk('hxMaster');var strip=document.createElement('div');strip.className='hmStrip';root.appendChild(strip);}
    var strip=root.querySelector('.hmStrip'),old=new Map(Array.from(strip.children).map(card=>[String(card.__sid),card]));
    strip.classList.toggle('multi',list.length>1);
    list.forEach(function(ms,i){
      var key=String(ms.id),card=old.get(key);
      if(!card){card=document.createElement('div');card.className='hmCard';card.onclick=function(e){if(e.target.closest('.hmShare')){if(window.lbMasterShare)window.lbMasterShare(card.__sid);return;}if(e.target.closest('.hmWatch')){if(window.lbMasterOpen)window.lbMasterOpen(card.__sid,false,true);else if(window.lbNav)window.lbNav.open('s');return;}if(!e.target.closest('.hmCTA'))return;if(window.lbMasterOpen)window.lbMasterOpen(card.__sid,card.__join,card.__watchPrimary);else if(window.lbNav)window.lbNav.open('s');};}
      old.delete(key);
      renderMasterCard(card,ms,sn);
      if(strip.children[i]!==card)strip.insertBefore(card,strip.children[i]||null);
    });
    old.forEach(card=>card.remove());
    if(root.parentNode!==hero)hero.appendChild(root);
    var duo=$('nvDuo');if(duo&&duo.parentNode===hero&&duo.nextSibling!==root)hero.insertBefore(root,duo.nextSibling);
  }
  function renderMasterCard(mc,ms,sn){
    var uid=sn.me&&sn.me.uid,js=window.lbMasterJoinState?window.lbMasterJoinState(ms,uid):'closed';
    var cta=window.lbMasterAction?window.lbMasterAction(ms,uid):'Batafsil';
    if(ms.test)cta='🧪 Sinovni boshqarish';
    var count=(ms.players||[]).length,max=Math.max(1,Number(ms.max)||1),pct=Math.min(100,Math.max(0,Math.round(count/max*100)));
    var date=ms.startAt?new Date(ms.startAt+18000000):null;
    var when=date&&!isNaN(date)?String(date.getUTCDate()).padStart(2,'0')+'.'+String(date.getUTCMonth()+1).padStart(2,'0')+' · '+date.toISOString().slice(11,16)+' · ':'';
    var art=typeof ms.coverUrl==='string'&&/^\/api\/master-cover\?id=m[0-9a-f]{16}(?:&v=\d+)?$/.test(ms.coverUrl)?'<img class="hmArt" src="'+esc(ms.coverUrl)+'" alt="Master-klass">':'<span class="hmArt" aria-hidden="true">♛</span>';
    var prize=ms.test?'Haqiqiy mukofot yo‘q':(ms.winReward||ms.drawReward)?'🏆 '+(Number(ms.winReward)||0)+' · 🤝 '+(Number(ms.drawReward)||0)+' 🪙':'';
    var meta=when+'⏱ Ishtirokchi '+(ms.tc||'')+(ms.hostTc?' · Mezbon '+ms.hostTc:'');
    var active=js==='join'||ms.status==='running'||js==='host'||ms.test;
    var style=active?'':js==='pending'?' pending':' secondary';
    var watchPrimary=ms.status==='running'&&!ms.test&&(!window.lbMasterRole||window.lbMasterRole(ms,uid)==='viewer');
    var watch='<button class="hmWatch" type="button" aria-label="Kuzatish" title="Kuzatish"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>Kuzatish</button>';
    var share='<button class="hmShare" type="button" aria-label="Ulashish" title="Ulashish"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/></svg></button>';
    var mh='<div class="hmTop">'+art+'<div class="hmTxt"><span class="hmK">'+(ms.test?'🧪 YOPIQ SINOV':'♛ MASTER-KLASS')+'</span><b class="hmName" title="'+esc(ms.name||'Master-klass')+'">'+esc(ms.name||'Master-klass')+'</b><span class="hmMeta">'+esc(meta)+'</span></div><div class="hmRow"><span class="hmPeople" aria-label="Ishtirokchilar: '+count+'/'+max+'">👥 <b>'+count+'/'+max+'</b></span><span class="hmStatus'+(ms.status==='running'?' live':'')+'"><span class="hmTimeLabel"></span><b class="hmTimeValue"></b></span>'+(prize?'<span class="hmPr">'+prize+'</span>':'')+'</div></div><div class="hmBar" role="progressbar" aria-label="Ishtirokchilar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'"><i style="width:'+pct+'%"></i></div><div class="hmActions"><button type="button" class="hmCTA'+style+'">'+esc(cta)+'</button>'+(ms.test||watchPrimary?'':watch)+(ms.test?'':share)+'</div>';
    mc.__sid=ms.id;mc.__join=js==='join'&&!ms.test;mc.__watchPrimary=watchPrimary;mc.__masterClock={status:ms.status,startAt:ms.startAt};
    if(mc.__h!==mh){mc.innerHTML=mh;mc.__h=mh;var image=mc.querySelector("img.hmArt");if(image){var fallback=function(){if(!image.parentNode)return;var el=document.createElement("span");el.className="hmArt";el.textContent="♛";image.replaceWith(el);};image.onerror=fallback;if(image.complete&&!image.naturalWidth)fallback();}}
    tickMasterCard(mc,Date.now());
  }
  // 🌐 online o‘yinchilar ro‘yxati bosh ekranning pastida turardi — setka ichiga, kartalar ostiga olamiz
  function moveOnline() {
    try {
      var hz = document.querySelector('#lbPanel .hz'), pl = $('lbPl');
      if (!hz || !pl || pl.parentElement === hz) return;
      if (document.body.classList.contains('smPage') || $('rcFrameOv')) return;
      hz.appendChild(pl);
    } catch (e) {}
  }
  function draw() {
    var hero = $('hzHero'); if (!hero || document.body.classList.contains('smPage') || document.hidden || $('rcFrameOv') || $('mxOv') || !hero.offsetParent) return;
    moveOnline();
    if (window.spMountHomeProfile) window.spMountHomeProfile();
    if (window.spMountHomeRows) window.spMountHomeRows();
    if (window.spGroupHomeRows) window.spGroupHomeRows();
    if (window.spMiniHomeRow) window.spMiniHomeRow();
    // 🏅 reyting lentasi
    var items = LD && window.hxTick !== false ? LDK.filter(function (k) { return LD[k[0]] && LD[k[0]].v > 0; }) : [];
    window.__hxLd = items.map(function (k) { return [k[1], k[3], LD[k[0]].name, num(LD[k[0]].v)]; });   // homepro.js: «Yetakchilar» qatori
    var tk = $('hxTick');
    var gs = $('hxGst');
    if (window.SP_GUEST && window.spOpenLogin) {   // mehmonga: lenta o'rnida «Kirish» qatori
      if (tk) tk.remove();
      if (!gs) {
        gs = mk('hxGst');
        gs.innerHTML = '<div><b>Siz mehmonsiz</b><small>Natijalar saqlansin, hisob oching</small></div><button type="button" data-noi18n="1"></button>';
        gs.lastChild.textContent = window.spLoginWord ? window.spLoginWord() : 'Kirish';
        gs.lastChild.onclick = function () { window.spOpenLogin(); };
      }
      if (gs.parentNode !== hero) hero.insertBefore(gs, hero.firstChild);
      hero.classList.add('hxTk');
    } else if (gs) gs.remove();
    if (window.SP_GUEST && window.spOpenLogin) { /* yuqorida chizildi */ }
    else if (items.length) {
      if (!tk) { tk = mk('hxTick'); tk.setAttribute('role', 'button'); tk.onclick = function () { nav(/Reyting|Рейтинг|Rating/); }; }
      var one = items.map(function (k) { var c = k[2].split(','), x = LD[k[0]]; return '<span class="it"><span class="e" style="background:linear-gradient(145deg,' + c[0] + ',' + c[1] + ')">' + k[1] + '</span><small>' + k[3] + '</small><b>' + esc(x.name) + '</b><i>' + num(x.v) + '</i></span><span class="sep">◆</span>'; }).join('');
      var th = '<div class="tr" style="animation-duration:' + Math.max(18, items.length * 7) + 's!important">' + one + one + '</div>';
      if (tk.__h !== th) { tk.innerHTML = th; tk.__h = th; }
      if (tk.parentNode !== hero) hero.insertBefore(tk, hero.firstChild);
      hero.classList.add('hxTk');
    } else if (!LD && !window.SP_GUEST && window.hxTick !== false) { if (!tk) tk = mk('hxTick'); if (tk.__h !== 'pending') { tk.textContent = 'Reytinglar yuklanmoqda…'; tk.__h = 'pending'; } if (tk.parentNode !== hero) hero.insertBefore(tk, hero.firstChild); hero.classList.add('hxTk'); } else { if (tk) tk.remove(); hero.classList.remove('hxTk'); }
    // 🎯 jonli stollar — o‘z o‘ramimizda (#hxLvW), uchta tugmadan keyin
    var lw = mk('hxLvW');
    if (lw.parentNode !== hero) hero.appendChild(lw);
    var lv = $('hzLive'); if (lv && lv.parentNode !== lw) lw.appendChild(lv);
    // 🔗 Do‘st bilan o‘ynash — profil kartasining o‘ng tomonida
    var fb = $('hxFrB');
    if (!fb) {
      fb = mk('hxFrB'); fb.setAttribute('role', 'button');
      fb.innerHTML = em('🔗', 'hxEc') + '<b>Do‘st bilan o‘ynash</b><small>Havola yuboring</small>';
      fb.onclick = function () { if (window.lbPlay) window.lbPlay.friend(window.__nvTc || '3+2'); };
    }
    var side = mk('hxSide');
    if (side.parentNode !== hero) hero.appendChild(side);
    if (fb.parentNode !== side) side.insertBefore(fb, side.firstChild);
    // o‘rin va seriya belgilari profil kartasi ichida; karta balandligi belgilarga qarab
    var cw = mk('hxChips');
    if (cw.parentNode !== hero) hero.appendChild(cw);
    var lg = $('lgCard'), dq = $('dqCard');
    if (lg && lg.parentNode !== cw) cw.insertBefore(lg, cw.firstChild);
    if (dq && dq.parentNode !== cw) cw.appendChild(dq);
    // Reserve chip space in CSS; never resize profile during data refresh.
    // Mini o‘yinlar | Kunlik masala | Botlar
    var duo = $('nvDuo');
    if (duo) {
      var mem = $('nvMemRow'), bt = $('nvBotRow');
      var pt = $('hxPzT');
      if (!pt) { pt = mk('hxPzT'); pt.setAttribute('role', 'button'); pt.onclick = openDaily; }
      var day = D ? D.day || 0 : 0, pzs = D ? D.pzs || 0 : 0, pl0 = lvOf(D ? D.solved || 0 : 0);
      var ph = '<span class="hxIc">🧩<span class="hxLv">' + pl0.lv + '</span></span><div><b>Kunlik masala</b><small>' + (day ? 'Bugun ' + day + ' ta' : 'Bugungi masala') + (pzs > 1 ? ' · 🔥' + pzs : '') + '</small>' +
        '<div class="hxBar"><i style="width:' + pl0.pct + '%"></i></div></div>';
      pt.__d = { ok: !!D, lv: pl0.lv, pct: pl0.pct, day: day, pzs: pzs };
      if (pt.__h !== ph) { pt.innerHTML = ph; pt.__h = ph; }
      if (pt.parentNode !== duo) duo.insertBefore(pt, bt && bt.parentNode === duo ? bt : null);
      if (mem && mem.dataset.mini && !mem.__hx) {
        mem.__hx = 1;
        var s0 = mem.querySelector('span'); if (s0) { s0.removeAttribute('style'); s0.className = 'hxIc'; s0.textContent = '🎮'; }
        var d0 = mem.querySelector('div'), b0 = d0 && d0.querySelector('b');
        if (b0 && !d0.querySelector('.hxSub')) { var sm = document.createElement('small'); sm.className = 'hxSub'; sm.textContent = 'Tez o‘yinlar'; d0.insertBefore(sm, b0.nextSibling); }
      }
      if (bt && !bt.__hx) {
        bt.__hx = 1;
        var ib = document.createElement('span'); ib.className = 'hxIc'; ib.textContent = '🤖'; bt.insertBefore(ib, bt.firstChild);
        var b1 = bt.querySelector('div b'); if (b1) b1.textContent = 'Botlar';
      }
      if (bt) hxBotFace(bt);
    }
    // 🏆 «Haftaning eng chiroyli o'yini» bosh ekrandan olib tashlandi — u Menyuda qoladi.
    try { var _wg = document.getElementById('wgHome'); if (_wg) _wg.remove(); } catch (e) {}
    renderHomeMaster(hero,snap());
    // 🔔 bildirishnomalar tugmasi
    var bell = $('hxBell');
    if (!bell) { bell = mk('hxBell'); bell.setAttribute('role', 'button'); bell.innerHTML = '🔔<i></i>'; bell.onclick = ntfOpen; }
    if (bell.parentNode !== hero) hero.appendChild(bell);
    // 💬 adminga yozish: «Taklif va shikoyatlar» yozishmasini ochadi, o'qilmagan javoblar soni qizil raqamda
    var msgB = $('hxMsg');
    if (!msgB && !window.SP_GUEST) {
      msgB = mk('hxMsg', 'button'); msgB.type = 'button'; msgB.setAttribute('aria-label', 'Umumiy chat');
      msgB.innerHTML = '<span class="t"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z"/></svg>Chat</span><span class="on"></span><i></i>';
      msgB.onclick = function () {
        var bi2 = msgB.querySelector('i'); if (bi2) bi2.textContent = '';
        if (window.spPChat) return window.spPChat();
        var sc = document.createElement('script'); sc.src = '/pchatui.js?v=' + (window.__spD || '1'); sc.onload = function () { window.spPChat(); }; document.head.appendChild(sc);
      };
      supUnread(); setInterval(supUnread, 60000);
      // 💬 havola orqali kirish: startapp=pchat — chat, startapp=pc_<id> — chatning o'sha xabari
      try {
        var sp0 = (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || new URLSearchParams(location.search).get('tgWebAppStartParam') || '', pm = /^pc_(\d{1,20})$/.exec(sp0);
        if (sp0 === 'igr' && !window.__igDeep) { window.__igDeep = 1; setTimeout(function () { if (window.spIgOpen) window.spIgOpen(); }, 1200); }
        if ((sp0 === 'pchat' || pm) && !window.__pcDeep) {
          window.__pcDeep = 1; var at0 = pm ? pm[1] : 0;
          setTimeout(function () { if (window.spPChat) return window.spPChat({ at: at0 }); var sc = document.createElement('script'); sc.src = '/pchatui.js?v=' + (window.__spD || '1'); sc.onload = function () { window.spPChat({ at: at0 }); }; document.head.appendChild(sc); }, 600);
        }
      } catch (e) {}
    }
    if (msgB && msgB.parentNode !== side) side.appendChild(msgB);
    var nn = ntfList().length, bi = bell.querySelector('i'), bt0 = nn ? String(nn > 9 ? '9+' : nn) : '';
    if (bi && bi.textContent !== bt0) bi.textContent = bt0;
    var sn = snap();
    // 🎯 tavsiya etilgan raqib: onlayn, band emas, reytingi eng yaqin odam
    var rec = $('hxRec');
    var my = (D && D.elo) || (sn && sn.me && sn.me.elo) || 1500, meU = sn && sn.me && sn.me.uid;
    var RL = sn && !window.SP_GUEST ? sn.players.filter(function (p) { return p.elo !== null && String(p.uid) !== String(meU) && !p.bot && !/^bot/.test(String(p.uid)) && !p.busy && !p.offline; })
      .sort(function (a, b) { return Math.abs((a.elo || 1500) - my) - Math.abs((b.elo || 1500) - my); }) : [];
    if (RL.length) {
      var rp = RL.find(function(p){return String(p.uid) === recUid;}) || RL[recI % RL.length]; recUid = String(rp.uid); var dl = (rp.elo || 1500) - my, sent = recSent[rp.uid] && Date.now() - recSent[rp.uid] < 30000;
      var tg0 = Math.abs(dl) <= 60 ? '<span class="tg eq">SIZGA TENG</span>' : dl > 0 ? '<span class="tg up">KUCHLIROQ RAQIB</span>' : '<span class="tg dn">MASHQ UCHUN</span>';
      var rh = '<div class="hxH">Tavsiya etilgan raqib' + (RL.length > 1 ? ' <a data-r="next">Boshqasi ↻</a>' : '') + '</div><div class="cd">' + avh(rp.uid, rp.name, rp.hasAv, true) +
        '<div class="tx"><b>' + esc(rp.name || '?') + '</b><small>ELO ' + (rp.elo || 1500) + ' · onlayn</small>' + tg0 + '</div>' +
        '<button class="go" data-r="go" data-u="' + esc(rp.uid) + '"' + (sent ? ' disabled>Yuborildi ✓' : '>O‘ynash') + '</button></div>';
      rec = el('hxRec', rh); rec.__rl = RL;
      if (!rec.__oc) {
        rec.__oc = 1;
        rec.onclick = function (e) {
          var t = e.target; while (t && t !== rec && !(t.getAttribute && t.getAttribute('data-r'))) t = t.parentNode;
          var a = t && t !== rec && t.getAttribute('data-r');
          if (a === 'next') { var list = rec.__rl || []; if (!list.length) return; var idx = list.findIndex(function(p){return String(p.uid) === recUid;}); recI = (idx + 1) % list.length; recUid = null; draw(); }
          else if (a === 'go' && !t.disabled) { var u = t.getAttribute('data-u'); if (window.lbChallengeUid) window.lbChallengeUid(u); recSent[u] = Date.now(); draw(); }
        };
      }
      if (rec.parentNode !== hero) hero.appendChild(rec);
    } else { rec = el('hxRec', '<div class="hxH">Tavsiya etilgan raqib</div><div class="cd"><div class="tx"><b>Raqib kutilmoqda</b><small>Bo‘sh onlayn raqib paydo bo‘lishi bilan yangilanadi</small></div><button class="go" disabled>O‘ynash</button></div>'); rec.__rl = []; if (rec.parentNode !== hero) hero.appendChild(rec); }
    // 👥 do‘stlar qatori
    if (sn) {
      var FL = sn.friends.slice().sort(function (a, b) { return (b.online ? 1 : 0) - (a.online ? 1 : 0) || (b.ls || 0) - (a.ls || 0); }).slice(0, 15);
      var fh = '<div class="hxH"><span>Do‘stlar</span>' + (FL.length ? ' <i class="n">' + sn.friends.length + '</i> <a data-f="all">Hammasi</a>' : '') + '</div><div class="rw"><div class="f add" data-f="add"><span class="hxAvW"><span class="hxAv">+</span></span><span>Qo‘shish</span></div>' +
        (FL.length ? FL.map(function (f) { return '<div class="f" data-f="u" data-u="' + esc(f.uid) + '">' + avh(f.uid, f.name, f.hasAv, f.online) + '<span>' + esc(String(f.name || '?').split(' ')[0]) + '</span>' + (f.elo ? '<small>' + esc(f.elo) + '</small>' : '') + '</div>'; }).join('')
          : '<div class="nf">Do‘stlaringizni taklif qiling — birga o‘ynash qiziqroq</div>') + '</div>';
      if (window.SP_ESKI) fh = fh.replace('<span>Do‘stlar</span>', 'Do‘stlar').replace(/ <i class="n">\d+<\/i>/, '').replace(/<small>[^<]*<\/small>/g, '');   // eski bosh sahifa
      var frs = el('hxFrs', fh);
      if (!frs.__oc) {
        frs.__oc = 1;
        frs.onclick = function (e) {
          var t = e.target; while (t && t !== frs && !(t.getAttribute && t.getAttribute('data-f'))) t = t.parentNode;
          var a = t && t !== frs && t.getAttribute('data-f');
          if (a === 'add') { if (window.refGo) window.refGo(); else { var kk = $('nvKK'); if (kk) kk.click(); } }
          else if (a === 'all') { var pl2 = $('lbPl'), ft = pl2 && pl2.querySelector('[data-t="f"]'); if (ft) { ft.click(); pl2.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }
          else if (a === 'u' && window.spUser) window.spUser(t.getAttribute('data-u'));
        };
      }
      if (frs.parentNode !== hero) hero.appendChild(frs);
    }
    // 📊 reytinglar
    var RT = (D && D.rt) || {}, cell = function (k, e, lb) { var x = RT[k]; return '<div data-x="rk"><span class="lab">' + em(e, 'hxRc') + '<span>' + lb + '</span></span><b>' + (x && x.r != null ? esc(x.r) + (x.prov ? '<i>?</i>' : '') : '—') + '</b></div>'; };
    var rt = el('hxRt', '<div class="rt">' + cell('bullet', '🚀', 'Bullet') + cell('blits', '⚡', 'Blits') + cell('rapid', '⏱️', 'Rapid') + '</div>');
    if (rt.parentNode !== cw) {
      cw.appendChild(rt);
      rt.onclick = function (e) {
        var t = e.target; while (t && t !== rt && !(t.getAttribute && t.getAttribute('data-x'))) t = t.parentNode;
        if (t && t !== rt) nav(/Reyting|Рейтинг|Rating/);
      };
    }
    if (window.spHomePro) window.spHomePro();   // yangi ko‘rinish: homepro.js
    // online ro‘yxat ostida: faqat «hamma o‘yinda» xabari (o‘yinlarim — Menyu → Arxiv)
    var gm = $('hxGm'); if (gm) gm.remove();
    if ($('pfCard') && $('hxFrB') && $('hxPzT') && $('nvDuo') && $('hxRec') && $('hxRt')) { window.__spHomeLayoutReady = true; if (window.spNativeReady) window.spNativeReady(); }
    var pl = $('lbPl'); if (!pl || !pl.parentNode) return;
    var bot = mk('hxBot');
    if (bot.previousSibling !== pl) pl.parentNode.insertBefore(bot, pl.nextSibling);
    bot.style.display = pl.offsetParent ? '' : 'none';
    var vis = [].slice.call(pl.querySelectorAll('.lbp')).filter(function (x) { return x.offsetParent; }).length;
    var onTab = pl.querySelector('.lbtb.on'), fr = onTab && onTab.getAttribute('data-t') === 'f';
    var h = vis <= 1 && !fr ? '<div id="hxEmp">😴 Hozir hamma o‘yinda<small>Bir daqiqada bo‘shaydi</small></div>' : '';
    if (bot.__h !== h) { bot.innerHTML = h; bot.__h = h; }
  }
  window.spDrawHome = function(){try{load();loadLd();draw();}catch(e){}};
  setInterval(function () { var hero = $('hzHero'); if (document.hidden || $('rcFrameOv') || $('mxOv') || !hero || !hero.offsetParent) return; load(); loadLd(); try { draw(); } catch (e) {} }, 1000);
  setTimeout(function(){if(!document.hidden && !$('rcFrameOv') && !$('mxOv')){if(window.spBuildHome)window.spBuildHome();window.spDrawHome();}},0);
  // o‘yindan qaytganda yangilaymiz
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { tickHomeMaster($('hxMaster'),Date.now());load(true); } });
  setInterval(function(){var mc=$('hxMaster');if(!document.hidden&&mc&&mc.offsetParent&&!document.body.classList.contains('smPage'))tickHomeMaster(mc,Date.now());},1000);
  window.hxRefresh = function () { load(true); };
})();

;(function () {
  if (document.getElementById('hzLvLook')) return;
  var P = 'html body #lbPanel #hzLive ';
  var W = 'radial-gradient(circle at 50% 50%,transparent 0 33%,rgba(0,0,0,.2) 34% 39%,transparent 41%),radial-gradient(circle at 36% 30%,#fff 0%,#f2f2f2 42%,#c9c9c9 100%)';
  var B = 'radial-gradient(circle at 50% 50%,transparent 0 33%,rgba(255,255,255,.16) 34% 39%,transparent 41%),radial-gradient(circle at 36% 30%,#606060 0%,#272727 46%,#080808 100%)';
  var WK = 'radial-gradient(circle at 50% 50%,#f0a81c 0 17%,rgba(0,0,0,.25) 18% 21%,transparent 23%),' + W;
  var BK = 'radial-gradient(circle at 50% 50%,#f5b82e 0 17%,rgba(0,0,0,.4) 18% 21%,transparent 23%),' + B;
  var SH = '0 2px 3px rgba(0,0,0,.55),inset 0 1px 1px rgba(255,255,255,.55),inset 0 -2px 3px rgba(0,0,0,.2)!important';
  var SK = '0 0 0 1.5px #f5b82e,0 0 7px rgba(245,184,46,.7),0 2px 3px rgba(0,0,0,.5)!important';
  var css = [
    P + '.hzLvC{background:linear-gradient(160deg,rgba(255,255,255,.11),rgba(255,255,255,.04))!important;box-shadow:0 6px 18px rgba(0,0,0,.35),inset 0 0 0 1px rgba(255,255,255,.1)!important}',
    P + '.hzLvB{border-radius:6px!important;overflow:hidden;background:#5a3a1c!important;box-shadow:0 0 0 3px #5a3a1c,0 0 0 4px rgba(255,214,150,.35),0 8px 16px rgba(0,0,0,.5)!important}',
    P + '.hzLvB s{width:84%!important;height:84%!important}',
    P + '.hzLvB s.p1:not(.spImgPc){background:' + W + '!important;box-shadow:' + SH + '}',
    P + '.hzLvB s.p2:not(.spImgPc){background:' + B + '!important;box-shadow:' + SH + '}',
    P + '.hzLvB s.p3:not(.spImgPc){background:' + WK + '!important;box-shadow:' + SK + '}',
    P + '.hzLvB s.p4:not(.spImgPc){background:' + BK + '!important;box-shadow:' + SK + '}',
  ].join('');
  var s = document.createElement('style'); s.id = 'hzLvLook'; s.textContent = css;
  document.head.appendChild(s);
})();

;(function () {
  if (document.getElementById('hzLvImgCss')) return;
  var css = [
    '.hzLvB i.l{background:#EFD9B1!important}',
    '.hzLvB i.d{background:#B58863!important}',
    'html body #lbPanel #hzLive .hzLvB s.hzImgPc.hzImgPc.hzImgPc{background-color:transparent!important;background-size:contain!important;background-position:center!important;background-repeat:no-repeat!important;box-shadow:none!important;border:0!important;width:94%!important;height:94%!important}'
  ].join('');
  var s = document.createElement('style'); s.id = 'hzLvImgCss'; s.textContent = css;
  document.head.appendChild(s);
  var bad = {}, tested = {};
  function img(id, w, k) { return 'url("/api/shop/img?id=' + encodeURIComponent(id) + '&k=' + (w ? 'w' : 'b') + (k ? 'k' : '') + '")'; }
  function test(id) {
    if (tested[id]) return; tested[id] = 1;
    var im = new Image(); im.onerror = function () { bad[id] = true; run(); };
    im.src = '/api/shop/img?id=' + encodeURIComponent(id) + '&k=w';
  }
  function run() {
    var id = window.spEqId, list = document.querySelectorAll('.hzLvB s');
    if (id) test(id);
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (!id || bad[id]) { if (p.classList.contains('hzImgPc')) { p.style.removeProperty('background-image'); p.classList.remove('hzImgPc'); } continue; }
      var w = p.classList.contains('p1') || p.classList.contains('p3'), k = p.classList.contains('p3') || p.classList.contains('p4');
      var u = img(id, w, k);
      if (p.style.backgroundImage !== u) p.style.setProperty('background-image', u, 'important');
      p.classList.add('hzImgPc');
    }
  }
  setInterval(run, 700); run();
})();
