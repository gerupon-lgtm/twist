import {SIERRA_SOURCE_POINTS} from './sierra50.js';
import {SIERRA4_COURSE_ID} from './sierra10.js';
/**
 * Whole route at 1/4 (horizontal and vertical). The seven gates keep their given places; the bends between
 * them, the last loop and all land are made for the game. Sandy Point's place and height come from public peak lists.
 */
const freeze=value=>{if(value&&typeof value==='object'&&!ArrayBuffer.isView(value)){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const DIVISOR=4,RADIUS=6371000,RAD=Math.PI/180,DATUM=790,reference=SIERRA_SOURCE_POINTS[0];
export const SANDY_POINT=Object.freeze({name:'S',label:'Sandy Point',latitude:37.1511,longitude:-117.6186,estimatedElevation:2152});
const project=p=>({x:RADIUS*(p.longitude-reference.longitude)*RAD*Math.cos(reference.latitude*RAD)/DIVISOR,z:-RADIUS*(p.latitude-reference.latitude)*RAD/DIVISOR,floor:(p.estimatedElevation-DATUM)/DIVISOR});
const source=[...SIERRA_SOURCE_POINTS.slice(0,6),SANDY_POINT,SIERRA_SOURCE_POINTS[6]],real=source.map(p=>({...project(p),name:p.name}));
const centre={x:(Math.min(...real.map(p=>p.x))+Math.max(...real.map(p=>p.x)))/2+600,z:(Math.min(...real.map(p=>p.z))+Math.max(...real.map(p=>p.z)))/2-500};
for(const p of real){p.x-=centre.x;p.z-=centre.z;}
const by=name=>real.find(p=>p.name===name),unit=(a,b)=>{const l=Math.hypot(b.x-a.x,b.z-a.z);return {x:(b.x-a.x)/l,z:(b.z-a.z)/l,l};};
export const FLIGHT_HEIGHT=60;
const WIDE=[330,620],NARROW=[70,230];
/** Points the line must touch: place, bend radius, floor height, half width of the floor and run of the wall. */
const wanted=[];
const add=(p,radius,width,extra={})=>wanted.push({x:p.x,z:p.z,radius,width,floor:p.floor,...extra});
/** Side steps between two gates: [share of the leg, metres to the right]. */
function bends(from,to,steps,radius=2600){const a=by(from),b=by(to),u=unit(a,b);
 for(const [t,side,gate] of steps)add({x:a.x+u.x*u.l*t-u.z*side,z:a.z+u.z*u.l*t+u.x*side,floor:a.floor+(b.floor-a.floor)*t},radius,NARROW,{gate});}
add(by('A'),6000,WIDE,{gate:true,name:'A'});
bends('A','B',[[.3,300],[.62,-300,true]]);
add(by('B'),2800,WIDE,{gate:true,name:'B'});
bends('B','C',[[.4,-320,true],[.62,320]]);
add(by('C'),2500,WIDE,{gate:true,name:'C'});
bends('C','D',[[.38,300],[.64,-300,true]]);
add(by('D'),2800,WIDE,{gate:true,name:'D'});
bends('D','E',[[.33,280],[.66,-280,true]]);
add(by('E'),2800,WIDE,{gate:true,name:'E'});
bends('E','F',[[.35,-320,true],[.62,320]]);
add(by('F'),2800,WIDE,{gate:true,name:'F'});
/** The climb is short, and a low target at the foot keeps the pilot down until the mountain fills the view. */
export const SUMMIT_CLIMB=1400;const FOOT=SUMMIT_CLIMB+50,FOOT_HEIGHT=55;
const S=by('S'),G=by('G'),back=unit(G,S),LOOP=5850,TURN_RADIUS=2350;
// Two bends, then a long straight with the mountain ahead: the pilot sees the peak before the climb begins.
{const x=S.x+back.x*LOOP,z=S.z+back.z*LOOP;
 wanted.push({x:x+.7071*4300,z:z+.7071*4300,radius:TURN_RADIUS,width:WIDE,floor:60,vertex:true,gate:true});
 wanted.push({x,z,radius:TURN_RADIUS,width:WIDE,floor:40,vertex:true,gate:true});}
/** Move each corner outward until its arc touches the wanted point, then sample the line every 50 m. */
const first=unit(by('A'),wanted[1]),begin={x:by('A').x-first.x*1100,z:by('A').z-first.z*1100},end={x:G.x-back.x*2600,z:G.z-back.z*2600};
const corners=wanted.map(p=>({...p}));
function arc(i){const a=corners[i-1]??begin,b=corners[i],c=corners[i+1]??end,u=unit(a,b),v=unit(b,c),cross=u.x*v.z-u.z*v.x,turn=Math.atan2(cross,u.x*v.x+u.z*v.z);return {u,v,turn,tangent:b.radius*Math.tan(Math.abs(turn)/2)};}
for(let round=0;round<200;round++)for(let i=0;i<corners.length;i++){const w=wanted[i];if(w.vertex)continue;const {u,v,turn}=arc(i),reach=w.radius*(1/Math.cos(turn/2)-1),nx=u.x-v.x,nz=u.z-v.z,l=Math.hypot(nx,nz)||1;corners[i].x+=(w.x+nx/l*reach-corners[i].x)*.3;corners[i].z+=(w.z+nz/l*reach-corners[i].z)*.3;}
const line=[],marks=[];
{let at={...begin},distance=0,left=0;const STEP=50;
 const put=(x,z,hx,hz)=>line.push({x,z,hx,hz,s:distance});
 const straight=(to)=>{const u=unit(at,to);if(!(u.l>1e-6))return;let d=left;for(;d<=u.l;d+=STEP){const keep=distance;distance+=d;put(at.x+u.x*d,at.z+u.z*d,u.x,u.z);distance=keep;}left=d-u.l;distance+=u.l;at={x:to.x,z:to.z};};
 corners.forEach((c,i)=>{const {u,v,turn,tangent}=arc(i);straight({x:c.x-u.x*tangent,z:c.z-u.z*tangent});
  const sign=Math.sign(turn)||1,ox=at.x-u.z*sign*c.radius,oz=at.z+u.x*sign*c.radius,length=c.radius*Math.abs(turn);
  const pose=d=>{const t=d/c.radius*sign,co=Math.cos(t),si=Math.sin(t),rx=at.x-ox,rz=at.z-oz;return {x:ox+rx*co-rz*si,z:oz+rx*si+rz*co,hx:u.x*co-u.z*si,hz:u.x*si+u.z*co};};
  marks.push({...pose(length/2),s:distance+length/2,point:wanted[i]});
  let d=left;for(;d<=length;d+=STEP){const p=pose(d),keep=distance;distance+=d;put(p.x,p.z,p.hx,p.hz);distance=keep;}left=d-length;const p=pose(length);distance+=length;at={x:p.x,z:p.z};});
 const from=distance,start={...at},u=unit(start,end),along=q=>from+(q.x-start.x)*u.x+(q.z-start.z)*u.z;
 for(const q of [{x:S.x-u.x*FOOT,z:S.z-u.z*FOOT,name:'foot',floor:40},S,G])marks.push({x:q.x,z:q.z,hx:u.x,hz:u.z,s:along(q),point:{name:q.name,floor:q.floor,width:WIDE,gate:true}});
 straight(end);}
export const SIERRA4_ROUTE=freeze(line.map(p=>({...p})));
const smooth=t=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x);},between=(a,b,t)=>a+(b-a)*t;
const summit=marks.find(m=>m.point.name==='S'),goal=marks.at(-1);
/** The land under the line: gentle between gates, then one climb to the summit and the drop behind it. */
const anchors=[{s:0,floor:0,width:WIDE},...marks.slice(0,-2).map(m=>({s:m.s,floor:m.point.floor,width:m.point.width}))];
function profileAt(s){
 if(s>=summit.s)return {floor:between(S.floor,G.floor,smooth((s-summit.s)/(goal.s-summit.s))),width:WIDE,peak:1-smooth((s-summit.s)/(goal.s-summit.s))};
 let i=anchors.findIndex(a=>a.s>s);if(i<0)i=anchors.length;const a=anchors[i-1],b=anchors[i]??a,t=smooth((s-a.s)/((b.s-a.s)||1)),climb=smooth((s-(summit.s-SUMMIT_CLIMB))/SUMMIT_CLIMB);
 // Steepest at the top, like a real peak: a straight pull from the foot to the summit target stays clear of the slope.
 const run=Math.max(0,Math.min(1,(s-(summit.s-SUMMIT_CLIMB))/SUMMIT_CLIMB)),slope=run**1.8;
 return {floor:between(between(a.floor,b.floor,t),S.floor,slope),width:[between(a.width[0],b.width[0],t),between(a.width[1],b.width[1],t)],peak:climb};
}
const track=line.map((p,index)=>({...p,...profileAt(p.s),index}));
const BUCKET=1000,REACH=3000,buckets=new Map();
track.forEach((p,i)=>{if(i%2)return;const k=Math.floor(p.x/BUCKET)*4096+Math.floor(p.z/BUCKET);(buckets.get(k)??buckets.set(k,[]).get(k)).push(p);});
const lattice=(x,z,salt)=>{let n=Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(salt,2246822519);n=Math.imul(n^n>>>13,1274126177);return ((n^n>>>16)>>>0)/4294967296;};
function noise(x,z,scale,salt){const u=x/scale,v=z/scale,i=Math.floor(u),j=Math.floor(v),a=smooth(u-i),b=smooth(v-j),p=(di,dj)=>lattice(i+di,j+dj,salt);return (p(0,0)*(1-a)+p(1,0)*a)*(1-b)+(p(0,1)*(1-a)+p(1,1)*a)*b;}
function blend(x,z){
 let nearest=Infinity,weights=0,floor=0,half=0,run=0,peak=0;const bx=Math.floor(x/BUCKET),bz=Math.floor(z/BUCKET),span=Math.ceil(REACH/BUCKET);
 for(let i=-span;i<=span;i++)for(let j=-span;j<=span;j++){const list=buckets.get((bx+i)*4096+bz+j);if(list)for(const p of list){const dx=x-p.x,dz=z-p.z,d2=dx*dx+dz*dz;if(d2<nearest)nearest=d2;const n=d2+14400,w=1/(n*n);weights+=w;floor+=w*p.floor;half+=w*p.width[0];run+=w*p.width[1];peak+=w*p.peak;}}
 return weights?{distance:Math.sqrt(nearest),floor:floor/weights,half:half/weights,run:run/weights,peak:peak/weights}:null;
}
/** Around Sandy Point the land lies low with a few spurs, so that the peak stands alone above it. */
function plainAround(x,z){
 const d=Math.hypot(x-S.x,z-S.z),share=1-smooth((d-3400)/2200);if(!share)return {share,height:0};
 return {share,height:40+noise(x,z,1100,4)*45+150*Math.exp(-((d/1350)**2))*(.45+noise(x,z,430,5)*1.1)};
}
function rawHeight(x,z){
 const b=blend(x,z),plain=plainAround(x,z),far=between(130+noise(x,z,2600,1)*220+noise(x,z,800,2)*70,plain.height,plain.share);if(!b||b.distance>REACH)return far;
 // The mountain itself is a narrow, broken ridge under the line, not a wide valley floor.
 const across=(b.distance-b.half*(1-.8*b.peak))/(b.run*(1+.35*b.peak)),steepSide=Math.max(0,Math.min(1,across)),rise=between(smooth(across),1-(1-steepSide)**1.7,b.peak),crag=b.peak*4*rise*(1-rise)*((noise(x,z,300,6)-.5)*110+(noise(x,z,140,7)-.5)*50),wall=170+noise(x,z,1500,1)*90+noise(x,z,520,2)*50;
 // Around the summit the ground falls away to the sides instead of rising.
 const ridge=between(wall,-150+noise(x,z,520,2)*80,b.peak),land=b.floor+(noise(x,z,520,3)*2-1)*5*(1-rise)+crag+rise*between(ridge,plain.height-b.floor,plain.share);
 return Math.max(0,between(land,far,smooth((b.distance-REACH*.55)/(REACH*.4))));
}
export const SIERRA4_GRID=Object.freeze({cell:62.5,cells:32});
const SIZE=SIERRA4_GRID.cell*SIERRA4_GRID.cells,cache=new Map();
/** 33 x 33 corner heights of one 2 km square, made on demand and shared by drawing and contact. */
export function sierra4Chunk(i,j){
 const key=i*65536+j;let values=cache.get(key);if(values)return values;const n=SIERRA4_GRID.cells+1;values=new Float32Array(n*n);
 for(let b=0;b<n;b++)for(let a=0;a<n;a++)values[b*n+a]=Math.round(rawHeight(i*SIZE+a*SIERRA4_GRID.cell,j*SIZE+b*SIERRA4_GRID.cell)*4)/4;
 if(cache.size>=220)cache.delete(cache.keys().next().value);cache.set(key,values);return values;
}
export function sierra4HeightAt(x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z))throw new TypeError('Finite surface coordinates required');
 const {cell,cells}=SIERRA4_GRID,i=Math.floor(x/SIZE),j=Math.floor(z/SIZE),u=(x-i*SIZE)/cell,v=(z-j*SIZE)/cell,a0=Math.min(cells-1,Math.floor(u)),b0=Math.min(cells-1,Math.floor(v)),a=u-a0,b=v-b0,n=cells+1,h=sierra4Chunk(i,j),k=b0*n+a0;
 return a+b<=1?h[k]+a*(h[k+1]-h[k])+b*(h[k+n]-h[k]):h[k+n+1]+(1-a)*(h[k+n]-h[k+n+1])+(1-b)*(h[k+1]-h[k+n+1]);
}
/** Smooth height of the line itself, for the height help. */
export function sierra4GuideAt(x,z){const b=blend(x,z);return b&&b.distance<1500?b.floor+FLIGHT_HEIGHT:null;}
/** 0 in the valley, 1 from just before the mountain on: where a firm pull may go beyond the ordinary 5 degrees. */
const STEEP_FROM=FOOT+250,STEEP_FULL=FOOT;
export function sierra4SteepAt(x,z){const rx=x-S.x,rz=z-S.z,before=rx*back.x+rz*back.z,side=Math.abs(rx*back.z-rz*back.x);return side>1500?0:smooth((STEEP_FROM-before)/(STEEP_FROM-STEEP_FULL));}
/** The point of the line this far ahead of the nearest place, while still in the valley. */
export function sierra4AimAt(x,z,ahead){let best=810000,index=-1;const bx=Math.floor(x/BUCKET),bz=Math.floor(z/BUCKET);
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const list=buckets.get((bx+i)*4096+bz+j);if(list)for(const p of list){const d=(p.x-x)**2+(p.z-z)**2;if(d<best){best=d;index=p.index;}}}
 return index<0?null:track[Math.min(track.length-1,index+Math.round(ahead/50))];}
