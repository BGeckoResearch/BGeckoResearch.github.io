# BGecko Garden

[Changelog and runnable version archive](https://bgeckoresearch.github.io/changelog.html)

The [BGecko Garden](https://bgeckoresearch.github.io/) is BGecko Research’s public collection of interactive workbenches for mathematics, artificial intelligence, and neuromorphic computing. The Garden runs in your browser without an account.

Contact: [research@bgecko.org](mailto:research@bgecko.org) for errors and suggestions.

## Research tools

| Workbench | What it does |
| --- | --- |
| [Research Design](https://bgeckoresearch.github.io/#clarifier) | Frame a research question, choose evidence, and save a local study plan. |
| [Markov Chains](https://bgeckoresearch.github.io/#markov) | Inspect transition matrices, evolve distributions, and compare stationary behavior. |
| [Continuous Task Family](https://bgeckoresearch.github.io/#task-family) | Compare independent fits with a shared model across a continuous, synthetic task family. |
| [AI Calibration](https://bgeckoresearch.github.io/#calibration) | Compare confidence with observed accuracy and inspect Brier score, calibration error, and reliability plots. |
| [Spiking Neuron](https://bgeckoresearch.github.io/#spiking) | Model how input and membrane parameters change firing in a leaky integrate-and-fire neuron. |
| [Experiment Design](https://bgeckoresearch.github.io/#experiments) | Build full factorial or regular two-level fractional designs, inspect their alias chains, and map coded levels to actual settings. |
| [Circuit Studio](https://bgeckoresearch.github.io/#circuit) | Draw and export multi-sheet schematics, calculate DC operating points and AC response for supported circuits, and simulate the LIF circuit example. Separate benches cover tolerance sweeps, trace verification, and a subset of clocked Verilog. |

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

Run the regression checks with `node --test tests/*.test.js` (Node 22 or newer; no dependencies).

## Reproducibility releases

Run links store inputs in the URL fragment. Run files store them in local JSON. Neither uses a database. Cite the versioned page and, where appropriate, include a run file and the numerical output. OEIS queries use a live external catalog, so also preserve any returned sequence data cited in a paper.

Before releasing a new calculation or changing an input format:

1. Keep all previous archive pages unchanged. Bump the tool versions together in the Garden catalog for the next snapshot.
2. From the repository, run `python3 build-garden-archive.py VERSION COMMIT` against the exact commit containing the new tool code. Review both generated pages. Add the version and its tool IDs to the archive registry in the active release registry (`garden-v1.3.0-run.js` for this release; older releases use `garden-run.js`) and update `changelog.html`.
3. Publish the new archive and active pages in the same release. Confirm that an old unversioned link (both Garden and Orbit Lab), a pinned link, and an old run file still open correctly. Verify that reopening an unavailable version requires an explicit choice.
4. Do not replace files at a published versioned address. Publish a new version for corrections.

For a Markov-only presentation correction that does not change calculations or input formats, register a Markov-only patch version and run `python3 build-garden-archive.py VERSION COMMIT --markov-only` against the exact source commit. This adds only a Garden archive; the other tools keep their existing versions and archive addresses.

Circuit Studio 1.2.2 adds a dedicated Circuit snapshot at `circuit-studio-v1.2.2.html` with its exact Circuit dependencies pinned under `circuit-v1.2.2/`. The independent Circuit snapshot leaves other tools and prior archives at their existing versions.
