import * as THREE from 'three';
const VIEW=8000;
const rock=[[0,[.8,.84,.62]],[60,[.93,.89,.72]],[150,[.87,.76,.65]],[260,[.8,.77,.76]],[380,[1.14,1.16,1.2]]];
function shade(height,slope,out){
  let k=1;while(k<rock.length-1&&height>rock[k][0])k++;const [a,from]=rock[k-1],[b,to]=rock[k],t=Math.max(0,Math.min(1,(height-a)/(b-a))),steep=1-Math.min(.45,slope*.6);
  for(let i=0;i<3;i++)out[i]=(from[i]+(to[i]-from[i])*t)*steep;return out;
}
/**
 * Land for long courses: only the squares around the aircraft exist. Each is drawn from the same corner
 * heights and triangles as contact, and is placed as square corner minus render origin.
 */
export function createStreamTerrain({surface,texture,period,view=VIEW}){
  const {cell,cells}=surface.grid,size=surface.chunkSize,n=cells+1,group=new THREE.Group();group.name='sierra-stream-terrain';
  const map=texture.clone();map.name='sierra-stream-pattern';map.offset.set(0,0);map.needsUpdate=true;
  const material=new THREE.MeshLambertMaterial({map,vertexColors:true,fog:true}),live=new Map(),index=[],color=[0,0,0];
  for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){const a=j*n+i;index.push(a,a+n,a+1,a+1,a+n,a+n+1);}
  const shared=new THREE.BufferAttribute(new Uint16Array(index),1),wrap=v=>((v%period)+period)%period;
  let origin=null,built=0,removed=0,disposed=false;
  function make(i,j){
    const h=surface.chunk(i,j),around=(a,b)=>a>=0&&b>=0&&a<n&&b<n?h[b*n+a]:surface.heightAt(i*size+a*cell,j*size+b*cell);
    const position=new Float32Array(n*n*3),normal=new Float32Array(n*n*3),uv=new Float32Array(n*n*2),colors=new Float32Array(n*n*3),ux=wrap(i*size)/period,uz=wrap(j*size)/period;
    for(let b=0,k=0;b<n;b++)for(let a=0;a<n;a++,k++){
      const sx=(around(a+1,b)-around(a-1,b))/(2*cell),sz=(around(a,b+1)-around(a,b-1))/(2*cell),l=Math.hypot(sx,1,sz);
      position.set([a*cell,h[k],b*cell],k*3);normal.set([-sx/l,1/l,-sz/l],k*3);uv.set([ux+a*cell/period,uz+b*cell/period],k*2);colors.set(shade(h[k],Math.hypot(sx,sz),color),k*3);
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(position,3));geometry.setAttribute('normal',new THREE.BufferAttribute(normal,3));geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));geometry.setIndex(shared);geometry.computeBoundingSphere();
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
    for(const [key,part] of [...live])if(away(part.i,part.j)>view+size)drop(key,part);
    missing.sort((a,b)=>a.d-b.d);
    // One far square per frame while flying; everything close is always complete, as after a restart.
    let budget=1;for(const m of missing){if(m.d>view*.7&&budget--<=0)break;const part=make(m.i,m.j);live.set(m.key,part);place(part);}
  }
  return {group,sync,textureChanged(){map.needsUpdate=true;},snapshot:()=>({id:surface.id,streamed:true,squares:live.size,triangles:live.size*cells*cells*2,built,removed}),
    dispose(){if(disposed)return;disposed=true;for(const [key,part] of [...live])drop(key,part);material.dispose();map.dispose();group.clear();}};
}
