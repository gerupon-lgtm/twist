import test from 'node:test';
import assert from 'node:assert/strict';
import {SIERRA10_COURSE as course} from '../src/courses/sierra10.js';
import {createSupersonicProfile} from '../src/supersonic/profile.js';
import {createSupersonicState,advanceSupersonic} from '../src/supersonic/physics.js';
import {supersonicIntent} from '../src/supersonic/intent.js';
import {assistTurnG} from '../src/supersonic/assist.js';

const DEG=180/Math.PI,clamp=(v,m)=>Math.max(-m,Math.min(m,v)),profile=createSupersonicProfile({controlMode:'assist'},course);
/** Careless left/right hands; height is held cleanly. Not a measurement of people. */
function fly([gain,late,shake],throttle,afterburner,{steer=true}={}){
  let s=createSupersonicState(profile,course),tilt=0,k=1,noise=0,t=0;const seen=[];
  while(!s.complete&&!s.grounded&&t<260){
    const g=course.gates[s.activeGateIndex].center,dx=g.x-s.position.x,dz=s.position.z-g.z,raw=Math.atan2(dx,dz)-s.heading;seen.push(Math.atan2(Math.sin(raw),Math.cos(raw)));
    if(seen.length%20===0){k=k*48271%2147483647;noise=(k/2147483647*2-1)*shake;}
    const e=seen[Math.max(0,seen.length-late)]*DEG,want=!steer||Math.abs(e)<.15?0:clamp(Math.sign(e)*3+e*gain+noise,15);tilt+=(want-tilt)/60/.12;
    s=advanceSupersonic(s,{...supersonicIntent({pitch:0,steer:tilt,twist:0},{effectiveSettings:profile.effectiveSettings,throttle}),pitchDemandRadians:clamp(Math.atan2(g.y-s.position.y,Math.max(400,Math.hypot(dx,dz))),.0916),afterburnerRequested:afterburner},1/60,profile,course).state;t+=1/60;
  }
  return s;
}
const pilots=[[1,18,0],[2,18,2],[4,24,2],[1.5,30,3]];
for(const [name,throttle,ab] of [['50%',.5,false],['100%',1,false],['full AB',1,true]])test(`careless assisted hands clear every Sierra gate at ${name}`,()=>{
  for(const pilot of pilots){const s=fly(pilot,throttle,ab);assert.equal(s.complete,true,String(pilot));assert.equal(s.missedGates??0,0,String(pilot));}
});
test('missing Sierra gates still reaches the exit with a penalty',()=>{
  // Fly only the last leg wide of G: the exit plane is crossed and charged once.
  let s=createSupersonicState(profile,course);const f=course.gates[5],g=course.gates[6],heading=Math.atan2(g.center.x-f.center.x,f.center.z-g.center.z);
  s={...s,activeGateIndex:6,collected:6,heading,position:{x:f.center.x+g.right.x*400,y:120,z:f.center.z+g.right.z*400},velocity:{x:Math.sin(heading)*150,y:0,z:-Math.cos(heading)*150},
    gateResults:s.gateResults.map((row,i)=>i<6?{...row,passedAtSeconds:i+1,segmentSeconds:1}:row)};
  for(let i=0;i<60*60&&!s.complete&&!s.grounded;i++)s=advanceSupersonic(s,{...supersonicIntent({pitch:0,steer:0,twist:0},{effectiveSettings:profile.effectiveSettings,throttle:.5})},1/60,profile,course).state;
  assert.equal(s.complete,true);assert.equal(s.missedGates,1);assert.equal(s.penaltySeconds,5);
});
test('the Sierra turn is equally quick from 150 to 300m/s',()=>{
  const rate=v=>assistTurnG(9,v,profile.assist)*9.8/v*DEG;assert.ok(Math.abs(rate(150)-rate(300))<.01);assert.ok(rate(300)>14&&rate(300)<16);
});
