# Reproduction guide · V2–V15

[中文](reproduce.md) · English

**To explore a demo**, open the finished HTML file whose name begins with 立方体 in the version directory. These historical pages are in Chinese with the data embedded. Files named `layout.html`, `page.html` or `report*.html` are build templates.

**To check the numbers**, start with the 20 training draws below. **To rerun experiments**, first make a separate copy of the repository. Some checks and builds rewrite summary tables under `results/`. Retraining can also overwrite individual observations and timings. Keep the original copy for comparison.

## Start with the final comparison

From the root of a clean checkout, the first command uses only Python 3.9+ standard library modules. The second uses only Node.js. The checksum manifest covers the files under `versions/`. [Source archive IDs](source-packages.csv) refer to the original ZIP files before extraction. The historical archive manifests are replaced by the repository-level manifest. The duplicate V10 ZIP inside V11 is omitted. V8–V10's packaging scripts skip existing self-contained pages and checksum manifests when rebuilding.

```sh
python tools/check.py --hashes
node tests/lab.js
```

The first table is the final 100-draw comparison. The second checks a separate batch of 60 training draws and its earlier timing series. Keep batches separate. To regenerate the two static charts and the offline explorer's data, run `python tools/results.py`. The verifiers check the data independently of the graphical display.

## V15 · Replay the compact model

Use a copy, with the Python environment and compiler described below. The first three steps after dependency installation validate archived values and build the HTML. The last two commands compile C code, compare recursive updates with direct solutions and replay the local paths with solver entry points disabled. The historical baseline implementations still use solvers.

```sh
cd versions/v15
python -m pip install -r requirements.txt
python verify15.py
python guard15.py
python build15.py release --zip
python verify15.py --runtime
python guard15.py --runtime
```

The columns `ba` and `hits` in [final15.csv](../versions/v15/results/final15.csv) use 100 training draws. `old` and `oldHits` use the original 20. `stream` and `once` are cumulative and final-only fit times in milliseconds. Columns named by rates give modeled µW. For the ten main methods, `target=True` selects the smallest passing size. The four removals use a fixed 768 windows. In [delta15.csv](../versions/v15/results/delta15.csv), `same=1` holds training size fixed. `same=0` compares first passing sizes. The BA difference is in percentage points. Other differences are relative percentages.

<details><summary>Regenerate the preset configurations and cost tables in PowerShell</summary>

Run from `versions/v15`. Time one batch at a time on an idle machine. The earlier option search is separate. Follow [the version notes](../versions/v15/README.md) for exploratory runs.

```powershell
$env:OPENBLAS_NUM_THREADS = "1"
$env:OMP_NUM_THREADS = "1"
$env:MKL_NUM_THREADS = "1"
python fused14.py
foreach ($tag in @('0','5','10','15','alt','last','confirm','compare','hold','blocked','order')) { python run15.py $tag }
foreach ($start in 0,25,50,75) { python more15.py $start }
python bench15.py time
foreach ($start in 0,5,10,15) { python bill15.py $start }
python tables15.py
foreach ($tag in @('A','B','C','D','time','power','summary')) { python limit15.py $tag }
python finish15.py ordered
foreach ($start in 0,25,50,75) { python finish15.py $start }
python finish15.py time
python finish15.py bill
foreach ($start in 0,25,50,75) { python order15.py $start }
python order15.py
python report15.py
python guard15.py
python build15.py release --zip
```

</details>

## Check V14 with the Python standard library

Run this in a Python interpreter at the repository root. It filters the [per-seed records](../versions/v14/results/detail14.csv) to two methods in the main timing run at 768 windows. The outputs are mean balanced accuracy, the number of seeds reaching 84%, and median cumulative fit time through the seventh model update.

```python
import csv
from statistics import mean, median

with open("versions/v14/results/detail14.csv", encoding="utf-8-sig", newline="") as f:
    rows = list(csv.DictReader(f))

for key in ("compact", "share"):
    runs = [r for r in rows
            if r["batch"] == "main" and r["k"] == key and r["n"] == "768"]
    assert len({r["seed"] for r in runs}) == len(runs) == 20
    ba = [float(r["ba"]) for r in runs]
    fit = median(float(r["stream"]) for r in runs)
    print(key, f"{mean(ba):.2%}", sum(x >= .84 for x in ba), f"{fit:.2f} ms")
```

