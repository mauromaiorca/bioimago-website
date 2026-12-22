/* Rebuild the offline registration data from the BML-002 reference grids. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const lab=path.resolve(__dirname,'../../site/methods-lab');
async function grid(name){
  const pixels=await sharp(path.join(lab,'bml-002',name+'.png')).greyscale().raw().toBuffer();
  if(pixels.length!==256*256)throw Error('Incorrect grid for '+name);
  return pixels.toString('hex');
}
(async()=>{
  const pairs={
    hybrid:await Promise.all(['einstein-1921','monroe-1954'].map(grid)),
    pets:await Promise.all(['cat-tabby','dog-labrador'].map(grid))
  };
  const source="/* Generated from the four registered PNG grids. See tools/registration/inputs.cjs. */\n"+
    "((host)=>{\n  'use strict';\n  const pairs={\n"+
    ['hybrid','pets'].map(id=>'    '+id+':['+pairs[id].map(hex=>"\n      [\n        '"+hex.match(/.{512}/g).join("',\n        '")+"'\n      ].join('')").join(',')+'\n    ]').join(',\n')+
    "\n  };\n  if(typeof module==='object')module.exports=pairs;\n  else host.BMLPairData=pairs;\n})(globalThis);\n";
  const output=path.join(lab,'bml-003','registration-inputs.js');
  if(process.argv.includes('--check')){
    if(fs.readFileSync(output,'utf8')!==source)throw Error('Regenerate '+output);
  }else fs.writeFileSync(output,source);
  console.log('Registered portrait and animal grids verified at 256 × 256.');
})().catch(err=>{console.error(err);process.exitCode=1;});
