/**
 * Builds a valley course from a list of straights and bends. The same kind of land, help and way back as the
 * Sierra 1/4 route, but drawn freely. All numbers are metres, degrees (positive is right) and seconds.
 */
const freeze=value=>{if(value&&typeof value==='object'&&!ArrayBuffer.isView(value)&&!(value instanceof Map)){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const STEP=50,BUCKET=1000,REACH=3000,GRID=Object.freeze({cell:62.5,cells:32}),SIZE=GRID.cell*GRID.cells,RAD=Math.PI/180;
const clamp01=t=>Math.max(0,Math.min(1,t)),smooth=t=>{const x=clamp01(t);return x*x*(3-2*x);},between=(a,b,t)=>a+(b-a)*t;
const lattice=(x,z,salt)=>{let n=Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(salt,2246822519);n=Math.imul(n^n>>>13,1274126177);return ((n^n>>>16)>>>0)/4294967296;};
function noise(x,z,scale,salt){const u=x/scale,v=z/scale,i=Math.floor(u),j=Math.floor(v),a=smooth(u-i),b=smooth(v-j),p=(di,dj)=>lattice(i+di,j+dj,salt);return (p(0,0)*(1-a)+p(1,0)*a)*(1-b)+(p(0,1)*(1-a)+p(1,1)*a)*b;}

/**
 * steps: {run} or {turn,radius}; each may carry gates (shares of its own length) and hills [{at,height,half}].
 * pass: {height,climb,drop} puts a small mountain on the last step: a low target at its foot, one on top, the exit behind it.
 */
export function buildCanyonCourse({id,version=1,salt=0,name,choiceLabel,choiceDetail,stage,steps,flightHeight,gateRadius,width,wall=170,pass=null,pathName,flightProfile,texts}){
  const line=[],passes=[],hills=[];let x=0,z=0,h=0,total=0,left=0;
  for(const step of steps){
    const turn=(step.turn??0)*RAD,length=step.run??Math.abs(turn)*step.radius,curve=turn/length,x0=x,z0=z,h0=h;
    const pose=d=>{if(!turn)return {x:x0+Math.sin(h0)*d,z:z0-Math.cos(h0)*d,h:h0};const to=h0+curve*d;return {x:x0+(Math.cos(h0)-Math.cos(to))/curve,z:z0-(Math.sin(to)-Math.sin(h0))/curve,h:to};};
    let d=left;for(;d<length;d+=STEP){const p=pose(d);line.push({x:p.x,z:p.z,hx:Math.sin(p.h),hz:-Math.cos(p.h),s:total+d});}left=d-length;
    for(const share of step.gates??[])passes.push({...pose(length*share),s:total+length*share});
    for(const hill of step.hills??[])hills.push({...hill,s:total+length*hill.at});
    const end=pose(length);x=end.x;z=end.z;h=end.h;total+=length;
  }
  // On the last straight everything after this point is given by distance alone.
  const ahead=(from,d)=>({x:from.x+Math.sin(from.h)*d,z:from.z-Math.cos(from.h)*d,h:from.h,s:from.s+d});
  let top=null;if(pass){const exit=passes.at(-1);top=ahead(exit,-pass.drop);passes.splice(-1,0,{...ahead(top,-(pass.climb+50)),name:'ふもと'},{...top,name:'山頂'});}
  // Centre the whole line in a square airspace with room to get lost.
  const xs=line.map(p=>p.x),zs=line.map(p=>p.z),ox=-(Math.min(...xs)+Math.max(...xs))/2,oz=-(Math.min(...zs)+Math.max(...zs))/2;
  for(const p of [...line,...passes,...(top?[top]:[])]){p.x+=ox;p.z+=oz;}
  const halfExtent=Math.ceil((Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs))/2+5000)/1000)*1000;
  const goal=passes.at(-1);
  const floorAt=s=>{
    let floor=20;for(const hill of hills)floor+=hill.height*(1-smooth(Math.abs(s-hill.s)/hill.half));
    if(!top)return {floor,peak:0};
    if(s>=top.s){const t=smooth((s-top.s)/pass.drop);return {floor:between(pass.height,20,t),peak:1-t};}
    const run=clamp01((s-(top.s-pass.climb))/pass.climb);return {floor:between(floor,pass.height,run**1.8),peak:smooth(run)};
  };
  const track=line.map((p,index)=>({...p,...floorAt(p.s),index})),buckets=new Map();
  track.forEach((p,i)=>{if(i%2)return;const k=Math.floor(p.x/BUCKET)*4096+Math.floor(p.z/BUCKET);(buckets.get(k)??buckets.set(k,[]).get(k)).push(p);});
  function blend(px,pz){
    let nearest=Infinity,weights=0,floor=0,peak=0;const bx=Math.floor(px/BUCKET),bz=Math.floor(pz/BUCKET),span=Math.ceil(REACH/BUCKET);
    for(let i=-span;i<=span;i++)for(let j=-span;j<=span;j++){const list=buckets.get((bx+i)*4096+bz+j);if(list)for(const p of list){const dx=px-p.x,dz=pz-p.z,d2=dx*dx+dz*dz;if(d2<nearest)nearest=d2;const n=d2+14400,w=1/(n*n);weights+=w;floor+=w*p.floor;peak+=w*p.peak;}}
    return weights?{distance:Math.sqrt(nearest),floor:floor/weights,peak:peak/weights}:null;
  }
  function plainAround(px,pz){
    const d=top?Math.hypot(px-top.x,pz-top.z):Infinity,share=1-smooth((d-2600)/2000);
    return share?{share,height:30+noise(px,pz,1100,4+salt)*35+pass.height*.4*Math.exp(-((d/1200)**2))*(.45+noise(px,pz,430,5+salt)*1.1)}:{share:0,height:0};
  }
  function rawHeight(px,pz){
    const b=blend(px,pz),plain=plainAround(px,pz),far=between(wall*.75+noise(px,pz,2600,1+salt)*wall*1.3+noise(px,pz,800,2+salt)*wall*.4,plain.height,plain.share);if(!b||b.distance>REACH)return far;
    const across=(b.distance-width[0]*(1-.8*b.peak))/(width[1]*(1+.2*b.peak)),side=clamp01(across),rise=between(smooth(across),1-(1-side)**1.7,b.peak),crag=b.peak*4*rise*(1-rise)*((noise(px,pz,300,6+salt)-.5)*70+(noise(px,pz,140,7+salt)-.5)*30);
    const ridge=between(wall+noise(px,pz,1500,1+salt)*wall*.5+noise(px,pz,520,2+salt)*wall*.3,pass?-pass.height*.5:0,b.peak);
    const land=b.floor+(noise(px,pz,520,3+salt)*2-1)*5*(1-rise)+crag+rise*between(ridge,plain.height-b.floor,plain.share);
    return Math.max(0,between(land,far,smooth((b.distance-REACH*.55)/(REACH*.4))));
  }
  const cache=new Map();
  /** Corner heights of one 2 km square, made on demand and shared by drawing and contact. */
  function chunk(i,j){
    const key=i*65536+j;let values=cache.get(key);if(values)return values;const n=GRID.cells+1;values=new Float32Array(n*n);
    for(let b=0;b<n;b++)for(let a=0;a<n;a++)values[b*n+a]=Math.round(rawHeight(i*SIZE+a*GRID.cell,j*SIZE+b*GRID.cell)*4)/4;
    if(cache.size>=220)cache.delete(cache.keys().next().value);cache.set(key,values);return values;
  }
  function heightAt(px,pz){
    if(!Number.isFinite(px)||!Number.isFinite(pz))throw new TypeError('Finite surface coordinates required');
    const {cell,cells}=GRID,i=Math.floor(px/SIZE),j=Math.floor(pz/SIZE),u=(px-i*SIZE)/cell,v=(pz-j*SIZE)/cell,a0=Math.min(cells-1,Math.floor(u)),b0=Math.min(cells-1,Math.floor(v)),a=u-a0,b=v-b0,n=cells+1,c=chunk(i,j),k=b0*n+a0;
    return a+b<=1?c[k]+a*(c[k+1]-c[k])+b*(c[k+n]-c[k]):c[k+n+1]+(1-a)*(c[k+n]-c[k+n+1])+(1-b)*(c[k+1]-c[k+n+1]);
  }
  const guideAt=(px,pz)=>{const b=blend(px,pz);return b&&b.distance<1500?b.floor+flightHeight:null;};
  // Ordinary gentle climbs in the valley; the firm pull only from just before the mountain until shortly behind it.
  const foot=pass?pass.climb+50:0,steepAt=pass?(px,pz)=>{const rx=px-top.x,rz=pz-top.z,fx=Math.sin(top.h),fz=-Math.cos(top.h),before=-(rx*fx+rz*fz),side=Math.abs(rx*fz-rz*fx);return side>1500?0:smooth((foot+250-before)/250)*(1-smooth((-before-500)/500));}:()=>0;
  const aimAt=(px,pz,distance)=>{let best=810000,index=-1;const bx=Math.floor(px/BUCKET),bz=Math.floor(pz/BUCKET);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const list=buckets.get((bx+i)*4096+bz+j);if(list)for(const p of list){const d=(p.x-px)**2+(p.z-pz)**2;if(d<best){best=d;index=p.index;}}}
    return index<0?null:track[Math.min(track.length-1,index+Math.round(distance/STEP))];};
  const gates=passes.map((p,index)=>{const last=index===passes.length-1,normal={x:-Math.sin(p.h),y:0,z:Math.cos(p.h)},low=p.name==='ふもと';
    return {id:`${id}-${last?'exit':`gate-${index+1}`}`,index,number:index+1,pointName:p.name??String(index+1),kind:last?'exit':'gate',
      center:{x:p.x,y:floorAt(p.s).floor+(low?Math.min(55,flightHeight):flightHeight),z:p.z},radius:low?Math.min(45,gateRadius):gateRadius,normal,right:{x:normal.z,y:0,z:-normal.x},up:{x:0,y:1,z:0}};});
  const head=track[0],on=p=>({x:p.x,y:floorAt(p.s).floor+flightHeight,z:p.z}),lastBend=steps.slice(0,-1).reduce((sum,step)=>sum+(step.run??Math.abs(step.turn*RAD)*step.radius),0);
  return freeze({id,profile:'supersonic',category:'canyon-stage',stage,name,choiceLabel,choiceDetail,pathName,texts,targetCount:gates.length-1,
    start:on(head),startHeading:Math.atan2(head.hx,-head.hz),gates,lights:gates.slice(0,-1).map(g=>({...g.center})),exit:{...gates.at(-1).center},pointNames:gates.map(g=>g.pointName),
    previewLine:[...track.filter((p,i)=>i%8===0&&p.s<goal.s-200).map(p=>({...on(p),s:p.s})),...gates.map((g,i)=>({...g.center,s:passes[i].s,gate:i}))].sort((a,b)=>a.s-b.s),
    rejoin:{line:track.filter(p=>p.s<=goal.s).map(p=>({...on(p),hx:p.hx,hz:p.hz,s:p.s})),gates:passes.map(p=>p.s),
      ...(pass?{finalFrom:gates.length-3,finalStart:lastBend+50,goalStart:top.s-500,goalHeight:pass.height+flightHeight+pass.height*.4}:{finalFrom:gates.length})},
    routeLength:goal.s,routeMarks:track.filter((p,i)=>i%14===7&&p.s<(top?top.s-pass.climb:goal.s)).map(p=>({x:p.x,z:p.z,right:{x:-p.hz,z:p.hx},offset:width[0]+45})),
    flightProfile,
    surface:{kind:'heightfield',id:`${id}-${version}`,streamed:true,...(pass?{landmark:{x:top.x,z:top.z,radius:2400,base:45,top:95,snow:pass.height*.68,view:14000}}:{}),grid:GRID,chunkSize:SIZE,chunk,heightAt,guideAt,steepAt,aimAt},
    arena:{id,halfExtent,width:halfExtent*2,depth:halfExtent*2,seaLevel:0,maxAltitude:3000,minHeight:0,maxHeight:3000,bounds:{minX:-halfExtent,maxX:halfExtent,minZ:-halfExtent,maxZ:halfExtent},landmarks:[]},
    abStraights:[{id:`${id}-start`,from:on(head),to:{...gates[0].center},width:160,heightTolerance:80}]});
}
