/** Back onto the course after getting lost: a choice offered to the pilot, paid for in time. */
export const REJOIN=Object.freeze({penaltySeconds:10,holdSeconds:3,offDistance:900,offSeconds:1.5,backDistance:600,awaySeconds:6,awayDistance:1500,leadMetres:1600,crashSeconds:1.2,crashLeadMetres:700,extraHeight:40,easeSeconds:2});
export function courseLineDistance(course,position){
  let best=Infinity;for(const p of course?.rejoin?.line??[]){const d=(p.x-position.x)**2+(p.z-position.z)**2;if(d<best)best=d;}return Math.sqrt(best);
}
/**
 * Level, along the line, a little before the gate still to be flown. The mountain always starts after the last big bend.
 * After a crash the place is never further along than shortly before the crash, so that crashing gains no distance.
 */
export function rejoinPose(course,gateIndex,crashedAt=null){
  const r=course?.rejoin;if(!r||!(gateIndex>=0)||gateIndex>=r.gates.length)return null;
  // Past the foot of the mountain every way back leads to the level straight before it, never onto the slope.
  const start=gateIndex>r.finalFrom?r.finalStart:(r.gates[gateIndex-1]??0)+(gateIndex?150:0);let s=gateIndex>=r.finalFrom?r.finalStart:Math.max((r.gates[gateIndex-1]??0)+150,r.gates[gateIndex]-REJOIN.leadMetres);
  if(crashedAt){let at=null,best=Infinity;for(const p of r.line){if(p.s<start-400||p.s>r.gates[gateIndex]+400)continue;const d=(p.x-crashedAt.x)**2+(p.z-crashedAt.z)**2;if(d<best){best=d;at=p.s;}}if(at!==null)s=Math.max(start,Math.min(s,at-REJOIN.crashLeadMetres));}
  const goal=gateIndex===r.gates.length-1&&r.goalStart!==undefined;if(goal)s=r.goalStart;
  const p=r.line.reduce((a,b)=>Math.abs(b.s-s)<Math.abs(a.s-s)?b:a);return {position:{x:p.x,y:goal?r.goalHeight:p.y+REJOIN.extraHeight,z:p.z},heading:Math.atan2(p.hx,-p.hz),s:p.s};
}
/** Watches a running flight. Offered when well outside the valley, or when the next gate keeps falling behind. */
export function createRejoinOffer(){
  let off=0,away=0,last=null,gate=-1,shown=false;
  const reset=()=>{off=away=0;last=null;gate=-1;shown=false;};
  return {reset,
    update(dt,state,course){
      if(!course?.rejoin||!state||state.complete||state.grounded){reset();return false;}
      if(!(dt>0))return shown;
      const target=course.gates[state.activeGateIndex]?.center,distance=courseLineDistance(course,state.position);if(!target)return shown;
      const range=Math.hypot(target.x-state.position.x,target.z-state.position.z);if(gate!==state.activeGateIndex){gate=state.activeGateIndex;last=null;away=0;}
      off=distance>REJOIN.offDistance?off+dt:0;away=last!==null&&range>last?away+dt:0;last=range;
      if(off>=REJOIN.offSeconds||away>=REJOIN.awaySeconds&&range>REJOIN.awayDistance)shown=true;else if(distance<REJOIN.backDistance&&away===0)shown=false;
      return shown;
    }};
}
