'use strict';
const crypto=require('crypto');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const clip=(s,n)=>Array.from(String(s??'')).slice(0,n).join('');
function info(sm){
 const tc=String(sm.tc||'5+3'),[a,b]=tc.split('+').map(Number);
 const hostTc=String(sm.hostTc||((a+Number(sm.bonus||0))+'+'+b));
 const gm=/^xudoynazarov\.?\s*r(?:am[a-z]*)?\.?$/i.test(String(sm.name||'').trim());
 const d=sm.startAt?new Date(Number(sm.startAt)+18000000):null;
 const date=d&&!isNaN(d)?d.toISOString().slice(8,10)+'.'+d.toISOString().slice(5,7)+'.'+d.toISOString().slice(0,4)+' · '+d.toISOString().slice(11,16):'Vaqt keyin belgilanadi';
 return {name:clip(sm.name||sm.hostName||'Master-klass',60),gm,tc,hostTc,date,max:Number(sm.max)||0,win:Number(sm.winReward)||0,draw:Number(sm.drawReward)||0};
}
function caption(sm){
 const i=info(sm),heading=i.gm?'👑 GROSSMEYSTER BILAN MASTER-KLASS':'👑 MASTER-KLASS';
 return [heading,'','Shashka mahoratingizni sinovdan o‘tkazing!','','👑 Mezbon: '+i.name,'📅 '+i.date+' (Toshkent vaqti)','👥 Joylar: '+i.max,'','⏱ VAQT NAZORATI','Mezbon: '+i.hostTc+' · Ishtirokchi: '+i.tc,'','💰 MUKOFOTLAR','🏆 G‘alaba — '+i.win+' tanga','🤝 Durrang — '+i.draw+' tanga','','📋 QOIDALAR','• Har bir ishtirokchi mezbon bilan alohida doskada o‘ynaydi.','• Mezbon barcha doskalarda bir vaqtda bellashadi.','• Vaqt: daqiqa + har yurishga soniya.','• Dvigatel va tashqi yordam taqiqlanadi.','• Mukofotlar natijalar tekshirilgach beriladi.','• Belgilangan vaqtda o‘yinga tayyor bo‘ling.','','👇 Qatnashish uchun pastdagi tugmani bosing.','ShashkaPRO — mahorat va tafakkur maydoni.'].join('\n');
}
function version(sm){return crypto.createHash('sha256').update(JSON.stringify([info(sm),sm.cover||''])).digest('hex').slice(0,16);}
function imageUrl(sm,base){return /^https:\/\//.test(base||'')?base.replace(/\/$/,'')+'/api/master-share.jpg?id='+encodeURIComponent(sm.id)+'&v='+version(sm):'';}
function link(sm,base){if(!/^https:\/\//.test(base||''))return '';const s=base.split('#')[0].replace(/([?&])startapp=[^&]*/g,'$1').replace(/\?&/g,'?').replace(/[?&]+$/,'').replace(/\/$/,'');return s+(s.includes('?')?'&':'?')+'startapp='+encodeURIComponent('lbs_'+sm.id);}
function svg(sm){
 const i=info(sm),name=clip(i.name,38),font='DejaVu Sans, sans-serif';
 const tx=(x,y,s,size=24,color='#fff',weight=400,anchor='start')=>'<text x="'+x+'" y="'+y+'" font-family="'+font+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+color+'" text-anchor="'+anchor+'">'+esc(s)+'</text>';
 let squares='';for(let r=0;r<8;r++)for(let c=0;c<8;c++)squares+='<rect x="'+(816+c*43)+'" y="'+(165+r*43)+'" width="43" height="43" fill="'+((r+c)%2?'#64442b':'#e1ba76')+'"/>';
 const piece=(x,y,col,crown)=>'<ellipse cx="'+x+'" cy="'+(y+9)+'" rx="32" ry="13" fill="#090e0c" opacity=".6"/><ellipse cx="'+x+'" cy="'+y+'" rx="32" ry="20" fill="'+col+'" stroke="#e3bb68" stroke-width="3"/><ellipse cx="'+x+'" cy="'+(y-4)+'" rx="24" ry="13" fill="none" stroke="#ead49b" opacity=".6"/>'+(crown?'<path d="M'+(x-15)+' '+(y-7)+' l8 7 7 -12 7 12 8 -7 -3 15 h-24z" fill="#f7d77f"/>':'');
 const box=(x,y,w,label,val)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="100" rx="16" fill="#182922" stroke="#9f8249"/>'+tx(x+18,y+29,label,18,'#dacbb1')+tx(x+18,y+73,val,35,'#f6d27c',700);
 return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#10182a"/><stop offset="1" stop-color="#0a291e"/></linearGradient><linearGradient id="gold"><stop stop-color="#fff0ad"/><stop offset="1" stop-color="#b98637"/></linearGradient><clipPath id="art"><rect x="816" y="165" width="344" height="344" rx="14"/></clipPath></defs><rect width="1200" height="675" fill="url(#bg)"/><rect x="16" y="16" width="1168" height="643" rx="26" fill="none" stroke="#a38346" stroke-width="2"/><path d="M40 88H1160 M40 584H1160" stroke="#b28a45" opacity=".6"/>'+tx(48,63,'ShashkaPRO',30,'#f5d17a',700)+tx(1150,63,i.max+' JOY',25,'#f5d17a',700,'end')+tx(48,129,i.gm?'GROSSMEYSTER BILAN':'SHASHKA SEANSI',29,'#e9e0cc',700)+tx(45,198,'MASTER-KLASS',70,'url(#gold)',700)+tx(48,253,name,Math.min(36,Math.floor(700/Math.max(1,name.length)*1.55)),'#fff',700)+tx(48,300,i.date,27,'#e0c58e',600)+box(48,327,345,'ISHTIROKCHI',i.tc)+box(409,327,345,'MEZBON',i.hostTc)+box(48,443,345,'G‘ALABA · TANGA',i.win)+box(409,443,345,'DURRANG · TANGA',i.draw)+'<rect x="800" y="149" width="376" height="376" rx="22" fill="#b58e4c"/><g clip-path="url(#art)">'+squares+piece(881,245,'#211a17',false)+piece(1010,245,'#241a18',false)+piece(967,331,'#a23022',true)+piece(1096,417,'#261e19',false)+piece(924,460,'#a42d1d',false)+'</g>'+tx(988,554,'♛',30,'#f6d27c',700,'middle')+tx(48,626,'ShashkaPRO orqali qo‘shiling',31,'#f3d084',700)+tx(1150,625,'TOSHKENT VAQTI',18,'#e0c58e',400,'end')+'</svg>';
}
async function jpeg(sm){
 const sharp=require('sharp');let pipeline=sharp(Buffer.from(svg(sm)));
 if(/^data:image\/jpeg;base64,/.test(sm.cover||'')){try{const art=await sharp(Buffer.from(sm.cover.slice(23),'base64')).resize(344,344,{fit:'cover'}).jpeg().toBuffer();pipeline=pipeline.composite([{input:art,left:816,top:165}]);}catch(e){}}
 return pipeline.jpeg({quality:88}).toBuffer();
}
module.exports={info,caption,version,imageUrl,link,svg,jpeg};
