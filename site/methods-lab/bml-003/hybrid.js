/* The archive builder and the live registration experiment share this recipe. */
((host)=>{
'use strict';
const base=typeof module==='object'?require(require('node:fs').existsSync(__dirname+'/math.js')?'./math.js':'../bml-002/math.js'):host.BML2;
const fine=base.create(256);
const clamp=x=>Math.max(0,Math.min(1,x));
// Same truncated, edge-normalised Gaussian as math.js. Cache the kernels
// and transpose between passes so both inner loops read contiguous rows.
const kernels=new Map();
function blur(a,sigma){
  if(!sigma)return a;
  const n=256,r=Math.ceil(3*sigma);
  if(!kernels.has(sigma)){
    const weights=Float64Array.from({length:2*r+1},(_,i)=>Math.exp(-((i-r)**2)/(2*sigma*sigma)));
    const norm=Float64Array.from({length:n},(_,x)=>{
      let total=0;
      for(let j=Math.max(-x,-r);j<=Math.min(r,n-1-x);j++)total+=weights[j+r];
      return total;
    });
    kernels.set(sigma,{weights,norm});
  }
  const {weights,norm}=kernels.get(sigma);
  function pass(src){
    const out=new Float64Array(n*n);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const start=Math.max(-x,-r),end=Math.min(r,n-1-x),p=y*n+x;
      let total=0;
      for(let j=start;j<=end;j++)total+=weights[j+r]*src[p+j];
      out[x*n+y]=total/norm[x];
    }
    return out;
  }
  return pass(pass(new Float64Array(a)));
}
function standardise(a){
  let sum=0,sq=0;
  for(let i=0;i<a.length;i++)sum+=a[i];
  const mean=sum/a.length;
  for(let i=0;i<a.length;i++)sq+=(a[i]-mean)**2;
  const sd=Math.sqrt(sq/a.length);
  for(let i=0;i<a.length;i++)a[i]=(a[i]-mean)/sd;
  return a;
}
function band(a,weight){
  const spectrum=fine.dft(a);
  fine.radial.forEach((r,i)=>{
    const w=weight(r);
    spectrum.re[i]*=w;
    spectrum.im[i]*=w;
  });
  return standardise(fine.dft(spectrum.re,spectrum.im,true).re);
}
const rise=x=>.5-.5*Math.cos(Math.PI*clamp(x));
// Cache the high band when only the broad source moves. Local contrast
// adjustment precedes the Fourier split. The two bands meet at radius 14.
function prepare(near,pets){
  const smooth=blur(near,pets ? .25 : .39),local=blur(smooth,6);
  const detail=standardise(smooth.map((v,i)=>(v-local[i])/(pets ? 1 : .2+local[i])))
    .map(v=>Math.tanh((pets ? .38 : .42)*v));
  return band(detail,r=>rise((r-14)/6));
}
function combine(high,far,pets){
  const broad=blur(far,.8),surround=blur(far,pets?9:10);
  const low=band(broad.map((v,i)=>v+(pets ? .65 : 1.2)*(v-surround[i])),r=>rise((14-r)/(pets ? 6 : 4)));
  const out=new Array(low.length);
  for(let i=0;i<low.length;i++)out[i]=Math.round(255*clamp(.5+(pets ? .16 : .152)*low[i]+(pets ? .154 : .147)*high[i]))/255;
  return out;
}
const api={prepare,combine,blur};
if(typeof module==='object')module.exports=api;
else host.BMLHybrid=api;
})(globalThis);
