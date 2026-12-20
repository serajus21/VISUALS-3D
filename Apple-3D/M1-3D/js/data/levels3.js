// Texts and figures for build step 5: the transistor level and the history card.
// Sources: SOURCES.md.
import { M1 } from './m1.js';

// Process dimensions in nanometres.
// TSMC N5 (the M1): Angstronomics, measured on Apple's A15 (same N5 family): contacted gate pitch ≈ 51,
// fin pitch 28 (lines up with the disclosed 28 nm M0 pitch), cell height ≈ 210 (Typical).
// Fin width, fin height and gate length of N5 are not published: drawn plausibly (Illustrative).
// Intel 10 nm: IEDM 2017 via WikiChip (as in CPU-3D).
export const NODES = {
  tsmc: { key: 'tsmc', short: 'TSMC N5 (the M1)', name: 'TSMC N5 FinFET', maker: 'TSMC (contract foundry for Apple)', finPitch: 28, finW: 6, finH: 50, gatePitch: 51, lg: 16, metalPitch: 28, coag: false, badge: 'Typical', guessed: true },
  intel: { key: 'intel', short: 'Intel 10 nm (your i5)', name: 'Intel 10 nm SuperFin', maker: 'Intel (its own factories)', finPitch: 34, finW: 7, finH: 46, gatePitch: 54, lg: 18, metalPitch: 36, coag: true, badge: 'Standard', guessed: false },
};
let cur = NODES.tsmc;
export const setNode = (n) => { cur = n; };
const g = (n, v) => (n.guessed ? `≈ ${v} nm (Illustrative)` : `≈ ${v} nm`);

export function levelInfo3(level, s, st = {}) {
  if (level !== 'finfet') return null;
  const n = NODES[st.node || 'tsmc'], o = n.key === 'tsmc' ? NODES.intel : NODES.tsmc;
  const dens = Math.round((M1.transistors / 1e9) * 1000 / M1.dieMM2);
  return {
    title: `Transistor: ${n.name}`, subtitle: `Two FinFETs on three fins, to scale · made by ${n.maker}`, badge: n.badge,
    what: `The same pair of transistors as in CPU-3D and GPU-3D, drawn with ${n.key === 'tsmc' ? 'the dimensions of TSMC\'s 5 nm process (N5), on which the M1 is made' : 'Intel 10 nm dimensions, as in your i5'}. Switch nodes to compare them at the same scale: the camera stays at the same distance, so sizes on screen compare directly.`,
    why: `This is the final answer to "how did they fit it all in?". Every core, cache, GPU lane and Neural Engine multiplier is built from these switches: ${(M1.transistors / 1e9)} billion of them on about ${M1.dieMM2} mm², about ${dens} million per square millimetre. The memory, by contrast, is not on this die at all: it sits in its own packages beside it.`,
    deeper: [
      '"5 nm" and "10 nm" are names for a generation, not the size of anything. The real distances are the pitches in the table: tens of nanometres.',
      `Against ${o.short}: fin pitch ${n.finPitch} vs ${o.finPitch} nm, gate pitch ${n.gatePitch} vs ${o.gatePitch} nm, smallest metal pitch ${n.metalPitch} vs ${o.metalPitch} nm. A logic cell's area scales roughly with gate pitch × metal pitch: ${n.gatePitch}×${n.metalPitch} vs ${o.gatePitch}×${o.metalPitch} = ${(n.gatePitch * n.metalPitch / (o.gatePitch * o.metalPitch)).toFixed(2)}× (derived).`,
      'The gate pitches are nearly equal (51 against 54 nm). Most of N5\'s gain comes from packing fins and wires closer (28 against 34 and 36 nm) and from shorter cells: about 210 nm tall with 2 fins per transistor in the dense library (Angstronomics).',
      `The M1 as a whole: ${(M1.transistors / 1e9)} billion transistors on ${M1.dieMM2} mm² ≈ ${dens} million per mm² (derived). Your i5's die: about 146 mm² for a smaller design, built on the less dense 10 nm process.`,
      n.guessed ? 'TSMC does not publish N5\'s fin width, fin height or gate length; those three are drawn plausibly (Illustrative). The pitches are measured by Angstronomics on Apple\'s A15 (Typical).' : 'Intel published these dimensions at IEDM 2017 (Standard, via WikiChip).',
      'TSMC is a contract foundry: Apple designs the M1, TSMC manufactures it. Intel, in 2020, designed and made its own processors.',
    ],
    facts: [['Fin pitch', `${n.finPitch} nm`], ['Fin width', g(n, n.finW)], ['Fin height', g(n, n.finH)], ['Gate pitch', `${n.gatePitch} nm`], ['Gate length', g(n, n.lg)], ['Smallest metal pitch', `${n.metalPitch} nm`]],
    hint: 'Use the buttons to switch nodes and to switch Gate A and Gate B. Cross-section cuts through a gate. The scale bar is in nanometres.',
    actions: [['n-tsmc', 'TSMC N5 (the M1)'], ['n-intel', 'Intel 10 nm (your i5)'], ['gA', 'Switch Gate A'], ['gB', 'Switch Gate B']],
    unitMM: 1e-6,
    space: 'Smaller transistors hold less charge on each node, so a single charged particle can flip a 5 nm latch more easily than a 65 nm one, and a strike can now upset several neighbouring cells at once. That is why most flight processors are still made on 65 nm to 28 nm processes, and why designers who use modern commercial chips in orbit add error correction, watchdogs and redundancy around them.',
  };
}

