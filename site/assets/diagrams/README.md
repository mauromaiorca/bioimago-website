# BioImago diagrams

Technical diagrams from the 23 December 2026 edition, retained here for reference. Each PNG was rendered from the SVG with the same name. The SVG files contain the labels and drawing instructions. The diagrams were prepared with coding assistance from Codex.

## Commentary figures

- [SemaPlex](semaplex.svg). Acquisition scheme in [Gunawan et al.](https://doi.org/10.1038/s41592-026-03343-z), A549 ten-marker experiment. Three groups of three co-labelled markers and one direct DNA channel.
- [FFPE](ffpe-benchmark.svg). Initial comparison of 24 protocols in [Lee et al.](https://doi.org/10.1038/s41592-026-03317-1). This grid describes the design. Each square represents one condition.
- [SOLVAR](solvar.svg). Areas under the per-image FSC curve in [Yadgar et al.](https://doi.org/10.1038/s44511-026-00005-9), Supplementary Information S4.3, Tomotwin-100.
- [AdaptFM](adaptfm.svg). BioImago proposal for a paired comparison of reference labels motivated by [Bakhtiar et al.](https://doi.org/10.1038/s41592-026-03417-y). The study supplies the context. The proposed test is editorial.

## In Depth examples

- [MRI registration and landmark uncertainty](mri-landmarks/README.txt). Sources, code, figures and numerical results for [the review](../../perspectives/mri-registration-and-landmark-error.html), 31 December 2026. Non-commercial terms apply to the T1 template. See the [original notices](../../methods-lab/bml-003/mri/SOURCES.txt).

- [Dice](dice.svg). Two constructed examples with 900 and 100 foreground pixels. Model A scores 0.98 and 0.40, model B 0.88 and 0.80. Weights change from 90/10 to 50/50.
- [Registration](fit.svg). BML-003 teaching example. Control shifts of 2 and 10 pixels imply translations of 2 or 6. Withheld targets shift by 3 and 9 pixels.
- [FSC](fsc.svg). BioImago calculations with JANAS on the two deposited half-maps of [EMD-41230](https://www.ebi.ac.uk/emdb/EMD-41230). The [analysis](../../perspectives/masking-and-fourier-correlation.html) documents the uncorrected 0.143 crossings.
- [Ligand](ligand.svg). Schematic ring in two hypothetical orientations. The drawing represents a thought experiment.
- [Intensity](intensity.svg). Invented detector readings. Subtracting 50 and 15 from 120 and 100 gives 70 and 85.
