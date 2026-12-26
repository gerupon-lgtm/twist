import {buildSlalomCourse} from './slalom.js';
export const SONIC_WAVE_COURSE_ID='sonic-wave';
export const SONIC_WAVE_COURSE=buildSlalomCourse({id:SONIC_WAVE_COURSE_ID,name:'音速スラローム（試作）',choiceLabel:'音速スラローム',bends:[28,-28,-28,28,28,-28]});
