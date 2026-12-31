/* BioImago | In Depth · Source code under the MIT licence in
 * ../../../methods-lab/bml-003/LICENSE-MIT.txt. See README.txt for data terms.
 * Run with Node.js 22 and sharp 0.34.5. No network or non-public files needed.
 */
'use strict';
const fs = require('node:fs'), path = require('node:path');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const mri = path.resolve(__dirname,'../../../methods-lab/bml-003/mri');
const data = require(path.join(mri,'data.js'));
const read = f => fs.readFileSync(path.join(mri,f),'utf8').trim();
const save = (f,s) => fs.writeFileSync(path.join(__dirname,f),s);
const keys = ['6','09'], templates = keys.map(k=>data.templates[k]);
const names = read('landmarks.csv').split('\n').slice(1,129).map(row=>row.split(',')[2]).filter((v,i)=>i%4===0);
const points = templates[0].marks[15], [p,,,q] = points;
const mean = a => a.reduce((x,y)=>x+y,0)/a.length;
const gap = (p,q,h=0,axis=1) => Math.hypot(...p.map((x,j)=>x-q[j]+(j===axis?h:0)));
const rows = templates.map(t=>{
  const rows=[];
  for(const [id,marks] of Object.entries(t.marks)) {
    for(const [i,p] of marks.entries()) for(const [j,q] of marks.entries()) {
      if(i===j) continue;
      const d = gap(p,q), shifted = [0,1,2].map(a=>gap(p,q,2,a));
      rows.push({template:t.name,id:+id,label:names[id-1],i:i+1,j:j+1,d,
        right:shifted[0],anterior:shifted[1],superior:shifted[2]});
    }
  }
  return rows;
});
const better = (r,a='anterior')=>r[a]<r.d-1e-10;
const series = ['right','anterior','superior'];
rows.forEach((set,k)=>{
  assert.equal(set.length,384);
  assert.deepEqual(series.map(a=>set.filter(r=>better(r,a)).length),[[41,74,77],[45,54,65]][k]);
  for(const a of series) assert.ok(Math.abs(mean(set.map(r=>r[a]**2-r.d**2))-4)<1e-10);
  assert.equal(set.filter(r=>r.d>2&&r.anterior<=2).length,[30,23][k]);
  assert.equal(set.filter(r=>r.d<=2&&r.anterior>2).length,[144,180][k]);
  assert.equal(mean(set.map(r=>r.d)).toFixed(2),['1.90','1.67'][k]);
});
const cases = rows[0].filter(r=>r.id===15&&r.i<r.j).sort((a,b)=>a.d-b.d);
assert.equal(mean(cases.map(r=>r.d)).toFixed(2),'3.79');
assert.equal(gap(p,q,2).toFixed(2),'1.27');
const table=['template,AFID,acronym,source_file,target_file,identity_mm,plus2_R_mm,plus2_A_mm,plus2_S_mm,smaller_A,above2_before,above2_after_A'];
for(const r of rows.flat())table.push([r.template,r.id,r.label,r.i,r.j,...[r.d,r.right,r.anterior,r.superior].map(x=>x.toFixed(9)),+better(r),+(r.d>2),+(r.anterior>2)].join(','));
save('ordered-pairs.csv',table.join('\n')+'\n');
const curve=['shift_anterior_mm,distance_1_to_4_mm,distance_4_to_1_mm'];
for(let i=0;i<=200;i++){const h=i/40;curve.push([h,gap(p,q,h).toFixed(9),gap(q,p,h).toFixed(9)].join(','));}
save('profile.csv',curve.join('\n')+'\n');

const ink='#142d39', grey='#415865', grid='#dce4e7', blue='#1469a5', rust='#ad4519', pale='#eff5fa', paleWarm='#fbefe7', teal='#007769', black='#06090b', white='#ffffff', cyan='#4df4ff', amber='#ffbe53';
const coord=x=>+Number(x).toFixed(4);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,s,size=21,wt=400,color=ink,anchor='start',extra='')=>
 '<text x="'+coord(x)+'" y="'+coord(y)+'" text-anchor="'+anchor+'" font-size="'+size+'" font-weight="'+wt+'" fill="'+color+'" '+extra+'>'+esc(s)+'</text>';
