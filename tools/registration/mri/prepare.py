"""Reproduce the paired MRI displays for BML-003. See SOURCES.txt in mri/."""
import argparse
import csv
import hashlib
import io
import itertools
import json
import math
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = HERE if (HERE / 'model.js').exists() else HERE.parents[2] / 'site/methods-lab/bml-003/mri'
SOURCES = json.loads((HERE / 'inputs.json').read_text())
TEMPLATES = {'6': 'MNI152NLin6Asym', '09': 'MNI152NLin2009cAsym'}
# Array order here and in the viewer is RAS. Each square is 201 mm wide.
CENTRE, SIZE, COLUMNS = (0, -23, 18), 201, 8
PLANES = {'coronal': (0, 2, 1), 'axial': (0, 1, 2), 'sagittal': (1, 2, 0)}


def checked_inputs(directory, fetch):
    directory.mkdir(exist_ok=True, parents=True)
    for name, info in SOURCES.items():
        path = directory / name
        if not path.exists() and fetch:
            with urllib.request.urlopen(info['url'], timeout=120) as response:
                data = response.read()
            if hashlib.sha256(data).hexdigest() != info['sha256']:
                raise ValueError(f'Unexpected download for {name}')
            path.write_bytes(data)
        if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != info['sha256']:
            raise ValueError(f'Missing or changed input {name}. See inputs.json.')


def annotations(path, codes):
    lines = path.read_text().splitlines()
    if '# CoordinateSystem = 0' not in lines:
        raise ValueError(f'Expected Slicer RAS in {path.name}')
    cols = next(s for s in lines if s.startswith('# columns = ')).split(' = ')[1].split(',')
    marks = {}
    for row in csv.DictReader((s for s in lines if not s.startswith('#')), fieldnames=cols):
        key = row['label'].upper().strip()
        n = int(key) if key.isdigit() else codes[key]
        xyz = [float(row[k]) for k in 'xyz']
        if n in marks or not all(math.isfinite(x) and abs(x) < 120 for x in xyz):
            raise ValueError(f'Invalid point {key} in {path.name}')
        marks[n] = xyz
    if set(marks) != set(range(1,33)):
        raise ValueError(f'Incomplete annotations in {path.name}')
    return marks


def pairings(points):
    for i, j in itertools.combinations(range(4), 2):
        yield 'single', str(i+1), str(j+1), points[i], points[j]
    for i in [1,2,3]:
        j,k = (x for x in [1,2,3] if x != i)
        yield 'means', f'1+{i+1}', f'{j+1}+{k+1}', mean(points[0],points[i]), mean(points[j],points[k])


def mean(a,b):
    return [(x+y)/2 for x,y in zip(a,b)]


def planes_needed(marks, normal):
    """Integer RAS coordinates used by the viewer, ties towards +infinity."""
    def rounded(x):
        return math.floor(x + 0.500000001)
    return sorted({rounded(pos[normal]) for points in marks.values()
                   for _,_,_,a,b in pairings(points) for pos in (a,b)})


def read_volume(path):
    import numpy as np
    import SimpleITK as sitk
    image = sitk.ReadImage(str(path))
    # SimpleITK uses LPS. Both pinned 1 mm NIfTIs have increasing i,j,k along R,A,S.
    if image.GetSpacing() != (1.,1.,1.) or image.GetDirection() != (-1.,0.,0.,0.,-1.,0.,0.,0.,1.):
        raise ValueError('The orientation or spacing of this file has changed')
    x,y,z = image.GetOrigin()
    origin = np.array([-x,-y,z])
    if not np.all(origin == np.round(origin)):
        raise ValueError('Unexpected fractional grid origin')
    raw = sitk.GetArrayFromImage(image).transpose(2,1,0)
    # Use one window for both templates. Save native pixels without spatial smoothing.
    grey = np.rint(255 * np.clip(raw.astype(np.float64) / 10000.,0,1)).astype('uint8')
    return grey, origin.astype(int)


