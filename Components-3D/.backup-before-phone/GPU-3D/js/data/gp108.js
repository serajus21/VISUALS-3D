// All numbers and explanations for GPU-3D live here, in one place.
// Units: millimetres unless stated. Badges:
//   Standard     = published by NVIDIA, Intel, Micron or PCI-SIG
//   Typical      = reputable third-party databases and measurements (TechPowerUp, Notebookcheck),
//                  or true of the Pascal family as a whole
//   Illustrative = simplified, or not public, so drawn to be understood rather than exact
//
// Sources: see SOURCES.md.

// ---------- The GPU (NVIDIA GeForce MX330, chip GP108) ----------
export const GPU = {
  name: 'NVIDIA GeForce MX330',
  chip: 'GP108',                 // nouveau name NV138; PCI ID 10de:1d16 on your laptop (lspci)
  arch: 'Pascal',
  process: 'Samsung 14 nm FinFET',
  transistorsB: 1.8,
  dieMM2: 74,
  sms: 3,
  coresPerSM: 128,
  cores: 384,
  tmus: 24,
  rops: 16,
  l2KB: 512,
  memGB: 2,
  memType: 'GDDR5',
  busBits: 64,
  gbpsPerPin: 7,
  memGBs: 56,                    // 64 x 7 / 8
  balls: 595,
};

// The two versions of the MX330 that laptop makers can fit (Notebookcheck): Typical.
export const VARIANT = {
  g3: { key: 'g3', name: 'MX330 · 25 W', code: 'N17S-G3', baseMHz: 1531, boostMHz: 1594, tgp: 25 },
  lp: { key: 'lp', name: 'MX330 LP · 12 W', code: 'N17S-LP', baseMHz: 746, boostMHz: 936, tgp: 12 },
};
export const tflops = (v) => (GPU.cores * 2 * v.boostMHz / 1e6).toFixed(2); // 2 operations per fused multiply-add

// Iris Xe in your i5-1135G7, for the "Your two GPUs" comparison.
export const IRIS = { eus: 80, lanesPerEU: 8, ghz: 1.3, memGBs: 51.2 };
export const irisTflops = () => (IRIS.eus * IRIS.lanesPerEU * 2 * IRIS.ghz / 1000).toFixed(2);

// PCI Express 3.0: 8 GT/s per lane, 128b/130b encoding (Standard, PCI-SIG).
export const PCIE = { lanes: 4, gtps: 8, idleGtps: 2.5, gbsPerDir: +(4 * 8 * (128 / 130) / 8).toFixed(2) };

// ---------- The board corner (mm). x to the right, z towards you, y up; y = 0 is the board's top.
// Positions and the power stage are Illustrative: ASUS does not publish the board layout.
export const BOARD = { x0: -60, x1: 58, z0: -34, z1: 36, t: 1.0 };
export const PKG = {
  cx: -20, cz: 0,
  x: 23, z: 23,                  // Illustrative: NVIDIA does not publish the package outline
  sub: 0.9,                      // substrate thickness (Illustrative)
  ballPitch: 0.8, ballR: 0.22, ballH: 0.3,
  bumpH: 0.07,
};
export const DIE = { x: 8.6, z: 8.6, t: 0.3 };            // 74 mm2; square outline Illustrative
export const GDDR = { x: 12, z: 14, t: 1.0, cx: -45, cz: [-8, 8] }; // Micron: 12 x 14 mm, 170 balls
export const CPUPKG = { x: 45.5, z: 25, cx: 26, cz: 4 };   // from CPU-3D (Standard size)
export const CPUDIE = { x: 13.6, z: 10.7, cx: 26 - 8.0, cz: 4 + 0.6 };

