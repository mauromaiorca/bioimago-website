/* node tools/registration/check-interaction.cjs [path to extracted BML-003]
   Requires linkedom for simulated DOM events. No network or browser access. */
'use strict';
const {parseHTML}=require('linkedom'),vm=require('node:vm'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const lab=path.resolve(__dirname,'../../site/methods-lab');

async function load(dir,hash,search=''){
  const {document,window}=parseHTML(fs.readFileSync(path.join(dir,'index.html'),'utf8'));
  Object.defineProperty(window.HTMLSelectElement.prototype,'value',{
    get(){return this._value??(this.querySelector('option[selected]')||this.querySelector('option')).getAttribute('value');},
    set(v){this._value=String(v);},configurable:true
  });
  const canvas=window.HTMLCanvasElement.prototype;
  canvas.getContext=function(){
    return {createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},
      putImageData:im=>{this.bitmap=Buffer.from(im.data);}};
  };
  canvas.toBlob=function(f,type){f(new Blob([this.bitmap],{type}));};
  const events={},location={protocol:'https:',hash,search};
  let blob;
  // The headless DOM has no image decoder. Exercise UI state while the slices are pending.
  const context=vm.createContext({document,location,console,URLSearchParams,Blob,Image:class {},setTimeout:f=>f(),
    addEventListener:(k,f)=>{events[k]=f;},
    URL:{createObjectURL:b=>{blob=b;return 'blob:test';},revokeObjectURL(){}}});
  context.window=context;
  function run(node){
    const filename=path.resolve(dir,node.getAttribute('src').split('?')[0]);
    vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
  }
  const append=document.head.appendChild.bind(document.head);
  document.head.appendChild=node=>{
    append(node);
    if(node.nodeName==='SCRIPT'){run(node);node.onload();}
    return node;
  };
  for(const s of [...document.querySelectorAll('script[src]')])run(s);
  await new Promise(resolve=>setImmediate(resolve));
  const $=id=>document.getElementById(id);
  const event=(el,name,props={})=>el.dispatchEvent(Object.assign(new window.Event(name),props));
  const click=id=>{assert($(id)&&!$(id).closest('[hidden]')&&!$(id).disabled,'Missing/hidden control '+id);$(id).click();};
  const change=(id,v,name='input')=>{$(id).value=String(v);event($(id),name);};
  const save=async id=>{click(id);return JSON.parse(await blob.text());};
  const go=id=>{location.hash='#'+id;events.hashchange();};
  return {$,click,event,change,save,go,location,blob:()=>blob,text:id=>$(id).textContent};
}

