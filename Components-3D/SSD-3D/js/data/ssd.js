// All numbers and explanations for SSD-3D live here, in one place.
// Units: millimetres unless stated. Badges:
//   Standard     = published in a specification (M.2, PCIe, NVMe, ONFI) or by the maker
//   Typical      = reputable reviews and analyses (AnandTech, Tom's Hardware, TechInsights, PC Watch)
//   Illustrative = simplified, or not public, so drawn to be understood rather than exact
//
// Sources: see SOURCES.md.

// ---------- Your drive, read from your own terminal (10 December 2026) ----------
export const YOURS = {
  lsblk: 'nvme0n1 476.9G INTEL SSDPEKNW512G8 nvme',
  model: 'INTEL SSDPEKNW512G8',
  firmware: '004C',
  pci: '10000:e1:00.0 Non-Volatile memory controller: Intel Corporation SSD 660P Series (rev 03)',
  lnkCap: 'Speed 8GT/s, Width x4',
  lnkSta: 'Speed 8GT/s, Width x2 (downgraded)',
  hmpre: 0,
};

// PCI Express 3.0: 8 GT/s per lane, 128b/130b coding (Standard, PCI-SIG).
const laneGBs = 8 * (128 / 130) / 8; // 0.985 GB/s per lane, each way
export const PCIE = { gtps: 8, laneGBs, x4: +(4 * laneGBs).toFixed(2), x2: +(2 * laneGBs).toFixed(2) };

// The two drives the switch at top right chooses between.
export const VARIANT = {
  p660: {
    key: 'p660', name: 'Your 660p', long: 'Intel SSD 660p 512 GB',
    cell: 'QLC', bits: 4, dram: true, packages: 1, diesPerPkg: 4, dieGbit: 1024, layers: 64,
    controller: 'Silicon Motion SM2263 (Intel firmware)', channels: 4,
    dramText: '256 MB DDR3L', cellType: 'floating gate',
    readMBs: 1500, writeMBs: 1000, postCacheMBs: 100, tbw: 100, slcMin: 6, slcMax: 76,
    lanes: 2,
  },
  hmb: {
    key: 'hmb', name: 'DRAM-less TLC', long: 'A typical DRAM-less 512 GB TLC drive',
    cell: 'TLC', bits: 3, dram: false, packages: 2, diesPerPkg: 4, dieGbit: 512, layers: 96,
    controller: 'a 4-channel DRAM-less controller', channels: 4,
    dramText: 'none: borrows tens of MB of your RAM (HMB)', cellType: 'charge trap',
    readMBs: null, writeMBs: null, postCacheMBs: null, tbw: null, slcMin: null, slcMax: null,
    lanes: 2,
  },
};
export const rawGiB = (v) => v.packages * v.diesPerPkg * v.dieGbit / 8; // 512 GiB for both
export const VISIBLE_GIB = 476.9;   // 512 x 10^9 bytes, as Linux reports it (your lsblk)
export const spareFrac = (v) => 1 - VISIBLE_GIB / rawGiB(v);

// ---------- Geometry of the drive level (mm) ----------
// x along the drive from its connector edge (x = 0) to the screw end (x = 80); z across it;
// y up, y = 0 the laptop motherboard's top surface.
export const M2 = {
  L: 80, W: 22, t: 0.8,        // 2280: 22 x 80 mm (Standard); 0.8 mm board (Typical)
  y0: 2.0,                     // bottom of the drive above the motherboard (Illustrative)
  fingerLen: 2.9,              // gold finger length (Illustrative)
  pitch: 0.5,                  // contact pitch on each side (Typical)
  notchPins: [59, 66],         // M key (Standard)
  notchDepth: 3.6,
  screwR: 1.75,                // half-moon notch for the retaining screw (Illustrative size)
};
// Component outlines. Sizes Typical/Illustrative, positions Illustrative (layout of the
// 660p from review photographs; the exact placement is not published).
export const CTRL = { cx: 12.5, cz: 0, x: 12, z: 12, t: 1.1 };
export const DRAM = { cx: 24.6, cz: 0, x: 7.5, z: 13, t: 1.0 };  // DDR3L x16, 96-ball FBGA (Typical size)
export const NAND = { cx: [41.5, 62.5], cz: 0, x: 18, z: 12, t: 1.25, sub: 0.25, ballH: 0.25 }; // ONFI 12 x 18 BGA (Typical)
export const PMIC = { cx: 4.9, cz: -7.6, x: 3, z: 3, t: 0.8 };

