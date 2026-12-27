import {getCourseArena} from './arena.js';
import {sierraPointMetadata} from './courses/sierra50.js';

export const BRIEFING_DRAW_SECONDS=3.6;
const finitePoint=point=>point&&[point.x,point.y,point.z].every(Number.isFinite);
const point=value=>Object.freeze({x:value.x,y:value.y,z:value.z});
const wrap=value=>Math.atan2(Math.sin(value),Math.cos(value));
const escape=value=>String(value).replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[character]));
const number=value=>Number(value.toFixed(3));

export function briefingProgress(seconds){
  if(!Number.isFinite(seconds)||seconds<=0)return 0;
  return seconds>=BRIEFING_DRAW_SECONDS-1e-9?1:seconds/BRIEFING_DRAW_SECONDS;
}

/** All positions remain real world metres; camera/view settings play no part. */
export function createBriefingModel(course,{state=null,arena=getCourseArena(course)}={}){
  arena=getCourseArena({arena});
  if(!course||!Array.isArray(course.lights)||![course.start,...course.lights,course.exit].every(finitePoint))
    throw new TypeError('Briefing needs a course with finite start, target and exit points');
  const heading=Number.isFinite(course.startHeading)?course.startHeading:0;
  const collected=Number.isInteger(state?.collected)?Math.max(0,Math.min(course.lights.length,state.collected)):0;
  const targets=course.lights.map((position,index)=>Object.freeze({id:`tgt-${index+1}`,kind:'target',number:index+1,
    ...(sierraPointMetadata(course,index)??{}),label:sierraPointMetadata(course,index)?.label??`TGT ${index+1}`,height:position.y,completed:index<collected,position:point(position)}));
  const start=Object.freeze({id:'start',kind:'start',label:'START',height:course.start.y,position:point(course.start)});
  const exit=Object.freeze({id:'exit',kind:'exit',...(sierraPointMetadata(course,course.lights.length)??{}),label:sierraPointMetadata(course,course.lights.length)?.label??'EXIT',height:course.exit.y,completed:state?.complete===true,position:point(course.exit)});
  const route=Object.freeze([start,...targets,exit]);
  const abStraights=Object.freeze((course.abStraights??[]).map((lane,index)=>{
    if(!finitePoint(lane.from)||!finitePoint(lane.to)||!Number.isFinite(lane.width)||lane.width<=0)
      throw new TypeError('Briefing AB lane needs finite endpoints and positive width');
    const dx=lane.to.x-lane.from.x,dz=lane.to.z-lane.from.z,length=Math.hypot(dx,dz);
    if(!length)throw new TypeError('Briefing AB lane needs distinct endpoints');
    const x=-dz/length*lane.width/2,z=dx/length*lane.width/2;
    const corners=Object.freeze([
      point({x:lane.from.x+x,y:lane.from.y,z:lane.from.z+z}),point({x:lane.to.x+x,y:lane.to.y,z:lane.to.z+z}),
      point({x:lane.to.x-x,y:lane.to.y,z:lane.to.z-z}),point({x:lane.from.x-x,y:lane.from.y,z:lane.from.z-z}),
    ]);
    return Object.freeze({id:String(lane.id??`ab-${index+1}`),from:point(lane.from),to:point(lane.to),width:lane.width,length,corners});
  }));
  const bounds=arena.bounds;
  const boundary=Object.freeze([[bounds.minX,bounds.minZ],[bounds.maxX,bounds.minZ],[bounds.maxX,bounds.maxZ],[bounds.minX,bounds.maxZ]]
    .map(([x,z])=>point({x,y:0,z})));
  const current=finitePoint(state?.position)?Object.freeze({id:'current',label:'YOU',position:point(state.position),
    heading:Number.isFinite(state.heading)?state.heading:heading,
    rotationDegrees:wrap((Number.isFinite(state.heading)?state.heading:heading)-heading)*180/Math.PI}):null;
  const curve=Array.isArray(course.previewLine)&&course.previewLine.every(finitePoint)?Object.freeze(course.previewLine.map(p=>Object.freeze({position:point(p),...(Number.isInteger(p.gate)?{gate:p.gate}:{})}))):null;
  return Object.freeze({...(curve?{curve}:{}),id:String(course.id??'course'),name:String(course.name??''),heading,arena,start,exit,
    targets:Object.freeze(targets),route,abStraights,boundary,current,
    north:Object.freeze({x:-Math.sin(heading),y:-Math.cos(heading)}),collected});
}

