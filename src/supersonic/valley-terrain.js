import * as THREE from 'three';
const CHUNK=44;
const rock=[[0,[.78,.86,.62]],[70,[.92,.9,.72]],[170,[.86,.76,.66]],[290,[.8,.78,.78]],[420,[1.12,1.14,1.18]]];
function shade(height,slope,out){
  let k=1;while(k<rock.length-1&&height>rock[k][0])k++;const [a,from]=rock[k-1],[b,to]=rock[k],t=Math.max(0,Math.min(1,(height-a)/(b-a))),steep=1-Math.min(.42,slope*.7);
  for(let i=0;i<3;i++)out[i]=(from[i]+(to[i]-from[i])*t)*steep;return out;
}
/** Draws exactly the triangles used for contact. Vertices are world metres; the group carries -origin. */
export function createValleyTerrain({surface,texture,period}){
  const {cell,cells,half}=surface.grid,n=cells+1,heights=surface.heights(),group=new THREE.Group();group.name='sierra-valley-terrain';
  const map=texture.clone();map.name='sierra-valley-pattern';map.offset.set(0,0);map.needsUpdate=true;
  const material=new THREE.MeshLambertMaterial({map,vertexColors:true,fog:true}),geometries=[],color=[0,0,0];
  const h=(i,j)=>heights[Math.max(0,Math.min(cells,j))*n+Math.max(0,Math.min(cells,i))];
  let triangles=0;
  for(let cj=0;cj<cells;cj+=CHUNK)for(let ci=0;ci<cells;ci+=CHUNK){
    const w=Math.min(CHUNK,cells-ci),d=Math.min(CHUNK,cells-cj),count=(w+1)*(d+1),position=new Float32Array(count*3),normal=new Float32Array(count*3),uv=new Float32Array(count*2),colors=new Float32Array(count*3),index=[];
    for(let j=0,k=0;j<=d;j++)for(let i=0;i<=w;i++,k++){
      const gi=ci+i,gj=cj+j,x=gi*cell-half,z=gj*cell-half,y=h(gi,gj),sx=(h(gi+1,gj)-h(gi-1,gj))/(2*cell),sz=(h(gi,gj+1)-h(gi,gj-1))/(2*cell),l=Math.hypot(sx,1,sz);
      position.set([x,y,z],k*3);normal.set([-sx/l,1/l,-sz/l],k*3);uv.set([x/period,z/period],k*2);colors.set(shade(y,Math.hypot(sx,sz),color),k*3);
      if(i<w&&j<d){const a=k,b=k+1,c=k+w+1,e=c+1;index.push(a,c,b,b,c,e);}
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(position,3));geometry.setAttribute('normal',new THREE.BufferAttribute(normal,3));geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));geometry.setIndex(index);geometry.computeBoundingSphere();
    const mesh=new THREE.Mesh(geometry,material);mesh.name='sierra-valley-chunk';group.add(mesh);geometries.push(geometry);triangles+=index.length/3;
  }
  return {group,textureChanged(){map.needsUpdate=true;},snapshot:()=>({id:surface.id,triangles,chunks:geometries.length}),
    dispose(){for(const g of geometries)g.dispose();material.dispose();map.dispose();group.clear();}};
}