// ---------- GP108 die floorplan (mm on the 8.6 x 8.6 die). ----------
// No annotated die photograph of GP108 has been published. The blocks and their counts follow
// NVIDIA's Pascal block diagrams; their placement and sizes are Illustrative.
export const FLOOR = [
  { id: 'pcieBlk', name: 'PCIe 3.0 interface', x0: 0.15, z0: 0.15, x1: 1.0, z1: 8.45, color: '#c9a227' },
  { id: 'host', name: 'Host interface + GigaThread', x0: 1.15, z0: 0.15, x1: 2.7, z1: 3.0, color: '#b0762c' },
  { id: 'raster', name: 'Raster engine', x0: 1.15, z0: 3.15, x1: 2.7, z1: 5.4, color: '#4f9a6b' },
  { id: 'video', name: 'Video decoder + display', x0: 1.15, z0: 5.55, x1: 2.7, z1: 8.45, color: '#5d6f96' },
  { id: 'sm0', name: 'SM 0', x0: 2.85, z0: 0.15, x1: 5.35, z1: 2.85, color: '#2fae66' },
  { id: 'sm1', name: 'SM 1', x0: 2.85, z0: 2.95, x1: 5.35, z1: 5.65, color: '#2fae66' },
  { id: 'sm2', name: 'SM 2', x0: 2.85, z0: 5.75, x1: 5.35, z1: 8.45, color: '#2fae66' },
  { id: 'l2a', name: 'L2 slice 0 (256 KB)', x0: 5.5, z0: 0.15, x1: 6.7, z1: 4.2, color: '#2b8cc4' },
  { id: 'l2b', name: 'L2 slice 1 (256 KB)', x0: 5.5, z0: 4.4, x1: 6.7, z1: 8.45, color: '#2b8cc4' },
  { id: 'mc0', name: 'Memory controller 0 + ROPs', x0: 6.85, z0: 0.15, x1: 7.75, z1: 4.2, color: '#7c5cd6' },
  { id: 'mc1', name: 'Memory controller 1 + ROPs', x0: 6.85, z0: 4.4, x1: 7.75, z1: 8.45, color: '#7c5cd6' },
  { id: 'phy0', name: 'GDDR5 PHY 0', x0: 7.9, z0: 0.15, x1: 8.45, z1: 4.2, color: '#9fb3c4' },
  { id: 'phy1', name: 'GDDR5 PHY 1', x0: 7.9, z0: 4.4, x1: 8.45, z1: 8.45, color: '#9fb3c4' },
];

const badgeNote = 'Placement on the board and the parts of the power stage are Illustrative; ASUS does not publish its board layout.';

