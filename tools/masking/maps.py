"""Reproduce the EMD-41230 data figures from the JANAS example directory.
Run the commands in the essay first. Requires NumPy, mrcfile and Matplotlib.
"""
from pathlib import Path
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
import mrcfile
import numpy as np

def load(name):
    with mrcfile.mmap(name+'.mrc') as src:
        assert src.data.shape == (256,)*3 and abs(src.voxel_size.x-.83)<1e-5
        return src.data.copy()

bg,ink,muted,teal,rust,blue='#fffefa','#142930','#405963','#006758','#ad431b','#4a5685'
plt.rcParams.update({'font.size':14,'axes.spines.top':False,'axes.spines.right':False,
    'axes.spines.left':False,'axes.spines.bottom':False,'text.color':ink,'axes.labelcolor':ink,
    'axes.titlelocation':'left','axes.facecolor':bg,'figure.facecolor':bg,'xtick.color':muted,
    'ytick.color':muted,'legend.frameon':False,'axes.axisbelow':True})

def panel(title,tag,height=6.75):
    f=plt.figure(figsize=(12,height),dpi=100)
    f.text(.042,1-.42/height,'BioImago     /     EMD-41230      ·      '+tag.upper(),fontsize=14,color=teal,weight='medium')
    f.text(.04,1-1.0/height,title,fontfamily='DejaVu Serif',fontsize=25.5)
    return f

def finish(fig,name):
    fig.savefig('emd41230-'+name+'.png',metadata={'Software':'BioImago Methods Lab'})
    plt.close(fig)

m=load('half1')
soft=load('soft')
hard=load('hard')
assert int((soft>.1).sum())==2844720 and int((hard>0).sum())==2309704
cmap=LinearSegmentedColormap.from_list('density',['#061120','#182f3d','#44877f','#a2e8cf','#fffced'])
fig=panel('Where does the mask cut through the map?', 'Half-map 1')
for k,(plane,section) in enumerate([('xy',m[128]),('xz',m[:,128,:]),('yz',m[:,:,128])]):
    ax=fig.add_axes([.04+.314*k,.208,.291,.518])
    ax.imshow(section,cmap=cmap,origin='lower',vmin=-.14,vmax=.8,interpolation='nearest')
    ax.contour(hard[128],levels=[.5],colors=['#ffc16b'],linewidths=1.5)
    ax.set_xticks([]);ax.set_yticks([])
    ax.text(.05,.89,plane,transform=ax.transAxes,color='white',fontsize=18)
    ax.plot([14,14+40/.83],[14,14],color='white',lw=3)
    ax.text(72,10,'40 Å',color='white',fontsize=13.5)
fig.text(.04,.119,'Central sections at index 128     /     amber contour = 82-pixel sphere',fontsize=17,color=ink)
fig.text(.04,.048,'Same intensity window in all sections    ·    −0.14 to 0.80 map units    ·    0.83 Å per voxel',color=muted)
finish(fig,'sections')

fig=panel('Same voxels, different weights','Mask profile',5.95)
for k,(name,w) in enumerate([('Hard edge',hard),('Soft edge',soft)]):
    ax=fig.add_axes([.04+.23*k,.194,.215,.435])
    ax.imshow(w[128],vmin=0,vmax=1,cmap='gray',origin='lower')
    ax.set_title(name,pad=11)
    ax.plot([128+55,128+107],[128,128],lw=3,color='#e48235')
    ax.axis('off')
ax=fig.add_axes([.562,.204,.401,.48])
for w,col,style in [(hard,rust,'--'),(soft,teal,'-')]:
    ax.plot(np.arange(55,108)+.5,w[128,128,183:236],color=col,drawstyle='steps-mid' if w is hard else 'default',ls=style,lw=3)
ax.set_xticks([60,70,82,94,104]);ax.set_yticks([0,.5,1]);ax.grid(axis='y',color='#d5dedc')
ax.set_xlabel('Distance along x from centre (px)',labelpad=9)
ax.set_title('Mask weight along the line',pad=10)
fig.text(.04,.09,'Radius 82 px    ·    Gaussian σ = 4 Å',color=muted)
finish(fig,'profile')

