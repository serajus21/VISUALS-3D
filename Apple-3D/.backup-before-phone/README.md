# M1-3D: an Apple M1 explorer

An interactive 3D model of Apple's first M-series chip (2020), from the package you could hold in
your fingers down, level by level, to a 5 nm transistor. Its central question is the one that
prompted it: how did Apple fit the CPU, GPU, Neural Engine and memory together, and what does
"unified memory" really mean?

## Run it

```bash
cd ~/Documents/Apple-3D/M1-3D
./run.sh
```

Then open http://localhost:8100 in Firefox or Chrome. No internet is needed: Three.js is in `vendor/`.
`run.sh` simply runs `python3 -m http.server 8100 --bind 127.0.0.1` (a tiny web server, reachable only
from this computer), because browsers refuse to load JavaScript modules from plain files.

## Status

| Build step | Contents | State |
|---|---|---|
| 1 | Package level, "What is in the M1", "Your laptop" comparison | done |
| 2 | Die floorplan, live traffic, power view, "Why one die?" | done |
| 3 | Memory system ("One pool" vs copying), LPDDR4X package | done |
| 4 | Firestorm, Icestorm, GPU core, Neural Engine | done |
| 5 | Transistor, "One photo" journey, guided tour, history, Space notes | done |

M1-3D is complete. Use **➜ One photo** for the journey, **◎ Tour** for a stop on every level,
**❦ History** for how the M1 came to be, and **✦ Space notes** (key P) for the optional space layer.

## Honesty

Every panel carries a badge: **Standard** (Apple or a public specification), **Typical** (independent
measurement or teardown), **Illustrative** (not published, drawn plausibly). Apple publishes little,
so many shapes are Illustrative; the sources are in SOURCES.md and the plan in DESIGN.md.