/** One common scale, never the radar's per-point edge clamp. */
export function fitBriefingMap(model,{width,height,padding=36,thumbnail=false,oblique=false}={}){
  if(!model||![width,height,padding].every(Number.isFinite)||width<=padding*2||height<=padding*2||padding<0)
    throw new TypeError('Briefing map needs positive drawable dimensions');
  const cosine=Math.cos(model.heading),sine=Math.sin(model.heading),origin=model.start.position;
  const rotate=(position,ground=false)=>{
    const x=position.x-origin.x,z=position.z-origin.z;
    const right=x*cosine+z*sine,forward=-x*sine+z*cosine;
    return oblique?{x:right+forward*.22,y:forward*.72-(ground?0:position.y)*.65}:{x:right,y:forward};
  };
  const positions=[...model.route.map(item=>item.position),...(model.curve??[]).map(item=>item.position),...model.abStraights.flatMap(lane=>lane.corners),
    ...(thumbnail?[]:[...model.boundary,...model.arena.landmarks.map(item=>item.position),...(model.current?[model.current.position]:[])])];
  const rotated=positions.map(position=>rotate(position));
  if(oblique)rotated.push(...positions.map(position=>rotate(position,true)));
  const minX=Math.min(...rotated.map(item=>item.x)),maxX=Math.max(...rotated.map(item=>item.x));
  const minY=Math.min(...rotated.map(item=>item.y)),maxY=Math.max(...rotated.map(item=>item.y));
  const scale=Math.min((width-padding*2)/Math.max(1,maxX-minX),(height-padding*2)/Math.max(1,maxY-minY));
  const middleX=(minX+maxX)/2,middleY=(minY+maxY)/2;
  const project=position=>{const rotated=rotate(position);return {x:width/2+(rotated.x-middleX)*scale,y:height/2+(rotated.y-middleY)*scale};};
  const projectGround=position=>{const rotated=rotate(position,true);return {x:width/2+(rotated.x-middleX)*scale,y:height/2+(rotated.y-middleY)*scale};};
  const decorate=item=>({...item,...project(item.position)});
  const route=model.route.map(decorate);
  // A course may bend between its targets. Trace points name a route item only where the line reaches it.
  const trace=model.curve?[{...project(model.start.position),id:'start'},...model.curve.map(item=>({...project(item.position),...(item.gate===undefined?{}:{id:route[item.gate+1].id})}))]:route.map(item=>({x:item.x,y:item.y,id:item.id}));
  const path=trace.map((item,index)=>`${index?'L':'M'}${number(item.x)} ${number(item.y)}`).join(' ');
  const maxScaleMetres=(Math.min(100,width*.25))/scale;
  const exponent=10**Math.floor(Math.log10(maxScaleMetres));
  const scaleMetres=[1,2,5,10].map(value=>value*exponent).filter(value=>value<=maxScaleMetres).at(-1)??exponent;
  const north=oblique?Math.atan2(model.north.x+model.north.y*.22,-model.north.y*.72)*180/Math.PI:-model.heading*180/Math.PI;
  return {width,height,padding,oblique,metresToPixels:scale,domain:{minX,maxX,minY,maxY},project,projectGround,route,trace,path,
    boundary:model.boundary.map(project),targets:model.targets.map(decorate),start:decorate(model.start),exit:decorate(model.exit),
    landmarks:model.arena.landmarks.map(decorate),current:model.current?decorate(model.current):null,
    abStraights:model.abStraights.map(lane=>({...lane,from:project(lane.from),to:project(lane.to),corners:lane.corners.map(project)})),
    scale:{metres:scaleMetres,pixels:scaleMetres*scale,label:scaleMetres>=1000?`${number(scaleMetres/1000)}km`:`${number(scaleMetres)}m`},
    north:{...model.north,rotationDegrees:north}};
}

/**
 * When full-size rings would run into each other, draw small marks and put only the real names beside them,
 * each where it covers no mark, no other name and as little of the line as possible.
 */
