'use strict';
const R=require('./kkrules'), L=require('./dragonlearn'), B=require('./dragonbook');
const engines={Dragon:require('./dragonai'),KestoG:require('./kestoai'),'King Kong':require('./kestoai'),'Dragon (kitobsiz)':require('./dragonai')};
let state={running:false,done:0,wins:0,draws:0,losses:0};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
function start(j){
 if(state.running)throw Error('Match already running');
 if(!Object.hasOwn(engines,j.a)||!Object.hasOwn(engines,j.b)||j.a===j.b||![10,50,100,500].includes(j.count)||!['1+0','1+1','3+2','5+0','10+5'].includes(j.tc))throw Error('Invalid match settings');
 const [min,inc]=j.tc.split('+').map(Number);
 state={running:true,done:0,wins:0,draws:0,losses:0,a:j.a,b:j.b,count:j.count,tc:j.tc};
 run(state,min,inc).catch(e=>{state.error=e.message;state.running=false;});
 return state;
}
async function run(s,min,inc){
 for(let g=0;g<s.count&&!s.stop;g++){
 const white=g%2?s.b:s.a,black=g%2?s.a:s.b;
 let b=Array.from({length:64},(_,i)=>((i>>3)+(i&7))%2===1?i<24?-1:i>=40?1:0:0),side=1,ply=0,result='draw',seen=new Map(),clock={1:min*60000,'-1':min*60000};
 const ab=[s.a,s.b].includes('Dragon (kitobsiz)'),opening=ab?B.pairedStart(Math.floor(g/2)):null;
 s.game=g+1;s.white=white;s.black=black;s.history=opening?opening.history:[{board:b.slice(),side}];if(opening){b=opening.board.slice();ply=2;}s.ply=ply;s.clock={...clock};
 for(;ply<300&&!s.stop;ply++){
 s.turn=side;s.clock={...clock};s.turnAt=Date.now();
 const moves=R.moves(b,side);if(!moves.length){result=side===1?black:white;break;}
 const key=b.join(',')+'|'+side;seen.set(key,(seen.get(key)||0)+1);if(seen.get(key)>=3)break;
 const name=side===1?white:black,E=engines[name],budget=Math.min(5,Math.max(.05,clock[side]/30000+inc*.7));
 const t=Date.now();let r;
 for(let n=0;n<10&&!s.stop;n++){
 r=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Engine timeout')),20000);E.move({board:b,side,time:budget,maxTime:budget,workshop:true,freshSearch:ab,openingBook:name==='Dragon',kk:name==='King Kong',book:name==='King Kong',rem:clock[side]/1000},v=>{clearTimeout(timer);resolve(v);});});
 if(r&&!r.error)break;
 if(!r||!['busy','notready'].includes(r.error))throw Error(r?.error||'Engine error');await pause(500);
 }
 if(s.stop)break;
 if(!r||r.error)throw Error('Engine unavailable');
 clock[side]-=Date.now()-t;if(clock[side]<=0){result=side===1?black:white;break;}
 const candidates=moves.filter(m=>m.from===r.from&&m.to===r.to);
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 let exact=candidates.filter(m=>!Number.isInteger(r.jumps)||m.caps.length===r.jumps);
 if(Array.isArray(r.path)&&r.path.length)exact=exact.filter(m=>same(m.path,r.path)||same([m.from,...m.path],r.path));
 if(Array.isArray(r.caps))exact=exact.filter(m=>same(m.caps,r.caps));
 if(!exact.length&&r.book)exact=candidates.slice(0,1);   // kitob javobida urilgan donalar soni yozilmagan (0)
 const m=exact.length===1?exact[0]:null;
 if(!m){
 const d={at:Date.now(),game:g+1,ply,engine:name,side,board:b.slice(),reply:r,candidates:moves,clock:{...clock},a:s.a,b:s.b,done:s.done};
 const x=L.db();(x.matchErrors||=[]).push(d);require('./store').save();
 console.error('[Dragon match move]',JSON.stringify(d));
 throw Error('Illegal or ambiguous engine move: '+name+' (diagnostic saved)');
 }
 b=m.board;clock[side]+=inc*1000;side=-side;s.ply=ply+1;s.history.push({board:b.slice(),side,from:m.from,to:m.to,path:m.path,caps:m.caps,book:!!r.book,depth:r.depth||null});s.clock={...clock};s.turn=side;s.turnAt=Date.now();await pause(20);
 }
 if(s.stop)break;
 s.turnAt=null;s.clock={...clock};s.done++;if(result==='draw')s.draws++;else if(result===s.a)s.wins++;else s.losses++;
 const gm={at:Date.now(),white,black,result,ply:s.ply,history:s.history,tc:s.tc};L.game(gm);archive(gm);
 }
 s.running=false;s.turnAt=null;
}
// Umumiy arxiv, «Botlar o‘yinlari»: har partiya yurishlari bilan
const WHO={Dragon:['bot_dragon','DragonBOT'],'King Kong':['bot_kingkong','King Kong BOT'],KestoG:['bot_kestog','KestoG'],'Dragon (kitobsiz)':['bot_dragon','DragonBOT (kitobsiz)']};
function gameOf(g){
 const h=g.history||[],w=WHO[g.white],b=WHO[g.black];if(h.length<3||!w||!b||!h[0]||!Array.isArray(h[0].board))return null;
 const start='bbbbbbbbbbbb........wwwwwwwwwwww',o=h[0].board.filter((p,i)=>((i>>3)+(i&7))%2).map(p=>({1:'w',2:'W','-1':'b','-2':'B'}[p]||'.')).join(''),rc=i=>[i>>3,i&7],m=[];
 for(const x of h.slice(1)){let f=x.from;const P=x.path&&x.path.length?x.path:[x.to];for(let i=0;i<P.length;i++){m.push([...rc(f),...rc(P[i]),x.caps&&x.caps.length?[rc(x.caps[i])]:[]]);f=P[i];}}
 return {id:'dgm_'+g.at,at:g.at,w:w[1],b:b[1],wu:w[0],bu:b[0],win:g.result==='draw'?'draw':g.result===g.white?'white':'black',why:g.result==='draw'?'draw':'finish',tc:g.tc,o:o===start?undefined:o,f:h[0].side===-1?'black':undefined,m};
}
function archive(g){try{const x=gameOf(g);if(x)require('./gamearchive').record(x);return !!x;}catch(e){console.log('[dvigatel match] arxiv:',e.message);return false;}}
function backfill(){   // bugungi (Toshkent) saqlangan partiyalar; qayta yozilsa takrorlanmaydi
 const st=require('./store');if(st.isReady&&!st.isReady())return setTimeout(backfill,3000).unref();
 const t0=Math.floor((Date.now()+18e6)/864e5)*864e5-18e6;(L.db().games||[]).filter(g=>g.at>=t0).forEach(archive);
}
setTimeout(backfill,8000).unref();
module.exports={gameOf,start,state:()=>state,stop:()=>{state.stop=true;return state;}};
