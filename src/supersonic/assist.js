/** Assisted handling for the supersonic airspace. Speed, drag and gate size are untouched. */
export const SUPERSONIC_ASSIST=Object.freeze({
  // Full tilt turns with this sideways G; half tilt gives half of it.
  turnG:4,
  // A pull toward the gate, only when already roughly heading for it.
  pullG:1.5,pullSeconds:1,windowSeconds:6,releaseSeconds:.35,
  fullPullDegrees:4,noPullDegrees:7,
  // Pilot input (share of full turn) that fades the pull out completely.
  pilotFadeStart:.45,pilotFadeEnd:.8,
  missPenaltySeconds:5,
});
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
/** 1 below from, 0 above to, smooth between. */
const fade=(v,from,to)=>{const x=clamp((v-from)/(to-from),0,1);return 1-x*x*(3-2*x);};
export const assistTurnG=maxG=>Math.min(SUPERSONIC_ASSIST.turnG,Math.sqrt(Math.max(0,maxG*maxG-1)));
/** The aircraft turns by tan(bank), so equal tilt steps need an atan mapping. */
export function assistBankDemand(turn,maxG){
  const maximumBank=Math.atan(Math.sqrt(Math.max(0,maxG*maxG-1)));
  return maximumBank>0?Math.atan(clamp(turn,-1,1)*assistTurnG(maxG))/maximumBank:0;
}
/** Left/right pull in G. Zero behind the gate, far off line, or against firm pilot input. */
export function assistPullG(pilotG,state,gate,profile){
  const a=profile.assist;if(!a||!gate)return 0;
  const {position:p,velocity:v}=state,dx=gate.center.x-p.x,dz=gate.center.z-p.z;
  const ahead=-(dx*gate.normal.x+dz*gate.normal.z),closing=-(v.x*gate.normal.x+v.z*gate.normal.z);
  if(!(ahead>0)||!(closing>1))return 0;
  const seconds=ahead/closing;if(seconds>a.windowSeconds||seconds<a.releaseSeconds)return 0;
  const speed=Math.hypot(v.x,v.z),raw=Math.atan2(dx,-dz)-Math.atan2(v.x,-v.z),error=Math.atan2(Math.sin(raw),Math.cos(raw));
  const authority=fade(Math.abs(error)*180/Math.PI,a.fullPullDegrees,a.noPullDegrees)
    *fade(Math.abs(pilotG)/assistTurnG(profile.maxG),a.pilotFadeStart,a.pilotFadeEnd)
    *fade(seconds,a.windowSeconds-1,a.windowSeconds);
  return clamp(speed*error/a.pullSeconds/profile.gravity,-a.pullG,a.pullG)*authority;
}
export function assistedBank(bank,state,gate,profile){
  const pilotG=Math.tan(bank);
  return clamp(Math.atan(pilotG+assistPullG(pilotG,state,gate,profile)),-profile.maxBankRadians,profile.maxBankRadians);
}
