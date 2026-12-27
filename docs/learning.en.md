# V8–V11 · Learning which local connections to keep

[中文](learning.md) · English

For a single phone sensor window, a classifier could compute all 140 candidate features or keep just a handful in each region. **How much work can it skip, and how much accuracy does that cost?** V8 tested the operations themselves. V9 learned which paths to run. V10 let neighboring candidates compete during training. V11 allowed an entire region to stop growing.

## Reading the results

The main task is [UCI Human Activity Recognition Using Smartphones](https://doi.org/10.24432/C54S4K) (HAR). Each 128-sample window yields 20 evenly spaced readings from each of five channels, giving 100 inputs. The channels cover three axes of total acceleration and the x and y axes of angular velocity. The classifier distinguishes walking, going upstairs, going downstairs, sitting, standing and lying down. The official split contains 7,352 training windows from 21 people and 2,947 test windows from nine other people. Adjacent windows overlap. [Preprocessing](../versions/v8/prepare.py)

- **Balanced accuracy (BA)** averages recall across classes. Tables report means across training draws on the official test set unless specified. V8 and V9 use floating point. V10 and V11 report 18-bit fixed-point predictions with 10 fractional bits.
- For each seed, all methods share the same class-stratified training order. Larger training sets extend smaller ones. The draws vary the training examples while reusing the test population. Hypotheses formed after inspecting those results still need independent evaluation.
- CPU times are medians for feature construction and model fitting. Compare times within one timing run. Energy estimates come from a separate gate-level model.

## V8 · Which local operations help?

With frequency features removed, two inputs can meet to form `xy`, then meet again to form `x²y` and `xy²`. On the two-dimensional `pair` task, which contains periodic terms, this cascade averaged 0.6889 test RMSE over 32 trials. The earlier frequency model averaged 0.0137. The low-order products struggled to represent these periodic targets. [192 paired trials](../versions/v8/results/toy.csv)

On higher-dimensional data, V8 placed inputs on a grid and added squares and products of adjacent inputs before a ridge readout. With 100 inputs and 128 training examples, digit recognition improved from 63.82% BA with a linear baseline to 73.60%. Gas sensor drift went from 71.36% to 59.23%. The gas task tests on later batches, and column order need not reflect sensor proximity. The digit split was stratified by example, so it cannot establish performance on unseen writers. [All three datasets](../versions/v8/results/runs.csv)

Phone sensor signals have a natural neighborhood in time. V8 computes each channel’s mean, mean absolute value, maximum, minimum and mean absolute first and second differences. It keeps each of the 30 statistics and adds three hinge functions at its training quartiles for a total of 120 columns. [Feature construction](../versions/v8/temporal.py) · [Matched inputs](../versions/v8/subjects.py)

| 128 training windows, five seeds | Official BA | Five-fold BA by subject within training pool | Official split fit time |
| --- | ---: | ---: | ---: |
| Neighbor products and squares `cube` | 55.59% | 59.22% | 3.29 ms |
| 120 time-domain features + ridge `local` | **78.31%** | **82.51%** | **1.67 ms** |
| Same 120 features + 64-unit MLP `lift_mlp` | 77.87% | 81.24% | 84.50 ms |
| Same 120 features + XGBoost `lift_xgb` | 75.26% | 79.07% | 233.54 ms |

In the [per-run records](../versions/v8/results/subjects.csv), `fold=0` denotes the official split. Each other fold has five fits. With matched inputs, ridge stood out for its short fit time on this small sample. Its official BA was only about 0.45 percentage points above the MLP’s. The baselines used fixed configurations without individual tuning.

## V9 · Select connections by residual error and exit early

Favoring short connections can hide distant interactions. A synthetic regression task used 384 training points to identify 12 distant feature pairs in 100 dimensions, with 1,536 noise-free test points. The following comparison uses 12 fresh seeds, equal coefficient magnitudes and inverse noise variance weights. Selecting pairs in batches by gain and distance recovered just 23.61% of the true pairs. Recomputing residuals after each pair and restricting the distance comparison to candidates with at least 85% of the best gain recovered 100%. Unpenalized greedy selection also recovered 100%. The update frequency changed too, so the 85% rule alone cannot explain the improvement. [Selection code](../versions/v9/weights.py) · [Fresh draws](../versions/v9/results/weights_new.csv)

For HAR, V9 starts with 15 base statistics and selects four of 140 candidate time-domain features per layer. Dynamic routing chooses an active or stationary branch from current scores. Early exit stops when the top two scores differ by at least 0.50. The table uses 512 training windows, five seeds and equal class weights. A contact here is one additional feature operation. [Layer results](../versions/v9/results/slices.csv) · [Branch traces](../versions/v9/results/routes.json)

| Method | BA | Mean extra contacts per window | Mean multiplications per window |
| --- | ---: | ---: | ---: |
| Three dynamic layers `dynamic` | 83.62% | 12.00 | 674.11 |
| Same routing + early exit `early` | 83.64% | 5.34 | 500.23 |
| Joint readout after selecting 12 contacts `joint` | 85.15% | 12.00 | 716.00 |
| Ridge on all 155 statistics `all_ridge` | 88.26% | 140.00 | 1,230.00 |

**Early exit cut multiplications by 25.8%**, with a mean BA change of about +0.02 percentage points. The dynamic model still stores 24 slots across its two branches. Multiplication counts omit control and memory access. Across 14,735 window evaluations, the branch changed only once between layers. Keeping the initial branch yielded nearly identical BA. This distinguishes the value of stopping early from the value of repeated routing. [Routing ablations](../versions/v9/results/controls.csv)

Giving upstairs and downstairs training examples ten times the weight of other examples raised their mean recall from 76.92% to 87.07% with `joint`. Overall BA fell from 85.15% to 78.90%. The weight controls which classes receive priority.

## V10 · Explore only nearby candidates

V9 still examines the entire candidate bank during training. V10 starts with two nodes in each of five regions. Each region ranks nodes using six class residuals, individual contributions and activity, then expands to at most two neighboring sites per round. Structure learning probes up to 192 training windows over at most seven scans. After the topology freezes, all training windows enter the final ridge fit. Normalization, residual aggregation and the final readout still require global coordination. [Growth algorithm](../versions/v10/garden.py) · [45 growth histories](../versions/v10/results/lineages.json)

On [20 additional draws of 512 windows](../versions/v10/results/extra_draws.csv), the wide folded layout `foldwide` probed 66.45 candidates on average, kept 39.75 and reached 84.99% BA. Random retention under the same eight-node limit per region (`foldrand`) reached 83.49%. Local scoring helped here. Yet shuffled channels (`scramblewide`) reached 85.41%, and ridge on all features reached 87.72%. The evidence leaves the best spatial layout open.

## V11 · Charge for keeping nodes

Each region has eight permanent slots. After three free exploration rounds, the next four gradually introduce charges based on operation count, connection distance and multiplications. A region stops exploring when the remaining contributions cannot cover its fixed cost. Sleep applies only to extra contacts. Base statistics still use every sensor. These prices guide selection during training. Gate-level estimates are computed separately. [Growth rules](../versions/v11/life.py) · [200 histories](../versions/v11/results/steps11.json)

All rows use the same 20 draws of 512 training windows. Nodes count retained extra contacts. Power assumes ten windows per second.

| Configuration | Fixed-point BA | Mean nodes | Dynamic energy (nJ/window) | Total operator power (µW) |
| --- | ---: | ---: | ---: | ---: |
| All-feature ridge `all` | 87.72% | 140.00 | 35.94 | 13.10 |
| V10 wide folded layout `foldwide` | 84.99% | 39.75 | 9.82 | 4.91 |
| No charges `free` | 85.05% | 40.00 | 9.91 | 5.00 |
| Light `light` | 84.88% | 34.05 | 8.78 | 4.35 |
| Standard `v11` | 84.27% | 26.55 | 7.64 | 3.75 |
| High cost `eco` | 83.24% | 16.85 | 6.16 | 2.98 |

[Individual runs](../versions/v11/results/joined11.csv) · [Summary](../versions/v11/results/scores11.csv) · [Paired differences](../versions/v11/results/paired11.csv)

**The light configuration kept 14.3% fewer nodes than V10’s wide folded layout and used an estimated 10.6% less dynamic energy.** The BA difference was −0.10 percentage points, with a paired 95% bootstrap interval of [−0.30, +0.11] percentage points over training seeds. This interval excludes uncertainty from changing the test population.

A separate [comparison at similar mean accuracy](../versions/v11/results/fine11.csv) paired the light configuration at 512 windows with all-feature ridge at 192. Their BA values were 84.88% and 85.07%. The light model used an estimated 75.5% less dynamic energy per window but required more training examples and longer fitting time (7.79 vs. 4.20 ms). The match was chosen retrospectively using test means.

### When early exit increases power

Holding the selected nodes fixed, early exit in the standard model reduced dynamic energy from 8.66 to 7.64 nJ per window. At 10 Hz, estimated total power rose from 3.18 to 3.75 µW. Leakage from an extra readout outweighed the savings from skipped work. This motivates deciding which regions to wake for each input while accounting for standby costs.

The estimates assume independent parallel operators in SKY130 HD at 1.8 V and 25 °C, with unused nodes physically removed. They omit sensors, memory, global wiring, clock trees, controllers and input normalization, among other costs. Hardware measurements are still needed. [Hardware assumptions](../versions/v11/README.md) · [Cell data sources](../versions/v11/hardware/NOTICE.txt)
