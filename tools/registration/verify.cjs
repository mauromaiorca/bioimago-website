/* node tools/registration/verify.cjs or node verify.cjs inside the extracted ZIP */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const offline=fs.existsSync(path.join(__dirname,'study.js'));
const dir=offline?__dirname:path.resolve(__dirname,'../../site/methods-lab/bml-003');
const reg=require(path.join(dir,'registration.js')),fit=require(path.join(dir,'study.js'));
const refs=offline?null:require(path.join(dir,'../bml-002/reference-fields.js'));
const idx=([x,y])=>x+256*y;
for(const pair of ['hybrid','pets']){
  const start=reg.original(pair),source=reg.sources(pair),baseline=reg.render(pair,start);
  assert(reg.valid(pair,start));
  assert.equal(reg.rms(pair,start),0);
  assert.deepEqual(baseline.moving,source.far);
  if(refs)assert.deepEqual(baseline.hybrid,refs[pair]);
  assert(!reg.valid(pair,start.slice(1)));
  assert(!reg.valid(pair,start.map(([x,y])=>[x+37,y])));
  assert(!reg.valid(pair,start.map(([x,y])=>[x,NaN])));
  const scenarios=[start.map(([x,y])=>[x+14,y-6])];
  for(let i=0;i<start.length;i++){
    const [x,y]=start[i],p=reg.move(pair,start,i,x-7,y+5);
    assert(reg.valid(pair,p));
    assert.deepEqual(p[i],[x-7,y+5]);
    assert.deepEqual(reg.move(pair,p,i,x,y),start);
    scenarios.push(p,reg.move(pair,start,i,0,255));
  }
  for(const points of scenarios){
    const moving=reg.warp(pair,points);
    assert.equal(moving.filter(Number.isFinite).length,65536);
    assert(moving.every(v=>v>=0&&v<=1.00000000001));
    points.forEach((p,i)=>assert.equal(moving[idx(p)],source.far[idx(start[i])]));
    for(const pos of [0,127,255,255*256,65535])assert.equal(moving[pos],source.far[pos]);
  }
  const trial=reg.render(pair,scenarios[0]);
  assert.notDeepEqual(trial.hybrid,baseline.hybrid);
  assert.deepEqual(reg.render(pair,start).hybrid,baseline.hybrid);
  assert.notDeepEqual(reg.blur(trial.hybrid,4),trial.hybrid);
}
for(let i=0;i<=100;i++){
  const w=i/100,f=fit(w);
  assert(Math.abs(f.fit-8*Math.sqrt(w*(1-w)))<1e-10);
  assert(Math.abs(f.global-Math.hypot(f.d-6,3))<1e-10);
}
assert.equal(fit(0).errorB,7);assert.equal(fit(1).errorA,7);
assert.equal(fit(.5).linear,0);assert.equal(fit(.5,3).linear,3);assert.equal(fit(.5,3).global,0);
console.log('BML-003 · both hybrids, interpolation, bounded motion, restoration and independent target errors verified.');
