# GPU-3D: Design Proposal (NVIDIA GeForce MX330, "GP108", Pascal)

Status: **approved 10 December 2026**. All five build steps complete (10 December 2026). Transistor level: short comparison (your choice).
Date: 10 December 2026
Sister models: RAM-3D and CPU-3D (same look, same controls, same accuracy badges,
same Space notes layer).

---

## 1. Purpose

A processor core (CPU-3D) is built to finish **one** stream of instructions as
quickly as possible. A graphics processor is built for the opposite problem:
**millions of small, independent calculations** (one per pixel, one per vertex,
one per element of a matrix), where no single answer is urgent but the whole
batch must be finished, say, 60 times a second. That one difference in purpose
explains almost every part of a GPU, and the model is designed to make it
visible: one descends from the graphics chip on your laptop's motherboard to a
single arithmetic unit, and at every level the side panel answers *what is this
part* and *why does a GPU need it, when a CPU does it differently*.

---

## 2. Facts the model is built on (and one correction)

### 2.1 Your two graphics processors, and the "2 GB + 2 GB = 4 GB" question

Your Settings window lists two graphics devices:

| Line in Settings | What it is |
|---|---|
| Intel Iris Xe Graphics (TGL GT2) | the GPU **inside your i5-1135G7**, on the same silicon as the cores (you have already met it in CPU-3D, die level: 80 of 96 EUs lit) |
| NV138 | the Linux driver "nouveau" names NVIDIA chips by an internal number; **NV138 = GP108**, the chip sold in your laptop as the **GeForce MX330** |

**A correction, if I may.** The two do not each have 2 GB, and the total is not 4 GB.
- The **MX330** has **2 GB of its own memory**: GDDR5 chips soldered beside it on the
  motherboard, reachable only by the MX330 (Standard, NVIDIA via TechPowerUp and Notebookcheck).
- **Iris Xe has no memory of its own.** Intel states that its integrated graphics
  "doesn't use a separate memory bank for graphics/video"; it borrows from your
  **8 GB of system RAM** (the same DDR4 as in RAM-3D) as it needs it. The operating
  system may let it use up to about half of system memory, shared with everything
  else; the driver's "128 MB dedicated" figure is, in Intel's own word, "fictitious"
  (Standard, Intel support article 000020962).
- So: **2 GB of graphics-only memory, plus a borrowed share of the 8 GB** that the
  CPU also uses. Where a Windows tool shows "4 GB of GPU memory", it is adding a
  shared allowance, not a second set of chips.

### 2.2 Which GPU the model is built on, and why

**Basis: your MX330 (GP108, NVIDIA Pascal architecture)**, with general GPU concepts
taught on top of it. Reasons:
1. It is a **separate (discrete) GPU** with its own package, own die and own
   memory chips, so it can be lifted off the board and taken apart, which an
   integrated GPU cannot (Iris Xe is a region of the CPU die you have already seen).
2. It is **small enough to show whole**: 1 cluster of 3 multiprocessors, 384
   arithmetic units. A large GPU has the same parts repeated 20 to 100 times; here
   every one can be drawn, not merely suggested.
3. NVIDIA's Pascal architecture is **well documented** (NVIDIA's Pascal Tuning Guide
   and GP104 whitepaper), and its "streaming multiprocessor" is the ancestor of
   the units in today's NVIDIA GPUs, so what you learn transfers.
4. It is **your own hardware**, and it lets the model show something particular to
   laptops: how two GPUs cooperate to put one image on one screen (section 3, level 0).

Iris Xe appears as a **comparison**, not as a second model (section 3, "Your two GPUs").

### 2.3 GeForce MX330 / GP108 (Standard where NVIDIA published it)

| Property | Value | Badge |
|---|---|---|
| Chip | GP108 (variant GP108-655-A1), Pascal architecture | Standard |
| Process | Samsung 14 nm FinFET | Typical |
| Transistors / die area | 1.8 billion / 74 mm2 | Typical |
| Arithmetic units ("CUDA cores") | 384 = 3 SMs x 128 | Standard |
| Clusters | 1 GPC (graphics processing cluster) holding 3 SMs | Typical |
| Texture units / render output units | 24 (8 per SM) / 16 | Typical |
| L2 cache | 512 KB, shared by all SMs | Typical |
| Clock | 1531 MHz base, 1594 MHz boost (25 W version); a 12 W "LP" version runs 746 to 936 MHz | Standard |
| Memory | 2 GB GDDR5, 64-bit bus, 7 Gbit/s per pin, 56 GB/s | Standard |
| Connection to the CPU | PCI Express 3.0 x4 | Typical |
| Package | FCBGA-595 (595 solder balls), soldered to the motherboard | Typical |
| Power | 10 to 25 W, chosen by the laptop maker | Typical |
| Peak arithmetic | 384 x 2 (multiply + add) x 1.594 GHz = **1.22 TFLOPS** (FP32) | derived |
| Video | hardware video decoder present; GP108 has **no** video encoder | Typical |

