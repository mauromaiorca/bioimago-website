/* Rebuild the teaching grids. sharp 0.34.5 decodes the sources offline. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const folder=fs.existsSync(path.join(__dirname,'duck-rabbit.png'))?__dirname:path.resolve(__dirname,'../../site/methods-lab/bml-002');
const fine=require(path.join(folder,'math.js')).create(256);
const clamp=x=>Math.max(0,Math.min(1,x));
// Inverse landmark registration. Each row gives the output ordinate, source
// ordinate and lateral correction on the centre line (top, eyes, nose, mouth,
// bottom). Interpolate between landmarks before sampling. The photographs
// use rotated coordinates based on the eye vector at a source width of 480.
const portraits=[
  {file:'Albert_Einstein_1921.jpg',grid:'einstein-1921.png',width:5072,height:7874,
    x:256.5,y:221.8,dx:58,dy:12,spacing:60,
    rows:[[0,-122,0],[120,0,0],[161,43,2],[190,73,2],[256,135,0]]},
  {file:'Marilyn_Monroe,_Korea,_1954.jpg',grid:'monroe-1954.png',width:1627,height:2420,
    x:222.5,y:255.5,dx:32.5,dy:-2,spacing:60,
    rows:[[0,-111,0],[120,0,0],[161,32,-8],[190,59,-5],[256,118,0]]}
];
// The two AI-generated sources are level, so use original pixel coordinates.
const animals=[
  {file:'cat.png',grid:'cat-tabby.png',width:1254,height:1254,x:629,dx:358,spacing:80,
    rows:[[0,0,0],[114,578,0],[161,793,2],[184,885,3],[256,1254,3]]},
  {file:'dog-small.png',grid:'dog-labrador.png',width:1254,height:1254,x:627,dx:326,spacing:80,span:1090,
    rows:[[0,0,0],[46,218,0],[114,560,0],[161,780,0],[184,902,0],[206,995,0],[256,1254,0]]}
];
function sourcePoint(p,x,y){
  const j=p.rows.findIndex(pt=>pt[0]>=y);
  const from=p.rows[j-1],to=p.rows[j],f=(y-from[0])/(to[0]-from[0]);
  const ordinate=from[1]+(to[1]-from[1])*f,shift=from[2]+(to[2]-from[2])*f;
  if(p.dy===undefined){
    const offset=x-128,scale=p.dx/p.spacing;
    // Keep eye spacing fixed. Beyond the pupils, ease into a wider field
    // of view so the puppy's ears fit the width of the tabby's cheeks.
    const t=clamp((Math.abs(offset)-p.spacing/2)/56);
    const extra=p.span ? (p.span/256-scale)*t*t*(3-2*t) : 0;
    return [p.x+offset*(scale+extra)+shift,ordinate];
  }
  const u=(x-138+shift)/p.spacing,v=ordinate/p.spacing,scale=p.width/480;
  return [(p.x+p.dx*u-p.dy*v)*scale,(p.y+p.dy*u+p.dx*v)*scale];
}
async function portrait(p,originals){
  const file=path.join(folder,p.grid);
  if(originals){
    const {data,info}=await sharp(path.join(originals,p.file)).greyscale().raw().toBuffer({resolveWithObject:true});
    if(info.width!==p.width||info.height!==p.height||info.channels!==1)throw Error('Check portrait '+p.file);
    // Integrate an 8 × 8 grid of subpixel samples per reference cell.
    const grid=fine.plane((x,y)=>{
      let total=0;
      for(let j=0;j<8;j++)for(let i=0;i<8;i++){
        const [px,py]=sourcePoint(p,x+(i+.5)/8,y+(j+.5)/8);
        const sx=Math.floor(px),sy=Math.floor(py);
        if(sx<0||sx>=p.width||sy<0||sy>=p.height)throw Error('Outside portrait');
        total+=data[sx+p.width*sy];
      }
      return Math.round(total/64);
    });
    if(process.argv.includes('--check')){
      const current=await sharp(file).greyscale().raw().toBuffer();
      if(!current.equals(Buffer.from(grid)))throw Error('Portrait sampling changed');
    }else{
      await sharp(Buffer.from(grid),{raw:{width:256,height:256,channels:1}}).toColourspace('b-w').png().toFile(file);
    }
  }
  const {data,info}=await sharp(file).greyscale().raw().toBuffer({resolveWithObject:true});
  if(info.width!==256||info.height!==256)throw Error('Check '+file);
  return Array.from(data,x=>x/255);
}
function standardise(a){
  const mean=fine.sum(a)/a.length;
  const sd=Math.sqrt(fine.sum(a.map(v=>(v-mean)**2))/a.length);
  return a.map(v=>(v-mean)/sd);
}
function band(a,weight){
  const spectrum=fine.dft(a);
  fine.radial.forEach((r,i)=>{
    const w=weight(r);
    spectrum.re[i]*=w;
    spectrum.im[i]*=w;
  });
  return standardise(fine.invert(spectrum));
}
async function hybrid(pets){
  const index=process.argv.indexOf('--originals');
  const inputs=pets?path.join(__dirname,'stimuli'):index<0?null:process.argv[index+1];
  if(index>=0&&!inputs)throw Error('Supply the folder with both source JPEGs');
  const [near,far]=await Promise.all((pets?animals:portraits).map(p=>portrait(p,inputs)));
  // Two real Fourier bands meet at 14 cycles per field. Local contrast
  // balancing precedes the split, so it cannot reintroduce a removed band.
  const broad=fine.blur(far,.8),surround=fine.blur(far,pets?9:10);
  const smooth=fine.blur(near,pets ? .25 : .39),local=fine.blur(smooth,6);
  const detail=standardise(smooth.map((v,i)=>(v-local[i])/(pets ? 1 : .2+local[i])))
    .map(v=>Math.tanh((pets ? .38 : .42)*v));
  const rise=x=>.5-.5*Math.cos(Math.PI*clamp(x));
  const low=band(broad.map((v,i)=>v+(pets ? .65 : 1.2)*(v-surround[i])),r=>rise((14-r)/(pets ? 6 : 4)));
  const high=band(detail,r=>rise((r-14)/6));
  const bytes=Buffer.from(low.map((v,i)=>Math.round(255*clamp(.5+(pets ? .16 : .152)*v+(pets ? .154 : .147)*high[i]))));
  // A photographic signal has very few constant runs. Pack two hex digits per sample.
  const rows=bytes.toString('hex').match(/.{512}/g);
  return "    "+(pets?'pets':'hybrid')+":[\n      '"+rows.join("',\n      '")+"'\n    ].flatMap(row=>row.match(/../g).map(pair=>parseInt(pair,16)/255))";
}
const samples=[
  {id:'vase',file:'rubin-vase-field.svg',width:1024,height:1024,x:0,y:0,span:1024,rows:256},
  {id:'duck',file:'duck-rabbit.png',width:1414,height:1200,x:0,y:250,span:1120,rows:192}
];
async function sample(s){
  const {data,info}=await sharp(path.join(folder,s.file)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  if(info.width!==s.width||info.height!==s.height||info.channels!==4)throw Error('Unexpected image dimensions');
  // Integrate source pixels over square cells. Only the 4:3 animal sketch
  // needs white space above and below. The vase already spans the full field.
  const grid=new Uint8Array(256*256).fill(255),step=s.span/256,offset=(256-s.rows)/2;
  for(let y=0;y<s.rows;y++)for(let x=0;x<256;x++){
    const left=s.x+x*step,top=s.y+y*step;
    let sum=0;
    for(let j=Math.floor(top);j<top+step;j++)for(let i=Math.floor(left);i<left+step;i++){
      const index=(j*s.width+i)*4;
      const grey=255+(data[index]-255)*data[index+3]/255;
      const dx=Math.min(i+1,left+step)-Math.max(i,left);
      const dy=Math.min(j+1,top+step)-Math.max(j,top);
      sum+=grey*dx*dy;
    }
    grid[(y+offset)*256+x]=Math.round(sum/(step*step));
  }
  if(s.id==='vase'){
    // Cancel subpixel differences from rasterising the two reflected curves.
    for(let i=0;i<grid.length;i++)if(i%256<128){
      const j=i^255;
      grid[i]=grid[j]=Math.round((grid[i]+grid[j])/2);
    }
  }
  // Run length and intensity share an integer. This also works offline on file URLs.
  const words=[];
  for(let i=0,j;i<grid.length;i=j){
    j=i+1;
    while(j<grid.length&&grid[j]===grid[i])j++;
    words.push((j-i)*256+grid[i]);
  }
  return '    '+s.id+':unpack([\n      '+words.join(',').replace(/((?:\d+,){32})/g,'$1\n      ')+'\n    ])';
}
(async()=>{
  const header='/* Reference intensities. See README.txt and sample-references.cjs for sources. */\n'+
    "((host)=>{\n  'use strict';\n  function unpack(words){\n    const a=[];\n"+
    '    for(const word of words)for(let k=word>>8;k>0;k--)a.push((word&255)/255);\n'+
    "    if(a.length!==65536)throw Error('Bad reference grid');\n    return a;\n  }\n  const fields={\n";
  const footer="\n  };\n  if(typeof module==='object')module.exports=fields;\n  else host.BMLReferenceFields=fields;\n})(globalThis);\n";
  const result=header+(await Promise.all([...samples.map(sample),hybrid(false),hybrid(true)])).join(',\n')+footer;
  const output=path.join(folder,'reference-fields.js');
  if(process.argv.includes('--check')){
    if(fs.readFileSync(output,'utf8')!==result)throw Error('Rebuild reference fields');
  }else fs.writeFileSync(output,result);
  console.log('Vase, animal sketch and both aligned hybrid images verified at 256 × 256.');
})().catch(err=>{console.error(err);process.exitCode=1;});
