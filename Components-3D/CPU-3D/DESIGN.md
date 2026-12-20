# CPU-3D: Design Proposal (Intel Core i5-1135G7, "Tiger Lake")

Status: **approved 10 December 2026**. Building in steps (section 8).
Date: 10 December 2026
Sister model: RAM-3D (same look, same controls, same accuracy badges).

---

## 1. Purpose

To let one hold the processor of this very laptop in the hand, lift its silicon
off the package, and descend level by level until a single transistor is visible
switching, with every level answering two questions: *what is this part*, and
*why does it exist*. The path ends where the RAM model's path ends: at one
switch controlled by one voltage.

---

## 2. Facts the model is built on (and corrections)

Sources (read 10 Dec 2026; listed in full in SOURCES.md when built):
- Intel ARK, i5-1135G7 specifications (SKU 208658 / 208922)
- AnandTech, "Intel's 11th Gen Core Tiger Lake SoC Detailed" (Aug 2020)
- AnandTech, "Examining Intel's Ice Lake Processors: Sunny Cove" (2019)
- WikiChip, Willow Cove; Wikipedia, Tiger Lake (die size)
- Intel 10 nm process papers (IEDM 2017, ISSCC 2018) via WikiChip Fuse

### 2.1 What "x 8" means in Fedora's Settings

"11th Gen Intel Core i5-1135G7 **x 8**" means that the operating system sees
**8 logical processors**. The chip has **4 physical cores**; each core runs
**2 hardware threads** (Intel calls this *Hyper-Threading*). A hardware thread
is one complete set of "where am I in the program" state: its own instruction
pointer and its own copy of the registers. Two such sets share one core's
execution machinery, so when one thread stalls (for example, waiting ~80 ns for
RAM), the other keeps the units busy. 4 cores x 2 threads = 8.

Two threads on one core are **not** two cores: they share the same adders,
caches and pipeline. Typical gain is tens of percent, not double.
You can see this yourself: `lscpu` (look at *Thread(s) per core: 2*,
*Core(s) per socket: 4*) and `lscpu -e` (which logical CPU sits on which core).

### 2.2 The processor, as published by Intel (Standard)

| Property | Value |
|---|---|
| Cores / threads | 4 / 8 |
| Max turbo | 4.2 GHz; base 2.4 GHz at 28 W, 0.9 GHz at 12 W |
| Power (configurable TDP) | 12 W to 28 W (the laptop maker chooses) |
| Last-level cache (L3) | 8 MB "Smart Cache", shared by all cores |
| Graphics | Iris Xe, 80 execution units, up to 1.3 GHz |
| Memory | DDR4-3200 or LPDDR4x-4267, 2 channels, up to 64 GB |
| PCIe | Gen 4 from the CPU (for the SSD); Gen 3 from the PCH |
| Thunderbolt 4 | integrated |
| Package | FCBGA1449, 45.5 x 25 mm, soldered to the board |
| Process | Intel 10 nm SuperFin |
| Max junction temp | 100 C |

### 2.3 One core ("Willow Cove") (Standard where Intel published it)

| Part | Value |
|---|---|
| L1 instruction cache | 32 KB, 8-way |
| L1 data cache | 48 KB, 12-way, 5-cycle latency |
| L2 cache (private) | 1.25 MB, 20-way, non-inclusive |
| Decoders | 5 (1 complex + 4 simple) |
| Micro-op cache | ~2.25 K micro-ops |
| Reorder buffer | 352 micro-ops in flight |
| Execution ports | 10 (4 ALU/vector, 2 load, 2 store-address, 2 store-data) |
| Load / store buffers | 128 / 72 (Intel's figures; one source swaps them; to be rechecked against Intel's optimisation manual before building) |
| Pipeline depth | about 14 to 19 stages (varies by path) |

Willow Cove is almost the same core as Sunny Cove (Ice Lake); the changes are
the larger L2, the SuperFin transistor (higher clocks) and security features.

### 2.4 The silicon is bigger than what you bought (Typical)

The same 4-core Tiger Lake die is used for the i5 and the i7. On the die there
are **12 MB of L3** (4 slices of 3 MB) and **96 GPU execution units**. Your i5
has **8 MB** and **80 EUs** enabled: the rest is switched off at the factory by
fuses. This is called *binning*: chips with a small defect, or that cannot reach
the i7's clock, are sold as i5s. The model shows a switch
**"Your i5 (as fused) / Full die"** that dims the disabled parts. Which exact
cache ways or EUs are disabled is not public, so that is drawn Illustrative.

Die: about **13.6 x 10.7 mm (146 mm2)**, a third-party measurement (Typical).

### 2.5 Two dies under one lid (Typical)

