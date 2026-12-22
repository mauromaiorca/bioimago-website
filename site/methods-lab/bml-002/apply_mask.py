"""Bioimago Methods Lab • pointwise 3D weights, independent of JANAS. MIT licence."""
import argparse
from pathlib import Path
import numpy as np
import mrcfile

def apply_mask(map_name, mask_name, output):
    if Path(output).exists():
        raise FileExistsError(f'Choose a new output path. {output} already exists.')
    with mrcfile.open(map_name) as src, mrcfile.open(mask_name) as mask:
        a, w = src.data, mask.data
        if a.ndim != 3 or a.shape != w.shape or np.iscomplexobj(a) or np.iscomplexobj(w):
            raise ValueError('Expected two real volumes of identical shape.')
        axes = ('mapc', 'mapr', 'maps', 'nxstart', 'nystart', 'nzstart', 'mx', 'my', 'mz')
        if any(src.header[k] != mask.header[k] for k in axes):
            raise ValueError('Axis order, grid or grid starts differ.')
        for name in ('cella', 'cellb', 'origin'):
            for field in src.header[name].dtype.names:
                if not np.isclose(src.header[name][field], mask.header[name][field], atol=1e-5, rtol=1e-6):
                    raise ValueError(f'Inconsistent {name}.{field}. Verify registration.')
        if not np.all(np.isfinite(a)) or not np.all(np.isfinite(w)):
            raise ValueError('Inputs must be finite.')
        if w.min() < -1e-6 or w.max() > 1+1e-6:
            raise ValueError('Mask outside [0,1].')
        if not np.any(w>0):
            raise ValueError('Empty mask.')
        result = np.float32(a * np.clip(w, 0, 1))
        with mrcfile.new(output, overwrite=False) as out:
            out.set_data(result)
            for k in axes + ('cella', 'cellb', 'origin', 'ispg'):
                out.header[k] = src.header[k]
            out.update_header_stats()

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('map', 'mask', 'output'):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    apply_mask(args.map, args.mask, args.output)
