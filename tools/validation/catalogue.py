"""Teaching copy, initial conditions and explicit success criteria for each game."""
games = []
def game(key,name,formula,meaning,use,pitfall,start,budget,limits,challenge,hint):
    row = dict(id=key,name=name,group=group,formula=formula,meaning=meaning,use=use,
               pitfall=pitfall,budget=budget,limits=limits,challenge=challenge,hint=hint)
    if isinstance(start,str):
        row.update(seed=start)
    else:
        row.update(tp=start[0],fp=start[1])
    games.append(row)

group='Decisions'
game('accuracy','Accuracy','(TP + TN) / N',
     'The fraction of all decisions that agree with the reference. N is the total number of units.',
     'A first summary of pass or fail decisions on a representative collection of image fields when the two errors carry similar costs.',
     'A classifier can achieve 99% by rejecting every pixel in a field with one positive in 100. It misses the entire target.',
     'rare',1,{'accuracy':[1,1]},
     'Recover the only positive pixel. Move from 99% to perfect accuracy in one edit.',
     'Find the cross. Accuracy changes by one percentage point while sensitivity goes from zero to one.')
game('sensitivity','Sensitivity / Recall','TP / (TP + FN)',
     'Of the true foreground pixels, how many were recovered? Also called the true positive rate or TPR.',
     'Check coverage of dim signal. When the unit is an object, first establish a matching rule and count matched objects instead of pixels.',
     'Filling the entire image gives perfect sensitivity whenever foreground exists. Pair it with a constraint on false positives.',
     (12,3),5,{'sensitivity':[.94,1],'fp':[0,3]},
     'Reach at least 94% sensitivity without exceeding three false positives.',
     'Restore five missed pixels. Removing an extra pixel does not change the denominator of recall.')
game('specificity','Specificity / TNR','TN / (TN + FP)',
     'The fraction of reference negatives correctly called negative. This is the true negative rate.',
     'Quantify how often a fixed negative class, such as a set of empty image fields, is correctly rejected.',
     'More background can inflate this score. In free object detection there is often no well-defined set of negative objects.',
     (13,7),5,{'specificity':[.975,1],'tp':[13,18]},
     'Keep at least 13 true positives and reach 97.5% specificity.',
     'There are 82 background pixels. Leave at most two of them marked positive.')
game('precision','Precision / PPV','TP / (TP + FP)',
     'Of the predicted positives, what fraction is correct? Also called positive predictive value.',
     'Estimate the fraction of useful candidates in a list sent for manual inspection at the deployment prevalence.',
     'Calling just one obvious positive can yield perfect precision and poor recall. Precision also changes with prevalence.',
     (12,6),5,{'precision':[.92,1],'tp':[12,18]},
     'Raise precision to at least 92% while keeping 12 or more hits.',
     'Keep all 12 hits and reduce six false calls to one. The denominator is the number of predictions labelled positive.')
game('npv','Negative predictive value','TN / (TN + FN)',
     'The fraction of negative predictions that are correct.',
     'Audit how many fields in an automatically discarded pool really lack the target.',
     'Rare positives can yield a high NPV despite many missed targets. An all-positive prediction has no negative pool to assess.',
     (11,4),5,{'npv':[.975,1],'fp':[0,4]},
     'Make at least 97.5% of negative predictions correct. Keep at most four extras.',
     'Restore five missed pixels. The two remaining misses are now two of 80 predicted negatives.')
game('balanced','Balanced accuracy','(Sensitivity + Specificity) / 2',
     'The mean of the two class recalls in a binary problem. Each class receives half the weight.',
     'Give a rare foreground class and a large background class equal importance when comparing two fixed operating points.',
     'It hides the trade-off between the two recalls. A class absent from the reference leaves one recall undefined here.',
     (12,4),4,{'balanced':[.92,1]},
     'Reach 92% balanced accuracy in four edits. Decide which class benefits most from each edit.',
     'An extra foreground hit changes recall by 1/18. An extra correct background decision changes specificity by only 1/82.')
