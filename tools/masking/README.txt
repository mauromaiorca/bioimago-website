Bioimago Methods Lab · BML-002 · What does a mask add?
Version 1.3.0 · 22 December 2026 · Mauro Maiorca (curator)
https://bioimago.eu/methods-lab/bml-002/

Extract the full folder. Open index.html in a modern browser with JavaScript.
The seven experiments, article and figures work offline. Literature, other
lessons, the source half-maps and JANAS installation require internet access.
Use arrow keys and Space to paint a cell. Pointer dragging paints a stroke.
With browser storage enabled, acquisition settings, noise seed and processing
choices persist across visits. Acquisition and processing have separate resets.
Mask edits last for the current page. Export before reloading or closing.

Sampling controls pixel pitch over a fixed 128 Å field. The initial setting
is 32 × 32 with no optical blur, added noise or electron transfer. The
reference is a deterministic pattern on a 256 × 256 grid. Gaussian blur
uses sigma in Å. Electron defocus is in micrometres. Zero disables the CTF.
Both cryo presets keep the selected sampling. Each brush cell corresponds
to one detector pixel. Reset mask leaves the image unchanged. Changing sampling
regrids the current mask and resets drawing history and spectral edits.

The missing wedge defaults to zero. Angles are full openings about a Fourier
direction. Try cryo-ET selects 60 degrees about X (tilts of ±60 degrees).
The acquisition removes those coefficients from the image, PSF and noise.
Step 01 compares full coverage and a zero-filled 2D reconstruction with
the same noise draw. Only the current result goes to step 02.

Step 02 keeps the input intact. Median filter uses a square window of
3, 5 or 7 pixels per side with reflected edges. Invert contrast follows
the filter and uses 1 − I on the reference scale or −I for signed EM
intensities. Values are clipped only for display. The threshold follows
contrast inversion and is limited to the range of the working image.
Reset processing restores the input without changing the spatial mask.
The histogram, threshold, editor and Fourier preview all use the working
image. Repeat acquisition applies the same processing to both trials.
Low-pass and noise-only controls use separate synthetic inputs.

The frequency controls preview further exclusions about X or Y. The preset
uses Y if X is already limited by acquisition. Two masks
on one plane remove both sectors. The dual-axis panel separately illustrates
the union of two tilt series in a section through 3D Fourier space.

Define the spatial region, apply morphology, then set the soft edge.
The taper is always recomputed from the editable region. Set sigma to zero
to remove it. In JSON, support is the region before tapering, mask contains
the final weights and angular coverage arrays use unshifted FFT order.

The JSON download keeps the step 01 image in acquisition.recorded and
the working image in model. The processing object records the operation
order and window width (0 means off). The export also contains the PSF,
mask, inspection settings, histogram, Fourier output and correlation curves.
In the CSV, pitch is in Å and frequency is in inverse Å. Empty entries
indicate negligible power. Run node verify.cjs to test the numerical model.

Open experiment 07 and choose Reset to 16³ control for the original example.
This replaces the acquisition and current mask. The artificial volume uses
six central slices, a two-cycle radial cutoff, sigma 0.08 and seed 42.
The soft comparison smooths the mask in 3D with sigma 1 voxel.
This example illustrates a mechanism. It cannot measure specimen resolution.

The separate real-data example in essay.html uses EMD-41230 from Aiyer et al.
https://www.ebi.ac.uk/emdb/EMD-41230
Follow the commands in the essay with JANAS 2.1.7.1. The source volumes are
not bundled. The Bioimago script apply_mask.py requires numpy and mrcfile.
It preserves fractional weights. It checks grid metadata and expects aligned
volumes. It cannot verify registration from the data. Use a fresh directory.
To regenerate the illustrations with Matplotlib, run maps.py in that working
directory after producing the masks and three comparison_setN.csv files.
Run the optional margin check first to regenerate emd41230-radii.csv as well.
The plots and derived CSV files in this archive can also be inspected directly.

AI assisted with drafting, coding and testing. Bioimago's original text and
numerical examples are licensed under CC BY 4.0.
https://creativecommons.org/licenses/by/4.0/
Original code is covered by LICENSE-MIT.txt. The pixel silhouette is based on
the supplied Space Invaders reference. These licences do not cover third-party
designs, software, trademarks or publications.
