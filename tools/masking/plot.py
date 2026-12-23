"""Regenerate the quantitative FSC figure with Matplotlib and the lab model."""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.font_manager import FontProperties
from build import data, BML, SITE, CHART

values = data()
fonts = SITE / 'assets/fonts'
serif = FontProperties(fname=fonts/'source-serif.ttf')
sans = FontProperties(fname=fonts/'manrope.ttf')
bg, ink, muted = '#fffefa', '#122a30', '#43575c'
fig = plt.figure(figsize=(12, 6.75), dpi=100, facecolor=bg)
ax = fig.add_axes([.095,.185,.845,.56],facecolor=bg)
fig.text(.065,.925,'BioImago    /    METHODS LAB     ·     BML-002',color='#11634f',fontproperties=sans,fontsize=15)
fig.text(.061,.825,'One pair of volumes, three FSC curves',color=ink,fontproperties=serif,fontsize=36)
ax.set_xlim(.8,7.2)
ax.set_ylim(-.2,1.14)
ax.axvspan(2.5,7.2, color='#f3efe3')
ax.set_yticks([0,.25,.5,.75,1])
ax.set_xticks(range(1,8))
ax.tick_params(labelsize=15,colors=muted,pad=8,length=0)
ax.grid(axis='y',color='#c4cec9')
ax.spines[:].set_visible(False)
ax.axhline(0,color=muted,linewidth=1)
ax.text(4.85,1.064,'No shared signal in the input',color='#854222',ha='center',fontsize=15,fontproperties=sans)
ax.set_xlabel('Fourier shell  ·  cycles per field',color=muted,labelpad=10,fontproperties=sans,fontsize=16)
ax.set_ylabel('FSC',color=muted,labelpad=12,fontproperties=sans,fontsize=16)
lines=[('raw','Unmasked','#42537e','--','s'),('weighted','Hard mask','#ad481d','-','o'),('soft','Soft mask','#006d61',':','D')]
for key,label,colour,style,marker in lines:
    ax.plot(range(1,8),[v['value'] for v in values[key]],marker=marker,ms=10,markeredgecolor=bg,
            linewidth=3.5,linestyle=style,color=colour,label=label)
fig.legend(loc='lower center',bbox_to_anchor=(.5,-.001),ncols=3,frameon=False,fontsize=16,labelcolor=ink)
fig.savefig(BML/CHART, metadata={'Software':'BioImago Methods Lab'})
