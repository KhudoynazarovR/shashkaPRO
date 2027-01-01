"use strict";
const $=id=>document.getElementById(id),DIRS=[[-1,-1],[-1,1],[1,-1],[1,1]],ins=(r,c)=>r>=0&&r<8&&c>=0&&c<8;
const sq=i=>'abcdefgh'[i&7]+(8-(i>>3)),fmt=m=>m.path.map(sq).join(m.caps.length?'x':'-');
/* ---------- i18n ---------- */
const K='new undo redo hint flip resign draw analyze play settings editor copy imp exp clear reset start think turnW turnB winW winB drw tap ok no'.split(' ');
const L={uz:`Yangi o'yin|Orqaga|Oldinga|Maslahat|Aylantirish|Taslim|Durang|Tahlil|O'yin|Sozlamalar|Muharrir|Nusxa|Import|Eksport|Tozalash|Boshlang'ich|Shundan o'ynash|AI o'ylamoqda…|Oq yuradi|Qora yuradi|Oq g'alaba qozondi|Qora g'alaba qozondi|Durang|Yana bosing|Durang qabul qilindi|AI rad etdi`,
ru:`Новая игра|Назад|Вперёд|Подсказка|Повернуть|Сдаться|Ничья|Анализ|Игра|Настройки|Редактор|Копировать|Импорт|Экспорт|Очистить|Сброс|Играть отсюда|ИИ думает…|Ход белых|Ход чёрных|Победили белые|Победили чёрные|Ничья|Нажмите ещё раз|Ничья принята|ИИ отказал`,
en:`New game|Undo|Redo|Hint|Flip|Resign|Draw|Analyze|Play|Settings|Editor|Copy|Import|Export|Clear|Reset|Play from here|AI thinking…|White to move|Black to move|White wins|Black wins|Draw|Tap again|Draw accepted|AI declined`,
tr:`Yeni oyun|Geri|İleri|İpucu|Çevir|Terk|Berabere|Analiz|Oyun|Ayarlar|Editör|Kopyala|İçe aktar|Dışa aktar|Temizle|Başlangıç|Buradan oyna|Yapay zekâ düşünüyor…|Beyaz oynar|Siyah oynar|Beyaz kazandı|Siyah kazandı|Berabere|Tekrar dokunun|Beraberlik kabul edildi|Yapay zekâ reddetti`,
kk:`Жаңа ойын|Артқа|Алға|Кеңес|Айналдыру|Берілу|Тең|Талдау|Ойын|Баптаулар|Редактор|Көшіру|Импорт|Экспорт|Тазалау|Бастапқы|Осыдан ойнау|ЖИ ойлануда…|Ақ жүреді|Қара жүреді|Ақ жеңді|Қара жеңді|Тең|Қайта басыңыз|Тең қабылданды|ЖИ бас тартты`,
ky:`Жаңы оюн|Артка|Алдыга|Кеңеш|Айландыруу|Багынуу|Тең|Анализ|Оюн|Жөндөөлөр|Редактор|Көчүрүү|Импорт|Экспорт|Тазалоо|Баштапкы|Ушундан ойноо|ЖИ ойлонуп жатат…|Ак жүрөт|Кара жүрөт|Ак жеңди|Кара жеңди|Тең|Кайра басыңыз|Тең кабыл алынды|ЖИ баш тартты`,
tg:`Бозии нав|Бозгашт|Ба пеш|Маслиҳат|Чарх задан|Таслим|Мусовӣ|Таҳлил|Бозӣ|Танзимот|Муҳаррир|Нусха|Воридот|Содирот|Тоза кардан|Ибтидоӣ|Аз ин ҷо бозӣ|ЗС фикр мекунад…|Сафед мегардад|Сиёҳ мегардад|Сафед бурд|Сиёҳ бурд|Мусовӣ|Боз пахш кунед|Мусовӣ қабул шуд|ЗС рад кард`};
const T=k=>(L[S.lang]||L.en).split('|')[K.indexOf(k)];
/* ---------- settings ---------- */
let S={lang:'uz',lvl:'2',mode:'ai',col:'w',tc:'300+3',th:'edeon',ps:'img',theme:'auto',co:true,dots:true,hl:true,mc:true,snd:true,open:'std',mm:false,km:'♛',bw:'100',pz:'90'};
try{Object.assign(S,JSON.parse(localStorage.getItem('sp_s2')||'{}'))}catch(e){}
if(!/^(classic|green|blue|gray|walnut|purple|sand|ocean|rose|olive|photo|edeon)$/.test(S.th))S.th='edeon';
const TG=window.Telegram&&Telegram.WebApp;
if(TG){try{
 const qq=new URLSearchParams(location.search), pp=(TG.initDataUnsafe||{}).start_param;
 let notified=false; window.spNativeReady=function(){if(notified)return;notified=true;try{TG.ready()}catch(e){}};
 if(TG.initData&&!window.SP_WEB&&!pp&&!qq.get('room')&&!qq.get('t')&&!qq.get('s')&&!qq.get('f')&&!qq.get('emb')&&!qq.get('pad')){setTimeout(window.spNativeReady,2500)}else window.spNativeReady();
 TG.expand();if(TG.disableVerticalSwipes)TG.disableVerticalSwipes();
 if(window.spTgColors)window.spTgColors();else{TG.setHeaderColor&&TG.setHeaderColor('bg_color');TG.setBackgroundColor&&TG.setBackgroundColor('bg_color')}}catch(e){}}
const hap=t=>{try{TG&&TG.HapticFeedback&&TG.HapticFeedback.impactOccurred(t)}catch(e){}};
const sv=()=>{try{localStorage.setItem('sp_s2',JSON.stringify(S))}catch(e){}};
if(!S.v2){S.ps='img';S.pz='90';S.v2=1;sv()}if(!S.v3){S.th='edeon';S.v3=1;sv()}if(!(+S.pz>=90)){S.pz='90';sv()}/* tosh kattaligi hamma telefonda bir xil: eski kichik qiymat (60-85) tuzatiladi */
let ST={w:0,l:0,d:0};try{Object.assign(ST,JSON.parse(localStorage.getItem('sp_st')||'{}'))}catch(e){}
const svs=()=>{try{localStorage.setItem('sp_st',JSON.stringify(ST))}catch(e){}};
/* ---------- rules: Russian draughts ---------- */
function init(){const b=Array(64).fill(0);for(let r=0;r<8;r++)for(let c=0;c<8;c++)if((r+c)%2){if(r<3)b[r*8+c]=-1;else if(r>4)b[r*8+c]=1}return b}
function capsFrom(b,from){
 const p=b[from],s=Math.sign(p),out=[];b[from]=0;
 const dfs=(pos,k,caps,path,o)=>{
  const r=pos>>3,c=pos&7;let found=false;
  for(const[dr,dc]of DIRS){
   if(!k){
    const lr=r+2*dr,lc=c+2*dc;if(!ins(lr,lc))continue;
    const m=(r+dr)*8+c+dc,l=lr*8+lc;
    if(b[m]*s<0&&!caps.includes(m)&&b[l]===0){found=true;dfs(l,(s>0&&lr===0)||(s<0&&lr===7),[...caps,m],[...path,l],o)}
   }else{
    let nr=r+dr,nc=c+dc;
    while(ins(nr,nc)&&b[nr*8+nc]===0){nr+=dr;nc+=dc}
    if(!ins(nr,nc))continue;
    const m=nr*8+nc;if(b[m]*s>=0||caps.includes(m))continue;
    const lands=[];let lr=nr+dr,lc=nc+dc;
    while(ins(lr,lc)&&b[lr*8+lc]===0){lands.push(lr*8+lc);lr+=dr;lc+=dc}
    if(!lands.length)continue;found=true;
    const rs=lands.map(l=>{const oo=[];const e=dfs(l,true,[...caps,m],[...path,l],oo);return{oo,e}});
    const any=rs.some(x=>x.e);rs.forEach(x=>{if(!any||x.e)o.push(...x.oo)});
   }
  }
  if(!found&&caps.length)o.push({path,caps,pk:k});
  return found};
 dfs(from,Math.abs(p)===2,[],[from],out);b[from]=p;return out}
function simple(b,from){
 const p=b[from],s=Math.sign(p),r=from>>3,c=from&7,o=[];
 if(Math.abs(p)===2){for(const[dr,dc]of DIRS){let nr=r+dr,nc=c+dc;while(ins(nr,nc)&&!b[nr*8+nc]){o.push({path:[from,nr*8+nc],caps:[]});nr+=dr;nc+=dc}}}
 else for(const dc of[-1,1]){const nr=r-s,nc=c+dc;if(ins(nr,nc)&&!b[nr*8+nc])o.push({path:[from,nr*8+nc],caps:[]})}
 return o}
