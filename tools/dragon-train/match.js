// node match.js A B envA envB time pairs seed
const {R,Eng,pick,G,start}=require('./lib.js');const [,,A,B,ea,eb,t,pairs,seed]=process.argv;const T=require('../../tbprobe.js');
const pe=s=>Object.fromEntries((s||'').split(',').filter(x=>x.includes('=')).map(x=>x.split('=')));
const E=[new Eng(A,pe(ea)),new Eng(B,pe(eb))];let sd=+seed||1;const rn=n=>(sd=(sd*1103515245+12345)&0x7fffffff,(sd>>8)%n);
const g=G().filter(x=>x.fen.split(",").length===23&&x.m.length>30&&x.wb&&x.bb);const [tA,tB]=t.split('/').map(Number);
(async()=>{let W=0,D=0,L=0,dp=[0,0],dn=[0,0],used=new Set();
for(let k=0;k<+pairs;k++){let b,s;for(;;){const q=g[rn(g.length)];[b,s]=start(q.fen);for(let i=0;i<8;i++){const m=R.moves(b,s).find(m=>m.from===q.m[i][0]&&m.path.join()===q.m[i].slice(1).join());b=m.board;s=-s}const key=b.join('')+s;if(!used.has(key)){used.add(key);break}}
 for(let c=0;c<2;c++){let x=b.slice(),y=s,seen={},quiet=0,res=0;E.forEach(e=>e.cmd('9 0\n'));for(let p=0;p<260;p++){const M=R.moves(x,y);if(!M.length){res=-y;break}const n=x.filter(Boolean).length;if(n<=5){const v=T.value(x,y);if(v!=null&&v!==255){res=v===0?0:v<128?y:-y;break}}
  const ky=x.join()+y;if((seen[ky]=(seen[ky]||0)+1)>=3||quiet>=30)break;let m=M[0];if(M.length>1){const w=(y>0?0:1)^c,v=await E[w].ask(x,y,w?(tB||tA):tA);m=pick(x,y,v);if(v[6]&&n>8){dp[w]+=v[6];dn[w]++}if(!m){console.log('NOTOGRI',w,v,x.join());process.exit(1)}}
  quiet=m.caps.length||Math.abs(x[m.from])===1?0:quiet+1;x=m.board;y=-y}
  const r=c?-res:res;r>0?W++:r<0?L++:D++}
 if(k%10===9||k===pairs-1)console.log(`A: +${W} =${D} -${L}  chuqurlik ${(dp[0]/dn[0]).toFixed(1)}/${(dp[1]/dn[1]).toFixed(1)}`)}
const N=W+D+L,sc=(W+D/2)/N;console.log('ball',(sc*100).toFixed(1)+'%','elo',Math.round(-400*Math.log10(1/sc-1)));process.exit()})();
