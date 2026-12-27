import {projectCockpitObjective,placeObjectiveLabel} from './cockpit-objective.js';
import { hudTargetLabel, hudHeightDelta, normalizeHudLanguage } from './hud-text.js';
import {cockpitProjection,horizonSegment} from './cockpit-projection.js';
import {formatNavigationDistance} from './supersonic-units.js';
const $=id=>document.getElementById(id);
let geometry=null,drawnShape='',labelOffset=null;
/** Small boxes along what the pilot must keep seeing: course marker, nose, horizon, then the pitch lines. */
function flightLines(state,w,h){
  const p=cockpitProjection(state,w,h),spot=(q,r,weight)=>({left:q.x-r,right:q.x+r,top:q.y-r,bottom:q.y+r,weight}),out=[spot(p.nose,16,4)];
  if(p.flightPath?.inFront)out.push(spot(p.flightPath,20,6));
  const along=(a,b,step,weight)=>{const n=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/step);for(let i=0;i<=n;i++)out.push(spot({x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n},2,weight));};
  const level=horizonSegment(p.horizon,w,h);if(level.length===2)along(...level,12,2);
  for(const line of p.lines)along(line.points[0],line.points.at(-1),12,1);
  return out;
}
export function layoutCockpitObjective(layout,extraObstacles=[]) {
  geometry=null;if(!layout)return;
  const {w,h,compassY,powerY,insets}=layout;
  const top=compassY+($('cockpit-exit-notice').hidden?70:98);
  const area={left:insets.left+(layout.managedInstruments?12:82),right:w-insets.right-(layout.managedInstruments?12:102),top,bottom:powerY-8};
  const bounds={left:area.left+17,right:area.right-17,top:area.top+17,bottom:area.bottom-17};
  const obstacles=['start-flow-view-button','radar','flight-essential-speed','flight-essential-altitude','cockpit-speed','cockpit-altitude','cockpit-vario','cockpit-heading','cockpit-target-height','cockpit-exit-notice','practice-panel']
    .map($).filter(el=>el&&!el.hidden&&el.getClientRects().length).map(el=>el.getBoundingClientRect());
  geometry={w,h,area,bounds,obstacles:[...obstacles,...extraObstacles]};
}
export function updateCockpitObjective(state,active,{language='en',captured=false}={}) {
  const svg=$('cockpit-objective'),label=$('cockpit-objective-label');
  if(!active||!geometry||state.visibility!=='assisted'||state.complete){svg.setAttribute('hidden','');label.hidden=true;return;}
  const {w,h,area,bounds,obstacles}=geometry;
  const mark=projectCockpitObjective({target:state.targetLocal,width:w,height:h,verticalFov:state.fieldOfView.vertical,bounds,obstacles});
  if(!mark){svg.setAttribute('hidden','');label.hidden=true;return;}
  const exit=state.collected===state.total;
  svg.removeAttribute('hidden');svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.dataset.kind=mark.kind;svg.dataset.target=exit?'exit':'light';
  svg.dataset.x=String(mark.x);svg.dataset.y=String(mark.y);svg.dataset.behind=String(mark.behind);
  svg.dataset.occluded=String(Boolean(mark.occluded));
  const shape=mark.kind==='edge'?'<path d="M0,-14L10,8 0,3 -10,8Z"/>'
    :exit?'<path d="M-14,-6V-14H-6M6,-14H14V-6M14,6V14H6M-6,14H-14V6M-7,9V-8H7V9"/>'
      :'<path d="M0,-14L14,0 0,14 -14,0Z"/><path class="objective-center" d="M-3,0H3M0,-3V3"/>';
  if(drawnShape!==shape){svg.innerHTML=`<g>${shape}</g>`;drawnShape=shape;}
  svg.firstElementChild.setAttribute('transform',`translate(${mark.x} ${mark.y}) rotate(${mark.kind==='edge'?(normalizeHudLanguage(language)==='en'&&mark.behind?Math.atan2(state.targetLocal.x,-state.targetLocal.z)*180/Math.PI:mark.rotation):0})`);
  svg.dataset.captured=label.dataset.captured=String(Boolean(captured));
  const delta=state.targetPosition.y-state.position.y;
  const height=hudHeightDelta(delta,language);
  const suffix=normalizeHudLanguage(language)==='ja'?(mark.behind?'・後ろ':mark.occluded?'・表示の奥':mark.kind==='edge'?'・表示域外':''):'';
  const name=`${hudTargetLabel(state,language)}${suffix}`;
  const detail=`${formatNavigationDistance(state.distance,Boolean(state.supersonic))}　${height}`;
  const text=`${name} ${detail}`;svg.setAttribute('aria-label',text);
  const placement=placeObjectiveLabel(mark,{bounds:area,obstacles,lines:flightLines(state,w,h),previous:labelOffset});
  labelOffset=placement&&{x:placement.x-mark.x,y:placement.y-mark.y};
  label.hidden=!placement;
  if(placement){label.dataset.target=exit?'exit':'light';label.querySelector('strong').textContent=name;label.querySelector('span').textContent=detail;label.style.transform=`translate(${placement.x}px,${placement.y}px)`;}
}
