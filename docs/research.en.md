# Why put an arithmetic problem inside a cube?

[中文](research.md) · English · [Overview](../README.en.md) · [Nine-port experiments](early.en.md)

## The original question

Someone has a rule for turning several numbers into one answer. They show us a few examples and keep the rule hidden. Suppose we build a collection of boxes with different wiring inside. Every box obeys the same simple instructions. A signal follows its wire and can affect another wire only where the two meet. **Could a few examples pick out a box that also answers new questions correctly?**

The original conjecture went further. With `n` input ports, suppose the inputs of interest lie in a subspace of dimension at most `n`. Would finding one circuit that fits several examples suffice to recover the rule? That raises three questions. How does one box compute an answer? How do we select one box out of many? When can we trust the selected box on unseen inputs?

We start with the **v1 thought experiment**. The first executable record is the [nine-port v2 implementation](../versions/v2/cube.js). We separate the original proposal from the conventions added to run it, then trace a circuit anyone can rebuild.

## Why a cube?

Look down at an `n × n` top face with `n` evenly spaced input ports. Each port splits its value four ways, sending one share north, one east, one south and one west. If all four wires then dropped straight down without meeting another wire, collecting the four shares from each port would simply give the sum of the inputs. **For the wiring to change the answer, signals need opportunities to meet, and the location of a meeting has to matter.** The cube gives both ideas a precise meaning.

- **Two horizontal axes determine which ports can reach one another.** Each value gets four chances to spread into different neighborhoods. The spacing of the ports and the turns available to each branch affect their chances of meeting.
- **Depth lets two paths cross in a drawing and miss each other in space.** Seen from above, two paths both pass through `(3,4)`. If one passes at depth 2 and the other at depth 3, they miss. If both visit `(3,4,3)`, they meet there. With successive layers, two wires can also meet, separate and meet again.
- **Distance from the donor’s port sets the strength of a transfer.** A wire can take a long detour and still come close to its own port. With reciprocal straight-line distance, one nearby meeting can matter more than several distant ones. Redrawing a path can change both who interacts and how strongly.
- **The walls and the floor have different jobs.** Side walls turn outward-bound wires back into the cube, changing contact opportunities near the edge. The floor brings every branch to a single output. A known answer for the whole problem is enough to compare circuits. No one needs to supply a target for each internal contact.

A cube starts us with equal numbers of grid steps along all three axes and a common unit of length. We can hold the shape fixed, redraw the paths inside and observe how the answer changes. A rectangular box would work too. Whether this geometry improves on a plane or another wiring scheme is an experimental question.

## One computation in v1

1. **Load the inputs.** Put `n` evenly spaced ports on the top and a single output on the bottom. Feed `x₁, …, xₙ` into their respective ports together. Clear the signals between examples and keep the wiring.
2. **Split each input four ways.** With the equal split used in the early implementation, each wire from port `i` carries `xᵢ / 4`. Take a first step of one unit east, south, west or north, one wire in each direction. An input of 8 starts four branches at 2 each.
3. **Extend the wires.** From the second step onward a wire can travel horizontally in any of the four directions or descend. It cannot climb. At a side wall, turn. Draw these random routes when constructing the circuit. Merely walking a step leaves the signal unchanged.
4. **Add a contribution at a meeting.** Suppose two wires from different ports meet and A contributes to B. Measure the straight-line distance `d` **from A’s input port to this meeting**. Divide A’s current value by `d` and add it to B. A keeps its own value. B carries the new value forward. If B later contributes to C, part of A’s influence can travel with it.
5. **Read the floor.** Collect the final values of all branches at the single output and sum them. Reaching the floor is a design requirement. Turning at walls alone still permits a path to circle forever on one layer.

```text
A leaving the meeting = A entering
B leaving the meeting = B entering + (A entering) / d
```

Try one meeting on paper. Two ports receive 8 and 4. Their eight branches would sum to 12. Let one branch from the first port contribute to a branch from the second, two units from the first port. The donor keeps 2. The receiver rises from 1 to 2. The other six branches stay the same. The sum is now **13**. That one contact adds `1/4 × 1/2 = 1/8` to the first input’s weight. The signals are numbers that can be copied, so conservation of flow does not apply.

