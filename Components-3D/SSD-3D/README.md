# SSD-3D: Intel SSD 660p explorer

## How to run (Fedora)

```bash
cd ~/Documents/Components-3D/SSD-3D
./run.sh            # or: python3 -m http.server 8003 --bind 127.0.0.1
```
Then open http://localhost:8003 in Firefox or Chrome. Press Ctrl+C in the terminal to stop.
Port 8003 is used so that RAM-3D (8000), CPU-3D (8001) and GPU-3D (8002) can run at the same time.

## What is built (complete: steps 1 to 5)
- **Drive**: your Intel SSD 660p in its M.2 socket: M key edge connector (67 gold fingers, notch at
  pins 59–66), controller, 256 MB DRAM, the NAND package, the empty second footprint, power parts,
  label, screw; the i5 and system RAM drawn faintly; PCIe lanes with your two in use.
  Side panel: "Read 4 KiB: where does the map live?", "Four lanes / your two", pause.
- **NAND package**: substrate, four 1 Tbit dies stacked as a staircase, bond wires, mould, 132 balls.
  Side panel: "Choose a die (chip enable)".
- Top right: **Your 660p (QLC + DRAM)** or **DRAM-less TLC (HMB)** for comparison.
- **Die**: four planes, each with its staircase and page buffer, circuits under the array, periphery
  and pads. Side panel: "Read four planes at once", pause.
- **Block**: a cut-open block of 64 word-line layers (96 on the TLC variant), strings, select gates,
  bit lines, slit. Side panel: show a cell, a page, a block, a layer; read, program and erase, each
  with its voltages.
- **String**: twelve cells of one string up close, floating gate or charge trap. Side panel: read
  the string, switch storage type, new random values.
- **Cell**: one cell cut open, electrons drawn, and a live chart of threshold-voltage windows.
  Side panel: store the next value (step-by-step pulses), read, SLC/MLC/TLC/QLC, age (leakage),
  wear (program/erase cycles), fresh cell, storage type.
- **Controller** (side branch: double-click the controller on the drive): a functional diagram of
  the SM2263 with its DRAM, your RAM and one die per channel, and four demonstrations chosen in
  the side panel, each with a live chart:
  ① address map (write a file, rewrite a page, read it back, TRIM);
  ② garbage collection (fill, random overwrites, write amplification);
  ③ wear levelling (2016 blocks, years of use, levelling on or off);
  ④ error correction (8 LDPC codewords; age and wear the drive; read retry, soft decoding, RAID).
- **➜ Read a file** (top): one 4 KiB read in 13 steps, from read() through the NVMe queue in RAM,
  the doorbell, the map, the die, the block, the cell, ECC and DMA, with a running time tally,
  and links to RAM-3D (port 8000) and CPU-3D (port 8001).
- **◎ Tour**: one stop per level. **✦ Space notes** (P): radiation and orbit, at the foot of the
  side panel.

## Controls
- Left-drag: turn the view. Right-drag: pan. Wheel: zoom.
- Click a part: read about it. Double-click a part with a deeper level (package, die, plane, string, cell): open it.
- Explode slider (E), Move part (M), Rotate part (T), Flip (F), Cross-section (S),
  X-ray (X), Labels (L, off at the start), Space notes (P), Reset (R), Spin (O, on at the start),
  Sound (V), Full screen (Z; Esc leaves), Backspace: up a level, Esc: deselect.
- Drag the divider between the view and the side panel to resize it (double-click resets; the
  width is remembered). The toolbar stays on one line, shortening its labels as the view narrows.
- Sounds are made on the spot by js/sound.js (Web Audio, no sound files); level changes are silent.

Shared files: `js/engine.js`, `js/levels/common.js`, `css/phone.css` and `js/phone.js` are copies of
those in GPU-3D. Sources: SOURCES.md. Design: DESIGN.md.
