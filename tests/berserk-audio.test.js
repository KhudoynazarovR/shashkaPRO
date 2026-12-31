'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('berserk confirmed event plays once for each side and ignores invalid colors',()=>{
 const s=src('roomclient.js'),a=s.indexOf('        if (m.color !== "white" && m.color !== "black") return;',s.indexOf('m.type === "roomBerserk"')),b=s.indexOf('      } else if (m.type === "roomChat"',a);
 assert(a>=0&&b>a);
 const out=[],st={color:'white',berserk:{white:false,black:false}},btn={disabled:true};
 const fn=vm.runInNewContext('(function(m){'+s.slice(a,b)+'})',{st,elBerserk:btn,window:{SPSound:{play:n=>out.push(n)}},setClock:()=>{},render:()=>{}});
 fn({color:'white'});fn({color:'white'});fn({color:'black'});fn({color:'invalid'});
 assert.deepEqual(out,['berserk','berserk']);assert.equal(btn.disabled,false);
});
test('berserk sound uses original synthesized notes and respects independent mute setting',()=>{
 const s=src('sound.js');
 assert(s.includes('berserk: true'));assert(s.includes('berserk: "berserk"'));
 assert(s.includes('["berserk", "Berserk signali", "berserk"]'));
 const a=s.indexOf('    berserk: function (a,t)'),b=s.indexOf('    go: function',a);
 const calls=[];const f=vm.runInNewContext('({'+s.slice(a,b)+'}).berserk',{tone:(...args)=>calls.push(args)});
 f({},0);assert.equal(calls.length,3);assert(calls.every(x=>x[3]<.3));
});
test('ovoz fayllari oldindan yuklanadi, berserk fayl tayyor bo‘lguncha kutadi',()=>{
 const s=src('sound.js');assert(s.includes('for (var n in FILES) try { raw(n); }'));assert(s.includes('name === "berserk" && !berBuf && berLoading'));
});
