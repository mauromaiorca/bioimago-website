"""Cross-check the archived CSVs independently with binary dilation on integers."""
from collections import Counter
import csv
from itertools import combinations
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LEFT = sum(1 << (12*y) for y in range(8))
RIGHT = LEFT << 11
REF = sum(1 << (12*y+x) for y in range(2, 5) for x in (2, 3, 4, 7, 8, 9))


def components(mask, diagonals=False):
    """Grow one component at a time. Stop horizontal shifts at row boundaries."""
    sizes = []
    while mask:
        reach = mask & -mask
        while True:
            row = reach | ((reach & ~LEFT) >> 1) | ((reach & ~RIGHT) << 1)
            vertical = row if diagonals else reach
            grown = mask & (row | (vertical << 12) | (vertical >> 12))
            if reach == grown:
                break
            reach = grown
        mask ^= reach
        sizes.append(bin(reach).count("1"))
    return sorted(sizes)


def rows(filename):
    with (ROOT / filename).open(encoding="utf-8", newline="") as stream:
        return list(csv.reader(stream))


def require(ok, label):
    if not ok:
        raise ValueError(f"Check failed for {label}")


def check_examples():
    require(components((1 << 11) | (1 << 12), True) == [1, 1], "row boundary")
    expected = [(2, 2), (1, 1), (2, 2), (3, 3), (4, 4), (5, 4), (2, 1)]
    examples = rows("examples.csv")[1:]
    require(len(examples) == 7, "number of masks")
    seen = set()
    for i, (name, *values) in enumerate(examples):
        require(name.split("_")[0] == ("reference" if i == 0 else "ABCDEF"[i-1]), name)
        grid = rows("masks/" + name + ".csv")
        require(len(grid) == 8 and all(len(row) == 12 for row in grid), name)
        bits = [x for row in grid for x in row]
        require(set(bits) == {"0", "1"}, name)
        pred = int("".join(bits[::-1]), 2)
        require(pred not in seen and (i != 0 or pred == REF), name)
        seen.add(pred)
        tp, fp, fn = [bin(b).count("1") for b in (pred & REF, pred & ~REF, REF & ~pred)]
        require((tp, fp, fn) == ((16, 2, 2) if i else (18, 0, 0)), name)
        areas = components(pred)
        counts = len(areas), len(components(pred, True))
        require(counts == expected[i], name)
        if i in (0, 2, 6):
            require(areas == ([1, 17] if i == 6 else [9, 9]), name)
        score = 2*tp / (2*tp + fp + fn)
        fields = [tp, fp, fn, 96-tp-fp-fn, f"{score:.8f}", *counts]
        require(values == list(map(str, fields)), name)
    print("All seven masks, confusion counts, Dice scores and both connectivities agree.")


def check_population():
    inside = [1 << i for i in range(96) if REF & (1 << i)]
    outside = [1 << i for i in range(96) if not REF & (1 << i)]
    pairs = [a | b for a, b in combinations(outside, 2)]
    tally = Counter(len(components((REF ^ x ^ y) | pair))
                    for x, y in combinations(inside, 2) for pair in pairs)
    require(sum(tally.values()) == 459459, "enumeration")
    recorded = rows("distribution.csv")[1:]
    require([[str(k), str(tally[k]), "459459"] for k in sorted(tally)] == recorded,
            "distribution.csv")
    print("Verified 459,459 masks with four neighbours.", dict(sorted(tally.items())))


if __name__ == "__main__":
    check_examples()
    check_population()
