/* rcui.js — o'yin oynasining umumiy qismlari: pastki tugmalar, chat, kartalar uslubi, tez iboralar, doska va fon ranglari, natija oynasi.
   64 katakli (roomclient.js) va 100 katakli (intlview.js) oyna shu yerdan oladi — bir joyda o'zgartirilsa ikkalasida o'zgaradi.
   roomclient.js dan OLDIN yuklanadi (server.js). */
(function () {
  "use strict";
  if (window.SPRcUI) return;
  var _sv = function (p) { return '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; };
  var RC_ICO = {
    chat: _sv('<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/>'),
    flag: _sv('<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" fill="currentColor"/><path d="M4 22v-7"/>'),
    hand: _sv('<path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"/><path d="M3 4h8"/>'),
    menu: _sv('<path d="M4 6h16M4 12h16M4 18h16"/>'),
    flip: _sv('<path d="M21 12a9 9 0 0 1-15.5 6.2L3 15.5"/><path d="M3 21v-5.5h5.5"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8.5"/><path d="M21 3v5.5h-5.5"/>'),
    share: _sv('<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/>'),
    back: _sv('<path d="M15 18l-6-6 6-6"/>'),
    eye: _sv('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>')
  };
  var CSS =
        ".rcPc{display:flex!important;align-items:center;gap:10px;width:min(94vw,520px)!important;box-sizing:border-box;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.06);border-radius:14px;padding:8px 10px!important;margin:6px 0;box-shadow:0 4px 14px rgba(0,0,0,.35)}" +
        ".rcPc .av{width:44px;height:44px;border-radius:10px;flex:none;object-fit:cover;background:#5a4130;color:#fff;display:flex;align-items:center;justify-content:center;font:800 20px system-ui,sans-serif}" +
        ".rcPc .nm{flex:1 1 0;min-width:0;display:block!important;visibility:visible!important;opacity:1!important}.rcPc .nm b{display:block;font:700 16px system-ui,sans-serif;color:#f3ebe0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
        ".rcPc .nm small{display:block;font:500 13px system-ui,sans-serif;color:#b9ab98;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rcPc .nm small i{font-style:normal;font-weight:700}" +
        ".rcPc .ck{font:700 26px/1 ui-monospace,Menlo,Consolas,monospace;font-variant-numeric:tabular-nums;min-width:92px;text-align:center;padding:7px 10px;border-radius:10px;border:2px solid rgba(255,255,255,.16);flex:none;box-sizing:border-box}" +
        "#rcBar{position:fixed;left:0;right:0;bottom:0;z-index:9990;display:flex;justify-content:space-around;align-items:flex-start;padding:10px 6px calc(env(safe-area-inset-bottom,0px) + 8px);background:var(--rcBar,#221a2e);box-shadow:0 -6px 18px rgba(0,0,0,.3)}" +
        "#rcBar button{all:unset;flex:1;display:flex;flex-direction:column;align-items:center;gap:5px;cursor:pointer;color:#cfc8e0;font:600 13px system-ui,sans-serif;-webkit-tap-highlight-color:transparent;position:relative}" +
        "#rcBar button i{width:58px;height:58px;border-radius:16px;display:flex;align-items:center;justify-content:center;color:#fff}#rcBar button i svg{width:30px;height:30px;stroke-width:2.4}" +
        // Shashka Online uslubida: Chat ko'k-binafsha, Taslim va Durang to'q sariq, Menu binafsha
        "#rcBar [data-bb=chat] i{background:linear-gradient(135deg,#6f86f2,#7b52d6);box-shadow:0 6px 14px rgba(111,100,230,.45)}" +
        "#rcBar [data-bb=res] i,#rcBar [data-bb=draw] i{background:linear-gradient(180deg,#ffa726,#fb8c00);box-shadow:0 6px 14px rgba(251,140,0,.42)}" +
        "#rcBar [data-bb=menu] i{background:linear-gradient(135deg,#b23fd1,#8e24aa);box-shadow:0 6px 16px rgba(156,39,176,.55)}" +
        "#rcBerserk{position:fixed;transform:translateX(-50%);z-index:10005;border:1px solid #f6d270;border-radius:11px;padding:7px 10px;font:800 13px system-ui;color:#241800;background:linear-gradient(180deg,#ffdf8d,#e0a120);box-shadow:0 2px 6px #0006;white-space:nowrap}#rcBerserk:disabled{opacity:.6}#rcBar button.off{opacity:.38}#rcBar button[hidden],#rcBar .bd[hidden]{display:none}" +
        "#rcBar .bd{position:absolute;top:-5px;left:calc(50% + 16px);min-width:18px;height:18px;border-radius:9px;background:#e04a3a;color:#fff;font:700 11px/18px system-ui,sans-serif;text-align:center;padding:0 4px;box-sizing:border-box}" +
        "#rcResign,#rcDrawOffer,#rcDrawCnt,#rcChatBtn,#rcMenuBtn{display:none!important}" +
        // o'yin tugagach tugmalar paneli — pastki tugmalar o'rnida (yuqorida turib doska va kartani pastga surmaydi)
        "#rcEx.rcExB{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom,0px) + 8px);z-index:9994;margin:0!important;max-width:none!important;background:#221a2e!important;border-radius:16px!important;padding:10px!important;box-shadow:0 -6px 24px rgba(0,0,0,.35);display:flex!important;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center;box-sizing:border-box}" +
        "#rcEx.rcExB>div{width:100%;margin:0!important;color:#cfc8e0;font:600 13px system-ui,sans-serif;text-align:center}#rcEx.rcExB button{flex:1 1 0;min-width:0;margin:0!important;border:0;border-radius:12px!important;padding:12px 6px!important;font:700 15px system-ui,sans-serif!important;color:#fff;background:#3a3150;box-shadow:none!important}.rcExOn #rcBar{display:none}" +
        // 🏟 arena: o'yin tugagach pastki panel (pastki tugmalar o'rnida, doskani yopmaydi)
        "#spAE{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom,0px) + 8px);z-index:9995;background:#221a2e;color:#fff;border-radius:16px;padding:10px 12px;box-shadow:0 -6px 24px rgba(0,0,0,.35);font-family:system-ui,sans-serif}.spAEon #rcBar{display:none}" +
        "#spAE .r1{display:flex;align-items:baseline;gap:8px;margin-bottom:8px}#spAE .res{font:800 17px system-ui,sans-serif}#spAE .pt{font:800 16px system-ui,sans-serif;color:#9be36b}#spAE .mt{margin-left:auto;font:600 12px system-ui,sans-serif;color:#cfc8e0;white-space:nowrap}" +
        "#spAE .r2{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.06);border-radius:12px;padding:7px 10px}" +
        "#spAE .cd{width:44px;height:44px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;position:relative;background:conic-gradient(#81b64c var(--p,0%),rgba(255,255,255,.15) 0)}#spAE .cd:before{content:'';position:absolute;inset:5px;border-radius:50%;background:#2a2238}#spAE .cd b{position:relative;font:800 19px system-ui,sans-serif}" +
        "#spAE .cd.wait{background:conic-gradient(#81b64c 0 22%,rgba(255,255,255,.15) 0);animation:spAEr 1s linear infinite}@keyframes spAEr{to{transform:rotate(360deg)}}" +
        "#spAE .nx{flex:1;min-width:0}#spAE .nx small{display:block;font:500 12px system-ui,sans-serif;color:#cfc8e0}#spAE .nx b{display:block;font:800 15px system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
        "#spAE .r3{display:flex;gap:8px;margin-top:8px}#spAE .r3 button{flex:1;border:0;border-radius:11px;padding:10px 0;font:700 14px system-ui,sans-serif;color:#fff}#spAE [data-a=p]{background:#7b52d6}#spAE [data-a=p].on{background:#4a3a6a}#spAE [data-a=t]{background:#fb8c00}#spAE [data-a=z]{background:#81b64c}" +
        // 🤝 durang taklifi — pastki tugmalar ustida, doim ko'rinadi (Qabul / Rad etish yopilib qolmaydi)
        "#rcDraw{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 104px);z-index:20;width:min(94vw,520px);box-sizing:border-box;margin:0!important;border-radius:12px!important;box-shadow:0 6px 20px rgba(0,0,0,.4)}" +
        "#rcH2H{width:min(94vw,520px);box-sizing:border-box;margin:2px auto 4px;padding:7px 12px;border-radius:12px;background:rgba(0,0,0,.22);font:600 14px system-ui,sans-serif;color:#f3ebe0;display:flex;align-items:center;gap:8px;flex-wrap:wrap}" +
        "#rcH2H .t{opacity:.7;font-weight:500;white-space:nowrap}#rcH2H .s{flex:1;min-width:0;display:flex;align-items:center;justify-content:flex-end;gap:6px}" +
        "#rcH2H .s span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}#rcH2H .s span:first-child{flex:none;max-width:35%}#rcH2H .s b{white-space:nowrap;padding:2px 10px;border-radius:8px;background:rgba(255,255,255,.12);font-variant-numeric:tabular-nums}#rcH2H>div{width:100%}" +
        ".rcL #rcH2H{background:#fff;color:#2b2119;box-shadow:0 3px 10px rgba(80,50,20,.12)}.rcL #rcH2H .s b{background:#f3ede4}" +
        // och fonlar (krem, qor, marmar): oq kartalar, to'q yozuv
        ".rcL .rcPc{background:#fff;border-color:rgba(0,0,0,.08);box-shadow:0 3px 10px rgba(80,50,20,.15)}.rcL .rcPc .nm b{color:#2b2119}.rcL .rcPc .nm small{color:#8a7a68}" +
        ".rcL #rcInfo{color:#4a3a2a}.rcL #rcStatus{color:#9a6a12!important}" +
        "#rcChatBd{position:fixed;inset:0;z-index:10002;background:rgba(10,6,3,.45);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}" +
        "#rcChat{position:fixed;top:0;bottom:0;left:0;width:min(82vw,380px);z-index:10003;display:flex;flex-direction:column;gap:8px;box-sizing:border-box;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px calc(env(safe-area-inset-bottom,0px) + 10px);background:#262421;border-right:1px solid rgba(255,255,255,.1);box-shadow:10px 0 30px rgba(0,0,0,.5);color:#f3ebe0}" +
        "#rcChat .rcCH{display:flex;align-items:center;justify-content:space-between}#rcChat .rcCH b{display:flex;align-items:center;gap:8px;font:800 20px system-ui,sans-serif}#rcChat .rcCH b svg{width:24px;height:24px}" +
        "#rcChat #rcCX{all:unset;width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.1);display:flex;align-items:center;justify-content:center;font-size:17px;cursor:pointer;color:#fff}" +
        "#rcChat #rcMsgs{flex:1;min-height:0;overflow:auto;background:rgba(0,0,0,.28);border-radius:12px;padding:8px 10px;font-size:15px;line-height:1.45}" +
        "#rcChat #rcCIn{display:flex;gap:6px;align-items:center}" +
        "#rcChat #rcInput{flex:1;min-width:0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(0,0,0,.3);color:#fff;font-size:16px;outline:none}" +
        "#rcChat #rcSend{flex:none;padding:10px 14px;border-radius:10px;border:0;background:#81b64c;color:#fff;font-size:16px}" +
        "#rcQuick .rcQc{flex:none;border:0;border-radius:99px;padding:7px 12px;background:rgba(255,255,255,.08);color:#e2d9cc;font:700 14px system-ui,sans-serif;box-shadow:none}" +
        "#rcQuick .rcQc.on{background:#81b64c;color:#fff}" +
        "#rcQuick .rcQp{border:1px solid rgba(255,255,255,.12);border-radius:99px;padding:8px 12px;background:rgba(255,255,255,.1);color:#fff;font:600 14px system-ui,sans-serif;box-shadow:none}" +
        // 👁 tomoshabin: tepada «‹ Jonli tomosha» + tomoshabinlar rasmi, Dragon bilan kuzatish kartasi, doskada strelkalar
        "#spSH{width:min(94vw,520px);display:flex;align-items:center;gap:10px;margin:0 0 6px;box-sizing:border-box;position:relative}" +
        "#spSH .bk{all:unset;flex:none;width:36px;height:36px;border-radius:50%;background:rgba(0,0,0,.28);color:#f3ebe0;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.25)}#spSH .bk svg{width:22px;height:22px}" +
        "#spSH .tt{flex:1;min-width:0;display:flex;align-items:center;gap:8px;font:800 17px system-ui,sans-serif;color:#f3ebe0;white-space:nowrap;overflow:hidden}" +
        "#spSH .tt i{flex:none;width:9px;height:9px;border-radius:50%;background:#e53935;box-shadow:0 0 0 4px rgba(229,57,53,.2)}#spSH .tt i.off{display:none}" +
        "#spSH .sv{all:unset;flex:none;display:flex;align-items:center;gap:6px;padding:4px 10px 4px 4px;border-radius:99px;background:rgba(0,0,0,.28);cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.25)}" +
        "#spSH .avs{display:flex}#spSH .avs span{width:28px;height:28px;border-radius:50%;border:2px solid #fff;margin-left:-9px;background:#8d7b68 center/cover;display:flex;align-items:center;justify-content:center;color:#fff;font:700 12px system-ui,sans-serif;box-sizing:border-box;overflow:hidden}#spSH .avs span:first-child{margin-left:0}" +
        "#spSH .sv b{display:flex;align-items:center;gap:4px;font:700 14px system-ui,sans-serif;color:#e8dccb}#spSH .sv b svg{width:17px;height:17px}" +
        "#spSL{position:absolute;right:0;top:44px;z-index:30;width:230px;max-height:60vh;overflow:auto;background:#2a2622;color:#f3ebe0;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.45);padding:8px;box-sizing:border-box}" +
        "#spSL h4{margin:2px 6px 4px;font:700 12px system-ui,sans-serif;opacity:.65;text-transform:uppercase;letter-spacing:.04em}#spSL div{display:flex;align-items:center;gap:10px;padding:6px;font:600 14px system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#spSL div span{flex:none;width:30px;height:30px;border-radius:50%;background:#8d7b68 center/cover;display:flex;align-items:center;justify-content:center;color:#fff;font:700 13px system-ui,sans-serif}" +
        "#spDG{all:unset;width:min(94vw,520px);box-sizing:border-box;margin:0 0 2px;padding:6px 12px;border-radius:14px;background:rgba(0,0,0,.28);box-shadow:0 4px 14px rgba(0,0,0,.3);color:#f3ebe0;display:flex;align-items:center;gap:10px;min-height:46px;cursor:pointer;-webkit-tap-highlight-color:transparent}" +
        "#spDG .ic{flex:none;font-size:22px;line-height:1}#spDG .t{flex:1;min-width:0}#spDG .t b{display:block;font:800 15px system-ui,sans-serif}#spDG .t small{display:block;font:500 12.5px system-ui,sans-serif;color:#b9ab98;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
        "#spDG .sw{flex:none;width:46px;height:28px;border-radius:14px;background:rgba(255,255,255,.22);position:relative;transition:background .2s}#spDG .sw::after{content:'';position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:left .2s}" +
        "#spDG.on .sw{background:#81b64c}#spDG.on .sw::after{left:21px}#spDG.adm .sw{display:none}#spDG .an{display:none}#spDG.on .an,#spDG.adm .an{display:block;flex:none;padding:7px 10px;border-radius:12px;background:#81b64c;color:#fff;font:800 14px system-ui,sans-serif}#spDG.on:not(.adm) .sw{width:40px;height:24px}#spDG.on:not(.adm) .sw::after{width:18px;height:18px;left:19px}#spDG .a{display:block}#spDG .z{display:none}#spDG.on .a{display:none}#spDG.on .z{display:block}" +
        "#spDG .bar{display:flex;align-items:center;gap:8px}#spDG .bar b{flex:none;min-width:40px;font:800 16px system-ui,sans-serif;font-variant-numeric:tabular-nums}" +
        "#spDG .bar .bm{flex:none;font:800 14px system-ui,sans-serif;color:#5fc25a;white-space:nowrap}#spDG .bar .bm:empty{display:none}#spDG .bar .tr{flex:1;min-width:40px;height:10px;border-radius:5px;background:#3a3330;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}#spDG .bar .tr i{display:block;height:100%;width:50%;background:#fbf7f0;border-right:2px solid #c9a46a;transition:width .5s}" +
        "#spDG .mv{margin-top:4px;font:600 13px system-ui,sans-serif;color:#e2d6c6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#spDG .mv .ok{color:#6cc04a}#spDG .mv .bad{color:#ff8a50}#spDG .mv .dg{color:#5fc25a}#spDG .mv em{font-style:normal;opacity:.7;font-weight:500}" +
        "#spDA{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:7}" +
        ".rcL #spSH .bk,.rcL #spSH .sv{background:#fff;color:#2b2119;box-shadow:0 3px 10px rgba(80,50,20,.15)}.rcL #spSH .tt{color:#2b2119}.rcL #spSH .sv b{color:#5a4a3a}" +
        ".rcL #spSL{background:#fff;color:#2b2119;box-shadow:0 10px 30px rgba(60,40,20,.28)}" +
        ".rcL #spDG{background:#fff;color:#2b2119;box-shadow:0 3px 10px rgba(80,50,20,.15)}.rcL #spDG .t small{color:#8a7a68}.rcL #spDG .sw{background:#d9cfc2}.rcL #spDG.on .sw{background:#81b64c}" +
        ".rcL #spDG .bar .tr{box-shadow:inset 0 0 0 1px rgba(0,0,0,.15)}.rcL #spDG .mv{color:#4a3a2a}.rcL #spDG .mv .ok{color:#3f8f2a}.rcL #spDG .mv .bad{color:#d0582a}.rcL #spDG .mv .dg,.rcL #spDG .bar .bm{color:#2e8b3a}" +
        "#rcStatus:empty:not(.zalOn){display:none}" +
        // o'yinchi: durang sanog'i va tomoshabinlar bitta qatorda (#spPC), balandligi doim bir xil — taxta sakramaydi
        "#spPC #rcDrawInfo{visibility:visible;flex:0 1 auto;min-width:0;margin:0 auto 0 0!important;padding:4px 12px!important;font-size:13px!important;line-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#spPC[data-empty] #rcDrawInfo{margin:0 auto!important}#spPC[data-empty] .sv{display:none}#spPC .sv{flex:none;margin-left:8px}#spPC #rcDrawInfo:not([style*=\"display: none\"])~.sv{padding-left:10px}#spPC #rcDrawInfo:not([style*=\"display: none\"])~.sv .avs{display:none}" +
        ".rcSpec{padding-top:calc(env(safe-area-inset-top,0px) + 6px)!important}" +
        // balandlik yetmaydigan telefonlar (roomclient.js rcFit): hamma narsa ixcham, doska keng
        ".rcIx.rcIx{padding-top:calc(env(safe-area-inset-top,0px) + 6px)!important}.rcIx #rcStatus{margin:3px 0!important}.rcIx #spFM{padding-top:5px!important;padding-bottom:5px!important;margin-top:-3px}.rcIx #spPC{height:28px;margin:0 0 2px}.rcIx #spPC:not(.bor){display:none}.rcIx #spPC .avs span{width:22px;height:22px}" +
        ".rcIx .rcPc{padding:3px 8px!important;margin:3px 0!important;border-radius:11px}.rcIx .rcPc .av{width:38px;height:38px}.rcIx .rcPc .nm b{font-size:15px}.rcIx .rcPc .nm small{font-size:12px;margin-top:1px}.rcIx .rcPc .ck{font-size:22px;padding:5px 8px;min-width:82px}" +
        "#rcBar.rcIx{padding:6px 6px calc(env(safe-area-inset-bottom,0px) + 5px)!important}#rcBar.rcIx button{gap:3px;font-size:12px}#rcBar.rcIx button i{width:44px;height:44px;border-radius:13px}#rcBar.rcIx button i svg{width:25px;height:25px}";
  var CATS = [["🎮","Yurishlar",["👍 Ajoyib yurish!","⏩ Tezroq yur!","🐢 Shoshilma!","🎯 Aniq yurish!","🧠 Aqlli yurish!","🔥 Zo‘r yurish!","⚡ Tez va aniq!","👀 Yaxshilab o‘yla!","🤔 Variantlarni ko‘r!","💡 Mana bu yurishni qara!","🚀 Olg‘a!","Tavakkal qil!","🛡️ Himoyalan!","⚔️ Hujum qil!","🔄 Yana bir o‘yla!"]],["🧠","Strategiya",["🧠 Haqiqiy strateg!","♟️ Reja zo‘r!","🔮 Keyingi yurishni bilaman!","🧐 Qiziq strategiya!","💡 Zo‘r fikr!","🎯 Hammasi hisoblangan!","🕵️ Tuzog‘imga tushding!","🪤 Bu tuzoq!","🤯 Qanday yurish?!","📈 Ustunlik menda!","🧩 Kombinatsiyani top!","🧠 Miyani ishlat!","👑 Strategiya qiroli!","🥷 Ayyor yurish!","🔍 Bir xatoni kutyapman!"]],["🔥","Hujum",["🔥 Zo‘r kombinatsiya!","⚔️ Hujum boshlandi!","💥 Kuchli zarba!","🎯 Nishonga tegdi!","🪓 Bittasi ketdi!","💣 Portlovchi yurish!","🚀 Hujumga o‘t!","🐉 Shafqatsiz hujum!","⚡ Chaqmoqdek yurish!","🥊 Zarba ber!","🔗 Ketma-ket zarbalar!","💥 Bir yurishda ikki dona!","🧨 Kutilmagan hujum!","🦈 O‘ljani ko‘rdim!","🏹 Aniq zarba!"]],["👑","Dama",["👑 Dama bo‘ldi!","🎉 Dama oldim!","💎 Dama — mening boyligim!","🏆 Ustunlik menda!","📈 Vaziyat yaxshi!","😎 Endi qiziq bo‘ladi!","🔥 Dama bilan ehtiyot bo‘l!","👑 Dama qiroli!","🚀 Dama bilan hujum!","🛡️ Damani asra!","😏 Dama bilan nima qilasan?","💪 Kuchlar teng emas!","🌟 Dama vaqti!","🎯 Damani tutib ko‘r!","🦁 Maydon meniki!"]],["😂","Hazil",["😂 Nima qilyapsan?","🤣 Bunaqasi ham bo‘ladimi?","😅 Voy, xato ketdi!","🙈 Ko‘rmadim deb hisobla!","🤦 O‘zim ham tushunmadim!","😜 Ataylab qildim!","🫣 Bu yurishni unutaylik!","🤡 Bugun omad kulmadi!","🥲 Yuragim og‘ridi!","😎 Hammasi reja bo‘yicha!","🤭 Seni sinab ko‘rdim!","🐒 Qiziq yurish ekan!","😆 Qaytadan o‘ynaymizmi?","🙃 Vaziyat chatoq!","🫡 Xo‘p, ustoz!"]],["😤","Chaqiriq",["😤 Qani, kuchingni ko‘rsat!","🔥 Meni yenga olasanmi?","😏 Ishonching komilmi?","🥶 Sovuqqon bo‘l!","👀 Seni kuzatyapman!","🐯 Hujumga tayyormisan?","🦁 Qani, boshladik!","🎯 Meni tutib ko‘r!","🧠 O‘ylashga vaqt bor!","😜 Qo‘rqib ketdingmi?","⚔️ Oxirigacha kurash!","🏆 G‘olib kim bo‘larkin?","💪 Qani, raqib!","🔥 Hali hammasi oldinda!","😎 Men tayyorman!"]],["🤝","Hurmat",["👏 Yaxshi o‘yin!","🤝 Omad, raqib!","🙌 Ajoyib!","💯 Zo‘r o‘ynayapsan!","🫡 Hurmat!","👏 Chiroyli yurish!","🧠 Ustalik bilan!","🌟 Barakalla!","🏅 Haqiqiy mahorat!","🤜🤛 Kuchli raqib!","❤️ O‘yin uchun rahmat!","🙏 Rahmat, do‘stim!","🎖️ Munosib raqib!","🤝 Yana o‘ynaymiz!","🏆 G‘alabang muborak!"]],["😬","Omadsizlik",["😅 Omadsizlik!","🤦 Qanday xato!","😭 Voy, donam ketdi!","💔 Bu og‘riqli bo‘ldi!","🥲 Buni kutmagandim!","😵 Vaziyat yomonlashdi!","🙈 Xatoni ko‘rmadim!","😓 Endi nima qilaman?","💀 Tamom bo‘ldim!","🫠 Vaziyat erib ketdi!","😩 Bitta dona qoldi!","🤯 Qanday qilib?!","🥶 Sovuq dush!","📉 Ustunlik qo‘ldan ketdi!","🫥 Jim bo‘lib qoldim..."]],["🏆","G‘alaba",["🏆 Yutding!","🎉 G‘alaba!","👑 Men chempionman!","🔥 Zo‘r g‘alaba!","🥇 Birinchi o‘rin!","😎 Men aytgandim!","💪 Kuchlilar g‘alaba qozonadi!","🏳️ Taslim bo‘laman!","😅 Bu safar seniki!","🤝 Durang?","🥲 Keyingi safar yutaman!","🔄 Qayta o‘ynaymiz!","🏆 G‘alaba shirin!","👏 Munosib g‘alaba!","🎮 Yana bir partiya!"]],["⏳","Vaqt",["⏩ Tezroq yur!","⏰ Vaqt ketyapti!","🐢 Juda sekin!","⚡ Tezroq!","⌛ Kutib turibman!","🕐 Vaqting oz qoldi!","🏃 Qani, yur!","😴 Uxlab qoldingmi?","🤔 Hali ham o‘ylayapsanmi?","🚦 Navbat senda!","🔔 Yurish vaqti!","🧘 Shoshilma, lekin yur!","⏳ Vaqt tugayapti!","👀 Kutamiz...","⚡ Tezkor o‘yin!"]],["🤔","Hayrat",["🤔 O‘ylayapsanmi?","😳 Rostdanmi?","😮 Voy-bo‘!","🤯 Aql bovar qilmaydi!","🧐 Qiziq yurish!","👀 Buni kutmagandim!","😲 Qanday kombinatsiya!","🤨 Ishonching komilmi?","😱 Bunaqa ham bo‘ladimi?!","🫢 Kutilmagan yurish!","🧩 Rejangni tushunmadim!","🤔 Nima maqsad?","😏 Nimadir rejalashtiryapsan!","🕵️ Bir sir bor...","💭 O‘ylab ko‘ray..."]],["💪","Ruhlantirish",["💪 Sen uddalaysan!","🔥 Olg‘a!","🚀 To‘xtama!","🦁 Kurashni davom ettir!","🌟 Hammasi oldinda!","🙌 Ishon o‘zingga!","💯 Zo‘r ketyapsan!","🏆 G‘alabaga intil!","⚡ Kuchingni ko‘rsat!","🎯 Maqsad sari!","💪 Taslim bo‘lma!","🔥 Oxirigacha!","🌈 Hali imkon bor!","🧠 Aql bilan yut!","🥇 Chempion bo‘l!"]],["😎","Maqtanish",["😎 Shashka ustasi!","👑 Men qirolman!","🔥 Menga teng keladigani yo‘q!","🏆 G‘alaba meniki!","💪 Kuchimni ko‘rdingmi?","😏 Hammasi nazoratda!","🧠 Ustalik shu!","🥷 Sokin, lekin xavfli!","🎯 Bir zarbada!","👑 Maydon hukmdori!","😎 Professional daraja!","💎 Mening uslubim!","🚀 Darajam boshqa!","🦾 Kuchli o‘yinchi!","🏅 Tajriba gapiradi!"]],["🔁","Takliflar",["🤝 Durang?","🔄 Qayta o‘ynaymizmi?","🎮 Yana bir partiya?","⏸️ Biroz tanaffus?","🤔 Durangga rozimisan?","🔥 Yana bir jang!","🏆 Revansh qilamizmi?","🙌 Tayyor bo‘lsang, boshlaymiz!","🤜🤛 Kelishdik!","🔁 Yana urinib ko‘r!","🎯 Rematch?","🫱🏻‍🫲🏼 Kelishuv?","🕹️ O‘yinni davom ettiramiz!","💪 Ikkinchi raund?","👋 Keyingi safargacha!"]],["⚔️","Shashka",["♟️ Shashka ustasi!","👑 Dama bo‘ldi!","💥 Urib ol!","🔗 Zanjirli zarba!","🪤 Tuzoq tayyor!","🎯 Donani saqla!","🛡️ Himoyani mustahkamla!","⚔️ Hujum vaqti!","🔄 Donalarni almashtiramizmi?","🧩 Kombinatsiyani ko‘r!","🏃 Dama tomon yur!","👀 Donangni ehtiyot qil!","💎 Damani yo‘qotma!","🔥 Oxirgi donagacha!","🏆 Shashka — aql o‘yini!"]]];
  // «Lidraughts» doskasi (qatorda 7-element 1): bitta yaxlit rasm /board_photo.jpg, kataklar shaffof (100 katakda — /fon/gul-100.webp)
  function gul(b, l, d) { return b + '{background:url(/board_photo.jpg) center/100% 100% no-repeat content-box!important}' + l + ',' + d + '{background:transparent!important}'; }
  var RCM_BOARDS = [
    ["Yog‘och", "#EFD9B1", "#B58863", 0], ["Ko‘k-kul", "#DEE3E6", "#8CA2AD", 0],
    ["Yashil", "#FFFFDD", "#86A666", 0], ["Kulrang", "#DDDDDD", "#A0A0A0", 0],
    ["Qizil", "#F1D5CC", "#B5685D", 1], ["Binafsha", "#E3DAEE", "#8B72B5", 1],
    ["Feruza", "#D5F0EC", "#4A9A93", 1], ["Tungi", "#9AA5B8", "#3E4A5E", 1],
    ["Oltin", "#F7E7B4", "linear-gradient(135deg,#C9A227,#8A6508)", 1, "#F7E7B4", "#A07A10"], ["Marmar", "linear-gradient(135deg,#FAFAFA,#E3E3E0 55%,#F5F5F3)", "linear-gradient(135deg,#4B5563,#1F2937)", 1, "#EEEEEC", "#374151"],
    ["Malaxit", "#D9F2E3", "linear-gradient(135deg,#0F766E,#064E3B)", 1, "#D9F2E3", "#0B5F55"], ["Neon", "#1E1B4B", "linear-gradient(135deg,#7C3AED,#DB2777)", 1, "#1E1B4B", "#A633B5"],
    // teksturali doskalar (public/fon/dNl.webp — och, dNd.webp — to'q katak); skin.js dagi ro'yxat bilan bir xil tartibda
    ["Yong‘oq och", "url(/fon/d0l.webp) center/cover", "url(/fon/d0d.webp) center/cover", 0, "#d5b278", "#7a4e2b"],
    ["Eman", "url(/fon/d1l.webp) center/cover", "url(/fon/d1d.webp) center/cover", 0, "#e5cfa1", "#b08251"],
    ["Yong‘oq", "url(/fon/d2l.webp) center/cover", "url(/fon/d2d.webp) center/cover", 0, "#ba9c76", "#603f2b"],
    ["Zarang", "url(/fon/d3l.webp) center/cover", "url(/fon/d3d.webp) center/cover", 0, "#f4cc9c", "#c46a37"],
    ["Qizil daraxt", "url(/fon/d4l.webp) center/cover", "url(/fon/d4d.webp) center/cover", 0, "#d7ab66", "#6c2f23"],
    ["Yashil", "url(/fon/d5l.webp) center/cover", "url(/fon/d5d.webp) center/cover", 0, "#ececd0", "#729551"],
    ["Oq marmar", "url(/fon/d6l.webp) center/cover", "url(/fon/d6d.webp) center/cover", 0, "#e8e2d5", "#89857c"],
    ["Ko‘k marmar", "url(/fon/d7l.webp) center/cover", "url(/fon/d7d.webp) center/cover", 0, "#dfe9f1", "#6994b1"],
    ["Tosh", "url(/fon/d8l.webp) center/cover", "url(/fon/d8d.webp) center/cover", 0, "#b0ada6", "#4c4e54"],
    ["Shisha", "url(/fon/d9l.webp) center/cover", "url(/fon/d9d.webp) center/cover", 0, "#75839c", "#27314a"],
    ["Metall", "url(/fon/d10l.webp) center/cover", "url(/fon/d10d.webp) center/cover", 0, "#c4c7cd", "#686d73"],
    ["Yashil charm", "url(/fon/d11l.webp) center/cover", "url(/fon/d11d.webp) center/cover", 0, "#eae6da", "#1f543c"],
    ["Feruza", "url(/fon/d12l.webp) center/cover", "url(/fon/d12d.webp) center/cover", 0, "#e6f5f2", "#43a09a"],
    ["Binafsha", "url(/fon/d13l.webp) center/cover", "url(/fon/d13d.webp) center/cover", 0, "#ece9f4", "#8772b5"],
    ["Tungi", "url(/fon/d14l.webp) center/cover", "url(/fon/d14d.webp) center/cover", 0, "#8e9ab4", "#3d4866"],
    ["Lidraughts", "url(/fon/d15l.webp) center/cover", "url(/fon/d15d.webp) center/cover", 0, "#e0bf93", "#bb7540", 1]
  ];
  var RC_BGS = [
    { k: "c", n: "Krem", p: 0, bg: "linear-gradient(180deg,#f3ebdf 0,#e6d8c3 100%)", bar: "#221a2e", l: 1 },   // hamma uchun asosiy
    { k: "g", n: "Kulrang", p: 0, bg: "#312e2b", bar: "#262421" },
    { k: "w", n: "Jigarrang", p: 0, bg: "radial-gradient(circle at 30% 0,#3b2a1d 0,#22180f 55%,#140e09 100%)", bar: "#1b130d" },
    { k: "n", n: "Tun", p: 150, bg: "linear-gradient(180deg,#22314f 0,#0d1424 100%)", bar: "#0b1120" },
    { k: "f", n: "O‘rmon", p: 150, bg: "linear-gradient(180deg,#2c4a34 0,#0f2017 100%)", bar: "#0c1a12" },
    { k: "v", n: "Binafsha", p: 150, bg: "radial-gradient(circle at 30% 0,#5b3590 0,#2a1650 55%,#140a2a 100%)", bar: "#120925" },
    { k: "q", n: "Qor", p: 150, bg: "linear-gradient(180deg,#f2f7fc 0,#d3e0ee 100%)", bar: "#221a2e", l: 1 },
    { k: "o", n: "Okean", p: 200, bg: "linear-gradient(180deg,#136a86 0,#0a3a4f 55%,#06202c 100%)", bar: "#051b25" },
    { k: "s", n: "Shafaq", p: 200, bg: "linear-gradient(180deg,#e8865a 0,#a2456a 50%,#2e1a40 100%)", bar: "#26152f" },
    { k: "m", n: "Marmar", p: 250, bg: "linear-gradient(125deg,#fafaf8 0,#e4e4e0 40%,#f3f3f0 60%,#d9d9d4 100%)", bar: "#221a2e", l: 1 },
    { k: "y", n: "Yog‘och", p: 300, bg: "repeating-linear-gradient(90deg,#5e4027 0,#6a4a2e 7px,#553923 13px,#664629 21px)", bar: "#3e2a19" },
    { k: "a", n: "Oltin", p: 300, bg: "radial-gradient(circle at 50% 0,#7a5f22 0,#3a2c10 55%,#1a1408 100%)", bar: "#161108" },
    { k: "app", n: "Ilova foni", p: 0, get bg() { var F = window.spFon, t = F && F.T[F.cur()]; return t && t.p ? F.css(t) : "#312e2b"; }, get bar() { var F = window.spFon, t = F && F.T[F.cur()]; return t && t.p && !t.lt ? t.nav : "#221a2e"; }, get l() { var F = window.spFon, t = F && F.T[F.cur()]; return t && t.lt ? 1 : 0; } }
  ];
  function result(ctx) {
    // 🔁 O'yin tugagach 10 soniyalik panel: Revansh / Stolga qaytish; vaqt tugasa — stolga
    var RM = { end: 0, key: '', el: null, t: null, done: false };
    rmPanel.reset = function () { if (RM.el) RM.el.remove(); clearInterval(RM.t); RM = { end: 0, key: '', el: null, t: null, done: false }; };
    return rmPanel;
    function rmPanel() {
      var st = ctx.st(), roomId = ctx.id();
      var on = st.rmOk && st.finished && st.white && st.black && st.color && st.color !== "spectator";
      var key = on ? String(roomId) + '|' + (st.moves || []).length + '|' + (st.winner || '') : '';
      if (!on) { if (RM.el) { RM.el.remove(); RM.el = null; } if (RM.t) { clearInterval(RM.t); RM.t = null; } RM.key = ''; return; }
      if (RM.key !== key) { RM.key = key; RM.end = Date.now() + (st.gamesTotal > 1 ? 60000 : 10000); RM.done = false; RM.hid = false; }
      if (RM.hid) return;
      if (!RM.el) {
        RM.el = document.createElement('div'); RM.el.id = 'rcRm';
        RM.el.style.cssText = 'position:fixed;inset:0;z-index:' + (ctx.z || 2147481000) + ';background:rgba(5,4,20,.55);display:flex;align-items:center;justify-content:center;padding:18px;box-sizing:border-box';
        document.body.appendChild(RM.el);
      }
      var me = st.color, op = me === 'white' ? 'black' : 'white', mt = st.gamesTotal > 1 && st.seriesScore, mf = function (x) { return String(x || 0).replace('.', ','); }, win = mt ? (mt.white > mt.black ? 'white' : mt.black > mt.white ? 'black' : 'draw') : st.winner, dr = win === 'draw' || !win, iw = win === me;
      var nm = function (c) { return String(st[c] || '').replace(/[<>&"]/g, ''); };
      var ini = function (c) { var m0 = nm(c).match(/[A-Za-zА-Яа-яЁёЎўҚқҒғҲҳ0-9]/); return (m0 ? m0[0] : (Array.from(nm(c))[0] || '?')).toUpperCase(); };
      var avH = function (c) { var inf = c === 'white' ? st.wInfo : st.bInfo, w = !dr && win === c, bd = 'width:66px;height:66px;margin:0 auto;border-radius:50%;position:relative;border:3px solid ' + (w ? '#ffd34d;box-shadow:0 0 16px rgba(255,211,77,.5)' : '#2f3a5c') + ';';
        var inner = inf && inf.uid && inf.av ? '<img src="/api/av/' + encodeURIComponent(inf.uid) + (/^bot/.test(String(inf.uid)) ? '?botav=2' : '') + '" style="width:100%;height:100%;border-radius:50%;object-fit:cover;display:block" onerror="this.outerHTML=\'<span style=&quot;display:flex;width:100%;height:100%;align-items:center;justify-content:center;font-weight:900;font-size:24px&quot;>' + ini(c).replace(/'/g, '') + '</span>\'">' : '<span style="display:flex;width:100%;height:100%;align-items:center;justify-content:center;font-weight:900;font-size:24px;border-radius:50%;background:' + (c === me ? 'linear-gradient(135deg,#8b5cf6,#3b82f6)' : 'linear-gradient(135deg,#f97316,#be123c)') + '">' + ini(c) + '</span>';
        return '<div style="' + bd + '">' + (w ? '<span style="position:absolute;top:-17px;left:50%;transform:translateX(-50%);font-size:20px">👑</span>' : '') + inner + '</div>'; };
      var ed = st.eloD, elH = function (c) { if (!ed || ed[c] == null) return '<div style="font-size:12px;margin-top:3px;opacity:.5">' + (st.unrated ? 'reytingsiz' : '…') + '</div>'; var d = ed[c], nw = c === 'white' ? ed.we : ed.be, q = ctx.prov && (c === 'white' ? ed.wp : ed.bp) ? '?' : ''; return '<div style="font-size:13px;margin-top:3px;opacity:.9">' + (nw ? (nw - d) + ' → ' : '') + '<b style="color:' + (d >= 0 ? '#7ee08a' : '#ff8a8a') + '">' + (nw ? nw + q + ' ' : '') + '(' + (d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(d) + ')</b></div>'; };
      var pl = function (c) { return '<div style="width:140px">' + avH(c) + '<div style="font-size:14px;margin-top:7px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + (c === me ? nm(c) + ' (siz)' : nm(c)) + '</div>' + elH(c) + '</div>'; };
      var R = st.reason, why = dr ? (R === 'agreed' ? 'Kelishilgan durang' : R === 'abort' ? 'O‘yin bekor qilindi' : 'Durang') : R === 'timeout' ? (iw ? 'Raqib vaqti tugadi' : 'Vaqtingiz tugadi') : R === 'resign' ? (iw ? 'Raqib taslim bo‘ldi' : 'Siz taslim bo‘ldingiz') : R === 'abandon' ? (iw ? 'Raqib o‘yindan chiqib ketdi' : 'Siz o‘yindan chiqib ketdingiz') : R === 'noshow' ? 'Birinchi yurish qilinmadi' : (iw ? 'Raqibning yurishi qolmadi' : 'Yurishingiz qolmadi');
      if (mt) why = 'Match tugadi · ' + st.played + ' o‘yin';
      why += st.tc ? ' · ' + st.tc : '';
      var hd = dr ? 'radial-gradient(circle at 50% 0,#7a641f 0,#3b3214 55%,#141b2e 100%)' : iw ? 'radial-gradient(circle at 50% 0,#3d7a1f 0,#1f3b14 55%,#141b2e 100%)' : 'radial-gradient(circle at 50% 0,#7a1f2a 0,#3b141b 55%,#141b2e 100%)';
      var h2 = '', H = st.h2h;
      if (H && H.n) {
        var f = function (x) { var k = Math.floor(x), fr = x - k > 0.01; return (k || !fr ? String(k) : '') + (fr ? '½' : ''); }, L = H.last || [], wl = dr ? '' : (win === 'white' ? 'w' : 'b'), sk = 0;
        for (var q = L.length - 1; q >= 0 && wl && L[q] === wl; q--) sk++;
        h2 = '<div style="margin:8px 0 0;font-size:13px;background:#1c2540;border-radius:12px;padding:8px">O‘zaro hisob: <b>' + f(H[me] || 0) + ' – ' + f(H[op] || 0) + '</b>' + (sk >= 2 ? ' · ' + (iw ? 'Siz' : nm(op)) + ': ' + sk + ' ta g‘alaba ketma-ket' : '') + '</div>';
      }
      var bs = 'flex:1;border-radius:14px;padding:13px 0;font-size:16px;font-weight:800;color:#fff;cursor:pointer;';
      var msg = '', b1 = '', b2 = '<button data-rm="leave" style="' + bs + 'background:transparent;border:2px solid #3a425a">Stolga qaytish</button>';
      if (st.rematch === 'done') { msg = 'Yangi o‘yin ochilmoqda…'; b2 = ''; }
      else if (st.rematch === me) { msg = 'Revansh taklifi yuborildi — raqib javobi kutilmoqda…'; b1 = '<button data-rm="no" style="' + bs + 'background:transparent;border:2px solid #3a425a">Bekor qilish</button>'; }
      else if (st.rematch) { msg = '<b>' + nm(op) + '</b> revansh taklif qilyapti (ranglar almashadi)'; b1 = '<button data-rm="no" style="' + bs + 'background:transparent;border:2px solid #3a425a">Rad etish</button>'; b2 = '<button data-rm="yes" style="' + bs + 'background:#4f7dff;border:0">Qabul qilish</button>'; }
      else b1 = '<button data-rm="yes" style="' + bs + 'background:#5c9a2e;border:0">Revansh</button>';
      var ss = 'flex:1;border-radius:12px;padding:9px 0;font-size:14px;background:#1c2540;border:0;color:#fff;cursor:pointer';
      var sm = '<div style="display:flex;gap:8px;margin:0 0 14px"><button data-rm="an" style="' + ss + '">' + (ctx.anText || '🔍 Tahlil') + '</button>' + (ctx.vid && window.spVideo ? '<button data-rm="vd" style="' + ss + '">Video</button>' : '') + (iw && window.spShareCard ? '<button data-rm="sh" style="' + ss + '">📸 Ulashish</button>' : '') + '</div>';
      var h = '<div style="width:100%;max-width:420px;background:#141b2e;border-radius:24px;text-align:center;overflow:hidden;color:#fff;font-family:Roboto,system-ui,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.6)">' +
        '<div style="padding:20px 16px 16px;background:' + hd + '"><div style="font-size:40px;line-height:1">' + (dr ? '🤝' : iw ? '🏆' : '😔') + '</div><div style="font-size:28px;font-weight:900;margin-top:6px;color:' + (dr ? '#ffe08a' : iw ? '#fff' : '#ffb3b3') + '">' + (dr ? 'Durang' : iw ? 'G‘alaba!' : 'Mag‘lubiyat') + '</div><div style="font-size:14px;opacity:.78;margin-top:4px">' + why + '</div></div>' +
        '<div style="padding:4px 16px 0"><div style="display:flex;justify-content:space-around;align-items:flex-start;padding:14px 0 4px">' + pl(me) + '<div style="font-size:' + (dr ? 24 : 30) + 'px;font-weight:900;padding-top:18px;letter-spacing:1px;white-space:nowrap">' + (mt ? mf(mt[me]) + ' : ' + mf(mt[op]) : dr ? '½ : ½' : iw ? '1 : 0' : '0 : 1') + '</div>' + pl(op) + '</div>' + h2 +
        (msg ? '<div style="font-size:15px;margin:12px 0 0">' + msg + '</div>' : '') +
        '<div style="display:flex;gap:10px;margin:14px 0 10px">' + b1 + b2 + '</div>' + sm + '</div>' +
        '<div style="height:6px;background:#2a3147"><i id="rcRmBar" style="display:block;height:100%;background:#4f7dff;width:100%"></i></div></div>';
      if (RM.el._h !== h) {
        RM.el.innerHTML = h; RM.el._h = h;
        [].forEach.call(RM.el.querySelectorAll('[data-rm]'), function (b) {
          b.onclick = function () {
            var a = b.getAttribute('data-rm');
            if (a === 'yes') ctx.send({ type: ctx.pre + "Rematch", roomId: ctx.id(), id: ctx.id() });
            else if (a === 'no') ctx.send({ type: ctx.pre + "RematchNo", roomId: ctx.id(), id: ctx.id() });
            else if (a === 'an') { RM.hid = true; RM.done = true; if (RM.el) { RM.el.remove(); RM.el = null; } ctx.an(); }
            else if (a === 'vd') { RM.hid = true; RM.done = true; if (RM.el) { RM.el.remove(); RM.el = null; } ctx.vid(); }
            else if (a === 'sh') { var o2 = nm(op); try { window.spShareCard({ theme: "win", title: "G‘ALABA!", big: "🏆", sub: "Raqib: " + o2, sub2: (st.tc ? "⏱ " + st.tc : "") + (st.reason === "timeout" ? " · vaqt bo‘yicha" : ""), cap: "🏆 ShashkaPRO’da " + o2 + "ni yutdim!" }); } catch (e) {} }
            else if (a === 'leave') { RM.done = true; if (st.rematch) ctx.send({ type: ctx.pre + "RematchNo", roomId: ctx.id(), id: ctx.id() }); ctx.leave(); }
          };
        });
      }
      if (!RM.t) RM.t = setInterval(function () {
        if (!RM.el) { clearInterval(RM.t); RM.t = null; return; }
        var st = ctx.st(), left = Math.max(0, RM.end - Date.now()), bar = document.getElementById('rcRmBar'); if (bar) bar.style.width = (left / (st.gamesTotal > 1 ? 600 : 100)) + '%';
        if (left <= 0 && !RM.done && st.finished && st.rematch !== 'done') { RM.done = true; if (st.rematch) ctx.send({ type: ctx.pre + "RematchNo", roomId: ctx.id(), id: ctx.id() }); ctx.leave(); }
      }, 100);
    }
  }
  // ☰ Menu: ctx = { root, rcm, save, apply, box, hide, canExit, needAbort, exit, abort, equip, extra?, wire? }
  function menu(ctx) {
    var root = ctx.root, rcm = ctx.rcm;
      var rcBg = { own: null, self: false, admin: false };   // serverdan: sotib olingan fonlar
      function rcBgDef(k) { for (var i = 0; i < RC_BGS.length; i++) if (RC_BGS[i].k === k) return RC_BGS[i]; return null; }
      function rcBgCur() { var k = "c"; try { k = localStorage.getItem("rcBg") || "c"; } catch (e) {} return k; }
      function rcBgImg() { try { return localStorage.getItem("rcBgImg") || ""; } catch (e) { return ""; } }
      function rcBgHas(k) { if (rcBg.admin) return true; if (k === "self") return true; var d = rcBgDef(k); return !!d && (!d.p || (rcBg.own || []).indexOf(k) >= 0); }
      function rcBgApply() {
        var k = rcBgCur(), d = rcBgDef(k), img = k === "self" ? rcBgImg() : "";
        if (k === "self" ? (!img || (rcBg.own && !rcBgHas("self"))) : (!d || (rcBg.own && !rcBgHas(k)))) { k = "c"; d = rcBgDef("c"); }
        root.style.setProperty("--rcBg", k === "self" ? "linear-gradient(rgba(0,0,0,.35),rgba(0,0,0,.35)),url(" + img + ") center/cover no-repeat" : d.bg);
        root.style.setProperty("--rcBar", rcm.night ? "#0a0e1d" : k === "self" ? "#151515" : d.bar);   // tungi rejimda panel ham to'q
        root.classList.toggle("rcL", k !== "self" && !!d.l && !rcm.night);
      }
      function rcBgApi(path, body) {
        var idt = (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) || "";
        return fetch(path, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", "x-init-data": idt }, body: body ? JSON.stringify(body) : undefined }).then(function (r) { return r.json(); });
      }
      rcBgApi("/api/bg").then(function (d) { if (d && !d.error) { rcBg.own = d.own || []; rcBg.self = !!d.self; rcBg.admin = !!d.admin; rcBgApply(); } }).catch(function () {});
      function rcBgSet(k) { try { localStorage.setItem("rcBg", k); } catch (e) {} rcBgApply(); rcmBuild(); }
      function rcBgBuy(k, p, what, ok) {
        if (!confirm(what + " — " + p + " 🪙. Sotib olasizmi?")) return;
        rcBgApi("/api/bg/buy", { k: k }).then(function (d) {
          if (d && d.ok) { if (k === "self") rcBg.self = true; else { rcBg.own = rcBg.own || []; rcBg.own.push(k); } ok(); }
          else alert((d && d.error) || "Xato");
        }).catch(function () { alert("Server bilan aloqa yo‘q"); });
      }
      function rcBgFile() {   // telefondan rasm: 1280 px gacha kichraytiriladi va faqat shu telefonda saqlanadi
        var inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
        inp.onchange = function () {
          var f = inp.files && inp.files[0]; if (!f) return;
          var rd = new FileReader();
          rd.onload = function () {
            var im = new Image();
            im.onload = function () {
              var s = Math.min(1, 1280 / Math.max(im.width, im.height)), cv = document.createElement("canvas");
              cv.width = Math.round(im.width * s); cv.height = Math.round(im.height * s);
              cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
              var q = 0.8, url = cv.toDataURL("image/jpeg", q);
              while (url.length > 700000 && q > 0.4) { q -= 0.15; url = cv.toDataURL("image/jpeg", q); }
              try { localStorage.setItem("rcBgImg", url); } catch (e) { alert("Rasm juda katta — boshqa rasm tanlang"); return; }
              rcBgSet("self");
            };
            im.src = rd.result;
          };
          rd.readAsDataURL(f);
        };
        inp.click();
      }
      function rcBgPick(k) {
        if (k === "self") { rcBgFile(); return; }
        var d = rcBgDef(k); if (!d) return;
        if (rcBgHas(k)) rcBgSet(k); else rcBgBuy(k, d.p, "«" + d.n + "» foni", function () { rcBgSet(k); });
      }
      function rcmShopFill(box) {
      var g = box.querySelector("#rcmShop"); if (!g) return;
      var idt = (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) || "";
      function sapi(p, b) { return fetch(p, { method: b ? "POST" : "GET", headers: { "Content-Type": "application/json", "x-init-data": idt }, body: b ? JSON.stringify(b) : undefined }).then(function (r) { return r.json(); }); }
      function note(t) { g.innerHTML = '<div style="grid-column:1/-1;opacity:.6;font-size:13px">' + t + '</div>'; }
      sapi("/api/shop").then(function (d) {
        if (!d || d.error) return note("Toshlar yuklanmadi");
        var eq = d.equipped === "-" ? "" : (d.equipped || d.def || "");
        var mine = (d.list || []).filter(function (x) { return x.free || x.def || d.admin || (d.owned || []).indexOf(x.id) >= 0; });
        if (!mine.length) return note("Do‘konda tosh yo‘q");
        g.innerHTML = mine.map(function (x) {
          var u = "/api/shop/img?id=" + encodeURIComponent(x.id) + "&k=", nm = String(x.name || "").replace(/[<>"']/g, "");
          return '<div data-sid="' + x.id + '" title="' + nm + '" style="border-radius:10px;background:rgba(255,255,255,.08);padding:6px 0;display:flex;justify-content:center;border:3px solid ' + (x.id === eq ? "#4c8dff" : "transparent") + '"><div style="display:grid;grid-template-columns:repeat(2,20px);gap:4px">' +
            ["w", "b", "wk", "bk"].map(function (k) { return '<i style="width:20px;height:20px;display:block;background:url(' + u + k + ') center/contain no-repeat"></i>'; }).join("") + '</div></div>';
        }).join("");
        Array.prototype.forEach.call(g.querySelectorAll("[data-sid]"), function (el) {
          el.onclick = function () {
            var id = el.getAttribute("data-sid");
            sapi("/api/shop/equip", { id: id }).then(function (r) {
              if (r && r.ok) { window.spEqId = id; if (window.spSetEquippedPieces) window.spSetEquippedPieces(id); rcm.pieces = -1; ctx.save(); ctx.apply(); try { ctx.equip(); } catch (e) {} rcmBuild(); }
            });
          };
        });
      }).catch(function () { note("Toshlar yuklanmadi"); });
    }
    var SIZES = [[75, "Kichik"], [90, "O‘rta"], [100, "Katta"]];
    function rcmBuild() {
        var box = ctx.box();
        var T = [
          ["night", "🌙 Tungi rejim", ""], ["sound", "🔊 Ovoz", ""], ["flat", "◐ Oddiy toshlar", ""],
          ["auto", "⚡ Avtohod", "Butun pozitsiyada 1 ta yurish qolsa yoki urish davomi bo‘lsa, o‘zi yuradi"],
          ["tapOne", "⚡⚡ Bir bosishda yurish", "Donaning yagona yurishi bo‘lsa, donani bosishning o‘zi yurishni bajaradi"],
          ["tapTo", "🎯 Katakni bosib yurish", "Donani tanlamasdan borish katagini bossangiz, o‘sha yerga bora oladigan dona yuradi"],
          ["drag", "✋ Sudrab yurish", "Donani barmoq bilan sudrab tashlash"],
          ctx.multi && ["multi", "Oldindan bir nechta yurish", "Raqib o‘ylayotganda 5 tagacha yurishni ketma-ket belgilash. Mos kelmasa, hammasi bekor bo‘ladi"],
          ["chat", "💬 Chat", ""]
        ].filter(Boolean);
        var h = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="font-size:19px">☰ Menu</b><span id="rcmX" style="font-size:24px;padding:4px 8px">✕</span></div>';
        T.forEach(function (t) {
          h += '<label style="display:flex;align-items:center;justify-content:space-between;padding:12px 0;border-bottom:1px solid rgba(255,255,255,.1)">' +
            '<span>' + t[1] + (t[2] ? '<small style="display:block;opacity:.6;font-size:12px;margin-top:2px">' + t[2] + '</small>' : '') + '</span>' +
            '<input type="checkbox" data-k="' + t[0] + '"' + (rcm[t[0]] ? " checked" : "") + ' style="width:22px;height:22px"></label>';
          // tosh kattaligi: tugmalar (surgich emas — sahifani surayotganda bilmasdan o'zgarib ketmasin)
          if (t[0] === "flat" && ctx.multi) h += '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.1)"><span style="white-space:nowrap">Tosh o‘lchami</span><span style="display:flex;gap:6px">' +
            SIZES.map(function (z) { var on = z[0] === sizeOf(rcm); return '<button type="button" data-sz="' + z[0] + '" style="border:0;border-radius:9px;padding:8px 9px;font:600 13px Roboto,system-ui,sans-serif;color:#fff;background:' + (on ? "#4c8dff" : "rgba(255,255,255,.14)") + '">' + z[1] + '</button>'; }).join("") + '</span></div>';
        });
        h += '<div style="margin:16px 0 8px">🎨 Doska rangi</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px">';
        RCM_BOARDS.forEach(function (b, i) {
          h += '<div data-b="' + i + '" style="aspect-ratio:1;border-radius:10px;position:relative;border:3px solid ' + (i === rcm.board ? "#4c8dff" : "transparent") +
            ';background:conic-gradient(' + (b[5] || b[2]) + ' 25%,' + (b[4] || b[1]) + ' 0 50%,' + (b[5] || b[2]) + ' 0 75%,' + (b[4] || b[1]) + ' 0)">' +
            (b[3] ? '<span style="position:absolute;top:-8px;right:-4px;font-size:14px">👑</span>' : "") + '</div>';
        });
        h += '</div><div id="rcmReset" style="margin:10px 0 0;font-size:13px;opacity:.7;text-decoration:underline">↺ Standart doska</div>';
        var _bgc = rcBgCur(), _bgi = rcBgImg(), _bgL = function (p) { return '<span style="position:absolute;left:0;right:0;bottom:0;background:rgba(0,0,0,.62);color:#ffd27a;font-size:11px;font-weight:700;text-align:center;border-radius:0 0 7px 7px;padding:2px 0">' + p + ' 🪙</span>'; };
        h += '<div style="margin:18px 0 8px">Fon</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px">';
        RC_BGS.forEach(function (b) {
          h += '<div data-bg="' + b.k + '" title="' + b.n + '" style="aspect-ratio:1;border-radius:10px;position:relative;background:' + b.bg + ';border:3px solid ' + (b.k === _bgc ? "#81b64c" : "rgba(255,255,255,.12)") + '">' + (rcBgHas(b.k) ? "" : _bgL(b.p)) + '</div>';
        });
        h += '<div data-bg="self" style="aspect-ratio:1;border-radius:10px;position:relative;display:flex;align-items:center;justify-content:center;text-align:center;font-size:11px;font-weight:700;line-height:1.2;color:#e2d9cc;background:' + (_bgi ? 'url(' + _bgi + ') center/cover' : 'rgba(255,255,255,.08)') + ';border:3px solid ' + (_bgc === "self" && _bgi ? "#81b64c" : "rgba(255,255,255,.12)") + '">' + (_bgi ? "" : "O‘z<br>rasmim") + '</div></div>';
        h += '<div style="margin:6px 0 0;font-size:12px;opacity:.6">' + (_bgc === "self" && _bgi ? "O‘z rasmingiz (faqat shu telefonda)" : (rcBgDef(_bgc) || RC_BGS[0]).n) + '</div>';
        h += '<div style="margin:18px 0 8px">♟ Toshlar</div><div id="rcmShop" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px"><div style="grid-column:1/-1;opacity:.6;font-size:13px">Yuklanmoqda…</div></div>';
        if (ctx.extra) h += ctx.extra();
        if (ctx.canExit()) h += '<button id="rcmAbort" style="width:100%;margin-top:22px;padding:14px;border:0;border-radius:12px;background:#d32f2f;color:#fff;font-size:16px;font-weight:700">' + (ctx.needAbort() ? "Chiqish (yurmasdan)" : "Chiqish") + '</button>';
        box.innerHTML = h; rcmShopFill(box); if (ctx.wire) ctx.wire(box);

        box.querySelector("#rcmX").onclick = function () { ctx.hide(); };
        Array.prototype.forEach.call(box.querySelectorAll("input[data-k]"), function (inp) {
          inp.onchange = function () {
            var k = inp.getAttribute("data-k"); rcm[k] = inp.checked;
            if (k === "autoPro" && inp.checked) rcm.auto = true;
            if (k === "auto" && !inp.checked) rcm.autoPro = false;
            ctx.save(); ctx.apply(); rcmBuild();
          };
        });
        Array.prototype.forEach.call(box.querySelectorAll("[data-sz]"), function (el) { el.onclick = function () { rcm.size = +el.getAttribute("data-sz"); ctx.save(); ctx.apply(); rcmBuild(); }; });
        Array.prototype.forEach.call(box.querySelectorAll("[data-b]"), function (el) {
          el.onclick = function () {
            var i = +el.getAttribute("data-b"), b = RCM_BOARDS[i];
            if (b[3] && window.rcIsPremium && !window.rcIsPremium()) { if (window.premGo) window.premGo(); else alert("👑 Bu doska faqat Premium uchun"); return; }
            rcm.board = i; ctx.save(); ctx.apply(); rcmBuild();
          };
        });
        box.querySelector("#rcmReset").onclick = function () { rcm.board = 0; ctx.save(); ctx.apply(); rcmBuild(); };
        Array.prototype.forEach.call(box.querySelectorAll("[data-bg]"), function (el) { el.onclick = function () { rcBgPick(el.getAttribute("data-bg")); }; });
        Array.prototype.forEach.call(box.querySelectorAll("[data-p]"), function (el) {
          el.onclick = function () { rcm.pieces = +el.getAttribute("data-p"); ctx.save(); ctx.apply(); rcmBuild(); };
        });
        var pr = box.querySelector("#rcmPReset");
        if (pr) pr.onclick = function () { rcm.pieces = -1; ctx.save(); ctx.apply(); rcmBuild(); };
        var ab = box.querySelector("#rcmAbort");
        if (ab) ab.onclick = function () {
          if (!ctx.canExit()) { rcmBuild(); return; }
          if (!ctx.needAbort()) { ctx.hide(); ctx.exit(); return; }
          if (!confirm("O‘yindan chiqmoqchimisiz?")) return;
          ctx.abort();
          setTimeout(function () { ctx.exit(); }, 600);
        };
      }
    return { bg: rcBgApply, build: rcmBuild };
  }
  function sizeOf(r) { var v = Number(r && r.size); return v === 75 || v === 100 ? v : 90; }   // tosh kattaligi, katakning foizi
  window.SPRcUI = { sizeOf: sizeOf, ICO: RC_ICO, CSS: CSS, CATS: CATS, BOARDS: RCM_BOARDS, gul: gul, BGS: RC_BGS, result: result, menu: menu };
})();
