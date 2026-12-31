/* Pure geometry and empirical risk on a single, repeated input. All units are mm. */
((host)=>{
  'use strict';
  const single=[[[0],[1]],[[0],[2]],[[0],[3]],[[1],[2]],[[1],[3]],[[2],[3]]];
  const means=[[[0,1],[2,3]],[[0,2],[1,3]],[[0,3],[1,2]]];
  const sum=a=>a.reduce((s,n)=>s+n,0);
  const mean=a=>sum(a)/a.length;
  const centre=(points,ids)=>[0,1,2].map(j=>mean(ids.map(i=>points[i][j])));
  // Slicer RAS in physical units. Never quantise the coordinates used for distances.
  function compare(points,mode,threshold){
    if(!['single','means'].includes(mode)||!Number.isFinite(threshold)||threshold<0||
       points.length!==4||!points.every(p=>p.length===3&&p.every(Number.isFinite)))throw RangeError('Invalid MRI settings');
    const pairs=(mode==='single'?single:means).map(ids=>{
      const [a,b]=ids.map(group=>centre(points,group));
      const delta=b.map((v,j)=>v-a[j]),d=Math.hypot(...delta);
      return {groups:ids.map(group=>group.map(i=>i+1).join('+')),a,b,delta,d,above:d>threshold};
    });
    const ds=pairs.map(p=>p.d).sort((a,b)=>a-b),mid=(ds.length-1)/2;
    const squares=[0,1,2].map(j=>sum(pairs.map(p=>p.delta[j]**2))),ss=sum(squares);
    const count=pairs.filter(p=>p.above).length;
    return {pairs,mean:mean(ds),median:(ds[Math.floor(mid)]+ds[Math.ceil(mid)])/2,
      count,rate:count/ds.length,parts:squares.map(s=>ss?s/ss:0),focus:centre(points,[0,1,2,3])};
  }
  // The atlas PNGs retain the native 1 mm grid. Image rows run down the screen.
  function tile(data,key,plane,p,focus,zoom){
    const axes=data.axes[plane], [h,v,n]=axes, {columns,size,centre}=data;
    const level=Math.floor(p[n]+0.500000001), i=data.templates[key].levels[plane].indexOf(level);
    if(i<0)throw RangeError('No slice at this position');
    const raw=q=>[size/2+q[h]-centre[h],size/2-q[v]+centre[v]];
    const [cx,cy]=raw(focus), [x,y]=raw(p),side=zoom?67:size;
    const clamp=t=>Math.max(0,Math.min(size-side,Math.round(t-side/2)));
    const u=clamp(cx),w=clamp(cy);
    return {sx:(i%columns)*size+u,sy:Math.floor(i/columns)*size+w,side,
      x:(x-u)/side,y:(y-w)/side,level,normal:'xyz'[n],edges:[['L','R'],['P','A'],['I','S']][h],
      top:['R','A','S'][v]};
  }
  const api={compare,tile};
  if(typeof module==='object')module.exports=api;else host.BMLMRI=api;
})(globalThis);
