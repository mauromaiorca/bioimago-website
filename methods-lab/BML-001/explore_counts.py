"""Reproduce the BioImago exercise with Python 3.9+ and no dependencies."""
from collections import Counter
import csv
from itertools import combinations
from math import comb
from pathlib import Path

from equal_dice_example import W, H, reference, merged, separate, count_components, dice

ROOT = Path(__file__).resolve().parent
PIXELS = {(x, y) for y in range(H) for x in range(W)}
CORNERS = {(2, 2), (9, 4)}
CUT = {(3, 2), (2, 3)}
BRIDGE = {(5, 3), (6, 3)}
ISLANDS = {(1, 6), (10, 6)}
CASES = {
    'reference': reference,
    'A_bridge': merged,
    'B_margins': separate,
    'C_pair': (reference - CORNERS) | {(5, 6), (6, 6)},
    'D_islands': (reference - CORNERS) | ISLANDS,
    'E_fragmentation': (reference - CUT) | ISLANDS,
    'F_compensation': (reference - CUT) | BRIDGE,
}

def count_8(mask):
    """Traverse edge and corner neighbours in an unordered set of pixels."""
    todo = set(mask)
    count = 0
    while todo:
        stack = [todo.pop()]
        count += 1
        while stack:
            x, y = stack.pop()
            for u in range(x - 1, x + 2):
                for v in range(y - 1, y + 2):
                    if (u, v) in todo:
                        todo.remove((u, v))
                        stack.append((u, v))
    return count

def write_examples():
    """Save 0/1 arrays as CSV. Row y and column x are both zero based."""
    outdir = ROOT / 'masks'
    outdir.mkdir(exist_ok=True)
    with (ROOT / 'examples.csv').open('w', newline='', encoding='utf-8') as out:
        wr = csv.writer(out, lineterminator="\n")
        wr.writerow(['case','tp','fp','fn','tn','dice','components_4','components_8'])
        for name, mask in CASES.items():
            assert mask <= PIXELS
            tp, fp, fn, tn = (len(mask & reference), len(mask - reference),
                              len(reference - mask), len(PIXELS - (reference | mask)))
            if name != 'reference':
                assert (tp, fp, fn, tn) == (16, 2, 2, 76)
            row = [name, tp, fp, fn, tn, f'{dice(reference,mask):.8f}',
                   count_components(mask), count_8(mask)]
            wr.writerow(row)
            print(*row)
            with (outdir / (name + '.csv')).open('w', newline='', encoding='utf-8') as f:
                csv.writer(f, lineterminator="\n").writerows([int((x,y) in mask) for x in range(W)] for y in range(H))

def enumerate_counts():
    """Check all choices of two omissions and two additions on this fixed grid."""
    frequencies = Counter()
    additions = list(combinations(sorted(PIXELS - reference), 2))
    for omitted in combinations(sorted(reference), 2):
        kept = reference.difference(omitted)
        for extra in additions:
            prediction = kept.union(extra)
            frequencies[count_components(prediction)] += 1
    total = sum(frequencies.values())
    assert total == comb(len(reference), 2) * comb(len(PIXELS - reference), 2)
    with (ROOT / 'distribution.csv').open('w', newline='', encoding='utf-8') as out:
        wr = csv.writer(out, lineterminator="\n")
        wr.writerow(['components_4','number_of_masks','total_masks'])
        for n, freq in sorted(frequencies.items()):
            wr.writerow([n, freq, total])
    print(f'{total:,} masks. Frequency by component count:', dict(sorted(frequencies.items())))

if __name__ == '__main__':
    write_examples()
    enumerate_counts()
