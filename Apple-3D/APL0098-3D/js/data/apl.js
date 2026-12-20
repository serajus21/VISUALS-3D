// All numbers and explanations for APL0098-3D (package and die levels) live here.
// Units: millimetres unless stated. Badges:
//   Standard     = stated by the maker or a public specification (Apple, Arm's ARM1176JZF-S manual, JEDEC)
//   Typical      = seen by independent analysts or teardowns (iFixit, Semiconductor International,
//                  7-cpu.com measurements, Wikipedia's summary of PhoneDB and TechInsights)
//   Illustrative = not public, so drawn to be understood rather than exact
// Apple never published a specification of this chip. Sources: see SOURCES.md.

// ---------- The chip ----------
export const APL = {
  part: 'APL0098', samsung: 'S5L8900', marking: '339S0030 ARM 8900B',   // Typical (iFixit teardown photo)
  processNm: 90,                                                       // Typical (Wikipedia, Samsung SoC list)
  core: 'ARM1176JZF-S', isa: 'ARMv6', mhz: 412, ratedMHz: 667, busMHz: 103,  // clock Typical (PhoneDB via Wikipedia)
  l1i: 16, l1d: 16, ways: 4, line: 32,                                 // Typical (Wikipedia; 7-cpu.com)
  gpu: 'PowerVR MBX Lite', gpuMHz: '≈ 60–103',                         // Typical (sources differ)
  ramMB: 128, ramGbit: 1, ramPart: 'K4X1G153PC',                       // Typical (iFixit marking; Semiconductor International)
};
// Mobile DDR (LPDDR1), 16 bits wide at 266 MT/s (Typical: Low End Mac / Wikipedia table; not stated by Apple).
export const MEM = { mtps: 266, bits: 16 };
export const MEM_MBS = Math.round(MEM.mtps * MEM.bits / 8);   // 532 MB/s, derived

// The three devices that used it (Apple; dates Standard).
export const DEV_VAR = {
  iphone: { key: 'iphone', name: 'iPhone (2007)', date: '29 June 2007', radio: 'GSM / EDGE (2G)', storage: '4 or 8 GB (16 GB from February 2008)' },
  ipod: { key: 'ipod', name: 'iPod touch (2007)', date: 'September 2007', radio: 'no cellular radio; Wi-Fi only', storage: '8 or 16 GB (32 GB from February 2008)' },
  i3g: { key: 'i3g', name: 'iPhone 3G (2008)', date: '11 July 2008', radio: '3G (UMTS/HSDPA) and GPS', storage: '8 or 16 GB' },
};

// Your laptop and your boards, for comparison (verified in CPU-3D, RAM-3D, ArduinoUno-3D).
export const YOURS = {
  cpu: 'Intel Core i5-1135G7', cpuPkg: { x: 45.5, z: 25 }, cpuDie: { x: 13.6, z: 10.7 }, cpuGHz: 4.2, cores: 4, threads: 8,
  ramGBs: 51.2, ramText: 'DDR4-3200, 2 channels',
  avr: 'ATmega328P', avrBody: 7, avrMHz: 16, avrSRAM: 2,   // TQFP-32 body 7 × 7 mm (Microchip datasheet)
};

// ---------- Geometry of the package level (mm) ----------
// Package-on-package: the memory package sits on top of the processor package. x and z across, y up.
// y = 0 is the top of the bottom substrate. Outline, thicknesses and ball counts are NOT published: Illustrative.
export const BOT = { x: 14, z: 14, t: 0.32, ballR: 0.17, pitch: 0.5, rows: 24 };          // bottom (logic) package
export const SOC = { x: 7.6, z: 7.6, t: 0.2, attach: 0.03 };                             // the S5L8900 die (size Illustrative)
export const CAP = { x: 9.4, z: 9.4, h: 0.42 };                                           // moulded cap over the SoC die
export const RING = { pitch: 0.65, rows: 2, ballR: 0.2 };                                 // the PoP interconnect balls
export const TOP = { x: 14, z: 14, t: 0.22, gap: 0.62 };                                  // top (memory) package substrate
export const DRAM = { x: 8.6, z: 6.6, t: 0.12 };                                          // the 1 Gb Mobile DDR die (Illustrative)
export const MOULD = { h: 0.5 };