// ---------- Level summaries (shown when nothing is selected) ----------
export function levelInfo(level, v) {
  if (level === 'board') {
    return {
      title: 'The graphics corner of your motherboard',
      subtitle: `${GPU.name} · ${GPU.chip} · beside your i5-1135G7`,
      badge: 'Typical',
      what: 'In a laptop there is no "graphics card". The MX330 is a separate chip soldered straight onto the motherboard, with its two memory chips, its own power stage and a few square centimetres of copper wiring around it. The i5 processor you explored in CPU-3D sits a few centimetres away, joined to it by four PCI Express lanes, and one copper heat pipe cools both.',
      why: 'A CPU is built to finish one stream of instructions as quickly as possible. Drawing a picture, or multiplying two large matrices, is a different kind of work: millions of small, alike calculations, none urgent on its own. A chip that devotes its silicon to hundreds of simple arithmetic lanes, with its own fast memory beside it, does that kind of work several times faster per watt than four large CPU cores.',
      deeper: [
        'Your laptop has two GPUs. Iris Xe is part of the i5 itself; it has no memory of its own and borrows system RAM. The MX330 has 2 GB of GDDR5 that only it can use. Press "Two GPUs" at the top for the comparison.',
        'The MX330 is not wired to your screen. It draws a frame in its own memory, sends it across PCIe into system RAM, and Iris Xe sends it to the panel. NVIDIA calls this arrangement Optimus. Press "Follow one frame" below.',
        'Your lspci shows the link as "LnkCap 8GT/s x4" and "LnkSta 2.5GT/s (downgraded)": four lanes able to run at PCIe 3.0 speed, slowed to PCIe 1.0 speed while the GPU is idle, to save power. The model shows both states.',
        badgeNote,
      ],
      facts: [
        ['GPU', `${GPU.chip} (MX330), ${v.code}`],
        ['Boost clock', `${v.boostMHz} MHz`],
        ['Peak FP32', `≈ ${tflops(v)} TFLOPS`],
        ['Own memory', '2 GB GDDR5, 64-bit'],
        ['Link to the CPU', 'PCIe 3.0 x4'],
        ['Power (TGP)', `${v.tgp} W`],
      ],
      bars: [
        ['GDDR5, MX330 only', GPU.memGBs, '#56ccf2'],
        ['DDR4-3200 × 2, shared with the CPU', IRIS.memGBs, '#94a3b8'],
        ['PCIe 3.0 x4, each direction', PCIE.gbsPerDir, '#f2c94c'],
        ['PCIe at idle (2.5 GT/s, 8b/10b)', 1.0, '#a3842a'],
      ],
      barsTitle: 'Bandwidth, GB/s (to scale)',
      hint: 'Drag the Explode slider to lift the heat pipe and the chips. Double-click the GPU to open its package. The yellow pulses are PCIe traffic, the cyan pulses memory traffic.',
      actions: [['frame', '▶ Follow one frame to the screen (Optimus)'], ['link', '⇄ Wake the link / let it idle'], ['pause', '❚❚ Pause / resume traffic']],
      space: 'On a satellite the trouble with a GPU is heat, not speed. In vacuum there is no air, so a heat pipe cannot hand its heat to a fan; it must carry it to a radiator panel that glows it away as infrared. Every watt costs radiator area, mass and launch money, which is why space computers count watts as carefully as a laptop counts battery.',
    };
  }
  if (level === 'package') {
    return {
      title: 'GPU package',
      subtitle: `${GPU.chip} · FCBGA-${GPU.balls} · flip-chip`,
      badge: 'Typical',
      what: `A small multi-layer circuit board (the substrate) carrying one bare piece of silicon, the GP108 die, about ${GPU.dieMM2} mm² with ${GPU.transistorsB} billion transistors. Underneath are ${GPU.balls} solder balls that join it to the motherboard.`,
      why: 'The die\'s connections are about a tenth of a millimetre apart; the motherboard\'s must be nearly a millimetre apart. The substrate fans the tiny connections out to a pitch a motherboard can be built for, and brings in the heavy power current through many parallel paths.',
      deeper: [
        'The die is mounted face down ("flip-chip"): its transistors meet the bumps, and its plain back faces the heat pipe\'s copper plate, because that is where the heat must leave.',
        'Compare with the i5 package in CPU-3D: 1449 balls there, 595 here. The GPU needs fewer connections because it talks to the world through only two things: 4 PCIe lanes and a 64-bit memory bus.',
        'The package outline and the ball arrangement are not published, so they are Illustrative. The ball count and the die area are from TechPowerUp\'s database (Typical).',
      ],
      facts: [
        ['Solder balls', `${GPU.balls}`],
        ['Die area', `≈ ${GPU.dieMM2} mm²`],
        ['Transistors', `${GPU.transistorsB} billion`],
        ['Made by', GPU.process],
        ['Signals out', 'PCIe x4 + 64-bit GDDR5'],
      ],
      hint: 'Explode to lift the die off its bumps and drop the balls. Press F to turn the package over. X-ray makes the silicon transparent so the circuit side shows through.',
      space: 'Launch vibration and the swing between roughly -40 °C and +80 °C on every orbit crack plastic BGA solder joints. Flight hardware prefers ceramic packages, column grid arrays, and underfill under the whole package, not only under the die.',
    };
  }
  return null;
}

