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
  let plane='coronal', zoom=false, marks=true, selected=0, current, previousAsset;
  const cache=new Map();
  function draw(canvas,asset,t,colour){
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
      ctx.translate(t.x*w,t.y*w);
      ctx.beginPath();
      for(let i=0;i<4;i++){ctx.moveTo(9,0);ctx.lineTo(32,0);ctx.rotate(Math.PI/2);}
      ctx.lineWidth=8;ctx.strokeStyle='#030d13';ctx.stroke();
      ctx.lineWidth=4;ctx.strokeStyle=colour;ctx.stroke();
      ctx.fillStyle=colour;ctx.fillRect(-2,-2,4,4);
    }
    ctx.restore();
  }
  function showViews(){
    const {key,result,template}=current, p=result.pairs[selected];
    const path='mri/'+key+'-'+plane+'.png';
    if(path!==previousAsset){
      previousAsset=path;
      for(const id of ['a','b'])$(id).style.visibility='hidden';
    }
    const views=['a','b'].map((id,j)=>{
      const t=model.tile(data,key,plane,p[id],result.focus,zoom);
      const who=(p.groups[j].includes('+')?'Mean ':'Rater ')+p.groups[j];
      put(id+'-who',who);put(id+'-slice',t.normal+' = '+t.level+' mm');
      $(id).setAttribute('aria-label',template.name+', '+plane+' slice, '+who+
          ', landmark '+$('id').value+', '+t.normal+' = '+t.level+' mm. '+(marks?'Crosshair at mark.':'Marks hidden.'));
      return t;
    });
    put('gap',mm(p.d)+' apart');
    if(current.id>=15&&current.id<=18){
      const ac=current.id<17, refs=template.marks[ac?1:2];
      const offset=group=>{
        const ids=group.split('+').map(Number);
        return ids.reduce((s,n)=>s+template.marks[current.id][n-1][1]-refs[n-1][1],0)/ids.length;
      };
      put('guide','The protocol uses the coronal plane through the '+
        (ac?'anterior commissure (AC, point 1).':'posterior commissure (PC, point 2).')+
        ' Relative to each '+(p.groups[0].includes('+')?'group’s mean':'rater’s')+
        ' commissure mark, the two y offsets in template coordinates are '+p.groups.map(g=>signed(offset(g))).join(' and ')+
        ' mm. Use the axial view to inspect this direction.');
    }else{
      put('guide','Try two different pairs. Which direction accounts for most of the disagreement? Change the viewing plane to inspect that direction.');
    }
    put('delta',['Δx','Δy','Δz'].map((v,j)=>v+' '+signed(p.delta[j])).join('   ')+' mm');
    let img=cache.get(path);
    if(!img){
      img=new Image();
      cache.set(path,img);
      img.onload=()=>{if(path===previousAsset)showViews();};
      img.onerror=()=>{
        cache.delete(path);
        if(path===previousAsset){
          $('message').hidden=false;
          put('message','Unable to open the MRI slices. Check your connection or extract the full offline kit.');
        }
      };
      img.src=path;
    }
    const ready=img.complete && img.naturalWidth>0;
    $('message').hidden=!!ready;
    if(!ready){put('message','Loading MRI sections…');return;}
    ['a','b'].forEach((id,j)=>{
      draw($(id),img,views[j],j?'#ffbf63':'#73fff1');
      $(id).style.visibility='visible';
    });
  }
  function lesson(){
    const {result:r,threshold,template,id}=current;
    put('labels',template.name+' · AFID '+id+' · '+r.pairs.length+' comparisons');
    const mode=$('loss').value;
    if(mode==='binary'){
      put('optimum',(100*r.rate).toFixed(1)+'%');
      put('reason','The optimal probability equals the fraction of labels above '+threshold.toFixed(1)+
          ' mm ('+r.count+' of '+r.pairs.length+'). It describes these annotations. The image has not moved.');
    }else if(mode==='mae'){
      put('optimum',mm(r.median));
      put('reason','Absolute error is minimised by a median distance. '+
          (r.pairs.length===6?'Any value between the two middle distances ties. We show their midpoint.':'The middle of the three distances gives the minimum.'));
    }else{
      put('optimum',mm(r.mean));
      put('reason','The mean of these distances minimises squared error. The input is identical every time, yet the best prediction for these labels is positive.');
    }
  }
  function choose(i){
    selected=i;
    Array.from($('pairs').children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
    showViews();
  }
  function refresh(){
    const key=$('template').value,template=data.templates[key],id=Number($('id').value);
    const threshold=Number($('threshold').value), mode=$('mode').value;
    const points=template.marks[id],r=model.compare(points,mode,threshold);
    current={key,id,threshold,template,result:r};
    if(selected>=r.pairs.length)selected=0;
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
    $('xyz').innerHTML=points.map((pt,i)=>'<tr><th>Rater '+(i+1)+'</th>'+
      pt.map(x=>'<td>'+x.toFixed(3)+'</td>').join('')+'</tr>').join('');
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.plane===plane));
    $('marks').setAttribute('aria-pressed',String(marks));
    $('zoom').setAttribute('aria-pressed',String(zoom));
    choose(selected);lesson();
  }
  for(const name of ['template','id','mode'])$(name).addEventListener('change',()=>{selected=0;refresh();});
  for(const b of buttons)b.addEventListener('click',()=>{plane=b.dataset.plane;refresh();});
  $('zoom').addEventListener('click',()=>{zoom=!zoom;refresh();});
  $('marks').addEventListener('click',()=>{marks=!marks;refresh();});
  $('threshold').addEventListener('input',refresh);
  $('loss').addEventListener('change',lesson);
  $('reset').addEventListener('click',()=>{
    plane='coronal';zoom=false;marks=true;selected=0;
    for(const [k,v] of Object.entries({template:'6',id:'15',mode:'single',threshold:'2',loss:'mse'}))$(k).value=v;
    refresh();
  });
  refresh();
};
