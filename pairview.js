/* 👥 Juftliklar turniri (2×2): ro'yxat kartasi, turnir sahifasi, sherik tanlash va admin formasi. Haqiqat manbai — server. */
;(function(){
'use strict';
if(window.spPairOpen)return;
const $=id=>document.getElementById(id),LB=()=>window.__lb,state=()=>LB()?.S,data=()=>state()?.pairPrivate,uid=()=>String(state()?.me?.uid||''),adm=()=>!!state()?.me?.adm;
const send=m=>LB()?.send(m),cmd=(type,tid,x={})=>send({type,tid,...x});
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const f2=n=>(n<10?'0':'')+n,UZ=18000000,DAY=86400000,WD=['Yakshanba','Dushanba','Seshanba','Chorshanba','Payshanba','Juma','Shanba'];
const SHARE={1:[100],2:[60,40],3:[50,30,20],4:[40,28,20,12],5:[35,25,18,13,9],6:[30,22,17,13,10,8],7:[28,20,15,12,10,8,7],8:[26,19,15,12,10,8,5,5],9:[24,18,14,11,10,8,6,5,4],10:[22,17,13,11,9,8,7,5,4,4]};
const shares=(p,n)=>(SHARE[n]||[]).map(x=>Math.floor(p*x/200));
const num=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,' '),coin=n=>'<span class="cn">🪙 '+num(n)+'</span>';
const NOW=()=>Date.now()+(window.__lbSkew||0); // server soati: telefon soati noto'g'ri bo'lsa ham sanoq to'g'ri
const V={on:false,menu:false,scr:'ev',tid:'',tab:'jad',rd:0,nm:'j',q:'',det:{},busy:false,req:'',note:'',bad:false,groups:null,pick:{},sent:false,seen:0};
let timer=null,lastPoll=0,F=null;
const RD=[1,2,3,4,5,6,0],DS=['Ya','Du','Se','Ch','Pa','Ju','Sh'],UTC=['3+2','5+3','10+5','10+0'];let RL=null; // RL — doimiy juftlik turnirlari (server: lbRec)
function form(kind){return {game:'sh',ugtc:'5+3',rep:'0',days:[],name:'Juftliklar kubogi',kind:kind||'swiss',day:0,time:'20:00',min:'5',sec:'3',rounds:'7',dur:'60',pos:'std',prize:'2000',places:'3',berserk:false,fire:false};}

const st=document.createElement('style');st.id='spPairCss';
st.textContent=`
.pvx{--l:#2a2f6b;--m:#a3a8d6;color:#fff;font-size:14px;line-height:1.35;text-align:left}
.pvx *{box-sizing:border-box}
.pvx button.b{all:unset;box-sizing:border-box!important;display:inline-flex!important;align-items:center;justify-content:center;gap:6px;min-height:42px!important;padding:0 13px!important;border-radius:12px!important;font:600 14px/1.2 inherit;font-family:inherit!important;font-size:14px!important;font-weight:600!important;color:#fff!important;background:transparent!important;border:1.5px solid #3b4190!important;cursor:pointer;text-align:center;width:auto;margin:0!important;box-shadow:none!important;-webkit-tap-highlight-color:transparent}
.pvx button.b:active{filter:brightness(.85)}.pvx button.b:focus-visible,.pvx input:focus-visible{outline:2px solid #c4b5fd!important;outline-offset:1px}
.pvx button.b.w{width:100%!important;min-height:50px!important;border-radius:16px!important;font-size:16px!important;font-weight:700!important}
.pvx button.b.p{background:#7060f2!important;border-color:#7060f2!important}.pvx button.b.g{background:#16a34a!important;border-color:#16a34a!important}
.pvx button.b.t{border-color:transparent!important;color:#a5b4fc!important;padding:0 9px!important}.pvx button.b.r{border-color:#8a3a55!important;color:#ffc2cf!important}
.pvx button.b.k{min-height:32px!important;padding:0 10px!important;font-size:13px!important;margin-top:5px!important}.pvx [data-pv].av{cursor:pointer}.pvx .st .av{width:46px;height:46px;border-color:#171b45}.pvx .st .av.pve{border-color:#8b8ff5;font-size:20px}
.pvx button.b.gr{flex:1 1 0!important;padding:0 6px!important}.pvx .f>button.b.w{flex:1 1 0!important;font-size:15px!important;padding:0 6px!important}
.pvx .f{display:flex;align-items:center;gap:8px}.pvx .gr{flex:1;min-width:0}.pvx .m{color:var(--m);font-size:13px}.pvx .ok{color:#4ade80}.pvx .li{color:#a5b4fc}.pvx .no{color:#ffb4b8}.pvx .cn{white-space:nowrap}
.pvx .pvk{background:#171b45;border:1.5px solid var(--l);border-radius:22px;overflow:hidden;margin:10px 0}.pvx .pvk.me{border-color:rgba(139,92,246,.75)}.pvx .pvi{padding:13px 14px 14px}
.pvx .vs{background:#262a78;display:grid;grid-template-columns:minmax(0,1fr) 58px minmax(0,1fr);align-items:center;padding:14px 8px 11px;text-align:center}.pvx .vs.one{display:block}
.pvx .av{position:relative;display:inline-flex;width:50px;height:50px;border-radius:50%;border:3px solid #262a78;align-items:center;justify-content:center;font-weight:700;font-size:17px;flex:none;overflow:hidden;color:#fff}.pvx .av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.pvx .av+.av{margin-left:-11px}.pvx .av.pve{background:#1b1f5c!important;color:#a5b4fc;border:2px dashed #8b8ff5}.pvx .s .av{width:34px;height:34px;font-size:13px;border-width:2px;border-color:#0b1038}.pvx .two{display:inline-flex;flex:none}
.pvx .nm{font-size:13px;font-weight:600;margin-top:5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pvx .x{font-size:20px;font-weight:800;white-space:nowrap}
.pvx .h{font-size:18px;font-weight:800;overflow-wrap:anywhere}.pvx .big{font-size:25px;font-weight:800;font-variant-numeric:tabular-nums;line-height:1.1}
.pvx .pvg{height:6px;border-radius:6px;background:var(--l);overflow:hidden;margin:9px 0 13px}.pvx .pvg i{display:block;height:100%;background:#8b5cf6}
.pvx .pvw{padding:10px 0;border-top:1px solid var(--l)}.pvx .em{padding:26px 6px;text-align:center;color:var(--m)}
#spPair{position:fixed;inset:0;z-index:2147470000;background:#0b1038;overflow:hidden;display:flex;flex-direction:column;font-family:inherit}
#spPair .top{padding:calc(10px + env(safe-area-inset-top)) 12px 8px;border-bottom:1px solid var(--l);flex:none}
#spPair .sc{flex:1;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:10px 12px 22px;width:100%;max-width:620px;margin:0 auto}
#spPair .ft{flex:none;padding:8px 12px calc(10px + env(safe-area-inset-bottom));border-top:1px solid var(--l);background:#080c2b}#spPair .ft:empty{display:none}
.pvx .seg{display:flex;gap:4px;background:#141840;border:1px solid var(--l);border-radius:14px;padding:3px;margin:10px 0}.pvx .seg button.b{flex:1;border-color:transparent!important;color:#c7cbef!important;min-height:38px!important;padding:0 3px!important}.pvx .seg button.b.on{background:#16a34a!important;color:#fff!important}
.pvx .ch{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}.pvx .ch::-webkit-scrollbar{display:none}.pvx .ch button.b{flex:1 0 auto;background:#0f1338!important;border-color:var(--l)!important;padding:0 11px!important}.pvx .ch button.b.on{border-color:#8b5cf6!important;background:#2b2673!important;font-weight:700!important}
.pvx label{display:block;color:var(--m);font-size:13px;margin:13px 0 5px}.pvx input{all:unset;box-sizing:border-box!important;display:block;width:100%!important;height:46px!important;background:#0f1338!important;border:1.5px solid #3b4190!important;border-radius:13px!important;color:#fff!important;font-family:inherit;font-size:16px!important;padding:0 12px!important;margin:0!important;color-scheme:dark}.pvx input::placeholder{color:#8187ba}
.pvx .note{padding:9px 12px;border-radius:12px;background:#14323a;color:#bff2c4;margin-bottom:8px}.pvx .note.no{background:#3d1d33;color:#ffc2cf}
.pvx table{width:100%;border-collapse:collapse;font-size:14px;margin:0}.pvx th{color:var(--m);font-size:12px;font-weight:600;text-align:center;padding:7px 5px;background:none;border:0;white-space:nowrap}.pvx td{border:0;border-top:1px solid var(--l);padding:8px 2px;text-align:center;font-variant-numeric:tabular-nums;background:none;color:#fff}.pvx td.n,.pvx th.n{text-align:left;width:99%}.pvx tr.me td{background:#25215f}.pvx tr.o td{opacity:.55}.pvx td.n span.w2{line-height:1.25;overflow-wrap:anywhere}
.pvx .hot{display:inline-block;background:#7060f2;border-radius:6px;padding:0 5px;font-size:11px;font-weight:700}
.pvx .lz{display:flex;align-items:flex-end;gap:8px;padding:12px 0 0}.pvx .lz>div{flex:1;min-width:0;text-align:center}.pvx .lz .nn{font-size:13px;font-weight:700;margin-top:5px;line-height:1.25}.pvx .lz .nn div{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pvx .lz .av{width:44px;height:44px;border-color:#0b1038}.pvx .lz .p1 .av{width:54px;height:54px}
.pvx .lz .q{margin-top:7px;border-radius:10px 10px 0 0;padding-top:7px;font-weight:800;font-size:18px;line-height:1.1}.pvx .lz .q span{display:block;font-size:11px;font-weight:700}.pvx .p1 .q{height:70px;background:linear-gradient(#f5b72b,#b98312);color:#221700}.pvx .p2 .q{height:54px;background:linear-gradient(#aab4c4,#6f7a8c);color:#10141c}.pvx .p3 .q{height:42px;background:linear-gradient(#cd8a52,#8a5429);color:#1d0f04}
.pvx .g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:16px}.pvx .g2 .f{justify-content:space-between;font-size:13px;min-height:26px;gap:4px}.pvx .ck{font-weight:700;font-variant-numeric:tabular-nums}.pvx .ck.go{color:#4ade80}.pvx .g2 .nm{margin:0}
.pvx .bd{position:relative;aspect-ratio:1;border-radius:6px;overflow:hidden;background:repeating-conic-gradient(#B58863 0 25%,#EFD9B1 0 50%) 0 0/25% 25%}.pvx .bd i{position:absolute;width:12.5%;height:12.5%;background:center/88% no-repeat}.pvx .bd i.l{background:rgba(112,96,242,.55)}
.pvx .bd .c1{background-image:url(/pieces/lidraughts/wM.svg)}.pvx .bd .c2{background-image:url(/pieces/lidraughts/bM.svg)}.pvx .bd .c3{background-image:url(/pieces/lidraughts/wK.svg)}.pvx .bd .c4{background-image:url(/pieces/lidraughts/bK.svg)}
.pvx .ms{max-width:82%;background:#1b2054;border-radius:14px;padding:7px 11px;margin:7px 0;width:fit-content;overflow-wrap:anywhere}.pvx .ms.my{background:#4a3fc0;margin-left:auto}.pvx .ms.sy{background:none;color:var(--m);font-size:13px;margin:9px auto;text-align:center;padding:0}.pvx .ms b{display:block;font-size:13px;color:#a5b4fc}.pvx .ms button.b{min-height:28px!important;padding:0!important;font-size:12px!important;border:0!important;color:#c7cbef!important}
.pvx [data-left]{font-variant-numeric:tabular-nums}.pvx .pvs{font-size:13px}.pvx .pvm{background:#171b45;border:1.5px solid var(--l);border-radius:16px;overflow:hidden;margin-bottom:10px}.pvx .pvm button.b{width:100%!important;justify-content:flex-start;border:0!important;border-radius:0!important;border-bottom:1px solid var(--l)!important;min-height:48px!important}.pvx .pvm button.b:last-child{border-bottom:0!important}
#spPair .st .av{width:60px;height:60px;font-size:20px}#spPair .st .av.pve{font-size:28px;color:#c7cbff}#spPair .st+.gr b{font-size:16px}#spPair td .s .av{width:42px;height:42px;font-size:15px}#spPair td.n{font-size:15px}
#spPairNotice{position:fixed;top:calc(10px + env(safe-area-inset-top));left:10px;right:10px;z-index:2147469000;max-width:560px;margin:auto;background:#262a78;border:1.5px solid #7060f2;border-radius:16px;padding:10px 12px}`;
(document.head||document.documentElement).append(st);

// ---------- umumiy bo'laklar
const COL=['#7060f2','#0e8f83','#c2417c','#2f6fd6','#b4532a','#8a3fc4','#4b58a8'];
function av(p){if(!p)return '<span class="av pve">+</span>';let h=0;for(const c of String(p.uid))h=(h*31+c.charCodeAt(0))%997;const ch=(String(p.name||'?').match(/[\p{L}\p{N}]/u)||['?'])[0].toUpperCase();return '<span class="av" style="background:'+COL[h%7]+'">'+E(ch)+(/^\d+$/.test(p.uid)?'<img src="/api/av/'+E(p.uid)+'" alt="" onerror="this.remove()">':'')+'</span>';}
const two=(a,b,c)=>'<span class="two '+(c||'')+'">'+av(a)+av(b)+'</span>',duo=t=>t?two(...t.players):two(null,null);
const nmOf=p=>p&&p.uid===uid()?'Siz':p?.name||'?',label=t=>t?[...t.players].sort((a,b)=>(b.uid===uid())-(a.uid===uid())).map(nmOf).join(' va '):'';
const B=(a,t,c,x)=>'<button type="button" class="b '+(c||'')+'" data-pv="'+a+'"'+(x==null?'':' data-x="'+E(x)+'"')+'>'+t+'</button>';
const seg=(a,list,cur)=>list.map(x=>'<button type="button" class="b '+(String(x[0])===String(cur)?'on':'')+'" aria-pressed="'+(String(x[0])===String(cur))+'" data-pv="'+a+'" data-x="'+E(x[0])+'">'+x[1]+'</button>').join('');
const ev=id=>data()?.events.find(x=>x.id===id),mine=t=>t.teams.find(p=>!p.out&&p.players.some(u=>u.uid===uid())),byId=(t,id)=>t.teams.find(p=>p.id===id);
const invites=t=>(data()?.inbox||[]).filter(i=>i.tid===t.id&&i.expiresAt>NOW());
const hm=ts=>{const d=new Date(ts+UZ);return f2(d.getUTCHours())+':'+f2(d.getUTCMinutes());};
function dayName(ts){const d=Math.floor((ts+UZ)/DAY)-Math.floor((NOW()+UZ)/DAY),x=new Date(ts+UZ);return d===0?'Bugun':d===1?'Ertaga':d===-1?'Kecha':f2(x.getUTCDate())+'.'+f2(x.getUTCMonth()+1);}
// Boshqa turnir kartalaridagidek har soniyada kamayadi: 2 kun 05:16:42, 1:16:42, 16:42
function left(ms){const s=Math.max(0,Math.ceil(ms/1000)),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),t=f2(Math.floor(s%3600/60))+':'+f2(s%60);return d?d+' kun '+f2(h)+':'+t:h?h+':'+t:t;}
const sys=t=>t.type==='arena'?'Arena · '+t.durationMin+' daqiqa':'Swiss · '+t.rounds+' tur';
const info=t=>(t.game==='ug'?'Ugolki':t.pos==='idf'?'IDF 780':'Standart')+' · '+E(t.tc)+' · '+sys(t);
const myGame=t=>{for(const m of t.matches)for(const b of m.boards)if(!b.result&&[b.whiteUid,b.blackUid].includes(uid()))return b;};
function myMatch(t){const p=mine(t);return p&&t.matches.find(m=>(m.a===p.id||m.b===p.id)&&m.boards.some(b=>!b.result));}
function sum(m,flip){const s=[0,0];let any=0;for(const b of m.boards)if(b.result){any=1;s[0]+=b.result[0];s[1]+=b.result[1];}return any?(flip?s[1]+':'+s[0]:s[0]+':'+s[1]):'2×2';}
const half=(t,txt)=>'<div>'+duo(t)+'<div class="nm">'+(txt||E(label(t)))+'</div></div>';
function hero(t){
 const p=mine(t);
 if(t.status==='finished'&&t.teams[0]?.played)return '<div class="vs one">'+duo(t.teams[0])+'<div class="nm" style="font-size:16px">'+E(label(t.teams[0]))+'</div><div class="li" style="font-size:13px">Turnir g‘oliblari</div></div>';
 if(t.solo&&t.status==='running'){   // arena: juftligim (yoki peshqadam) va eng yaqin raqib, o'rtada ochkolari
  const l=t.teams.filter(x=>!x.out),a=p||l[0],b=l.find(x=>x!==a);
  if(a&&b)return '<div class="vs">'+half(a)+'<div class="x">'+a.points+':'+b.points+'</div>'+half(b)+'</div>';
 }
 const m=myMatch(t);
 if(m){const a=byId(t,m.a),b=byId(t,m.b),fl=b===p;return '<div class="vs">'+half(p)+'<div class="x">'+sum(m,fl)+'</div>'+half(fl?a:b)+'</div>';}
 if(t.status==='running'&&!p&&!t.joinOpen&&t.matches[0]){const x=t.matches[0];return '<div class="vs">'+half(byId(t,x.a))+'<div class="x">'+sum(x)+'</div>'+half(byId(t,x.b))+'</div>';}
 const inv=invites(t).find(i=>i.from===uid()),me={uid:uid(),name:state()?.me?.name||'Siz'},o=t.teams.find(x=>x!==p&&!x.out);
 return '<div class="vs">'+(p?half(p):'<div>'+(inv||!t.joinOpen?two(me,inv?{uid:inv.to,name:inv.toName}:null):'<span class="two">'+av(me)+'<span class="av pve" role="button" tabindex="0" aria-label="Sherik tanlash" data-pv="mate" data-x="'+E(t.id)+'">+</span></span>')+'<div class="nm">'+(inv?'Siz va '+E(inv.toName):'Siz va sherigingiz')+'</div></div>')+'<div class="x">2×2</div>'+(o?half(o):'<div>'+two(null,null)+'<div class="nm">Raqib kutilmoqda</div></div>')+'</div>';
}
function inviteBox(t){return invites(t).map(i=>i.to===uid()
 ?'<div class="pvw"><div style="margin-bottom:8px"><b>'+E(i.fromName)+'</b> sizni sherik qilib chaqirdi</div><div class="f">'+B('yes','Qabul qilish','g gr',t.id+'|'+i.id)+B('no','Rad etish','gr',t.id+'|'+i.id)+'</div></div>'
 :'<div class="f pvw"><span class="gr li">'+E(i.toName)+' javobi kutilmoqda</span>'+B('undo','Bekor qilish','',t.id+'|'+i.id)+'</div>').join('');}
