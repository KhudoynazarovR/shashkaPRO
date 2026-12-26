// Takrorlamaslik sinovi, boshlang'ich holatdan: node yolmatch.js <dvigatel> <soniya> <o'yinlar> <urug'> [eski]  — yangi (yo'llar + kitob) va eski (faqat kitob)
const {R,Eng,pick}=require('./lib.js'),P=require('../../dragonpath'),K=require('../../engine/dragon2-kitob.json'),T=require('../../tbprobe.js');const [,,X,t,N,sd,mode]=process.argv;
const E=[new Eng(X,{}),new Eng(X,{})];let s0=+sd;const rn=()=>(s0=(s0*1103515245+12345)&0x7fffffff,(s0>>8)%1000/1000);
const book=(b,s)=>{const e=K[P._t.keyOf(b,s)];return e&&R.moves(b,s).find(m=>P._t.idOf(m)===e[0])};
(async()=>{const r=[0,0,0],S=new Map();for(let g=0;g<+N;g++){let b=Array.from({length:64},(_,i)=>((i>>3)+(i&7))%2?(i<24?-1:i>=40?1:0):0),s=1,res=0,quiet=0,seen={},tr=[],h='';const me=g%2?-1:1;E.forEach(e=>e.cmd('9 0\n'));
 for(let p=0;p<260;p++){const M=R.moves(b,s);if(!M.length){res=-s;break}if(b.filter(Boolean).length<=5){const v=T.value(b,s);if(v!=null&&v!==255){res=v===0?0:v<128?s:-s;break}}const ky=b.join()+s;if((seen[ky]=(seen[ky]||0)+1)>=3||quiet>=30)break;
  let m=M[0];if(M.length>1){m=(s===me&&mode!=='eski'&&P.pick(b,s,'eski',tr))||book(b,s);if(!m)m=pick(b,s,await E[s===me?0:1].ask(b,s,+t*(.7+.6*rn())))}
  h+=P._t.idOf(m)+' ';quiet=m.caps.length||Math.abs(b[m.from])===1?0:quiet+1;b=m.board;s=-s}
 const z=res*me;P.end('eski',tr,z>0?'w':z<0?'l':'d');r[z>0?0:z<0?2:1]++;S.set(h,(S.get(h)||0)+1);if(g%100===99||g==N-1)console.log(`yangi +${r[0]} =${r[1]} -${r[2]}  har xil o'yin ${S.size}/${g+1}, eng ko'p takror ${Math.max(...S.values())}`)}process.exit()})();