def make_sheet(volume, origin, axes, levels):
    import numpy as np
    from PIL import Image
    horizontal, vertical, normal = axes
    radius = SIZE//2
    cr = np.arange(-radius, radius+1)
    x = CENTRE[horizontal] + cr - origin[horizontal]
    y = CENTRE[vertical] - cr - origin[vertical]
    src = volume.transpose(vertical,horizontal,normal)
    okx, oky = (x>=0)&(x<src.shape[1]), (y>=0)&(y<src.shape[0])
    sheet = np.zeros((SIZE*math.ceil(len(levels)/COLUMNS),SIZE*COLUMNS), dtype='uint8')
    for index, level in enumerate(levels):
        v,u = (q*SIZE for q in divmod(index,COLUMNS))
        loc = level - origin[normal]
        if not 0 <= loc < src.shape[2]:
            raise ValueError('Slice outside volume')
        tile = sheet[v:v+SIZE,u:u+SIZE]
        tile[np.ix_(oky,okx)] = src[np.ix_(y[oky],x[okx],[loc])][:,:,0]
    out = io.BytesIO()
    Image.fromarray(sheet).save(out, 'PNG', compress_level=9)
    return out.getvalue()


def outputs(directory):
    with (directory/'afids.csv').open() as meta:
        names = {int(row['name']):row['acronym'] for row in csv.DictReader(meta)}
    codes = {key.upper():n for n,key in names.items()}
    coords, results = io.StringIO(), io.StringIO()
    coord, result = [csv.writer(f,lineterminator='\n') for f in (coords, results)]
    coord.writerow(['template','AFID','acronym','rater','R_mm','A_mm','S_mm'])
    result.writerow(['template','AFID','acronym','comparison','A','B','distance_mm','delta_R_mm','delta_A_mm','delta_S_mm'])
    model = {'size':SIZE, 'columns':COLUMNS, 'centre':CENTRE, 'axes':PLANES, 'templates':{}}
    for key, name in TEMPLATES.items():
        raters = [annotations(directory/f'{key}-rater0{i}.fcsv', codes) for i in range(1,5)]
        marks = {n:[r[n] for r in raters] for n in names}
        for n,points in marks.items():
            for i,pt in enumerate(points):
                coord.writerow([name,n,names[n],i+1,*pt])
            for mode,a,b,p,q in pairings(points):
                result.writerow([name,n,names[n],mode,a,b,f'{math.dist(p,q):.9f}',
                                 *[f'{y-x:.4f}' for x,y in zip(p,q)]])
        volume, origin = read_volume(directory/f'{key}.nii.gz')
        levels = {}
        for plane, axes in PLANES.items():
            levels[plane] = planes_needed(marks,axes[2])
            yield f'{key}-{plane}.png',make_sheet(volume,origin,axes,levels[plane])
        model['templates'][key] = {'name':name,'marks':marks,'levels':levels}
    yield 'landmarks.csv',coords.getvalue().encode()
    yield 'distances.csv',results.getvalue().encode()
    js = ('/* AFIDs annotations, Taha et al. (2023), CC BY 4.0. See SOURCES.txt. */\n'
          '((root)=>{\n  const data = '+json.dumps(model,separators=(',',':'))+';\n'
          "  if(typeof module==='object')module.exports=data; else root.BMLMRIData=data;\n})(globalThis);\n")
    yield 'data.js',js.encode()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('inputs',type=Path,help='Directory for pinned NIfTIs and FCSV files outside the site')
    parser.add_argument('--fetch',action='store_true',help='Download missing inputs listed in inputs.json')
    parser.add_argument('--check',action='store_true',help='Compare with the supplied pixels and coordinates')
    args=parser.parse_args()
    checked_inputs(args.inputs,args.fetch)
    for name,blob in outputs(args.inputs):
        dest=SITE/name
        if args.check:
            if name.endswith('.png'):
                from PIL import Image
                with Image.open(dest) as a, Image.open(io.BytesIO(blob)) as b:
                    same=a.mode==b.mode and a.size==b.size and a.tobytes()==b.tobytes()
            else:
                same=dest.read_bytes()==blob
            if not same:
                raise ValueError(f'Differs from the reference file {dest}')
        else:
            dest.write_bytes(blob)
    print('MRI slides, geometry and landmark tables '+('verified' if args.check else 'written'))


if __name__ == '__main__':
    main()
