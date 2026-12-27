import test from 'node:test';import assert from 'node:assert/strict';
import {SIERRA4_COURSE as course} from '../src/courses/sierra4.js';import {SIERRA10_COURSE} from '../src/courses/sierra10.js';import {createSupersonicProfile} from '../src/supersonic/profile.js';
import {createSupersonicState,advanceSupersonic} from '../src/supersonic/physics.js';import {supersonicIntent} from '../src/supersonic/intent.js';import {createSierra4Pilot} from './helpers/sierra4-pilot.js';
const make=(mode,c=course)=>createSupersonicProfile({controlMode:mode},c);
const input=(p,pitch,steer)=>supersonicIntent({pitch,steer,twist:0},{effectiveSettings:p.effectiveSettings,throttle:.5});
const hold=(p,c,pitch,steer,seconds=1)=>{let s=createSupersonicState(p,c);for(let i=0;i<seconds*60;i++)s=advanceSupersonic(s,input(p,pitch,steer),1/60,p,c).state;return s;};
test('fore-aft tilt that comes along with a turn does not climb or dive',()=>{const p=make('assist'),clean=hold(p,course,0,15).controlPitch;for(const mixed of [-7.5,7.5])assert.ok(Math.abs(hold(p,course,mixed,15).controlPitch-clean)<.004);
  assert.ok(Math.abs(hold(p,course,25,15).controlPitch-clean)>.05,'a firm tilt still works while turning');});
test('expert flight and other courses keep their handling',()=>{const e=make('expert');assert.equal(e.assist,undefined);assert.ok(Math.abs(hold(e,course,25,0).controlPitch)>.5);
  const a=make('assist',SIERRA10_COURSE);assert.equal(a.assist.pitchMix,undefined);assert.equal(a.assist.lineG,undefined);});
test('mixed tilt no longer brings an assisted flight down, yet hands off does not fly the valley',()=>{const p=make('assist');
  for(const leak of [-.5,.5]){let s=createSupersonicState(p,course);const pilot=createSierra4Pilot(p,{late:33});while(!s.complete&&!s.grounded&&s.simulationSeconds<260){const c=pilot(s),u=c.pitchShare;s=advanceSupersonic(s,input(p,(Math.abs(u)<.02?0:Math.sign(u)*(3+22*Math.abs(u)))+c.steerDegrees*leak,c.steerDegrees),1/60,p,course).state;}assert.equal(s.complete,true,String(leak));}
  assert.equal(hold(p,course,0,0,40).grounded,true);});
