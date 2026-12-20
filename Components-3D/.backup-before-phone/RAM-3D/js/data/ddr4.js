// All numbers and explanations for RAM-3D live here, in one place.
// Units: millimetres unless stated. Badges:
//   Standard     = fixed by the JEDEC DDR4 specification or the module standard
//   Typical      = true of common products, but varies by manufacturer
//   Illustrative = simplified so that it can be seen and understood
//
// Sources: see SOURCES.md (Micron 16Gb DDR4 datasheet, Samsung DDR4 SO-DIMM datasheet).

export const MODULE = {
  width: 69.6,          // length of the SO-DIMM along its contacts (Standard)
  height: 30.0,         // board height (Standard)
  thickness: 1.2,       // board thickness (Typical)
  contactsPerSide: 130, // 260 contacts in total (Standard)
  pitch: 0.5,           // centre-to-centre distance between contacts (Standard)
  layerCount: 6,        // copper layers (Typical: 6 to 8 is common)
};

// The two common ways to make an 8 GB single-rank DDR4 SO-DIMM.
export const BUILDS = {
  A: {
    key: 'A',
    name: 'Build A: 4 chips, x16',
    short: '4 × x16',
    chips: 4,
    chipsTop: 4,
    chipsBottom: 0,
    density: '16 Gbit',
    densityBytes: '2 GB',
    width: 16,               // data bits per chip (x16)
    bankGroups: 2,
    banksPerGroup: 4,
    rows: 131072,            // 2^17, address bits A[16:0]
    rowBits: 17,
    columns: 1024,           // 2^10, address bits A[9:0]
    pageSize: '2 KB',
    balls: 96,
    ballRows: 16,
    org: '1G × 16',
    pkg: { x: 7.5, z: 13.3 },  // package footprint (Typical)
    die: { x: 5.6, z: 10.8 },  // die size (Illustrative)
  },
  B: {
    key: 'B',
    name: 'Build B: 8 chips, x8',
    short: '8 × x8',
    chips: 8,
    chipsTop: 4,
    chipsBottom: 4,
    density: '8 Gbit',
    densityBytes: '1 GB',
    width: 8,
    bankGroups: 4,
    banksPerGroup: 4,
    rows: 65536,             // 2^16, address bits A[15:0]
    rowBits: 16,
    columns: 1024,
    pageSize: '1 KB',
    balls: 78,
    ballRows: 13,
    org: '1G × 8',
    pkg: { x: 7.5, z: 11.0 },
    die: { x: 5.2, z: 8.6 },
  },
};

const n = (x) => x.toLocaleString('en-GB');

