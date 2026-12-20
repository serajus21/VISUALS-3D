# M1-3D: Design (Apple M1, 5 nm system on a chip, with unified memory)

Status: **approved 10 December 2026**; build steps 1 (package), 2 (die), 3 (memory system, LPDDR4X), 4 (cores, GPU core, Neural Engine) and 5 (transistor, journey, tour, history, Space notes) done the same day: complete.
Date: 10 December 2026
Family: the first model in **Apple-3D**. Same look, controls, accuracy badges and
optional Space notes as RAM-3D, CPU-3D, GPU-3D and SSD-3D, so that what you learnt
there carries straight over.

---

## 1. Purpose, and one gentle correction

You asked how Apple "compacted everything into one chip: CPU, GPU, Neural Engine
and RAM". It is indeed a remarkable piece of engineering, but if I may offer a
correction at the outset, it is not quite one chip:

- **One die** (one slab of silicon, about 119 mm2) holds the CPU cores, GPU,
  Neural Engine, caches, memory controllers and dozens of smaller engines. This is
  the **system on a chip (SoC)**.
- **The RAM is not on that die.** It is two separate, ordinary-looking
  **LPDDR4X memory packages**, made by a memory maker (SK hynix in the teardowns),
  soldered **beside** the die on the **same package substrate** (the small
  circuit board the die sits on). Apple calls the whole assembly the "M1".
- The **SSD flash**, the **power chips** and the **Wi-Fi** are not in the M1 at
  all; they are elsewhere on the Mac's logic board. (The SSD *controller* is on
  the die, which is why SSD-3D's story continues here.)

So the true achievement is threefold, and the model is built to make all three
visible:

> 1. **Integration**: everything that *computes* is on one die, joined by wires
>    millimetres long instead of centimetres of board.
> 2. **Proximity**: the memory sits a few millimetres away, on the same
>    substrate, with short, low-power connections.
> 3. **Sharing (unified memory)**: CPU, GPU, Neural Engine, camera processor and
>    video engines all read and write **one pool** of memory, through one shared
>    cache, so data is **handed over by passing an address, not by copying it**.

Your own laptop (i5-1135G7 + MX330, from CPU-3D and GPU-3D) is the perfect
contrast, and the model shows it side by side throughout.

---

## 2. Facts the model is built on

Apple publishes very little, so each fact carries one of the familiar badges:

- **Standard**: stated by Apple, or by a public specification (JEDEC LPDDR4X, Arm).
- **Typical**: measured or seen by independent analysts (AnandTech, TechInsights,
  System Plus Consulting, iFixit, Dougall Johnson's Firestorm measurements,
  Angstronomics, EE Times).
- **Illustrative**: not public; drawn plausibly and labelled so.

### 2.1 The chip as Apple describes it (Standard, Apple newsroom, 10 Nov 2020)

| Property | Value |
|---|---|
| Process | 5 nm (made by TSMC on its N5 process; Typical) |
| Transistors | **16 billion** |
| CPU | 8 cores: **4 high-performance** ("Firestorm") + **4 high-efficiency** ("Icestorm"; the efficiency cores use about a tenth of the power) |
| GPU | 7 or 8 cores, "nearly 25,000 threads", **2.6 TFLOPS** |
| Neural Engine | **16 cores, 11 trillion operations per second** |
| Memory | "unified memory ... a single pool within a custom package": 8 or 16 GB |
| Also on the die | Secure Enclave, image signal processor (ISP), storage (SSD) controller with AES encryption, media encode/decode engines, Apple Thunderbolt / USB 4 controllers (40 Gbit/s) |

### 2.2 Inside the die (Typical: die-shot analyses and measurements)

| Property | Value | Source |
|---|---|---|
| Die area | about **119 to 120.5 mm2** | WikiChip; TechInsights via Tom's Hardware |
| Average density | 16 bn / 119 mm2 = **about 134 million transistors per mm2** | derived |
| Firestorm cluster | 4 cores, **12 MB L2 shared**; each core L1: **192 KB instruction + 128 KB data**; up to **3.2 GHz** | Wikipedia, Eclectic Light, WikiChip |
| Icestorm cluster | 4 cores, **4 MB L2 shared**; each core L1: 128 KB + 64 KB; about 2.06 GHz | same |
| System level cache (SLC) | **8 MB**, shared by *every* block on the die | AnandTech (M1 Max review) |
| GPU | 8 cores x 16 execution units x 8 ALUs = **1,024 ALUs** | Eclectic Light, Wikipedia |
| GPU clock | 2.6 TFLOPS / (1,024 ALUs x 2 operations per fused multiply-add) = **about 1.27 GHz** | derived |
| Floorplan | CPU clusters, GPU, Neural Engine, SLC and memory interfaces identified; **about a third of the die not identified** by any analyst | TechInsights, System Plus |
| Matrix coprocessor (AMX) | an undocumented matrix unit beside the CPU clusters | Typical (Eclectic Light; reverse-engineered) |