// The laptop around it (Illustrative positions; true sizes).
export const MB = { x0: -70, x1: 88, z0: -53, z1: 16, t: 1.0 };
export const SOCKET = { x0: -3.8, x1: 3.4, z: 25, h: 3.6 };
export const CPUPKG = { x: 45.5, z: 25, cx: -44, cz: -4 };       // i5-1135G7, FCBGA1449 45.5 x 25 (Standard)
export const CPUDIE = { x: 13.6, z: 10.7 };
export const SODIMM = { x: 69.6, z: 30, cx: -38, cz: -36 };      // SO-DIMM outline (Standard size)

// ---------- NAND package level ----------
export const PKGL = {
  x: 18, z: 12, sub: 0.25, mould: 1.0, ballR: 0.22, ballPitch: 1.0, balls: 132,
  die: { p660: { x: 14.6, z: 10.94 }, hmb: { x: 9.6, z: 7.8 } },   // 159.7 mm2 (Typical) / ~75 mm2 (Illustrative); outlines Illustrative
  dieT: 0.06, daf: 0.02, step: 0.55,                                // thinned die, die-attach film, staircase step (Illustrative)
  wiresPerDie: 12,
};

// ---------- Teaching timings for "Read 4 KiB" (orders of magnitude) ----------
export const READ_STEPS_US = { doorbell: 1, fetch: 1, mapDram: 0.1, mapHmb: 2, sense: 80, channel: 20, ecc: 2, dma: 2.1, complete: 1 };

const yoursNote = 'From your own terminal: lsblk, lspci and nvme id-ctrl (10 December 2026).';

