import test from 'node:test';import assert from 'node:assert/strict';
import {createStartFlowController} from '../src/start-flow-controller.js';
function flow(state){
  const calls=[],ui={setSettings(){},show:name=>calls.push('show:'+name),setCourses(){},hide(){}};
  const read=()=>({camera:'chase',course:{id:'stage1'},mode:'flight',state:{grounded:false},...state});
  const controller=createStartFlowController({ui,map:{},pwa:{},preferences:{get:()=>({inputMethod:'practice',tutorialSeen:true})},briefingPreferences:{getMode:()=>'off'},record:{snapshot:()=>null},read,
    actions:{courseCards:()=>[],recommendCourse:reason=>calls.push('recommend:'+reason),endFlight:()=>{state.phase='intro';calls.push('end');}}});
  return {controller,calls};
}
test('returning from a cleared flight asks for the next step once the flight has ended',async()=>{
  const {controller,calls}=flow({phase:'complete'});await controller.action('course-exit');
  assert.deepEqual(calls.filter(c=>c!=='show:title'),['end','recommend:cleared','show:courses']);
});
test('leaving an unfinished or crashed flight keeps the chosen course',async()=>{
  const crashed=flow({phase:'paused',state:{grounded:true}});await crashed.controller.action('course-exit');
  const left=flow({phase:'paused'});await left.controller.action('confirm-exit');
  for(const {calls} of [crashed,left])assert.ok(!calls.some(c=>c.startsWith('recommend')));
});
