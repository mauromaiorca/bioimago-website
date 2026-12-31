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

// The CSVs are generated with independent Python code from the original FCSV files.
const mri=path.join(dir,'mri'),data=require(path.join(mri,'data.js')),geometry=require(path.join(mri,'model.js'));
const csv=name=>fs.readFileSync(path.join(mri,name+'.csv'),'utf8').trim().split('\n').slice(1).map(s=>s.split(','));
const near=(x,y)=>assert(Math.abs(x-y)<1e-8,x+' != '+y);
const rows=csv('distances'),coords=csv('landmarks');
assert.equal(coords.length,256);
assert.equal(rows.length,576);
let count=0;
for(const [key,tmpl] of Object.entries(data.templates)){
  const sheets={};
  for(const [plane,levels] of Object.entries(tmpl.levels)){
    const sheet=fs.readFileSync(path.join(mri,key+'-'+plane+'.png'));
    sheets[plane]=[sheet.readUInt32BE(16),sheet.readUInt32BE(20)];
    assert.deepEqual(sheets[plane],[data.size*data.columns,data.size*Math.ceil(levels.length/data.columns)]);
  }
  assert.equal(Object.keys(tmpl.marks).length,32);
  for(const [n,pts] of Object.entries(tmpl.marks)){
    const match=r=>r[0]===tmpl.name&&r[1]===n;
    assert.deepEqual(pts,coords.filter(match).map(c=>c.slice(4).map(Number)));
    for(const mode of ['single','means']){
      const r=geometry.compare(pts,mode,2), expected=rows.filter(a=>match(a)&&a[3]===mode);
      for(const plane of ['coronal','sagittal'])for(const zoom of [true,false]){
        const fixed=geometry.tile(data,key,plane,r.focus,r.focus,zoom);
        for(const pt of pts){
          const projected=geometry.tile(data,key,plane,pt,r.focus,zoom);
          const [h,v]=data.axes[plane];
          near((projected.x-fixed.x)*fixed.side,pt[h]-r.focus[h]);
          near((fixed.y-projected.y)*fixed.side,pt[v]-r.focus[v]);
        }
      }
      assert.equal(r.pairs.length,mode==='single'?6:3);
      assert.equal(r.pairs.length,expected.length);
      near(r.parts.reduce((s,x)=>s+x,0),1);
      const values=expected.map(x=>+x[6]).sort((a,b)=>a-b);
      near(r.mean,values.reduce((s,x)=>s+x,0)/values.length);
      near(r.median,mode==='single'?(values[2]+values[3])/2:values[1]);
      near(r.rate,values.filter(d=>d>2).length/values.length);
      r.pairs.forEach((p,i)=>{
        count++;
        const row=expected[i];
        assert.deepEqual(p.groups,row.slice(4,6));near(p.d,+row[6]);
        p.delta.forEach((x,j)=>near(x,+row[7+j]));
        assert(p.d<8);
        for(const plane of Object.keys(data.axes))for(const point of [p.a,p.b])for(const zoom of [true,false]){
          const t=geometry.tile(data,key,plane,point,r.focus,zoom);
          const [w,h]=sheets[plane];
          assert(t.sx>=0&&t.sy>=0&&t.sx+t.side<=w&&t.sy+t.side<=h);
          assert(t.x>0&&t.x<1&&t.y>0&&t.y<1);
          assert(Math.abs(point[data.axes[plane][2]]-t.level)<=.50000001);
        }
      });
    }
  }
}
assert.equal(count,576);
const first=data.templates['6'].marks[15],baseline=geometry.compare(first,'single',2);
assert.equal(baseline.median.toFixed(2),'3.45');
assert.equal(baseline.mean.toFixed(2),'3.79');
assert.equal(baseline.count,5);
assert.equal(Math.round(baseline.parts[1]*100),74);
const a=geometry.tile(data,'6','coronal',first[0],baseline.focus,false);
assert.equal(a.level,2);near(a.x,.5+15.322/201);near(a.y,.5-(25.219-18)/201);
const tied=geometry.compare([[0,0,0],[0,2,0],[2,0,0],[2,2,0]],'single',2);
assert.equal(tied.count,2);near(tied.median,2);
assert.throws(()=>geometry.compare(first,'bad',2),RangeError);
console.log('MRI · 256 coordinates, 576 comparisons, all three planes, both magnifications and training optima verified.');