// ---------- Level summaries (shown when nothing is selected) ----------
export function levelInfo(level, v) {
  if (level === 'drive') {
    const mine = v.key === 'p660';
    return {
      title: mine ? 'Your SSD: Intel 660p, 512 GB' : 'A DRAM-less TLC SSD (comparison)',
      subtitle: `M.2 2280 · M key · NVMe · ${v.cell} · ${mine ? 'own DRAM' : 'HMB'} · PCIe 3.0 x${v.lanes} in your laptop`,
      badge: 'Typical',
      what: mine
        ? `A circuit board 22 × 80 mm carrying a small computer and its storage: the controller (${v.controller}), a 256 MB DRAM chip that holds the controller's map, and one package of four 1-terabit flash dies. It plugs into the M.2 socket on your motherboard and talks to your i5 through PCI Express.`
        : 'The other common laptop design: no DRAM chip at all. The controller keeps the part of its map it needs in a few tens of megabytes of your own system RAM, reached back across PCIe: the "Host Memory Buffer". Two packages of four 512-gigabit TLC dies give the same 512 GiB of flash.',
      why: 'RAM forgets everything when the power goes; flash keeps electrons trapped for years with no power at all. But flash can only be written in pages of about 16 KiB, erased in blocks of many megabytes, wears out after some thousands of writes and makes small errors. The controller hides all of that, so that Linux sees what looks like a simple, perfect, rewritable disk.',
      deeper: [
        mine
          ? 'Your lspci shows "LnkCap 8GT/s, x4" and "LnkSta 8GT/s, x2 (downgraded)": the drive could use four lanes, but in your laptop it runs on two. Unlike a speed downgrade (power saving), a narrower width almost always means only two lanes are wired to the slot. This is my inference; ASUS does not publish it. It costs little: x2 carries 1.97 GB/s, the drive is rated 1.5 GB/s.'
          : 'NVMe 1.2 (2014) added the Host Memory Buffer so that cheap drives could leave out the DRAM chip. The drive asks for it in "hmpre"; your 660p answers 0, because it has DRAM of its own.',
        `Capacity: 512 GB means 512 × 10⁹ bytes, which is ${VISIBLE_GIB} GiB, the figure your lsblk shows. The flash itself holds ${rawGiB(v)} GiB; the difference, about ${(spareFrac(v) * 100).toFixed(0)} %, is hidden "over-provisioning" that the controller needs as working room.`,
        'The flow colours: yellow is PCIe traffic, amber NVMe commands, cyan data, violet the flash channels and chip-enable lines.',
        'Placement of the parts on the board is drawn from review photographs (Illustrative); their sizes are Typical.',
      ],
      facts: mine ? [
        ['Model (your lsblk)', YOURS.model],
        ['Firmware (your nvme)', YOURS.firmware],
        ['Controller', 'SM2263, 4 channels'],
        ['DRAM', v.dramText],
        ['Flash', '4 × 1 Tbit 64-layer QLC'],
        ['Raw / visible', `${rawGiB(v)} / ${VISIBLE_GIB} GiB`],
        ['SLC cache', `${v.slcMin} to ${v.slcMax} GB`],
        ['Rated read / write', `${v.readMBs} / ${v.writeMBs} MB/s`],
        ['Endurance', `${v.tbw} TB written, 5 years`],
      ] : [
        ['DRAM', 'none'],
        ['Map kept in', 'Host Memory Buffer (your RAM)'],
        ['Flash', '2 × 4 × 512 Gbit TLC'],
        ['Raw / visible', `${rawGiB(v)} / ${VISIBLE_GIB} GiB`],
      ],
      bars: [
        ['DDR4-3200 × 2, your RAM', 51.2, '#94a3b8'],
        ['PCIe 3.0 x4 (what the drive can do)', PCIE.x4, '#a3842a'],
        ['PCIe 3.0 x2 (your laptop)', PCIE.x2, '#f2c94c'],
        ...(mine ? [['660p 512 GB, rated read', 1.5, '#56ccf2'], ['QLC write once the SLC cache is full', 0.1, '#56ccf2']] : []),
      ],
      barsTitle: 'Bandwidth, GB/s (to scale)',
      hint: 'Drag Explode to peel the label and lift the chips. Double-click the flash package to open it. Press "Read 4 KiB" below to follow one read through the drive.',
      actions: [['read', '▶ Read 4 KiB: where does the map live?'], ['lanes', '⇄ Four lanes (LnkCap) / your two (LnkSta)'], ['pause', '❚❚ Pause / resume traffic']],
      space: 'Flash is the standard mass memory of satellites: it needs no power to hold data and has no moving parts to suffer from launch vibration. In orbit its weak points are the controller and the page buffers (single particles can flip their bits or hang the logic) and slow drift of stored charge under radiation. Missions add stronger error correction, keep redundant copies and periodically re-read and rewrite ("scrub") their data.',
    };
  }
  if (level === 'package') {
    const mine = v.key === 'p660';
    const d = PKGL.die[v.key];
    return {
      title: 'NAND flash package',
      subtitle: `${v.diesPerPkg} stacked dies × ${v.dieGbit === 1024 ? '1 Tbit' : '512 Gbit'} ${v.cell} · ${v.dieGbit * v.diesPerPkg / 8} GiB`,
      badge: 'Typical',
      what: `A small substrate with ${v.diesPerPkg} bare flash dies glued one on top of another, each set back a little from the one below like a staircase, so that its connection pads stay uncovered. Fine gold wires join each die's pads to the substrate, a black epoxy "mould" encloses everything, and solder balls underneath join it to the drive.`,
      why: 'Stacking is how a drive gets capacity without a larger board: four dies occupy the floor space of one. Because the dies share one 8-bit channel to the controller, a separate "chip enable" line chooses which die is listening; while one die is busy sensing a page (tens of microseconds), the channel serves another.',
      deeper: [
        mine ? `Each die is ${d.x} × ${d.z} mm here: 159.7 mm², 1 terabit, the densest 64-layer die when it was presented in 2018 (6.41 Gbit/mm², Typical). The outline is Illustrative; the area is published.` : 'A 512 Gbit TLC die of the 96-layer generation is roughly half the area of your 1 Tbit QLC die; the outline here is Illustrative.',
        'To fit four dies in about a millimetre, each is ground thin, here 60 µm, thinner than a human hair is wide (Illustrative; makers do not publish the figure).',
        'Package size 12 × 18 mm and 132 balls follow the ONFI standard\'s BGA packages; whether the 660p uses exactly this package is not published, so the ball arrangement is Illustrative.',
      ],
      facts: [
        ['Dies', `${v.diesPerPkg} × ${v.dieGbit === 1024 ? '1 Tbit' : '512 Gbit'} ${v.cell}`],
        ['Word-line layers', `${v.layers}`],
        ['Die area', mine ? '159.7 mm²' : '≈ 75 mm² (Illustrative)'],
        ['Package', '12 × 18 mm BGA (Typical)'],
        ['Shared bus', '8-bit channel + chip enables'],
      ],
      hint: 'Explode to lift the mould and fan the dies apart. Press "Choose a die" to see chip enable at work. F turns the package over to show its balls. Double-click a die to open it.',
      actions: [['ce', '◉ Choose a die (chip enable)']],
      space: 'Wire-bonded stacks dislike vibration and thermal cycling: each orbit swings a satellite\'s electronics between cold and warm, and thin gold wires and stacked dies can crack or lift. Flight parts are screened by shaking and temperature cycling, and radiation-characterised flash (such as the 512 Gbit-per-die TLC part this model uses for its reference die timings) is tested die by die.',
    };
  }
  return null;
}

