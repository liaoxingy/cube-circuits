# From nine input ports to fixed-point circuits

English · [简体中文](early.md)

Imagine feeding numbers into the top of a cube. Signals travel down separate paths. When two paths meet, one adds a fraction of its signal to the other. At the bottom, the signals combine into a single output. What can this cube learn if we change the paths, the junctions, or the way the output feeds back?

The early experiments separated three questions.

| Question | Finding | Experiments |
| --- | --- | --- |
| Where does nonlinearity come from? | Fixed additive routes change the influence of each input. Multiplicative modulation, recurrence and frequency features let the model represent products and oscillations. | [v2](../versions/v2/README.md) · [v3](../versions/v3/README.md) · [v4](../versions/v4/README.md) |
| Can the model reuse a pattern it learned earlier? | Restoring the saved gain of a dormant branch speeds recovery once new labels confirm that an old pattern has returned. | [v4 memory controls](../versions/v4/results/isolate.csv) · [v5 online results](../versions/v5/results/online.csv) |
| What does the 3D layout contribute? | Choosing ports by the frequencies their paths can produce shortens signal routes. Under tight limits on nonlinear calls, reusing signals helps more frequency-mixing models meet an error target. | [v5](../versions/v5/README.md) · [v6](../versions/v6/README.md) · [v7](../versions/v7/README.md) |

RMSE is root mean squared error. Lower is better. For repeated experiments we report the arithmetic mean of per-trial test RMSE. Savings use ratios of totals over matched cases. Tasks, noise, sampling and constraints change across versions, so the results do not form a single learning curve.

## v1 · A thought experiment

In the [original thought experiment](research.en.md), each port sends four branches across the top face. Depth distinguishes a meeting from a crossing seen from above. After one horizontal step, a branch can move sideways or down and turns at a wall. When wires from different ports meet, one keeps its signal and adds its current value divided by the straight-line distance from its port to the other wire. The floor sums the signals. Draw entire circuits until one answers all the given examples correctly. Will that same circuit answer a new question correctly?

Once the paths and gains are fixed, every operation is an addition or a multiplication by a constant. For nine ports, feed a unit signal into each port in turn with the other eight set to zero. The nine responses `w₁ … w₉` determine the output for every input, `y = Σ wᵢxᵢ`. This gives a simple test and a clear limit. Adding more junctions of this kind can never multiply two inputs together.

The first archived implementation with trial data is the [v2 nine-port reconstruction](../versions/v2/README.md). V2 specifies transfer from earlier to later wires and bounds horizontal travel on each layer. The random streams and boundary rules changed, so reusing an earlier seed does not guarantee the same layout.

## v2 · Adjust a single junction

On a 9 × 9 × 9 grid, the [routing and learning code](../versions/v2/cube.js) can reroute one branch, adjust a junction gain or reassign inputs. Across 2,000 layouts per boundary rule, turning at the wall produced a mean unit response of 1.608 at the center port and 1.373 at a corner. With wraparound boundaries, the center, side and corner means were all close to 1.61. The boundary rule determined how much location mattered.

On 256 layouts with turning boundaries, assigning larger positive weights to the strongest measured ports gave a mean test RMSE of **0.805**. Prioritizing the center by position alone gave 1.220, and the original assignment gave 1.372. Probing the individual ports helped more than guessing which position mattered most.

A separate set of 32 paired trials used 32 random vectors and their negatives for training and 256 independent vectors for testing.

* For a positive weighted sum, selecting the best of 64 layouts yielded a mean error of 0.956. Keeping the paths fixed and adjusting one signed junction gain per step for up to 64 steps gave 0.155. The methods had different degrees of freedom, so search strategy alone cannot explain the gap.
* For `x₁x₂ + x₃x₄`, simply adding the output back to one port still gave a linear map. Using a preliminary reading to modulate the input gains on the next pass introduced products. Allowing one preliminary port gave an error of 0.422. Allowing two reduced it below 10⁻¹². Setting all port responses to 1 and retaining the same multiplicative modulation also reached this precision, isolating the source of the cross terms.

See [boundary measurements](../versions/v2/results/geometry.csv), [port assignments](../versions/v2/results/placement.csv) and [per-trial errors](../versions/v2/results/trials.csv). The learning results use trials 0–31. Trial −1 is a separate demonstration.

## v3 · Learn nonlinear functions at readout nodes

Constructing every higher-order product through extra preliminary readings becomes unwieldy. The [v3 readout](../versions/v3/learn.js) normalizes a local response to `u`, keeps the two preceding terms and computes Chebyshev polynomials by the recurrence `Tₖ₊₁ = 2uTₖ − Tₖ₋₁`. Each node stores its own coefficients. A central node sums the predictions and broadcasts the residual. Three-fold cross-validation on the training set selects the degree.