function myBoards(t){const p=mine(t),m=t.solo?p&&{boards:t.matches.filter(x=>x.a===p.id||x.b===p.id).flatMap(x=>x.boards)}:myMatch(t);if(!m)return '';return m.boards.map((b,j)=>{const my=[b.whiteUid,b.blackUid].includes(uid());return '<div class="f pvw"><span class="gr">'+(t.solo?'':(j+1)+'-doska: ')+E(b.whiteUid===uid()?'Siz':b.white)+' va '+E(b.blackUid===uid()?'Siz':b.black)+'</span><b class="'+(b.result?'ok':'li')+'">'+(b.result?b.result.join(':'):my?'Sizning o‘yiningiz':'O‘ynalmoqda')+'</b></div>';}).join('');}
const mySeat=t=>(t.seats||[]).some(x=>x.uid===uid());
const table=(p,free)=>'<span class="two st">'+av(p)+free+'</span>';
// Ro'yxat boshida: sherik kutayotganlar, bo'sh joyi doira bilan
function waiting(t){
 if(!t.joinOpen)return '';const me=mySeat(t),own=(t.seats||[]).find(x=>x.uid===uid());
 return (me?'<div class="f pvw">'+table({uid:uid(),name:state()?.me?.name||'Siz'},outInv(t)?av(null):'<span class="av pve" role="button" tabindex="0" aria-label="Sherik taklif qilish" data-pv="mate" data-x="'+E(t.id)+'">+</span>')+'<div class="gr"><b>Siz</b><div class="ok pvs">'+(own.auto?'Tizim sherik qidiryapti':'Sherik kutilmoqda')+'</div></div>'+B('unseat','To‘xtatish','',t.id)+'</div>':'')
  +(t.seats||[]).filter(x=>x.uid!==uid()).map(x=>'<div class="f pvw">'+table(x,mine(t)?av(null):'<span class="av pve" role="button" tabindex="0" aria-label="'+E(x.name)+' bilan sherik bo‘lish" data-pv="sit" data-x="'+E(t.id+'|'+x.uid)+'">+</span>')+'<div class="gr"><b>'+E(x.name)+'</b><div class="pvs"><span class="ok">Sherik kutmoqda</span> <span class="m">'+x.elo+(x.on?' · onlayn':'')+'</span></div></div>'+(mine(t)?'':B('sit','Sherik bo‘lish','g',t.id+'|'+x.uid))+'</div>').join('');
}
function seats(t,max){const l=(t.seats||[]).filter(x=>x.uid!==uid());if(!l.length)return '';return '<div class="li" style="font-weight:600;margin-bottom:4px">Sherik kutmoqda: '+l.length+' kishi</div>'+l.slice(0,max).map(x=>'<div class="f pvw">'+table(x,'<span class="av pve" role="button" tabindex="0" aria-label="'+E(x.name)+' bilan sherik bo‘lish" data-pv="sit" data-x="'+E(t.id+'|'+x.uid)+'">+</span>')+'<div class="gr"><b>'+E(x.name)+'</b><div class="m">'+x.elo+(x.on?' · onlayn':'')+'</div></div>'+B('sit','Sherik bo‘lish','g',t.id+'|'+x.uid)+'</div>').join('')+(l.length>max?B('mate','Yana '+(l.length-max)+' kishi','t',t.id):'')+'<div style="height:8px"></div>';}
const outInv=t=>invites(t).some(i=>i.from===uid());
const wasOut=t=>t.teams.some(x=>x.out&&x.players.some(u=>u.uid===uid()));
const waitTxt=t=>t.type==='arena'?(t.ending?'Arena tugayapti':'Raqib qidirilmoqda, ilovada qoling'):'Keyingi turni kuting';
// Tashqi karta: vaqt, qancha qolgani va juftliklar soni
function stateBox(t){
 const p=mine(t),act=t.teams.filter(x=>!x.out).length;let h='';
 const big=(a,b,c,d,w)=>'<div class="f" style="margin-top:11px"><div class="gr"><div class="big">'+a+'</div><div class="m">'+b+'</div></div><div style="text-align:right"><div class="big">'+c+'</div><div class="m">'+d+'</div></div></div><div class="pvg"><i style="width:'+Math.max(0,Math.min(100,Math.round(w)))+'%"></i></div>';
 if(t.status==='reg'){
  h+=big(hm(t.startAt),dayName(t.startAt)+', <b class="li"><span data-left="'+t.startAt+'">'+left(t.startAt-NOW())+'</span> qoldi</b>',act+'<span class="m" style="font-size:15px">/32</span>','juftlik',act/32*100);
  if(t.firstAt)h+='<div class="m" style="margin:-4px 0 10px">'+hm(t.firstAt)+' dan surildi, kamida 2 juftlik kerak</div>';
 }else if(t.status==='running'){
  if(t.type==='arena')h+=big(t.ending?'Yakun':'<span data-left="'+t.endAt+'">'+left(t.endAt-NOW())+'</span>',t.ending?'oxirgi o‘yinlar tugamoqda':'tugashiga qoldi',act,'juftlik',(1-(t.endAt-NOW())/(t.durationMin*60000))*100);
  else h+=big(t.round+'-tur',t.nextAt>NOW()?'keyingi tur tayyorlanmoqda':'jami '+t.rounds+' tur',act,'juftlik',t.round/t.rounds*100);
 }else h+='<div class="'+(t.status==='blocked'?'no':'m')+'" style="margin:10px 0">'+(t.status==='blocked'?'To‘xtatilgan. ':'Bekor qilingan. ')+E(t.reason)+'</div>';
 h+=inviteBox(t);
 const g=myGame(t);
 if(p&&t.status==='reg')h+='<div class="ok" style="font-weight:600;margin-bottom:10px">Juftligingiz tayyor</div>';
 else if(mySeat(t))h+='<div class="ok" style="font-weight:600;margin-bottom:10px">Sherik kutilmoqda</div>';
 else if(p&&t.status==='running'&&!g&&(t.solo||!myMatch(t)))h+='<div class="li" style="font-weight:600;margin-bottom:10px">'+waitTxt(t)+'</div>';
 if(g)h+='<div style="margin-bottom:8px">'+B('go','Doskamga o‘tish','w p',g.roomId)+'</div>';
 return h;
}
// Ichkarida: faqat o'yinchining o'z holati va asosiy tugmasi
function meBox(t){
 const p=mine(t),g=myGame(t),bs=myBoards(t);let h='';
 if(t.status==='blocked')h+='<div class="no" style="margin-bottom:8px">To‘xtatilgan. '+E(t.reason)+'</div>';
 if(t.status==='cancelled')h+='<div class="m" style="margin-bottom:8px">Bekor qilingan. '+E(t.reason)+'</div>';
 h+=inviteBox(t);if(bs)h+='<div style="margin-bottom:10px">'+bs+'</div>';
 if(g)h+=B('go','Doskamga o‘tish','w p',g.roomId);
 else if(p&&t.status==='running'&&(t.solo||!myMatch(t)))h+='<div class="li" style="font-weight:600">'+waitTxt(t)+'</div>';
 else if(p&&t.status==='reg')h+='<div class="ok" style="font-weight:600">Juftligingiz tayyor</div>';
 else if(!p&&t.joinOpen&&!outInv(t)&&!wasOut(t))h+=B('mate',mySeat(t)?'Sherik taklif qilish':'Sherik topish','w g',t.id);
 return h;
}
function card(t){
 let h='<div class="pvk '+(mine(t)?'me':'')+'">'+(t.status==='cancelled'?'':hero(t))+'<div class="pvi"><div class="f"><div class="h gr">'+E(t.name)+'</div>'+(t.prize?'<b>'+coin(t.prize)+'</b>':'')+'</div><div class="m">'+info(t)+(t.prize?' · '+t.places+' ta sovrin':'')+'</div>';
 if(t.status==='finished')h+='<div style="margin:10px 0 6px">'+t.teams.filter(x=>!x.out&&x.played).slice(0,3).map((x,i)=>'<div class="f pvw"><b class="m" style="width:16px">'+(i+1)+'</b>'+duo(x).replace('"two ','"two s ')+'<span class="gr" style="font-weight:600">'+E(label(x))+'</span><b>'+x.points+'</b></div>').join('')+'</div>'+B('open','Shohsupa va natijalar','w p',t.id+'|jad');
 else h+=stateBox(t)+((t.seats||[]).some(x=>x.uid===uid())&&!mine(t)?'<div class="m" style="margin:6px 0;color:#4ade80">Stolingiz ochiq · sherik kutilmoqda</div>':'')+B('open','Kirish',myGame(t)?'w':'w g',t.id+'|jad');
 return h+'</div></div>';
}
window.spPairCards=function(tab){const d=data();if(!d)return [];const fin=['finished','cancelled'];return d.events.filter(x=>tab==='fin'?fin.includes(x.status):!fin.includes(x.status)).reverse();};
window.spPairHtml=function(tab){
 const l=window.spPairCards(tab);
 if(!data())return '<div class="pvx"><div class="em">Juftlik turnirlari Telegram orqali kirganda ochiladi.</div></div>';
 return '<div class="pvx">'+(l.map(card).join('')||'<div class="em">'+(tab==='fin'?'Tugagan juftlik turniri hali yo‘q.':'Hozircha juftlik turniri yo‘q.'+'<div style="margin-top:12px">'+B('new','Turnir yaratish','g')+'</div>')+'</div>')+'</div>';
};

