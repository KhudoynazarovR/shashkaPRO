const {G,start,i32}=require('./lib.js'),fs=require('fs'),z=require('zlib');let o=[];
const bd=(b,s)=>{let t='';for(let i=0;i<64;i++){}const a=Array(32).fill(0);for(let i=0;i<64;i++)if(b[i])a[i32(i)]=b[i]===1?1:b[i]===2?2:b[i]===-1?3:4;return (s>0?1:-1)+' '+a.join('')};
const ini=bd(...start('W:Wa3,c3,e3,g3,b2,d2,f2,h2,a1,c1,e1,g1:Bb8,d8,f8,h8,a7,c7,e7,g7,b6,d6,f6,h6'));let h=0;
for(const l of z.gunzipSync(fs.readFileSync('../../partiyalar/games.txt.gz')).toString().split('\n')){const f=l.split('\t');if(!'123'.includes(f[5])||f[5]===''||!f[6]||f[7])continue;const m=f[6].trim().split(' ');if(m.length<20)continue;h++;o.push(`${f[5]==='1'?1:f[5]==='3'?-1:0} 1 ${ini} ${m.length} `+m.map(x=>[...x].map(c=>{const k=c.charCodeAt(0);return (k>=97?k-97:k-65+26)}).join(',')).join(' '))}
let n=0;for(const g of G()){if(g.time)continue;const w=(g.wb&&g.bb)?4:(g.we>1900&&g.be>1900?2:0);if(!w)continue;n++;o.push(`${g.r} ${w} ${bd(...start(g.fen))} ${g.m.length} `+g.m.map(p=>p.map(i32).join(',')).join(' '))}
fs.writeFileSync('games.txt',o.join('\n')+'\n');console.log(h,n);
