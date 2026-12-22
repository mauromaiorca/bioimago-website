"""Original, fictional teaching briefs. They are not descriptions of published studies."""
categories=[
    ['Image classification', 'One decision or score for the whole image.'],
    ['Object detection', 'A location and a confidence score for each target.'],
    ['Semantic segmentation', 'A class for each pixel or voxel, with shared labels across objects.'],
    ['Instance segmentation', 'A separate outline and identity for each object.']
]
cases=[]
def brief(key,modality,title,question,category,why,outputs,metrics,game,closer):
    def options(rows):
        return [[a,b] for a,b in rows]
    cases.append(dict(id=key,modality=modality,title=title,question=question,
        category=category,why=why,outputs=options(outputs),metrics=options(metrics),game=game,closer=closer))

brief('spots','Fluorescence microscopy','Find every fluorescent focus',
      'A field contains one large focus and several tiny ones. Each focus must be located once. Its exact contour is irrelevant. Misses and duplicate calls both cost time.',
      1,'The unit of interest is an individual focus. Position matters and an outline is optional.',
      [('Return scored centres after suppressing duplicate peaks.','Local maxima provide candidate centres. Set the minimum separation using development fields.'),
       ('Threshold the field and retain only total positive area.','A large focus can dominate the total even if smaller foci disappear.'),
       ('Predict whether the field has any signal.','That answers presence at field level. It gives no locations.')],
      [('One-to-one matching and object F1 at a fixed radius','Each extra call and each missed reference contributes to the result. Inspect the two rates separately too.'),
       ('Pixel Dice of the union mask','A single large focus can supply nearly all the overlap.'),
       ('Absolute count difference alone','Two detections at one focus can compensate for a miss elsewhere.')],
      'detect','Choose the matching radius in physical units from the localisation requirement, then freeze it before evaluation. The grid example uses one pixel.')

brief('nuclei','Confocal microscopy','Measure each touching nucleus',
      'You need a separate area for every nucleus in a crowded field. A merge loses a measurement. A misplaced contour changes its value. Compare delineation and recognition jointly.',
      3,'An ID and an outline are needed for every nucleus, including touching neighbours.',
      [('Separate objects using labelled seeds and watershed. Keep each label.','Distinct markers can split touching foreground. Inspect both missing seeds and oversegmentation on development data.'),
       ('Keep a single binary foreground mask.','Foreground alone cannot identify two touching objects.'),
       ('Export only the coordinates of the peaks.','Centres locate nuclei but cannot supply individual areas.')],
      [('Panoptic quality plus paired area errors for matched instances','PQ penalises missed and extra instances and measures matched overlap. Check the actual area errors separately.'),
       ('Accuracy across all foreground and background pixels','A correct background can outweigh a small number of merged nuclei.'),
       ('Detection recall at the nuclear centres','Centre hits do not show whether areas were recovered.')],
      'pq','Report the matching threshold and inspect split and merge counts. Use the original label IDs when available.')

brief('small','High-resolution MRI','Outline a small structure',
      'Repeated contours differ locally. The study specified an allowable displacement of 0.6 mm before testing. The endpoint is the fraction of the surface within that tolerance.',
      2,'One foreground class defines the structure. Its boundary in physical space is the target.',
      [('Produce a voxel mask and map its surface into physical coordinates.','Keep the voxel spacing and orientation. Compute distances on the calibrated surface.'),
       ('Predict only the structure centre.','A centre cannot describe the surface.'),
       ('Resize to unit voxels and discard the original spacing.','A voxel displacement along one axis may represent a different physical distance along another.')],
      [('Surface agreement at 0.6 mm, with overlap as context','Tolerance-based agreement answers the stated fraction. A second overlap score helps explain gross errors.'),
       ('Voxel Dice alone','On a small structure the same displacement changes a larger fraction of the volume.'),
       ('Maximum Hausdorff distance alone','The worst discrepancy says little about what proportion meets a tolerance.')],
      'nsd','The tolerance is fictional. Set study-specific tolerances independently. The linked 2D example uses one-pixel sampling for teaching.')

brief('lung','Thoracic CT','Locate nodules with a limited review budget',
      'Compare scored 3D candidates. The study allows an average of one false candidate per scan and aims to recover as many annotated nodules as possible.',
      1,'Each target requires one localisation. A scan can contain multiple targets or none.',
      [('Produce ranked 3D centres and suppress duplicate candidates.','Specify an admissible matching rule in millimetres and evaluate at scan level.'),
       ('Predict one probability per scan.','A scan-level call can be correct even after missing most of its nodules.'),
       ('Return the highest-scoring candidate in each scan.','The second target in a scan can never be recovered with that rule.')],
      [('Lesion sensitivity at the false-positive budget on a FROC curve','Match candidates one to one and plot lesion recall against mean false calls per scan over thresholds.'),
       ('Specificity of background voxels','The number of true negative voxels is unrelated to the number of spurious candidates a reader must inspect.'),
       ('Mean overlap among correctly detected nodules','Ignoring missed nodules biases the assessment towards easy cases.')],
      'froc','Use independent scans for assessment and retain negative scans when estimating the false-call burden. The linked activity uses four synthetic scans with a fixed matching rule.')