function legal(b,side){const cs=[];for(let i=0;i<64;i++)if(b[i]*side>0)cs.push(...capsFrom(b,i));if(cs.length)return cs;
 const ms=[];for(let i=0;i<64;i++)if(b[i]*side>0)ms.push(...simple(b,i));return ms}
function apply(b,m){const n=b.slice(),f=m.path[0],t=m.path[m.path.length-1];let p=n[f];n[f]=0;m.caps.forEach(x=>n[x]=0);
 if(Math.abs(p)===1&&(m.pk||(p>0&&t>>3===0)||(p<0&&t>>3===7)))p*=2;n[t]=p;return n}
/* ---------- AI: iterative deepening alpha-beta + TT ---------- */
function ev(b){let s=0;for(let i=0;i<64;i++){const p=b[i];if(!p)continue;const r=i>>3,c=i&7,w=p>0;
 const v=Math.abs(p)===2?330:100+(w?7-r:r)*6+(c>1&&c<6?4:0)+((w&&r===7)||(!w&&r===0)?8:0);s+=w?v:-v}return s}
let nodes=0,deadline=0;const TT=new Map();
function ab(b,side,d,al,be,ply){
 if((++nodes&1023)===0&&Date.now()>deadline)throw 0;
 const ms=legal(b,side);if(!ms.length)return-9000+ply;
 if(ply>60||(d<=0&&!ms[0].caps.length))return side*ev(b);
 const key=side+b.join(''),e=TT.get(key);
 if(e&&e.d>=d){if(e.f===0||(e.f===1&&e.v>=be)||(e.f===2&&e.v<=al))return e.v}
 const a0=al;let best=-1e9;
 for(const m of ms){const v=-ab(apply(b,m),-side,d-1,-be,-al,ply+1);if(v>best)best=v;if(v>al)al=v;if(al>=be)break}
 TT.set(key,{d,v:best,f:best<=a0?2:best>=be?1:0});return best}
/* ---------- L6 engine ---------- */
const TT6=new Map();const hist6=new Int32Array(4096);let nodes6=0,dl6=0;
function ev6(b){let s=0;for(let i=0;i<64;i++){const p=b[i];if(!p)continue;const r=i>>3,c=i&7,w=p>0;let v;
 if(Math.abs(p)===2){v=320+((c>1&&c<6&&r>1&&r<6)?8:0)}
 else{const adv=w?7-r:r;v=100+adv*7+((c>1&&c<6)?5:0)+(adv>=5?adv*2:0)+(((w&&r===7)||(!w&&r===0))?10:0)-((c===0||c===7)?3:0)}
 s+=w?v:-v}return s}
function hk(b,s){let a=s>0?17:31,c=s>0?5:9;for(let i=0;i<64;i++){const v=b[i]+2;a=(Math.imul(a,33)+v+i)|0;c=(Math.imul(c,131)^(v*(i+1)))|0}return(a>>>0)*2097152+((c>>>0)&2097151)}
function ab6(b,side,d,al,be,ply){
 if((++nodes6&1023)===0&&Date.now()>dl6)throw 0;
 const ms=legal(b,side);if(!ms.length)return-9000+ply;
 if(ply>70||(d<=0&&!ms[0].caps.length))return side*ev6(b);
 const key=hk(b,side),e=TT6.get(key);let tm=-1;
 if(e){tm=e.m;if(e.d>=d){if(e.f===0||(e.f===1&&e.v>=be)||(e.f===2&&e.v<=al))return e.v}}
 const sc=ms.map(m=>{const k=m.path[0]*64+m.path[m.path.length-1];return[(k===tm?1e6:0)+hist6[k]+m.caps.length*100,m,k]});
 sc.sort((x,y)=>y[0]-x[0]);
 const a0=al;let best=-1e9,bk=-1;
 let ix=0;for(const x of sc){ix++;let v;if(d>=3&&ix>6&&!x[1].caps.length&&ms.length>1){v=-ab6(apply(b,x[1]),-side,d-2,-be,-al,ply+1);if(v>al)v=-ab6(apply(b,x[1]),-side,d-1,-be,-al,ply+1)}else v=-ab6(apply(b,x[1]),-side,d-1,-be,-al,ply+1);
  if(v>best){best=v;bk=x[2]}if(v>al)al=v;
  if(al>=be){if(!x[1].caps.length)hist6[x[2]]+=d*d;break}}
 TT6.set(key,{d,v:best,f:best<=a0?2:best>=be?1:0,m:bk});return best}
function bestMove6(b,side,ms_){
 nodes6=0;dl6=Date.now()+(ms_||4000);let ms=legal(b,side);if(!ms.length)return null;
 if(TT6.size>6e5)TT6.clear();hist6.fill(0);
 let best=ms[0],bv=side*ev6(apply(b,ms[0])),bd=0;
 if(ms.length===1){return{m:best,v:bv*side,d:0}}
 try{for(let d=1;d<=40;d++){let cb=null,cv=-1e9;const sc=[];
  for(const m of ms){const v=-ab6(apply(b,m),-side,d-1,-1e9,-cv,1);sc.push([v,m]);if(v>cv){cv=v;cb=m}}
  best=cb;bv=cv;bd=d;ms=sc.sort((a,c)=>c[0]-a[0]).map(x=>x[1]);
  if(cv>8000||cv<-8000)break}}catch(e){}
 nodes=nodes6;return{m:best,v:bv*side,d:bd}}

/* ---------- L6 analysis ---------- */
function multi6(b,side,ms_){
 nodes6=0;dl6=Date.now()+ms_;let ms=legal(b,side);if(!ms.length)return null;
 if(TT6.size>6e5)TT6.clear();hist6.fill(0);
 let res=ms.map(m=>({m,v:0})),bd=0;
 try{for(let d=1;d<=40;d++){const cur=[];
  for(const m of ms){cur.push({m,v:-ab6(apply(b,m),-side,d-1,-1e9,1e9,1)})}
  cur.sort((a,c)=>c.v-a.v);res=cur;ms=cur.map(x=>x.m);bd=d;
  if(cur[0].v>8000||cur[0].v<-8000)break}}catch(e){}
 nodes=nodes6;return{res,d:bd}}
function pv6(b,side,m){
 const out=[fmt(m)];let bb=apply(b,m),s=-side;
 for(let i=0;i<7;i++){const e=TT6.get(hk(bb,s));if(!e||e.m<0)break;
  const x=legal(bb,s).find(q=>q.path[0]*64+q.path[q.path.length-1]===e.m);if(!x)break;
  out.push(fmt(x));bb=apply(bb,x);s=-s}
 return out.join(' ')}
function sc6(v,side){
 const w=v*side;
 if(Math.abs(v)>8000){return(w>0?'+':'-')+'M'+Math.ceil((9000-Math.abs(v))/2)}
 return(w>=0?'+':'')+(w/100).toFixed(1)}
function analyze6(){
 const b=G.pos[G.cur],s=sideAt(G.cur);$('an').textContent='…';
 setTimeout(()=>{const r=multi6(b,s,3500);if(!r){$('an').textContent='—';return}
  const top=r.res.slice(0,3),e0=top[0].v*s;
  const pct=Math.abs(top[0].v)>8000?(e0>0?100:0):50+50*Math.tanh(e0/400);
  let h='<div style="height:10px;border-radius:5px;overflow:hidden;background:#222;margin:4px 0"><div style="height:100%;width:'+pct.toFixed(0)+'%;background:#eee"></div></div>';
  h+='<div style="font-size:12px;opacity:.7">d'+r.d+' · '+nodes+' nodes</div>';
  top.forEach(x=>{h+='<div style="font-size:13px;margin-top:3px"><b>'+sc6(x.v,s)+'</b> '+pv6(b,s,x.m)+'</div>'});
  $('an').innerHTML=h;
  const bm=top[0].m;G.hint=[bm.path[0],bm.path[bm.path.length-1]];render()},30)}

const LV=[[1,40],[3,150],[5,500],[8,1500],[14,3500]];
function bestMove(b,side,lvl,ms_){if(lvl>=5)return bestMove6(b,side,ms_);
 const[md,tm]=LV[lvl];nodes=0;deadline=Date.now()+(ms_||tm);let ms=legal(b,side);if(TT.size>3e5)TT.clear();
 if(!ms.length)return null;let best=ms[0],bv=side*ev(apply(b,ms[0])),bd=0;if(ms.length===1)return{m:best,v:bv*side,d:0};
 try{for(let d=1;d<=md;d++){let cb=null,cv=-1e9;const sc=[];
  for(const m of ms){let v=-ab(apply(b,m),-side,d-1,-1e9,-cv,1);if(lvl<2)v+=Math.random()*60;sc.push([v,m]);if(v>cv){cv=v;cb=m}}
  best=cb;bv=cv;bd=d;ms=sc.sort((a,c)=>c[0]-a[0]).map(x=>x[1])}}catch(e){}
 return{m:best,v:bv*side,d:bd}}
