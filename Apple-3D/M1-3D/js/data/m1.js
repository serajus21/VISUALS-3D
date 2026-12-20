// All numbers and explanations for M1-3D live here, in one place.
// Units: millimetres unless stated. Badges:
//   Standard     = stated by Apple, or by a public specification (JEDEC, Arm, PCI-SIG)
//   Typical      = measured or seen by independent analysts (AnandTech, TechInsights,
//                  System Plus Consulting, iFixit, EE Times, Dougall Johnson, Angstronomics)
//   Illustrative = not public, so drawn to be understood rather than exact
// Sources: see SOURCES.md.

// ---------- The chip (Apple newsroom, 10 November 2020, unless marked) ----------
export const M1 = {
  transistors: 16e9, processNm: 5,
  dieMM2: 119,                 // WikiChip; TechInsights via Tom's Hardware: about 120.5 (Typical)
  pCores: 4, eCores: 4, pGHz: 3.2, eGHz: 2.064,  // clocks Typical (WikiChip)
  pL2MB: 12, eL2MB: 4, slcMB: 8,                 // Typical (Eclectic Light, AnandTech)
  npuCores: 16, npuTOPS: 11,
  tflops: 2.6, threads: 25000,
};

// LPDDR4X-4266, 128 bits = 8 channels of 16 bits (Typical; JEDEC for what the names mean).
export const MEM = { mtps: 4266, bits: 128, channels: 8, chBits: 16 };
export const MEM_GBS = +(MEM.mtps * MEM.bits / 8 / 1000).toFixed(1); // 68.3 GB/s

// The two switches at top right.
export const GPU_VAR = { g8: { key: 'g8', cores: 8 }, g7: { key: 'g7', cores: 7 } };
export const RAM_VAR = { r8: { key: 'r8', gb: 8, perPkg: 4 }, r16: { key: 'r16', gb: 16, perPkg: 8 } };
export const gpuALUs = (g) => g.cores * 16 * 8;
export const GPU_GHZ = +(M1.tflops * 1e12 / (1024 * 2) / 1e9).toFixed(2); // 1.27 GHz, derived

// Your laptop, from CPU-3D, GPU-3D and RAM-3D (verified there).
export const YOURS = {
  cpu: 'Intel Core i5-1135G7', cpuDie: { x: 13.6, z: 10.7 }, cpuPkg: { x: 45.5, z: 25 }, pchDie: { x: 7.0, z: 5.6 },
  ramGBs: 51.2, ramText: 'DDR4-3200, 2 channels',
  gpu: 'NVIDIA GeForce MX330', gpuDie: 74, gddrGBs: 56, gddrGB: 2, pcieGBs: 3.94,
};

// ---------- Geometry of the package level (mm) ----------
// x along the package (die on the left, memory on the right), z across it, y up; y = 0 is the substrate's top.
// The package outline, ball count and layer count are NOT published: Illustrative.
export const PKG = { x: 34, z: 24, t: 0.9, layers: 3, ballPitch: 0.8, ballR: 0.22 };
export const DIE = { x: 11.0, z: 10.8, t: 0.75, cx: -8.6, cz: 0, bump: 0.075, bumpPitch: 0.18 }; // 118.8 mm2 (Typical area; outline Illustrative)
export const LID = { x: 16.5, z: 20, t: 0.25, h: 1.25, cx: -8.6, cz: 0 };   // lid over the die only (Typical), size Illustrative
export const DRAMP = { x: 12.0, z: 10.5, t: 0.8, cx: 9.4, cz: [-5.75, 5.75], ballR: 0.15, ballPitch: 0.65 }; // size Illustrative

