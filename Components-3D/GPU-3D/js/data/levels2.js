// Texts and figures for build steps 2 and 3: die, GDDR5 chip, SM and warp levels.
// Badges as in gp108.js. Sources: SOURCES.md.
import { GPU, tflops } from './gp108.js';

// Pascal register allocation (NVIDIA CUDA occupancy rules for compute capability 6.1):
// registers are given out per warp in units of 256, i.e. per thread in steps of 8.
export function warpsFor(regs) {
  const perWarp = Math.ceil((regs * 32) / 256) * 256;
  return Math.min(64, Math.floor(65536 / perWarp));
}

export const SAXPY = { n: 1000000, block: 256 };
SAXPY.blocks = Math.ceil(SAXPY.n / SAXPY.block);

export function levelInfo2(level, v, st = {}) {
  if (level === 'die') {
    return {
      title: 'GP108 die', subtitle: 'Circuit side up · 8.6 × 8.6 mm drawn (74 mm²)', badge: 'Illustrative',
      what: 'The silicon, seen from its circuit side. Three streaming multiprocessors (SMs) do the arithmetic; a crossbar joins them to two slices of L2 cache; each slice sits beside a 32-bit memory controller that drives one GDDR5 chip. Along the left edge are the PCIe interface, the host interface and GigaThread engine that receive and distribute work, the raster engine, and the video decoder and display logic.',
      why: 'A GPU program is one small function run by a vast number of threads. The die is organised so that work can be dealt out to many identical SMs, and so that their memory requests, all at once, reach a wide memory system. Compare the i5 die in CPU-3D: there, a third of the area is cache and much is control; here, most is SMs.',
      deeper: [
        'No annotated photograph of the GP108 die has been published. The blocks and their counts (3 SMs, 2 L2 slices of 256 KB, 2 memory controllers of 32 bits, 16 ROPs) are Typical; where each sits and its size are Illustrative.',
        'Addresses are interleaved between the two L2 slices, so a run of consecutive data is spread over both memory chips and both are kept busy. The exact rule is not public.',
        `Press "Launch a kernel" to follow SAXPY, y = a·x + y over ${SAXPY.n.toLocaleString('en-GB')} numbers, through the die.`,
      ],
      facts: [['SMs', '3 (1 GPC)'], ['FP32 lanes', '384'], ['L2 cache', '2 × 256 KB'], ['Memory controllers', '2 × 32-bit'], ['ROPs', '16'], ['Peak FP32', `≈ ${tflops(v)} TFLOPS`]],
      hint: 'Explode to lift the blocks and the crossbar. Double-click an SM to go inside it. Cyan pulses are memory traffic; amber pulses are work being dealt out.',
      actions: [['kernel', '▶ Launch a kernel (SAXPY)'], ['pause', '❚❚ Pause / resume traffic']],
      space: 'A GPU die in orbit faces the same particle strikes as any chip, but it has far more state at risk: 768 KB of registers in the three SMs alone, plus caches. Graphics glitches are harmless; a flipped bit in a scientific result is not. Server GPUs add error-correcting codes to registers and memory; laptop GPUs like this one do not.',
    };
  }
  if (level === 'gddr5') {
    return {
      title: 'GDDR5 memory chip', subtitle: '8 Gbit · x32 · 170-ball FBGA, 12 × 14 mm', badge: 'Standard',
      what: 'One of the two memory chips beside the MX330, opened up. Inside is a DRAM die with 16 banks, arranged as 4 bank groups of 4. Each bank is a grid of the same one-transistor, one-capacitor cells you met in RAM-3D. Along the middle runs the interface: the logic that takes commands, and the 32 data pins.',
      why: 'GDDR5 is DRAM built for one purpose: to feed a GPU as fast as possible. It is wider per chip than DDR4 (32 data pins against 16), runs each pin faster (7 Gbit/s against 3.2), and uses a separate, faster clock for data. It pays for that with more power, higher cost per gigabyte, and being soldered beside the GPU, never upgradeable.',
      deeper: [
        'Two clocks: CK (1752 MHz) times commands and addresses; WCK runs at twice CK (3504 MHz) and data moves on both its edges, so each pin carries 7008 million bits per second.',
        '8n prefetch: one READ takes 256 bits from the array at once (8 bits for each of the 32 pins), then sends them out as 8 quick beats. The array itself runs no faster than in DDR4; the speed is made at the edge of the chip.',
        'CRC-8: for every burst the chip computes an 8-bit checksum and sends it on the EDC pins, so the GPU can detect a corrupted transfer and repeat it.',
        'Bank groups: a READ to a different bank group can follow after a short gap; one to the same group must wait longer (tCCDL = 3 CK). Spreading work over groups keeps the pins busy.',
        'The die drawn here, its size and the bank arrangement are Illustrative. Whether this chip is made by Samsung, Micron or SK Hynix in your laptop is not known.',
      ],
      facts: [['', 'GDDR5 · DDR4 (RAM-3D)'], ['Data pins per chip', '32 · 16'], ['Banks', '16 in 4 groups · 8 in 2 groups'], ['Rate per pin', '7 · 3.2 Gbit/s'], ['Clocks', 'CK + WCK · CK only'], ['Error check on the wires', 'CRC-8 · none'], ['Fitted', 'soldered · SO-DIMM slot']],
      hint: 'Explode to lift the mould cap and the die. Press "Read 32 bytes" to watch one burst leave the chip. The panel behind the chip shows the two clocks and the data.',
      actions: [['read', '▶ Read 32 bytes'], ['cell', '↗ Open the storage cell in RAM-3D (port 8000)']],
      space: 'DRAM in orbit suffers single-event upsets (a particle flips a cell) and, worse, functional interrupts, where a strike upsets the control logic and the whole chip misbehaves until reset. Spacecraft memories therefore use error-correcting codes across several chips, scrub memory regularly, and can power-cycle a chip that has gone astray.',
    };
  }
  if (level === 'sm') {
    const regs = st.regs || 32, w = warpsFor(regs);
    return {
      title: 'Streaming multiprocessor (SM)', subtitle: 'Pascal · one of three in GP108', badge: 'Standard',
      what: 'The GPU\'s working unit. It is divided into four partitions; each has its own warp scheduler, a 64 KB register file and 32 FP32 lanes, plus load/store and special-function units. The four share an instruction cache, 96 KB of shared memory, the L1 and texture caches and 8 texture units.',
      why: 'A CPU core makes one thread fast by guessing, reordering and caching. An SM does the opposite: it keeps up to 64 warps (2048 threads) loaded at once, each with its registers already in place, and every cycle each scheduler simply picks a warp that is ready. Waiting for memory is hidden, not avoided.',
      deeper: [
        'A warp is 32 threads that execute the same instruction together, one per lane. One scheduler issues one warp-instruction per cycle to its 32 lanes.',
        `Occupancy: registers are shared out among warps. At ${regs} registers per thread each warp needs ${Math.ceil(regs * 32 / 256) * 256} registers, so the 65,536 registers hold ${w} warp${w > 1 ? 's' : ''} (${w * 32} threads). Fewer warps means less to switch to while one waits. Try the buttons below.`,
        'The 64 KB register file of one partition is larger than the L1 data cache of a whole Willow Cove core (48 KB).',
        'Layout inside the SM is Illustrative, after NVIDIA\'s GP104 SM diagram; the counts are Standard.',
      ],
      facts: [['Partitions', '4'], ['FP32 lanes', '128 (4 × 32)'], ['Registers', '64 K × 32 bit = 256 KB'], ['Shared memory', '96 KB'], ['Max warps / threads', '64 / 2048'], ['Load-store / special units', '32 / 32'], ['Warps resident now', `${w} of 64`]],
      hint: 'Explode to separate the four partitions and the shared parts. Double-click a warp scheduler to open the Warp level. Green lights above each scheduler are the warps living there.',
      actions: [['r32', 'Registers per thread: 32'], ['r64', 'Registers per thread: 64'], ['r128', 'Registers per thread: 128'], ['r255', 'Registers per thread: 255'], ['pause', '❚❚ Pause / resume issuing']],
      noScale: true,
      space: 'The register file is the largest single SRAM in an SM, and SRAM bits are easy targets for particle strikes. Radiation-hardened processors use larger, slower memory cells, or store each bit three times and vote, which is one reason they lag years behind consumer chips in speed.',
    };
  }
  if (level === 'warp') {
    const view = st.warpView || 'hide';
    const common = { badge: 'Illustrative', noScale: true, space: 'A warp scheduler holds the state of dozens of threads in flip-flops and SRAM. A particle strike there can send a whole warp down the wrong path. Some radiation-tolerant designs run two copies of the scheduler in lock-step and stop at the first disagreement.', actions: [['v-hide', '① Latency hiding'], ['v-diverge', '② Branch divergence'], ['v-coalesce', '③ Memory coalescing']] };
    if (view === 'hide') {
      const n = st.hideWarps || 4;
      return { ...common,
        title: 'Warp level ① Latency hiding', subtitle: `One scheduler, ${n} warp${n > 1 ? 's' : ''}, each running SAXPY`,
        what: 'Each row is a warp; each column is one clock cycle. A bright green cell means that warp issued an instruction in that cycle; a dim cyan bar means it is waiting for memory. The bottom row shows whether the 32 lanes did useful work in that cycle.',
        why: 'A load from GDDR5 takes hundreds of cycles. A CPU core fights this with large caches and out-of-order execution. The GPU simply switches: while one warp waits, the scheduler issues from another that is ready, at no cost, because every warp\'s registers are already in the register file. With enough warps the lanes never idle.',
        deeper: ['Each warp runs: load x, load y, wait, multiply-add, store, then the next element. The memory wait is shortened to 24 cycles so it fits on the screen; on the MX330 it is several hundred.', 'Try 1, 4 and 8 warps and watch the utilisation figure. This is why occupancy (warps per SM) matters, and why using too many registers per thread can slow a program.'],
        actions: [...common.actions, ['w1', '1 warp'], ['w4', '4 warps'], ['w8', '8 warps'], ['replay', '↻ Replay']],
      };
    }
    if (view === 'diverge') {
      return { ...common,
        title: 'Warp level ② Branch divergence', subtitle: 'if (x > 0) y = a·x; else y = −x;',
        what: 'The 32 lanes of one warp, each with its own x. They share one instruction stream, so when the condition splits them, the warp runs the "then" path with some lanes switched off by a mask, and then the "else" path with the others.',
        why: 'Sharing one instruction decoder and scheduler among 32 lanes is what makes a GPU cheap per lane. The price is that lanes cannot truly go separate ways: divergent paths are taken in turn, and the switched-off lanes waste their slots.',
        deeper: ['Efficiency = useful lane-slots ÷ total lane-slots. All positive: 100 %. Half and half: 50 % for the branch. Try the patterns below.', 'Pascal executes divergent paths one after the other and rejoins them afterwards; Volta and later can interleave them, but the lost slots remain.'],
        actions: [...common.actions, ['p-all', 'x all positive'], ['p-half', 'first 16 positive'], ['p-alt', 'alternating signs'], ['p-rand', 'random signs']],
      };
    }
    return { ...common,
      title: 'Warp level ③ Memory coalescing', subtitle: '32 threads each load one 4-byte float',
      what: 'The top row is the 32 threads of a warp; the strip below is memory, cut into 128-byte segments. Each thread loads one float. The memory system fetches whole segments, so what matters is how many different segments the 32 addresses touch.',
      why: 'GDDR5 delivers data in bursts, and the L1 and L2 caches move whole lines. If neighbouring threads read neighbouring addresses, the warp\'s 32 loads become one 128-byte transaction. If they are scattered, the same 128 useful bytes cost up to 32 transactions and many times the bandwidth.',
      deeper: ['This is why GPU programmers write x[i] with i = thread number, and arrange data as "structure of arrays" rather than "array of structures".', 'On Pascal (GP108), global loads are cached in L2 by default with 32-byte sectors; the 128-byte segment picture here is the classic simplification. Exact transaction rules are Typical.'],
      actions: [...common.actions, ['c-seq', 'x[i]: consecutive'], ['c-s2', 'x[2·i]: stride 2'], ['c-s32', 'x[32·i]: stride 32'], ['c-rand', 'x[random]']],
    };
  }
  return null;
}

