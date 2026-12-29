BioImago Methods Lab · BML-002 · What decides what you see in an image?
Version 1.8.3 · 29 December 2026 · Mauro Maiorca (curator)
https://bioimago.eu/methods-lab/bml-002/

Extract the full folder. Open index.html in a modern browser with JavaScript.
The seven experiments, article and figures work offline. Literature, other
lessons, the source half-maps and JANAS installation require internet access.
Use arrow keys and Space to paint a cell. Pointer dragging paints a stroke.
With browser storage enabled, acquisition settings, noise seed and processing
choices persist across visits. Acquisition and processing have separate resets.
Mask edits last for the current page. Export before reloading or closing.

Choose a reference in step 01. Branching vessel, Rubin’s vase, Animal sketch,
Hybrid portrait and Hybrid animals each have an independent spatial mask
for this page session. The last selected image is saved with the acquisition.
For the drawings, open Reveal both readings and try both masks in step 03.
The JSON field regionLabel records your chosen reading while the example
mask is intact. Changing the hand-drawn region clears that label.

Reference sources and sampling
------------------------------
Branching vessel · one 256 × 256 unsigned 16-bit reference
The 16 × 16 vessel occupies 68 pixels in one four-connected region. The six-slice
reference contains 408 foreground voxels. For seed 42 and noise SD 0.08, the
shell-6 FSCs are -0.015 (unmasked), 0.934 (exact) and 0.171 (sigma 1 voxel).
The intensity unit is 32,768 counts. Within each occupied 16 × 16 block,
the sum is exactly 256 × 32,768 counts, even where individual samples
form stripes and dots. Empty blocks contain zeros. With all effects off,
the 16 × 16 detector therefore returns the binary silhouette without
changing sources. Higher sampling resolves internal structure. The
reference white level is 1.5 intensity units. The simulator retains
floating-point values after image formation. Bit depth specifies the
intensity codes, while grid size specifies the number of spatial samples.

Rubin’s vase · rubin-vase-field.svg · BioImago, 2026 · CC BY 4.0
https://carlsbergfondet.dk/en/anniversary-stories/the-psychologist-behind-the-vase/
A reflected geometric curve defines the black vase and the white profiles.
Sample the entire 1024 × 1024 field. The recorded white area fraction in
the ideal image is W(white). The vase has weight 1 − W(white). These two
regions exhaust the field, including the corners. The weights come from
the reference and stay independent of subsequent blur and noise.

Animal sketch · duck-rabbit.png · anonymous, Fliegende Blätter, 23 October 1892
https://commons.wikimedia.org/wiki/File:Kaninchen_und_Ente.png
Public domain. The full scan is included. The sampled field starts at
(x, y) = (0, 250) and spans 1120 × 840 source pixels, excluding the printed
captions. The bill and ears use one teaching rectangle on the fine grid
with 8 ≤ x < 120 and 36 ≤ y < 116. The rectangle locates the shared
feature. The exact anatomical boundary is left open.

The animal sketch alone uses a 256 × 192 region centred in a 256 × 256
white field. The simulated pixel scale has no physical meaning for any
of these teaching images.

Hybrid portrait · numerical demonstration by BioImago, 2026
Method after A. Oliva, A. Torralba and P. G. Schyns, Hybrid images,
ACM Transactions on Graphics 25 (3), 527–532, 2006.
https://doi.org/10.1145/1141911.1141919

Fine detail · einstein-1921.png
Albert Einstein, Harris & Ewing Studio, 1921. National Portrait Gallery,
Smithsonian Institution, gift of Aileen Conkey.
https://www.si.edu/object/albert-einstein%3Anpg_S_NPG.84.288
https://commons.wikimedia.org/wiki/File:Albert_Einstein_1921.jpg
CC0 1.0 · https://creativecommons.org/publicdomain/zero/1.0/

Broad shapes · monroe-1954.png
Marilyn Monroe, Korea, 1954. USMC Archives, Robert H. McKinley Collection
(COLL/4802), Marine Corps Archives and Special Collections.
https://www.flickr.com/photos/usmcarchives/6780274176/
https://commons.wikimedia.org/wiki/File:Marilyn_Monroe,_Korea,_1954.jpg
CC BY 2.0 · https://creativecommons.org/licenses/by/2.0/
Retain this credit, the licence link and an indication of changes on reuse.