Seven tasks, four training sizes and 16 seeds gave 448 configurations, each with 1,024 independent test points. With 64 training points, mean error on the two-variable coupling task fell from 0.5831 for a direct quadratic fit to **0.00125**. A direct polynomial of the same degree and a model using directions without a grid both achieved about 0.00125. On the high-frequency target `sin(10x) cos(9y)`, error remained at 0.4798 and mean R² was about −0.013.

The fitted model could also be compressed. In the default two-variable example, the readout shrank from 12 nodes to 8 and from 85 coefficients to 36. Across the 448 trials, the largest prediction change from readout compression alone was 2.28 × 10⁻¹⁴. On a separate set of 128 layouts with 15 sites per axis, shortening routes while preserving junctions cut total internal path length by 5.34%. Tree aggregation reduced bottom-face collection length by 44.98%. These savings use different denominators.

See [training and controls](../versions/v3/results/trials.csv), the [default example](../versions/v3/results/demo.csv), [compression code](../versions/v3/reduce.js) and [routing results](../versions/v3/results/wiring.csv).

## v4 · Fit high frequencies and recover recurring patterns

The target that defeated v3 can be written as two plane waves, `sin(10x) cos(9y) = [sin(10x + 9y) + sin(10x − 9y)] / 2`. The [v4 frequency estimator](../versions/v4/spectral.js) learns their directions and magnitudes from scattered labeled samples and feeds different phases into the ports. With 64 training points and 1,024 test points per trial, mean error across 16 trials on this noise-free target fell to 2.20 × 10⁻¹². Direct spectral fitting reached 3.57 × 10⁻¹³. On the chirp `sin(8x + 5x²) cos(6y)`, error remained at 0.4412. A small set of fixed frequencies struggles when frequency varies with position.

[Local memory](../versions/v4/memory.js) addresses a different challenge. A node opens a branch when a candidate feature correlates with the residual. When the branch contribution fades, the node puts it to sleep and saves its weight. If a new labeled batch shows that the old weight reduces error, the node restores it.

Two signal families shared 24 sets of random seeds, giving 48 paired cases. Each stream began with 64 calibration points, followed by 128 batches of 20 noisy labels. Evaluation used 256 independent points after each update. The early recurrence window covered batches 81–84 and 105–108.

| Branch policy | Early recurrence RMSE | Full-stream RMSE |
| --- | ---: | ---: |
| Retain error history only | 0.16573 | 0.06032 |
| Use the saved weight to trigger reopening, then relearn from zero | 0.11002 | 0.05668 |
| Reopen and restore the saved weight | **0.09023** | **0.05408** |
| Bypass junctions, retain memory | 0.09077 | 0.05417 |

Restoring weights beat error history alone in all 48 cases during early recurrence. Mean error fell **45.6%** in that window and 10.3% over the full stream. The bypass control came close. Recovery requires fresh labels. The experiment did not test whether the model could predict a switch in advance.

See [static results](../versions/v4/results/static.csv), [four memory controls](../versions/v4/results/isolate.csv) and [branch events for one stream](../versions/v4/results/events.csv).

## v5 · Let the layout determine which frequencies are reachable

For frequency vectors A and B, a pair of quadrature channels can represent a complex exponential. Multiplication at one junction generates A+B or A−B. Sending the product farther down the receiving branch to a second junction allows 2A±B or A±2B. Some combinations are reachable only with specific ports and transmission directions.

The [port selector](../versions/v5/wiring.js) enumerates 132 ordered assignments of port pairs on a 15³ grid. It maximizes the number of reachable frequency components, then minimizes transmission steps. Counting junctions alone can miss the direction needed to link two layers.

| Sites per axis | All six reached, center first | Most junctions first | Reachability first | Transmission steps saved on layouts where both latter methods reached all six |
| --- | ---: | ---: | ---: | ---: |
| 9 | 32/64 | 53/64 | **61/64** | 4.7% (53 pairs) |
| 15 | 56/64 | 63/64 | **64/64** | 11.4% (63 pairs) |
| 21 | 58/64 | 63/64 | **64/64** | 18.9% (63 pairs) |

This [geometry-only experiment](../versions/v5/results/spatial.csv) never reads the target function. It counts each candidate path separately, so a shared segment can appear more than once. The measure excludes search costs.

In a separate two-stage mixing task with 32 seeds, 64 noisy training points and 1,024 clean test points per trial, limiting the model to a single junction gave a mean error of 0.2457. Two-stage routing achieved **0.0146**, matching the same features without routing constraints. A blind test drew 1–3 components from the candidate set. The model recovered the entire combination in 31 of 32 cases. On a chirp outside that set, all methods scored about 0.2249.

