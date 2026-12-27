# From local wake-up to online growth · V12–V15

[中文](online.md) · English

If just one sensor axis changes rapidly, do all five regions need to run? How long must a region stay idle to pay for restoring its state? When new examples arrive, can existing circuits keep learning? V12 through V15 turn each question into a separate experiment.

| Question | Comparison | Main result |
|---|---|---|
| Can the model skip work on quiet inputs? | V12 wide vs V11 light, each at its first qualifying size | 28.9% fewer active contacts, 50% more training windows |
| Can it reduce leakage while preserving predictions? | V13 wide vs V12 wide, 768 windows each | 32.2% lower estimated power in the reference scenario, 19.4% more dynamic energy per window |
| Can it update a model repeatedly? | V14 compact vs V13 wide, 768 windows and seven snapshots | Cumulative training time fell from 27.85 to 3.29 ms, with a loss of 0.52 percentage points in balanced accuracy |
| Can it grow connections without solving linear systems? | V15 compact with three feedback passes vs V14 compact, 768 windows and 100 additional training seeds | Mean balanced accuracy rose from 84.45% to 85.39%, using more contacts |

## Reading the results

- **Task.** The official [UCI HAR](https://doi.org/10.24432/C54S4K) split separates 21 training participants with 7,352 windows from nine test participants with 2,947 windows. Each window provides 20 time-domain samples from each of three total-acceleration axes and two gyroscope axes. Balanced accuracy averages recall across six activities. Windows from each participant overlap.
- **Contacts and gates.** Each sensor region always computes the mean, mean absolute value and mean absolute difference between adjacent samples. A contact computes an additional feature such as a lagged difference, a cross-axis relationship, curvature or an extremum. The full baseline uses 15 basic statistics and all 140 contacts. Active contacts count only those enabled for the window. Resident contacts count those retained in the model. Basic statistics, gate flags and output scores are separate.
- **Thresholds.** Each of the original 20 training seeds generates stratified, nested subsets of 128, 192, 224, 256, 384, 512, 768, 1,024 and 2,048 windows. The first qualifying size is the smallest tested size at which at least 16 of 20 runs reach 84% balanced accuracy. Use this comparison to estimate what it costs to meet a target. Compare at a fixed size to control for training data.
- **Time and power.** Compare single-threaded CPU training times within a timing run. Inference power estimates use a fixed-point SKY130 HD circuit model at the typical corner, 1.8 V and 25 °C. The default scenario processes ten windows per second in file order. Total power adds leakage to dynamic energy multiplied by the processing rate. These experiments have no physical chip power or CPU training energy measurements. Sensors, input normalization, full memory systems and global routing are outside the estimates.
- **Generalization.** Successive experiments reuse the same test participants, and qualifying sizes were chosen retrospectively. Resampling training examples measures sensitivity to the training subset. Testing on different people, devices and environments requires independent data.

## V12 · Let each region decide when to work

V11 used global classification scores to decide whether to skip a whole group. V12 compares each channel’s mean absolute adjacent difference with a threshold of 0.18 during training and 184/1024 during 18-bit fixed-point inference. The gate sees only that channel. A contact can read other channels once enabled. The readout also receives five gate indicators. Training still shares a six-class residual and fits the final readout jointly.

The following table uses a final regularization coefficient of 0.01 and each model’s first qualifying size. Dynamic energy includes gate overhead.

| Method | Training windows | Balanced accuracy | Active / resident contacts | Dynamic nJ/window | Estimated µW |
|---|---:|---:|---:|---:|---:|
| V11 light | 512 | 85.09% | 24.07 / 34.05 | 9.10 | 4.39 |
| V11 single readout | 512 | 84.76% | 26.55 / 26.55 | 8.65 | 3.18 |
| V12 wide | 768 | 85.03% | 17.12 / 35.35 | 7.05 | 3.95 |
| V12 standard | 1,024 | 84.90% | 13.49 / 27.85 | 6.24 | 3.35 |
| Full-feature ridge | 224 | 85.13% | 140 / 140 | 35.96 | 13.10 |

The wide model **skipped every contact on 47.68% of windows**. Its estimated dynamic energy per window fell 22.6% relative to V11 light. With both models trained on 768 windows, the wide model scored 0.53 percentage points lower. The paired 95% bootstrap interval over training seeds was −0.87 to −0.16 points.

Leakage still dominated. The wide model used an estimated 0.070 µW for dynamic operation and 3.884 µW for leakage. V11 with a single readout retained fewer contacts and still had lower estimated total power. This motivated the deep-sleep experiments.

[Gates](../versions/v12/wake.py) · [Qualifying sizes](../versions/v12/results/equal12.csv) · [Fixed-size comparisons](../versions/v12/results/fixed_adjusted12.csv) · [Paired intervals](../versions/v12/results/uncertainty12.csv)

## V13 · When does power gating pay off?

Each region has three states. Active regions compute features. Light sleep retains parameters. Deep sleep requires power-up and parameter restoration before the next activation. The controller divides shutdown and restart costs by estimated leakage savings per idle window, rounding up to a break-even window count. It uses previously completed idle periods to choose whether to wait one or two such intervals before deep sleep. Each participant starts with all parameters loaded.

**The two wide models isolate the scheduling effect.** V13 retains V12’s initial search and subsequently computes training contacts only for enabled regions. Their learned structures and quantized readouts match. With 768 training windows both reach 85.03% balanced accuracy and average 17.12 active contacts per window.

| Same timing run | V12 wide | V13 wide |
|---|---:|---:|
| Contact evaluations during training | 33,082 | 22,100 |
| Training time with shared C kernel | 4.39 ms | 4.51 ms |
| Estimated dynamic energy per window | 7.05 nJ | 8.42 nJ |
| Estimated leakage | 3.884 µW | 2.599 µW |
| Estimated total power | 3.955 µW | 2.683 µW |

V13 spends an extra 1.37 nJ per window on average, including about 1.14 nJ for restoring parameters. An estimated 2.79% of windows require restoration, adding 5.02 µs on average to those windows. Lower leakage offsets that energy cost. Training contact evaluations fell 33.2%, but the interval for the change in training time includes zero.

**The result depends on input order.** Shuffling scheduling events within participants raises estimated V13 power to 3.687 µW, leaving a 6.8% saving. Combining shuffled order with the high-overhead settings raises it to 4.109 µW, above V12. If both systems know the input schedule and can shut down between windows, a 100 ms period with 1 ms reserved for computation gives 1.855 µW for whole-block restoration and 1.335 µW for regional restoration. Deployment decisions need measured idle periods, leakage and restart costs.

[Scheduling model](../versions/v13/power13.py) · [Results](../versions/v13/results/targets13.csv) · [Paired intervals](../versions/v13/results/pairs13.csv) · [Sensitivity](../versions/v13/results/sensitivity13.csv) · [Known intervals](../versions/v13/results/slots13.csv) · [Bit-level restoration tests](../versions/v13/verify13.py)

## V14 · Carry weights into the next batch

A snapshot is a set of model parameters ready for inference. The 768-window experiment takes snapshots after 128, 192, 224, 256, 384, 512 and 768 windows. V13 reruns selection and fitting from scratch each time. V14 compact fixes seven contacts per region, establishes feature scales from the first 128 windows and then processes incoming batches.

The learner skips small residuals. Each region tracks the need for updates from local signals and the shared error, freezing at low demand and resuming when demand rises. Eligible weights follow a normalized least-mean-squares update. Persistently high classification error can trigger a ridge correction using up to eight recent batches, which requires an additional buffer.

| Main run, 768 windows | Balanced accuracy | Reached 84% | Total for seven snapshots | Global solves | Estimated inference power |
|---|---:|---:|---:|---:|---:|
| V13 wide retrained | 85.03% | 18/20 | 27.85 ms | 14 | 2.683 µW |
| V14 compact | 84.51% | 17/20 | 3.29 ms | 1 | 2.526 µW |
| Full-feature incremental ridge | 88.14% | 20/20 | 5.43 ms | 7 | 13.099 µW |

V14 reduced cumulative training time by **88.2%** relative to V13. With just one snapshot, time fell from 5.38 to 2.75 ms. Balanced accuracy fell 0.52 percentage points on average, with a paired 95% bootstrap interval of −0.94 to −0.11 points. Full-feature incremental ridge reached the default target with only 224 windows in a cumulative 2.21 ms. It remains a strong choice when labels are scarce.

Three controls separate the effects of fixed wiring, local updates and different solvers.

1. **Same wiring, separate timing run.** Removing the emergency correction reduced the compact model’s success count from 17/20 to 4/20. Incremental ridge with the same wiring reached 85.06% in 2.40 ms, beating the compact model’s 3.28 ms in this run. Eliminating repeated structural search accounts for part of the speedup.
2. **More frequent snapshots.** At 81 snapshots across 768 windows, the compact model took 6.65 ms and repeated ridge solves on the same wiring took 11.35 ms. Recursive least squares (RLS) maintained a global inverse covariance matrix and ran faster at 5.14 ms.
3. **Training order.** In a floating-point stress test with 2,048 windows, the compact model fell from 85.30% with mixed examples to 82.40% with examples grouped by participant. A 128-example replay buffer recovered part of the loss, reaching 83.41%.

[Updates](../versions/v14/stream14.c) · [Correction rules](../versions/v14/online14.py) · [All sizes](../versions/v14/results/summary14.csv) · [Paired results](../versions/v14/results/pairs14.csv) · [Frequent snapshots](../versions/v14/results/recursive14.csv) · [Order stress test](../versions/v14/results/orders14.csv)

## V15 · Grow contacts online without solving linear systems

V14 exposed two problems. Without ridge correction, the model struggled on small training sets. Fixed wiring saved training time but prevented structural adaptation as new samples arrived. V15 addresses both in the same experiment.

First consider the wide three-pass variant (`h3`), followed by the compact three-pass variant (`mini3`) developed after ablation tests. Both learn without invoking ridge regression or RLS.

1. **Request feedback selectively.** Each region tracks how often a large correction was needed, grouped by local class prediction and wake state. It decides whether to request the shared residual before seeing it on the current pass. Periodic probes keep the estimate current. A region still contributes its forward prediction when it skips a request.
2. **Maintain fast and slow weights.** Fast weights track recent errors. Slow weights accumulate learning across batches and supply the deployed model. New contacts use their own age so earlier batches do not dilute their initial updates.
3. **Grow within a budget.** Each region starts with eight root contacts and retains up to twelve. A new contact requires a live parent. Weak leaves can be removed. A newborn contact must receive training before it appears in a snapshot.
4. **Apply a local correction.** The three-pass variant (`h3`) runs three shared feedback passes per batch, then allocates part of the final residual to each region for a local correction. Training still uses labels, a shared six-component error and total feature energy. It avoids linear system solves and per-example inverse covariance updates.

### Fixed at 768 windows across 100 additional training seeds

Two groups of 40 and 60 seeds supplemented the original 20. The table pairs models on the same training subsets and scores their fixed-point predictions. Two files cover different methods on the first 40 seeds, so each method contributes 40 results. A third file contains the remaining 60. The variants were compared during development, so the choice of the main model may reflect these results. All runs still use the same test participants.

| Method | Balanced accuracy | Reached 84% | Reached 85% | Active contacts/window |
|---|---:|---:|---:|---:|
| V14 compact without ridge correction | 83.68% | 31/100 | 3/100 | 17.08 |
| V14 compact | 84.45% | 68/100 | 21/100 | 17.08 |
| RLS on V14 compact wiring | 84.93% | 91/100 | 49/100 | 17.08 |
| V15, one feedback pass | 84.59% | 70/100 | 36/100 | 28.86 |
| V15, two feedback passes | 84.91% | 80/100 | 50/100 | 28.82 |
| **V15, three feedback passes** | **85.14%** | **88/100** | **57/100** | **28.93** |
| V15, three passes without the final local correction | 84.98% | 87/100 | 52/100 | 28.87 |
| Full-feature RLS | 87.69% | 100/100 | 100/100 | 140 |
| Full-feature incremental ridge | 88.37% | 100/100 | 100/100 | 140 |

Three-pass V15 scored 1.45 percentage points above V14 compact without ridge correction and 0.69 points above V14 compact with correction. Its mean exceeded that of RLS on the V14 wiring, although it reached 84% less often. Compared with full-feature incremental ridge, three-pass V15 enabled 79.3% fewer contacts at a cost of 3.24 percentage points. V15 also reuses an average of 7.32 gated statistics per window. The validation code caches all candidate features. Contact counts alone cannot establish CPU speedup or energy savings.

Across [nine training sizes](../versions/v15/more15.py), requiring at least 80 of these 100 runs to reach 84% yields a first qualifying size of 768 windows for three-pass V15, 1,024 for V14 compact, 512 for V13 wide and 256 for full-feature incremental ridge. At 2,048 windows, three-pass V15 averages **86.21%**, with 93/100 runs reaching 85%. V14 compact averages 85.30%, V13 wide 85.56% and full-feature incremental ridge 89.13%.

[Seeds 1–25](../versions/v15/results/fresh15_0.csv) · [26–50](../versions/v15/results/fresh15_25.csv) · [51–75](../versions/v15/results/fresh15_50.csv) · [76–100](../versions/v15/results/fresh15_75.csv)

### Which mechanisms helped?

Across the original 20 seeds at 768 windows, three-pass V15 averaged 85.25%, with 19/20 runs reaching 84%. By this point an average of 27 contacts had been added and seven removed. Each comparison below changes one setting.

- Removing slow memory reduced mean balanced accuracy to **82.26%**, with just 1/20 reaching the target. This had the largest effect among the three changes.
- Keeping only root contacts still achieved 85.19%, reducing active contacts from 28.90 to 19.54 per window. Growth contributed little to accuracy at this size.
- Disabling selective feedback requests raised mean balanced accuracy to 85.61%. Filtering skipped 23.7% of possible requests but sometimes missed useful feedback. Communication energy needs a separate measurement.

**Training order remains a risk.** The experiment kept the first 128 windows in place and grouped the remaining examples by participant. Using the same 2,048 windows, the three-pass model fell from 86.36% in mixed order to 83.44% in grouped order. Runs reaching 84% dropped from 20/20 to 5/20. Comparing only the first 768 windows after reordering would also change which samples were present, so the full set gives a cleaner test of order.

[Variants](../versions/v15/methods15.py) · [Weight updates and growth](../versions/v15/local15.c) · [Fixed-point tests](../versions/v15/run15.py) · [Initial three-pass runs](../versions/v15/results/raw15_alt.csv) · [Ablations](../versions/v15/results/raw15_last.csv) · [Order test](../versions/v15/results/raw15_blocked.csv) · [40 additional seeds, controls](../versions/v15/results/raw15_confirm.csv) · [Same 40 seeds, variants](../versions/v15/results/raw15_compare.csv) · [60 further seeds](../versions/v15/results/raw15_hold.csv)

### Follow-up experiment · Nine contacts per region

The ablations prompted a smaller variant, `mini3`. It caps each region at nine contacts instead of twelve and lowers the threshold for requesting feedback. Both settings changed, so this comparison cannot attribute the outcome to the smaller budget alone.

On the same 100 additional training seeds, the compact three-pass variant reached **85.39%** mean balanced accuracy at 768 windows, with 97/100 runs reaching 84% and 21.97 active contacts per window. Removing slow memory dropped the mean to 81.92%. Removing growth and candidate evaluation still yielded 85.34%, disabling request filtering yielded 85.40% and removing the final local correction yielded 85.28%. At 2,048 windows the full compact variant averaged 86.53%, with 99/100 reaching 85%.

After fixing the variants, a further 60 training seeds were sampled with no overlap with the previous 120. The test participants remained the same. This table uses **only the final 60 seeds**, with 768 training windows each.

| Method | Balanced accuracy | Reached 84% | Active contacts/window |
|---|---:|---:|---:|
| V15, root contacts only | 85.16% | 53/60 | 19.54 |
| V15, up to nine contacts per region, three passes | 85.23% | 55/60 | 21.98 |
| V15, up to twelve contacts per region, three passes | 85.13% | 53/60 | 28.85 |
| V14 compact | 84.44% | 42/60 | 17.10 |
| Full-feature incremental ridge | 88.32% | 60/60 | 140 |

[Follow-up protocol](../versions/v15/limit15.py) · [Final 60 seeds](../versions/v15/results/limits15_D.csv) · [Timings](../versions/v15/results/limits15_ms.csv) · [Power](../versions/v15/results/limits15_power.csv) · [Summary](../versions/v15/results/limits15.csv)

**Training order is still a major weakness.** A dedicated test kept each of the 100 additional training subsets fixed at 768 windows, preserving the first 128 and grouping only the remaining 640 by participant. Compact three-pass V15 fell from 85.39% to 83.68%. Its success count at 84% dropped from 97/100 to 38/100. The paired 95% interval for the mean change was −1.88 to −1.54 percentage points. Full-feature incremental ridge and both RLS methods retained their scores. On the original 20 seeds at 2,048 windows, compact three-pass V15 fell from 86.48% to 83.62%, with just 6/20 reaching 84%.

[Compact protocol](../versions/v15/finish15.py) · [100 reruns, seeds 1–25](../versions/v15/results/check15_0.csv) · [26–50](../versions/v15/results/check15_25.csv) · [51–75](../versions/v15/results/check15_50.csv) · [76–100](../versions/v15/results/check15_75.csv) · [Reordering 768 windows](../versions/v15/results/ordered15.csv) · [Reordering 2,048 windows](../versions/v15/results/compact15.csv)

### Final comparison · Training time and estimated inference power

All rows use 768 windows and seven snapshots. Accuracy comes from the **100 additional training seeds**. Timing and circuit replay use the **original 20 seeds**. The final timing run interleaves methods for nine repetitions per seed after warm-up, then reports the median of per-seed medians. Power estimates cover fixed-point inference after training.

| Method | Balanced accuracy | Cumulative training time | Estimated inference power |
|---|---:|---:|---:|
| V13 wide retrained | 85.16% | 23.36 ms | 2.683 µW |
| V14 compact | 84.45% | 2.78 ms | 2.526 µW |
| RLS on V14 compact wiring | 84.93% | 2.23 ms | 2.526 µW |
| V15 wide, three passes | 85.14% | 3.09 ms | 4.091 µW |
| V15 compact, two passes | 85.07% | 2.69 ms | 3.305 µW |
| **V15 compact, three passes** | **85.39%** | **3.02 ms** | **3.305 µW** |
| Full-feature incremental ridge | 88.37% | 4.89 ms | 13.099 µW |

At 768 windows, compact three-pass V15 used **38.2% less cumulative training time** and **74.8% less estimated inference power** than full-feature incremental ridge, scoring 2.98 percentage points lower. Relative to V14 compact, it gained 0.94 points while taking 8.8% longer and using 30.8% more estimated inference power.

When training stops at the first qualifying size, full-feature incremental ridge needs just 256 windows and 2.19 ms. Compact three-pass V15 needs 768 windows and 3.02 ms. Mean balanced accuracy differs by about 0.02 percentage points at those sizes. V15’s main advantage here is deploying a smaller set of local circuits. Learning from few examples and handling shifts in training order remain challenges.

[Final results](../versions/v15/results/final15.csv) · [Final timings](../versions/v15/results/compare15_ms.csv) · [Power calculation](../versions/v15/report15.py) · [Paired comparisons](../versions/v15/results/delta15.csv) · [Earlier wide-model benchmark](../versions/v15/results/summary15.csv)

## Next experiments

- Freeze the variants and evaluate on new participants or a different device. Report per-person results and separate variation in training subsets from generalization to new people.
- Give local updates, RLS and incremental ridge the same contacts, gated statistics, training order and snapshot schedule. Measure the separate costs of slow memory, contact growth and feedback filtering.
- Replay idle periods from continuous wear. Measure wake-up latency, restoration energy, peak memory and bus traffic on hardware. Separate training from inference and compare with both always-on and scheduled whole-block shutdown.
