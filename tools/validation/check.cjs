/* Numerical checks and one reproducible solution per metric, using Node alone. */
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const web=fs.existsSync(path.join(__dirname,'measure.js'))?__dirname:path.resolve(__dirname,'../../site/methods-lab/bml-001');
const M=require(path.join(web,'measure.js'));
const read=dir=>fs.readFileSync(path.join(web,dir,'index.html'),'utf8');
const data=dir=>JSON.parse(read(dir)
  .match(/<script id="lab-data" type="application\/json">(.*?)<\/script>/s)[1]);
const offline=fs.existsSync(path.join(web,'cases/index.html'));
const {games}=data(offline?'':'metrics');
const {categories,cases}=data(offline?'cases':'');
const pitfalls=data('pitfalls');
const approx=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-10,a+' != '+b);
const plans={sensitivity:[5,0],specificity:[0,5],precision:[0,5],npv:[5,0],
  balanced:[4,0],youden:[3,0],fpr:[0,4],fnr:[4,0],fdr:[0,4],dice:[2,2],
  iou:[3,2],f2:[4,0],mcc:[3,3],kappa:[3,2],lrplus:[0,3],lrminus:[5,0],area:[3,0]};
const changes={accuracy:[44],hd:[0,21],hd95:[0],assd:[31,36],nsd:[0,9],
  detect:[44],pq:[31,36],countError:[0]};
