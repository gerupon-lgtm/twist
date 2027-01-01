// Optional course profile. Ordinary callers retain their existing defaults.
import {isSierra10Course} from './courses/sierra10.js';
import {getSierraWorldProfile,SIERRA_COURSE_ID} from './courses/sierra50.js';
export const resolveCourseWorldProfile=getSierraWorldProfile;
export function courseRadarRange(course,savedRange){return isSierra10Course(course)?5000:course?.id===SIERRA_COURSE_ID?1000:savedRange;}
export function courseStageDimensions(course){
 const p=resolveCourseWorldProfile(course);return p?{halfExtent:p.halfExtent,width:p.bounds.maxX-p.bounds.minX,depth:p.bounds.maxZ-p.bounds.minZ,minHeight:p.minFlightHeight,maxHeight:p.maxHeight,bounds:{...p.bounds}}:null;
}
export function courseRecordMetadata(course){return course?.category==='canyon-stage'?{pointNames:[...course.pointNames],surface:course.surface.kind,estimatedGeography:false}:course?.id===SIERRA_COURSE_ID||isSierra10Course(course)?{pointNames:[...course.pointNames],sourcePoints:course.sourcePoints.map(p=>({...p})),coordinateTransform:structuredClone(course.coordinateTransform),surface:course.surface?.kind??'flat',estimatedGeography:true}:null;}