brief('stain','Whole-slide imaging','Estimate the stained fraction',
      'The analysis needs the total fraction of tissue stained on each slide. Overestimation and underestimation have different consequences. Cells need no individual identities.',
      2,'The class map supports a measurement of total stained area within a pre-defined tissue region.',
      [('Fix the tissue mask and derive a binary stain mask inside it.','Use the same valid tissue denominator in reference and prediction. Fix the staining cut-off on separate data.'),
       ('Count the local intensity peaks.','Large patches of stain and small spots may each produce one peak.'),
       ('Classify each slide as positive or negative.','A binary slide status cannot recover the stained fraction.')],
      [('Signed error of the stained fraction per slide, plus spatial overlap','Percentage-point error captures direction. An overlap check will expose cancellations.'),
       ('Absolute difference in cell counts','Object counts have no necessary relation to total area.'),
       ('Mean absolute error of the stained fraction','Taking the absolute value discards the direction of bias needed in this study.')],
      'area','Subtract fractions using the same tissue denominator. The linked relative-area example instead normalises by reference foreground area and shows the same cancellation risk.')

brief('dermoscopy','Dermoscopy','Rank images for a limited review queue',
      'A research collection has one reference label per image and few positives. Compare how early the positive images occur across the entire ranked queue.',
      0,'Only an image label is required. The unit is a single image, regardless of how its score was produced.',
      [('Output a continuous positive-class score per image.','An image-level score preserves the ordering when the review budget changes.'),
       ('Keep just a yes or no label at one cut-off.','A hard decision loses the ranking needed to change the queue length.'),
       ('Predict an unlabelled region in each image.','An outline does not supply the required image-level score.')],
      [('Average precision with the precision–recall curve','AP weights precision by recall gained as the queue grows. Also report precision at the actual review capacity.'),
       ('Accuracy at a single cut-off','It cannot describe performance along a ranked list.'),
       ('ROC AUC as a measure of yield in the top ranked images','It weights comparisons over all positive–negative pairs. The early precision of a rare-positive queue can still be low.')],
      'ap','Use the same evaluation population across models and report prevalence. These examples illustrate validation design and do not provide clinical guidance.')

brief('quality','Electron microscopy','Estimate the probability of a failed acquisition',
      'Each micrograph has a binary quality label. A scheduling model uses the predicted probability of a failed acquisition. The specified penalty is squared probability error.',
      0,'This is a probabilistic forecast for a whole micrograph.',
      [('Retain a probability between zero and one for each frame.','If calibration is needed, estimate it on a separate development split.'),
       ('Store only the rank order.','The same ranking can correspond to very different probabilities.'),
       ('Round probabilities to the most likely class.','Rounding turns a forecast near 0.5 into a confident decision. The original probability error is lost.')],
      [('Brier score with a reliability diagram','The Brier score uses squared probability errors. A calibration plot reveals systematic overconfidence.'),
       ('ROC AUC alone','All strictly increasing transformations preserve the ordering even when probabilities become unreliable.'),
       ('Log loss with a reliability diagram','Log loss also rewards honest probabilities. It penalises confident errors differently from the specified quadratic loss.')],
      'brier','Stratify by instrument or acquisition session. A small calibration group can yield highly uncertain estimates.')

brief('oct','Optical coherence tomography','Audit extreme contour deviations',
      'A layer is segmented across a scan. The quality review asks for the larger of the two directional 95th percentiles of nearest-boundary distance in micrometres.',
      2,'The layer is a semantic region. Compare the specified boundary of that region in a common coordinate system.',
      [('Extract the specified interface from the class map using calibrated sampling.','Match the same anatomical interface on both contours and use the physical scale of each axis.'),
       ('Report only layer area.','Equal areas may have different local boundary excursions.'),
       ('Measure distances to any boundary of the layer.','The opposite boundary could supply the nearest point. Identify the required interface before measuring.')],
      [('HD95 with the directional percentile convention stated','Compute the two quantiles and keep their maximum. Document sample weights and the quantile rule.'),
       ('Average symmetric surface distance','The mean does not isolate a near-worst distance.'),
       ('Untrimmed Hausdorff distance','This changes the endpoint to the single worst discrepancy.')],
      'hd95','Do not generalise this particular convention across software. Check the effect of resolution and inspect the extreme residuals.')

brief('cells','Phase-contrast microscopy','Measure the footprint of a cell sheet',
      'What fraction of the area marked by either annotator is shared? Two outlines of the same sheet have irregular edges. Only agreement on their union matters.',
      2,'The required output is one binary footprint per image. Cell identities inside the sheet do not enter this calculation.',
      [('Delineate the occupied tissue region on a common grid.','Fix masks for unobservable pixels and document registration before comparing the outlines.'),
       ('Produce a separate point for each cell.','Points cannot specify the occupied region.'),
       ('Reduce each field to its mean intensity.','The spatial intersection and union cannot be recovered from a mean.')],
      [('Intersection over union per field','The overlap is divided by the area labelled positive by at least one mask.'),
       ('Sensitivity alone','This divides by reference area and ignores added pixels.'),
       ('Sørensen–Dice coefficient per field','This uses the sum of both foreground areas. You can convert Dice to IoU per field, but the reported number is different.')],
      'iou','For an empty union the fraction is undefined. Define the handling of empty fields before combining observations.')

