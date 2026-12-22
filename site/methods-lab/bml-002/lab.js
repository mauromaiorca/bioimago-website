/* BML-002 · Bioimago Methods Lab. See LICENSE-MIT.txt. */
(()=>{
  'use strict';
  const m=window.BML2,{n,size,model,sum,times,plane}=m;
  const $=id=>document.getElementById(id),val=id=>$(id).value,num=id=>Number(val(id));
  const set=(id,v)=>{$(id).value=String(v);},text=(id,v)=>{$(id).textContent=v;};
  const on=(id,fn,event='click')=>$(id).addEventListener(event,fn);
  const watch=(ids,fn)=>ids.split(' ').forEach(id=>on(id,fn,$(id).tagName==='INPUT'?'input':'change'));
  const pressed=(id,b)=>$(id).setAttribute('aria-pressed',String(b));
  const fmt=(x,d=2)=>x==null?'—':(Math.abs(x)<.5*10**(-d)?0:x).toFixed(d);
  const pct=x=>x==null?'—':fmt(100*x,1)+'%',clamp=x=>Math.min(1,Math.max(0,x));
  const pitch=()=>num('pitch'),rate=x=>fmt(x/(n*pitch()))+' cycles/µm';
  const pages=['context','mask','morphology','frequency','correlation'];
  let page='',mask=m.preset('soft'),preview,seed=42,trial=42,idx=8*n+7,fi=8*n+8;
  const undo=[],redo=[];
  let erasing=false,neutral=false,swapped=false,gate=plane(()=>null);
  function stats(id,obj){
    $(id).innerHTML=Object.entries(obj).map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('');
  }
  const grey=v=>'rgb('+Array(3).fill(Math.round(255*clamp(v))).join(',')+')';
  const tint=(a,b,t)=>'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*clamp(t))).join(',')+')';
  const black=[4,15,23],cyan=[33,231,232],gold=[255,173,62];
  const signal=v=>tint(black,v<0?gold:cyan,Math.abs(v));
  function raster(id,data,palette=signal,marks=null){
    const grid=$(id);
    if(grid.childElementCount!==data.length){
      grid.className='ms-grid';
      grid.style.setProperty('--side',String(Math.sqrt(data.length)));
      grid.innerHTML='<i></i>'.repeat(data.length);
      grid.setAttribute('aria-hidden','true');
    }
    const cells=grid.children;
    data.forEach((v,i)=>{
      cells[i].style.background=palette(v);
      if(marks)cells[i].classList.toggle('picked',!!marks[i]);
    });
  }
  function illusion(){
    const light=val('illusion')==='light',disc=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
    const scene=[120,360].map((x,i)=>{
      const left=i===Number(swapped),bg=neutral||!light?'#dce2e1':left?'#17232e':'#f6f7f6';
      let s='<rect x="'+(x-120)+'" width="240" height="232" fill="'+bg+'"/>';
      if(!light&&!neutral){
        const d=left?78:39,count=left?6:8;
        s+=m.seq(count,j=>{
          const a=j*2*Math.PI/count;
          return disc(x+d*Math.cos(a),116+d*Math.sin(a),left?33:8,'#315662');
        }).join('');
      }
      return s+disc(x,116,light?42:22,light?'#858585':'#b54a27');
    }).join('');
    $('ill-scene').innerHTML='<svg role="img" aria-label="Two central discs '+(neutral?'on a neutral background':light?'on different backgrounds':'surrounded by different-sized discs')+'" viewBox="0 0 480 232">'+scene+'</svg>';
    pressed('reveal',neutral);text('reveal',neutral?'Restore context':'Remove context');
    $('swap').disabled=neutral;
    text('ill-answer',neutral?(light?'Both discs have the same intensity (RGB 133, 133, 133).':'Both targets have a diameter of 44 drawing units.')+' Only the surround changed.':
      light?'Which target appears brighter? Try swapping the backgrounds.':'Which target appears larger? Try swapping the surrounding circles.');
  }
  function calibration(){
    const img=m.blur(model,num('blur')),seg=img.map(v=>Number(v>=num('level'))),area=sum(seg);
    text('pitch-label',fmt(pitch(),3)+' µm/px');text('blur-label',fmt(num('blur'),1)+' px');
    text('level-label',fmt(num('level')));$('double-pitch').disabled=pitch()>.4;
    raster('focus-image',img);raster('focus-seg',seg);
    stats('scale-stats',{'Field width':fmt(n*pitch())+' µm','Detected':area+' px','Area':fmt(area*pitch()**2,4)+' µm²'});
  }
  $('calibration').append($('pitch-wrap'));
  on('reveal',()=>{neutral=!neutral;illusion();});
  on('swap',()=>{swapped=!swapped;illusion();});
  watch('illusion',()=>{neutral=false;illusion();});
  watch('blur pitch level',calibration);
  on('double-pitch',()=>{set('pitch',2*pitch());calibration();});
  on('transfer',()=>{
    record();mask=m.blur(model,num('blur')).map(v=>Number(v>=num('level')));
    set('mode','overlay');location.hash='mask';
  });
  on('reset-context',()=>{set('blur',0);set('level',.5);set('pitch',.1);calibration();});

  // One stop in the tab order per grid. Each stroke is one undo operation.
  function gridInput(id,initial,inspect,start,paint){
    const grid=$(id);
    let focus=initial,pointer=null,last;
    const cells=m.seq(size,i=>{
      const el=document.createElement('button');
      el.type='button';el.tabIndex=i===focus?0:-1;grid.append(el);
      el.addEventListener('focus',()=>{move(i);});
      el.addEventListener('keydown',e=>{
        const x=i%n,y=Math.floor(i/n);
        const j={ArrowRight:x<n-1?i+1:i,ArrowLeft:x?i-1:i,ArrowDown:y<n-1?i+n:i,ArrowUp:y?i-n:i}[e.key];
        if(j!=null){e.preventDefault();cells[j].focus();}
      });
      el.addEventListener('click',e=>{if(!e.detail&&pointer===null){move(i);start(i);paint([i]);}});
      return el;
    });
    function move(i){
      cells[focus].tabIndex=-1;cells[i].tabIndex=0;focus=i;inspect(i);
    }
    function hit(e){
      const r=grid.getBoundingClientRect();
      const x=Math.floor(n*(e.clientX-r.left)/r.width),y=Math.floor(n*(e.clientY-r.top)/r.height);
      return x<0||y<0||x>=n||y>=n?null:x+n*y;
    }
    grid.addEventListener('pointerdown',e=>{
      const i=hit(e);if(pointer!==null||i===null||e.button!==0)return;
      e.preventDefault();grid.setPointerCapture(e.pointerId);pointer=e.pointerId;
      move(i);last=i;start(i);paint([i]);
    });
    grid.addEventListener('pointermove',e=>{
      const i=hit(e);if(i===null)return;
      if(pointer===null){inspect(i);return;}
      if(e.pointerId!==pointer||last===i)return;
      const x=last%n,y=Math.floor(last/n),dx=i%n-x,dy=Math.floor(i/n)-y;
      const count=Math.max(Math.abs(dx),Math.abs(dy));
      move(i);last=i;
      paint(m.seq(count,k=>Math.round(x+dx*(k+1)/count)+n*Math.round(y+dy*(k+1)/count)));
    });
    for(const ev of ['pointerup','pointercancel','lostpointercapture']){
      grid.addEventListener(ev,e=>{if(e.pointerId===pointer)pointer=null;});
    }
    return cells;
  }
  function record(){
    undo.push(mask.slice());if(undo.length>80)undo.shift();redo.length=0;
  }
  function replace(a){record();mask=a;renderEditor();}
  function inspect(i){
    idx=i;text('coord','x '+i%n+' · y '+Math.floor(i/n));
    text('sample-value','Pixel ('+i%n+', '+Math.floor(i/n)+')   ·   '+fmt(mask[i])+' × '+model[i]+' = '+fmt(mask[i]*model[i])+'   (W × I)');
  }
  const draw=gridInput('draw',idx,inspect,()=>{
    record();if(val('mode')==='original')set('mode','overlay');
  },indices=>{
    for(const i of indices)mask[i]=erasing?0:num('weight');
    renderEditor();
  });
  function renderEditor(){
    const mode=val('mode'),alpha=num('alpha');
    draw.forEach((cell,i)=>{
      const w=mask[i],c=model[i]?cyan:[19,39,54];
      cell.style.background=mode==='weights'?grey(w):tint(c,gold,mode==='original'?0:alpha*w);
      cell.setAttribute('aria-label','Pixel '+i%n+', '+Math.floor(i/n)+', model '+model[i]+', weight '+fmt(w));
    });
    text('weight-label',fmt(num('weight')));text('alpha-label',pct(alpha));
    pressed('eraser',erasing);$('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
    inspect(idx);
    if(page==='morphology'){morph();return;}
    const product=times(mask,model);
    raster('weight-image',mask,grey);raster('weighted-image',product);
    stats('mask-stats',{'Σ W':fmt(sum(mask))+' px','Weighted area':fmt(sum(mask)*pitch()**2,3)+' µm²','Signal retained':pct(sum(product)/sum(model))});
    curves();
  }
  watch('mode alpha',renderEditor);
  watch('weight',()=>{erasing=false;pressed('eraser',false);text('weight-label',fmt(num('weight')));});
  watch('preset',()=>{if(val('preset'))replace(m.preset(val('preset')));set('preset','');});
  on('eraser',()=>{erasing=!erasing;pressed('eraser',erasing);});
  on('undo',()=>{if(undo.length){redo.push(mask);mask=undo.pop();renderEditor();}});
  on('redo',()=>{if(redo.length){undo.push(mask);mask=redo.pop();renderEditor();}});
  on('clear',()=>replace(m.preset('blank')));
  on('reset-mask',()=>{erasing=false;set('mode','overlay');set('alpha',.6);set('weight',1);replace(m.preset('soft'));});
  on('feather',()=>replace(m.blur(mask,1)));
  function morph(){
    const op=val('operation'),shape=val('shape'),r=num('radius'),side=2*r+1;
    const desc={
      dilate:'Take the local maximum. Bright regions expand. Two nearby regions may merge.',
      erode:'Take the local minimum. A bright region survives where the footprint fits inside it. Thin structures can disappear.',
      open:'Erode, then dilate. This removes isolated bright specks and can break narrow bridges.',
      close:'Dilate, then erode. Small dark holes fill in. Nearby objects may become connected.',
      gradient:'Subtract the erosion from the dilation. This highlights changes in weight along a boundary.',
      tophat:'Subtract the opening from the input. This isolates small bright features removed by opening.'
    };
    text('op-text',desc[op]);text('radius-label',r+' px · '+fmt(r*pitch(),3)+' µm');
    const fp=Array(side**2).fill(0);
    for(const [x,y] of m.footprint(shape,r))fp[x+r+(y+r)*side]=1;
    preview=m.morphology(mask,op,shape,r);
    raster('morph-before',mask,grey);raster('kernel',fp);raster('morph-after',preview,grey);
    const change=f=>f(mask)+' → '+f(preview);
    stats('morph-stats',{'Pixels ≥ 0.5':change(a=>a.filter(v=>v>=.5).length),'Regions':change(m.components),'Σ W':change(a=>fmt(sum(a),1))});
  }
  watch('operation shape radius',morph);
  on('apply',()=>replace(preview));on('defects',()=>replace(m.preset('defects')));
  // Manual edits override the radial pass band. Real inputs require conjugate pairs.
  function coord(i){return '('+(i%n-8)+', '+(Math.floor(i/n)-8)+')';}
  function inspectWave(i){fi=i;text('wave-label','q '+coord(i));}
  function passed(i){return gate[i]??Number(m.radial[i]>=num('lo')&&m.radial[i]<=num('hi'));}
  let brush;
  const waves=gridInput('freq-grid',fi,inspectWave,i=>{brush=1-passed(m.centred(i));},indices=>{
    for(const i of indices){
      const j=m.centred(i);gate[j]=gate[m.partner(j)]=brush;
    }
    spectrum();
  });
  const input=()=>val('source')==='weighted'?times(mask,model):model;
  const output=()=>m.frequency(input(),0,12,m.seq(size,passed));
  function spectrum(){
    const f=output(),peak=Math.max(...f.amplitude)||1;
    waves.forEach((cell,i)=>{
      const j=m.centred(i),on=!!f.weights[j],brightness=f.amplitude[j]/peak;
      cell.style.backgroundColor=on?tint([14,41,54],cyan,brightness):tint([43,29,33],[143,68,34],brightness);
      cell.classList.toggle('ms-off',!on);
      cell.setAttribute('aria-pressed',String(on));cell.setAttribute('aria-label','Pass frequency '+coord(i));
    });
    text('lo-label',val('lo')+' cycles/field');text('hi-label',val('hi')+' cycles/field');
    text('band-read','Radial band '+fmt(num('lo')/(n*pitch()))+'–'+rate(num('hi'))+
      '. Per-axis Nyquist limit '+rate(8)+'. Diagonal radii extend further. Moving a band control clears individual edits.');
    inspectWave(fi);raster('freq-input',input());raster('freq-output',f.out);
    stats('freq-stats',{'Passed':sum(f.weights)+' / 256','Power kept':pct(f.energy),'Mean output':fmt(sum(f.out)/size,3)});
  }
  watch('source',spectrum);
  watch('lo hi',e=>{
    if(num('lo')>num('hi'))set(e.target.id==='lo'?'hi':'lo',e.target.value);
    gate.fill(null);spectrum();
  });
  for(const [id,[lo,hi]] of Object.entries({pass:[0,12],low:[0,3],high:[4,12],band:[2,5]})){
    on(id,()=>{set('lo',lo);set('hi',hi);gate.fill(null);spectrum();});
  }

  const curvesInfo={
    shape:['Mask vs model','#176553',''],
    raw:['Unmasked','#42537e','6 4'],
    weighted:['Current mask','#ad481d',''],
    soft:['Softened mask','#006d61','3 3']
  };
  function plot(data,keys,bin,method){
    const x=k=>54+(k-1)*77,y=v=>144-112*v;
    const label=(a,b,s)=>'<text x="'+a+'" y="'+b+'" text-anchor="middle" fill="#435561" font-size="14">'+s+'</text>';
    let svg='<svg viewBox="0 0 560 302" role="img" aria-label="'+method+' by spatial frequency. See the table below for values.">';
    if(val('comparison')==='halves')svg+='<rect x="169.5" y="24" width="382" height="240" fill="#f3efe3"/>'+label(359,16,'No shared signal in the input');
    for(const v of [-1,-.5,0,.5,1]){
      svg+='<path d="M45 '+y(v)+'H551" stroke="'+(v?'#cdd7d1':'#798e93')+'"/>'+label(21,y(v)+5,v);
    }
    svg+='<path d="M'+x(bin)+' 24V264" stroke="#718589" stroke-dasharray="3 3"/>';
    for(let k=1;k<=7;k++)svg+=label(x(k),284,k);
    let valid=false;
    for(const key of keys){
      const [,color,dash]=curvesInfo[key];let d='',circles='',move=true;
      for(const {k,value:v} of data[key]){
        if(v==null){move=true;continue;}
        valid=true;d+=(move?'M':'L')+x(k)+' '+y(v);move=false;
        circles+='<circle cx="'+x(k)+'" cy="'+y(v)+'" r="'+(k===bin?6:3.3)+'" fill="'+color+'" stroke="#fff" stroke-width="1"/>';
      }
      svg+='<path fill="none" stroke="'+color+'" stroke-width="2.8" stroke-dasharray="'+(dash||'none')+'" d="'+d+'"/>'+circles;
    }
    if(!valid)svg+=label(280,124,'Insufficient energy in all bins');
    $('plot').innerHTML=svg+'</svg>';
    $('legend').innerHTML=keys.map(k=>{
      const [name,color,dash]=curvesInfo[k];
      return '<span style="color:'+color+'"><i style="border-top-style:'+(dash?'dashed':'solid')+'"></i>'+name+'</span>';
    }).join('');
  }
  function options(){
    return {dim:num('dimension'),depth:num('depth'),seed,sd:num('noise'),noiseOnly:val('comparison')==='noise'};
  }
  let cache=null;
  function results(){
    const params=options(),signature=JSON.stringify([params,mask]);
    if(cache?.signature!==signature)cache={signature,data:m.experiment(model,mask,params)};
    return cache.data;
  }
  for(const [id,dim] of [['ring-live',2],['shell-live',3]]){
    on(id,()=>{set('dimension',dim);set('comparison','shape');curves();});
  }
  function curves(){
    const a=results(),k=num('bin'),mode=val('comparison'),shape=mode==='shape',d3=num('dimension')===3;
    const method=d3?'FSC':'FRC',unit=d3?'Shell':'Ring',keys=shape?['shape']:['raw','weighted','soft'];
    if(page==='mask'){
      pressed('ring-live',!d3);pressed('shell-live',d3);
      text('instant',unit+' '+k+'   ·   '+fmt(a.shape[k-1].value,3));
      const info=d3?'3D extrusion with '+val('depth')+' mask slices and six model slices. ':'2D weights and the sharp silhouette. ';
      text('instant-info',info+(a.shape[k-1].value==null?'No measurable power in at least one input.':'This measures shared geometry. Try changing one antenna.'));
    }
    text('axis-title',method+' by spatial frequency · cycles per field');
    $('depth-row').hidden=!d3;$('noise-row').hidden=shape;
    text('depth-label',val('depth')+' slices · '+fmt(num('depth')*pitch(),3)+' µm');
    text('noise-label',fmt(num('noise')));text('seed','Seed '+seed);
    text('bin-label',unit+' '+k+' · '+rate(k));
    plot(a,keys,k,method);
    const values=Object.fromEntries(keys.map(j=>[curvesInfo[j][0],fmt(a[j][k-1].value,3)]));
    if(shape){values[unit+' samples']=a.shape[k-1].count;values['Grid']=d3?'16³':'16²';}
    stats('curve-stats',values);
    raster('curve-model',model);raster('curve-mask',mask,grey);
    text('section-label',d3?'W · xz at y=8':'W × I');
    raster('curve-cut',d3?plane((x,z)=>Math.abs(z-7.5)<num('depth')/2?mask[x+8*n]:0):times(model,mask),d3?grey:signal);
    const v=j=>a[j][k-1].value;
    text('interpret-title',shape?'How much shape do they share?':mode==='noise'?'Can a mask align independent noise?':'Where did the detail come from?');
    text('interpret',shape?'The '+method+' compares the mask with the original model. Try the exact silhouette, then soften or shift its edge. Matching structure can be intentional. This comparison alone cannot establish overfitting.':
      mode==='noise'?'Two noise fields have no common signal. A fixed mask can leave very few independent samples. Large positive or negative values can occur by chance. Resample to check.':
      'Both observations contain the same low frequencies and independent noise. A shared mask can spread the common signal into higher frequencies. Compare the current mask with a version smoothed by σ = 1 pixel.');
    let msg=shape?'Each value describes similarity at a particular scale. There is no universal safe cutoff.':
      mode==='noise'?'Under this symmetric noise model the expected correlation is zero where defined.':
      k<3?'This bin includes shared low frequencies. Inspect bin 6 to look beyond the signal cutoff.':
      'The original signal is zero here. Agreement after masking cannot establish new detail.';
    if(keys.some(j=>v(j)==null))msg='A dash means at least one input has negligible power in this bin. '+msg;
    text('bin-message',method+' · '+unit.toLowerCase()+' '+k+'. '+msg);
    $('curve-table').innerHTML='<table><caption>'+method+' · '+(d3?'3D':'2D')+'</caption><thead><tr><th>'+unit+'</th><th>Cycles/µm</th><th>Samples</th>'+
      keys.map(j=>'<th>'+curvesInfo[j][0]+'</th>').join('')+'</tr></thead><tbody>'+
      a.shape.map(({k,count},i)=>'<tr><th scope="row">'+k+'</th><td>'+fmt(k/(n*pitch()),3)+'</td><td>'+count+'</td>'+
      keys.map(j=>'<td>'+fmt(a[j][i].value,3)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  }
  function repeat(){
    record();mask=model.slice();seed=trial=42;
    set('dimension',3);set('comparison','halves');set('depth',6);set('bin',6);set('noise',.08);set('pick','top');
    if(page==='mask')renderEditor();else{curves();selection();}
  }
  on('published',repeat);
  on('resample',()=>{seed++;curves();});
  watch('dimension comparison depth noise bin',curves);
  function selection(){
    const data=m.selection(trial),top=val('pick')==='top',[a,b]=top?data.selected:data.planned;
    const palette=v=>grey(.5+v/6);
    for(const k of ['a','b'])raster('noise-'+k,data[k],palette,data[val('pick')]);
    stats('selection-stats',{'Mean A':fmt(a,3),'Mean B':fmt(b,3),'Seed':trial});
    text('selection-result',top?'A was used twice. Choosing its highest values pushes the first mean upwards, even in pure noise.':
      'The rectangle was fixed before either draw. Both means fluctuate around zero across repeats.');
  }
  watch('pick',selection);on('draw-noise',()=>{trial++;selection();});
  function download(name,data,type){
    const link=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type}));
    link.href=url;link.download='BML-002-'+name;document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  on('save',()=>{
    const f=output(),image=m.blur(model,num('blur')),morphology={operation:val('operation'),shape:val('shape'),radius:num('radius')};
    download('experiment.json',JSON.stringify({
      version:'1.0.0',grid:n,pixelSizeMicrometres:pitch(),order:'row-major, x fastest, zero based',
      model,mask,weighted:times(model,mask),
      focus:{sigma:num('blur'),threshold:num('level'),image,binary:image.map(v=>Number(v>=num('level')))},
      morphology:{...morphology,preview:m.morphology(mask,morphology.operation,morphology.shape,morphology.radius)},
      fourier:{source:val('source'),lo:num('lo'),hi:num('hi'),order:'DC at index 0',weights:f.weights,output:f.out,retainedPowerFraction:f.energy},
      correlation:{...options(),mode:val('comparison'),bin:num('bin'),curves:results()},
      selection:{seed:trial,mode:val('pick'),...m.selection(trial)}
    },null,2),'application/json');
  });
  on('save-csv',()=>{
    const a=results(),o=options(),method=o.dim===3?'FSC':'FRC';
    const rows=a.shape.map(({k,count},i)=>[method,pitch(),o.dim===3?o.depth:'',o.seed,o.sd,Number(o.noiseOnly),
      k,k/(n*pitch()),count,...['shape','raw','weighted','soft'].map(j=>a[j][i].value)].join(','));
    download(method+'.csv',['method,pitch_um,mask_depth,seed,noise_sd,noise_only,bin,cycles_per_um,samples,mask_model,raw,masked,smoothed_mask',...rows].join('\r\n')+'\r\n','text/csv');
  });
  const next=()=>pages[(pages.indexOf(page)+1)%pages.length];
  function route(){
    const hash=location.hash.slice(1),first=!page;
    if(!pages.includes(hash)&&page&&hash)return;
    page=pages.includes(hash)?hash:(hash==='curve-heading'?'mask':'context');
    for(const id of pages){
      if(page===id)$(id).setAttribute('aria-current','step');else $(id).removeAttribute('aria-current');
    }
    for(const el of document.querySelectorAll('[data-pages]'))el.hidden=!el.getAttribute('data-pages').split(' ').includes(page);
    text('next-panel',(page==='correlation'?'Return to ':'Next · ')+$(next()).textContent+' →');
    text('continuity','The spatial mask and pixel size carry across experiments in this tab. Focus and threshold stay in the first exercise until you copy the detection into the editor. The frequency filter has its own output. Reloading resets the session.');
    if(page==='context'){illusion();calibration();}
    if(page==='mask'||page==='morphology')renderEditor();
    if(page==='frequency')spectrum();
    if(page==='correlation'){
      if(first)repeat();
      else{
        if(val('comparison')==='shape')set('comparison','halves');
        curves();selection();
      }
    }
    $('ms-interactive').hidden=false;
  }
  on('next-panel',()=>{location.hash=next();});
  window.addEventListener('hashchange',route);route();
})();
