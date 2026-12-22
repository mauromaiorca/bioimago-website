/* Rebuild the teaching grids. sharp 0.34.5 decodes the sources offline. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const folder=fs.existsSync(path.join(__dirname,'duck-rabbit.png'))?__dirname:path.resolve(__dirname,'../../site/methods-lab/bml-002');
const fine=require(path.join(folder,'math.js')).create(256);
const clamp=x=>Math.max(0,Math.min(1,x));
// Coordinates in the original photographs, expressed at a common width of
// 480 units. The centres and interocular vectors register the eyes. See README.
const portraits=[
  {file:'Albert_Einstein_1921.jpg',grid:'einstein-1921.png',width:5072,height:7874,
    x:257.5,y:221.5,dx:59,dy:12,spacing:57.5,eyeRow:121,aspect:1},
  {file:'Marilyn_Monroe,_Korea,_1954.jpg',grid:'monroe-1954.png',width:1627,height:2420,
    x:222.5,y:255.5,dx:32.5,dy:-2,spacing:61,eyeRow:120,aspect:.92}
];
async function portrait(p,originals){
  const file=path.join(folder,p.grid);
  if(originals){
    const {data,info}=await sharp(path.join(originals,p.file)).greyscale().raw().toBuffer({resolveWithObject:true});
    if(info.width!==p.width||info.height!==p.height||info.channels!==1)throw Error('Check portrait '+p.file);
    const scale=p.width/480;
    // Integrate an 8 × 8 grid of subpixel samples per reference cell.
    const grid=fine.plane((x,y)=>{
      let total=0;
      for(let j=0;j<8;j++)for(let i=0;i<8;i++){
        const u=(x+(i+.5)/8-138)/p.spacing,v=(y+(j+.5)/8-p.eyeRow)*p.aspect/p.spacing;
        const sx=Math.floor((p.x+u*p.dx-v*p.dy)*scale),sy=Math.floor((p.y+u*p.dy+v*p.dx)*scale);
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
async function hybrid(){
  const index=process.argv.indexOf('--originals');
  const folder=index<0?null:process.argv[index+1];
  if(index>=0&&!folder)throw Error('Supply the folder with both source JPEGs');
  const [einstein,monroe]=await Promise.all(portraits.map(p=>portrait(p,folder)));
  // Balance local contrast before splitting the two bands in cycles per field.
  const broad=fine.blur(monroe,.8),surround=fine.blur(monroe,9);
  const hair=fine.blur(einstein,.6),local=fine.blur(hair,6);
  const detail=standardise(hair.map((v,i)=>v-local[i])).map(v=>Math.tanh(.56*v));
  const rise=x=>.5-.5*Math.cos(Math.PI*clamp(x/6));
  const low=band(broad.map((v,i)=>v+1.3*(v-surround[i])),r=>1-rise(r-10));
  const high=band(detail,r=>rise(r-16));
  const bytes=Buffer.from(low.map((v,i)=>Math.round(255*clamp(.5+.156*v+.148*high[i]))));
  // A photographic signal has very few constant runs. Pack two hex digits per sample.
  const rows=bytes.toString('hex').match(/.{512}/g);
  return "    hybrid:[\n      '"+rows.join("',\n      '")+"'\n    ].flatMap(row=>row.match(/../g).map(pair=>parseInt(pair,16)/255))";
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
  const result=header+(await Promise.all([...samples.map(sample),hybrid()])).join(',\n')+footer;
  const output=path.join(folder,'reference-fields.js');
  if(process.argv.includes('--check')){
    if(fs.readFileSync(output,'utf8')!==result)throw Error('Rebuild reference fields');
  }else fs.writeFileSync(output,result);
  console.log('Vase, animal sketch and hybrid portrait verified at 256 × 256.');
})().catch(err=>{console.error(err);process.exitCode=1;});
