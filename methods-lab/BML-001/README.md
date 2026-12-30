# Equal Dice, different object counts

BioImago Methods Lab · BML-001 · v1.0.0 · 21 December 2026
Curated by [Mauro Maiorca](https://orcid.org/0000-0001-8329-6967)

[Online lesson](https://bioimago.eu/methods-lab/bml-001/) · [Printable worksheet](BML-001-workbook.pdf) · [Citation](BML-001.bib)

## Getting started

Extract the entire archive and open `index.html` in a recent browser with JavaScript enabled. The experiment runs locally. No server, tracking, data upload or Python installation is needed for the interactive exercise. External sources and the online edition require internet access. With JavaScript disabled, use the PDF, `WORKSHEET.md` and `SOLUTIONS.md`.

Allow 15 minutes. Compare A and B, then B and F. Click prediction pixels to toggle them. From the keyboard, tab into the prediction, move with the arrow keys and press Space or Enter. Select 8 neighbours to include corner contact. Reset case restores the last selected mask and keeps the selected connectivity.

## What to measure

The Dice similarity coefficient for a reference R and prediction P is twice the size of their foreground intersection divided by the sum of their foreground sizes. For binary masks this is 2 TP / (2 TP + FP + FN). Shared background pixels do not contribute. The baseline Python function returns 1 for two empty masks by convention. The reference here is always nonempty.

Every preset has TP = 16, FP = 2, FN = 2 and TN = 76. Dice is exactly 8/9. Under edge connectivity the predicted counts are 1, 2, 3, 4, 5 and 2. Including diagonals changes E to 4 and F to 1. For B and F, measure the area of each four-connected region. A correct count can hide simultaneous merging and splitting.

## Files and reproducibility

- `index.html`, `dice.js`, the stylesheets and local assets form the offline lesson.
- `BML-001-workbook.pdf` contains a worked example, an exercise and the answer key. Print pages 1–2 for students.
- `masks/` contains seven CSV files without headers. Each has 8 rows and 12 columns, where 1 is foreground and 0 is background. The first cell is the top left. Coordinates start at zero and x increases to the right, y downwards.
- `examples.csv` gives the pixel confusion counts, Dice rounded to eight decimals and component counts for each mask. The first letter of each prediction filename matches the case selector.
- `distribution.csv` gives the number of predictions by four-connected component count and the fixed denominator. Each prediction omits two distinct reference pixels and includes two distinct pixels from the original background. No components are discarded. The table covers all 459,459 such masks on this grid.
- `SHA256SUMS` records file checksums for the extracted release, excluding the manifest itself. On macOS, run `shasum -a 256 -c SHA256SUMS` before editing or regenerating files.

From the extracted folder, the following commands use only the Python 3.9+ standard library.

```sh
python3 equal_dice_example.py
python3 verify.py
python3 explore_counts.py
python3 verify.py
```

The first command prints the reference and cases A and B. The second checks the supplied masks and frequencies using integer bit operations. The third **rewrites** the CSVs and enumerates all predictions by traversing neighbouring pixels. The last checks the regenerated files. Use a copy if editing. The expected frequencies for counts 1 to 5 are 340, 36,016, 183,044, 228,319 and 11,740.

## Origin and scope

The lesson extends the [BioImago two-prediction example](https://bioimago.eu/software/equal-dice.html). These are deterministic teaching examples. They contain no microscopy, patient or experimental data. A connected component can represent part of a cell, several cells or an artefact. The frequency distribution depends on the specified grid and constraints. It does not estimate the performance of a real segmentation model.

Generative AI tools (OpenAI ChatGPT and Codex, Anthropic Claude) assisted with drafting the text, writing the code and testing it. Mauro Maiorca curated the lesson and takes responsibility for its content. The code defines every mask and supports independent verification. This resource has not undergone external peer review.

## Attribution and reuse

Maiorca, M. (curator, 2026). *Equal Dice, different object counts*. BioImago Methods Lab, BML-001, version 1.0.0. https://bioimago.eu/methods-lab/bml-001/

BML-001 teaching text, diagrams, worksheets and synthetic data are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit the resource, link to the licence and indicate changes. The BML-001 code is licensed under the [MIT licence](LICENSE-MIT.txt). Preserve the copyright and permission notice in redistributed copies or substantial portions of the code. See [RIGHTS.md](RIGHTS.md) for the scope of each licence.

## References

1. Dice LR (1945). [Measures of the amount of ecologic association between species](https://doi.org/10.2307/1932409). Ecology 26, 297–302.
2. Maier-Hein L, Reinke A, Godau P et al. (2024). [Metrics reloaded](https://doi.org/10.1038/s41592-023-02151-z). Nature Methods 21, 195–212.
3. Reinke A, Tizabi MD, Baumgartner M et al. (2024). [Understanding metric-related pitfalls in image analysis validation](https://doi.org/10.1038/s41592-023-02150-0). Nature Methods 21, 182–194.
