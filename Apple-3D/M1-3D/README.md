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

## On a phone
The page adapts to a phone screen by itself; desktops, laptops and tablets keep the full layout.
- Upright: the 3D view fills the screen and the details sit in a sheet at the bottom. Tap or drag its grip to pull it up (half or full) and to tuck it away.
- Sideways (roomier): the details become a drawer on the right, opened with the "Details" tab.
- One finger turns the view, two fingers pinch to zoom and slide to pan. Tap a part to read about it; double-tap to go inside.
- History, Tour and One photo join the toolbar, which slides sideways, as does the level bar.

To open it on your phone, start the server with `./run.sh --phone` (the phone must be on the same Wi-Fi);
it prints the address to type, such as `http://192.168.0.105:8100`. Without `--phone` it answers this computer only.
`css/phone.css` and `js/phone.js` are the same files as in the Components-3D explorers (plus two lines at the end of phone.css for M1-3D's two switches).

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
