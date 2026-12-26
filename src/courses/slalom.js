const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const DEG=Math.PI/180,HEIGHT=1500;
/** Straight run-up, constant-radius bends (degrees, positive is right), then an AB straight due north.
 * At M2 an assisted full turn needs about 5.3km radius. The next gate must lie outside that circle,
 * so the bends are drawn at more than twice the aircraft's radius. */
export function buildSlalomCourse({id,name,choiceLabel,bends,radius=13000,runUp=4000,finalRun=7000,halfExtent=28000,gateRadius=100,extra={}}){
  const line=[];let x=0,z=0,heading=0;
  const straight=d=>{x+=Math.sin(heading)*d;z-=Math.cos(heading)*d;line.push({x,z,heading});};
  const arc=(degrees)=>{const s=Math.sign(degrees),to=heading+degrees*DEG;
    x+=s*radius*(Math.cos(heading)-Math.cos(to));z-=s*radius*(Math.sin(to)-Math.sin(heading));heading=to;line.push({x,z,heading});};
  straight(runUp);for(const degrees of bends)arc(degrees);heading=0;straight(finalRun);
  // Centre the whole line in the square airspace.
  const xs=[0,...line.map(p=>p.x)],offsetX=-(Math.min(...xs)+Math.max(...xs))/2,offsetZ=-z/2;
  const place=p=>({x:Math.round(p.x+offsetX),y:HEIGHT,z:Math.round(p.z+offsetZ)});
  const gates=line.map((p,index)=>{const last=index===line.length-1,sin=Math.sin(p.heading),cos=Math.cos(p.heading);
    return {id:last?`${id}-exit`:`${id}-gate-${index+1}`,index,number:index+1,kind:last?'exit':'gate',center:place(p),radius:gateRadius,
      normal:{x:-sin,y:0,z:cos},right:{x:cos,y:0,z:sin},up:{x:0,y:1,z:0}};});
  const start=place({x:0,z:0}),exit=gates.at(-1).center,last=gates.at(-2).center;
  return freeze({id,profile:'supersonic',name,choiceLabel,targetCount:gates.length-1,
    start,startHeading:0,gates,lights:gates.slice(0,-1).map(g=>g.center),exit,
    arena:{id,halfExtent,width:halfExtent*2,depth:halfExtent*2,seaLevel:0,maxAltitude:6000,minHeight:0,maxHeight:6000,
      bounds:{minX:-halfExtent,maxX:halfExtent,minZ:-halfExtent,maxZ:halfExtent},
      landmarks:[['west','W ISLAND',-9000,-11000,900],['east','E ISLAND',8000,-3000,1200],['southwest','SW ISLAND',-8000,6000,700],['southeast','SE ISLAND',9000,15000,900]]
        .map(([name,label,lx,lz,height])=>({id:'island-'+name,label,kind:'island',position:{x:lx,y:height/2,z:lz},height}))},
    abStraights:[{id:`${id}-final`,from:{x:last.x,y:HEIGHT,z:last.z-500},to:{x:exit.x,y:HEIGHT,z:exit.z+500},width:400,heightTolerance:160}],...extra});
}