/* ---------- game state ---------- */
let MM={};
let DT={fmjd:`1-I: ab4 ba5 ba3 ab6 ab2 dc5
1-II: ab4 ba5 ba3 cb6 cb2 de5
1-III: ab4 ba5 ba3 cb6 gh4 fe5
1-IV: ab4 ba5 ba3 fe5 gh4
1-V: ab4 ba5 ed4 ab6 fe3 ba7
1-VI: ab4 ba5 ed4 ab6 fe3 dc5
1-VII: ab4 ba5 ed4 ab6 fe3 fe5
1-VIII: ab4 ba5 ed4 ab6 fe3 hg5`,idf:`IDF 1-III: ab4 ba5 gh4 fe5 hg3
IDF 1-V: ab4 fe5 gh4 gf6
IDF 1-VII: cb4 bc5 dc3 ab6
IDF 2-III: ab4 ba5 gh4 fg5
IDF 2-V: ab4 fe5 gh4 gf6 fg3
IDF 2-VII: cb4 bc5 dc3 fe5
IDF 3-I: ab4 ba5 ba3 ab6
IDF 3-VII: cb4 bc5 dc3 fe5 ef4 ef6
IDF 4-I: ab4 ba5 ba3 ab6 ab2 dc5
IDF 4-III: ab4 bc5 ba5 cb4
IDF 4-V: ab4 fg5 ba5 gf6 ed4
IDF 4-VII: cb4 bc5 dc3 fe5 gh4 ab6
IDF 5-I: ab4 ba5 ba3 cb6 ab2 bc5
IDF 5-III: ab4 bc5 ba5 cb4 ed4 fe5
IDF 5-V: ab4 fg5 ba3 ef6 ed4
IDF 5-VII: cb4 bc5 dc3 fe5 gh4 gf6
IDF 6-I: ab4 ba5 ba3 ab6 gf4 de5
IDF 6-III: ab4 bc5 ba5 cb4 ed4 fg5
IDF 6-V: ab4 fg5 bc5 db4
IDF 6-VII: cb4 bc5 ed4 ce3 fd4 cb6
IDF 7-I: ab4 ba5 ba3 cb6 cb2 de5
IDF 7-III: ab4 bc5 ba5 cb4 ed4 hg5
IDF 7-VII: cb4 bc5 ed4 ce3 fd4 de5
IDF 8-I: ab4 ba5 ba3 cb6 ef4 bc7
IDF 8-III: ab4 bc5 ba5 cb4 gf4 fe5
IDF 8-V: ab4 hg5 ba3 gf4
IDF 8-VII: cb4 bc5 gf4 ab6 hg3 fg5
IDF 9-I: ab4 ba5 ba3 cb6 ef4 fg5
IDF 9-III: ab4 bc5 ba5 cb4 gh4
IDF 9-V: ab4 hg5 gf4 bc5
IDF 10-I: ab4 ba5 ba3 cb6 gf4
IDF 10-III: ab4 bc5 ba5 fg5 ef4
IDF 10-V: ab4 hg5 gf4 gh6
IDF 10-VII: cb4 dc5 bd6 ec5 gf4 ba5
IDF 11-I: ab4 ba5 ba3 cb6 gh4 fe5
IDF 11-III: ab4 bc5 ba5 fg5
IDF 11-V: ab4 hg5 gh4 ba5
IDF 11-VII: cb4 dc5 bd6 ce5 gh4 ba5
IDF 12-I: ab4 ba5 ba3 de5
IDF 12-V: ab4 hg5 gh4 gf4
IDF 13-I: ab4 ba5 ba3 fe5 gh4
IDF 13-III: ab4 dc5 bd6 ec5 gh4
IDF 13-VII: cb4 de5 ba5 bc5
IDF 14-I: ab4 ba5 ed4 ab6 de3 dc5
IDF 14-III: ab4 dc5 bd6 ce5 ef4
IDF 14-V: cb4 ba5 bc5 db4 ac5 cb6
IDF 14-VII: cb4 de5 ba5 fg5
IDF 15-I: ab4 ba5 ed4 ab6 fe3 ba7
IDF 15-V: cb4 ba5 bc5 db4 ac5 fe5
IDF 15-VII: cb4 de5 dc3 fg5
IDF 16-I: ab4 ba5 ed4 ab6 fe3 dc5
IDF 16-III: ab4 de5 ba5 fg5 ef4
IDF 16-V: cb4 ba5 dc3 fe5 gh4 cb6
IDF 16-VII: cb4 de5 ef4 ba5
IDF 17-I: ab4 ba5 ed4 ab6 fe3 fe5
IDF 17-III: ab4 de5 ba5 fg5 gh4
IDF 17-V: cb4 ba5 dc3 hg5
IDF 18-I: ab4 ba5 ed4 ab6 fe3 hg5
IDF 18-III: ab4 de5 ba3 fg5
IDF 18-VII: cb4 de5 gf4 eg3 hf4 fe5
IDF 19-I: ab4 ba5 ed4 cb6
IDF 19-III: ab4 de5 ba3 fg5 gf4
IDF 19-VII: cb4 de5 gh4 cd6
IDF 20-I: ab4 ba5 ed4 dc5
IDF 20-III: ab4 de5 ed4 hg5 ba5
IDF 20-V: cb4 ba5 ef4 ac3 bd4
IDF 20-VII: cb4 fe5 ba5 bc5
IDF 21-I: ab4 ba5 ed4 dc5 bd6 ce5
IDF 21-VII: cb4 fe5 bc3 gf6 ab2
IDF 22-I: ab4 ba5 ed4 fe5 df6 ge5
IDF 22-V: cb4 ba5 gh4 ac3 bd4 de5
IDF 22-VII: cb4 fe5 bc3 gf6 cb2 fg5
IDF 23-I: ab4 ba5 ed4 fe5 df6 eg5
IDF 23-III: ab4 fe5 ba5 ef4
IDF 23-VII: cb4 fe5 bc3 gf6 ed4
IDF 24-I: ab4 ba5 ed4 de5 gh4 ef4
IDF 24-III: ab4 fe5 ba5 gf6
IDF 24-V: cb4 bc5 bc3 fe5 ed4
IDF 24-VII: cb4 fe5 bc3 gf6 gh4 hg7
IDF 25-I: ab4 ba5 ed4 fg5
IDF 25-III: ab4 fe5 bc5 db4
IDF 25-V: cb4 bc5 bc3 fg5 cd4 ab6
IDF 25-VII: cb4 fe5 dc3 gf6
IDF 26-I: ab4 ba5 ed4 hg5
IDF 26-V: cb4 bc5 bc3 fg5 ed4
IDF 26-VII: cb4 fe5 ef4 ba5
IDF 1-IX: cb4 fe5 ef4 ba5 bc5
IDF 1-XI: cd4 ba5 bc3 fe5
IDF 1-XIII: cd4 dc5 dc3 hg5
IDF 1-XV: cd4 fg5 dc3 gf6 gf4 de5
IDF 2-IX: cb4 fe5 ef4 gf6 bc3
IDF 2-XI: cd4 ba5 bc3 hg5 ab2
IDF 2-XIII: cd4 dc5 gf4 cd6 de5
IDF 2-XV: cd4 fg5 dc3 gh4 cb4
IDF 3-IX: cb4 fe5 ef4 gf6 de3 bc5
IDF 3-XI: cd4 ba5 bc3 hg5 cb2 gf4
IDF 3-XIII: cd4 dc5 gh4 fe5
IDF 3-XV: cd4 fg5 gf4 gf6 bc3 hg7
IDF 4-IX: cb4 fe5 gh4 ba5 hg5
IDF 4-XI: cd4 ba5 dc3 de5 gf4
IDF 4-XV: cd4 fg5 gf4 gf6 bc3 gh4
IDF 5-IX: cb4 fe5 gh4 bc5 hg5
IDF 5-XI: cd4 ba5 dc3 de5 gh4
IDF 5-XIII: cd4 de5 bc3 ed6 cb2 fe7
IDF 5-XV: cd4 fg5 gh4 ba5
IDF 6-IX: cb4 fg5 ed4 ba5
IDF 6-XI: cd4 ba5 dc3 fg5 gh4 ab6
IDF 6-XIII: cd4 de5 bc3 ed6 ef4 fe7
IDF 6-XV: cd4 fg5 gh4 dc5
IDF 7-IX: cb4 fg5 ed4 dc5
IDF 7-XI: cd4 ba5 de5 df4
IDF 7-XIII: cd4 de5 bc3 ed6 gf4
IDF 7-XV: cd4 fg5 gh4 dc5 hf6 eg5
IDF 8-IX: cb4 fg5 ed4 ef6
IDF 8-XI: cd4 ba5 ef4 dc5
IDF 8-XIII: cd4 de5 bc3 ef4 eg5 fh4
IDF 8-XV: cd4 fg5 gh4 ef6
IDF 9-IX: cb4 fg5 ed4 gf4
IDF 9-XI: cd4 ba5 ef4 de5
IDF 9-XV: cd4 fg5 gh4 gf4
IDF 10-IX: cb4 fg5 ed4 gh4
IDF 10-XI: cd4 ba5 ef4 cb6 de3 dc5
IDF 10-XIII: cd4 de5 gf4 ec3
IDF 11-XI: cd4 ba5 ef4 cb6 fe3 ab4
IDF 11-XIII: cd4 de5 gf4 eg3
IDF 11-XV: cd4 hg5 bc3 gf4
IDF 12-IX: cb4 hg5 ba5 gh4 ed4
IDF 12-XI: cd4 ba5 ef4 fg5 fe3 ab4
IDF 12-XIII: cd4 de5 gh4 ec3 bd4 fe5
IDF 12-XV: cd4 hg5 bc3 gf4 eg5
IDF 13-IX: cb4 hg5 gf4 gh4 fg5 ba5
IDF 13-XI: cd4 ba5 gf4 de5
IDF 13-XV: cd4 hg5 bc3 gh4
IDF 14-IX: cb4 hg5 gh4 ba5
IDF 14-XI: cd4 ba5 gf4 fe5 df6 eg5
IDF 14-XIII: cd4 fe5 df6 ge5 bc3
IDF 14-XV: cd4 hg5 bc3 gh4 cb4 de5
IDF 15-IX: cb4 hg5 gh4 de5
IDF 15-XI: cd4 ba5 gh4 ab6 dc5
IDF 15-XIII: cd4 fe5 df6 ge5 ed4
IDF 15-XV: cd4 hg5 gf4 gh4 fe5
IDF 16-IX: cb4 hg5 gh4 gh6 bc5
IDF 16-XIII: cd4 fe5 df6 ge5 gh4
IDF 16-XV: cd4 hg5 gf4 gh4 fg5 dc5
IDF 17-IX: cb4 hg5 gh4 gh6 hg3
IDF 17-XI: cd4 bc5 db6 ac5 bc3 de5
IDF 17-XIII: cd4 fe5 df6 eg5 gf4 de7
IDF 17-XV: cd4 hg5 gf4 gh4 fg5 de5
IDF 18-XI: cd4 bc5 db6 ac5 bc3 fe5
IDF 18-XIII: cd4 fg5 bc3 ef6
IDF 18-XV: cd4 hg5 gf4 gh4 fg5 fe5
IDF 19-XI: cd4 bc5 db6 ca5
IDF 19-XIII: cd4 fg5 bc3 ef6 ab2
IDF 20-IX: cd4 ba5 bc3 ab6
IDF 20-XI: cd4 bc5 db6 ca5 ed4
IDF 20-XIII: cd4 fg5 bc3 gf6 ab2 de5
IDF 21-IX: cd4 ba5 bc3 ab6 ab2 dc5
IDF 21-XI: cd4 dc5 bc3 cd6
IDF 21-XIII: cd4 fg5 bc3 gf6 ab2 gh4
IDF 21-XV: ed4 ba5 dc5 db4 ac5 fg5
IDF 22-IX: cd4 ba5 bc3 ab6 ef4
IDF 22-XI: cd4 dc5 bc3 cd6 ab2 de5
IDF 22-XIII: cd4 fg5 bc3 gf4
IDF 22-XV: ed4 ba5 fe3 ab6
IDF 23-IX: cd4 ba5 bc3 ab6 gf4
IDF 23-XI: cd4 dc5 bc3 ed6 gh4
IDF 23-XIII: cd4 fg5 bc3 gh4 cb4 de5
IDF 23-XV: ed4 ba5 fe3 cb6
IDF 24-IX: cd4 ba5 bc3 de5
IDF 24-XI: cd4 dc5 bc3 fg5 cb4 ba5
IDF 24-XIII: cd4 fg5 bc3 gh4 cb4 hg5
IDF 24-XV: ed4 ba5 fe3 de5 gh4 ab6
IDF 25-IX: cd4 ba5 bc3 de5 ef4
IDF 25-XI: cd4 dc5 dc3 ed6 cb4 fg5
IDF 25-XV: ed4 ba5 fe3 de5 gh4 cb6
IDF 26-IX: cd4 ba5 bc3 de5 gf4
IDF 26-XI: cd4 dc5 dc3 fe5
IDF 26-XIII: cd4 fg5 dc3 ef6 ed2 bc5
IDF 26-XV: ed4 ba5 fe3 fe5
IDF 1-XVII: ed4 ba5 fe3 fg5 gf2 gh4
IDF 1-XXIII: gf4 ba5 cb4 ac3 db4 de5
IDF 2-XVII: ed4 ba5 fe3 hg5 gf2
IDF 2-XIX: ed4 fe5 df6 ge5 ab4 hg7
IDF 2-XXI: ef4 bc5 cb4 fg5 de3
IDF 2-XXIII: gf4 ba5 cb4 ac3 db4 fg5
IDF 3-XVII: ed4 ba5 gf4 fg5
IDF 3-XIX: ed4 fe5 df6 ge5 ab4 hg5
IDF 3-XXI: ef4 bc5 de3 ab6 cd4 fg5
IDF 3-XXIII: gf4 ba5 cb4 ac3 bd4 de5
IDF 4-XIX: ed4 fe5 df6 ge5 gh4 hg7
IDF 4-XXI: ef4 bc5 fe3 cb6 cd4 fe5
IDF 4-XXIII: gf4 ba5 cb4 ac3 bd4 fg5
IDF 5-XVII: ed4 bc5 db6 ac5 de3 hg5
IDF 5-XIX: ed4 fe5 df6 eg5 fe3
IDF 5-XXI: ef4 bc5 gh4 ab6 hg3 fe5
IDF 5-XXIII: gf4 ba5 hg3 ab6 gh4 de5
IDF 6-XVII: ed4 bc5 db6 ac5 gf4 fe5
IDF 6-XXI: ef4 dc5 cb4 ed6
IDF 6-XXIII: gf4 ba5 hg3 fg5
IDF 7-XVII: ed4 bc5 db6 ac5 gh4 de5
IDF 7-XIX: ed4 fg5 fe3 bc5
IDF 7-XXI: ef4 dc5 cb4 ed6 gh4 de5
IDF 7-XXIII: gf4 bc5 hg3 ab6 gh4 ba5
IDF 8-XVII: ed4 bc5 db6 ca5
IDF 8-XIX: ed4 fg5 fe3 ef6
IDF 8-XXIII: gf4 bc5 hg3 fe5 cd4
IDF 9-XVII: ed4 bc5 db6 ca5 ab4 ab6
IDF 9-XIX: ed4 fg5 fe3 ef6 gf2 bc5
IDF 10-XVII: ed4 bc5 db6 ca5 ab4 hg5
IDF 10-XIX: ed4 fg5 fe3 gf6
IDF 10-XXI: ef4 dc5 gh4 ed6 hg3 fe5
IDF 10-XXIII: gf4 dc5 cb4 ba5
IDF 11-XVII: ed4 dc5 cb4 ce3 fd4 fg5
IDF 11-XIX: ed4 fg5 gh4 ba5
IDF 11-XXIII: gf4 dc5 cb4 fg5
IDF 12-XVII: ed4 dc5 cb4 ce3 df4 cd6
IDF 12-XIX: ed4 fg5 gh4 dc5
IDF 12-XXI: ef4 de5 fd6 ec5 de3
IDF 12-XXIII: gf4 dc5 cd4 ed6
IDF 13-XVII: ed4 dc5 fe3 cd6
IDF 13-XIX: ed4 fg5 gh4 ef6
IDF 13-XXI: ef4 de5 fd6 ce5 de3 fg5
IDF 13-XXIII: gf4 dc5 hg3 ed6 gh4 fe5
IDF 14-XVII: ed4 dc5 fe3 ed6
IDF 14-XIX: ed4 fg5 gh4 gf6
IDF 14-XXI: ef4 fe5 cd4 ec3 bd4
IDF 15-XVII: ed4 dc5 fe3 fg5 gh4 cd6
IDF 15-XXIII: gf4 de5 fd6 ce5 fg3 bc7
IDF 16-XVII: ed4 dc5 fe3 fg5 gh4 gf6
IDF 16-XIX: ed4 hg5 cb4 de5
IDF 16-XXI: ef4 fe5 de3 ba5 ab4 cb6
IDF 16-XXIII: gf4 de5 fd6 ce5 ab4
IDF 17-XVII: ed4 dc5 fe3 fg5 gh4 gf4
IDF 17-XIX: ed4 hg5 cb4 gf4
IDF 17-XXIII: gf4 de5 fd6 ec5 hg3
IDF 18-XVII: ed4 dc5 fe3 hg5 ef4
IDF 18-XIX: ed4 hg5 cb4 gh4
IDF 18-XXI: ef4 fg5 cb4 ge3 fd4
IDF 19-XVII: ed4 dc5 gh4 ce3 fd4 ba5
IDF 19-XIX: ed4 hg5 fe3 gf4
IDF 19-XXI: ef4 fg5 cb4 ge3 df4 ef6
IDF 19-XXIII: gf4 fe5 ab4 eg3 fh4 gf6
IDF 20-XIX: ed4 hg5 gh4 gh6
IDF 20-XXI: ef4 fg5 fe5 df4 ge5 gh4
IDF 20-XXIII: gf4 fe5 cd4 ec3
IDF 21-XVII: ed4 de5 ab4 cd6
IDF 21-XXI: ef4 fg5 fe3 gh4 ef2 de5
IDF 21-XXIII: gf4 fe5 cd4 eg3
IDF 22-XVII: ed4 de5 ab4 ed6
IDF 22-XIX: ef4 ba5 de3 ab6 cd4 dc5
IDF 22-XXI: ef4 fg5 fe3 gh4 gf2 ba5
IDF 23-XVII: ed4 de5 de3 ed6
IDF 23-XIX: ef4 ba5 de3 cb6 cd2 fe5
IDF 23-XXI: ef4 fg5 fe3 gh4 gf2 de5
IDF 23-XXIII: gf4 fe5 ed4 eg3 hf4 ba5
IDF 25-XVII: ed4 de5 gf4 eg3 fh4 hg5
IDF 25-XIX: ef4 ba5 fe3 ab6 gf2 fg5
IDF 25-XXIII: gf4 fe5 fg3 ef6 ab4
IDF 26-XVII: ed4 de5 gh4 hg5 fe3
IDF 26-XIX: ef4 ba5 fe3 fe5 cd4
IDF 26-XXIII: gf4 fe5 hg3 bc5 cb4 ab6
IDF 1-XXV: gf4 fe5 hg3 ed4 ec5
IDF 1-XXVII: gh4 dc5 fg3 fe5 cd4
IDF 1-XXIX: gh4 hg5 ef4 ge3 df4 bc5
IDF 2-XXV: gf4 fe5 hg3 ef6 cd4
IDF 2-XXVII: gh4 dc5 fg3 fe5 ed4
IDF 2-XXIX: gh4 hg5 hg3 de5
IDF 3-XXV: gf4 fe5 hg3 gf6 cb4
IDF 3-XXVII: gh4 dc5 hg3 fe5
IDF 3-XXIX: gh4 hg5 hg3 gh6
IDF 4-XXV: gf4 fe5 hg3 gf6 ed4
IDF 5-XXV: gf4 fg5 cb4 de5
IDF 5-XXVII: gh4 de5 ab4 cd6
IDF 6-XXV: gf4 fg5 cb4 gf6 bc3 de5
IDF 7-XXVII: gh4 de5 hg3 bc5
IDF 9-XXV: gh4 ba5 fg3 ab6 gf2 fg5
IDF 9-XXVII: gh4 fe5 ab4 ed4
IDF 10-XXV: gh4 ba5 fg3 de5 ed4
IDF 10-XXVII: gh4 fe5 cb4 ef4
IDF 11-XXV: gh4 ba5 fg3 fe5 ed4
IDF 11-XXVII: gh4 fe5 cd4 ec3 bd4 ba5
IDF 12-XXV: gh4 ba5 fg3 fe5 ed4 ef4
IDF 12-XXVII: gh4 fe5 ed4 bc5
IDF 13-XXV: gh4 ba5 fg3 hg5 gf2
IDF 13-XXVII: gh4 fe5 ed4 dc5
IDF 14-XXV: gh4 ba5 hg3 fe5 ed4
IDF 14-XXVII: gh4 fe5 ed4 ef6
IDF 15-XXV: gh4 ba5 hg3 ab6 ef4 dc5
IDF 15-XXVII: gh4 fe5 ed4 gf6
IDF 16-XXV: gh4 ba5 hg3 ab6 gh2 ba7
IDF 16-XXVII: gh4 fe5 ed4 gf6 fg3 dc5
IDF 17-XXVII: gh4 fe5 ef4 eg3 hf4 ba5
IDF 18-XXV: gh4 bc5 cd4 ab6
IDF 19-XXV: gh4 bc5 cd4 fe5
IDF 19-XXVII: gh4 fe5 fg3 gf6
IDF 20-XXV: gh4 bc5 ed4 ce3 df4 cb6
IDF 21-XXV: gh4 bc5 ed4 ce3 fd4 de5
IDF 21-XXVII: gh4 fg5 hf6 ge5 ab4 fg7
IDF 22-XXV: gh4 bc5 fg3 ab6 cd4 fg5
IDF 22-XXVII: gh4 fg5 hf6 ge5 ed4 fg7
IDF 23-XXVII: gh4 fg5 hf6 eg5 ed4
IDF 24-XXV: gh4 dc5 cb4 cd4
IDF 24-XXVII: gh4 hg5 cd4 dc5
IDF 25-XXV: gh4 dc5 cb4 fg5
IDF 25-XXVII: gh4 hg5 cd4 gh6 fg3
IDF 26-XXV: gh4 dc5 ef4 cd6
IDF 26-XXVII: gh4 hg5 ef4 ge3 df4 ba5`};
try{const x=JSON.parse(localStorage.getItem('sp_dt')||'null');if(x){DT.fmjd=x.fmjd||DT.fmjd;DT.idf=x.idf||DT.idf}}catch(e){}
const dtList=k=>(DT[k]||'').split('\n').map(l=>l.match(/^\s*([^:]+?)\s*:\s*(.+)$/)).filter(Boolean).map(m=>({n:m[1],mv:m[2].trim().split(/\s+/)}));
function playOpen(e){for(let t of e.mv){t=t.replace(/[^a-h1-8]/g,'');const f='abcdefgh'.indexOf(t[0]),d=(8-t.slice(-1))*8+'abcdefgh'.indexOf(t.slice(-2)[0]);
 const ms=legal(G.pos[G.cur],sideAt(G.cur)).filter(m=>(m.path[0]&7)===f&&m.path[m.path.length-1]===d);if(!ms.length)return false;pushMove(ms[0])}return true}
