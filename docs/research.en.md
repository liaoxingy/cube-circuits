# How the cube began

[中文](research.md) · English · [Overview](../README.en.md)

## Could we find a rule by selecting a circuit?

Imagine a cube with n evenly spaced inputs on its top face. Divide each value into four parts. Send one part a step north, one east, one south and one west. Wires can then turn, move sideways or descend. A wire turns at a wall. When two wires from different inputs meet, one keeps its signal and adds a fraction of it to the other. The fraction decreases with distance from the donor's origin. All paths eventually feed a single output at the bottom.

Suppose a signal of 0.8 meets a signal of −0.1 four units from the donor's origin. The donor keeps 0.8. The receiver now carries −0.1 + 0.8 / 4 = 0.1.

The proposed learning rule was simple. Pick a few examples with known answers. Draw random circuits until one answers all the examples correctly, then freeze the wiring. **If the dimension of the target subspace fits within the number of inputs, will this circuit also answer unseen questions correctly?**

This describes the v1 thought experiment. [V2](../versions/v2/) is the earliest executable implementation in the archive. It uses nine inputs, directs injections from earlier to later wires, and bounds sideways travel to guarantee arrival. Try changing two values in the [interactive demonstration](../origin.html?lang=en).

## Why counting dimensions falls short

With input-independent paths, decay coefficients and contact order, splitting, scaling, adding and collecting are linear operations. The entire circuit reduces to a single inner product `y = wᵀx`. Geometry affects which weights can be realized. With lossless paths and nonnegative injections alone, even subtraction is out of reach.

Consider two rules, `x₁ + x₂` and `x₁ + 2x₂`. They agree on both `(1,0)` and `(2,0)`, but disagree on `(0,1)`. The first two examples cover only one direction.

If the target and the candidate are both linear on a subspace, the inputs span it, and the fit is exact and noiseless, agreement extends to every linear combination of the examples. Finding a circuit that realizes the target is a separate challenge. For multiplication, every single-input probe can return zero. Those probes tell us nothing about the product when both inputs are active. This motivated mixed-input tests and nonlinear interactions.

## From a drawing to experiments

| Question | Test | Observation |
|---|---|---|
| Does placement matter? Can we avoid routing along the floor? | Activate one input at a time to measure effective weights. Read the last downward step directly. | Position affects contact opportunities. Lossless collection allows equivalent paths to be removed. |
| Can feedback multiply? | Compare additive returns, error correction and multiplicative modulation. | Additive returns affect stability but preserve linearity. Input-dependent modulation can create cross terms. |
| What do memory and frequency features contribute? | Reintroduce old targets and remove memory, frequency features and wiring choices separately. | Reusing parameters can speed recovery. Oscillatory targets are sensitive to the representation. |
| Does fewer operations mean smaller circuits? | Require bit-exact outputs, then let alternatives independently select their cheapest implementation. | Reused intermediates can save gates. Direct evaluation often wins when available. |
| Can each input select the work it needs? | Introduce competition, sleep, wake-up and restoration on sensor data. | Fewer contacts run, with extra control and restoration costs. Leakage dominates at low rates. |
| Can a circuit learn as examples arrive? | Compare retraining, incremental statistics, recursive least squares and local updates. Remove memory, request filtering and growth separately. | The v15 local path avoids matrix solves. It still uses shared labels and error signals. Slow memory has stronger support than expanding the candidate bank. |

Read [v2–v7](early.en.md), [v8–v11](learning.en.md) and [v12–v15](online.en.md) in order. The early models simulate paths on a three-dimensional lattice. The later activity classifiers use sensor channels as regions and temporal differences, curvature and cross-channel operations as contacts. Those experiments leave the contribution of physical geometry open.

## Experiments worth running next

1. **Isolate topology.** Match node count, operations, active budget and readout across 3D, planar and random wiring. Count nominations, selections and updates per node to distinguish unreachable nodes from rejected candidates. Increase capacity at a fixed active budget and measure per-person accuracy, communication distance and latency.
2. **Test on untouched participants.** Select all settings and thresholds inside the training cohort, freeze code and budgets, and evaluate once on new people or another device. Separate participant uncertainty from variation across sampled training sets.
3. **Equalize the features.** Give incremental ridge, recursive least squares and local updates the same 45 contacts, gated statistics and snapshot schedule. Switch memory and search on and off independently. Report score and compute changes separately.
4. **Stress sequential learning.** Stream examples by participant and time. Predict before revealing labels, measuring forgetting, adaptation and sensitivity to late labels. Order remains a concrete risk.
5. **Instrument hardware.** Compare always-on, scheduled shutdown and regional wake-up on one device. Record training and inference joules, idle leakage and restart latency. Include memory, clock and bus costs. Current microwatt estimates cover a modeled compute block.

[Contributing](../CONTRIBUTING.md) · [Reproduction guide](reproduce.en.md)

