/* BML-002 · BioImago Methods Lab. See LICENSE-MIT.txt. */
// Only an explicit hand-off from BML-003 loads the registered input grids.
// The URL contains sixteen bounded coordinates, never image data.
async function importedAlignment(){
  if(!location.search||location.protocol==='file:')return null;
  const raw=new URLSearchParams(location.search).get('landmarks');
  if(raw==null)return null;
  if(!/^(hybrid|pets)(?:\.\d{1,3}){16}$/.test(raw))throw Error('Invalid landmarks');
  const [key,...values]=raw.split('.');
  const points=Array.from({length:8},(_,i)=>values.slice(i*2,i*2+2).map(Number));
  await Promise.all(['hybrid','registration-inputs','registration'].map(name=>new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.async=false;script.onload=resolve;script.onerror=reject;
    script.src='../bml-003/'+name+'.js?v=1.0.1';document.head.appendChild(script);
  })));
  const reg=window.BMLRegistration;
  if(!reg.valid(key,points))throw Error('Invalid mesh');
  return {key,...reg.render(key,points),settings:reg.describe(key,points)};
}
function startLab(imported){
  'use strict';
  const base=window.BML2,optics=window.BMLAcquisition,{sum,times}=base;
  let m=base,{n,size,model,plane}=base,acqSeed=42,frame,draw,waves;
  const maxRadius=()=>Math.ceil(n/Math.sqrt(2));
  const $=id=>document.getElementById(id),val=id=>$(id).value,num=id=>Number(val(id));
  const set=(id,v)=>{$(id).value=String(v);},text=(id,v)=>{$(id).textContent=v;};
  const on=(id,fn,event='click')=>$(id).addEventListener(event,fn);
  const watch=(ids,fn)=>ids.split(' ').forEach(id=>on(id,fn,$(id).tagName==='INPUT'?'input':'change'));
  const pressed=(id,b)=>$(id).setAttribute('aria-pressed',String(b));
  const fmt=(x,d=2)=>x==null?'—':(Math.abs(x)<.5*10**(-d)?0:x).toFixed(d);
  const pct=x=>x==null?'—':fmt(100*x,1)+'%',clamp=x=>Math.min(1,Math.max(0,x));
  const pitch=()=>optics.field/n,rate=x=>fmt(x/optics.field,4)+' Å⁻¹';
  const pages=['context','inspection','mask','morphology','soft-edge','frequency','correlation'];
  let page='',support=m.preset('loose'),mask=support.slice(),preview,seed=42,trial=42,idx=8*n+7,fi=8*n+8;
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
    if(marks){
      const grid=$(id);
      if(!grid.childElementCount){
        grid.className='ms-grid';grid.innerHTML='<i></i>'.repeat(data.length);
        grid.setAttribute('aria-hidden','true');
      }
      const cells=Array.from(grid.children);
      data.forEach((v,i)=>{
        cells[i].style.background=palette(v);
        cells[i].classList.toggle('picked',!!marks[i]);
      });
      return;
    }
    const grid=$(id);
    if(!grid.firstElementChild)grid.innerHTML='<canvas aria-hidden="true" id="'+id+'-pixels"></canvas>';
    pixels(id+'-pixels',data,palette===grey?mono:v=>{
      const c=v<0?gold:cyan;
      return black.map((b,j)=>b+(c[j]-b)*clamp(Math.abs(v)));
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
  // Pixel values remain signed floats throughout. Only the display is clipped.
  function pixels(id,a,colour){
    const c=$(id),side=Math.sqrt(a.length);
    c.width=c.height=side;
    const ctx=c.getContext('2d'),img=ctx.createImageData(side,side);
    a.forEach((v,i)=>{
      const rgb=colour(v);
      for(let j=0;j<3;j++)img.data[4*i+j]=rgb[j];
      img.data[4*i+3]=255;
    });
    ctx.putImageData(img,0,0);
    return img;
  }
  const mono=v=>[v*255,v*255,v*255];
  const greyscale=(target,signed=false)=>signed?v=>mono(.5+v):v=>mono(v/optics.whiteLevel(target));
  let detector,drawnDetector;
  const storageKey='bioimago.bml002.acquisition.v1';
  const defaults={n:32,target:'detail',sigma:0,sd:0,defocus:0,wedgeX:0,seed:42};
  const sliders={sigma:'blur',sd:'add-noise',defocus:'defocus',wedgeX:'acq-wedge-x'};
  let canRemember=true;
  // Only synthetic acquisition settings are saved. The seed reproduces the noise.
  function lastAcquisition(){
    let value;
    try{value=JSON.parse(window.localStorage.getItem(storageKey));}
    catch(e){canRemember=e.name==='SyntaxError';return defaults;}
    if(value?.target==='binary')value.target='detail';
    if(!value||![16,32,64].includes(value.n)||!Object.hasOwn(optics.references,value.target)||
      !Number.isSafeInteger(value.seed)||value.seed<42)return defaults;
    for(const [key,id] of Object.entries(sliders)){
      const el=$(id),v=value[key],steps=v/Number(el.step);
      if(!Number.isFinite(v)||v<Number(el.min)||v>Number(el.max)||Math.abs(steps-Math.round(steps))>1e-8)return defaults;
    }
    return value;
  }
  function remember(options){
    try{
      const {median,invert}=processing();
      if(!median&&!invert&&Object.keys(defaults).every(k=>defaults[k]===options[k]))window.localStorage.removeItem(storageKey);
      else window.localStorage.setItem(storageKey,JSON.stringify({...options,processing:{median,invert}}));
      canRemember=true;
    }catch{canRemember=false;}
  }
  function config(){
    return {n,target:val('target'),sigma:num('blur'),sd:num('add-noise'),defocus:num('defocus'),wedgeX:num('acq-wedge-x'),seed:acqSeed};
  }
  // The acquired image stays intact. A change of processing never draws new noise.
  let recorded,inverted=false;
  const processing=()=>({median:num('median'),invert:inverted,signed:num('defocus')!==0,white:optics.whiteLevel(val('target'))});
  function setProcessing(settings){
    set('median',[3,5,7].includes(settings?.median)?settings.median:0);
    inverted=settings?.invert===true;
  }
  function showCopy(id,bitmap){
    const c=$(id);
    c.width=c.height=n;
    c.getContext('2d').putImageData(bitmap,0,0);
  }
  function showWorkingImage(save,level){
    const settings=processing(),{median,invert,signed}=settings;
    model=optics.processImage(m,recorded,settings);
    cache=null;
    const image=pixels('processed-image',model,greyscale(val('target'),signed));
    showCopy('mask-recording',image);
    const applied=median||invert;
    const steps=[];
    if(median)steps.push(median+' × '+median+' median');
    if(invert)steps.push('inverted contrast');
    const description=applied?steps.join(' · '):'Processing off';
    text('processing-status',description);
    text('working-label',applied?'Working image · processed':'Working image · unchanged');
    text('mask-grid-size',(applied?'Processed image':num('acq-wedge-x')?'Reconstruction':'Recorded intensity')+' · '+n+' × '+n+' · '+pitch()+' Å/px');
    pressed('invert',invert);
    $('reset-processing').disabled=!applied;
    text('process-read',(median?'Median window spans '+median*pitch()+' Å per side. ':'')+
      (invert?(signed?'Signed contrast reversed (−I). ':'Contrast reversed ('+settings.white+' − I). '):'')+
      (applied?'The histogram, detection and mask editor now use the processed values.':'Processing is off. Both views show the same pixel values.'));
    const lo=Math.min(...model),hi=Math.max(...model);
    $('level').min=String(Math.floor(1000*lo)/1000);
    $('level').max=String(Math.ceil(1000*hi)/1000);
    set('level',fmt(level==null?lo+.52*(hi-lo):Math.max(lo,Math.min(hi,level)),3));
    if(save)remember(config());
    text('continuity',canRemember?
      'This browser remembers acquisition and processing settings. Export your mask before reloading.':
      'Acquisition and processing settings stay active while this page is open. Browser storage is unavailable.');
  }
  function editProcessing(invert){
    const level=num('level');
    // Keep the cut when filtering. Mirror it when reversing the contrast.
    const cut=invert===inverted?level:(num('defocus')?0:optics.whiteLevel(val('target')))-level;
    inverted=invert;
    showWorkingImage(true,cut);
    inspection();
  }
  watch('median',()=>editProcessing(inverted));
  on('invert',()=>editProcessing(!inverted));
  on('reset-processing',()=>{set('median',0);editProcessing(false);});
  // Keep the editable region independent for each reference.
  const masksBySubject=new Map();
  let activeTarget,reading=null;
  function fitMask(target,previous,selection){
    // Reintegrate unedited teaching regions from the fine field at the new
    // pitch. Resample hand edits from their own grid to preserve the strokes.
    if(selection){
      support=optics.readingMask(m,target,selection.id==='meaning-two');
      reading={...selection,weights:support.slice()};
    }else{
      support=previous?optics.regrid(previous,n):m.preset('loose');
      reading=null;
    }
  }
  function showReading(){
    if(reading&&(!reading.weights.every((v,i)=>support[i]===v)||support.length!==reading.weights.length))reading=null;
    for(const id of ['meaning-one','meaning-two'])pressed(id,reading?.id===id);
    const message=reading?reading.label+' · '+fmt(sum(support),1)+' equivalent pixels before tapering. '+
      (reading.target==='vase'?'The two masks cover all '+size+' pixels. Check the weights directly. Black has zero intensity in the reference, so a selected pixel can still look black in W × I.':'Both labels give identical weights and therefore identical correlation curves.'):'';
    text('semantic-result',message);
  }
  const example=name=>optics.example(m,val('target'),name);
  function positionDivider(){
    const value=val('alignment')+'%';
    $('split-images').style.setProperty('--divider',value);
    text('split-label',value);
    $('alignment').setAttribute('aria-valuetext',value+' of '+$('near-label').textContent);
  }
  watch('alignment',positionDivider);
  function showHybrid(target){
    const pets=target==='pets';
    $('edit-pair').href=$('edit-pair').dataset.base+(pets?'#animals':'#portraits');
    $('reg-notice').hidden=imported?.key!==target;
    pixels('hybrid-original',optics.references[target],mono);
    text('hybrid-title',pets?'Which animal survives the blur?':'When does the expression change?');
    text('hybrid-task',pets?
      'Start with 64 pixels and no blur. Follow the whiskers, ears and nose as you increase blur. Does the animal change when you halve the sampling instead?':
      'Start with 64 pixels and no blur. Watch the mouth and hair as you increase the blur. Now try 32 pixels without blur. Which features tell you who you see?');
    text('hybrid-reading',pets?
      'The tabby cat supplies the sharp whiskers, stripes and pointed ear contours. The puppy supplies the broad muzzle, dark nose and floppy ears. The same field contains both animals.':
      'Albert Einstein supplies the fine contours of the hair, eyes and moustache. Marilyn Monroe supplies the broad shapes of the cheeks and smile. The divider starts at the centre of the mouth. Follow the jawline to see how closely the faces align.');
    $('human-inputs').hidden=pets;
    $('animal-inputs').hidden=!pets;
    text('near-label',pets?'Cat · detail':'Einstein · detail');
    text('far-label',pets?'Dog · broad shapes':'Monroe · broad shapes');
    text('hybrid-credit',pets?'AI-generated source images · BioImago':'Harris & Ewing · CC0 / USMC Archives · CC BY 2.0');
    // The historical portraits are angled. The mouth centre is at x ≈ 143.
    set('alignment',pets?50:56);positionDivider();
  }
  function chooseReference(target){
    if(target===activeTarget)return;
    const source=optics.sources[target],vase=target==='vase',hybrid=optics.isHybrid(target);
    const ambiguous=vase||target==='duck';
    if(activeTarget){
      masksBySubject.set(activeTarget,{support:support.slice(),reading});
      const previous=masksBySubject.get(target);
      fitMask(target,previous?.support,previous?.reading);
      undo.length=redo.length=0;
      finishMask();
    }
    activeTarget=target;
    for(const key of Object.keys(optics.references))pressed('choose-'+key,target===key);
    $('disc-demo').hidden=!!source;
    $('two-readings').hidden=!ambiguous;
    $('semantic-masks').hidden=!ambiguous;
    $('hybrid-demo').hidden=!hybrid;
    $('portrait-bands').hidden=!hybrid;
    $('hybrid-reveal').removeAttribute('open');
    $('reading-reveal').removeAttribute('open');
    showReading();
    text('trace-label',vase?'Vase coverage':hybrid?'Central portrait ellipse':source?'Printed ink coverage':'Reference silhouette');
    $('reference').setAttribute('aria-label',optics.names[target]+' before image formation');
    text('processing-task',vase?
      'Try a 3 × 3 median, then a 7 × 7 median. Does the narrow stem stay connected? Invert contrast and check which side of the contour the threshold selects.':
      hybrid?'Start with 64 px · sharp and try a 3 × 3 median. Which features disappear? Compare with Gaussian blur during acquisition. A median acts on the recorded samples.':
      source?'Look at the eye and the fine strokes on the left. What disappears when you apply a 5 × 5 median? Try inverting contrast to select dark ink with a high threshold.':
      'At 32 × 32, add a little noise in Acquisition. Compare the fine vessel tips after 3 × 3 and 5 × 5 median filtering. Which details disappear along with the noise?');
    if(hybrid)showHybrid(target);
    if(!ambiguous)return;
    pixels('reading-image',optics.references[target],mono);
    $('reading-image').setAttribute('aria-label',vase?'A black vase with a broad rim and foot between two white profiles facing each other':'A hatched animal head with a single eye and two projections towards the left');
    text('look-again',vase?
      'Look at the black centre. Now follow the white region from either side towards the narrow stem. What do the curves suggest?':
      'Start at the eye and look to the left. Then look from the same eye to the right. Which way is the animal facing?');
    text('reading-solution',vase?
      'The black vase and the two white faces share a contour. The same curve can mark the stem of the vase or the tip of a nose. Which side belongs in your measurement?':
      'A duck faces left. A rabbit faces right. The duck’s bill and the rabbit’s ears occupy the same part of the drawing. Even perfect agreement on a region cannot tell us which label the observer intended.');
    const link=document.createElement('a');
    link.href=source.url;link.textContent=source.creator+' · '+source.year;
    $('reading-credit').replaceChildren(link,document.createTextNode(' · '+source.rights));
    text('semantic-question',vase?'Which side of the boundary counts?':'Can a mask distinguish a bill from ears?');
    text('semantic-exercise',vase?
      'The black vase and the entire white field, including the two profiles, fill the image. At a shared edge each pixel is split by area. The two weights add to one before any edits or tapering.':
      'Try both labels. They mark the same rectangular region in the drawing. The box locates a feature and makes no claim about its exact boundary.');
    text('meaning-one',vase?'Black vase':'Duck’s bill');
    text('meaning-two',vase?'White ground · both faces':'Rabbit’s ears');
  }
  for(const [key,grid] of Object.entries(optics.references)){
    pixels('thumb-'+key,grid,greyscale(key));
    on('choose-'+key,()=>{
      if(val('target')!==key){set('target',key);acquire();}
    });
  }
  for(const id of ['meaning-one','meaning-two']){
    on(id,()=>{
      const nextMask=optics.readingMask(m,val('target'),id==='meaning-two');
      set('mode','overlay');erasing=false;
      if(nextMask.some((v,i)=>v!==support[i]))replace(nextMask);
      else renderEditor();
      const vase=val('target')==='vase';
      const label=vase?(id==='meaning-one'?'Vase':'Faces'):$(id).textContent;
      reading={id,label,target:val('target'),weights:nextMask.slice()};
      showReading();
    });
  }
  function acquire(save=true){
    const options=config(),key=[n,options.target,options.sigma,options.defocus].join('/');
    chooseReference(options.target);
    // Dragging a wedge only changes the sampled Fourier plane.
    if(detector?.key!==key)detector={...optics.detector(m,options),key};
    frame=optics.limitAngle(m,detector,options.wedgeX);
    recorded=optics.record(m,frame.clean,options.sd,acqSeed,frame.coverage);
    const bitmap=pixels('focus-image',recorded,greyscale(options.target,options.defocus));
    showCopy('inspect-image',bitmap);
    if(optics.isHybrid(options.target)){
      showCopy('hybrid-record',bitmap);
      set('hybrid-blur',options.sigma);
      text('hybrid-sigma','σ '+fmt(options.sigma)+' Å');
      text('hybrid-label',(options.wedgeX?'Reconstruction':'Recorded')+' · '+n+' × '+n);
      for(const [id,[count,sigma]] of Object.entries(portraitPresets)){
        pressed(id,n===count&&options.sigma===sigma&&!options.sd&&!options.defocus&&!options.wedgeX);
      }
    }
    const label=(options.wedgeX?'Reconstruction':'Recorded intensity')+' · '+n+' × '+n+' · '+pitch()+' Å/px';
    text('recorded-label',label);text('inspect-label',label);
    showWorkingImage(save);
    text('session',optics.names[options.target]+'  ·  '+n+' × '+n+'  ·  '+pitch()+' Å/px  ·  blur '+options.sigma+' Å  ·  noise '+fmt(options.sd,3)+'  ·  '+(options.defocus?'Δf '+fmt(options.defocus)+' µm':'EM off')+'  ·  wedge X '+options.wedgeX+'°  ·  seed '+acqSeed);
    if(page==='context')calibration();
  }
  function calibration(){
    const {sigma,sd,defocus,target,wedgeX}=config();
    if(drawnDetector!==detector){
      pixels('reference',optics.references[target],greyscale(target));
      pixels('rings',frame.rings,v=>v==null?black:mono(v));
      drawnDetector=detector;
    }
    text('blur-label','σ '+fmt(sigma)+' Å');text('add-label','σ '+fmt(sd,3));
    text('defocus-label',defocus?fmt(defocus)+' µm':'Off · 0 µm');
    text('acq-wedge-label',wedgeX?wedgeX+'°':'Off · 0°');
    text('acq-tilt',wedgeX?'Horizontal gap · equivalent tilt range ±'+(90-wedgeX/2)+'°. '+(size-sum(frame.coverage))+' Fourier positions omitted.':
      'All directions sampled. Try cryo-ET to see the effect of a ±60° tilt limit.');
    pixels('acq-coverage',m.seq(size,i=>frame.coverage[m.centred(i)]),v=>v?[155,226,200]:black);
    $('new-noise').disabled=!sd;
    text('acq-seed','Seed '+acqSeed+'. '+(sd?'Noise is fixed until you choose a new draw. ':'Noise is off. ')+
      'Both presets keep your sampling. Changing the grid resamples the mask and clears undo and frequency edits.');
    stats('scale-stats',{'Field width':'128 Å','Pixel size':pitch()+' Å','Nyquist period':2*pitch()+' Å'});
    const peak=Math.max(...frame.psf.map(Math.abs))||1;
    pixels('psf',frame.psf,v=>(v<0?gold:cyan).map(c=>c*Math.sqrt(Math.abs(v)/peak)));
    const F=m.dft(recorded),power=m.seq(size,i=>Math.log1p(m.power(F,m.centred(i))));
    const max=Math.max(...power)||1;
    pixels('power',power,v=>mono(v/max));
    // Keep the same seed across both images, including changes to the wedge angle.
    $('recon-views').hidden=!wedgeX;
    text('compare-wedge',wedgeX?'Remove wedge':'Try a 60° wedge');
    text('recon-status',wedgeX?'The limited-angle reconstruction goes to step 02.':
      'All angles available. Step 02 uses the sampled image directly.');
    if(wedgeX){
      const complete=optics.record(m,detector.clean,sd,acqSeed);
      pixels('full-view',complete,greyscale(target,defocus));
      pixels('recon-view',recorded,greyscale(target,defocus));
      text('recon-label','2D reconstruction · '+wedgeX+'° missing wedge');
    }
    text('sampling-tip',wedgeX?'Follow the vertical edges and the horizontal spread of the point response. Compare the same noise draw with Missing wedge X set to 0°.':
      target==='vase'?'Follow the outline of the central shape at 16, 32 and 64 pixels per side. Which indentations are still distinct?':
      target==='duck'?'Look at the eye and the gap between the two projections. Does the direction you perceive change with sampling?':
      optics.isHybrid(target)?'Watch the '+(target==='pets'?'whiskers':'mouth')+' at 64 pixels as you increase blur from 0 to 2 Å. Then return to zero blur and halve the sampling. The preview above smooths the display. Here you can see individual detector pixels.':
      'At 16 × 16 with all effects off, each foreground pixel averages exactly 32,768 counts in the 16-bit reference. The silhouette has only two intensities, 0 and 1. Try 64 × 64 to resolve the stripes and dots.');
    text('optics-tip',(defocus?'Underfocus · '+fmt(defocus)+' µm. Greyscale spans −0.5 to +0.5. ':'CTF bypassed. Greyscale spans 0 to '+optics.whiteLevel(target)+'. ')+
      'Only the display clips values. The predicted disc extends to '+fmt(.5/pitch(),4)+' Å⁻¹.');
  }
  function resize(side){
    for(const id of ['coarse','standard','fine'])$(id).checked=num(id)===side;
    if(frame&&n===side)return;
    const old=n,oldDepth=num('depth'),upper=num('hi')===maxRadius();
    n=side;m=base.create(n);size=m.size;plane=m.plane;
    fitMask(activeTarget,frame?support:null,reading);
    undo.length=redo.length=0;
    $('edge-row').max=n-1;set('edge-row',n/2);finishMask();
    idx=fi=n*n/2+n/2;gate=plane(()=>null);
    $('depth').max=n;set('depth',Math.max(2,2*Math.round(oldDepth*n/old/2)));
    $('bin').max=n/2-1;set('bin',Math.min(num('bin'),n/2-1));
    for(const id of ['lo','hi']){
      $(id).max=maxRadius();set(id,Math.min(num(id),maxRadius()));
    }
    if(upper)set('hi',maxRadius());
    setWedges(0,0);
    rebuildGrids();
  }
  function applyCapture(options,save=true){
    for(const [key,id] of Object.entries(sliders))set(id,options[key]);
    set('target',options.target);acqSeed=options.seed;
    resize(options.n);acquire(save);
  }
  for(const id of ['coarse','standard','fine'])on(id,()=>{resize(num(id));acquire();},'change');
  on('reveal',()=>{neutral=!neutral;illusion();});
  on('swap',()=>{swapped=!swapped;illusion();});
  watch('illusion',()=>{neutral=false;illusion();});
  watch('target blur add-noise defocus acq-wedge-x',()=>acquire());
  // Both panels operate on the same acquisition. Never swap images at a cutoff.
  const portraitPresets={'portrait-sharp':[64,0],'portrait-blur':[64,2],'portrait-coarse':[32,0]};
  for(const [id,[count,sigma]] of Object.entries(portraitPresets)){
    on(id,()=>applyCapture({...config(),n:count,sigma,sd:0,defocus:0,wedgeX:0}));
  }
  watch('hybrid-blur',()=>{set('blur',val('hybrid-blur'));acquire();});
  on('compare-wedge',()=>{set('acq-wedge-x',num('acq-wedge-x')?0:60);acquire();});
  on('new-noise',()=>{acqSeed++;acquire();});
  function presetAcquisition(defocus,width){
    applyCapture({...config(),defocus,wedgeX:width,sigma:0,sd:.025});
  }
  on('tem-example',()=>presetAcquisition(.65,0));
  on('et-example',()=>presetAcquisition(0,60));
  function clearAlignment(){
    if(!imported)return;
    const key=imported.key;
    optics.setHybrid(key,window.BMLReferenceFields[key]);
    pixels('thumb-'+key,optics.references[key],mono);
    $('moved-'+key).hidden=$('reg-notice').hidden=true;
    detector=null;imported=null;
    if(window.history?.replaceState)window.history.replaceState(window.history.state,'',location.pathname+'#context');
    if(val('target')===key)pixels('hybrid-original',optics.references[key],mono);
  }
  on('restore-alignment',()=>{clearAlignment();acquire();});
  on('reset-context',()=>{clearAlignment();applyCapture(defaults);});

  const threshold=()=>model.map(v=>Number(v>=num('level')));
  function inspection(){
    const t=num('level'),seg=threshold(),area=sum(seg),count=num('bins');
    const region=val('region')==='mask'?mask:null;
    const hist=optics.histogram(model,count,region);
    pixels('focus-seg',seg,mono);
    text('level-label',fmt(t,3));
    stats('segment-stats',{'Detected':area+' px','Area':fmt(area*pitch()**2,0)+' Å²','Area fraction':pct(area/size)});
    stats('hist-stats',{'Pixels':hist.length,'Mean':fmt(hist.mean,3),'Std. dev.':fmt(hist.sd,3)});
    const {low,high,width,inside,length}=hist,max=Math.max(...inside)||1;
    const x=v=>52+432*clamp((v-low)/(high-low||1));
    const label=(x,y,v,anchor='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="14" fill="#304e52">'+v+'</text>';
    let svg='<svg viewBox="0 0 510 259" role="img" aria-label="Histogram of the working image with detection threshold at '+fmt(t,3)+'">';
    for(const portion of [0,.5,1]){
      const y=206-176*portion;
      svg+='<path d="M52 '+y+'h432" stroke="#bfd0c7"/>'+label(46,y+5,length?fmt(portion*max*100/length,1)+'%':'—','end');
    }
    inside.forEach((v,i)=>{
      const h=176*v/max;
      svg+='<rect x="'+(52+432*i/count)+'" y="'+(206-h)+'" width="'+(432/count-.6)+'" height="'+h+'" fill="'+(low+i*width>=t?'#12614f':'#768f99')+'"><title>'+fmt(low+i*width,3)+' to '+fmt(low+(i+1)*width,3)+' · '+v+' px</title></rect>';
    });
    for(const k of [0,.25,.5,.75,1])svg+=label(52+432*k,228,fmt(low+(high-low)*k,2));
    svg+='<path d="M'+x(t)+' 17V206" stroke="#a3421c" stroke-width="2.6"/>'+label(268,254,'Working intensity');
    $('histogram').innerHTML=svg+'</svg>';
    text('hist-read',length?'Working range '+fmt(low,3)+' to '+fmt(high,3)+'. '+(region?'Selection uses W > 0.1. ':'')+'Shaded bins start at or above the threshold. Pixel counts use the exact values.':'The mask selects no pixels. Switch to all pixels or paint a region.');
    text('threshold-tip',inverted?'Contrast is inverted. A high threshold now selects pixels that were dark before inversion.':num('defocus')?'Phase contrast can reverse sign. A bright-pixel threshold may isolate fringes or background. Compare the detected pixels with the reference.':
      'Can one threshold preserve the fine stripes and reject the background? Try adding noise. A histogram loses the spatial arrangement of the pixels.');
  }
  on('histogram',e=>{
    const rect=$('histogram').querySelector('svg').getBoundingClientRect();
    const u=((e.clientX-rect.left)*510/rect.width-52)/432;
    if(u<0||u>1)return;
    const h=optics.histogram(model,num('bins'));
    set('level',fmt(h.low+Math.min(num('bins')-1,Math.floor(u*num('bins')))*h.width,3));
    inspection();
  });
  watch('level bins region',inspection);
  on('transfer',()=>{record();support=threshold();finishMask();set('mode','overlay');location.hash='mask';});
  // One stop in the tab order per grid. Each stroke is one undo operation.
  function gridInput(id,initial,inspect,start,paint){
    const old=$(id),grid=old.cloneNode(false);
    old.replaceWith(grid);grid.style.setProperty('--side',String(n));
    grid.classList.toggle('ms-dense',n===64);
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
    undo.push(support.slice());if(undo.length>80)undo.shift();redo.length=0;
  }
  function replace(a){record();support=a;renderEditor();}
  function inspect(i){
    idx=i;text('coord','x '+i%n+' · y '+Math.floor(i/n));
    text('sample-value','Pixel ('+i%n+', '+Math.floor(i/n)+')   ·   '+fmt(support[i])+' × '+fmt(model[i],3)+' = '+fmt(support[i]*model[i])+'   (M × I)');
  }
  const drawing=()=>gridInput('draw',idx,inspect,()=>{
    record();if(val('mode')==='original')set('mode','overlay');
  },indices=>{
    for(const i of indices)support[i]=erasing?0:num('weight');
    renderEditor();
  });
  function renderEditor(){
    finishMask();
    if(!draw)draw=drawing();
    const mode=val('mode'),alpha=num('alpha');
    $('draw').classList.toggle('ms-recording-only',mode==='original');
    draw.forEach((cell,i)=>{
      if(cell.lastW===support[i]&&cell.lastI===model[i]&&cell.mode===mode&&cell.alpha===alpha)return;
      cell.lastW=support[i];cell.lastI=model[i];cell.mode=mode;cell.alpha=alpha;
      const w=support[i];
      cell.style.background=mode==='weights'?grey(w):mode==='original'?'transparent':'rgba('+gold.join(',')+','+alpha*w+')';
      cell.setAttribute('aria-label','Pixel '+i%n+', '+Math.floor(i/n)+', working intensity '+fmt(model[i],3)+', weight '+fmt(w));
    });
    text('weight-label',fmt(num('weight')));text('alpha-label',pct(alpha));
    pressed('eraser',erasing);$('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
    inspect(idx);
    if(page==='morphology'){morph();return;}
    const product=times(support,model),power=sum(times(model,model));
    raster('weight-image',support,grey);raster('weighted-image',product);
    stats('mask-stats',{'Σ M':fmt(sum(support))+' px','Weighted area':fmt(sum(support)*pitch()**2,3)+' Å²','Power retained':pct(power?sum(times(product,product))/power:null)});
    curves();
  }
  watch('mode alpha',renderEditor);
  watch('weight',()=>{erasing=false;pressed('eraser',false);text('weight-label',fmt(num('weight')));});
  watch('preset',()=>{if(val('preset'))replace(example(val('preset')));set('preset','');});
  on('eraser',()=>{erasing=!erasing;pressed('eraser',erasing);});
  on('undo',()=>{if(undo.length){redo.push(support);support=undo.pop();renderEditor();}});
  on('redo',()=>{if(redo.length){undo.push(support);support=redo.pop();renderEditor();}});
  on('clear',()=>replace(m.preset('blank')));
  on('reset-mask',()=>{erasing=false;set('mode','overlay');set('alpha',.6);set('weight',1);replace(m.preset('loose'));});
  // Edits and morphology operate on support. Only the final weights are tapered.
  function finishMask(){
    showReading();
    mask=m.blur(support,num('edge-width'));
    text('edge-status',num('edge-width')?'Final edge σ = '+fmt(num('edge-width'))+' px.':'Final edge off.');
  }
  function edge(){
    finishMask();
    const width=num('edge-width'),row=num('edge-row');
    const before=times(support,model),after=times(mask,model);
    text('edge-label','σ '+fmt(width)+' px · '+fmt(width*pitch())+' Å');
    text('row-label',row+' / '+(n-1));
    for(const [id,a,palette] of [['edge-before',support,grey],['edge-after',mask,grey],['edge-raw',before,signal],['edge-result',after,signal]]){
      raster(id,a,palette);
      $(id).classList.add('ms-cross-section');
      $(id).style.setProperty('--pos',(row+.5)*100/n+'%');
    }
    const label=(x,y,v)=>'<text x="'+x+'" y="'+y+'" font-size="13" fill="#435561" text-anchor="middle">'+v+'</text>';
    let svg='<svg role="img" aria-label="Mask weight at each column along row '+row+'" viewBox="0 0 480 156">';
    for(const v of [0,.5,1]){
      const y=114-100*v;
      svg+='<path d="M37 '+y+'H465" stroke="#afc7c1"/>'+label(16,y+5,v);
    }
    const x=i=>38+424*i/(n-1);
    for(const i of [0,n/4,n/2,3*n/4,n-1])svg+=label(x(i),133,i);
    svg+=label(250,153,'Column (px)');
    for(const [a,colour,dash] of [[mask,'#ad481d','none'],[support,'#42537e','5 4']]){
      const line=m.seq(n,i=>x(i)+','+(114-100*a[row*n+i])).join(' ');
      svg+='<polyline points="'+line+'" stroke="'+colour+'" stroke-width="2.7" stroke-dasharray="'+dash+'" fill="none"/>';
    }
    $('edge-profile').innerHTML=svg+'</svg>';
    const sq=a=>sum(times(a,a)),power=sq(model);
    stats('edge-stats',{'Σ W':fmt(sum(mask),1),'Outside M':fmt(sum(mask.map((w,i)=>support[i]===0?w:0)),1)+' px','Power retained':pct(power?sq(after)/power:null)});
    curves();
  }
  watch('edge-width edge-row',edge);
  for(const [id,s] of [['edge-off',0],['edge-one',1],['edge-two',2]]){
    on(id,()=>{set('edge-width',s);edge();});
  }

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
    text('op-text',desc[op]);text('radius-label',r+' px · '+fmt(r*pitch(),3)+' Å');
    const fp=Array(side**2).fill(0);
    for(const [x,y] of m.footprint(shape,r))fp[x+r+(y+r)*side]=1;
    preview=m.morphology(support,op,shape,r);
    text('morph-state','The preview is temporary until you choose Apply to mask.');
    raster('morph-before',support,grey);raster('kernel',fp);raster('morph-after',preview,grey);
    const change=f=>f(support)+' → '+f(preview);
    stats('morph-stats',{'Pixels ≥ 0.5':change(a=>a.filter(v=>v>=.5).length),'Regions':change(m.components),'Σ M':change(a=>fmt(sum(a),1))});
  }
  watch('operation shape radius',morph);
  on('apply',()=>{
    const op=val('operation');replace(preview);
    text('morph-state','Applied '+op+'. Preview now shows the effect of repeating it. Undo restores the previous shape.');
  });
  on('defects',()=>replace(example('defects')));
  // X and Y here denote missing directions in a single displayed plane.
  // Angular exclusions take precedence over manual and radial controls.
  const openings=()=>[num('wedge-x'),num('wedge-y')];
  const angular=()=>optics.angularMask(m,...openings());
  function coord(i){return '('+(i%n-n/2)+', '+(Math.floor(i/n)-n/2)+')';}
  function inspectWave(i){fi=i;text('wave-label','q '+coord(i));}
  function passed(i,lo=num('lo'),hi=num('hi')){return gate[i]??Number(m.radial[i]>=lo&&m.radial[i]<=hi);}
  let brush;
  const frequencies=()=>gridInput('freq-grid',fi,inspectWave,i=>{brush=1-passed(m.centred(i));},indices=>{
    const allowed=angular();
    for(const i of indices){
      const j=m.centred(i);
      if(allowed[j])gate[j]=gate[m.partner(j)]=brush;
    }
    spectrum();
  });
  function rebuildGrids(){
    draw=null;waves=null;
    for(const id of ['draw','freq-grid'])$(id).replaceWith($(id).cloneNode(false));
  }
  const input=()=>val('source')==='weighted'?times(mask,model):model;
  function output(){
    const allowed=angular(),lo=num('lo'),hi=num('hi');
    return {...m.frequency(input(),0,maxRadius(),allowed.map((v,i)=>v*passed(i,lo,hi))),allowed};
  }
  function spectrum(){
    if(!waves)waves=frequencies();
    if(optics.isHybrid(val('target'))){
      const sparse=n!==64;
      $('portrait-low').disabled=$('portrait-high').disabled=sparse;
      text('portrait-band-tip',sparse?
        'Use 64 px · sharp in Image formation to compare the two bands. At '+n+' pixels the per-axis Nyquist limit is '+n/2+' cycles per field.':
        'Compare broad shapes and fine contours in the current input. For the clearest separation, start with 64 px · sharp, processing off and the unmasked working image. Filtering cannot undo aliasing.');
    }
    const f=output(),peak=Math.max(...f.amplitude)||1;
    waves.forEach((cell,i)=>{
      const j=m.centred(i),on=!!f.weights[j],brightness=f.amplitude[j]/peak,blocked=!f.allowed[j];
      if(cell.blocked===blocked&&cell.on===on&&cell.brightness===brightness)return;
      cell.blocked=blocked;cell.on=on;cell.brightness=brightness;
      cell.style.backgroundColor=blocked?'#522b21':on?tint([14,41,54],cyan,brightness):tint([43,29,33],[143,68,34],brightness);
      cell.classList.toggle('ms-off',!on);
      cell.setAttribute('aria-pressed',String(on));cell.setAttribute('aria-disabled',String(blocked));
      cell.setAttribute('aria-label',(blocked?'Excluded by wedge ':'Pass frequency ')+coord(i));
    });
    const [x,y]=openings(),lost=size-sum(f.allowed);
    const extra=f.allowed.reduce((total,kept,i)=>total+(!kept&&frame.coverage[i]?1:0),0);
    text('wx-label',x+'°');text('wy-label',y+'°');
    const recorded=num('acq-wedge-x');
    text('wedge-read','Full openings about horizontal X and vertical Y. The wedges exclude '+lost+' of '+size+' positions in this plane. '+
      (recorded?'Acquisition already omitted '+recorded+'° about X. These filters exclude '+extra+' further sampled positions. ':'')+
      (x&&y?'Both sectors are removed. Compare the dual-axis example below.':'DC and boundary rays are kept.'));
    $('clear-wedges').disabled=!x&&!y;
    $('swap-wedge').disabled=x===y;
    text('lo-label',val('lo')+' cycles/field');text('hi-label',val('hi')+' cycles/field');
    text('band-read','Radial band '+fmt(num('lo')/optics.field,4)+'–'+rate(num('hi'))+
      '. Per-axis Nyquist limit '+rate(n/2)+'. Changing the band clears individual edits.');
    inspectWave(fi);raster('freq-input',input());raster('freq-output',f.out);
    stats('freq-stats',{'Passed':sum(f.weights)+' / '+size,'Power kept':pct(f.energy),'Mean output':fmt(sum(f.out)/size,3)});
  }
  function setWedges(x,y){set('wedge-x',x);set('wedge-y',y);}
  function fullBand(){set('lo',0);set('hi',maxRadius());gate.fill(null);}
  for(const id of ['portrait-low','portrait-high'])on(id,()=>{
    const low=id==='portrait-low';
    fullBand();
    set(low?'hi':'lo',optics.splitRadius);
    // Both radius sliders are inclusive. Assign the shared circle only to the high band.
    if(low)for(let i=0;i<size;i++)if(m.radial[i]===optics.splitRadius)gate[i]=0;
    spectrum();
  });
  on('et-filter',()=>{
    fullBand();
    // Try the orthogonal direction when X is already absent in the recording.
    if(num('acq-wedge-x'))setWedges(0,60);else setWedges(60,0);
    spectrum();
  });
  on('swap-wedge',()=>{setWedges(...openings().reverse());spectrum();});
  on('clear-wedges',()=>{setWedges(0,0);spectrum();});
  watch('source wedge-x wedge-y',spectrum);
  watch('lo hi',e=>{
    if(num('lo')>num('hi'))set(e.target.id==='lo'?'hi':'lo',e.target.value);
    gate.fill(null);spectrum();
  });
  for(const [id,[lo,hi]] of Object.entries({pass:[0,0],low:[0,3],high:[4,0],band:[2,5]})){
    on(id,()=>{
      if(id==='pass'){fullBand();setWedges(0,0);}
      else{set('lo',lo);set('hi',id==='high'?maxRadius():hi);gate.fill(null);}
      spectrum();
    });
  }
  let cube;
  function dual(){
    if(!cube)cube=base.create(64);
    const limit=num('dual-angle'),width=180-2*limit,z=num('dual-z');
    const section=optics.dualSlice(cube,width,width,z);
    text('dual-label','±'+limit+'°');text('dual-z-label',z+' cycles/field');
    const shares={};
    for(const [id,flag,label] of [['dual-x',1,'X series'],['dual-y',2,'Y series'],['dual-both',3,'Combined']]){
      pixels(id,section,v=>(v&flag)?[155,226,200]:black);
      shares[label]=pct(section.filter(v=>v&flag).length/section.length);
    }
    stats('dual-stats',shares);
  }
  watch('dual-angle dual-z',dual);
  const curvesInfo={
    shape:['Mask vs image','#176553',''],
    raw:['Unmasked','#42537e','6 4'],
    weighted:['Current mask','#ad481d',''],
    soft:['Extra smoothing','#006d61','3 3']
  };
  function plot(data,keys,bin,method){
    const bins=n/2-1,x=k=>54+(k-1)*462/(bins-1),y=v=>144-112*v;
    const label=(a,b,s)=>'<text x="'+a+'" y="'+b+'" text-anchor="middle" fill="#435561" font-size="14">'+s+'</text>';
    let svg='<svg viewBox="0 0 560 302" role="img" aria-label="'+method+' by spatial frequency. See the table below for values.">';
    if(val('comparison')==='halves')svg+='<rect x="'+x(2.5)+'" y="24" width="'+(551-x(2.5))+'" height="240" fill="#f3efe3"/>'+label(359,16,'No shared signal in the input');
    for(const v of [-1,-.5,0,.5,1]){
      svg+='<path d="M45 '+y(v)+'H551" stroke="'+(v?'#cdd7d1':'#798e93')+'"/>'+label(21,y(v)+5,v);
    }
    svg+='<path d="M'+x(bin)+' 24V264" stroke="#718589" stroke-dasharray="3 3"/>';
    for(let k=1;k<=bins;k++)if(k===1||k===bins||k%Math.floor(n/16)===0)svg+=label(x(k),284,k);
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
    const repeated=val('comparison')==='repeat';
    return {dim:num('dimension'),depth:num('depth'),seed:repeated?acqSeed:seed,sd:repeated?num('add-noise'):num('noise'),noiseOnly:val('comparison')==='noise',repeated};
  }
  let cache=null;
  function results(){
    const params=options(),signature=JSON.stringify([params,mask]);
    if(cache?.signature!==signature){
      const repeat=params.repeated?optics.processImage(m,
        optics.record(m,frame.clean,num('add-noise'),acqSeed+987654321,frame.coverage),processing()):null;
      cache={signature,data:m.experiment(model,mask,{...params,clean:frame.clean,repeat})};
    }
    return cache.data;
  }
  for(const [id,dim] of [['ring-live',2],['shell-live',3]]){
    on(id,()=>{set('dimension',dim);set('comparison','shape');curves();});
  }
  function curves(){
    const k=num('bin'),mode=val('comparison'),shape=mode==='shape',d3=num('dimension')===3;
    const a=shape?{shape:m.compareRecording(model,mask,d3,num('depth'))}:results();
    const method=d3?'FSC':'FRC',unit=d3?'Shell':'Ring',keys=shape?['shape']:['raw','weighted','soft'];
    if(page==='mask'){
      pressed('ring-live',!d3);pressed('shell-live',d3);
      text('instant',unit+' '+k+'   ·   '+fmt(a.shape[k-1].value,3));
      const info=d3?'3D extrusion with '+val('depth')+' mask slices and '+(6*n/16)+' image slices. ':'2D weights and the working image. ';
      text('instant-info',info+(a.shape[k-1].value==null?'No measurable power in at least one input.':'This measures shared geometry. Try moving the boundary by one pixel.'));
    }
    text('axis-title',method+' by spatial frequency · cycles per field');
    $('depth-row').hidden=!d3;$('noise-row').hidden=shape||mode==='repeat';
    text('control-state',shape?'This compares the current working image with the final mask.':mode==='repeat'?
      'Same acquisition and processing with two independent draws of additive noise. '+(num('add-noise')?'':'Noise is off, so the two images are identical. ')+(d3?'Each plane is repeated in depth.':''):
      'This synthetic control bypasses the processing in step 02. '+(mode==='noise'?'There is no object signal.':'The pre-noise image is low-pass filtered at two cycles per field.')+' The control noise setting affects only this comparison.');
    text('depth-label',val('depth')+' slices · '+fmt(num('depth')*pitch(),3)+' Å');
    text('noise-label',fmt(num('noise')));text('seed','Seed '+seed);
    text('bin-label',unit+' '+k+' · '+rate(k));
    plot(a,keys,k,method);
    const values=Object.fromEntries(keys.map(j=>[curvesInfo[j][0],fmt(a[j][k-1].value,3)]));
    if(shape){values[unit+' samples']=a.shape[k-1].count;values['Grid']=n+(d3?'³':'²');}
    stats('curve-stats',values);
    raster('curve-model',model);raster('curve-mask',mask,grey);
    text('section-label',d3?'W · xz, y='+n/2:'W × I');
    raster('curve-cut',d3?plane((x,z)=>Math.abs(z-(n-1)/2)<num('depth')/2?mask[x+n*n/2]:0):times(model,mask),d3?grey:signal);
    const v=j=>a[j][k-1].value;
    text('interpret-title',shape?'How much shape do they share?':mode==='repeat'?'Which features survive a repeat?':mode==='noise'?'Can a mask align independent noise?':'Where did the detail come from?');
    text('interpret',shape?'The '+method+' compares the mask with the working image. Try a reference region, then soften or shift its edge. Matching structure can be intentional. This comparison alone cannot establish overfitting.':
      mode==='repeat'?'Acquisition settings fix the transfer function. Repeatable features can include the effects of blur, defocus and sampling. Compare the power spectrum with the original reference.':mode==='noise'?'Two noise fields have no common signal. A fixed mask can leave very few independent samples. Large positive or negative values can occur by chance. Resample to check.':
      'Both observations contain the same low frequencies and independent noise. A shared mask can spread the common signal into higher frequencies. Compare the current mask with a version smoothed by σ = 1 pixel.');
    let msg=shape?'Each value describes similarity at a particular scale. There is no universal safe cutoff.':
      mode==='repeat'?'Reproducibility does not establish that the object contains the pattern.':mode==='noise'?'Under this symmetric noise model the expected correlation is zero where defined.':
      k<3?'This bin includes shared low frequencies. Inspect bin 6 to look beyond the signal cutoff.':
      'The original signal is zero here. Agreement after masking cannot establish new detail.';
    if(keys.some(j=>v(j)==null))msg='A dash means at least one input has negligible power in this bin. '+msg;
    text('bin-message',method+' · '+unit.toLowerCase()+' '+k+'. '+msg);
    $('curve-table').innerHTML='<table><caption>'+method+' · '+(d3?'3D':'2D')+'</caption><thead><tr><th>'+unit+'</th><th>Å⁻¹</th><th>Samples</th>'+
      keys.map(j=>'<th>'+curvesInfo[j][0]+'</th>').join('')+'</tr></thead><tbody>'+
      a.shape.map(({k,count},i)=>'<tr><th scope="row">'+k+'</th><td>'+fmt(k/(n*pitch()),3)+'</td><td>'+count+'</td>'+
      keys.map(j=>'<td>'+fmt(a[j][i].value,3)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  }
  function repeat(){
    setProcessing();applyCapture({...defaults,n:16});record();support=m.model.slice();set('edge-width',0);finishMask();seed=trial=42;
    set('dimension',3);set('comparison','halves');set('depth',6);set('bin',6);set('noise',.08);set('pick','top');
    if(page==='mask')renderEditor();else if(page==='soft-edge')edge();else{curves();selection();}
  }
  on('published',repeat);
  on('resample',()=>{seed++;curves();});
  watch('dimension comparison depth noise bin',curves);
  function selection(){
    const data=base.selection(trial),top=val('pick')==='top',[a,b]=top?data.selected:data.planned;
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
    const f=output(),morphology={operation:val('operation'),shape:val('shape'),radius:num('radius')};
    download('experiment.json',JSON.stringify({
      version:'1.8.0',grid:n,fieldAngstrom:optics.field,pixelSizeAngstrom:pitch(),order:'row-major, x fastest, zero based',
      registration:imported?.key===val('target')?imported.settings:undefined,
      model,support,regionLabel:reading?.label||null,edge:{sigmaPixels:num('edge-width'),sigmaAngstrom:num('edge-width')*pitch()},mask,weighted:times(model,mask),
      acquisition:{...config(),reference:optics.sources[val('target')]||{title:optics.names.detail,bitDepth:16,countsPerUnit:optics.unit},blurUnit:'angstrom',defocusUnit:'micrometre',wedgeUnit:'degrees, full opening about Fourier X',coverage:frame.coverage,psf:frame.psf,clean:frame.clean,recorded},
      processing:{...processing(),boundary:'reflect',order:'median then invert',output:'model'},
      inspection:{threshold:num('level'),binary:threshold(),region:val('region'),histogram:optics.histogram(model,num('bins'),val('region')==='mask'?mask:null)},
      morphology:{...morphology,preview:m.morphology(support,morphology.operation,morphology.shape,morphology.radius)},
      fourier:{source:val('source'),wedgeX:num('wedge-x'),wedgeY:num('wedge-y'),wedgeUnit:'degrees, full opening',angularCoverage:f.allowed,lo:num('lo'),hi:num('hi'),order:'DC at index 0',weights:f.weights,output:f.out,retainedPowerFraction:f.energy},
      correlation:{...options(),mode:val('comparison'),bin:num('bin'),curves:results()},
      dualAxisIllustration:{tiltLimitDegrees:num('dual-angle'),absoluteQz:num('dual-z'),grid:64},
      selection:{seed:trial,mode:val('pick'),...base.selection(trial)}
    },null,2),'application/json');
  });
  on('save-csv',()=>{
    const a=results(),o=options(),method=o.dim===3?'FSC':'FRC';
    const rows=a.shape.map(({k,count},i)=>[method,pitch(),o.dim===3?o.depth:'',o.seed,o.sd,Number(o.noiseOnly),Number(o.repeated),
      k,k/(n*pitch()),count,...['shape','raw','weighted','soft'].map(j=>a[j][i].value),num('acq-wedge-x'),num('edge-width'),num('median'),Number(inverted)].join(','));
    download(method+'.csv',['method,pitch_A,mask_depth,seed,noise_sd,noise_only,repeat_acquisition,bin,cycles_per_A,samples,mask_recording,raw,masked,smoothed_mask,acquisition_wedge_x_deg,edge_sigma_px,median_width_px,invert_contrast',...rows].join('\r\n')+'\r\n','text/csv');
  });
  const next=()=>pages[(pages.indexOf(page)+1)%pages.length];
  function route(){
    let hash=location.hash.slice(1);
    // A link to a thumbnail selects its source once, preserving the acquisition.
    if(hash==='choose-binary')hash='choose-detail';
    if(hash.startsWith('choose-')&&Object.hasOwn(optics.references,hash.slice(7))){
      const key=hash.slice(7);
      if(val('target')!==key){set('target',key);acquire();}
      hash='context';
      if(location.protocol==='https:'&&window.history?.replaceState)window.history.replaceState(window.history.state,'','#context');
    }
    if(!pages.includes(hash)&&page&&hash)return;
    page=pages.includes(hash)?hash:(hash==='curve-heading'?'mask':'context');
    for(const id of pages){
      if(page===id)$(id).setAttribute('aria-current','step');else $(id).removeAttribute('aria-current');
    }
    for(const el of document.querySelectorAll('[data-pages]'))el.hidden=!el.getAttribute('data-pages').split(' ').includes(page);
    text('next-panel',(page==='correlation'?'Return to ':'Next · ')+$(next()).textContent+' →');
    if(page==='context'){illusion();calibration();}
    if(page==='inspection')inspection();
    if(page==='mask'||page==='morphology')renderEditor();
    if(page==='soft-edge')edge();
    if(page==='frequency'){spectrum();dual();}
    if(page==='correlation'){curves();selection();}
    $('ms-interactive').hidden=false;
  }
  on('next-panel',()=>{location.hash=next();});
  const initial={...lastAcquisition()};
  if(imported){
    const {key,hybrid,moving}=imported;
    initial.target=key;
    optics.setHybrid(key,hybrid);
    pixels('thumb-'+key,hybrid,mono);
    pixels('moved-'+key,moving,mono);
    $('moved-'+key).hidden=false;
    text('import-shift',fmt(imported.settings.rmsShiftPx)+' px');
  }
  setProcessing(initial.processing);
  applyCapture(initial,false);
  window.addEventListener('hashchange',route);route();
}
if(!location.search)startLab(null);
else importedAlignment().then(startLab,()=>{
  document.getElementById('import-error').hidden=false;
  startLab(null);
});
