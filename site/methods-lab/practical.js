/* Shared controls for the four short experiments. All computations are local. */
(() => {
  'use strict';
  const lab=document.querySelector('[data-practical]');
  if (!lab || !window.BioimagoModels) return;
  const model=window.BioimagoModels;
  const kind=lab.dataset.practical;
  const area=lab.querySelector('.workspace');
  const controls=lab.querySelector('.instrument');
  const results=lab.querySelector('.measurements');
  const summary=lab.querySelector('.observation');
  const id=k=>lab.querySelector('#pr-'+k);
  const el=(name,attrs={})=>Object.assign(document.createElement(name),attrs);
  const values={},initial={},overrides={};
  let csv='';
  function control(label,key,val,domain,step=1) {
    const wrap=el('label'), title=el('span',{textContent:label});
    const slider=Array.isArray(domain);
    const input=el(slider?'input':'select',{id:'pr-'+key});
    initial[key]=values[key]=val;
    wrap.append(title);
    if (slider) {
      Object.assign(input,{type:'range',min:domain[0],max:domain[1],step});
      title.append(el('b',{id:'pr-out-'+key,textContent:String(val)}));
    } else for (const [k,v] of Object.entries(domain)) input.append(el('option',{value:k,textContent:v}));
    input.value=val;
    input.addEventListener(slider?'input':'change',()=>{
      values[key]=typeof val==='number'?Number(input.value):input.value;
      if (slider) id('out-'+key).textContent=input.value;
      if (key==='threshold') clearOverrides();
      update();
    });
    wrap.append(input);
    controls.append(wrap);
  }
  function clearOverrides() { for (const k of Object.keys(overrides)) delete overrides[k]; }
  function metrics(...pairs) {
    results.replaceChildren();
    for (const [name,n] of pairs) {
      const row=el('div');
      row.append(el('dt',{textContent:name}),el('dd',{textContent:String(n)}));
      results.append(row);
    }
  }
  function feedback(text) { summary.textContent=text; }
  function exportRows(names,rows) {
    csv=[names,...rows].map(row=>row.map(v=>typeof v==='boolean' ? Number(v):v).join(',')).join('\r\n')+'\r\n';
  }
  function image(title,key,w,h) {
    const figure=el('figure');
    const canvas=el('canvas',{id:'pr-'+key,width:w*12,height:h*12});
    canvas.setAttribute('role','img');
    figure.append(el('figcaption',{textContent:title}),canvas);
    area.append(figure);
  }
  function draw(key,w,data,desc,colour,highlight) {
    const c=id(key),ctx=c.getContext('2d');
    c.setAttribute('aria-label',desc);
    const size=c.width/w;
    for (let i=0;i<data.length;i++) {
      const value=Math.round(Math.max(0,Math.min(255,data[i])));
      const x=(i%w)*size,y=Math.floor(i/w)*size;
      ctx.fillStyle=colour ? colour(data[i],i) : 'rgb('+[value,value,value].join(',')+')';
      ctx.fillRect(x,y,size,size);
      if (highlight===i) {
        ctx.strokeStyle='#ffae73';
        ctx.lineWidth=1.6;
        ctx.strokeRect(x+.8,y+.8,size-1.6,size-1.6);
      }
    }
  }
  function matrix(title,k) {
    const f=el('figure');
    f.append(el('figcaption',{textContent:title}),el('div',{className:'matrix',id:'pr-'+k}));
    area.append(f);
  }
  function numbers(key,a) {id(key).replaceChildren(...a.map(v=>el('span',{textContent:String(v)})));}
  function percent(v) {return v==null?'Undefined': (100*v).toFixed(1)+'%';}

  const sections={
    segmentation:{
      setup() {
        control('Intensity threshold','threshold',60,[0,255]);
        control('Background','mode','flat',{flat:'Uniform',gradient:'Illumination gradient',corrected:'Gradient subtracted'});
        control('Compare with reference','view','errors',{binary:'Mask alone',errors:'Show errors',truth:'Reference alone'});
        image('Input intensity','input',24,16);
        image('Mask','output',24,16);
      },
      run() {
        const a=model.segment(values.threshold,values.mode);
        const truth=values.view==='truth',compare=values.view==='errors';
        const near=values.mode==='gradient';
        id('output').previousElementSibling.textContent=truth?'Reference · two discs':compare?'Overlap · orange added · pink missed':'Predicted foreground';
        draw('input',a.w,a.data,'Two discs with a dim connecting strip. The left disc is fainter.');
        draw('output',a.w,truth?a.ref:a.mask,truth?'Reference mask with two discs':a.count+' predicted regions, '+a.fp+' added pixels and '+a.fn+' missed.',
          (v,i)=>compare && v!==a.ref[i] ? (v?'#ffab67':'#ed8ebd') : v?'#98e2c6':'#142933');
        metrics(['Dice',a.dice.toFixed(4)],['Regions',a.count],['Extra pixels',a.fp],['Missed pixels',a.fn]);
        const note=a.dice===1 ? 'Exact match. Both discs are separated and all 58 foreground pixels are present.' :
          near ? 'Some background pixels on the right are brighter than the dimmest foreground pixels on the left. Can any global threshold separate them?' :
          a.fn===58 ? 'The mask is empty. Lower the threshold to recover the brighter disc first.' :
          a.fn ? 'The threshold excludes some foreground. Check the dimmer disc on the left.' :
          a.fp===2 ? 'Two extra pixels bridge the discs. A high overlap score hides the merge.' :
          a.count===2 ? 'You have two regions. Check for extra pixels attached to their boundaries.' :
          'The mask includes background. Raise the threshold until the bridge breaks.';
        feedback('Results use the prediction with shared-edge connectivity. '+note);
        exportRows(['x','y','raw','input','threshold','prediction','reference','mode'],
          a.data.map((v,i)=>[i%a.w,Math.floor(i/a.w),a.raw[i],v,values.threshold,a.mask[i],a.ref[i],values.mode]));
      }
    },
    classification:{
      setup() {
        control('Peak threshold','threshold',150,[0,255]);
        control('Cost of a missed positive','cost',3,{1:'1 point',3:'3 points',5:'5 points'});
        control('Reference labels','labels','off',{off:'Hide labels',on:'Show labels and errors'});
        for (const [i,c] of model.crops.entries()) {
          const btn=el('button',{type:'button',className:'crop'});
          const canvas=el('canvas',{width:90,height:90,id:'pr-crop-'+i});
          canvas.setAttribute('aria-hidden','true');
          btn.append(canvas,el('span',{textContent:'Peak '+c.peak}),el('strong'),el('small'));
          btn.addEventListener('click',()=>{
            const pred=overrides[i] ?? (c.peak>=values.threshold);
            overrides[i]=!pred;
            if (overrides[i]===(c.peak>=values.threshold)) delete overrides[i];
            update();
          });
          area.append(btn);
          draw('crop-'+i,15,c.data,'Synthetic crop');
        }
      },
      run() {
        const m=model.classify(values.threshold,overrides,values.cost),reveal=values.labels==='on';
        const label=v=>v?'Compact':'Diffuse';
        for (const [i,btn] of Array.from(area.children).entries()) {
          const error=m.ref[i]!==m.mask[i],manual=i in overrides;
          btn.setAttribute('aria-pressed',String(m.mask[i]));
          btn.setAttribute('aria-label','Image '+(i+1)+', peak '+model.crops[i].peak+', prediction '+label(m.mask[i])+
            (manual?', manually set':'')+(reveal?', reference '+label(m.ref[i]):'')+'. Toggle compact class.');
          btn.classList.toggle('incorrect',reveal&&error);
          btn.querySelector('strong').textContent=label(m.mask[i])+(manual?' *':'');
          btn.querySelector('small').textContent=reveal?(error?'Ref. '+label(m.ref[i]):'Correct'):manual?'Edited':'By threshold';
        }
        metrics(['Precision',percent(m.precision)],['Recall',percent(m.recall)],['Errors',m.fp+m.fn+' / 12'],['Cost',m.loss]);
        feedback('TP '+m.tp+'  ·  FP '+m.fp+'  ·  FN '+m.fn+'  ·  TN '+m.tn+'. '+
          (m.tp+m.fp===0 ? 'No predicted positives. Precision is undefined.' :
          !m.loss ? 'Every crop matches the reference. Independent images would be needed to evaluate this rule.' :
          'Click a crop to override its label. The asterisk marks edits. Moving the threshold clears edits.'));
        exportRows(['image','peak','threshold','reference_compact','predicted_compact','manual','miss_cost'],
          m.ref.map((v,i)=>[i+1,model.crops[i].peak,values.threshold,v,m.mask[i],i in overrides,values.cost]));
      }
    },
    processing:{
      setup() {
        control('Kernel','kernel','box',{original:'Identity',box:'Box mean',binomial:'Binomial blur',sharpen:'Sharpen',shift:'Shift left'});
        control('Boundary','edge','extend',{extend:'Repeat edge values',zero:'Zero padding'});
        control('Column x','x',4,[0,12]);
        control('Row y','y',5,[0,10]);
        image('Input','input',13,11);
        image('Filtered','output',13,11);
        matrix('Input patch','patch');
        matrix('Flipped weights','weights');
      },
      run() {
        const {kernel,edge,x,y}=values,a=model.processImage(kernel,edge,x,y);
        const p=y*a.w+x;
        draw('input',a.w,a.raw,'Pixel ('+x+', '+y+') has intensity '+a.raw[p],null,p);
        draw('output',a.w,a.out,'Filtered intensity '+a.result.toFixed(3),null,p);
        numbers('patch',a.values);
        numbers('weights',a.flipped);
        metrics(['Input',a.raw[p]],['Weighted sum',a.numerator],['Divisor',a.divisor],['Output',Number(a.result.toFixed(3))]);
        feedback('At ('+x+', '+y+'), '+a.numerator+' / '+a.divisor+' = '+Number(a.result.toFixed(3))+'. '+
          (a.clipped ? a.clipped+' pixels exceed the display range. The calculation and CSV retain their original values.' :
          kernel==='shift' ? 'The right neighbour supplies this output pixel. The spot moves one column left.' :
          'The orange outline marks the selected location in both images. Display range 0–255.'));
        exportRows(['x','y','input','result','kernel','boundary'],
          a.out.map((v,i)=>[i%a.w,Math.floor(i/a.w),a.raw[i],v,kernel,edge]));
      }
    },
    fourier:{
      setup() {
        control('Frequency k','freq',5,[1,11]);
        control('Frequency pair (u, v)','axis','x',{x:'(k, 0)',y:'(0, k)',diag:'(k, k)'});
        control('Phase in degrees','phase',0,[0,270],90);
        control('Low-pass radius','cutoff',9,[0,23]);
        for (const [name,key] of [['Input','input'],['Centred spectrum','spectrum'],['Reconstruction','output']]) image(name,key,32,32);
      },
      run() {
        const {freq,axis,phase,cutoff}=values,a=model.fourier(freq,axis,phase,cutoff);
        draw('input',32,a.raw,'Cosine at ('+a.u+', '+a.v+') with a second pattern at (0, 13).');
        draw('output',32,a.out,'Reconstruction. '+(a.pass?'Main signal retained.':'Main signal removed.')+(a.noise?' Second pattern retained.':' Second pattern removed.'));
        draw('spectrum',32,a.spectrum,'Two opposite peaks at ±('+a.u+', '+a.v+'), and another pair at ±(0, 13).',v=>{
          if (!v.kx&&!v.ky) return '#fffdf1';
          if (v.magnitude>1e-6) return v.pass ? '#93f2c4':'#ff995d';
          return v.pass ? '#294655':'#0a1422';
        });
        metrics(['Main pair','±('+a.u+', '+a.v+')'],['Main wave',a.pass?'Kept':'Removed'],['13 cycles',a.noise?'Kept':'Removed'],['RMSE',a.rms.toFixed(2)]);
        feedback('White marks the mean. Green peaks pass the filter and orange peaks are removed. '+
          (!a.pass&&!a.noise ? 'Only the mean of 128 remains.' : a.pass&&a.noise ? 'Both waves survive. Change phase and compare the stripes with the spectrum.' :
          a.pass ? 'The main wave survives without the horizontal interference.' : 'The main wave lies farther from the origin than the interference.'));
        exportRows(['x','y','input','filtered','u','v','amplitude','passed','phase_degrees','radius'],
          a.raw.map((v,i)=>[i%32,Math.floor(i/32),v,a.out[i],a.spectrum[i].kx,a.spectrum[i].ky,a.spectrum[i].magnitude,a.spectrum[i].pass,phase,cutoff]));
      }
    }
  };
  const page=sections[kind];
  const update=()=>page.run();
  page.setup();
  id('reset').addEventListener('click',()=>{
    for (const [key,v] of Object.entries(initial)) {
      values[key]=v;
      id(key).value=v;
      if (id('out-'+key)) id('out-'+key).textContent=v;
    }
    clearOverrides();
    update();
  });
  id('csv').addEventListener('click',()=>{
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const a=el('a',{href:url,download:kind+'-results.csv'});
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  });
  update();
  lab.hidden=false;
  document.querySelector('.requires-js').hidden=true;
})();
