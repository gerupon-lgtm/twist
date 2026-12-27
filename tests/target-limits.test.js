import test from 'node:test';import assert from 'node:assert/strict';
import {PLAYABLE_COURSE_IDS,getCourse} from '../src/course-catalog.js';import {validTargetTotal} from '../src/target-limits.js';import {createRouteTiming} from '../src/route-timing.js';import {createApproachRecords} from '../src/approach-records.js';
import {briefingCue} from '../src/feedback/briefing-audio.js';import {createBriefingModel,fitBriefingMap,crowdedMarks,createCoursePreviewSVG} from '../src/briefing-model.js';
for(const id of PLAYABLE_COURSE_IDS)test(`${id}: guidance, timing, records and map sounds accept every target`,()=>{const course=getCourse(id),n=course.lights.length;
  assert.ok(validTargetTotal(n));assert.equal(createRouteTiming(n).snapshot().length,n+1);assert.equal(createApproachRecords(n).snapshot().length,n+1);assert.ok(briefingCue('point',n-1,n));});
test('crowded quarter-scale maps keep names apart and follow the bending line',()=>{const course=getCourse('sierra4'),model=createBriefingModel(course);
  for(const [width,height] of [[150,170],[180,200],[300,300]]){const map=fitBriefingMap(model,{width,height,padding:30,thumbnail:true,oblique:true}),crowd=crowdedMarks(map);assert.ok(crowd);
    assert.ok(map.trace.length>80);for(const target of map.targets){const p=map.trace.find(q=>q.id===target.id);assert.ok(Math.hypot(p.x-target.x,p.y-target.y)<.01);}
    const labels=[...crowd.labels.values()];assert.ok(labels.some(l=>l.text==='山頂')&&labels.some(l=>l.text==='EXIT G'));
    for(let i=0;i<labels.length;i++)for(let j=0;j<i;j++){const a=labels[i],b=labels[j],w=l=>[...l.text].reduce((n,c)=>n+(c.charCodeAt(0)>255?1:.64),0)*l.size;assert.ok(Math.abs(a.x-b.x)*2>=w(a)+w(b)||Math.abs(a.y-b.y)>=Math.min(a.size,b.size),`${width}: ${a.text}/${b.text}`);}}
  assert.match(createCoursePreviewSVG(course,{width:160,height:180,featured:true}),/data-crowded/);});
