# GPU-3D: NVIDIA GeForce MX330 (GP108) explorer

## How to run (Fedora)

```bash
cd ~/Documents/Components-3D/GPU-3D
./run.sh            # or: python3 -m http.server 8002 --bind 127.0.0.1
```
Then open http://localhost:8002 in Firefox or Chrome. Press Ctrl+C in the terminal to stop.
Port 8002 is used so that RAM-3D (8000) and CPU-3D (8001) can run at the same time.

## Controls
- Left-drag: turn the view. Right-drag: pan. Wheel: zoom.
- Click a part: read about it. Double-click to go inside (GPU, die, SM, warp scheduler, memory chip).
- Explode slider (E), Move part (M), Rotate part (T), Flip (F), Cross-section (S),
  X-ray (X), Labels (L, off at the start), Space notes (P), Reset (R), Backspace: up a level, Esc: deselect.
- Spin (O, on at the start; pauses while you handle the model or a tour card is open), Sound (V, remembered),
  Full screen (Z; Esc leaves). Drag the divider beside the panel to resize it; double-click it to reset.
- Sounds are made on the spot with the Web Audio API (js/sound.js), so there are no sound files.
- Top right: "MX330 · 25 W" or "LP · 12 W", the two versions laptop makers can fit.
- "Two GPUs": Iris Xe and the MX330 compared.

## On a phone
The page adapts to a phone screen by itself; desktops, laptops and tablets keep the full layout.
- Upright: the 3D view fills the screen and the details sit in a sheet at the bottom. Tap or drag its grip to pull it up (half or full) and to tuck it away.
- Sideways (roomier): the details become a drawer on the right, opened with the "Details" tab.
- One finger turns the view, two fingers pinch to zoom and slide to pan. Tap a part to read about it; double-tap to go inside.
- The toolbar and the level bar slide sideways for the buttons that do not fit.

To open it on your phone, start the server with `./run.sh --phone` (the phone must be on the same Wi-Fi);
it prints the address to type, such as `http://192.168.0.105:8002`. Without `--phone` the server answers this computer only.
Shared files: `css/phone.css` and `js/phone.js` (the same in RAM-3D, CPU-3D and GPU-3D).

## Build status
- Step 1 (done): Board level (GPU, two GDDR5 chips, power stage, PCIe x4 to the i5, shared heat pipe,
  eDP connector; animated traffic; "Follow one frame to the screen" (Optimus); idle / busy link as in
  your lspci; bandwidth bars) and Package level (substrate, bumps, underfill, die, 595 balls).
- Step 2 (done): Die level (blocks, crossbar, traffic; "Launch a kernel (SAXPY)" walkthrough) and the
  GDDR5 chip (16 banks in 4 groups, interface spine, 170 balls, timing panel of CK / WCK / data;
  "Read 32 bytes" walkthrough; link to RAM-3D for the storage cell). Double-click a memory chip on the board.
- Step 3 (done): SM level (4 partitions, warp slots, registers-per-thread occupancy buttons) and Warp level
  with three demonstrations: latency hiding (1 / 4 / 8 warps), branch divergence, memory coalescing.
- Step 4 (done): CUDA core level (one FP32 lane doing a fused multiply-add, bit by bit, with three examples,
  one showing why a single rounding matters) and Transistor level (Samsung 14 nm, which makes GP108,
  against Intel 10 nm from your i5, at the same scale; gates A and B switchable).
- Step 5 (done): Kernel journey (one SAXPY launch through all levels, eleven stops, links to RAM-3D and
  CPU-3D) and a nine-stop guided tour (buttons at the top). Space notes on every level.

## Files
- `index.html`, `css/style.css`: the page (same look as CPU-3D).
- `js/main.js`: page controls, levels, information panel, "Two GPUs" card. `js/journey.js`: Kernel journey and Tour.
- `js/engine.js`: the 3D viewer, copied unchanged from CPU-3D.
- `js/data/gp108.js`, `levels2.js`, `levels3.js`: every number and explanation, with its badge.
- `js/levels/`: one file per level. `js/util/textures.js`: board, substrate and die artwork drawn in code.
- `vendor/three/`: Three.js r187 (MIT licence), stored locally so it works offline.