Which of the two MX330 versions your ASUS uses can be read from your machine
(section 9, question 3).

### 2.4 One streaming multiprocessor (SM), Pascal GP104-class (Standard, NVIDIA)

| Part | Per SM |
|---|---|
| Processing blocks (partitions) | 4, each with its own warp scheduler |
| FP32 arithmetic units | 128 (32 per partition) |
| Register file | 64 K registers of 32 bits = **256 KB** (64 KB per partition) |
| Shared memory | 96 KB |
| L1 / texture cache | unified; 48 KB per SM on GP108 (Typical) |
| Warp size | 32 threads that execute one instruction together |
| Maximum resident | 64 warps = 2048 threads; 32 thread blocks |
| Max registers per thread | 255 |
| Inside each partition (from NVIDIA's GP104 SM diagram, Typical) | instruction buffer, warp scheduler, 2 dispatch units, 32 FP32 cores, 8 load/store units, 8 special-function units (sine, reciprocal, square root) |

A remarkable comparison the model makes visible: **one SM holds 256 KB of
registers**, more than three times the L1 instruction and data caches of a whole
Willow Cove core put together (32 + 48 = 80 KB). A CPU core's registers amount to a
few tens of kilobytes. The GPU spends that silicon to keep thousands of threads
*already loaded*, so that it never has to wait (level 4).

### 2.5 GDDR5 memory chips (Standard, Micron 8 Gb GDDR5 datasheet; arrangement Typical)

- 2 GB on a 64-bit bus is normally **two 8 Gbit chips, each 32 bits wide**.
- Each chip: 16 banks in 4 bank groups, 8n prefetch (256 bits per array access),
  170-ball package 12 x 14 mm, 1.35 or 1.5 V.
- Two clocks: **CK** for commands, and **WCK** at twice CK for data, with data on
  both edges of WCK. 1752 MHz CK > 3504 MHz WCK > 7 Gbit/s per data pin.
- 64 pins x 7 Gbit/s / 8 = **56 GB/s**.
- Built-in **CRC-8 error detection** on every read and write (a feature RAM-3D's
  DDR4 lacks), because signals this fast are easily disturbed.
- The storage cell is the **same 1T1C DRAM cell** as in RAM-3D; the model links there
  instead of drawing it twice.

### 2.6 Honest labelling (same three badges)

- **Standard**: published by NVIDIA, Intel, Micron or JEDEC.
- **Typical**: reputable third-party databases and measurements (TechPowerUp,
  Notebookcheck, WikiChip), or true of the Pascal family as a whole.
- **Illustrative**: simplified or not public. In particular, **I found no annotated
  die photograph of GP108**, so the die floorplan is drawn from NVIDIA's block
  diagrams (counts are correct, placement is Illustrative). Samsung 14 nm transistor
  dimensions disagree between sources by a few nm and will be rechecked before the
  transistor level is built.

A live scale bar shows real size (mm, um, nm) wherever the drawing is to scale.

---

## 3. The levels (drill-down path)

Double-click descends; the breadcrumb returns:
`Board > Package > Die > SM > Warp > CUDA core > Transistor`
with a side branch `Board > GDDR5 chip` (linked to RAM-3D for the cell).

### Level 0: The graphics corner of your motherboard (Typical arrangement)
- In a laptop there is **no graphics card**: the GP108 package, its two GDDR5 chips
  and its power stage (inductors, MOSFETs, capacitors that turn the battery's
  voltage into ~1 V for the die) are soldered directly to the motherboard.
- **Exploded view**: heat pipe and cooling plate lifted (shared with the CPU),
  GPU package, memory chips, power stage, the PCIe x4 traces leading to the
  i5-1135G7 (shown as a ghost from CPU-3D).
- **How the picture reaches your screen (Optimus)**: the MX330 is not wired to the
  laptop's display (Typical for this class of laptop; whether yours has a display
  switch is not public). It renders a frame in its own GDDR5, sends it across PCIe
  into system RAM, and **Iris Xe** puts it on the panel. Animated.
