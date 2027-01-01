import {SIERRA4_COURSE,SIERRA4_ROUTE} from '../../src/courses/sierra4.js';
const D=180/Math.PI,clamp=(v,m)=>Math.max(-m,Math.min(m,v)),angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
/** Follows the valley it can see: eyes 2.2 s ahead, late hands, and eases off the burner before the big bends. */
export function createSierra4Pilot(profile,{late=18,burner=false,climb=true,near=null,course=SIERRA4_COURSE,route=SIERRA4_ROUTE}={}){
  const {guideAt:sierra4GuideAt,steepAt:sierra4SteepAt}=course.surface,mountain=course.rejoin.goalStart!==undefined,turnG=profile.assist?.turnG??6;
  const turns=[],pulls=[],assist=Boolean(profile.assist);let at=0,tilt=0,pitch=0;
  if(near)route.forEach((p,i)=>{if(Math.hypot(p.x-near.x,p.z-near.z)<Math.hypot(route[at].x-near.x,route[at].z-near.z))at=i;});
  return s=>{
    let best=Infinity;for(let j=Math.max(0,at-5),end=Math.min(route.length,at+40);j<end;j++){const d=(route[j].x-s.position.x)**2+(route[j].z-s.position.z)**2;if(d<best){best=d;at=j;}}
    const aim=route[Math.min(route.length-1,at+Math.round(s.speed*2.2/50))],dx=aim.x-s.position.x,dz=s.position.z-aim.z,side=2*s.speed**2*Math.sin(angle(Math.atan2(dx,dz)-s.heading))/Math.hypot(dx,dz)/9.8;
    turns.push(clamp(assist?side/Math.min(6*Math.max(1,s.speed/340),8.94):Math.atan(side)/profile.maxBankRadians,1));
    const turn=turns[Math.max(0,turns.length-1-late)];tilt+=(clamp(turn*12+Math.sign(turn)*3*Math.min(1,Math.abs(turn)*30),15)-tilt)/7.2;
    let slow=route[at].s>course.routeLength-4500;for(let j=at;j<Math.min(route.length-1,at+Math.round(s.speed*6/50));j+=4){const a=route[j],b=route[Math.min(route.length-1,j+20)];if(Math.abs(Math.atan2(a.hx*b.hz-a.hz*b.hx,a.hx*b.hx+a.hz*b.hz))>1/3)slow=true;}
    let next=s.activeGateIndex;const near=course.gates[next].center;
    // The target lies close behind the summit: the push over the top begins a moment before it.
    if(mountain&&next===course.gates.length-2&&Math.hypot(near.x-s.position.x,near.z-s.position.z)<s.speed*(1+late/60)&&s.position.y>near.y-70)next++;
    const gate=course.gates[next].center,reach=Math.hypot(gate.x-s.position.x,gate.z-s.position.z),land=sierra4GuideAt(s.position.x+s.velocity.x*2,s.position.z+s.velocity.z*2)??s.position.y;
    pulls.push(reach<s.speed*3.5||mountain&&next>=course.gates.length-2&&reach<s.speed*5.5?Math.atan2(gate.y-s.position.y,reach):Math.atan2(land-s.position.y,s.speed*2));const pull=climb?pulls[Math.max(0,pulls.length-1-late)]:0;pitch+=((assist&&Math.abs(pull)<5/D?0:pull)-pitch)/7.2;
    const steep=assist?sierra4SteepAt(s.position.x,s.position.z):1,goal=Math.min(1,Math.abs(pitch)/profile.maxPitchRadians);let lo=0,hi=1;for(let i=0;i<20;i++){const mid=(lo+hi)/2;if((profile.pitchCurve===undefined?mid:profile.pitchCurve*mid+steep*(1-profile.pitchCurve)*mid**3)<goal)lo=mid;else hi=mid;}
    return {steerDegrees:tilt,pitchShare:Math.sign(pitch)*lo,throttle:burner&&slow&&s.speed>330?.2:1,afterburner:burner&&!slow};
  };
}
