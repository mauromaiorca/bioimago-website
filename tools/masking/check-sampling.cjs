/* Optional DOM regression test. Requires linkedom only on the development machine. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
const root=path.resolve(process.argv[2]||path.join(__dirname,'../../site/methods-lab/bml-002'));

function openLab(storage,hash='#context'){
  const {document,window}=parseHTML(fs.readFileSync(path.join(root,'index.html'),'utf8'));
  const $=id=>document.getElementById(id);
  // Supply native select and canvas behaviours missing in the DOM test double.
  Object.defineProperty(window.HTMLSelectElement.prototype,'value',{
    get(){return this.selection??this.querySelector('option').getAttribute('value');},
    set(v){this.selection=String(v);},configurable:true
  });
  window.HTMLCanvasElement.prototype.getContext=function(){
    return {
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
      putImageData:im=>{this.bitmap=im.data.slice();}
    };
  };
  const events={},context=vm.createContext({
    document,location:{hash},localStorage:storage,addEventListener:(name,fn)=>{events[name]=fn;}
  });
  context.window=context;
  for(const s of document.querySelectorAll('script[src]')){
    const filename=s.getAttribute('src').split('?')[0];
    vm.runInContext(fs.readFileSync(path.join(root,filename),'utf8'),context,{filename});
  }
  const go=name=>{context.location.hash='#'+name;events.hashchange();};
  const choose=id=>$(id).dispatchEvent(new window.Event('change'));
  const slide=(id,v)=>{$(id).value=String(v);$(id).dispatchEvent(new window.Event('input'));};
  function verify(n,expected){
    assert.equal($('mask').getAttribute('aria-current'),'step');
    assert.equal($('draw').childElementCount,n*n);
    assert.equal($('draw').style.getPropertyValue('--side'),String(n));
    assert($('mask-grid-size').textContent.includes(n+' × '+n+' · '+128/n+' Å/px'));
    for(const id of ['focus-image','inspect-image','mask-recording']){
      assert.equal($(id).width,n);assert.equal($(id).height,n);
      assert.deepEqual($(id).bitmap,expected);
    }
    assert.equal($('weighted-image-pixels').width,n);
    assert.equal($('weight-image-pixels').width,n);
  }
  return {$,go,choose,slide,verify};
}

const saved=new Map(),storage={
  getItem:key=>saved.get(key)??null,setItem:(key,v)=>saved.set(key,v),removeItem:key=>saved.delete(key)
};
const lab=openLab(storage);
assert(!lab.$('choose-binary'));
assert.deepEqual([...lab.$('target').querySelectorAll('option')].map(el=>el.getAttribute('value')),['detail','vase','duck','hybrid','pets']);
assert.deepEqual(['context','inspection','mask','morphology','soft-edge','frequency','correlation'].map(id=>lab.$(id).textContent),
  ['01 Image formation','02 Preprocessing','03 Spatial masking','04 Mask morphology','05 Mask soft edges','06 Frequency masks','07 FRC & FSC']);
for(const [id,n] of [['fine',64],['standard',32],['coarse',16]]){
  lab.go('context');lab.choose(id);
  for(const preset of ['et-example','tem-example']){
    lab.$(preset).click();lab.$('new-noise').click();
    const recorded=lab.$('focus-image').bitmap.slice();
    lab.go('inspection');lab.go('mask');lab.verify(n,recorded);
    lab.$('reset-mask').click();lab.verify(n,recorded);
    lab.go('morphology');lab.go('mask');lab.verify(n,recorded);
  }
  const reopened=openLab(storage,'#mask');
  reopened.verify(n,lab.$('focus-image').bitmap);
  assert(reopened.$(id).checked);
}
lab.go('context');lab.$('reset-context').click();
assert.equal(saved.size,0);
const reset=openLab(storage,'#mask');
reset.verify(32,lab.$('focus-image').bitmap);
const blocked=openLab(undefined);
blocked.choose('coarse');blocked.go('mask');blocked.verify(16,blocked.$('focus-image').bitmap);
console.log('Sampling and recorded pixels preserved through both presets, masking, reload and reset.');
// The original stays on the left. The editor follows only the working image.
lab.go('context');lab.$('compare-wedge').click();
assert.deepEqual(lab.$('focus-image').bitmap,lab.$('recon-view').bitmap);
assert.notDeepEqual(lab.$('full-view').bitmap,lab.$('recon-view').bitmap);
lab.$('compare-wedge').click();lab.go('inspection');
const original=lab.$('inspect-image').bitmap.slice();
const median=width=>{lab.$('median').value=width;lab.choose('median');};
median(3);
const filtered=lab.$('processed-image').bitmap.slice();
assert.notDeepEqual(filtered,original);
median(5);median(3);
assert.deepEqual(lab.$('processed-image').bitmap,filtered);
lab.$('invert').click();
const inverted=lab.$('processed-image').bitmap.slice();
assert.notDeepEqual(inverted,filtered);
assert.deepEqual(lab.$('inspect-image').bitmap,original);
lab.go('mask');
assert.deepEqual(lab.$('mask-recording').bitmap,inverted);
const resumed=openLab(storage,'#mask');
assert.deepEqual(resumed.$('mask-recording').bitmap,inverted);
assert.deepEqual(resumed.$('focus-image').bitmap,original);
resumed.go('inspection');resumed.$('invert').click();
assert.deepEqual(resumed.$('processed-image').bitmap,filtered);
resumed.$('reset-processing').click();resumed.go('mask');
resumed.verify(32,original);
assert.equal(saved.size,0);
console.log('Reconstruction comparison and non-destructive processing through masking and reload verified.');
const figure=openLab(storage,'#choose-vase');
assert.equal(figure.$('target').value,'vase');
assert.equal(figure.$('choose-vase').getAttribute('aria-pressed'),'true');
assert(!figure.$('two-readings').hidden&&figure.$('disc-demo').hidden);
assert(!figure.$('reading-reveal').hasAttribute('open'));
const vase=figure.$('focus-image').bitmap.slice();
for(const id of ['thumb-vase','reading-image','reference','focus-image']){
  const canvas=figure.$(id),n=canvas.width;
  for(let i=0;i<n;i++)for(const p of [i,n*n-1-i,i*n,i*n+n-1]){
    assert(canvas.bitmap.slice(p*4,p*4+4).every(v=>v===255));
  }
}
figure.go('mask');figure.verify(32,vase);
figure.$('meaning-one').click();
const shape=figure.$('weight-image-pixels').bitmap.slice();
figure.$('meaning-two').click();
const faces=figure.$('weight-image-pixels').bitmap.slice();
assert.notDeepEqual(shape,faces);
assert.deepEqual(faces,vase);
shape.forEach((v,i)=>{if(i%4!==3)assert(Math.abs(v+faces[i]-255)<=1);});
figure.go('context');figure.$('choose-duck').click();
const sketch=figure.$('focus-image').bitmap.slice();
assert.notDeepEqual(sketch,vase);assert.equal(figure.$('target').value,'duck');
figure.go('mask');figure.verify(32,sketch);
figure.$('meaning-one').click();
const beak=figure.$('weight-image-pixels').bitmap.slice();
figure.$('meaning-two').click();
assert.deepEqual(figure.$('weight-image-pixels').bitmap,beak);
assert(figure.$('semantic-result').textContent.includes('140.0'));
openLab(storage,'#mask').verify(32,sketch);
figure.go('context');figure.$('choose-vase').click();figure.go('mask');
assert.deepEqual(figure.$('weight-image-pixels').bitmap,faces);
figure.go('context');figure.$('choose-detail').click();
assert(figure.$('two-readings').hidden&&!figure.$('disc-demo').hidden);
assert.equal(figure.$('focus-image').width,32);
assert.equal(figure.$('target').value,'detail');
const direct=openLab(storage,'#choose-duck');
assert.equal(direct.$('target').value,'duck');
assert.deepEqual(direct.$('focus-image').bitmap,sketch);
console.log('Direct links, figure choices, separate masks, shared box and restoration verified.');
const portrait=openLab(storage,'#choose-hybrid');
const {$,go,slide}=portrait;
assert.equal($('target').value,'hybrid');
assert(!$('hybrid-demo').hidden&&$('two-readings').hidden&&$('disc-demo').hidden);
assert.equal($('focus-image').width,32);
const originalPortrait=$('hybrid-original').bitmap.slice();
assert.deepEqual(originalPortrait,$('reference').bitmap);
$('et-example').click();
$('portrait-sharp').click();
assert.equal($('focus-image').width,64);
assert.equal($('blur').value,'0');
assert.equal($('acq-wedge-x').value,'0');
const sharp=$('hybrid-record').bitmap.slice();
assert.deepEqual(sharp,$('focus-image').bitmap);
$('portrait-blur').click();
const blurred=$('hybrid-record').bitmap.slice();
assert.notDeepEqual(blurred,sharp);
assert.equal($('blur').value,'2');
assert.deepEqual(originalPortrait,$('hybrid-original').bitmap);
go('mask');portrait.verify(64,blurred);
assert($('semantic-masks').hidden);
go('context');slide('hybrid-blur',0);
assert.deepEqual(sharp,$('focus-image').bitmap);
slide('blur',2);assert.equal($('hybrid-blur').value,'2');
assert.deepEqual(blurred,$('hybrid-record').bitmap);
openLab(storage,'#mask').verify(64,blurred);
go('context');$('portrait-sharp').click();go('frequency');
assert(!$('portrait-bands').hidden&&!$('portrait-low').disabled);
$('portrait-low').click();
const passed=()=>[...$('freq-grid').children].map(el=>el.getAttribute('aria-pressed')==='true');
const low=passed();
$('portrait-high').click();
assert(passed().every((v,i)=>v!==low[i]));
assert(low[32*64+45]&&!low[32*64+46]);
go('context');$('portrait-coarse').click();
assert.equal($('focus-image').width,32);
assert.equal($('blur').value,'0');
go('frequency');assert($('portrait-low').disabled&&$('portrait-high').disabled);
go('context');$('choose-vase').click();
assert($('hybrid-demo').hidden&&!$('two-readings').hidden);
assert.deepEqual($('focus-image').bitmap,vase);
console.log('Full white field, hybrid controls, synchronized recording, reload and complementary frequency bands verified.');
go('mask');$('meaning-two').click();
go('context');portrait.choose('coarse');$('choose-hybrid').click();
$('portrait-sharp').click();$('choose-vase').click();go('mask');
assert.equal($('meaning-two').getAttribute('aria-pressed'),'true');
assert($('semantic-result').textContent.includes('4096'));
assert.deepEqual($('weight-image-pixels').bitmap,$('focus-image').bitmap);
go('context');portrait.choose('coarse');go('mask');
$('clear').click();$('draw').firstElementChild.click();
assert.equal($('meaning-two').getAttribute('aria-pressed'),'false');
go('context');portrait.choose('fine');go('mask');
const edited=$('weight-image-pixels').bitmap;
assert(edited[0]>0&&edited[4*3]>0&&edited[4*4]===0&&edited[4*64*4]===0);
console.log('Changing pitch reintegrates a preset from the fine field and keeps a manual edit intact.');
const animals=openLab(storage,'#choose-pets');
const pet=animals.$;
assert.equal(pet('target').value,'pets');
assert.equal(pet('alignment').value,'50');
assert(!pet('hybrid-demo').hidden&&pet('human-inputs').hidden&&!pet('animal-inputs').hidden);
pet('portrait-sharp').click();
const cat=pet('focus-image').bitmap.slice();
assert.notDeepEqual(cat,sharp);
animals.slide('alignment',25);
assert.equal(pet('split-images').style.getPropertyValue('--divider'),'25%');
assert.deepEqual(pet('focus-image').bitmap,cat);
assert.deepEqual(pet('hybrid-original').bitmap,pet('reference').bitmap);
pet('portrait-blur').click();
const dog=pet('focus-image').bitmap.slice();
assert.notDeepEqual(dog,cat);
assert.deepEqual(pet('hybrid-record').bitmap,dog);
animals.go('mask');animals.verify(64,dog);
animals.go('context');pet('choose-hybrid').click();
assert.deepEqual(pet('focus-image').bitmap,blurred);
assert.equal(pet('alignment').value,'56');
assert.equal(pet('split-images').style.getPropertyValue('--divider'),'56%');
assert(pet('animal-inputs').hidden&&!pet('human-inputs').hidden);
pet('choose-pets').click();assert.deepEqual(pet('focus-image').bitmap,dog);
animals.go('mask');pet('clear').click();
animals.go('context');pet('choose-hybrid').click();animals.go('mask');
assert(pet('weight-image-pixels').bitmap.some((v,i)=>i%4!==3&&v>0));
animals.go('context');pet('choose-pets').click();animals.go('mask');
assert(pet('weight-image-pixels').bitmap.every((v,i)=>i%4===3||v===0));
const oldSettings={n:16,target:'binary',sigma:0,sd:0,defocus:0,wedgeX:0,seed:42};
const old=openLab({getItem:()=>JSON.stringify(oldSettings)},'#choose-binary');
assert.equal(old.$('target').value,'detail');
assert.equal(old.$('focus-image').width,16);
const codes=new Set(old.$('focus-image').bitmap.filter((_,i)=>i%4===0));
assert.deepEqual([...codes],[0,170]);
old.go('inspection');old.slide('level',.25);old.$('invert').click();
assert.equal(Number(old.$('level').value),1.25);
console.log('Pet and portrait alignment controls, separate masks, legacy settings and vessel inversion verified.');
