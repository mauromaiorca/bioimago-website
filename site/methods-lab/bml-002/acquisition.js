/* BML-002. Fixed-field image formation on a fine grid, then detector integration. */
((host)=>{
  'use strict';
  const base=typeof module==='object'?require('./math.js'):host.BML2;
  const fields=typeof module==='object'?require('./reference-fields.js'):host.BMLReferenceFields;
  const field=128, side=256, fine=base.create(side);
  // One 16-bit reference. Each occupied 16 × 16 block has exactly the same
  // total, including the integer rounding residual. No special 16 px image.
  const counts=new Uint16Array(fine.size),unit=32768,block=side/16;
  for(let j=0;j<16;j++)for(let i=0;i<16;i++){
    if(!base.model[j*16+i])continue;
    const cells=[];
    for(let y=0;y<block;y++)for(let x=0;x<block;x++){
      const u=(x+.5)/block,v=(y+.5)/block,d=Math.abs(i+u-7.5);
      let detail=0;
      if(j===6&&Math.abs(i-7)<=2)detail=9000*Math.cos(2*Math.PI*u);
      if(j===7&&Math.abs(i-7)<=1)detail=Math.hypot(d-.71,v-.5)<.23?17600:0;
      if(j===8&&Math.abs(i-7)<=2)detail=15500*Math.sin(2*Math.PI*u);
      if(j>=9&&i===7)detail=11200*Math.sin(4*Math.PI*u);
      cells.push({index:(j*block+y)*side+i*block+x,value:Math.round(detail)});
    }
    const total=cells.reduce((s,c)=>s+c.value,0),offset=Math.floor(total/cells.length);
    // Distribute the remainder without introducing a visible seam.
    cells.forEach(({index,value},k)=>{
      counts[index]=unit+value-offset-Number(k*97%cells.length<total-offset*cells.length);
    });
  }
  const truth=Array.from(counts,v=>v/unit);
  const references={detail:truth,vase:fields.vase,duck:fields.duck,hybrid:fields.hybrid,pets:fields.pets};
  const names={detail:'Branching vessel',vase:'Rubin’s vase',duck:'Animal sketch',hybrid:'Hybrid portrait',pets:'Hybrid animals'};
  const isHybrid=target=>target==='hybrid'||target==='pets';
  const whiteLevel=target=>target==='detail'?1.5:1;
  const splitRadius=14;
  const sources={
    vase:{title:'Rubin’s vase',creator:'BioImago',year:2026,rights:'CC BY 4.0',
      url:'rubin-vase-field.svg',file:'rubin-vase-field.svg',sourceRegionXYWH:[0,0,1024,1024]},
    hybrid:{title:'Hybrid portrait',creator:'BioImago',year:2026,method:'https://doi.org/10.1145/1141911.1141919',
      transform:'Thin-plate spline registration to a shared face shape using 35 manually estimated landmarks, greyscale sampling, local contrast adjustment and Fourier filtering, summed and quantised to 8 bits',
      components:[
        {title:'Albert Einstein',creator:'Harris & Ewing Studio, National Portrait Gallery, Smithsonian Institution',year:1921,
          url:'https://www.si.edu/object/albert-einstein%3Anpg_S_NPG.84.288',rights:'CC0 1.0',file:'einstein-1921.png',band:'High pass, 14–20 cycles per field transition'},
        {title:'Marilyn Monroe, Korea, 1954',creator:'USMC Archives, Robert H. McKinley Collection',year:1954,
          url:'https://commons.wikimedia.org/wiki/File:Marilyn_Monroe,_Korea,_1954.jpg',rights:'CC BY 2.0',licence:'https://creativecommons.org/licenses/by/2.0/',file:'monroe-1954.png',band:'Low pass, 10–14 cycles per field transition'}
      ]},
    pets:{title:'Hybrid animals',creator:'BioImago',year:2026,method:'https://doi.org/10.1145/1141911.1141919',
      transform:'AI-generated sources registered by head size and eye, nose and mouth landmarks, greyscale sampling, local contrast and Fourier filtering, summed and quantised to 8 bits',
      components:[
        {title:'Tabby cat',source:'OpenAI image generation',file:'cat-tabby.png',band:'High pass, 14–20 cycles per field transition'},
        {title:'Labrador puppy',source:'OpenAI image generation',file:'dog-labrador.png',band:'Low pass, 8–14 cycles per field transition'}
      ]},
    duck:{title:'Kaninchen und Ente',creator:'Anonymous, Fliegende Blätter',year:1892,rights:'Public domain',
      url:'https://commons.wikimedia.org/wiki/File:Kaninchen_und_Ente.png',file:'duck-rabbit.png',sourceRegionXYWH:[0,250,1120,840]}
  };
  const spectra=new Map();
  function setHybrid(target,data){
    if(!isHybrid(target)||!Array.isArray(data)||data.length!==side*side)throw RangeError('Expected a 256 × 256 hybrid');
    references[target]=data;
    spectra.delete(target);
  }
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
    const region=target==='vase'?readingMask(m,target):regrid(isHybrid(target)?regions.portrait:regions.ink,m.n);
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
  function processImage(m,image,{median=0,invert=false,signed=false,white=1}={}){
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
    return invert?output.map(v=>signed?-v:white-v):output;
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
  const api={references,names,sources,readingMask,example,angularMask,dualSlice,ctf,side,field,truth,counts,unit,whiteLevel,isHybrid,setHybrid,splitRadius,regrid,detector,limitAngle,imageFormation,record,processImage,histogram};
  if(typeof module==='object')module.exports=api;
  else host.BMLAcquisition=api;
})(globalThis);
