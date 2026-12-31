BioImago Methods Lab · BML-003 · Image registration
Version 1.2.0 · 31 December 2026 · Mauro Maiorca (curator)
https://bioimago.eu/methods-lab/bml-003/

Extract the complete folder and open index.html in a modern browser.
The four experiments and review.html work locally without a server.
Links to BML-002, external readings and other lessons require internet.

01  Align the landmarks
Drag gold handles, use the x and y sliders, or focus a handle and press
the arrow keys. Shift increases the step to five reference pixels.
Home restores one point. Reset points restores the active pair.
The two pairs have independent drafts. Download before leaving the page.
The PNG contains the edited hybrid at full resolution without preview blur.
The JSON records reference coordinates, moved positions, triangles, credit,
the preview setting and both numerical controls. The optional hand-off
to BML-002 places only the pair name and 16 coordinates in a browser URL.

Eight editable points on an already registered input are distinct from
the original 35 photographic landmarks. Coordinates start at the upper
left pixel centre and increase to the right and down. Eight border anchors
stay fixed. Every triangle maps backwards into the baseline moving image.
Bilinear interpolation samples the original grid on every edit. Motion
is limited to 36 pixels, with a frame margin and a minimum triangle area
of 20% of baseline. RMS shift measures change from the starting positions.
It is not an estimate of anatomical accuracy.

registration-inputs.js carries the four 256 by 256 registered greyscale
images from BML-002 as 8-bit values in hexadecimal order. The original
registration parameters are in the BML-002 v1.8.1 archive.
hybrid.js implements the same local contrast and Fourier split for all
landmark positions. The educational preview applies a separate Gaussian
in reference pixels. Its sigma is independent of the instrument model.

02  Fit a region
The weight on group B is w. The complementary weight acts on group A.
Fitting a leftward translation to displacements of 2 and 10 pixels gives
d = 2 + 8w. The weighted fit RMS is 8 sqrt(w(1-w)). The two target
displacements are 3 and 9 pixels and do not enter the fit.

03  Validate the result
The controls stay fixed. A hidden change b modifies the two target
displacements to 3+b and 9-b. The local linear model predicts 3 and 9.
Compare its RMS on both targets with the translation from step 02.

04  Compare MRI landmarks
Open index.html#mri. The template is compared with itself. Try readers
1 & 2 and then 3 & 4. Only the marks change. The 3D gap falls from 6.87
to 1.58 mm, so an example rule that flags gaps over 2 mm changes its
decision. Copy a mark to check the zero baseline. Use the bars to try
other pairs. The fixed views show projections. Select “Slice at each
mark” to inspect the original sections. Choose another landmark,
template or group average below the images. The training calculation
uses all reader pairs or all group splits, excluding the copied mark.
It holds the image patch fixed and varies only the training labels.
See mri/SOURCES.txt for instructions, source versions, notices and licences.
mri/landmarks.csv and mri/distances.csv carry the numerical data.
The 6Asym MRI sections are restricted to non-commercial use under
mri/LICENCE-FSL.txt. Keep both MNI notices and licence files with the kit.

Optional code checks
Run node verify.cjs to verify the two transformations and numerical models.
Run node figures.cjs with sharp 0.34.5 installed to redraw the review charts.
The web application itself needs no extra packages or network access.

Image credits and terms
Albert Einstein, Harris & Ewing Studio, 1921. National Portrait Gallery,
Smithsonian Institution, gift of Aileen Conkey.
https://www.si.edu/object/albert-einstein%3Anpg_S_NPG.84.288
CC0 1.0 · https://creativecommons.org/publicdomain/zero/1.0/

Marilyn Monroe, Korea, 1954. USMC Archives, Robert H. McKinley Collection
(COLL/4802), Marine Corps Archives and Special Collections.
https://www.flickr.com/photos/usmcarchives/6780274176/
CC BY 2.0 · https://creativecommons.org/licenses/by/2.0/
The images were cropped, aligned, converted to greyscale and filtered.
Keep the source attribution, licence link and modification notice on reuse.

The cat and Labrador are synthetic portraits made using OpenAI image
generation for BioImago. The original prompts are included in BML-002.
@AI@
BioImago text, original illustrations and numerical examples use CC BY 4.0
https://creativecommons.org/licenses/by/4.0/
Original code uses the MIT licence in LICENSE-MIT.txt.
Third-party images, annotations and cited papers retain their own terms.
