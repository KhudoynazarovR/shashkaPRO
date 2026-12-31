// O‘yin ma'lumoti ota-sahifadan keladi (videoview.js → window.__spVid)
const VD=(()=>{try{return parent.__spVid||null}catch(e){return null}})()||{moves:[{f:[5,2],p:[[4,3]],c:[],k:0,t:'c3-d4',ts:'c3-d4'}],w:'Oq',b:'Qora',we:'',be:'',start:'',win:'',init:''};
const GAME=VD.moves,START=VD.start;
// rasm manzillari: ilovadagi bor fayllardan
const RU=p=>{let m;if(m=/^a\/(d\d+[ld]|f\d+|t\d+)\.webp$/.exec(p))return'/fon/'+m[1]+'.webp';if(m=/^a\/(.+-(?:w|b|wk|bk)\.webp)$/.exec(p))return'/pieces/shop/'+m[1];if(m=/^e\/(.+)$/.exec(p))return'/img/emo/'+m[1];if(p==='a/icon.png')return'/app/icon-192.png';return p.replace(/^a\//,'')};
const EMK='2728 2b50 1f48e 1f496 1f493 1f498 1f49d 1f49e 1f48c 1f339 1f337 1f338 1f33a 1f33b 1f33c 1fab7 1f490 1f98b 1f381 1f382 1f388 1f380 1f981 1f42f 1f43c 1f98a 1f984 1f434 1f427 1f989 1f54a 1f9a2 1f992 1f418 1f40d 1f42c 1f433 1f41d 1f41e 1f308 1f319 1f352 1f353 1f36d 1f36b 1f9c1 1f9f8 1f48d 1f438 1f422'.split(' ');
