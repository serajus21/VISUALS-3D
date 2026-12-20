// Texts and figures for build step 4: the CUDA core (FMA) and transistor levels.
// Sources: SOURCES.md.
import { GPU } from './gp108.js';

// Process dimensions in nanometres.
// Samsung 14 nm: TechInsights' measurements of the Exynos 7420 (as presented by D. James, AVS 2015): fin pitch 48,
// fin width ≈ 8, fin height ≈ 38, gate pitch ≈ 78, shortest gate length seen ≈ 27. Metal pitch 64 is commonly quoted.
// GP108 is made on Samsung's 14LPP, a performance version of the same rules (Typical).
// Intel 10 nm: IEDM 2017 via WikiChip (as in CPU-3D).
export const NODES = {
  samsung: { key: 'samsung', short: 'Samsung 14 nm (your MX330)', name: 'Samsung 14 nm FinFET', maker: 'Samsung (contract foundry for NVIDIA)', finPitch: 48, finW: 8, finH: 38, gatePitch: 78, lg: 27, metalPitch: 64, coag: false, badge: 'Typical' },
  intel: { key: 'intel', short: 'Intel 10 nm (your i5)', name: 'Intel 10 nm SuperFin', maker: 'Intel (its own factories)', finPitch: 34, finW: 7, finH: 46, gatePitch: 54, lg: 18, metalPitch: 36, coag: true, badge: 'Standard' },
};
let cur = NODES.samsung;
export const setNode = (n) => { cur = n; };

