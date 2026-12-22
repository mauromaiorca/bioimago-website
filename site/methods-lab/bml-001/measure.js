/* BML-001, second edition. Pure, dependency-free calculations. */
((host) => {
  'use strict';
  const range = n => Array.from({length:n},(_,i)=>i);
  const sum = a => a.reduce((x,y)=>x+y,0);
  const mean = a => sum(a)/a.length;
  const ratio = (x,y) => y===0 ? null : x/y;
  const N=10;
  const square=(x,y,n,w=N)=>range(n*n).map(k=>(y+Math.floor(k/n))*w+x+k%n);
  const standard=[...square(1,3,3),...square(6,3,3)];
  const outside=[0,9,90,99,4,94,20,29,60,69,2,7,92,97,74,75,84,85,80,89];
  const bridge=[44,45];
  const startScores=[.91,.82,.72,.64,.55,.42,.32,.12];
  const truth=[1,0,1,1,0,0,1,0];
  function initial(c) {
    const ref=new Set(standard);
    const cells=c.seed==='bridge'?[...standard,...bridge]:
      c.seed==='shift'?[...square(2,3,3),...square(7,3,3)]:
      c.seed==='rare'?[ ]:c.seed==='split'?[...standard.filter(i=>i!==32&&i!==41),...bridge]:
      [...standard.slice(0,c.tp), ...outside.slice(0,c.fp)];
    if(c.seed==='rare') {ref.clear();ref.add(44);}
    return {ref,pred:new Set(cells),scores:startScores.slice(),cutoff:80};
  }
  function binary(tp,tn,fp,fn) {
    const n=tp+tn+fp+fn;
    const tpr=ratio(tp,tp+fn),tnr=ratio(tn,tn+fp);
    const either=tpr==null||tnr==null;
    const expected=ratio((tp+fp)*(tp+fn)+(tn+fn)*(tn+fp),n*n);
    const accuracy=ratio(tp+tn,n);
    return {
      tp,tn,fp,fn,accuracy,sensitivity:tpr,specificity:tnr,precision:ratio(tp,tp+fp),
      npv:ratio(tn,tn+fn),fpr:ratio(fp,tn+fp),fnr:ratio(fn,tp+fn),fdr:ratio(fp,tp+fp),
      balanced:either?null:(tpr+tnr)/2,youden:either?null:tpr+tnr-1,
      dice:ratio(2*tp,2*tp+fp+fn),iou:ratio(tp,tp+fp+fn),f2:ratio(5*tp,5*tp+fp+4*fn),
      mcc:ratio(tp*tn-fp*fn,Math.sqrt((tp+fp)*(tp+fn)*(tn+fp)*(tn+fn))),
      kappa:n?ratio(accuracy-expected,1-expected):null,
      lrplus:either?null:ratio(tpr,fp/(tn+fp)),lrminus:either?null:ratio(fn/(tp+fn),tnr),
      area:ratio(fp-fn,tp+fn)
    };
  }
  function regions(mask,w) {
    const todo=new Set(mask),result=[];
    while(todo.size) {
      const first=todo.values().next().value;
      const group=new Set([first]);
      todo.delete(first);
      for (const p of group) {
        for(const q of [p-w,p+w,p%w?p-1:-1,p%w<w-1?p+1:-1]) if(todo.delete(q))group.add(q);
      }
      result.push(group);
    }
    return result;
  }
  const centroid=(g,w)=>[mean([...g].map(p=>p%w)),mean([...g].map(p=>Math.floor(p/w)))];
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  // Augmenting paths find a maximum-cardinality one-to-one matching of centres.
  function matching(edges) {
    const taken=new Map();
    function pair(i,seen) {
      for (const j of edges[i]) {
        if (seen.has(j))continue;
        seen.add(j);
        if (!taken.has(j)||pair(taken.get(j),seen)) {taken.set(j,i);return true;}
      }
      return false;
    }
    edges.forEach((_,i)=>pair(i,new Set()));
    return taken.size;
  }
  function objects(ref,pred,w) {
    const a=regions(ref,w),b=regions(pred,w);
    const hits=matching(a.map(g=>b.flatMap((h,j)=>distance(centroid(g,w),centroid(h,w))<=1?[j]:[])));
    const denom=a.length+b.length;
    let total=0,pairs=0;
    for(const g of a)for(const h of b){
      const shared=[...h].filter(i=>g.has(i)).length;
      const iou=shared/(g.size+h.size-shared);
      // Strict > 0.5 makes the matches unique for disjoint objects within each set.
      if(iou>.5){total+=iou;pairs++;}
    }
    return {referenceCount:a.length,count:b.length,hits,pairs,total,
      detect:ratio(2*hits,denom),pq:ratio(2*total,denom),countError:Math.abs(a.length-b.length)};
  }
  // Sample each exposed unit edge at its midpoint, including the frame.
  function contour(mask,w) {
    const points=[];
    for(const i of mask) {
      const x=i%w,y=Math.floor(i/w);
      if(!x||!mask.has(i-1)) points.push([x,y+.5]);
      if(x===w-1||!mask.has(i+1))points.push([x+1,y+.5]);
      if(!mask.has(i-w))points.push([x+.5,y]);
      if(!mask.has(i+w))points.push([x+.5,y+1]);
    }
    return points;
  }
  function surface(ref,pred,w,tolerance=1) {
    const a=contour(ref,w),b=contour(pred,w);
    if(!a.length||!b.length) return {hd:null,hd95:null,assd:null,nsd:null,edges:0,close:0};
    const directed=(p,q)=>p.map(x=>Math.min(...q.map(y=>distance(x,y)))).sort((x,y)=>x-y);
    const ab=directed(a,b),ba=directed(b,a);
    const d=ab.concat(ba),n=d.length,close=d.filter(x=>x<=tolerance).length;
    const perc=a=>a[Math.ceil(.95*a.length)-1];
    return {hd:Math.max(...d),hd95:Math.max(perc(ab),perc(ba)),assd:mean(d),nsd:close/n,edges:n,close};
  }
  function evaluate(ref,pred,w=N,tolerance=1) {
    const tp=[...pred].filter(i=>ref.has(i)).length;
    const fp=pred.size-tp,fn=ref.size-tp;
    return {...binary(tp,w*w-tp-fp-fn,fp,fn),...surface(ref,pred,w,tolerance),...objects(ref,pred,w)};
  }
  // Tied scores enter together. AP uses the increase in recall as the weight.
  function ranked(scores,labels=truth) {
    const positive=sum(labels),negative=labels.length-positive;
    let tp=0,fp=0,ap=0,wins=0;
    const levels=[...new Set(scores)].sort((a,b)=>b-a);
    const steps=[];
    for(const t of levels) {
      const ids=scores.flatMap((s,i)=>s===t?[i]:[]);
      const add=sum(ids.map(i=>labels[i])),neg=ids.length-add;
      wins+=add*(negative-fp-neg/2);
      tp+=add;fp+=neg;
      ap+=add*(tp/(tp+fp));
      steps.push({t,tp,fp});
    }
    const brier=mean(scores.map((s,i)=>(s-labels[i])**2));
    const logloss=mean(scores.map((s,i)=>-Math.log(labels[i]?s:1-s)));
    return {auc:ratio(wins,positive*negative),ap:ratio(ap,positive),wins,steps,brier,logloss};
  }
  // Operating point chosen on constructed development pixels.
  const peaks=[94,87,76,68,61,53,45,34];
  const spot=[21,22,23,31,32,33,42,52];
  const signal=range(100).map(i=>spot.includes(i)?peaks[spot.indexOf(i)]:
    ({24:81,73:62,85:57,54:47,15:43,46:40,68:35,17:32}[i]??(9+(i*7)%21)));
  function threshold(t) {
    const ref=new Set(spot),pred=new Set(range(100).filter(i=>signal[i]>=t));
    const tp=spot.filter(i=>pred.has(i)).length,fp=pred.size-tp;
    return {ref,pred,...binary(tp,92-fp,fp,8-tp)};
  }
  function prevalence(percent) {
    // At 10,000 units all integer percentage steps have exact integer counts.
    const pos=100*percent,neg=10000-pos;
    return binary(9*pos/10,19*neg/20,neg/20,pos/10);
  }
  function aggregation(n) {
    const a=[.94,.52,.46],b=[.80,.77,.71];
    const fields=v=>(n*v[0]+v[1]+v[2])/(n+2);
    return {fieldA:fields(a),fieldB:fields(b),patientA:mean(a),patientB:mean(b)};
  }
  // Each known target can be matched once, in descending confidence order.
  const candidates=[[1,'A',96],[4,'',91],[2,'C',86],[1,'A',78],[1,'B',74],
                    [3,'',68],[2,'',64],[3,'E',61],[4,'',56],[2,'D',54]];
  function detection(cutoff) {
    const matched=new Set();
    let fp=0;
    const calls=candidates.map(([scan,id,score])=>{
      let status='Excluded';
      if(score>=cutoff){
        if(!id||matched.has(id)){status=id?'FP · repeat':'FP';fp++;}
        else{matched.add(id);status='Hit';}
      }
      return {scan,id,score,status};
    });
    return {froc:matched.size/5,hits:matched.size,perScan:fp/4,fp,calls};
  }
  const api={prevalence,detection,range,square,initial,binary,evaluate,ranked,truth,threshold,signal,aggregation,matching,regions};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else host.BML=api;
})(globalThis);
