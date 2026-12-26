// Dragon uchun teng kuchli yo'llar daraxti: node yol.js <kenglik> <chuqurlik> chiqish.json  (alt — alt.c dan, partiyalar — PARTIYALAR)
const {G,start,R,i32}=require('./lib.js'),fs=require('fs'),{execFileSync,spawn}=require('child_process');const [,,WD,DEP,OUT]=process.argv;
const W=process.env.BAHO||'../../engine/dragon2.w',ALT=process.env.ALT||'./alt',N=(process.env.TUGUN||'5000000,2500000').split(','),MG=10,TOP=['coletteBOT','Adder','sarmat777','sheraliyev0196'];
const key=(b,s)=>b.map(v=>v+2).join('')+(s>0?'w':'b'),mk=m=>m.from+'-'+m.path.join('-'),arr=b=>{const a=Array(32).fill(0);b.forEach((v,i)=>{if(v)a[i32(i)]=v===1?1:v===2?2:v===-1?3:4});return a.join('')};
const DB=new Map(),SEED=new Map();const STD=start('W:Wa3,c3,e3,g3,b2,d2,f2,h2,a1,c1,e1,g1:Bb8,d8,f8,h8,a7,c7,e7,g7,b6,d6,f6,h6');
function walk(ms,f){let [b,s]=[STD[0].slice(),1];for(let i=0;i<ms.length;i++){const L=R.moves(b,s),m=L.find(ms[i]);if(!m)return;f(b,s,m,i);b=m.board;s=-s}}
const add=(M,k,m)=>{const o=M.get(k)||M.set(k,{}).get(k);o[m]=(o[m]||0)+1};let ns=0;
function game(w,b,r,ms){walk(ms,(x,s,m,i)=>{const me=s>0?w:b;if(i<34&&TOP.includes(me))add(DB,key(x,s),mk(m));if(r*s>0&&i<34&&['coletteBOT','Adder'].includes(s>0?b:w))add(SEED,key(x,s),mk(m))});if(r&&['coletteBOT','Adder'].includes(r>0?b:w))ns++}
for(const g of G()){if(g.time)continue;const [b,s]=start(g.fen);if(s!==1||b.join()!==STD[0].join())continue;game(g.w,g.b,g.r,g.m.map(p=>m=>m.from===p[0]&&m.path.join()===p.slice(1).join()))}
const sq=s=>(8-s[1])*8+s.charCodeAt(0)-97;for(const [w,b,r,t] of JSON.parse(fs.readFileSync(process.env.QOSHIMCHA||'yangi.json')))game(w,b,r,t.split(' ').map(x=>{const p=x.split(/[-:]/).map(sq);return m=>m.from===p[0]&&m.path[m.path.length-1]===p[1]}));
if(process.env.DBCH)fs.writeFileSync(process.env.DBCH,JSON.stringify(Object.fromEntries(DB)));
console.log('standart yutuqli partiyalar',ns,'pozitsiyalar',DB.size);
const run=(L,b)=>Promise.all([0,1].map(k=>new Promise(z=>{const p=spawn(ALT,[W,N[0]*(b?1:.4)|0,b?N[1]:0,MG]);let o='';p.stdout.on('data',d=>o+=d);p.on('close',()=>z(o.trim().split('\n')));p.stdin.end(L.filter((_,i)=>i%2===k).map(q=>q.s+' '+arr(q.b)).join('\n')+'\n')}))).then(r=>L.map((_,i)=>r[i%2][i>>1].split(' ').slice(1).map(x=>x.split(':').map(Number))));
const T={};const pick=(q,x)=>R.moves(q.b,q.s).find(m=>i32(m.from)===x[0]&&i32(m.path.at(-1))===x[1]&&m.caps.reduce((a,c)=>(a|1<<i32(c))>>>0,0)===x[2]);
(async()=>{for(const me of [1,-1]){let L=[{b:STD[0],s:1,p:1}];for(let d=0;d<+DEP&&L.length;d++){const Z=new Map(),put=(b,s,p,sd)=>{const k=key(b,s),o=Z.get(k);if(o){o.p+=p;o.sd|=sd}else Z.set(k,{b,s,p,sd})};let A=[],O=[];
 for(const q of L){const mv=R.moves(q.b,q.s);if(!mv.length)continue;if(mv.length===1){put(mv[0].board,-q.s,q.p,q.sd);continue}if(q.s===me)A.push(q);else{const o=DB.get(key(q.b,q.s));if(o){const S=Object.entries(o).sort((a,b)=>b[1]-a[1]),t=S.reduce((a,x)=>a+x[1],0);S.slice(0,4).filter((x,i)=>!i||x[1]/t>.06).forEach(x=>{const m=mv.find(m=>mk(m)===x[0]);put(m.board,-q.s,q.p*x[1]/t,q.sd)})}else O.push(q)}}
 if(A.length){const r=await run(A,1);A.forEach((q,i)=>{const k=key(q.b,q.s),sd=SEED.get(k)||{},a=r[i].map(x=>[pick(q,x),x[3]]).filter(x=>x[0]).sort((x,y)=>y[1]-x[1]).slice(0,5);if(!a.length)return;T[k]=a.map(([m,e])=>sd[mk(m)]?[mk(m),e,sd[mk(m)]]:[mk(m),e]);a.slice(0,4).forEach(([m])=>put(m.board,-q.s,q.p/Math.min(4,a.length)*(sd[mk(m)]?3:1),sd[mk(m)]?1:0))})}
 if(O.length){const r=await run(O,0);O.forEach((q,i)=>{const m=pick(q,r[i][0]);if(m)put(m.board,-q.s,q.p,q.sd)})}
 L=[...Z.values()].sort((a,b)=>b.p-a.p).slice(0,+WD);fs.writeFileSync(OUT,JSON.stringify(T));console.log(me>0?'oq':'qora',d+1,'tugun',A.length,O.length,'keyingi',Z.size,'jami',Object.keys(T).length)}}
const v=Object.values(T);console.log('tanlovli',v.filter(x=>x.length>1).length,'/',v.length)})();
