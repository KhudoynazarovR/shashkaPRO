'use strict';
// Standard Swiss 2/1/0 remains default. Optional fire and berserk are custom rules.
function score({winner,both,reason,plies,berserk={},fire=false,enabled=false,streakW=0,streakB=0,minPlies=14}){
 const baseW=both?0:winner==='white'?2:winner==='draw'?1:0;
 const baseB=both?0:winner==='black'?2:winner==='draw'?1:0;
 const played=!both&&reason!=='noshow'&&!['abort','arena_cancel','quick_noshow'].includes(reason);
 const add=(base,streak,bz)=>base+(played&&base===2&&fire&&streak>=2?2:0)+(played&&base===2&&enabled&&bz&&plies>=minPlies?1:0);
 return {baseW,baseB,sw:add(baseW,streakW,berserk.white),sb:add(baseB,streakB,berserk.black),streakW:played&&baseW===2?streakW+1:0,streakB:played&&baseB===2?streakB+1:0};
}
function berserkTime(tc){const [base,inc]=String(tc||'').split('+').map(Number);return Number.isFinite(base)&&base>0&&!(base===1&&inc===1);}
function compare(a,b,bhFirst){return b.score-a.score||(bhFirst?b.buch-a.buch||b.sb-a.sb:b.sb-a.sb||b.buch-a.buch)||a.name.localeCompare(b.name);}
function swissTime(tc){const m=/^(\d{1,3}(?:\.\d{1,2})?)\+(\d{1,2})$/.exec(String(tc||''));if(!m)return false;const a=+m[1],b=+m[2];return b<=60&&((a===0&&b>0)||(a>=.25&&a<=180&&Number.isInteger(a*60)));}
function lateJoin(t){return !!t&&t.status==='running'&&!t.ending&&!t.mix&&(!t.type||t.type==='swiss')&&!t.recoveryBlocked&&t.round<t.rounds;}
module.exports={score,berserkTime,compare,swissTime,lateJoin};