The memory test used 32 streams of 66 batches, each with 24 new labels. Saving and restoring both gains lowered mean error from 0.1608 to **0.0631** in the first four batches after each of two recurrences. Full-stream post-update error fell from 0.0492 to 0.0360.

See [paired static trials](../versions/v5/results/paired.csv), [blind combinations](../versions/v5/results/hidden.csv) and [online results](../versions/v5/results/online.csv).

## v6 · Budget multiplications, channels and nonlinear calls

The v5 candidate paths could share segments, and their step counts put no limit on work at each junction. In v6, each compute node can perform at most one real multiplication per inference. Each unit segment can carry at most 1, 2 or 4 distinct real signals. When a model needs both a sum frequency and a difference frequency, the two outputs can share the same set of real products.

Six tasks shared 32 sets of seeds. Each trial used 64 training points and 32 validation points, both with label noise of standard deviation 0.03, plus 1,024 clean test points. The comparisons below use the 96 trials from the three mixing tasks with two channels and the large budget.

**Hold the learned function fixed.** All three implementations achieved a mean test RMSE of 0.01907. Entries are per-inference averages. Each real multiplication, addition or subtraction counts as one arithmetic operation. Trigonometric calls are counted separately.

| Implementation | Real multiplications | Arithmetic operations | Sine and cosine calls | Channel length |
| --- | ---: | ---: | ---: | ---: |
| v5 per-term mixing under v6 routing rules | 29.00 | 48.13 | 4.00 | 292.90 |
| v6 shared products | **22.46** | **40.29** | 4.00 | **242.06** |
| Direct evaluation of the same frequencies | 13.88 | 27.75 | 4.63 | 107.61 |

Sharing products cut real multiplications by **22.56%** and channel length by **17.36%** relative to per-term mixing. Evaluating each term directly as a phase-shifted cosine used fewer arithmetic operations and channels, at the cost of more trigonometric calls.

**Let each method select its own model.** Cap nonlinear calls at four per inference and require both validation and test RMSE to be at most 0.05. Shared mixing passed **95/96** trials, direct evaluation passed 64/96 and a trainable Fourier network passed 63/96. Raising the cap to 20 calls moved the counts to 95, 95 and 92. Mixing has its clearest advantage when trigonometric calls are scarce and the signal contains combination frequencies.

Filter the [matched function records](../versions/v6/results/matched.csv) to `key` values `pair`, `chain` and `both`. In the [nonlinear budget table](../versions/v6/results/nonlinear.csv), use `task=mixed` and `goal=0.05`. The two tables use different [selection rules](../versions/v6/score.js).

## v7 · Check the savings in fixed-point and gate-level models

v7 reuses the v6 weights with 18-bit two’s-complement arithmetic, 12 fractional bits and lookup logic for sine and cosine. Typical-corner SKY130 HD data provide estimates of standard-cell area, average power and latency for the active datapath. The default configuration hardwires the weights, registers only inputs and outputs, assumes 150 μm per grid step and generates one million results per second.

**Require bit-identical outputs.** For 95 pairs of implementations from the three mixing tasks with validation and test RMSE at most 0.05, the frequencies, terms and coefficients were fixed. Both implementations used four real multiplications per complex multiplication. All 97,280 fixed-point test outputs matched bit for bit. Sharing products reduced estimated area by **26.7%**, average power by **17.9%** and latency by **2.5%** relative to per-term mixing. Sharing reduced the number of parallel branches while leaving the serial mixing depth in place.

**Let each method select a circuit.** Across six tasks, use an error threshold of 0.10, allow 20 nonlinear calls and prioritize area. In the 157 trials where shared mixing and direct evaluation both passed, shared mixing required 2.06 times the estimated area, 3.19 times the power and 1.28 times the latency of direct evaluation. The automatic selector chose direct evaluation in 157 of its 158 passing cases. Deployment decisions depend on how the target device implements each operation.

Use `stages=1` in the [bit-identical comparison](../versions/v7/results/identical.csv), [matched threshold results](../versions/v7/results/pairs.csv) and [selected circuits](../versions/v7/results/chosen.csv). For the last two, also filter to `mode=fixed` and `goal=0.1`. The [report generator](../versions/v7/report.js) checks bitwise equality.

The third dimension represents logical computation depth. These estimates omit physical placement and routing, parasitic extraction, measurement on silicon, idle resources on a full reconfigurable fabric, controllers, clock trees and external interfaces. The [v7 notes](../versions/v7/README.md) detail process assumptions, netlists and reproduction steps.

## What remained open

By v7 the project could test expressiveness, memory recovery and static circuit cost separately on specific synthetic tasks. A continuously learning system also has to maintain candidate branches, detect changes, reactivate old weights and perform updates. The next question was whether inference savings could pay for that ongoing work.
