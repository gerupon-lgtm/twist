/**
 * Is the present straight-line course going through the next target?
 * Gates use the crossing point on their plane, round lights the closest approach. Display only.
 */
export const TARGET_CAPTURE=Object.freeze({maxSeconds:15,releaseRatio:1.25});
const finite=p=>p&&['x','y','z'].every(k=>Number.isFinite(p[k]));
export function targetMiss({position:p,velocity:v,targetPosition:t,targetRadius:radius,targetGate:gate}={}){
  if(!finite(p)||!finite(v)||!finite(t)||!(radius>0))return null;
  const d={x:t.x-p.x,y:t.y-p.y,z:t.z-p.z},n=finite(gate?.normal)?gate.normal:v;
  const closing=v.x*n.x+v.y*n.y+v.z*n.z,seconds=(d.x*n.x+d.y*n.y+d.z*n.z)/closing;
  if(!(Math.abs(closing)>1e-6)||!(seconds>=0))return null;
  return {seconds,ratio:Math.hypot(v.x*seconds-d.x,v.y*seconds-d.y,v.z*seconds-d.z)/radius};
}
/** Slightly wider to let go than to catch, so the colour does not flicker at the rim. */
export function createTargetCapture(){
  let id=null,held=false;
  return {update(state,targetId){
    if(targetId!==id){id=targetId;held=false;}
    const miss=state?.complete?null:targetMiss(state);
    held=Boolean(miss&&miss.seconds<=TARGET_CAPTURE.maxSeconds&&miss.ratio<=(held?TARGET_CAPTURE.releaseRatio:1));return held;
  },reset(){id=null;held=false;}};
}