- **Bandwidth bars**, to scale: GDDR5 56 GB/s, your dual-channel DDR4-3200 51.2 GB/s
  (shared with the CPU), PCIe 3.0 x4 about 3.9 GB/s. Why a GPU wants its own memory,
  and why copying data across PCIe is the slow part of GPU computing.

### Level 1: Package (FCBGA-595)
- Substrate, 595 solder balls, the bare die mounted face-down on its bumps (flip-chip),
  small decoupling capacitors.
- Exploded: die lifted, substrate layers separated (Typical), balls dropped.
- Flip to see the ball grid. Package dimensions not published: drawn Illustrative.

### Level 2: Die (block counts Standard/Typical, placement Illustrative)
- **PCIe interface** and **host interface** (receives command lists from the CPU).
- **GigaThread engine**: the work distributor that hands blocks of threads to SMs.
- **1 GPC** containing a raster engine (turns triangles into pixels) and **3 SMs**.
- **L2 cache**, 512 KB in two slices, each beside a **32-bit memory controller** and
  its render output units (blending, depth test).
- Display engine and video decoder.
- Animated traffic: commands in, work fanned out to SMs, memory requests to L2 and GDDR5.
- Side-by-side with the CPU die (shared colour code): where each chip spends its
  silicon, control and cache in the CPU, arithmetic and registers in the GPU.

### Level 3: Streaming multiprocessor (SM)
- The 4 partitions as four identical "workshops", each: instruction buffer, warp
  scheduler, 2 dispatch units, a 64 KB register file, 32 FP32 cores, 8 load/store
  units, 8 special-function units.
- Shared by the four: instruction cache, 96 KB shared memory, L1/texture cache,
  8 texture units, the PolyMorph engine (geometry work for graphics).
- Counters show how many warps live in the SM right now, and what limits them:
  registers, shared memory, or the 64-warp ceiling ("occupancy").

### Level 4: Warp (Illustrative timing; the principle is Standard)
The GPU's answer to CPU-3D's pipeline level, with three short demonstrations:
1. **Latency hiding**: warp A issues a load that takes hundreds of cycles; instead
   of reordering (as the CPU does), the scheduler simply switches to warp B, C, D...
   which are already loaded. The arithmetic units never idle if enough warps live.
2. **Branch divergence**: `if (x > 0)` splits the 32 threads; the warp runs both
   paths in turn with an active mask, and the wasted lanes are counted.
3. **Memory coalescing**: 32 threads reading 32 neighbouring floats become one
   128-byte request; 32 scattered reads become 32 requests. Bandwidth used is shown.
A small real kernel runs throughout, e.g. `y[i] = a * x[i] + y[i]` (SAXPY).

### Level 5: CUDA core (FP32 fused multiply-add)
- What a "CUDA core" really is: not a core in the CPU sense, but **one lane** of
  arithmetic that executes `a x b + c` on 32-bit floating-point numbers, with no
  instruction fetch or decoder of its own.
- The 32-bit float laid out bit by bit (sign, 8-bit exponent, 23-bit fraction);
  you choose a, b, c and watch the multiplier, alignment shifter, adder,
  normaliser and single rounding. Why "fused" (one rounding) is more accurate.
- Datapath arrangement is Illustrative (NVIDIA does not publish it); the
  arithmetic is exact (IEEE 754).
- A link to CPU-3D's adder for the gate-level view.

### Level 6: Transistor (Samsung 14 nm FinFET)
- Same presentation as CPU-3D's FinFET, with Samsung 14 nm dimensions and a
  comparison toggle against Intel 10 nm: how a GPU made at a contract foundry
  differs from a CPU made in Intel's own factory.

### Side branch: GDDR5 chip
- The 170-ball package, the 4 bank groups of 4 banks, the x32 data bus, the two
  clocks animated (CK and WCK), CRC on each burst.
- A table against RAM-3D's DDR4 chip: why graphics memory trades capacity and
  power for speed (shorter wires, soldered beside the GPU, higher voltage swing).
- "Open the cell" jumps to RAM-3D's cell level.

### Cross-level tool: "Your two GPUs"
A comparison panel available everywhere:

| | Iris Xe (in your i5) | MX330 |
|---|---|---|
| Arithmetic lanes | 80 EUs x 8 = 640 | 384 |
| Clock | up to 1.3 GHz | up to 1.594 GHz |
| Peak FP32 | about 1.66 TFLOPS | about 1.22 TFLOPS |
| Memory | borrowed DDR4, 51.2 GB/s shared with the CPU | own 2 GB GDDR5, 56 GB/s |
| Power | shares the CPU's 12 to 28 W | own 10 to 25 W |