// Die floorplan, in die millimetres (x right, z down from the top-left corner).
// Arrangement after published annotated die shots (CPU clusters, GPU, Neural Engine, SLC, memory
// interfaces were identified); exact positions and the smaller blocks are Illustrative.
export const FLOOR = [
  { id: 'pclu', name: '4 × Firestorm (performance)', x: 0.3, z: 0.3, w: 5.5, h: 3.3, c: '#d97706' },
  { id: 'pl2', name: '12 MB L2 (Firestorm)', x: 0.3, z: 3.7, w: 5.5, h: 1.6, c: '#f59e0b' },
  { id: 'eclu', name: '4 × Icestorm (efficiency)', x: 6.0, z: 0.3, w: 2.2, h: 1.9, c: '#fb923c' },
  { id: 'el2', name: '4 MB L2', x: 6.0, z: 2.3, w: 2.2, h: 0.75, c: '#fdba74' },
  { id: 'amx', name: 'AMX', x: 8.3, z: 0.3, w: 1.7, h: 2.75, c: '#b45309' },
  { id: 'npu', name: 'Neural Engine (16 cores)', x: 6.0, z: 3.2, w: 4.0, h: 2.1, c: '#0e9f9a' },
  { id: 'gpu', name: 'GPU (8 cores)', x: 0.3, z: 5.5, w: 5.5, h: 5.0, c: '#7c3aed' },
  { id: 'slc', name: '8 MB system level cache', x: 6.0, z: 5.5, w: 4.0, h: 2.1, c: '#22d3ee' },
  { id: 'media', name: 'ISP · media engines · display', x: 6.0, z: 7.8, w: 2.0, h: 2.7, c: '#475569' },
  { id: 'io', name: 'Thunderbolt · SSD ctrl · Secure Enclave · other', x: 8.1, z: 7.8, w: 1.9, h: 2.7, c: '#334155' },
  { id: 'phy', name: 'LPDDR4X interfaces (8 × 16-bit)', x: 10.2, z: 0.3, w: 0.6, h: 10.2, c: '#facc15' },
];

const B = (b) => b; // badge passthrough, for readability below

// ---------- Level summaries (shown when nothing is selected) ----------
export function levelInfo(level, s) {
  if (level !== 'package') return null;
  const r = s.ram, g = s.gpu;
  return {
    title: 'Apple M1',
    subtitle: `5 nm system on a chip · ${g.cores}-core GPU · ${r.gb} GB unified memory`,
    badge: 'Standard',
    what: `What you would hold in your fingers: a small circuit board (the package substrate) carrying two kinds of chip. On the left, under a thin metal lid, the M1 die: one slab of silicon of about ${M1.dieMM2} mm² with ${M1.transistors / 1e9} billion transistors, holding the CPU, GPU, Neural Engine, caches and memory controllers. On the right, uncovered, two LPDDR4X memory packages of ${r.perPkg} GB each: the RAM.`,
    why: 'Apple put everything that computes on one die so that its parts talk over wires millimetres long, and put the memory on the same substrate, a few millimetres away, so that every part of the die can share one pool of memory quickly and cheaply in energy. The RAM is close, but it is not inside the die.',
    deeper: [
      'Press "What is in the M1, and what is not" below: it lights the die, then the memory, then shows the parts of a Mac that are elsewhere on the logic board.',
      'Press "Your laptop, side by side" to see your i5 package, your RAM and your MX330 beside the M1 at the same scale.',
      'The yellow lines are the eight 16-bit memory channels (128 data wires in all). Drag Explode and watch them stretch from the die\'s edge to the two memory packages.',
      'Apple does not publish the package size, ball count or layer count; those are drawn Illustrative. The die area, the two side-by-side memory packages, the lid over the die only and the capacitors buried in the substrate come from teardowns (Typical).',
    ],
    facts: [
      ['Transistors', '16 billion'],
      ['Process', '5 nm (TSMC N5)'],
      ['Die area', `≈ ${M1.dieMM2} mm²`],
      ['CPU', '4 Firestorm + 4 Icestorm'],
      ['GPU', `${g.cores} cores · ${gpuALUs(g).toLocaleString('en')} ALUs`],
      ['Neural Engine', '16 cores · 11 TOPS'],
      ['System level cache', '8 MB, shared by all'],
      ['Memory', `${r.gb} GB LPDDR4X-4266, 128-bit`],
      ['Memory bandwidth', `${MEM_GBS} GB/s, shared by all`],
    ],
    bars: [
      ['M1 unified memory (CPU, GPU, NPU)', MEM_GBS, '#facc15'],
      ['Your DDR4-3200 × 2 (i5 and Iris Xe)', YOURS.ramGBs, '#94a3b8'],
      ['Your MX330\'s own GDDR5', YOURS.gddrGBs, '#a78bfa'],
      ['PCIe 3.0 x4: your i5 to MX330', YOURS.pcieGBs, '#f472b6'],
    ],
    barsTitle: 'Memory bandwidth, GB/s (to scale)',
    hint: 'Drag Explode to lift the lid, the die and the memory off the substrate. Double-click the die to open it (build step 2).',
    actions: [['inside', '◐ What is in the M1, and what is not'], ['laptop', '⇆ Your laptop, side by side'], ['traffic', '❚❚ Pause / resume memory traffic']],
    space: 'Spacecraft designers like integration for the same reasons Apple does: fewer packages and fewer solder joints mean less mass, less power and fewer joints to crack under launch vibration and the heat cycling of orbit. But a dense 5 nm die is easily upset by a single charged particle, and an integrated chip cannot be partly repaired, so space processors add error correction everywhere and are often built on older, sturdier processes.',
  };
}

