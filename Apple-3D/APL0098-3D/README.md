# APL0098-3D

An interactive 3D explorer of the **APL0098** (Samsung **S5L8900**), the processor of the original iPhone (2007),
the first iPod touch and the iPhone 3G: one ARM1176JZF-S core at 412 MHz, a PowerVR MBX Lite GPU, and
128 MB of Mobile DDR stacked on top of it (package on package).

Run: `./run.sh`, then open http://localhost:8101 (`./run.sh --phone` to open it from a phone on the same Wi-Fi).
Or start the whole Apple collection with `../hub/run.sh` (home page on 8180).

## Levels
1. **Package**: the package-on-package stack opened up: balls, substrate, S5L8900 die with bond wires, mould cap,
   the ring of PoP balls, the memory package with its 1 Gb die. "Why stack the memory?", "Size beside your chips".
2. **Die**: floorplan (Illustrative) with bus traffic, power view (four situations), one cache miss step by step.
3. **Mobile DDR**: four banks, row decoders, sense amplifiers; one READ step by step; the sleep modes (PASR, TCSR, DPD).
4. **ARM11 core**: the 8-stage pipeline with three pipes; a loop runs cycle by cycle, with a stall and a mispredicted branch.
5. **GPU**: tile-based deferred rendering on the 320 × 480 screen, with memory-traffic arithmetic.
6. **Transistor**: a 90 nm planar MOSFET to scale, with your i5's Intel 10 nm FinFETs beside it.

Header: **➜ One tap** (a touch followed through the chip), **Tour**, **History**, and a switch for the three devices.
Every view is marked **Standard** (Apple, Arm or JEDEC), **Typical** (teardowns, measurements) or **Illustrative**
(not published). Apple never published this chip's specification. Sources: `SOURCES.md`.

Same engine, polish (splitter, full screen, Spin, sounds), light silver theme and phone layout as M1-3D;
every file is this folder's own copy. Three.js is in `vendor/` (works offline).
