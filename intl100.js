(function(root){
'use strict';
// Original JS implementation of the published international draughts rules.
// Reference: https://lidraughts.org/variant/standard (FMJD standard).
// This experimental module deliberately does not change the 8x8 engine.
const W=1,B=2,WK=3,BK=4,DIR=[[-1,-1],[-1,1],[1,-1],[1,1]];
const side=p=>p===W||p===WK?W:p===B||p===BK?B:0;
const other=s=>s===W?B:W;
const king=p=>p===WK||p===BK;
function rc(n){if(!Number.isInteger(n)||n<1||n>50)throw RangeError('square');const r=Math.floor((n-1)/5);return [r,2*((n-1)%5)+(r%2?0:1)];}
function sq(r,c){return r>=0&&r<10&&c>=0&&c<10&&(r+c)%2===1?r*5+Math.floor(c/2)+1:0;}
function initial(){const b=Array(51).fill(0);for(let i=1;i<=20;i++)b[i]=B;for(let i=31;i<=50;i++)b[i]=W;return b;}
function validate(b,t){
 if(!Array.isArray(b)||b.length!==51||b[0]!==0||!b.every(p=>Number.isInteger(p)&&p>=0&&p<=4)||(t!==W&&t!==B))throw Error('invalid position');
 for(let i=1;i<=50;i++)if((b[i]===W&&i<=5)||(b[i]===B&&i>=46))throw Error('uncrowned man');
}
function legal(b,t){
 validate(b,t);let max=0,results=[];
 for(let from=1;from<=50;from++){
  const p=b[from];if(side(p)!==t)continue;
  const work=b.slice();work[from]=0;
  const path=[from],caps=[],seen=new Set();
  function dfs(at){
   const [r,c]=rc(at);let next=false;
   for(const [dr,dc] of DIR){
    if(!king(p)){
     const e=sq(r+dr,c+dc),land=sq(r+2*dr,c+2*dc);
     if(e&&land&&side(work[e])===other(t)&&!seen.has(e)&&!work[land]){
      next=true;seen.add(e);caps.push(e);path.push(land);dfs(land);path.pop();caps.pop();seen.delete(e);
     }
    }else{
     let enemy=0;
     for(let k=1;k<10;k++){
      const n=sq(r+dr*k,c+dc*k);if(!n)break;
      if(work[n]){
       if(enemy||side(work[n])===t||seen.has(n))break;
       enemy=n;
      }else if(enemy){
       next=true;seen.add(enemy);caps.push(enemy);path.push(n);dfs(n);path.pop();caps.pop();seen.delete(enemy);
      }
     }
    }
   }
   if(!next&&caps.length){
    if(caps.length>max){max=caps.length;results=[];}
    if(caps.length===max)results.push({from,to:at,path:path.slice(),captures:caps.slice()});
   }
  }
  dfs(from);
 }
 if(max)return results;
 for(let from=1;from<=50;from++){
  const p=b[from];if(side(p)!==t)continue;const [r,c]=rc(from);
  for(const [dr,dc] of DIR){
   if(!king(p)&&dr!==(t===W?-1:1))continue;
   for(let k=1;k<10;k++){
    const to=sq(r+dr*k,c+dc*k);if(!to||b[to])break;
    results.push({from,to,path:[from,to],captures:[]});
    if(!king(p))break;
   }
  }
 }
 return results;
}
function samePath(a,b){return Array.isArray(a)&&a.length===b.length&&a.every((n,i)=>n===b[i]);}
function apply(b,t,path){
 const m=legal(b,t).find(x=>samePath(path,x.path));if(!m)throw Error('illegal move');
 const next=b.slice();let p=next[m.from];next[m.from]=0;
 for(const n of m.captures)next[n]=0;
 if(p===W&&m.to<=5)p=WK;else if(p===B&&m.to>=46)p=BK;
 next[m.to]=p;return {board:next,turn:other(t),move:m,promoted:p!==b[m.from]};
}
function positionKey(b,t){return t+':'+b.slice(1).join('');}
function smallEnd(b){
 const counts=[null,{n:0,k:0},{n:0,k:0}];
 for(let i=1;i<=50;i++){const p=b[i],s=side(p);if(s){counts[s].n++;if(king(p))counts[s].k++;}}
 for(const s of [W,B]){
  const a=counts[s],o=counts[other(s)];
  if(a.n===1&&a.k===1&&o.k>=1){if(o.n<=2)return 10;if(o.n===3)return 32;}
 }
 return 0;
}
function create(board=initial(),turn=W){
 validate(board,turn);const b=board.slice(),limit=smallEnd(b);
 return {board:b,turn,ply:0,quiet:0,endLimit:limit,endPly:0,seen:{[positionKey(b,turn)]:1},result:legal(b,turn).length?null:{winner:other(turn),reason:'no-moves'}};
}
function play(s,path){
 if(s.result)throw Error('game finished');
 const r=apply(s.board,s.turn,path),key=positionKey(r.board,r.turn),seen={...s.seen};
 seen[key]=(seen[key]||0)+1;
 const quiet=king(s.board[r.move.from])&&!r.move.captures.length?s.quiet+1:0;
 const limit=smallEnd(r.board),endLimit=limit;
 // Entering a new small material class starts its own move count.
 const endPly=limit&&limit===s.endLimit?s.endPly+1:0;
 let result=null;
 if(!legal(r.board,r.turn).length)result={winner:s.turn,reason:'no-moves'};
 else if(seen[key]>=3)result={winner:0,reason:'repetition'};
 else if(quiet>=50)result={winner:0,reason:'25-moves'};
 else if(endLimit&&endPly>=endLimit)result={winner:0,reason:'small-endgame'};
 return {board:r.board,turn:r.turn,ply:s.ply+1,quiet,endLimit,endPly,seen,result,last:r.move,promoted:r.promoted};
}
// Scan Hub uses W/B followed by 50 characters e,w,b,W,B.
function hubPosition(b,t){validate(b,t);return (t===W?'W':'B')+b.slice(1).map(p=>'ewbWB'[p]).join('');}
function hubMove(b,t,str){
 if(typeof str!=='string'||!/^\d{1,2}(?:[-x]\d{1,2})(?:x\d{1,2})*$/.test(str))throw Error('invalid Scan move');
 const parts=str.split(/[-x]/).map(Number),[from,to,...caps]=parts,cs=caps.slice().sort((a,b)=>a-b).join(',');
 const matches=legal(b,t).filter(m=>m.from===from&&m.to===to&&m.captures.slice().sort((a,b)=>a-b).join(',')===cs&&(str.includes('x')===!!m.captures.length));
 if(!matches.length)throw Error('illegal Scan move');
 return matches[0];
}
const api={W,B,WK,BK,rc,sq,initial,legal,apply,create,play,hubPosition,hubMove};
if(typeof module==='object'&&module.exports)module.exports=api;else root.SPIntl100=api;
})(typeof globalThis!=='undefined'?globalThis:this);
