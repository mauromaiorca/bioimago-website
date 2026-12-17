"""Constructed binary masks illustrating why Dice need not measure counts.

Run: python3 equal_dice_example.py
Only the Python standard library is required.
No biological or experimental images are used.
"""
from collections import deque

W, H = 12, 8
reference = {(x, y) for x in (2, 3, 4, 7, 8, 9) for y in (2, 3, 4)}
# Both predictions recover 16 of 18 reference pixels and add two false pixels.
merged = (reference - {(2, 2), (9, 4)}) | {(5, 3), (6, 3)}
separate = (reference - {(2, 2), (9, 4)}) | {(1, 3), (10, 3)}

def dice(a, b):
    return 2 * len(a & b) / (len(a) + len(b)) if (a or b) else 1.0

def count_components(mask):
    """Count components using 4-neighbour (edge-sharing) connectivity."""
    remaining = set(mask)
    count = 0
    while remaining:
        count += 1
        q = deque([remaining.pop()])
        while q:
            x, y = q.popleft()
            for xy in [(x-1, y), (x+1, y), (x, y-1), (x, y+1)]:
                if xy in remaining:
                    remaining.remove(xy)
                    q.append(xy)
    return count

if __name__ == "__main__":
    print("Mask            Dice    Components")
    for label, mask in [('Reference', reference), ('A (merged)', merged), ('B (separate)', separate)]:
        print(f"{label:16} {dice(reference,mask):.4f}  {count_components(mask)}")
    assert dice(reference,merged) == dice(reference,separate)
    assert count_components(merged) == 1
    assert count_components(separate) == count_components(reference) == 2
