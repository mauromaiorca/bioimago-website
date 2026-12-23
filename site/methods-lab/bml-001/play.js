/* BioImago Methods Lab. Progress stays in this open page. */
(() => {
  'use strict';
  const $=key=>document.getElementById(key);
  const el=(tag,cls='',text='')=>{
    const n=document.createElement(tag); n.className=cls; n.textContent=text; return n;
  };
  const button=(label,fn,cls='')=>{
    const n=el('button',cls,label);n.type='button';n.addEventListener('click',fn);return n;
  };
  const M=window.BML;
  if ($('player').dataset.mode==='cases' && /^#(experiment|how|try|applications|results|sources|bml-.+)$/.test(location.hash)){
    location.replace($('original').getAttribute('href')+location.hash);
    return;
  }
  const data=JSON.parse($('lab-data').textContent);
  const fmt=(v,places=3)=>v==null?'Undefined':Number.isInteger(v)?String(v):v.toFixed(places);
  const announce=(node,good,text)=>{
    node.className='mx-feedback '+(good?'correct':'retry');
    node.textContent=text;
    node.hidden=false;
  };
  function navigate(items,onChange) {
    let index=-1;
    const select=$('activity');
    function show(i) {
      if(i===index)return;
      index=i;
      select.value=items[i].id;
      $('position').textContent=(i+1)+' / '+items.length;
      $('back').disabled=i===0;
      $('ahead').disabled=i===items.length-1;
      onChange(items[i],i);
    }
    const hash=()=>{const i=items.findIndex(o=>o.id===location.hash.slice(1));if(i>=0)show(i);};
    function go(i) {
      if(!items[i])return;
      if(location.hash!=='#'+items[i].id) location.hash=items[i].id;
      show(i);
    }
    select.addEventListener('change',()=>go(items.findIndex(o=>o.id===select.value)));
    $('back').addEventListener('click',()=>go(index-1));
    $('ahead').addEventListener('click',()=>go(index+1));
    window.addEventListener('hashchange',hash);
    document.querySelectorAll('[data-jump]').forEach(a=>a.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      go(items.findIndex(o=>o.id===a.dataset.jump));
      $('player').scrollIntoView({block:'start'});
      select.focus({preventScroll:true});
    }));
    hash();
    if(index<0)show(0);
    return ()=>{if(index<items.length-1)go(index+1);else go(0);};
  }

  function casebook(){
    const {cases,categories}=data;
    const attempts=cases.map(()=>({steps:[],done:false}));
    const titles=['What is the primary task?','Which output and method fit?','How would you validate it?'];
    let current,idx,step,record;
    const panel=$('question');
    const order=(rows,seed)=>{
      const copy=rows.map(([name,reason],i)=>({name,reason,i}));
      const offset=seed%copy.length;
      return copy.slice(offset).concat(copy.slice(0,offset));
    };
    function render(focus=false){
      panel.replaceChildren();
      $('progress').textContent=attempts.filter(a=>a.done).length+' of '+cases.length+' cases complete';
      const steps=el('ol','mx-steps');
      ['Task','Output','Validation'].forEach((label,i)=>{
        const n=el('li',i<step?'past':i===step?'present':'',(i<step?'✓ ':String(i+1)+'  ')+label);
        if(step===i)n.setAttribute('aria-current','step');
        steps.append(n);
      });
      const heading=el('h3','',titles[step]||'A defensible evaluation plan');
      heading.tabIndex=-1;
      panel.append(steps,heading);
      if(step===3) {
        const list=el('dl','mx-plan');
        [['Task',categories[current.category][0]],['Output',current.outputs[0][0]],['Validation',current.metrics[0][0]]].forEach(([term,text])=>{
          list.append(el('dt','',term),el('dd','',text));
        });
        const link=el('a','mx-link','Explore the related metric →');
        link.href=data.metricURL+'#'+current.game;
        const group=el('div','mx-actions');
        const result=record.steps.filter(s=>s.tries===1).length;
        group.append(button(idx===cases.length-1?'First case':'Next case →',advance,'mx-primary'),link);
        panel.append(list,el('p','mx-learning',current.closer),
          el('p','mx-sub',result+' of 3 decisions correct on the first attempt.'),group);
      } else {
        const rows=step===0?categories:step===1?current.outputs:current.metrics;
        const answer=step===0?current.category:0;
        const progress=record.steps[step]??={tries:0};
        const choices=el('div','mx-options'),feedback=el('p');
        feedback.setAttribute('role','status');
        feedback.hidden=true;
        const next=button(step===2?'Review the plan →':'Continue →',()=>{
          step++;if(step===3)record.done=true;render(true);
        },'mx-primary');
        next.hidden=true;
        for(const row of order(rows,idx*5+step*2+1)) {
          const btn=button(row.name,()=>{
            if(progress.solved)return;
            progress.tries++;
            const win=row.i===answer;
            for(const b of choices.children)b.className='mx-option';
            btn.classList.add(win?'correct':'retry');
            const note=step===0 ? (win?current.why:row.reason+' Compare that unit with the stated endpoint.') : row.reason;
            announce(feedback,win,(win?'Correct. ':'Try again. ')+note);
            if(win) {
              progress.solved=true;
              for(const b of choices.children) b.setAttribute('aria-disabled','true');
              next.hidden=false;
            }
          },'mx-option');
          choices.append(btn);
        }
        panel.append(choices,feedback,next);
      }
      if(focus)heading.focus();
    }
    const advance=navigate(cases,(item,i)=>{
      current=item;idx=i;record=attempts[i];step=record.done?3:0;
      if(!record.done)record.steps=[];
      $('modality').textContent=item.modality;
      $('case-title').textContent=item.title;
      $('brief').textContent=item.question;
      $('illustration').replaceChildren($('scene-'+item.id).content.cloneNode(true));
      render();
    });
    $('again').addEventListener('click',()=>{attempts[idx]=record={steps:[],done:false};step=0;render(true);});
  }

  const maskClass=(ref,pred,i)=>ref.has(i)?(pred.has(i)?'hit':'miss'):(pred.has(i)?'extra':'none');
  const label={hit:'true positive',miss:'false negative',extra:'false positive',none:'true negative'};
  function preview(node,ref,pred,n=10){
    node.replaceChildren();
    node.style.setProperty('--cols',n);
    M.range(n*n).forEach(i=>node.append(el('i','mx-pixel '+maskClass(ref,pred,i))));
  }
  const stat=(term,value)=>{
    const row=el('div');row.append(el('dt','',term),el('dd','',value));return row;
  };
  // The PR staircase assigns each recall increment the precision at its right edge.
  function plot(kind,stats){
    const box=$('plot');
    const pr=kind==='ap',froc=kind==='froc',roc=kind==='auc';
    box.hidden=!(pr||froc||roc);
    if(box.hidden)return;
    const points=[];
    let marker;
    if(froc){
      for(const row of [100,...stats.calls.map(c=>c.score)]){
        const {perScan,froc}=M.detection(row);
        points.push([perScan,froc]);
      }
      marker=[stats.perScan,stats.froc];
    }else if(roc){
      points.push([0,0],...stats.steps.map(s=>[s.fp/4,s.tp/4]));
    }else {
      let last=0;
      for(const {tp,fp} of stats.steps) {
        const recall=tp/4;
        if(recall>last)points.push([last,tp/(tp+fp)],[recall,tp/(tp+fp)]);
        last=recall;
      }
    }
    const svg=(tag,attrs,text='')=>{
      const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));
      node.textContent=text;return node;
    };
    const xMax=froc?1.25:1;
    const x=v=>42+v*300/xMax,y=v=>138-112*v;
    const coords=points.map(([a,b])=>x(a)+','+y(b)).join(' ');
    const chart=svg('svg',{viewBox:'0 0 370 184','aria-hidden':'true'});
    const caption=froc?'Free-response ROC':pr?'Precision and recall':'Receiver operating characteristic';
    const title=pr?'Precision':'Sensitivity';
    const horizontal=froc?'False calls per scan':pr?'Recall':'False positive rate';
    const text=(px,py,t,anchor='middle')=>chart.append(svg('text',{x:px,y:py,'text-anchor':anchor},t));
    for(const n of [0,.5,1]){
      chart.append(svg('line',{x1:x(0),x2:x(xMax),y1:y(n),y2:y(n),stroke:'#c3cfca'}));
      text(32,y(n)+4,n,'end');
    }
    for(const n of froc?[0,.5,1,1.25]:[0,.25,.5,.75,1])text(x(n),155,n);
    text(x(0),15,title,'start');text(192,178,horizontal);
    if(froc){
      chart.append(svg('line',{x1:x(1),y1:y(0),x2:x(1),y2:y(1),stroke:'#a0482d','stroke-dasharray':'4 3'}));
    }else{
      chart.append(svg('polygon',{points:x(0)+','+y(0)+' '+coords+' '+x(1)+','+y(0),fill:'#a2dcc3','fill-opacity':'.55'}));
      if(roc)chart.append(svg('line',{x1:x(0),y1:y(0),x2:x(1),y2:y(1),stroke:'#748682','stroke-dasharray':'4 3'}));
    }
    chart.append(svg('polyline',{points:coords,fill:'none',stroke:'#11634f','stroke-width':2.5}));
    if(marker)chart.append(svg('circle',{cx:x(marker[0]),cy:y(marker[1]),r:5,fill:'#a0482d',stroke:'white','stroke-width':1.5}));
    const note=froc?'The dot marks the current threshold. The dashed line marks one false call per scan.':
      pr?'Step area equals average precision. Each gain in recall uses precision at that threshold.':
      'Shaded area equals ROC AUC. The dashed diagonal represents chance ranking.';
    box.replaceChildren(el('figcaption','',caption),chart,el('p','mx-sub',note));
  }
  function learnMetrics(){
    const games=data.games,solved=new Set(),sessions=new Map();
    const example=$('example'),compare=$('compare'),modeButton=$('mode-switch');
    const examples={rare:{seed:'rare'},mixed:{tp:14,fp:4},bridge:{seed:'bridge'},
      shift:{seed:'shift'},outliers:{tp:18,fp:2}};
    let game,seed,state,ranked,candidates,undo,editing,stats,editCount,missed,focus=44,challenge=false;
    const cells=[],scores=[],grid=$('prediction'),control=$('test'),notice=$('notice');
    const names=Object.fromEntries(games.map(g=>[g.id,g.name]));
    Object.assign(names,{perScan:'False positives / scan',hits:'Matched targets',fp:'False calls'});
    const formulas=Object.fromEntries(games.map(g=>[g.id,g.formula]));
    Object.assign(formulas,{perScan:'False calls / 4 scans',hits:'Distinct targets found out of 5',fp:'Unmatched or repeated calls'});
    const other={froc:'perScan',accuracy:'sensitivity',sensitivity:'precision',specificity:'sensitivity',precision:'sensitivity',
      npv:'sensitivity',balanced:'accuracy',youden:'balanced',fpr:'fdr',fnr:'sensitivity',fdr:'fpr',
      dice:'iou',iou:'dice',f2:'dice',mcc:'accuracy',kappa:'accuracy',lrplus:'lrminus',lrminus:'lrplus',
      area:'dice',hd:'hd95',hd95:'hd',nsd:'assd',assd:'hd',detect:'countError',countError:'detect',pq:'detect',
      auc:'ap',ap:'auc',brier:'logloss',logloss:'brier'};
    // The learner can leave an experiment, solve a puzzle, then continue editing.
    const sessionId=()=>game.id+(challenge?'-challenge':'-explore');
    function remember(){
      if(game)sessions.set(sessionId(),{state,undo,example:example.value,compare:compare.value});
    }
    function loadSession(){
      const saved=sessions.get(sessionId());
      editing=null;
      modeButton.textContent=challenge?'Back to exploration':'Try a challenge';
      $('metric-family').textContent=challenge?'Your challenge':game.group;
      for(const id of ['progress','target','comparison','hint'])$(id).hidden=!challenge;
      $('player').classList.toggle('is-challenge',challenge);
      $('example-wrap').hidden=challenge;
      $('live-comparison').hidden=challenge;
      $('hint').open=false;
      example.value=saved?.example||'suggested';
      const compatible=candidates?['perScan','hits','fp']:games.filter(g=>
        g.id!==game.id && g.seed!=='candidates' && (g.seed==='scores')===ranked).map(g=>g.id);
      compare.replaceChildren(...compatible.map(key=>Object.assign(el('option','',names[key]),{value:key})));
      compare.value=saved?.compare||other[game.id];
      reset(saved);
    }
    modeButton.addEventListener('click',()=>{
      remember();challenge=!challenge;loadSession();
    });
    example.addEventListener('change',()=>reset());
    compare.addEventListener('change',refresh);
    function move(i,activate) {
      cells[focus].tabIndex=-1;focus=i;cells[i].tabIndex=0;
      if(activate)cells[i].focus();
    }
    function stash(){
      undo.push({pred:new Set(state.pred),scores:state.scores.slice(),cutoff:state.cutoff});
    }
    for(const i of M.range(100)){
      const cell=button('',()=>{
        move(i,false);stash();
        if (!state.pred.delete(i))state.pred.add(i);
        refresh();
      },'mx-pixel');
      cell.tabIndex=i===focus?0:-1;
      cell.addEventListener('focus',()=>move(i,false));
      cell.addEventListener('keydown',e=>{
        const x=i%10;
        const dest={ArrowLeft:x?i-1:i,ArrowRight:x<9?i+1:i,ArrowUp:i>=10?i-10:i,
          ArrowDown:i<90?i+10:i,Home:i-x,End:i-x+9}[e.key];
        if(typeof dest==='number'){e.preventDefault();move(dest,true);}
      });
      cells.push(cell);grid.append(cell);
    }
    for(const [i,y] of M.truth.entries()){
      const wrap=el('label','mx-slider'),key=String.fromCharCode(65+i);
      const input=el('input');Object.assign(input,{type:'range',min:1,max:99,step:1});
      const v=el('b');
      wrap.append(el('span',y?'pos':'neg',key+'  '+(y?'positive':'negative')),input,v);
      input.addEventListener('input',()=>{
        if(editing!==i){stash();editing=i;}
        state.scores[i]=Number(input.value)/100;
        refresh();
      });
      input.addEventListener('change',()=>{editing=null;});
      scores.push({input,v});$('sliders').append(wrap);
    }
    $('cutoff').addEventListener('input',()=>{
      if(editing!=='cutoff'){stash();editing='cutoff';}
      state.cutoff=Number($('cutoff').value);refresh();
    });
    $('cutoff').addEventListener('change',()=>{editing=null;});
    function refresh(){
      notice.hidden=true;
      $('next-challenge').hidden=true;
      control.hidden=!challenge;
      $('undo').disabled=undo.length===0;
      const {ref,pred}=state;
      if(candidates) {
        stats=M.detection(state.cutoff);
        editCount=Number(state.cutoff!==seed.cutoff);
        $('cutoff').value=state.cutoff;
        $('cut-value').textContent=(state.cutoff/100).toFixed(2);
        $('cutoff').setAttribute('aria-valuetext',$('cut-value').textContent);
        $('calls').replaceChildren(...stats.calls.map(c=>{
          const row=el('tr',c.status==='Hit'?'included':c.status==='Excluded'?'excluded':'false-call');
          for(const v of [c.scan,c.id||'—',(c.score/100).toFixed(2),c.status])row.append(el('td','',String(v)));
          return row;
        }));
      }else if (ranked) {
        stats=M.ranked(state.scores);
        editCount=state.scores.filter((v,i)=>v!==seed.scores[i]).length;
        scores.forEach(({input,v},i)=>{
          input.value=Math.round(state.scores[i]*100);
          input.setAttribute('aria-valuetext',state.scores[i].toFixed(2));
          v.textContent=state.scores[i].toFixed(2);
        });
        const order=M.range(8).sort((a,b)=>state.scores[b]-state.scores[a]);
        $('order').replaceChildren(...order.map(i=>el('span',M.truth[i]?'pos':'neg',String.fromCharCode(65+i)+(M.truth[i]?' +':' −'))));
      }else{
        stats=M.evaluate(ref,pred);
        editCount=M.range(100).filter(i=>pred.has(i)!==seed.pred.has(i)).length;
        cells.forEach((c,i)=>{
          const type=maskClass(ref,pred,i);
          c.className='mx-pixel '+type;
          c.setAttribute('aria-label','Row '+(Math.floor(i/10)+1)+', column '+(i%10+1)+', '+label[type]);
          c.setAttribute('aria-pressed',String(pred.has(i)));
        });
        for(const k of ['tp','fp','tn','fn'])$('mx-'+k).textContent=stats[k];
        $('area-text').textContent=pred.size+' positive · '+stats.count+(stats.count===1?' region':' regions');
      }
      const main=game.id,second=challenge?other[main]:compare.value,value=stats[main];
      plot(main,stats);
      $('value').textContent=fmt(value);
      $('value').classList.toggle('undefined',value===null);
      const {tp,tn,fp,fn}=stats;
      const detailed={
        accuracy:(tp+tn)+' / 100 correct pixels',sensitivity:tp+' / '+(tp+fn)+' reference positives',
        specificity:tn+' / '+(tn+fp)+' reference negatives',precision:tp+' / '+(tp+fp)+' positive calls',
        npv:tn+' / '+(tn+fn)+' negative calls',
        balanced:'('+fmt(stats.sensitivity)+' + '+fmt(stats.specificity)+') / 2',
        youden:fmt(stats.sensitivity)+' + '+fmt(stats.specificity)+' − 1',
        fpr:fp+' / '+(fp+tn)+' reference negatives',fnr:fn+' / '+(fn+tp)+' reference positives',
        fdr:fp+' / '+(fp+tp)+' positive calls',
        dice:2*tp+' / '+(2*tp+fp+fn)+' · twice the overlap / total areas',
        iou:tp+' / '+(tp+fp+fn)+' pixels in the union',
        f2:5*tp+' / '+(5*tp+4*fn+fp)+' · FN weighted by 4',
        kappa:'Observed agreement '+fmt(stats.accuracy),
        mcc:'TP × TN − FP × FN = '+(tp*tn-fp*fn),
        lrplus:fmt(stats.sensitivity)+' / '+fmt(stats.fpr),
        lrminus:fmt(stats.fnr)+' / '+fmt(stats.specificity),
        area:(fp-fn)+' / '+(tp+fn)+' reference pixels',
        froc:stats.hits+' / 5 targets · '+stats.fp+' false calls in 4 scans',
        detect:stats.hits+' centre matches · '+stats.referenceCount+' targets',
        countError:stats.count+' predicted · '+stats.referenceCount+' reference',
        pq:stats.pairs+' matches · Σ IoU '+fmt(stats.total),
        nsd:stats.close+' of '+stats.edges+' edge samples within τ = 1 px',
        auc:stats.wins+' / 16 pairs, with half credit for ties',
        ap:'Four positives · equal scores enter together',
        brier:'Mean squared error · 8 images',logloss:'Mean negative log probability · 8 images'
      };
      const msg=value===null?'A required denominator is zero or a contour is empty.':detailed[main]||(['hd','assd','hd95'].includes(main)?'Boundary distance in pixels':'Current prediction');
      $('detail').textContent=msg;
      const announceValue=game.name+' '+fmt(value)+'. '+names[second]+' '+fmt(stats[second])+'. ';
      if(!challenge){
        $('compare-value').textContent=fmt(stats[second]);
        $('compare-formula').textContent=formulas[second];
        $('spoken').textContent=announceValue+msg;
        return;
      }
      $('comparison').replaceChildren(stat(names[second],fmt(stats[second])),stat('Changed',editCount+' / '+game.budget));
      missed=Object.entries(game.limits).filter(([k,[lo,hi]])=>stats[k]==null ||
        (lo!=null&&stats[k]<lo-1e-10)||(hi!=null&&stats[k]>hi+1e-10)).map(([k])=>{
          const name=names[k]||({tp:'True positives',fp:'False positives',pairs:'Matched pairs',perScan:'False calls per scan'})[k];
          return name+' = '+fmt(stats[k],5);
        });
      $('spoken').textContent=announceValue+editCount+' changed of '+game.budget+'. '+msg;
    }
    function reset(saved){
      const start=challenge||ranked||candidates?game:(examples[example.value]||game);
      seed=M.initial(start);state=saved?.state||M.initial(start);
      undo=saved?.undo||[];editing=null;
      $('hint').open=false;
      if(!ranked&&!candidates){
        preview($('reference'),seed.ref,seed.ref);
        $('ref-count').textContent=seed.ref.size+' positive';
        $('reference').setAttribute('aria-label',start.seed==='rare'?'One foreground pixel at row five, column five.':'Two three-by-three squares in rows four through six, columns two through four and seven through nine.');
      }
      refresh();
    }
    $('reset').addEventListener('click',()=>reset());
    $('undo').addEventListener('click',()=>{
      if(undo.length){Object.assign(state,undo.pop());editing=null;refresh();}
    });
    $('clear').addEventListener('click',()=>{stash();state.pred.clear();refresh();});
    $('match').addEventListener('click',()=>{stash();state.pred=new Set(state.ref);refresh();});
    control.addEventListener('click',()=>{
      if(!challenge)return;
      const win=!missed.length && editCount<=game.budget;
      const text=editCount>game.budget?'Too many changes. Undo edits or restore some original values.':
        missed.length?'Still outside the target. '+missed.join(' · ')+'. '+game.challenge:
        'Solved. '+game.name+' = '+fmt(stats[game.id])+'. '+game.pitfall;
      announce(notice,win,text);
      if(win){
        solved.add(game.id);
        $('progress').textContent=solved.size+' of '+games.length+' solved';
        $('next-challenge').hidden=false;
        $('next-challenge').focus({preventScroll:true});
        control.hidden=true;
      }
    });
    const advance=navigate(games,(item,index)=>{
      remember();
      game=item;ranked=game.seed==='scores';candidates=game.seed==='candidates';
      $('metric-title').textContent=item.name;
      $('goal').textContent=item.challenge;
      $('limit').textContent=candidates?'Adjust one global threshold. Include candidates at or above it.':'Change up to '+game.budget+' '+(ranked?'score':'pixel')+(game.budget>1?'s':'')+' from the starting values.';
      $('formula').textContent=item.formula;
      $('tip').textContent=item.hint;
      $('meaning').textContent=item.meaning;
      $('use').textContent=item.use;
      $('pitfall').textContent=item.pitfall;
      $('mask-game').hidden=ranked||candidates;
      $('candidate-game').hidden=!candidates;
      $('score-game').hidden=!ranked;
      $('next-challenge').textContent=index===games.length-1?'First metric →':'Next metric →';
      $('dice-link').hidden=!['dice','iou','countError','detect','pq'].includes(game.id);
      loadSession();
    });
    $('next-challenge').addEventListener('click',()=>{advance();$('activity').focus({preventScroll:true});});
  }
  function pitfalls() {
    const solved=new Set();
    let item,idx,goal,amount,correct,lesson,reveal=false;
    const field=$('pit-content'),quiz=$('quiz'),feedback=$('pit-note');
    const select=$('aim'),slider=$('parameter');
    function mask(name,ref,pred,n){
      const fig=el('figure');
      const view=el('div','mx-grid');
      view.setAttribute('aria-hidden','true');
      preview(view,ref,pred,n);
      fig.append(el('figcaption','',name),view);
      field.append(fig);
      return fig;
    }
    function pair(fig,s){
      if(reveal)fig.append(el('p','mx-readout',s));
    }
    function category(){
      const small=[39,95,151];
      const big=M.square(1,3,7,14),ref=new Set([...big,...small]);
      const a=new Set(big),b=new Set([...M.square(2,4,5,14),...small]);
      mask('Reference · 4 objects',ref,ref,14);
      for(const [name,pred] of [['A · large only',a],['B · all centres',b]]) {
        const s=M.evaluate(ref,pred,14);
        const fig=mask(name,ref,pred,14);
        pair(fig,'Dice '+fmt(s.dice)+' · Object F1 '+fmt(s.detect));
        pair(fig,'Pixel recall '+(100*s.sensitivity).toFixed(1)+'% · Object recall '+(100*s.hits/s.referenceCount)+'%');
      }
      correct=goal===0?1:0;
      lesson='A covers 49 of 52 reference pixels but finds one of four centres. B matches all four centres and underestimates the large region. '+(goal===0?'For localisation, B wins with object F1 = 1.':'For foreground Dice, A wins with 98/101 ≈ 0.970.')+' Change the endpoint and try again.';
    }
    function size(){
      const scores=[];
      for(const side of [3,8]) {
        const ref=new Set(M.square(1,2,side,12)),pred=new Set(M.square(1+amount,2,side,12));
        const s=M.evaluate(ref,pred,12,1);
        scores.push(s);
        pair(mask(side+' × '+side+' pixels',ref,pred,12),'Dice '+fmt(s.dice)+' · HD '+fmt(s.hd)+' px · NSD '+fmt(s.nsd));
      }
      correct=goal===0?0:2;
      lesson='For a translation of d pixels, these squares have Dice = 1 − d / side. Here the scores are '+fmt(scores[0].dice)+' and '+fmt(scores[1].dice)+'. The maximum boundary distance is '+amount+' px for each. '+(amount===1?'Both surfaces lie within the declared one-pixel tolerance.':'The shift exceeds the one-pixel tolerance. Only some of the boundary remains within it.')+' A tolerance should come from the measurement requirements before testing.';
    }
    function prevalence(){
      const s=M.prevalence(amount);
      const table=el('table','mx-cohort');
      const labels=['Accuracy','Sensitivity','Specificity','Precision','NPV'];
      const ratios=[[s.tp+s.tn,10000],[s.tp,s.tp+s.fn],[s.tn,s.tn+s.fp],[s.tp,s.tp+s.fp],[s.tn,s.tn+s.fn]];
      const rows=[['Reference','Flagged','Released','Total'],
        ['Pattern',s.tp,s.fn,s.tp+s.fn],['No pattern',s.fp,s.tn,s.tn+s.fp],
        ['Total',s.tp+s.fp,s.fn+s.tn,10000]];
      const body=el('tbody');
      rows.forEach((v,i)=>{
        const tr=el('tr');
        v.forEach((item,j)=>{
          const type=(i>0&&i<3&&j>0&&j<3)?(i===1?(j===1?'hit':'miss'):(j===1?'extra':'none')):'';
          const cell=el(i&&j?'td':'th',type,item.toLocaleString('en-GB'));
          if(!i||!j)cell.scope=i?'row':'col';
          tr.append(cell);
        });
        body.append(tr);
      });
      table.append(body);
      field.append(table);
      correct=[1,2,3,4,0][goal];
      if(reveal){
        const result=el('dl','mx-cohort-stats');
        ratios.forEach(([num,den],i)=>result.append(stat(labels[i],(100*num/den).toFixed(2)+'%')));
        field.append(result);
      }
      const [num,den]=ratios[correct];
      lesson=labels[correct]+' = '+num+' / '+den+' = '+(100*num/den).toFixed(2)+'%. At '+amount+'% prevalence, '+s.fp+' of '+(s.tp+s.fp)+' flagged fields are false alarms. Change prevalence and compare the results. Sensitivity and specificity stay fixed by design. Predictive values change with the case mix.';
    }
    function aggregation(){
      const table=el('table','mx-cohort');
      const head=el('thead'),body=el('tbody');
      const values=M.aggregation(amount);
      const row=(root,items,header=false)=>{
        const tr=el('tr');
        items.forEach((v,i)=>{
          const cell=el(header||!i?'th':'td','',String(v));
          if(header||!i)cell.scope=header?'col':'row';
          tr.append(cell);
        });
        root.append(tr);
      };
      row(head,['Patient','Fields','A · recall','B · recall'],true);
      row(body,['P1',amount,'0.94','0.80']);
      row(body,['P2',1,'0.52','0.77']);
      row(body,['P3',1,'0.46','0.71']);
      table.append(head,body);field.append(table);
      if(reveal){
        const result=el('dl','mx-cohort-stats');
        result.append(stat('Equal field weights · A / B',fmt(values.fieldA)+' / '+fmt(values.fieldB)),
          stat('Equal patient weights · A / B',fmt(values.patientA)+' / '+fmt(values.patientB)));
        field.append(result);
      }
      correct=goal===0?1:0;
      const winner=values.fieldA>values.fieldB?'A':'B';
      lesson='Averaging per patient favours B (0.760 versus 0.640). With '+amount+' field'+(amount===1?'':'s')+' from P1, the average over fields favours '+winner+'. Change the number of fields. The patient means stay fixed. For patient-level uncertainty, keep observations from one patient together.';
    }
    function threshold(){
      const a=M.threshold(amount);
      const input=mask('Intensity · 0 to 100',new Set(),new Set(),10);
      [...input.lastChild.children].forEach((n,i)=>{
        const light=Math.round(M.signal[i]*2.55);
        n.style.background='rgb('+light+','+light+','+light+')';
        n.textContent=String(M.signal[i]);
        n.style.color=light<130?'white':'black';
        n.className='mx-pixel mx-intensity';
      });
      mask('Reference · 8 positives',a.ref,a.ref,10);
      mask('Intensity ≥ '+amount,a.ref,a.pred,10);
      const stats=el('dl','mx-cohort-stats');
      stats.append(stat('Sensitivity',fmt(a.sensitivity)),stat('Precision',fmt(a.precision)),stat('False positives',a.fp));
      field.append(stats);
      correct=goal===0 ? a.sensitivity>=.875&&a.fp<=4 : a.precision>=.8&&a.tp>=4;
      lesson=(goal===0?'Thresholds 44–45 recover seven of eight positives with four extras.':'Thresholds 63–68 give four hits out of five calls. Only half the foreground survives.')+' This is a development field. Freeze the threshold and test it on independent specimens. Selecting and reporting the best cut-off on the same field would be optimistic.';
    }
    const total=data.reduce((n,it)=>n+it.aims.length,0);
    const remaining=()=>item.aims.findIndex((_,i)=>!solved.has(item.id+i));
    function check(win,reason) {
      if(win) {
        reveal=true;solved.add(item.id+goal);field.replaceChildren();draw();
        if(item.id!=='threshold')for(const node of quiz.children)node.setAttribute('aria-disabled','true');
        $('progress').textContent=solved.size+' of '+total+' endpoints solved';
        $('pit-next').textContent=remaining()>=0?'Switch endpoint →':idx===data.length-1?'First experiment →':'Next experiment →';
        $('pit-next').hidden=false;
      }
      announce(feedback,win,win?'Correct. '+lesson:'Try again. '+reason);
    }
    function draw(){
      ({category,size,prevalence,aggregation,threshold})[item.id]();
    }
    function render(){
      field.replaceChildren();
      field.className='mx-pit-board board-'+item.id;
      reveal=false;feedback.hidden=true;$('pit-next').hidden=true;
      goal=Number(select.value);
      amount=Number(slider.value);
      $('param-value').textContent=amount;
      $('decision').textContent=item.prompts[goal];
      draw();
      quiz.replaceChildren();
      if(item.id==='threshold'){
        quiz.append(button('Check threshold',()=>check(correct,item.clues[goal]),'mx-primary'));
      }else item.options.forEach((opt,i)=>{
        const b=button(opt,()=>{
          if(reveal)return;
          for(const node of quiz.children)node.className='mx-option';
          b.classList.add(i===correct?'correct':'retry');
          check(i===correct,item.clues[goal]);
        },'mx-option');
        quiz.append(b);
      });
    }
    function reset(){
      select.replaceChildren(...item.aims.map((s,i)=>Object.assign(el('option','',s),{value:String(i)})));
      select.value='0';
      $('param-wrap').hidden=!item.range;
      if(item.range){
        const [name,min,max,value]=item.range;
        $('param-label').textContent=name;
        Object.assign(slider,{min,max,value});
      }
      render();
    }
    select.addEventListener('change',render);
    slider.addEventListener('input',()=>{
      // For a solved conceptual question, keep the comparison in view while exploring.
      if(reveal&&item.id!=='threshold'){
        amount=Number(slider.value);$('param-value').textContent=amount;check(true);
      }else render();
    });
    $('again').addEventListener('click',reset);
    const advance=navigate(data,(o,i)=>{
      item=o;idx=i;
      $('pit-title').textContent=o.name;
      $('pit-brief').textContent=o.description;
      $('pit-next').textContent=idx===data.length-1?'First experiment →':'Next experiment →';
      $('key').hidden=item.id==='aggregation';
      reset();
    });
    $('pit-next').addEventListener('click',()=>{
      if(remaining()>=0){
        select.value=String(remaining());render();select.focus();
      }else {advance();$('activity').focus({preventScroll:true});}
    });
  }
  ({cases:casebook,games:learnMetrics,pitfalls})[$('player').dataset.mode]();
  $('player').hidden=false;
  $('requires-scripts').hidden=true;
})();