```text
compact 84.51% 17 3.29 ms
share 85.03% 18 27.85 ms
```

`compact` is V14 compact. `share` is V13 wide timed again in this experiment. Keep the `second` timing run separate. Compare `stream` with `stream` for cumulative time and `cold` with `cold` for one release. Both models pass the 16/20 criterion, with a gap of about 0.52 percentage points in mean accuracy.

## Reference environment

The recorded environment used Windows x64, an Intel Core i7-12650H, Node.js 24.21.0 and Python 3.9.9. V2–V7 use Node.js built-ins. The optional V3 audit also needs NumPy. V8–V15 share [the same pinned dependencies](../versions/v8/requirements.txt). To set up an isolated environment in PowerShell, start at the repository root. If the `py` launcher is unavailable, replace `py -3.9` on the first line with your Python 3.9 executable.

```powershell
py -3.9 -m venv .venv
$env:Path = "$(Resolve-Path .venv/Scripts);$env:Path"
$env:PYTHONUTF8 = "1"
$env:OPENBLAS_NUM_THREADS = "1"
$env:OMP_NUM_THREADS = "1"
$env:MKL_NUM_THREADS = "1"
python -m pip install -r versions/v8/requirements.txt
python -m pip check
python --version
node --version
```

These environment variables apply to the current terminal. Leave assertions enabled. Running `python -O` skips checks. Once dependencies are installed, the included data support offline runs. The following V14 archive check and rebuild produce a Chinese HTML file and ZIP with a checksum manifest without a C compiler.

```powershell
Push-Location versions/v14
python verify14.py
python build14.py release --zip
Pop-Location
```

Within these releases, native V13 timings and the C training paths in V14 and V15 require a compiler. The reference build used Visual Studio 2022 Build Tools x64 with MSVC 14.44. Use an x64 developer shell. The scripts compile on demand. There is a GCC path on other systems, but cross-platform timings remain unverified. V14 can reuse libraries in `tmp/`. After editing C sources, run from a copy free of previous build products.

## V2–V7 · Routing, fitting and circuits

The first column links to the working directory for each release. **Choose one version and run its commands inside that directory.** To check the archive, run the numerical checks and then the two lines below the table. To recreate the data, run the last column first, then repeat the checks and build.

| Version | Numerical checks | Regenerate data in the order shown |
| --- | --- | --- |
| [V2](../versions/v2/) | `node test.js` | `node experiments.js`<br>`node timing.js` |
| [V3](../versions/v3/) | `node test.js`<br>`node predict.js 0.42 -0.30`<br>`python audit.py` (optional) | `node bench.js` |
| [V4](../versions/v4/) | `node test.js` | `node bench.js results`<br>`node isolate.js results` |
| [V5](../versions/v5/) | `node test.js`<br>`node test5.js` | `node benchmark.js results`<br>`node spatial.js results` |
| [V6](../versions/v6/) | `node test.js` | `node measure.js results 32`<br>`node summarize.js results` |
| [V7](../versions/v7/) | `node verify.js` | See the circuit replay below |

```sh
node build.js rebuilt.html
node test-ui.js rebuilt.html
```

`rebuilt.html` is the new page. The UI tests exercise the packaged scripts in a simulated DOM. Inspect fonts, layout and rendering separately in a browser.

- The frozen V3 prediction is about `1.35587396`. Its audit checks an independent least-squares solution on 1,024 held-out points. V5’s `test.js` covers the retained V4 features and `test5.js` covers mixing and routing. To refresh the inherited V4 tables too, first run the V4 data commands inside V5.
- The V6 page needs 32 trials of each of six tasks. If you wrote V6 results to `reproduced`, follow with `node summarize.js reproduced`, `node test.js reproduced` and `node build.js rebuilt.html reproduced`. V2–V5 build their pages from the local `results/` directory.

### V7 gate-level replay

[V7’s base directory](../versions/v7/base/) contains V6 candidates and weights. For fresh training, run `node measure.js results 32` in `base/` and return to `versions/v7/`. The two `measure.js` calls evaluate the original and extra-register configurations. Change both worker counts from `5` to `1` if memory is limited.

```sh
node fixed.js
node measure.js 5
node measure.js 5 --stage
node report.js
node netlists.js
node verify.js
node build.js rebuilt.html
node test-ui.js rebuilt.html
```

