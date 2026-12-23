/* BML-002. Synthetic data, morphology and transforms. No network or dependencies. */
((host)=>{
  'use strict';
  function create(n){
  if(![16,32,64,256].includes(n))throw Error('Unsupported grid');
  const unit=n/16, size=n*n, seq=(count,f)=>Array.from({length:count},(_,i)=>f(i));
  const plane=f=>seq(size,i=>f(i%n,Math.floor(i/n),i));
  const sum=a=>a.reduce((s,x)=>s+x,0), times=(a,b)=>a.map((v,i)=>v*b[i]);
  // Original BioImago branching vessel phantom. Each # occupies one detector
  // cell at 16 × 16. Finer grids integrate the same fixed field of view.
  const vessel=[
    '................',
    '...#......#.....',
    '...#......#..##.',
    '.###......####..',
    '...##.....##....',
    '....####.###.##.',
    '......#####..#..',
    '.......###.###..',
    '.......#####....',
    '....#..###......',
    '..#######.......',
    '.....####.......',
    '......###.......',
    '......###.......',
    '.....####.......',
    '................'
  ];
  const model=plane((x,y)=>Number(vessel[Math.floor(y/unit)][Math.floor(x/unit)]==='#'));
  const wrap=i=>(i%n+n)%n, wave=i=>i<n/2?i:i-n;
  const radius=i=>Math.hypot(wave(i%n),wave(Math.floor(i/n)%n),wave(Math.floor(i/size)));
  const radial=Float64Array.from({length:n===256?size:size*n},(_,i)=>radius(i));
  const partner=i=>wrap(-(i%n))+n*wrap(-Math.floor(i/n));
  const centred=i=>wrap(i%n+n/2)+n*wrap(Math.floor(i/n)+n/2);
  function footprint(shape,r){
    const offsets=[];
    for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){
      if(shape==='cross'&&x*y!==0)continue;
      if(shape==='disc'&&x*x+y*y>r*r)continue;
      offsets.push([x,y]);
    }
    return offsets;
  }
  function morphology(input,op,shape='cross',radius=1){
    const offsets=footprint(shape,radius);
    // A clipped, symmetric neighbourhood on the finite grid. No periodic wrap.
    const sweep=(a,dilate)=>plane((x,y)=>{
      let v=dilate?0:1;
      for(const [dx,dy] of offsets){
        const xx=x+dx,yy=y+dy;
        if(xx>=0&&xx<n&&yy>=0&&yy<n)v=(dilate?Math.max:Math.min)(v,a[xx+n*yy]);
      }
      return v;
    });
    const plus=a=>sweep(a,true),minus=a=>sweep(a,false);
    switch(op){
      case 'dilate':return plus(input);
      case 'erode':return minus(input);
      case 'open':return plus(minus(input));
      case 'close':return minus(plus(input));
      case 'gradient':{const e=minus(input);return plus(input).map((v,i)=>v-e[i]);}
      case 'tophat':{const o=plus(minus(input));return input.map((v,i)=>v-o[i]);}
      default:throw Error('Unknown morphology operation');
    }
  }
  function components(a){
    const remaining=new Set(a.flatMap((v,i)=>v>=.5?[i]:[]));
    let regions=0;
    while(remaining.size){
      const queue=[remaining.values().next().value];
      remaining.delete(queue[0]);regions++;
      for(const i of queue){
        for(const j of [i+n,i-n,i%n?i-1:-1,i%n<n-1?i+1:-1]){
          if(remaining.delete(j))queue.push(j);
        }
      }
    }
    return regions;
  }
  // Truncated Gaussian, renormalised independently at the field boundaries.
  function blur(a,sigma){
    if(!sigma)return a.slice();
    const r=Math.ceil(3*sigma),weights=seq(2*r+1,k=>Math.exp(-((k-r)**2)/(2*sigma*sigma)));
    function pass(a,stride){
      return a.map((v,i)=>{
        const x=Math.floor(i/stride)%n;
        let s=0,w=0;
        for(let j=-r;j<=r;j++)if(x+j>=0&&x+j<n){
          s+=a[i+j*stride]*weights[j+r];w+=weights[j+r];
        }
        return s/w;
      });
    }
    let out=a.slice();
    for(let stride=1;stride<a.length;stride*=n)out=pass(out,stride);
    return out;
  }
  function preset(name){
    switch(name){
      case 'blank':return plane(()=>0);
      case 'full':return plane(()=>1);
      case 'trace':return model.slice();
      case 'loose':return plane((x,y)=>Number((((x+.5)/unit-8)/9.3)**2+(((y+.5)/unit-8)/9.45)**2<=1));
      case 'soft':return blur(preset('loose'),unit);
      case 'defects':return plane((x,y,i)=>{const j=Math.floor(x/unit)+16*Math.floor(y/unit);return [17,222,235].includes(j)?1:[119,120].includes(j)?0:model[i];});
      default:throw Error('Unknown mask');
    }
  }
  // Radix-2 Fourier transform on each axis. Inverse scaling is applied once.
  const cos=seq(n,i=>Math.cos(2*Math.PI*i/n)),sin=seq(n,i=>Math.sin(2*Math.PI*i/n));
  const reversed=seq(n,k=>{
    let v=0;
    for(let d=n;d>1;d>>=1,k>>=1)v=(v<<1)|(k&1);
    return v;
  });
  function dft(a,imag=null,inverse=false){
    if(a.length!==size&&(n>64||a.length!==size*n))throw Error('Grid mismatch');
    const re=Float64Array.from(a),im=imag?Float64Array.from(imag):new Float64Array(a.length);
    for(let stride=1;stride<a.length;stride*=n){
      for(let base=0;base<a.length;base+=n*stride)for(let l=0;l<stride;l++){
        const start=base+l;
        for(let i=0;i<n;i++)if(i<reversed[i]){
          const x=start+i*stride,y=start+reversed[i]*stride;
          const r=re[x],t=im[x];re[x]=re[y];im[x]=im[y];re[y]=r;im[y]=t;
        }
        for(let width=2;width<=n;width*=2){
          const half=width/2;
          for(let offset=0;offset<n;offset+=width)for(let j=0;j<half;j++){
            const t=j*n/width,c=cos[t],s=inverse?sin[t]:-sin[t];
            const x=start+(offset+j)*stride,y=x+stride*half;
            const r=c*re[y]-s*im[y],u=s*re[y]+c*im[y];
            re[y]=re[x]-r;im[y]=im[x]-u;re[x]+=r;im[x]+=u;
          }
        }
      }
    }
    if(inverse)for(let i=0;i<a.length;i++){re[i]/=a.length;im[i]/=a.length;}
    return {re,im};
  }
  const invert=f=>Array.from(dft(f.re,f.im,true).re);
  const power=(f,i)=>f.re[i]**2+f.im[i]**2;
  const filter=(f,weights)=>({re:times(f.re,weights),im:times(f.im,weights)});
  function frequency(a,lo,hi,gate){
    const f=dft(a);
    const weights=gate.map((v,i)=>radial[i]>=lo&&radial[i]<=hi?v:0);
    const g=filter(f,weights),out=invert(g);
    const before=sum(seq(size,i=>power(f,i))),after=sum(seq(size,i=>power(g,i)));
    return {weights,out,energy:before>1e-16?after/before:null,
      amplitude:seq(size,i=>Math.log1p(Math.sqrt(power(f,i))))};
  }
  function correlate(a,b){
    if(a.length!==b.length)throw Error('Inputs must share a grid');
    const f=dft(a),g=dft(b);
    return shells(f,g,a.length);
  }
  function shells(f,g,length){
    const bins=seq(n/2-1,k=>({k:k+1,count:0,aa:0,bb:0,ab:0}));
    for(let i=0;i<length;i++){
      const bin=bins[Math.floor(radial[i]+.5)-1];
      if(!bin)continue;
      bin.count++;
      bin.aa+=power(f,i);bin.bb+=power(g,i);
      bin.ab+=f.re[i]*g.re[i]+f.im[i]*g.im[i];
    }
    return bins.map(({k,count,aa,bb,ab})=>({k,count,value:aa<1e-18||bb<1e-18?null:
      Math.max(-1,Math.min(1,ab/Math.sqrt(aa*bb)))}));
  }
  // An extruded plane is separable. Its 3D FFT is the outer product of
  // a 2D spectrum with the 1D transform of the slab. This keeps painting live.
  function slab(a,depth){
    const f=dft(a),re=new Float64Array(n*size),im=new Float64Array(n*size);
    for(let k=0;k<n;k++){
      let x=0,y=0;
      for(let z=(n-depth)/2;z<(n+depth)/2;z++){
        x+=cos[k*z%n];y-=sin[k*z%n];
      }
      for(let i=0;i<size;i++){
        re[i+k*size]=f.re[i]*x-f.im[i]*y;
        im[i+k*size]=f.re[i]*y+f.im[i]*x;
      }
    }
    return {re,im};
  }
  function compareRecording(image,mask,d3,depth){
    return d3?shells(slab(mask,depth),slab(image,6*unit),size*n):correlate(mask,image);
  }
  function volume(a,depth){
    return seq(n*size,i=>Math.abs(Math.floor(i/size)-(n-1)/2)<depth/2?a[i%size]:0);
  }
  // Deterministic pseudo-random Gaussian draws for repeatable teaching controls.
  function noise(length,seed){
    let x=seed>>>0;
    const u=()=>{
      x=(Math.imul(x,1664525)+1013904223)>>>0;
      return (x+.5)/4294967296;
    };
    return seq(length,()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u()));
  }
  function pair(signal,seed,sd,noiseOnly){
    // No shared frequency components in rings/shells 3 and above before multiplication.
    const low=noiseOnly?signal.map(()=>0):invert(filter(dft(signal),signal.map((_,i)=>Number(radial[i]<=2))));
    const a=noise(signal.length,seed),b=noise(signal.length,seed+987654321);
    return {low,a:low.map((v,i)=>v+sd*a[i]),b:low.map((v,i)=>v+sd*b[i])};
  }
  function experiment(image,mask,{dim=2,depth=n,seed=42,sd=.08,noiseOnly=false,clean=image,repeat=null}={}){
    const s=dim===2?image:volume(image,6*unit),m=dim===2?mask:volume(mask,depth);
    const truth=clean===image?s:dim===2?clean:volume(clean,6*unit);
    const {a,b}=repeat?{a:s,b:dim===2?repeat:volume(repeat,6*unit)}:pair(truth,seed,sd,noiseOnly);
    const soft=blur(m,1);
    return {shape:correlate(m,s),raw:correlate(a,b),
      weighted:correlate(times(a,m),times(b,m)),soft:correlate(times(a,soft),times(b,soft))};
  }
  function selection(seed){
    const a=noise(size,seed),b=noise(size,seed+987654321);
    const order=seq(size,i=>i).sort((i,j)=>a[j]-a[i]);
    const fixed=plane((x,y)=>Number(x>=4&&x<12&&y>=6&&y<10));
    const brightest=new Set(order.slice(0,32));
    const top=plane((x,y,i)=>Number(brightest.has(i)));
    const stats=m=>[sum(times(a,m))/32,sum(times(b,m))/32];
    return {a,b,top,fixed,selected:stats(top),planned:stats(fixed)};
  }
  return {create,n,size,seq,plane,sum,times,model,footprint,morphology,components,blur,preset,
    dft,invert,power,compareRecording,frequency,partner,centred,radial,correlate,volume,noise,pair,selection,experiment};
  }
  const api=create(16);
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else host.BML2=api;
})(globalThis);
