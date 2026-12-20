# VISUALS-3D front page: design

Status: **awaiting approval**. Mockup: `mockup-light-dark.png` (light above, dark below), rendered from a working prototype.

## Mood
Quiet, sleek and calm, and deliberately unlike the explorers' busy dark-blue workbenches. Warm paper white in light mode, soft graphite in dark mode. Matte "clay" models, one muted accent per collection (sage, sand, slate), soft shadows, slow easing. Light-weight letter-spaced type.

## The page (one screen, no scrolling)
- Top left: the wordmark **VISUALS·3D**. Top right: a round sun/moon button for light/dark. It follows your system setting the first time and is remembered afterwards.
- Centre: three small clay models on an invisible turntable:
  - **Components**: a board with a chip, a lifted RAM stick and an SSD
  - **Apple**: one package with its die and two memory packages beside it (no logo)
  - **MicroController**: a small board with a DIP chip and header rows
- The front model is large and drifts slowly; the other two wait smaller, at the sides.
- Below it there are just two lines: the collection's name, and a quiet caption such as "4 explorers · Intel laptop". Below those sit three dots that show where you are.
- That is all the text on the page.

## Navigation (3D)
- Turn the turntable with ‹ ›, the arrow keys, a drag, or the mouse wheel. The models glide round in about 0.9 s.
- Click the front model, or press Enter, to open it:
  - Components → `Components-3D/` (its own home page)
  - Apple → `Apple-3D/M1-3D/`
  - MicroController → `MicroController-3D/ArduinoUno-3D/`

  The Apple and MicroController cards go straight to their single model until those collections get home pages of their own.
- If you set your system to "reduce motion", there is no drift and the models move instantly.

## Folders
```
VISUALS-3D/
  index.html               the front page
  _unified-data/           shared things only
    vendor/three/          one Three.js copy for this page (offline)
    front.css, front.js
    run.sh                 launcher
    docs/                  this design and the mockup
  Apple-3D/  Components-3D/  MicroController-3D/   (untouched)
```
Note: I spelled the folder `_unified-data` (your message said "_unifide-data"). If you meant otherwise, I shall rename it.

## Launcher
`./_unified-data/run.sh` serves the front page at **http://localhost:5500**. It also starts every explorer on its usual port (RAM 8000, CPU 8001, GPU 8002, SSD 8003, Components home 8080, M1 8100, Uno 8200), so that the links between explorers (for example M1-3D → RAM-3D) keep working. Ports already in use are left alone, `--phone` works as before, and Ctrl+C stops everything.

## Kept light
Fewer than 80 simple boxes and no textures except one tiny shadow image. The scene draws at most 30 frames a second while anything moves, and stops completely when the tab is hidden.

## Later
The phone layout goes to the phone thread once you approve the desktop version.