fig=panel('What changes inside the mask?','Distribution of half-map 1')
ax=fig.add_axes([.1,.19,.845,.56])
edges=np.linspace(m.min(),m.max(),129)
out=[edges[:-1],edges[1:]]
for arr,label,c in [(m,'All voxels',blue),(m[soft>.1],'Soft mask > 0.1',teal)]:
    counts,_=np.histogram(arr,bins=edges)
    assert counts.sum()==arr.size
    out.append(counts)
    ax.stairs(counts*100/arr.size,edges,baseline=None,color=c,lw=2.6,label=label)
    print(label,arr.size,np.percentile(arr,[25,50,75]))
ax.set_yscale('log')
ax.set_yticks([.001,.01,.1,1,10],labels=['0.001','0.01','0.1','1','10'])
ax.set_ylim(.0007,22)
ax.set_xlim(-.35,1.25)
ax.set_xlabel('Recorded map value',labelpad=12);ax.set_ylabel('Voxels per bin (%)',labelpad=10)
ax.grid(axis='y',color='#cdd7d1')
ax.legend(loc='upper right',fontsize=16)
fig.text(.1,.025,'128 shared bins     /     log scale     /     each population sums to 100%',fontsize=14,color=muted)
finish(fig,'histogram')
np.savetxt('emd41230-histogram.csv',np.column_stack(out),fmt=['%.9g','%.9g','%d','%d'],delimiter=',',header='left_edge,right_edge,all_count,mask_gt_0.1_count',comments='')

fig=panel('How strongly does the FSC depend on the edge?', 'Three matched comparisons')
data=[np.loadtxt('comparison_set%d.csv'%i).T for i in [1,2,3]]
freq=data[0][0]
fig.text(.04,.74,'Unmasked',color=blue,weight='bold',fontsize=17)
fig.text(.275,.74,'Hard sphere',color=rust,weight='bold',fontsize=17)
fig.text(.515,.74,'Soft sphere',color=teal,weight='bold',fontsize=17)
for ix in range(2):
    ax=fig.add_axes([.092+ix*.478,.2,.386,.455])
    for (q,v),c,style in zip(data,[blue,rust,teal],['--',':','-']):
        assert np.all(q==freq)
        sel=q<=.5/.83
        ax.plot(q[sel],v[sel],color=c,ls=style,lw=3,marker='o' if ix else None,ms=4.8)
    ax.set_xlim((.44,.58) if ix else (0,.605))
    ax.set_ylim((-.042,.412) if ix else (-.055,1.02))
    ax.axhline(.143,color=ink,ls='-.',lw=1.25)
    ax.text(.578 if ix else .6,.156 if ix else .174,'0.143',ha='right',color=muted,fontsize=13)
    ax.set_ylabel('FSC')
    ax.set_xlabel('Spatial frequency (Å⁻¹)',labelpad=8)
    ax.grid(axis='y',color='#cdd7d1')
    if not ix:ax.axvspan(.44,.58,color='#f5ecd9')
fig.text(.092,.027,'The shaded interval is enlarged at right. Points mark the sampled shell centres.',color=muted)
finish(fig,'fsc')
np.savetxt('emd41230-fsc.csv',np.column_stack([freq]+[a[1] for a in data]),fmt='%.6f',delimiter=',',header='frequency_inverse_angstrom,unmasked,hard,soft',comments='')

# Optional radius sweep, following the filenames used in the essay.
if all(Path(f'sensitivity-{r}_set{i}.csv').exists() for r in (78,86) for i in (1,2)):
    sweep=[freq]
    for r in [78,82,86]:
        for i in [1,2]:
            q,v=data[i] if r==82 else np.loadtxt(f'sensitivity-{r}_set{i}.csv').T
            assert np.all(q==freq)
            sweep.append(v)
    np.savetxt('emd41230-radii.csv',np.column_stack(sweep),fmt='%.6f',delimiter=',',
               header='frequency_inverse_angstrom,hard78,soft78,hard82,soft82,hard86,soft86',comments='')