function saveDT(){DT.fmjd=$('dt-fmjd').value;DT.idf=$('dt-idf').value;try{localStorage.setItem('sp_dt',JSON.stringify(DT))}catch(e){}toast(T('ok')+' · '+dtList('fmjd').length+' / '+dtList('idf').length)}
let G={tool:'1',es:null,pos:[init()],mv:[],cur:0,s0:1,over:false,res:null,mode:'local',me:1,flip:false,sel:null,hint:null,t:[0,0],inc:0,tc:false,last:Date.now(),edit:false,tok:0,busy:false,tapR:0,tapD:0};
const sideAt=i=>G.s0*(i%2?-1:1),myTurn=()=>G.mode==='local'||sideAt(G.cur)===G.me,atEnd=()=>G.cur===G.pos.length-1;
function beep(f,d,t){if(!S.snd)return;try{G.ac=G.ac||new(window.AudioContext||window.webkitAudioContext)();const o=G.ac.createOscillator(),g=G.ac.createGain();o.type=t||'triangle';o.frequency.value=f;g.gain.setValueAtTime(.3,G.ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,G.ac.currentTime+d);o.connect(g);g.connect(G.ac.destination);o.start();o.stop(G.ac.currentTime+d)}catch(e){}}
function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>e.classList.remove('on'),1800)}
function pushMove(m){const side=sideAt(G.cur),b=G.pos[G.cur];
 if(!atEnd()){G.pos.length=G.cur+1;G.mv.length=G.cur;G.over=false;G.res=null}
 G.mv.push({...m,n:fmt(m),man:Math.abs(b[m.path[0]])===1});G.pos.push(apply(b,m));G.cur++;G.sel=null;G.hint=null}