game('youden','Youden’s J','Sensitivity + Specificity − 1',
     'The vertical separation from the chance diagonal at one ROC operating point. In this binary setting J = 2 × balanced accuracy − 1.',
     'Compare cut-offs on a validation set when class recall rates have equal importance.',
     'The largest J need not minimise real error costs. Selecting a cut-off on the test set biases its reported performance.',
     (13,4),3,{'youden':[.83,1]},
     'Reach J ≥ 0.83 in three edits. Both terms are rates, even though their denominators differ.',
     'Restore three missed foreground pixels. Check that the equivalent balanced accuracy exceeds 0.915.')

group='Error rates'
game('fpr','False positive rate','FP / (FP + TN)',
     'The share of actual negatives incorrectly called positive. FPR = 1 − specificity.',
     'Monitor false alarms per negative image when the negative sampling frame is explicitly defined.',
     'A small FPR can still mean many false alarms with abundant background. FP per image is a different quantity.',
     (16,6),4,{'fpr':[0,.025],'tp':[16,18]},
     'Bring FPR down to 2.5% or less without losing a hit.',
     'Erase four of the six extras. Two false positives among 82 negatives give an FPR of about 2.44%.')
game('fnr','False negative rate','FN / (FN + TP)',
     'The fraction of actual positives that were missed. FNR = 1 − sensitivity.',
     'Express missed signal as a proportion of all annotated foreground, or missed objects after explicit matching.',
     'A small pixel miss rate can hide the complete loss of several small objects.',
     (13,2),4,{'fnr':[0,.06],'fp':[0,2]},
     'Miss at most 6% of the foreground while keeping no more than two false positives.',
     'One missed pixel out of 18 is about 5.56%. Recover four of the five misses.')
game('fdr','False discovery rate','FP / (TP + FP)',
     'The observed fraction of positive calls that are false in this sample. Here it equals 1 − precision.',
     'Estimate wasted effort in a queue of predicted positives awaiting review.',
     'FPR uses reference negatives. This observed proportion uses positive calls and is undefined here with no calls. In multiple testing, FDR refers to an expectation over repetitions.',
     (14,6),4,{'fdr':[0,.125],'tp':[14,18]},
     'Keep at least 14 hits and limit mistaken calls to one in eight positive predictions.',
     'Leave two extra pixels with the 14 hits. Two out of 16 positive calls are false.')

group='Agreement and overlap'
game('dice','Dice / F1','2 TP / (2 TP + FP + FN)',
     'The Dice similarity coefficient, or Sørensen–Dice index, equals F1 for the same binary foreground units. It is the harmonic mean of precision and recall when both are defined and their sum is positive.',
     'Measure overlap of a labelled region in microscopy or a 3D scan. Dice ignores shared background and is widely used for semantic segmentation.',
     'Location, splits and merges are invisible to the formula. Identical pixel counts give identical scores. Dice is undefined here if both masks are empty.',
     (14,4),4,{'dice':[.888,1],'fp':[2,2]},
     'Reach a Dice score of at least 0.888 with exactly two extra pixels remaining.',
     'Remove two extras and restore two misses. Now move an extra pixel without changing the score. Try the six-mask experiment below.')
game('iou','IoU / Jaccard index','TP / (TP + FP + FN)',
     'Intersection over union measures the fraction shared by the two foreground sets. For a single pair, Dice = 2 IoU / (1 + IoU).',
     'Compare spatial extent or decide whether a predicted region and a reference object meet a specified matching criterion.',
     'IoU and Dice rank individual mask pairs identically. Averaging the nonlinear transformations across cases can change a ranking. Neither score resolves object identity.',
     (13,4),5,{'iou':[.8,1],'fp':[2,2]},
     'Cover at least 80% of the union with shared foreground. Leave exactly two extras.',
     'Use three edits on misses and two on extras. The intersection contains 16 pixels and the union 20.')