export const PARTS2 = {
  // ----- Die blocks -----
  pcieBlk: () => ({ title: 'PCIe 3.0 interface', subtitle: '4 lanes to the i5', badge: 'Typical', what: 'The transmitters and receivers for the four PCIe lanes, with the logic that packs data into PCIe packets and checks them on arrival.', why: 'It is the GPU\'s only road to the CPU and system RAM: commands, data and finished frames all pass here, at most about 3.9 GB/s each way.' }),
  host: () => ({ title: 'Host interface and GigaThread engine', subtitle: 'Receives work and deals it out', badge: 'Typical', what: 'The host interface reads command lists that the driver has written into memory. The GigaThread engine takes each kernel launch (a grid of thread blocks) and hands blocks to SMs that have room for them.', why: `A launch such as SAXPY over ${SAXPY.n.toLocaleString('en-GB')} numbers in blocks of ${SAXPY.block} is ${SAXPY.blocks} blocks; only 24 fit on the three SMs at once (8 each). The engine keeps every SM full, dealing a new block as soon as one finishes.` }),
  raster: () => ({ title: 'Raster engine', subtitle: 'Graphics: triangles to pixels', badge: 'Typical', what: 'Fixed-function hardware that takes a triangle (three corners on the screen) and works out which pixels it covers.', why: 'Every 3D scene is drawn from triangles. Doing this one job in dedicated circuits is far faster and cheaper in power than computing it in the SMs. Compute programs such as SAXPY do not use it.' }),
  video: () => ({ title: 'Video decoder and display logic', subtitle: 'NVDEC · no video encoder on GP108', badge: 'Typical', what: 'A dedicated decoder for compressed video (H.264, H.265, VP9) and the display logic.', why: 'Decoding video in fixed circuits uses a small fraction of the power of doing it on the SMs or the CPU. GP108 has no encoder (NVENC), unlike larger Pascal chips. In your laptop the display outputs are unused, since Iris Xe drives the screen.' }),
  sm: (v, i) => ({ title: `SM ${i}`, subtitle: 'Streaming multiprocessor · 128 FP32 lanes', badge: 'Standard', what: 'One of the three SMs: four partitions of 32 lanes, a 256 KB register file, 96 KB of shared memory, L1 and texture caches and 8 texture units.', why: 'The SM is the unit the GPU is built from: large GPUs have dozens, GP108 has three. Every thread block runs entirely inside one SM, so its threads can share memory and wait for each other cheaply.', facts: [['FP32 lanes', '128'], ['Peak per SM', `${(128 * 2 * v.boostMHz / 1e6).toFixed(2)} TFLOPS`], ['Max threads', '2048']] }),
  l2: (v, i) => ({ title: `L2 cache slice ${i}`, subtitle: '256 KB of the 512 KB L2', badge: 'Typical', what: 'SRAM cache shared by all three SMs, placed beside the memory controller it serves.', why: 'Data used by more than one SM, or used again soon, is served from here instead of GDDR5: faster and far cheaper in energy. Being the last stop before memory, it also gathers writes into whole bursts.' }),
  mc: (v, i) => ({ title: `Memory controller ${i} + ROPs`, subtitle: '32-bit GDDR5 channel · 8 render output units', badge: 'Typical', what: 'The controller turns requests into GDDR5 commands (ACTIVATE, READ, WRITE, PRECHARGE, REFRESH), scheduling them to keep the chip busy. Beside it are 8 ROPs, which do the final step of drawing: depth testing and blending pixels into the frame.', why: 'ROPs sit next to memory because their work is mostly reading and writing the frame, so it is shortest there. The controller reorders requests to hit open rows, just as RAM-3D\'s controller does for DDR4.' }),
  phy: (v, i) => ({ title: `GDDR5 PHY ${i}`, subtitle: 'The physical interface to one chip', badge: 'Illustrative', what: 'Analogue circuits that drive and receive 7 Gbit/s signals on 32 data wires, with fine timing adjustment ("training") for each wire.', why: 'At 7 Gbit/s a bit lasts 0.14 ns. The PHY measures each wire\'s delay at start-up and shifts its timing so all 32 bits are sampled in the middle of their window.' }),
  xbar: () => ({ title: 'Crossbar', subtitle: 'Every SM to every L2 slice', badge: 'Typical', what: 'A switching network that connects each SM to each L2 slice.', why: 'Any SM may need any address, and addresses are spread over both slices. The crossbar lets all three SMs send requests at the same time, to either slice.' }),
  dieSi: () => ({ title: 'Silicon', subtitle: 'The die, seen from its circuit side', badge: 'Typical', what: 'The crystal of silicon on whose surface the 1.8 billion transistors are made; above them lie a dozen or so layers of copper wiring.', why: 'In the package it is mounted face down; here it is drawn face up so the blocks can be seen.' }),
  // ----- GDDR5 chip -----
  gMould: () => ({ title: 'Mould cap', subtitle: 'Black epoxy', badge: 'Typical', what: 'Hard plastic poured over the die to protect it.', why: 'It shields the die from light, moisture and handling. Heat leaves mostly downwards, through the balls into the board.' }),
  gSub: () => ({ title: 'Package substrate', subtitle: '170-ball FBGA, 12 × 14 mm', badge: 'Standard', what: 'A small circuit board that carries the die and spreads its connections to 170 balls.', why: 'About half the balls are power and ground: driving 32 pins at 7 Gbit/s draws sudden currents that need many parallel paths.' }),
  gBalls: () => ({ title: 'Solder balls (170)', subtitle: 'Arrangement Illustrative', badge: 'Standard', what: '170 solder balls: 32 data, 4 data clocks (WCK, as two pairs), command and address, CK, error-detection (EDC) and data-bus-inversion pins, and many power and ground.', why: 'Compare 96 balls on a DDR4 x16 chip in RAM-3D: a wider and faster bus needs more pins, most of all more power and ground.' }),
  gBank: (v, b) => ({ title: `Bank ${b.bank} (bank group ${b.bg})`, subtitle: '1 of 16 · 512 Mbit (Illustrative split)', badge: 'Typical', what: 'An independent array of DRAM cells with its own row decoder and sense amplifiers. One row can be open in each bank at a time.', why: 'Sixteen banks let the controller open rows in several banks while it reads from another, hiding the slow ACTIVATE step.', deeper: ['Inside, it is built like the bank in RAM-3D: mats of 1T1C cells, wordlines, bitlines and sense amplifiers.'] }),
  gIO: () => ({ title: 'Interface (centre spine)', subtitle: 'Command decoder, serialisers, I/O', badge: 'Illustrative', what: 'The logic that receives commands on CK, and the serialisers that turn 256 bits from the array into 8 fast beats on 32 pins, timed by WCK.', why: 'Placing it in the middle keeps the wires from the 16 banks short and equal.' }),
  gDie: () => ({ title: 'GDDR5 die', subtitle: '8 Gbit · size Illustrative', badge: 'Illustrative', what: 'The DRAM silicon: 16 banks round a central interface.', why: 'One die per package holds 1 GB; two such chips give the MX330 its 2 GB.' }),
  gTiming: () => ({ title: 'Timing diagram', subtitle: 'CK, WCK and one data pin', badge: 'Standard', what: 'One CK cycle (0.57 ns at 1752 MHz) holds two WCK cycles; data changes on both WCK edges, so four bits pass on each pin per CK cycle. A burst of 8 beats takes two CK cycles.', why: 'Commands need only modest speed, data as much as possible. Splitting the clocks lets each run at the rate it needs.' }),
  // ----- SM -----
  smIcache: () => ({ title: 'Instruction cache', subtitle: 'Shared by the four partitions', badge: 'Typical', what: 'Holds the program\'s machine instructions.', why: 'All warps of a kernel run the same short program, so a small cache serves thousands of threads.' }),
  smBuf: () => ({ title: 'Instruction buffer', subtitle: 'One per partition', badge: 'Standard', what: 'Holds the next instructions of each warp the partition looks after.', why: 'So that the scheduler has an instruction ready for any warp, every cycle.' }),
  smSched: (v, p) => ({ title: `Warp scheduler ${p}`, subtitle: 'Picks one ready warp per cycle', badge: 'Standard', what: 'Each cycle it looks at its warps (up to 16), finds those whose next instruction has its inputs ready, and issues one of them to the lanes. Its two dispatch units can send two independent instructions of the same warp at once.', why: 'This is the heart of latency hiding: no prediction, no reordering, just a fast choice among many ready warps.', deeper: ['Double-click to open the Warp level and watch it work.'] }),
  smRF: (v, p) => ({ title: `Register file, partition ${p}`, subtitle: '16 K registers × 32 bit = 64 KB', badge: 'Standard', what: 'Fast SRAM holding the registers of every thread living in this partition. A thread may use up to 255 registers.', why: 'Because every warp\'s registers stay here the whole time, switching warps costs nothing. It is the largest memory in the SM, bigger than its caches.' }),
  smCores: (v, p) => ({ title: `FP32 lanes ("CUDA cores"), partition ${p}`, subtitle: '32 lanes · one warp-instruction per cycle', badge: 'Standard', what: 'Thirty-two arithmetic units, each able to do a 32-bit floating-point fused multiply-add (a × b + c) every cycle. NVIDIA calls each a "CUDA core", but it is one lane of a vector unit, without its own instruction fetch or decoder.', why: 'One instruction controls all 32, so the cost of control is shared. That is how a GPU fits 384 of them on 74 mm².', deeper: ['The inside of one lane (the FMA datapath) is the CUDA core level, build step 4.'] }),
  smLdst: (v, p) => ({ title: `Load/store units, partition ${p}`, subtitle: '8 units', badge: 'Standard', what: 'Compute addresses and send memory requests to shared memory, L1 or beyond.', why: 'A warp\'s 32 addresses are gathered here and merged where possible (coalescing; see the Warp level).' }),
  smSfu: (v, p) => ({ title: `Special-function units, partition ${p}`, subtitle: '8 units', badge: 'Standard', what: 'Approximate sine, cosine, reciprocal, square root and exponent quickly.', why: 'Graphics needs these often (lighting, angles) but less than multiply-add, so there are 8 per partition, not 32: a warp takes 4 cycles through them.' }),
  smShared: () => ({ title: 'Shared memory', subtitle: '96 KB per SM', badge: 'Standard', what: 'Fast on-chip memory that the program manages itself, shared by the threads of a block.', why: 'Threads of one block can exchange data here without going to GDDR5; for example, a matrix multiply loads a tile once and every thread reuses it many times.' }),
  smL1: () => ({ title: 'L1 / texture cache', subtitle: '48 KB per SM (Typical)', badge: 'Typical', what: 'A cache for data reads and texture samples.', why: 'Neighbouring pixels sample neighbouring texels, so this cache catches most texture reads before they reach L2.' }),
  smTex: () => ({ title: 'Texture units', subtitle: '8 per SM', badge: 'Standard', what: 'Fetch texels and filter them (average neighbours) for smooth surfaces.', why: 'Filtering is the same few multiplications for every sample, cheaper in fixed hardware than in the lanes.' }),
  smPoly: () => ({ title: 'PolyMorph engine', subtitle: 'Geometry for graphics', badge: 'Typical', what: 'Fixed-function units that fetch triangle corners, transform viewpoints and split surfaces into finer triangles (tessellation).', why: 'Each SM has its own, so geometry work grows with the number of SMs.' }),
  smBase: () => ({ title: 'SM floor', subtitle: 'Shown spread out for clarity', badge: 'Illustrative', what: 'The silicon area of one SM, about 2.5 × 2.7 mm as drawn on the die.', why: 'The proportions here are not to scale: storage blocks are drawn taller to show how much of the SM is memory.' }),
  // ----- Warp level -----
  wCell: () => ({ title: 'Issue slot', subtitle: 'One warp, one cycle', badge: 'Illustrative', what: 'Green: the warp issued an instruction. Cyan: waiting for memory. Dark: ready but another warp was chosen, or finished.', why: 'Only one warp issues per cycle per scheduler; utilisation is the share of cycles in which some warp issued.' }),
  wLane: () => ({ title: 'Lane', subtitle: 'One thread of the warp', badge: 'Illustrative', what: 'One of the 32 threads. Bright: active in this step. Dark: masked off.', why: 'All lanes share one instruction; the mask decides which ones write their results.' }),
  wSeg: () => ({ title: '128-byte segment', subtitle: '32 floats', badge: 'Typical', what: 'A block of memory moved as a whole. Lit segments were fetched by this warp\'s load.', why: 'The bus moves whole bursts; unused bytes in a fetched segment are wasted bandwidth.' }),
};