export const SIERRA4_SURFACE=Object.freeze({kind:'heightfield',id:'sierra4-4',streamed:true,landmark:Object.freeze({x:S.x,z:S.z,radius:3000,base:62,top:130,snow:225,view:16000}),grid:SIERRA4_GRID,chunkSize:SIZE,chunk:sierra4Chunk,heightAt:sierra4HeightAt,guideAt:sierra4GuideAt,steepAt:sierra4SteepAt,aimAt:sierra4AimAt});
const point=(x,y,z)=>({x,y,z}),passes=marks.filter(m=>m.point.gate),plain=new Set(['A','B','C','D','E','F']);
let extra=0;
const gates=passes.map((m,index)=>{const last=index===passes.length-1,normal=point(-m.hx,0,-m.hz),l=Math.hypot(m.hx,m.hz);normal.x/=l;normal.z/=l;
 const name=m.point.name??`${++extra}`,floor=profileAt(m.s).floor;
 return {id:`sierra4-${last?'exit':name==='S'?'summit':name==='foot'?'foot':plain.has(name)?name:'pass-'+name}`,index,number:index+1,pointName:last?'G':name==='S'?'山頂':name==='foot'?'ふもと':plain.has(name)?name:String(index+1),kind:last?'exit':'gate',
  center:point(m.x,floor+(last?95:name==='foot'?FOOT_HEIGHT:FLIGHT_HEIGHT),m.z),radius:last?85:name==='S'?60:name==='foot'?45:50,normal,right:point(normal.z,0,-normal.x),up:point(0,1,0)};});
