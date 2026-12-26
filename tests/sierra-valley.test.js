import test from 'node:test';import assert from 'node:assert/strict';
import {SIERRA10_COURSE} from '../src/courses/sierra10.js';
import {SIERRA_VALLEY_COURSE as course,VALLEY_GORGES,VALLEY_GRID,valleyHeightAt,valleyHeights} from '../src/courses/sierra-valley.js';
import {createSupersonicProfile} from '../src/supersonic/profile.js';import {createSupersonicState,advanceSupersonic} from '../src/supersonic/physics.js';
import {supersonicIntent} from '../src/supersonic/intent.js';import {supersonicBestKey} from '../src/supersonic/records.js';
import {createValleyTerrain} from '../src/supersonic/valley-terrain.js';import * as THREE from 'three';
const D=180/Math.PI,clamp=(v,m)=>Math.max(-m,Math.min(m,v));
const profile=(mode='assist')=>createSupersonicProfile({controlMode:mode},course);
function fly({mode='assist',throttle=1,ab=false,climb=true}={}){
  const p=profile(mode);let s=createSupersonicState(p,course),tilt=0,min=Infinity;const q=[];
  while(!s.complete&&!s.grounded&&s.simulationSeconds<260){
    const g=course.gates[s.activeGateIndex].center,dx=g.x-s.position.x,dz=s.position.z-g.z,raw=Math.atan2(dx,dz)-s.heading;q.push(Math.atan2(Math.sin(raw),Math.cos(raw)));
    const e=q[Math.max(0,q.length-18)]*D,want=Math.abs(e)<.15?0:clamp(Math.sign(e)*3+e*1.5,15);tilt+=(want-tilt)/7.2;
    s=advanceSupersonic(s,{...supersonicIntent({pitch:0,steer:climb?tilt:0,twist:0},{effectiveSettings:p.effectiveSettings,throttle}),pitchDemandRadians:climb?clamp(Math.atan2(g.y-s.position.y,Math.max(500,Math.hypot(dx,dz))),.0916):0,afterburnerRequested:ab},1/60,p,course).state;min=Math.min(min,s.groundClearance);
  }return {s,min};
}
test('valley land is finite, never below the datum, and leaves every gate well clear',()=>{
  const heights=valleyHeights();assert.equal(heights.length,(VALLEY_GRID.cells+1)**2);assert.ok(heights.every(h=>h>=0&&h<500));assert.ok(Math.max(...heights)>200);
  for(const g of course.gates){const gap=g.center.y-valleyHeightAt(g.center.x,g.center.z);assert.ok(gap>45&&gap<75,`${g.pointName} ${gap}`);}
  assert.equal(valleyHeightAt(50000,0),0);assert.throws(()=>valleyHeightAt(NaN,0));
});
test('drawn triangles and contact height agree everywhere sampled',()=>{
  const texture=new THREE.DataTexture(new Uint8Array(4),1,1),land=createValleyTerrain({surface:course.surface,texture,period:320});land.group.updateMatrixWorld(true);
  const ray=new THREE.Raycaster();for(const m of land.group.children)m.material.side=THREE.DoubleSide;
  for(let i=0;i<60;i++){const x=(i*3571%19000)-9500+.37,z=(i*7919%19000)-9500+.61;ray.set(new THREE.Vector3(x,3000,z),new THREE.Vector3(0,-1,0));const hit=ray.intersectObject(land.group,true)[0];assert.ok(hit);assert.ok(Math.abs(hit.point.y-valleyHeightAt(x,z))<.05,`${x},${z}`);}
  // Front faces look up: with the ordinary single-sided material they are visible from above.
  for(const m of land.group.children)m.material.side=THREE.FrontSide;ray.set(new THREE.Vector3(120.3,3000,-840.7),new THREE.Vector3(0,-1,0));assert.equal(ray.intersectObject(land.group,true).length,1);land.dispose();
});
for(const o of [{throttle:.5},{throttle:1},{throttle:1,ab:true},{mode:'expert',throttle:1}])test(`valley can be flown through ${JSON.stringify(o)}`,()=>{const {s,min}=fly(o);assert.equal(s.complete,true);assert.equal(s.grounded,false);assert.ok(min>30,String(min));});
test('flying level straight ahead ends on a hillside well above the datum',()=>{const {s}=fly({climb:false});assert.equal(s.grounded,true);assert.ok(s.position.y>40,String(s.position.y));assert.ok(valleyHeightAt(s.position.x,s.position.z)>30);});
test('land separates records without changing the flat course key',()=>{
  const p=profile();assert.notEqual(supersonicBestKey(p,course),supersonicBestKey(p,SIERRA10_COURSE));
  const {surface,...bare}=SIERRA10_COURSE;assert.equal(supersonicBestKey(p,SIERRA10_COURSE),supersonicBestKey(p,bare));assert.ok(surface);
});
test('three gorges have walls above the flight line on both sides and an open middle',()=>{
  for(const gorge of VALLEY_GORGES){const a=course.gates[gorge.gate-1].center,g=course.gates[gorge.gate].center,l=Math.hypot(g.x-a.x,g.z-a.z),ux=(g.x-a.x)/l,uz=(g.z-a.z)/l;
    for(let before=gorge.to+150;before<=gorge.from-150;before+=150){const y=g.y+(a.y-g.y)*before/l,at=side=>{const off=side+before*gorge.drift;return y-valleyHeightAt(g.x-ux*before-uz*off,g.z-uz*before+ux*off);};
      assert.ok(at(0)>25,`middle ${gorge.gate} ${before} ${at(0)}`);assert.ok(at(330)<0&&at(-330)<0,`walls ${gorge.gate} ${before} ${at(330)} ${at(-330)}`);}}
});
