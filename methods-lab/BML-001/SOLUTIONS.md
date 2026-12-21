# Instructor notes

## 1. Why the scores agree

Every prediction contains 18 foreground pixels and shares 16 with the reference. The Dice coefficient is 2 × 16 / (18 + 18) = 8/9. Every prediction also has the same intersection over union, precision and recall. All four scores follow from the same pixel confusion counts.

## 2. What the counts reveal

| Case | Edge neighbours | Edges and diagonals | Interpretation |
|---|---:|---:|---|
| Reference | 2 | 2 | Two squares |
| A | 1 | 1 | Two extra pixels bridge the gap. |
| B | 2 | 2 | Both additions touch an existing outer edge. |
| C | 3 | 3 | The new pixels touch each other and form one separate pair. |
| D | 4 | 4 | Two isolated pixels create two extra components. |
| E | 5 | 4 | An isolated corner reconnects diagonally under eight-neighbour connectivity. Two extra singletons remain. |
| F | 2 | 1 | A bridge merges the squares. Detaching a corner hides that loss when counting with four neighbours. |

Compare B with F under four-neighbour connectivity. Both have a correct total and identical overlap scores. In F, one component spans both reference objects while the other contains a single pixel. A count alone cannot establish one-to-one object correspondence.

## 3. Suggested analysis

For a task requiring a total, report signed and absolute count errors per independent evaluation unit. When individual objects matter, inspect which predicted components overlap each reference object. A split or merge can cancel another error in the total. Define the connectivity and any minimum size rule before evaluating the masks.

The exhaustive enumeration gives 340, 36,016, 183,044, 228,319 and 11,740 masks for counts from one to five respectively. The possible count range applies only to this reference, grid, error budget, connectivity and absence of post-processing. A component need not represent a biological cell. This exercise cannot quantify biological accuracy or the expected performance of a segmentation model.