const shifts={auc:[[6,90]],ap:[[1,22]],brier:[[1,18],[6,85]],logloss:[[1,15]]};
function solution(g){
  const state=M.initial(g);
  if(shifts[g.id])return {sliders:shifts[g.id]};
  if(g.id==='froc')return {cutoff:61};
  if(changes[g.id])return {edits:changes[g.id]};
  const [hits,extras]=plans[g.id];
  return {edits:[...[...state.ref].filter(i=>!state.pred.has(i)).slice(0,hits),
                 ...[...state.pred].filter(i=>!state.ref.has(i)).slice(0,extras)]};
}
module.exports={solution};
if(require.main===module){
  const routes=offline?['','cases','pitfalls']:['metrics','','pitfalls'];
  const labels=['01 Learn metrics interactively','02 Ten research cases','03 Validation pitfalls'];
  for(const [i,dir] of routes.entries()){
    const page=read(dir);
    assert(page.includes('<details class="bml-why" id="motivation">'));
    assert(page.includes('&gt;&gt;more')&&page.includes('motivation.css'));
    const nav=page.match(/<nav class="mx-tabs".*?<\/nav>/s)[0];
    const tabs=Array.from(nav.matchAll(/<a ([^>]+)>(.*?)<\/a>/g));
    assert.deepEqual(tabs.map(t=>t[2].replace(/<[^>]+>/g,'')),labels);
    assert.deepEqual(tabs.map(t=>t[1].includes('aria-current="page"')),routes.map((_,j)=>j===i));
    if(i===0){
      assert(page.includes('id="compare"')&&page.includes('id="example"'));
      assert(page.includes('id="target" hidden')&&page.includes('id="test" hidden'));
    }
  }
  assert.equal(games.length,30);
  const keys=new Set(games.map(g=>g.id));
  assert.equal(keys.size,games.length);
  for(const g of games){
    const s=M.initial(g),plan=solution(g);
    const measure=()=>g.seed==='scores'?M.ranked(s.scores):g.seed==='candidates'?M.detection(s.cutoff):M.evaluate(s.ref,s.pred);
    const matches=scores=>Object.entries(g.limits).every(([k,[lo,hi]])=>
      Number.isFinite(scores[k])&&(lo===null||scores[k]>=lo-1e-10)&&(hi===null||scores[k]<=hi+1e-10));
    assert(!matches(measure()),'already solved '+g.id);
    assert((plan.edits||plan.sliders||[plan.cutoff]).length<=g.budget,g.id);
    for(const i of plan.edits||[])if(!s.pred.delete(i))s.pred.add(i);
    for(const [k,v] of plan.sliders||[])s.scores[k]=v/100;
    if(plan.cutoff)s.cutoff=plan.cutoff;
    const scores=measure();
    assert(matches(scores),g.id+' '+JSON.stringify(scores));
    assert(g.formula&&g.use&&g.meaning&&g.pitfall&&g.challenge&&g.hint);
    console.log(g.id,Number(scores[g.id].toFixed(5)));
  }
  for(const c of cases)assert(categories[c.category]&&keys.has(c.game)&&c.outputs.length===3&&c.metrics.length===3,c.id);
  assert.equal(new Set(cases.map(c=>c.id)).size,10);
  assert.equal(new Set(cases.map(c=>c.category)).size,4);
  assert.equal(pitfalls.reduce((n,i)=>n+i.aims.length,0),13);
  approx(M.prevalence(1).precision,90/585);approx(M.prevalence(20).precision,1800/2200);
  for(let i=1;i<=40;i++){
    const s=M.prevalence(i);approx(s.sensitivity,.9);approx(s.specificity,.95);
    assert.equal(s.tp+s.fp+s.tn+s.fn,10000);
  }
  const blank=new Set(),a=new Set([0,1,3,4]),b=new Set([1,2,4,5]);
  const empty=M.evaluate(blank,blank,3);
  assert.equal(empty.accuracy,1);
  for(const k of ['dice','iou','sensitivity','precision','kappa','mcc','hd','nsd','pq','detect'])assert.equal(empty[k],null,k);
  const known=M.evaluate(a,b,3);
  approx(known.hd,1);approx(known.nsd,1);approx(known.dice,.5);approx(known.iou,1/3);
  approx(known.accuracy,5/9);approx(known.specificity,3/5);approx(known.kappa,.1);
  approx(known.balanced,.55);approx(known.mcc,.1);approx(known.lrplus,1.25);
  assert.equal(M.matching([[0,1],[0]]),2);
  assert.equal(M.matching([[1],[1],[1]]),1);
  assert.equal(M.regions(new Set([9,10]),10).length,2);
  assert.equal(M.regions(new Set([0,11]),10).length,2);
  const shift=M.initial({seed:'shift'});
  approx(M.evaluate(shift.ref,shift.pred).pq,0);
  for(let n=1;n<=3;n++)for(const size of [3,8]){
    const s=M.evaluate(new Set(M.square(1,2,size,12)),new Set(M.square(1+n,2,size,12)),12);
    approx(s.dice,1-n/size);approx(s.hd,n);
  }
  const big=M.square(1,3,7,14),spots=[39,95,151],ref=new Set([...big,...spots]);
  const x=M.evaluate(ref,new Set(big),14),y=M.evaluate(ref,new Set([...M.square(2,4,5,14),...spots]),14);
  approx(x.sensitivity,49/52);approx(x.hits/x.referenceCount,.25);
  assert.equal((100*x.sensitivity).toFixed(1),'94.2');
  approx(y.sensitivity,28/52);approx(y.hits/y.referenceCount,1);
  approx(x.dice,98/101);approx(x.detect,.4);approx(y.detect,1);assert(x.dice>y.dice);
  for(let tp=0;tp<=18;tp++)for(let fp=0;fp<=82;fp++){
    const s=M.binary(tp,82-fp,fp,18-tp);
    approx(s.dice,2*s.iou/(1+s.iou));approx(s.balanced,(s.youden+1)/2);
    approx(s.sensitivity+s.fnr,1);approx(s.specificity+s.fpr,1);
    if(tp+fp>0)approx(s.fdr+s.precision,1);
  }
  const ties=M.ranked([.5,.5,.5,.5],[1,1,0,0]);
  approx(ties.auc,.5);approx(ties.ap,.5);approx(ties.brier,.25);approx(ties.logloss,Math.log(2));
  approx(M.ranked([.1,.2,.3],[0,1,1]).auc,1);
  assert.equal(M.ranked([.8,.9],[1,1]).auc,null);
  const thresholds=M.range(101);
  assert.deepEqual(thresholds.filter(t=>{const s=M.threshold(t);return s.tp>=7&&s.fp<=4;}),[44,45]);
  assert.deepEqual(thresholds.filter(t=>{const s=M.threshold(t);return s.precision>=.8&&s.tp>=4;}),[63,64,65,66,67,68]);
  assert.deepEqual(thresholds.filter(t=>{const s=M.detection(t);return s.froc>=.8&&s.perScan<=1;}),[57,58,59,60,61]);
  const agg=M.aggregation(12);approx(agg.patientA,.64);approx(agg.patientB,.76);
  approx(agg.fieldA,12.26/14);approx(agg.fieldB,11.08/14);
  assert(M.aggregation(3).fieldA<M.aggregation(3).fieldB);
  console.log('All 30 challenges, case references, pitfalls and numerical checks passed.');
}