On paper Iris Xe can calculate faster; in practice the MX330 often wins because it
has its own memory bandwidth and power budget. (Lane count and FLOPS are Typical;
which wins in a given program depends on the program.)

### Cross-level tool: Kernel journey
Follow one SAXPY launch: the CPU writes a command into a buffer > PCIe > host
interface > GigaThread engine > thread blocks to the 3 SMs > warps scheduled >
registers > FP32 cores > loads through L1 > L2 > memory controller > **GDDR5**
(side branch) > results copied back across PCIe to **RAM-3D**. Time is counted in
nanoseconds at each step, and the PCIe copy is shown to dominate for small jobs.

### Space notes (separate optional layer, as in CPU-3D)
Why GPUs are attractive in orbit (image processing and on-board AI on satellites),
why they are hard to fly (large SRAM register files and caches are sensitive to
radiation bit-flips; consumer GPUs have no ECC on their registers; high power and
heat in a vacuum, where there is no air to cool them), and how missions respond
(FPGAs, radiation-tolerant SoCs, software checks, duplicated runs).
Marked as background knowledge, not MX330 facts.

---

## 4. Interactions (identical to RAM-3D and CPU-3D)

1. Orbit / zoom / pan with mouse, touchpad or stylus.
2. Grab and move any part; rotate freely; flip (180 deg) to see the solder balls.
3. Explode slider: 0 (assembled) to 1 (fully exploded), animated.
4. Double-click a part to dive in; Backspace or breadcrumb to rise.
5. Hover shows a name; click opens the side panel: what it is, why it exists,
   real numbers, badge.
6. Cross-section, X-ray, labels, reset; keys as in CPU-3D.
7. Top right switch: **MX330 (25 W) / MX330 LP (12 W)**, changing clocks and FLOPS.

---

## 5. Visual style

- Same dark slate background, lighting, side panel and typography as CPU-3D.
- Real materials at the macro levels: dark green motherboard, copper heat pipe,
  black memory packages, grey inductors, mirror silicon.
- Colour code shared with CPU-3D, extended: **instruction flow = amber**,
  **data = cyan**, **control / clock = violet**, **power = red**,
  **PCIe / memory traffic = yellow**, and one new colour, **threads / warps = green**.

---

## 6. Technology and performance (8 GB laptop, Fedora)

- Plain HTML + JavaScript with Three.js r187 vendored locally, no build step.
- engine.js copied from CPU-3D unchanged where possible; instancing for the
  595 balls, 384 cores and thousands of threads; one level in memory at a time.
- Run: `cd ~/Documents/Components-3D/GPU-3D && ./run.sh`, then open
  http://localhost:8002 (8002, so that RAM-3D on 8000 and CPU-3D on 8001 can run
  at the same time). `./run.sh --with-ram` also serves RAM-3D for the cross-links.

---

## 7. File layout

```
GPU-3D/
  DESIGN.md              this document
  design/mockup-board-level.png
  index.html  run.sh  README.md  SOURCES.md
  css/style.css
  js/main.js  js/engine.js  js/journey.js
  js/data/gp108.js       every number and explanation, with source and badge
  js/levels/             board.js, package.js, die.js, sm.js, warp.js,
                         fma.js, finfet.js, gddr5.js
  js/util/textures.js
  vendor/three/
```

---

## 8. Build plan after approval

1. Board and package levels, Optimus animation, bandwidth bars, "Your two GPUs" panel.
2. Die level with work distribution and memory traffic; GDDR5 side branch.
3. SM level and Warp level (latency hiding, divergence, coalescing).
4. CUDA core (FMA) level and Transistor level.
5. Kernel journey linked to RAM-3D, guided tour, Space notes completed.

Each step ends with a working index.html for you to try.

---

## 9. Questions for you

1. Do you approve this design, with the MX330 as the basis?
2. Level 6 (transistor) largely repeats CPU-3D. Keep it as a short comparison
   level (as proposed), or drop it and link to CPU-3D instead?
3. Optional, to confirm the details on your own machine (as `lscpu` did for CPU-3D),
   please run in a terminal and send me the output:
   `lspci -nn | grep -Ei 'vga|3d'` (shows both GPUs and NVIDIA's device number) and
   `sudo lspci -vv -d 10de: | grep -E 'LnkCap|LnkSta'` (shows the PCIe link width and speed).