// ---------- turnir sahifasi
const awardOf=(t,id)=>t.awards.find(a=>a.team===id)?.amt||0;
function podium(t){
 const top=t.teams.filter(x=>!x.out&&x.played).slice(0,3);if(top.length<2)return '';
 return '<div class="lz">'+(top.length===3?[1,0,2]:[0,1]).map(i=>{const x=top[i],a=awardOf(t,x.id);return '<div class="p'+(i+1)+'">'+(i?'':'<svg width="22" height="16" viewBox="0 0 24 18" fill="#f5b72b" aria-hidden="true"><path d="M2 5l5 4 5-8 5 8 5-4-2 12H4z"/></svg><br>')+duo(x)+'<div class="nn">'+x.players.map(u=>'<div>'+E(nmOf(u))+'</div>').join('')+'</div>'+(a?'<div style="font-size:13px;margin-top:3px">'+coin(a)+'</div>':'')+'<div class="q">'+x.points+'<span>'+(i+1)+'-o‘rin</span></div></div>';}).join('')+'</div>';
}
function tabTable(t){
 const w=waiting(t);if(!t.teams.length)return w||'<div class="em">Hali juftlik yo‘q. Birinchi bo‘ling.</div>';
 const reg=t.status==='reg',ar=t.type==='arena',me=mine(t);
 return (reg?'':podium(t))+w+'<table><tr><th>#</th><th class="n">Juftlik</th>'+(reg?'<th>Reyting</th>':'<th>Ochko</th><th>'+(ar?'O‘yin':'Doska')+'</th><th>'+(ar?'G‘alaba':'BH')+'</th>')+'</tr>'+t.teams.map((x,i)=>{const a=awardOf(t,x.id);return '<tr class="'+(x===me?'me':'')+(x.out?' o':'')+'"><td class="m">'+(i+1)+'</td><td class="n"><span class="f">'+duo(x).replace('"two ','"two s ')+'<span class="w2">'+x.players.map(u=>E(nmOf(u))+(t.solo&&!reg?' <b class="li">'+(u.pts||0)+'</b>'+(u.hot?' <span class="hot">2×</span>':''):'')).join('<br>')+(x.hot?' <span class="hot">2×</span>':'')+(adm()&&!x.out&&['reg','running'].includes(t.status)?'<br>'+B('kick','Chiqarish','r k',x.id):'')+(x.out?'<br><span class="m">chiqqan</span>':a&&i>2?'<br><span class="m">'+coin(a)+' har biriga</span>':'')+'</span></span></td>'+(reg?'<td><b>'+x.elo+'</b></td>':'<td><b style="font-size:16px">'+x.points+'</b></td><td>'+(ar?x.played:x.boardPoints)+'</td><td class="m">'+(ar?x.wins:x.buchholz)+'</td>')+'</tr>';}).join('')+'</table>'+(t.status==='finished'&&adm()?'<div style="margin-top:12px">'+B('grp','Shohsupani guruhga yuborish','w p')+'</div>':'');
}
function alohidaTable(d){
 const top='<div class="ch" style="margin-bottom:8px">'+seg('nm',[['j','Juftlik'],['a','Alohida']],'a')+'</div>';
 const SC=c=>c==='0'?'#6b5f52':c==='1'?'#e2d9cc':'#9fd36f';
 const rows=(d.players||[]).map((p,i)=>'<div style="display:grid;grid-template-columns:30px 40px minmax(0,1fr);gap:8px;align-items:center;padding:11px 10px;border-bottom:1px solid rgba(255,255,255,.06)">'
  +'<span style="font-size:15px;font-weight:600;text-align:center;color:#cfc4b5">'+(i+1)+'</span>'
  +'<span style="position:relative;width:40px;height:40px;border-radius:6px;overflow:hidden;background:#4a3b2e;color:#fff;font-weight:800;font-size:16px;display:inline-flex;align-items:center;justify-content:center">'+E((p.name||'?').charAt(0).toUpperCase())+(/^\d+$/.test(p.uid)?'<img src="/api/av/'+E(p.uid)+'" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block" onerror="this.remove()">':'')+'</span>'
  +'<div style="min-width:0"><div style="display:flex;align-items:baseline;gap:8px"><b style="flex:1;min-width:0;font-weight:600;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+E(p.name)+'</b><em style="font-style:normal;font-size:19px;font-weight:700;color:#fff;flex:none">'+p.pts+'</em></div>'
  +'<small style="display:block;margin-top:1px;font-size:12px;color:#b9ab98">'+(p.elo||'')+' · '+p.n+' o‘yin</small>'
  +(p.sh?'<div style="display:flex;flex-wrap:wrap;gap:0 11px;margin-top:5px;font-size:16px;line-height:26px;font-weight:700">'+[...p.sh].map(c=>'<i style="font-style:normal;color:'+SC(c)+'">'+c+'</i>').join('')+'</div>':'')+'</div></div>').join('');
 return top+(rows?'<div style="margin:10px 10px 0;border-radius:14px;overflow:hidden;background:rgba(30,22,16,.8);border:1px solid rgba(255,255,255,.08)">'+rows+'</div>':'<div class="em">Hali uchrashuv yo‘q</div>');
}
function tabResults(t,d){
 if(!d)return '<div class="em">Yuklanmoqda…</div>';
 if(!d.rounds.length)return '<div class="em">Natijalar turnir boshlangach chiqadi</div>';
 const n=Math.min(V.rd||d.rounds.length,d.rounds.length),r=d.rounds[n-1],tb=new Map(t.teams.map(x=>[x.id,x])),N=id=>E(label(tb.get(id)));
 if(V.nm==='a')return alohidaTable(d);
 let h='<div class="ch" style="margin-bottom:8px">'+seg('nm',[['j','Juftlik'],['a','Alohida']],V.nm||'j')+'</div>'+(r.arena?'':'<div class="ch" style="margin-bottom:8px">'+seg('rd',d.rounds.map(x=>[x.n,d.rounds.length>4?x.n:x.n+'-tur']),n)+'</div>');
 h+=r.ms.map(m=>{const a=tb.get(m.a),b=tb.get(m.b);if(!a||!b)return '';
  if(m.w){const z=m.r[0],P=(x,id)=>E(nmOf(x.players.find(u=>u.uid===id))),nt=m.sh?'Tez durang, ochko berilmadi':m.ns?.[0]?'Raqib kelmadi':m.bz?.[0]?'Berserk +1':'';
   return '<div class="pvw"><div class="f"><b class="gr">'+P(a,m.w)+'</b><b class="'+(z?'':'li')+'" style="font-size:16px;white-space:nowrap">'+(z?z.join(':'):'Jonli')+'</b><b class="gr" style="text-align:right">'+P(b,m.k)+'</b></div>'+(nt?'<div class="m" style="text-align:center">'+nt+'</div>':'')+'</div>';}
  const fin=m.r.every(Boolean),x=m.r.reduce((c,z)=>c+(z?z[0]:0),0),y=m.r.reduce((c,z)=>c+(z?z[1]:0),0);
  return '<div class="pvw"><div class="f"><b class="gr">'+N(m.a)+'</b><b class="'+(fin?'':'li')+'" style="font-size:16px;white-space:nowrap">'+(fin?x+':'+y:'Jonli')+'</b><b class="gr" style="text-align:right">'+N(m.b)+'</b></div>'+[0,1].map(j=>'<div class="f m" style="margin-top:4px"><span class="gr">'+E(nmOf(a.players[j]))+'</span><span>'+(m.r[j]?m.r[j].join(':')+(m.ns?.[j]?' · kelmadi':'')+(m.bz?.[j]?' · berserk':''):'o‘ynalmoqda')+'</span><span class="gr" style="text-align:right">'+E(nmOf(b.players[j]))+'</span></div>').join('')+'</div>';}).join('')||'<div class="em">Hali uchrashuv yo‘q</div>';
 if(r.bye)h+='<div class="pvw f"><span class="gr">'+N(r.bye)+'</span><span class="ok">dam oldi, +1 ochko</span></div>';
 for(const id of r.missed)h+='<div class="pvw f"><span class="gr">'+N(id)+'</span><span class="no">kelmadi, 0 ochko</span></div>';
 return h;
}
function board(x){let h='';const l=x.last||[];for(const q of l)h+='<i class="l" style="left:'+(q&7)*12.5+'%;top:'+(q>>3)*12.5+'%"></i>';for(let i=0;i<64&&x.bd.length===64;i++){const c=x.bd[i];if(c!=='0')h+='<i class="c'+c+'" style="left:'+(i&7)*12.5+'%;top:'+(i>>3)*12.5+'%"></i>';}return '<div class="bd">'+h+'</div>';}
const clk=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60)+':'+f2(s%60);};
function tabLive(t,d){
 if(!d)return '<div class="em">Yuklanmoqda…</div>';
 if(!d.live.length)return '<div class="em">'+(t.status==='reg'?'Jonli doskalar turnir boshlangach chiqadi':t.status==='finished'?'Turnir tugadi, jonli o‘yin yo‘q':'Hozir jonli o‘yin yo‘q')+'</div>';
 const tb=new Map(t.teams.map(x=>[x.id,x])),me=mine(t)?.id,pl=new Map(t.teams.flatMap(x=>x.players.map(u=>[u.uid,u])));
 const cell=x=>{const my=[x.w,x.b].includes(uid()),line=(id,c)=>'<div class="f"><span class="nm">'+E(nmOf(pl.get(id)))+'</span><span class="ck '+(x.run&&x.turn===c&&!x.res?'go':'')+'"'+(x.run&&x.turn===c&&!x.res&&x.clock?' data-clk="'+x.clock[c]+'"':'')+'>'+(x.clock?clk(x.clock[c]):'')+'</span></div>';
   return '<div>'+line(x.b,'black')+board(x)+line(x.w,'white')+(x.res?'<div class="f m" style="justify-content:center;min-height:42px">Tugadi · '+x.res.join(':')+'</div>':B('go',my?'Doskam':'Kuzatish',my?'p w2':'',x.rm).replace('class="b','style="width:100%!important" class="b'))+'</div>';};
 const ls=[...d.live].sort((a,b)=>([b.a,b.b].includes(me))-([a.a,a.b].includes(me)));
 if(t.solo)return '<div class="g2">'+ls.flatMap(m=>m.bs).map(cell).join('')+'</div>';
 return ls.map(m=>{const s=[0,0];for(const x of m.bs)if(x.res){s[0]+=x.res[0];s[1]+=x.res[1];}
  return '<div class="f" style="margin:4px 0 6px"><b class="gr">'+E(label(tb.get(m.a)))+' — '+E(label(tb.get(m.b)))+'</b>'+(m.bs.some(x=>x.res)?'<b class="ok">'+s.join(':')+'</b>':'')+'</div><div class="g2">'+m.bs.map(cell).join('')+'</div>';}).join('');
}
function tabChat(d){
 if(!d)return '<div class="em">Yuklanmoqda…</div>';
 return d.chat.map(c=>c.sys?'<div class="ms sy">'+E(c.text)+'</div>':'<div class="ms '+(c.uid===uid()?'my':'')+'">'+(c.uid===uid()?'':'<b>'+E(c.name)+'</b>')+E(c.text)+(c.uid===uid()||adm()?'<div>'+B('del','O‘chirish','',c.id)+'</div>':'')+'</div>').join('')||'<div class="em">Birinchi xabarni siz yozing</div>';
}
function head(title,back,more){return '<div class="f" style="max-width:596px;margin:0 auto">'+B('back','‹ Orqaga','',back||'')+'<div class="gr h" style="text-align:right">'+E(title)+'</div>'+(more||'')+'</div>';}
function pageEv(){
 const t=ev(V.tid);if(!t)return {top:head('Juftlik turniri'),body:'<div class="em">Turnir topilmadi</div>',foot:''};
 const d=V.det.id===t.id?V.det:null,reg=t.status==='reg';
 const it=[reg&&['bell',d?.remind?'Eslatmani o‘chirish':'Boshlanishini eslatish'],['share',V.sent?'Havola nusxalandi':'Do‘stlarga ulashish'],
  adm()&&t.joinOpen&&['ann','Guruh va a’zolarga e’lon qilish'],adm()&&t.status==='blocked'&&['resume','Turnirni davom ettirish'],
  mine(t)&&(reg||t.status==='running'&&!myGame(t))&&['leave',reg?'Juftlikdan chiqish':'Turnirdan chiqish','r'],(adm()&&(reg||t.status==='blocked')||reg&&t.by===uid())&&['cancel','Turnirni bekor qilish','r']].filter(Boolean);
 let h=(V.menu?'<div class="pvm">'+it.map(x=>B(x[0],x[1],x[2]||'',t.id)).join('')+'</div>':'')+meBox(t);
 h+='<div class="seg">'+seg('tab',[['jad',reg?'Juftliklar':'Jadval'],['nat','Natijalar'],['jon','Jonli'],['chat','Chat']],V.tab)+'</div>'+(V.tab==='nat'?tabResults(t,d):V.tab==='jon'?tabLive(t,d):V.tab==='chat'?tabChat(d):tabTable(t));
 return {top:head(t.name,'','<button type="button" class="b" data-pv="menu" aria-label="Boshqa amallar" aria-expanded="'+!!V.menu+'"><svg width="20" height="6" viewBox="0 0 20 6" fill="#fff" aria-hidden="true"><circle cx="3" cy="3" r="2.2"/><circle cx="10" cy="3" r="2.2"/><circle cx="17" cy="3" r="2.2"/></svg></button>'),body:h,foot:V.tab==='chat'?'<div class="f" style="max-width:596px;margin:0 auto"><input id="pvMsg" class="gr" maxlength="200" placeholder="Xabar yozing" aria-label="Xabar yozing" autocomplete="off">'+B('say','Yuborish','g',t.id)+'</div>':''};
}
// ---------- sherik tanlash
function mateList(){
 const t=ev(V.tid);if(!t)return '';const busy=new Set(t.teams.flatMap(p=>p.players.map(x=>x.uid))),fr=new Set((state()?.friends||[]).map(p=>String(p.uid))),all=new Map(),q=V.q.trim().toLowerCase(),myElo=Number((state()?.players||[]).find(p=>String(p.uid)===uid())?.elo||state()?.me?.elo)||1000;
 for(const p of [...(state()?.friends||[]),...(state()?.players||[])])if(!p.bot&&p.uid!=null)all.set(String(p.uid),{...all.get(String(p.uid)),...p,uid:String(p.uid)});
 const l=[...all.values()].filter(p=>p.uid!==uid()&&!busy.has(p.uid)&&!(state()?.blocked||[]).map(String).includes(p.uid)&&/^\d+$/.test(p.uid)&&(String(p.name).toLowerCase().includes(q)||p.uid.includes(q))).sort((a,b)=>fr.has(b.uid)-fr.has(a.uid)).slice(0,40);
 return l.map(p=>'<div class="f pvw"><span class="s">'+av(p)+'</span><div class="gr"><b>'+E(p.name)+'</b><div class="m">'+(p.elo||'—')+(p.elo?' · juftlik o‘rtachasi '+Math.round((Number(p.elo)+myElo)/2):'')+(fr.has(p.uid)?' · do‘st':'')+'</div></div>'+B('invite','Taklif','g',p.uid)+'</div>').join('')||'<div class="em">'+(q?'Bunday o‘yinchi topilmadi':'Hozir taklif qilish uchun o‘yinchi yo‘q. Turnirni «Ulashish» orqali do‘stingizga yuboring.')+'</div>';
}
function pageMate(){return {top:head('Sherik topish','ev'),body:B('auto','Tizim topib bersin','w g',V.tid)+'<div class="m" style="margin:6px 2px 10px">Reytingi yaqin sherik topiladi. Hozir bo‘lmasa, kutib turasiz.</div>'+(ev(V.tid)&&mySeat(ev(V.tid))?'':B('seat','Stol ochib kutish','w',V.tid)+'<div class="m" style="margin:6px 2px 14px">Kim birinchi qo‘shilsa, o‘sha sherigingiz bo‘ladi.</div>')+'<div id="pvSeats">'+(ev(V.tid)?seats(ev(V.tid),50):'')+'</div><label for="pvQ" style="margin-top:2px">Yoki o‘zingiz chaqiring: ism yoki ID</label><input id="pvQ" autocomplete="off" value="'+E(V.q)+'"><div id="pvMates" style="margin-top:10px">'+mateList()+'</div>',foot:''};}
// ---------- admin: yaratish
function prev(){const p=+F.prize,n=+F.places;if(!(Number.isInteger(p)&&p>0&&SHARE[n]))return '';return shares(p,n).map((x,i)=>'<div class="f" style="padding:5px 0;border-top:1px solid #2a2f6b"><b class="gr">'+(i+1)+'-o‘rin</b><b>'+coin(x)+'</b><span class="m">har biriga</span></div>').join('');}
function pageNew(){
 const inp=(id,k,l,x)=>'<div class="gr"><label for="'+id+'">'+l+'</label><input id="'+id+'" data-f="'+k+'" value="'+E(F[k])+'" '+(x||'inputmode="numeric"')+'></div>',ar=F.kind==='arena',ug=F.game==='ug',rec=F.rep==='1',row=h=>'<div class="f" style="align-items:flex-end">'+h+'</div>';
 const days=Array.from({length:7},(_,i)=>[i,i===0?'Bugun':i===1?'Ertaga':WD[new Date(NOW()+UZ+i*DAY).getUTCDay()]]);
 return {top:head('Yangi juftlik turniri'),body:'<label style="margin-top:2px">O‘yin turi</label><div class="ch">'+seg('set',[['game:sh','Shashka'],['game:ug','Ugolki']],'game:'+F.game)+'</div><label>O‘yin tizimi</label><div class="ch">'+seg('set',[['kind:swiss','Swiss'],['kind:arena','Arena']],'kind:'+F.kind)+'</div>'+(ar?'<div class="m" style="margin-top:6px">Har kim alohida o‘ynaydi, ikki sherikning ochkosi qo‘shiladi.</div>':'')+inp('pvN','name','Nomi','maxlength="60"')+(adm()?'<label>Takrorlanishi</label><div class="ch">'+seg('set',[['rep:0','Bir marta'],['rep:1','Doimiy']],'rep:'+F.rep)+'</div>':'')
  +(rec?'<label>Qaysi kunlari</label><div class="ch" style="gap:5px">'+RD.map(d=>'<button type="button" class="b '+(F.days.includes(d)?'on':'')+'" aria-pressed="'+F.days.includes(d)+'" aria-label="'+WD[d]+'" style="flex:1 1 0!important;padding:0!important" data-pv="wd" data-x="'+d+'">'+DS[d]+'</button>').join('')+'</div><div class="ch" style="margin-top:6px">'+seg('wds',[['1234560','Har kuni'],['12345','Ish kunlari'],['60','Dam olish kunlari']],RD.filter(d=>F.days.includes(d)).join(''))+'</div>'
   :'<label>Kuni</label><div class="ch">'+seg('set',days.map(d=>['day:'+d[0],d[1]]),'day:'+F.day)+'</div>')+row(inp('pvT','time','Boshlanish soati (Toshkent)','type="time"')+(ar?inp('pvD','dur','Davomiyligi, daqiqa'):inp('pvR','rounds','Turlar soni (3–11)')))+(ug?'<label>O‘yin vaqti</label><div class="ch">'+seg('set',UTC.map(x=>['ugtc:'+x,x]),'ugtc:'+F.ugtc)+'</div>':row(inp('pvM','min','O‘yin vaqti, daqiqa','inputmode="decimal"')+inp('pvS','sec','Yurishga soniya'))+'<label>Pozitsiya</label><div class="ch">'+seg('set',[['pos:std','Standart'],['pos:idf','IDF 780']],'pos:'+F.pos)+'</div><label>Berserk</label><div class="ch">'+seg('set',[['berserk:0','Yo‘q'],['berserk:1','Bor']],'berserk:'+(+F.berserk))+'</div>')+'<label>Ketma-ket g‘alabaga ikki barobar ochko</label><div class="ch">'+seg('set',[['fire:0','Yo‘q'],['fire:1','Bor']],'fire:'+(+F.fire))+'</div>'+row(inp('pvP','prize','Sovrin, tanga')+inp('pvK','places','Nechta o‘ringa (1–10)'))+'<div id="pvPrev" style="margin-top:6px">'+prev()+'</div><div style="margin-top:14px">'+B('make',V.busy?'Saqlanmoqda…':rec?'Doimiy turnirni saqlash':'Turnirni yaratish','w g')+(rec?'<div class="m" style="margin-top:8px">Har safar boshlanishidan 1 kun oldin ro‘yxat o‘zi ochiladi, guruhlarga e’lon 1 soat oldin ketadi. Nomiga #1, #2 qo‘shiladi.</div>':'')+'</div>'+recList(),foot:''};
}
// Doimiy juftlik turnirlari ro'yxati: to'xtatish, keyingisini o'tkazib yuborish, o'chirish
function recList(){
 if(!RL||!RL.length)return '';
 return '<div class="h" style="margin:20px 0 4px;font-size:16px">Doimiy juftlik turnirlari</div>'+RL.map(r=>{
  const at=f2(r.hh)+':'+f2(r.mm),d=r.next?new Date(r.next+UZ):null,nx=d?dayName(r.next)+(/^\d/.test(dayName(r.next))?', '+WD[d.getUTCDay()].toLowerCase():'')+', '+at:'';
  return '<div class="pvk"><div class="pvi"><b>'+E(r.name)+'</b><div class="m">'+(r.days.length===7?'Har kuni':RD.filter(x=>r.days.includes(x)).map(x=>DS[x]).join(', '))+' '+at+' · '+(r.game==='ug'?'Ugolki · ':'')+(r.kind==='arena'?'Arena':'Swiss')+' · '+E(r.tc)+(r.prize?' · '+num(r.prize)+' tanga':'')+'</div><div class="'+(r.pause||r.skip?'no':'li')+'" style="font-size:13px;margin:2px 0 10px">'+(r.pause?'To‘xtatilgan':r.skip?'Keyingisi o‘tkazib yuboriladi: '+nx:'Keyingisi: '+nx)+'</div><div class="f">'+B('rec',r.pause?'Davom ettirish':'To‘xtatish','gr','pause|'+r.id)+(r.pause?'':B('rec',r.skip?'Qaytarish':'O‘tkazib yuborish','gr','skip|'+r.id))+B('rec','O‘chirish','gr r','del|'+r.id)+'</div></div></div>';}).join('');
}
window.spPairRec=function(l){RL=(l||[]).filter(r=>r.pair);if(V.on&&V.scr==='new'){redraw();}};
function redraw(){const sc=$('spPair')?.querySelector('.sc'),y=sc?sc.scrollTop:0,a=document.activeElement;if(a?.tagName==='INPUT'&&$('spPair')?.contains(a))return;shown='';render();if(sc)sc.scrollTop=y;}
function make(){
 if(V.busy)return;if(!adm())F.rep='0';
 const ug=F.game==='ug',rec=F.rep==='1',tm=/^(\d{1,2}):(\d{2})$/.exec(F.time),day=Math.floor((NOW()+UZ)/DAY)*DAY-UZ+F.day*DAY,startAt=tm?day+(+tm[1]*60+ +tm[2])*60000:0,min=Number(String(F.min).replace(',','.')),sec=+F.sec,n=x=>Number.isInteger(+x)&&String(x).trim()!=='';
 const bad=!F.name.trim()?'Turnir nomini yozing':!tm?'Boshlanish soatini tanlang':rec&&!F.days.length?'Kamida bitta kunni tanlang':!rec&&startAt<NOW()+60000?'Bu vaqt o‘tib ketgan. Keyinroq soatni tanlang':!ug&&!(min>=0&&min<=180&&String(F.min).trim()!=='')?'O‘yin vaqtini 0 dan 180 daqiqagacha yozing':!ug&&!(n(F.sec)&&sec>=0&&sec<=60)?'Qo‘shimcha soniya 0 dan 60 gacha bo‘lsin':F.kind==='swiss'&&!(n(F.rounds)&&+F.rounds>=3&&+F.rounds<=11)?'Turlar soni 3 dan 11 gacha bo‘lsin':F.kind==='arena'&&!(n(F.dur)&&+F.dur>=10&&+F.dur<=300)?'Arena 10 dan 300 daqiqagacha bo‘lsin':!(n(F.prize||'0')&&+F.prize>=0)?'Sovrinni butun son bilan yozing':+F.prize&&!SHARE[+F.places]?'Sovrinli o‘rinlar 1 dan 10 gacha bo‘lsin':'';
 if(bad)return note(bad,true);
 V.busy=true;V.req='pair-'+NOW();const r=V.req;setTimeout(()=>{if(V.busy&&V.req===r){V.busy=false;note('Server javobi kelmadi. Ulanishni tekshirib, ro‘yxatni yangilang.',true);}},15000);
 send({type:rec?'lbPairRec':'lbPairCreate',requestId:r,game:F.game,recDays:F.days,time:F.time,kind:F.kind,name:F.name.trim(),startAt,tc:ug?F.ugtc:min+'+'+sec,rounds:+F.rounds,duration:+F.dur,pos:ug?'std':F.pos,prize:+F.prize||0,places:+F.places||0,berserk:!ug&&!!F.berserk,fire:!!F.fire});note('');
}
function pageGrp(){
 const g=V.groups,an=V.gm==='ann';return {top:head(an?'E’lon qilish':'Guruhga yuborish','ev'),body:(an?'<div class="pvk"><div class="pvi"><b>Bot a’zolari</b><div class="m" style="margin:3px 0 10px">'+(g?V.members+' kishiga':'Hammaga')+' bot orqali shaxsiy taklif boradi</div>'+B('invall','A’zolarga yuborish','w p')+'</div></div><b>Guruhlar va kanal</b>':'')+(!g?'<div class="em">Guruhlar yuklanmoqda…</div>':!g.length?'<div class="em">Bot admin bo‘lgan guruh topilmadi</div>':'<div class="m" style="margin:4px 0">'+(an?'Rasmli e’lon':'Shohsupa rasmi')+' yuboriladigan joylarni belgilang</div>'+g.map(x=>'<div class="f pvw"><span class="gr">'+E(x.title)+'</span>'+(x.sent?'<span class="ok">Yuborilgan</span>':B('pick',V.pick[x.id]?'Tanlandi':'Tanlash',V.pick[x.id]?'p':'',x.id))+'</div>').join('')),foot:g?.length?B('sendgrp','Yuborish','w g'):''};
}