export function levelInfo3(level, v, st = {}) {
  if (level === 'cuda') {
    return {
      title: 'One "CUDA core": a fused multiply-add lane', subtitle: 'r = a × b + c in 32-bit floating point', badge: 'Standard',
      what: 'What NVIDIA calls a CUDA core is one lane of arithmetic: given three 32-bit floating-point numbers it computes a × b + c and rounds the answer once. It has no instruction fetch, decoder or scheduler of its own; the warp scheduler feeds 32 lanes with the same instruction.',
      why: 'Almost all graphics and scientific work reduces to multiply-and-accumulate: dot products, matrix products, interpolation, lighting. Doing the multiply and the add as one operation is faster and more accurate than two separate instructions, because the exact product is never rounded on its way to the adder.',
      deeper: [
        'A float32 value is (−1)^sign × 1.fraction × 2^(exponent − 127). 23 stored fraction bits plus the hidden leading 1 give 24 significant bits: about 7 decimal digits.',
        'Peak arithmetic counts each FMA as 2 operations: 384 lanes × 2 × clock = the TFLOPS figure on the board level.',
        'The stages shown (multiplier array, exponent adder, alignment shifter, wide adder, normaliser, rounding) are the textbook structure of an FMA unit. NVIDIA does not publish its circuit, so their arrangement and sizes are Illustrative; the arithmetic is IEEE 754 and exact.',
        'In hardware the work is spread over several pipeline stages (about 4 to 6 cycles of latency is typical for GPUs, Typical), with a new FMA starting every cycle.',
      ],
      hint: 'Choose an example, then press "Run the FMA". Bright tiles are 1 bits: red the sign, amber the exponent, cyan the fraction.',
      actions: [['run', '▶ Run the FMA'], ['f-simple', '1.5 × 2.25 + 0.125'], ['f-saxpy', 'SAXPY: 2 × π + 1'], ['f-fused', 'Why "fused" matters']],
      noScale: true,
      space: 'A floating-point unit has little state, so particle strikes there cause brief glitches rather than stored errors; but a glitch in the wrong cycle still corrupts one result. Safety-critical space software often runs important calculations twice, on different units or at different times, and compares.',
    };
  }
  if (level === 'transistor') {
    const n = NODES[st.node || 'samsung'], o = n.key === 'samsung' ? NODES.intel : NODES.samsung;
    return {
      title: `Transistor: ${n.name}`, subtitle: `Two FinFETs on three fins, to scale · made by ${n.maker}`, badge: n.badge,
      what: `The same pair of transistors as in CPU-3D, drawn with ${n.key === 'samsung' ? 'the dimensions of Samsung\'s 14 nm process, on which your MX330\'s GP108 is made' : 'Intel 10 nm dimensions, as in your i5'}. Switch nodes to compare them at the same scale.`,
      why: 'Every SM, cache and memory controller in the GPU is built from these switches: 1.8 billion of them on 74 mm². How small and how close together they can be made decides how many lanes fit on a die, and how much power each switch costs.',
      deeper: [
        'Neither "14 nm" nor "10 nm" is the size of anything. They are marketing names for a generation. The real distances are tens of nanometres: compare the fin pitch and gate pitch in the table.',
        `Against ${o.short}: fin pitch ${n.finPitch} vs ${o.finPitch} nm, gate pitch ${n.gatePitch} vs ${o.gatePitch} nm, metal pitch ${n.metalPitch} vs ${o.metalPitch} nm. One transistor footprint scales roughly with gate pitch × metal pitch: ${n.gatePitch}×${n.metalPitch} vs ${o.gatePitch}×${o.metalPitch} = ${(n.gatePitch * n.metalPitch / (o.gatePitch * o.metalPitch)).toFixed(2)}×.`,
        'Samsung is a contract foundry: it manufactures chips designed by other companies, such as NVIDIA for GP108. Intel (in 2020) designed and made its own processors. The contract model lets a chip designer like NVIDIA choose the factory that suits each product.',
        n.coag ? 'Intel places the gate contact directly over the fins ("contact over active gate"), saving cell height.' : 'In Samsung 14 nm the gate contact sits beside the fins, not over them, as here: an extra few tens of nanometres per cell.',
        `GP108 as a whole: ${GPU.transistorsB} billion transistors on ${GPU.dieMM2} mm² ≈ ${Math.round(GPU.transistorsB * 1000 / GPU.dieMM2)} million per mm² (derived). Intel quotes about 100 million per mm² for its densest 10 nm logic; whole chips are always less dense, because of memories, wiring and analogue parts.`,
        'Samsung figures are third-party measurements of a Samsung 14 nm phone processor (Typical); GP108 is made on the closely related 14LPP version.',
      ],
      facts: [['Fin pitch', `${n.finPitch} nm`], ['Fin width', `≈ ${n.finW} nm`], ['Fin height', `≈ ${n.finH} nm`], ['Gate pitch', `${n.gatePitch} nm`], ['Gate length', `≈ ${n.lg} nm`], ['Metal pitch', `${n.metalPitch} nm`]],
      hint: 'Use the buttons to switch nodes and to switch Gate A and Gate B. Cross-section cuts through a gate. The scale bar is in nanometres.',
      actions: [['n-samsung', 'Samsung 14 nm (MX330)'], ['n-intel', 'Intel 10 nm (i5)'], ['gA', 'Switch Gate A'], ['gB', 'Switch Gate B']],
      unitMM: 1e-6,
      space: 'Older, larger nodes are often preferred in space: a bigger transistor stores more charge per node, so a particle strike is less likely to flip it, and older processes are better characterised for radiation. Many flight processors are still made on 65 nm to 28 nm processes.',
    };
  }
  return null;
}