const head=line[0],goalGate=gates.at(-1).center;
export const SIERRA4_FLIGHT_PROFILE=freeze({id:'sierra4-canyon-v1',startSpeed:300,maxSpeed:510,maxAltitude:3000,
 // Full dry thrust settles near Mach 1; afterburner is for the straights, up to Mach 1.5.
 dryThrust:11.5,afterburnerThrust:30,presentationReferenceSpeed:510,validationSpeeds:[300,340],
 fuel:{capacity:100,startFuel:60,drainPerSecond:3,gateReward:12,lowAltitude:{maxClearance:90,minSpeed:250,perSecond:.75}},
 // Small tilts stay as gentle as elsewhere; only a firm pull reaches the mountain climb.
 referencePitchDegrees:40/.35,pitchCurve:.13,
 assist:{turnG:6,pullG:2,heightLimitDegrees:6,heightDiveDegrees:14,heightSeconds:1.6,pitchMix:.45,lineG:2,lineSeconds:2},
 settings:{maxG:9,fuelMode:'gauge',pitchGain:.35,radarRange:5000}});
export const SIERRA4_COURSE=freeze({id:SIERRA4_COURSE_ID,profile:'supersonic',category:'geographic-estimate',name:'シエラ縦断（1/4・試作）',choiceLabel:'シエラ縦断（1/4）',choiceDetail:'狭い谷と山越え',targetCount:gates.length-1,
 start:point(head.x,FLIGHT_HEIGHT,head.z),startHeading:Math.atan2(head.hx,-head.hz),gates,lights:gates.slice(0,-1).map(g=>({...g.center})),exit:{...goalGate},pointNames:gates.map(g=>g.pointName),
 sourcePoints:source.map(p=>({...p})),coordinateTransform:{id:'sierra4-equirectangular-v1',horizontalDivisor:DIVISOR,verticalDivisor:DIVISOR,heightDatum:DATUM,gateHeightOffset:FLIGHT_HEIGHT,center:centre},
 /** The bending line for maps; gate entries carry their order. */
 previewLine:[...line.filter((p,i)=>i%8===0&&p.s<goal.s-200).map(p=>({x:p.x,y:profileAt(p.s).floor+FLIGHT_HEIGHT,z:p.z,s:p.s})),...passes.map((m,i)=>({...gates[i].center,s:m.s,gate:i}))].sort((a,b)=>a.s-b.s),
 /** Where a lost pilot may be put back: the line itself, and for the mountain the straight after the last bend. */
 rejoin:{line:line.filter(p=>p.s<=goal.s).map(p=>({x:p.x,y:profileAt(p.s).floor+FLIGHT_HEIGHT,z:p.z,hx:p.hx,hz:p.hz,s:p.s})),gates:passes.map(m=>m.s),finalFrom:gates.length-3,finalStart:summit.s-(LOOP-arc(corners.length-1).tangent)+50,
  // Behind the summit the way on starts over the top, already at its height, for another dive at the target.
  goalStart:summit.s-500,goalHeight:gates.at(-2).center.y+110},
 routeLength:goal.s,routeMarks:line.filter((_,i)=>i%14===7&&line[i].s<summit.s-800).map(p=>{const w=profileAt(p.s).width[0];return {x:p.x,z:p.z,right:{x:-p.hz,z:p.hx},offset:w+45};}),
 flightProfile:SIERRA4_FLIGHT_PROFILE,surface:SIERRA4_SURFACE,
 arena:{id:'sierra4',halfExtent:24000,width:48000,depth:48000,seaLevel:0,maxAltitude:3000,minHeight:0,maxHeight:3000,bounds:{minX:-24000,maxX:24000,minZ:-24000,maxZ:24000},landmarks:[]},
 abStraights:[{id:'sierra4-start',from:point(head.x,FLIGHT_HEIGHT,head.z),to:{...gates[0].center},width:160,heightTolerance:80}]});
export {SIERRA4_COURSE_ID};
export const SIERRA4_BENDS=freeze(corners.map((c,i)=>{const {turn,tangent}=arc(i);return {name:wanted[i].name??'',degrees:turn*180/Math.PI,radius:c.radius,tangent,room:unit(corners[i-1]??begin,c).l};}));
