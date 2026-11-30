'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto'),{spawn}=require('child_process'),S=require('./store');
const MAX=4*1024*1024, LIMIT=24;
const builtin=['m0','m1','m2','m3'];
const idOk=id=>typeof id==='string'&&/^u_[a-f0-9]{24}$/.test(id);
const clamp=(v,d)=>Number.isFinite(Number(v))?Math.round(Math.max(0,Math.min(100,Number(v)))):d;
const title=s=>Array.from(String(s||'Musiqa').replace(/[\u0000-\u001f\u007f]/g,' ').trim()).slice(0,60).join('')||'Musiqa';
const builtPath=id=>path.join(__dirname,'reel_music',id+'.m4a');
function tracks(s){return builtin.filter(id=>fs.existsSync(builtPath(id))).map((id,j)=>({id,name:'Mavjud musiqa '+(Number(id.slice(1))+1),builtin:true,favorite:!!s.musicFavorites?.[id]})).concat(Object.entries(s.musicTracks||{}).filter(([,v])=>!v.deleted).map(([id,v])=>({id,name:v.name,builtin:false,favorite:!!s.musicFavorites?.[id]})));}
function settings(v,ids){v=v||{};const m=String(v.track||'none');return {track:m==='none'||m==='random'||ids.includes(m)?m:'none',volume:clamp(v.volume,35),effects:v.effects!==false,effectVolume:clamp(v.effectVolume,80)};}
function resolve(v,ids,seed){const s=settings(v,ids);if(s.track==='random'){let n=0;for(const c of String(seed))n=(n*31+c.charCodeAt(0))>>>0;s.track=ids.length?ids[n%ids.length]:'none';}return s;}
function ff(){if(process.env.FFMPEG_PATH)return process.env.FFMPEG_PATH;try{const p=require('ffmpeg-static');if(p&&fs.existsSync(p))return p;}catch(e){}return 'ffmpeg';}
function exec(args,ms=30000){return new Promise((resolve,reject)=>{const p=spawn(ff(),args,{stdio:['ignore','ignore','ignore']});let done=false;const finish=e=>{if(done)return;done=true;clearTimeout(timer);e?reject(e):resolve();};const timer=setTimeout(()=>{p.kill('SIGKILL');finish(Error('Audio vaqti tugadi'));},ms);p.on('error',()=>finish(Error('FFmpeg mavjud emas')));p.on('close',c=>finish(c===0?null:Error('Audio faylni o‘qib bo‘lmadi')));});}
function audioFormat(b){if(b.length<12)return null;if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WAVE')return 'wav';if(b.toString('ascii',4,8)==='ftyp')return 'mov';if(b.toString('ascii',0,3)==='ID3'||(b[0]===255&&(b[1]&224)===224))return 'mp3';return null;}
function decode(v){if(typeof v!=='string'||v.length>Math.ceil(MAX/3)*4||! /^[A-Za-z0-9+/]+={0,2}$/.test(v))throw Error('audio_invalid');const b=Buffer.from(v,'base64');if(!b.length||b.length>MAX)throw Error('audio_invalid');return b;}
let uploading=false;
async function normalize(b){if(uploading)throw Error('audio_busy');if(!Buffer.isBuffer(b)||!b.length||b.length>MAX||!audioFormat(b))throw Error('audio_invalid');uploading=true;let dir;
 try{dir=fs.mkdtempSync(path.join(os.tmpdir(),'weekly-audio-'));const input=path.join(dir,'in'),out=path.join(dir,'out.m4a');fs.writeFileSync(input,b);
 await exec(['-nostdin','-v','error','-y','-protocol_whitelist','file,pipe','-f',audioFormat(b),'-i',input,'-map','0:a:0','-vn','-sn','-dn','-t','90','-ac','2','-ar','44100','-c:a','aac','-b:a','96k',out]);
 const data=fs.readFileSync(out);if(!data.length||data.length>2*1024*1024)throw Error('audio_invalid');return data;
 }finally{if(dir)fs.rmSync(dir,{recursive:true,force:true});uploading=false;}}
const local=id=>path.join(path.dirname(process.env.DB_FILE||path.join(__dirname,'data','players.json')),'weekly_music',id+'.m4a');
async function put(id,b){if(!idOk(id))throw Error('audio_invalid');if(S.archiveQuery){if(!await S.kvSet('weekly_music_'+id,{data:b.toString('base64')}))throw Error('audio_storage');}else{const f=local(id);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f+'.tmp',b,{mode:0o600});fs.renameSync(f+'.tmp',f);}}
async function read(id){if(builtin.includes(id))return fs.readFileSync(builtPath(id));if(!idOk(id))throw Error('audio_invalid');if(S.archiveQuery){const d=await S.kvGet('weekly_music_'+id);if(!d?.data)throw Error('audio_missing');return Buffer.from(d.data,'base64');}return fs.readFileSync(local(id));}
async function materialize(id,dir){if(!id||id==='none')return null;if(builtin.includes(id)){const p=builtPath(id);if(!fs.existsSync(p))throw Error('audio_missing');return p;}const f=path.join(dir,'music.m4a');fs.writeFileSync(f,await read(id));return f;}
function newId(){return 'u_'+crypto.randomBytes(12).toString('hex');}
// Original, short synthesized wooden clicks, capture hits and promotion chimes.
function wav(events,dur,vol){const rate=22050,n=Math.ceil(Math.max(.1,dur)*rate),buf=Buffer.alloc(44+n*2);buf.write('RIFF',0);buf.writeUInt32LE(36+n*2,4);buf.write('WAVEfmt ',8);buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22);buf.writeUInt32LE(rate,24);buf.writeUInt32LE(rate*2,28);buf.writeUInt16LE(2,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(n*2,40);
 for(const e of events){const a=Math.max(0,Math.round(e.t*rate)),ch=e.kind==='king',win=e.kind==='win',hit=e.kind==='capture',len=win?.55:ch?.34:hit?.14:.075;
 for(let j=0;j<Math.round(len*rate)&&a+j<n;j++){const t=j/rate,env=Math.exp(-t*(win?7:ch?10:hit?34:65)),f=win?523:ch?880:hit?170:310;const wave=(Math.sin(2*Math.PI*f*t)+.45*Math.sin(2*Math.PI*f*(ch||win?1.5:2.3)*t))*env*(vol/100)*5500;const o=44+(a+j)*2;buf.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(buf.readInt16LE(o)+wave))),o);}}
 return buf;}
