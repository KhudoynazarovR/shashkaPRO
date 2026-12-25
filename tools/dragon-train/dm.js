// node dm.js list.json step off t out
const {R,Eng,pick}=require('./lib.js'),fs=require('fs'),T=require('../../tbprobe.js');const [,,lf,st,off,t,out]=process.argv;
const L=JSON.parse(fs.readFileSync(lf));const E=[new Eng('./d2',{DRAGON_W:'w2.w'}),new Eng('./bridge.bin',{})];const el=[0,0],n=[0,0];
(async()=>{for(let k=+off;k<L.length;k+=+st)for(let c=0;c<2;c++){let x=L[k].b.slice(),y=L[k].side==='b'?-1:1,seen={},quiet=0,res=0,H=[];E[0].cmd('9 0\n');for(let p=0;p<260;p++){const M=R.moves(x,y);if(!M.length){res=-y;break}if(x.filter(Boolean).length<=5){const v=T.value(x,y);if(v!=null&&v!==255){res=v===0?0:v<128?y:-y;break}}
 const ky=x.join()+y;if((seen[ky]=(seen[ky]||0)+1)>=3||quiet>=30)break;let m=M[0];if(M.length>1){const w=(y>0?0:1)^c,a=Date.now(),v=await E[w].ask(x,y,+t);el[w]+=Date.now()-a;n[w]++;m=pick(x,y,v);if(!m){res=w?(c?-1:1):(c?1:-1);H.push('XATO'+w);break}H.push([w,m.from,...m.path,v[5]])}
 quiet=m.caps.length||Math.abs(x[m.from])===1?0:quiet+1;x=m.board;y=-y}
 fs.appendFileSync(out,JSON.stringify({id:L[k].id,c,r:c?-res:res,H})+'\n')}console.log('ms',(el[0]/n[0]).toFixed(0),(el[1]/n[1]).toFixed(0));process.exit()})();
