/* Offline geometry for the two historical photographs in BML-002. */
'use strict';

// Each row is [grid X,Y, Einstein X,Y, Monroe X,Y]. The last two pairs
// refer to the full 5072 × 7874 and 1627 × 2420 source JPEGs. Coordinates
// run from the top left pixel edge. L and R refer to the viewer's sides.
// The targets are midpoints of manual estimates in the previous crops.
// The moustache obscures part of the mouth. The chin and jaw meet shadows.
const landmarks=[
  [    73,  56.5,   2106, 1558.1,  640.8,  760.5], // hair L
  [ 126.5,    45, 2738.7, 1537.4,    728,  739.8], // hair C
  [   164,  49.5, 3165.6, 1636.5,  789.4,  749.7], // hair R
  [ 106.5,  95.5, 2451.7, 1997.8,  693.1,  832.3], // brow L
  [   170, 102.5, 3073.7, 2234.8,  811.1,  831.9], // brow R
  [  91.5, 124.5, 2233.6, 2289.7,  666.5,  878.6], // left outer
  [   110,   120, 2411.2,   2271,  705.3,  870.5], // left pupil
  [   122, 122.5, 2525.6, 2311.1,  727.3,  874.2], // left inner
  [154.25,   122,   2878,   2384,  782.6,  869.3], // right inner
  [169.75, 119.5, 3025.1, 2392.6,  814.6,    863], // right pupil
  [184.25, 123.5, 3163.2, 2448.5,  840.7,  869.3], // right outer
  [   141,   129, 2747.7, 2440.8,  753.3,  880.5], // bridge
  [ 149.5,   152, 2806.9, 2732.3,  760.5,  910.2], // tip
  [ 123.5, 159.5, 2488.4, 2744.6,  717.9,  924.4], // nose L
  [   137,   164, 2620.9, 2827.3,  741.9,  929.2], // nostril L
  [ 158.5,   165, 2866.1,   2878,  777.3,  930.5], // nostril R
  [   167,   159, 2927.6, 2835.5,    799,  917.9], // nose R
  [   115,   192, 2322.2,   3081,  711.3,  977.4], // mouth L
  [   143,   193, 2626.3, 3153.9,  759.3,  976.1], // mouth C
  [   171,   192, 2924.8, 3205.7,  808.6,  971.4], // mouth R
  [   143,   208, 2601.1, 3258.7,  763.8, 1007.1], // lip
  [  59.5,  89.5, 1878.1, 1835.8,  624.4,  822.9], // temple L
  [  55.5,   120, 1750.2,   2145,  623.8,  874.1], // cheek L
  [  38.5,   145, 1543.8, 2381.6,    584,  912.5], // ear L
  [  63.5,   180, 1689.3, 2799.8,  638.6,  964.7], // ear base
  [    68,   200,   1716, 3015.6,  647.6,  997.8], // jaw L1
  [  84.5, 219.5, 1835.8, 3230.5,  683.6, 1028.5], // jaw L2
  [ 109.5,   236, 2111.1, 3467.6,  722.1, 1050.9], // jaw L3
  [   140,   241, 2465.1, 3600.8,  768.9, 1054.6], // chin
  [   161, 234.5, 2708.2, 3571.1,  804.5, 1044.2], // jaw R3
  [   179,   218, 2900.4, 3440.8,  839.2, 1015.7], // jaw R2
  [   188,   199, 3035.9, 3278.7,  851.1,  983.6], // jaw R1
  [   194,   165, 3152.1, 2937.2,  856.3,  925.6], // cheek R1
  [ 195.5,   128, 3278.8, 2550.7,  858.5,  871.1], // cheek R2
  [ 186.5,  88.5, 3320.5, 2123.4,  831.7,  808.4], // temple R
];
// Keep the surrounding hair, shoulders and background inside each photo.
const frame=[
  [     0,     0, 1558.6,  805.9,  488.3,  677.8],
  [     0,   128, 1195.1, 2119.6,  515.2,  892.3],
  [     0,   256,  923.5,   3412,  530.7, 1097.3],
  [   128,     0,   2866, 1076.4,  723.3,  663.4],
  [   128,   256, 2322.9, 3701.5,  749.2, 1083.8],
  [   256,     0, 4173.5, 1346.9,  958.3,  648.9],
  [   256,   128, 3901.9, 2679.6,  968.7,  864.3],
  [   256,   256, 3630.4,   3972,  984.2, 1069.4],
];

// Thin-plate spline with an affine part. Normalise the 256 px field to
// [-1,1] and smooth the manual observations slightly instead of forcing
// an exact fit to uncertain landmarks.
const unit=v=>v/128-1;
const smoothing=.005;
// U(r) = r² log(r²). The limiting value at r=0 is zero.
function basis(x,y,u,v){
  const q=(x-u)**2+(y-v)**2;
  return q>0 ? q*Math.log(q) : 0;
}
// Solve both inverse maps together. Each row has four right hand sides,
// the x and y coordinates in each of the two original photographs.
function solve(rows,n){
  for(let i=0;i<n;i++){
    let p=i;
    for(let j=i+1;j<n;j++)if(Math.abs(rows[j][i])>Math.abs(rows[p][i]))p=j;
    [rows[p],rows[i]]=[rows[i],rows[p]];
    const pivot=rows[i][i];
    if(Math.abs(pivot)<1e-12)throw Error('Degenerate portrait landmarks');
    for(let k=i;k<n+4;k++)rows[i][k]/=pivot;
    for(let j=0;j<n;j++)if(i!==j){
      const f=rows[j][i];
      for(let k=i;k<n+4;k++)rows[j][k]-=f*rows[i][k];
    }
  }
  return rows.map(row=>row.slice(n));
}
function register(points,lambda){
  const n=points.length;
  const coords=points.map(([x,y])=>[unit(x),unit(y)]);
  const rows=coords.map(([x,y],i)=>[
    ...coords.map(([u,v],j)=>i===j?lambda:basis(x,y,u,v)),1,x,y,...points[i].slice(2)
  ]);
  for(let i=0;i<3;i++)rows.push([...coords.map(([x,y])=>[1,x,y][i]),0,0,0,0,0,0,0]);
  const w=solve(rows,n+3);
  return (X,Y)=>{
    const x=unit(X),y=unit(Y);
    const out=w[n].map((c,k)=>c+x*w[n+1][k]+y*w[n+2][k]);
    for(let i=0;i<n;i++){
      const v=basis(x,y,coords[i][0],coords[i][1]);
      for(let j=0;j<4;j++)out[j]+=v*w[i][j];
    }
    return out;
  };
}

// Evaluate the inverse maps at grid corners once, then interpolate
// coordinates within each cell. The sampler reads the original intensities
// directly, avoiding a second interpolation of the photographic signal.
const project=register([...landmarks,...frame],smoothing);
const mesh=Array.from({length:257**2},(_,i)=>project(i%257,Math.floor(i/257)));
function sourcePoint(offset,x,y){
  const u=Math.min(Math.floor(x),255),v=Math.min(Math.floor(y),255);
  const t=x-u,s=y-v,i=u+257*v;
  const a=mesh[i],b=mesh[i+1],c=mesh[i+257],d=mesh[i+258];
  const interp=k=>(a[k]*(1-t)+b[k]*t)*(1-s)+(c[k]*(1-t)+d[k]*t)*s;
  return [interp(offset),interp(offset+1)];
}
module.exports={landmarks,sourcePoint};
