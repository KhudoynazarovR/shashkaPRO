'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const s=fs.readFileSync(path.join(__dirname,'..','roomclient.js'),'utf8');
const a=s.indexOf('    function roomReplayData()'),b=s.indexOf('    function spAdmAnalyze()',a);
assert(a>=0&&b>a);
function replay(st){return vm.runInNewContext(s.slice(a,b)+';roomReplayData()',{st,nameLine:c=>c,flipped:()=>false});}
test('finished IDF replay uses actual opening board and correct side to move',()=>{
  const board='bbbbbbbbbbb.b........wwwwwwwwwww';
  const moves=[{from:{r:2,c:1},to:{r:3,c:0}}];
  const g=replay({opening:{id:'IX-3',board,side:'b'},moves,winner:'black'});
  assert.equal(g.start,board);assert.equal(g.first,'black');assert.equal(g.openingId,'IX-3');
  assert.equal(g.moves.length,1);assert.notEqual(g.moves,moves);assert.equal(g.winner,'black');
  assert.equal(replay({opening:{id:'I-1',board,side:'w'},moves:[]}).first,'white');
  assert.equal(replay({opening:null,moves:[]}).start,undefined);
  assert(s.includes('window.spBoardOpen(roomReplayData())'));
});
test('Arena finished actions are in normal flow, not an overlay on the board',()=>{
  assert(s.includes('.rcArenaFlat #spAE{position:static!important'));
  assert(s.includes('arenaMeta.insertAdjacentElement("afterend",bx)'));
  assert(s.includes('.rcArenaFlat #rcBerserk{position:static!important'));
  assert(s.includes('.rcArenaFlat #rcArenaMeta #spFM{position:static!important'));   // o'zimizning vaqt — pastki karta ostida
  assert(s.includes('_up = _fl && !_atBot') && s.includes('elTop.offsetTop - 29'));   // raqibning vaqti — tepadagi karta ustida
  assert(s.includes('root.insertBefore(arenaHeader,root.firstChild)'));
});
test('Arena standings preserve actual ranks when compact and can expand',()=>{
  assert(s.includes('el._all=!el._all'));
  assert(s.includes('idx>=3?[items[0],items[idx-1],items[idx]]:items.slice(0,3)'));
  assert(s.includes('(x.i+1)'));
});