// Die floorplan (die millimetres, x right, z down from the top-left corner).
// The S5L8900 has never had a published annotated die photograph: every block position is Illustrative.
// What each block IS comes from Samsung's sister chips (S3C6400/6410 manuals list the same kind of peripherals) and Apple's use.
export const FLOOR = [
  { id: 'arm', name: 'ARM1176JZF-S core', x: 0.3, z: 0.3, w: 2.7, h: 2.3, c: '#d97706' },
  { id: 'l1', name: 'L1 caches 16 KB + 16 KB', x: 0.3, z: 2.7, w: 2.7, h: 0.9, c: '#f59e0b' },
  { id: 'vfp', name: 'VFP (floating point)', x: 3.1, z: 0.3, w: 1.0, h: 1.4, c: '#b45309' },
  { id: 'gpu', name: 'PowerVR MBX Lite', x: 4.2, z: 0.3, w: 3.1, h: 2.6, c: '#7c3aed' },
  { id: 'sram', name: 'On-chip SRAM', x: 3.1, z: 1.8, w: 1.0, h: 1.8, c: '#22d3ee' },
  { id: 'bus', name: 'AXI / AHB buses', x: 0.3, z: 3.7, w: 7.0, h: 0.45, c: '#a78bfa' },
  { id: 'memc', name: 'Memory controller (Mobile DDR)', x: 0.3, z: 4.25, w: 2.4, h: 1.5, c: '#facc15' },
  { id: 'video', name: 'Video and JPEG codecs', x: 2.8, z: 4.25, w: 2.2, h: 1.5, c: '#475569' },
  { id: 'lcd', name: 'Display controller', x: 5.1, z: 4.25, w: 2.2, h: 1.5, c: '#64748b' },
  { id: 'nand', name: 'NAND flash controller', x: 0.3, z: 5.85, w: 1.8, h: 1.4, c: '#0e9f9a' },
  { id: 'io', name: 'USB · audio (I²S) · UART · SPI · I²C', x: 2.2, z: 5.85, w: 2.8, h: 1.4, c: '#334155' },
  { id: 'aes', name: 'AES engine · boot ROM', x: 5.1, z: 5.85, w: 1.1, h: 1.4, c: '#1f2937' },
  { id: 'pll', name: 'Clocks (PLL) · power', x: 6.3, z: 5.85, w: 1.0, h: 1.4, c: '#78716c' },
];

