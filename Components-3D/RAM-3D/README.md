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

## On a phone
The page adapts to a phone screen by itself; desktops, laptops and tablets keep the full layout.
- Upright: the 3D view fills the screen and the details sit in a sheet at the bottom. Tap or drag its grip to pull it up (half or full) and to tuck it away.
- Sideways (roomier): the details become a drawer on the right, opened with the "Details" tab.
- One finger turns the view, two fingers pinch to zoom and slide to pan. Tap a part to read about it; double-tap to go inside.
- The toolbar and the level bar slide sideways for the buttons that do not fit.

To open it on your phone, start the server with `./run.sh --phone` (the phone must be on the same Wi-Fi);
it prints the address to type, such as `http://192.168.0.105:8000`. Without `--phone` the server answers this computer only.
Shared files: `css/phone.css` and `js/phone.js` (the same in RAM-3D, CPU-3D and GPU-3D).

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
