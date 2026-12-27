/** Assisted handling for the supersonic airspace. Speed, drag and gate size are untouched. */
export const SUPERSONIC_ASSIST=Object.freeze({
  // Full tilt turns with this sideways G; half tilt gives half of it.
  turnG:5,
  // Above this speed the G grows with speed, so the nose swings equally fast at M1 and M2.
  turnRateHoldSpeed:340,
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
const speedScale=(speed,a)=>Math.max(1,(speed??0)/a.turnRateHoldSpeed);
/** Sideways G at full tilt, never above the selected structural limit. A course may tune it through its profile. */
export const assistTurnG=(maxG,speed,assist=SUPERSONIC_ASSIST)=>Math.min(assist.turnG*speedScale(speed,assist),Math.sqrt(Math.max(0,maxG*maxG-1)));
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
    *fade(Math.abs(pilotG)/assistTurnG(profile.maxG,state.speed,a),a.pilotFadeStart,a.pilotFadeEnd)
    *fade(seconds,a.windowSeconds-1,a.windowSeconds);
  const limit=a.pullG*speedScale(state.speed,a);
  return clamp(speed*error/a.pullSeconds/profile.gravity,-limit,limit)*authority;
}
/** Left/right pull in G along a bending valley, so the pilot corrects instead of drawing every bend. Null off the line. */
export function assistLineG(pilotG,state,surface,profile){
  const a=profile.assist;if(!a?.lineG||!surface?.aimAt)return null;
  const {position:p,velocity:v}=state,speed=Math.hypot(v.x,v.z),aim=surface.aimAt(p.x,p.z,speed*a.lineSeconds);if(!aim)return null;
  const dx=aim.x-p.x,dz=aim.z-p.z,raw=Math.atan2(dx,-dz)-Math.atan2(v.x,-v.z),error=Math.atan2(Math.sin(raw),Math.cos(raw));
  if(Math.abs(error)>Math.PI/2)return null;
  const limit=a.lineG*speedScale(state.speed,a);
  return clamp(2*speed*speed*Math.sin(error)/Math.hypot(dx,dz)/profile.gravity,-limit,limit)*fade(Math.abs(pilotG)/assistTurnG(profile.maxG,state.speed,a),a.pilotFadeStart,a.pilotFadeEnd);
}
export function assistedBank(bank,state,gate,profile,surface){
  // Intent only knows the shared base mapping; turn its share of full tilt into this course and speed.
  const pilotG=Math.tan(bank)*assistTurnG(profile.maxG,state.speed,profile.assist)/assistTurnG(profile.maxG);
  return clamp(Math.atan(pilotG+(assistLineG(pilotG,state,surface,profile)??assistPullG(pilotG,state,gate,profile))),-profile.maxBankRadians,profile.maxBankRadians);
}
/**
 * Height help for land courses: with a near-neutral tilt the nose follows the valley floor, a few degrees at most.
 * It cannot climb a mountain, and it lets go as the pilot pulls or pushes.
 */
export function assistedPitch(pitch,state,surface,profile){
  const a=profile.assist,{position:p,velocity:v}=state,ahead=Math.hypot(v.x,v.z)*a.heightSeconds;if(!(ahead>1))return pitch;
  const height=surface.guideAt(p.x+v.x*a.heightSeconds,p.z+v.z*a.heightSeconds);if(height===null)return pitch;
  // In the valley a normal firm tilt (about 5 degrees) must win over the help; near the mountain the scale is the steep one.
  const rad=Math.PI/180,steep=surface.steepAt?.(p.x,p.z)??1,dive=a.heightLimitDegrees+(a.heightDiveDegrees-a.heightLimitDegrees)*steep;
  const wanted=clamp(Math.atan2(height-p.y,ahead),-dive*rad,a.heightLimitDegrees*rad),full=profile.maxPitchRadians*(profile.pitchCurve+(1-profile.pitchCurve)*steep);
  return clamp(pitch+wanted*fade(Math.abs(pitch)/full,.1+.1*(1-steep),.35+.3*(1-steep)),-profile.maxPitchRadians,profile.maxPitchRadians);
}
