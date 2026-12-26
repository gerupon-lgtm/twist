import test from 'node:test';
import assert from 'node:assert/strict';
import {createGhostRecorder,createGhostStore,sampleGhost,ghostSplits,ghostGap,formatGhostGap,ghostAppearance,ghostTrail,loadGhostEnabled,saveGhostEnabled,GHOST_KEY} from '../src/supersonic/ghost.js';
import {createSupersonicStageAdapter} from '../src/supersonic/stage.js';
import {createSupersonicProfile} from '../src/supersonic/profile.js';
import {createSupersonicState,advanceSupersonic} from '../src/supersonic/physics.js';
import {SONIC_WAVE_COURSE as course} from '../src/courses/sonic-wave.js';

const memory=()=>{const data=new Map();return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};};
const profile=createSupersonicProfile({controlMode:'assist'},course);
function flight(id='a',bank=()=>0){
  let state=createSupersonicState(profile,course,{attemptId:id});const recorder=createGhostRecorder(),truth=[];
  while(!state.complete&&state.simulationSeconds<150){state=advanceSupersonic(state,{bankDemand:bank(state.simulationSeconds),throttle:1,afterburnerRequested:true},1/60,profile,course).state;recorder.add({...state,assist:profile.assist});truth.push({t:state.simulationSeconds,p:{...state.position}});}
  return {state,truth,recording:recorder.recording()};
}
const turning=flight('a',t=>t>20&&t<24?.8:t>24&&t<28?-.8:0);
test('a recorded M2 flight with hard turns replays within two metres and stays small',()=>{
  const ghost={seconds:turning.state.simulationSeconds,splits:ghostSplits({...turning.state,assist:profile.assist}),samples:turning.recording.samples};let worst=0;
  for(const {t,p} of turning.truth){const at=sampleGhost(ghost,t);if(at)worst=Math.max(worst,Math.hypot(at.position.x-p.x,at.position.y-p.y,at.position.z-p.z));}
  assert.ok(worst<2,String(worst));assert.ok(JSON.stringify(ghost).length<40000,String(JSON.stringify(ghost).length));
  assert.equal(sampleGhost(ghost,turning.state.simulationSeconds+1),null);const q=sampleGhost(ghost,22.05).orientation;assert.ok(Math.abs(Math.hypot(q.x,q.y,q.z,q.w)-1)<1e-9);
});
test('a new attempt never mixes with the previous recording, and pausing adds nothing',()=>{
  const recorder=createGhostRecorder(),at=(attemptId,simulationSeconds,x)=>({attemptId,simulationSeconds,position:{x,y:0,z:0},orientation:{x:0,y:0,z:0,w:1}});
  recorder.add(at('a',0,1));recorder.add(at('a',1,2));recorder.add(at('a',1,2));assert.equal(recorder.recording().samples.length,16);
  recorder.add(at('b',0,9));assert.deepEqual([recorder.recording().attemptId,recorder.recording().samples[1]],['b',90]);
});
test('only a faster flight replaces the ghost; old and broken stores are bounded and safe',()=>{
  const storage=memory(),store=createGhostStore(storage),samples=[0,0,0,0,0,0,0,1000,1000,10,0,0,0,0,0,1000],g=seconds=>({seconds,splits:[seconds],samples});
  assert.equal(store.save('k',g(80)),true);assert.equal(store.save('k',g(81)),false);assert.equal(store.save('k',g(79)),true);assert.equal(createGhostStore(storage).get('k').seconds,79);
  for(let i=0;i<20;i++)store.save('d'+i,g(50));assert.equal(Object.keys(JSON.parse(storage.data.get(GHOST_KEY)).ghosts).length,12);assert.equal(store.get('k'),null);
  storage.data.set(GHOST_KEY,'{"version":1,"ghosts":{"x":{"seconds":1}}}');assert.equal(createGhostStore(storage).get('x'),null);
  let limit=2;const tight={getItem:()=>null,setItem(k,v){if(Object.keys(JSON.parse(v).ghosts).length>limit)throw new Error('quota');this.v=v;}},small=createGhostStore(tight);
  for(let i=0;i<4;i++)assert.equal(small.save('q'+i,g(50)),true);assert.deepEqual(Object.keys(JSON.parse(tight.v).ghosts),['q2','q3']);
  assert.equal(createGhostStore(null).get('k'),null);
});
test('gate gaps include miss penalties and read as ahead or behind',()=>{
  const state={assist:{missPenaltySeconds:5},gateResults:[{passedAtSeconds:10},{passedAtSeconds:20,missed:true},{passedAtSeconds:30},{passedAtSeconds:null}]};
  assert.deepEqual(ghostSplits(state),[10,25,35,null]);assert.equal(ghostGap({splits:[10.5,24,35]},state,0),-.5);assert.equal(ghostGap({splits:[10]},state,2),null);
  assert.deepEqual([-.44,.44,.01].map(formatGhostGap),['−0.4','+0.4','±0.0']);
});
test('the ghost fades out when overlapping and keeps shrinking, but stays visible, far away',()=>{
  assert.equal(ghostAppearance(0).opacity,0);assert.ok(ghostAppearance(100).opacity>.5);
  const px=d=>4*ghostAppearance(d).scale/d*675;assert.ok(px(100)<140&&px(100)>110);assert.ok(px(3000)<px(300)&&px(3000)>80);
});
test('the stage passes a display-only pose at flight time and never changes the flight',()=>{
  const run=ghost=>{const seen=[],renderer={sync:(s,i,d,o)=>seen.push(o.ghost),snapshot:()=>({}),localPosition:p=>p,resetDisplayRotation(){},dispose(){}};
    const stage=createSupersonicStageAdapter(renderer,{course,supersonicSettings:{controlMode:'assist'}});if(ghost)stage.setGhost(ghost);stage.launchFlight();
    for(let i=0;i<120;i++)stage.update(1/60,{supersonic:{bankDemand:.2,throttle:1,afterburnerRequested:true}});return {seen,position:stage.getStatus().position};};
  const ghost={seconds:80,splits:[],samples:turning.recording.samples},plain=run(null),withGhost=run(ghost);
  assert.deepEqual(withGhost.position,plain.position);assert.equal(plain.seen.at(-1),undefined);const {trail,...pose}=withGhost.seen.at(-1);assert.deepEqual(pose,sampleGhost(ghost,2));assert.deepEqual(trail,ghostTrail(ghost,2));assert.deepEqual(trail[0],pose.position);
});
test('the switch defaults to on and remembers off',()=>{const s=memory();assert.equal(loadGhostEnabled(s),true);saveGhostEnabled(s,false);assert.equal(loadGhostEnabled(s),false);assert.equal(loadGhostEnabled(null),true);});
