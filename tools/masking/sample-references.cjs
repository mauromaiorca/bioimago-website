/* Rebuild the teaching grids from the two unmodified public-domain sources.
   sharp 0.34.5 is needed only for decoding the source PNG and SVG here. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const folder=fs.existsSync(path.join(__dirname,'duck-rabbit.png'))?__dirname:path.resolve(__dirname,'../../site/methods-lab/bml-002');
const samples=[
  {id:'vase',file:'rubin-vase.svg',width:640,height:480,x:0,y:0,span:640,pad:94},
  {id:'duck',file:'duck-rabbit.png',width:1414,height:1200,x:0,y:250,span:1120,pad:255}
];
async function sample(s){
  const {data,info}=await sharp(path.join(folder,s.file)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  if(info.width!==s.width||info.height!==s.height||info.channels!==4)throw Error('Unexpected image dimensions');
  // Sample a 4:3 field on a square grid with square pixels. Integrate the exact
  // area of each source pixel within each detector cell. Both inputs are grey.
  const grid=new Uint8Array(256*256).fill(s.pad),step=s.span/256;
  for(let y=0;y<192;y++)for(let x=0;x<256;x++){
    const left=s.x+x*step,top=s.y+y*step;
    let sum=0;
    for(let j=Math.floor(top);j<top+step;j++)for(let i=Math.floor(left);i<left+step;i++){
      const index=(j*s.width+i)*4;
      const grey=255+(data[index]-255)*data[index+3]/255;
      const dx=Math.min(i+1,left+step)-Math.max(i,left);
      const dy=Math.min(j+1,top+step)-Math.max(j,top);
      sum+=grey*dx*dy;
    }
    grid[(y+32)*256+x]=Math.round(sum/(step*step));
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
  const result=header+(await Promise.all(samples.map(sample))).join(',\n')+footer;
  const output=path.join(folder,'reference-fields.js');
  if(process.argv.includes('--check')){
    if(fs.readFileSync(output,'utf8')!==result)throw Error('Rebuild reference fields');
  }else fs.writeFileSync(output,result);
  console.log('Both 256 × 256 reference fields match the chosen source regions.');
})().catch(err=>{console.error(err);process.exitCode=1;});
