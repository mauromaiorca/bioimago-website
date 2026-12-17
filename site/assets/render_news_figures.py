"""Generate explanatory editorial figures; not simulated specimen images.
Requires Pillow. Already rendered PNGs are included in the static site.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import math
P=Path(__file__).parent
W,H=1200,675
BG='#111d2a'; FG='#e9f1ef'; MUTED='#afc5c6'; TEAL='#8fdec5'; RULE='#3e6269'; PANEL='#203441'; GOLD='#f5cb91'
def font(size,bold=False):
    f=ImageFont.truetype(str(P/'fonts/manrope.ttf'),size)
    try: f.set_variation_by_axes([700 if bold else 500])
    except Exception: pass
    return f
def new(title,subtitle):
    im=Image.new('RGB',(W,H),BG); d=ImageDraw.Draw(im)
    d.text((56,42),title,font=font(42,True),fill=FG)
    d.text((57,101),subtitle,font=font(25),fill=MUTED)
    d.line((56,148,1144,148),fill=RULE,width=2)
    return im,d
def t(d,x,y,s,size=28,c=FG,b=True,anchor=None):
    d.text((x,y),s,font=font(size,b),fill=c,anchor=anchor)
def rect(d,x0,y0,x1,y1,fill=PANEL,outline=RULE):
    d.rounded_rectangle((x0,y0,x1,y1),radius=15,fill=fill,outline=outline,width=2)
def arrow(d,x0,y0,x1,y1,color=TEAL):
    d.line((x0,y0,x1,y1),fill=color,width=5)
    a=math.atan2(y1-y0,x1-x0)
    d.polygon([(x1,y1),(x1-19*math.cos(a-.5),y1-19*math.sin(a-.5)),(x1-19*math.cos(a+.5),y1-19*math.sin(a+.5))],fill=color)
def save(im,n): im.save(P/('news-'+n+'.png'),optimize=True)

im,d=new('Ten markers / four channels','Reported SemaPlex acquisition design')
cs=['#fa97c9','#f2ca89','#9cdfc3','#7dc0fb','#c1abef','#f19f83','#76d6c6','#c7db7b','#f4bdde','#b2bfc9']
t(d,56,177,'Co-labelled markers',27,MUTED)
t(d,508,177,'Acquired channels',27,MUTED)
t(d,838,177,'Marker estimates',27,MUTED)
k=0
for row,count in enumerate([3,3,3,1]):
    y=225+95*row
    for j in range(count):
        x=63+j*80
        d.ellipse((x,y,x+56,y+56),fill=cs[k]); k+=1
    arrow(d,312,y+28,484,y+28)
    rect(d,510,y-3,736,y+59,fill='#304953')
    t(d,623,y+28,'Channel '+str(row+1),26,FG,True,'mm')
    arrow(d,757,y+28,821,y+28)
    for j in range(count):
        x=852+j*80; c=cs[k-count+j]
        d.rounded_rectangle((x,y,x+55,y+55),radius=8,outline=c,width=6)
t(d,56,625,'Colour denotes identity in this schematic, not wavelength or intensity.',23,MUTED,False)
save(im,'semaplex')

im,d=new('Model testing and adaptation','Proposed independent evaluation workflow')
rect(d,56,184,1144,259); t(d,600,222,'Reference annotation by specimen',30,FG,True,'mm')
arrow(d,380,259,380,300); arrow(d,937,259,937,300,GOLD)
rect(d,56,304,700,390); t(d,378,348,'Development specimens',29,TEAL,True,'mm')
rect(d,752,304,1144,521,fill='#3a3230',outline='#9d7f63'); t(d,948,349,'Held-out specimens',27,GOLD,True,'mm')
t(d,948,404,'No model selection',24,FG,False,'mm'); t(d,948,438,'or fine-tuning',24,FG,False,'mm')
arrow(d,378,390,378,427)
rect(d,56,429,700,521); t(d,378,460,'Compare models',28,FG,True,'mm'); t(d,378,492,'Adapt if necessary',24,MUTED,False,'mm')
arrow(d,378,521,378,558); arrow(d,948,521,948,558,GOLD)
rect(d,56,560,1144,642,fill='#254c48',outline=TEAL); t(d,600,600,'Final evaluation on independent data',30,FG,True,'mm')
save(im,'adaptfm')

im,d=new('Benchmarking tissue preparation','FFPE multiplexed imaging / reported study design')
t(d,58,187,'24',70,TEAL); t(d,57,270,'condition combinations',27,FG)
t(d,680,187,'27',70,GOLD); t(d,680,270,'immune-panel markers',27,FG)
for i in range(24):
    x=59+(i%6)*82; y=319+(i//6)*71
    rect(d,x,y,x+62,y+51,fill='#254c48',outline='#91c9bc')
for i in range(27):
    x=685+(i%9)*50; y=327+(i//9)*66
    d.ellipse((x,y,x+33,y+33),fill=GOLD)
d.line((600,181,600,603),fill=RULE,width=2)
t(d,680,534,'Assessed for intensity,',27,MUTED,False)
t(d,680,570,'variation and marker failure',27,MUTED,False)
t(d,56,638,'Symbols indicate design counts, not measured signals.',22,MUTED,False)
save(im,'ffpe-benchmark')

im,d=new('Cost of pose refinement','Reported runtime on synthetic IgG-1D / minutes')
x0=392; scale=7.65
rows=[('RECOVAR',20,'#a5bac4'),('SOLVAR, fixed poses',25,TEAL),('CryoDRGN',60,'#a5bac4'),('SOLVAR, pose refinement',90,GOLD)]
for tick in [0,30,60,90]:
    x=x0+scale*tick
    d.line((x,206,x,544),fill=RULE,width=2)
    t(d,x,581,str(tick),23,MUTED,False,'mm')
for i,(label,n,c) in enumerate(rows):
    y=225+83*i
    t(d,56,y+22,label,25,FG,True,'lm')
    d.rounded_rectangle((x0,y,x0+n*scale,y+48),radius=5,fill=c)
    t(d,x0+n*scale+12,y+24,str(n),26,FG,True,'lm')
t(d,56,629,'100,000 particles · 128-pixel images · rank 10 · NVIDIA A100',23,MUTED,False)
save(im,'solvar')
