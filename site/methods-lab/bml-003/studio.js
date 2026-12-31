/* BML-003 · BioImago Methods Lab */
(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const listen=(id,f,event='click')=>$(id).addEventListener(event,f);
  const set=(id,v)=>{$(id).textContent=v;};
  function plot(canvas,data){
    canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d'),im=ctx.createImageData(256,256);
    for(let i=0;i<data.length;i++){
      const p=4*i;
      im.data[p]=im.data[p+1]=im.data[p+2]=255*data[i];
      im.data[p+3]=255;
    }
    ctx.putImageData(im,0,0);
  }
  const lab=$('reg-interactive').dataset.formation;
  const editor=window.BMLRegistrationEditor({
    draw:(id,values)=>plot($(id),values),
    apply:(pair,points)=>{
      const params=[pair,...points.flat()].join('.');
      location.href=lab+'?landmarks='+params+'#context';
    }
  });
  function save(blob,name){
    const a=document.createElement('a'),url=URL.createObjectURL(blob);
    a.href=url;a.download='BML-003-'+name;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
  }
  listen('reg-png',()=>{
    const {pair,moving}=editor.export();
    const canvas=document.createElement('canvas');
    plot(canvas,window.BMLRegistration.render(pair,moving).hybrid);
    canvas.toBlob(b=>save(b,pair+'.png'),'image/png');
  });
  listen('reg-save',()=>{
    const settings=editor.export();
    const credit=settings.pair==='pets'?'AI-generated cat and Labrador, BioImago Methods Lab':
      'Albert Einstein, Harris & Ewing Studio, Smithsonian NPG, CC0 1.0, https://www.si.edu/object/albert-einstein%3Anpg_S_NPG.84.288. Marilyn Monroe, Korea, 1954, USMC Archives, Robert H. McKinley Collection, https://www.flickr.com/photos/usmcarchives/6780274176/ CC BY 2.0 https://creativecommons.org/licenses/by/2.0/. Cropped, registered, greyscale, deformed and Fourier filtered.';
    const doc={version:'1.0.1',credit,registration:settings,maskWeightB:Number($('reg-weight').value)/100,bendPx:Number($('reg-bend').value)};
    save(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}),settings.pair+'.json');
  });
  const svg=(label,content)=>'<svg viewBox="0 0 480 258" role="img" aria-label="'+label+'" xmlns="http://www.w3.org/2000/svg">'+content+'</svg>';
  const label=(x,y,v,c='white',align='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+align+'" fill="'+c+'">'+v+'</text>';
  const line=(x,y,u,v,c,width=2)=>'<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+c+'" stroke-width="'+width+'"/>';
  const ring=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="7" stroke-width="3" stroke="#ffbf61" fill="none"/>';
  const spot=(x,y,err)=>line(x-6,y,x+6,y,'#7ef1e3',3)+line(x,y-6,x,y+6,'#7ef1e3',3)+ring(x+err*6,y);
  const card=(x,w,name)=>'<rect x="'+x+'" y="12" width="207" height="164" rx="6" fill="#6ff3de" fill-opacity="'+w*.33+'"/>'+
    label(x+104,40,name+' · '+Math.round(w*100)+'%');
  function graphs(){
    const w=Number($('reg-weight').value)/100,t=Number($('reg-bend').value);
    const m=window.BMLFit(w,t);
    const {fit,d,errorA,errorB}=window.BMLFit(w);
    const fmt=x=>x.toFixed(2),px=x=>fmt(x)+' px';
    set('weight-value',Math.round(w*100)+'%');
    for(const [id,value] of Object.entries({'fit-error':fit,'fit-shift':d,'test-a':errorA,'test-b':errorB}))set(id,px(value));
    const centres=[60,420],y=v=>214-13*v;
    $('reg-field').innerHTML=svg('Fitting weights and residual displacements after one translation',
      card(16,1-w,'Group A')+card(257,w,'Group B')+
      [0,1].map(j=>{
        const x=centres[j],s=j?10:2;
        return spot(x,68,s-d)+spot(x,110,s-d)+spot(x,159,s-d)+
          spot(j?375:105,199,(j?9:3)-d)+label(j?375:105,235,'Test '+(j?'B':'A'),'#ffd082');
      }).join(''));
    set('fit-reading',fit<.01?'One region fits exactly. The other test target still misses by 7 px.':
      errorA===errorB?'Both test errors are 3 px. Give a single group all the weight to see what the fit score misses.':
      'The correction favours group '+(w<.5?'A':'B')+'. Inspect the withheld targets before deciding whether the shift is useful.');
    set('bend-value',(t>0?'+':'')+t+' px');
    $('reg-plot').innerHTML=svg('Translation, linear field and withheld displacements',
      [0,4,8,12].map(v=>line(45,y(v),442,y(v),'#536674',1)+label(28,y(v)+5,v)).join('')+
      label(50,20,'Displacement (px)','#ccdde5','start')+label(60,242,'A')+label(420,242,'B')+
      line(60,y(d),420,y(d),'#eee',3)+line(60,y(2),420,y(10),'#72e5d7',3)+
      ring(105,y(m.a))+ring(375,y(m.b)));
    set('global-fit',fmt(fit));set('global-test',fmt(m.global));set('linear-test',fmt(m.linear));
    set('validation-setting','B weight '+Math.round(100*w)+'% · translation '+px(d)+'. Test targets moved by '+m.a+' and '+m.b+' px.');
    set('validation-text',Math.abs(m.linear-m.global)<1e-8?'The two corrections tie at the test targets.':
      m.linear<m.global?'The linear correction has lower test error. Change the hidden motion while leaving the fit untouched.':
      'The translation has lower test error, even though the linear field fits both control groups perfectly.');
    for(const [id,value] of [['weight-a',0],['weight-both',.5],['weight-b',1]])$(id).setAttribute('aria-pressed',String(w===value));
    for(const [id,value] of [['bend-0',0],['bend-3',3]])$(id).setAttribute('aria-pressed',String(t===value));
  }
  for(const [id,v] of [['weight-a',0],['weight-both',50],['weight-b',100],['bend-0',0],['bend-3',3]])listen(id,()=>{
    $(id.startsWith('bend')?'reg-bend':'reg-weight').value=v;graphs();
  });
  for(const id of ['reg-weight','reg-bend'])listen(id,graphs,'input');
  let mriReady=false;
  const pages=['landmarks','local','validate','mri'];
  function route(){
    const hash=location.hash.slice(1);
    const note=hash==='training'||hash==='mri-sources';
    const page=note?'mri':pages.includes(hash)?hash:'landmarks';
    for(const id of pages){
      $('experiment-'+id).hidden=page!==id;
      if(id===page)$(id).setAttribute('aria-current','step');
      else $(id).removeAttribute('aria-current');
    }
    if(page==='landmarks')editor.open(hash==='animals'?'pets':hash==='portraits'?'hybrid':null);
    else if(page==='mri'){
      if(!mriReady){
        window.BMLMRIViewer();
        mriReady=true;
      }
    }else graphs();
    $('reg-interactive').hidden=false;
    if(note)$(hash).scrollIntoView({block:'start',behavior:'instant'});
  }
  window.addEventListener('hashchange',route);
  route();
})();
