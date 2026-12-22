/* Live landmark experiment. Coordinates refer to the 256 × 256 registered grids.
   Re-sample the original at each edit so the interpolation never accumulates. */
((host)=>{
  'use strict';
  const mixing=typeof module==='object'?require('./hybrid.js'):host.BMLHybrid;
  const inputs=typeof module==='object'?require('./registration-inputs.js'):host.BMLPairData;
  const names=['Forehead','Left eye','Right eye','Nose','Mouth','Chin','Left cheek','Right cheek'];
  const fixed={
    hybrid:[[127,45],[110,120],[170,120],[149,152],[143,193],[140,240],[57,150],[195,150]],
    pets:[[128,46],[88,114],[168,114],[128,161],[128,184],[128,206],[34,138],[222,138]]
  };
  const border=[[0,0],[128,0],[255,0],[255,128],[255,255],[128,255],[0,255],[0,128]];
  const faces=[
    [0,2,1],[6,1,3],[1,2,3],[2,7,3],[6,3,4],[3,7,4],[6,4,5],[4,7,5],
    [8,9,0],[9,10,0],[10,2,0],[10,7,2],[10,11,7],[11,12,7],[12,5,7],
    [12,13,5],[13,14,5],[14,6,5],[14,15,6],[15,8,6],[8,0,1],[8,1,6]
  ];
  const area=([x,y],[a,b],[c,d])=>(a-x)*(d-y)-(c-x)*(b-y);
  const original=pair=>fixed[pair].map(pt=>pt.slice());
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const rms=(pair,points)=>Math.sqrt(points.reduce((s,p,i)=>s+distance(p,fixed[pair][i])**2,0)/names.length);
  const cache=new Map();
  function sources(pair){
    if(!cache.has(pair)){
      const [near,far]=inputs[pair].map(s=>Array.from({length:65536},(_,i)=>parseInt(s.slice(i*2,i*2+2),16)/255));
      cache.set(pair,{near,far,high:mixing.prepare(near,pair==='pets')});
    }
    return cache.get(pair);
  }
  // With the frame pinned, positive signed areas prevent foldovers. Keep
  // a margin against nearly collapsed triangles and hard-to-reach handles.
  function valid(pair,points){
    if(!Object.hasOwn(fixed,pair)||!Array.isArray(points)||points.length!==names.length)return false;
    if(!points.every((p,i)=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isInteger(v)&&v>=8&&v<=247)&&distance(p,fixed[pair][i])<=36))return false;
    const a=points.concat(border),b=fixed[pair].concat(border);
    return faces.every(([i,j,k])=>area(a[i],a[j],a[k])>=.2*area(b[i],b[j],b[k]));
  }
  function move(pair,points,i,x,y){
    if(!Number.isFinite(x+y))return points;
    const [u,v]=points[i],next=points.slice();
    const steps=Math.max(1,Math.ceil(Math.hypot(x-u,y-v)));
    let last=points[i];
    for(let k=1;k<=steps;k++){
      next[i]=[Math.round(u+(x-u)*k/steps),Math.round(v+(y-v)*k/steps)];
      if(!valid(pair,next))break;
      last=next[i];
    }
    next[i]=last;
    return next;
  }
  function warp(pair,points){
    if(!valid(pair,points))throw RangeError('Invalid registration geometry');
    const {far}=sources(pair);
    if(!rms(pair,points))return far;
    const src=fixed[pair].concat(border),dst=points.concat(border),out=new Array(65536);
    // Inverse piecewise affine map. Barycentric coordinates in the moved
    // triangle locate a subpixel position in the original triangle.
    for(const [i,j,k] of faces){
      const a=dst[i],b=dst[j],c=dst[k],det=area(a,b,c);
      const left=Math.min(a[0],b[0],c[0]),right=Math.max(a[0],b[0],c[0]);
      const top=Math.min(a[1],b[1],c[1]),bottom=Math.max(a[1],b[1],c[1]);
      for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
        const s=(x-a[0])*(c[1]-a[1])-(y-a[1])*(c[0]-a[0]);
        const t=(y-a[1])*(b[0]-a[0])-(x-a[0])*(b[1]-a[1]);
        if(s<0||t<0||s+t>det)continue;
        const u=((det-s-t)*src[i][0]+s*src[j][0]+t*src[k][0])/det;
        const v=((det-s-t)*src[i][1]+s*src[j][1]+t*src[k][1])/det;
        const l=Math.min(254,Math.floor(u)),r=Math.min(254,Math.floor(v)),p=l+r*256;
        const dx=u-l,dy=v-r;
        out[x+256*y]=(far[p]*(1-dx)+far[p+1]*dx)*(1-dy)+(far[p+256]*(1-dx)+far[p+257]*dx)*dy;
      }
    }
    return out;
  }
  function render(pair,points){
    const moving=warp(pair,points);
    return {moving,hybrid:mixing.combine(sources(pair).high,moving,pair==='pets')};
  }
  function describe(pair,points){
    return {pair,method:'Inverse piecewise affine with bilinear interpolation of the broad source before filtering',
      grid:256,units:'reference pixels, x right and y down from the top left pixel centre',names,
      fixed:fixed[pair],moving:points,rmsShiftPx:rms(pair,points),border,triangles:faces};
  }
  const api={names,original,rms,sources,valid,move,warp,render,describe,blur:mixing.blur};
  if(typeof module==='object')module.exports=api;
  else host.BMLRegistration=api;
})(globalThis);