game('f2','Fβ score · F2','5 TP / (5 TP + 4 FN + FP)',
     'With β = 2, the Fβ formula (1 + β²) TP / ((1 + β²) TP + β² FN + FP) puts extra emphasis on recall.',
     'Compare candidate masks when missing signal matters more than including extra pixels.',
     'The coefficient β² is a weighting in a ratio. It need not represent a real-world cost ratio. Define the trade-off before testing.',
     (13,3),4,{'f2':[.92,1]},
     'Reach F2 ≥ 0.92 with four edits. Which error should you fix first?',
     'Turn four misses into hits. With 17 hits, one miss and three extras, F2 = 85/92.')
game('mcc','Matthews correlation coefficient','(TP·TN − FP·FN) / √[(TP+FP)(TP+FN)(TN+FP)(TN+FN)]',
     'MCC is the correlation of two binary label vectors. Perfect agreement gives +1 and perfect reversal gives −1 when both labels vary.',
     'Summarise association across both classes for a fixed decision rule. Check class-specific rates alongside it.',
     'If either vector is constant the denominator vanishes. Some libraries substitute zero. Correlation gives no information about where errors occur.',
     (13,5),6,{'mcc':[.86,1],'tp':[16,18]},
     'Reach MCC ≥ 0.86 with at least 16 true positives.',
     'Repair three misses and three extras. Compare the result with an empty prediction, where correlation is undefined.')
game('kappa','Cohen’s κ','(pₒ − pₑ) / (1 − pₑ)',
     'Observed agreement pₒ is accuracy. Expected agreement pₑ = [(TP+FP)(TP+FN) + (TN+FN)(TN+FP)] / N² uses the two marginal label frequencies.',
     'Describe binary agreement between two annotators under a marginal-independence baseline.',
     'Prevalence and differing marginal rates can strongly affect κ. Agreement between annotators does not establish biological truth.',
     (12,3),5,{'kappa':[.85,1],'fp':[1,1]},
     'Reach κ ≥ 0.85 and leave one disagreement on a background pixel.',
     'Repair two extras and three misses. Observed agreement is 0.96, but the marginal baseline is already high.')

group='Likelihood ratios'
game('lrplus','Positive likelihood ratio','Sensitivity / (1 − Specificity)',
     'The probability of a positive result in the positive class divided by that in the negative class.',
     'Describe the evidence in a positive image-level decision under specified acquisition and population conditions. Pixel values here illustrate the arithmetic.',
     'With no false positives the empirical denominator is zero. This lab flags it instead of claiming infinite evidence. Neighbouring pixels are dependent observations.',
     (14,4),3,{'lrplus':[60,None],'tp':[14,18]},
     'Obtain a finite LR+ of at least 60 without reducing the 14 hits.',
     'Remove three extras. The ratio is (14/18) / (1/82). A low count makes this estimate fragile.')
game('lrminus','Negative likelihood ratio','(1 − Sensitivity) / Specificity',
     'The probability of a negative result in the positive class divided by that in the negative class.',
     'Compare the evidence in negative calls when both reference classes are well sampled. Values below one favour the negative class.',
     'A small sample with no observed misses gives zero even when future misses remain possible. Zero specificity makes this ratio undefined.',
     (12,3),5,{'lrminus':[0,.06],'fp':[0,3]},
     'Reduce LR− to at most 0.06 and keep at most three extras.',
     'Restore five misses and compare the remaining miss rate with the true negative rate.')

group='Shape and extent'
game('area','Relative area error','(Predicted area − Reference area) / Reference area',
     'The signed fractional difference in total foreground area. On a common uniform grid it equals (FP − FN)/(TP + FN). Multiply by 100 for a percentage.',
     'Estimate systematic over- or under-segmentation of a total tissue area. In 3D the corresponding calculation uses volumes.',
     'False additions and omissions can cancel even on disjoint masks. An empty reference makes relative error undefined.',
     (12,3),3,{'area':[0,0],'dice':[0,.85]},
     'Recover exactly the reference area while keeping Dice at or below 0.85.',
     'Add three pixels. A predicted area of 18 says nothing about whether those pixels occupy the right locations.')
