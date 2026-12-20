# SSD-3D: Design (your Intel SSD 660p, M.2 2280 NVMe, 3D QLC NAND)

Status: **approved 10 December 2026**; all five build steps done (10 December 2026). Revised the same day to match your own
drive (Intel SSD 660p, identified from your command output; section 2.1).
Date: 10 December 2026
Sister models: RAM-3D, CPU-3D and GPU-3D (same look, same controls, same accuracy
badges, same Space notes layer).

---

## 1. Purpose

RAM forgets everything the instant power is removed; the SSD is where your files
survive the night. It does so with a cell that is, at heart, a transistor with a
tiny insulated "pocket" in which electrons can be **trapped for years without any
power at all**. Almost everything else in an SSD exists to cope with the awkward
habits of that cell: it can only be written in large pages, only erased in very
much larger blocks, it wears out after some thousands of writes, and it leaks a
little and makes small errors. The model descends from the drive in your laptop to
a single trapped charge, and at every level the side panel answers *what is this
part* and *why does an SSD need it*.

The central idea the model is built to make visible:

> **The SSD is a small computer of its own.** Its controller runs firmware that
> constantly translates the addresses your operating system uses into physical
> places in the flash, moves data about behind your back, and corrects errors,
> so that the flash *appears* to be a simple, perfect, rewritable disk.

---

## 2. Facts the model is built on

### 2.1 Which SSD: your own Intel SSD 660p

Your command output (10 December 2026) identifies the drive exactly:

| Your output | What it means |
|---|---|
| `nvme0n1 476.9G INTEL SSDPEKNW512G8 nvme` | **Intel SSD 660p, 512 GB** (512 x 10^9 bytes = 476.9 GiB, the unit Linux uses) |
| `Intel Corporation SSD 660P Series (rev 03)` | the same drive, seen as a PCIe device |
| `LnkCap: Speed 8GT/s, Width x4` | the drive *can* use 4 lanes of PCIe 3.0 |
| `LnkSta: Speed 8GT/s, Width x2 (downgraded)` | in your laptop it is **running on 2 lanes** |
| `fr 004C` | firmware version 004C |
| `hmpre 0`, `hmmin 0` | it asks for **no Host Memory Buffer**: it has its own DRAM |

**The model is therefore built on your 660p.** It turns out to be an unusually
instructive drive: it uses **QLC** flash (4 bits per cell, one of the first consumer
drives to do so, 2018), **floating-gate** cells, a **DRAM chip**, and in your laptop
a **two-lane** link. A switch (top right) changes it to a **DRAM-less TLC drive with
HMB**, the other common laptop design, so that the DRAM and HMB lessons both remain.

