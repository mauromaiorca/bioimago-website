"""Small original schematics for the case cards. Coordinates are illustrative."""
from random import Random


def scene(key):
    rng = Random(key)
    mint, coral, gold, ink = '#94ebc7', '#ff997c', '#f4d28c', '#102635'
    shapes = []

    def ellipse(x,y,rx,ry,c=mint,opacity=1,stroke='none',angle=0):
        shapes.append(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{c}" fill-opacity="{opacity}" stroke="{stroke}" stroke-width="1.5" transform="rotate({angle} {x} {y})"/>')

    def path(d,c,stroke='none',weight=1):
        shapes.append(f'<path d="{d}" fill="{c}" stroke="{stroke}" stroke-width="{weight}"/>')

    path(' '.join(f'M{rng.randrange(360)} {rng.randrange(150)}h1' for _ in range(220)),'none','#365461')
    if key=='spots':
        for x,y,r in [(119,73,32),(200,37,5),(279,93,9),(62,118,5),(217,111,6),(306,41,4)]:
            for j in range(8,0,-1):
                a=round((.24+j*.16)*r,1)
                ellipse(x,y,a,a,mint,.21)
            ellipse(x,y,r*.54,r*.54,'#ecffca',.8)
    if key=='nuclei':
        for i,(x,y,a) in enumerate([(78,92,34),(130,70,-32),(185,90,25),(241,62,-8),(288,88,23)]):
            colour=[mint,'#7fbbd8',gold][i%3]
            ellipse(x,y,32,39,colour,.38,colour,a)
            for _ in range(13):
                ellipse(x+rng.randrange(-17,18),y+rng.randrange(-22,23),2,3,colour,.44)
            ellipse(x,y,3,3,'white')
    if key in ['small','lung']:
        ellipse(180,75,120,67,'#b3c5cd',.75,'#eef5ef')
        ellipse(180,75,110,60,'#566b76',1)
        for x,a in [(134,15),(226,-15)]:
            ellipse(x,75,45,54,ink if key=='lung' else '#8ca4ac',1,'#c7dce0',a)
            ellipse(x,78,13,28,'#5d7985',.69,'none',a)
        if key=='lung':
            for x,y,r in [(136,44,4),(218,99,5),(237,70,3)]:
                ellipse(x,y,r,r,'#e1ece6')
                ellipse(x,y,r+6,r+6,'none',0,gold)
        else:
            ellipse(210,74,14,9,ink,.68,mint,-22)
            ellipse(212,75,16,9,'none',0,coral,-16)
            path('M226 73 L250 48 L312 48','none',mint,1.3)
    if key=='stain':
        for i in range(205):
            x,y=rng.randint(43,317),rng.randint(19,131)
            if ((x-180)/144)**2+((y-75)/62)**2<1:
                ellipse(x,y,rng.randint(6,17),rng.randint(4,11),'#d59158' if x+y>270 else '#acb9e8',.8,'none',rng.randint(-80,80))
                ellipse(x,y,3,4,'#352852',.65)
    if key in ['dermoscopy','quality','tracking']:
        for i,x in enumerate((68,180,292)):
            shapes.append(f'<rect x="{x-48}" y="24" width="96" height="102" fill="#284553" rx="3"/>')
            if key=='dermoscopy':
                ellipse(x,75,42,42,'#edc3a9')
                for _ in range(20):
                    ellipse(x+rng.randint(-14,14),75+rng.randint(-13,13),rng.randint(6,13),rng.randint(6,12),['#5b3734','#794225','#432d2d'][i],.44)
            if key=='quality':
                for _ in range(40):
                    ellipse(x+rng.randint(-38,38),75+rng.randint(-45,45),[3,8,2][i],3,'#e9efea',[.7,.24,.68][i])
            if key=='tracking':
                for dx,y,c in [(-14+i*6,56,mint),(-16,99,coral),(22,74+i*6,gold)]:
                    ellipse(x+dx,y,10,16,c,.28,c,20+i*10)
    if key=='oct':
        for i in range(14):
            y=34+i*6
            path(f'M0 {y} C 94 {y-46} 164 {y+55} 239 {y-3} Q287 {y-35} 360 {y-3}','none',['#395563','#668595','#9cabb2'][i%3],4)
        path('M0 64 C94 18 164 119 239 61 Q287 29 360 61','none',mint,3)
        path('M0 67 C94 21 164 122 239 64 Q287 60 360 64','none',coral,2)
    if key=='cells':
        for i in range(3):
            for j in range(6-i):
                x,y=54+46*j+12*i,36+38*i
                ellipse(x,y,26,21,'#c4d2d1',.42,'#bdcfcc',rng.randint(-24,24))
                ellipse(x,y,9,6,ink,.56)
        path('M23 32 Q47 2 298 17 Q336 55 275 65 L246 124 Q123 160 60 124 Z','none',mint,2)
        path('M27 29 Q47 6 292 21 Q329 40 270 69 L227 129 Q146 158 57 118 Z','none',coral,2)
    return (f'<template id="scene-{key}"><svg aria-hidden="true" viewBox="0 0 360 150" xmlns="http://www.w3.org/2000/svg">'
            + ''.join(shapes) + '</svg></template>')