// ---------- Level summaries (shown when nothing is selected) ----------
export function levelInfo(level, s) {
  const d = s.dev;
  if (level === 'package') return {
    title: 'APL0098 (Samsung S5L8900)',
    subtitle: `The processor of the ${d.name} · 90 nm · ARM11 at ${APL.mhz} MHz · 128 MB stacked on top`,
    badge: 'Typical',
    what: `What you would hold in your fingers: a small square package, about the size of a fingernail, that is really TWO packages soldered one on top of the other ("package on package"). The lower one holds the Samsung S5L8900 die: one ARM11 CPU core, a PowerVR graphics core, and the controllers for the screen, the flash storage, USB and sound. The upper one holds a single 1-gigabit Mobile DDR memory die: the phone's whole 128 MB of RAM.`,
    why: 'A phone has almost no room on its circuit board. Stacking the memory directly on the processor saves the board area of a whole chip, and the wires between processor and memory become a fraction of a millimetre high instead of centimetres long: less energy per bit, cleaner signals. The price: the memory is chosen when the phone is made and can never be changed.',
    deeper: [
      'Drag Explode: the memory package lifts off its ring of solder balls, its mould opens, and the processor die appears under its own cap.',
      'Press "Why stack the memory?" to see the board area saved, and "Size beside your chips" to set it beside your i5 and your Arduino\'s ATmega328P at the same scale.',
      'Apple never published a specification for this chip. Its markings (339S0030 ARM, 8900B, and Samsung\'s K4X1G153PC memory) were read from teardown photographs; package dimensions, ball counts and the inner build are drawn Illustrative.',
      `Bus clock about ${APL.busMHz} MHz; the CPU runs at 4 × that, ${APL.mhz} MHz, below the ${APL.ratedMHz} MHz the core was rated for, to save battery (Typical: PhoneDB, via Wikipedia).`,
    ],
    facts: [
      ['Apple part / Samsung part', `${APL.part} / ${APL.samsung}`],
      ['Process', '90 nm CMOS (planar transistors)'],
      ['CPU', `1 × ${APL.core} (${APL.isa}), ${APL.mhz} MHz`],
      ['L1 caches', `${APL.l1i} KB instruction + ${APL.l1d} KB data`],
      ['L2 cache', 'none'],
      ['GPU', `${APL.gpu}, OpenGL ES 1.1`],
      ['Memory', `${APL.ramMB} MB Mobile DDR, ${MEM.bits}-bit, stacked (PoP)`],
      ['Memory bandwidth', `≈ ${MEM_MBS} MB/s`],
      ['Used in', 'iPhone (2007), iPod touch (2007), iPhone 3G (2008)'],
    ],
    bars: [
      ['Your DDR4-3200 × 2', YOURS.ramGBs * 1000, '#94a3b8'],
      ['Apple M1 (M1-3D)', 68300, '#facc15'],
      ['APL0098 Mobile DDR', MEM_MBS, '#f59e0b'],
    ],
    barsTitle: 'Memory bandwidth, MB/s (to scale)',
    hint: 'Double-click the processor die to open it, or the memory die to open the Mobile DDR.',
    actions: [['stack', '⇕ Why stack the memory?'], ['scale', '⇆ Size beside your chips'], ['traffic', '❚❚ Pause / resume memory traffic']],
    space: 'Package-on-package joints are solder balls under mechanical stress: launch vibration and the hot-cold cycling of orbit (each orbit can swing tens of degrees) fatigue them. Space hardware therefore prefers ceramic packages, underfill glue under the balls, or memory placed beside the processor rather than stacked, and qualifies every joint by thermal-cycling tests.',
  };
  if (level === 'die') return {
    title: 'S5L8900 die',
    subtitle: 'One slab of 90 nm silicon · floorplan Illustrative',
    badge: 'Illustrative',
    what: 'The processor die with its main blocks raised as tiles: the ARM1176JZF-S CPU core with its two 16 KB caches and its floating-point unit, the PowerVR MBX Lite graphics core, a little on-chip SRAM, the buses that join them, and around them the controllers for memory, display, flash storage, USB, sound and security.',
    why: 'Everything a 2007 phone needed to compute was gathered on one die ("system on a chip", SoC), so that the blocks talk over short on-chip wires and the board carries fewer chips. Unlike a PC processor, an SoC spends much of its area on controllers for the outside world.',
    deeper: [
      'No annotated die photograph of the S5L8900 has been published, so the arrangement drawn here is Illustrative: what each block DOES is known, where it lies is not.',
      'There is no L2 cache: a miss in the 16 KB L1 goes straight out to the memory on top, about 180 ns away (7-cpu.com, for this core) ≈ 75 CPU cycles at 412 MHz.',
      'The dots are requests travelling the bus: amber from the CPU, violet from the GPU, grey from the display controller, which reads the whole screen from memory 60 times a second.',
      'Press "Power view" to see which blocks are awake for common tasks.',
    ],
    facts: [['Process', '90 nm'], ['Blocks drawn', FLOOR.length], ['CPU : bus clock', `${APL.mhz} : ${APL.busMHz} MHz`], ['Die size', 'not published']],
    hint: 'Click a block to read about it. Double-click the CPU, the GPU or the memory controller to go inside.',
    actions: [['power', '◐ Power view: next situation'], ['miss', '⟶ Follow one cache miss'], ['traffic', '❚❚ Pause / resume traffic']],
    space: 'A 90 nm die is coarse by today\'s standards, and that helps in orbit: larger transistors store more charge per node, so a passing particle is less likely to flip a bit than in a 5 nm die. Radiation-hardened processors are still made on 90–150 nm processes for this reason (for example the RAD750 on 150 nm and 250 nm).',
    noScale: false,
  };
  return null;
}

