import {REJOIN} from './rejoin.js';
export const GHOST_KEY='twist.ghosts.v1',GHOST_SETTINGS_KEY='twist.ghost-settings.v1';
const STEP=.2,KEEP=12,WIDTH=8,MAX_SAMPLES=6000;
const finitePoint=p=>p&&[p.x,p.y,p.z].every(Number.isFinite);
const finiteQuaternion=q=>finitePoint(q)&&Number.isFinite(q.w);
/** Rows: milliseconds, decimetres x3, quaternion thousandths x4. Integers keep a 90s flight near 20KB. */
const row=(t,p,q)=>[Math.round(t*1000),...[p.x,p.y,p.z].map(v=>Math.round(v*10)),...[q.x,q.y,q.z,q.w].map(v=>Math.round(v*1000))];

/** Observes one attempt; a new attemptId starts a new recording. Never writes to the flight. */
export function createGhostRecorder(){
  let attemptId=null,samples=[],last=-Infinity;
  return {
    add(state){
      if(!state||!Number.isFinite(state.simulationSeconds)||!finitePoint(state.position)||!finiteQuaternion(state.orientation))return;
      if(state.attemptId!==attemptId){attemptId=state.attemptId;samples=[];last=-Infinity;}
      const t=state.simulationSeconds,end=state.complete===true;
      if(t<=last||(!end&&t-last<STEP-1e-6)||samples.length>=MAX_SAMPLES*WIDTH)return;
      samples.push(...row(t,state.position,state.orientation));last=t;
    },
    recording:()=>({attemptId,samples:samples.slice()}),
  };
}
export function ghostSplits(state){
  let penalty=0;const each=state?.assist?.missPenaltySeconds??5;
  return (state?.gateResults??[]).map(gate=>{if(gate.missed)penalty+=each;penalty+=(gate.rejoins??0)*REJOIN.penaltySeconds;return Number.isFinite(gate.passedAtSeconds)?Math.round((gate.passedAtSeconds+penalty)*1000)/1000:null;});
}
const validGhost=g=>g&&Number.isFinite(g.seconds)&&g.seconds>0&&Array.isArray(g.splits)&&Array.isArray(g.samples)&&g.samples.length>=2*WIDTH&&g.samples.length%WIDTH===0&&g.samples.every(Number.isFinite);
export function createGhostStore(storage){
  let ghosts={};
  try{const data=JSON.parse(storage?.getItem(GHOST_KEY)??'null');if(data?.version===1&&data.ghosts&&typeof data.ghosts==='object')ghosts=Object.fromEntries(Object.entries(data.ghosts).filter(([,g])=>validGhost(g)));}catch{/* No ghosts yet. */}
  return {
    get:key=>ghosts[key]??null,
    /** Keeps the fastest recorded flight per course and settings, and the most recently improved ones overall. */
    save(key,{seconds,splits,samples}){
      const next={seconds,splits,samples};if(!validGhost(next)||ghosts[key]&&ghosts[key].seconds<=seconds)return false;
      const {[key]:_,...others}=ghosts;let entries=[...Object.entries(others),[key,next]].slice(-KEEP);
      ghosts=Object.fromEntries(entries);
      // A full browser store drops the oldest ghosts first; records and settings are untouched.
      while(entries.length){try{storage?.setItem(GHOST_KEY,JSON.stringify({version:1,ghosts:Object.fromEntries(entries)}));return true;}catch{entries=entries.slice(1);}}
      return false;
    },
  };
}
/** Pose at the same flight time. Null once the recorded flight has finished. */
export function sampleGhost(ghost,seconds){
  const s=ghost?.samples;if(!s||!Number.isFinite(seconds))return null;
  const t=seconds*1000,count=s.length/WIDTH;if(t>s[(count-1)*WIDTH])return null;
  let low=0,high=count-1;while(high-low>1){const mid=low+high>>1;if(s[mid*WIDTH]<=t)low=mid;else high=mid;}
  const a=low*WIDTH,b=high*WIDTH,f=Math.max(0,Math.min(1,(t-s[a])/(s[b]-s[a]||1))),mix=i=>s[a+i]+(s[b+i]-s[a+i])*f;
  const sign=[4,5,6,7].reduce((sum,i)=>sum+s[a+i]*s[b+i],0)<0?-1:1,q=[4,5,6,7].map(i=>s[a+i]+(sign*s[b+i]-s[a+i])*f),length=Math.hypot(...q)||1;
  return {position:{x:mix(1)/10,y:mix(2)/10,z:mix(3)/10},orientation:{x:q[0]/length,y:q[1]/length,z:q[2]/length,w:q[3]/length}};
}
/** Overlapping at the start would hide the player, and a true-size jet is invisible kilometres away. */
export function ghostAppearance(distance){
  // The jet is about 4m long and thin from behind: keep it 90-130px long on a phone, still shrinking with distance.
  const near=Math.max(0,Math.min(1,(distance-20)/50));
  return {opacity:.8*near*near*(3-2*near),scale:Math.min(260,Math.max(1,4.8*(distance/100)**.9))};
}
/** Negative means ahead of the ghost. */
export function ghostGap(ghost,state,index){const mine=ghostSplits(state)[index],theirs=ghost?.splits?.[index];return Number.isFinite(mine)&&Number.isFinite(theirs)?mine-theirs:null;}
export const formatGhostGap=gap=>`${gap<=-.05?'−':gap>=.05?'+':'±'}${Math.abs(gap).toFixed(1)}`;
export function loadGhostEnabled(storage){try{return JSON.parse(storage.getItem(GHOST_SETTINGS_KEY))?.enabled!==false;}catch{return true;}}
export function saveGhostEnabled(storage,enabled){try{storage.setItem(GHOST_SETTINGS_KEY,JSON.stringify({version:1,enabled:enabled===true}));return true;}catch{return false;}}
/** Recent path behind the ghost, newest first, so a jet seen from behind still draws a readable line. */
export function ghostTrail(ghost,seconds,{duration=2.4,count=13}={}){
  if(!sampleGhost(ghost,seconds))return [];
  return Array.from({length:count},(_,i)=>sampleGhost(ghost,Math.max(0,seconds-duration*i/(count-1))).position);
}
