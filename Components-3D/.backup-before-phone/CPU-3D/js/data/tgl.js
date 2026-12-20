// All numbers and explanations for CPU-3D live here, in one place.
// Units: millimetres unless stated. Badges:
//   Standard     = published by Intel (ARK specification page, datasheets, official disclosures)
//   Typical      = measured by reputable third parties, or true of the design family
//   Illustrative = simplified, or not public, so drawn to be understood rather than exact
//
// Sources: see SOURCES.md.

// ---------- The processor (Intel ARK, i5-1135G7) : Standard ----------
export const CPU = {
  name: 'Intel Core i5-1135G7',
  codename: 'Tiger Lake UP3',
  cores: 4,
  threads: 8,
  turboGHz: 4.2,
  baseGHz28W: 2.4,
  l3MB: 8,
  l2MBPerCore: 1.25,
  l1dKB: 48,
  l1iKB: 32,
  eus: 80,
  gpuGHz: 1.3,
  memory: 'DDR4-3200 or LPDDR4x-4267, 2 channels',
  tdp: '12 to 28 W (configurable)',
  socket: 'FCBGA1449',
  balls: 1449,
  process: 'Intel 10 nm SuperFin',
};

// ---------- The package (mm) ----------
export const PKG = {
  x: 45.5, z: 25.0,        // footprint (Standard: Intel ARK "45.5 x 25")
  subTop: 0.12,            // build-up layers above the core (Illustrative thicknesses)
  subCore: 0.32,
  subBottom: 0.12,
  ballPitch: 0.65,         // Illustrative: chosen so 1449 balls fit as a perimeter array
  ballR: 0.19,
  bumpH: 0.07,             // flip-chip bump height (Typical order of magnitude)
};

// The two dies. Positions are Illustrative; the CPU die size is Typical (third-party measurement).
export const DIES = {
  cpu: { x: 13.6, z: 10.7, t: 0.33, cx: -8.0, cz: 0.6 },
  pch: { x: 7.0, z: 5.6, t: 0.33, cx: 12.5, cz: 0.6 },
};

// The full die versus what is switched on in an i5-1135G7.
export const FUSING = {
  full: { key: 'full', name: 'Full die', l3MB: 12, eus: 96, subslices: 6 },
  i5: { key: 'i5', name: 'Your i5, as fused', l3MB: 8, eus: 80, subslices: 5 },
};


// ---------- Die floorplan (mm on the 13.6 x 10.7 mm die; x to the right, z downwards) ----------
// Arrangement after Intel's Hot Chips 2020 die photograph as annotated by Locuza (unofficial):
// system agent and I/O on the left, four cores with their L3 slices left of centre,
// the ring through the middle, Thunderbolt at upper right, Xe graphics at lower right.
// Block boundaries are Illustrative.
export const DIE_W = 13.6, DIE_H = 10.7;
export const FLOOR = [
  { id: 'phy', info: 'phy', name: 'DDR PHY', x0: 0.15, z0: 0.3, x1: 0.55, z1: 10.4, color: '#9fb3c4', lift: 1.0 },
  { id: 'imc', info: 'imc', name: 'Memory controller', x0: 0.65, z0: 0.3, x1: 2.7, z1: 3.6, color: '#2f7c7a', lift: 1.4 },
  { id: 'sa', info: 'sa', name: 'System agent', x0: 0.65, z0: 3.7, x1: 2.7, z1: 7.0, color: '#3c5f7f', lift: 1.2 },
  { id: 'media', info: 'media', name: 'Media engine', x0: 0.65, z0: 7.1, x1: 2.7, z1: 10.4, color: '#4f6d8f', lift: 1.4 },
  { id: 'core0', info: 'core', extra: 0, name: 'Core 0', x0: 2.85, z0: 0.3, x1: 5.15, z1: 3.95, color: '#c98a2e', lift: 2.8, drill: 'core' },
  { id: 'core1', info: 'core', extra: 1, name: 'Core 1', x0: 5.3, z0: 0.3, x1: 7.6, z1: 3.95, color: '#c98a2e', lift: 2.8, drill: 'core' },
  { id: 'core2', info: 'core', extra: 2, name: 'Core 2', x0: 2.85, z0: 6.75, x1: 5.15, z1: 10.4, color: '#c98a2e', lift: 2.8, drill: 'core' },
  { id: 'core3', info: 'core', extra: 3, name: 'Core 3', x0: 5.3, z0: 6.75, x1: 7.6, z1: 10.4, color: '#c98a2e', lift: 2.8, drill: 'core' },
  { id: 'l3_0', info: 'l3', extra: 0, name: 'L3 slice 0', x0: 2.85, z0: 4.0, x1: 5.15, z1: 5.0, color: '#2b9bc4', lift: 1.9 },
  { id: 'l3_1', info: 'l3', extra: 1, name: 'L3 slice 1', x0: 5.3, z0: 4.0, x1: 7.6, z1: 5.0, color: '#2b9bc4', lift: 1.9 },
  { id: 'l3_2', info: 'l3', extra: 2, name: 'L3 slice 2', x0: 2.85, z0: 5.7, x1: 5.15, z1: 6.7, color: '#2b9bc4', lift: 1.9 },
  { id: 'l3_3', info: 'l3', extra: 3, name: 'L3 slice 3', x0: 5.3, z0: 5.7, x1: 7.6, z1: 6.7, color: '#2b9bc4', lift: 1.9 },
  { id: 'pcie', info: 'pcie', name: 'PCIe 4.0', x0: 7.8, z0: 0.3, x1: 9.3, z1: 2.4, color: '#2b6a8a', lift: 1.5 },
  { id: 'tcss', info: 'tcss', name: 'Thunderbolt 4 / USB4', x0: 9.4, z0: 0.3, x1: 13.4, z1: 2.4, color: '#2f6f9a', lift: 1.5 },
  { id: 'gpu', info: 'gpu', name: 'Xe graphics', x0: 7.8, z0: 2.55, x1: 13.4, z1: 9.15, color: '#6d4fb3', lift: 2.3 },
  { id: 'display', info: 'display', name: 'Display engine', x0: 7.8, z0: 9.3, x1: 10.6, z1: 10.4, color: '#45608a', lift: 1.4 },
  { id: 'ipu', info: 'ipu', name: 'Image processing unit', x0: 10.7, z0: 9.3, x1: 12.3, z1: 10.4, color: '#566a8c', lift: 1.4 },
  { id: 'gna', info: 'gna', name: 'GNA', x0: 12.4, z0: 9.3, x1: 13.4, z1: 10.4, color: '#7a6a9c', lift: 1.4 },
];
// The ring: two loops through the middle of the die, from the system agent to the graphics.
export const RING = { x0: 1.9, x1: 9.0, zc: 5.35, outer: 0.25, inner: 0.13, stops: [
  { x: 2.25, side: -1, name: 'System agent', target: 'sa' },
  { x: 4.0, side: -1, name: 'Core 0 / L3 0', target: 'core0' },
  { x: 6.45, side: -1, name: 'Core 1 / L3 1', target: 'core1' },
  { x: 4.0, side: 1, name: 'Core 2 / L3 2', target: 'core2' },
  { x: 6.45, side: 1, name: 'Core 3 / L3 3', target: 'core3' },
  { x: 8.7, side: 1, name: 'Graphics', target: 'gpu' },
] };


// Execution ports of the Sunny Cove / Willow Cove core (client), after Intel's 2018 disclosure.
// Load-to-use latencies, measured on the i7-1185G7 (same Tiger Lake die): AnandTech 2020. Typical.
// L3 measured 39-45 cycles; RAM ~98 ns with LPDDR4X-4266 (DDR4-3200 is similar).
export const LAT = { l1: 5, l2: 14, l3: 42, ramNs: 98 };

export const PORTS = [
  { n: 0, kind: 'alu', units: ['Integer ALU', 'LEA (address arithmetic)', 'Shift', 'Branch', 'Vector ALU / FMA', 'FP divide'] },
  { n: 1, kind: 'alu', units: ['Integer ALU', 'LEA', 'Multiply', 'Integer divide', 'Vector ALU / FMA', 'Shuffle'] },
  { n: 5, kind: 'alu', units: ['Integer ALU', 'LEA', 'Multiply (high half)', 'Vector ALU', 'Shuffle'] },
  { n: 6, kind: 'alu', units: ['Integer ALU', 'LEA', 'Shift', 'Branch'] },
  { n: 2, kind: 'load', units: ['Load address generation'] },
  { n: 3, kind: 'load', units: ['Load address generation'] },
  { n: 7, kind: 'sta', units: ['Store address generation'] },
  { n: 8, kind: 'sta', units: ['Store address generation'] },
  { n: 4, kind: 'std', units: ['Store data'] },
  { n: 9, kind: 'std', units: ['Store data'] },
];