// ---------- chizish: faqat o'zgargan bo'lak almashtiriladi, yozayotgan maydon saqlanadi
function put(el,h){if(el.__h!==h){el.innerHTML=h;el.__h=h;return true;}return false;}
let shown='';
function render(){
 if(!V.on)return;let ov=$('spPair');
 if(!ov){ov=document.createElement('div');ov.id='spPair';ov.className='pvx';ov.setAttribute('role','dialog');ov.setAttribute('aria-label','Juftliklar turniri');ov.innerHTML='<div class="top"></div><div class="sc"><div class="nt" aria-live="polite"></div><div class="bdy"></div></div><div class="ft"></div>';document.body.append(ov);shown='';}
 const key=V.scr+V.tid+V.tab,same=key===shown,sc=ov.querySelector('.sc'),body=ov.querySelector('.bdy');
 const low=sc.scrollHeight-sc.scrollTop-sc.clientHeight<60;
 put(ov.querySelector('.nt'),V.note?'<div class="note '+(V.bad?'no':'')+'">'+E(V.note)+'</div>':'');
 // Forma va qidiruvda kiritish davom etayotganda sahifa qayta chizilmaydi
 if(same&&V.scr==='mate'){const l=$('pvMates');if(l)put(l,mateList());const k=$('pvSeats'),t=ev(V.tid);if(k&&t)put(k,seats(t,50));return;}
 if(same&&V.scr==='new'&&ov.contains(document.activeElement)&&document.activeElement.tagName==='INPUT')return;
 const p=V.scr==='mate'?pageMate():V.scr==='new'?pageNew():V.scr==='grp'?pageGrp():pageEv();
 put(ov.querySelector('.top'),p.top);
 const ch=put(body,p.body);put(ov.querySelector('.ft'),p.foot);
 if(!same){const chat=V.scr==='ev'&&V.tab==='chat',sg=body.querySelector('.seg');const old=shown;shown=key;if(chat)sc.scrollTop=sc.scrollHeight;else if(!(V.scr==='ev'&&old.startsWith('ev'+V.tid)&&sg))sc.scrollTop=0;}
 else if(ch&&V.tab==='chat'&&V.scr==='ev'&&low)sc.scrollTop=sc.scrollHeight;
}
function note(x,bad){V.note=x||'';V.bad=!!bad;V.noteAt=NOW();render();if(x)$('spPair')?.querySelector('.sc').scrollTo({top:0});}
function close(){V.on=false;$('spPair')?.remove();shown='';}
function poll(force){if(!V.on||V.scr!=='ev'||!V.tid||document.hidden||$('rcFrameOv'))return;const gap=V.tab==='jon'?2000:V.tab==='chat'?2500:6000;if(!force&&NOW()-lastPoll<gap)return;lastPoll=NOW();cmd('lbPairDetail',V.tid);}
function show(scr,tid,tab){V.on=true;V.menu=false;V.scr=scr;if(tid!=null&&tid!==V.tid){V.tid=tid;V.rd=0;V.det={};}if(tab)V.tab=tab;V.note='';V.sent=false;render();poll(true);}
window.spPairOpen=function(id,manage){
 if(!data())return;const act=window.spPairCards()[0];
 if(id)return show('ev',id,'jad');
 if(manage&&adm()&&!act)return window.spPairNew();
 const t=act||window.spPairCards('fin')[0];if(t)show('ev',t.id,'jad');
};
window.spPairNew=function(){if(!data())return;F=F||form();if(!adm()){F.rep='0';if(!(+F.prize>=100))F.prize='100';if(!(+F.places>0))F.places='3';return show('new','');}if(window.spPairCards().some(x=>!x.rec&&!x.by))F.rep='1';send({type:'lbRecList'});show('new','');}; // bir martalik turnir ketayotganda faqat doimiysi ochiladi (server ham tekshiradi)
window.spPairMsg=function(m){
 if(!m.detail){const ov=$('spPair');for(const n of ov?[ov.querySelector('.bdy'),ov.querySelector('.ft')]:[])if(n.querySelector('button')&&V.scr!=='new'&&V.scr!=='mate')n.__h=null;} // «Yuborilmoqda…» yozuvi qolib ketmasin
 if(m.detail){if(m.tid===V.tid){V.det=m.detail;render();}return;}
 if(m.action==='lbPairDetail')return;
 if(m.action==='lbPairCreate'){if(m.requestId!==V.req)return;V.busy=false;if(!m.error){F=null;show('ev',m.tid,'jad');return note('Turnir yaratildi.');}}
 if(m.action==='lbPairRec'){if(m.requestId!==V.req)return;V.busy=false;if(!m.error){F=form();F.rep='1';shown='';document.activeElement?.blur?.();return note('Doimiy juftlik turniri saqlandi.');}}
 if(m.note){V.pick={};note(m.note);return cmd('lbPairGroups',m.tid,{mode:'ann'});}
 if(m.groups){V.groups=m.groups;V.members=m.members||0;return render();}
 if(m.sent){V.scr='ev';return note(m.sent+' ta joyga yuborildi.');}
 if(m.error&&!V.on){window.lbToast?window.lbToast(m.error):alert(m.error);return;}
 const ok={lbPairCancelEvent:'Turnir bekor qilindi.',lbPairResume:'Turnir davom ettirildi.',lbPairInvite:'Taklif yuborildi. Sherigingiz 5 daqiqa ichida javob berishi kerak.',lbPairLeave:'Juftlikdan chiqdingiz.',lbPairKick:'Juftlik chiqarildi.',lbPairSeat:'Stol ochildi. Kimdir sherik bo‘lsa, juftligingiz tayyor bo‘ladi.',lbPairSit:'Juftligingiz tayyor.',lbPairAuto:ev(m.tid)&&mine(ev(m.tid))?'Sherik topildi. Juftligingiz tayyor.':'Sherik qidirilmoqda. Topilsa, xabar keladi.'}[m.action]||'';
 if(['lbPairInvite','lbPairSit','lbPairSeat','lbPairAuto'].includes(m.action)&&!m.error)V.scr='ev';
 if(m.action==='lbPairPodium'&&m.error)V.busy=false;
 note(m.error||ok,!!m.error);tick();
};
const share=id=>{const t=ev(id),bot=(window.TG_APP_LINK||'https://t.me/DraughtsPRObot/play').replace(/\/$/,''),url=bot+'?startapp=pt_'+id,txt=(t?.name||'Juftlik turniri')+' — juftliklar turniri. Sherik bo‘lib o‘ynaymiz!',w=window.Telegram?.WebApp;
 if(w?.initData&&w.openTelegramLink)return w.openTelegramLink('https://t.me/share/url?url='+encodeURIComponent(url)+'&text='+encodeURIComponent(txt));
 navigator.clipboard?.writeText(url).then(()=>{V.sent=true;render();}).catch(()=>note(url));};
