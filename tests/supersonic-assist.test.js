import test from 'node:test';
import assert from 'node:assert/strict';
import {createSupersonicProfile} from '../src/supersonic/profile.js';
import {createSupersonicState,advanceSupersonic} from '../src/supersonic/physics.js';
import {supersonicIntent} from '../src/supersonic/intent.js';
import {assistPullG,SUPERSONIC_ASSIST} from '../src/supersonic/assist.js';
import {SUPERSONIC_COURSE as course} from '../src/supersonic/course.js';
import {SIERRA10_COURSE} from '../src/courses/sierra10.js';
import {supersonicBestKey,supersonicSummary} from '../src/supersonic/records.js';
import {loadSupersonicSettings,saveSupersonicSettings} from '../src/supersonic/settings.js';

const assist=createSupersonicProfile({controlMode:'assist'}),expert=createSupersonicProfile({controlMode:'expert'});
const seeded=(profile,speed,position={},heading=0)=>Object.assign(createSupersonicState(profile,course),{speed,mach:speed/340,heading,
  velocity:{x:speed*Math.sin(heading),y:0,z:-speed*Math.cos(heading)},position:{...course.start,...position}});
const input=(tilt,mode='assist')=>({...supersonicIntent({pitch:0,steer:tilt,twist:0},{effectiveSettings:{controlMode:mode},throttle:1}),afterburnerRequested:true});
const fly=(state,profile,steer,limit=120)=>{for(let i=0;i<limit*60&&!state.complete&&!state.grounded;i++)state=advanceSupersonic(state,typeof steer==='function'?steer(state):steer,1/60,profile,course).state;return state;};

test('expert keeps the released physics and personal-best identity, on both course families',()=>{
  assert.equal(expert.fingerprint,createSupersonicProfile().fingerprint);assert.equal(expert.assist,undefined);
  assert.equal(expert.fingerprint,'s1-79e7b8101100fd02');
  assert.notEqual(supersonicBestKey(assist,course),supersonicBestKey(expert,course));
  // Recorded from v0.1.65: old records on this course must stay reachable in expert mode.
  assert.equal(supersonicBestKey(createSupersonicProfile({controlMode:'expert'},SIERRA10_COURSE),SIERRA10_COURSE),'supersonic:s1-4249012315230d25');
  const sierra=createSupersonicProfile({controlMode:'assist',maxG:4,fuelMode:'unlimited'},SIERRA10_COURSE);
  assert.equal(sierra.assist.turnRateHoldSpeed,150);assert.deepEqual([sierra.effectiveSettings.controlMode,sierra.maxG,sierra.fuelMode],['assist',9,'gauge']);
});
test('settings without a choice start assisted, and an expert choice survives reload',()=>{
  const data=new Map([['twist.supersonic-settings.v1','{"maxG":7}']]),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  assert.deepEqual([loadSupersonicSettings(storage).controlMode,loadSupersonicSettings(storage).maxG],['assist',7]);
  saveSupersonicSettings(storage,{maxG:7,controlMode:'expert'});assert.equal(loadSupersonicSettings(storage).controlMode,'expert');
  assert.equal(loadSupersonicSettings(null).controlMode,'assist');
});
test('equal extra tilt gives nearly equal extra turning, without the last-degree jump',()=>{
  const rates=mode=>[6,9,12,15].map(tilt=>{let s=seeded(mode==='assist'?assist:expert,340,{x:9000});
    for(let i=0;i<120;i++)s=advanceSupersonic(s,input(tilt,mode),1/60,mode==='assist'?assist:expert,course).state;return s.yawRate*180/Math.PI;});
  const steps=r=>r.map((v,i)=>v-(r[i-1]??0)),a=steps(rates('assist')),e=steps(rates('expert'));
  assert.ok(Math.max(...a)/Math.min(...a)<1.4,JSON.stringify(a));assert.ok(Math.max(...e)/Math.min(...e)>5,JSON.stringify(e));
});
test('pull steers toward either side, fades for firm input, and stays off far away, off line or behind',()=>{
  const gate=course.gates[0],near={z:gate.center.z+1200};
  const left=seeded(assist,340,{...near,x:-60}),right=seeded(assist,340,{...near,x:60});
  assert.ok(assistPullG(0,left,gate,assist)>0);assert.ok(assistPullG(0,right,gate,assist)<0);
  assert.equal(assistPullG(4,left,gate,assist),0);
  assert.equal(assistPullG(0,seeded(assist,340,{x:-60}),gate,assist),0);
  assert.equal(assistPullG(0,seeded(assist,340,{...near,x:-600}),gate,assist),0);
  assert.equal(assistPullG(0,seeded(assist,340,{z:gate.center.z-500,x:-60}),gate,assist),0);
  assert.equal(assistPullG(0,left,gate,expert),0);
});
for(const speed of [340,600])for(const side of [-1,1])test(`a small steering error is caught at ${speed}m/s from side ${side}`,()=>{
  const heading=side*1.5*Math.PI/180;
  const run=(profile,mode)=>{let s=seeded(profile,speed,{},heading);while(s.activeGateIndex===0&&!s.gateResults[0].missCount)s=advanceSupersonic(s,input(0,mode),1/60,profile,course).state;return s;};
  assert.equal(run(expert,'expert').gateResults[0].missCount,1);
  const caught=run(assist,'assist');assert.equal(caught.gateResults[0].missCount,0);assert.ok(caught.gateResults[0].passedAtSeconds>0);
});
test('missed gates move on with five seconds each, including the exit',()=>{
  let state=seeded(assist,340,{x:3000});state=fly(state,assist,input(0));
  assert.equal(state.complete,true);assert.equal(state.terminal.missed,true);assert.equal(state.missedGates,6);assert.equal(state.penaltySeconds,6*SUPERSONIC_ASSIST.missPenaltySeconds);
  assert.ok(state.gateResults.every(row=>row.missed===true&&row.missCount===1&&row.segmentSeconds>0));
  const report=supersonicSummary(state);assert.equal(report.penaltySeconds,30);assert.equal(report.gateResults[0].missed,true);
  let old=seeded(expert,340,{x:3000});old=fly(old,expert,input(0,'expert'),90);
  assert.equal(old.activeGateIndex,0);assert.equal(old.complete,false);assert.equal(old.penaltySeconds,undefined);
});
test('one miss still lets the next gate be flown, and flying straight has no penalty',()=>{
  const steer=s=>{const gate=course.gates[s.activeGateIndex];if(!gate||s.activeGateIndex===0)return input(0);
    const e=Math.atan2(gate.center.x-s.position.x,s.position.z-gate.center.z)-s.heading;return input(Math.max(-15,Math.min(15,Math.sign(e)*3+e*180/Math.PI*2)));};
  const state=fly(seeded(assist,340,{x:300,}),assist,steer);
  assert.equal(state.complete,true);
  const clean=fly(createSupersonicState(assist,course),assist,input(0));
  assert.equal(clean.complete,true);assert.equal(clean.missedGates??0,0);assert.equal(supersonicSummary(clean).penaltySeconds,0);
});
