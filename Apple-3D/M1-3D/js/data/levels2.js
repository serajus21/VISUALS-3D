// Texts and numbers for build step 2: the die level.
// Sources: see SOURCES.md. Badges as in m1.js.
import { M1, MEM_GBS, gpuALUs, GPU_GHZ } from './m1.js';

// Energy to fetch or compute 64 bits, from Horowitz, ISSCC 2014 (45 nm process, 0.9 V).
// Absolute values are larger than at 5 nm, but the RATIOS are what matter. Typical.
export const ENERGY = [
  ['32-bit add in an ALU', 0.1],
  ['64-bit read from an 8 KB cache', 10],
  ['64-bit read from a 32 KB cache', 20],
  ['64-bit read from a 1 MB cache', 100],
  ['64-bit read from DRAM (off the die)', 2000],
];

// Power drawn by each block in four everyday situations, as a fraction of that block's own maximum.
// Apple publishes none of this: Illustrative, chosen to show the PRINCIPLE (blocks that are not
// needed are switched off entirely). 'eclu' runs at about a tenth of a Firestorm core's power (Apple).
export const SCEN = {
  idle: { name: 'Idle, screen on', pclu: 0, pl2: 0, eclu: 0.15, el2: 0.1, amx: 0, npu: 0, gpu: 0.03, slc: 0.08, media: 0.05, io: 0.05, phy: 0.05 },
  web: { name: 'Reading a web page', pclu: 0.45, pl2: 0.4, eclu: 0.4, el2: 0.3, amx: 0, npu: 0, gpu: 0.2, slc: 0.3, media: 0.05, io: 0.15, phy: 0.3 },
  call: { name: 'Video call', pclu: 0.15, pl2: 0.15, eclu: 0.5, el2: 0.4, amx: 0, npu: 0.5, gpu: 0.2, slc: 0.4, media: 0.85, io: 0.2, phy: 0.4 },
  game: { name: 'Playing a game', pclu: 0.6, pl2: 0.5, eclu: 0.3, el2: 0.2, amx: 0, npu: 0, gpu: 1, slc: 0.75, media: 0.05, io: 0.1, phy: 0.95 },
};
export const SCEN_ORDER = ['idle', 'web', 'call', 'game'];

const logBars = (rows) => {
  const lo = Math.log10(0.05), hi = Math.log10(4000);
  return `<div class="bars">${rows.map(([n, v]) => `<div class="bar"><div class="bl"><span>${n}</span><b>${v >= 1000 ? (v / 1000).toFixed(1) + ' nJ' : v + ' pJ'}</b></div><div class="bt"><div style="width:${((Math.log10(v) - lo) / (hi - lo) * 100).toFixed(1)}%;background:${v >= 1000 ? '#facc15' : '#22d3ee'}"></div></div></div>`).join('')}</div>
  <p style="font-size:12px;color:#94a3b8">Bars on a logarithmic scale: each step of the scale is ten times more. Horowitz, ISSCC 2014, measured on a 45 nm process (Typical); at 5 nm all are smaller, but the ratios remain.</p>`;
};

export function levelInfo2(level, s, st) {
  if (level !== 'die') return null;
  const sc = st.dieScen ? SCEN[st.dieScen] : null;
  return {
    title: 'M1 die floorplan',
    subtitle: `≈ ${M1.dieMM2} mm² · 16 billion transistors · seen from above`,
    badge: 'Typical',
    what: 'The die, with each block raised as a tile so that you can see what occupies the silicon: the two CPU clusters with their L2 caches, the GPU, the Neural Engine, the 8 MB system level cache (SLC), the eight memory interfaces along the edge, and the smaller engines. The violet lines are the on-chip "fabric" that joins every block to the SLC and the memory controllers.',
    why: 'This is the answer to your question "how did they fit it all in?". Each block is a specialist; placing them on one die lets them share one cache and one path to memory, with wires only millimetres long. Moving data, not computing it, is what costs most energy, so short distances are the whole game.',
    deeper: [
      'Coloured dots are requests travelling on the fabric to the SLC, and on to the memory interfaces when the SLC does not hold the data: amber from the CPU, violet from the GPU, teal from the Neural Engine, grey from the media and input/output engines.',
      'The large blocks are placed as published annotated die shots show them (TechInsights; AnandTech); their exact outlines, the smaller blocks and the fabric\'s shape are Illustrative. About a third of the real die has not been identified by any analyst.',
      'Press "Power view" to see which blocks wake up in four everyday situations. Blocks that are not needed are switched off completely ("power gating"), which is a large part of why the M1 runs so long on a battery.',
      'The SLC is a "system" cache: unlike the L2, which belongs to one CPU cluster, it serves every block. When the GPU writes a picture and the Neural Engine reads it a moment later, it often comes straight from the SLC without touching the memory chips at all.',
    ],
    facts: [
      ['Firestorm cluster', '4 cores, 12 MB L2, 3.2 GHz'],
      ['Icestorm cluster', '4 cores, 4 MB L2, ≈ 2.06 GHz'],
      ['GPU', `${s.gpu.cores} cores, ${gpuALUs(s.gpu).toLocaleString('en')} ALUs, ≈ ${GPU_GHZ} GHz (derived)`],
      ['Neural Engine', '16 cores, 11 TOPS'],
      ['System level cache', '8 MB (AnandTech)'],
      ['Memory interfaces', `8 × 16-bit, ${MEM_GBS} GB/s`],
      ['Unidentified area', '≈ one third (TechInsights)'],
    ],
    html: `<h3>Why one die? Energy to move 64 bits</h3>${logBars(ENERGY)}`,
    hint: sc ? `Power view: ${sc.name}. Brighter red = more power; dark = switched off. Illustrative.` : 'Double-click a block to go inside (from build step 3). Use Explode to lift the blocks off the silicon.',
    actions: [['power', '⚡ Power view: idle › web › video call › game'], ['why', '➜ Why one die? Follow one 64-bit read'], ['traffic', '❚❚ Pause / resume fabric traffic']],
    space: 'In orbit, the large SRAM arrays (the L2 caches and the SLC) are the most likely places for a passing particle to flip a bit, simply because they hold the most bits. Space processors protect them with error-correcting codes and scrub them regularly. Power gating helps in space too: a block that is switched off cannot be upset, and every watt saved is a watt the solar panels need not supply.',
  };
}