export const PARTS3 = {
  fmaReg: (v, n) => ({ title: n === 'r' ? 'Result register' : `Operand ${n}`, subtitle: '32 bits: 1 sign, 8 exponent, 23 fraction', badge: 'Standard', what: n === 'r' ? 'The rounded result, written back to the register file.' : `One input, read from the thread's registers in the partition's 64 KB register file.`, why: 'IEEE 754 single precision: the format every GPU and CPU agrees on, so results are the same everywhere.' }),
  fmaMul: () => ({ title: 'Multiplier array', subtitle: '24 × 24 bits → 48-bit product', badge: 'Illustrative', what: 'Each cell ANDs one bit of a with one bit of b (a "partial product"); rows of adders then sum the 24 shifted rows. Green cells are where both bits are 1.', why: 'Multiplying binary numbers is long multiplication with only 0 and 1 as digits: shifted copies, added up. Real multipliers add the rows in a tree (Wallace or Dadda) to finish in a few gate delays.' }),
  fmaExp: () => ({ title: 'Exponent adder', subtitle: '8-bit', badge: 'Illustrative', what: 'Adds the exponents of a and b (removing one bias of 127).', why: 'When you multiply 2^x by 2^y you get 2^(x+y): the exponent of the product is the sum.' }),
  fmaAlign: () => ({ title: 'Alignment shifter', subtitle: 'Lines c up with the product', badge: 'Illustrative', what: 'Shifts c\'s significand left or right by the difference between its exponent and the product\'s.', why: 'You can only add numbers digit by digit when their points line up, as when adding 123.4 and 0.056 by hand.' }),
  fmaAdd: () => ({ title: 'Wide adder', subtitle: 'Full product + aligned c', badge: 'Illustrative', what: 'Adds the unrounded 48-bit product and the shifted c, about three times the width of the result.', why: 'Because the product is not rounded first, the sum is exact. That is the whole meaning of "fused".' }),
  fmaNorm: () => ({ title: 'Normaliser', subtitle: 'Leading-zero count and shift', badge: 'Illustrative', what: 'Finds the first 1 bit of the sum and shifts it to the front, adjusting the exponent.', why: 'Results are stored as 1.xxx × 2^e. After subtraction many leading zeros can appear (cancellation).' }),
  fmaRound: () => ({ title: 'Rounding', subtitle: 'Round to nearest, ties to even', badge: 'Standard', what: 'Cuts the result to 24 significant bits, rounding to the nearest representable value; exact halves go to the even one.', why: 'Ties-to-even prevents rounding from drifting upwards on average over many operations.' }),
  fSub: () => ({ title: 'Silicon substrate', subtitle: 'The wafer the fins are etched from', badge: 'Typical', what: 'The bulk silicon crystal. The fins are what remains after trenches are etched into it.', why: 'Mechanical support, and the path for heat to reach the heat pipe.' }),
  sti: () => ({ title: 'Isolation oxide', subtitle: 'Insulating glass between fins', badge: 'Typical', what: 'Silicon dioxide filling the trenches between fins up to their base.', why: 'It insulates neighbouring transistors and sets how much of each fin stands up as channel.' }),
  fin: () => ({ title: 'Silicon fins', subtitle: `${cur.name}: ≈ ${cur.finW} nm wide, ≈ ${cur.finH} nm tall, ${cur.finPitch} nm apart`, badge: cur.badge, what: 'Thin walls of crystalline silicon. Where a gate crosses a fin, the fin\'s surface becomes the channel.', why: 'More fins in parallel give more current; designers pick the number of fins per transistor.', facts: [['Pitch', `${cur.finPitch} nm`], ['Width', `≈ ${cur.finW} nm`], ['Height', `≈ ${cur.finH} nm`]] }),
  gate: (v, g) => ({ title: `Gate ${g}`, subtitle: `Metal gate on a high-k insulator · ≈ ${cur.lg} nm long`, badge: cur.badge, what: 'A metal electrode crossing the fins, separated from them by an insulator only a couple of nanometres thick.', why: 'A positive voltage on it draws electrons to the fin surface beneath, forming a conducting channel; at zero volts the channel disappears.', facts: [['Gate length', `≈ ${cur.lg} nm`], ['Gate pitch', `${cur.gatePitch} nm`]] }),
  epi: () => ({ title: 'Source and drain', subtitle: 'Grown, heavily doped silicon', badge: 'Typical', what: 'Silicon grown onto the fins either side of each gate, packed with dopant atoms so it conducts well. The middle region is shared by the two transistors.', why: 'Electrons enter at the source and leave at the drain.' }),
  contact: () => ({ title: 'Trench contacts', subtitle: 'Metal down to source and drain', badge: 'Typical', what: 'Metal plugs joining the source and drain to the wiring above.', why: 'Their resistance matters more at every node: as they shrink, they carry the same current through a smaller cross-section.' }),
  gcontact: () => ({ title: 'Gate contacts', subtitle: cur.coag ? 'Over the active fins (Intel)' : 'Beside the fins (Samsung 14 nm)', badge: 'Typical', what: 'Plugs connecting each gate to the wiring above.', why: cur.coag ? 'Placing them over the fins saves cell height, at the cost of a harder process.' : 'Placing them beside the active area is simpler to make, but each cell is a little taller.' }),
  m0: () => ({ title: 'First metal layer', subtitle: `Pitch ${cur.metalPitch} nm`, badge: 'Illustrative', what: 'The finest copper wiring, joining transistors into gates. About a dozen thicker layers lie above.', why: 'Metal pitch, with gate pitch, sets how small a logic cell can be.' }),
};