document.addEventListener('click',function(e){
 const b=e.target.closest?.('.pvx [data-pv]');if(!b)return;e.preventDefault();e.stopPropagation();
 const a=b.dataset.pv,x=b.dataset.x||'',[p,q]=x.split('|');
 if(a==='menu'){V.menu=!V.menu;render();if(V.menu)$('spPair')?.querySelector('.sc').scrollTo({top:0});return;}
 V.menu=false;
 if(a==='back'){if(V.scr==='mate'||V.scr==='grp'){V.scr='ev';V.note='';return render();}return close();}
 if(a==='open')return show('ev',p,q);
 if(a==='kick'){const w=ev(V.tid)?.teams.find(k=>k.id===x);if(w&&confirm(w.players.map(u=>u.name).join(' va ')+' turnirdan chiqarilsinmi? Ular bu turnirga qayta yozila olmaydi.'))cmd('lbPairKick',V.tid,{team:x});return;}if(a==='new')return window.spPairNew();
 if(a==='tab'){V.tab=x;V.note='';render();return poll(true);}if(a==='rd'){V.rd=+x;return render();}if(a==='nm'){V.nm=x;return render();}
 if(a==='mate'){V.q='';return show('mate',x);}
 if(a==='go'){LB()?.go(x);under();return;}
 if(a==='yes'||a==='no')return cmd('lbPairRespond',p,{id:q,accept:a==='yes'});if(a==='undo')return cmd('lbPairCancel',p,{id:q});
 if(a==='seat')return cmd('lbPairSeat',x);if(a==='auto')return cmd('lbPairAuto',x);if(a==='unseat')return cmd('lbPairUnseat',x);if(a==='sit'){V.tid=p;return cmd('lbPairSit',p,{uid:q});}
 if(a==='invite'){b.textContent='Yuborildi';return cmd('lbPairInvite',V.tid,{uid:x});}
 if(a==='leave'){if(confirm('Juftlikdan chiqasizmi? Sherigingiz ham ro‘yxatdan chiqadi.'))cmd('lbPairLeave',x);return;}
 if(a==='cancel'){if(confirm('Turnir bekor qilinsinmi?'))cmd('lbPairCancelEvent',x);return;}
 if(a==='resume')return cmd('lbPairResume',x);if(a==='bell')return cmd('lbPairRemind',x);if(a==='share')return share(x);
 if(a==='say'){const i=$('pvMsg'),v=i?.value.trim();if(!v)return i?.focus();cmd('lbPairChat',V.tid,{text:v});i.value='';return;}
 if(a==='del'){if(confirm('Xabar o‘chirilsinmi?'))cmd('lbPairChatDel',V.tid,{mid:x});return;}
 if(a==='set'){const [k,v]=x.split(':');F[k]=k==='day'?+v:k==='berserk'||k==='fire'?v==='1':v;if(k==='kind'){F.berserk=F.fire=v==='arena';F.min=v==='arena'?'3':'5';F.sec=v==='arena'?'2':'3';}document.activeElement?.blur?.();shown='';const sc=$('spPair').querySelector('.sc'),y=sc.scrollTop;render();sc.scrollTop=y;return;}
 if(a==='wd'){const d=+x;F.days=F.days.includes(d)?F.days.filter(y=>y!==d):[...F.days,d];document.activeElement?.blur?.();return redraw();}
 if(a==='wds'){F.days=[...x].map(Number);document.activeElement?.blur?.();return redraw();}
 if(a==='rec'){if(p==='del'&&!confirm('Doimiy turnir o‘chirilsinmi? Ochilgan turnirlar qoladi.'))return;return send({type:'lbRecAct',act:p,id:q});}
 if(a==='make')return make();
 if(a==='grp'){V.gm='pod';V.scr='grp';V.groups=null;V.pick={};render();return cmd('lbPairGroups',V.tid);}
 if(a==='ann'){V.gm='ann';V.groups=null;V.pick={};show('grp',x);return cmd('lbPairGroups',x,{mode:'ann'});}
 if(a==='invall'){if(confirm('Turnir taklifi botdagi '+(V.members||'barcha')+' a’zoga yuborilsinmi?')){b.textContent='Yuborilmoqda…';cmd('lbPairInviteAll',V.tid);}return;}
 if(a==='pick'){V.pick[x]=!V.pick[x];return render();}
 if(a==='sendgrp'){const ids=Object.keys(V.pick).filter(k=>V.pick[k]);if(!ids.length)return note('Kamida bitta guruhni tanlang',true);b.textContent='Yuborilmoqda…';return cmd(V.gm==='ann'?'lbPairAnnounce':'lbPairPodium',V.tid,{ids});}
},true);
document.addEventListener('input',function(e){const i=e.target;if(i.id==='pvQ'){V.q=i.value;const l=$('pvMates');if(l)put(l,mateList());}else if(i.dataset?.f&&F&&i.closest('#spPair')){F[i.dataset.f]=i.value;const p=$('pvPrev');if(p)p.innerHTML=prev();if(V.note){V.note='';put($('spPair').querySelector('.nt'),'');}}});
document.addEventListener('keydown',function(e){if((e.key==='Enter'||e.key===' ')&&e.target.matches?.('.pvx [role=button]')){e.preventDefault();e.target.click();}else if(e.target.id==='pvMsg'&&e.key==='Enter'){e.preventDefault();$('spPair').querySelector('[data-pv=say]')?.click();}else if(e.key==='Escape'&&V.on&&!$('rcFrameOv'))close();});

