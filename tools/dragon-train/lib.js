const R=require('../../kkrules.js'),{spawn}=require('child_process'),fs=require('fs'),z=require('zlib');
const enc=(b,s,h)=>{let o=(s>0?1:2)+(h==null?'':' '+h)+'\n';for(let y=0;y<8;y++){for(let x=(y%2===0?7:6);x>=0;x-=2){const p=b[y*8+x];o+=(p===0?0:p>0?(p===1?5:9):(p===-1?6:10))+' '}o+='\n'}return o};
class Eng{constructor(cmd,env){this.p=spawn(cmd,[],{cwd:process.cwd(),env:{...process.env,...env},stdio:['pipe','pipe','ignore']});this.b='';this.q=[];this.p.stdout.on('data',d=>{this.b+=d;let i;while((i=this.b.indexOf('\n'))>=0){const l=this.b.slice(0,i);this.b=this.b.slice(i+1);const f=this.q.shift();f&&f(l.trim().split(' ').map(Number))}})}
 cmd(s){this.p.stdin.write(s)} ask(b,s,t){return new Promise(r=>{this.q.push(r);this.p.stdin.write(enc(b,s,t.toFixed(3)))})}}
const i32=i=>{const r=7-(i>>3),c=i&7;return r*4+(c>>1)};
function pick(b,s,v){const f=v[1]*8+7-v[0],t=v[3]*8+7-v[2];let L=R.moves(b,s).filter(m=>m.from===f&&m.to===t&&m.caps.length===v[4]);if(L.length>1&&v.length>7)L=L.filter(m=>m.caps.reduce((x,c)=>(x|1<<i32(c))>>>0,0)===v[7]);return L[0]}
const G=()=>z.gunzipSync(fs.readFileSync((process.env.PARTIYALAR||'bot_partiyalar.jsonl.gz'))).toString().split('\n').map(x=>JSON.parse(x));
const start=f=>{const [s,a,c]=f.split(':');const b=Array(64).fill(0);for(const x of [a,c])for(const q of x.slice(1).split(','))b[(8-+q[1])*8+q.charCodeAt(0)-97]=x[0]==='W'?1:-1;return [b,s==='W'?1:-1]};
module.exports={R,Eng,enc,pick,G,start,i32};