function newGame(){G.tok++;const[a,b]=String(S.tc).split('+').map(Number);
 G.pos=[init()];G.mv=[];G.cur=0;G.s0=1;G.over=false;G.res=null;G.edit=false;G.mode=S.mode;G.pad=!!window.PAD;
 G.me=S.col==='r'?(Math.random()<.5?1:-1):S.col==='w'?1:-1;G.flip=G.mode==='ai'&&G.me===-1;
 G.opn=null;if(S.open&&S.open!=='std'&&S.open!=='i780'){let e=null;
 if(S.mm&&MM.e&&MM.e.k===S.open){e=MM.e;G.me=-MM.me;MM={}}else{const L=dtList(S.open);if(L.length)e=L[Math.random()*L.length|0];else toast('Ro\'yxat bo\'sh')}
 if(e){if(playOpen(e))G.opn={...e,k:S.open};else{G.pos=[init()];G.mv=[];G.cur=0;toast('✗ '+e.n)}}}
 if(S.open==='i780'&&window.IDF780&&!G.pad){const P=pickI780();if(P){G.pos=[P.b];G.mv=[];G.cur=0;G.s0=P.s;G.opn=null;G.i780=P.id}else G.i780=null}else G.i780=null;G.flip=G.mode==='ai'&&G.me===-1;G.tc=a>0;G.t=[a*1000,a*1000];G.inc=(b||0)*1000;G.last=Date.now();G.sel=null;G.hint=null;TT.clear();$('an').textContent=G.i780?'IDF '+G.i780:G.opn?G.opn.n+': '+G.opn.mv.join(' '):'';tab('play');render();kick()}
