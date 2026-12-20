# RAM-3D: Design Proposal (DDR4 SO-DIMM, 8 GB)

Status: **approved 10 December 2026**. Build steps 1 (module, package), 2 (die, bank) and 3 (subarray, cell) complete.
Date: 10 December 2026

---

## 1. Purpose

To let one hold an 8 GB DDR4 laptop module in the hand, take it apart, and descend
level by level until a single bit is visible as charge on a capacitor, with every
level answering two questions: *what is this part*, and *why does it exist*.

---

## 2. Facts the model is built on (and corrections)

Sources (datasheets, read 10 Dec 2026):
- Micron 16Gb DDR4 SDRAM datasheet (addressing table)
- Samsung DDR4 8Gb C-die Unbuffered SODIMM datasheet (8 GB = 8 x 1Gx8)

### 2.1 Two real ways to build an 8 GB DDR4 SO-DIMM

| Build | Chips | Each chip | Banks per chip | Rows per bank | Columns | Row (page) size |
|---|---|---|---|---|---|---|
| **A: 1Rx16** | 4 | 16 Gbit (2 GB), x16 | 8 (2 bank groups x 4) | 131,072 | 1,024 | 2 KB |
| **B: 1Rx8**  | 8 | 8 Gbit (1 GB), x8   | 16 (4 bank groups x 4) | 65,536 | 1,024 | 1 KB |

Both give a 64-bit data bus: 4 chips x 16 bits, or 8 chips x 8 bits.
One burst of 8 transfers x 8 bytes = **64 bytes = one CPU cache line**. This is
the bridge between the RAM model and the CPU model we shall build later.

Proposal: **Build A is the default** (it matches your "four chips of 2 GB" and
is common in recent laptops); Build B is a switch in the interface. If you send
the part number printed on your module's sticker (or the output of
`sudo dmidecode -t memory`), the default can match your actual stick.

### 2.2 Corrections to the original description

1. *"Four chips of 2 GB each"*: correct for Build A. Note: chip capacity is
   quoted in giga**bits** (16 Gbit = 2 GB).
2. *"Each die has 32 banks in two rows"*: not DDR4. A DDR4 die has **16 banks**
   (x4/x8) or **8 banks** (x16), grouped into **bank groups**. 32 banks belongs
   to DDR5 (8 bank groups x 4). The "two rows" layout is a floorplan choice
   that varies by manufacturer, not a rule of the standard.
3. *"Each chip consists of a die"*: usually one die per package in these
   modules; some packages stack two (dual-die) or more.
4. *"Cells are continuously turned on/off"*: not quite. A bit is stored as
   **charge resting on a capacitor**; the transistor opens only when its row is
   read, written, or refreshed. The charge slowly leaks, so every row is
   re-read and rewritten within **64 ms** (refresh). That leak is why it is
   called *dynamic* RAM.

### 2.3 Honest labelling

Every view carries one of three badges:
- **Standard**: fixed by the DDR4 specification (bank counts, rows, burst length).
- **Typical**: true of common products but varies by maker (die floorplan,
  package wire bonding, PCB layer count).
- **Illustrative**: simplified for clarity (cell counts drawn, proportions).
A live scale bar shows real size (mm, um, nm) even where the drawing is not to scale.

---

## 3. The levels (drill-down path)

Double-click descends; a breadcrumb at the top returns:
`Module > Chip package > Die > Bank > Subarray > Cell`

### Level 0: Module (SO-DIMM)
- 69.6 x 30 mm PCB, 260 gold fingers, off-centre key notch.
- 4 DRAM packages, SPD EEPROM (the small chip that tells the BIOS the timings),
  decoupling capacitors, traces of the fly-by command/address route.
- **Exploded view**: PCB layers separated (signal, ground, power planes;
  Typical), chips lifted off with their solder balls.
- Highlight mode: which pins carry data (DQ), strobes (DQS), address, power.

### Level 1: DRAM package (96-ball FBGA for x16)
- Exploded stack: mould compound, die, die-attach, substrate, wire bonds
  through the centre window, solder ball grid.
- Explains why the die is face-down and bonded through the middle (Typical).

### Level 2: Die floorplan
- 8 banks in 2 bank groups (Build A) or 16 in 4 (Build B).
- Central strip: I/O pads, command decoder, DLL (clock alignment), mode
  registers, refresh counter. Row decoders and column decoders at bank edges.