// ---------- har soniyada: sanoqlar, taklif bildirishnomasi, admin tugmasi
let linked=false;
// Havola orqali kelgan odam avval tashqi kartani (vaqt, sovrin) ko'radi; ro'yxat ochilmasa — turnir sahifasi
function openCard(id){
 const t=ev(id);if(!t||t.status!=='reg'||!window.lbNav)return show('ev',id,'jad');
 let n=0;window.lbNav.open('t');const k=setInterval(()=>{const b=document.querySelector('#tlKinds [data-kind=pair]');if(b){clearInterval(k);b.click();}else if(++n>25){clearInterval(k);show('ev',id,'jad');}},200);
}
// Ugolki doskasi (mxOv) turnir sahifasi ustida ko'rinsin
function under(){const o=$('spPair');if(o)o.style.display=$('mxOv')?'none':'';}
new MutationObserver(under).observe(document.body||document.documentElement,{childList:true});
function tick(){
 under();const d=data();
 if(!d){$('spPairNotice')?.remove();if(V.on&&V.scr!=='new')close();return;}
 if(!linked){let sp='';try{sp=window.Telegram?.WebApp?.initDataUnsafe?.start_param||new URLSearchParams(location.search).get('tgWebAppStartParam')||'';}catch(e){}linked=true;const m=/^pt_([a-z0-9]{10,24})$/.exec(sp);let done=false;try{done=sessionStorage.getItem('pvLink')===sp;sessionStorage.setItem('pvLink',sp);}catch(e){}if(m&&!done&&!/[?&]room=/.test(location.search)&&ev(m[1]))openCard(m[1]);}
 if(V.note&&!V.bad&&NOW()-V.noteAt>6000)V.note='';
 render();poll();
 document.querySelectorAll('.pvx [data-left]').forEach(n=>{n.textContent=left(+n.dataset.left-NOW());});
 document.querySelectorAll('#spPair [data-clk]').forEach(n=>{const v=+n.dataset.clk-(NOW()-lastPoll);n.textContent=clk(v);});
 const inc=d.inbox.find(i=>i.to===uid()&&i.expiresAt>NOW()),busy=$('rcFrameOv')||$('mxOv');let n=$('spPairNotice');
 if(inc&&!busy&&!(V.on&&V.scr==='ev'&&V.tid===inc.tid)){if(!n){n=document.createElement('div');n.id='spPairNotice';n.className='pvx';n.setAttribute('role','alert');document.body.append(n);}put(n,'<div style="margin-bottom:8px"><b>'+E(inc.fromName)+'</b> sizni juftlik turniriga sherik qilib chaqirdi: '+E(inc.tname)+'</div><div class="f">'+B('yes','Qabul qilish','g gr',inc.tid+'|'+inc.id)+B('no','Rad etish','gr',inc.tid+'|'+inc.id)+B('open','Ochish','t',inc.tid+'|jad')+'</div>');}else n?.remove();
}
window.spPairMountAdmin=function(host){if(!adm()||!data()){host.replaceChildren();return;}host.className='pvx';put(host,B('new','Juftlik turniri yaratish / boshqarish','w p'));};
setInterval(()=>{try{tick();}catch(e){console.error('[juftlik]',e);}},1000);tick();
})();
