import test from 'node:test';import assert from 'node:assert/strict';
import {createPullUpVoice,pullUpGain,PULL_UP} from '../src/feedback/pull-up-voice.js';import {getGroundProximity} from '../src/ground-proximity.js';import {flightFeedback} from '../src/feedback/model.js';
const settings={sound:true,sfx:true,volume:25,pullUpVoice:true};
function fake(){const started=[],c={state:'running',currentTime:0,destination:{},decodeAudioData:async b=>{assert.ok(b.byteLength>1000);return {};},createGain:()=>({gain:{},connect(){},disconnect(){}}),createBufferSource:()=>({connect(){},disconnect(){},start(){started.push(c.currentTime);},stop(){this.stopped=true;}})};return {c,started};}
test('the phrase repeats only while the warning lasts',async()=>{const {c,started}=fake(),v=createPullUpVoice();await v.prepare(c);
  for(let t=0;t<3.2;t+=1/60){c.currentTime=t;v.update(c,true,settings);}assert.equal(started.length,4);assert.ok(started[1]-started[0]>=PULL_UP.periodSeconds-1e-9);
  c.currentTime=9;v.update(c,false,settings);assert.equal(started.length,4);assert.equal(v.snapshot().warning,false);});
test('sound switches and volume are obeyed',async()=>{for(const off of [{sound:false},{sfx:false},{pullUpVoice:false},{volume:0}])assert.equal(pullUpGain({...settings,...off}),0);assert.equal(pullUpGain({...settings,volume:100}),1);assert.ok(Math.abs(pullUpGain(settings)-.6)<1e-9);
  const {c,started}=fake(),v=createPullUpVoice();await v.prepare(c);v.update(c,true,{...settings,pullUpVoice:false});c.state='suspended';v.update(c,true,settings);assert.equal(started.length,0);});
test('a hill ahead warns in level flight, and falling land under a descent does not',()=>{
  assert.equal(getGroundProximity({altitude:80,verticalSpeed:0,terrainSeconds:2}).level,'danger');assert.equal(getGroundProximity({altitude:80,verticalSpeed:0,terrainSeconds:3}).level,'low');assert.equal(getGroundProximity({altitude:60,verticalSpeed:-60,terrainSeconds:Infinity}).level,'clear');
  assert.equal(getGroundProximity({altitude:60,verticalSpeed:-60}).level,'danger');
  assert.equal(flightFeedback({mode:'flight',altitude:300,groundClearance:80,verticalSpeed:0,terrainSeconds:2,supersonic:{}},{}).cue,'ground');});