// Overview text for a level when nothing is selected.
export function levelInfo(level, b, ctx = {}) {
  if (level === 'module') {
    return {
      title: 'DDR4 SO-DIMM, 8 GB',
      subtitle: `${b.name}, single rank`,
      badge: 'Standard',
      what: `A small printed circuit board that carries ${b.chips} DRAM chips side by side. The laptop's memory controller (inside the CPU) talks to all of them at once through the 260 gold contacts.`,
      why: `A CPU wants 64 bits of data per transfer, but one chip only supplies ${b.width}. So ${b.chips} chips work in lock-step: they receive the same command at the same moment and each one answers with its own ${b.width}-bit slice. Together they form one "rank".`,
      deeper: [
        `${b.chips} chips × ${b.width} bits = 64 bits per transfer (8 bytes).`,
        'DDR4 always sends a burst of 8 transfers: 8 × 8 bytes = 64 bytes, exactly one CPU cache line. This is no coincidence; the memory was designed around the cache.',
        '"DDR" (double data rate) means data moves on both the rising and the falling edge of the clock. DDR4-3200 has a 1600 MHz clock and moves 3200 million transfers per second on each data line.',
        `Capacity check: ${b.chips} chips × ${b.density} = ${b.chips} × ${b.densityBytes} = 8 GB.`,
      ],
      facts: [
        ['Board size', '69.6 × 30 mm'],
        ['Contacts', '260 (130 per side)'],
        ['Contact pitch', '0.5 mm'],
        ['Data bus', '64 bits'],
        ['Supply voltage', 'VDD = 1.2 V'],
        ['Chips', `${b.chips} × ${b.density}, x${b.width}`],
      ],
      hint: 'Drag the slider below to take the module apart. Double-click a black chip to open it.',
    };
  }
  if (level === 'package') {
    return {
      title: `DRAM package, ${b.balls}-ball FBGA`,
      subtitle: `${b.density} DDR4, ${b.org} organisation`,
      badge: 'Typical',
      what: 'The black chip you see on a module is not the silicon itself. It is a protective package: a small circuit board (the substrate), the silicon die glued face-down onto it, hair-thin wires joining the two, and a plastic shell over everything.',
      why: 'Bare silicon is fragile, its connection pads are about a tenth of a millimetre across, and it must be protected from moisture and light. The package spreads those tiny pads out to solder balls large enough to be soldered to the module board.',
      deeper: [
        'FBGA means "fine-pitch ball grid array": connections are balls under the package instead of legs at its edge. Short paths mean less inductance, which matters when signals switch 3.2 billion times per second.',
        `The middle columns of balls are missing. That empty lane is where the bonding wires come through a slot in the substrate and are sealed under a ridge of plastic. Turn the package over (Flip) to see it.`,
        'This "face-down, centre-bonded" arrangement is typical of DDR3 and DDR4 DRAM, because DRAM dies place their pads in a single strip down the middle.',
      ],
      facts: [
        ['Footprint', `≈ ${b.pkg.x} × ${b.pkg.z} mm`],
        ['Height', '≈ 1.2 mm'],
        ['Balls', `${b.balls} (${b.ballRows} rows × 6)`],
        ['Ball pitch', '0.8 mm'],
        ['Data pins (DQ)', `${b.width}`],
        ['Dies inside', '1 (some packages stack 2)'],
      ],
      hint: 'Use the slider to lift the layers apart, or X-ray to see through the plastic. Turn it over to see the ball grid and the bonding slot.',
    };
  }
  if (level === 'die') {
    const nb = b.bankGroups * b.banksPerGroup;
    return {
      title: `DRAM die, ${b.density}`,
      subtitle: 'Turned face-up so its circuits can be studied',
      badge: 'Illustrative',
      what: `The silicon chip itself, about ${b.die.x} × ${b.die.z} mm. Most of its area is ${nb} banks of memory cells; the rest is a central spine of connection pads and a band of control circuits.`,
      why: `A single enormous array would be slow: its wires would be long and could do only one thing at a time. Splitting the memory into ${nb} independent banks lets one bank be opening a row while another is delivering data, so the chip keeps busy.`,
      deeper: [
        `Bank groups: the ${nb} banks are arranged in ${b.bankGroups} groups of ${b.banksPerGroup}. Banks in one group share some I/O circuitry, so two reads to the same group must be spaced further apart (tCCD_L, about 5 to 8 clocks depending on speed) than two reads to different groups (tCCD_S, 4 clocks). Bank groups arrived with DDR4 to allow higher speeds.`,
        'Each bank works on its own: it can hold one row "open" at a time. A memory controller tries to spread work across banks so that their slow steps overlap.',
        'In the package this die lies face-down, with its pads over the slot in the substrate. Here it has been turned over for you.',
        'The layout drawn here (banks in four quadrants, pads in a central spine, control logic in a central band) is typical of DDR4, but each manufacturer\'s real floorplan differs.',
      ],
      facts: [
        ['Bank groups', `${b.bankGroups}`],
        ['Banks per group', `${b.banksPerGroup}`],
        ['Banks in total', `${nb}`],
        ['Capacity per bank', `${Number(b.density.split(' ')[0]) / nb} Gbit`],
        ['Size (drawn)', `≈ ${b.die.x} × ${b.die.z} mm`],
      ],
      hint: 'Double-click a bank to go inside it. Explode to lift the control blocks and see the data bus that joins them to the banks.',
    };
  }
  if (level === 'bank') {
    const N = b.rows / 512, M = (b.columns * b.width) / 1024;
    const k = ctx.bank || { g: 0, b: 0 };
    return {
      title: `Bank ${k.b} of bank group ${k.g}`,
      subtitle: `${n(b.rows)} rows × ${n(b.columns)} columns × ${b.width} bits`,
      badge: 'Standard',
      what: `One bank: ${n(b.rows * b.columns * b.width)} bits, arranged as ${n(b.rows)} rows. Physically it is tiled into ${N} subarrays down and ${M} mats across, every one of which is drawn here (${n(N * M)} mats).`,
      why: 'A single row of the bank is far too long, and a single column far too tall, to be one wire: a wire that long would be slow and its signal too weak. So the array is cut into mats, each small enough to be fast, with sense amplifiers and wordline drivers in the gaps between them.',
      deeper: [
        `To read, the chip first ACTIVATES one row: all ${n(b.columns * b.width)} bits of it (${b.pageSize}) are copied into sense amplifiers, the "row buffer". Then each READ picks ${8 * b.width} bits from that buffer (8 transfers × ${b.width} bits). Finally PRECHARGE closes the row so another can be opened.`,
        `Row address (${b.rowBits} bits): the upper ${b.rowBits - 9} bits choose one of ${N} subarrays, and the lower 9 bits choose one of 512 wordlines inside it. Try it below.`,
        'Mats of 512 wordlines × 1,024 bitlines are typical; real chips vary, and the internal mapping of row numbers to places is not published. Proportions here are stretched so that every mat fits on screen (Illustrative).',
      ],
      facts: [
        ['Rows', n(b.rows)],
        ['Columns', `${n(b.columns)} (× ${b.width} bits)`],
        ['Row (page) size', b.pageSize],
        ['Subarrays × mats', `${N} × ${M}`],
        ['Bits per read burst', `${8 * b.width}`],
        ['Open rows at a time', '1'],
      ],
      hint: 'Hover over the mats to see which subarray you are pointing at. Use "Activate a row" below to watch a row open.',
    };
  }
  if (level === 'subarray') {
    return {
      title: 'Inside a mat: wordlines, bitlines, cells',
      subtitle: '16 wordlines × 16 bitlines drawn (of 512 × 1,024)',
      badge: 'Illustrative',
      what: 'A corner of one mat. Buried wordlines (amber) run one way, bitlines (cyan) run the other, and above each crossing stands a tall storage capacitor. At the ends of the bitlines sit the sense amplifiers (green).',
      why: 'This grid is how billions of cells are reached with only a few thousand wires: a wordline chooses a row, and the bitlines carry every cell of that row to its own sense amplifier at once.',
      deeper: [
        'Colours show voltage. Bitlines: dark blue 0 V, sky blue 0.55 V, white 1.1 V. Capacitors: orange holds a 1 (positive charge), blue holds a 0 (negative charge), grey is near the half-level.',
        'Open-bitline arrangement: even bitlines go to amplifiers at the far end and odd ones to the near end. Each amplifier compares its bitline with one from the neighbouring mat (the short stubs beyond the amplifiers).',
        `Model values: cell capacitance ≈ 10 fF, bitline ≈ 60 fF, array voltage 1.1 V. The bitline swing is then 0.55 V × 10 / (10 + 60) ≈ 79 mV. These are representative orders of magnitude, not a datasheet value.`,
      ],
      facts: [
        ['Drawn', '16 × 16 cells'],
        ['Real mat', '512 × 1,024 (typical)'],
        ['Precharge level', '0.55 V'],
        ['Wordline high', 'VPP 2.5 V'],
        ['Bitline swing', '≈ ±79 mV'],
      ],
      hint: 'Press Play to watch one row being read. Double-click a capacitor to go down to a single cell.',
    };
  }
  if (level === 'cell') {
    return {
      title: 'One DRAM cell: 1 transistor, 1 capacitor',
      subtitle: 'Buried-gate transistor and cylinder capacitor',
      badge: 'Typical',
      what: 'The smallest working part of the memory. A transistor acts as a gate between the bitline and a capacitor; the capacitor holds the bit as charge.',
      why: 'One transistor and one capacitor is the least that can store a bit and still be read and written through a shared wire. This is why DRAM is so dense and cheap compared with SRAM, which needs six transistors per bit.',
      deeper: [
        'The wordline is the transistor\'s gate. When it is raised, a thin conducting channel (green) forms in the silicon around the bottom of the trench, joining the bitline side to the capacitor side.',
        'The gate is buried in a trench so that the channel is longer (it goes down and around), which reduces leakage while keeping the cell small.',
        'With the cell plate at 0.55 V, a 1 (1.1 V) and a 0 (0 V) are both stored charges, of opposite sign: about 34,000 electrons each, with the model\'s 10 fF.',
        'Proportions are Illustrative: real capacitors are even taller and thinner, with height many tens of times their width.',
        'The one-transistor cell was conceived by Robert Dennard at IBM in 1966 and patented in 1968; the first commercial DRAM chip was the Intel 1103 of 1970.',
      ],
      facts: [
        ['Capacitance (model)', '≈ 10 fF'],
        ['Charge for a 1', '≈ 34,000 electrons'],
        ['Refresh within', '64 ms'],
        ['Wordline high', '2.5 V'],
        ['Drawn capacitor', '300 nm tall'],
      ],
      hint: 'Use the buttons below to write, read and refresh the cell, or let it leak and watch why refresh exists.',
    };
  }
  return null;
}