## How examples select a circuit

Set aside unseen questions before choosing any wiring. **One circuit must answer every selection example correctly.** If circuit A solves only the first problem and circuit B only the second, neither qualifies. Choosing a fresh box for each answer would leave us without a single box to try on the next problem.

```text
Fix a set of examples with known answers. Reserve the unseen questions.
Repeat with a newly drawn circuit
    For each example, clear the signals and compute on this same circuit.
    Discard this circuit as soon as any answer is wrong.
    If every answer is right, freeze the wiring and stop searching.
Use that circuit on the reserved questions, then reveal their answers.
```

This was the original learning procedure. Each attempt replaces the entire wiring. The position of each meeting determines its contribution. If no circuit can express the target, searching for an exact fit may never terminate. A practical experiment can specify a tolerance in advance, or try a fixed number of circuits and keep the one with the smallest training error. The two criteria answer different questions.

## Follow two real wires through v2

The original question left open which wire contributes to which and how long a wire can stay on one layer. Both decisions affect the result. We use the reproducible conventions in the [v2 archive](../versions/v2/README.md). We use seed `892`, turning walls (`turn`), gain 1 and reciprocal distance.

- **Grid.** Coordinates run from 0 to 8, with `z` increasing downward. The top face has nine ports at `x,y ∈ {1,4,7}`, numbered 1 through 9 in row order. There are 36 wires.
- **Steps.** After the initial horizontal step, descend to layer 1. At each layer from 1 through 7 there is a 42% chance of a lateral step. Only if it happens is there another 42% chance of a second lateral step. Then descend. Immediate reversal within a layer is excluded. At a wall rotate clockwise until a legal direction is available. Read out at layer 8 without further contacts. Lossless collection lets us skip the last runs of wire to the output.
- **Order.** The seed sets the order in which whole wires are laid. When wires from different ports occupy the same interior grid point, the earlier wire contributes to the later one. They need not take the same number of steps to get there. Three wires from distinct ports at a point give three pairwise transfers. The full circuit has **55 contact sites and 86 directed transfers**.

![A wire from port 2 and a wire from port 5 meet at P and Q. The straight-line distance to P is the square root of 19.](../assets/origin.en.svg)

Feed `0.8` to port 2 and `−0.5` to port 5. Set the other seven inputs to zero. Follow the southbound branch A from port 2 and the westbound branch B from port 5. They were laid second and twelfth respectively, so A contributes to B at both meetings.

```text
A   (4,1,0) → (4,2,0) → (4,2,1) → (3,2,1) → (3,3,1)
            → (3,3,2) → (3,3,3) → (3,4,3) = P
B   (4,4,0) → (3,4,0) → (3,4,1) → (3,4,2) → (3,4,3) = P
```

**The first meeting.** A took 7 steps and B took 4. The distance measured straight from A’s port to P is `d = √((3−4)² + (4−1)² + (3−0)²) = √19`. B took the shorter path and is still the receiver.

| Stage | Signal on A | Signal on B |
|---|---:|---:|
| Leaving the ports | 0.8 / 4 = 0.2 | −0.5 / 4 = −0.125 |
| After P = (3,4,3) | 0.2 | −0.125 + 0.2 / √19 ≈ −0.079117 |
| After Q = (1,3,7) | 0.2 | −0.079117 + 0.2 / √62 ≈ −0.053717 |
| At the floor | 0.2 at (1,2,8) | About −0.053717 at (0,4,8) |

**A third wire picks up the change.** Port 4 has zero input, yet its eastbound branch also passes through P later in the laying order. At this point alone, it receives about `+0.045883` from A and `−0.025019` from B. Deleting the wires of a zero input could change the answer. They can receive, carry and pass on signals from other ports.

**All 36 branches count.** Feed one port a 1 and the others zero. The total at the floor gives the effective weight of that port. Ports 2 and 5 have weights of about 1.600664 and 1.703310 here. The whole circuit gives

```text
y = 0.8 × 1.6006638182 − 0.5 × 1.7033097752 ≈ 0.428876
```