`verify.js` checks 15 netlists and 480 test vectors. For optional functional simulation with Icarus Verilog, run these commands inside any [example](../versions/v7/examples/) directory containing `infer.v` and `tb.v`.

```sh
iverilog -g2012 -s tb -o sim ../cells.v infer.v tb.v
vvp sim
```

## V8–V14 · Verify and package

Enter the directory in the first column, run the check, then run the build commands. Output goes to that version’s `release/` directory. Omit `--zip` for just the HTML report. Each ZIP includes `SHA256SUMS.txt` for its contents. Archive timestamps can vary between builds.

| Version | Record and numerical checks | Offline report, interaction tests and packaging |
| --- | --- | --- |
| [V8](../versions/v8/) | `python verify.py` | `python build.py release --zip`<br>`node check-ui.js release` |
| [V9](../versions/v9/) | `python verify.py` | `python build.py release --zip` |
| [V10](../versions/v10/) | `python verify.py` | `python build.py release --zip` |
| [V11](../versions/v11/) | `python verify11.py` | `python build11.py release --zip` |
| [V12](../versions/v12/) | `python verify12.py` | `python build12.py release --zip` |
| [V13](../versions/v13/) | `python verify13.py` | `python build13.py release --zip` |
| [V14](../versions/v14/) | `python verify14.py` | `python build14.py release --zip` |

Verification coverage varies by release.

- V8 refits 33 configurations and checks 1,260 sample-threshold records. V9 refits 38 cases. Its build compares 720 page predictions with Python.
- V10 checks growth histories, fixed-point arithmetic and 17 circuit replays. V11 checks 480 histories, 240 baseline comparisons before and after optimization, and 13 circuit replays.
- V12 compares conditional execution with computing everything and masking outputs. It replays 16 original and seven calibrated gate estimates. V13 checks sleep counters, restoration of bit-packed weights, window order and power scenarios.
- V14 checks stored records by default. `python verify14.py --runtime` compiles the training kernels, samples the first seed, checks fixed-point predictions at 768 windows and replays nine circuit cases. `python verify14.py --runtime --full` extends training checks to 20 seeds, nine sizes and 23 configurations for 4,140 combinations. Even the full check reuses existing timing tables.

## Recreate input matrices from UCI archives

This step is optional. V8 includes nine processed matrices. V9 uses the three 100-dimensional files. V10–V15 use only `har100.npz`. For an independent preprocessing check, place all three original ZIPs in `versions/v8/downloads/` with the names below. Keep them compressed.