// ---------- Level descriptions ----------
export function levelInfo(level, f, st = {}) {
  if (level === 'package') {
    return {
      title: 'Processor package',
      subtitle: `${CPU.name} · ${CPU.socket}`,
      badge: 'Standard',
      what: 'This is the whole processor as it sits on your laptop\'s motherboard: a small multi-layer circuit board (the substrate) carrying two bare pieces of silicon, the large CPU die and the smaller PCH die, with 1449 solder balls underneath that join it to the motherboard.',
      why: 'A die is too small and fragile to be wired to a motherboard directly: its connections are about a tenth of a millimetre apart, the motherboard\'s are more than half a millimetre apart. The substrate is a fan-out: it spreads thousands of tiny connections out to a pitch the motherboard can be built for, and it carries the heavy power current in through hundreds of parallel paths.',
      deeper: [
        'There is no metal lid. Laptop processors are "bare die": the cooler\'s copper plate presses directly on the back of the silicon, with a thin layer of thermal paste between.',
        'BGA (ball grid array) means the package is soldered, not plugged in. That saves height and cost, but your processor can never be removed or upgraded; it is part of the motherboard.',
        'The dies are mounted face down ("flip-chip"). The transistors are on the face that meets the bumps; the plain back of the silicon faces upwards to the cooler, because that is where heat must leave.',
        `On the die: ${f.key === 'i5' ? 'your i5 uses 8 MB of the 12 MB of L3 cache and 80 of the 96 graphics units. Switch to "Full die" to see the whole silicon.' : 'the full silicon has 12 MB of L3 and 96 graphics units. An i5-1135G7 has 8 MB and 80 enabled; switch back to "Your i5" to see which parts sleep.'}`,
      ],
      facts: [
        ['Package size', '45.5 × 25 mm'],
        ['Solder balls', '1449'],
        ['Dies', '2 (CPU + PCH)'],
        ['Cores / threads', '4 / 8'],
        ['Power (cTDP)', '12 to 28 W'],
        ['Max temperature', '100 °C at the junction'],
      ],
      hint: 'Drag the Explode slider to lift the dies off and separate the layers. Press F to turn the package over and see the balls. X-ray makes the silicon transparent, so the circuit side shows through.',
      space: 'Satellites rarely use plastic BGA packages for critical processors. Launch shakes the board hard, and in orbit the board swings between roughly -40 °C and +80 °C every 90 minutes, so solder joints crack from fatigue. Space-grade parts often use ceramic packages and column grid arrays (small solder columns that bend instead of crack).',
    };
  }
  if (level === 'die') {
    return {
      title: 'CPU die floorplan',
      subtitle: 'Tiger Lake UP3, 4 cores · shown circuit side up',
      badge: 'Typical',
      what: 'The circuit side of the CPU die, turned face up so that you can see it. Every coloured region is a separate machine with its own job: four cores, the L3 cache slices that they share, the Xe graphics, the memory controller that talks to your RAM, and the input/output blocks. The yellow ring in the middle connects them all.',
      why: 'A processor is a society of specialists. Cores are excellent at one long chain of decisions, graphics at thousands of identical small sums, the memory controller at keeping DRAM busy. Placing them side by side on one die, joined by a fast ring, lets each do its own work while sharing one cache and one path to memory.',
      deeper: [
        'The arrangement follows Intel\'s Hot Chips 2020 die photograph, as annotated by an independent analyst (Locuza): system agent and I/O on the left, cores in the centre-left, Thunderbolt at the upper right, graphics at the lower right. Exact boundaries are Illustrative; Intel has not published a labelled floorplan.',
        'The clear layer on top is the metal wiring stack: about a dozen layers of copper wiring, with cobalt in the finest lowest layers (Intel, IEDM 2017) that join billions of transistors. Explode the die to lift it off, or use X-ray.',
        f.key === 'i5' ? 'Dark regions are switched off in your i5: a third of every L3 slice (12 MB on the die, 8 MB enabled) and one graphics sub-slice (96 units, 80 enabled). Which exact parts are disabled is not public.' : 'Full die: all 12 MB of L3 and 96 graphics units, as in the i7-1165G7.',
        'Your "× 8": each of the four orange cores runs two hardware threads, so Linux sees eight processors.',
      ],
      facts: [
        ['Die size', '≈ 13.6 × 10.7 mm'],
        ['Cores', '4 Willow Cove'],
        ['L3 on die / enabled', f.key === 'i5' ? '12 / 8 MB' : '12 / 12 MB'],
        ['Graphics units', f.key === 'i5' ? '80 of 96' : '96'],
        ['Ring', '2 rings, 32 B/cycle each way'],
        ['Memory', '2 channels DDR4-3200'],
      ],
      hint: 'Watch the ring: cyan dots are data moving between cores, cache, graphics and memory. Press "Follow a cache miss" to trace one request from a core all the way to your RAM and back. Double-click a core to open it (build step 3).',
      actions: [['demo', '▶ Follow a cache miss'], ['pause', '⏯ Pause / resume ring traffic']],
      space: 'Large SRAM arrays such as the L3 are the most radiation-sensitive part of a die simply because they hold the most bits. Space processors protect every cache with error-correcting codes and "scrub" them: a background circuit reads every line regularly and repairs single-bit errors before a second error can join it.',
    };
  }
  if (level === 'core') {
    return {
      title: 'Inside one core (Willow Cove)',
      subtitle: 'Arranged in the order an instruction travels',
      badge: 'Typical',
      what: 'One core, laid out as a factory floor. At the back, the front end fetches x86 instructions and breaks them into simple micro-operations. In the middle, the out-of-order engine renames them and holds them until their inputs are ready. In front, ten ports execute them, and the memory units and caches supply data.',
      why: 'A simple processor would run one instruction after another and sit idle whenever one had to wait. This core looks hundreds of instructions ahead, finds the ones that can run now, and runs up to ten operations in a single clock cycle, while still making the results appear exactly as if they had run in order.',
      deeper: [
        'This is a functional layout, not the physical one: Intel does not publish where each unit sits inside the core. The structures and their sizes are Intel\'s published figures or independent measurements.',
        'Amber dots are micro-operations of thread 0, pink dots thread 1. Both threads share every unit; only the small "thread state" blocks (instruction pointer and register map) are duplicated. That is Hyper-Threading, and the reason for your "× 8".',
        'Most micro-ops come from the micro-op cache, skipping the decoders: it remembers already-decoded instructions, saving power and time. Watch which path the dots take.',
        'Loads travel from the load ports to the L1 data cache; the line of them shows how memory feeds the arithmetic.',
      ],
      facts: [
        ['Reorder buffer', '352 micro-ops'],
        ['Scheduler', '≈ 160 entries'],
        ['Load / store buffer', '128 / 72'],
        ['Execution ports', '10'],
        ['Rename width', '5 per cycle'],
        ['L1 I / L1 D / L2', '32 KB / 48 KB / 1.25 MB'],
      ],
      hint: 'Click any block for its explanation. Explode separates the four stages vertically. Press "Pipeline" in the top bar to watch individual instructions overtake each other.',
      noScale: true,
      space: 'More logic means more places for a particle strike to cause a wrong result. Many space processors are deliberately simple, in-order cores (for example the LEON family used by the European Space Agency) because a simple design is easier to verify, to harden and to protect with redundancy.',
    };
  }
  if (level === 'pipeline') {
    return {
      title: 'The pipeline, cycle by cycle',
      subtitle: 'A small loop running out of order (Illustrative)',
      badge: 'Illustrative',
      what: 'Each row is one instruction of a small program that sums an array; each column is a stage. Press Step to advance one clock cycle and watch every instruction move. Colours: amber = in the front end, grey = waiting for its inputs, cyan = executing, green = finished and waiting to retire, red = on a wrongly predicted path.',
      why: 'This is the whole idea of out-of-order execution made visible: instructions enter in order, execute whenever their inputs are ready (so a younger one may overtake an older one), and leave ("retire") strictly in order, so that the program cannot tell anything unusual happened.',
      deeper: [
        'The program: mov rax,[rsi] loads one element; add rbx,rax adds it to the sum; add rsi,8 moves to the next element; dec rcx counts down; jnz loop jumps back while rcx is not zero. It runs three times, then stores the sum.',
        'Choose "A load misses the cache" to make the second load wait about 40 cycles: watch add rsi and dec rcx run ahead of it, while add rbx must wait for its data.',
        'The predictor guesses that jnz will jump back, as it did before. On the last pass it is wrong: the instructions fetched after it (red) are thrown away and fetching restarts at the correct place. That is a branch misprediction.',
        'Simplified: 4 instructions per cycle, 7 stage groups, short latencies. A real Willow Cove pipeline has about 14 to 19 stages, renames 5 per cycle, and a misprediction costs well over a dozen cycles. Real cores also fuse dec and jnz into one micro-op.',
      ],
      facts: [['Width drawn', '4 per cycle'], ['Load hit latency', '5 cycles (L1)'], ['Load miss drawn', '≈ 40 cycles (L3)'], ['Real stages', '≈ 14–19']],
      hint: 'Press "Step one cycle" repeatedly, or "Play". The caption under the model explains each event as it happens.',
      actions: [['step', '⏭ Step one cycle'], ['play', '⏯ Play / pause'], ['hit', 'Scenario: all loads hit the cache'], ['miss', 'Scenario: a load misses the cache'], ['restart', '↺ Restart']],
      noScale: true,
    };
  }
  if (level === 'logic') {
    const v = st.logicView || 'adder';
    const views = [['v-adder', 'Show: full adder'], ['v-ff', 'Show: flip-flop and clock'], ['v-cell', 'Show: SRAM cell vs DRAM cell']];
    if (v === 'adder') return {
      title: 'Logic: a 1-bit full adder',
      subtitle: 'Click the inputs A, B and Cin to switch them',
      badge: 'Standard',
      what: 'Five logic gates that add three bits: A, B, and a carry coming in from the bit to the right (Cin). They produce a sum bit S and a carry out (Cout). Glowing wires carry a 1 (a high voltage, about 0.7 to 1 V); dark wires carry a 0 (0 V).',
      why: 'Every "add" your core executes is 64 of these, joined so that each carry feeds the next bit. Addition is also how the core computes addresses, compares numbers (by subtracting) and counts loops: it is the most-used circuit in the machine.',
      deeper: [
        'S = A XOR B XOR Cin. Cout = (A AND B) OR (Cin AND (A XOR B)). Try all eight combinations and check them against ordinary arithmetic: A + B + Cin, written in binary as the two digits Cout S.',
        'Each gate is built from transistors (shown at the Transistor level): AND and OR need 6 each in standard CMOS, XOR about 8 to 12. Real adders use optimised cells of about 24 to 28 transistors per bit.',
        'Joined in a chain ("ripple carry"), a 64-bit add would wait for the carry to ripple through 64 stages, far too slow for one cycle at 4.2 GHz. Real cores use parallel-prefix adders that compute all carries in about log2(64) = 6 steps. Intel\'s exact adder design is not public.',
      ],
      facts: [['Inputs', 'A, B, carry in'], ['Outputs', 'sum, carry out'], ['Gates', '2 XOR, 2 AND, 1 OR'], ['Clock period at 4.2 GHz', '0.24 ns']],
      actions: views, noScale: true,
    };
    if (v === 'ff') return {
      title: 'Logic: a flip-flop and the clock',
      subtitle: 'One bit of memory that changes only on the clock\'s rising edge',
      badge: 'Standard',
      what: 'A D flip-flop copies its input D to its output Q at the instant the clock rises from 0 to 1, and holds Q steady for the rest of the cycle. Click D to change it and watch Q follow only at the next rising edge. The traces at the bottom record the last few seconds.',
      why: 'Logic like the adder produces its answer after a short, messy delay while signals settle. Flip-flops between pipeline stages capture the settled answer at one precise instant, so the whole core moves forward in lock-step, one stage per clock tick. Every pipeline stage you saw at step 3 ends in a row of these.',
      deeper: [
        'Inside (Explode or X-ray): two latches, master and slave. The master follows D while the clock is low; the slave follows the master while the clock is high. Together they change only at the rising edge.',
        'The clock here ticks once every 2 seconds so you can watch it. In your i5 at 4.2 GHz it ticks 4.2 billion times a second: one cycle is 0.24 ns, in which light travels only about 7 cm.',
        'Registers such as rax are made of storage cells of this kind: 64 of them side by side for one 64-bit register.',
      ],
      facts: [['Captures on', 'rising clock edge'], ['Clock drawn', '0.5 Hz'], ['Your clock', 'up to 4.2 GHz'], ['One cycle', '0.24 ns']],
      actions: views, noScale: true,
      space: 'A flip-flop hit by a particle can flip ("single-event upset"). Radiation-hardened designs use flip-flops built from three copies with a majority vote, or special "DICE" cells whose stored value needs two separate nodes disturbed at once to flip.',
    };
    return {
      title: 'Logic: SRAM cell vs DRAM cell',
      subtitle: 'How the CPU\'s caches and your RAM store one bit',
      badge: 'Typical',
      what: 'Left: one bit of SRAM, as in the L1, L2 and L3 caches: two inverters joined in a loop (4 transistors) hold the bit actively, and two access transistors connect it to the bitlines when the wordline rises. Right: one bit of DRAM, as in your RAM module (RAM-3D): one transistor and one tiny capacitor whose charge is the bit.',
      why: 'The trade-off decides the whole memory hierarchy. SRAM is fast and needs no refresh, but uses 6 transistors per bit. DRAM uses one transistor and a capacitor, so it is far denser and cheaper, but slower, and the charge leaks away: it must be refreshed every 64 ms, and reading it destroys the charge, which must be written back.',
      deeper: [
        'Use the buttons: Write 1, Write 0, Read, and Refresh. Watch the DRAM capacitor\'s charge (blue) leak away over time; the SRAM loop keeps its value as long as power is on.',
        'A DRAM read only shares a tiny charge with a long bitline; a sense amplifier detects a voltage change of a few tens of millivolts and then restores the cell. That is the "activate" step you see in RAM-3D.',
        'Leak speed here is greatly exaggerated (seconds instead of tens of milliseconds) so that it can be seen.',
      ],
      facts: [['SRAM transistors per bit', '6'], ['DRAM per bit', '1 transistor + 1 capacitor'], ['DRAM refresh', 'every 64 ms'], ['Your L3', '8 MB of SRAM ≈ 400 million transistors']],
      actions: [['write1', 'Write 1 (both cells)'], ['write0', 'Write 0 (both cells)'], ['read', 'Read (both cells)'], ['refresh', 'Refresh DRAM'], ...views],
      noScale: true,
      space: 'SRAM is the classic victim of single-event upsets; DRAM cells are smaller targets but there are billions of them. Space memories add error-correcting codes and scrubbing, and sometimes use slower but naturally hard technologies.',
    };
  }
  if (level === 'transistor') {
    return {
      title: 'Transistor: Intel 10 nm FinFET',
      subtitle: 'Two transistors sharing three fins, drawn to scale',
      badge: 'Standard',
      what: 'Three thin walls of silicon (fins) stand up out of the oxide. Two metal gates cross over them, wrapping three sides of each fin. Between and beyond the gates, grown silicon regions form the source and drain; cobalt contacts and the first metal wires sit above.',
      why: 'A transistor is a switch controlled by a voltage. Put a positive voltage on the gate and a thin conducting channel of electrons forms in the fin surface under it: current flows from source to drain. Remove it and the channel vanishes. Billions of these switches, wired together, are every gate, flip-flop and cache bit you have seen.',
      deeper: [
        'Use the buttons to switch Gate A and Gate B. The two transistors are in series, so electrons flow only when both are on: this is exactly the pull-down half of a NAND gate.',
        'Why fins? In the older flat transistor the gate touched the channel from the top only, and below about 30 nm it could no longer switch the channel fully off: current leaked even when "off". Wrapping the gate around three sides of a tall, thin fin restores control. Intel introduced FinFETs at 22 nm in 2011.',
        'Dimensions (Intel, IEDM 2017): fin pitch 34 nm, fin width about 7 nm, fin height about 46 nm, gate pitch 54 nm, minimum gate length 18 nm. A silicon atom is about 0.2 nm across: the fin is roughly 35 atoms wide.',
        'Intel 10 nm also placed the gate contact directly over the active fins ("contact over active gate"), saving about 10% of cell height, and used cobalt for the smallest contacts and wires.',
        'SuperFin (the version in your i5) improved the source/drain growth, the gate process and added a "SuperMIM" capacitor in the metal stack; Intel quoted about 18% more performance at the same power.',
      ],
      facts: [['Fin pitch', '34 nm'], ['Fin width', '≈ 7 nm'], ['Fin height', '≈ 46 nm'], ['Gate pitch', '54 nm'], ['Gate length', '18 nm (min)'], ['Density', '≈ 100 million transistors / mm²']],
      actions: [['gA', 'Switch Gate A on / off'], ['gB', 'Switch Gate B on / off']],
      hint: 'Use Cross-section to cut through a gate and see how it wraps the fins. X-ray hides the oxide. The scale bar is in nanometres.',
      unitMM: 1e-6,
      space: 'When a heavy ion passes through a fin it leaves a trail of free charge that can briefly turn a transistor on. FinFETs collect less charge than old flat transistors, which helps, but each node also stores less charge, which hurts. Radiation hardness of advanced nodes is an active research field, important for future space computers.',
    };
  }
  return null;
}

