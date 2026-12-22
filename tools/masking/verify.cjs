/* node tools/masking/verify.cjs or node verify.cjs in the extracted kit */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const m=require(fs.existsSync(path.join(__dirname,'math.js'))?'./math.js':'../../site/methods-lab/bml-002/math.js');
const {sum,model,plane,preset,times,correlate,volume}=m;
const near=(x,y,tol=1e-10)=>assert(Math.abs(x-y)<tol,x+' != '+y);
const equal=(a,b)=>{assert.equal(a.length,b.length);a.forEach((v,i)=>near(v,b[i]));};
const sq=a=>sum(times(a,a)),ones=preset('full'),zero=preset('blank');
assert.equal(sum(model),46);assert.equal(m.components(model),5);
assert.equal(sum(volume(model,6)),276);
assert.equal(m.components(ones),1);assert.equal(m.components(zero),0);
assert.equal(m.components(plane((x,y)=>Number((x===15&&y===2)||(x===0&&y===3)))),2);
const dot=plane((x,y)=>Number(x===8&&y===8));
const morph=m.morphology;
assert.equal(sum(morph(dot,'dilate')),5);
assert.equal(sum(morph(dot,'dilate','square')),9);
assert.equal(sum(morph(dot,'dilate','disc',2)),13);
assert.equal(sum(morph(dot,'open')),0);
equal(morph(dot,'tophat'),dot);
equal(morph(dot,'gradient'),morph(dot,'dilate'));
equal(morph(dot.map(x=>1-x),'close'),ones);
for(const a of [preset('soft'),model,preset('defects')]){
  for(const s of ['cross','square','disc'])for(const r of [1,2,3]){
    for(const op of ['open','close','erode','dilate']){
      const b=morph(a,op,s,r);
      assert(b.every((v,i)=>['close','dilate'].includes(op)?v>=a[i]:v<=a[i]));
      if(['open','close'].includes(op))equal(morph(b,op,s,r),b);
    }
  }
}
equal(m.blur(ones,1.3),ones);
for(const a of [model,m.noise(256,2),volume(model,6),m.noise(4096,34)]){
  const f=m.dft(a);
  equal(m.invert(f),a);
  near((sq(f.re)+sq(f.im))/a.length,sq(a),1e-8);
  near(f.re[0],sum(a));
  for(const b of correlate(a,a))near(b.value,1);
  for(const b of correlate(a,a.map(v=>-v)))near(b.value,-1);
}
for(const i of m.seq(256,i=>i)){
  assert.equal(m.centred(m.centred(i)),i);
  assert.equal(m.partner(m.partner(i)),i);
  const a=m.radial[i],b=m.radial[m.partner(i)];near(a,b);
}
const all=m.frequency(model,0,12,ones),noDC=m.frequency(model,1,12,ones);
equal(all.out,model);near(all.energy,1);near(sum(noDC.out),0);
near(noDC.energy,sq(noDC.out)/sq(model));
equal(m.frequency(model,0,0,ones).out,ones.map(()=>sum(model)/256));
assert.equal(m.frequency(zero,0,12,ones).energy,null);
const wave=f=>plane((x,y)=>f(2*Math.PI*3*x/16));
near(correlate(wave(Math.sin),wave(Math.cos))[2].value,0);
equal(m.frequency(wave(Math.cos),3,3,ones).out,wave(Math.cos));
assert(correlate(model,ones).every(v=>v.value===null));
assert(correlate(model,zero).every(v=>v.value===null));
assert.deepEqual(correlate(dot,dot).map(b=>b.count),[8,12,16,32,28,40,40]);
const a=m.experiment(model,model,{dim:3,depth:6,sd:.08,seed:42});
assert.deepEqual(a.raw.map(b=>b.count),[18,62,98,210,350,450,602]);
a.shape.forEach(b=>near(b.value,1));
const expected=[[-.088,.985,.987],[-.062,.960,.874],[-.017,.961,.656],[-.015,.967,.303],[.098,.953,.116]];
expected.forEach((row,i)=>row.forEach((v,j)=>near(a[['raw','weighted','soft'][j]][i+2].value,v,.0005)));
for(const dim of [2,3]){
  const z=m.experiment(model,model,{dim,depth:6,sd:0});
  assert(z.raw.slice(2).every(b=>b.value===null));
  assert(z.weighted.every(b=>b.value>.999999));
  const baseline=m.experiment(model,ones,{dim,depth:16});
  assert.deepEqual(baseline.raw,baseline.weighted);
  assert.deepEqual(baseline.raw,baseline.soft);
  assert(baseline.shape.every(b=>b.value==null));
  const control=m.experiment(model,model,{dim,depth:6,noiseOnly:true,sd:0});
  assert(control.raw.concat(control.weighted,control.soft).every(b=>b.value===null));
}
const selected=m.selection(42);near(selected.selected[0],1.551,.0005);near(selected.selected[1],.283,.0005);
assert.equal(sum(selected.fixed),32);assert.equal(sum(selected.top),32);
const means=m.seq(240,k=>m.selection(k));
assert(sum(means.map(v=>v.selected[0]))/240>1.5);
for(const fn of [v=>v.selected[1],v=>v.planned[0],v=>v.planned[1]])near(sum(means.map(fn))/240,0,.05);
console.log('BML-002 passed. Morphology, transforms, synthetic controls, article values and selection verified.');