const rect=(x,y,w,h,fill,stroke='none',sw=1)=>'<rect x="'+coord(x)+'" y="'+coord(y)+'" width="'+coord(w)+'" height="'+coord(h)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';
const line=(x,y,X,Y,col=ink,w=1.5,dash='')=>'<line x1="'+coord(x)+'" y1="'+coord(y)+'" x2="'+coord(X)+'" y2="'+coord(Y)+'" stroke="'+col+'" stroke-width="'+w+'" '+(dash?'stroke-dasharray="'+dash+'"':'')+'/>';
const circle=(x,y,r,c,s='none',w=1)=>'<circle cx="'+coord(x)+'" cy="'+coord(y)+'" r="'+r+'" fill="'+c+'" stroke="'+s+'" stroke-width="'+w+'"/>';
const diamond=(x,y,r,c,s='none',w=1)=>'<path d="M'+coord(x)+' '+coord(y-r)+'l'+r+' '+r+' -'+r+' '+r+' -'+r+' -'+r+'Z" fill="'+c+'" stroke="'+s+'" stroke-width="'+w+'"/>';
const pixelTerms = 'T1w MNI152NLin6Asym, A. L. Janke, via TemplateFlow. Non-commercial use only. https://bioimago.eu/methods-lab/bml-003/mri/SOURCES.txt\n'+read('NOTICE-6.txt')+'\n'+read('LICENCE-FSL.txt');
const terms='BioImago. Derived from AFIDs, Taha et al. (2023), doi:10.1038/s41597-023-02330-9, CC BY 4.0. https://bioimago.eu/assets/diagrams/mri-landmarks/README.txt';
const svg=(w,h,title,desc,body,pixels=false)=>'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" role="img" aria-labelledby="t d" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><title id="t">'+esc(title)+'</title><desc id="d">'+esc(desc)+'</desc><metadata>'+esc(terms+(pixels?'\n'+pixelTerms:''))+'</metadata>'+rect(0,0,w,h,white)+'<g font-family="Arial, Helvetica, sans-serif">'+body+'</g></svg>\n';
async function figure(name,file,w){
  save(name+'.svg',file);
  const out=sharp(Buffer.from(file),{density:216}).resize(w);
  out.withExif({IFD0:{Copyright:terms+(name==='01-shift'?'\n'+pixelTerms:'')}});
  await out.png({compressionLevel:9}).toFile(path.join(__dirname,name+'.png'));
}
// The native grid has centres at (n + 0.5) in SVG units. Axes are R,A,S in mm.
async function section(plane,level,u,v,w,h,x,y,scale) {
  const idx=templates[0].levels[plane].indexOf(level), n=data.size;
  assert.ok(idx>=0&&u>=0&&v>=0&&u+w<=n&&v+h<=n);
  const a=data.axes[plane];
  const base64=(await sharp(path.join(mri,'6-'+plane+'.png')).extract({
    left:(idx%data.columns)*n+u,top:Math.floor(idx/data.columns)*n+v,width:w,height:h
  }).png().toBuffer()).toString('base64');
  return {
    mark:pt=>[x+scale*(n/2+pt[a[0]]-data.centre[a[0]]-u),y+scale*(n/2-pt[a[1]]+data.centre[a[1]]-v)],
    image:'<image x="'+x+'" y="'+y+'" width="'+w*scale+'" height="'+h*scale+'" xlink:href="data:image/png;base64,'+base64+'"/>'
  };
}
const bar=(x,y,length,s,size=19)=>line(x,y,x+length,y,black,7)+line(x,y,x+length,y,white,4)+txt(x+length/2,y-13,s,size,700,white,'middle','stroke="#000" stroke-width="2.5" paint-order="stroke"');
async function cover(){
  const a=await section('coronal',2,1,16,198,171,2,0,3.55);
  const b=await section('sagittal',15,115,74,26,38,675,0,16);
  const [x,y]=a.mark(p);
  let s=rect(0,0,1088,612,black)+a.image+rect(673,0,415,612,black)+b.image;
  s+=rect(669,0,5,612,white)+rect(671,0,3,612,ink);
  for(const [X,Y] of [[x,y]]){
    s+=circle(X,Y,34,'none',ink,5)+circle(X,Y,34,'none',cyan,3)+circle(X,Y,4,cyan,ink,1.8);
  }
  s+=bar(80,567,71,'20 mm',22)+bar(710,567,80,'5 mm',22);
  for(const [i,pt] of points.entries()){
    const [X,Y]=b.mark(pt);
    const color=i===0?cyan:i===3?amber:white;
    s+=circle(X,Y,7,'none',ink,5.5)+circle(X,Y,7,'none',color,3.2)+circle(X,Y,1.9,color);
  }
  const file=svg(1088,612,'One landmark on the right frontal horn','Coronal T1 section at A = 2 mm with the first mark circled. Sagittal detail at R = 15 mm. Cyan identifies file 1, amber file 4 and white files 2 and 3. Locations are projected.',s,true);
  save('cover.svg',file);
  for(const [suffix,w] of [['.jpg',1600],['.webp',1600],['-800.webp',800]]){
    const render=sharp(Buffer.from(file),{density:180}).resize(w);
    const out=suffix.endsWith('jpg')?render.jpeg({quality:94,chromaSubsampling:'4:4:4'}):render.webp({quality:94,smartSubsample:true});
    await out.withExif({IFD0:{Copyright:terms+'\n'+pixelTerms}}).toFile(path.resolve(__dirname,'../../depth/mri-landmarks'+suffix));
  }
}
async function fig1(){
  let s='';
  for(const [k,pt] of [p,q].entries()){
    const y0=Math.round(pt[1]),left=20+k*500;
    const a=await section('coronal',y0,33,48,120,80,left,64,4);
    s+=txt(left,42,k?'b':'a',29,700)+txt(left+34,42,'File '+(k?4:1)+'   ·   A = +'+y0+' mm',23,700)+a.image;
    const [x,y]=a.mark(pt);
    s+=circle(x,y,13,'none',ink,5)+circle(x,y,13,'none',k?amber:cyan,3)+circle(x,y,2.8,k?amber:cyan);
    s+=bar(left+380,360,80,'20 mm');
    s+=txt(left+17,363,'L',21,700,white,'start','stroke="black" stroke-width="2" paint-order="stroke"')+txt(left+450,97,'R',21,700,white,'start','stroke="black" stroke-width="2" paint-order="stroke"');
  }
  const X=h=>125+h*128,Y=d=>810-43*d;
  s+=txt(20,433,'c',29,700)+txt(55,433,'Effect of moving the source landmark anteriorly',23,700);
  for(let i=0;i<=8;i+=2)s+=line(X(0),Y(i),X(5),Y(i),grid)+txt(108,Y(i)+7,i,20,400,grey,'end');
  for(let i=0;i<=5;i++)s+=line(X(i),Y(0),X(i),Y(0)+7,ink)+txt(X(i),Y(0)+31,i,20,400,grey,'middle');
  s+=line(X(0),Y(8),X(0),Y(0))+line(X(0),Y(0),X(5),Y(0));
  s+=txt(0,0,'Distance (mm)',21,400,ink,'middle','transform="translate(32 638) rotate(-90)"');
  s+=txt(X(2.5),883,'Imposed shift (mm)',22,400,ink,'middle');
  s+=line(X(2),Y(0),X(2),Y(8),'#748996',1.8,'4 6');
  s+=line(X(0),Y(0),X(5),Y(5),grey,3.4,'10 7')+txt(X(5)+13,Y(5)+6,'Known error',21,700,grey);
  for(const [k,fn,c,mark,name] of [[0,h=>gap(p,q,h),blue,circle,'File 1 to 4'],[1,h=>gap(q,p,h),rust,diamond,'File 4 to 1']]){
    s+='<polyline stroke="'+c+'" stroke-width="4" fill="none" points="'+Array.from({length:201},(_,i)=>coord(X(i/40))+','+coord(Y(fn(i/40)))).join(' ')+'"/>';
    s+=mark(X(2),Y(fn(2)),k?10:8,c,white,1.8)+txt(X(2)+16,Y(fn(2))+(k?27:30),fn(2).toFixed(2),22,700,c);
    s+=txt(X(5)+13,Y(fn(5))+7,name,21,700,c);
  }
  s+=circle(X(0),Y(gap(p,q)),7,ink)+txt(X(0)-15,Y(gap(p,q))+7,gap(p,q).toFixed(2),21,700,ink,'end');
  await figure('01-shift',svg(1020,910,'Moving away from a known match','The coronal positions nearest each mark differ by three slices. A simulated 2 mm anterior shift decreases the distance from file 1 to 4 from 2.77 to 1.27 mm. Reversing the files increases it to 4.66 mm.',s,true),2550);
}
async function fig2(){
  let s='';
  const X=(x,k)=>192+426*k+51*x, Y=i=>139+26.5*(i-1);
  s+=circle(29,38,5.4,blue)+txt(45,45,'Rater pair',21)+line(192,38,235,38,grey,1.7)+txt(245,45,'Range',21)+diamond(367,38,9,ink)+txt(385,45,'Mean',21)+line(489,38,534,38,rust,2,'6 5')+txt(546,45,'Illustrative 2 mm cut-off',21,400,rust);
  s+=txt(20,103,'AFID',20,700,grey);
  for(let i=1;i<=32;i++) {
    const y=Y(i);
    if(i===15)s+=rect(12,y-13.25,994,26.5,paleWarm);
    else if(i%2===0)s+=rect(12,y-13.25,994,26.5,'#f3f6f7');
    s+=txt(20,y+6.6,String(i).padStart(2,'0'),18,i===15?700:400,i===15?rust:grey);
    s+=txt(64,y+6.6,names[i-1],18.5,i===15?700:400,i===15?rust:ink);
  }
  for(const [k,set] of rows.entries()){
    s+=txt(X(0,k)-38,102,k?'b':'a',28,700)+txt(X(0,k),101,templates[k].name,22,700);
    for(let i=0;i<8;i++){
      const x=X(i,k);
      s+=line(x,Y(1)-14,x,Y(32)+14,i===2?rust:grid,i===2?1.8:1.4,i===2?'6 5':'');
      s+=txt(x,Y(32)+40,i,20,400,grey,'middle');
    }
    for(let id=1;id<=32;id++){
      const six=set.filter(r=>r.id===id&&r.i<r.j).map(r=>r.d),y=Y(id);
      assert.equal(six.length,6);
      s+=line(X(Math.min(...six),k),y,X(Math.max(...six),k),y,grey,1.4);
      six.forEach((v,i)=>{ s+=circle(X(v,k),y+(i-2.5)*2.1,4.4,blue,white,0.7); });
      s+=diamond(X(mean(six),k),y,7.8,ink,white,1);
    }
    s+=line(X(0,k),Y(32)+14,X(7,k),Y(32)+14)+txt(X(3.5,k),Y(32)+78,'Distance at identity (mm)',21,400,ink,'middle');
  }
  await figure('02-landmarks',svg(1020,1064,'Pairwise distances on two unchanged templates','Four raters provide six pairs for each of 32 AFIDs. The greatest mean separation on MNI152NLin6Asym is 3.79 mm at AFID 15. The corresponding mean on MNI152NLin2009cAsym is 2.11 mm. The small vertical offsets separate pairs.',s),2550);
}
async function fig3(){
  let s='';
  s+=circle(32,35,6,blue)+txt(48,42,'Larger distance',21)+diamond(253,35,8,rust)+txt(271,42,'Smaller distance',21);
  s+=line(485,35,538,35,ink,2.1)+txt(551,42,'Equal',21)+line(666,35,717,35,grey,2,'6 5')+txt(731,42,'2 mm cut-off',21);
  for(const [k,set] of rows.entries()){
    const X=d=>95+k*487+44*d,Y=d=>531-44*d;
    s+=txt(X(0)-35,99,k?'b':'a',29,700)+txt(X(0),99,templates[k].name,22,700);
    s+=rect(X(0),Y(9),396,396,'#f4f9fc')+'<polygon points="'+X(0)+','+Y(0)+' '+X(9)+','+Y(9)+' '+X(9)+','+Y(0)+'" fill="#fcf3ed"/>';
    for(let i=0;i<=9;i++){
      const hue=i===2?grey:grid, dash=i===2?'6 5':'';
      if(i){
        s+=line(X(i),Y(0),X(i),Y(9),hue,1.45,dash)+line(X(0),Y(i),X(9),Y(i),hue,1.45,dash);
      }
      if(i%2===0) s+=txt(X(i),Y(0)+29,i,20,400,grey,'middle')+txt(X(0)-11,Y(i)+7,i,20,400,grey,'end');
    }
    s+=line(X(0),Y(0),X(0),Y(9))+line(X(0),Y(0),X(9),Y(0))+line(X(0),Y(0),X(9),Y(9),ink,2);
    s+='<g fill-opacity="0.74">';
    for(const r of set){
      const x=X(r.d), y=Y(r.anterior);
      s+=better(r)?diamond(x,y,5.8,rust,white,0.45):circle(x,y,4.3,blue,white,0.45);
    }
    s+='</g>';
    if(!k) s+=circle(X(gap(p,q)),Y(gap(p,q,2)),10,'none',ink,2);
    const count=set.filter(r=>better(r)).length;
    s+=rect(X(0)+10,Y(9)+9,212,68,'#f4f9fc')+txt(X(0)+19,Y(9)+38,count+' of 384',24,700,rust)+txt(X(0)+19,Y(9)+67,'distances decrease',20,400,rust);
    s+=txt(X(4.5),601,'Distance at identity (mm)',21,400,ink,'middle');
  }
  s+=txt(0,0,'Distance after shift (mm)',21,400,ink,'middle','transform="translate(30 332) rotate(-90)"');
  s+=line(20,636,1000,636,grid,2)+txt(20,683,'c',29,700)+txt(55,683,'How often does an imposed 2 mm shift reduce the distance?',23,700);
  for(const [k,set] of rows.entries()){
    const X=n=>185+k*481+n*3.35;
    for(let c=0;c<3;c++){
      const n=set.filter(r=>better(r,series[c])).length, y=736+48*c;
      if(!k)s+=txt(57,y+7,['Right','Anterior','Superior'][c],21,400,ink);
      s+=rect(X(0),y-10,3.35*80,20,'#edf1f3')+rect(X(0),y-10,n*3.35,20,c===1?rust:'#597380');
      s+=txt(X(n)+12,y+7,n,21,700,c===1?rust:ink);
    }
    s+=line(X(0),706,X(0),852)+txt(X(40),884,templates[k].name,20,700,ink,'middle');
  }
  await figure('03-reversals',svg(1020,912,'When an error reduces the measured distance','Each point is an ordered rater pair. At a 2 mm anterior shift, 74 of 384 distances decrease on the first template and 54 of 384 on the second. Direction changes the counts. The circle identifies the example from Figure 1.',s),2550);
}
Promise.all([cover(),fig1(),fig2(),fig3()]).catch(e=>{console.error(e);process.exitCode=1;});