// ---------- Parts (shown when a part is clicked) ----------
export const PARTS = {
  board: () => ({
    title: 'Motherboard (this corner)', subtitle: 'Multi-layer printed circuit board', badge: 'Typical',
    what: 'A stack of thin glass-fibre sheets with copper wiring on and between them, typically 8 to 12 layers in a laptop. Some layers are solid copper planes for ground and power; others carry signals.',
    why: 'Thousands of connections must cross each other without touching. Layers let wires pass over one another, and the solid planes give fast signals a clean return path, so they arrive undistorted.',
    facts: [['Thickness', '≈ 1 mm (Illustrative)']],
  }),
  gpuPkg: (v) => ({
    title: 'GeForce MX330 (GP108)', subtitle: `Pascal · ${GPU.process} · ${v.code}`, badge: 'Standard',
    what: 'The graphics processor: one die on a small substrate, soldered to the motherboard. It receives work from the CPU across PCIe, computes with 384 arithmetic lanes, and keeps its data in its own 2 GB of GDDR5.',
    why: 'It exists to run thousands of alike calculations side by side: one per pixel when drawing, one per matrix element when computing. Four CPU cores would take turns; 384 lanes work at once.',
    facts: [['FP32 lanes ("CUDA cores")', '3 SMs × 128 = 384'], ['Boost clock', `${v.boostMHz} MHz`], ['Peak FP32', `≈ ${tflops(v)} TFLOPS`], ['L2 cache', '512 KB'], ['Texture / output units', '24 / 16'], ['Power (TGP)', `${v.tgp} W`]],
    deeper: [`Peak FP32 = 384 lanes × 2 operations (a multiply and an add, fused into one instruction) × ${v.boostMHz} MHz = ${tflops(v)} trillion operations per second. Real programs reach a fraction of this, usually limited by memory.`],
    space: 'Consumer GPUs keep most of their state in large SRAM arrays (registers, caches) with little or no error correction. A single energetic particle in orbit can flip one of those bits and silently corrupt a result, so missions that fly such chips run important work twice and compare.',
  }),
  gddr: (v, i) => ({
    title: `GDDR5 memory chip ${i}`, subtitle: `8 Gbit (1 GB) · 32 data pins · carries bits ${i * 32}–${i * 32 + 31} of the 64-bit bus`, badge: 'Standard',
    what: 'A DRAM chip of the same family as the DDR4 chips in RAM-3D: the same one-transistor, one-capacitor storage cell, but organised and clocked for speed. It is 12 × 14 mm with 170 balls underneath.',
    why: 'A GPU reads and writes enormous amounts of data: every pixel of every frame, every texture. Two chips side by side, each 32 bits wide, give a 64-bit bus. At 7 Gbit/s per pin that is 64 × 7 ÷ 8 = 56 GB/s, all of it for the GPU alone.',
    deeper: [
      'Two clocks: CK (1752 MHz) times the commands; WCK (twice as fast, 3504 MHz) times the data, which moves on both of its edges: 2 × 3504 = 7008 million transfers per second on each pin.',
      'Each transfer is protected by a CRC-8 checksum: the GPU can detect a corrupted transfer and repeat it. DDR4 in your RAM slot has no such check on the wires.',
      'Why not just use DDR4? GDDR5 is soldered a few centimetres from the GPU with short, tightly controlled wires, so it can signal far faster; in exchange it costs more per gigabyte, uses more power and cannot be upgraded.',
      'The chip\'s own level (banks, bank groups, the two clocks) opens in build step 2.',
    ],
    facts: [['Capacity', '8 Gbit = 1 GB'], ['Data width', '32 bits'], ['Banks', '16 in 4 bank groups'], ['Data rate', '7 Gbit/s per pin'], ['Package', '170-ball FBGA, 12 × 14 mm'], ['Supply', '1.35 or 1.5 V']],
  }),
  vrmL: () => ({
    title: 'Power stage: inductors', subtitle: 'Part of the GPU\'s voltage regulator', badge: 'Illustrative',
    what: 'Coils of copper around a magnetic core. With the switching transistors beside them they form a "buck converter": it turns the laptop\'s 12 to 19 volts into about 1 volt for the GPU die, at up to 20-odd amperes.',
    why: 'Transistors switch the input on and off very rapidly; the inductor resists sudden changes of current and smooths those pulses into a steady flow, and capacitors smooth the voltage. Lowering voltage this way wastes far less energy as heat than simply resisting it away.',
    deeper: ['The die\'s voltage rises and falls with the clock: GPU Boost raises voltage and frequency when there is power and temperature to spare, which is why the LP version (12 W) runs at less than two-thirds the clock of the 25 W version.'],
    facts: [['Typical core voltage', '≈ 0.6 to 1.05 V (Illustrative)']],
  }),
  vrmQ: () => ({
    title: 'Power stage: switching transistors', subtitle: 'MOSFETs and their driver', badge: 'Illustrative',
    what: 'Power transistors that connect the inductor alternately to the input voltage and to ground, hundreds of thousands of times a second.',
    why: 'The fraction of time spent "on" sets the output voltage: on for 1/15 of the time turns 15 V into about 1 V. A controller watches the output and adjusts that fraction continuously.',
  }),
  caps: () => ({
    title: 'Capacitors', subtitle: 'Decoupling', badge: 'Typical',
    what: 'Tiny ceramic capacitors placed close to the chips.',
    why: 'When thousands of transistors switch at once they draw a sudden gulp of current. The wiring from the power stage cannot deliver it instantly; these capacitors are small local reservoirs that can, so the voltage does not dip.',
  }),
  pcie: () => ({
    title: 'PCI Express 3.0 x4 link', subtitle: '4 lanes · each lane one pair of wires each way', badge: 'Standard',
    what: 'The road between the MX330 and the i5. Each lane is two differential pairs: one pair sends, one receives, so both directions work at the same time. Four lanes make "x4". Your lspci shows the link capable of 8 GT/s, x4.',
    why: 'A serial link (one bit after another on a pair of wires) can run far faster than a wide parallel bus, because there is no problem keeping dozens of wires exactly in step. The GPU needs it for commands from the CPU, for data to work on, and to send finished frames back.',
    deeper: [
      'Speed: 8 GT/s per lane. PCIe 3.0 sends 130 bits for every 128 bits of data (the 2 extra bits mark block boundaries), so each lane carries 7.88 Gbit/s ≈ 0.98 GB/s each way; four lanes ≈ 3.9 GB/s each way.',
      'At idle the link drops to 2.5 GT/s, PCIe 1.0 speed, which also uses the older 8b/10b code: about 1 GB/s for all four lanes. That is the "(downgraded)" in your lspci, and it is normal power saving.',
      'Compare 3.9 GB/s with the GDDR5\'s 56 GB/s: copying data across PCIe is the slow part of GPU computing, which is why GPU programs try to keep data on the GPU once it is there.',
    ],
    facts: [['Lanes', '4'], ['Rate (busy / idle)', '8 / 2.5 GT/s'], ['Bandwidth each way', '≈ 3.9 GB/s'], ['Wires', '16 (4 lanes × 2 pairs × 2)']],
  }),
  memBus: () => ({
    title: 'GDDR5 memory bus', subtitle: '64 data wires + clocks, commands and checks', badge: 'Typical',
    what: 'The wiring from the GPU to its two memory chips: 32 data wires to each, plus clock, command, address and error-detection wires.',
    why: 'It is kept as short as possible: at 7 Gbit/s a single bit lasts only 0.14 nanoseconds, in which time a signal travels about 2 centimetres along a board. Long or unequal wires would let bits arrive in the wrong time slot.',
    facts: [['Width', '64 bits (2 × 32)'], ['Per pin', '7 Gbit/s'], ['Total', '56 GB/s']],
  }),
  heatpipe: () => ({
    title: 'Heat pipe and cold plates', subtitle: 'One copper pipe shared by the CPU and GPU', badge: 'Typical',
    what: 'A sealed copper tube with a little water inside, at low pressure, and copper plates that press on the two dies.',
    why: 'Over the hot die the water boils even at around 40 °C (because the pressure is low), absorbing heat; the vapour rushes to the cool end at the fan, condenses and gives the heat up; a wick inside carries the water back. It moves heat far better than solid copper would.',
    deeper: ['Because both chips share the pipe, a busy MX330 warms the i5 and can make it slow down, and the reverse. Laptop makers balance the two power limits for exactly this reason.'],
  }),
  cpuGhost: () => ({
    title: 'Intel Core i5-1135G7 (from CPU-3D)', subtitle: 'Contains Iris Xe and the display engine', badge: 'Standard',
    what: 'Your processor, drawn faintly so the GPU stays in front. Inside it are the four cores and Iris Xe, the integrated GPU with 80 execution units, and the display engine that actually drives the laptop\'s screen.',
    why: 'The CPU prepares the work: it writes command lists into memory and tells the MX330, over PCIe, where to find them. Afterwards its Iris Xe display engine shows the frame the MX330 sent back.',
    deeper: ['Open CPU-3D (port 8001) to explore it level by level.'],
  }),
  edp: () => ({
    title: 'Display connector (eDP)', subtitle: 'Cable to the laptop\'s screen', badge: 'Typical',
    what: 'Embedded DisplayPort: the cable that carries pixels from the display engine in your i5 to the panel.',
    why: 'It is wired to the CPU\'s display engine, not to the MX330. That is why every frame the MX330 draws must first be copied across to the i5 (Optimus). Some gaming laptops add a switch so the discrete GPU can drive the screen directly; whether yours has one is not published.',
  }),
  // Package level
  substrate: () => ({
    title: 'Package substrate', subtitle: 'Multi-layer fan-out board', badge: 'Illustrative',
    what: 'Thin layers of insulating resin and copper wiring around a stiffer core. On top, a field of tiny pads for the die\'s bumps; underneath, 595 larger pads for the solder balls.',
    why: 'It translates between the die\'s fine pitch and the motherboard\'s coarse pitch, and distributes the power and ground currents evenly over the die.',
    facts: [['Outline', '23 × 23 mm (Illustrative)'], ['Thickness', '≈ 0.9 mm (Illustrative)']],
  }),
  die: () => ({
    title: 'GP108 die', subtitle: `≈ ${GPU.dieMM2} mm² · ${GPU.transistorsB} billion transistors · ${GPU.process}`, badge: 'Typical',
    what: 'The silicon itself. On its face (turned downwards, towards the bumps) are 3 streaming multiprocessors with 128 arithmetic lanes each, 512 KB of L2 cache, two 32-bit memory controllers, the PCIe interface, a video decoder and the display logic.',
    why: 'Compared with the i5\'s die, far more of this silicon is arithmetic and registers, and far less is control logic and cache. That is the GPU\'s whole design choice in one picture.',
    deeper: ['The arrangement painted on the face is Illustrative: no annotated photograph of GP108 has been published. The counts (3 SMs, 2 memory controllers, 512 KB L2) are Typical.', 'The die level opens in build step 2.'],
    facts: [['SMs', '3'], ['FP32 lanes', '384'], ['L2', '512 KB'], ['Memory controllers', '2 × 32-bit']],
  }),
  bumps: () => ({
    title: 'Bumps', subtitle: 'Flip-chip micro-bumps', badge: 'Typical',
    what: 'Thousands of tiny solder bumps, roughly a tenth of a millimetre apart, joining the die\'s face to the substrate.',
    why: 'Spread over the whole face of the die, they give power and signals the shortest possible path, far shorter than the gold wires of older packages.',
  }),
  underfill: () => ({
    title: 'Underfill', subtitle: 'Epoxy between die and substrate', badge: 'Typical',
    what: 'A glue that flows under the die and around the bumps, then hardens.',
    why: 'Silicon and the substrate expand by different amounts when they heat up. Without underfill that difference would shear the bumps after a few thousand warm-ups; with it, the strain is shared by the whole area.',
  }),
  pkgCaps: () => ({
    title: 'Package capacitors', subtitle: 'Decoupling on the substrate', badge: 'Typical',
    what: 'Small capacitors on the substrate right next to the die.',
    why: 'They supply the die\'s sudden current gulps from a few millimetres away, faster than anything on the motherboard could.',
  }),
  balls: () => ({
    title: `Solder balls (${GPU.balls})`, subtitle: 'Ball grid array, 0.8 mm pitch (pitch Illustrative)', badge: 'Typical',
    what: `${GPU.balls} balls of solder that are melted once in the factory to join the package to the motherboard.`,
    why: 'Most of them are not signals at all: a large share carry power and ground, because about 1 V at up to 25 W means more than 20 amperes, which must be shared among many balls.',
    deeper: ['The count is from TechPowerUp (Typical); the arrangement drawn here, rings round the edge with an island in the middle, is Illustrative.'],
  }),
};