| Source | Archive name | Split and transformation |
| --- | --- | --- |
| [UCI HAR](https://doi.org/10.24432/C54S4K) | `human+activity+recognition+using+smartphones.zip` | Official subject split, evenly spaced samples from five time-domain channels |
| [Gas Sensor Array Drift](https://doi.org/10.24432/C5RP6W) | `gas+sensor+array+drift+dataset.zip` | Train on batches 1–7 and test on 8–10, with evenly spaced selections from 128 columns |
| [Semeion Handwritten Digit](https://doi.org/10.24432/C5SC8V) | `semeion+handwritten+digit.zip` | Block averages of 16×16 images, stratified 25% holdout with seed 892 |

Run the following from `versions/v8/`. The [preprocessing script](../versions/v8/prepare.py) checks the SHA-256 of each source archive. If validation fails, check the expected filename, whether the archive was repacked and which dataset version was downloaded. See the [V8 notes](../versions/v8/README.md) for attribution and [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) notices.

```sh
python prepare.py downloads
```

Each `data/*.npz` contains `X`, `y`, `train`, `test`, `shape` and `group`. Compare the arrays individually. To propagate rebuilt inputs in the working copy, copy `har100.npz` into each `data/` directory in V9–V15. Copy `gas100.npz` and `digit100.npz` into V9’s `data/` as well. Each release reads its own local files. Keep the `previous/` reference records in V13–V15 for cross-version checks.

## Full retraining and timing

Start from intact version directories, keeping the existing `results/` folder. Run the entire block for a chosen version in order. In V12–V14, the four ranges from `0 5` through `15 20` are half-open seed index ranges. All four are needed for aggregation. Run one job at a time in each directory to avoid sharing scratch files or distorting timings.

<details>
<summary>V8 · Time-domain ablations and operator estimates</summary>

Follow each `energy.py` command with the matching Node.js replay. Synthetic tasks reuse the earlier frequency candidates in `source/reference.json`.

```sh
node source/synthetic.js
python ablate.py
python study.py
python temporal.py
python subjects.py
python subjects.py eco
python energy.py
node hardware/evaluate.js
python energy.py 75
node hardware/evaluate.js 75
python energy.py 80
node hardware/evaluate.js 80
python build.py release --zip
python verify.py
node check-ui.js release
```

</details>

<details>
<summary>V9 · Weighting, layered selection and early exit</summary>

`fresh` uses a second set of seeds. `cv` splits subjects within the training pool.

```sh
python weights.py
python weights.py fresh
python real.py
python slices.py
python slices.py cv
python controls.py
python cascade.py
python cascade.py cv
python verify.py
python build.py release --zip
```

</details>

<details>
<summary>V10 · Local growth, layouts and extra draws</summary>

The three `measure.py` runs share a scratch file and cover the main, layout and extra configurations in turn.

```sh
python study10.py
python study10.py cv
python measure.py
python study10.py spatial
python study10.py spatial cv
python measure.py spatial
python study10.py more
python study10.py more cv
python measure.py more
python confirm.py
python confirm.py more
python timing.py
python summary10.py
python verify.py
python build.py release --zip
```

</details>

<details>
<summary>V11 · Node costs, paired timings and accuracy matching</summary>

`fine11.py` retimes the approximate accuracy matches independently. Keep these times separate from the main experiment.

```sh
python pilot11.py
python bench11.py power audit holdout
python replay11.py
python bench11.py time time1 time2
python summary11.py
python fine11.py
python verify11.py
python build11.py release --zip
```

</details>

<details>
<summary>V12 · Dynamic wake-up and readout calibration</summary>

Generate original records before running `tune12.py` and `adjust12.py`. The build recalculates paired intervals.

```sh
python pilot12.py
python run12.py cv
python run12.py 0 5
python run12.py 5 10
python run12.py 10 15
python run12.py 15 20
python time12.py
python summary12.py
python tune12.py
python adjust12.py 0 5
python adjust12.py 5 10
python adjust12.py 10 15
python adjust12.py 15 20
python adjust12.py time
python matched12.py
python verify12.py
python build12.py release --zip
```

</details>

<details>
<summary>V13 · Sleep states, native kernels and scenarios</summary>

`native13.py --time` requires a compiler. `periodic13.py` evaluates the separate case of known input intervals.

```sh
python pilot13.py
python run13.py cv
python run13.py 0 5
python run13.py 5 10
python run13.py 10 15
python run13.py 15 20
python timing13.py matched grid
python native13.py --time
python summary13.py
python scenarios13.py
python periodic13.py
python verify13.py
python build13.py release --zip
```

</details>

<details>
<summary>V14 · Local updates, order stress, ablations and recursive baselines</summary>

This workflow needs a C compiler. `cadence14.py` and `recursive14.py` compare update frequencies.

```sh
python fused14.py
python pilot14.py
python pilot14b.py
python pilot14c.py
python run14.py 0 5
python run14.py 5 10
python run14.py 10 15
python run14.py 15 20
python stress14.py cv
python stress14.py
python timing14.py stream 7
python timing14.py cold 7
python timing14.py plain 3
python extras14.py 0 5
python extras14.py 5 10
python extras14.py 10 15
python extras14.py 15 20
python extras14.py stress
python extra_time14.py
python cadence14.py
python recursive14.py
python analysis14.py
python verify14.py --runtime --full
python build14.py release --zip
```

</details>

## Interpreting a rerun

1. Check exit codes and assertions first. Match individual records by method, sample count, seed and applicable fold or batch. Compare scores and operation counts before summaries. Floating-point and math-library differences can change decisions near a threshold. Record the environment, configuration and first discrepancy if a check fails.
2. Adjacent HAR windows overlap. Training draws reuse the same test subjects. A first passing size only identifies a tested checkpoint. Report grouped validation separately from the official test split.
3. Timings depend on hardware, load and compiler. Remeasure controls in the same timing run. Inference power is modeled. V12 adds detailed switching costs. V13–V15 model deep sleep and restoration. For comparisons, prefer baselines reevaluated within the same report. Training energy and device battery life were not measured.