The package carries **two pieces of silicon**: the CPU die, and a smaller
**PCH** (Platform Controller Hub), which handles slower input/output (USB,
audio, SATA, the Gen 3 PCIe lanes, the Wi-Fi link). The two talk over a short
on-package link. In older desktops the PCH was a separate chip on the
motherboard ("the chipset"); here it has moved into the processor package.

### 2.6 Confirmed on your own machine (`lscpu`, 10 Dec 2026)

| lscpu line | Value | What it confirms |
|---|---|---|
| CPU(s) | 8 | 8 logical processors ("x 8") |
| Thread(s) per core / Core(s) per socket | 2 / 4 | Hyper-Threading on 4 cores |
| CPU family / Model / Stepping | 6 / 140 / 1 | Model 140 (0x8C) is Tiger Lake UP3; stepping 1 matches Intel's "B1" |
| L1d / L1i | 192 KiB / 128 KiB (4 instances) | 48 KB + 32 KB per core |
| L2 | 5 MiB (4 instances) | 1.25 MB per core |
| L3 | 8 MiB (1 instance) | one cache shared by all cores |
| CPU max / min MHz | 4200 / 400 | turbo ceiling and deepest power-saving clock |
| Address sizes | 39 bits physical, 48 bits virtual | the CPU can address 2^39 bytes = 512 GB of physical memory; programs see a 2^48-byte (256 TB) virtual space |
| Flags | avx512f, avx512_vp2intersect, ht, vmx ... | AVX-512 vector units exist in each core; vp2intersect is new in Willow Cove |

Every figure agrees with the design; nothing had to change.

### 2.7 Honest labelling

The same three badges as RAM-3D, defined for a processor:
- **Standard**: published by Intel (ARK, datasheets, official disclosures).
- **Typical**: measured by reputable third parties, or true of the design
  family (die size, floorplan from die photographs, PCH details).
- **Illustrative**: simplified or not public (exact gate layouts, pipeline stage
  names, which units are fused off, proportions at the transistor level).

A live scale bar shows real size (mm, um, nm) even where the drawing is not to scale.

---

## 3. The levels (drill-down path)

Double-click descends; a breadcrumb at the top returns:
`Package > Die > Core > Pipeline > Logic > Transistor`

### Level 0: Package (FCBGA1449)
- 45.5 x 25 mm substrate, 1449 solder balls underneath, two dies on top,
  small capacitors around them.
- **Exploded view**: dies lifted off their bump field (thousands of tiny
  solder bumps), substrate layers separated (power, ground, signal; Typical),
  solder balls dropped below.
- Explains *flip-chip*: the die is mounted **face down**, its transistors
  touching the bumps, its bare back facing the heat-pipe. Why: shortest path
  for power and signals, and the back of the die is where heat leaves.
- Context ghost (optional): the package soldered on the motherboard, with the
  RAM slot nearby, so the two models meet.

### Level 1: Die floorplan (Typical, redrawn from Intel's die photograph)
- 4 **cores**, each with its **L3 slice** beside it.
- The **ring**: two bidirectional rings that connect cores, L3 slices, GPU and
  the system agent (Intel: 2 x 32 bytes per cycle each way). Animated traffic.
- **Xe-LP graphics**: 96 EUs drawn (80 lit for your i5).
- **System agent**: memory controller (two channels to your DDR4), display
  engine, media engine, image processing unit, GNA (a small neural-network
  accelerator), PCIe 4.0, Thunderbolt 4 / USB4 controllers.
- Switch: *Your i5 / Full die* (section 2.4).
- Shows why a shared L3 exists: a core that misses in its own caches checks the
  other slices over the ring before paying the long trip to RAM.

### Level 2: One core (Willow Cove)
Laid out as a 3D "factory floor", in the order an instruction travels:
- **Front end**: branch predictor, L1 instruction cache, decoders, micro-op
  cache. Its job: turn x86 instructions into simple *micro-ops*.
- **Out-of-order engine**: rename (removes false conflicts between
  instructions), reorder buffer (352 places), scheduler.
- **Execution**: 10 ports with their units: integer adders, multipliers,
  vector/AVX-512 FMA units, address generators, load and store units.
- **Memory**: L1 data cache, L2, connection to the ring.
- **Two threads**: two instruction streams coloured differently share the
  same units, which makes "x 8" visible.

### Level 3: Pipeline (Illustrative stage names; Intel does not publish every stage)
- A small real program, for example a loop summing an array, enters the core.
- Step or play: fetch, decode, rename, schedule, execute, write back, retire.
- Shows **out-of-order execution**: a load misses the cache, younger
  independent instructions overtake it, yet results are committed in order.
- Shows **branch misprediction**: the predictor guesses wrong, the wrong-path
  work is flushed, and the cost in cycles is counted.

