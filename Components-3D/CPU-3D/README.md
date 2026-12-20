# CPU-3D: Intel Core i5-1135G7 explorer

## How to run (Fedora)

```bash
cd ~/Documents/Components-3D/CPU-3D
./run.sh            # or: python3 -m http.server 8001 --bind 127.0.0.1
```
Then open http://localhost:8001 in Firefox or Chrome. Press Ctrl+C in the terminal to stop.
Port 8001 is used so that RAM-3D (port 8000) can run at the same time.

## Controls
- Left-drag: turn the view. Right-drag: pan. Wheel: zoom.
- Click a part: read about it. Double-click the CPU die: open it. On the die, the side panel has
  "Follow a cache miss" and "Pause / resume ring traffic".
- Explode slider (E), Move part (M), Rotate part (T), Flip (F), Cross-section (S),
  X-ray (X), Labels (L), Space notes (P), Reset (R), Backspace: up a level, Esc: deselect.
- Top right: "Your i5 · as fused" or "Full die" shows which parts of the silicon are switched on.
- Spin (O): the model turns slowly on its own (on at the start; it pauses while you handle the model
  and while a tour or journey card is open). Labels start hidden. Sound on or off (V, remembered).
- Full screen (Z, Esc to leave): only the model and the toolbar.
- Drag the thin divider between the view and the panel to resize the panel (remembered; double-click resets).
  The toolbar stays on one line, shortening its labels to icons as the view narrows (hover for names).
- Tour and Instruction journey: the last buttons of the toolbar.
- Sounds are made on the spot by the browser (Web Audio, js/sound.js): no sound files.

## On a phone
The page adapts to a phone screen by itself; desktops, laptops and tablets keep the full layout.
- Upright: the 3D view fills the screen and the details sit in a sheet at the bottom. Tap or drag its grip to pull it up (half or full) and to tuck it away.
- Sideways (roomier): the details become a drawer on the right, opened with the "Details" tab.
- One finger turns the view, two fingers pinch to zoom and slide to pan. Tap a part to read about it; double-tap to go inside.
- The toolbar and the level bar slide sideways for the buttons that do not fit.

To open it on your phone, start the server with `./run.sh --phone` (the phone must be on the same Wi-Fi);
it prints the address to type, such as `http://192.168.0.105:8001`. Without `--phone` the server answers this computer only.
Shared files: `css/phone.css` and `js/phone.js` (the same in RAM-3D, CPU-3D and GPU-3D).

## Build status
- Step 1 (done): Package level, i5 / full-die switch, Space notes layer.
- Step 2 (done): Die floorplan, ring traffic, "Follow a cache miss" walkthrough.
- Step 3 (done): Core level (functional layout, two threads) and Pipeline level (cycle-by-cycle
  out-of-order simulator with cache-miss and branch-misprediction scenarios).
- Step 4 (done): Logic level (1-bit full adder with clickable inputs, D flip-flop with clock
  and waveforms, SRAM 6T versus DRAM 1T1C cell) and Transistor level (Intel 10 nm FinFET,
  two gates in series on three fins, to scale in nm).
- Step 5 (done): Instruction journey (`add rax, [rbx]` or `add rax, rcx`; choose where the data is
  found: L1, L2, L3 or RAM; hands the physical address over to RAM-3D's Address journey) and a
  ten-stop guided tour. Buttons at the top right.

To use the journey's RAM leg, run `./run.sh --with-ram` (serves RAM-3D on port 8000 as well).

## Files
- `index.html`, `css/style.css`: the page (same look as RAM-3D).
- `js/main.js`: page controls, levels, information panel.
- `js/engine.js`: the 3D viewer, copied from RAM-3D (one small addition: X-ray can make
  part of an object transparent, here the back of the silicon).
- `js/data/tgl.js`: every number and explanation, in one place, with its badge.
- `js/levels/`: one file per level. `js/util/textures.js`: die and substrate artwork drawn in code.
- `vendor/three/`: Three.js r187 (MIT licence), stored locally so it works offline.