// ---------- Parts of the package and die levels ----------
export const PARTS = {
  botSub: (s) => ({ title: 'Bottom package substrate', subtitle: 'the processor package\'s own small circuit board', badge: 'Illustrative',
    what: 'A thin laminate of copper wiring layers and glass-reinforced resin. Its top carries the processor die in the centre and a ring of landing pads around the edge for the memory package; its underside carries the balls that solder to the phone\'s main board.',
    why: 'The die\'s connections are far too fine and too many for a phone\'s board. The substrate fans them out to balls spaced half a millimetre apart, and passes the memory\'s signals straight up through its edge.',
    facts: [['Outline', '≈ 14 × 14 mm (Illustrative)'], ['Layers', 'not published']],
    space: 'Laminate substrates absorb moisture and outgas in vacuum; space parts are baked and qualified, or use ceramic packages.' }),
  balls: () => ({ title: 'Solder balls to the main board', badge: 'Illustrative', what: 'Tiny balls of tin-silver-copper alloy under the bottom package. Melted once in an oven, they hold the whole stack to the phone\'s main board and carry every signal and all the power.', why: 'A grid of balls under the package uses its whole underside for connections, instead of only its edges (as your Arduino\'s TQFP chip does with legs).', facts: [['Pitch', '≈ 0.5 mm (Illustrative)']], space: 'Lead-free solder can grow tin "whiskers" over years that short neighbouring balls; space builds often still require tin-lead solder.' }),
  soc: () => ({ title: 'S5L8900 die', subtitle: 'the processor itself: 90 nm silicon', badge: 'Typical', what: 'The slab of silicon that computes: CPU, GPU, caches and all the controllers. It is glued face-up to the bottom substrate and joined to it by fine gold wires (drawn; the real bonding method has not been published).', why: 'Everything that switches lives here; the rest of the package only feeds it power and signals and protects it.', facts: [['CPU', `${APL.core} at ${APL.mhz} MHz`], ['Process', '90 nm'], ['Area', 'not published (drawn ≈ 58 mm², Illustrative)']], drillNote: true,
    space: 'The die is the part radiation actually harms: see the die level.' }),
  wires: () => ({ title: 'Bond wires', badge: 'Illustrative', what: 'Gold or copper wires, about 20–25 µm thick (a third of a hair), each looping from a pad on the die\'s edge to a pad on the substrate.', why: 'Wire bonding was the cheapest way to connect a die with a few hundred pads. Its loops need height, which the moulded cap provides.', facts: [['Drawn', 'a sample of the wires, not every one']], space: 'Bond wires can resonate during launch vibration; their loop shape is checked in qualification.' }),
  cap: () => ({ title: 'Mould cap', badge: 'Illustrative', what: 'Black epoxy filled with glass, moulded over the processor die and its wires, leaving the ring of pads around it free.', why: 'It protects the die from light, moisture and knocks, and leaves room around its edge for the memory package\'s balls.', facts: [['Height', '≈ 0.4 mm (Illustrative)']], space: 'Plastic moulds can trap moisture that turns to steam during soldering ("popcorning"); space builds bake parts first or use hermetic ceramic.' }),
  ring: () => ({ title: 'Package-on-package balls', subtitle: 'the joint between processor and memory', badge: 'Illustrative', what: 'Two rows of larger solder balls around the edge of the memory package. They stand over the mould cap like a table over a plate, and carry the memory\'s 16 data wires, its address and command wires, clocks and power down into the processor package.', why: 'This is the whole idea of PoP: the memory bus is only as long as the package is thick. Short wires mean less capacitance to charge per bit, so less energy and cleaner timing.', facts: [['Rows', '2 (Illustrative)'], ['Pitch', '≈ 0.65 mm (Illustrative)'], ['Data width carried', '16 bits (Typical)']], space: 'These balls see the largest thermal stress in the stack; see the package level\'s space note.' }),
  topSub: () => ({ title: 'Top package substrate', badge: 'Illustrative', what: 'The memory package\'s own thin circuit board: pads for the DRAM\'s bond wires on top, the PoP balls beneath.', why: 'It lets the memory maker build and test the memory package alone, before it is stacked; a failed memory costs one memory package, not the whole processor.', facts: [['Outline', '≈ 14 × 14 mm, matching the bottom (Illustrative)']] }),
  dram: () => ({ title: '1 Gb Mobile DDR die', subtitle: `Samsung ${APL.ramPart} marking · 128 MB`, badge: 'Typical', what: 'One DRAM die holding 1,073,741,824 bits: 128 MB, all the RAM the first iPhone had. Each bit is a tiny capacitor with one transistor, as in RAM-3D.', why: 'Mobile DDR is DDR memory reshaped for batteries: 1.8 V instead of 2.5 V, no power-hungry clock-alignment circuit (DLL), and modes that refresh only part of the memory or switch it off when the phone sleeps.', facts: [['Capacity', '1 Gb = 128 MB'], ['Width', '16 bits'], ['Banks', '4 (Standard for 1 Gb Mobile DDR)'], ['Supply', '1.8 V (Standard)']], drillNote: true,
    space: 'DRAM cells hold only femtocoulombs of charge; particles flip them. Space memories add error-correcting codes and "scrubbing": reading and rewriting all of memory regularly to clear single flips before a second one arrives.' }),
  mould: () => ({ title: 'Memory mould', badge: 'Illustrative', what: 'Black epoxy over the memory die and its wires; the top carries the printed markings.', why: 'Protection, and a flat top for the pick-and-place machine\'s suction nozzle.', facts: [] }),
  ghost: (s, k) => ({
    i5: { title: 'Your i5-1135G7 package', badge: 'Typical', what: 'Your laptop\'s processor package, 45.5 × 25 mm, at the same scale: two dies (CPU and the chipset) on a substrate. Your RAM is not on it: your DDR4 sits on the motherboard.', why: 'A laptop has room for memory beside the processor and wants it upgradeable; a 2007 phone had neither room nor need.', facts: [['Package', '45.5 × 25 mm'], ['Clock', 'up to 4.2 GHz, 4 cores / 8 threads'], ['Memory bandwidth', '51.2 GB/s (≈ 96 × the APL0098)']] },
    avr: { title: 'Your Arduino\'s ATmega328P', badge: 'Standard', what: 'The TQFP-32 package on an Arduino board (the Uno R3 itself uses the larger DIP-28), 7 × 7 mm without its legs, at the same scale.', why: 'An 8-bit microcontroller at 16 MHz with 2 KB of RAM. The APL0098 is about 26 times faster in clock, 32-bit, and has 65,536 times more RAM: the step from a controller to a computer.', facts: [['Clock', '16 MHz'], ['RAM', '2 KB SRAM, on the die'], ['Package', 'TQFP-32, 7 × 7 mm body']] },
    board: { title: 'Saved board area', badge: 'Illustrative', what: 'The outline a separate 128 MB memory package would have needed on the phone\'s main board, with its routing.', why: 'Stacking returns this area to the battery, radios and flash: the first iPhone\'s main board was about the size of a playing card cut in half.', facts: [['Separate memory package', '≈ 12 × 12 mm plus routing (Illustrative)']] },
  }[k]),
  // die blocks
  blk: (s, id) => DIEBLK[id],
  dieBase: () => ({ title: 'Silicon and wiring', subtitle: '90 nm transistors under several layers of copper or aluminium wiring', badge: 'Typical', what: 'Beneath the blocks: the silicon itself, with tens of millions of transistors, and the metal layers that wire them.', why: 'Double-click to see one 90 nm planar transistor, and how it differs from the FinFETs in your i5 and in the M1.', facts: [['Process', '90 nm planar CMOS']] }),
  dieBus: () => DIEBLK.bus,
};