// ---------- Parts ----------
export const PARTS = {
  cpuDie: (f) => ({
    title: 'CPU die',
    subtitle: `${CPU.codename}, 4-core · ${CPU.process}`,
    badge: 'Typical',
    what: 'One slab of silicon holding the four processor cores, their L2 and L3 caches, the Iris Xe graphics, the memory controller that talks to your DDR4, the display and media engines, and the PCIe 4.0 and Thunderbolt 4 controllers.',
    why: 'Putting all of these on one die keeps their wires millimetres long instead of centimetres. A signal crossing a die takes a fraction of a nanosecond and very little energy; the same signal leaving the package takes far longer and far more energy. In a 12 to 28 W laptop, that difference decides everything.',
    deeper: [
      'Colours on the circuit face (turn it over, or use X-ray, which shows it mirror-reversed through the silicon): orange = the 4 cores, blue = L3 cache slices, purple = Xe graphics, teal = memory controller and input/output, slate = display, media and the system agent. The layout follows the Die level (double-click the die).',
      f.key === 'i5'
        ? 'Dark blocks are switched off in your i5: part of every L3 slice (12 MB on the die, 8 MB enabled) and one of the six graphics sub-slices (96 units on the die, 80 enabled). Exactly which ones Intel disables is not public.'
        : 'Full die: 12 MB of L3 and 96 graphics units. The i7-1165G7 uses all of it; your i5-1135G7 uses 8 MB and 80.',
      'Why sell a partly disabled chip? Each wafer has a few random defects. A die with a fault in one cache slice or one graphics block can still be a perfect i5. This is called binning, and it is why the same silicon is sold under several names.',
      'The die is about 0.3 mm thick here (Illustrative). It was cut from a 300 mm wafer that held a few hundred such dies.',
    ],
    facts: [
      ['Size', '≈ 13.6 × 10.7 mm (146 mm²)'],
      ['Process', '10 nm SuperFin'],
      ['Cores / threads', '4 / 8'],
      ['L3 on die / enabled', f.key === 'i5' ? '12 MB / 8 MB' : '12 MB / 12 MB (i7)'],
      ['Graphics units', f.key === 'i5' ? '96 on die / 80 enabled' : '96 on die'],
      ['L2 per core', '1.25 MB'],
    ],
    space: 'In orbit, a single charged particle from the Sun or from deep space can deposit enough charge in a transistor to flip a stored bit (a "single-event upset"), or, worse, switch on a parasitic path that shorts the supply (latch-up). Smaller transistors hold less charge, so they flip more easily. Space processors such as the RAD750 (used on the Curiosity and Perseverance Mars rovers) are built on old, large processes with special layouts, and run at only about 200 MHz, trading speed for survival.',
    drill: 'die',
  }),
  pchDie: () => ({
    title: 'PCH die (Platform Controller Hub)',
    subtitle: 'The "chipset", moved onto the processor package',
    badge: 'Typical',
    what: 'A second, smaller piece of silicon that handles the slower connections: USB ports, audio, the SATA and PCIe 3.0 lanes, the Wi-Fi and Bluetooth link, the firmware chip, and power-management signals.',
    why: 'These connections do not need the newest, most expensive transistors, so they are built on a cheaper die. Keeping them off the CPU die saves precious 10 nm area for cores, cache and graphics. In older computers this was a separate chip on the motherboard; moving it onto the package saves board space and power in a thin laptop.',
    deeper: [
      'The CPU die and the PCH talk over a short private link through the substrate.',
      'The size and position drawn here are Illustrative: Intel does not publish the PCH die dimensions.',
      'Your SSD is most likely connected to the CPU die directly (PCIe 4.0), not through the PCH, because the CPU lanes are faster.',
    ],
    facts: [['Role', 'Slower I/O and platform control'], ['PCIe from PCH', 'Gen 3'], ['Size', 'not published']],
    space: 'Input/output circuits are often the part that fails first under radiation, because they connect to long wires and to the outside world. Space systems usually duplicate them and add watchdog circuits that restart a hung controller.',
  }),
  bumps: () => ({
    title: 'Flip-chip bumps',
    subtitle: 'The die\'s connections, thousands of them',
    badge: 'Typical',
    what: 'Tiny solder bumps on the face of each die. Every bump joins one pad on the die to one pad on the substrate. Most of them carry power and ground; a minority carry signals.',
    why: 'A processor drawing 28 W at under 1 volt needs tens of amperes. One wire could not carry that without large losses, so the current is split across hundreds of bumps spread evenly across the die, delivering power to every region by the shortest path.',
    deeper: [
      'Drawn here at a wider spacing than reality (Illustrative). Real bump pitch on modern dies is of the order of 0.1 mm, giving many thousands of bumps.',
      'Older chips used wire bonding around the edge of the die (as the RAM chips in RAM-3D do). Flip-chip uses the whole area of the die, which is why high-power chips adopted it.',
    ],
    facts: [['Drawn spacing', '0.3 mm (Illustrative)'], ['Real pitch', '≈ 0.1 mm order (Typical)']],
    space: 'Tin-based solder in a vacuum can grow microscopic metal "whiskers" over years, which can short neighbouring connections. Space hardware therefore prefers tin-lead solder or coatings that suppress whiskers.',
  }),
  underfill: () => ({
    title: 'Underfill',
    subtitle: 'Epoxy glue between die and substrate',
    badge: 'Typical',
    what: 'A hard epoxy that fills the gap around the bumps, bonding the die to the substrate as one block.',
    why: 'Silicon and the organic substrate expand by different amounts when they warm up. Every time the processor goes from idle to full load, the bumps would be bent back and forth until they crack. The underfill shares that stress across the whole area, so the bumps survive years of heating and cooling.',
    facts: [['Material', 'filled epoxy'], ['Purpose', 'mechanical, not electrical']],
    space: 'This same fatigue problem is much worse in orbit, where every orbit is a thermal cycle, about 16 cycles a day, nearly 6,000 a year, in low Earth orbit.',
  }),
  subTop: () => ({
    title: 'Substrate: top build-up layers',
    subtitle: 'Fine wiring that fans out from the dies',
    badge: 'Typical',
    what: 'Thin layers of insulating film with copper wiring between them, joined by tiny laser-drilled holes (micro-vias). These layers carry signals out from the bump field and spread power and ground.',
    why: 'The wiring under a die must be very fine to reach thousands of bumps packed close together. Build-up film allows lines a few tens of micrometres wide, much finer than an ordinary circuit board.',
    deeper: ['The number and thickness of layers are not published; drawn as one slab (Illustrative).'],
    facts: [['Typical line width', 'tens of µm'], ['Connections', 'micro-vias']],
  }),
  subCore: () => ({
    title: 'Substrate: core',
    subtitle: 'The stiff middle of the package',
    badge: 'Typical',
    what: 'A glass-fibre-reinforced resin board in the middle of the substrate, with copper on both faces and mechanically drilled holes (plated through-holes) linking top to bottom.',
    why: 'It keeps the thin package flat. If the package warps during soldering, some of the 1449 balls would not touch the motherboard and the laptop would not work.',
    facts: [['Material', 'glass-fibre / resin'], ['Thickness', 'drawn 0.32 mm (Illustrative)']],
  }),
  subBottom: () => ({
    title: 'Substrate: bottom build-up layers',
    subtitle: 'Wiring down to the ball pads',
    badge: 'Typical',
    what: 'More build-up layers beneath the core, ending in the round copper pads that the solder balls sit on.',
    why: 'They route each signal from the through-holes to its own ball, and gather power into wide copper areas that feed the many power balls.',
    facts: [['Ends in', '1449 ball pads']],
  }),
  dieCaps: () => ({
    title: 'Decoupling capacitors (die side)',
    subtitle: 'Small local reservoirs of charge',
    badge: 'Typical',
    what: 'Tiny ceramic capacitors placed close to the dies.',
    why: 'When a core suddenly wakes and draws much more current, the supply voltage would dip before the voltage regulator on the motherboard could react. These capacitors sit within millimetres of the die and supply that charge in the first few nanoseconds, keeping the voltage steady.',
    facts: [['Count and values', 'not published; drawn Illustrative']],
    space: 'Ceramic capacitors can crack under launch vibration and then short out. Space designs use specially screened parts and often place two in series, so that one crack does not short the supply.',
  }),
  landCaps: () => ({
    title: 'Land-side capacitors',
    subtitle: 'Capacitors under the package',
    badge: 'Typical',
    what: 'Capacitors mounted on the underside of the package, in the area left free of balls.',
    why: 'Directly underneath the die is the shortest possible route to its power bumps, so capacitors placed there respond fastest of all.',
    facts: [['Position', 'ball-free region (Illustrative)']],
  }),
  balls: () => ({
    title: 'Solder balls (BGA)',
    subtitle: '1449 balls, the processor\'s connection to the motherboard',
    badge: 'Standard',
    what: 'A grid of solder balls on the underside of the package. In the factory the package is placed on the motherboard and heated; the balls melt and join it permanently to the board.',
    why: 'A grid uses the whole underside, so 1449 connections fit under a package only 45.5 × 25 mm. Pins around the edge could never fit so many. The short, wide balls also carry high current with little resistance.',
    deeper: [
      'The count, 1449, is Intel\'s figure (the socket name FCBGA1449 means "flip-chip ball grid array, 1449 balls"). The arrangement drawn here is Illustrative: an outer band of rings plus a central power island, a common pattern.',
      'More than half of such balls are usually power and ground; the rest are signals: memory channels to your RAM, PCIe, USB, display, and so on.',
    ],
    facts: [['Count', '1449'], ['Drawn pitch', '0.65 mm (Illustrative)']],
    space: 'For space, BGAs are often replaced by column grid arrays: tall thin solder columns that flex as the board expands and contracts, instead of cracking.',
  }),
  // ---------- Die level ----------
  core: (f, i) => ({
    title: `Core ${i}`,
    subtitle: 'Willow Cove core with its private L2 cache',
    badge: 'Standard',
    what: 'One complete processor: it fetches instructions, decodes them, finds the ones that can run now, executes up to ten operations per clock cycle, and writes results back in program order. Around it sit its private caches: 32 KB for instructions, 48 KB for data, and 1.25 MB of L2 (the lighter strip drawn along its edge).',
    why: 'A core is the part that actually runs your programs. Four of them let four programs, or four parts of one program, run truly at the same moment. Each core also runs two hardware threads, so it can switch to the other thread\'s work whenever one stalls waiting for memory.',
    deeper: [
      'Inside (drawn Illustrative): the front end that fetches and decodes instructions, the out-of-order engine that reorders them, the execution units, and the L1 caches. Double-click the core to open it.',
      `Linux numbers logical processors differently from physical cores. Run lscpu -e to see which two CPU numbers share core ${i}.`,
      'The L2 is "non-inclusive" in Willow Cove: a line in L2 need not also be in L3, so the total distinct data held close to the cores is larger.',
    ],
    facts: [['Threads', '2'], ['L1 instruction / data', '32 KB / 48 KB'], ['L2', '1.25 MB, 20-way'], ['Max clock', '4.2 GHz'], ['Reorder buffer', '352 micro-ops']],
    space: 'Where a wrong answer is dangerous, processors run two cores in "lockstep": both execute the same instructions, and a checker compares their outputs every cycle. A radiation upset in one shows up as a mismatch and is caught. Some spacecraft computers go further with three copies and a majority vote (triple modular redundancy).',
    drill: 'core',
  }),
  l3: (f, i) => ({
    title: `L3 cache slice ${i}`,
    subtitle: 'One quarter of the shared last-level cache',
    badge: 'Typical',
    what: `A block of fast SRAM memory, 3 MB on the die, of which ${f.key === 'i5' ? '2 MB are enabled in your i5 (the dark part is switched off)' : 'all 3 MB are enabled on a full die'}. The four slices together form one shared cache that every core can use.`,
    why: 'RAM is about a hundred nanoseconds away; the L3 is about ten. Data that any core has used recently is kept here, so that when another core, or the same one, needs it again, the long trip to RAM is avoided.',
    deeper: [
      'Each memory address belongs to exactly one slice, chosen by a hash of its physical address bits. So a core reading data often goes over the ring to another core\'s slice. The hash spreads traffic evenly; Intel does not publish it.',
      'Cache memory is SRAM: six transistors per bit, holding its value as long as power is on, with no refresh. Compare RAM-3D\'s DRAM cell: one transistor and one capacitor, denser but slower, and needing refresh every 64 ms.',
      'Data moves in 64-byte lines: exactly the burst that your DDR4 module delivers.',
      'Which ways or sets are disabled in the i5 is not public; drawn as one dark third of each slice (Illustrative).',
    ],
    facts: [['On the die', '3 MB per slice, 12 MB total'], ['Enabled', f.key === 'i5' ? '8 MB total (your i5)' : '12 MB total'], ['Line size', '64 bytes'], ['Typical latency', 'tens of cycles (≈ 10 ns)']],
    space: 'Every bit of SRAM can be flipped by a single heavy particle. With millions of bits, a satellite in a harsh orbit may see several upsets a day. That is why space caches use error-correcting codes and periodic scrubbing, and why some designs simply turn caches off for critical code.',
  }),
  ring: () => ({
    title: 'Ring interconnect',
    subtitle: 'Two rings carrying data between all the agents',
    badge: 'Typical',
    what: 'Two looped buses that pass a stop at every core and L3 slice, at the graphics, and at the system agent. Data hops from stop to stop, one step per clock, in either direction.',
    why: 'Every core must reach every L3 slice, the graphics, and memory. Wiring each pair directly would need a tangle of wires growing with the square of the number of agents. A ring needs one connection per agent and is simple and fast for a handful of stops.',
    deeper: [
      'Tiger Lake doubled the ring: two bidirectional rings, each moving 32 bytes per cycle in each direction (Intel, via AnandTech). Each stop connects to both.',
      'The number and positions of stops drawn here are Illustrative.',
      'Rings do not scale to many cores: the average trip grows with the number of stops. Large server chips therefore use a mesh, a grid of rows and columns.',
    ],
    facts: [['Rings', '2, bidirectional'], ['Width', '32 bytes per cycle each way'], ['Stops drawn', '6 (Illustrative)']],
  }),
  gpu: (f) => ({
    title: 'Iris Xe graphics (Xe-LP)',
    subtitle: `${f.key === 'i5' ? '80 of 96' : '96'} execution units enabled`,
    badge: 'Standard',
    what: 'A many-core processor of its own, built from execution units (EUs): small, simple processors that run the same short program on many pieces of data at once, such as many pixels.',
    why: 'Drawing an image means repeating the same arithmetic for millions of pixels. A CPU core is built for long, branching chains of decisions and wastes effort on such work; many small units in parallel do it with far less energy.',
    deeper: [
      'The 96 EUs are grouped into 6 sub-slices of 16 (drawn as the small purple tiles). Your i5 has 80 enabled, which is 5 sub-slices; the dark sub-slice shows one switched off. Which one is fused off in a given chip is not public.',
      'The graphics shares the L3 and the memory controller with the cores, through the ring. That is why integrated graphics borrows part of your 8 GB of RAM.',
      'Your laptop also has an NVIDIA MX330. That is a separate chip on the motherboard; this block is the Intel graphics inside the processor.',
    ],
    facts: [['EUs', f.key === 'i5' ? '80 (96 on die)' : '96'], ['Max clock', '1.3 GHz (i5)'], ['Architecture', 'Xe-LP (Gen12)']],
    space: 'Satellites increasingly carry graphics-style processors to analyse images on board, sending down only the result instead of every raw picture, because the radio link is the scarce resource. Radiation tolerance of such chips is a major research topic.',
  }),
  imc: () => ({
    title: 'Memory controller',
    subtitle: 'The CPU\'s side of the conversation with RAM-3D',
    badge: 'Standard',
    what: 'The circuit that turns "read 64 bytes at this address" into DDR4 commands: activate a row, read a column, precharge, and refresh. It drives two 64-bit channels.',
    why: 'DRAM is not a simple array you can read at will: rows must be opened and closed, banks have timing rules, and every row must be refreshed. The controller schedules all of this, reordering requests so that open rows and idle banks are used well.',
    deeper: [
      'Bandwidth: 3200 million transfers per second × 8 bytes × 2 channels = 51.2 GB/s at DDR4-3200.',
      'It also supports LPDDR4x-4267 (and LPDDR5 on some models), the soldered memory used in thinner laptops.',
      'This is where the CPU model meets RAM-3D: the commands leaving here are the ACTIVATE, READ and PRECHARGE you will watch inside the DRAM bank.',
    ],
    facts: [['Channels', '2'], ['Types', 'DDR4-3200, LPDDR4x-4267'], ['Peak bandwidth', '51.2 GB/s (DDR4-3200)'], ['Max capacity', '64 GB']],
    space: 'Spacecraft memory controllers add error-correcting codes on every word and scrub DRAM continuously. Your i5 does not support ECC memory; Intel reserves it for other products.',
  }),
  phy: () => ({
    title: 'DDR PHY',
    subtitle: 'The electrical interface to the memory pins',
    badge: 'Typical',
    what: 'Analogue circuits along the edge of the die that drive and receive the actual voltages on the memory wires, and align each data bit to the clock to within picoseconds.',
    why: 'At 3200 million transfers a second, each bit lasts about 0.3 ns. The PHY trains itself at start-up, measuring each wire\'s delay, so that every bit is sampled in the middle of its window.',
    facts: [['Bit time at 3200 MT/s', '≈ 0.31 ns'], ['Position', 'die edge (Illustrative)']],
  }),
  sa: () => ({
    title: 'System agent',
    subtitle: 'The die\'s administration: power, clocks and routing',
    badge: 'Typical',
    what: 'The hub that joins the ring to the memory controller and the I/O blocks, and the power-management controller that sets every block\'s voltage and clock speed many times a second.',
    why: 'A laptop processor spends most of its life nearly idle. The power controller puts unused cores and blocks to sleep and raises the clock of busy ones up to 4.2 GHz while temperature and power allow; this is how 12 to 28 W is shared out.',
    facts: [['Role', 'power management, routing'], ['Boundaries', 'Illustrative']],
  }),
  media: () => ({
    title: 'Media engine',
    subtitle: 'Fixed-function video encode and decode',
    badge: 'Standard',
    what: 'Circuits wired for one job: compressing and decompressing video (for example HEVC, VP9 and AV1 decoding).',
    why: 'Decoding a 4K film on the cores would use many watts; a dedicated circuit does it with a small fraction of the energy, which is why a laptop can play video for hours. Position on the die is Illustrative.',
    facts: [['Decode', 'AV1, HEVC, VP9 and others']],
  }),
  pcie: () => ({
    title: 'PCIe 4.0 controller',
    subtitle: 'Four lanes straight from the CPU',
    badge: 'Standard',
    what: 'A PCI Express Gen 4 controller with four lanes, usually wired to the laptop\'s NVMe SSD.',
    why: 'An SSD on the CPU\'s own lanes avoids the trip through the PCH, giving up to about 8 GB/s. Position on the die is Illustrative.',
    facts: [['Lanes', '4 × PCIe 4.0'], ['Raw rate', '16 GT/s per lane']],
  }),
  tcss: () => ({
    title: 'Thunderbolt 4 / USB4',
    subtitle: 'Type-C subsystem, built into the die',
    badge: 'Typical',
    what: 'Controllers for USB-C ports that can carry Thunderbolt 4, USB4, DisplayPort and PCIe over one cable.',
    why: 'Building Thunderbolt into the processor (new with Ice Lake and Tiger Lake) removes a separate controller chip, saving power and board space. Whether your laptop\'s USB-C port actually offers Thunderbolt depends on how ASUS wired it.',
    facts: [['Ports supported', 'up to 4'], ['Link rate', '40 Gb/s']],
  }),
  display: () => ({
    title: 'Display engine',
    subtitle: 'Sends finished images to the screens',
    badge: 'Typical',
    what: 'Reads finished frames from memory and sends them, pixel by pixel and on time, to the laptop panel and any external monitors.',
    why: 'A screen must be fed every 16.7 ms (at 60 Hz) without fail; a separate engine does this even when the graphics and cores are asleep. Position Illustrative.',
    facts: [['Refresh at 60 Hz', 'one frame every 16.7 ms']],
  }),
  ipu: () => ({
    title: 'Image processing unit (IPU)',
    subtitle: 'For built-in cameras',
    badge: 'Standard',
    what: 'A small processor that turns raw camera-sensor data into a clean picture: colour, noise removal, exposure.',
    why: 'Doing this in fixed hardware uses far less power than on the cores. Many laptops, perhaps yours, use a USB camera instead and leave the IPU idle. Position Illustrative.',
    facts: [['Use', 'camera image pipeline']],
  }),
  gna: () => ({
    title: 'GNA 2.0',
    subtitle: 'Gaussian and Neural Accelerator',
    badge: 'Standard',
    what: 'A very low-power accelerator for small neural networks, such as removing background noise from a microphone or listening for a wake word.',
    why: 'Such tasks run continuously; on a core they would keep it awake and drain the battery. Position Illustrative.',
    facts: [['Typical use', 'noise suppression, speech']],
  }),
  metal: () => ({
    title: 'Metal interconnect stack',
    subtitle: 'The wiring above the transistors',
    badge: 'Typical',
    what: 'About a dozen layers of metal wiring separated by insulator, built on top of the transistors. The lowest layers are finer than a virus; the top layers are thick for carrying power.',
    why: 'Transistors only switch; it is the wiring that makes them into adders, caches and cores. On a modern die the wiring takes more of the manufacturing steps than the transistors do.',
    deeper: ['Intel 10 nm: minimum metal pitch 36 nm; cobalt in the lowest two layers, where copper would suffer from electromigration (IEDM 2017).', 'Drawn as one translucent slab (Illustrative).'],
    facts: [['Min metal pitch', '36 nm'], ['Layers', 'about a dozen (Typical)']],
  }),
  silicon: () => ({
    title: 'Silicon substrate',
    subtitle: 'The crystal that the transistors are built in',
    badge: 'Typical',
    what: 'The bulk of the die: a slice of a single silicon crystal. The transistors occupy only the top micrometre or so; the rest is support, and a path for heat.',
    why: 'Silicon is a semiconductor whose conductivity can be switched by a voltage at its surface; that is the whole basis of the transistor, which you will see in build step 4.',
    facts: [['Thickness drawn', 'Illustrative']],
  }),
  // ---------- Core level ----------
  bpu: () => ({ title: 'Branch predictor', subtitle: 'Guesses where the program goes next', badge: 'Typical',
    what: 'A set of tables that remember how every recent branch (if, loop, function call) behaved, and predict, before the instruction is even fetched, whether it will jump and where to.',
    why: 'The core fetches instructions about 15 to 20 cycles before it knows whether a branch really jumps. Waiting would leave the whole pipeline empty after every branch, roughly every fifth instruction. Guessing right well over 90% of the time keeps it full.',
    deeper: ['Main branch target buffer about 4 to 5 thousand entries (Chips and Cheese measurement).', 'A wrong guess throws away all the work fetched after the branch: see the Pipeline level.'],
    facts: [['BTB entries', '≈ 4–5 K (measured)']],
    space: 'Predictors make timing vary from run to run. Hard real-time flight software often prefers processors whose timing is predictable, or turns such features off, so that a deadline can be proved never to be missed.' }),
  l1i: () => ({ title: 'L1 instruction cache', subtitle: '32 KB, 8-way', badge: 'Standard',
    what: 'A small, very fast memory holding the most recently used instructions, with its own address-translation table (ITLB).',
    why: 'The front end needs 16 or more bytes of instructions every cycle. Going to L2 for them would take about 14 cycles; the L1 answers in a few.',
    facts: [['Size', '32 KB'], ['Associativity', '8-way']] }),
  fetch: () => ({ title: 'Fetch and pre-decode', subtitle: 'Finds where each x86 instruction starts', badge: 'Typical',
    what: 'Reads blocks of instruction bytes and marks where each instruction begins and ends, then places them in the instruction queue.',
    why: 'x86 instructions vary from 1 to 15 bytes long, so finding their boundaries is real work. Fixed-length instruction sets (ARM, RISC-V) avoid this step; it is one reason x86 front ends are complex.',
    facts: [['x86 instruction length', '1 to 15 bytes']] }),
  decode: () => ({ title: 'Decoders', subtitle: '1 complex + 4 simple', badge: 'Typical',
    what: 'Translate x86 instructions into micro-operations (micro-ops): simple internal operations such as "load", "add", "store".',
    why: 'An x86 instruction like add [rbx], rax secretly does three things: load, add, store. Breaking it into simple micro-ops lets the rest of the core be a fast, regular machine. Simple decoders handle one-micro-op instructions; the complex one handles the rest.',
    deeper: ['Measured sustained throughput is about 4 instructions per cycle (Chips and Cheese).', 'Very complicated instructions are handed to the microcode ROM.'],
    facts: [['Decoders', '1 complex + 4 simple'], ['Sustained', '≈ 4 instructions / cycle']] }),
  uopc: () => ({ title: 'Micro-op cache', subtitle: 'About 2,250 already-decoded micro-ops', badge: 'Standard',
    what: 'A cache that stores the micro-ops produced the last time each piece of code was decoded.',
    why: 'Loops run the same instructions again and again. Fetching their micro-ops ready-made skips fetch and decode entirely: more micro-ops per cycle (up to 6) and less power. In typical code, most micro-ops come from here.',
    facts: [['Entries', '≈ 2.25 K'], ['Delivery', 'up to 6 micro-ops / cycle']] }),
  msrom: () => ({ title: 'Microcode ROM', subtitle: 'Programs for the hardest instructions', badge: 'Typical',
    what: 'A read-only memory holding micro-op sequences for complicated instructions (such as string copies, CPUID, some divisions).',
    why: 'Building hardware for every rare instruction would waste area; a stored sequence does the job. Microcode can also be patched at boot: your lscpu showed "Microcode version 0xbe", the patch Fedora loaded.',
    facts: [['Your microcode', '0xbe (from lscpu)']] }),
  idq: () => ({ title: 'Micro-op queue', subtitle: 'The buffer between front end and back end', badge: 'Typical',
    what: 'A queue of decoded micro-ops waiting to be renamed, split between the two threads when both are active.',
    why: 'Front end and back end run at different speeds from moment to moment; the queue smooths that out so neither waits for the other. Small loops can even be replayed straight from here.',
    facts: [['Role', 'decoupling buffer']] }),
  rename: () => ({ title: 'Rename and allocate', subtitle: '5 micro-ops per cycle', badge: 'Standard',
    what: 'Gives every result a fresh physical register, and reserves a place for each micro-op in the reorder buffer, the scheduler, and the load or store buffer.',
    why: 'x86 has only 16 general registers, so programs reuse the same names (rax, rbx) constantly. Two instructions that merely reuse a name are not truly dependent; renaming each write to a new physical register removes those false conflicts, so more instructions can run in parallel.',
    deeper: ['It also eliminates some work outright: register-to-register moves and "xor eax, eax" (zeroing) are done here without using an execution port.'],
    facts: [['Width', '5 micro-ops / cycle']] }),
  threads: () => ({ title: 'Thread state (× 2)', subtitle: 'The only parts duplicated for Hyper-Threading', badge: 'Typical',
    what: 'Each hardware thread has its own instruction pointer, its own map from architectural registers (rax, rbx, ...) to physical registers, and its own control state.',
    why: 'This is all it takes for one core to run two threads: two "where am I" records sharing the same execution machinery. That is why your i5 shows 8 processors with only 4 cores, and why two threads on one core do not run twice as fast.',
    facts: [['Threads per core', '2'], ['Cores', '4'], ['Logical processors', '8']] }),
  rob: () => ({ title: 'Reorder buffer (ROB)', subtitle: '352 micro-ops in flight', badge: 'Standard',
    what: 'A long, ordered list of every micro-op that has been renamed but not yet retired, in program order.',
    why: 'Micro-ops finish out of order, but the program must see them complete in order, especially if one causes an exception. The ROB lets results commit ("retire") strictly from its oldest end, and lets the core undo everything younger after a wrong branch guess.',
    deeper: ['352 entries means the core can look past a cache miss to hundreds of later instructions and keep working on independent ones.'],
    facts: [['Entries', '352']] }),
  sched: () => ({ title: 'Scheduler', subtitle: 'Holds micro-ops until their inputs are ready', badge: 'Typical',
    what: 'Waiting micro-ops sit here, watching for their input values. Each cycle, the oldest ready ones are sent to free execution ports.',
    why: 'This is where "out of order" actually happens: a micro-op leaves as soon as its data is ready, regardless of its place in the program.',
    facts: [['Entries', '≈ 160 (65% more than Skylake)']] }),
  prf: () => ({ title: 'Register files', subtitle: 'Physical registers for integer and vector values', badge: 'Typical',
    what: 'Banks of fast storage holding the physical registers that renaming hands out, one bank for integers and one for vectors (up to 512 bits wide for AVX-512).',
    why: 'Many more physical registers than the 16 architectural ones are needed, so that hundreds of in-flight results each have somewhere to live. Exact sizes are not public in Intel\'s documents.',
    facts: [['Vector width', 'up to 512 bits (AVX-512)']] }),
  port: (f, n) => {
    const P = PORTS.find((p) => p.n === n);
    const kinds = { alu: 'Arithmetic port', load: 'Load port', sta: 'Store-address port', std: 'Store-data port' };
    return { title: `Port ${n}`, subtitle: kinds[P.kind], badge: 'Standard',
      what: `One of the ten doors from the scheduler to the execution units. Port ${n} leads to: ${P.units.join(', ')}.`,
      why: P.kind === 'alu' ? 'Four arithmetic ports mean up to four integer operations can start in the same cycle. Different ports carry different extra units, so the scheduler steers each micro-op to a port that can do its job.'
        : P.kind === 'load' ? 'Two load ports let the core start two memory reads every cycle; programs read memory constantly, so this is often the limit on speed.'
        : P.kind === 'sta' ? 'Store address and store data are separated, so the address can be computed early and checked against later loads while the data is still being produced.'
        : 'Carries the value to be written into the store buffer. Stores are only written to the cache after they retire, so a wrong guess never corrupts memory.',
      facts: [['Units', String(P.units.length)]] };
  },
  lb: () => ({ title: 'Load buffer', subtitle: '128 loads in flight', badge: 'Standard',
    what: 'Tracks every load from address calculation until it retires.',
    why: 'With many loads outstanding at once, several cache misses can be fetched in parallel instead of one after another. That overlap is worth more than almost any other trick.',
    facts: [['Entries', '128']] }),
  sb: () => ({ title: 'Store buffer', subtitle: '72 stores in flight', badge: 'Standard',
    what: 'Holds stores until they retire and are written into the L1 data cache, in order.',
    why: 'Stores must not change memory until they are certain. Meanwhile a later load to the same address is answered straight from here ("store-to-load forwarding", about 5 cycles).',
    facts: [['Entries', '72'], ['Forwarding latency', '≈ 5 cycles (measured)']] }),
  dtlb: () => ({ title: 'Data TLB', subtitle: 'Virtual-to-physical address translation', badge: 'Typical',
    what: 'A small cache of page-table entries that converts the virtual addresses programs use into physical addresses in RAM.',
    why: 'Every load and store needs a translation. Walking the page tables in memory each time would be ruinously slow; the TLB answers almost always. Your lscpu showed 48-bit virtual and 39-bit physical addresses: this is where one becomes the other.',
    facts: [['Virtual address', '48 bits'], ['Physical address', '39 bits']] }),
  l1d: () => ({ title: 'L1 data cache', subtitle: '48 KB, 12-way, 5 cycles', badge: 'Standard',
    what: 'The fastest data memory in the core, read by the load ports up to twice per cycle.',
    why: 'Almost every program spends most of its time on a small working set of data. Keeping it 5 cycles away instead of 14 (L2) or ~100 ns (RAM) is what lets the execution units stay busy.',
    facts: [['Size', '48 KB'], ['Associativity', '12-way'], ['Latency', '5 cycles']],
    space: 'L1 caches are often protected only by parity (which detects but cannot correct an error). Space processors use error-correcting codes even here, or write-through designs so that a corrupted line can simply be re-read from a protected level.' }),
  l2: () => ({ title: 'L2 cache', subtitle: '1.25 MB, 20-way, private to this core', badge: 'Standard',
    what: 'The core\'s own larger cache, behind the L1 caches, connected to the ring and the shared L3.',
    why: 'It catches what does not fit in L1, at about 14 cycles instead of the L3\'s tens of cycles. Tiger Lake made it 2.5 times larger than Ice Lake\'s, the biggest change in this core.',
    facts: [['Size', '1.25 MB'], ['Latency', '≈ 14 cycles (measured)'], ['Policy', 'non-inclusive']] }),

  // ---------- Pipeline level ----------
  stage: (f, k) => STAGES[k],
  // ---------- Logic level ----------
  padIn: (f, n) => ({ title: `Input ${n}`, subtitle: 'Click to switch between 0 and 1', badge: 'Illustrative', what: `A switchable input. Bright means 1 (high voltage), dark means 0. Click it to change ${n}.`, why: 'In the real core these inputs come from flip-flops holding the two numbers being added.' }),
  padOut: (f, n) => ({ title: `Output ${n}`, subtitle: 'Computed by the gates', badge: 'Illustrative', what: `Shows the value of ${n}, worked out by the gates from the inputs.`, why: n === 'S' ? 'The sum bit of this position.' : 'The carry into the next bit position: in a 64-bit adder it feeds the next full adder.' }),
  xor: () => ({ title: 'XOR gate', subtitle: 'Exclusive OR: 1 when the inputs differ', badge: 'Standard', what: 'Outputs 1 when exactly one of its two inputs is 1.', why: 'XOR is addition without carry: 0+0=0, 0+1=1, 1+0=1, 1+1=0 (carry 1). That is why the sum bit is built from XORs.', facts: [['Truth table', '00→0, 01→1, 10→1, 11→0']] }),
  and: () => ({ title: 'AND gate', subtitle: '1 only when both inputs are 1', badge: 'Standard', what: 'Outputs 1 only when both inputs are 1.', why: 'A carry is produced when both bits are 1 (A AND B), or when a carry arrives and exactly one bit is 1 (Cin AND (A XOR B)).', facts: [['CMOS transistors', '6 (NAND + inverter)']] }),
  or: () => ({ title: 'OR gate', subtitle: '1 when either input is 1', badge: 'Standard', what: 'Outputs 1 when at least one input is 1.', why: 'Combines the two ways a carry can arise into one carry-out signal.', facts: [['CMOS transistors', '6 (NOR + inverter)']] }),
  ff: () => ({ title: 'D flip-flop', subtitle: 'Edge-triggered storage', badge: 'Standard', what: 'Holds one bit. On each rising clock edge it copies D to Q.', why: 'It separates one clock cycle\'s work from the next, so that signals still settling do not leak into the next stage.', deeper: ['Explode or use X-ray to see the two latches inside.'] }),
  latch: (f, n) => ({ title: `${n} latch`, subtitle: n === 'Master' ? 'Transparent while the clock is low' : 'Transparent while the clock is high', badge: 'Typical', what: n === 'Master' ? 'Follows D while the clock is 0, and freezes when the clock rises.' : 'Follows the master while the clock is 1, and freezes when it falls.', why: 'Because the two are never transparent at the same time, D can only pass through at the instant the clock rises.' }),
  clk: () => ({ title: 'Clock', subtitle: 'The core\'s heartbeat', badge: 'Standard', what: 'A signal that rises and falls at a steady rate. Here 0.5 Hz; in your i5 up to 4.2 GHz.', why: 'Every flip-flop in a core region updates on the same edge, so the whole design advances in step. The clock is distributed across the die by a carefully balanced tree of wires and buffers so that it arrives everywhere within a few picoseconds.' }),
  sramInv: () => ({ title: 'Cross-coupled inverters', subtitle: '4 of the 6 SRAM transistors', badge: 'Standard', what: 'Two inverters, each feeding the other: if one outputs 1 the other outputs 0, and the loop holds itself.', why: 'This is memory with no capacitor: the loop actively restores its own value, so it never needs refresh while powered.' }),
  sramAcc: () => ({ title: 'SRAM access transistor', subtitle: 'Opened by the wordline', badge: 'Standard', what: 'Connects one side of the loop to its bitline when the wordline is 1.', why: 'Lets one row of cells be read or written while all the others stay isolated.' }),
  dramT: () => ({ title: 'DRAM access transistor', subtitle: 'The "1T" in 1T1C', badge: 'Standard', what: 'Connects the capacitor to the bitline when the wordline rises.', why: 'Isolates the stored charge the rest of the time, though a little still leaks through it.' }),
  dramC: () => ({ title: 'DRAM storage capacitor', subtitle: 'The "1C" in 1T1C', badge: 'Typical', what: 'A tiny capacitor (on the order of 10 femtofarads) whose charge represents the bit. Blue shows how much charge is left.', why: 'One capacitor per bit is what makes DRAM so dense. Its charge leaks, so every row is refreshed every 64 ms. RAM-3D shows the real cylinder shape.' }),

  // ---------- Transistor level ----------
  fin: () => ({ title: 'Silicon fins', subtitle: '≈ 7 nm wide, ≈ 46 nm tall, 34 nm apart', badge: 'Standard', what: 'Thin walls of crystalline silicon. Where a gate crosses a fin, the fin surface becomes the transistor\'s channel.', why: 'Three fins in parallel give three times the current of one: designers choose the number of fins to make a transistor stronger or weaker.', facts: [['Pitch', '34 nm'], ['Width', '≈ 7 nm'], ['Height', '≈ 46 nm']] }),
  sti: () => ({ title: 'Isolation oxide (STI)', subtitle: 'Insulating glass between the fins', badge: 'Typical', what: 'Silicon dioxide filling the trenches between fins, up to the fins\' base.', why: 'It insulates neighbouring transistors from one another and defines how much of each fin stands up as channel.' }),
  substrate: () => ({ title: 'Silicon substrate', subtitle: 'The wafer the fins are etched from', badge: 'Typical', what: 'The bulk silicon crystal. The fins are not added; they are what remains after etching trenches into it.', why: 'Mechanical support and a path for heat to reach the cooler.' }),
  gate: (f, n) => ({ title: `Gate ${n}`, subtitle: 'Metal gate on a high-k insulator, 18 nm long', badge: 'Standard', what: 'A metal electrode crossing the fins, separated from them by an insulating layer only a couple of nanometres thick (a "high-k" material that holds back leakage better than plain oxide).', why: 'Its voltage controls the channel: positive voltage attracts electrons to the fin surface beneath it, forming a conducting path; zero voltage repels them and the path disappears.', facts: [['Gate length', '18 nm (min)'], ['Gate pitch', '54 nm']] }),
  spacer: () => ({ title: 'Spacers', subtitle: 'Insulating walls beside each gate', badge: 'Typical', what: 'Thin insulating layers on both sides of every gate.', why: 'They keep the source/drain contacts from touching the gate and set the exact distance between them, which affects speed and leakage.' }),
  epi: () => ({ title: 'Source and drain', subtitle: 'Grown, heavily doped silicon', badge: 'Typical', what: 'Silicon grown onto the fins on either side of each gate, packed with dopant atoms (phosphorus for this n-type transistor) so that it conducts well. The middle region is shared by the two transistors.', why: 'Electrons enter from the source and leave through the drain. The diamond shape comes from how the crystal grows. Better growth of these regions was one of the SuperFin improvements.' }),
  contact: () => ({ title: 'Trench contacts (cobalt)', subtitle: 'Connections down to source and drain', badge: 'Typical', what: 'Metal straps that land on the source and drain regions across all three fins.', why: 'At these sizes copper\'s atoms migrate under current; Intel 10 nm used cobalt here, cutting contact line resistance by about 60%.' }),
  gcontact: () => ({ title: 'Gate contacts (over the active area)', subtitle: 'An Intel 10 nm first', badge: 'Standard', what: 'Vias that connect each gate to the wiring above, placed directly over the fins.', why: 'Earlier processes had to place gate contacts off to the side, beyond the fins, wasting area. Placing them over the active area saved about 10% of cell height.' }),
  m0: () => ({ title: 'First metal layer', subtitle: 'The finest wires', badge: 'Illustrative', what: 'The lowest wiring layer, joining transistors into gates and cells. Above it lie about a dozen more layers, ever thicker.', why: 'Wires this thin, a few tens of nanometres, are needed to reach every transistor; their resistance is now a major limit on chip speed. Routing drawn here is Illustrative.', facts: [['Minimum metal pitch', '36 nm']] }),
};