async function test(dir,online){
  const {$,click,event,change,save,go,location,blob,text}=await load(dir,'#landmarks');
  assert(!$('reg-interactive').hidden);
  const pixels=()=>$('reg-result').bitmap,initial=pixels();
  assert.equal(initial.length,256*256*4);
  click('reg-eye');
  const moved=pixels();
  assert(!initial.equals(moved));
  click('reg-compare');assert(initial.equals(pixels()));
  click('reg-compare');assert(moved.equals(pixels()));
  click('reg-centre');assert(initial.equals(pixels()));
  const handle=$('reg-handles').children[1];
  assert.equal($('reg-handles').children.length,8);
  $('reg-stage').getBoundingClientRect=()=>({width:512,height:512});
  handle.setPointerCapture=()=>{};
  for(const [name,x,y] of [['pointerdown',10,20],['pointermove',36,32],['pointerup',36,32],['pointermove',61,100]]){
    event(handle,name,{button:0,pointerId:42,clientX:x,clientY:y});
  }
  assert.equal(text('reg-x-value'),'+13 px');assert.equal(text('reg-y-value'),'+6 px');
  event(handle,'keydown',{key:'ArrowLeft',shiftKey:true});assert.equal(text('reg-x-value'),'+8 px');
  event(handle,'keydown',{key:'Home'});assert(initial.equals(pixels()));
  change('reg-point',3,'change');change('reg-y',-6);change('reg-x',5);
  assert.equal(text('reg-rms'),'2.76 px');
  $('reg-grid').checked=true;event($('reg-grid'),'change');
  assert(!$('reg-mesh').classList.contains('reg-off')&&$('reg-lines').getAttribute('d').length>0);
  const portrait=pixels();
  click('reg-animals');const animals=pixels();click('reg-shift');const shifted=pixels();
  assert(!animals.equals(shifted));
  click('reg-human');assert(portrait.equals(pixels()));
  click('reg-animals');assert(shifted.equals(pixels()));
  change('reg-sigma',2);assert(!shifted.equals(pixels()));
  click('reg-png');assert.equal(blob().type,'image/png');
  assert(shifted.equals(Buffer.from(await blob().arrayBuffer())));
  const draft=await save('reg-save');
  assert.equal(draft.registration.pair,'pets');assert.equal(draft.registration.previewBlurPx,2);
  go('local');click('weight-a');
  assert.equal(text('fit-error'),'0.00 px');assert.equal(text('test-b'),'7.00 px');
  click('weight-both');go('validate');
  assert.equal(text('linear-test'),'0.00');assert.equal(text('global-test'),'3.00');
  click('bend-3');assert.equal(text('linear-test'),'3.00');assert.equal(text('global-test'),'0.00');
  go('landmarks');change('reg-sigma',0);assert(shifted.equals(pixels()));
  click('reg-apply');
  assert(location.href.endsWith('bml-002/?landmarks=pets.'+draft.registration.moving.flat().join('.')+'#context'));
  click('reg-reset');assert(animals.equals(pixels()));
  go('mri');
  const marks=()=>[text('mri-reader-a'),text('mri-reader-b')];
  assert.deepEqual(marks(),['Mark 1','Mark 2']);
  assert.equal(text('mri-first'),'Marks 1 & 2');
  assert.match(text('mri-why'),/^Marks 1 and 2 /);
  assert.equal(text('mri-gap'),'6.87 mm');assert.equal(text('mri-outcome'),'Review · false alarm');
  assert.equal(text('mri-optimum'),'83.3%');assert.equal(text('mri-count'),'5 of 6');
  const levels=()=>[text('mri-a-slice'),text('mri-b-slice')], fixed=levels();
  click('mri-last');assert.equal(text('mri-gap'),'1.58 mm');assert.equal(text('mri-outcome'),'Pass');
  assert.deepEqual(levels(),fixed);
  assert.deepEqual(marks(),['Mark 3','Mark 4']);
  assert.equal(text('mri-last'),'Marks 3 & 4');
  assert.match(text('mri-why'),/^Marks 3 and 4 /);
  click('mri-copy');assert.deepEqual(marks(),['Mark 1','Same position']);assert.equal(text('mri-gap'),'0 mm');assert.equal(text('mri-count'),'5 of 6');
  click('mri-separate');assert.equal(levels()[0],levels()[1]);
  click('mri-first');assert.deepEqual(levels(),['y = 2 mm','y = 8 mm']);
  click('mri-overlay');assert.deepEqual(levels(),fixed);
  change('mri-threshold',7);assert.equal(text('mri-outcome'),'Pass');assert.equal(text('mri-optimum'),'0.0%');
  change('mri-loss','mse','change');assert.equal(text('mri-optimum'),'3.79 mm');
  change('mri-loss','mae','change');assert.equal(text('mri-optimum'),'3.45 mm');
  change('mri-mode','means','change');assert.equal($('mri-pairs').children.length,3);
  assert.equal(text('mri-copy'),'Mean 1+2 twice');
  assert.deepEqual(marks(),['Mean of marks 1 & 2','Mean of marks 3 & 4']);
  click('mri-reset');assert.equal(text('mri-copy'),'Mark 1 twice');assert.equal(text('mri-count'),'5 of 6');assert.equal(text('mri-optimum'),'83.3%');
  change('mri-id',19,'change');assert.equal(text('mri-count'),'0 of 6');
  console.log('Verified fixed MRI views, annotator labels, copied mark, thresholds, training labels and reset.');
  if(online){
    const query=new URL(location.href,'https://bioimago.eu/methods-lab/bml-003/').search;
    const dest=path.join(lab,'bml-002');
    const two=await load(dest,'#context',query);
    assert.equal(two.$('target').value,'pets');
    assert(!two.$('reg-notice').hidden);
    assert(shifted.equals(two.$('hybrid-original').bitmap));
    two.$('coarse').checked=true;two.event(two.$('coarse'),'change');
    two.go('mask');
    const report=await two.save('save');
    assert.equal(report.grid,16);
    const {previewBlurPx,...geometry}=draft.registration;
    assert.deepEqual(report.registration,geometry);
    two.go('context');two.click('restore-alignment');
    assert(two.$('reg-notice').hidden);assert(animals.equals(two.$('hybrid-original').bitmap));
    const reset=await two.save('save');
    assert(!reset.registration);assert.equal(reset.grid,16);
    const bad=await load(dest,'#context','?landmarks=pets'+'.15'.repeat(16));
    assert(!bad.$('import-error').hidden&&!bad.$('ms-interactive').hidden);
    console.log('Transfer to BML-002, resampling, mask, export, restoration and invalid input recovery verified.');
  }
  console.log('Verified pointer and keyboard edits, pair drafts, comparisons, controls, exports and validation in '+path.basename(dir));
}
(async()=>{
  await test(path.join(lab,'bml-003'),true);
  for(const dir of process.argv.slice(2))await test(path.resolve(dir),false);
})().catch(err=>{console.error(err);process.exitCode=1;});
