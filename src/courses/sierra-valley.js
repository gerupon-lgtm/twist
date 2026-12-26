import {SIERRA10_COURSE,SIERRA_VALLEY_COURSE_ID} from './sierra10.js';
/** Flown lines (x, z, floor height) at 50%, 100% and full AB on the flat course. Wide turns stay inside the valley. */
const LINES=[-3706,8664,0,-3751,8407,0,-3797,8151,0,-3842,7893,0,-3888,7637,0,-3934,7378,3,-3979,7122,7,-4025,6864,11,-4071,6606,15,-4117,6349,19,-4163,6091,23,-4208,5835,27,-4254,5578,30,-4299,5321,34,-4345,5062,36,-4347,4800,36,-4242,4559,36,-4048,4385,36,-3803,4300,35,-3551,4226,35,-3301,4153,35,-3051,4079,35,-2800,4005,35,-2548,3931,35,-2297,3857,35,-2047,3783,35,-1795,3709,35,-1546,3636,34,-1296,3562,34,-1045,3488,34,-794,3415,34,-542,3341,34,-305,3231,34,-127,3038,34,-36,2795,33,44,2545,33,123,2296,33,204,2046,33,284,1798,33,364,1550,32,444,1302,32,524,1053,32,605,804,32,685,554,31,765,304,31,845,54,31,914,-197,32,973,-450,33,1034,-704,34,1095,-957,35,1156,-1211,36,1217,-1465,37,1278,-1719,38,1340,-1973,39,1401,-2227,40,1462,-2482,41,1522,-2737,42,1583,-2992,43,1662,-3241,44,1820,-3448,47,2027,-3609,50,2229,-3776,52,2432,-3942,55,2635,-4108,57,2838,-4274,60,3040,-4440,63,3243,-4606,65,3446,-4772,68,3649,-4938,70,3852,-5104,73,4055,-5270,75,4258,-5436,78,4459,-5604,76,4613,-5815,70,4674,-6070,64,4631,-6329,58,4494,-6550,52,4290,-6714,46,4087,-6876,40,3881,-7037,35,3677,-7200,29,3472,-7362,23,3266,-7525,18,2864,-7843,14,2660,-8005,14,2456,-8166,14,2253,-8328,14,2049,-8489,14,1845,-8650,14,-3706,8664,0,-3751,8407,0,-3797,8149,0,-3843,7893,0,-3888,7635,0,-3934,7378,3,-3980,7121,7,-4026,6862,11,-4071,6604,15,-4117,6346,19,-4163,6090,23,-4208,5833,27,-4254,5576,30,-4300,5319,34,-4345,5062,36,-4369,4802,36,-4312,4546,36,-4172,4325,36,-3966,4164,36,-3720,4080,36,-3463,4036,35,-3210,3967,35,-2954,3912,35,-2698,3850,35,-2443,3790,35,-2187,3731,35,-1932,3670,35,-1676,3612,35,-1421,3551,34,-1165,3492,34,-912,3432,34,-657,3372,34,-401,3310,34,-158,3209,34,42,3042,34,184,2821,33,255,2568,33,301,2311,33,371,2058,33,429,1801,32,488,1548,32,552,1294,32,610,1039,32,672,784,32,732,527,31,793,274,31,852,19,31,913,-235,32,977,-490,33,1037,-746,34,1100,-1002,35,1162,-1254,36,1222,-1508,37,1284,-1762,38,1346,-2016,39,1408,-2270,40,1470,-2525,41,1532,-2781,42,1594,-3036,43,1665,-3290,45,1789,-3522,47,1973,-3710,50,2190,-3854,52,2397,-4013,55,2600,-4177,58,2811,-4330,60,3017,-4492,63,3225,-4651,65,3434,-4808,68,3641,-4969,70,3851,-5127,73,4059,-5287,76,4268,-5446,78,4476,-5607,77,4659,-5795,71,4786,-6026,65,4843,-6283,59,4826,-6546,53,4738,-6791,48,4585,-7003,43,4380,-7165,38,4139,-7266,33,3891,-7352,28,3649,-7456,24,3402,-7548,19,3158,-7648,15,2831,-7783,14,2590,-7881,14,2350,-7980,14,2109,-8079,14,1868,-8177,14,1628,-8276,14,-3706,8664,0,-3751,8407,0,-3797,8150,0,-3843,7891,0,-3889,7631,0,-3935,7373,3,-3981,7115,6,-4026,6858,10,-4072,6599,14,-4119,6338,18,-4165,6077,22,-4211,5816,27,-4258,5555,31,-4304,5294,34,-4350,5033,36,-4392,4772,37,-4394,4507,37,-4338,4249,37,-4225,4010,36,-4060,3803,36,-3852,3640,36,-3612,3529,36,-3353,3475,36,-3088,3478,36,-2823,3487,35,-2560,3462,35,-2297,3432,35,-2032,3429,35,-1768,3424,35,-1506,3401,35,-1245,3390,34,-980,3385,34,-718,3365,34,-456,3349,34,-195,3338,34,64,3288,34,303,3179,33,509,3018,33,670,2813,33,779,2572,33,826,2313,33,814,2051,32,798,1790,32,817,1530,32,831,1266,32,822,1002,32,830,740,31,840,478,31,835,217,31,845,-43,31,902,-300,32,990,-548,33,1048,-804,34,1094,-1061,35,1167,-1312,36,1239,-1562,37,1291,-1821,38,1357,-2076,39,1424,-2330,40,1480,-2586,41,1547,-2839,42,1611,-3092,43,1665,-3346,45,1761,-3592,48,1915,-3805,50,2119,-3970,53,2348,-4098,55,2563,-4248,58,2765,-4413,61,2984,-4555,63,3204,-4695,66,3410,-4853,68,3628,-5002,71,3846,-5150,73,4057,-5307,76,4276,-5452,78,4489,-5604,77,4668,-5795,71,4791,-6025,65,4850,-6280,59,4839,-6541,54,4760,-6790,48,4619,-7010,43,4425,-7184,38,4192,-7302,34,3940,-7369,29,3692,-7452,24,3451,-7554,19,3202,-7631,15,2809,-7756,13,2562,-7837,13,2315,-7918,13,2068,-8000,13,1821,-8081,13,1574,-8162,13];
/** One height table serves both drawing and contact, split into the same triangles. */
export const VALLEY_GRID=Object.freeze({cell:62.5,cells:352,half:11000});
export const VALLEY_SHAPE=Object.freeze({floorHalfWidth:190,ridgeDistance:1000,ridgeHeight:190,ridgeVariation:130,floorRipple:8,edgeFade:900});
/** F to G turns 78 degrees: keep a wide basin there, at the floor height of the line between them. */
const BASIN=(()=>{const f=SIERRA10_COURSE.gates[5].center,g=SIERRA10_COURSE.gates[6].center,dx=g.x-f.x,dz=g.z-f.z,l=Math.hypot(dx,dz),points=[];
  for(let along=600;along<=l+400;along+=300)for(const side of [-420,0,420]){const t=Math.min(1,along/l);points.push(Math.round(f.x+dx*along/l-dz/l*side),Math.round(f.z+dz*along/l+dx/l*side),Math.round(f.y+(g.y-f.y)*t-60));}return points;})();
