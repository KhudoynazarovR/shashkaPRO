'use strict';
const R=require('./vrules')._t,P=require('./puzimg');
const eq=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const id=a=>a[0]*8+a[1];
const sq=a=>({r:a[0],c:a[1]});
const ok=a=>Array.isArray(a)&&a.length===2&&a.every(x=>Number.isInteger(x)&&x>=0&&x<8);
const label=a=>'abcdefgh'[a[1]]+(8-a[0]);
const center=(a,flip)=>[68+80*(flip?7-a[1]:a[1]),68+80*(flip?7-a[0]:a[0])];
const boardCopy=b=>b.map(r=>r.slice());
function captureTrace(g,i){
 // Never overlay the later capture route on the earlier preparation position.
 const before=i.frames?.[i.ply],after=i.frames?.[i.ply+1],h=g.highlight;
 if(!before||!after||!h||!Array.isArray(g.m))return null;
 const board=boardCopy(before.b),side=i.side;
 const start={b:boardCopy(board),dead:[],forced:null,turn:side};
 const steps=[];let s=start,exact=true,budget=20000;
 function one(st,a,b,c){
  const v=st.b[a[0]][a[1]],z=R.step(st,side,{from:sq(a),to:sq(b),captures:[sq(c)]},null);
  if(z.error)return null;
  return {st:z.st,keep:z.keep,step:{from:a,to:b,cap:c,promoted:v<=2&&z.st.b[b[0]][b[1]]>2}};
 }
 // Some clients archive the entire capture as one move (only origin, end and captured set).
 // Recover intermediate landings only when the rules yield exactly one possible route.
 function expand(st,a,b,caps){
  const solutions=[];
  function dfs(st,from,left,path){
   if(--budget<0||solutions.length>1)return;
   if(!left.length){if(eq(from,b)&&st.turn!==side)solutions.push({st,steps:path});return;}
   if(st.turn!==side)return;
   for(const cap of left){
    const dr=cap[0]-from[0],dc=cap[1]-from[1];
    if(!dr||Math.abs(dr)!==Math.abs(dc))continue;
    const r=Math.sign(dr),c=Math.sign(dc);
    for(let n=1;n<8;n++){
     const to=[cap[0]+r*n,cap[1]+c*n];if(!ok(to))break;
     if(st.b[to[0]][to[1]])break;
     const z=one(st,from,to,cap);if(!z)continue;
     dfs(z.st,to,left.filter(x=>!eq(x,cap)),path.concat(z.step));
     if(budget<0||solutions.length>1)return;
    }
   }
  }
  dfs(st,a,caps,[]);
  return budget>=0&&solutions.length===1?solutions[0]:null;
 }
 for(let j=h.start;j<=h.end;j++){
  const m=g.m[j];if(!m)return null;
  const a=m.slice(0,2),b=m.slice(2,4),caps=m[4]||[];
  if(!ok(a)||!ok(b)||!caps.length||!caps.every(ok))return null;
  if(caps.length===1){const z=one(s,a,b,caps[0]);if(!z){exact=false;break;}steps.push(z.step);s=z.st;}
  else{const z=expand(s,a,b,caps);if(!z){exact=false;break;}steps.push(...z.steps);s=z.st;}
 }
 if(!exact||steps.length!==i.total||s.turn===side||JSON.stringify(s.b)!==JSON.stringify(after.b)||new Set(steps.map(x=>id(x.cap))).size!==steps.length)
  return {board,steps:[],exact:false};
 return {board,steps,exact:true};
}
function effects(trace,flip){
 if(!trace.exact||!trace.steps.length)return '';
 const steps=trace.steps,first=steps[0].from,last=steps.at(-1).to;
 const pt=a=>center(a,flip),num=v=>Math.round(v*100)/100;
 let rings='',arrows='',badges='',prom='';
 function ring(a,r,color,width,extra=''){
  const [x,y]=pt(a);return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" '+extra+'/>';
 }
 rings+=ring(first,36,'#b77e24',3)+ring(first,33,'#fff0a3',3);
 for(const s of steps)rings+=ring(s.cap,35,'#e4ac39',7,'opacity=".35"')+ring(s.cap,33,'#fff2a6',2);
 rings+=ring(last,23,'#fbe5a0',2.5,'stroke-dasharray="4 3"');
 // Keep discs legible: each arrow is interrupted at the captured piece.
 for(let j=0;j<steps.length;j++){
  const s=steps[j],a=pt(s.from),b=pt(s.to),c=pt(s.cap),dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy),ux=dx/L,uy=dy/L;
  const mid=(c[0]-a[0])*ux+(c[1]-a[1])*uy,lo=j===0?36:10,hi=L-10;
  const p=t=>[num(a[0]+t*ux),num(a[1]+t*uy)];
  const line=(u,v)=>{if(v<=u)return '';const x=p(u),y=p(v);return '<path d="M'+x.join(' ')+' L'+y.join(' ')+'" fill="none" stroke="#51300f" stroke-width="7" stroke-linecap="round"/><path d="M'+x.join(' ')+' L'+y.join(' ')+'" fill="none" stroke="#ffdf79" stroke-width="4" stroke-linecap="round"/>';};
  arrows+='<g data-jump="'+(j+1)+'" data-from="'+label(s.from)+'" data-to="'+label(s.to)+'" data-capture="'+label(s.cap)+'">'+line(lo,mid-35)+line(mid+35,hi);
  const tip=p(hi),end=p(hi-11),nx=-uy*7,ny=ux*7;
  arrows+='<polygon points="'+tip.join(',')+' '+num(end[0]+nx)+','+num(end[1]+ny)+' '+num(end[0]-nx)+','+num(end[1]-ny)+'" fill="#fff1af" stroke="#8b5a20" stroke-width="1"/></g>';
  // Place repeated landing labels in distinct corners, rather than stacking numbers.
  const same=steps.slice(0,j).filter(q=>eq(q.to,s.to)).length,offsets=[[25,25],[-25,25],[25,-25],[-25,-25],[0,29],[29,0],[-29,0],[0,-29]],o=offsets[same%offsets.length];
  const x=b[0]+o[0],y=b[1]+o[1];
  badges+='<g data-step="'+(j+1)+'"><circle cx="'+x+'" cy="'+y+'" r="12" fill="#261b11" stroke="#f9d46a" stroke-width="1.8"/><text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" font-size="14" font-weight="700" fill="#fff4d2">'+(j+1)+'</text></g>';
  if(s.promoted)prom+='<g data-promotion="'+label(s.to)+'"><text x="'+(b[0]-16)+'" y="'+(b[1]-17)+'" font-size="23" fill="#ffdd78" stroke="#4e2f10" stroke-width=".6" text-anchor="middle">&#9819;</text></g>';
 }
 return '<g id="capture-effects">'+rings+arrows+badges+prom+'</g>';
}
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function name(v,max=22){
 const raw=String(v||'').normalize('NFKC').replace(/[\p{Cf}\p{Cc}]/gu,'').trim();
 // Decorative characters in nicknames are often missing from server fonts. Preserve the readable name.
 const clean=raw.replace(/[^\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}0-9 ._'’\-]/gu,'').replace(/\s+/g,' ').trim();
 const out=clean||raw||'O‘yinchi';return Array.from(out).length>max?Array.from(out).slice(0,max-1).join('')+'…':out;
}
function svg(g,i,av){
 const flip=g.win==='black',trace=captureTrace(g,i),b=trace?trace.board:i.frames?.[i.ply]?.b||i.board;
 const base=P.svgBoard(b,flip?'b':'w',null).replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'');
 const effect=trace?effects(trace,flip):'',win=name(flip?g.b:g.w),opp=name(flip?g.w:g.b);
 const elo=flip?g.be:g.we,other=flip?g.we:g.be;
 const tx=(x,y,v,size,fill='#f5e9d6',weight=400)=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'" font-weight="'+weight+'">'+escape(v)+'</text>';
 const gold='#f3ce71',mute='#c9bca8',result=flip?'0–1':'1–0',line=y=>'<path d="M900 '+y+'H1390" stroke="#665033" stroke-width="2"/>';
 const pic=av&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(av)?'<image xlink:href="'+av+'" x="900" y="206" width="132" height="132" clip-path="url(#avatar)"/>':tx(945,288,Array.from(win)[0]||'?',44,gold,700);
 const nameSize=Array.from(win).length>15?25:Array.from(win).length>10?31:36;
 let route='',promotion='',finish='';
 if(trace?.exact){
  const a=[trace.steps[0].from,...trace.steps.map(x=>x.to)].map(label);
  const lines=[];for(let k=0;k<a.length;k+=7)lines.push(a.slice(k,k+7).join(' : '));
  route=tx(900,726,'Urish ketma-ketligi',21,mute)+lines.map((v,k)=>tx(900,765+k*33,v,lines.length>1?24:28,gold,700)).join('');
  const y=765+lines.length*33+17,pr=trace.steps.find(x=>x.promoted);
  if(pr)promotion=tx(900,y,'♛  '+label(pr.to)+' — damkaga aylanish',23);
  finish=tx(900,y+(pr?36:0),'◎  '+a.at(-1)+' — yakuniy katak',23);
 }else route=tx(900,742,'Aniq urish yo‘li arxivda mavjud emas',20,mute);
 return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1440" height="1040" viewBox="0 0 1440 1040"><defs><linearGradient id="wgGold" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#98702b"/><stop offset=".3" stop-color="#fff2af"/><stop offset=".57" stop-color="#c48c2c"/><stop offset=".82" stop-color="#fff0a4"/><stop offset="1" stop-color="#af7c2b"/></linearGradient><clipPath id="avatar"><circle cx="966" cy="272" r="66"/></clipPath></defs><rect width="1440" height="1040" fill="#191510"/><rect x="14" y="14" width="1412" height="1012" rx="26" fill="none" stroke="url(#wgGold)" stroke-width="4"/><g font-family="DejaVu Sans,sans-serif">'+
 '<text x="44" y="69" font-size="35" font-weight="700" fill="#fff3df">Shashka<tspan fill="#f3ce71">PRO</tspan></text>'+tx(44,123,'Haftaning eng chiroyli o‘yini',43,'#fff3df',700)+'<path d="M44 145H1390" stroke="#665033" stroke-width="2"/>'+
 '<g transform="translate(44 166) scale(1.168)" id="weekly-board">'+base+effect+'</g>'+
 tx(900,190,'HAFTA G‘OLIBI',22,gold,700)+'<circle cx="966" cy="272" r="70" fill="#31271e" stroke="url(#wgGold)" stroke-width="4"/>'+pic+'<circle cx="966" cy="272" r="74" fill="none" stroke="#9a7335" stroke-width="2"/>'+
 tx(1056,255,win,nameSize,'#fff3df',700)+tx(1056,293,(elo?'ELO '+elo+' · ':'')+(flip?'Qora':'Oq'),23,mute)+tx(900,388,'Raqib: '+opp+(other?' · '+other:''),23,mute)+line(414)+
 tx(900,485,i.total+' ta urish',59,gold,700)+tx(900,531,i.men+' dona · '+i.kings+' damka',30)+
 tx(900,586,'Natija',21,mute)+tx(900,619,result,29,'#fff3df',700)+tx(1065,586,'Vaqt',21,mute)+tx(1065,619,String(g.tc||'—').slice(0,12),29,'#fff3df',700)+tx(1230,586,'Partiya',21,mute)+tx(1230,619,i.moves+' yurish',27,'#fff3df',700)+line(650)+
 tx(900,690,i.comboMove+'-yurish · '+(flip?'Qoralar':'Oqlar')+' navbati',24)+route+promotion+finish+line(943)+tx(900,977,'Urishdan oldingi pozitsiya',23,gold)+'</g></svg>';
}
module.exports={svg,captureTrace,effects,center,label};
