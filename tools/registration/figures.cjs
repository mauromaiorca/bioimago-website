/* Original numerical illustrations for the review. Run with Node and sharp. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const folder=fs.existsSync(path.join(__dirname,'study.js'))?__dirname:path.resolve(__dirname,'../../site/methods-lab/bml-003');
const fit=require(path.join(folder,'study.js'));
const mint='#81e6cf',gold='#ffc477',ink='#122735',light='#e8f1ef',muted='#c4d6dc';
const t=(x,y,v,s=27,fill=light,w=500,anchor='start')=>'<text x="'+x+'" y="'+y+'" font-size="'+s+'" fill="'+fill+'" font-weight="'+w+'" text-anchor="'+anchor+'">'+v+'</text>';
const rect=(x,y,w,h,fill,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'"/>';
const line=(x,y,u,v,c,w=2)=>'<path d="M'+x+' '+y+' L'+u+' '+v+'" stroke="'+c+'" stroke-width="'+w+'"/>';
const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
async function chart(name,body){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" font-family="Helvetica, sans-serif">'+rect(0,0,1200,675,ink)+body+'</svg>';
  await sharp(Buffer.from(svg)).png().toFile(path.join(folder,name+'.png'));
}
async function run(){
  let body=t(44,55,'BIOIMAGO     /     SYNTHETIC FIELD',22,mint,700)+t(44,111,'What changed inside the mask?',48,light,650);
  const values=[];
  for(const [k,name] of ['Aligned','Signal shifted','Mask follows signal'].entries()){
    const x=48+380*k,y=191,peak=k===0?7:10,centre=k===2?10:7;
    body+=t(x,164,name,27,light,650);
    let sum=0,count=0;
    for(let i=0;i<15;i++)for(let j=0;j<15;j++){
      const v=Math.exp(-((i-peak)**2+(j-7)**2)/(2*1.6**2));
      const c=[29+82*v,59+180*v,76+138*v].map(Math.round);
      body+=rect(x+i*22,y+j*22,21,21,'rgb('+c.join(',')+')',1);
      const inside=(a,b)=>(a-centre)**2+(b-7)**2<=4;
      if(inside(i,j)){sum+=v;count++;}
    }
    const inside=(a,b)=>(a-centre)**2+(b-7)**2<=4;
    for(let i=0;i<15;i++)for(let j=0;j<15;j++)if(inside(i,j)){
      const u=x+i*22,v=y+j*22;
      for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]])if(!inside(i+dx,j+dy)){
        const a=u+11*(1+dx),b=v+11*(1+dy);
        body+=line(a-11*dy,b-11*dx,a+11*dy,b+11*dx,gold,5);
      }
    }
    values.push((sum/count).toFixed(3));
    body+=t(x,577,values[k],45,gold,680)+t(x+140,574,'mask mean',24,muted);
  }
  console.log('Means',values);
  body+=t(48,641,'Same unit peak throughout. The gold boundary encloses 13 samples.',27,muted);
  await chart('mask-displacement',body);
  body=t(44,55,'BIOIMAGO     /     BML-003',22,mint,700)+t(44,111,'A perfect fit can miss a target',48,light,650);
  const X=w=>100+w*690,Y=v=>546-v*48;
  for(let i=0;i<=8;i+=2)body+=line(100,Y(i),790,Y(i),'#40606b',1.5)+t(74,Y(i)+7,i,24,muted,500,'end');
  body+=t(52,147,'Error (px)',22,muted);
  for(const [key,c] of [['fit',light],['errorA',mint],['errorB',gold]]){
    const points=Array.from({length:201},(_,i)=>X(i/200)+','+Y(fit(i/200)[key])).join(' ');
    body+='<polyline fill="none" stroke="'+c+'" stroke-linejoin="round" stroke-width="5" points="'+points+'"/>';
    for(const w of [0,.5,1])body+=dot(X(w),Y(fit(w)[key]),7,c);
  }
  for(const v of [0,.25,.5,.75,1])body+=t(X(v),583,Math.round(v*100)+'%',24,muted,500,'middle');
  body+=t(445,635,'Weight on group B',27,light,600,'middle');
  for(const [k,[name,c]] of [['Fit RMS',light],['Target A',mint],['Target B',gold]].entries()){
    body+=line(855,200+k*48,900,200+k*48,c,5)+t(920,208+k*48,name,26,c,650);
  }
  body+=t(857,386,'Fit group A alone',25,light,650)+t(857,452,'0 px',44,light,650)+t(857,485,'fit error',24,muted)+t(857,549,'7 px',44,gold,650)+t(857,584,'error at target B',24,muted);
  await chart('fit-and-test',body);
}
run().catch(e=>{console.error(e);process.exitCode=1;});
