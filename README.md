# BGecko Garden

The [BGecko Garden](https://bgeckoresearch.github.io/) is BGecko Research’s public collection of interactive workbenches for mathematics, artificial intelligence, and neuromorphic computing. The Garden runs in your browser without an account.

## Research tools

| Workbench | What it does |
| --- | --- |
| [Markov Chains](https://bgeckoresearch.github.io/#markov) | Inspect transition matrices, evolve distributions, and compare stationary behavior. |
| [Continuous Task Family](https://bgeckoresearch.github.io/#task-family) | Compare independent fits with a shared model across a continuous, synthetic task family. |
| [AI Calibration](https://bgeckoresearch.github.io/#calibration) | Compare confidence with observed accuracy and inspect Brier score, calibration error, and reliability plots. |
| [Spiking Neuron](https://bgeckoresearch.github.io/#spiking) | Model how input and membrane parameters change firing in a leaky integrate-and-fire neuron. |
| [Experiment Design](https://bgeckoresearch.github.io/#experiments) | Build full factorial or regular two-level fractional designs, inspect their alias chains, and map coded levels to actual settings. |
| [Circuit Studio](https://bgeckoresearch.github.io/#circuit) | Draw and wire multi-sheet schematics; save editable projects or export PDF and JPEG. Circuit Studio does not simulate circuits. |

For design generators and aliasing, see the [NIST/SEMATECH e-Handbook](https://www.itl.nist.gov/div898/handbook/pri/section3/pri3347.htm), the [Minitab generator tables](https://support.minitab.com/en-us/minitab/help-and-how-to/statistical-modeling/doe/supporting-topics/factorial-and-screening-designs/design-generators-for-2-level-designs/), and the [FrF2 design catalogue](https://search.r-project.org/CRAN/refmans/FrF2/html/CatalogueAccessors.html).

## Resources and utilities

- [Research Files](https://bgeckoresearch.github.io/#files) lists downloadable files from [PUBLIC_DATA](https://github.com/BGeckoResearch/PUBLIC_DATA).
- [Orbit Lab](https://bgeckoresearch.github.io/#space) replays modeled orbits for one or two satellites by NORAD catalog ID.
- [World Clocks](https://bgeckoresearch.github.io/#clocks) compares time zones alongside UTC.
- [OEIS Sequence Explorer](https://bgeckoresearch.github.io/#sequences) looks up integer sequences in the OEIS.

## Run locally

From the repository root, run `python3 -m http.server 8000` and open [localhost:8000](http://localhost:8000). No build step is required. External data and shared likes depend on their respective services.

`index.html` contains the Garden shell. `style.css` and `js/` hold shared styles and workbench code; `circuit-studio.js` and `orbit-lab.html` contain the standalone tool implementations. Shared reaction counts are served separately.

For more about BGecko’s research, visit [BGecko Research](https://bgecko.org/bgecko-research/).
