Bioimago Methods Lab · BML-002 · What does a mask add?
Version 1.0.0 · 22 December 2026 · Mauro Maiorca (curator)
https://bioimago.eu/methods-lab/bml-002/

Extract the full folder. Open index.html in a modern browser with JavaScript.
The five experiments and essay.html work offline. References to other pages
and research papers need internet access. Calculations run locally.
Use arrow keys and Space to paint a cell. Pointer dragging paints a stroke.
Export before closing the page. A reload starts a fresh session.

To reproduce the table, open experiment 05 and click Repeat the article example.
The 3D calculation uses a 16-cubed field, six central planes of the test
pattern, additive Gaussian noise with sigma 0.08 and seed 42. The noise-free
signal has a hard radial cutoff at two cycles per field. For the soft edge
the weights are blurred in 3D with sigma 1 voxel. See math.js for conventions.
The JSON records the weights, controls, synthetic observations for selection,
Fourier output and curves. The CSV includes all four correlation series.
Empty CSV entries indicate negligible power. Run node verify.cjs for unit tests.

The examples illustrate mechanisms. The synthetic pattern, scale and noise
are teaching choices. The lab does not estimate a specimen's resolution.
AI assisted with drafting, coding and testing. Bioimago's original text and
numerical examples are licensed under CC BY 4.0.
https://creativecommons.org/licenses/by/4.0/
Original code is covered by LICENSE-MIT.txt. The pixel silhouette is based on
the supplied Space Invaders reference. These licences do not cover third-party designs,
trademarks or publications.