export const PARTS3 = {
  fSub: () => ({ title: 'Silicon substrate', subtitle: 'The wafer the fins are etched from', badge: 'Typical', what: 'The bulk silicon crystal. The fins are what remains after trenches are etched into it.', why: 'Mechanical support, and the path by which heat leaves the transistors for the lid and the case.' }),
  sti: () => ({ title: 'Isolation oxide', subtitle: 'Insulating glass between fins', badge: 'Typical', what: 'Silicon dioxide filling the trenches between fins up to their base.', why: 'It insulates neighbouring transistors and sets how much of each fin stands up as channel.' }),
  fin: () => ({ title: 'Silicon fins', subtitle: `${cur.name}: ${cur.finPitch} nm apart`, badge: cur.badge, what: 'Thin walls of crystalline silicon. Where a gate crosses a fin, the fin\'s surface becomes the channel.', why: 'More fins in parallel give more current; N5\'s dense library uses 2 per transistor, its high-performance library 3.', facts: [['Pitch', `${cur.finPitch} nm`], ['Width', g(cur, cur.finW)], ['Height', g(cur, cur.finH)]] }),
  gate: (s, x) => ({ title: `Gate ${x}`, subtitle: 'Metal gate on a high-k insulator', badge: cur.badge, what: 'A metal electrode crossing the fins, separated from them by an insulator only a couple of nanometres thick.', why: 'A positive voltage on it draws electrons to the fin surface beneath, forming a conducting channel; at zero volts the channel disappears.', facts: [['Gate length', g(cur, cur.lg)], ['Gate pitch', `${cur.gatePitch} nm`]] }),
  epi: () => ({ title: 'Source and drain', subtitle: 'Grown, heavily doped silicon', badge: 'Typical', what: 'Silicon grown onto the fins either side of each gate, packed with dopant atoms so it conducts well. The middle region is shared by the two transistors.', why: 'Electrons enter at the source and leave at the drain.' }),
  contact: () => ({ title: 'Trench contacts', subtitle: 'Metal down to source and drain', badge: 'Typical', what: 'Metal plugs joining the source and drain to the wiring above.', why: 'Their resistance matters more at every node: as they shrink, they carry the same current through a smaller cross-section.' }),
  gcontact: () => ({ title: 'Gate contacts', subtitle: cur.coag ? 'Over the active fins (Intel)' : 'Beside the fins, as drawn', badge: cur.coag ? 'Typical' : 'Illustrative', what: 'Plugs connecting each gate to the wiring above.', why: cur.coag ? 'Placing them over the fins saves cell height, at the cost of a harder process.' : 'Where exactly TSMC places them in N5 is not published here; they are drawn beside the fins.' }),
  m0: () => ({ title: 'First metal layer', subtitle: `Pitch ${cur.metalPitch} nm`, badge: 'Typical', what: 'The finest copper wiring, joining transistors into gates. More than a dozen thicker layers lie above, ending at the bumps.', why: 'Metal pitch, with gate pitch, sets how small a logic cell can be.' }),
};

// The short history card (Typical unless marked).
export const HISTORY = [
  { heading: '2008 to 2010: Apple starts making its own chips', html: '<p>In 2008 Apple bought P.A. Semi, a small chip-design company. In 2010 the iPhone 4 and the first iPad used the <b>A4</b>, Apple\'s first own system-on-chip, built around a licensed Arm core. <span class="badge Typical">Typical</span></p>' },
  { heading: '2013 to 2020: a decade of phone chips', html: '<p>From the <b>A7</b> (2013, the first 64-bit phone processor) Apple designed its own Arm cores. Each year the A-series grew wider, and the phone\'s strict power budget forced every design to be efficient. The <b>A14</b> of 2020 had the Firestorm and Icestorm cores you saw on the Cores level. <span class="badge Typical">Typical</span></p>' },
  { heading: 'June 2020: leaving Intel', html: '<p>At WWDC in June 2020 Apple announced that the Mac would move from Intel processors to its own. The reasons it gave: performance per watt, and one design for its whole range. The M1 shipped in November 2020, in the MacBook Air, the 13-inch MacBook Pro and the Mac mini. <span class="badge Standard">Standard</span></p>' },
  { heading: 'The M1 is an enlarged A14', html: '<p>Same cores, same 5 nm process, but with 4 performance cores instead of 2, a GPU of 8 cores instead of 4, a 128-bit memory interface instead of 64, and the Thunderbolt and Mac-specific parts added. The phone heritage is the main answer to "how did they fit it all in?": Apple had been fitting everything into one chip for ten years already. <span class="badge Typical">Typical</span></p>' },
  { heading: 'Old programs: Rosetta 2', html: '<p>Programs compiled for Intel still ran: <b>Rosetta 2</b> translated their x86 instructions into Arm64, mostly once, ahead of time, when a program is installed or first opened. One difficulty is that x86 promises a stricter order of memory operations than Arm. Independent researchers found that the M1 has a hardware switch that makes its cores keep the x86 order while translated code runs, so no slow extra instructions are needed. <span class="badge Typical">Typical</span></p>' },
];
