import test from 'node:test';import assert from 'node:assert/strict';
import {STAGE_COURSES,isStageCourse} from '../src/courses/stages.js';import {getCourse,normalizeCourseId,isSupersonicCourse} from '../src/course-catalog.js';
import {createSupersonicProfile} from '../src/supersonic/profile.js';import {createSupersonicState,advanceSupersonic,rejoinSupersonic} from '../src/supersonic/physics.js';import {supersonicIntent} from '../src/supersonic/intent.js';import {createSierra4Pilot} from './helpers/sierra4-pilot.js';
const profile=(c,mode='assist')=>createSupersonicProfile({controlMode:mode},c);
const input=(p,pitch,steer,throttle=.5)=>supersonicIntent({pitch,steer,twist:0},{effectiveSettings:p.effectiveSettings,throttle});
function fly(c,mode,{throttle=.5,late=33,leak=0}={}){const p=profile(c,mode),pilot=createSierra4Pilot(p,{late,course:c,route:c.rejoin.line});let s=createSupersonicState(p,c),mach1=null;
  while(!s.complete&&!s.grounded&&s.simulationSeconds<200){const q=pilot(s),u=q.pitchShare;s=advanceSupersonic(s,input(p,(Math.abs(u)<.02?0:Math.sign(u)*(3+22*Math.abs(u)))+q.steerDegrees*leak,q.steerDegrees,throttle),1/60,p,c).state;if(mach1===null&&s.mach>1)mach1=s.simulationSeconds;}return {s,mach1};}
test('five stages are ordinary choices of the flight mode and grow step by step',()=>{assert.equal(STAGE_COURSES.length,5);
  for(const [i,c] of STAGE_COURSES.entries()){assert.equal(c.stage,i+1);assert.equal(normalizeCourseId(c.id),c.id);assert.equal(getCourse(c.id),c);assert.ok(isStageCourse(c)&&isSupersonicCourse(c));assert.ok(c.texts.introduction&&c.texts.briefing&&c.texts.cleared);
    const before=STAGE_COURSES[i-1];if(before){assert.ok(c.routeLength>before.routeLength);assert.ok(c.gates[0].radius<before.gates[0].radius);assert.ok(c.targetCount>before.targetCount);}}
  assert.ok(STAGE_COURSES.at(-1).routeLength<getCourse('sierra4').routeLength);});
for(const c of STAGE_COURSES)test(`${c.id}: gates stand in the valley, and late hands with mixed tilt get through above Mach 1`,()=>{
  for(const g of c.gates){const clear=g.center.y-c.surface.heightAt(g.center.x,g.center.z);assert.ok(clear>35&&clear<130,`${g.pointName} ${clear}`);}
  for(const leak of [-.5,.5]){const {s,mach1}=fly(c,'assist',{leak});assert.equal(s.complete,true,String(leak));assert.ok(mach1<15);assert.ok(s.mach>1.1);}
  assert.equal(fly(c,'expert',{late:18}).s.complete,true);});
for(const c of STAGE_COURSES)test(`${c.id}: every way back leaves time to settle`,()=>{for(const mode of ['assist','expert']){const p=profile(c,mode);for(let i=0;i<c.gates.length;i++){
  const from={...createSupersonicState(p,c),activeGateIndex:i,collected:i};let s=rejoinSupersonic(from,p,c);assert.equal(s.rejoins,1);assert.ok(s.groundClearance>60);for(let t=0;t<180;t++)s=advanceSupersonic(s,input(p,0,0),1/60,p,c).state;assert.equal(s.grounded,false,`${mode} ${i}`);}}});
test('sideways help keeps three strengths here too',()=>{for(const c of STAGE_COURSES)assert.equal(new Set(['normal','light','off'].map(lineHelp=>createSupersonicProfile({controlMode:'assist',lineHelp},c).fingerprint)).size,3);});