Hybrid animals · tabby cat and Labrador puppy
Both sources are AI-generated illustrations for this exercise. The original
1254 × 1254 images and the generation prompts are included in stimuli/.
The cat guided the pose and framing of the puppy. We use cat.png and
dog-small.png to produce cat-tabby.png and dog-labrador.png. The pupils
are 80 pixels apart on both grids. To match head size, we aligned the
puppy's crown and chin with the cat's and widened the field of view
gradually outside the pupils. This brings the ears closer to the cheeks
of the cat without moving the eyes, nose or mouth.

Registration and filtering of both hybrids
Inspired by Evan Wallace, Hybrid Images, Brown University, 2011.
https://cs.brown.edu/courses/cs143/2011/results/proj1/edwallac/
Each pair shares a 256 × 256 greyscale grid. In Reveal, move the divider
to compare the registered inputs. It has no effect on the acquisition.

For Einstein and Monroe, we marked 35 corresponding points around the
eyes, nose, mouth, hairline and face outline. Both portraits move towards
the midpoint of each pair. A smoothed thin-plate spline maps the common
grid back to each original JPEG. Eight additional points control the
frame. See portrait-registration.cjs for coordinates and weights.
We interpolate the source coordinates inside each cell and average
8 × 8 intensity samples from the original photo. The viewer starts at
56% of the width, near the centre of the mouth. The moustache, smile
and shadows make several landmarks approximate. These transformed
portraits illustrate spatial scale and are unsuitable for morphometry.

After local contrast adjustment, radial cosine weights rise from 0 to 1
over 14–20 cycles per field for Einstein and the cat. The low pass falls
from 1 to 0 over 10–14 for Monroe and 8–14 for the puppy. We standardise
each band to zero mean and unit standard deviation. The two sums are
0.5 + 0.152 × low + 0.147 × high for the human portraits and
0.5 + 0.160 × low + 0.154 × high for the animals. Each is clipped to
[0,1] and quantised to 8 bits once, before the acquisition simulation.

Compare 64 px at zero blur and Gaussian sigma 2 Å, then 32 px at zero
blur. Only the change of sampling changes the Nyquist limit. In step 06
the two masks partition the current Fourier grid at 14 cycles per field.
Sampling, quantisation, noise and processing can mix contributions.
In step 03 a single central ellipse covers parts of both sources.

The data in reference-fields.js are included for offline use. To repeat
the numerical sampling, run node sample-references.cjs --check with
sharp 0.34.5 installed for decoding. The lab itself needs no packages.
To repeat the initial registration too, place the two original files
Albert_Einstein_1921.jpg and Marilyn_Monroe,_Korea,_1954.jpg from the
Commons links in a folder and pass --originals /path/to/folder --check.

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
the filter and uses white − I (white = 1.5 for the vessel, 1 otherwise) or −I for signed EM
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
not bundled. The BioImago script apply_mask.py requires numpy and mrcfile.
It preserves fractional weights. It checks grid metadata and expects aligned
volumes. It cannot verify registration from the data. Use a fresh directory.
To regenerate the illustrations with Matplotlib, run maps.py in that working
directory after producing the masks and three comparison_setN.csv files.
Run the optional margin check first to regenerate emd41230-radii.csv as well.
The plots and derived CSV files in this archive can also be inspected directly.

AI assisted with drafting, coding and testing. BioImago's original text and
numerical examples are licensed under CC BY 4.0.
https://creativecommons.org/licenses/by/4.0/
Original code is covered by LICENSE-MIT.txt. The original branching vessel is a
BioImago synthetic mask (CC BY 4.0). These licences do not cover third-party
designs, photographs, software, trademarks or publications.

The online lesson can receive two-dimensional landmarks from BML-003.
Only this explicit transfer loads the optional registration code. The URL
keeps the coordinates. The JSON export includes them under registration.
Restore original alignment clears the custom reference and keeps the
acquisition. Reset acquisition also clears the transferred registration.
The offline version includes the original references and links to BML-003.
