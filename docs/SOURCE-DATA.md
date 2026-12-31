# Iowa gambling task: 617 participants, ten studies

Steingroever, H., Davis, H., Fridberg, D. J., Horstmann, A., Kjome, K. L., Kumari, V., Lane, S. D., Maia, T. V., McClelland,
J. L., Pachur, T., Premkumar, P., Stout, J. C., Wetzels, R., Wood, S., Worthy, D. A. & Wagenmakers, E.-J. (2015).
Data from 617 healthy participants performing the Iowa gambling task: a "many labs" collaboration. *Journal of Open
Psychology Data* 3, e5 (https://doi.org/10.5334/jopd.ak; correction https://doi.org/10.5334/jopd.am).
Original repository: https://osf.io/8t7rm/. Licence: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/);
this copy and its tidy tables are distributed under the same licence.

Files

- `source_matrices/`: the original choice (`choice_*`), gain (`wi_*`), loss (`lo_*`) and study-index (`index_*`)
  matrices of the collection for the 95-, 100- and 150-draw records, unaltered.
- `trials.csv.gz`: one row per draw, the form read by `algorithm/tasks.py`. Fields: `session_id`, `participant_id`,
  `study`, `trial`, `stimulus` (always 0), `action` and `deck` (0 = A, 1 = B, 2 = C, 3 = D; the matrices use 1-4),
  `gain`, `loss` (signed), `reward` (= gain + loss) and `reward_sign`.
- `sessions.csv`: one row per participant, with the study and its payoff scheme (1-3 as in Table 1 of the data paper).
- `SHA256SUMS`: checksums of the files above.

One session per participant: 15 sessions have 95 draws, 504 have 100 and 98 have 150. `study` keeps the ten labels of
the source index, including the original spelling `SteingroverInPrep`; the study index restarts its subject numbers
in each record-length file, so the session IDs include the record length.

The tidy tables were made in the STARS_RNN project (`STARS_RNN/data/IGT`) and copied here unchanged.
