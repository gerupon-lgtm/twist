import {buildSlalomCourse} from './slalom.js';
export const DAILY_COURSE_ID='daily';
/** Bump only when the rule below changes: the same date must keep giving the same course. */
export const DAILY_RULE_VERSION=1;
export const DAILY_BEND_LIMITS=Object.freeze({count:6,min:16,max:32,heading:48,radius:15000,turnRadius:5300,margin:1.45});
const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'});
/** Japan's date everywhere, so one day means one shared course. */
export function dailyDateKey(now=Date.now()){
  const parts=Object.fromEntries(dayFormat.formatToParts(new Date(now)).map(part=>[part.type,part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export const validDailyDateKey=key=>typeof key==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(key)&&new Date(`${key}T00:00:00Z`).toISOString().slice(0,10)===key;
export const dailyDateLabel=key=>`${Number(key.slice(5,7))}/${Number(key.slice(8,10))}`;
function random(text){
  let seed=2166136261;for(let i=0;i<text.length;i++)seed=Math.imul(seed^text.charCodeAt(i),16777619);
  return ()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
}
const RAD=Math.PI/180;
/** After a gate, the next one must lie outside the aircraft's own M2 turning circle, with room for late hands. */
export function bendRoom(bend,next,{radius,turnRadius}=DAILY_BEND_LIMITS){
  const swing=Math.abs(bend+next)/2*RAD;
  return swing<1e-9?Infinity:2*radius*Math.sin(Math.abs(next)/2*RAD)/(2*turnRadius*Math.sin(swing));
}
/** Whole degrees only. The last bend always brings the aircraft back to the final straight. */
export function dailyBends(key){
  const {count,min,max,heading:limit,margin}=DAILY_BEND_LIMITS,next=random(`twist-daily-${DAILY_RULE_VERSION}:${key}`);
  for(let attempt=0;attempt<2000;attempt++){
    const bends=[];let heading=0;
    for(let i=0;i<count-1;i++){const bend=(next()<.5?-1:1)*(min+Math.floor(next()*(max-min+1)));bends.push(bend);heading+=bend;if(Math.abs(heading)>limit)break;}
    if(Math.abs(heading)>limit)continue;
    bends.push(-heading);const last=Math.abs(heading);
    if(last>=min&&last<=max&&bends.every((bend,i)=>!i||bendRoom(bends[i-1],bend)>=margin)&&bends.some((bend,i)=>i&&Math.sign(bend)!==Math.sign(bends[i-1])))return bends;
  }
  throw new Error('daily course rule found no bends');
}
/** Clean full-AB time for this length, fitted to the released flight model. */
export const dailyParSeconds=course=>{let from=course.start,length=0;for(const gate of course.gates){length+=Math.hypot(gate.center.x-from.x,gate.center.z-from.z);from=gate.center;}return length/680+11;};
let cached=null;
export function getDailyCourse(key=dailyDateKey()){
  if(cached?.dateKey===key)return cached;
  if(!validDailyDateKey(key))throw new RangeError('daily course needs YYYY-MM-DD');
  const bends=dailyBends(key);
  return cached=buildSlalomCourse({id:DAILY_COURSE_ID,name:`今日のコース（${dailyDateLabel(key)}）`,choiceLabel:'今日のコース',bends,radius:DAILY_BEND_LIMITS.radius,halfExtent:32000,extra:{dateKey:key,bends}});
}