game('hd','Hausdorff distance','max of all nearest-boundary distances',
     'Measure from each boundary sample to its nearest counterpart in the other mask, in both directions. Keep the worst distance.',
     'Inspect a maximum local discrepancy when even one remote error matters. Use calibrated coordinates for physical distances.',
     'A single isolated pixel can dominate the maximum. Here an empty contour makes every boundary score undefined.',
     (18,1),2,{'hd':[.01,1],'fp':[1,1]},
     'Move the remote extra pixel next to a square. Keep one extra pixel but reduce the maximum distance to one pixel or less.',
     'Remove the top-left outlier and add a pixel along a straight side. The pixel confusion counts are unchanged.')
game('hd95','95th-percentile Hausdorff distance','max(Q₉₅(A→B), Q₉₅(B→A))',
     'Take the nearest-rank 95th percentile of each directed list of distances, then the larger value. Some software pools the directions instead.',
     'Characterise a near-worst contour discrepancy when isolated extreme deviations have less importance.',
     'A short but critical error may fall in the omitted tail. On short contours even a single pixel may represent more than five percent of samples.',
     (18,2),1,{'hd95':[0,3],'hd':[3.1,None]},
     'Get HD95 down to 3 pixels or less while the maximum remains at least 3.1 pixels. Change one pixel.',
     'Remove one of the two remote extras. The worst distance is unchanged, but its rank within the tail changes.')
game('assd','Average symmetric surface distance','sum of both directed distance lists / total samples',
     'Average nearest-boundary distances in both directions, pooling the sampled edges. Longer contours contribute more samples here.',
     'Assess typical tracing displacement on comparable grids. Report the sampling and physical units.',
     'A small average can hide a large local defect. Some implementations average the two directional means with equal weight instead.',
     'shift',2,{'assd':[0,.46],'hd':[.99,1.01]},
     'Reduce the mean distance to 0.46 pixels or less while preserving a one-pixel maximum discrepancy.',
     'Restore the upper-left missing pixel in each square. A boundary can improve on average while its maximum error stays fixed.')
game('nsd','Normalised surface Dice','fraction of boundary samples within tolerance τ',
     'Count edge midpoints whose nearest counterpart lies at most τ away in either direction and divide by the total number of edge midpoints.',
     'Use a pre-specified tolerance that reflects the measurement or uncertainty in repeated annotations. This teaching grid uses τ = 1 pixel.',
     'A generous tolerance can conceal a merge or bias. One pixel has a different physical meaning at different resolutions.',
     (18,2),2,{'nsd':[1,1]},
     'Bring every boundary sample within one pixel of its counterpart. Two outlying islands are present.',
     'Remove both distant islands. Then try adding a neighbour to a square and observe what a one-pixel tolerance permits.')

group='Objects and instances'
game('detect','Object detection F1','2 matches / (number predicted + number in reference)',
     'Treat connected regions as detections. Match centres one to one, maximising the number of pairs within one pixel. Each unmatched prediction is a false alarm and each unmatched target a miss.',
     'Locate puncta or small structures when position matters more than exact outline. Report the matching distance and detection precision and recall.',
     'Pixel counts cannot replace matched object counts. A different distance, assignment rule or connectivity can change the result.',
     'bridge',1,{'detect':[1,1],'fp':[1,1]},
     'Obtain perfect detection F1 in one edit, leaving one extra foreground pixel.',
     'Break the bridge at either end. Both centres are then within the matching radius, even though the outlines differ.')
game('pq','Panoptic quality','Σ matched IoU / (TPobj + ½ FPobj + ½ FNobj)',
     'For this single class, match disjoint instances at IoU strictly greater than 0.5. Sum matched IoUs and penalise both missed and extra instances.',
     'Assess the separation and shape of individual nuclei. With true instance annotations, use their IDs even when instances touch.',
     'A tiny change near 0.5 can switch an entire match on or off. Here instances are inferred from connected pixels, which can merge neighbouring cells.',
     'shift',2,{'pq':[.58,1],'pairs':[2,2]},
     'Both shifted squares have IoU exactly 0.5. Obtain two valid matches and PQ of at least 0.58.',
     'Add one missed pixel to each square. Each intersection rises to seven and the union stays at twelve. Both pass the strict threshold.')
