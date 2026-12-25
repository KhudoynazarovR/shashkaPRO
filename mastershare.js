'use strict';
const crypto=require('crypto');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const clip=(s,n)=>Array.from(String(s??'')).slice(0,n).join('');
// Mezbonning e'londagi ismi: Tahrirlashda yozilgani, bo'lmasa — profil ismi (bezaklarsiz)
function hostLabel(sm){
 const own=String(sm.hostTitle||'').trim();if(own)return clip(own,48);
 const raw=String(sm.hostName||'').normalize('NFKC'),admin=(process.env.ADMIN_IDS||'').split(',').map(x=>x.trim()).includes(String(sm.hostUid));
 if(admin&&/r[aα][mм][aα]z/iu.test(raw))return 'Grossmeyster Xudoynazarov Ramazon';
 return clip(raw.replace(/[^\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Han}\p{Script=Arabic}0-9 .'‘’-]/gu,'').replace(/\s+/g,' ').trim()||'ShashkaPRO',48);
}
const MONTHS=['yanvar','fevral','mart','aprel','may','iyun','iyul','avgust','sentabr','oktabr','noyabr','dekabr'];
function info(sm){
 const tc=String(sm.tc||'5+3'),[a,b]=tc.split('+').map(Number);
 const hostTc=String(sm.hostTc||((a+Number(sm.bonus||0))+'+'+b));
 const d=sm.startAt?new Date(Number(sm.startAt)+18000000):null;
 const date=d&&!isNaN(d)?d.getUTCDate()+'-'+MONTHS[d.getUTCMonth()]+', '+d.toISOString().slice(11,16):'Vaqt keyin belgilanadi';
 return {name:clip(sm.name||'Master-klass',60),host:hostLabel(sm),tc,hostTc,date,timed:!!(d&&!isNaN(d)),max:Number(sm.max)||0,win:Number(sm.winReward)||0,draw:Number(sm.drawReward)||0};
}
const words=tc=>{const [m,s]=String(tc).split('+').map(Number);return (m?m+' daqiqa':'')+(s?(m?', ':'')+'har yurishga +'+s+' soniya':'');};
// admin Tahrirlashda o'zi yozgan matn bo'lsa — aynan o'sha, bo'lmasa avtomatik
function caption(sm,now=Date.now()){return String(sm.adText||'').trim()||autoCaption(sm,now);}
function autoCaption(sm,now=Date.now()){
 const i=info(sm),day=t=>Math.floor((Number(t)+18000000)/864e5),today=i.timed&&day(sm.startAt)===day(now)?'Bugun, ':'';
 const when=i.timed?today+i.date.replace(', ',', soat ')+' (Toshkent vaqti)':i.date,gm=/^grossmeyster(?![\p{L}])/iu.test(i.host);
 const out=['👑 '+i.name.replace(/^👑\s*/u,''),'',i.host+' bilan o‘ynang!','','📅 '+when,'👥 Joylar: '+i.max];
 if(i.win||i.draw)out.push('');
 if(i.win)out.push('🏆 Yutsangiz: '+i.win+' tanga');
 if(i.draw)out.push('🤝 Durang: '+i.draw+' tanga');
 out.push('','⏱ Sizga '+words(i.tc),(gm?'Grossmeysterga ':'Mezbonga ')+words(i.hostTc),'','Dvigatel va tashqi yordam taqiqlanadi. Mukofot natijalar tekshirilgach beriladi.','','👇 Joyingizni band qiling');
 return out.join('\n');
}
const LOOK=2;   // rasm ko'rinishi o'zgarsa oshiriladi — Telegram eski rasmni keshdan olmasin
function version(sm){return crypto.createHash('sha256').update(JSON.stringify([LOOK,info(sm),sm.cover||''])).digest('hex').slice(0,16);}
function imageUrl(sm,base){return /^https:\/\//.test(base||'')?base.replace(/\/$/,'')+'/api/master-share.jpg?id='+encodeURIComponent(sm.id)+'&v='+version(sm):'';}
function link(sm,base){if(!/^https:\/\//.test(base||''))return '';const s=base.split('#')[0].replace(/([?&])startapp=[^&]*/g,'$1').replace(/\?&/g,'?').replace(/[?&]+$/,'').replace(/\/$/,'');return s+(s.includes('?')?'&':'?')+'startapp='+encodeURIComponent('lbs_'+sm.id);}
const FONT='DejaVu Sans, Arial, sans-serif';
const fit=(t,w,max)=>Math.min(max,Math.floor(w/Math.max(1,Array.from(t).length*.71)));
const text=(x,y,t,size,color,anchor)=>'<text x="'+x+'" y="'+y+'" font-family="'+FONT+'" font-size="'+size+'" font-weight="700" fill="'+color+'"'+(anchor?' text-anchor="'+anchor+'"':'')+'>'+esc(t)+'</text>';
const wrap=(w,h,body)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+body+'</svg>';
// tayyor fon (public/img/mk_bg.jpg, «MASTER-KLASS» yozuvi bilan) ustidagi yozuvlar
function svg(sm){
 const i=info(sm),seats=i.max?i.max+' doska':'',ds=fit(i.date+(seats?'  '+seats:''),670,38);
 return wrap(1200,675,text(50,543,i.host,fit(i.host,660,32),'#d9d2ff')+'<text x="50" y="617" font-family="'+FONT+'" font-size="'+ds+'" font-weight="700" fill="#fff">'+esc(i.date)+(seats?'<tspan dx="'+Math.round(ds*.8)+'" fill="#b9a8ff">'+esc(seats)+'</tspan>':'')+'</text>');
}
// admin yuklagan rasm ostidagi tasma: sana va doskalar soni
const BAR=72;
function barSvg(sm){const i=info(sm);return wrap(1200,BAR,'<rect width="1200" height="'+BAR+'" fill="#1b1a5e"/>'+text(36,48,i.date,34,'#fff')+(i.max?text(1164,48,i.max+' doska',34,'#cfc8ff','end'):''));}
async function jpeg(sm){
 const sharp=require('sharp');
 if(/^data:image\/jpeg;base64,/.test(sm.cover||''))try{   // o'z rasmi: to'liq, kesilmaydi
  const src=Buffer.from(sm.cover.slice(23),'base64'),m=await sharp(src).metadata(),h=Math.round(Math.max(500,Math.min(1200,1200*m.height/m.width)));
  const back=await sharp(src).resize(1200,h,{fit:'cover'}).blur(30).modulate({brightness:.6}).toBuffer();
  const art=await sharp(src).resize(1200,h,{fit:'inside'}).toBuffer({resolveWithObject:true});
  return await sharp({create:{width:1200,height:h+BAR,channels:3,background:'#1b1a5e'}}).composite([{input:back,left:0,top:0},{input:art.data,left:Math.round((1200-art.info.width)/2),top:Math.round((h-art.info.height)/2)},{input:Buffer.from(barSvg(sm)),left:0,top:h}]).jpeg({quality:88}).toBuffer();
 }catch(e){console.log('[master-share] rasm:',e.message);}
 return sharp(require('path').join(__dirname,'public','img','mk_bg.jpg')).composite([{input:Buffer.from(svg(sm)),left:0,top:0}]).jpeg({quality:90}).toBuffer();
}
module.exports={info,hostLabel,caption,autoCaption,version,imageUrl,link,svg,jpeg};