- Shows why bank groups exist: back-to-back reads to *different* groups can be
  issued faster (tCCD_S vs tCCD_L).

### Level 3: Bank
- A bank is a tiled grid of **subarrays (mats)**, separated by stripes of
  sense amplifiers and local wordline drivers.
- The **row buffer** (2 KB page) drawn as the set of sense amplifiers that hold
  one open row.

### Level 4: Subarray
- A grid of cells (e.g. 32 x 32 drawn; Illustrative) with wordlines running
  one way, bitlines the other, sense amplifiers at the edge.
- **Animation of a read**: ACTIVATE (wordline rises, charge shares onto the
  bitline, tiny voltage swing), SENSE (amplifier latches and restores the
  row), READ (column selected, 8 bits per DQ leave in a burst), PRECHARGE
  (bitlines back to VDD/2). Step-by-step or continuous, with a voltage graph.

### Level 5: One 1T1C cell
- 3D model of a recessed-gate access transistor, a tall cylindrical storage
  capacitor, bitline contact, buried wordline (Typical of modern DRAM;
  Illustrative proportions).
- Charge shown as particles: write a 1, watch it leak, watch refresh restore it.
- Readouts: capacitance (order of 10 fF), stored electrons (order of tens of
  thousands), retention window 64 ms. Orders of magnitude only; exact values
  are proprietary.

### Cross-level tool: Address journey
Enter a physical address (or press "random"). The model lights up the path:
module > all 4 chips (they act together as one rank) > bank group > bank >
row > column > burst of 8 > 64-byte cache line. A simple, labelled address
mapping is used (Illustrative; real memory controllers scramble bits).

---

## 4. Interactions

1. **Orbit / zoom / pan** with mouse or touchpad (and stylus on a tablet).
2. **Grab and move** any part; **rotate** it freely; **flip** button (180 deg).
3. **Explode slider**: 0 (assembled) to 1 (fully exploded), animated.
4. **Double-click** a part to dive in; **Backspace** or breadcrumb to rise.
5. **Hover** shows a name; **click** opens the side panel: what it is, why it
   exists, real dimensions, badge (Standard / Typical / Illustrative).
6. **Cross-section** plane to cut through the package or cell.
7. Toggles: labels, build A/B, X-ray (transparent housings), reset view.

---

## 5. Visual style

- Dark slate background, soft studio lighting, realistic materials at the
  macro levels (green solder mask, gold fingers, black mould compound,
  silicon grey), shifting to clean schematic colours at the micro levels.
- One consistent colour code throughout: **wordline = amber**, **bitline =
  cyan**, **charge = blue**, **sense amp = green**, **selected path = white glow**.
- Side panel in a calm serif/sans pairing, readable for hand-copying notes.

---

## 6. Technology and performance (8 GB laptop, Fedora)

- Plain HTML + JavaScript with **Three.js** (3D library). No build step,
  no Node.js required.
- Cells drawn with *instancing* (one draw call for thousands of copies), and
  only the current level is kept in memory, so it runs on integrated graphics.
- Three.js stored locally in `vendor/` (about 1 MB) so it works offline.
- To run: `cd ~/Documents/Components-3D/RAM-3D && python3 -m http.server 8000`,
  then open http://localhost:8000. (Browsers block local JS modules opened by
  double-click; a tiny local server is the standard remedy. Python ships with
  Fedora.)

---

## 7. File layout

```
Components-3D/
  README.md              project conventions, list of components
  RAM-3D/
    DESIGN.md            this document
    index.html           entry point
    css/style.css
    js/main.js           scene, camera, controls, level switching
    js/data/ddr4.js      all numbers in one place (with source notes)
    js/levels/           module.js, package.js, die.js, bank.js,
                         subarray.js, cell.js
    js/ui/               panel.js, breadcrumb.js, address-journey.js
    vendor/three/        local copy of Three.js
    SOURCES.md           datasheets and references used
```

---

## 8. Build plan after approval

1. Module + package levels with explode, drag, rotate, flip, info panel.
2. Die + bank levels, Build A/B switch.
3. Subarray + cell levels with read and refresh animations.
4. Address journey, polish, and a short guided tour.

Each step ends with a working index.html for you to try.

---

## 9. Questions for you

1. Approve as written, or change anything?
2. Build A (4 chips) as default, or your module's exact build if you send the part number?
3. Multi-file layout with a local server (recommended), or one single
   index.html file that opens by double-click (harder to maintain)?
