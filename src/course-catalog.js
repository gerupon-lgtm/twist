import {COURSES,LEGACY_COURSE,COURSE_CRITERIA,getCourse as normalCourse,normalizeCourseId as normalizeNormalCourseId} from './course.js';
import {SUPERSONIC_COURSE} from './supersonic/course.js';
import {SIERRA_COURSE,SIERRA_COURSE_ID} from './courses/sierra50.js';
import {SIERRA10_COURSE,SIERRA10_COURSE_ID,SIERRA_VALLEY_COURSE_ID,SIERRA4_COURSE_ID} from './courses/sierra10.js';
import {SIERRA_VALLEY_COURSE} from './courses/sierra-valley.js';
import {SIERRA4_COURSE} from './courses/sierra4.js';
import {STAGE_COURSE_IDS,getStageCourse,isStageCourse} from './courses/stages.js';
import {DAILY_COURSE_ID,getDailyCourse} from './courses/daily.js';
import {SONIC_WAVE_COURSE,SONIC_WAVE_COURSE_ID} from './courses/sonic-wave.js';

export {COURSE_CRITERIA};
export const NORMAL_COURSE_IDS=Object.freeze(Object.keys(COURSES));
export const ORDINARY_COURSE_IDS=Object.freeze([...NORMAL_COURSE_IDS,SIERRA_COURSE_ID]);
export const PLAYABLE_COURSE_IDS=Object.freeze([DAILY_COURSE_ID,...STAGE_COURSE_IDS,...NORMAL_COURSE_IDS,'supersonic',SONIC_WAVE_COURSE_ID,SIERRA_COURSE_ID,SIERRA10_COURSE_ID,SIERRA_VALLEY_COURSE_ID,SIERRA4_COURSE_ID]);
/** The way from the first supersonic flight to the long route, in flying order. */
export const ROUTE_COURSE_IDS=Object.freeze([...STAGE_COURSE_IDS,SIERRA4_COURSE_ID]);
export function normalizeCourseId(id){return id==='supersonic'||STAGE_COURSE_IDS.includes(id)||id===DAILY_COURSE_ID||id===SONIC_WAVE_COURSE_ID||id===SIERRA_COURSE_ID||id===SIERRA10_COURSE_ID||id===SIERRA_VALLEY_COURSE_ID||id===SIERRA4_COURSE_ID?id:normalizeNormalCourseId(id);}
/** The daily course is the one shared by the current Japanese date. */
export function getCourse(id){return getStageCourse(id)??(id===DAILY_COURSE_ID?getDailyCourse():id===SIERRA_VALLEY_COURSE_ID?SIERRA_VALLEY_COURSE:id===SIERRA4_COURSE_ID?SIERRA4_COURSE:id===SIERRA10_COURSE_ID?SIERRA10_COURSE:id===SONIC_WAVE_COURSE_ID?SONIC_WAVE_COURSE:id==='supersonic'?SUPERSONIC_COURSE:id===SIERRA_COURSE_ID?SIERRA_COURSE:normalCourse(id));}
export function isSupersonicCourse(course){return course?.id==='supersonic'||isStageCourse(course)||course?.id===DAILY_COURSE_ID||course?.id===SONIC_WAVE_COURSE_ID||course?.id===SIERRA10_COURSE_ID||course?.id===SIERRA_VALLEY_COURSE_ID||course?.id===SIERRA4_COURSE_ID;}
export const COMPARISON_COURSE=LEGACY_COURSE;
