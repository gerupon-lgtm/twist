import {validDailyDateKey,dailyParSeconds} from './courses/daily.js';
export const DAILY_LOG_KEY='twist.daily.v1';
export const DAILY_MEDALS=Object.freeze({gold:'金メダル',silver:'銀メダル',bronze:'銅メダル'});
const ranks=['bronze','silver','gold'],KEEP_DAYS=400;
/** Gold needs a clean, nearly full-AB flight: one five-second miss already leaves its margin. */
export function dailyTargets(course){const par=dailyParSeconds(course);return {gold:Math.floor(par+3),silver:Math.floor(par+15)};}
export function dailyMedal(seconds,targets){return !Number.isFinite(seconds)||seconds<=0?null:seconds<=targets.gold?'gold':seconds<=targets.silver?'silver':'bronze';}
const dayBefore=key=>new Date(Date.parse(`${key}T00:00:00Z`)-864e5).toISOString().slice(0,10);
/** Per-device play days and medals. Taking off once counts as playing that day. */
export function createDailyLog(storage){
  let days={};
  try{const data=JSON.parse(storage?.getItem(DAILY_LOG_KEY)??'null');if(data?.version===1&&data.days&&typeof data.days==='object')
    for(const [key,row] of Object.entries(data.days))if(validDailyDateKey(key))days[key]={...(ranks.includes(row?.medal)?{medal:row.medal}:{}),...(Number.isFinite(row?.seconds)&&row.seconds>0?{seconds:row.seconds}:{})};}catch{/* Start empty. */}
  function save(){
    days=Object.fromEntries(Object.entries(days).sort(([a],[b])=>a<b?-1:1).slice(-KEEP_DAYS));
    try{if(!storage?.setItem)return false;storage.setItem(DAILY_LOG_KEY,JSON.stringify({version:1,days}));return true;}catch{return false;}
  }
  return {
    play(key){if(!validDailyDateKey(key))return false;if(!days[key])days[key]={};else return true;return save();},
    complete(key,seconds,targets){
      const medal=dailyMedal(seconds,targets);if(!medal||!validDailyDateKey(key))return null;
      const row=days[key]??{};days[key]={medal:ranks.indexOf(row.medal)>ranks.indexOf(medal)?row.medal:medal,seconds:Math.min(row.seconds??Infinity,seconds)};
      return {medal,bestMedal:days[key].medal,saved:save()};
    },
    day(key){return days[key]?{...days[key]}:null;},
    /** Not having flown yet today does not break yesterday's streak. */
    streak(today){let key=days[today]?today:dayBefore(today),count=0;while(days[key]){count++;key=dayBefore(key);}return count;},
  };
}
export function dailyResultText({medal,seconds,targets,streak,missed=0,penaltySeconds=0}){
  const next=medal==='bronze'?['銀',targets.silver]:medal==='silver'?['金',targets.gold]:null;
  // Round up so that beating the shown gap always reaches the next medal.
  return `${DAILY_MEDALS[medal]}！${next?`${next[0]}まであと${(Math.ceil((seconds-next[1])*10)/10).toFixed(1)}秒。`:''}${missed?`MISS ${missed}回で${penaltySeconds}秒加算。`:''}${streak>0?`連続${streak}日。`:''}`;
}
