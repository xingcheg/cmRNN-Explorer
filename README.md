# cmRNN Explorer

An interactive companion to **[A hierarchy of learning rules reveals when interacting memories help predict human choices](https://doi.org/10.31234/pfbgm)**, by Xingche Guo, Yuan Bian and Yuanjia Wang. The [cmRNN repository](https://github.com/xingcheg/cmRNN) includes the model code, pretrained networks and instructions for reproducing the paper.

[**Open the live Explorer**](https://xingcheg.github.io/cmRNN-Explorer/) · [Download for offline use](https://github.com/xingcheg/cmRNN-Explorer/archive/refs/heads/main.zip) · [Watch the learning demonstration](learning-preview.mp4) · [Compare L1, L2 and L3](comparison.png) · [Watch the three choice rules](choice-preview.mp4) · [Data notes](docs/DATA.md) · [Numerical checks](scripts/validation.csv)

The Explorer covers the ten-study Iowa gambling task collection. For offline use, unzip the download and open **index.html** from the top-level folder in a browser. The file includes the data, fitted parameters, inference code, graphics and styles. It can travel by itself. All features run locally, including model replay and downloads. No server, installation, login or training is required. The video is a separate silent preview.

![A single cmRNN update across all four decks](preview.png)

## A first tour

1. **How it learns** opens at draw 4 of a 15-draw teaching sequence. The four decks stay in A–D order. Only the top card of the chosen deck turns over. The two squares on its face show gain and loss in the same colors as the legend. Press **Play** for continuous playback, use the double-arrow button for one draw or select a draw on the timeline. Left and right arrows step through draws. Space toggles playback when focus is outside the controls.
2. **Memory update** shows all decks and units at once. Each row runs from the old memory through the rates and targets to the new memory. Each arc fills in proportion to a learning rate. Its center shows the target using the same scale as the memory squares. Mint denotes positive values, peach negative values and slate values near zero. A filled diamond (◆) marks the chosen deck. An open diamond (◇) marks an unchosen deck.
   The six cells in the legend show how the same card enters all four updates. The chosen deck receives `(1, G, L, 0, 0, 0)`. Each unchosen deck receives `(0, 0, 0, 1, G, L)`. G is the gain divided by 100. L is the signed loss divided by 100. The indicator stays at 1 even if both amounts are zero. Green and orange brighten with magnitude on a fixed logarithmic scale used only for display. Gray marks zero.
   Select **Event** to [expand the six inputs for all four decks](event-input.png). The opening draw from D has zero loss. Step forward to A to see [a nonzero loss](event-example.png). Select **Event** again to restore the memory paths.
3. Select **L1**, **L2** and **L3** on the same draw or click **Compare all**. Only the event sets rates and targets at L1. At L2, every deck reads its own memory (blue), and the chosen deck receives the same vector through an additional self path (gold). At L3 each deck also receives the mean memory of the other decks (purple). The chosen deck’s old memory travels directly to the unchosen decks through a separate other path (gold). The hierarchy fits separate weights for the self and other paths. Gray lines carry each unit’s previous value into the final update at all levels.
   Click the gold **D’s memory** button on the opening draw to isolate the chosen memory. Advance one draw to see [four gold paths leaving A’s memory](chosen-path.png). Press **Play** to follow the paths as the chosen deck changes. Click again to restore all paths. The diagrams show which connections are available. Line thickness does not encode fitted weights.
4. [How do memories guide choice?](https://xingcheg.github.io/cmRNN-Explorer/#choicerules) starts at **After**. [See the three diagrams](choice-comparison.png). Use **Replay** to compare all three rules, or click one diagram to replay it alone. Use the arrows to change the draw. All three choice rules use the learning level selected at the top of the page. Each model uses its own fitted memories for the same history and fold. cmRNN-X combines each deck’s memory with the mean of the other three using 16 choice units. In cmRNN-S, the short bars show three policy predictions. A single GRU reads the componentwise mean and maximum of the four updated memories and its previous hidden state. A linear layer and softmax convert the new state into three policy weights. Follow the center arrow from the GRU to the ring. Its three colored arcs move from the previous policy weights to the new ones, which all four decks share. The colored segments briefly show each policy’s weighted contribution before the final bar takes the deck color. All three models use the selected width, except that selecting eight units above uses six for this comparison, the largest width available for both extensions.
5. **Study data** lets you filter the ten studies, inspect observed and predicted choices, count eligible histories, export the trials and open recorded sessions.
6. **Models** separates five-fold predictions for new participants from the results for a new study. The default 13 configurations illustrate the comparisons. Select **All 114 models** to inspect the complete set. Compare flexible readouts at matched widths or download the numerical parameters of a selected model.
7. **Trial replay** compares two forecasts before every observed choice. The [four decks](trial-replay.png) stay in A–D order. The face-up card shows the recorded choice with the same gain and loss colors as the learning diagram. The model state buttons expose the memory, values, choice policies or shared hidden state. **See the memory update** sends that observation to the L1–L3 diagram. The diagram can be switched to a new session or back to the example using its settings.
8. **Sequence lab** holds outcomes fixed and compares two editable histories. Try ABCD and ADCD. Under the linear readout, L1 and L2 preserve the log odds of A against C even when the probability of A changes. L3 can change those odds.
9. **Play the IGT** runs a separate teaching exercise with 20, 40 or 100 draws. The forecast starts hidden. The four decks have independently shuffled ten-card blocks. The balance and history live in this tab only. The round is cleared on reload. The game does not enter the research data.

## What is included

| Family | Configurations | Fits per configuration | Dimensions |
| --- | ---: | ---: | --- |
| Benchmark cmRNN | 7 | 10 | R = 1, 2, 3, 4, 5, 6, 8 |
| cmRNN L1, L2, L3 | 12 | 5 | R = 2, 4, 6, 8 |
| cmRNN-X | 27 | 5 | Three levels, R = 2, 4, 6 and d = 8, 16, 32 |
| cmRNN-S | 54 | 5 | Three levels, R = 2, 4, 6, K = 2, 3 and three gate types |
| STARS-RL, revised STARS-RL, VSE and ORL | 5 | 5 | STARS-RL includes 1P1R and 2P1R |
| GRU | 4 | 10 | H = 3, 8, 16, 32 |
| Memory-ANN | 5 | 10 | H = 2, 4, 8, 16, 32 |

The site includes **650 fitted parameter sets** across **114 configurations**. R is the number of units per deck. H denotes hidden width, d the cmRNN-X choice layer width and K the number of policies. cmRNN-S has recurrent, feedforward and constant gates. The benchmark ties the chosen-deck paths. The hierarchy uses separate paths for the chosen deck’s own update and other decks’ updates.

### Interpretation

- The five test folds split participants within each of the ten studies. Replay uses the fold that held out the selected participant. The network forecasts draw t before reading its choice or payoff. A forecast on the home page is for draw t + 1 after the update on draw t. All four decks use the same pre-update state.
- Scores are natural log likelihood per 100 draws, pooled by draw. For a configuration with two runs per fold, average the log likelihoods of the runs for the score and average probabilities for the display. These operations generally differ from taking the log of an averaged probability.
- The study filter in **New participants** selects held-out participants from the pooled five-fold analysis. **New studies** reports separate estimates from training on nine studies and testing on the tenth, available for five configurations. The accompanying paired intervals use 4,000 bootstrap samples of participants within the held-out study. This view uses the saved study-level results. The downloadable fits belong to the five-fold analysis.
- The flexible-choice panel uses paired intervals from the original pooled analyses. Individual-study differences are descriptive. The panel compares the extension with the same level and width, with each configuration fitted separately.
- The learning diagram uses one fitted network and shows its actual units. The opening example uses L3 with four units per deck, fold 1. In Settings, choose 2, 4, 6 or 8 units. When you open a trial from a model with a supported width, the diagram uses that width. Recorded sessions always use the matching test fold. The sequence experiment and the practice task average predictions across all five folds and all available runs. The lab averages log odds across fits. The teaching sequences have no influence on any research statistic.
- In the study summaries the letters denote distinct roles, with A as the focal deck. The experimental histories in the lab refer to literal deck labels. Observed patterns include varied payoffs.
- A practice exercise uses simplified point schedules. Model forecasts describe choices and have no role in the payouts. The illustration is separate from the original protocols.

### Data, software and credit

The 617 sessions contain 66,525 recorded draws. The dataset comes from Steingroever et al. (2015), [Data from 617 healthy participants performing the Iowa gambling task](https://doi.org/10.5334/jopd.ak), [correction](https://doi.org/10.5334/jopd.am), [OSF](https://osf.io/8t7rm/). It is adapted and redistributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The [data notes](docs/DATA.md) explain field names and adaptations. Please keep the [source attribution](docs/SOURCE-DATA.md).

Original code is covered by the [MIT license](docs/LICENSE). Memory-ANN follows the IGT adaptation of [Google DeepMind’s hybrid RNN implementation](https://github.com/google-deepmind/hybrid_rnns_reward_learning), copyright 2024 DeepMind Technologies Limited, [Apache 2.0](docs/LICENSE-Apache.txt). The JavaScript version accepts separate gain and loss inputs. The fitted parameters and saved estimates are from the cmRNN analysis release. Credit the study when using them. Related references are linked in **Methods & credits**. See also the [PRT Explorer](https://xingcheg.github.io/PRT-Explorer/).

## Maintenance

The editable site is in `docs/`. It works over `file://` or from a static web server using a subdirectory. The root `index.html` is a generated, portable copy. Hosting the contents of `docs/` is sufficient for the site. The root preview files are optional.

| File | Purpose |
| --- | --- |
| `docs/assets/inference.js` | Browser and Node forward passes |
| `docs/assets/learn.js` | Learning animation, gate calculations and L1–L3 comparison |
| `docs/assets/choices.js` | Choice animations for cmRNN, cmRNN-X and cmRNN-S |
| `docs/assets/research.js` | Study data, model comparisons, bootstrap results and credits |
| `docs/assets/sessions.js` | Replay, matched sequences and practice task |
| `docs/assets/ui.js`, `cards.js`, `site.css`, `app.js` | Shared controls, original SVG graphics, layout and routing |
| `docs/assets/data.js`, `models.js`, `weights.js`, `summary.js` | Generated records, fit index, numeric parameters and checked aggregates |

### Rebuild after changing the page

Run these commands from the project directory with Node 18 or later. Both use only built-in Node modules.

```sh
node scripts/verify.cjs
node scripts/standalone.cjs
```

The optional browser checks use Playwright with Chromium. If necessary, set `CHROME_PATH` to the local Chromium or Chrome executable. Tests use a temporary profile and block external HTTP requests.

```sh
node scripts/test-browser.cjs
node scripts/test-browser.cjs --standalone
```

### Refresh the fitted parameters and aggregate estimates

The website includes all required runtime inputs. Only refreshing the source data requires a trusted cmRNN analysis release and Python 3 with NumPy. The export script verifies release file hashes before loading the trusted numerical archives, including the original benchmark pickle files. Use only a trusted local release. The resulting site contains numeric arrays, with no Python or pickle dependency.

```sh
python3 scripts/export.py --release ../cmRNN_public --check-dir .verify
node scripts/check-and-build.cjs .verify
node scripts/save-checks.cjs .verify
node scripts/verify.cjs
node scripts/standalone.cjs
```

When the original analysis project is available, add `--analysis ../cmRNN` to the Python command to include independent per-participant checks for the X and S models. The scratch directory stays outside the site. Refresh the preview media separately after visual changes.

### Validation shipped with this copy

The [validation table](scripts/validation.csv) records reference and calculated scores for all 114 configurations. The reference build evaluated 8,648,250 fit-by-draw forecasts on the 66,525 observations. The maximum absolute difference in pooled scores was below 0.000002 nats per 100 draws. The build also tested 30 reported choice-history rates and their event counts.

The additional comparisons cover 32 configurations with trial-level log probabilities and 81 with independent participant-level log likelihoods. Revised STARS-RL was checked against its pooled score and the history-rate summaries. The local verification script checks data shapes, probability normalization, mixture identities, the controlled odds contrast and 6,000 unit updates.

### Using the fitted engine directly

Load `models.js`, `weights.js` and `inference.js` in order, or use them from Node. All inputs are in original point units. Pass a nonpositive signed loss. Fits are ordered by fold and then run. JavaScript indices begin at zero.

```js
for (const file of ['models','weights','inference']) {
  require('./docs/assets/' + file + '.js');
}
const model = IGT.make('l3r4', 0, true);
const prior = Array.from(model.forecast());
model.step(3, 50, 0);
const next = Array.from(model.forecast());
const {h, rate, target} = model.state();
console.log({prior, next, h, rate, target});
```

Use `IGT.group(id, fold)` for a participant’s test-fold fits or `IGT.group(id, null)` for the illustration average. `forecast()` returns the probability vector in A, B, C, D order. `score(deck)` on a group returns the mean log probability. Call it before `step`. Copy individual forecast arrays when retaining them across future updates.
