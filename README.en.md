# Cube Circuits

[简体中文](README.md) · **English**　｜　[Download ZIP](https://github.com/liaoxingy/cube-circuits/archive/refs/heads/main.zip) · [Reproduce the experiments](docs/reproduce.en.md) · [Contribute](CONTRIBUTING.md)

Someone hides an arithmetic rule and shows us a few examples with their answers. **Could we draw random circuits until a single one answers every example correctly, then use that same circuit on unseen problems?** That question started Cube Circuits.

## Why a cube?

Each port on the top face splits a value into four shares. Four wires take one step each, one in each compass direction. They can then move sideways or descend, turning at a wall. Two paths that cross when viewed from above can miss at different depths. A transfer requires wires from distinct ports to meet at the same point in space.

One wire keeps its signal and adds a fraction to the other. The fraction is the reciprocal of the straight-line distance from the donor’s port to the meeting. The floor sums every branch into one answer. Without contacts we get the sum of the inputs. With contacts, **changing the wiring alone can change how much each input contributes**.

![Two wires from ports 2 and 5 meet at two depths. The trace shows the first transfer and the final output.](assets/origin.en.svg)

[Follow the thought experiment and work through both wires](docs/research.en.md) · [Nine-port results](docs/early.en.md) · [Interactive demo after download](origin.html?lang=en)

## From finding a circuit to continual learning

The project now asks a more concrete question. **Can a model keep many computation paths available, activate only a few for each input, and keep learning as samples arrive?** The early experiments simulate wires on a 3D lattice. The later ones apply local computation to smartphone sensor signals.

![Balanced accuracy, active contacts, training time and estimated inference power at 768 windows](assets/results.en.svg)

## What works

On six-class [UCI HAR](https://doi.org/10.24432/C54S4K) activity recognition, V15 compact with three feedback passes (`mini3`) keeps up to nine contacts in each of five regions. **An average of 21.98 contacts run per window**, compared with 140 in the full-feature baseline. Contacts compute features such as lagged differences, curvature and cross-channel interactions. Base statistics, gates and the readout still cost work.

- **Solver-free updates.** The V15 local path maintains fast and slow weights, selectively requests feedback and performs a local correction. It needs neither a ridge solve nor a recursive least-squares (RLS) inverse covariance update. Training still uses labels and a shared error signal. [Python model](versions/v15/online15.py) · [C kernel](versions/v15/local15.c) · [Solver-blocking test](versions/v15/guard15.py)
- **Slow memory has a measurable effect.** With 768 training windows, removing it reduced mean balanced accuracy from 85.39% to 81.92% and the number of runs clearing 84% from 97/100 to 19/100. Removing growth and candidate evaluation still gave 85.34%. These runs make a stronger case for memory than for growth. [Ablations](versions/v15/results/final15.csv)
- **A smaller inference workload.** At ten windows per second the modeled compute block draws 3.305 µW, **74.8% less** than full-feature incremental ridge at 13.099 µW. With the same 768 windows and seven snapshots, cumulative CPU training time fell **38.2%** while balanced accuracy fell **2.98 percentage points**. [Paired comparisons and intervals](versions/v15/results/delta15.csv)

### Equal data or equal target?

| Protocol | Method | Windows | Balanced acc. | ≥84% | CPU fit | Est. inference |
|---|---|---:|---:|---:|---:|---:|
| Fixed size | **V15 compact ×3** | 768 | **85.39%** | **97/100** | **3.02 ms** | **3.305 µW** |
| Fixed size | Full incremental ridge | 768 | 88.37% | 100/100 | 4.89 ms | 13.099 µW |
| Fixed size | RLS on V14 wiring | 768 | 84.93% | 91/100 | 2.23 ms | 2.526 µW |
| First pass | **V15 compact ×3** | 768 | **85.39%** | **97/100** | **3.02 ms** | **3.305 µW** |
| First pass | Full incremental ridge | 256 | 85.41% | 91/100 | 2.19 ms | 13.099 µW |

First pass means the smallest of nine tested training sizes where at least 80 of 100 training draws reach 84% balanced accuracy. At that target, incremental ridge uses one third as many training windows and finishes sooner. It is a strong choice when labels are scarce. RLS on V14 wiring also remains competitive on both training time and estimated inference power.

**Reading the results.** Balanced accuracy averages recall over the six classes. The 100 training draws share 2,947 test windows from the same nine held-out participants. A further 60 training draws yielded 85.23% with 55/60 passes. Timing and circuit replay use the original 20 seeds. Training time was measured on a single CPU thread. Inference power is modeled using SKY130 HD cells, 18-bit fixed point, 1.8 V and 25 °C, including sleep and restoration. The estimate excludes full memory, global routing and sensors. Silicon, system power and training energy remain unmeasured.

[Final table](versions/v15/results/final15.csv) · [60 additional draws](versions/v15/results/last15.csv) · [Raw timings](versions/v15/results/compare15_ms.csv) · [Frequency sweep](versions/v15/results/cpu15.csv) · [Detailed interpretation](docs/online.en.md)

## Evolution

| Stage | What changed | Code and results |
|---|---|---|
| [The original question](docs/research.en.md) | Four-way splitting, one-way distance decay and a common output. When does a fixed circuit generalize? | V1 survives as a concept. The original runnable package was unavailable. |
| [Computing at intersections](docs/early.en.md) | Additive feedback, multiplicative modulation, memory and frequency mixing, followed by reuse and bit-exact circuit comparisons. | [v2](versions/v2/) · [v3](versions/v3/) · [v4](versions/v4/) · [v5](versions/v5/) · [v6](versions/v6/) · [v7](versions/v7/) |
| [Choosing contacts](docs/learning.en.md) | Comparisons with MLP, XGBoost and ridge on activity, gas sensors and handwritten digits. Cascaded readouts, growth and costs for maintaining nodes. | [v8](versions/v8/) · [v9](versions/v9/) · [v10](versions/v10/) · [v11](versions/v11/) |
| [When to compute and how to learn](docs/online.en.md) | Input-dependent wake-up, sleep levels and online updates. The local path eventually drops ridge correction. | [v12](versions/v12/) · [v13](versions/v13/) · [v14](versions/v14/) · [v15](versions/v15/) |

## Three ways to start

1. **Trace a contact.** Download and extract the entire repository. Open [origin.html](origin.html) in a browser and choose English. Adjust two inputs and one contact gain to see the receiver and total output change.
2. **Compare results.** Open [index.html](index.html). Switch baselines, sample budgets and inference rates. Both entry points are bilingual and work offline. They link to the original Chinese-language labs. GitHub's file viewer displays source, so open the files locally.
3. **Check the numbers.** Run the following from the repository root. The first command uses only the Python 3.9+ standard library. The second requires Node.js. See the [reproduction guide](docs/reproduce.en.md) for full setup and training commands.

```sh
python tools/check.py --hashes
node versions/v2/test.js
```

## What still fails

- **Training order.** With the same 768 windows, leave the first 128 in place and group the remaining 640 by participant. Compact V15 falls from 85.39% to 83.68% and from 97 passes to 38. [Order experiment](versions/v15/results/ordered15.csv)
- **Attribution to 3D geometry.** The later models organize time and channels into local regions. A fair test still needs matched reachability, active budgets and readouts across 3D, planar and random graphs. More candidate nodes have yet to show a reliable capacity benefit.
- **External validity.** Multiple versions reused the official test split. New training seeds do not introduce new test participants. Freeze the configuration and test on new people, devices and continuous streams, then measure a physical implementation.

We welcome [experiments](docs/research.en.md) on matched readouts, order robustness and hardware power. Open an [issue](https://github.com/liaoxingy/cube-circuits/issues) or contact [yangziyu537@gmail.com](mailto:yangziyu537@gmail.com).

[@liaoxingy](https://github.com/liaoxingy) proposed the original concept and directed the design iterations. AI tools assisted with implementation, experiments, verification and documentation. [Project license](LICENSE) · [Data and third-party notices](NOTICE.md)

