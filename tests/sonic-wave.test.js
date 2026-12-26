import test from 'node:test';
import assert from 'node:assert/strict';
import {SONIC_WAVE_COURSE as course} from '../src/courses/sonic-wave.js';
import {getCourse,normalizeCourseId,isSupersonicCourse} from '../src/course-catalog.js';
import {validateSupersonicCourse,SUPERSONIC_COURSE} from '../src/supersonic/course.js';
import {createSupersonicProfile} from '../src/supersonic/profile.js';
import {createSupersonicState,advanceSupersonic} from '../src/supersonic/physics.js';
import {supersonicIntent} from '../src/supersonic/intent.js';
import {assistTurnG} from '../src/supersonic/assist.js';
import {supersonicBestKey} from '../src/supersonic/records.js';

const DEG=180/Math.PI;
/** Repeatable careless pilot: reacts late, tilts in proportion, and shakes. Not a measurement of people. */
function fly({mode='assist',gain,late,shake,steer=true}){
  const profile=createSupersonicProfile({controlMode:mode},course);let s=createSupersonicState(profile,course),tilt=0,k=1,noise=0,t=0,maxMach=0;const seen=[];
  while(!s.complete&&!s.grounded&&t<200){
    const gate=course.gates[s.activeGateIndex],raw=Math.atan2(gate.center.x-s.position.x,s.position.z-gate.center.z)-s.heading;seen.push(Math.atan2(Math.sin(raw),Math.cos(raw)));
    if(seen.length%20===0){k=k*48271%2147483647;noise=(k/2147483647*2-1)*shake;}
    const e=seen[Math.max(0,seen.length-late)]*DEG,want=!steer||Math.abs(e)<.15?0:Math.max(-15,Math.min(15,Math.sign(e)*3+e*gain+noise));tilt+=(want-tilt)/60/.12;
    s=advanceSupersonic(s,{...supersonicIntent({pitch:0,steer:tilt,twist:0},{effectiveSettings:{controlMode:mode},throttle:1}),afterburnerRequested:true},1/60,profile,course).state;t+=1/60;maxMach=Math.max(maxMach,s.mach);
  }
  return {...s,maxMach,seconds:t,misses:s.gateResults.reduce((n,row)=>n+row.missCount,0)};
}
const pilots=[['slow hands',{gain:1,late:18,shake:0}],['ordinary',{gain:2,late:18,shake:2}],['heavy hands',{gain:4,late:24,shake:2}],['late and shaky',{gain:1.5,late:30,shake:3}]];
test('the wave course is selectable, valid and turns both ways inside its airspace',()=>{
  assert.equal(getCourse('sonic-wave'),course);assert.equal(normalizeCourseId('sonic-wave'),'sonic-wave');assert.equal(isSupersonicCourse(course),true);
  const checked=validateSupersonicCourse(course,createSupersonicProfile({},course));assert.deepEqual(checked.errors,[]);
  const bearings=course.gates.map((g,i)=>{const p=i?course.gates[i-1].center:course.start;return Math.atan2(g.center.x-p.x,p.z-g.center.z)*DEG;});
  assert.ok(Math.max(...bearings)>12&&Math.min(...bearings)<-12,JSON.stringify(bearings));
  const profile=createSupersonicProfile({controlMode:'assist'});assert.notEqual(supersonicBestKey(profile,course),supersonicBestKey(profile,SUPERSONIC_COURSE));
});
for(const [name,pilot] of pilots)test(`full AB assisted flight clears every gate at M2: ${name}`,t=>{
  const s=fly(pilot),old=fly({...pilot,mode:'expert'});t.diagnostic(`assist ${s.seconds.toFixed(0)}s miss${s.misses} / expert ${old.complete?old.seconds.toFixed(0)+'s':'not finished'} miss${old.misses}`);
  assert.equal(s.complete,true);assert.equal(s.misses,0);assert.ok(s.maxMach>1.9);
});
test('doing nothing no longer clears a supersonic course cleanly',()=>{assert.ok(fly({gain:0,late:1,shake:0,steer:false}).misses>=3);});
test('full tilt swings the nose about equally fast at M1 and M2, within the G limit',()=>{
  const rate=speed=>assistTurnG(9,speed)*9.8/speed*DEG;assert.ok(Math.abs(rate(340)-rate(600))<.01);assert.ok(rate(680)/rate(340)>.85);
  assert.ok(assistTurnG(9,680)<=Math.sqrt(80)+1e-9);assert.equal(assistTurnG(3,680),Math.sqrt(8));assert.equal(assistTurnG(9),5);
});