const DIEBLK = {
  arm: { title: 'ARM1176JZF-S core', subtitle: `the one CPU · ${APL.mhz} MHz · ARMv6`, badge: 'Standard', drill: 'core',
    what: 'The CPU: one in-order core with an 8-stage pipeline, issuing one instruction per cycle, with branch prediction, a memory management unit, and the J (Jazelle: Java bytecode) and Z (TrustZone: a secure world) extensions.',
    why: 'ARM11 was the efficient high end of 2003–2007: enough to run a full operating system (iPhone OS, a cut-down Mac OS X) and a real web browser in under a watt. Double-click to see its pipeline run.',
    facts: [['Pipeline', '8 stages, single issue (Standard)'], ['Clock', `${APL.mhz} MHz (Typical)`], ['Announced by Arm', '2003']],
    space: 'Single in-order cores like this are the norm in space: predictable timing, little hidden state to be upset.' },
  l1: { title: 'L1 caches', subtitle: '16 KB instruction + 16 KB data', badge: 'Typical', what: 'Two small SRAM memories beside the core, 4-way set-associative with 32-byte lines (7-cpu.com). A hit costs a few cycles.', why: 'Memory is ~75 cycles away and there is no L2: these 32 KB are all that stand between the core and that wait.', facts: [['Size', '16 KB + 16 KB'], ['Ways', '4'], ['Line', '32 bytes']] },
  vfp: { title: 'VFP11 floating-point unit', badge: 'Standard', what: 'The "F" in ARM1176JZF-S: a coprocessor for single- and double-precision floating-point arithmetic, with its own registers.', why: 'Games, audio and graphics maths use fractions; doing them in integer software would be several times slower.', facts: [['Precision', 'single and double (VFPv2)']] },
  gpu: { title: 'PowerVR MBX Lite', subtitle: 'tile-based deferred rendering GPU', badge: 'Typical', drill: 'gpu',
    what: 'Imagination Technologies\' graphics core, licensed by Samsung: it draws the textured triangles of games and of the interface\'s animations (OpenGL ES 1.1, fixed-function, no programmable shaders).',
    why: 'Its whole design aims to save memory traffic: the screen is drawn in small tiles inside the chip, and each finished tile is written to memory once. With only ~530 MB/s to share, that mattered enormously. Double-click to see it.',
    facts: [['API', 'OpenGL ES 1.1 (Typical)'], ['Clock', `${APL.gpuMHz} MHz (sources differ)`]] },
  sram: { title: 'On-chip SRAM', badge: 'Illustrative', what: 'A small working memory on the die, used during start-up before the DRAM is ready, and as a scratch area.', why: 'The boot ROM needs somewhere to run before it has woken and trained the external DRAM.', facts: [['Size', 'not published']] },
  bus: { title: 'On-chip buses (AXI and AHB)', badge: 'Illustrative', what: 'The shared roads of the chip: ARM\'s AMBA buses, AXI for the fast masters (CPU, GPU, memory controller) and slower AHB/APB branches for the peripherals.', why: 'Every block must reach the memory controller; buses with arbiters decide who goes first.', facts: [['Clock', `≈ ${APL.busMHz} MHz (Typical)`]] },
  memc: { title: 'Memory controller', subtitle: 'Mobile DDR, 16-bit', badge: 'Typical', drill: 'mddr', what: 'Turns read and write requests from the bus into the Mobile DDR command sequence (activate a row, read or write columns, precharge, refresh), and drives the 16 data wires to the memory stacked above.', why: 'DRAM must be spoken to in its own careful protocol, and refreshed every 64 ms or it forgets. Double-click to open the memory die.', facts: [['Width', '16 bits'], ['Rate', `${MEM.mtps} MT/s ≈ ${MEM_MBS} MB/s (Typical)`]] },
  video: { title: 'Video and JPEG codecs', badge: 'Illustrative', what: 'Fixed-function engines that decode H.264 and MPEG-4 video and JPEG photos.', why: 'Decoding video in the ARM11 would take most of its time and battery; a dedicated block does it for a fraction of the energy. This is why the first iPhone played YouTube videos (re-encoded to H.264) but not Flash.', facts: [['Formats (device)', 'H.264, MPEG-4 (Apple, iPhone specifications)']] },
  lcd: { title: 'Display controller', badge: 'Typical', what: 'Reads the finished picture from memory 60 times a second and sends it to the 3.5-inch 320 × 480 screen.', why: 'The screen needs a steady stream of pixels; a dedicated reader keeps it flowing whatever the CPU does.', facts: [['Screen (Apple)', '320 × 480, 163 pixels per inch'], ['Traffic', '320 × 480 × 4 B × 60 ≈ 37 MB/s (derived)']] },
  nand: { title: 'NAND flash controller', badge: 'Illustrative', what: 'Talks to the separate flash chip that holds iPhone OS, music and photos (4 or 8 GB in 2007).', why: 'Flash is not on the package; this controller reads and writes it in pages, with error correction.', facts: [['Storage chip', 'separate Samsung NAND on the main board (Typical)']] },
  io: { title: 'USB, audio and serial interfaces', badge: 'Illustrative', what: 'USB for the dock connector, I²S for the separate audio chip, UART, SPI and I²C for the radio, touch controller, sensors and power chip.', why: 'An SoC is the hub of the phone: the radio, the touch screen controller, the audio codec and the power chip are all separate chips it talks to. These are the same kinds of interface as on your Arduino and ESP32.', facts: [] },
  aes: { title: 'AES engine and boot ROM', badge: 'Illustrative', what: 'A hardware encryption engine with a key fused into the chip, and a small read-only memory holding the very first code the chip runs.', why: 'The boot ROM checks Apple\'s signature on the next stage before running it: the start of the "chain of trust". (A flaw in this generation\'s boot code let early hackers run their own software.)', facts: [] },
  pll: { title: 'Clocks and power control', badge: 'Illustrative', what: 'Phase-locked loops that multiply a slow crystal clock up to 412 MHz and 103 MHz, and switches that turn blocks off when idle.', why: 'Power is spent only by blocks that switch; stopping the clock to idle blocks is the first battery-saving trick of every phone chip.', facts: [] },
};
