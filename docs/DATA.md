# Iowa gambling task

The Explorer uses 617 healthy participants from the ten-study collection in Steingroever et al. (2015). The source article is [Data from 617 healthy participants performing the Iowa gambling task](https://doi.org/10.5334/jopd.ak). See the [correction](https://doi.org/10.5334/jopd.am), [original OSF record](https://osf.io/8t7rm/) and [full attribution from the source package](SOURCE-DATA.md).

The input tables and the adapted data in this Explorer are shared under [Creative Commons Attribution-ShareAlike 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Retain attribution, indicate changes and use the same license when sharing adaptations of these data.

## What changed

The analysis release recoded deck choices and combined each session’s actions, gains and signed losses into trial records. The Explorer arranges those records as arrays per participant, retains session identifiers, adds the five-fold test assignment and provides a CSV export. No recorded choice or outcome was replaced or simulated.

The original data package described in SOURCE-DATA.md contains the source matrices. The site stores the information it uses in `assets/data.js`. It also includes the aggregate leave-one-study-out estimates reported in the analysis release.

## Study data export

| Column | Meaning |
| --- | --- |
| study | Original ten-study label |
| session_id | Identifier including the session length and the source row number |
| scheme | Payoff scheme in the original study index |
| test_fold | Participant fold in the five-fold analysis, numbered 1–5 |
| draw | Position within a session, starting at 1 |
| deck | Recorded choice A, B, C or D |
| gain | Nonnegative gain in the original point units |
| loss | Nonpositive loss in the original point units |
| net | Gain plus signed loss |

The internal `s` and `f` indices start at zero. The source spelling `SteingroverInPrep` is retained in downloads. All 15 sessions of length 95, 504 sessions of length 100 and 98 sessions of length 150 contribute, for 66,525 choices. Trial replay exports add forecasts and natural-log scores.

The default learning animation, editable sequences and practice rounds are teaching examples. These examples never enter the study summaries or model comparisons.
