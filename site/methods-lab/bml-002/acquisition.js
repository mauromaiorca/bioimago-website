/* BML-002. Fixed-field image formation on a fine grid, then detector integration. */
((host)=>{
  'use strict';
  const base=typeof module==='object'?require('./math.js'):host.BML2;
  const fields=typeof module==='object'?require('./reference-fields.js'):host.BMLReferenceFields;
  const field=128, side=256, fine=base.create(side);
  // A deterministic reference with known edges, stripe periods and point features.
  const truth=fine.plane((x,y,i)=>{
    if(!fine.model[i])return 0;
    const u=(x+.5)/16,v=(y+.5)/16,d=Math.abs(u-7.5);
    if(v<6)return .94;
    if(v>10.9)return .78;
    if(v>8&&v<9&&d<2.8)return .57+.4*Math.cos(2*Math.PI*20*(u-7.5)/16);
    if(v>6&&v<7&&d<2.5)return .76+.19*Math.cos(2*Math.PI*8*(u-7.5)/16);
    if(v>7.12&&v<7.88&&d<1.38)return Math.hypot(d-.71,v-7.5)<.2?1:.48;
    if(d>3.7&&v>8.5)return .78+.21*Math.cos(2*Math.PI*2*v);
    return .82;
  });
  const binary=fine.model;
  const references={detail:truth,binary,vase:fields.vase,duck:fields.duck,hybrid:fields.hybrid};
  const names={detail:'Pixel alien · fine structure',binary:'Pixel alien · binary',vase:'Rubin’s vase',duck:'Animal sketch',hybrid:'Hybrid portrait'};
  const sources={
    vase:{title:'Rubin’s vase',creator:'Bioimago',year:2026,rights:'CC BY 4.0',
      url:'rubin-vase-field.svg',file:'rubin-vase-field.svg',sourceRegionXYWH:[0,0,1024,1024]},
    hybrid:{title:'Hybrid portrait',creator:'Bioimago',year:2026,method:'https://doi.org/10.1145/1141911.1141919',
      transform:'Registered greyscale samples, local contrast adjustment and Fourier filtering, summed and quantised to 8 bits',
      components:[
        {title:'Albert Einstein',creator:'Harris & Ewing Studio, National Portrait Gallery, Smithsonian Institution',year:1921,
          url:'https://www.si.edu/object/albert-einstein%3Anpg_S_NPG.84.288',rights:'CC0 1.0',file:'einstein-1921.png',band:'High pass, 16–22 cycles per field transition'},
        {title:'Marilyn Monroe, Korea, 1954',creator:'USMC Archives, Robert H. McKinley Collection',year:1954,
          url:'https://commons.wikimedia.org/wiki/File:Marilyn_Monroe,_Korea,_1954.jpg',rights:'CC BY 2.0',licence:'https://creativecommons.org/licenses/by/2.0/',file:'monroe-1954.png',band:'Low pass, 10–16 cycles per field transition'}
      ]},
    duck:{title:'Kaninchen und Ente',creator:'Anonymous, Fliegende Blätter',year:1892,rights:'Public domain',
      url:'https://commons.wikimedia.org/wiki/File:Kaninchen_und_Ente.png',file:'duck-rabbit.png',sourceRegionXYWH:[0,250,1120,840]}
  };
  const spectra=new Map();
  // 300 kV, 2.7 mm spherical aberration, 7% amplitude contrast. Positive underfocus.
  const wavelength=.019687,cs=2.7e7,amplitude=.07;
  function ctf(q,defocus){
    if(!defocus)return 1; // educational bypass at zero, not an in-focus TEM
    const chi=Math.PI*wavelength*q*q*(defocus*1e4-.5*cs*wavelength**2*q*q);
    return -Math.sin(chi+Math.asin(amplitude));
  }
  function regrid(a,n){
    const from=Math.sqrt(a.length);
    if(n===from)return a.slice();
    const out=Array(n*n).fill(0);
    if(n>from){
      const f=from/n;
      for(let y=0;y<n;y++)for(let x=0;x<n;x++)out[x+y*n]=a[Math.floor(y*f)*from+Math.floor(x*f)];
    }else{
      const k=from/n;
      for(let i=0;i<a.length;i++)out[Math.floor(i%from/k)+n*Math.floor(i/(from*k))]+=a[i]/(k*k);
    }
    return out;
  }
  // Teaching regions are fixed in the fine reference frame, independent of noise.
  // White is a measured region. Its complement is the black vase, including
  // fractional coverage along the shared contour at every detector pitch.
  const regions={
    portrait:fine.plane((x,y)=>Number(((x+.5-128)/84)**2+((y+.5-135)/110)**2<=1)),
    ink:fields.duck.map(v=>1-v),
    shared:fine.plane((x,y)=>Number(x>=8&&x<120&&y>=36&&y<116))
  };
  function readingMask(m,target,second=false){
    if(target==='vase'){
      const white=regrid(fields.vase,m.n);
      return second?white:white.map(v=>1-v);
    }
    if(target==='duck')return regrid(regions.shared,m.n);
    throw RangeError('Select a two-reading image');
  }
  function example(m,target,name){
    if(!sources[target]||!['trace','defects'].includes(name))return m.preset(name);
    const region=target==='vase'?readingMask(m,target):regrid(target==='hybrid'?regions.portrait:regions.ink,m.n);
    if(name==='defects'){
      const centre=target==='duck'?Math.round(.7*m.n):m.n/2;
      region[centre+(m.n/2)*m.n]=0;
      region[m.n+1]=region[m.size-m.n-2]=1;
    }
    return region;
  }
  // W is the full opening, measured about the indicated Fourier direction
  // in a central section. Both signs are removed. Keep DC and boundary rays.
  // A positive width is equivalent to limits of ±(90° - W/2).
  function sector(width){
    if(!Number.isFinite(width)||width<0||width>180)throw RangeError('Expected an opening between 0 and 180 degrees');
    const slope=Math.tan(width*Math.PI/360);
    return (axial,transverse)=>Math.abs(transverse)+1e-10<Math.abs(axial)*slope;
  }
  function angularMask(m,x=0,y=0){
    const missingX=sector(x),missingY=sector(y);
    return m.plane((i,j)=>{
      const u=Math.min(i,m.n-i),v=Math.min(j,m.n-j);
      return Number(!missingX(u,v)&&!missingY(v,u));
    });
  }
  // An orthogonal pair of tilt series combines the two sampled regions by union.
  // For a tilt axis along X, the inaccessible sector lies in the qy,qz section.
  function dualSlice(m,x,y,z){
    const missX=sector(x),missY=sector(y);
    return m.plane((i,j)=>Number(!missX(z,j-m.n/2))+2*Number(!missY(z,i-m.n/2)));
  }
  function detector(m,{sigma=0,defocus=0,target='detail'}={}){
    const {n}=m,step=side/n;
    const h=fine.radial.map(r=>{
      const q=r/field;
      return Math.exp(-2*Math.PI**2*sigma**2*q**2)*ctf(q,defocus);
    });
    function apply(f){
      return regrid(fine.invert({re:fine.times(f.re,h),im:fine.times(f.im,h)}),n);
    }
    // Place a unit impulse at a detector pixel centre, between four fine samples.
    // Sum the PSF within a detector element. Intensities use the area average.
    const impulse=fine.plane((x,y)=>Math.abs(x+.5-(side+step)/2)<1&&Math.abs(y+.5-(side+step)/2)<1?.25:0);
    const psf=apply(fine.dft(impulse)).map(v=>v*step**2);
    const source=references[target];
    if(!Array.isArray(source))throw RangeError('Unknown reference image');
    if((sigma||defocus)&&!spectra.has(target))spectra.set(target,fine.dft(source));
    const clean=sigma||defocus?apply(spectra.get(target)):regrid(source,n);
    // Dense model of |CTF|², evaluated inside the current detector Nyquist disc.
    const rings=fine.plane((x,y)=>{
      const r=Math.hypot(x-side/2,y-side/2)/(side/2);
      return r>1?null:ctf(r*n/(2*field),defocus)**2;
    });
    return {pitch:field/n,psf,clean,rings};
  }
  function limitAngle(m,{pitch,psf,clean,rings},wedgeX=0){
    // Model limited-angle reconstruction on the sampled grid. The same
    // Fourier support acts on the clean signal, the PSF and each noise draw.
    const coverage=angularMask(m,wedgeX);
    const limit=a=>wedgeX?m.frequency(a,0,m.n,coverage).out:a;
    return {pitch,psf:limit(psf),clean:limit(clean),rings,coverage};
  }
  function imageFormation(m,options={}){
    return limitAngle(m,detector(m,options),options.wedgeX);
  }
  function record(m,clean,noise,seed,coverage){
    if(!noise)return clean.slice();
    const raw=m.noise(m.size,seed);
    const draws=coverage?.includes(0)?m.frequency(raw,0,m.n,coverage).out:raw;
    return clean.map((v,i)=>v+draws[i]*noise);
  }
  // Process intensities before display clipping. Every pass reads the original input.
  function processImage(m,image,{median=0,invert=false,signed=false}={}){
    if(image.length!==m.size||![0,3,5,7].includes(median))throw RangeError('Check image and median window sizes');
    let output=image;
    if(median){
      const n=m.n,r=(median-1)/2,values=new Float64Array(median*median);
      // Half-sample symmetry, including the edge pixel, as in ndimage "reflect".
      const reflect=i=>i<0?-1-i:i>=n?2*n-1-i:i;
      output=m.plane((x,y)=>{
        let k=0;
        for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++){
          values[k++]=image[reflect(j)*n+reflect(i)];
        }
        return values.sort()[values.length>>1];
      });
    }
    // The reference scale spans [0,1] and the signed EM scale spans [-0.5,0.5].
    return invert?output.map(v=>signed?-v:1-v):output;
  }
  function histogram(a,count,mask=null){
    const low=Math.min(...a),high=Math.max(...a),width=(high-low||1)/count;
    const all=Array(count).fill(0),inside=all.slice();
    const index=v=>Math.min(count-1,Math.floor((v-low)/width));
    const selected=[];
    a.forEach((v,i)=>{
      const j=index(v);all[j]++;
      if(!mask||mask[i]>.1){inside[j]++;selected.push(v);}
    });
    const length=selected.length;
    const mean=length?base.sum(selected)/length:null;
    const sd=length?Math.sqrt(base.sum(selected.map(v=>(v-mean)**2))/length):null;
    return {low,high,width,all,inside,length,mean,sd};
  }
  const api={references,names,sources,readingMask,example,angularMask,dualSlice,ctf,side,field,truth,binary,regrid,detector,limitAngle,imageFormation,record,processImage,histogram};
  if(typeof module==='object')module.exports=api;
  else host.BMLAcquisition=api;
})(globalThis);
