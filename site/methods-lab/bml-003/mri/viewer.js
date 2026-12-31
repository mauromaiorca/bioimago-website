/* BML-003, experiment 04. Load only the requested template and orientation. */
'use strict';
window.BMLMRIViewer = function(){
  const data=window.BMLMRIData, model=window.BMLMRI;
  const $=name=>document.getElementById('mri-'+name);
  const put=(name,text)=>{$(name).textContent=text;};
  const fixed=x=>x.toFixed(2), mm=x=>fixed(x)+' mm';
  const signed=x=>Math.abs(x)<.005?'0.00':(x>0?'+':'−')+fixed(Math.abs(x));
  const buttons=Array.from(document.querySelectorAll('#experiment-mri [data-plane]'));
  const axes=['left–right','anterior–posterior','inferior–superior'];
  let plane='coronal',zoom=true,marks=true,overlay=true,copied=false,selected=0,current,renderID=0;
  function draw(canvas,asset,t,points){
    const w=canvas.width,ctx=canvas.getContext('2d');
    ctx.drawImage(asset,t.sx,t.sy,t.side,t.side,0,0,w,w);
    ctx.save();
    ctx.fillStyle='white';ctx.lineWidth=5;ctx.strokeStyle='#09131d';
    ctx.font='600 25px sans-serif';ctx.textAlign='center';
    const label=(s,x,y)=>{ctx.strokeText(s,x,y);ctx.fillText(s,x,y);};
    label(t.edges[0],26,w/2+8);label(t.edges[1],w-26,w/2+8);label(t.top,w/2,36);
    const length=zoom?10:20,span=w*length/t.side;
    ctx.fillStyle='#071524b5';ctx.fillRect(15,w-65,Math.max(span+22,108),59);
    ctx.fillStyle='#fff';ctx.fillRect(26,w-24,span,4);
    ctx.font='500 21px sans-serif';ctx.textAlign='left';label(length+' mm',26,w-34);
    if(marks){
      // A ring and a dot stay distinguishable even at the same position.
      const [a,b]=points.map(pt=>pt&&[w*pt.x,w*pt.y]);
      if(a&&b){
        ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);
        ctx.strokeStyle='#07131b';ctx.lineWidth=6;ctx.stroke();
        ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();
      }
      if(a){
        ctx.beginPath();ctx.arc(...a,15,0,Math.PI*2);
        ctx.strokeStyle='#07131b';ctx.lineWidth=9;ctx.stroke();
        ctx.strokeStyle='#73fff1';ctx.lineWidth=5;ctx.stroke();
      }
      if(b){
        ctx.beginPath();ctx.arc(...b,7,0,Math.PI*2);
        ctx.strokeStyle='#07131b';ctx.lineWidth=4;ctx.stroke();
        ctx.fillStyle='#ffbf63';ctx.fill();
      }
    }
    ctx.restore();
  }
  const imageCache=new Map();
  function getImage(path){
    let item=imageCache.get(path);
    if(!item){
      const img=new Image();
      item=new Promise((resolve,reject)=>{
        img.onload=()=>resolve(img);
        img.onerror=()=>{imageCache.delete(path);reject(new Error('Missing MRI image'));};
        img.src=path;
      });
      imageCache.set(path,item);
    }
    return item;
  }
  function displayPair(){
    const pair=current.result.pairs[selected];
    if(!copied)return pair;
    const {a,groups}=current.result.pairs[0];
    return {a,b:a,groups:[groups[0],groups[0]],delta:[0,0,0],d:0,above:false};
  }
  const reader=g=>(g.includes('+')?'Mean of ':'Reader ')+g;
  function showViews(){
    const {key,result,template}=current, p=displayPair(), version=++renderID;
    const names=p.groups.map(reader);
    if(copied)names[1]='Copy of first mark';
    put('reader-a',names[0]);put('reader-b',names[1]);
    const views=['a','b'].map((id,j)=>{
      const orientation=overlay?(j?'sagittal':'coronal'):plane;
      const title=overlay?(j?'Side · sagittal':'Front · coronal'):names[j];
      const layout=pt=>model.tile(data,key,orientation,pt,result.focus,zoom);
      const slice=layout(overlay?result.focus:p[id]);
      const points=overlay?[layout(p.a),layout(p.b)]:[j?null:slice,j?slice:null];
      put(id+'-who',title);put(id+'-slice',slice.normal+' = '+slice.level+' mm');
      const info=overlay?'Projected positions of '+names.join(' and ')+'.':names[j]+'.';
      $(id).setAttribute('aria-label',template.name+', '+orientation+' slice, landmark '+current.id+
          ', '+slice.normal+' = '+slice.level+' mm. '+(marks?info:'Marks hidden.'));
      return {id,slice,points,path:'mri/'+key+'-'+orientation+'.png'};
    });
    put('view-note',overlay?'Both marks are projected onto the same two fixed slices. The gap includes depth, so it can look shorter in one view.':
        'Each panel shows the slice nearest its mark. Different slice positions mean the marks lie at different depths in the same MRI.');
    $('planes').hidden=overlay;
    $('overlay').setAttribute('aria-pressed',String(overlay));
    $('separate').setAttribute('aria-pressed',String(!overlay));
    put('gap',copied?'0 mm':mm(p.d));
    put('outcome',p.above?'Review · false alarm':'Pass');
    $('decision').classList.toggle('mr-alert',p.above);
    if(copied)put('why','We copied the first mark exactly. Both the marks and the images line up.');
    else if(p.above)put('why','The gap exceeds '+current.threshold+' mm. The marks differ, yet the images line up exactly.');
    else put('why','The gap is within '+current.threshold+' mm. The images still line up exactly.');
    if(current.id>=15&&current.id<=18){
      const ac=current.id<17,refs=template.marks[ac?1:2];
      const offset=group=>{
        const ids=group.split('+').map(Number);
        return ids.reduce((s,n)=>s+template.marks[current.id][n-1][1]-refs[n-1][1],0)/ids.length;
      };
      put('guide','The protocol uses the coronal plane through the '+
        (ac?'anterior commissure (AC, point 1).':'posterior commissure (PC, point 2).')+
        ' Relative to each '+(p.groups[0].includes('+')?'group’s mean':'reader’s')+
        ' commissure mark, the two y offsets in template coordinates are '+p.groups.map(g=>signed(offset(g))).join(' and ')+
        ' mm. In the side view this axis runs from back to front.');
    }else{
      put('guide','Compare two pairs. Which direction accounts for most of the disagreement?');
    }
    put('delta','Difference between displayed positions in mm (second minus first) · '+
        ['Δx','Δy','Δz'].map((v,j)=>v+' '+signed(p.delta[j])).join('  ·  '));
    for(const {id} of views)$(id).style.visibility='hidden';
    $('message').hidden=false;put('message','Loading MRI sections…');
    Promise.all(views.map(v=>getImage(v.path))).then(images=>{
      if(version!==renderID)return;
      views.forEach(({id,slice,points},j)=>{
        draw($(id),images[j],slice,points);
        $(id).style.visibility='visible';
      });
      $('message').hidden=true;
    }).catch(()=>{
      if(version===renderID)put('message','Unable to open the MRI slices. Check your connection or extract the full offline kit.');
    });
  }
  function lesson(){
    const {result:r,threshold,template,id}=current;
    const binary=$('loss').value==='binary', n=r.pairs.length;
    put('labels',template.name+' · AFID '+id+' · '+(n===6?'Six reader pairs':'Three group comparisons'));
    put('repeat',n===6?'six times, once for each pair of readers':'three times, once for each split into two groups');
    put('task',binary?'Each time we give it the decision for that pair.':'Each time we give it the measured distance between the two marks.');
    put('explain',binary?
      'The same images receive '+r.count+' review '+(r.count===1?'label':'labels')+' and '+(n-r.count)+' pass '+(n-r.count===1?'label':'labels')+'. '+
        (r.count&&r.count<n?'These labels contradict one another. ':'')+
        'The prediction reflects how often the marks differ by more than '+threshold+' mm. The alignment is perfect in every case.':
      'Each distance measures how far apart the marks fall. If we called it an alignment error, the training examples would give a positive error to images that line up exactly.');
    $('answers').innerHTML=r.pairs.map(p=>'<span'+(binary&&p.above?' class="mr-flag"':'')+'><small>'+p.groups.join(' / ')+'</small>'+
      (binary?(p.above?'Review':'Pass'):mm(p.d))+'</span>').join('');
    if(binary){
      put('optimum',(100*r.rate).toFixed(1)+'%');
      put('reason','Predicted chance of an alert. With cross-entropy, the best prediction is the fraction of comparisons marked for review ('+r.count+' of '+n+'). The actual alignment error is 0 mm.');
    }else if($('loss').value==='mae'){
      put('optimum',mm(r.median));
      put('reason','A median gap minimises absolute error. '+
          (n===6?'Any value between the two middle gaps ties. We show their midpoint.':'The middle gap gives the minimum.'));
    }else{
      put('optimum',mm(r.mean));
      put('reason','The mean of the gaps minimises squared error. The best prediction for these labels is positive, even though the images align exactly.');
    }
  }
  function choose(i,copy=false){
    selected=i;copied=copy;
    Array.from($('pairs').children).forEach((b,j)=>b.setAttribute('aria-pressed',String(!copied&&j===i)));
    $('copy').setAttribute('aria-pressed',String(copied));
    $('first').setAttribute('aria-pressed',String(!copied&&i===0));
    $('last').setAttribute('aria-pressed',String(!copied&&i===current.result.pairs.length-1));
    showViews();
  }
  function refresh(){
    const key=$('template').value,template=data.templates[key],id=Number($('id').value);
    const threshold=Number($('threshold').value), mode=$('mode').value;
    const points=template.marks[id],r=model.compare(points,mode,threshold);
    current={key,id,threshold,template,result:r};
    if(selected>=r.pairs.length)selected=0;
    const individual=mode==='single';
    const target=id===15?'the same point on the edge of the right lateral ventricle':
        'the same anatomical landmark ('+$('id').querySelector('option[value="'+id+'"]').textContent.split(' · ')[1]+')';
    put('target',target);
    put('rule',threshold+' mm');
    put('try', individual?'Switch from readers 1 & 2 to readers 3 & 4.':
        'Try a different split between the two groups of readers.');
    put('first',individual?'Readers 1 & 2':'1+2 vs 3+4');
    put('last',individual?'Readers 3 & 4':'1+4 vs 2+3');
    put('pair-title',individual?'Try any reader pair':'Try any group split');
    put('summary',(individual?'Four readers give six pairs.':'Four readers give three group splits.')+
        ' Each star marks a false alarm at this threshold. The copied mark is excluded.');
    put('credit',template.name);
    $('credit').href='https://www.templateflow.org/templates/'+template.name+'/';
    put('limit',threshold.toFixed(1)+' mm');
    $('threshold').setAttribute('aria-valuetext',$('limit').textContent);
    put('median',mm(r.median));put('count',r.count+' of '+r.pairs.length);
    const axis=r.parts.indexOf(Math.max(...r.parts));
    put('axis',Math.round(r.parts[axis]*100)+'% of the total squared distance lies along the '+axes[axis]+' axis.');
    const container=$('pairs');
    container.style.setProperty('--mr-line',threshold*12.5+'%');
    const replace=container.children.length!==r.pairs.length;
    if(replace)container.textContent='';
    r.pairs.forEach((p,i)=>{
      let b=container.children[i];
      if(replace){
        b=document.createElement('button');b.type='button';
        b.addEventListener('click',()=>choose(i));container.appendChild(b);
      }
      const label=p.groups.join(' / ');
      b.setAttribute('aria-label','Compare '+p.groups.join(' and ')+', '+mm(p.d)+(p.above?', above threshold':', within threshold'));
      b.className=p.above?'mr-over':'';
      b.innerHTML='<span>'+label+'</span><span class="mr-track"><i style="width:'+p.d*12.5+'%"></i></span>'+
          '<span>'+fixed(p.d)+(p.above?' *':'')+'</span>';
    });
    $('xyz').innerHTML=points.map((pt,i)=>'<tr><th>Reader '+(i+1)+'</th>'+
      pt.map(x=>'<td>'+x.toFixed(3)+'</td>').join('')+'</tr>').join('');
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.plane===plane));
    $('marks').setAttribute('aria-pressed',String(marks));
    $('zoom').setAttribute('aria-pressed',String(zoom));
    choose(selected,copied);lesson();
  }
  for(const name of ['template','id','mode'])$(name).addEventListener('change',()=>{selected=0;copied=false;refresh();});
  $('copy').addEventListener('click',()=>choose(0,true));
  $('first').addEventListener('click',()=>choose(0));
  $('last').addEventListener('click',()=>choose(current.result.pairs.length-1));
  $('overlay').addEventListener('click',()=>{overlay=true;showViews();});
  $('separate').addEventListener('click',()=>{overlay=false;showViews();});
  for(const b of buttons)b.addEventListener('click',()=>{plane=b.dataset.plane;refresh();});
  $('zoom').addEventListener('click',()=>{zoom=!zoom;refresh();});
  $('marks').addEventListener('click',()=>{marks=!marks;refresh();});
  $('threshold').addEventListener('input',refresh);
  $('loss').addEventListener('change',lesson);
  $('reset').addEventListener('click',()=>{
    plane='coronal';overlay=true;zoom=true;marks=true;selected=0;copied=false;
    for(const [k,v] of Object.entries({template:'6',id:'15',mode:'single',threshold:'2',loss:'binary'}))$(k).value=v;
    refresh();
  });
  refresh();
};
