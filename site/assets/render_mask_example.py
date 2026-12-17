"""Generate an editorial thumbnail from the constructed masks in equal_dice_example.py.
Requires Pillow; the original benchmark example itself needs no dependencies.
"""
from pathlib import Path
import runpy
from PIL import Image, ImageDraw, ImageFont
asset = Path(__file__).parent
e = runpy.run_path(str(asset/'equal_dice_example.py'))
ref=e['reference']
w,h=1200,675
im=Image.new("RGB",(w,h),'#101d2c')
d=ImageDraw.Draw(im)
def font(size):
    f = ImageFont.truetype(str(asset/'fonts/manrope.ttf'), size)
    f.set_variation_by_axes([570])
    return f
title=font(45); normal=font(25); small=font(21); mid=font(31)
d.text((52,48),"Same Dice, different counts",font=title,fill='#f3f5ef')
d.text((52,112),"Constructed masks · 4-neighbour connectivity",font=normal,fill='#b9ccce')
for n,(label,mask) in enumerate([('Reference',ref),('Prediction A',e['merged']),('Prediction B',e['separate'])]):
    x0=52+n*383
    y0=207
    cell=27; gap=2
    d.text((x0,159),label,font=mid,fill='#f3f5ef')
    for y in range(e['H']):
        for x in range(e['W']):
            xy=(x,y)
            state=("#7ee1bf" if xy in ref else "#283b4b") if n==0 else ("#7ee1bf" if xy in ref and xy in mask else "#ffb478" if xy in mask else "#b477a5" if xy in ref else "#283b4b")
            d.rounded_rectangle((x0+x*(cell+gap),y0+y*(cell+gap),x0+x*(cell+gap)+cell-1,y0+y*(cell+gap)+cell-1),radius=2,fill=state)
    score=e['dice'](ref,mask)
    count=e['count_components'](mask)
    d.text((x0,459),f"Dice   {score:.4f}",font=normal,fill='#f3f5ef')
    d.text((x0,498),f"Count  {count}",font=normal,fill='#f3f5ef')
for j,(color,label) in enumerate([('#7ee1bf','Matched'),('#ffb478','Extra'),('#b477a5','Missing')]):
    x=52+j*220
    d.rectangle((x,580,x+23,603),fill=color)
    d.text((x+33,578),label,font=small,fill='#c9d6d5')
im.save(asset/'mask-example.png',optimize=True)
