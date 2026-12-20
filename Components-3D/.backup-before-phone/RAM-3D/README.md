# RAM-3D: DDR4 SO-DIMM explorer

## How to run (Fedora)

```bash
cd ~/Documents/Components-3D/RAM-3D
./run.sh            # or: python3 -m http.server 8000 --bind 127.0.0.1
```
Then open http://localhost:8000 in Firefox or Chrome. Press Ctrl+C in the terminal to stop.

Why a server? The code is split into JavaScript modules, and browsers refuse to load
modules from a page opened by double-click (file://) for security reasons. The tiny
Python server (already part of Fedora) serves the folder to your own browser only.

## Controls
- Left-drag: turn the view. Right-drag: pan. Wheel: zoom.
- Click a part: read about it. Double-click a chip: open it.
- Explode slider (E), Move part (M), Rotate part (T), Flip (F), Cross-section (S),
  X-ray (X), Labels (L), Reset (R), Backspace: up a level, Esc: deselect.
- Tour: a short guided walk through all six levels.
- Address journey: enter an address (or press Random) and follow it from the module to a cell.

## Build status
- Step 1 (done): Module and Chip package levels, Build A / Build B switch.
- Step 2 (done): Die and Bank levels, with "activate a row".
- Step 3 (done): Subarray (animated read with voltage graph) and Cell (write, read, leak, refresh).
- Step 4 (done): Address journey (one address through every level) and a guided tour.


## Files
- `index.html`, `css/style.css`: the page.
- `js/main.js`: page controls, levels, information panel, read and cell animations.
- `js/journey.js`, `js/data/address.js`: address journey and guided tour.
- `js/data/physics.js`: the electrical model of a read (voltages, capacitances).
- `js/data/floorplan.js`: the die layout shared by the package and die levels.
- `js/engine.js`: the 3D viewer (picking, dragging, explode, section, X-ray).
- `js/data/ddr4.js`: every number and explanation, in one place.
- `js/levels/`: one file per level. `js/util/textures.js`: board and chip artwork drawn in code.
- `vendor/three/`: Three.js r187 (MIT licence), stored locally so it works offline.
