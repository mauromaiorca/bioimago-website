/* Numerical acceptance tests for the worked examples. Run from the repository root. */
'use strict';
const assert=require('node:assert/strict');
const m=require('../../site/methods-lab/models.js');
const near=(x,ref)=>assert.ok(Math.abs(x-ref)<1e-8, x+' differs from '+ref);

const initial=m.segment(60,'flat');
assert.equal(initial.count,1);
assert.deepEqual([initial.tp,initial.fp,initial.fn],[58,2,0]);
near(initial.dice,116/118);
assert.equal(m.countRegions([false,false,true,true,false,false],3),2);
let best=0,bestIndex;
for(let t=0;t<=255;t++) {
  const clean=m.segment(t,'flat'),gradient=m.segment(t,'gradient');
  assert.equal(clean.dice===1,88<=t && t<=103);
  assert.deepEqual(clean.data,m.segment(t,'corrected').data);
  if (gradient.dice>best) {best=gradient.dice;bestIndex=t;}
  assert.equal(clean.count===0,clean.tp+clean.fp===0);
}
assert.equal(bestIndex,138);
near(best,100/113);

assert.deepEqual(m.crops.map(c=>c.peak),[230,133,84,110,168,90,188,60,98,46,153,75]);
for (const [t,tp,fp,loss] of [[150,3,1,4],[170,2,0,6],[110,4,2,2]]) {
  const q=m.classify(t);
  assert.deepEqual([q.tp,q.fp,q.loss],[tp,fp,loss]);
  near(q.precision,tp/(tp+fp));
  near(q.recall,tp/4);
}
assert.equal(m.classify(255).precision,null);
assert.equal(m.classify(170,{},5).loss,10);
assert.equal(m.classify(150,{3:true,4:false}).loss,0);

for (const [filter,edge,x,y,expected] of [
  ['box','extend',4,5,380/9],['binomial','extend',4,5,70],
  ['box','extend',0,0,20],['box','zero',0,0,80/9],
  ['shift','extend',3,5,220],['sharpen','extend',4,5,1020]
]) near(m.processImage(filter,edge,x,y).result,expected);
const original=m.processImage('original','extend',1,1);
assert.deepEqual(original.raw,original.out);

for(const dir of ['x','y','diag']) for(const k of [1,5,8,11]) for(const phase of [0,90,180,270]) {
  for(const radius of [0,9,12,13,23]) {
    const f=m.fourier(k,dir,phase,radius);
    assert.deepEqual(f.spectrum.filter(v=>v.magnitude>1e-6).map(v=>Math.round(v.magnitude)).sort((a,b)=>a-b),[17,17,35,35,128]);
    near(f.rms,Math.sqrt(((f.pass?0:70**2)+(f.noise?0:34**2))/2));
    f.out.forEach((v,i)=>{
      const x=i%32,y=Math.floor(i/32);
      const exact=128+(f.pass?70*Math.cos(2*Math.PI*(x*f.u+y*f.v)/32+phase*Math.PI/180):0)
                    +(f.noise?34*Math.cos(2*Math.PI*13*y/32):0);
      near(v,exact);
    });
  }
}
console.log('Verified all segmentation thresholds, crop rules, kernels and 240 Fourier reconstructions.');
