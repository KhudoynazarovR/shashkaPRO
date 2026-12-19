'use strict';
// Adapter for the independently installed GPL-3.0 Scan engine, Hub protocol.
// Upstream: https://github.com/rhalbersma/scan (Fabien Letouzey).
const path=require('node:path'),{spawn}=require('node:child_process'),readline=require('node:readline');
const rules=require('./intl100');
let active=false;
function search(board,turn,options={}){
 const binary=options.binary||process.env.SCAN100_BIN;
 const cwd=options.cwd||process.env.SCAN100_DIR||(binary&&path.dirname(binary));
 if(!binary||!path.isAbsolute(binary)||!cwd||!path.isAbsolute(cwd))return Promise.reject(Error('Scan 100 is not configured'));
 if(active)return Promise.reject(Error('Scan 100 busy'));
 const seconds=Math.min(3,Math.max(.1,Number(options.seconds)||.5));
 let position;
 try{position=rules.hubPosition(board,turn);if(!rules.legal(board,turn).length)throw Error('no legal moves');}catch(e){return Promise.reject(e);}
 active=true;
 return new Promise((resolve,reject)=>{
  let child,reader,timer,settled=false,phase='hello',bytes=0;
  function finish(err,value){
   if(settled)return;settled=true;clearTimeout(timer);
   if(reader)reader.close();
   if(child){try{child.stdin.end();child.kill('SIGKILL');}catch(e){}}
   active=false;
   if(err)reject(err);else resolve(value);
  }
  function send(s){if(!settled&&child.stdin.writable)child.stdin.write(s+'\n');}
  try{
   child=spawn(binary,['hub'],{cwd,stdio:['pipe','pipe','pipe'],shell:false,windowsHide:true});
   timer=setTimeout(()=>finish(Error('Scan 100 timed out')),15000);
   child.on('error',e=>finish(e));child.on('exit',()=>finish(Error('Scan 100 exited')));
   child.stdin.on('error',e=>finish(e));child.stderr.resume();
   child.stdout.on('data',b=>{bytes+=b.length;if(bytes>256*1024)finish(Error('Scan output limit'));});
   reader=readline.createInterface({input:child.stdout,crlfDelay:Infinity});
   reader.on('line',raw=>{
    if(settled)return;const line=raw.trim();
    if(line.startsWith('error'))return finish(Error('Scan protocol error'));
    if(phase==='hello'&&line==='wait'){phase='init';send('init');return;}
    if(phase==='init'&&line==='ready'){
     phase='search';send('pos pos='+position);send('level move-time='+seconds);send('go think');return;
    }
    if(phase==='search'&&/^done(?:\s|$)/.test(line)){
     const m=/(?:^|\s)move="?([0-9x-]+)"?(?:\s|$)/.exec(line);
     if(!m)return finish(Error('Scan returned no move'));
     try{finish(null,rules.hubMove(board,turn,m[1]));}catch(e){finish(e);}
    }
   });
   send('hub');
  }catch(e){finish(e);}
 });
}
module.exports={search};
