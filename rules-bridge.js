(function(){
const DIRS=[[1,1],[1,-1],[-1,1],[-1,-1]];
const EMPTY=0,WHITE=1,BLACK=2,WHITE_KING=3,BLACK_KING=4;
// Checkers (chk.js): oddiy dona faqat oldinga oladi, damka bir katak. Belgisi doskaning o'zida (b.chk) yoki butun oynada (window.SP_CHK)
function isChk(b){return !!(b&&b.chk)||!!window.SP_CHK}
function clone(b){const n=b.map(r=>r.slice());if(b.chk)n.chk=1;return n}
function inside(r,c){return r>=0&&r<8&&c>=0&&c<8}
function isWhite(p){return p===WHITE||p===WHITE_KING}
function isBlack(p){return p===BLACK||p===BLACK_KING}
function isKing(p){return p===WHITE_KING||p===BLACK_KING}
function sameSide(a,b){return(isWhite(a)&&isWhite(b))||(isBlack(a)&&isBlack(b))}
function startPosition(){const b=Array.from({length:8},()=>Array(8).fill(EMPTY));for(let r=0;r<3;r++)for(let c=0;c<8;c++)if((r+c)%2)b[r][c]=BLACK;for(let r=5;r<8;r++)for(let c=0;c<8;c++)if((r+c)%2)b[r][c]=WHITE;return b}
function simpleMoves(b,r,c){
  const p=b[r][c],out=[];if(!p)return out;
  const one=isChk(b);if(isKing(p)){for(const d of DIRS){let nr=r+d[0],nc=c+d[1];while(inside(nr,nc)&&!b[nr][nc]){out.push({from:{r,c},to:{r:nr,c:nc},captures:[]});if(one)break;nr+=d[0];nc+=d[1]}}}
  else{const dr=isWhite(p)?-1:1;for(const d of DIRS)if(d[0]===dr){const nr=r+d[0],nc=c+d[1];if(inside(nr,nc)&&!b[nr][nc])out.push({from:{r,c},to:{r:nr,c:nc},captures:[]})}}
  return out
}
const DEADS=new WeakMap(),ENDED=new WeakMap();
function deadOf(b){return DEADS.get(b)||[]}
function isDeadSq(d,r,c){for(let i=0;i<d.length;i++)if(d[i].r===r&&d[i].c===c)return true;return false}
function rawCaptures(b,r,c,dead){
  const p=b[r][c],out=[];if(!p)return out;
  const chk=isChk(b),fw=chk&&!isKing(p)?(isWhite(p)?-1:1):0;
  if(isKing(p)&&!chk){for(const d of DIRS){let nr=r+d[0],nc=c+d[1],enemy=null;while(inside(nr,nc)){const x=b[nr][nc];if(!x){if(enemy)out.push({from:{r,c},to:{r:nr,c:nc},captures:[enemy]})}else{if(sameSide(p,x)||enemy||isDeadSq(dead,nr,nc))break;enemy={r:nr,c:nc}}nr+=d[0];nc+=d[1]}}}
  else{for(const d of DIRS){if(fw&&d[0]!==fw)continue;const mr=r+d[0],mc=c+d[1],lr=r+2*d[0],lc=c+2*d[1];if(inside(lr,lc)&&b[mr][mc]&&!sameSide(p,b[mr][mc])&&!isDeadSq(dead,mr,mc)&&!b[lr][lc])out.push({from:{r,c},to:{r:lr,c:lc},captures:[{r:mr,c:mc}]})}}
  return out
}
function keepStep(b,m){
  const n=clone(b),p=n[m.from.r][m.from.c];n[m.from.r][m.from.c]=EMPTY;
  // butun zanjir (path) bitta qadamda kelsa: yo'lda oxirgi qatorga tegsa ham damka bo'ladi (rus qoidasi) — server bilan bir xil
  const prom=r=>(p===WHITE&&r===0)||(p===BLACK&&r===7);
  n[m.to.r][m.to.c]=(prom(m.to.r)||(m.path&&m.path.some(q=>prom(q.r))))?(p===WHITE?WHITE_KING:BLACK_KING):p;
  if(m.captures.length)DEADS.set(n,deadOf(b).concat(m.captures));
  if(isChk(b)&&n[m.to.r][m.to.c]!==p)ENDED.set(n,{r:m.to.r,c:m.to.c});   // Checkers: damkaga chiqqan dona shu yerda to'xtaydi
  return n
}
function captureSteps(b,r,c){
  const e=ENDED.get(b);if(e&&e.r===r&&e.c===c)return [];
  const dead=deadOf(b),raw=rawCaptures(b,r,c,dead);
  if(raw.length<2||!isKing(b[r][c])||isChk(b))return raw;
  const groups=new Map();
  for(const s of raw){const k=s.captures[0].r*8+s.captures[0].c;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(s)}
  const out=[];
  for(const g of groups.values()){
    const cont=g.filter(s=>{const n=keepStep(b,s);return rawCaptures(n,s.to.r,s.to.c,deadOf(n)).length>0});
    out.push(...(cont.length?cont:g))
  }
  return out
}
function applyStep(b,m){
  const n=keepStep(b,m);
  if(m.captures.length&&(ENDED.has(n)||!rawCaptures(n,m.to.r,m.to.c,deadOf(n)).length)){
    deadOf(n).forEach(x=>{n[x.r][x.c]=EMPTY});DEADS.delete(n);ENDED.set(n,{r:m.to.r,c:m.to.c})
  }
  return n
}
function continueCapture(b,r,c,origin,caps,path,out){
  const steps=captureSteps(b,r,c);
  if(!steps.length){out.push({from:origin,to:{r,c},captures:caps.slice(),path:path.slice()});return}
  for(const s of steps)continueCapture(keepStep(b,s),s.to.r,s.to.c,origin,caps.concat(s.captures),path.concat([s.to]),out)
}
function allCaptures(b,side){
  const out=[];for(let r=0;r<8;r++)for(let c=0;c<8;c++){const p=b[r][c];if(!p||(side===WHITE&&!isWhite(p))||(side===BLACK&&!isBlack(p)))continue;for(const s of captureSteps(b,r,c))continueCapture(keepStep(b,s),s.to.r,s.to.c,{r,c},s.captures,[s.to],out)}return out
}
function getAllMoves(b,side){
  const caps=allCaptures(b,side);if(caps.length)return caps;const out=[];
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){const p=b[r][c];if(!p||(side===WHITE&&!isWhite(p))||(side===BLACK&&!isBlack(p)))continue;out.push(...simpleMoves(b,r,c))}
  return out
}
function applyMove(b,m){
  const n=clone(b),p=n[m.from.r][m.from.c];n[m.from.r][m.from.c]=EMPTY;m.captures.forEach(x=>n[x.r][x.c]=EMPTY);
  let q=p;const pr=r=>(p===WHITE&&r===0)||(p===BLACK&&r===7);if(pr(m.to.r)||(m.path&&m.path.some(x=>pr(x.r))))q=p===WHITE?WHITE_KING:p===BLACK?BLACK_KING:p;n[m.to.r][m.to.c]=q;return n
}
// Server position includes Turkish-capture blockers; hydrate without losing WeakMap metadata.
function boardFromRoomState(position){
  if(!position||!Array.isArray(position.b)||position.b.length!==8||!position.b.every((row,r)=>Array.isArray(row)&&row.length===8&&row.every((p,c)=>Number.isInteger(p)&&p>=0&&p<=4&&(!p||(r+c)%2===1))))return null;
  const b=clone(position.b),dead=position.dead||[];if(position.chk)b.chk=1;
  if(!Array.isArray(dead)||!dead.every(q=>q&&Number.isInteger(q.r)&&Number.isInteger(q.c)&&inside(q.r,q.c)&&b[q.r][q.c]))return null;
  if(dead.length)DEADS.set(b,dead.map(q=>({r:q.r,c:q.c})));
  return b;
}
window.rcBoardFromRoomState=boardFromRoomState;
window.WHITE=WHITE;window.BLACK=BLACK;
window.initialBoard=startPosition;
window.applyStep=applyStep;window.captureSteps=captureSteps;
window.simpleSteps=simpleMoves;window.allCaptures=allCaptures;
window.allMoves=getAllMoves;window.sameSide=sameSide;
window.isWhite=isWhite;window.isKing=isKing;window.applyMoveFull=applyMove;
})();