function mixArgs(vid,out,dur,music,fx,vol){const a=['-y','-v','error','-i',vid],d=Number(dur).toFixed(3);let ix=1,streams=[],filters=[];
 if(music&&vol>0){a.push('-stream_loop','-1','-i',music);filters.push('['+ix+++':a]atrim=duration='+d+',asetpts=PTS-STARTPTS,volume='+(vol/100).toFixed(2)+',afade=t=in:d=0.25,afade=t=out:st='+Math.max(0,dur-.8).toFixed(3)+':d=0.8[m]');streams.push('[m]');}
 if(fx){a.push('-i',fx);filters.push('['+ix+++':a]apad,atrim=duration='+d+'[f]');streams.push('[f]');}
 if(streams.length){if(streams.length===2)filters.push('[m][f]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.95[a]');else filters.push(streams[0]+'anull[a]');a.push('-filter_complex',filters.join(';'),'-map','0:v:0','-map','[a]','-c:v','copy','-c:a','aac','-b:a','128k','-t',d);}else a.push('-map','0:v:0','-c:v','copy','-an');
 return a.concat('-movflags','+faststart',out);}
module.exports={MAX,LIMIT,builtin,audioFormat,idOk,title,tracks,settings,resolve,decode,normalize,put,read,materialize,newId,wav,mixArgs};
