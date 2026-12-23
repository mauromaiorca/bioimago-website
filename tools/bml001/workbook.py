"""Generate the three-page, print-friendly BML-001 handout from exported CSVs."""
import csv
from io import BytesIO
from pathlib import Path
import sys

from fontTools.ttLib import TTFont as VariableFont
from fontTools.varLib.instancer import instantiateVariableFont
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parents[2]
URL = "https://bioimago.eu/methods-lab/bml-001/"
OUTPUT = ROOT / "site/methods-lab/bml-001/BML-001-workbook.pdf"
W,H = A4
M = 42
R = W-M
WIDTH = W-2*M
INK,TEAL,MUTED,LINE,PALE = "#142331","#176353","#435965","#bccdcb","#eaf3ef"
RUST = "#ac4823"
TITLE = "Equal Dice, different object counts"


def register(name, family, weight, opsz=None):
    original = VariableFont(ROOT / "site/assets/fonts" / (family + ".ttf"))
    axes = {"wght":weight}
    if opsz:
        axes["opsz"] = opsz
    font = instantiateVariableFont(original,axes)
    # Font resource names must remain distinct even if a PDF reader caches them.
    for record in font["name"].names:
        if record.nameID == 6:
            record.string = ("BioImago-" + name).encode(record.getEncoding())
    buffer = BytesIO()
    font.save(buffer)
    buffer.seek(0)
    fm.registerFont(TTFont(name, buffer))


def label(x, y, s, font="Body", size=10, color=INK, align="left", limit=None, url=None):
    length = fm.stringWidth(s, font, size)
    if align == "right":
        x -= length
    if align == "center":
        x -= length/2
    if length > (limit if limit else R-x) + .1 or x < M-.1:
        raise ValueError(f"{length:.1f} pts at {x:.1f}, y {y}, too wide for {limit} / {s}")
    doc.setFont(font,size)
    doc.setFillColor(HexColor(color))
    doc.drawString(x,H-y,s)
    if url:
        doc.linkURL(url,(x,H-y-2,x+length,H-y+size),relative=0,thickness=0)


def paragraph(x,y,s,w=WIDTH,size=10.6,leading=15.4,colour=INK,limit=None):
    line=""
    for word in s.split():
        trial=(line+" "+word).strip()
        if fm.stringWidth(trial,"Body",size)>w:
            label(x,y,line,"Body",size,colour,limit=w)
            line=word
            y+=leading
        else:
            line=trial
    label(x,y,line,"Body",size,colour,limit=w)
    if limit is not None and y > limit:
        raise ValueError(f"Too many lines at {y}. Budget {limit} / {s}")
    return y


def segment(x,y,x1,y1,color=LINE,weight=.65):
    doc.setLineWidth(weight)
    doc.setStrokeColor(HexColor(color))
    doc.line(x,H-y,x1,H-y1)


def box(x,y,w,h,fill=PALE,r=0):
    doc.setFillColor(HexColor(fill))
    doc.roundRect(x,H-y-h,w,h,r,fill=1,stroke=0)


