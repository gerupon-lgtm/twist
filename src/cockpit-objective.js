import {projectEdgeTarget} from './visibility.js';
const overlaps=(a,b,pad=4)=>a.left<b.right+pad&&a.right>b.left-pad&&a.top<b.bottom+pad&&a.bottom>b.top-pad;
const box=(x,y,w,h)=>({left:x-w/2,right:x+w/2,top:y-h/2,bottom:y+h/2});
const valid=r=>r&&['left','right','top','bottom'].every(k=>Number.isFinite(r[k]))&&r.left<r.right&&r.top<r.bottom;
export function projectCockpitObjective({target,width,height,verticalFov,bounds,obstacles=[]}={}) {
  if(!valid(bounds))return null;
  const projected=projectEdgeTarget({target,width,height,verticalFov,bounds});
  const covered=projected.inView&&obstacles.some(r=>overlaps(box(projected.x,projected.y,32,32),r));
  if(projected.inView&&!covered)return {...projected,kind:'point'};
  if(!projected.visible&&!covered)return null;
  const candidates=[projected];
  if(covered)for(const r of obstacles)candidates.push({x:r.left-22,y:projected.y},{x:r.right+22,y:projected.y},{x:projected.x,y:r.top-22},{x:projected.x,y:r.bottom+22});
  for(let x=bounds.left;x<=bounds.right;x+=20)candidates.push({x,y:bounds.top},{x,y:bounds.bottom});
  for(let y=bounds.top;y<=bounds.bottom;y+=20)candidates.push({x:bounds.left,y},{x:bounds.right,y});
  candidates.push({x:bounds.right,y:bounds.bottom},{x:bounds.right,y:bounds.top});
  candidates.sort((a,b)=>Math.hypot(a.x-projected.x,a.y-projected.y)-Math.hypot(b.x-projected.x,b.y-projected.y));
  const free=candidates.find(p=>p.x>=bounds.left&&p.x<=bounds.right&&p.y>=bounds.top&&p.y<=bounds.bottom&&!obstacles.some(r=>overlaps(box(p.x,p.y,32,32),r)));
  if(!free)return null;
  // An obscured on-screen target gets an arrow pointing to its true projected pixel, never a shifted diamond.
  const rotation=covered?(Math.atan2(projected.x-free.x,-(projected.y-free.y))*180/Math.PI+360)%360:projected.rotation;
  return {...projected,visible:true,x:free.x,y:free.y,rotation,kind:'edge',occluded:covered};
}
export function placeObjectiveLabel(point,{bounds,obstacles=[],lines=[],previous=null,width=116,height=34}={}) {
  if(!point||!valid(bounds))return null;
  const choices=[{x:point.x+22,y:point.y-height/2},{x:point.x-22-width,y:point.y-height/2},
    {x:point.x-width/2,y:point.y-22-height},{x:point.x-width/2,y:point.y+22}];
  const mark=box(point.x,point.y,34,34);
  const fits=p=>p.x>=bounds.left&&p.x+width<=bounds.right&&p.y>=bounds.top&&p.y+height<=bounds.bottom
    &&![mark,...obstacles].some(r=>overlaps({left:p.x,right:p.x+width,top:p.y,bottom:p.y+height},r));
  if(lines.length){
    // Flight lines and the course marker must stay readable: take the nearest spot that covers least of them.
    for(const gap of [40,64,92,124])choices.push({x:point.x-width/2,y:point.y-gap-height},{x:point.x-width/2,y:point.y+gap},
      ...[1,-1].flatMap(side=>[-1,1].map(end=>({x:side>0?point.x+gap*.7:point.x-gap*.7-width,y:end>0?point.y+gap:point.y-gap-height}))));
    const cost=p=>{const area={left:p.x,right:p.x+width,top:p.y,bottom:p.y+height};
      return lines.reduce((sum,r)=>sum+(overlaps(area,r,2)?(r.weight??1)*100:0),0)+Math.hypot(p.x+width/2-point.x,p.y+height/2-point.y)
        -(previous&&Math.hypot(p.x-point.x-previous.x,p.y-point.y-previous.y)<1?90:0);};
    let best=null,lowest=Infinity;for(const p of choices)if(fits(p)){const value=cost(p);if(value<lowest){lowest=value;best=p;}}
    if(best)return best;
  }
  const nearby=choices.find(fits);if(nearby)return nearby;
  for(let y=bounds.top;y+height<=bounds.bottom;y+=24)for(let x=bounds.left;x+width<=bounds.right;x+=24)if(fits({x,y}))return {x,y};
  return null;
}
