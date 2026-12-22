/* Each pair keeps an editable draft. Only an explicit transfer changes acquisition. */
'use strict';
window.BMLRegistrationEditor=({draw,apply})=>{
  const reg=window.BMLRegistration,fields={};
  const $=id=>document.getElementById('reg-'+id);
  const on=(id,fn,event='click')=>$(id).addEventListener(event,fn);
  const text=(id,v)=>{$(id).textContent=v;};
  const pressed=(id,b)=>$(id).setAttribute('aria-pressed',String(b));
  const drafts={},dots=[],targets=[],handles=[];
  let pair,points,base,selected=1,drag,frame,comparison=false,current;
  const position=(el,[x,y])=>{
    el.style.left=100*(x+.5)/256+'%';
    el.style.top=100*(y+.5)/256+'%';
  };
  const signed=x=>(x>0?'+':'')+x+' px';
  function preview(){
    const sigma=Number($('sigma').value);
    const original=comparison||!reg.rms(pair,points);
    const a=original?fields[pair]:current.hybrid;
    draw('reg-result',reg.blur(a,sigma));
    text('scale',sigma?'σ '+sigma+' px':'Sharp');
    text('sigma-value',sigma?'σ '+sigma+' px':'Off');
    text('output-label',comparison?'Original hybrid':'Live hybrid');
    text('compare',comparison?'Show my edit':'Compare original');
    pressed('compare',comparison);
  }
  function display(){
    frame=null;
    if(!fields[pair])fields[pair]=reg.render(pair,base).hybrid;
    current=reg.rms(pair,points)?reg.render(pair,points):{moving:reg.sources(pair).far,hybrid:fields[pair]};
    draw('reg-moving-image',current.moving);
    preview();
  }
  function update(limited=false){
    comparison=false;
    drafts[pair]=points;
    for(let i=0;i<points.length;i++){
      position(handles[i],points[i]);
      position(dots[i],base[i]);
      position(targets[i],base[i]);
      handles[i].setAttribute('aria-pressed',String(selected===i));
      targets[i].classList.toggle('is-selected',selected===i);
    }
    const {triangles,border}=reg.describe(pair,points),all=points.concat(border);
    $('lines').setAttribute('d',triangles.map(face=>'M'+face.map(j=>all[j].map(v=>v+.5).join(',')).join('L')+'Z').join(''));
    $('point').value=String(selected);
    for(const [j,id] of ['x','y'].entries()){
      const delta=points[selected][j]-base[selected][j];
      $(id).value=String(delta);
      text(id+'-value',signed(delta));
    }
    const rms=reg.rms(pair,points);
    text('rms',rms.toFixed(2)+' px');
    $('centre').disabled=points[selected].every((v,j)=>v===base[selected][j]);
    $('reset').disabled=$('compare').disabled=!rms;
    text('feedback',limited?'Movement limited to keep the mesh valid. Try a smaller shift or move a neighbouring point.':
      !rms?'The eight points start aligned. Try an offset, then increase preview blur.':
      'Compare the live hybrid with the original. Which features separate at this blur?');
    if(frame==null&&window.requestAnimationFrame)frame=window.requestAnimationFrame(display);
    else if(!window.requestAnimationFrame)display();
  }
  function select(index){
    selected=index;
    update();
  }
  function move(x,y){
    x=Math.round(x);y=Math.round(y);
    points=reg.move(pair,points,selected,x,y);
    update(points[selected][0]!==x||points[selected][1]!==y);
  }
  function choose(key){
    drag=null;
    pair=key;
    base=reg.original(pair);
    points=drafts[pair]||reg.original(pair);
    const pets=key==='pets';
    text('fixed-name',pets?'Cat':'Einstein');
    text('moving-name',pets?'Dog':'Monroe');
    text('exercise',pets?
      'Move the dog’s nose towards the mouth. How far can it travel before the broad muzzle no longer fits the cat’s whiskers? Increase blur and follow the nose.':
      'Offset one eye and leave the other in place. Does the eyebrow still belong to the same eye? Increase blur until the broad smile dominates, then return to zero.');
    pressed('human',!pets);pressed('animals',pets);
    draw('reg-fixed-image',reg.sources(pair).near);
    select(1);
  }
  function dot(parent){
    const el=document.createElement('span');
    el.className='reg-dot';$(parent).appendChild(el);
    return el;
  }
  reg.names.forEach((name,i)=>{
    const option=document.createElement('option');
    option.value=String(i);option.textContent=name;$('point').appendChild(option);
    dots.push(dot('guides'));targets.push(dot('targets'));
    const btn=document.createElement('button');
    btn.className='reg-handle';btn.type='button';btn.title=name;
    btn.setAttribute('aria-label','Move '+name.toLowerCase());
    btn.setAttribute('aria-describedby','reg-controls-help');
    $('handles').appendChild(btn);handles.push(btn);
    btn.addEventListener('focus',()=>{if(pair&&selected!==i)select(i);});
    btn.addEventListener('click',()=>{if(selected!==i)select(i);});
    btn.addEventListener('keydown',e=>{
      const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if(!delta&&e.key!=='Home')return;
      e.preventDefault();selected=i;
      if(e.key==='Home')move(...base[i]);
      else move(...points[i].map((v,j)=>v+delta[j]*(e.shiftKey?5:1)));
    });
    btn.addEventListener('pointerdown',e=>{
      if(drag||e.button!==0)return;
      e.preventDefault();
      const bounds=$('stage').getBoundingClientRect();
      if(!bounds.width||!bounds.height)return;
      btn.focus({preventScroll:true});selected=i;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,bounds,origin:points[i]};
      btn.setPointerCapture(e.pointerId);
      update();
    });
    btn.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      move(drag.origin[0]+256*(e.clientX-drag.x)/drag.bounds.width,
           drag.origin[1]+256*(e.clientY-drag.y)/drag.bounds.height);
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture']){
      btn.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});
    }
  });
  on('human',()=>choose('hybrid'));on('animals',()=>choose('pets'));
  on('point',()=>select(Number($('point').value)),'change');
  for(const [j,id] of ['x','y'].entries())on(id,()=>{
    const p=points[selected].slice();p[j]=base[selected][j]+Number($(id).value);move(...p);
  },'input');
  on('grid',()=>$('mesh').classList.toggle('reg-off',!$('grid').checked),'change');
  on('sigma',()=>{if(current&&frame==null)preview();},'input');
  on('compare',()=>{comparison=!comparison;if(frame==null)preview();});
  on('centre',()=>move(...base[selected]));
  on('reset',()=>{points=reg.original(pair);update();});
  on('eye',()=>{selected=1;points=reg.original(pair);move(base[1][0]-16,base[1][1]+10);});
  on('shift',()=>{points=base.map(([x,y])=>[x+14,y-6]);update();});
  on('apply',()=>{
    if(frame!=null){window.cancelAnimationFrame(frame);display();}
    apply(pair,points,current);
  });
  return {
    open(active){
      if(active==='pets'||active==='hybrid')choose(active);
      else if(!pair)choose('hybrid');
    },
    export(){return {...reg.describe(pair,points),previewBlurPx:Number($('sigma').value)};}
  };
};