function kick(){if(!G.over&&!G.edit&&G.mode==='ai'&&sideAt(G.cur)!==G.me&&atEnd())aiMove()}
function doMove(m){const side=sideAt(G.cur);tick();pushMove(m);hap(m.caps.length?'medium':'light');if(G.tc)G.t[side>0?0:1]+=G.inc;beep(m.caps.length?330:200,.1);checkEnd();render();kick()}
async function kestoMove(b,side){window.__kOk=false;
  const lv=2;S.lvl='2';
  if(lv<2){window.__kWhy='lvl '+lv;return null}
  if(false){window.__kWhy='off '+Math.round((window.__kOff-Date.now())/1000)+'s';return null}
  const secs=[0.05,0.1,0.2,0.4,0.8,1.2,2,3][(+S.kd||6)-1];
  const tg=window.Telegram&&window.Telegram.WebApp;
  const ctl=new AbortController(),to=setTimeout(()=>ctl.abort(),(secs+12)*1000);
  try{
    const r=await fetch('/api/ai/move',{method:'POST',headers:{'Content-Type':'application/json','x-init-data':(tg&&tg.initData)||''},body:JSON.stringify({board:b,side:side,time:secs}),signal:ctl.signal});
    if(!r.ok){let _e='';try{_e=(await r.clone().json()).error}catch(x){}window.__kWhy='http '+r.status+' '+_e;return null}
    const j=await r.json();window.__kMs=j.ms;
    const ms=legal(b,side).filter(m=>m.path[0]===j.from&&m.path[m.path.length-1]===j.to);
    if(!ms.length){window.__kWhy='illegal '+JSON.stringify(j);return null}
    window.__kOk=true;return ms.find(m=>m.caps.length===j.jumps)||ms[0];
  }catch(e){window.__kWhy='err '+e;return null}finally{clearTimeout(to)}
}
window.PAD=/[?&]pad=1/.test(location.search);
function padEv(b,bot){let a=0,o=0;for(let i=0;i<64;i++){const v=b[i];if(!v)continue;const w=Math.abs(v)===2?1.5:1;if(v*bot>0)a+=w;else o+=w}return o-a}
function padSearch(b,side,bot,d,al,be){const ms=legal(b,side);if(!ms.length)return side===bot?10000+d:-10000-d;if(d===0)return padEv(b,bot);let v=side===bot?-1e9:1e9;for(const m of ms){const x=padSearch(apply(b,m),-side,bot,d-1,al,be);if(side===bot){if(x>v)v=x;if(v>al)al=v}else{if(x<v)v=x;if(v<be)be=v}if(al>=be)break}return v}
function padMove(b,side){const ms=legal(b,side);if(!ms.length)return null;let best=null,bs=-1e9;for(const m of ms){const x=padSearch(apply(b,m),-side,side,3,-1e9,1e9)+Math.random()*.4;if(x>bs){bs=x;best=m}}return best}
if(window.PAD){document.title='Padavki shashka';const run=()=>setTimeout(()=>{try{const bk=document.createElement('button');bk.textContent='←';bk.style.cssText='position:fixed;top:calc(8px + env(safe-area-inset-top,0px));left:8px;z-index:99999;width:40px;height:40px;border:0;border-radius:50%;background:rgba(0,0,0,.6);color:#fff;font-size:20px';bk.onclick=()=>{location.href='/'};document.body.appendChild(bk);newGame();tab('play');render();kick()}catch(e){}},700);document.readyState==='complete'?run():window.addEventListener('load',run)}
function aiMove(){const tok=++G.tok,side=sideAt(G.cur);G.busy=true;render();const b0=G.pos[G.cur].slice();if(G.pad){setTimeout(()=>{if(tok!==G.tok||G.over){G.busy=false;return}const m=padMove(G.pos[G.cur],side);G.busy=false;if(m)doMove(m)},350);return}
const local=()=>setTimeout(()=>{if(tok!==G.tok||G.over){G.busy=false;return}const r=bestMove(G.pos[G.cur],side,+S.lvl);G.busy=false;if(!r)return;$('an').textContent=`[${window.__kWhy||'?'}] d${r.d} · ${nodes} nodes · ${(r.v/100).toFixed(2)}`;doMove(r.m)},40);
kestoMove(b0,side).then(m=>{if(tok!==G.tok||G.over){G.busy=false;return}if(m){G.busy=false;$('an').textContent='Dragon '+(window.__kMs||'?')+'ms';doMove(m)}else{$('an').textContent='local: '+(window.__kWhy||'?');local()}}).catch(local)}
function checkEnd(){if(!atEnd())return;const b=G.pos[G.cur],side=sideAt(G.cur);
 if(!legal(b,side).length)return end(G.pad?(side>0?'w':'b'):(side>0?'b':'w'));
 let n=0;for(let i=G.mv.length-1;i>=0;i--){if(G.mv[i].caps.length||G.mv[i].man)break;n++}
 let rep=0;const k=side+b.join('');for(let i=G.cur;i>=0;i-=2)if(sideAt(i)+G.pos[i].join('')===k)rep++;
 if(n>=30)end('d');else if(rep>=3)end('d')}
function end(res){if(G.over)return;G.over=true;G.res=res;if(S.mm&&G.opn)MM={e:G.opn,me:G.me};beep(res==='d'?300:520,.4,'sine');
 if(G.mode==='ai'&&!G.pad){const w=res==='d'?'d':(res==='w')===(G.me===1)?'w':'l';ST[w]++;svs()}render()}
function tick(){const now=Date.now();if(G.over||G.edit||!G.tc||!atEnd()){G.last=now;return}
 const i=sideAt(G.cur)>0?0:1;G.t[i]-=now-G.last;G.last=now;if(G.t[i]<=0){G.t[i]=0;end(i?'w':'b')}}
setInterval(()=>{tick();clk()},200);
function go(i){G.cur=Math.max(0,Math.min(G.pos.length-1,i));G.sel=null;G.hint=null;render()}
function undo(){if(G.edit)return;G.tok++;let t=G.cur-1;while(t>=0&&G.mode==='ai'&&sideAt(t)!==G.me)t--;if(t<0)return;G.over=false;G.res=null;G.pos.length=G.cur+1;G.cur=t;G.sel=null;G.last=Date.now();render()}
function redo(){let t=G.cur+1;while(t<G.pos.length-1&&G.mode==='ai'&&sideAt(t)!==G.me)t++;go(t);kick()}
function resign(){if(G.over||G.edit)return;if(Date.now()-G.tapR>2500){G.tapR=Date.now();return toast(T('tap'))}end(G.mode==='ai'?(G.me>0?'b':'w'):(sideAt(G.cur)>0?'b':'w'))}
function offerDraw(){if(G.over||G.edit)return;if(G.mode==='local'){toast(T('ok'));return end('d')}
const b=G.pos[G.cur];let w=0,k=0;for(let i=0;i<64;i++){if(b[i]>0)w++;else if(b[i]<0)k++}
if(w>3||k>3){toast(T('no'));return}
const r=bestMove(b,-G.me,4,1200);const aiScore=r?r.v*-G.me:0;if(Math.abs(aiScore)<=30){toast(T('ok'));end('d')}else toast(T('no'))}
function hint(){if(G.over||G.edit||G.pad||!myTurn())return;const r=bestMove(G.pos[G.cur],sideAt(G.cur),3,1200);if(r){G.hint=[r.m.path[0],r.m.path[r.m.path.length-1]];render()}}
function analyze(){if(+S.lvl>=5)return analyze6();const b=G.pos[G.cur],s=sideAt(G.cur);$('an').textContent='…';setTimeout(()=>{const r=bestMove(b,s,4,2500);
 if(!r){$('an').textContent='—';return}G.hint=[r.m.path[0],r.m.path[r.m.path.length-1]];$('an').textContent=`${(r.v/100).toFixed(2)} · d${r.d} · ${nodes} nodes · ${fmt(r.m)}`;render()},30)}
