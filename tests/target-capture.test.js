import test from 'node:test';import assert from 'node:assert/strict';
import {createTargetCapture,targetMiss} from '../src/target-capture.js';import {placeObjectiveLabel} from '../src/cockpit-objective.js';
const gate={normal:{x:0,y:0,z:1}},base={position:{x:0,y:100,z:0},targetPosition:{x:0,y:100,z:-1000},targetRadius:50,targetGate:gate};
test('capture means the present course passes inside the gate',()=>{
  assert.ok(Math.abs(targetMiss({...base,velocity:{x:12,y:0,z:-300}}).ratio-.8)<1e-9);assert.equal(targetMiss({...base,velocity:{x:0,y:0,z:300}}),null);
  const c=createTargetCapture();assert.equal(c.update({...base,velocity:{x:0,y:0,z:-300}},'a'),true);assert.equal(c.update({...base,velocity:{x:17,y:0,z:-300}},'a'),true);
  assert.equal(c.update({...base,velocity:{x:20,y:0,z:-300}},'a'),false);assert.equal(c.update({...base,velocity:{x:17,y:0,z:-300}},'a'),false);
  assert.equal(c.update({...base,velocity:{x:0,y:0,z:-300}},'a'),true);assert.equal(c.update({...base,velocity:{x:17,y:0,z:-300}},'b'),false);
  assert.equal(c.update({...base,velocity:{x:0,y:0,z:-20}},'b'),false,'still far away in time');});
test('round lights use the closest approach',()=>assert.ok(targetMiss({...base,targetGate:undefined,velocity:{x:0,y:3,z:-100}}).ratio<.61));
test('label leaves the course marker and horizon uncovered',()=>{
  const lines=[{left:180,right:220,top:380,bottom:420,weight:6}];for(let x=0;x<=390;x+=12)lines.push({left:x-2,right:x+2,top:398,bottom:402,weight:2});
  const p=placeObjectiveLabel({x:170,y:400},{bounds:{left:12,right:378,top:180,bottom:600},lines});assert.ok(p.y+34<398||p.y>402);assert.ok(Math.abs(p.y-400)<120);
  const again=placeObjectiveLabel({x:172,y:399},{bounds:{left:12,right:378,top:180,bottom:600},lines,previous:{x:p.x-170,y:p.y-400}});assert.ok(Math.abs(again.x-p.x-2)<1&&Math.abs(again.y-p.y+1)<1);});