// Explanations of each part. Each entry is a function of the build.
export const PARTS = {
  chip: (b) => ({
    title: 'DRAM chip',
    subtitle: `${b.density} DDR4 SDRAM, x${b.width}`,
    badge: 'Standard',
    what: `A packaged silicon die that stores ${b.density.replace(' Gbit', '')} × 2³⁰ = ${n(Number(b.density.split(' ')[0]) * 2 ** 30)} bits, each as a tiny charge on a capacitor.`,
    why: `It supplies ${b.width} of the module's 64 data lines. ${b.chips} chips working side by side fill the bus, so every transfer delivers 8 bytes, and a burst of 8 transfers delivers one 64-byte CPU cache line.`,
    deeper: [
      `Inside: ${b.bankGroups} bank groups × ${b.banksPerGroup} banks = ${b.bankGroups * b.banksPerGroup} banks. Each bank is a grid of ${n(b.rows)} rows × ${n(b.columns)} columns, and each column position holds ${b.width} bits.`,
      `Check: ${b.bankGroups * b.banksPerGroup} × ${n(b.rows)} × ${n(b.columns)} × ${b.width} = ${n(b.bankGroups * b.banksPerGroup * b.rows * b.columns * b.width)} bits = ${b.density}.`,
      `"SDRAM" = synchronous dynamic RAM. Synchronous: it acts on clock edges. Dynamic: its stored charge leaks, so it must be refreshed.`,
    ],
    facts: [
      ['Organisation', b.org],
      ['Bank groups × banks', `${b.bankGroups} × ${b.banksPerGroup}`],
      ['Rows per bank', n(b.rows)],
      ['Columns per row', n(b.columns)],
      ['Row (page) size', b.pageSize],
      ['Package', `${b.balls}-ball FBGA`],
      ['Footprint', `≈ ${b.pkg.x} × ${b.pkg.z} mm`],
    ],
    drill: 'package',
  }),

  spd: () => ({
    title: 'SPD EEPROM',
    subtitle: 'Serial Presence Detect',
    badge: 'Standard',
    what: 'A tiny non-volatile memory (512 bytes on DDR4) that holds the module\'s data sheet: its size, speed, timings, voltage and maker.',
    why: 'When the laptop powers on, the firmware (BIOS/UEFI) reads this chip over a slow two-wire bus (SMBus, a form of I²C) before it touches the DRAM. Without it the memory controller would not know how fast to drive the module.',
    deeper: [
      'On Fedora you can read a summary of it with: sudo dmidecode -t memory',
      'Unlike DRAM, an EEPROM keeps its contents with the power off, because it stores charge on an insulated "floating gate" that cannot leak away quickly.',
      'XMP profiles for overclocking are extra entries stored in this same chip.',
    ],
    facts: [['Capacity', '512 bytes'], ['Bus', 'SMBus / I²C'], ['Supply', 'VDDSPD 2.5 V'], ['Size', '≈ 2 × 3 mm']],
  }),

  contacts: () => ({
    title: 'Gold edge contacts',
    subtitle: '260 contacts, 130 on each face',
    badge: 'Standard',
    what: 'Copper pads plated with nickel and then hard gold, along the bottom edge of the board. They press against springs in the laptop\'s socket.',
    why: 'Gold does not oxidise, so the contact stays clean and low in resistance after many insertions. Nickel underneath stops copper from creeping into the gold.',
    deeper: [
      'The 260 contacts carry: 64 data lines (DQ), their strobes (DQS, which tell the receiver exactly when to sample), command and address lines, clocks, power (1.2 V and 2.5 V) and many ground contacts.',
      'Many contacts are ground. Every fast signal needs a nearby return path, or it radiates and picks up noise.',
      'The key notch is off-centre so the module cannot be inserted backwards, and so that a DDR3 or DDR5 module will not fit a DDR4 socket. (Its exact position here is approximate.)',
    ],
    facts: [['Count', '260'], ['Pitch', '0.5 mm'], ['Plating', 'Ni + hard Au'], ['Key notch', 'Off-centre (position approximate)']],
  }),

  caps: () => ({
    title: 'Decoupling capacitors',
    subtitle: 'Small ceramic capacitors (MLCC)',
    badge: 'Typical',
    what: 'Tiny ceramic capacitors placed beside each DRAM chip, connected between a supply rail and ground.',
    why: 'When thousands of transistors switch at once, a chip demands a sudden gulp of current. The supply is far away and its wiring has inductance, which resists sudden change. A capacitor close by acts as a local reservoir, so the voltage at the chip does not dip.',
    deeper: [
      'Think of a water tower in each street, instead of one reservoir for the whole town.',
      'Typical sizes are 0402 (1.0 × 0.5 mm) or smaller. Values of about 100 nF to a few µF are common.',
      'In satellites the same idea matters even more: a voltage dip can corrupt data, and nobody can press the reset button.',
    ],
    facts: [['Type', 'MLCC (ceramic)'], ['Size', '≈ 1.0 × 0.5 mm'], ['Placement', 'Next to supply balls']],
  }),

  term: () => ({
    title: 'Termination resistors',
    subtitle: 'End of the fly-by command bus',
    badge: 'Typical',
    what: 'Resistors that connect the far end of each command, address and clock line to a mid-level voltage (VTT = 0.6 V).',
    why: 'The command bus runs past every chip in turn ("fly-by"). At the end of the line a fast signal would reflect back like an echo and blur the next bit. A resistor matched to the line absorbs the signal instead.',
    deeper: [
      'Because the command reaches each chip at a slightly different moment, the memory controller measures and adjusts its timing for every chip during start-up. This is called write leveling.',
      'Data lines need no resistor on the board: each DRAM chip has adjustable on-die termination (ODT) inside.',
    ],
    facts: [['Terminates to', 'VTT = 0.6 V'], ['Topology', 'Fly-by'], ['Typical value', 'tens of ohms']],
  }),

  layer: (b, extra) => ({
    title: extra.title,
    subtitle: extra.subtitle,
    badge: 'Typical',
    what: extra.what,
    why: extra.why,
    deeper: [
      ...(extra.deeper || []),
      'In a real board each copper layer is only about 0.02 to 0.035 mm thick, separated by glass-fibre and epoxy (FR-4). Here each layer and its insulation are drawn together.',
    ],
    facts: extra.facts,
  }),

  // ---- die level ----
  dieBody: (b) => ({
    title: 'Silicon die', subtitle: `${b.density} DRAM`, badge: 'Illustrative',
    what: 'A slab of single-crystal silicon, about 0.1 mm thick, on whose top surface the circuits were built layer by layer.',
    why: 'Silicon is a semiconductor: by adding tiny amounts of other elements, regions of it can be made to conduct or block on command. That is what makes a transistor possible.',
    deeper: ['The transistors and capacitors are in the top few micrometres. The rest of the thickness is only there for strength.'],
    facts: [['Size (drawn)', `≈ ${b.die.x} × ${b.die.z} mm`], ['Thickness', '≈ 0.1 mm']],
  }),
  bank: (b, k) => ({
    title: `Bank ${k.b}, bank group ${k.g}`, subtitle: `${Number(b.density.split(' ')[0]) / (b.bankGroups * b.banksPerGroup)} Gbit`, badge: 'Standard',
    what: `An independent block of memory cells: ${n(b.rows)} rows × ${n(b.columns)} columns × ${b.width} bits, with its own row decoder, column decoder and sense amplifiers (the coloured strips).`,
    why: 'Because each bank has its own row circuitry, several banks can be at different stages of their work at once: one opening a row, another sending data, a third closing.',
    deeper: [
      'To use a bank the controller sends ACTIVATE (with bank group, bank and row address), then READ or WRITE (with a column address), and finally PRECHARGE.',
      `Opening a row takes time (tRCD, about 13.75 ns at DDR4-3200 with timing 22-22-22), and so does closing it (tRP, similar). Reading again from a row that is already open is much quicker; this is why programs that access memory in order run faster.`,
    ],
    facts: [['Rows', n(b.rows)], ['Columns', n(b.columns)], ['Row size', b.pageSize]],
    drill: 'bank',
  }),
  pads: () => ({
    title: 'Bond pads', subtitle: 'Connection points of the die', badge: 'Typical',
    what: 'Small squares of exposed metal in a spine down the middle of the die. The bonding wires are welded to them.',
    why: 'They are the only way in and out of the die: every data bit, command, clock and supply current passes through one of these pads.',
    deeper: [
      'Each pad has protection circuits beside it, which steer static electricity safely away before it can destroy the thin transistor gates.',
      'Drawn: 48 pads. A real die has more, because supply and ground use many pads in parallel.',
    ],
    facts: [['Typical size', '≈ 0.06–0.1 mm']],
  }),
  cmd: () => ({
    title: 'Command & address decoder', subtitle: 'Understands what the controller asks', badge: 'Standard',
    what: 'Logic that samples the command pins at each rising clock edge and works out which command was sent: ACTIVATE, READ, WRITE, PRECHARGE, REFRESH, and so on.',
    why: 'DDR4 uses few pins, and many do two jobs (for example RAS_n is also address bit A16). The decoder turns the pin pattern into internal signals and sends the address to the right bank.',
    deeper: [
      'The pins: CS_n (is this chip addressed?), ACT_n (is this an ACTIVATE?), RAS_n/A16, CAS_n/A15, WE_n/A14, bank group BG, bank BA, and address A0 to A13.',
      'This is the first place where "an instruction" becomes electrical action inside the memory, much as an instruction decoder does in a CPU.',
    ],
    facts: [['Sampled on', 'rising edge of CK'], ['Commands', 'ACT, RD, WR, PRE, REF, MRS …']],
  }),
  dll: () => ({
    title: 'DLL: delay-locked loop', subtitle: 'Keeps outgoing data in step with the clock', badge: 'Standard',
    what: 'A circuit that measures the delay of the chip\'s own output path and adds just enough extra delay that data leaves exactly in line with the external clock.',
    why: 'At 3200 MT/s each bit lasts only about 0.31 ns. Without the DLL, the chip\'s internal delays (which drift with temperature and voltage) would push data outside the window in which the controller samples it.',
    deeper: ['After power-up or reset the DLL needs time to "lock" (hundreds of clock cycles) before reads are allowed.'],
    facts: [['Bit time at 3200 MT/s', '≈ 0.31 ns']],
  }),
  mr: () => ({
    title: 'Mode registers & control', subtitle: 'The chip\'s settings', badge: 'Standard',
    what: 'A small set of registers (MR0 to MR6 in DDR4) that the controller writes at start-up to configure the chip.',
    why: 'The same chip must work with many controllers and speeds, so its behaviour is set at run time: CAS latency, burst length, write recovery, on-die termination strength, and more.',
    deeper: ['The values come from the SPD chip on the module: firmware reads the SPD, then programs these registers.'],
    facts: [['Registers', 'MR0 – MR6']],
  }),
  refresh: () => ({
    title: 'Refresh counter', subtitle: 'Keeps every cell from forgetting', badge: 'Standard',
    what: 'A counter that remembers which rows to refresh next. On each REFRESH command the chip reads and rewrites the next group of rows in every bank.',
    why: 'Each cell\'s charge leaks away. Every row must be refreshed at least once every 64 ms (at normal temperatures), or its data is lost.',
    deeper: [
      'The controller sends 8,192 REFRESH commands per 64 ms, one about every 7.8 µs (tREFI). Above 85 °C leakage is faster, so the rate doubles.',
      'While a refresh runs, the chip cannot serve reads, so refresh costs a few percent of memory performance.',
      'In space, heat and radiation both increase leakage and upsets, so refresh and error correction become even more important.',
    ],
    facts: [['Retention window', '64 ms'], ['REFRESH interval', '≈ 7.8 µs'], ['Commands per window', '8,192']],
  }),
  serdes: (b) => ({
    title: 'Data serialiser (8n prefetch)', subtitle: 'Turns wide, slow data into narrow, fast data', badge: 'Standard',
    what: `On a read, the array hands over ${8 * b.width} bits at once (8 for every data pin). This block sends them out ${b.width} at a time, 8 transfers in a row, on both edges of the clock.`,
    why: 'The memory array cannot run at 3.2 GHz; it is slow because its wires are long. Fetching 8 times the pin width in one go lets the array run at one-eighth of the pin data rate while the pins still run at full speed.',
    deeper: ['This is the "8n prefetch" of DDR4, and the reason its natural burst length is 8. Writes go the other way, through a deserialiser.'],
    facts: [['Prefetch', '8n'], ['Bits per access', `${8 * b.width}`]],
  }),
  vgen: () => ({
    title: 'Voltage generators', subtitle: 'Make the voltages the array needs', badge: 'Typical',
    what: 'Regulators and charge pumps that make internal voltages from the external supplies.',
    why: 'The array needs several voltages besides 1.2 V: half the array voltage to pre-charge bitlines and to bias the capacitor plates, and a slightly negative voltage to hold unused wordlines firmly off, so cells leak less.',
    deeper: ['DDR4 introduced an external VPP pin (2.5 V) for driving wordlines high; in DDR3 this voltage had to be pumped up inside the chip.'],
    facts: [['External VPP', '2.5 V'], ['Bitline precharge', '≈ half the array voltage']],
  }),
  bus: (b) => ({
    title: 'Global data bus', subtitle: 'Joins the banks to the I/O', badge: 'Illustrative',
    what: 'Long wires that carry data between the bank groups and the serialiser in the centre.',
    why: `Each READ moves ${8 * b.width} bits from a bank to the pins, so the internal bus is ${8 * b.width} bits wide, eight times the pin width.`,
    deeper: ['Bank groups each have their own local I/O before this shared bus; that is why back-to-back reads to different groups can be closer together.'],
    facts: [['Width', `${8 * b.width} bits`]],
  }),

  // ---- bank level ----
  mats: (b) => ({
    title: 'Memory mats', subtitle: '512 wordlines × 1,024 bitlines each (typical)', badge: 'Illustrative',
    what: 'Rectangular arrays of memory cells. Wordlines run across a mat, bitlines run down it, and a cell sits where they cross.',
    why: 'Keeping each mat small keeps its wires short: a short bitline has little capacitance, so the tiny charge of one cell can still make a voltage change the sense amplifier can detect.',
    deeper: [
      'Double-click a mat to go down to the subarray and its cells: arriving in build step 3.',
      'The cell layout used by modern DRAM is called 6F² (each cell occupies 6 squares of the smallest printable size, F).',
    ],
    facts: [['Wordlines per mat', '512 (typ.)'], ['Bitlines per mat', '1,024 (typ.)'], ['Cells per mat', '524,288']],
    drill: 'subarray',
  }),
  sa: () => ({
    title: 'Sense-amplifier stripes', subtitle: 'The row buffer lives here', badge: 'Typical',
    what: 'Rows of sense amplifiers between the subarrays. Each one watches a bitline and its partner, compares them, and amplifies the difference to a full 0 or 1.',
    why: 'When a wordline opens, a cell shares its tiny charge with a long bitline. The bitline moves by only about a hundred millivolts. The sense amplifier detects this, then drives the bitline fully high or low, which also writes the value back into the cell.',
    deeper: [
      'All the sense amplifiers of an open row together hold the row\'s data: this is the "row buffer" or "page".',
      'Each stripe is shared by the subarray above and the one below (an "open bitline" arrangement), so opening a row lights the stripes on both sides.',
      'Reading a DRAM cell destroys its charge; the sense amplifier\'s restore is what puts it back.',
    ],
    facts: [['Signal before sensing', '≈ 100 mV (order of)'], ['Circuit', 'Cross-coupled latch']],
  }),
  swd: () => ({
    title: 'Sub-wordline drivers', subtitle: 'Local drivers for each segment of a wordline', badge: 'Typical',
    what: 'Narrow columns of drivers between the mats. Each one raises a short local wordline across one mat.',
    why: 'One wordline spanning the whole bank would be too long and too slow to raise. So a fast metal "main wordline" runs above, and these drivers switch on only the local segment needed, up to VPP (2.5 V).',
    deeper: ['This scheme is called a hierarchical wordline.'],
    facts: [['Drives to', 'VPP 2.5 V']],
  }),
  rowdec: (b) => ({
    title: 'Row decoder', subtitle: `${b.rowBits}-bit row address → one wordline`, badge: 'Standard',
    what: `Logic that takes the ${b.rowBits}-bit row address and raises exactly one of ${n(b.rows)} wordlines.`,
    why: 'Every cell in a column shares one bitline, so only one row may be connected at a time. The decoder guarantees that.',
    deeper: ['Decoding is done in stages: first a few address bits at a time ("predecoding"), then combined. Here the upper bits choose the subarray and the lower 9 bits choose the wordline within it.'],
    facts: [['Address bits', `${b.rowBits}`], ['Wordlines', n(b.rows)]],
  }),
  coldec: (b) => ({
    title: 'Column decoder', subtitle: 'Chooses which bits of the open row to read', badge: 'Standard',
    what: `Logic that takes the column address and connects ${8 * b.width} of the row buffer's ${n(b.columns * b.width)} sense amplifiers to the I/O lines.`,
    why: `A READ wants one burst (${8 * b.width} bits), not the whole ${b.pageSize} row. Column address bits A9 to A3 pick one of 128 groups; A2 to A0 only set the order of the 8 transfers.`,
    deeper: ['It drives "column select lines" that run across the mats, over the array.'],
    facts: [['Column address', 'A9 – A0'], ['Groups per row', '128']],
  }),
  lio: (b) => ({
    title: 'I/O lines', subtitle: 'From the sense amplifiers to the bank group', badge: 'Typical',
    what: 'Wires that carry the selected bits out of the bank towards the bank group\'s shared I/O and the global data bus.',
    why: `They carry ${8 * b.width} bits per access, in parallel, at the slow internal rate; the serialiser later speeds them up.`,
    deeper: [],
    facts: [['Bits per access', `${8 * b.width}`]],
  }),

  // ---- subarray level ----
  si: () => ({
    title: 'Silicon', subtitle: 'p-type crystal', badge: 'Typical',
    what: 'The crystal in which the transistors are formed. The wordlines are buried inside it.', why: 'Drawn see-through so the buried wordlines can be seen.',
    deeper: [], facts: [],
  }),
  wl: () => ({
    title: 'Wordlines', subtitle: 'One per row, buried in the silicon', badge: 'Typical',
    what: 'Metal lines buried in trenches in the silicon. Each one is the gate of every access transistor along its row.',
    why: 'Raising one wordline connects one whole row of cells to their bitlines at once. Burying it saves space and lets the bitlines and capacitors sit above.',
    deeper: ['Unselected wordlines are held slightly below 0 V so that their transistors stay firmly off and leak less.'],
    facts: [['High level', 'VPP 2.5 V'], ['Drawn', '16 of 512']],
  }),
  bl: () => ({
    title: 'Bitlines', subtitle: 'One per column of cells', badge: 'Typical',
    what: 'Metal lines that run across all the wordlines. Every cell in a column connects to the same bitline through its own transistor.',
    why: 'The bitline carries a cell\'s charge to the sense amplifier when reading, and the amplifier\'s voltage back into the cell when writing or restoring.',
    deeper: ['A bitline is much larger electrically than one cell (about 6 times here), which is why reading produces only a small voltage change.'],
    facts: [['Precharge level', '0.55 V'], ['Drawn', '16 of 1,024']],
  }),
  ref: () => ({
    title: 'Reference bitlines', subtitle: 'From the neighbouring mat', badge: 'Typical',
    what: 'In the open-bitline arrangement each sense amplifier has two inputs: a bitline from this mat and one from the mat on the other side of the amplifier.',
    why: 'During a read, the other mat\'s wordline stays low, so its bitline remains at exactly 0.55 V: a perfect reference to compare against.',
    deeper: ['The older "folded" arrangement ran both bitlines side by side in the same mat. It resists noise better but needs 8F² per cell instead of 6F².'],
    facts: [],
  }),
  saCircuit: () => ({
    title: 'Sense amplifier', subtitle: 'Two cross-coupled inverters', badge: 'Typical',
    what: 'A latch made of two inverters, each driving the other\'s input, connected between a bitline and its reference.',
    why: 'Released from balance, such a latch tips towards whichever side is slightly higher and then drives that side fully high and the other fully low. A 79 mV hint becomes a solid 1.1 V or 0 V.',
    deeper: [
      'Before sensing, both inputs are equalised at 0.55 V, so the latch is perfectly balanced and the cell\'s tiny push decides the outcome.',
      'All the sense amplifiers of an open row together are the "row buffer".',
    ],
    facts: [['Transistors', 'about 4 for the latch, plus equalising and I/O switches']],
  }),
  capArray: () => ({
    title: 'Storage capacitors', subtitle: 'One per cell', badge: 'Typical',
    what: 'Tall, thin capacitors standing above the transistors. Each holds one bit as charge.',
    why: 'A capacitor needs a large electrode area to hold enough charge, but the cell has a tiny footprint, so the only direction left is up.',
    deeper: ['Double-click one to see a single cell in detail.'],
    facts: [['Drawn height', '150 nm (real: far taller)']],
    drill: 'cell',
  }),
  snc: () => ({
    title: 'Storage-node contact', subtitle: 'Joins the transistor to the capacitor', badge: 'Typical',
    what: 'A conducting plug from the transistor\'s storage-side terminal up to the bottom electrode of the capacitor.',
    why: 'The capacitor is built far above the transistor, beyond the bitline layer, so a vertical connection is needed.',
    deeper: [], facts: [],
  }),
  lioPair: () => ({
    title: 'Local I/O lines', subtitle: 'Along each sense-amplifier row', badge: 'Typical',
    what: 'Pairs of wires running beside the sense amplifiers. During a READ the selected amplifiers are connected to them.',
    why: 'They carry the chosen bits out of the mat, towards the bank\'s I/O and the global data bus.',
    deeper: [], facts: [],
  }),
  csl: () => ({
    title: 'Column select lines', subtitle: 'From the column decoder', badge: 'Typical',
    what: 'Lines on an upper metal layer, running parallel to the bitlines, high above the array.',
    why: 'Raising one switches a small group of sense amplifiers onto the local I/O lines. This is how the column address picks bits out of the open row.',
    deeper: ['Drawn: one per 4 bitlines (Illustrative).'], facts: [],
  }),

  // ---- cell level ----
  psub: () => ({
    title: 'Silicon substrate', subtitle: 'p-type', badge: 'Typical',
    what: 'Crystalline silicon doped with a little boron, so that it has few free electrons.', why: 'With no voltage on the gate it does not conduct, so the transistor is off.',
    deeper: ['Leakage from the storage side into this substrate is one of the main ways a stored 1 slowly fades.'], facts: [],
  }),
  sti: () => ({
    title: 'Shallow-trench isolation', subtitle: 'Silicon dioxide', badge: 'Typical',
    what: 'Trenches filled with oxide (glass) that separate neighbouring cells.', why: 'Without them, charge could leak sideways from one cell to the next.', deeper: [], facts: [],
  }),
  nplus: () => ({
    title: 'n+ regions', subtitle: 'Source and drain of the transistor', badge: 'Typical',
    what: 'Two small regions doped with phosphorus or arsenic so that they are full of free electrons. One connects to the bitline, the other to the capacitor.',
    why: 'They are the two ends of the switch. The channel under the gate joins them when the wordline is high.',
    deeper: ['A transistor is symmetric: which end is "source" depends on which way current flows at the moment.'], facts: [],
  }),
  gox: () => ({
    title: 'Gate oxide', subtitle: 'A few nanometres of insulator', badge: 'Typical',
    what: 'A very thin insulating layer lining the trench, between the gate metal and the silicon.',
    why: 'It lets the gate\'s voltage attract electrons into the channel by its electric field, without any current flowing through the gate.',
    deeper: ['Raise the wordline (write or read) and watch the green channel appear around the bottom of the trench.'], facts: [['Thickness', 'a few nm']],
  }),
  wlgate: () => ({
    title: 'Wordline (buried gate)', subtitle: 'The transistor\'s gate, shared along the row', badge: 'Typical',
    what: 'A metal line (for example titanium nitride or tungsten) recessed into a trench, with an insulating cap above it.',
    why: 'Raised to VPP (2.5 V), it attracts electrons into a channel in the silicon around the trench, switching the transistor on. Lowered, it switches it off and seals the capacitor.',
    deeper: [
      'It is driven to 2.5 V, well above the 1.1 V stored, so that a full 1 can pass through the transistor without losing a threshold voltage.',
      'Burying the gate makes the channel go down and around the trench: a longer channel leaks less, which is vital for retention.',
    ],
    facts: [['High level', '2.5 V'], ['Low level', 'slightly below 0 V']],
  }),
  blCell: () => ({
    title: 'Bitline and contact', subtitle: 'Shared by a column of cells', badge: 'Typical',
    what: 'A conducting plug from one n+ region up to the bitline, which runs past hundreds of other cells.',
    why: 'Through it the cell is read, written and refreshed.', deeper: [], facts: [],
  }),
  be: () => ({
    title: 'Storage node', subtitle: 'Bottom electrode of the capacitor', badge: 'Typical',
    what: 'A thin metal cylinder (typically titanium nitride). Its voltage is the stored bit. The particles show its charge: orange for a 1, blue for a 0.',
    why: 'Using both the inside and the outside of a tall cylinder gives a large electrode area in a tiny footprint, and capacitance grows with area.',
    deeper: ['Capacitance C = ε·A / d: permittivity of the dielectric × electrode area ÷ dielectric thickness. Every term is pushed to its limit.'], facts: [],
  }),
  diel: () => ({
    title: 'Capacitor dielectric', subtitle: 'High-k insulator, a few nm thick', badge: 'Typical',
    what: 'A very thin insulating film (for example zirconium oxide) between the two electrodes.',
    why: 'Materials with a high dielectric constant (high-k) store more charge for the same voltage and thickness, so the capacitor can be smaller.',
    deeper: ['It must be thin for capacitance but not so thin that electrons tunnel through it, which would drain the cell.'], facts: [['Thickness', 'a few nm']],
  }),
  plate: () => ({
    title: 'Cell plate', subtitle: 'Top electrode, shared by many cells', badge: 'Typical',
    what: 'The outer electrode of the capacitor, held at half the array voltage (0.55 V) and shared by a whole region of cells.',
    why: 'Holding the plate at the half-level means a 1 and a 0 each put only 0.55 V across the thin dielectric, which reduces stress and leakage.',
    deeper: [], facts: [['Voltage', '0.55 V']],
  }),

  // ---- package level ----
  mould: () => ({
    title: 'Mould compound',
    subtitle: 'Epoxy resin with silica filler',
    badge: 'Typical',
    what: 'The black plastic body of the chip. It is injected as a hot liquid around the die and the wires, then hardens.',
    why: 'It shields the die from moisture, dust, light and handling, and its silica filler makes it expand with heat at nearly the same rate as silicon, so the die is not cracked by temperature changes.',
    deeper: [
      'The markings printed or laser-etched on top give the part number and production batch.',
      'It is black partly because light would disturb DRAM: photons can free electrons in silicon and alter stored charge.',
    ],
    facts: [['Material', 'Epoxy + silica'], ['Thickness', '≈ 0.7 mm']],
  }),

  die: (b) => ({
    title: 'Silicon die',
    subtitle: `${b.density} DRAM die, face-down`,
    badge: 'Illustrative',
    what: 'The actual chip: a thin slab of crystalline silicon on whose surface billions of transistors and capacitors were made by repeated steps of printing with light, etching and depositing.',
    why: `This is where the ${b.density} are stored. It lies upside-down, so its working surface (with the connection pads down the centre) faces the substrate.`,
    deeper: [
      'Flip the package and turn on X-ray to see the face of the die: the bank blocks either side of the central strip of pads and control circuits.',
      `Floorplan drawn here: ${b.bankGroups} bank groups × ${b.banksPerGroup} banks. Real layouts differ between manufacturers.`,
      'The die is ground thin, to about 0.1 mm (roughly the thickness of a sheet of paper), so the package stays thin.',
      'Double-click the die to go inside it.',
    ],
    facts: [['Size (drawn)', `≈ ${b.die.x} × ${b.die.z} mm`], ['Thickness', '≈ 0.1 mm'], ['Banks', `${b.bankGroups * b.banksPerGroup}`], ['Pads', 'Centre row']],
    drill: 'die',
  }),

  daf: () => ({
    title: 'Die-attach film',
    subtitle: 'Adhesive layer',
    badge: 'Typical',
    what: 'A thin adhesive tape that glues the die to the substrate, leaving the central slot open for the wires.',
    why: 'It holds the die in place while the wires are bonded and the plastic is moulded, and cushions mechanical stress between the silicon and the substrate.',
    deeper: ['Thickness is of the order of 0.01 to 0.03 mm.'],
    facts: [['Thickness', '≈ 0.02 mm']],
  }),

  wires: () => ({
    title: 'Bonding wires',
    subtitle: 'Gold or copper, ≈ 0.02 mm diameter',
    badge: 'Typical',
    what: 'Hair-thin wires, each welded at one end to a pad on the die and at the other to a gold "bond finger" on the underside of the substrate.',
    why: 'They are the electrical bridge from the silicon to the outside world. Every data bit, command and supply current passes through one of them.',
    deeper: [
      'They pass through the slot in the middle of the substrate, because the die\'s pads sit in its centre.',
      'They are welded by ultrasound and pressure, several per second, by an automatic machine.',
      'Wire count is drawn reduced here (Illustrative); real packages have one wire per pad, often more than a hundred.',
    ],
    facts: [['Diameter', '≈ 0.02 mm'], ['Material', 'Au or Cu']],
  }),

  substrate: (b) => ({
    title: 'Package substrate',
    subtitle: 'Small multilayer circuit board',
    badge: 'Typical',
    what: 'A thin circuit board (often BT resin) with copper traces on both faces. On its underside, traces run from the bond fingers beside the slot out to the ball pads.',
    why: 'It "fans out" connections: from pads 0.1 mm apart on the die to balls 0.8 mm apart, a spacing the module board can be manufactured to.',
    deeper: ['The slot down the middle lets the bonding wires reach the face-down die.', 'Flip the package to see the traces and the bond fingers.'],
    facts: [['Thickness', '≈ 0.2 mm'], ['Ball pads', `${b.balls}`]],
  }),

  window: () => ({
    title: 'Window mould',
    subtitle: 'Seal over the bonding slot',
    badge: 'Typical',
    what: 'A ridge of plastic on the underside of the package that fills the slot and covers the bonding wires.',
    why: 'Without it the wires would be exposed beneath the chip. It is the reason the middle columns of the ball grid are empty.',
    deeper: [],
    facts: [['Height', '≈ 0.2 mm']],
  }),

  balls: (b) => ({
    title: 'Solder balls',
    subtitle: `${b.balls} balls, 0.8 mm pitch`,
    badge: 'Standard',
    what: 'Spheres of tin-silver-copper alloy on a grid under the package. In the factory the module is heated and the balls melt, soldering the chip to the board.',
    why: 'An area grid gives many connections in a small footprint, with very short paths, which keeps signals clean at high speed.',
    deeper: [
      `x${b.width} devices have ${b.width} data balls (DQ), data strobes (DQS), data mask, address and command balls, and many power and ground balls.`,
      'Ball names use a letter for the row and a number for the column, like squares on a chessboard.',
    ],
    facts: [['Count', `${b.balls}`], ['Pitch', '0.8 mm'], ['Alloy', 'Sn-Ag-Cu (lead-free)']],
  }),
};