Turn the gain of just **A → B at P** from 1 to 0. Keep all other transfers intact. The output drops to **0.309975**. The change of about 0.118901 exceeds the 0.045883 added at P because B goes on to affect other wires. Six branch endpoints change. B itself carries an extra 0.045883 and five others carry an extra 0.073018 between them.

Download and extract the project, open [origin.html](../origin.html?lang=en) and toggle the gain with those two inputs. You can also run [`node tools/trace.js`](../tools/trace.js) from the project root.

## Two questions we can check against the archive

**Should the most important input go in the middle?** For 2,000 layouts per wall rule, count each port’s participation in transfers, both sending and receiving. The figures are per-port means. Edge ports exclude corners. [Original statistics](../versions/v2/results/summary.json)

| At a side wall | Center | Edge | Corner |
|---|---:|---:|---:|
| Turn | 17.74 | 15.40 | 11.47 |
| Descend immediately | 17.22 | 13.41 | 9.26 |
| Wrap to the opposite side | 17.68 | 17.75 | 17.71 |

With turning walls the center participates more on average. Joining opposite sides nearly erases the difference. Even with turning walls the center’s share of wins for largest effective weight is only 19.85%, with ties divided equally. A corner, port 9, wins in the example above. Once the wiring is fixed we can measure the unit responses before assigning inputs to ports.

**How well did selection work in practice?** The `positive, trial = −1` example in the [v2 trial log](../versions/v2/results/trials.csv) uses a separate run with wrapping walls (`wrap`). The target is `3x₁ + 2x₂ + x₃ + … + x₉`. All 64 circuits, seeds 892 through 955, answered the same 64 training questions (32 inputs and their negatives). Selection by training mean squared error alone chose seed 931. Training root mean squared error fell from 1.286339 on the first circuit to 0.774361. With the winner frozen, root mean squared error on 256 independent test inputs was **0.927649**. The search found a closer approximation and fell short of the original exact-fit criterion.

## When does fitting the examples guarantee new answers?

Each wire splits values, multiplies by constants and adds. Following the laying order, the signal at any point is a linear combination of the inputs. Summing at the floor still gives `y = w₁x₁ + … + wₙxₙ`. This explains why nine unit probes suffice to predict that circuit’s answer to any input. The original branches retain their full shares and all transfer coefficients are nonnegative, so each effective weight is at least 1. The inputs may be negative, but this circuit cannot assign a negative weight to a port to implement subtraction.

- **When the guarantee holds.** Suppose both the target and the circuit are linear on the subspace of interest, the examples are noiseless and fit exactly, and their inputs span the subspace. Each new input there is a linear combination of the examples. Apply the same coefficients to their answers. For example, if the three unit inputs give 2, 5 and 3, then `(7,8,9)` gives `7×2 + 8×5 + 9×3 = 81`. This implication is conditional. Finding wiring with those responses is a separate question.
- **Enough examples can still miss a direction.** On `(1,0)` and `(2,0)`, the rules `x₁ + x₂` and `x₁ + 2x₂` agree. On `(0,1)` they give 1 and 2 respectively. The second port was never tested.
- **Even a full set of directions can miss an interaction.** On `(1,0)` and `(0,1)`, both `x₁ + x₂` and `x₁ + x₂ + x₁x₂` give 1. Only when we turn both ports on at `(1,1)` do their answers split into 2 and 3. The input dimension alone cannot rule out such interactions.

## What changed first?

The first changes came directly from watching the cube operate. If the center meets more neighbors, should we put an important input there? If the floor only sums, could we read values at the last downward step or keep separate outputs? At a wall we could descend or join opposite faces. At a contact we could replace `1/d` with exponential decay.

The expensive step was drawing an entire circuit again and again. Smaller changes became possible. Redraw one wire out of 36, bias one port’s choice of direction, or adjust the fraction transferred at one contact. That let us ask two questions separately. How many attempts does it take to find good wiring? Even with unlimited attempts, can the available operations express the target? Multiplicative modulation later supplied the input products that fixed addition could never produce.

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

