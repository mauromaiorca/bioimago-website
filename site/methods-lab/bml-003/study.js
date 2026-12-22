/* Weighted translation and independent checks. All distances in reference pixels. */
((host)=>{
  'use strict';
  function measure(weight,bend=0){
    if(!(weight>=0&&weight<=1&&bend>=-4&&bend<=4))throw RangeError('Outside experiment range');
    const d=2+8*weight,a=3+bend,b=9-bend;
    const fit=Math.hypot(Math.sqrt(1-weight)*(d-2),Math.sqrt(weight)*(d-10));
    const errorA=Math.abs(a-d),errorB=Math.abs(b-d);
    return {d,fit,a,b,errorA,errorB,global:Math.hypot(errorA,errorB)/Math.SQRT2,linear:Math.abs(bend)};
  }
  if(typeof module==='object')module.exports=measure;
  else host.BMLFit=measure;
})(globalThis);
