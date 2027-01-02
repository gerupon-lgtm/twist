import test from 'node:test';import assert from 'node:assert/strict';
import {masterOutput,protectSample} from '../src/feedback/master-output.js';
test('ordinary levels pass through the last stage unchanged and pile-ups never reach full scale',()=>{
  for(const v of [0,.1,-.5,.85,-.85])assert.equal(protectSample(v),v);
  let last=0;for(let v=0;v<=4;v+=.01){const out=protectSample(v);assert.ok(out>=last&&out<.9801);assert.equal(protectSample(-v)+out,0);last=out;}
});
test('one shared stage per audio context; an audio context without it still plays',()=>{
  const made=[],node=()=>({gain:{},links:[],connect(to){this.links.push(to);made.push(this);}});
  const context={destination:{},createGain:node,createWaveShaper:node};
  assert.equal(masterOutput(context),masterOutput(context));assert.equal(made.length,2);assert.equal(made[1].links[0],context.destination);
  const plain={destination:{}};assert.equal(masterOutput(plain),plain.destination);
});
