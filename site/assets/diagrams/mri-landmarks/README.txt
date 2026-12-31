BioImago · In Depth · 31 December 2026
When a worse MRI alignment gets a better score
https://bioimago.eu/perspectives/mri-registration-and-landmark-error.html

Purpose

This is a secondary teaching analysis of positions on two population
averages. No individual MRI, new labels or clinical decisions are included.
No registration algorithm was run and no network was trained. The coordinates
are the original BML-003 experiment 04 inputs. The shifts are simulated.

Inputs and rights

AFIDs · Taha et al. (2023), Scientific Data
https://doi.org/10.1038/s41597-023-02330-9
https://github.com/afids/afids-data/tree/998c8df9405bbafef699ad9fd0ea8404ce5120f4
CC BY 4.0 · https://creativecommons.org/licenses/by/4.0/
BioImago computed the distances, plotted the measurements and added known
translations to the source positions. Four rater files per template. File
numbers apply within a template. The authors do not endorse this analysis.

The T1 images on the cover and in Figure 1 have separate terms.
MNI152NLin6Asym, 1 mm, A. L. Janke, via TemplateFlow. FSL, University of
Oxford. Distributed without financial return for non-commercial use only.
https://www.templateflow.org/templates/MNI152NLin6Asym/
All conditions of the FSL licence apply. Retain the source code, licence
and original copyright notice with all copies of the MRI panels.
https://bioimago.eu/methods-lab/bml-003/mri/LICENCE-FSL.txt
https://bioimago.eu/methods-lab/bml-003/mri/NOTICE-6.txt
Copyright (C) 1993–2009 Louis Collins, McConnell Brain Imaging Centre,
Montreal Neurological Institute, McGill University.
The complete source list, version identifiers and display processing are in
https://bioimago.eu/methods-lab/bml-003/mri/SOURCES.txt
The second template contributes coordinates only.

Code · MIT, see https://bioimago.eu/methods-lab/bml-003/LICENSE-MIT.txt
Derived tables and Figures 2 and 3 · BioImago, CC BY 4.0, using the
AFIDs data above. No general reuse licence supersedes the MRI terms.

Reproduction

Use the repository tree at the publication date and retain its directories.
https://github.com/mauromaiorca/bioimago-website/tree/main/site/assets/diagrams/mri-landmarks
The BML-003 input files are under site/methods-lab/bml-003/mri/.
The pinned MRI input recipe is under tools/registration/mri/.
Run in the directory containing generate.cjs, in a working copy.

    npm install --no-save --no-package-lock sharp@0.34.5
    node generate.cjs

The script overwrites the generated plots, tables and cover derivatives
in that working copy. It uses Node.js 22, sharp 0.34.5 and local data
only. A local Arial or Helvetica font is recommended. Rasterisation can
differ across systems. Keep dependency folders out of the published site.
The live control reads the same data.js file as the lesson. Its script is
shift.js and runs locally in the browser.

Cover and Figure 1

Sections use the BML-003 display window, 0 to 10,000 mapped to greyscale.
Anatomical right is on the right in coronal views. Anterior is rightward in
the sagittal detail. Superior is at the top. The cover uses coronal A = +2
and sagittal R = +15 mm with placements projected onto each plane. Figure 1
uses the nearest coronal section for files 1 and 4 (A = +2 and +5 mm).
Scale bars refer to the displayed plane. The calculations use all three
coordinates before rounding or projection. No MRI pixel was shifted.
profile.csv contains the 201 sampled curve points at 0.025 mm intervals.
Columns give anterior shift and distances in the two file orders for AFID 15
in MNI152NLin6Asym. Source and target are exchanged, shift sign is unchanged.

Figures 2 and 3

ordered-pairs.csv contains 2 templates × 32 landmarks × 12 ordered pairs.
R, A, S refer to right, anterior and superior in physical millimetres.
identity_mm is the Euclidean separation between the two files. Each plus2
column shifts the source independently by +2 mm along the named axis.
smaller_A equals one for a decrease greater than 1e-10 mm. above2_before
and above2_after_A use a strict greater-than test on the unrounded distance.
Distances are exported to nine decimal places for reproducibility. This
precision does not imply comparable anatomical accuracy.

Figure 2 uses the 6 rows with source_file < target_file at each landmark.
The mean across all 192 pairs on each template is 1.899234 and 1.666768 mm
respectively. Figure 3 uses all 384 orders per template. With +2 mm anterior
displacement the counts of smaller distances are 74 and 54. Repeated
coordinates make these comparisons dependent. No confidence interval or
population prevalence is inferred from them.

Checks built into generate.cjs include the sample sizes, per-axis counts,
threshold crossings, mean distances and the 4 mm² increase in mean squared
distance after a 2 mm shift for each template and axis. These identities
are specific to this experiment. They are not a calibration for clinical MRI.