// The six copper layers of the module board (Typical 6-layer stack).
export const LAYERS = [
  {
    id: 'L1', kind: 'outer', title: 'Layer 1: top signal layer', subtitle: 'Covered by green solder mask',
    what: 'The top copper layer, with pads for the chips and short traces. The green coating is solder mask: a lacquer that keeps solder only where it belongs.',
    why: 'Data lines run from the contacts to each chip here and on the inner layers. Each chip has its own data lines (point-to-point), while command lines are shared (fly-by).',
    deeper: ['The faint lighter lines under the green are copper traces. Look for the shared command bus running along the top edge past every chip.'],
    facts: [['Copper', '≈ 0.035 mm'], ['Finish', 'Solder mask + silkscreen']],
  },
  {
    id: 'L2', kind: 'ground', title: 'Layer 2: ground plane', subtitle: 'Almost solid copper at 0 V',
    what: 'A nearly unbroken sheet of copper connected to ground. The small holes are clearances where vias pass through without touching it.',
    why: 'Every signal current must return to its source. A solid plane directly beneath a trace gives that return current a short, quiet path, which keeps the signal clean and stops it from disturbing its neighbours.',
    deeper: ['A trace above a plane forms a "transmission line" with a controlled impedance (often about 40 to 50 Ω), which is what high-speed signals need.'],
    facts: [['Voltage', '0 V'], ['Purpose', 'Return path, shielding']],
  },
  {
    id: 'L3', kind: 'signal', title: 'Layer 3: inner signal layer', subtitle: 'Traces between planes',
    what: 'Copper traces buried inside the board, sandwiched between the ground and power planes.',
    why: 'There is not enough room on the surface for every connection, and traces between planes are shielded from interference.',
    deeper: ['Traces in a group are made the same length (you may see wiggles), so that all bits of a byte arrive at the same instant.'],
    facts: [['Typical width', '≈ 0.1 mm']],
  },
  {
    id: 'L4', kind: 'signal', title: 'Layer 4: inner signal layer', subtitle: 'Traces between planes',
    what: 'A second buried routing layer.',
    why: 'Usually routed at right angles to its neighbour, which reduces coupling between the two layers.',
    deeper: [],
    facts: [['Typical width', '≈ 0.1 mm']],
  },
  {
    id: 'L5', kind: 'power', title: 'Layer 5: power plane', subtitle: 'Split into supply regions',
    what: 'A copper layer divided into islands, each at a different supply voltage.',
    why: 'Wide copper delivers current with very little voltage drop. Together with the ground plane it also forms a large, low-inductance capacitor.',
    deeper: ['VDD 1.2 V powers the DRAM core and I/O. VPP 2.5 V drives the wordlines, which must be raised above VDD to fully switch on each cell\'s transistor. VTT 0.6 V feeds the termination resistors. VDDSPD powers the SPD chip.'],
    facts: [['VDD', '1.2 V'], ['VPP', '2.5 V'], ['VTT', '0.6 V']],
  },
  {
    id: 'L6', kind: 'outer', title: 'Layer 6: bottom signal layer', subtitle: 'Covered by green solder mask',
    what: 'The bottom copper layer, with the second row of 130 gold contacts.',
    why: 'Modules with more chips (Build B) also mount DRAM on this side.',
    deeper: [],
    facts: [['Copper', '≈ 0.035 mm']],
  },
];
