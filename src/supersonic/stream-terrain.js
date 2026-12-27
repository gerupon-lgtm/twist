import * as THREE from 'three';
const VIEW=8000;
const rock=[[0,[.8,.84,.62]],[60,[.93,.89,.72]],[150,[.87,.76,.65]],[260,[.8,.77,.76]],[380,[1.14,1.16,1.2]]];
function shade(height,slope,out){
  let k=1;while(k<rock.length-1&&height>rock[k][0])k++;const [a,from]=rock[k-1],[b,to]=rock[k],t=Math.max(0,Math.min(1,(height-a)/(b-a))),steep=1-Math.min(.45,slope*.6);
  for(let i=0;i<3;i++)out[i]=(from[i]+(to[i]-from[i])*t)*steep;return out;
}
/** Grey rock for the landmark; the pattern under it is orange, so blue is lifted most. */
function bareRock(height,slope,share,out){
  const light=(.42+.62*Math.max(0,Math.min(1,(height-110)/210)))*(1-Math.min(.55,slope*.75));
  [.95,1.45,2.5].forEach((v,i)=>{out[i]+=(v*light-out[i])*share;});
}
/**
 * Land for long courses: only the squares around the aircraft exist. Each is drawn from the same corner
 * heights and triangles as contact, and is placed as square corner minus render origin.
 */
export function createStreamTerrain({surface,texture,period,view=VIEW}){
  const {cell,cells}=surface.grid,size=surface.chunkSize,n=cells+1,group=new THREE.Group();group.name='sierra-stream-terrain';
  const map=texture.clone();map.name='sierra-stream-pattern';map.offset.set(0,0);map.needsUpdate=true;
  const material=new THREE.MeshLambertMaterial({map,vertexColors:true,fog:true}),peak=surface.landmark??null,live=new Map(),index=[],color=[0,0,0];
  for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){const a=j*n+i;index.push(a,a+n,a+1,a+1,a+n,a+n+1);}
  const shared=new THREE.BufferAttribute(new Uint16Array(index),1),wrap=v=>((v%period)+period)%period;
  // The landmark mountain never dissolves into the sky: from afar it stays a hazy silhouette above the mist at its foot.
  if(peak){
    material.onBeforeCompile=shader=>{
      shader.vertexShader='attribute float landmark;varying float vLandmark;\n'+shader.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\nvLandmark=landmark;');
      shader.fragmentShader='varying float vLandmark;\n'+shader.fragmentShader.replace('#include <fog_fragment>',`
        float haze=smoothstep(fogNear,fogFar,vFogDepth),keep=vLandmark*(1.-smoothstep(${(peak.view*.75).toFixed(1)},${peak.view.toFixed(1)},vFogDepth));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,fogColor*vec3(.5,.56,.68),keep),haze*(1.-.3*keep));`);
    };
    material.customProgramCacheKey=()=>'sierra-landmark-1';
  }
  const pinned=[];if(peak)for(let j=Math.floor((peak.z-peak.radius)/size);j<=Math.floor((peak.z+peak.radius)/size);j++)for(let i=Math.floor((peak.x-peak.radius)/size);i<=Math.floor((peak.x+peak.radius)/size);i++)pinned.push([i,j]);
  const keepAt=(x,z,h)=>{const e=(v,a,b)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};return e(h,peak.base,peak.top)*(1-e(Math.hypot(x-peak.x,z-peak.z),peak.radius*.7,peak.radius));};
  let origin=null,built=0,removed=0,disposed=false;
  function make(i,j){
    const h=surface.chunk(i,j),around=(a,b)=>a>=0&&b>=0&&a<n&&b<n?h[b*n+a]:surface.heightAt(i*size+a*cell,j*size+b*cell);
    const position=new Float32Array(n*n*3),normal=new Float32Array(n*n*3),uv=new Float32Array(n*n*2),landmark=peak?new Float32Array(n*n):null,colors=new Float32Array(n*n*3),ux=wrap(i*size)/period,uz=wrap(j*size)/period;
    for(let b=0,k=0;b<n;b++)for(let a=0;a<n;a++,k++){
      const sx=(around(a+1,b)-around(a-1,b))/(2*cell),sz=(around(a,b+1)-around(a,b-1))/(2*cell),l=Math.hypot(sx,1,sz);
      position.set([a*cell,h[k],b*cell],k*3);if(peak)landmark[k]=keepAt(i*size+a*cell,j*size+b*cell,h[k]);normal.set([-sx/l,1/l,-sz/l],k*3);uv.set([ux+a*cell/period,uz+b*cell/period],k*2);shade(h[k],Math.hypot(sx,sz),color);if(peak)bareRock(h[k],Math.hypot(sx,sz),landmark[k],color);colors.set(color,k*3);
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(position,3));geometry.setAttribute('normal',new THREE.BufferAttribute(normal,3));geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));if(peak)geometry.setAttribute('landmark',new THREE.BufferAttribute(landmark,1));geometry.setIndex(shared);geometry.computeBoundingSphere();
    const mesh=new THREE.Mesh(geometry,material);mesh.name='sierra-stream-square';mesh.userData.collisions=false;group.add(mesh);built++;return {i,j,mesh};
  }
  const place=part=>part.mesh.position.set(part.i*size-origin.x,-origin.y,part.j*size-origin.z);
  const drop=(key,part)=>{part.mesh.geometry.index=null;part.mesh.geometry.dispose();part.mesh.removeFromParent();live.delete(key);removed++;};
  function sync(nextOrigin,position){
    if(disposed)return;const moved=!origin||origin.x!==nextOrigin.x||origin.y!==nextOrigin.y||origin.z!==nextOrigin.z;
    if(moved){origin={x:nextOrigin.x,y:nextOrigin.y,z:nextOrigin.z};for(const part of live.values())place(part);}
    const at=position??origin,range=Math.ceil(view/size),ci=Math.floor(at.x/size),cj=Math.floor(at.z/size),missing=[];
    const away=(i,j)=>Math.hypot(Math.max(i*size-at.x,0,at.x-(i+1)*size),Math.max(j*size-at.z,0,at.z-(j+1)*size));
    for(let j=cj-range;j<=cj+range;j++)for(let i=ci-range;i<=ci+range;i++){const d=away(i,j),key=`${i},${j}`;if(d<=view&&!live.has(key))missing.push({i,j,d,key});}
    const near=peak&&Math.hypot(peak.x-at.x,peak.z-at.z)<peak.view+peak.radius,held=new Set(near?pinned.map(([i,j])=>`${i},${j}`):[]);
    if(near)for(const [i,j] of pinned){const key=`${i},${j}`,d=away(i,j);if(d>view&&!live.has(key))missing.push({i,j,d,key});}
    for(const [key,part] of [...live])if(away(part.i,part.j)>view+size&&!held.has(key))drop(key,part);
    missing.sort((a,b)=>a.d-b.d);
    // One far square per frame while flying; everything close is always complete, as after a restart.
    let budget=1;for(const m of missing){if(m.d>view*.7&&budget--<=0)break;const part=make(m.i,m.j);live.set(m.key,part);place(part);}
  }
  return {group,sync,textureChanged(){map.needsUpdate=true;},snapshot:()=>({id:surface.id,streamed:true,squares:live.size,triangles:live.size*cells*cells*2,built,removed}),
    dispose(){if(disposed)return;disposed=true;for(const [key,part] of [...live])drop(key,part);material.dispose();map.dispose();group.clear();}};
}
