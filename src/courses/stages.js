import {buildCanyonCourse} from './canyon.js';
/**
 * Five steps from "faster than sound in a straight line" to the Sierra 1/4 route. Stages 2 to 4 take the shapes
 * of the slow courses (easy, normal, hard) and redraw them as supersonic valleys; those courses stay as they are.
 */
const profile=(id,{turnG=6,lineG=3,steep=false}={})=>({id,startSpeed:300,maxSpeed:510,maxAltitude:3000,
  // Half power already goes through Mach 1 and settles near Mach 1.15, so a beginner flies supersonic without the burner.
  dryThrust:29,afterburnerThrust:42,presentationReferenceSpeed:510,validationSpeeds:[300,390],
  drag:{quadraticAtMach1:11,waveStartMach:.9,waveEndMach:1.1,wavePeak:1.5},
  fuel:{capacity:100,startFuel:60,drainPerSecond:3,gateReward:12,lowAltitude:{maxClearance:90,minSpeed:250,perSecond:.75}},
  ...(steep?{referencePitchDegrees:40/.35,pitchCurve:.13}:{pitchCurve:1}),
  assist:{turnG,pullG:2,heightLimitDegrees:6,heightDiveDegrees:14,heightSeconds:1.6,pitchMix:.45,lineG,lineSeconds:2},
  settings:{maxG:9,fuelMode:'gauge',pitchGain:.35,radarRange:5000}});
export const STAGE_COURSES=Object.freeze([
  buildCanyonCourse({id:'stage1',stage:1,salt:11,name:'1 はじめての音速',choiceLabel:'1 はじめての音速',choiceDetail:'まっすぐ加速、音の壁へ',
    steps:[{run:6000,gates:[.55]},{turn:28,radius:8000,gates:[.5]},{run:2200},{turn:-34,radius:8000,gates:[.5]},{run:7000,gates:[.35,.93],hills:[{at:.62,height:60,half:1700}]}],
    flightHeight:110,gateRadius:100,width:[520,900],wall:110,flightProfile:profile('stage1-v1'),
    texts:{introduction:'まっすぐ加速して音の壁を越える、最初の1本。ゆるい右、ゆるい左、小さな丘を越えて出口へ。',briefing:'まっすぐ加速して音の壁へ。ゆるい右と左、丘を越えて出口へ。',cleared:'はじめての音速クリア。'}}),
  buildCanyonCourse({id:'stage2',stage:2,salt:23,name:'2 音速の大きな半周',choiceLabel:'2 音速の大きな半周',choiceDetail:'ひとつの大きな右旋回',
    steps:[{run:4500,gates:[.7]},{turn:180,radius:5600,gates:[.2,.5,.8]},{run:6500,gates:[.3,.94],hills:[{at:.62,height:50,half:1500}]}],
    flightHeight:95,gateRadius:90,width:[450,820],wall:125,flightProfile:profile('stage2-v1'),
    texts:{introduction:'「大きな半周」を超音速で。傾きを保ったまま、ひとつの大きな右旋回を回りきります。',briefing:'傾きを保って、大きな半周をひとつ。最後は長い直線へ。',cleared:'音速の大きな半周クリア。'}}),
  buildCanyonCourse({id:'stage3',stage:3,salt:37,name:'3 音速の右から左へ',choiceLabel:'3 音速の右から左へ',choiceDetail:'大きな切り返しと低空',
    steps:[{run:4000,gates:[.75]},{turn:115,radius:4700,gates:[.3,.75]},{run:2600},{turn:-130,radius:4500,gates:[.25,.7]},{run:8000,gates:[.25,.95],hills:[{at:.6,height:70,half:1500}]}],
    flightHeight:80,gateRadius:80,width:[390,740],wall:140,flightProfile:profile('stage3-v1'),
    texts:{introduction:'「右から左へ」を超音速で。大きく右、切り返して左。地面が近づき、速さを感じる高さになります。',briefing:'大きく右へ、切り返して左へ。低い丘を越えて出口へ。',cleared:'音速の右から左へクリア。'}}),
  buildCanyonCourse({id:'stage4',stage:4,salt:53,name:'4 音速の二つのうず',choiceLabel:'4 音速の二つのうず',choiceDetail:'長い旋回をふたつ',
    steps:[{run:4000,gates:[.75]},{turn:200,radius:4100,gates:[.2,.5,.8]},{run:3200},{turn:-215,radius:3900,gates:[.2,.5,.8]},{run:8000,gates:[.25,.95],hills:[{at:.6,height:90,half:1600}]}],
    flightHeight:70,gateRadius:70,width:[340,680],wall:155,flightProfile:profile('stage4-v1',{lineG:2.5}),
    texts:{introduction:'「二つのうず」を超音速で。右へ長く回り、直線で立て直して、左へもっと長く回ります。',briefing:'右のうず、左のうず。回りきったら、丘を越えて出口へ。',cleared:'音速の二つのうずクリア。'}}),
  buildCanyonCourse({id:'stage5',stage:5,salt:71,name:'5 峠ごえ',choiceLabel:'5 峠ごえ',choiceDetail:'谷をぬって小さな山越え',
    steps:[{run:4000,gates:[.75]},{turn:55,radius:4000,gates:[.5]},{run:1800},{turn:-80,radius:3700,gates:[.5]},{run:2200,gates:[.5]},{turn:75,radius:3600,gates:[.5]},{run:1800},{turn:-95,radius:3600,gates:[.3,.75]},{run:3000,gates:[.5],hills:[{at:.5,height:50,half:1300}]},{turn:60,radius:3800,gates:[.5]},{run:8800,gates:[.97]}],
    flightHeight:60,gateRadius:60,width:[260,560],wall:165,pass:{height:160,climb:1300,drop:2300},flightProfile:profile('stage5-v1',{lineG:2.5,steep:true}),
    texts:{introduction:'谷をぬって飛び、最後は低く入って小さな雪山を越えます。シエラ1/4の前の総仕上げです。',briefing:'谷をぬい、ふもとまで低く。一気に雪山を越えて出口へ。',cleared:'峠ごえクリア。次はシエラ1/4へ。'}}),
]);
const byId=new Map(STAGE_COURSES.map(course=>[course.id,course]));
export const STAGE_COURSE_IDS=Object.freeze([...byId.keys()]);
export const getStageCourse=id=>byId.get(id)??null;
export const isStageCourse=course=>byId.has(course?.id);