Note: an early report said M1's SLC was smaller than the A14's 16 MB; AnandTech's
later measurement gives 8 MB, which I adopt.

### 2.3 The Firestorm core (Typical: AnandTech, Dougall Johnson)

- **8-wide decode** (8 instructions per cycle), the widest of its day; your i5's
  Willow Cove decodes about 4 to 5.
- Out-of-order window of **about 630 instructions** (Willow Cove: 352).
- **6 integer ALUs** (two can branch), **4 load/store units** (up to 3 loads and 2
  stores per cycle), **4 x 128-bit floating-point / NEON (SIMD) pipes**.
- L1 data hit in **3 cycles**.
- Why such a wide core suits Arm: Arm64 instructions are all **4 bytes long**, so
  eight can be found and decoded in parallel easily; x86 instructions are 1 to 15
  bytes, and finding where each begins is the costly part (as CPU-3D showed).

### 2.4 Unified memory (Standard: JEDEC; Typical: teardowns)

| Property | Value | Source |
|---|---|---|
| Type | **LPDDR4X-4266** (4,266 million transfers per second per pin) | Typical (Wikipedia, Tom's Hardware) |
| Width | **128 bits** = 8 channels x 16 bits | Typical (TechInsights via Tom's Hardware) |
| Peak bandwidth | 4,266 MT/s x 16 bytes = **68.3 GB/s**, shared by all blocks | derived |
| Packages | **2**, side by side, beside the die, on the same substrate; not stacked on top (as phones do) | Typical (iFixit, EE Times) |
| Maker | SK hynix (in the teardowns) | Typical |
| 8 GB model | 2 x 4 GB; 16 GB model: 2 x 8 GB, same packages at double density | Typical (iFixit, EE Times) |
| Package internals | number of dies per package, their size and banks: not published for these parts | Illustrative |

Comparison numbers, from your laptop:

| | M1 | Your i5 + MX330 |
|---|---|---|
| Memory the CPU sees | 68.3 GB/s, LPDDR4X, 128-bit, on package | 51.2 GB/s, DDR4-3200, 2 channels, on the board |
| Memory the big GPU sees | the **same pool**, same 68.3 GB/s | its **own 2 GB GDDR5**, 56 GB/s, reached from the CPU across **PCIe 3.0 x4** |
| Handing a picture CPU to GPU | pass a pointer (address) | copy it across PCIe |

**An honest nuance** (the model says this plainly): your **Iris Xe** also shares
system RAM with the CPU, so "shared memory" alone is not new. What is distinctive
in the M1 is the *scale* and *completeness*: a large GPU, the Neural Engine, the
camera and video engines all sit behind **one shared 8 MB cache and one set of
memory controllers**, with memory close by on the package, and the software was
designed from the start to pass pointers rather than copy.

### 2.5 The package (Typical: EE Times, System Plus, iFixit)

- The die is **flip-chip** mounted (circuit side down, on tiny solder bumps) on a
  **BGA substrate**, the same style as Apple's iPad A12X/A12Z.
- A thin metal **lid** covers only the die's half of the substrate; the memory
  packages beside it are uncovered.
- X-ray CT shows **silicon decoupling capacitors** both on the surface and
  **embedded inside** the substrate (tiny reservoirs of charge that steady the
  supply voltage when billions of transistors switch at once).
- Package size, ball count and substrate layers: **not published**: Illustrative.

### 2.6 The transistor (Typical: Angstronomics, measured on Apple A15, same N5 family)

- TSMC N5 FinFET: **contacted gate pitch about 51 nm**, **fin pitch 28 nm**,
  standard-cell height **about 210 nm** (2 fins per transistor in the dense library),
  smallest metal pitch about 28 nm.
- Compared with your i5's Intel 10 nm (gate pitch 54 nm, fin 34 nm, from CPU-3D):
  close relatives, which the model shows at true relative scale.

### 2.7 What is not known, and will be drawn Illustrative

The exact position and shape of the smaller blocks (Secure Enclave, ISP, media,
Thunderbolt, display), the GPU core's inside, the Neural Engine's inside, the
fabric that joins the blocks, the memory packages' insides, and the package size.
Where die shots exist, the layout follows them; everything else is marked.

---

## 3. The levels (drill-down path)

Double-click descends; the breadcrumb returns:
`Package > Die > { P-cluster > Firestorm core | E-cluster | GPU core | Neural Engine | Memory system > LPDDR4X package } > Transistor`

### Level 0: The M1 package (the "chip" you would hold)
- Substrate, the **SoC die** under its lid, the **two LPDDR4X packages** beside it,
  surface and embedded decoupling capacitors, solder balls underneath.
- **Exploded view**: lid lifted; die raised on its bump field; memory packages
  raised on their own balls; substrate split into layers; the 128 memory wires
  drawn as **8 glowing channels** from the die's edge into the two packages.
- **"What is in the M1, and what is not"** switch: highlights on-die blocks,
  on-package memory, and ghosts of what lives elsewhere on the logic board (SSD
  flash, power chips, Wi-Fi), answering your question exactly.
- **"Your laptop" comparison** (side by side, true scale): your i5 package (CPU die
  + PCH die), separate DDR4, separate MX330 with its own GDDR5, joined by board
  traces and PCIe. A ruler shows how far a byte must travel in each.

### Level 1: The die (floorplan; layout Typical, small blocks Illustrative)
- Two CPU clusters (4 Firestorm + 12 MB L2; 4 Icestorm + 4 MB L2), the 8 GPU cores,
  the 16-core Neural Engine, the 8 MB SLC, the memory controllers and their PHYs
  (the analogue circuits that drive the wires) along the edges, AMX, Secure Enclave,
  ISP, media engines, display, Thunderbolt / USB 4, SSD controller, and the
  **fabric** joining them. Unidentified regions are shown honestly as "unknown".
- **Live traffic**: coloured packets from every block converge on the SLC and
  memory controllers, showing that all of them share one road to memory.
- **Power view**: blocks light by how much power they draw in four scenarios
  (idle, web page, video call, game), showing why unused blocks can be switched
  off entirely (Illustrative numbers, labelled so).
- **"Why one die?"**: the energy to move data rises steeply with distance
  (on the same die, across a package, across a board; Typical, from published
  engineering estimates, labelled with their source).

### Level 2a: Firestorm core (functional layout, as CPU-3D's core level)
- Fetch, 8-wide decode, rename, the ~630-entry window, 6 integer + 4 load/store +
  4 SIMD units, L1 caches. A toggle overlays **Willow Cove (your i5)** at the same
  scale of *width*, so the difference in philosophy is seen, not just read.
- A short **x86 vs Arm decode** animation: fixed 4-byte instructions vs variable
  1 to 15 bytes.

### Level 2b: Icestorm cluster
- Narrower, slower, far more frugal cores; an animation moves a task from a
  Firestorm to an Icestorm core and shows the power falling (Illustrative ratio,
  Apple's "a tenth of the power").

### Level 2c: GPU core (structure Typical, inside Illustrative)
- 16 execution units x 8 ALUs; register files; texture units; tile memory.
- **Tile-based deferred rendering**: the screen cut into small tiles, each finished
  inside the GPU's on-chip memory before being written once to RAM, which is how a
  GPU that shares 68 GB/s with everyone else saves bandwidth (Typical).
- Links back to GPU-3D's warp and SIMT lessons (same idea, different maker).

### Level 2d: Neural Engine (Illustrative inside)
- 16 cores, 11 trillion operations per second. Animation of what it is for:
  multiply-and-add on large grids of numbers (a small neural network recognising a
  face), and why a dedicated engine does this with far less energy than the CPU.

### Level 2e: The memory system (the central level of the model)
- SLC, fabric, memory controllers, 8 x 16-bit channels, the two LPDDR4X packages.
- **"One pool"** demonstration: an image sits once in memory; CPU, GPU and Neural
  Engine each receive only its **address**, and each reads it in turn. Beside it,
  your laptop: the same image copied from DDR4, across PCIe, into GDDR5 and back.
  Time and energy tallied for both (bandwidth-derived, Typical; energy Illustrative).
- Who gets the bandwidth when everyone wants it at once (a simple arbitration
  animation; Illustrative policy).

### Level 3: LPDDR4X package (structure Standard; internals Illustrative)
- Stacked memory dies, 16-bit channels, low-voltage signalling (0.6 V I/O in
  LPDDR4X, the "X"), self-refresh for sleep.
- From here, a link to **RAM-3D**, whose bank and 1T1C cell levels explain the
  memory dies themselves.

### Level 4: Transistor (TSMC N5 FinFET)
- Fins, gate, contacts and the first metal layer at true size in nanometres, with
  your Intel 10 nm transistor from CPU-3D beside it for comparison.

### Cross-level tool: Journey "One photo through the whole chip"
A camera frame arrives > **ISP** cleans it and writes it once into unified memory >
**Neural Engine** finds the faces (given only the address) > **GPU** applies a
filter (same address) > **CPU** decides what to show > **display engine** reads it
out to the screen. At each stop the packet travels die > SLC > memory controller >
LPDDR4X and back, with time counted. A second pass replays it on your laptop, with
the copies across PCIe made visible.

### Guided tour
About ten stops in order, answering "how did they fit it all in?" from the outside
in, ending at the transistor. As in the sister models, it can be left at any stop.

### History panel (short)
Why Apple left Intel in 2020: a decade of its own phone chips (A4 in 2010 to A14),
performance per watt, and control of the whole design. The M1 is essentially an
enlarged **A14** (same Firestorm/Icestorm cores). How old Intel programs still ran:
**Rosetta 2** translated them, helped by a hardware switch that makes the M1 order
memory operations as x86 does (Typical, reverse-engineered).

### Space notes (optional layer, as before)
Why spacecraft designers also want everything on one chip (fewer parts, fewer
solder joints to crack under vibration and heat cycling, less power and mass),
and what makes it hard: a dense 5 nm die is more easily upset by a single charged
particle, memory beside the die still needs error correction and scrubbing, and
an SoC cannot be partly replaced. Radiation-tolerant SoCs built for space are
noted for comparison. Marked as background knowledge.

---

## 4. Interactions (identical to the sister models)

1. Orbit / zoom / pan with mouse, touchpad or stylus.
2. Grab and move any part; rotate freely; flip to see the underside.
3. Explode slider: assembled to fully exploded, animated.
4. Double-click a part to dive in; Backspace or breadcrumb to rise.
5. Hover shows a name; click opens the side panel: what it is, why it exists,
   real numbers, badge.
6. Cross-section, X-ray, labels, reset; the same keys as CPU-3D.
7. Top right switch: **8-core GPU / 7-core GPU** and **8 GB / 16 GB**.

---

## 5. Visual style

- Same dark slate background, lighting, side panel and typography as before.
- Real materials: green-brown substrate, matte black memory packages with white
  print, a brushed metal lid, mirror silicon with a coloured floorplan.
- Shared colour code: **instructions = amber**, **data = cyan**, **control /
  clock = violet**, **power = red**, **memory traffic = yellow**; one new colour for
  this model, **unified-memory pointer = white** (an address handed over instead of
  the data itself).

---

## 6. Technology and performance (8 GB laptop, Fedora)

- Plain HTML + JavaScript with Three.js vendored locally (copied from
  Components-3D, which itself is left untouched), no build step, no internet needed.
- engine.js and common.js reused from the sister models; one level in memory at a
  time; instancing for balls, bumps and ALUs.
- Run: `cd ~/Documents/Apple-3D/M1-3D && ./run.sh`, then open
  **http://localhost:8100** (a new port range for Apple-3D, so that the four
  Components-3D explorers on 8000 to 8003 and their home page on 8080 can run at
  the same time).
- Large-screen layout first; phone layout only if you ask for it later.

---

## 7. File layout

```
Apple-3D/
  M1-3D/
    DESIGN.md                       this document
    design/mockup-package-level.png the mockup
    index.html  run.sh  README.md  SOURCES.md
    css/style.css
    js/main.js  js/engine.js  js/journey.js
    js/data/m1.js                   every number and explanation, with source and badge
    js/levels/                      package.js, die.js, firestorm.js, icestorm.js,
                                    gpu.js, neural.js, memory.js, lpddr4x.js, finfet.js
    js/util/textures.js
    vendor/three/
```

---

## 8. Build plan after approval (I shall ask before each step)

1. Package level: die, lid, two LPDDR4X packages, substrate, "What is in the M1"
   switch, "Your laptop" side-by-side.
2. Die floorplan with live traffic, power view, and "Why one die?".
3. The memory system level ("One pool" vs copying) and the LPDDR4X package.
4. Firestorm and Icestorm, GPU core, Neural Engine.
5. Transistor level, "One photo" journey, guided tour, history and Space notes.

Each step ends with a working index.html for you to try.

---

## 9. Decisions for you

1. Basis: the standard **M1 with 8-core GPU and 8 GB**, with switches for 7-core
   and 16 GB (my recommendation, as you have no Mac to measure).
2. The memory system (Level 2e) is the centrepiece, as it answers your question.
   If you would rather the CPU core be the centrepiece, say so.
