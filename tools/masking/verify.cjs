/* node tools/masking/verify.cjs or node verify.cjs in the extracted kit */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const m=require(fs.existsSync(path.join(__dirname,'math.js'))?'./math.js':'../../site/methods-lab/bml-002/math.js');
const {sum,model,plane,preset,times,correlate,volume}=m;
const near=(x,y,tol=1e-10)=>assert(Math.abs(x-y)<tol,x+' != '+y);
const equal=(a,b)=>{assert.equal(a.length,b.length);a.forEach((v,i)=>near(v,b[i]));};
const sq=a=>sum(times(a,a)),ones=preset('full'),zero=preset('blank');
assert.equal(sum(model),68);assert.equal(m.components(model),1);
assert.equal(sum(volume(model,6)),408);
for(const n of [16,32,64,256]){
  const grid=n===16?m:m.create(n), outer=grid.preset('loose'), gaps=grid.preset('defects');
  const area=(n/16)**2;
  assert.equal(sum(grid.model),68*area);
  assert(grid.model.every((p,i)=>!p||outer[i]),'The loose ellipse should enclose the vessel');
  assert.equal(sum(gaps.map((p,i)=>Number(p&&!grid.model[i]))),3*area);
  assert.equal(sum(gaps.map((p,i)=>Number(!p&&grid.model[i]))),2*area);
}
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
const expected=[[-.088,.990,.986],[-.062,.983,.938],[-.017,.964,.698],[-.015,.934,.171],[.098,.904,.078]];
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
const acq=require(fs.existsSync(path.join(__dirname,'acquisition.js'))?'./acquisition.js':'../../site/methods-lab/bml-002/acquisition.js');
assert.equal(acq.truth.length,256*256);
assert(acq.counts instanceof Uint16Array);
assert.equal(acq.counts.length,256*256);
assert(!Object.hasOwn(acq.references,'binary'));
assert.deepEqual(acq.regrid(acq.truth,16),m.model);
assert.deepEqual(acq.regrid(Array.from(acq.counts),16),m.model.map(v=>v*32768));
assert(Math.max(...acq.truth)<=acq.whiteLevel('detail'));
assert(new Set(acq.truth).size>20);
near(acq.ctf(.27,0),1);near(acq.ctf(0,1.4),-.07);
for(const n of [16,32,64]){
  const g=m.create(n),field=acq.imageFormation(g);
  assert.equal(field.pitch*n,128);
  if(n===16)assert.deepEqual(field.clean,g.model);
  else assert(new Set(field.clean).size>2);
  assert(field.clean.every((v,i)=>Number(v>0)===g.model[i]));
  equal(acq.regrid(field.clean,16),m.model);
  const white=acq.whiteLevel('detail');
  equal(acq.processImage(g,field.clean,{invert:true,white}),field.clean.map(x=>white-x));
  near(sum(field.psf),1);near(Math.max(...field.psf),1);
  near(sum(field.clean)/g.size,sum(acq.truth)/acq.truth.length);
  const blurred=acq.imageFormation(g,{sigma:2.5});
  near(sum(blurred.psf),1);assert(sq(blurred.clean)<sq(field.clean));
  const tem=acq.imageFormation(g,{sigma:.75,defocus:.65});
  near(sum(tem.psf),-.07);near(sum(tem.clean),-.07*sum(field.clean),1e-8);
  assert(tem.psf.some(v=>v<0)&&tem.psf.some(v=>v>0));
  const r=acq.record(g,tem.clean,.15,18),s=acq.record(g,tem.clean,.15,19);
  equal(r,acq.record(g,tem.clean,.15,18));equal(tem.clean,acq.record(g,tem.clean,0,18));
  assert.notDeepEqual(r,s);
  const mask=g.preset('soft'),hist=acq.histogram(r,32,mask);
  assert.equal(sum(hist.all),n*n);assert.equal(sum(hist.inside),mask.filter(v=>v>.1).length);
  assert.equal(hist.length,sum(hist.inside));
  const roundtrip=acq.regrid(acq.regrid(mask,n*2),n);equal(roundtrip,mask);
  const k=3*n/8;
  const live=g.compareRecording(r,mask,true,k+2),ref=g.correlate(g.volume(r,k),g.volume(mask,k+2));
  assert.equal(live.length,n/2-1);
  live.forEach((v,i)=>{near(v.value,ref[i].value);assert.equal(v.count,ref[i].count);});
  const curves=g.experiment(r,mask,{dim:2,repeat:s,clean:tem.clean});
  assert.deepEqual(curves.raw,g.correlate(r,s));
  equal(g.frequency(r,0,Math.ceil(n/Math.sqrt(2)),g.preset('full')).out,r);
}
const edge=acq.histogram([0,.1,.2,.3],4,[0,.1,.11,1]);
assert.equal(edge.length,2);near(edge.mean,.25);assert.equal(edge.inside[3],1);
assert.equal(acq.histogram([1,1],4,[0,0]).sd,null);
console.log('Sampling, detector response, defocus, noise, histograms, masks and live 3D calculations verified.');
for(const n of [16,32,64]){
  const g=m.create(n),w=acq.angularMask,full=g.preset('full');
  equal(w(g),full);
  assert.throws(()=>w(g,-1),RangeError);
  assert.throws(()=>w(g,0,181),RangeError);
  for(const angle of [1,37,60,90,120,179,180]){
    const x=w(g,angle,0),y=w(g,0,angle),both=w(g,angle,angle);
    assert.equal(x[0],1);assert.equal(x[1],0);assert.equal(x[n],1);
    assert.equal(x[n+1],Number(angle<=90)); // keep the boundary ray
    g.plane((i,j,k)=>{
      assert.equal(x[k],y[i*n+j]);
      assert.equal(both[k],x[k]*y[k]);
      assert.equal(x[k],x[g.partner(k)]);
    });
  }
  assert.equal(sum(w(g,180)),n);
  assert.equal(sum(w(g,180,180)),1);
  // A dual-axis section combines observations, unlike successive filters.
  assert(acq.dualSlice(g,60,60,0).every(v=>v===3));
  assert(acq.dualSlice(g,0,0,n/2).every(v=>v===3));
  const section=acq.dualSlice(g,60,60,n/2),mid=n/2*(n+1);
  assert.equal(section[mid],0);
  assert.equal(section[mid-n/2],2);
  assert.equal(section[mid-n*n/2],1);
  assert.equal(section[0],3);
  assert(section.filter(Boolean).length>section.filter(v=>v&1).length);
  assert(section.filter(Boolean).length>section.filter(v=>v&2).length);
  const lens={sigma:.75,defocus:.5},original=acq.imageFormation(g,lens);
  const cut=acq.imageFormation(g,{...lens,wedgeX:60});
  const filter=a=>g.frequency(a,0,n,w(g,60)).out;
  near(sum(cut.psf),-.07);
  equal(cut.psf,filter(original.psf));
  equal(cut.clean,filter(original.clean));
  for(const seed of [42,43]){
    const record=acq.record(g,cut.clean,.025,seed,cut.coverage);
    equal(record,filter(acq.record(g,original.clean,.025,seed)));
    const f=g.dft(record);
    cut.coverage.forEach((v,k)=>{if(!v)near(Math.hypot(f.re[k],f.im[k]),0);});
  }
}
console.log('Verified wedge openings, symmetry and boundaries, dual-axis coverage, PSF and noise transfer.');
for(const n of [16,32,64]){
  const g=m.create(n),image=g.noise(g.size,17),original=image.slice();
  const process=(a,median,invert=false,signed=false)=>acq.processImage(g,a,{median,invert,signed});
  equal(process(image,0),original);
  equal(process(image,0,true),image.map(v=>1-v));
  equal(process(image,0,true,true),image.map(v=>-v));
  assert.throws(()=>process(image,4),RangeError);
  const ramp=g.plane((x,y)=>x+n*y);
  assert.equal(process(ramp,3)[0],1); // reflected top-left window
  assert.equal(process(ramp,3).at(-1),n*n-2);
  for(const window of [3,5,7]){
    const spike=g.plane((x,y)=>Number(x===n/2&&y===n/2));
    near(sum(process(spike,window)),0);
    const filtered=process(image,window);
    equal(process(image,window,true),filtered.map(v=>1-v));
    equal(process(image,window,true,true),filtered.map(v=>-v));
    equal(process(g.preset('full'),window),g.preset('full'));
  }
  assert.deepEqual(image,original);
}
console.log('Median filtering, reflected edges, signed and unsigned inversion and input preservation verified.');
for(const n of [16,32,64]){
  const g=m.create(n),v=acq.readingMask(g,'vase'),faces=acq.readingMask(g,'vase',true);
  near(sum(v)+sum(faces),n*n);
  const white=acq.imageFormation(g,{target:'vase'}).clean;
  equal(faces,white);
  assert(v.some(w=>w>0&&w<1));
  v.forEach((value,i)=>{
    assert(value>=0&&value<=1);
    assert.equal(value+faces[i],1);
    near(value,v[i^(n-1)]);
    if(i<n||i>=n*(n-1)||i%n===0||i%n===n-1)assert.equal(white[i],1);
  });
  assert(v[n*n/2+n/2]>.5&&faces[n*n/2]===1);
  const bill=acq.readingMask(g,'duck'),ears=acq.readingMask(g,'duck',true);
  equal(bill,ears);near(sum(bill),n*n*112*80/(256*256));
  for(const target of ['duck','vase','hybrid','pets']){
    const fine=acq.references[target],grid=acq.imageFormation(g,{target});
    assert.equal(fine.length,256*256);
    assert(fine.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    equal(grid.clean,acq.regrid(fine,n));
    near(sum(grid.clean)/g.size,sum(fine)/fine.length);
    assert.notDeepEqual(grid.clean,g.model);
    assert.notDeepEqual(acq.example(g,target,'trace'),g.model);
    assert.notDeepEqual(acq.example(g,target,'defects'),g.preset('defects'));
    const optical=acq.imageFormation(g,{target,sigma:1.75,defocus:.5,wedgeX:60});
    near(sum(optical.clean),-.07*sum(grid.clean),1e-8);
    assert(optical.clean.every(Number.isFinite));
  }
}
console.log('Reference sampling, ambiguous figures, coverage and shared regions verified.');
// The two inverse maps should stay inside the source photos. A bilinear
// cell has an affine Jacobian determinant, so test all four corners.
const {landmarks,sourcePoint}=require('./portrait-registration.cjs');
assert.equal(landmarks.length,35);
for(const [offset,width,height,pitch] of [[0,5072,7874,10.4],[2,1627,2420,1.84]]){
  for(const [x,y,...ref] of landmarks){
    const [u,v]=sourcePoint(offset,x,y);
    assert(Math.hypot(u-ref[offset],v-ref[offset+1])<pitch*.7,'Registration drift at '+[x,y]);
  }
  const grid=Array.from({length:257**2},(_,i)=>sourcePoint(offset,i%257,Math.floor(i/257)));
  assert(grid.every(([u,v])=>u>=0&&u<width&&v>=0&&v<height));
  const cross=([x,y],[a,b],[c,d])=>(a-x)*(d-y)-(c-x)*(b-y);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const i=x+y*257,a=grid[i],b=grid[i+1],c=grid[i+258],d=grid[i+257];
    assert(Math.min(cross(a,b,d),cross(b,c,a),cross(c,d,b),cross(d,a,c))>0,'Fold at '+[x,y]);
  }
}
console.log('Portrait landmarks, source bounds and cell orientation verified.');
// The two views come from one field. Test independent Fourier projections of
// the recorded data, including the samples precisely on the split radius.
for(const target of ['hybrid','pets']){
  const g=m.create(64),signal=sigma=>acq.imageFormation(g,{target,sigma}).clean;
  const split=a=>{
    const pass=high=>g.frequency(a,0,g.n,g.plane((x,y,i)=>Number((g.radial[i]>=acq.splitRadius)===high))).out;
    const low=pass(false),high=pass(true);
    equal(a,low.map((v,i)=>v+high[i]));
    const mean=sum(low)/low.length,centred=low.map(v=>v-mean);
    return {low:sq(centred),high:sq(high)};
  };
  const sharp=split(signal(0)),blurred=split(signal(2));
  assert(sharp.high>sharp.low*.2);
  assert(blurred.high<sharp.high*.1);
  assert(blurred.low>sharp.low*.5);
  console.log(target,'bands recombine within numerical tolerance. Contrast power retained',
    {low:blurred.low/sharp.low,high:blurred.high/sharp.high});
}
