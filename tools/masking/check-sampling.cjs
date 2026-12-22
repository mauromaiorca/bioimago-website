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
  return {$,go,choose,verify};
}

const saved=new Map(),storage={
  getItem:key=>saved.get(key)??null,setItem:(key,v)=>saved.set(key,v),removeItem:key=>saved.delete(key)
};
const lab=openLab(storage);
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