def mask(name,x,y,pitch,errors=False):
    for i,cell in enumerate(grids[name]):
        u,v=x+pitch*(i%12), y+pitch*(i//12)
        ref=grids["reference"][i]
        bg=TEAL if cell else "#e2e9ea"
        box(u,v,pitch-1,pitch-1,RUST if errors and cell and not ref else bg)
        if errors and cell!=ref:
            m=pitch/2-.5
            if cell:
                segment(u+2,v+m,u+2*m-2,v+m,"#ffffff",1.3)
                segment(u+m,v+2,u+m,v+2*m-2,"#ffffff",1.3)
            else:
                segment(u+2,v+2,u+2*m-2,v+2*m-2,INK,1.2)
                segment(u+2,v+2*m-2,u+2*m-2,v+2,INK,1.2)


def header(n,section,heading,sz=28):
    for i,c in enumerate([TEAL,"#aed7c8","#78aa98",RUST]):
        box(M+i%2*8,26+(i//2)*8,6.6,6.6,c)
    label(M+22,38,"BioImago Methods Lab","Bold",12)
    label(R,38,f"BML-001     /     {section}","Bold",9,TEAL,"right")
    segment(M,53,R,53)
    label(M,92,heading,"Serif",sz)
    segment(M,790,R,790)
    label(M,808,URL[8:],"Bold",8.5,TEAL,url=URL)
    label(R,808,f"Version 1.0.0     /     {n} of 3","Body",8.5,MUTED,"right")
    doc.bookmarkPage(str(n))
    doc.addOutlineEntry(heading,str(n),0)


def heading(y,text):
    label(M,y,text,"Serif",17)


def first():
    header(1,"WORKED EXAMPLE",TITLE,27)
    paragraph(M,119,"Suppose you outline two nuclei in a microscope image. A model predicts one region joining them together. How well can the two masks overlap, even when the object count is wrong?",limit=140)
    heading(170,"What does the Dice coefficient measure?")
    paragraph(M,191,"A binary mask marks each pixel as foreground or background. Dice measures how much foreground two aligned masks share. A value of 1 means perfect agreement and 0 means no overlap when at least one mask contains foreground.",limit=225)
    box(M,245,WIDTH,70,PALE,6)
    label(W/2,272,"Dice = 2 × shared foreground / (reference area + predicted area)","Bold",12.1,TEAL,"center")
    label(W/2,296,"Equivalent form     2 TP / (2 TP + FP + FN)","Body",11,INK,"center")
    heading(347,"Count pixels in a 12 × 8 grid")
    for j,k in enumerate(("reference","A","B")):
        x = M+181*j
        label(x,373,["Reference","A   Bridge","B   Margins"][j],"Bold",11,INK)
        mask(k,x,384,12.4,True)
        label(x,502,["2 regions  ·  18 pixels","1 region  ·  18 pixels","2 regions  ·  18 pixels"][j],"Bold",9.6,TEAL)
    paragraph(M,526,"In A and B, green marks 16 shared foreground pixels (TP). A plus marks each of two added pixels (FP). A cross marks each of two missed pixels (FN). The 76 shared background pixels do not enter the formula.",size=10,leading=14.5,colour=MUTED,limit=555)
    label(M,582,"Both predictions score 2 × 16 / (18 + 18) = 8/9 ≈ 0.8889.","Bold",12.4,TEAL)
    paragraph(M,604,"In A, the added pixels bridge the gap. In B, they sit on the outer edges. The number of shared pixels stays the same, yet only B keeps the two nuclei separate. Dice alone cannot tell you how many nuclei were counted correctly.",limit=639)
    heading(669,"When would you use Dice?")
    paragraph(M,691,"Compare two annotations or test a segmentation against a reference. For cell counts, also match individual objects and check for splits and merges. For a 3D organ mask, measure volume error or surface distances if size or boundaries determine the result.",limit=724)
    paragraph(M,748,"If both masks are empty, Dice gives 0/0. Report your convention. The companion Python example assigns 1 to this case. Here the reference always contains 18 pixels.",size=9.6,leading=13.7,colour=MUTED,limit=766)
    doc.showPage()


def second():
    header(2,"STUDENT WORKSHEET","How many regions do you see?")
    paragraph(M,119,"Use the reference on page 1. Every dark pixel below belongs to the predicted foreground. Count even the smallest isolated region. Allow about 15 minutes.",limit=139)
    for i,k in enumerate("ABCDEF"):
        x=M+181*(i%3)
        y=168+(i//3)*148
        label(x,y,"Prediction "+k,"Bold",11,TEAL)
        mask(k,x,y+10,12.4)
    heading(458,"Record your measurements")
    paragraph(M,478,"For 4 neighbours, connect pixels that share an edge. For 8 neighbours, include corner contact too. Count the regions again without changing the masks.",size=10.2,leading=14.5,limit=495)
    cols=[26,83,145,207,287,389,475]
    box(M,507,WIDTH,25,PALE)
    for pos,txt in zip(cols,("Case","TP","FP","FN","Dice","Regions (4)","Regions (8)")):
        label(M+pos,524,txt,"Bold",9.3,TEAL,"center")
    for i,k in enumerate("ABCDEF"):
        y=532+24*i
        label(M+cols[0],y+16,k,"Bold",10,INK,"center")
        segment(M,y+24,R,y+24)
    for h in (51,114,176,238,335,441):
        segment(M+h,532,M+h,676)
    heading(706,"Explain your choices")
    prompts=["Which pixels move between A and B? Why does Dice stay the same?",
             "Compare B and F with four neighbours. Would you measure individual nuclei in both?",
             "Which counts change when you allow diagonals? What would you report in a study?"]
    for i,s in enumerate(prompts):
        label(M,730+i*19,str(i+1)+".","Bold",10,TEAL)
        label(M+19,730+i*19,s,"Body",10.35)
    doc.showPage()


def third(records):
    header(3,"ANSWER KEY","Where the pixel errors land")
    paragraph(M,119,"Each prediction has 16 true positives, 2 false positives and 2 false negatives. The two additions exactly balance the two omissions in area. All six masks score 8/9.",limit=138)
    box(M,155,WIDTH,25,PALE)
    for pos,txt in ((10,"Case"),(55,"4 neighbours"),(138,"8 neighbours"),(225,"What happened?")):
        label(M+pos,172,txt,"Bold",9.25,TEAL)
    notes=["The two added pixels join the squares.",
           "The additions extend the two outer edges.",
           "Two extra pixels form one separate pair.",
           "Each extra pixel forms its own region.",
           "A detached corner reconnects diagonally.",
           "A bridge and a detached corner coexist."]
    for i,rec in enumerate(records):
        y=180+28*i
        label(M+18,y+18,rec[0][0],"Bold",10,INK,"center")
        for pos,txt in zip((86,169),rec[-2:]):
            label(M+pos,y+18,txt,"Bold",10,INK,"center")
        label(M+225,y+18,notes[i],"Body",9.65)
        segment(M,y+28,R,y+28)
    heading(379,"B and F both give two regions. Why choose B?")
    paragraph(M,401,"With four neighbours, B gives two areas of 9 pixels, each overlapping a different square. F gives areas of 17 and 1. One region spans both squares and the other is a detached corner. A merge and a split cancel in the total. F would give misleading individual areas.",limit=434)
    paragraph(M,455,"Only E and F change when corners connect. The detached corner rejoins its square. State the connectivity and any minimum size filter. Match objects individually and report missed objects, extra detections, splits and merges alongside the overlap score.",limit=489)
    heading(518,"Check every possible placement")
    paragraph(M,540,"Choose 2 of 18 foreground pixels to remove and 2 of 78 background pixels to add. The 153 × 3,003 choices give 459,459 distinct predictions. With four neighbours the counts are distributed as follows.",size=10.2,leading=14.5,limit=570)
    box(M,581,WIDTH,54,PALE,5)
    for i,row in enumerate(readcsv("distribution.csv")[1:]):
        x=M+WIDTH*(i+.5)/5
        label(x,600,row[0]+(" region" if i==0 else " regions"),"Body",9.4,TEAL,"center")
        label(x,622,f"{int(row[1]):,}","Bold",12,INK,"center")
    paragraph(M,656,"The table describes this synthetic grid only. It cannot predict how a model performs on microscopy data. Run explore_counts.py and verify.py from the companion archive to check these frequencies.",size=9.9,leading=14,limit=673)
    segment(M,687,R,687)
    label(M,705,"Sources and reuse","Bold",10,TEAL)
    refs=[("Dice (1945)","10.2307/1932409"),("Maier-Hein et al. (2024)","10.1038/s41592-023-02151-z"),("Reinke et al. (2024)","10.1038/s41592-023-02150-0")]
    for x,(txt,doi) in zip((M,M+126,M+315),refs):
        label(x,721,txt,"Bold",8.6,MUTED)
        label(x,733,doi,"Body",8.3,TEAL,url="https://doi.org/"+doi)
    label(M,753,"Curated by Mauro Maiorca (2026)   ·   BML-001 text, diagrams and data under CC BY 4.0   ·   Code under MIT","Bold",8.45,INK)
    label(M,767,"OpenAI ChatGPT and Codex assisted with examples, writing, programming and computational checks.","Body",8.45,MUTED)
    label(M,780,"creativecommons.org/licenses/by/4.0/","Body",8.15,TEAL,url="https://creativecommons.org/licenses/by/4.0/")
    label(M+182,780,"opensource.org/license/mit","Body",8.15,TEAL,url="https://opensource.org/license/mit")
    doc.showPage()


def readcsv(name):
    with (data/name).open(encoding="utf-8",newline="") as stream:
        return list(csv.reader(stream))


if __name__=="__main__":
    data = Path(sys.argv[1])
    register("Body","manrope",470)
    register("Bold","manrope",760)
    register("Serif","source-serif",630,29)
    examples=readcsv("examples.csv")[1:]
    grids={r[0].split("_")[0]:[int(p) for row in readcsv("masks/"+r[0]+".csv") for p in row] for r in examples}
    doc=canvas.Canvas(str(OUTPUT),pagesize=A4,invariant=1,lang="en-GB")
    doc.setTitle("BioImago Methods Lab | BML-001 | "+TITLE)
    doc.setSubject("Student worksheet with worked answers. Curated by Mauro Maiorca.")
    doc.setAuthor("BioImago Methods Lab")
    doc.setCreator("BioImago Methods Lab / ReportLab")
    first()
    second()
    third(examples[1:])
    doc.save()