const smooth=t=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x);};
const lattice=(x,z,salt)=>{let n=Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(salt,2246822519);n=Math.imul(n^n>>>13,1274126177);return ((n^n>>>16)>>>0)/4294967296;};
/** Smooth 0..1 noise from integers only, so every device builds the same land. */
function noise(x,z,scale,salt){
  const u=x/scale,v=z/scale,i=Math.floor(u),j=Math.floor(v),a=smooth(u-i),b=smooth(v-j),p=(di,dj)=>lattice(i+di,j+dj,salt);
  return (p(0,0)*(1-a)+p(1,0)*a)*(1-b)+(p(0,1)*(1-a)+p(1,1)*a)*b;
}
/**
 * Gorges stand only where flown lines at 50%, 100% and full AB stay together (measured before each gate).
 * from/to: metres before the gate at full width effect; drift: sideways offset of the lines per metre before the gate.
 */
export const VALLEY_GORGES=Object.freeze([
  {gate:1,from:1950,to:450,drift:0,halfWidth:50},
  {gate:4,from:2700,to:450,drift:-.012,halfWidth:60},
  {gate:5,from:2250,to:450,drift:-.08,halfWidth:60},
].map(Object.freeze));
export const GORGE_SHAPE=Object.freeze({wallRun:260,wallHeight:190,wallVariation:70,taper:450,reach:900});
const FRAMES=VALLEY_GORGES.map(gorge=>{const a=SIERRA10_COURSE.gates[gorge.gate-1].center,g=SIERRA10_COURSE.gates[gorge.gate].center,l=Math.hypot(g.x-a.x,g.z-a.z);return {...gorge,x:g.x,z:g.z,ux:(g.x-a.x)/l,uz:(g.z-a.z)/l};});
/** Metres before the gate, and sideways from the gorge centre. */
export function gorgePosition(index,x,z){const g=FRAMES[index],rx=x-g.x,rz=z-g.z,before=-(rx*g.ux+rz*g.uz);return {before,side:rz*g.ux-rx*g.uz-before*g.drift};}
function rawHeight(x,z){
  let nearest=Infinity,weights=0,floor=0;
  for(const line of [LINES,BASIN])for(let i=0;i<line.length;i+=3){const dx=x-line[i],dz=z-line[i+1],d2=dx*dx+dz*dz;if(d2<nearest)nearest=d2;const near=d2+40000,w=1/(near*near);weights+=w;floor+=w*line[i+2];}
  floor/=weights;const {floorHalfWidth:from,ridgeDistance:to,ridgeHeight,ridgeVariation,floorRipple,edgeFade}=VALLEY_SHAPE;
  const rise=smooth((Math.sqrt(nearest)-from)/(to-from)),ridge=ridgeHeight+ridgeVariation*(noise(x,z,1700,1)*1.5+noise(x,z,620,2)*.7-.8);
  const edge=smooth((VALLEY_GRID.half-Math.max(Math.abs(x),Math.abs(z)))/edgeFade);
  let above=(noise(x,z,480,3)*2-1)*floorRipple*(1-rise)+rise*ridge;const {wallRun,wallHeight,wallVariation,taper,reach}=GORGE_SHAPE;
  for(let i=0;i<FRAMES.length;i++){
    const g=FRAMES[i],{before,side}=gorgePosition(i,x,z),off=Math.abs(side);
    const strength=smooth((g.from+taper-before)/taper)*smooth((before-g.to+taper)/taper)*smooth((reach*1.5-off)/(reach*.5));if(strength<=0)continue;
    const wall=smooth((off-g.halfWidth)/wallRun)*(wallHeight+wallVariation*noise(x,z,420,4));above+=(Math.max(above,wall)-above)*strength;
  }
  return Math.max(0,(floor+above)*edge);
}
let table=null;
/** Built once, on the first flight or drawing. Quarter-metre steps absorb last-digit differences between browsers. */
export function valleyHeights(){
  if(table)return table;const n=VALLEY_GRID.cells+1,values=new Float32Array(n*n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++)values[j*n+i]=Math.round(rawHeight(i*VALLEY_GRID.cell-VALLEY_GRID.half,j*VALLEY_GRID.cell-VALLEY_GRID.half)*4)/4;
  return table=values;
}
export function valleyHeightAt(x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z))throw new TypeError('Finite surface coordinates required');
  const {cell,cells,half}=VALLEY_GRID,u=(x+half)/cell,v=(z+half)/cell;if(u<0||v<0||u>cells||v>cells)return 0;
  const i=Math.min(cells-1,Math.floor(u)),j=Math.min(cells-1,Math.floor(v)),a=u-i,b=v-j,n=cells+1,h=valleyHeights(),k=j*n+i;
  return a+b<=1?h[k]+a*(h[k+1]-h[k])+b*(h[k+n]-h[k]):h[k+n+1]+(1-a)*(h[k+n]-h[k+n+1])+(1-b)*(h[k+1]-h[k+n+1]);
}
export const VALLEY_SURFACE=Object.freeze({kind:'heightfield',id:'sierra-valley-1',grid:VALLEY_GRID,heights:valleyHeights,heightAt:valleyHeightAt});
export const SIERRA_VALLEY_COURSE=Object.freeze({...SIERRA10_COURSE,id:SIERRA_VALLEY_COURSE_ID,name:'シエラの谷（試作）',choiceLabel:'シエラの谷',choiceDetail:'起伏あり・亜音速',surface:VALLEY_SURFACE});
export {SIERRA_VALLEY_COURSE_ID};
