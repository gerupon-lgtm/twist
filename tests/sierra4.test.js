import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {SIERRA4_COURSE as course,SIERRA4_SURFACE as land,SIERRA4_ROUTE as route,SIERRA4_GRID,sierra4HeightAt,sierra4Chunk} from '../src/courses/sierra4.js';
import {createSupersonicProfile} from '../src/supersonic/profile.js';import {createSupersonicState,advanceSupersonic} from '../src/supersonic/physics.js';
import {validateSupersonicCourse} from '../src/supersonic/course.js';import {supersonicIntent} from '../src/supersonic/intent.js';import {createStreamTerrain} from '../src/supersonic/stream-terrain.js';
import {createSierra4Pilot} from './helpers/sierra4-pilot.js';
function fly({mode='assist',throttle,...options}={}){
  const p=createSupersonicProfile({controlMode:mode},course),pilot=createSierra4Pilot(p,options);let s=createSupersonicState(p,course);
  while(!s.complete&&!s.grounded&&s.simulationSeconds<260){const c=pilot(s);s=advanceSupersonic(s,{...supersonicIntent({pitch:0,steer:c.steerDegrees,twist:0},{effectiveSettings:p.effectiveSettings,throttle:throttle??c.throttle}),pitchDemandRadians:c.pitchShare*15*.35*Math.PI/180,afterburnerRequested:c.afterburner},1/60,p,course).state;}
  return s;
}
test('quarter-scale course is valid, keeps the given gates and has room above the land',()=>{
  assert.deepEqual(validateSupersonicCourse(course,createSupersonicProfile({},course)).errors,[]);
  assert.deepEqual(course.pointNames.filter(n=>/[A-G]|山頂/.test(n)),['A','B','C','D','E','F','山頂','G']);
  const at=n=>course.gates[course.pointNames.indexOf(n)].center,a=at('A');
  for(const p of course.sourcePoints){const g=at(p.name==='S'?'山頂':p.name),x=6371000*(p.longitude+118.4233)*Math.PI/180*Math.cos(35.7533*Math.PI/180)/4,z=-6371000*(p.latitude-35.7533)*Math.PI/180/4;assert.ok(Math.hypot(g.x-a.x-x,g.z-a.z-z)<40,`${p.name} ${Math.hypot(g.x-a.x-x,g.z-a.z-z)}`);}
  for(const g of course.gates){const gap=g.center.y-sierra4HeightAt(g.center.x,g.center.z);assert.ok(gap>50&&gap<100,`${g.pointName} ${gap}`);}
  for(let i=0;i<route.length;i+=7)assert.ok(sierra4HeightAt(route[i].x,route[i].z)<450);
});
test('squares join without cracks',()=>{const n=SIERRA4_GRID.cells+1,a=sierra4Chunk(-5,8),b=sierra4Chunk(-4,8),c=sierra4Chunk(-5,9);for(let i=0;i<n;i++){assert.equal(a[i*n+n-1],b[i*n]);assert.equal(a[(n-1)*n+i],c[i]);}});
test('streamed drawing equals contact height, faces up, and forgets land left behind',()=>{
  const texture=new THREE.DataTexture(new Uint8Array(4),1,1),t=createStreamTerrain({surface:land,texture,period:320}),origin={x:-11264,y:0,z:14336},ray=new THREE.Raycaster();
  t.sync(origin,{x:-11300,y:60,z:14000});for(let i=0;i<80;i++)t.sync(origin,{x:-11300,y:60,z:14000});t.group.updateMatrixWorld(true);
  for(let i=0;i<50;i++){const x=-11300+(i*3571%9000)-4500+.37,z=14000+(i*7919%9000)-4500+.61;ray.set(new THREE.Vector3(x-origin.x,3000,z-origin.z),new THREE.Vector3(0,-1,0));const hit=ray.intersectObject(t.group,true)[0];assert.ok(hit,`${x},${z}`);assert.ok(Math.abs(hit.point.y-sierra4HeightAt(x,z))<.05);}
  const before=t.snapshot().squares;for(let i=0;i<120;i++)t.sync({x:10240,y:0,z:-13312},{x:10200,y:60,z:-13000});assert.ok(t.snapshot().squares<=before+8);assert.ok(t.snapshot().removed>=before-8);t.dispose();assert.equal(t.snapshot().squares,0);
});
for(const o of [{throttle:.5},{},{burner:true},{mode:'expert',throttle:.5}])test(`quarter-scale route can be finished ${JSON.stringify(o)}`,()=>{const s=fly(o);assert.equal(s.complete,true,JSON.stringify(s.terminal));assert.equal(s.missedGates??0,0);assert.ok(s.metrics.maximumG>8);if(o.burner)assert.ok(s.simulationSeconds<165);});
test('height help alone does not climb the mountain',()=>{const s=fly({climb:false});assert.equal(s.grounded,true);assert.equal(course.pointNames[s.activeGateIndex],'山頂');});
