/* BioImago Methods Lab. Deterministic teaching data, no network or dependencies. */
(function (root) {
  'use strict';
  const create = (w,h,fn) => Array.from({length:w*h}, (_,i)=>fn(i%w, Math.floor(i/w), i));
  const sum = a => a.reduce((acc,value)=>acc+value,0);
  const clamp = (v,lo,hi) => Math.min(hi,Math.max(lo,v));

  function confusion(ref, mask) {
    let tp=0,fp=0,fn=0,tn=0;
    for (let i=0;i<ref.length;i++) {
      if (ref[i]) {if (mask[i]) tp++; else fn++;}
      else {if (mask[i]) fp++; else tn++;}
    }
    return {tp,fp,fn,tn,precision:tp+fp ? tp/(tp+fp) : null,
      recall:tp+fn ? tp/(tp+fn) : null,dice:2*tp/(2*tp+fp+fn)};
  }

  function countRegions(mask,w) {
    const seen=new Set();
    let count=0;
    for (let i=0;i<mask.length;i++) {
      if (seen.has(i) || !mask[i]) continue;
      const stack=[i];
      count++;
      while (stack.length) {
        const p=stack.pop();
        if (seen.has(p)) continue;
        seen.add(p);
        for (const q of [p-w,p+w,p%w ? p-1 : -1,p%w===w-1 ? -1 : p+1]) {
          if (mask[q] && !seen.has(q)) stack.push(q);
        }
      }
    }
    return count;
  }

  function segment(threshold, illumination) {
    const w=24,h=16;
    const disk=(x,y,cx)=>(x-cx)**2+(y-8)**2<=9;
    const ref=create(w,h,(x,y)=>disk(x,y,7)||disk(x,y,16));
    const gradient=create(w,h,x=>illumination==='flat' ? 0 : Math.round(108*x/(w-1)));
    const raw=create(w,h,(x,y,i)=>{
      const intensity=ref[i] ? (x<12 ? 103 : 148) : (y===8 && x>=11 && x<=12 ? 74 : 19);
      return intensity + (x*17+y*11+x*y)%15 + gradient[i];
    });
    const data=raw.map((v,i)=>illumination==='corrected' ? v-gradient[i] : v);
    const mask=data.map(v=>v>=threshold);
    return {w,h,raw,data,ref,mask,count:countRegions(mask,w),...confusion(ref,mask)};
  }

  // Peak brightness overlaps between compact puncta and broad distractors.
  const crops=[[230,1],[133,0],[84,0],[110,1],[168,0],[90,0],
               [188,1],[60,0],[98,0],[46,0],[153,1],[75,0]].map(([peak,label],i)=>{
    const x0=6+i%3,y0=6+(2*i+1)%3,width=label ? 1.15 : 2.85;
    const data=create(15,15,(x,y)=>Math.round(13+(peak-13)*Math.exp(-((x-x0)**2+(y-y0)**2)/(2*width**2))));
    return {data,peak:Math.max(...data),truth:Boolean(label)};
  });
  function classify(threshold,overrides={},missCost=3) {
    const ref=crops.map(c=>c.truth);
    const mask=crops.map((c,i)=>overrides[i] ?? (c.peak>=threshold));
    const stats=confusion(ref,mask);
    return {ref,mask,...stats,loss:missCost*stats.fn+stats.fp};
  }

  const kernels={
    original:[[0,0,0,0,1,0,0,0,0],1],
    box:[[1,1,1,1,1,1,1,1,1],9],
    binomial:[[1,2,1,2,4,2,1,2,1],16],
    sharpen:[[0,-1,0,-1,5,-1,0,-1,0],1],
    shift:[[0,0,0,1,0,0,0,0,0],1]
  };
  function processImage(filter,edge,x,y) {
    const w=13,h=11,[weights,divisor]=kernels[filter];
    const raw=create(w,h,(u,v)=>u===4 && v===5 ? 220 : (u>=8 ? 140 : 20));
    const read=(u,v)=>{
      if (u>=0&&u<w&&v>=0&&v<h) return raw[v*w+u];
      if (edge==='zero') return 0;
      return raw[clamp(v,0,h-1)*w+clamp(u,0,w-1)];
    };
    const patch=(u,v)=>create(3,3,(dx,dy)=>read(u+dx-1,v+dy-1));
    // Convolution reverses the kernel along both axes before the dot product.
    const flipped=weights.slice().reverse();
    const apply=p=>sum(p.map((value,i)=>value*flipped[i]));
    const out=create(w,h,(u,v)=>apply(patch(u,v))/divisor);
    const values=patch(x,y);
    return {w,h,raw,out,weights,flipped,divisor,values,numerator:apply(values),
      result:out[y*w+x],clipped:out.filter(v=>v<0 || v>255).length};
  }

  // Separable 2D transform. Forward transform unnormalised. Inverse divides by N².
  const N=32;
  const cos=create(N,N,(i,k)=>Math.cos(2*Math.PI*k*i/N));
  const sin=create(N,N,(i,k)=>Math.sin(2*Math.PI*k*i/N));
  function dft(re,im,inverse=false) {
    const sign=inverse ? 1 : -1;
    function axis(real,imag) {
      const r=new Float64Array(N*N),s=new Float64Array(N*N);
      for(let j=0;j<N;j++) for(let k=0;k<N;k++) {
        let a=0,b=0;
        for(let i=0;i<N;i++) {
          const p=i+j*N,q=i+k*N,c=cos[q],d=sign*sin[q];
          a+=real[p]*c-imag[p]*d;
          b+=real[p]*d+imag[p]*c;
        }
        // Transpose so that the next pass processes the other axis.
        r[k*N+j]=inverse ? a/N : a;
        s[k*N+j]=inverse ? b/N : b;
      }
      return [r,s];
    }
    return axis(...axis(re,im));
  }
  function fourier(freq,axis,phase,cutoff) {
    const u=axis==='y' ? 0 : freq, v=axis==='x' ? 0 : freq;
    const raw=create(N,N,(x,y)=>128+70*Math.cos(2*Math.PI*(u*x+v*y)/N+phase*Math.PI/180)
      +34*Math.cos(2*Math.PI*13*y/N));
    const [re,im]=dft(raw,new Float64Array(N*N));
    const spectrum=create(N,N,(x,y)=>{
      const kx=x-N/2,ky=y-N/2,p=(x+N/2)%N+N*((y+N/2)%N);
      const magnitude=Math.hypot(re[p],im[p])/(N*N);
      const pass=Math.hypot(kx,ky)<=cutoff;
      if (!pass) re[p]=im[p]=0;
      return {kx,ky,magnitude,pass};
    });
    const out=Array.from(dft(re,im,true)[0]);
    const rms=Math.sqrt(sum(raw.map((a,i)=>(a-out[i])**2))/(N*N));
    return {w:N,h:N,u,v,raw,spectrum,out,rms,pass:Math.hypot(u,v)<=cutoff,noise:cutoff>=13};
  }
  const api={segment,classify,crops,processImage,fourier,countRegions};
  if (typeof module!=='undefined' && module.exports) module.exports=api;
  else root.BioimagoModels=api;
})(globalThis);
