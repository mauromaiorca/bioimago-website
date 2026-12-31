/* AFIDs (Taha et al., 2023) via BML-003. The coordinate test runs locally. */
(() => {
  const box=document.getElementById('shift-test');
  if(!box||!window.BMLMRIData) return;
  const get=id=>box.querySelector('#'+id);
  const direction=get('shift-axis'), slider=get('shift-size');
  const sets=['6','09'].map(id=>window.BMLMRIData.templates[id].marks);
  function update(){
    const axis=Number(direction.value), h=Number(slider.value);
    const delta=(p,q,shift)=>Math.hypot(...p.map((v,i)=>v-q[i]+(i===axis?shift:0)));
    const signed=(h>0?'+':'')+h.toFixed(1).replace('-','−')+' mm';
    get('shift-mm').textContent=signed;
    const label=h===0?'Identity':[['left','right'],['posterior','anterior'],['inferior','superior']][axis][+(h>0)];
    slider.setAttribute('aria-valuetext',h===0?'Identity':Math.abs(h).toFixed(1)+' mm '+label);
    const [p,,,q]=sets[0]['15'];
    const values=[delta(p,q,h),delta(q,p,h)];
    const counts=sets.map(set=>{
      let n=0;
      for(const four of Object.values(set)) for(const a of four) for(const b of four)
        if(a!==b&&delta(a,b,h)<delta(a,b,0)-1e-10) n++;
      return n;
    });
    values.forEach((v,i)=>{get('shift-d'+i).textContent=v.toFixed(2)+' mm';});
    counts.forEach((n,i)=>{get('shift-n'+i).textContent=n+' / 384';});
    const v=Math.abs(h).toFixed(1);
    get('shift-note').textContent=h===0?'At identity the known error is zero. Both file orders still give 2.77 mm.':
      'Known error of '+v+' mm '+label+'. '+(Math.min(...values)<delta(p,q,0)-1e-10?'Only the '+(values[0]<values[1]?'first':'second')+' order gives a smaller distance.':'Neither order gives a smaller distance.');
  }
  direction.addEventListener('change',update);
  slider.addEventListener('input',update);
  get('shift-zero').addEventListener('click',()=>{slider.value='0'; update();});
  get('shift-reset').addEventListener('click',()=>{direction.value='1';slider.value='2';update();});
  update();
  box.hidden=false;
})();