// Stage groups drawn at the Pipeline level (Illustrative grouping of ~14-19 real stages).
export const STAGES = {
  F: { title: 'Fetch', subtitle: 'Stage group 1', badge: 'Illustrative', what: 'Instruction bytes are read from the L1 instruction cache (or micro-ops from the micro-op cache), at the address the branch predictor chose.', why: 'Everything starts with knowing which instructions come next; the predictor lets fetch run ahead of the actual branches.' },
  D: { title: 'Decode', subtitle: 'Stage group 2', badge: 'Illustrative', what: 'x86 instructions become micro-ops.', why: 'Simple, uniform micro-ops are what the out-of-order engine can schedule efficiently.' },
  R: { title: 'Rename / allocate', subtitle: 'Stage group 3', badge: 'Illustrative', what: 'Each micro-op gets a physical register for its result and a place in the reorder buffer.', why: 'Removes false dependences and records program order so it can be restored at retirement.' },
  S: { title: 'Scheduler (waiting)', subtitle: 'Stage group 4', badge: 'Illustrative', what: 'Micro-ops wait here until all their inputs are ready and a suitable port is free. Grey tiles are waiting for data.', why: 'This is the out-of-order step: the order of leaving depends on readiness, not on program order.' },
  X: { title: 'Execute', subtitle: 'Stage group 5', badge: 'Illustrative', what: 'The micro-op runs on its execution unit: 1 cycle for a simple add, 5 for a load that hits the L1, far longer for a miss.', why: 'Several units work at once, on micro-ops from anywhere in the window.' },
  C: { title: 'Complete (waiting to retire)', subtitle: 'Stage group 6', badge: 'Illustrative', what: 'The result is ready and visible to dependent micro-ops, but not yet official.', why: 'A finished micro-op may still be cancelled if an older branch turns out to be mispredicted.' },
  T: { title: 'Retire', subtitle: 'Stage group 7', badge: 'Illustrative', what: 'The oldest finished micro-ops are committed, in program order: their results become the official state of the program.', why: 'In-order retirement is what makes out-of-order execution invisible to the program and to exceptions.' },
};