export function crowdedMarks(map,{radius=18}={}){
  const points=[...map.targets,map.exit],crowded=points.some((a,i)=>points.some((b,j)=>j>i&&Math.hypot(a.x-b.x,a.y-b.y)<radius*(points.length>9?1.7:1.2)));if(!crowded)return null;
  // The foot of the mountain is drawn but not named: its name would cover the summit and the exit beside it.
  const many=map.targets.length>8,named=t=>!many||t.pointName&&t.pointName!==String(t.number)&&t.pointName!=='ふもと',marks=map.targets.map(t=>({id:t.id,x:t.x,y:t.y,radius:named(t)?6:4.4}));
  const exit={x:map.exit.x,y:map.exit.y,half:6.5},boxes=[...marks.map(m=>({x:m.x,y:m.y,w:m.radius*2+2,h:m.radius*2+2})),{x:exit.x,y:exit.y,w:15,h:15},{x:map.start.x,y:map.start.y,w:12,h:14}];
  const hit=(a,b)=>Math.abs(a.x-b.x)*2<a.w+b.w&&Math.abs(a.y-b.y)*2<a.h+b.h,labels=new Map();
  const place=(id,text,at,gap,size)=>{
    const w=[...text].reduce((n,c)=>n+(c.charCodeAt(0)>255?1:.64),0)*size+4,h=size+2;let best=null,lowest=Infinity;
    for(const reach of [0,9,18])for(let k=0;k<16;k++){const a=k*Math.PI/8,x=at.x+Math.cos(a)*(gap+reach+w/2),y=at.y+Math.sin(a)*(gap+reach+h/2),box={x,y,w,h};
      if(x-w/2<1||x+w/2>map.width-1||y-h/2<1||y+h/2>map.height-1)continue;
      const cost=boxes.filter(b=>hit(box,b)).length*100+map.trace.filter(p=>hit(box,{x:p.x,y:p.y,w:2,h:2})).length*4+reach+(k%4?1:0);if(cost<lowest){lowest=cost;best=box;}}
    if(!best)return;boxes.push(best);labels.set(id,{text,x:best.x,y:best.y+size*.36,size});
  };
  place('exit',map.exit.pointName?`EXIT ${map.exit.pointName}`:'EXIT',exit,8,12);
  for(const t of map.targets)if(named(t))place(t.id,String(t.pointName??t.number),t,6,13);
  place('start','START',map.start,7,11);
  return {marks,exit,labels};
}
export function createCoursePreviewSVG(course,{width=160,height=92,featured=false}={}){
  const model=createBriefingModel(course),markerRadius=featured?18:3,routeWidth=featured?2.8:1.7,targetColor=featured?'#df4295':'#d69736';
  const map=fitBriefingMap(model,{width,height,padding:featured?Math.min(35,width/4,height/4):11,thumbnail:true,oblique:featured});
  const crowd=featured?crowdedMarks(map):null;if(crowd)return crowdedPreview(course,model,map,crowd,{width,height});
  const ground=featured?`<path d="${briefingGridPath(model,map)}" class="briefing-ground-grid"/>${map.route.map(item=>{const foot=map.projectGround(item.position);return `<ellipse cx="${number(foot.x)}" cy="${number(foot.y)}" rx="7" ry="2.5" class="briefing-ground-foot"/><path d="M${number(foot.x)} ${number(foot.y)}L${number(item.x)} ${number(item.y)}" class="briefing-height-stem"/>`;}).join('')}`:'';
  const lanes=map.abStraights.map(lane=>`<path d="M${lane.corners.map(p=>`${number(p.x)} ${number(p.y)}`).join('L')}Z" fill="#91c4c2" fill-opacity=".5"/>`).join('');
  const targets=map.targets.map(target=>`<circle cx="${number(target.x)}" cy="${number(target.y)}" r="${markerRadius}" fill="${featured?'#f7fbf9':targetColor}" stroke="${targetColor}" stroke-width="${featured?2.5:0}"/>`).join('');
  // Keep every number above neighbouring rings when a short screen fits a dense course.
  const targetLabels=map.targets.map(target=>featured?`<text x="${number(target.x)}" y="${number(target.y+5.5)}" text-anchor="middle" class="briefing-preview-number">${escape(target.pointName??target.number)}</text>`:target.pointName?`<text x="${number(target.x+markerRadius+2)}" y="${number(target.y+2)}" font-size="7" fill="#25485a">${escape(target.pointName)}</text>`:'').join('');
  const start=featured?`<rect x="${number(map.start.x-3)}" y="${number(map.start.y-3)}" width="6" height="6" rx="1" fill="#117f97"/><text x="${number(map.start.x)}" y="${number(map.start.y+20)}" text-anchor="middle" class="briefing-preview-label">START</text>`:`<rect x="${number(map.start.x-2)}" y="${number(map.start.y-2)}" width="4" height="4" fill="#117f97"/>`;
  const exitSize=featured?16:3;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" class="briefing-preview" data-map-view="${featured?'oblique':'top'}" role="img" aria-label="${escape(course.name??course.id??'Course')} route"><title>${escape(course.name??course.id??'Course')} route</title>${ground}${lanes}<path d="${map.path}" class="briefing-preview-route" fill="none" stroke="#4d7180" stroke-width="${routeWidth}" stroke-linejoin="round"/>${targets}${start}<rect x="${number(map.exit.x-exitSize)}" y="${number(map.exit.y-exitSize)}" width="${exitSize*2}" height="${exitSize*2}" fill="#fff5cc" stroke="#b67e25" stroke-width="1.5"/>${featured?`<text x="${number(map.exit.x)}" y="${number(map.exit.y-24)}" text-anchor="middle" class="briefing-preview-label">${escape(map.exit.pointName?`EXIT · ${map.exit.pointName}`:'EXIT')}</text>`:map.exit.pointName?`<text x="${number(map.exit.x+5)}" y="${number(map.exit.y+2)}" font-size="7" fill="#25485a">${escape(map.exit.pointName)}</text>`:''}${targetLabels}</svg>`;
}