game('froc','FROC · sensitivity at a false-positive budget','Matched targets / 5, subject to FP / 4 scans ≤ 1',
     'A free-response ROC curve plots target sensitivity against the mean false-positive count per scan as the score threshold varies.',
     'Choose a development operating point for finding small objects when reviewing spurious candidates takes time.',
     'Include scans without targets in the denominator for false calls. A duplicate on a previously matched target is a false positive. Freeze the matching rule and threshold before independent testing.',
     'candidates',1,{'froc':[.8,1],'perScan':[0,1]},
     'Find at least four of the five targets while averaging at most one false positive per scan.',
     'Four false calls across the four scans are allowed. Find the score of the fourth distinct hit and the next false call.')
game('countError','Absolute count error','|number predicted − number in reference|',
     'The absolute difference between the two connected-region counts for this image. A mean over independent cases would give a count MAE.',
     'Check the number of cells per field when the total is the endpoint. Also inspect signed discrepancies for systematic bias.',
     'A merge and an extra detection can cancel. Matching individual objects reveals whether the same objects have been found.',
     'bridge',1,{'countError':[0,0],'detect':[0,0]},
     'Get the right count in one edit without matching either reference object.',
     'Add a single isolated foreground pixel far from the squares. One merged region and one outlier now give a count of two.')

group='Scores and probabilities'
game('auc','ROC AUC','(correctly ordered positive–negative pairs + ½ ties) / all pairs',
     'For a randomly selected positive and negative, how often does the positive score higher? Here AUC uses all 16 cross-class pairs.',
     'Compare rankings over possible decision thresholds. Both reference classes must be represented.',
     'Excellent ranking does not guarantee useful precision at a particular prevalence or reliable probabilities. Hard labels discard ranking information.',
     'scores',1,{'auc':[.875,1]},
     'Earn at least 14 of 16 pairwise wins, including half credit for ties, by changing a single image score.',
     'Raise the low-scoring positive G to 0.90. Its score then exceeds every negative score.')
game('ap','Average precision','Σ (recall gain × precision at that threshold)',
     'Sort scores from high to low, taking ties together. Weight precision at each distinct threshold by the increase in recall. This is non-interpolated AP for image labels.',
     'Summarise how early true positives appear in a ranked review queue. Here the reference contains four positives.',
     'AP depends on prevalence. Trapezoidal area under the precision–recall curve and object-detection AP under specified matching rules can give different numbers.',
     'scores',1,{'ap':[.91,1]},
     'Reach AP ≥ 0.91 with one change. Decide whether to promote a positive or demote a negative.',
     'Lower the early false call B to 0.22. The first three results are then correct and the fourth positive appears in position six.')
game('brier','Brier score','mean of (probability − binary outcome)²',
     'Average the squared error of a probability assigned to the positive class. The binary convention here uses a single probability per image.',
     'Evaluate the quality of probability forecasts on unseen cases. Lower scores are better.',
     'The score reflects calibration and discrimination together and depends on prevalence. A reliability plot and an appropriate baseline give additional context.',
     'scores',2,{'brier':[0,.1]},
     'Reduce the Brier score to at most 0.10 by revising two forecasts.',
     'Try 0.18 for B and 0.85 for G. The two largest probability errors dominate the starting sum of squares.')
game('logloss','Log loss','−mean of [y ln(p) + (1 − y) ln(1 − p)]',
     'Average the negative natural log probability assigned to the observed class. This example restricts forecasts to 0.01–0.99.',
     'Evaluate a probability model when overconfident errors deserve a strong penalty. Smaller values are better.',
     'Giving probability zero to the true class produces infinite loss. Any clipping policy changes the result. AUC can remain identical while log loss changes.',
     'scores',1,{'logloss':[0,.46]},
     'Get log loss down to 0.46 or less by revising only one probability.',
     'Lower B from 0.82 to 0.15. Compare the gain with making the already correct A even more confident.')