function clearStats(){ST={w:0,l:0,d:0};svs();render()}
/* ---------- editor ---------- */
function tab(t){const was=G.edit;document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
 document.querySelectorAll('.tab').forEach(e=>e.classList.toggle('on',e.id==='t-'+t));
 if(t==='ed'&&!was){const s=sideAt(G.cur);G.tok++;G.pos=[G.pos[G.cur].slice()];G.mv=[];G.cur=0;G.s0=s;G.over=false;G.edit=true;$('edside').value=s}
 if(t!=='ed'&&was){G.edit=false;G.s0=+$('edside').value;G.last=Date.now();checkEnd();kick()}render()}
function edFill(x){G.pos[0]=x?init():Array(64).fill(0);render()}
/* ---------- PDN ---------- */
function expPdn(){let s='[Event "Shashka Pro"]\n[GameType "Russian draughts"]\n\n';G.mv.forEach((m,i)=>{if(i%2===0)s+=(i/2+1)+'. ';s+=m.n+' '});$('pdn').value=s.trim()}
function cpPdn(){const t=$('pdn');t.select();try{navigator.clipboard.writeText(t.value)}catch(e){try{document.execCommand('copy')}catch(e2){}}toast(T('ok'))}
function impPdn(){const toks=$('pdn').value.match(/[a-h][1-8](?:[-x:][a-h][1-8])+/g)||[];G.tok++;
 G.pos=[init()];G.mv=[];G.cur=0;G.s0=1;G.over=false;G.res=null;G.edit=false;
 for(const tk of toks){const p=tk.match(/[a-h][1-8]/g).map(s=>(8-s[1])*8+'abcdefgh'.indexOf(s[0]));
  const ms=legal(G.pos[G.cur],sideAt(G.cur)).filter(m=>m.path[0]===p[0]&&m.path[m.path.length-1]===p[p.length-1]);
  const m=ms.find(m=>m.path.join()===p.join())||ms[0];if(!m){toast('✗ '+tk);break}pushMove(m)}
 G.mode='local';G.tc=false;G.last=Date.now();checkEnd();tab('play');render()}