// ---------- One entry per part ----------
export const PARTS = {
  die: (s) => ({
    title: 'M1 die', subtitle: `≈ ${M1.dieMM2} mm² · 16 billion transistors · TSMC 5 nm`, badge: 'Standard',
    what: 'The silicon itself: every processor of the M1 on one slab. It is mounted face down ("flip-chip"), so the circuits touch the tiny solder bumps beneath it and its bare back faces the lid and the cooler. The colours show the floorplan as an infrared camera sees it through the back of the silicon.',
    why: 'On one die, a signal between the CPU, the GPU and the cache travels a few millimetres of very fine wire. That takes a fraction of a nanosecond and very little energy, far less than crossing a circuit board to another chip.',
    deeper: [
      `Average density: 16 billion ÷ ${M1.dieMM2} mm² ≈ ${Math.round(M1.transistors / M1.dieMM2 / 1e6)} million transistors in every square millimetre.`,
      'The layout follows published annotated die shots for the large blocks (CPU clusters, GPU, Neural Engine, SLC, memory interfaces); about a third of the real die has never been identified by any analyst, and the smaller blocks here are placed Illustratively.',
      s.gpu.cores === 7 ? 'In the 7-core version one GPU core (drawn grey) is switched off: dies with a flaw in one GPU core are sold rather than thrown away. This is common practice (Typical).' : 'Some MacBook Air models use the same die with one GPU core switched off (the 7-core switch at top right).',
    ],
    facts: [['Area', `≈ ${M1.dieMM2} mm² (Typical)`], ['Outline', '≈ 11.0 × 10.8 mm (Illustrative)'], ['Mounting', 'flip-chip on bumps (Typical)'], ['Thickness', '≈ 0.75 mm (Illustrative)']],
    space: 'Flip-chip dies are attractive in space because the back of the die can be pressed straight against a heat path: in a vacuum there is no air to carry heat away, so every watt must be conducted to a radiator.',
  }),
  bumps: () => ({
    title: 'Bumps and underfill', subtitle: 'thousands of tiny solder bumps under the die', badge: 'Typical',
    what: 'A dense field of microscopic solder bumps joins the die\'s face to the substrate, carrying every signal, the power and the ground. In real packages the gap is filled with an epoxy "underfill".',
    why: 'Bumps across the whole face, rather than wires from the edges, give thousands of short connections. Power especially needs many of them: the die draws several amperes at well under 1 volt.',
    deeper: ['The count and pitch of the M1\'s bumps are not published; the drawing uses an illustrative pitch.'],
    facts: [['Pitch', 'not published (Illustrative)'], ['Purpose', 'signals, power, ground']],
  }),
  lid: () => ({
    title: 'Metal lid', subtitle: 'covers the die only', badge: 'Typical',
    what: 'A thin metal cover (probably aluminium, by the teardown) over the die\'s half of the substrate. The memory packages beside it are left uncovered.',
    why: 'It protects the bare silicon and spreads its heat over a larger area before it reaches the cooler or, in the fanless MacBook Air, a simple heat spreader. The memory makes little heat, so it needs no lid.',
    facts: [['Covers', 'the die only'], ['Size', 'not published (Illustrative)']],
  }),
  dram: (s, i) => ({
    title: `LPDDR4X memory package ${i + 1}`, subtitle: `${s.ram.perPkg} GB · SK hynix (in teardowns) · beside the die, not on it`, badge: 'Typical',
    what: 'An ordinary memory package bought from a memory maker, the same kind used in phones, soldered on the M1\'s substrate. Inside are DRAM dies whose cells are the very 1T1C cells you met in RAM-3D. This, with its twin, is the M1\'s "unified memory".',
    why: 'Being a few millimetres from the die, its wires are short, so they can run fast at very low voltage (LPDDR4X signals swing only 0.6 V), saving power. And because the GPU and Neural Engine share it with the CPU, there is no separate graphics memory to fill by copying.',
    deeper: [
      'Phones stack the memory on top of the processor ("package on package"). The M1 places it beside the die instead, so that the die\'s whole back is free to touch the cooler (EE Times).',
      'The 16 GB M1 uses the same two packages at double the density. The number of dies inside each package is not published (Illustrative).',
      'You cannot upgrade this RAM later: it is part of the package.',
    ],
    facts: [['Type', 'LPDDR4X-4266'], ['Capacity', `${s.ram.perPkg} GB`], ['Channels', '4 × 16-bit (half of the 8)'], ['Maker', 'SK hynix (Typical)'], ['Size', 'Illustrative']],
  }),
  channels: () => ({
    title: 'Memory channels', subtitle: '8 channels × 16 bits = 128 data wires', badge: 'Typical',
    what: 'The wiring between the die\'s memory interfaces and the two memory packages: eight independent 16-bit channels, four to each package. In the real package they run as copper traces inside the substrate; here they are lifted so you can see them.',
    why: 'Eight narrow channels rather than two wide ones let eight different requests (a CPU core here, the GPU there) be served at the same moment. Together they carry 4,266 million transfers per second × 16 bytes = 68.3 GB/s.',
    deeper: ['Moving yellow dots are memory traffic from every block of the die: CPU, GPU and Neural Engine alike use the same eight channels.'],
    facts: [['Width', '8 × 16 = 128 bit'], ['Rate', '4,266 MT/s'], ['Peak', `${MEM_GBS} GB/s`]],
  }),
  subTop: () => ({
    title: 'Substrate: top layers', subtitle: 'fine copper routing', badge: 'Illustrative',
    what: 'The top layers of the package\'s own small circuit board, carrying fine copper traces from the die\'s bumps to the memory packages and down towards the balls.',
    why: 'The die\'s bumps are a fraction of a millimetre apart; the Mac\'s logic board cannot route anything that fine. The substrate "fans out" the connections to a coarser pitch.',
    facts: [['Layer count', 'not published'], ['Style', 'like the iPad A12X/A12Z substrate (Typical)']],
  }),
  subCore: () => ({
    title: 'Substrate core', subtitle: 'with silicon capacitors buried inside', badge: 'Typical',
    what: 'The stiff middle of the substrate. X-ray scans by System Plus Consulting found silicon decoupling capacitors embedded inside it, right under the die.',
    why: 'When billions of transistors switch together, the die\'s current jumps in nanoseconds; the supply voltage would dip. A capacitor is a small reservoir of charge; buried directly beneath the die, it can refill that dip faster than anything farther away.',
    facts: [['Embedded capacitors', 'yes (Typical, X-ray CT)'], ['Their number', 'Illustrative']],
  }),
  subBot: () => ({
    title: 'Substrate: bottom layers', subtitle: 'power planes and ball pads', badge: 'Illustrative',
    what: 'The bottom layers spread power and ground over wide copper planes and end in the pads that carry the solder balls.',
    why: 'Wide planes have very low resistance and inductance, so they can deliver large currents at low voltage with little loss.',
    facts: [['Layer count', 'not published']],
  }),
  caps: () => ({
    title: 'Surface capacitors', subtitle: 'tiny decoupling capacitors', badge: 'Typical',
    what: 'Small capacitors soldered on the substrate\'s surface around the die (X-ray CT, System Plus).',
    why: 'They are the second line of the same defence as the buried ones: they hold charge close to the die so that its supply stays steady when the load changes suddenly.',
    facts: [['Positions', 'Illustrative']],
  }),
  balls: () => ({
    title: 'Solder balls', subtitle: 'to the Mac\'s logic board', badge: 'Illustrative',
    what: 'A grid of solder balls under the substrate, melted onto the logic board in the factory. They carry power in, and USB/Thunderbolt, display, storage, camera and other signals out.',
    why: 'A grid under the whole package fits far more connections than pins around its edge. The memory needs none of them: its wires stay inside the package.',
    deeper: ['Ball count and pitch are not published; drawn here on an illustrative 0.8 mm grid.'],
    facts: [['Count', 'not published'], ['Pitch', 'Illustrative 0.8 mm']],
  }),
  ramBalls: () => ({
    title: 'Memory package balls', subtitle: 'each memory package on its own balls', badge: 'Typical',
    what: 'Each LPDDR4X package is itself a small BGA, soldered onto the M1 substrate.',
    why: 'This is what makes the M1 a "system in package": finished chips from different makers mounted on one carrier.',
    facts: [['Arrangement', 'Illustrative']],
  }),
  ghost: (s, k) => ({
    ...{
      ssd: { title: 'SSD flash (not in the M1)', subtitle: 'NAND packages on the logic board', what: 'The storage chips sit elsewhere on the Mac\'s logic board. The SSD controller, however, is on the M1 die, so the flash chips are driven directly by the M1.', why: 'Flash needs much more area than fits on a package, and is chosen per model (256 GB to 2 TB). SSD-3D explains the flash itself.' },
      pmic: { title: 'Power chips (not in the M1)', subtitle: 'power management ICs and inductors', what: 'Chips and coils on the logic board that turn the battery\'s voltage into the many low, precise voltages the M1 needs.', why: 'They handle large currents and make heat of their own; inductors are also physically too big to fit in the package.' },
      wifi: { title: 'Wi-Fi and Bluetooth (not in the M1)', subtitle: 'a separate radio module', what: 'A separate wireless chip with its own antennas.', why: 'Radio circuits are made on different processes and must sit near the antennas, away from the noise of a busy processor.' },
    }[k],
    badge: 'Typical',
    facts: [['Location', 'Mac logic board, outside the M1']],
  }),
  laptop: (s, k) => ({
    ...{
      i5: { title: 'Your i5-1135G7 package', subtitle: '45.5 × 25 mm · CPU die + PCH die', what: 'Your processor package at the same scale as the M1: a 146 mm² CPU die (four cores, cache, Iris Xe graphics, memory controller) and a smaller PCH die for input and output. No memory is on it.', why: 'Intel sells the processor to many laptop makers, each of whom chooses its own memory, so the memory must live on the motherboard. CPU-3D explains this package.' },
      ddr4: { title: 'Your DDR4 memory', subtitle: 'on the motherboard, centimetres away', what: 'Your system RAM sits on the laptop\'s motherboard, several centimetres from the processor. Both the CPU and the Iris Xe graphics use it. Its position here is Illustrative.', why: 'Longer wires must be driven harder: DDR4 signals swing 1.2 V, LPDDR4X 0.6 V. RAM-3D explains these chips.' },
      mx330: { title: 'Your MX330 graphics chip', subtitle: 'separate GPU with its own 2 GB GDDR5', what: 'A whole second processor with its own memory, joined to your i5 by four PCIe lanes (3.94 GB/s). Its position here is Illustrative.', why: 'Before the GPU can work on a picture, the picture must be copied across PCIe into the GDDR5; on the M1 the GPU simply reads it where it already is. GPU-3D explains this chip.' },
    }[k],
    badge: 'Typical',
    facts: k === 'mx330' ? [['Own memory', '2 GB GDDR5, 56 GB/s'], ['Link to the CPU', 'PCIe 3.0 x4, 3.94 GB/s']] : k === 'ddr4' ? [['Bandwidth', '51.2 GB/s'], ['Shared by', 'CPU and Iris Xe']] : [['CPU die', '13.6 × 10.7 mm'], ['Package', '45.5 × 25 mm']],
  }),
};