### Level 4: Logic
- One bit-slice of an integer adder: full adder built from gates, gates built
  from CMOS transistor pairs (gate layout Illustrative).
- A **flip-flop** (one bit of a register) with the clock edge animated: why a
  4.2 GHz clock means 0.24 ns for a signal to cross a pipeline stage.
- A **6T SRAM cell** (one bit of cache): six transistors in a loop that holds
  its value without refresh. Compared side by side with RAM-3D's 1T1C cell:
  why caches are fast and large-area, and DRAM dense and slow.

### Level 5: Transistor (FinFET)
- 3D FinFET: silicon fins standing up, the gate wrapped over three sides,
  source and drain, contacts, the first metal layers above.
- Intel 10 nm figures (Standard, from Intel's IEDM 2017 paper): fin pitch
  34 nm, contacted gate pitch 54 nm, minimum metal pitch 36 nm.
- *SuperFin* improvements named and explained (Typical): better source/drain
  growth, improved gate, and the "SuperMIM" capacitor in the metal stack that
  steadies the supply voltage.
- Animation: gate voltage rises, a conducting channel forms in the fin,
  current flows; why wrapping the gate around the fin leaks less than the old
  flat transistor.

### Cross-level tool: Instruction journey
Type or choose an instruction, e.g. `add rax, [rbx]`. The model lights its path:
L1-I > decode into micro-ops > rename > scheduler > load port > L1-D (miss) >
L2 > ring > L3 slice > memory controller > **RAM-3D** (64-byte cache line) >
back to the adder > retire. Latencies shown in cycles and nanoseconds
(Typical figures from public measurements).

### Space notes (separate optional layer; your choice, 10 Dec 2026)
A **Space notes** button in the toolbar switches on an extra section in the
side panel for parts where it matters: why caches and registers in orbit are
upset by radiation (a particle can flip an SRAM bit), how ECC, redundancy and
radiation-hardened processes answer it, and why space processors run slower
and older nodes. Clearly marked as background knowledge, not i5 facts.

---

## 4. Interactions (identical to RAM-3D)

1. **Orbit / zoom / pan** with mouse, touchpad or stylus.
2. **Grab and move** any part; **rotate** freely; **flip** (180 deg) to see the bumps.
3. **Explode slider**: 0 (assembled) to 1 (fully exploded), animated.
4. **Double-click** a part to dive in; **Backspace** or breadcrumb to rise.
5. **Hover** shows a name; **click** opens the side panel: what it is, why it
   exists, real numbers, badge.
6. **Cross-section** plane (through package, core, or FinFET).
7. Toggles: labels, X-ray, *Your i5 / Full die*, reset view.

---

## 5. Visual style

- Same dark slate background, studio lighting, side panel and typography as RAM-3D.
- Real materials at the macro levels: green-brown substrate, mirror-grey silicon
  backside, silver solder balls, gold capacitor ends.
- Colour code shared with RAM-3D where meanings overlap, extended for the CPU:
  **instruction flow = amber**, **data = cyan**, **control / clock = violet**,
  **power = red**, **selected path = white glow**.

---

## 6. Technology and performance (8 GB laptop, Fedora)

- Plain HTML + JavaScript with **Three.js**, vendored locally (shared with RAM-3D
  once both exist), no build step, no Node.js.
- Instancing for repeated parts (balls, bumps, EUs, fins), one level in memory
  at a time, so Iris Xe runs it comfortably.
- To run: `cd ~/Documents/Components-3D/CPU-3D && python3 -m http.server 8001`,
  then open http://localhost:8001.

---

## 7. File layout

```
CPU-3D/
  DESIGN.md              this document
  design/mockup-package-level.png
  index.html
  css/style.css
  js/main.js             scene, camera, controls, level switching
  js/data/tgl.js         all numbers in one place, each with its source and badge
  js/levels/             package.js, die.js, core.js, pipeline.js,
                         logic.js, finfet.js
  js/ui/                 panel.js, breadcrumb.js, instruction-journey.js
  vendor/three/          local copy of Three.js
  SOURCES.md
```

---

## 8. Build plan after approval

1. Package level: explode, drag, rotate, flip, info panel.
2. Die floorplan with ring traffic and the *Your i5 / Full die* switch.
3. Core and pipeline levels with the out-of-order and misprediction demos.
4. Logic and FinFET levels; SRAM vs DRAM comparison.
5. Instruction journey linked to RAM-3D; short guided tour.

Each step ends with a working index.html for you to try.

---

## 9. Questions for you

1. Approved as written (10 Dec 2026).
2. Space notes: decided, a separate optional layer.
3. `lscpu` received; see section 2.6.