function crowdedPreview(course,model,map,crowd,{width,height}){
  const title=`${escape(course.name??course.id??'Course')} route`,{marks,exit,labels}=crowd;
  const stems=map.route.map(item=>{const foot=map.projectGround(item.position);return `<path d="M${number(foot.x)} ${number(foot.y)}L${number(item.x)} ${number(item.y)}" class="briefing-height-stem"/>`;}).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" class="briefing-preview" data-map-view="oblique" data-crowded="true" role="img" aria-label="${title}"><title>${title}</title><path d="${briefingGridPath(model,map)}" class="briefing-ground-grid"/>${stems}<path d="${map.path}" class="briefing-preview-route" fill="none" stroke="#4d7180" stroke-width="2.6" stroke-linejoin="round"/>`
    +marks.map(m=>`<circle cx="${number(m.x)}" cy="${number(m.y)}" r="${m.radius}" fill="${m.radius>5?'#f7fbf9':'#df4295'}" stroke="#df4295" stroke-width="${m.radius>5?2.2:0}"/>`).join('')
    +`<rect x="${number(map.start.x-3)}" y="${number(map.start.y-3)}" width="6" height="6" rx="1" fill="#117f97"/><rect x="${number(exit.x-exit.half)}" y="${number(exit.y-exit.half)}" width="${exit.half*2}" height="${exit.half*2}" fill="#ffe07a" stroke="#b67e25" stroke-width="1.8"/>`
    +[...labels].map(([id,l])=>`<text x="${number(l.x)}" y="${number(l.y)}" text-anchor="middle" style="font-size:${l.size}px" class="${id==='start'||id==='exit'?'briefing-preview-label':'briefing-preview-number'}">${escape(l.text)}</text>`).join('')+'</svg>';
}

/** A quiet ground grid from the same metre coordinates as the flight route. */
export function briefingGridPath(model,map){
  const points=model.route.map(item=>item.position),minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x)),minZ=Math.min(...points.map(p=>p.z)),maxZ=Math.max(...points.map(p=>p.z));
  const span=Math.max(1,maxX-minX,maxZ-minZ),step=10**Math.floor(Math.log10(span/6));
  const spacing=step*Math.ceil(span/step/8),segments=[];
  const segment=(a,b)=>{const from=map.projectGround(a),to=map.projectGround(b);return `M${number(from.x)} ${number(from.y)}L${number(to.x)} ${number(to.y)}`;};
  for(let x=Math.ceil(minX/spacing)*spacing;x<=maxX;x+=spacing)segments.push(segment({x,z:minZ},{x,z:maxZ}));
  for(let z=Math.ceil(minZ/spacing)*spacing;z<=maxZ;z+=spacing)segments.push(segment({x:minX,z},{x:maxX,z}));
  return segments.join(' ');
}