/* ---------- render ---------- */
const pad=s=>String(s).padStart(2,'0'),mm=ms=>{const s=Math.ceil(ms/1000);return pad(Math.floor(s/60))+':'+pad(s%60)};
function clk(){const top=G.flip?1:-1;const f=s=>G.tc?mm(G.t[s>0?0:1]):'∞';$('tclk').textContent=f(top);$('bclk').textContent=f(-top)}
function drawArrow(B){
 B.style.position='relative';
 if(!G.hint||G.hint.length<2)return;
 const pt=i=>{const r=i>>3,c=i&7,vr=G.flip?7-r:r,vc=G.flip?7-c:c;return[vc+.5,vr+.5]};
 const a=pt(G.hint[0]),b=pt(G.hint[1]);
 const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L;
 const hx=b[0]-ux*.38,hy=b[1]-uy*.38,px=-uy*.24,py=ux*.24;
 B.insertAdjacentHTML('beforeend','<svg viewBox="0 0 8 8" style="position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:5"><g opacity=".85" fill="#2d7ff9" stroke="#2d7ff9"><line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+hx+'" y2="'+hy+'" stroke-width=".17" stroke-linecap="round"/><polygon stroke="none" points="'+b[0]+','+b[1]+' '+(hx+px)+','+(hy+py)+' '+(hx-px)+','+(hy-py)+'"/></g></svg>')}
function render(){
 const bd=G.pos[G.cur],side=sideAt(G.cur),B=$('board');B.dataset.th=S.th;B.dataset.ps=S.ps;B.style.setProperty('--km',"'"+S.km+"'");B.style.width=S.bw+'%';B.style.setProperty('--pz',S.pz+'%');B.style.margin='0 auto';
 const ms=G.edit?[]:legal(bd,side),ok=!G.edit&&myTurn()&&!(G.over&&atEnd())&&!G.busy,pre=ok?(G.sel||[]):[];
 const srcs=new Set(ok?ms.map(m=>m.path[0]):[]),forced=ms.length&&ms[0].caps.length;
 const cands=pre.length?ms.filter(m=>pre.every((x,i)=>m.path[i]===x)):[],tg=new Map();
 cands.forEach(m=>{if(m.path.length>pre.length)tg.set(m.path[pre.length],m.caps.length)});
 const lm=G.cur>0?G.mv[G.cur-1].path:[];let h='';
 for(let vr=0;vr<8;vr++)for(let vc=0;vc<8;vc++){const r=G.flip?7-vr:vr,c=G.flip?7-vc:vc,i=r*8+c,p=bd[i];let cl='sq '+((r+c)%2?'d':'l');
  if(S.hl&&lm.includes(i))cl+=' lm';if(pre.includes(i)||(G.edit&&G.es===i))cl+=' sel';if(S.dots&&tg.has(i))cl+=tg.get(i)?' cp':' tg';
  if(G.hint&&G.hint.includes(i))cl+=' hn';if(S.mc&&forced&&!pre.length&&srcs.has(i))cl+=' mc';
  h+=`<div class="${cl}" data-i="${i}">${S.co&&vc===0?`<b class="rk">${8-r}</b>`:''}${S.co&&vr===7?`<b class="fl">${'abcdefgh'[c]}</b>`:''}${p?`<i class="pc ${p>0?'w':'b'}${Math.abs(p)===2?' k':''}"></i>`:''}</div>`}
 B.innerHTML=h;drawArrow(B);
 let wc=0,bc=0;bd.forEach(p=>{if(p>0)wc++;else if(p<0)bc++});const top=G.flip?1:-1;
 const nm=s=>(s>0?'⚪ ':'⚫ ')+(G.mode==='ai'?(s===G.me?'You':'Dragon'):(s>0?'White':'Black'));
 $('tn').textContent=nm(top);$('bn').textContent=nm(-top);$('tcn').textContent=(top>0?wc:bc);$('bcn').textContent=(top>0?bc:wc);clk();
 const e=ev(bd);$('evf').style.width=Math.max(4,Math.min(96,50+e/8))+'%';$('evt').textContent=(e/100).toFixed(1);
 $('st').textContent=G.edit?T('editor'):G.over?(G.res==='d'?T('drw'):G.res==='w'?T('winW'):T('winB')):G.busy?T('think'):side>0?T('turnW'):T('turnB');
 let ml='';G.mv.forEach((m,i)=>{if(i%2===0)ml+=(i/2+1)+'. ';ml+=`<span data-p="${i+1}" class="${G.cur===i+1?'cu':''}">${m.n}</span> `});$('ml').innerHTML=ml;
 const cu=$('ml').querySelector('.cu');if(cu){const p=$('ml'),a=cu.getBoundingClientRect(),b=p.getBoundingClientRect();p.scrollTop+=a.top-b.top-p.clientHeight/2;}
 $('stats').textContent=`✔ ${ST.w}  ✘ ${ST.l}  = ${ST.d}`;
 if(G.edit){$('fen').value=fenOf(bd,G.s0);document.querySelectorAll('#tools button').forEach(b=>b.classList.toggle('on',b.dataset.tl===String(G.tool)))}}
$('ml').onclick=e=>{const p=e.target.dataset.p;if(p)go(+p)};
$('board').onclick=e=>{const el=e.target.closest('.sq');if(!el)return;const i=+el.dataset.i;
 if(G.edit){if(!(((i>>3)+(i&7))%2))return;const b=G.pos[0];
 if(G.tool==='hand'){if(G.es==null){if(b[i])G.es=i}else{if(G.es!==i&&!b[i]){b[i]=b[G.es];b[G.es]=0}G.es=null}}
 else{const v=+G.tool;b[i]=b[i]===v?0:v}render();return}
 if(G.busy||!myTurn()||(G.over&&atEnd()))return;
 const ms=legal(G.pos[G.cur],sideAt(G.cur));let pre=G.sel||[];
 if(pre.length){const cs=ms.filter(m=>pre.every((x,k)=>m.path[k]===x)&&m.path[pre.length]===i);
  if(cs.length){pre=[...pre,i];const done=cs.find(m=>m.path.length===pre.length);if(done){G.sel=null;return doMove(done)}G.sel=pre;return render()}}
 G.sel=ms.some(m=>m.path[0]===i)?[i]:null;render()};
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>tab(b.dataset.t));
document.querySelectorAll('[data-s]').forEach(el=>{const k=el.dataset.s;if(el.type==='checkbox')el.checked=!!S[k];else el.value=S[k];
 el.onchange=()=>{S[k]=el.type==='checkbox'?el.checked:el.value;sv();skin();if(k==='mode'||k==='col'||k==='tc'||k==='lvl'){}render()}});
function skin(){const r=document.documentElement;if(S.theme==='auto'){if(TG&&TG.initData)r.dataset.theme=TG.colorScheme;else r.removeAttribute('data-theme')}else r.dataset.theme=S.theme;
 document.documentElement.lang=S.lang;document.querySelectorAll('[data-i]').forEach(e=>e.textContent=T(e.dataset.i))}
$('edside').onchange=()=>{G.s0=+$('edside').value;render()};
document.onkeydown=e=>{if(/TEXTAREA|SELECT/.test(e.target.tagName))return;const k=e.key.toLowerCase();
 if(k==='arrowleft')go(G.cur-1);else if(k==='arrowright')go(G.cur+1);else if(k==='u')undo();else if(k==='f'){G.flip=!G.flip;render()}else if(k==='h')hint();else if(k==='n')newGame()};
function fenOf(b,s){const L=v=>{const r=[];for(let i=0;i<64;i++)if(b[i]*v>0)r.push((Math.abs(b[i])===2?'K':'')+sq(i));return r.join(',')};return(s>0?'W':'B')+':W'+L(1)+':B'+L(-1)}
function loadFen(t){const m=t.trim().match(/^([WB]):W([^:]*):B(.*)$/i);if(!m)return toast('FEN ✗');const b=Array(64).fill(0);
 for(const[v,str]of[[1,m[2]],[-1,m[3]]])for(const it of str.split(',').filter(Boolean)){const x=it.trim().match(/^(K?)([a-h])([1-8])$/i);if(!x)return toast('✗ '+it);
  const i=(8-x[3])*8+'abcdefgh'.indexOf(x[2].toLowerCase());if(((i>>3)+(i&7))%2===0)return toast('✗ '+it);b[i]=v*(x[1]?2:1)}
 G.pos[0]=b;G.s0=m[1].toUpperCase()==='W'?1:-1;$('edside').value=G.s0;render()}
function cpFen(){const t=$('fen');t.select();try{navigator.clipboard.writeText(t.value)}catch(e){try{document.execCommand('copy')}catch(e2){}}toast(T('ok'))}
$('fen').onchange=()=>loadFen($('fen').value);
document.querySelectorAll('#tools button').forEach(b=>b.onclick=()=>{G.tool=b.dataset.tl;G.es=null;render()});
$('dt-fmjd').value=DT.fmjd;$('dt-idf').value=DT.idf;(function(){var st=document.createElement('style');st.id='edeonCss';st.textContent="#board[data-th=edeon]{border:14px solid #e9a868;border-radius:3px;box-sizing:border-box;box-shadow:0 0 0 2px #8a4a1c,inset 0 0 0 2px #8a4a1c,0 8px 22px #0006}"+"#board[data-th=edeon] .sq.l{background:repeating-linear-gradient(90deg,#f3bb86 0 3px,#eaa874 3px 5px,#f6c493 5px 10px,#ecad79 10px 12px)}"+"#board[data-th=edeon] .sq.d{background:repeating-linear-gradient(90deg,#7b2f13 0 3px,#6a230c 3px 6px,#873819 6px 11px,#702a10 11px 13px)}"+"#board[data-th=edeon] .pc.w{background:radial-gradient(circle at 35% 28%,#fff 0,#f0f0f0 35%,#bdbdbd 100%);border:2px solid #9a9a9a;box-shadow:0 3px 4px #0007,inset 0 -3px 4px #0003,inset 0 2px 3px #fff}"+"#board[data-th=edeon] .pc.b{background:radial-gradient(circle at 35% 28%,#8a8a8a 0,#3a3a3a 35%,#0b0b0b 100%);border:2px solid #000;box-shadow:0 3px 4px #000a,inset 0 -3px 4px #0008,inset 0 2px 3px #777}"+"#board[data-th=edeon] .pc::before{inset:14%;border:3px solid #0004;box-shadow:inset 0 0 0 3px #fff3,0 0 0 3px #0002}"+"#board[data-th=edeon] .pc.w::before{border-color:#8884;box-shadow:inset 0 0 0 3px #fff9,0 0 0 3px #0001}";document.head.appendChild(st);document.querySelectorAll('select').forEach(function(s){ var has=[].some.call(s.options,function(o){return o.value==='walnut'}); if(has&&![].some.call(s.options,function(o){return o.value==='edeon'})){var o=document.createElement('option');o.value='edeon';o.textContent='Edeon (yog\u2018och)';s.insertBefore(o,s.firstChild);s.value=S.th}});})();(function(){var st=document.createElement('style');st.id='edeonCss2';st.textContent="#board[data-th=edeon] .pc{width:var(--pz,80%)!important;height:var(--pz,80%)!important;border-radius:50%!important;background-size:auto!important}"+"#board[data-th=edeon] .pc.w{background:radial-gradient(circle at 35% 28%,#fff 0,#f2f2f2 35%,#b9b9b9 100%)!important;border:2px solid #9a9a9a!important;box-shadow:0 3px 4px #0007,inset 0 -3px 4px #0003,inset 0 2px 3px #fff!important}"+"#board[data-th=edeon] .pc.b{background:radial-gradient(circle at 35% 28%,#8a8a8a 0,#3a3a3a 35%,#0b0b0b 100%)!important;border:2px solid #000!important;box-shadow:0 3px 4px #000a,inset 0 -3px 4px #0008,inset 0 2px 3px #777!important}"+"#board[data-th=edeon] .pc::before{content:'';position:absolute;inset:14%;border-radius:50%;border:3px solid #0004;box-shadow:inset 0 0 0 3px #fff3,0 0 0 3px #0002}"+"#board[data-th=edeon] .pc.w::before{border-color:#8885;box-shadow:inset 0 0 0 3px #fff9,0 0 0 3px #0001}"+"#board[data-th=edeon] .pc.k::before{inset:10%;border:3px solid #e0a800;box-shadow:inset 0 0 0 3px #ffe58a88,0 0 7px #ffc400,0 0 0 2px #7a5600aa}"+"#board[data-th=edeon] .pc.k::after{content:'\\265B';color:#ffcf33;font-size:clamp(14px,5vw,32px);text-shadow:0 1px 1px #000,0 0 6px #ff9d00}"+"#board[data-th=edeon] .pc.k.w::after{color:#d99a00;text-shadow:0 1px 1px #fff8,0 0 5px #ffb300}";document.head.appendChild(st);})();(function(){var st=document.createElement('style');st.id='cleanCss';st.textContent="html:root:not([data-theme=zz]){--bg:#1b1450;--pn:#211b57;--tx:#f0ecff;--mu:#a9a3d6;--bd:#3a3280;--ac:#4fb59a}"+"html,body{background:#1b1450!important}body{background:linear-gradient(160deg,#1b1450,#3a1a7a 45%,#0f1c4d) fixed!important;min-height:100vh;color:#f0ecff}"+"header{display:none!important}.tabs button[data-t=ed],.tabs button[data-t=pdn]{display:none!important}";document.head.appendChild(st);['dt-fmjd','dt-idf'].forEach(function(id){var t=document.getElementById(id);if(t){var p=t.previousElementSibling;if(p)p.style.display='none';t.style.display='none'}});var sb=document.querySelector('button[onclick="saveDT()"]');if(sb)sb.style.display='none';S.open='std';var cs=document.querySelector('select[data-s=col]');var rw=cs&&cs.parentElement;if(rw&&typeof IDF780!=='undefined'){var sel=document.createElement('select');sel.id='i780';sel.innerHTML='<option value="">Standart</option><option value="*">IDF 780 · tasodifiy</option>'+IDF780.map(function(x){return '<option value="'+x.id+'">'+x.id+'</option>'}).join('');var r=document.createElement('div');r.className='row';r.innerHTML='<span>IDF 780</span>';r.appendChild(sel);rw.parentNode.insertBefore(r,rw.nextSibling);sel.onchange=function(){var v=sel.value;if(!v){S.open='std'}else{var L=IDF780.filter(function(x){return v==='*'||x.id===v});DT.idf=L.map(function(x){return x.id+': '+x.moves}).join('\n');S.open='idf'}sv();newGame()};}})();S.mode='local';skin();newGame();