// ---------- Parts (shown when a part is clicked) ----------
export const PARTS = {
  pcb: (v) => ({
    title: 'Drive circuit board', subtitle: 'M.2 2280: 22 × 80 mm', badge: 'Standard',
    what: `A thin multi-layer printed circuit board. ${v.key === 'p660' ? 'Your 660p is single-sided: every part sits on top, so the underside is bare and the drive is thin enough for slim laptops.' : 'All parts are on the top side here.'}`,
    why: 'The M.2 standard fixes the width (22 mm), allows several lengths (30, 42, 60, 80, 110 mm: the "2280" means 22 by 80) and limits components to 1.5 mm per side, so that one slot accepts drives from any maker.',
    facts: [['Size', '22 × 80 mm'], ['Max part height', '1.5 mm per side'], ['Thickness', '≈ 0.8 mm (Typical)']],
  }),
  fingers: () => ({
    title: 'M key edge connector', subtitle: '75 positions, 67 gold contacts', badge: 'Standard',
    what: 'Gold-plated contacts along the edge: odd-numbered pins on top, even-numbered underneath, 0.5 mm apart. A notch cut where pins 59 to 66 would be is the "M key".',
    why: 'The notch lets only matching cards into a socket: an M-keyed slot carries four PCIe lanes (or SATA), whereas an E-keyed slot is for Wi-Fi cards. Gold does not tarnish, so the contact stays good after years and many insertions.',
    deeper: ['Through these fingers pass: 4 PCIe lanes (each a pair of wires out and a pair in), a 100 MHz reference clock, reset and wake signals, and 3.3 V power on several pins in parallel to carry the current.', 'Your drive uses only two of the four lanes in your laptop (your lspci: Width x2).'],
    facts: [['Positions / contacts', '75 / 67'], ['Key M notch', 'pins 59–66'], ['Carries', 'PCIe x4, SATA, SMBus'], ['Power', '3.3 V']],
  }),
  controller: (v) => ({
    title: 'SSD controller', subtitle: v.key === 'p660' ? 'Silicon Motion SM2263 · Intel firmware' : 'DRAM-less 4-channel controller', badge: 'Typical',
    what: 'A complete small computer on one chip: a few processor cores running the drive\'s firmware, a PCIe and NVMe front end that talks to your i5, four flash channels that talk to the dies, a hardware error-correction engine, and encryption hardware.',
    why: 'Flash cannot be overwritten in place, wears out, and makes errors. The controller translates every address Linux asks for into a physical page (the "flash translation layer"), spreads writes evenly, cleans up stale pages in the background, and corrects errors, so none of this troubles your operating system.',
    deeper: ['Its firmware is a program like any other; your drive reports version 004C. Firmware updates can change how the drive manages its cache and its wear.', 'The internal layout of the SM2263 is not published; the controller level (double-click the controller) shows what it does as working machinery, not as a floorplan.'],
    facts: [['Channels', `${v.channels}`], ['Host interface', 'PCIe 3.0 x4, NVMe 1.3'], ['Firmware (yours)', YOURS.firmware], ['Error correction', 'LDPC (Typical)']],
  }),
  dram: () => ({
    title: 'DRAM cache', subtitle: '256 MB DDR3L (Nanya)', badge: 'Typical',
    what: 'An ordinary DRAM chip, the same kind of memory cell as RAM-3D shows, sitting next to the controller and belonging to it alone.',
    why: 'Every read must first find where the data physically lives. The map from logical addresses to flash pages is large: about 4 bytes for every 4 KiB, so roughly 1 MB of map per 1 GB of flash. Keeping it in fast DRAM makes each lookup take about a tenth of a microsecond instead of a flash read of tens of microseconds.',
    deeper: ['A full map for 512 GB would be about 512 MB; with 256 MB the controller keeps the most-used part of it in DRAM and fetches the rest from flash when needed (my inference from the sizes; the firmware\'s method is not published).', 'Your "nvme id-ctrl" reports hmpre 0: the drive asks for no Host Memory Buffer, which agrees with it having its own DRAM.'],
    facts: [['Capacity', '256 MB'], ['Type', 'DDR3L, 1.35 V'], ['Map per 4 KiB page', '≈ 4 bytes (Typical)']],
  }),
  hmbNote: () => ({
    title: 'No DRAM chip here', subtitle: 'Host Memory Buffer instead', badge: 'Standard',
    what: 'The empty space where a DRAM chip would sit on a drive like your 660p.',
    why: 'To save cost and power, the controller borrows a few tens of megabytes of your system RAM through the NVMe Host Memory Buffer feature and keeps the busiest part of its map there. Each lookup crosses PCIe twice, which is slower than a local DRAM chip but far faster than reading the map from flash.',
    facts: [['Introduced', 'NVMe 1.2'], ['Typical size', 'tens of MB'], ['Protection', 'e.g. SECDED on the BG4 (Kioxia)']],
  }),
  nand: (v, i) => ({
    title: `NAND flash package${v.packages > 1 ? ` ${i}` : ''}`, subtitle: `${v.diesPerPkg} × ${v.dieGbit === 1024 ? '1 Tbit' : '512 Gbit'} ${v.cell} · ${v.layers} layers`, badge: 'Typical',
    what: `Where your files actually live: ${v.diesPerPkg} stacked flash dies, ${v.dieGbit * v.diesPerPkg / 8} GiB of raw storage, in a package about 12 × 18 mm.`,
    why: v.key === 'p660' ? 'Your 660p stores 4 bits in every cell (QLC), so one package of four 1-terabit dies holds the whole 512 GB. That is cheap per gigabyte, at the price of slower writing and fewer write cycles, which the drive softens with an SLC cache.' : 'TLC (3 bits per cell) needs more dies for the same capacity, but writes faster and lasts longer than QLC.',
    facts: [['Dies', `${v.diesPerPkg}`], ['Cells', `${v.cell}, ${v.cellType}`], ['Raw capacity', `${v.dieGbit * v.diesPerPkg / 8} GiB`]],
  }),
  emptyPad: () => ({
    title: 'Empty footprint', subtitle: 'Room for a second flash package', badge: 'Illustrative',
    what: 'Bare pads printed for a second NAND package, left unfilled.',
    why: 'One board design serves several capacities: the 1 TB 660p fits two 512 GB packages (Tom\'s Hardware). That the 512 GB board has this second, empty footprint is my inference from that; it is drawn to show the idea.',
  }),
  pmic: () => ({
    title: 'Power regulation', subtitle: 'Voltage regulators, inductor, capacitors', badge: 'Illustrative',
    what: 'Small regulators that take the 3.3 V from the slot and make the lower voltages the controller, DRAM and flash need.',
    why: 'The controller\'s logic runs near 1 V, DDR3L at 1.35 V, the flash interface at 1.8 or 3.3 V. Inside each flash die a charge pump then raises its supply to around 20 V for programming and erasing.',
  }),
  label: () => ({
    title: 'Label', subtitle: 'Thin printed film, often with a copper or graphite layer', badge: 'Typical',
    what: 'The sticker over the chips, carrying the model and serial number.',
    why: 'Besides identification, labels on thin drives often help spread heat from the controller along the board. Peeling one usually voids the warranty.',
  }),
  socket: () => ({
    title: 'M.2 socket (on the motherboard)', subtitle: 'M key, 75 positions', badge: 'Standard',
    what: 'The connector the drive slides into at an angle, then presses down flat to be held by one small screw at the far end.',
    why: 'One socket and one screw make the drive replaceable without tools beyond a screwdriver, while keeping it flat enough for a thin laptop.',
  }),
  screw: () => ({
    title: 'Retaining screw and standoff', subtitle: 'At the 80 mm position', badge: 'Illustrative',
    what: 'A standoff on the motherboard at the right distance for an 80 mm drive, and a screw through the half-moon notch.',
    why: 'It holds the drive flat against the pull of the socket\'s contacts and against vibration.',
  }),
  lanes: (v) => ({
    title: 'PCIe 3.0 lanes to the CPU', subtitle: 'Your link: 8 GT/s, x2 (LnkSta)', badge: 'Standard',
    what: 'Each lane is two pairs of wires: one pair sends, one receives, so both directions work at once. The drive has four lanes (LnkCap x4); in your laptop two are in use (LnkSta x2).',
    why: 'A serial link sends one bit after another on a pair of wires at very high speed, which is easier than keeping dozens of parallel wires in step. NVMe was designed for PCIe so that the SSD talks to the CPU almost as directly as RAM does, without an older disk interface in between.',
    deeper: [
      `Per lane: 8 GT/s, of which 128 bits in every 130 are data, so ${PCIE.laneGBs.toFixed(3)} GB/s each way. Two lanes: ${PCIE.x2} GB/s; four: ${PCIE.x4} GB/s.`,
      'Your device address begins "10000:", a PCI domain number beyond the usual 0000. That pattern suggests the drive sits behind Intel\'s Volume Management Device (VMD), a feature of the Tiger Lake platform used by Intel\'s storage driver (my inference).',
      'Which part of your laptop the lanes come from (the CPU or the chipset) is not published; they are drawn going to the processor package for simplicity (Illustrative).',
    ],
    facts: [['Rate', '8 GT/s per lane'], ['Width (capable / in use)', 'x4 / x2'], ['Bandwidth in use', `${PCIE.x2} GB/s each way`]],
  }),
  channels: (v) => ({
    title: 'Flash channels', subtitle: `${v.channels} channels, 8 data wires each, plus control`, badge: 'Typical',
    what: 'The wiring between controller and flash: each channel is an 8-bit bus with a few control lines (command and address latch, write enable, read enable, data strobe) and one chip-enable line per die.',
    why: 'Each die is slow on its own (it needs tens of microseconds to sense a page), so the controller keeps many dies busy at once: four channels working in parallel, and several dies per channel taking turns on the bus.',
    deeper: ['With one package of four dies, your 660p has few dies to spread work across; that, rather than the PCIe link, is what limits a 512 GB model (Typical reasoning; the exact channel-to-die wiring is not published).'],
  }),
  cpuGhost: () => ({
    title: 'Your i5-1135G7', subtitle: 'From CPU-3D', badge: 'Standard',
    what: 'The processor that sends the drive its commands and receives its data. CPU-3D shows it in full.',
    why: 'The CPU never reads flash itself. It writes a 64-byte command into a queue in RAM, taps a "doorbell" register on the drive across PCIe, and the drive does the rest, copying data straight into RAM (DMA) and leaving a completion note.',
  }),
  ramGhost: () => ({
    title: 'System RAM', subtitle: 'DDR4, from RAM-3D', badge: 'Illustrative',
    what: 'Your 8 GB of DDR4, drawn as one module for simplicity (your laptop\'s actual arrangement of soldered and socketed memory is not shown).',
    why: 'Every SSD transfer begins and ends here: NVMe command queues live in RAM, data is copied into RAM, and a DRAM-less drive even keeps part of its map here (Host Memory Buffer).',
  }),
  mbd: () => ({
    title: 'Laptop motherboard', subtitle: 'This corner', badge: 'Illustrative',
    what: 'The main board of your VivoBook: it carries the M.2 socket, the processor, the memory and the wiring between them.',
    why: 'Shown faintly only to give the drive its place; positions are Illustrative.',
  }),

  // ----- Package level -----
  pkgSub: () => ({
    title: 'Package substrate', subtitle: 'Small circuit board with bond fingers', badge: 'Typical',
    what: 'A thin laminate carrying gold "bond fingers" for the wires on top and solder balls underneath, with wiring between them.',
    why: 'It turns the dies\' tiny edge pads into balls large enough to solder to the drive, and joins the four dies\' shared signals into one channel.',
  }),
  mould: () => ({
    title: 'Mould compound', subtitle: 'Black epoxy with silica filler', badge: 'Typical',
    what: 'The black body of the chip: epoxy poured over the dies and wires and hardened.',
    why: 'It protects the fragile dies and hair-thin wires from moisture, light and handling, and holds everything rigid.',
  }),
  die: (v, i) => ({
    title: `Flash die ${i} (chip enable ${i})`, subtitle: `${v.dieGbit === 1024 ? '1 Tbit' : '512 Gbit'} ${v.cell} · ${v.layers} layers · ${v.cellType}`, badge: 'Typical',
    what: v.key === 'p660' ? 'One 1-terabit piece of silicon, 159.7 mm². Most of its area is four "planes" of memory: stacks of 64 word-line layers pierced by vertical strings of cells. Underneath the array lie its control circuits ("CMOS under array").' : 'One 512-gigabit TLC die. Most of its area is memory planes; the control circuits sit beneath the array.',
    why: 'A die is the unit that works independently: it receives a command on the channel, then senses or programs a page on its own while the channel serves other dies.',
    deeper: ['Planes, blocks and pages: double-click the die to open its own level.', 'The die is thinned to about 60 µm so that four fit in the package (Illustrative).'],
    facts: v.key === 'p660' ? [['Capacity', '1 Tbit = 128 GiB'], ['Area', '159.7 mm²'], ['Density', '6.41 Gbit/mm²'], ['Bits per cell', '4 (16 levels)']] : [['Capacity', '512 Gbit = 64 GiB'], ['Bits per cell', '3 (8 levels)']],
  }),
  wires: () => ({
    title: 'Bond wires', subtitle: 'Gold, about 20 µm thick (Typical)', badge: 'Typical',
    what: 'Hair-fine wires welded by ultrasound from each die\'s edge pads down to the bond fingers on the substrate.',
    why: 'Wire bonding is cheap and flexible, and the staircase stacking keeps every die\'s pad row exposed so a wire can reach it. Faster interfaces in newer flash have pushed some makers toward through-silicon connections instead.',
    facts: [['Per die (drawn)', `${PKGL.wiresPerDie} (Illustrative; real dies have more)`]],
  }),
  pkgBalls: () => ({
    title: 'Solder balls', subtitle: '132 (ONFI BGA-132, Illustrative for the 660p)', badge: 'Illustrative',
    what: 'Small solder spheres on a 1 mm grid under the package.',
    why: 'Melted during assembly, they join the package to pads on the drive\'s board: power, ground, the channel\'s 8 data wires, its control lines and the chip enables.',
  }),
};
