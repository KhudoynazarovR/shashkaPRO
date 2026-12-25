// sarmat777 va coletteBOT yurishlaridan kitob: kamida 3 marta o'ynalgan, yutqazmagan
const {G,start,R,i32}=require('./lib.js'),fs=require('fs');const M=new Map(),S=new Set(['sarmat777','coletteBOT','Adder']);
for(const g of G()){if(g.time)continue;let [b,s]=start(g.fen);for(let i=0;i<g.m.length&&i<30;i++){const L=R.moves(b,s),m=L.find(m=>m.from===g.m[i][0]&&m.path.join()===g.m[i].slice(1).join());const n=s>0?g.w:g.b;if(S.has(n)&&L.length>1){const k=b.map(v=>v+2).join('')+(s>0?'w':'b');const o=M.get(k)||M.set(k,{}).get(k),q=o[m.from+'-'+m.path.join('-')]||=[0,0,0];q[g.r*s>0?0:g.r===0?1:2]++}b=m.board;s=-s}}
const B={};let n=0;for(const [k,o] of M){let best=null,bs=-1;for(const [m,[w,d,l]] of Object.entries(o)){const t=w+d+l;if(t<3||l*20>t)continue;const sc=(w+d*.5+1)/(t+2)+Math.min(t,40)/100;if(sc>bs){bs=sc;best=[m,w,d,l]}}if(best){B[k]=best;n++}}
fs.writeFileSync('kitob.json',JSON.stringify(B));console.log('kitobdagi pozitsiya',n);