const B = (badge, o) => ({ badge, ...o });
export const PARTS2 = {
  blk: (s, id) => ({
    pclu: B('Typical', {
      title: 'Firestorm cluster', subtitle: '4 performance cores · up to 3.2 GHz',
      what: 'Four large, fast CPU cores. Each can decode eight instructions per clock (the widest of its day) and keep about 630 in flight while it waits for slow ones to finish. Each has 192 KB of instruction cache and 128 KB of data cache of its own.',
      why: 'For work that must finish quickly: opening an application, compiling code, a web page\'s scripts. They take the most power, so they sleep whenever the efficiency cores can cope.',
      facts: [['Cores', '4'], ['Clock', 'up to 3.2 GHz'], ['L1 per core', '192 KB I + 128 KB D'], ['Decode', '8 instructions / cycle'], ['Window', '≈ 630 instructions']],
      deeper: ['Your i5\'s Willow Cove cores decode about 4 to 5 instructions per cycle and keep 352 in flight (CPU-3D). Step 4 opens a Firestorm core beside one.'],
      drill: 'firestorm',
    }),
    pl2: B('Typical', {
      title: 'Firestorm L2 cache', subtitle: '12 MB, shared by the four Firestorm cores',
      what: 'A large block of SRAM (six-transistor memory cells, as in CPU-3D) shared by the four performance cores.',
      why: 'Twelve megabytes close to the cores means most data a program reuses is found here, about 16 cycles away, instead of in DRAM, more than 100 nanoseconds away.',
      facts: [['Size', '12 MB'], ['Shared by', '4 Firestorm cores'], ['Latency', '≈ 16 cycles (A14, AnandTech)']],
    }),
    eclu: B('Typical', {
      title: 'Icestorm cluster', subtitle: '4 efficiency cores · ≈ 2.06 GHz',
      what: 'Four small, frugal CPU cores, each with 128 KB instruction and 64 KB data cache.',
      why: 'Most of the time a computer does little: checking mail, playing music, waiting for keys. Apple says these cores use about a tenth of the power of a Firestorm core, so background work costs very little battery.',
      facts: [['Cores', '4'], ['Clock', '≈ 2.06 GHz (WikiChip)'], ['L1 per core', '128 KB I + 64 KB D'], ['Power', '≈ 1/10 of a Firestorm (Apple)']],
      drill: 'firestorm',
    }),
    el2: B('Typical', {
      title: 'Icestorm L2 cache', subtitle: '4 MB, shared by the four Icestorm cores',
      what: 'The efficiency cluster\'s own shared cache.', why: 'Smaller than the Firestorm L2 because these cores run lighter work; less SRAM also leaks less power.',
      facts: [['Size', '4 MB']],
    }),
    amx: B('Illustrative', {
      title: 'AMX matrix unit', subtitle: 'undocumented matrix coprocessor',
      what: 'A unit beside the CPU cores that multiplies small matrices very quickly. Apple does not document it; it was found by reverse engineering and is used through Apple\'s maths libraries.',
      why: 'Machine learning and signal processing are mostly multiplying grids of numbers. A unit built only for that does it far faster and with less energy than the general-purpose cores.',
      facts: [['Documented by Apple', 'no'], ['Position and size', 'Illustrative']],
    }),
    npu: B('Standard', {
      title: 'Neural Engine', subtitle: '16 cores · 11 trillion operations per second',
      what: 'A block built only to run neural networks: huge numbers of small multiply-and-add operations on grids of numbers, done in parallel at low precision.',
      why: 'Recognising faces in photos, separating speech from noise in a call, live text: these run continuously, and on the CPU they would drain the battery. Specialised hardware does them with a small fraction of the energy.',
      facts: [['Cores', '16'], ['Throughput', '11 TOPS (Apple)'], ['Internals', 'not published (Illustrative)']],
      drill: 'npu',
    }),
    gpu: B('Standard', {
      title: 'GPU', subtitle: `${s.gpu.cores} cores · ${gpuALUs(s.gpu).toLocaleString('en')} ALUs · 2.6 TFLOPS (8-core)`,
      what: `The graphics processor: ${s.gpu.cores} cores, each of 16 execution units of 8 ALUs (arithmetic units), running nearly 25,000 threads at once. It is the largest single block on the die.`,
      why: 'Drawing the screen, video effects and games need the same small calculation on millions of pixels; a GPU has many simple ALUs rather than a few clever cores (GPU-3D showed the same idea in your MX330).',
      facts: [['Cores', `${s.gpu.cores}`], ['ALUs', gpuALUs(s.gpu).toLocaleString('en')], ['Peak (8-core)', '2.6 TFLOPS (Apple)'], ['Clock', `≈ ${GPU_GHZ} GHz (derived)`], ['Own memory', 'none: unified memory']],
      deeper: [`Clock derived: 2.6 × 10¹² ÷ (1,024 ALUs × 2 operations per fused multiply-add) ≈ ${GPU_GHZ} × 10⁹ per second.`, 'Your MX330 has 384 ALUs and its own 2 GB of memory; this GPU has 1,024 ALUs and no memory of its own.'],
      drill: 'gpu',
    }),
    slc: B('Typical', {
      title: 'System level cache (SLC)', subtitle: '8 MB, shared by every block',
      what: 'The last cache before memory, placed where every block\'s traffic meets: CPU clusters, GPU, Neural Engine, camera and video engines all look here first.',
      why: 'This is the heart of unified memory on the die. Data one engine has just written is often still here when another reads it, so the hand-over costs no trip to DRAM at all; and every hit saves the large energy of a DRAM access.',
      facts: [['Size', '8 MB (AnandTech)'], ['Shared by', 'every block'], ['Position', 'Illustrative']],
      drill: 'memory',
    }),
    media: B('Standard', {
      title: 'ISP, media and display engines', subtitle: 'camera processing, video encode/decode, screen output',
      what: 'The image signal processor (turns raw camera data into a clean picture), the video encoders and decoders (H.264, HEVC), and the display engine that sends finished frames to the screen.',
      why: 'Decoding a film on the CPU could take many watts; a fixed-function engine does it with a small fraction. Apple names these blocks; their positions here are Illustrative.',
      facts: [['Named by Apple', 'yes'], ['Positions', 'Illustrative']],
    }),
    io: B('Standard', {
      title: 'Input/output and security', subtitle: 'Thunderbolt / USB 4, SSD controller, Secure Enclave',
      what: 'Apple\'s own Thunderbolt / USB 4 controllers (40 Gbit/s), the SSD controller with AES encryption hardware (the flash itself is on the logic board), and the Secure Enclave, a separate small processor that guards keys and Touch ID. These replaced the separate T2 chip of Intel Macs.',
      why: 'Bringing them onto the die removed whole chips from the logic board and lets the SSD controller write straight into unified memory.',
      facts: [['Positions', 'Illustrative'], ['Unidentified area', 'about a third of the die']],
    }),
    phy: B('Typical', {
      title: 'LPDDR4X interfaces', subtitle: '8 × 16-bit channels · 68.3 GB/s',
      what: 'The memory controllers and their "PHYs": analogue circuits that drive and read the wires to the two memory packages, each channel 16 bits wide, at 4,266 million transfers per second.',
      why: 'Placed along the die\'s edge nearest the memory packages, so the wires off the die are as short as possible. Every block of the die shares these eight channels.',
      facts: [['Channels', '8 × 16 bit'], ['Rate', '4,266 MT/s'], ['Peak', `${MEM_GBS} GB/s`], ['Signal swing', '0.6 V (LPDDR4X, Standard)']],
      drill: 'memory',
    }),
  }[id]),
  fabric: () => ({
    title: 'On-chip fabric', subtitle: 'the network joining every block', badge: 'Illustrative',
    what: 'Wiring and switches that carry requests and data between the blocks, the SLC and the memory controllers. Apple does not publish its shape; it is drawn here as a simple star around the SLC.',
    why: 'It decides who may use the path to memory, and when. Its distances are millimetres, so a hop costs a few nanoseconds and very little energy.',
    facts: [['Topology', 'not published']],
  }),
  base: () => ({
    title: 'Silicon and metal layers', subtitle: 'the body of the die', badge: 'Typical',
    what: 'Beneath the coloured blocks: the silicon crystal in whose top micrometre the transistors are made, and above it more than ten layers of copper wiring (the number for N5 is not published by Apple). Double-click to see two of the transistors at true size.',
    why: 'Transistors switch; wires connect. On a modern die the wiring takes as much design effort as the transistors.',
    facts: [['Transistors', '16 billion'], ['Density', '≈ 134 million per mm² (derived)']],
  }),
};
