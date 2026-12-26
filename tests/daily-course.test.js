import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyDateKey,dailyBends,getDailyCourse,validDailyDateKey,bendRoom,DAILY_BEND_LIMITS as limits,dailyParSeconds} from '../src/courses/daily.js';
import {createDailyLog,dailyTargets,dailyMedal,dailyResultText,DAILY_LOG_KEY} from '../src/daily-log.js';
import {getCourse,isSupersonicCourse,PLAYABLE_COURSE_IDS} from '../src/course-catalog.js';
import {loadCourseChoice} from '../src/course-choice.js';
import {validateSupersonicCourse} from '../src/supersonic/course.js';
import {createSupersonicProfile} from '../src/supersonic/profile.js';
import {createSupersonicState,advanceSupersonic} from '../src/supersonic/physics.js';
import {supersonicIntent} from '../src/supersonic/intent.js';
import {supersonicBestKey} from '../src/supersonic/records.js';

const DEG=180/Math.PI,day=n=>new Date(Date.UTC(2026,11,27)+n*864e5).toISOString().slice(0,10);
const memory=(initial={})=>{const data=new Map(Object.entries(initial));return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};};

test('one shared course per Japanese date',()=>{
  assert.equal(dailyDateKey(Date.parse('2026-12-26T14:59:59Z')),'2026-12-26');assert.equal(dailyDateKey(Date.parse('2026-12-26T15:00:00Z')),'2026-12-27');
  // Published days must never change under players.
  assert.deepEqual(dailyBends('2026-12-27'),[-30,25,28,-20,-31,28]);assert.deepEqual(dailyBends('2027-01-01'),[16,-19,-22,32,-25,18]);
  assert.equal(validDailyDateKey('2026-02-30'),false);assert.equal(validDailyDateKey('x'),false);
  assert.equal(PLAYABLE_COURSE_IDS[0],'daily');assert.equal(getCourse('daily'),getCourse('daily'));assert.equal(isSupersonicCourse(getCourse('daily')),true);
  assert.equal(loadCourseChoice(null,'?course=daily'),'daily');
});
test('three years of courses keep turning room, both directions, valid airspace and separate records',()=>{
  const seen=new Set(),keys=new Set(),profile=createSupersonicProfile({controlMode:'assist'});
  for(let i=0;i<1100;i++){
    const bends=dailyBends(day(i));seen.add(bends.join());assert.equal(bends.reduce((a,b)=>a+b,0),0);let heading=0;
    bends.forEach((bend,j)=>{heading+=bend;assert.ok(Math.abs(bend)>=limits.min&&Math.abs(bend)<=limits.max&&Math.abs(heading)<=limits.heading);if(j)assert.ok(bendRoom(bends[j-1],bend)>=limits.margin);});
    const course=getDailyCourse(day(i)),checked=validateSupersonicCourse(course,profile);assert.deepEqual(checked.errors,[],day(i));
    for(const p of [course.start,...course.gates.map(g=>g.center)])assert.ok(Math.max(Math.abs(p.x),Math.abs(p.z))<=course.arena.halfExtent-2500,day(i));
    if(i<60)keys.add(supersonicBestKey(profile,course));
  }
  assert.ok(seen.size>1000,String(seen.size));assert.equal(keys.size,60);
});
test('an ordinary assisted full-AB flight takes gold on sampled days',()=>{
  const profile=createSupersonicProfile({controlMode:'assist'});
  for(let i=0;i<24;i+=2){
    const course=getDailyCourse(day(i));let s=createSupersonicState(profile,course),tilt=0,t=0;const seen=[];
    while(!s.complete&&t<200){const g=course.gates[s.activeGateIndex].center,raw=Math.atan2(g.x-s.position.x,s.position.z-g.z)-s.heading;seen.push(Math.atan2(Math.sin(raw),Math.cos(raw)));
      const e=seen[Math.max(0,seen.length-18)]*DEG,want=Math.abs(e)<.15?0:Math.max(-15,Math.min(15,Math.sign(e)*3+e*2));tilt+=(want-tilt)/60/.12;
      s=advanceSupersonic(s,{...supersonicIntent({pitch:0,steer:tilt,twist:0},{effectiveSettings:{controlMode:'assist'},throttle:1}),afterburnerRequested:true},1/60,profile,course).state;t+=1/60;}
    assert.equal(s.missedGates??0,0,course.dateKey);const targets=dailyTargets(course);assert.equal(dailyMedal(t,targets),'gold');assert.notEqual(dailyMedal(t+5,targets),'gold',`${course.dateKey} ${t} ${targets.gold}`);
  }
});
test('streaks survive an unplayed today, break after a gap, and medals only improve',()=>{
  const store=memory(),log=createDailyLog(store),targets={gold:80,silver:92};
  assert.equal(log.streak(day(0)),0);for(const n of [0,1,2])log.play(day(n));
  assert.equal(log.streak(day(2)),3);assert.equal(log.streak(day(3)),3);assert.equal(log.streak(day(4)),0);
  assert.equal(log.complete(day(2),79,targets).medal,'gold');const later=log.complete(day(2),120,targets);assert.deepEqual([later.medal,later.bestMedal],['bronze','gold']);
  assert.deepEqual(createDailyLog(store).day(day(2)),{medal:'gold',seconds:79});
  assert.equal(createDailyLog(memory({[DAILY_LOG_KEY]:'broken'})).streak(day(0)),0);assert.equal(createDailyLog(null).streak(day(0)),0);
  for(let n=0;n<450;n++)log.play(day(n));assert.equal(Object.keys(JSON.parse(store.data.get(DAILY_LOG_KEY)).days).length,400);
});
test('the result names the medal, the real gap to the next one, and the streak',()=>{
  const targets={gold:80,silver:92};
  assert.equal(dailyResultText({medal:'gold',seconds:79,targets,streak:3}),'金メダル！連続3日。');
  assert.equal(dailyResultText({medal:'silver',seconds:83.21,targets,streak:1}),'銀メダル！金まであと3.3秒。連続1日。');
  assert.equal(dailyResultText({medal:'bronze',seconds:100,targets,streak:0,missed:2,penaltySeconds:10}),'銅メダル！銀まであと8.0秒。MISS 2回で10秒加算。');
});