brief('tracking','Time-lapse microscopy','Count acceptable outlines per frame',
      'An assay needs the fraction of annotated cells recovered with an individual mask at IoU above 0.7. Each prediction may serve only one cell. Extra detections must also be reported.',
      3,'Matching is performed on individual masks within each frame. No tracking identities across time are requested.',
      [('Create a distinct label for each visible cell in each frame.','Preserve identities through the within-frame comparison, including for adjacent cells.'),
       ('Keep one foreground map of the colony.','A union mask can merge cells and hide a missed instance.'),
       ('Keep one centre per visible cell.','The reference criterion requires individual outlines.')],
      [('Instance recall at IoU > 0.7, alongside unmatched predictions','Use one-to-one matches. Divide matched reference cells by all reference cells and count the remaining calls.'),
       ('Mean IoU of the matched pairs only','A method can maximise this value by predicting only the easiest few cells.'),
       ('Panoptic quality using a 0.5 IoU threshold','The protocol requires recall at 0.7. PQ at 0.5 admits weaker matches and weights them by overlap.')],
      'detect','The linked activity uses centre matching to illustrate the counting logic. This case instead requires IoU matching. Group correlated frames by independent acquisition for reporting.')

pitfalls=[
 dict(id='category',name='Wrong task · Objects or pixels?',
      description='A field contains a large cluster and three small foci. Prediction A recovers the cluster exactly. B shrinks it but preserves all four centres. Match centres one to one within a pixel.',
      aims=['Locate each focus once','Recover the foreground footprint'],
      prompts=['Which prediction wins on matched object F1?','Which prediction wins on pixel overlap measured by Dice?'],
      options=['Prediction A','Prediction B','They tie'],
      clues=['The small foci count just as much as the cluster.','A large region contributes more pixels to the intersection.']),
 dict(id='size',name='Metric selection · Small structures',
      description='Two squares on identical grids shift to the right by the same number of pixels. The masks start from perfect agreement. The surface tolerance is one pixel.',
      aims=['Compare the loss of overlap','Compare the largest displacement'],
      prompts=['Which square suffers the larger drop in Dice?','Which square has the larger Hausdorff distance?'],
      options=['The smaller square','The larger square','They tie'],
      range=['Translation in pixels',1,3,1],
      clues=['Think of the fraction of columns lost.','Both shapes translate without changing shape. Compare the furthest edge.']),
 dict(id='prevalence',name='Metric selection · Which denominator?',
      description='A microscope flags fields for manual review. Out of 10,000 fields, some contain a rare pattern. The same detector flags 90% of fields with the pattern and clears 95% of fields without it. Vary prevalence while keeping both conditional rates fixed.',
      aims=['Recover rare patterns','Reject empty fields','Plan manual review','Release unflagged fields','Count all correct decisions'],
      prompts=['What fraction of fields containing the pattern reach the reviewer?',
               'What fraction of fields without the pattern bypass review?',
               'Among the flagged fields, what fraction will contain the pattern?',
               'Among the fields released without review, what fraction truly lack the pattern?',
               'If a missed pattern and an unnecessary review cost the same, which fraction counts every correct decision equally?'],
      options=['Accuracy','Sensitivity / Recall','Specificity','Precision / PPV','Negative predictive value'],
      range=['Prevalence (%)',1,40,1],
      clues=['Start with every reference positive.','Start with every reference negative.','The reviewer sees positive predictions only.','Only negative predictions are released.','Each of the 10,000 fields contributes one decision.']),
 dict(id='aggregation',name='Metric application · Weighting patients',
      description='Patients contribute different numbers of microscope fields. Each row gives the mean field sensitivity within a patient. Every field has reference positives. Change how many fields P1 supplies while keeping its mean fixed.',
      aims=['A patient sampled uniformly','A field sampled uniformly'],
      prompts=['Which estimator gives each patient the same influence?','Which estimator gives each observed field the same influence?'],
      options=['Weight each row by its field count','Average the three rows equally','Use the highest row for each model'],
      range=['Fields from P1',2,20,12],
      clues=['The patient is the sampling unit, even if a patient provides many fields.','Count how many individual fields each row represents.']),
 dict(id='threshold',name='Metric application · Choosing a threshold',
      description='A simple segmentation labels pixels at or above the chosen intensity as foreground. Tune the threshold on this development image, then change the error budget. The reference stays fixed.',
      aims=['Prioritise coverage','Prioritise reliable positive calls'],
      prompts=['Recover at least seven of eight positives with no more than four false positives.','Reach precision ≥ 0.80 while recovering at least four of eight positives.'],
      range=['Intensity threshold',0,100,55],
      clues=['The seventh-brightest positive has intensity 45. Inspect its neighbours in intensity, including false calls.','Precision is the fraction of your calls that are correct. A threshold above 68 leaves too few hits.'])
]