**On the "x2 (downgraded)".** Unlike the MX330's speed downgrade (which was power
saving at idle and recovers under load), a narrower *width* almost always means that
only two lanes are wired to that M.2 slot, or that the link trained to two. I
believe the former (my inference; ASUS does not publish it). It costs you little:
PCIe 3.0 x2 carries 1.97 GB/s, above the 660p 512 GB's rated 1.5 GB/s read.
(The address `10000:e1:00.0`, with its unusual "10000" domain, suggests the drive sits
behind Intel's Volume Management Device, VMD; also my inference.)

### 2.2 The drive (Standard where a specification or Intel defines it)

| Property | Value | Badge |
|---|---|---|
| Form factor | M.2 **2280** = 22 mm wide x 80 mm long, **single-sided** (all parts on top) | Standard (M.2), Typical (660p) |
| Edge connector | 75 positions, up to 67 pins; **M key** = notch at pins 59 to 66; carries PCIe x4 (or SATA) | Standard |
| Power | 3.3 V from the slot | Standard |
| Link | PCIe 3.0, 8 GT/s per lane, 128b/130b coding: x4 = 3.94 GB/s, **x2 (yours) = 1.97 GB/s** each way | Standard, derived; your output |
| Protocol | NVMe 1.3 | Typical |
| Controller | **Silicon Motion SM2263**, 4 NAND channels, Intel's own firmware | Typical (AnandTech, Tom's Hardware) |
| DRAM | **256 MB DDR3L** (Nanya), beside the controller: holds the address map | Typical |
| Flash | **4 dies x 1 Tbit** Intel/Micron 64-layer 3D **QLC** = 512 GiB raw, in one package (my inference from the 1 TB model's two 512 GB packages) | Typical |
| Capacity | 512 GB = 476.9 GiB visible; raw 512 GiB; **about 7 %** kept back for the controller | your output, derived |
| SLC cache | 6 GB always, growing to as much as 76 GB when the drive is empty | Typical (AnandTech) |
| Rated speed | 1,500 MB/s read, 1,000 MB/s write (into the SLC cache) | Typical (Tom's Hardware) |
| Endurance | **100 TB written** over a 5-year warranty: about 195 full-drive writes | Standard (Intel), derived |

### 2.3 The 1 Tbit QLC die (Typical; some numbers not public)

| Property | Value | Badge |
|---|---|---|
| Word-line layers | 64 (second-generation Intel/Micron 3D NAND) | Typical |
| Die area | **159.7 mm2**, 6.41 Gbit/mm2, the densest 64-layer die when shown (2018) | Typical (PC Watch, from the conference paper) |
| Cell | **vertical floating gate** | Typical (Tom's Hardware) |
| Circuits | **CMOS under the array**: control circuits built beneath the memory | Typical |
| Programming | two steps: first 8 levels (as TLC), then each split into 2, giving 16 | Typical (PC Watch) |
| Planes, page size, block size, timings | **not published** for this die; drawn as 4 planes and 16 KiB pages like its generation | Illustrative |

For exact timings the model uses, as a reference, a TLC die whose datasheet *is*
public (Frontgrade UT81NDQ512G8T, 512 Gbit, which is also characterised for
radiation): **4 planes, 504 blocks per plane, 2304 pages per block, 18,592-byte page
(16,384 data + 2,208 spare), read 51 to 88 us, program about 1.9 ms, erase about
15 ms, 3,000 cycles as TLC and 40,000 as SLC.** QLC is slower to program and
endures fewer cycles (about 1,000 is the usual figure; Typical).

### 2.4 3D NAND structure (Typical: industry analyses)

- Word lines are stacked in layers (64 in your die, 96 to 232 in later ones, usually
  in two "decks" from 128 layers). Vertical spacing is about **43 to 58 nm**
  (TechInsights).
- A vertical hole is etched through all layers and lined with insulators and a
  **polysilicon channel** around an oxide core. Each crossing of a word line with a
  hole is **one cell**; one hole is **one NAND string**.
- **Floating gate (your die)**: at each layer the cell has its own small ring of
  conducting polysilicon, insulated all round, that holds the electrons.
  **Charge trap (most newer dies, Micron from 128 layers)**: one continuous insulating
  silicon-nitride film in which electrons are held in place by defects. The model
  draws your floating gate, with charge trap as a comparison.
- Control circuits sit **underneath** the array: Micron/Intel "CMOS under array",
  SK hynix "periphery under cell", Samsung "cell over periphery" (TechInsights).

### 2.5 The NVMe conversation (Standard, NVM Express specification)

- The driver writes a **64-byte command** into a **submission queue** in system RAM,
  then writes the new tail position into a **doorbell register** on the SSD (over PCIe).
- The SSD fetches the command, does the work, copies data directly to or from RAM
  (DMA), writes a **16-byte completion entry** into a **completion queue**, and raises
  an interrupt. A "phase bit" tells the driver which entries are new.
- One admin queue pair, plus many I/O queue pairs, typically one per CPU thread
  (your i5 has 8), so no thread waits for another.

### 2.6 Some numbers the model derives (shown with their arithmetic)

- **Where the bottleneck is when reading**: 4 dies x 4 planes = only 16 arrays
  working at once; 4 channels; PCIe 3.0 x2 = 1.97 GB/s; rated 1.5 GB/s. With only
  four dies, the 512 GB model is limited by its **flash parallelism** more than by
  your two-lane link. (Approximate; die timings Illustrative.)
- **Why writes collapse after a long copy**: the drive first writes into flash used
  as **SLC** (1 bit per cell, quick to program). When the cache fills, data must be
  written as QLC, which is very slow: reviewers measured the 1 TB model falling to
  about **100 MB/s**; the 512 GB, with half the dies, cannot do better (Typical,
  Tom's Hardware). The model animates the cache filling.
- **How long it lasts**: 100 TBW / 512 GB is about 195 full writes of the drive;
  ordinary use writes perhaps tens of GB a day, i.e. many years.
- **Compared with RAM-3D**: a DRAM read is about 0.1 us; a NAND page read is about
  60 us or more, some **600 times slower**, and a NAND program thousands of times
  slower again.

### 2.7 Honest labelling (same three badges)

- **Standard**: M.2, PCIe, NVMe, ONFI specifications; makers' own datasheets.
- **Typical**: third-party analyses (TechInsights, AnandTech, Tom's Hardware, PC Watch)
  and arrangements common to this class of drive.
- **Illustrative**: simplified or not public. In particular, the QLC die's plane,
  page and block geometry and timings, and the SM2263's internal layout, are not
  published, so they are drawn Illustrative.

A live scale bar shows real size (mm, um, nm) wherever the drawing is to scale.

---

## 3. The levels (drill-down path)

Double-click descends; the breadcrumb returns:
`Drive > NAND package > Die > Block > String > Cell`
with a side branch `Drive > Controller` (FTL, ECC, wear levelling).

### Level 0: The drive, in its M.2 slot
- The 80 mm board, to scale: **M key edge connector** with its 67 gold fingers and
  notch, the **SM2263 controller**, the **256 MB DRAM**, the **NAND package**
  (variant switch: DRAM-less TLC drive with two packages and no DRAM), a few power parts (3.3 V in, 1.2 V and lower out), the label, the screw
  notch at the far end.
- **Exploded view**: label peeled, packages lifted off their balls, board layers
  separated (signal, ground, power; Typical), the laptop's M.2 socket and screw.
- Ghost of the i5-1135G7 (from CPU-3D) and system RAM (from RAM-3D), with the
  **PCIe lanes**: four pairs drawn, **two of them lit** (your laptop's x2 link).
- **Bandwidth bars**, to scale: DDR4 51.2 GB/s, PCIe 3.0 x4 3.94 GB/s, your x2
  1.97 GB/s, rated read 1.5 GB/s, QLC write after the SLC cache is full ~0.1 GB/s.
- Animation "**Where does the map live?**": the controller looks up a logical
  address in its own DRAM (your 660p) or reaches back across PCIe into **your RAM**
  (HMB variant).

### Level 1: NAND package
- BGA package (typically 132 or 152 balls; Typical), substrate, and **4 dies stacked
  like a staircase** (your 660p: 4 x 1 Tbit QLC), each offset so that its edge pads can be wired; gold **wire
  bonds** from each die down to the substrate; the dies share one 8-bit channel and
  are chosen one at a time by "chip enable" lines.
- Exploded: mould removed, dies fanned apart with their thin die-attach film.
  Package size and ball count Typical.

### Level 2: Die (to scale in mm; layout Typical)
- **4 planes**, each a large array; along each plane edge the **page buffer** (one
  16 KiB latch row) and the **staircase** where each word-line layer steps out to
  reach its contact.
- The **control logic, charge pumps** (which make the ~20 V needed to push electrons
  through the oxide from a ~2.5 V supply) and **I/O pads** along one edge; the CMOS
  circuits **beneath** the array shown by X-ray.
- Animation: four planes reading at once, pages flowing into page buffers, then out
  through the 8-bit bus one byte per transfer.

### Level 3: Block (to scale in um; counts Typical, structure Standard)
- One block cut out in 3D: the stack of **64 word-line layers**, the forest of
  vertical strings, **bit lines** running across the top, **select gates** top and
  bottom, the **common source** at the base, and the **slits** that separate one
  block from the next.
- The three units that rule an SSD, highlighted in turn:
  - **Cell**: a word line crossing a string.
  - **Page** (16 KiB): one word line across all bit lines, read or written together.
  - **Block** (tens of MiB; 36 MiB in the reference TLC die): the whole stack, **erased together**.
- Why this asymmetry exists: erase pulls electrons out by applying ~20 V to the
  shared **substrate/channel**, which every cell in the block touches.
- Actions: **Read a page**, **Program a page**, **Erase the block**, with voltages
  drawn on each line.

### Level 4: String (to scale in nm)
- One vertical NAND string: 64 cells in series between a top select transistor
  and a bottom one, like beads on a thread.
- Cut-away of the hole, your **floating-gate** cell: word line (control gate),
  inter-gate insulator, **polysilicon floating-gate ring**, tunnel oxide, polysilicon
  channel, oxide core. Toggle to the charge-trap version (continuous **silicon
  nitride** film). Dimensions Typical/Illustrative.
- **How a read works**: every unselected word line gets a high "pass" voltage so its
  cell conducts regardless; the selected one gets a reference voltage; if current
  flows down the string, the cell's threshold is below the reference. Animated.

### Level 5: Cell (the physics level)
- **What the stored electrons do**: electrons on the floating gate repel the channel's
  electrons, so a higher gate voltage is needed to switch the cell on. The cell's
  **threshold voltage (Vth)** *is* the stored value.
- **SLC / MLC / TLC / QLC switch** (QLC, yours, by default): 2, 4, 8, 16 voltage windows drawn as bell-shaped
  distributions; why each extra bit halves the margin, slows programming, and cuts
  endurance (Typical: SLC ~50k-100k, TLC ~3k, QLC ~1k cycles).
- **Programming** by small steps (ISPP, "incremental step pulse programming") with
  a verify after each pulse, so the electrons land in the right window. Animated,
  with Fowler-Nordheim tunnelling explained from first principles, and your die's
  **two-step QLC programming** (8 levels, then 16).
- **What goes wrong**, each a slider: **retention** (charge slowly leaking, windows
  drifting), **wear** (each cycle damages the tunnel oxide, windows widening),
  **read disturb**, and **neighbour interference**. Each leads to bit errors, which
  is why ECC exists.
- Comparison toggle: floating-gate cell (conducting polysilicon pocket) vs
  charge-trap cell (insulating nitride).
- A link to RAM-3D's 1T1C cell: a capacitor that leaks in milliseconds versus a trap
  that holds for years.

### Side branch: Controller (functional layout Illustrative)
The controller's firmware, shown as working machinery, with four demonstrations:
1. **FTL (flash translation layer)**: a logical block address (what Linux asks for)
   is looked up in the **mapping table** and turned into channel, die, plane, block,
   page. Rewriting a file does not overwrite in place; it writes to a **fresh page**
   and marks the old one **stale**.
2. **Garbage collection**: blocks fill with a mix of valid and stale pages; the
   controller copies the valid ones elsewhere and erases the block. A live counter
   shows **write amplification** (flash writes / host writes). TRIM explained.
3. **Wear levelling**: a heat-map of 2016 blocks' erase counts; with and without
   levelling, which block dies first.
4. **ECC**: a 16 KiB page with simulated bit errors; the spare area's parity
   (LDPC in modern controllers; Typical) corrects them; above the limit, the
   controller retries the read with shifted reference voltages ("read retry").

### Cross-level tool: "Save a file" / "Read a file" journey
Follow one 4 KiB read from your program: system call > Linux NVMe driver writes a
64-byte command into a **submission queue in RAM** (RAM-3D) > doorbell write across
PCIe > controller fetches the command > **FTL lookup** (in the 660p's own DRAM, or
across PCIe in HMB for the variant) > channel > die > plane > **sense the page** (~60 us) > page buffer > channel >
**ECC decode** > DMA into your RAM > completion entry + interrupt > CPU-3D's core
resumes the program. Time counted at each step; the NAND read is shown to dominate.
The write journey adds the SLC cache and, later, garbage collection.

### Space notes (separate optional layer, as in CPU-3D and GPU-3D)
Why flash is the standard mass storage on satellites, and its hazards there:
radiation slowly shifts trapped charge (total ionising dose), single particles can
flip bits in page buffers or hang the control logic (SEFI), and the charge pumps
are vulnerable during writes. Mitigations: stronger ECC, scrubbing (re-reading and
rewriting data periodically), redundant copies, and parts characterised for
radiation, such as the very 512 Gbit-per-die TLC part this model's die numbers come
from (30 to 50 krad(Si) total dose). Marked as background knowledge.

---

## 4. Interactions (identical to the sister models)

1. Orbit / zoom / pan with mouse, touchpad or stylus.
2. Grab and move any part; rotate freely; flip (180 deg) to see the underside.
3. Explode slider: 0 (assembled) to 1 (fully exploded), animated.
4. Double-click a part to dive in; Backspace or breadcrumb to rise.
5. Hover shows a name; click opens the side panel: what it is, why it exists,
   real numbers, badge.
6. Cross-section, X-ray, labels, reset; keys as in CPU-3D.
7. Top right switch: **Your 660p (QLC, DRAM) / DRAM-less TLC (HMB)**; at the cell level,
   **SLC / MLC / TLC / QLC**.

---

## 5. Visual style

- Same dark slate background, lighting, side panel and typography as CPU-3D.
- Real materials at the macro levels: dark green or black circuit board, gold
  fingers, black packages with white print, mirror silicon, copper-gold bond wires.
- Colour code shared with the sister models: **instruction / command flow = amber**,
  **data = cyan**, **control / clock = violet**, **power = red**,
  **PCIe / memory traffic = yellow**, and one new colour, **trapped charge
  (electrons) = green**.

---

## 6. Technology and performance (8 GB laptop, Fedora)

- Plain HTML + JavaScript with Three.js r187 vendored locally, no build step.
- engine.js and common.js copied from GPU-3D unchanged where possible; instancing
  for the 67 fingers, hundreds of balls, thousands of strings and blocks; one level
  in memory at a time.
- Run: `cd ~/Documents/Components-3D/SSD-3D && ./run.sh`, then open
  http://localhost:8003 (8003, so that RAM-3D on 8000, CPU-3D on 8001 and GPU-3D on
  8002 can run at the same time). `./run.sh --with-ram` also serves RAM-3D for the
  cross-links.
- Large-screen layout first. Phone layout is added afterwards in the separate
  phone-friendly thread, as for the other explorers.

---

## 7. File layout

```
SSD-3D/
  DESIGN.md              this document
  design/mockup-drive-level.png   (drawn before your drive was known: generic TLC)
  index.html  run.sh  README.md  SOURCES.md
  css/style.css
  js/main.js  js/engine.js  js/journey.js
  js/data/ssd.js         every number and explanation, with source and badge
  js/levels/             drive.js, package.js, die.js, block.js, string.js,
                         cell.js, controller.js
  js/util/textures.js
  vendor/three/
```

---

## 8. Build plan after approval (I shall ask before each step)

1. Drive and package levels, 660p / DRAM-less switch, bandwidth bars, "Where does the map live?".
2. Die and block levels with read / program / erase actions.
3. String and cell levels (Vth windows, ISPP, retention and wear).
4. Controller side branch: FTL, garbage collection, wear levelling, ECC.
5. Read/write journey linked to RAM-3D and CPU-3D, guided tour, Space notes completed.

Each step ends with a working index.html for you to try.

---

## 9. Decisions

1. Design approved by you, 10 December 2026.
2. Basis: your own drive (Intel SSD 660p 512 GB), chosen by me at your request, because
   it is real, well documented by reviewers, and teaches more than a generic drive
   (QLC, floating gate, DRAM, a two-lane link). The DRAM-less TLC drive remains as a switch.
3. The mockup shows the earlier generic drive; step 1 will show the 660p itself.
