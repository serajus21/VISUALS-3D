// Texts for build steps 2 and 3: die, block, string and cell levels.
// Badges as in ssd.js. Sources: SOURCES.md.
import { PKGL } from './ssd.js';
import { MODES, levelsOf, levels, gray, electronsFor, chartSvg, rawBitErrorRate } from './cellmodel.js';
import { cellState } from '../levels/cell.js';
import { cellTypeOf } from '../levels/string.js';

const REF = 'Reference TLC die (Frontgrade UT81NDQ512G8T datasheet)';

export function levelInfo2(level, v, state) {
  const mine = v.key === 'p660';
  if (level === 'die') {
    const D = PKGL.die[v.key];
    return {
      title: mine ? 'One 1-terabit QLC die' : 'One 512-gigabit TLC die',
      subtitle: `${D.x} × ${D.z} mm · ${v.layers} word-line layers · 4 planes`, badge: 'Typical',
      what: 'Most of the die is memory: four "planes", each a vast array of vertical strings through the stacked word lines. Along each plane\'s inner edge runs its page buffer, a row of latches that holds one page; at both ends of every word line the layers step down in a "staircase" so that each layer can be reached by its own contact. Along one edge lie the control logic, the charge pumps and the I/O pads. The rest of the control circuitry is built underneath the array.',
      why: 'A plane is the unit that can sense or program a page on its own. With four planes, one command can make the die sense four pages at once ("multi-plane"), so four times the data arrives for one wait. Building the circuits under the array, rather than beside it, leaves almost the whole die for memory: that is how your die reaches 6.41 Gbit per mm².',
      deeper: [
        'Charge pumps: the die runs from a low supply voltage but needs about 20 V to program and erase. A charge pump is a ladder of capacitors and switches that adds voltage stage by stage, as a bucket brigade lifts water.',
        `The reference TLC die has 504 blocks per plane (2016 per die), 2304 pages per block and pages of 16,384 + 2,208 bytes. For your QLC die these figures are not published; the drawing uses the same 4-plane arrangement (Illustrative).`,
        'The thickness of the layers is exaggerated about 30 times so that they can be seen; the outline in mm is to scale.',
      ],
      facts: mine ? [['Capacity', '1 Tbit = 128 GiB'], ['Area', '159.7 mm²'], ['Planes', '4 (Illustrative)'], ['Page', '16 KiB + spare (Illustrative)'], ['Layers', '64'], ['Circuits', 'CMOS under array']] : [['Capacity', '512 Gbit'], ['Planes', '4'], ['Page', '16,384 + 2,208 B'], ['Blocks per plane', '504']],
      hint: 'Explode lifts the planes off the circuits beneath them. Double-click a plane to open a block.',
      actions: [['multi', '⇄ Four planes at once / one plane'], ['pause', '❚❚ Pause / resume']],
      space: 'Charge pumps and the control state machine are the parts of a flash die most sensitive to radiation: a particle strike during an erase or program can leave the die "hung" until it is reset (a single-event functional interrupt, SEFI). Radiation tests of flash report these separately from bit flips.',
    };
  }
  if (level === 'block') {
    const NL = v.layers;
    return {
      title: 'One block, cut open', subtitle: `${NL} word-line layers · strings · bit lines · µm scale`, badge: 'Typical', unitMM: 0.001,
      what: `A block is everything between two slits: ${NL} horizontal word-line layers (the gates), with thousands of vertical holes etched through all of them. Each hole holds one NAND string: a column of ${NL} cells in series, a select transistor at each end, a bit line above and the common source below. The front of the stack is cut away so you can see the first row of strings.`,
      why: 'Stacking cells vertically is how flash kept growing after the cells could not be made any smaller on a flat surface (around 15 nm, where too few electrons remain to store a reliable value). Instead of shrinking, the die builds upward: 64 layers on yours, more than 200 on today\'s.',
      deeper: [
        'Three units rule an SSD. A cell is one word line crossing one string. A page is one word line across every string of one row, read or written together. A block is the whole stack, erased together. Press the buttons below to see each.',
        'Why erase is so coarse: erasing pulls electrons out by raising the channels to about 20 V, and every string in the block shares the same word lines and source. The die cannot do it to one page alone. An SSD therefore never overwrites in place; it writes new pages elsewhere and erases whole blocks later ("garbage collection", in the controller level).',
        `In the reference die a block holds 2304 pages: 36 MiB. One possible breakdown (my inference) is 96 layers × 8 rows × 3 bits. A QLC cell holds 4 pages' worth of bits per word line and row.`,
        `${BLK_NOTE}`,
      ],
      facts: [['Word-line layers', `${NL}`], ['Layer pitch', '≈ 45 to 60 nm (Typical)'], ['Hole diameter', '≈ 100 nm (Illustrative)'], ['Strings drawn', '16 × 4 (sample)']],
      hint: 'X-ray makes the word lines transparent to show all the strings. Double-click a string to open it.',
      actions: [['cell', '◉ Show one cell'], ['page', '▭ Show one page'], ['block', '▣ Show the block'], ['layer', '↕ Choose another word line'], ['read', '▶ Read the page'], ['program', '▶ Program the page'], ['erase', '▶ Erase the block'], ['stop', '■ Stop']],
      space: 'Total ionising dose slowly adds positive charge in the oxides around each cell, shifting every threshold a little; heavy ions can knock electrons out of a single cell at once. Both look, to the controller, like the retention errors shown at the cell level, and are handled the same way: ECC, read retry and periodic rewriting.',
    };
  }
  if (level === 'string') {
    const type = cellTypeOf(v, state);
    return {
      title: 'One NAND string', subtitle: `${type === 'fg' ? 'Floating gate (your die)' : 'Charge trap'} · nm scale · 12 of ${v.layers} cells drawn`, badge: 'Illustrative', unitMM: 1e-6,
      what: 'One vertical hole, cut open. From the centre outwards: an oxide core, a thin tube of polysilicon (the channel, where current flows), a tunnel oxide a few nanometres thick, the storage layer, and an insulator separating it from the word lines that wrap round the hole like rings. Each ring of word line, with the storage beside it, is one cell; the cells are joined in series like beads on a thread.',
      why: 'Putting cells in series (NAND, as in the logic gate whose transistors are in series) needs no wire to each cell: only one bit line contact per string. That is what makes NAND flash so dense, and also why one cell can be read only by turning all its neighbours fully on.',
      deeper: [
        type === 'fg'
          ? 'Floating gate (your 64-layer die): each cell has its own small ring of conducting polysilicon, insulated all round. Electrons on it spread over the ring; because it conducts, a single flaw in the oxide can drain a whole ring.'
          : 'Charge trap: one continuous film of silicon nitride runs down the hole. Electrons are held in place by defects in the insulating film, so a single flaw loses only the few electrons nearby, and the film is simpler to build in tall stacks. Most makers use it now; Micron and Intel changed to it at 128 layers.',
        'Read: press "Read a cell". The others get a pass voltage, the chosen one a reference. Current flows only if the chosen cell\'s threshold is below the reference.',
        'Dimensions are typical orders of magnitude (hole ≈ 100 nm, word line ≈ 30 nm, layer pitch ≈ 55 nm); exact figures are not published.',
      ],
      facts: [['Cells per string', `${v.layers} (12 drawn)`], ['Channel', 'polysilicon, ≈ 10 nm'], ['Tunnel oxide', '≈ 5 to 7 nm'], ['Storage', type === 'fg' ? 'polysilicon ring' : 'silicon nitride film']],
      hint: 'Green dots: stored electrons (one per 30). Explode separates the layers. Cross-section (S) cuts deeper. Double-click the storage layer to open one cell.',
      actions: [['read', '▶ Read a cell (press again for the next)'], ['type', '⇄ Floating gate / charge trap'], ['shuffle', '↻ Store other values'], ['stop', '■ Stop']],
      space: 'Floating-gate cells were long preferred for space data recorders because their behaviour under radiation is well characterised; a heavy ion striking near a floating gate can drain it at once, which is why flight recorders use ECC strong enough to correct whole failed cells.',
    };
  }
  if (level === 'cell') {
    const C = cellState(v, state);
    const bits = MODES[C.mode].bits, n = levelsOf(C.mode);
    const L = levels(C.mode, C.years, C.kc)[C.level];
    const ber = rawBitErrorRate(C.mode, C.years, C.kc);
    const type = cellTypeOf(v, state);
    return {
      title: `One cell · ${C.mode}`, subtitle: `${bits} bit${bits > 1 ? 's' : ''} per cell · ${n} levels · ${type === 'fg' ? 'floating gate' : 'charge trap'}`, badge: 'Illustrative', unitMM: 1e-6,
      what: `A transistor whose gate is the word line and whose channel is the polysilicon tube, with an insulated ${type === 'fg' ? 'floating gate' : 'nitride film'} in between. Electrons stored there repel the channel's electrons, so a higher word-line voltage is needed to switch the transistor on. That switching voltage, the threshold voltage (Vth), is the stored value.`,
      why: `With no power, nothing pushes the electrons back across the oxide, so they stay for years. To store ${bits} bit${bits > 1 ? 's' : ''}, the die must place Vth in one of ${n} windows and later tell them apart. Every extra bit doubles the windows and halves the room between them: that is why ${mine ? 'your QLC' : 'QLC'} writes slowly (many small, careful pulses), wears out sooner and leans on error correction.`,
      html: `<h3>Threshold-voltage windows</h3>${chartSvg(C.mode, C.years, C.kc, C.level)}`,
      deeper: [
        'Programming (ISPP, "incremental step pulse programming"): the die pulses the word line, then checks ("verifies") Vth, then pulses a little higher, until Vth is inside the target window. Press "Store the next value".',
        'Tunnelling: an electron cannot climb over the oxide\'s energy barrier, but a strong field makes the barrier thin enough that it passes through by quantum tunnelling (Fowler and Nordheim, 1928). The same effect, reversed, erases the cell.',
        `Your die (Typical, PC Watch) programs QLC in two steps: first 8 levels as if TLC, then each split into two. The voltages and electron counts here are a teaching model (Illustrative): roughly ${electronsFor('SLC', 1)} electrons separate erased from fully programmed, so in QLC each window is only a few tens of electrons wide.`,
        'Compare RAM-3D\'s cell: a capacitor of a few femtofarads that leaks in milliseconds and must be refreshed. Here the charge is sealed behind insulators and lasts years, but writing it takes a thousand times longer.',
      ],
      facts: [['Mode', `${C.mode}: ${bits} bits, ${n} levels`], ['Stored', `level ${C.level} = ${gray(bits, C.level)}`], ['Vth now', `≈ ${L.mean.toFixed(2)} V`], ['Stored electrons', `≈ ${C.level ? Math.round(electronsFor(C.mode, C.level) * Math.max(0, (L.mean + 2.5) / (levels(C.mode)[C.level].mean + 2.5))) : 0}`], ['Age / wear', `${C.years} y / ${C.kc},000 cycles`], ['Raw errors per 16 KiB page', `${(ber * 131072).toFixed(ber * 131072 < 10 ? 1 : 0)}`], ['Rated cycles', MODES[C.mode].cycles]],
      hint: 'Green dots: stored electrons, one per 4. The chart redraws as you change the mode, the stored value, the age or the wear.',
      actions: [['store', '▶ Store the next value (ISPP)'], ['read', '▶ Read it back'], ['mode', '⇄ SLC / MLC / TLC / QLC'], ['age', '⌛ One year unpowered'], ['wear', '⟳ 1,000 more write cycles'], ['fresh', '↺ Fresh cell'], ['type', '⇄ Floating gate / charge trap']],
      space: 'In orbit, trapped protons and cosmic rays add to the slow leakage modelled here: each ionising particle can create charge in the oxides or knock electrons off the storage layer. Missions therefore "scrub" stored data, reading it periodically and rewriting it before the errors exceed what ECC can correct.',
    };
  }
  return null;
}

const BLK_NOTE = 'The number of layers is real; the 16 × 4 strings are a small sample of the hundreds of thousands in a real block (Illustrative).';

export const PARTS2 = {
  dieSi: () => ({ title: 'Silicon base', subtitle: 'The wafer, thinned', badge: 'Typical', what: 'The crystal silicon the die is built on, ground thin after manufacture so that four dies fit in one package.', why: 'Transistors are made in the surface of the crystal; the rest of its thickness is only mechanical support.' }),
  cua: () => ({ title: 'CMOS under the array', subtitle: 'Page buffers, decoders, logic', badge: 'Typical', what: 'The die\'s ordinary transistors (sense amplifiers, page-buffer latches, word-line decoders, much of the control logic), built first on the silicon; the memory stack is then built on top of them.', why: 'In older dies these circuits sat beside the array and took a quarter or more of the area. Underneath, they cost almost no area. Micron and Intel call it CMOS under Array; SK hynix "periphery under cell"; Samsung "cell over periphery".', facts: [['Your die', 'CMOS under array (Typical)']] }),
  pads: () => ({ title: 'I/O pads', subtitle: 'Where the bond wires land', badge: 'Typical', what: 'Metal pads along one edge, each joined by a gold wire to the package.', why: 'Through them pass the 8 data lines of the channel, the control strobes, chip enable, power and ground.' }),
  peri: () => ({ title: 'Logic, charge pumps and I/O', subtitle: 'The die\'s own small controller', badge: 'Illustrative', what: 'A state machine that carries out commands (read, program, erase) by sequencing voltages; charge pumps that make the high voltages; and the interface circuits that drive the bus.', why: 'The SSD controller only sends a short command; the die itself performs the dozens of pulse-and-verify steps of a program operation, so the controller is free to serve other dies.' }),
  plane: (v, i) => ({ title: `Plane ${i}`, subtitle: 'An independent memory array', badge: 'Typical', what: 'One quarter of the memory: blocks side by side (the faint bands), each block a stack of word lines with strings through it. Its page buffer is the cyan strip at its inner edge.', why: 'Each plane has its own page buffer and its own word-line drivers, so four planes can sense four pages at the same time.', facts: [['Blocks', '504 (reference die)'], ['Pages per block', '2304 (reference die)'], ['Block size', '36 MiB (reference TLC)']] }),
  pageBuf: () => ({ title: 'Page buffers', subtitle: 'One page of latches per plane', badge: 'Typical', what: 'A row of sense amplifiers and latches, one per bit line: about 150,000 of them (18,592 bytes × 8) for each plane.', why: 'All the bit lines of a page are sensed at once, in parallel; the results wait here and are then shifted out over the 8-bit bus, one byte per transfer. For writing, the page is first loaded here, then programmed in one operation.' }),
  wl: () => ({ title: 'Word-line layers', subtitle: 'Metal plates, with oxide between', badge: 'Typical', what: 'Each layer is one word line: a sheet of conductor (tungsten in most dies) that is the gate of every cell it surrounds in this block.', why: 'Raising one word line\'s voltage acts on one cell in every string at once; that is why a page is a whole word line\'s worth of cells.', facts: [['Layer pitch', '≈ 45 to 60 nm (TechInsights)']] }),
  sgs: () => ({ title: 'Source select gate', subtitle: 'Bottom transistor of every string', badge: 'Typical', what: 'A transistor at the foot of each string that connects it to the common source.', why: 'Closing it isolates the strings, so the channel can be lifted to high voltage during programming without current leaking away.' }),
  sgd: () => ({ title: 'Drain select gates', subtitle: 'One per row of strings', badge: 'Typical', what: 'Transistors at the top of each string, joining it to its bit line. They are cut into separate lines, one for each row.', why: 'Each bit line passes over several rows of the same block; the drain select gate chooses which row\'s string the bit line actually sees. Word line plus row selects one page.' }),
  strings: () => ({ title: 'Vertical strings', subtitle: 'One hole = one string of cells in series', badge: 'Typical', what: 'Holes about 100 nm wide etched through all the layers, then lined with the storage layers and a polysilicon channel.', why: 'Etching one hole through dozens of layers makes dozens of cells at once; this is what makes 3D NAND cheap per bit. The holes are staggered to pack them closely.' }),
  bitlines: () => ({ title: 'Bit lines', subtitle: 'Copper lines on top', badge: 'Typical', what: 'Fine lines running across the blocks, each connected to the top of one string in each row.', why: 'They carry each string\'s current (or its absence) to the page buffer, where it is sensed as one bit.' }),
  source: () => ({ title: 'Common source', subtitle: 'Shared by every string', badge: 'Typical', what: 'The conducting layer at the bottom that all strings in the block return to.', why: 'Reading needs a return path for the string current; erasing uses it to raise the channels to about 20 V.' }),
  slit: () => ({ title: 'Slit', subtitle: 'Boundary between blocks', badge: 'Typical', what: 'A trench cut through every layer, later filled; it separates this block\'s word lines from the next block\'s.', why: 'It defines the erase unit: everything between two slits shares the same word lines and is erased together.' }),
  nextBlock: () => ({ title: 'The next block', subtitle: 'Beyond the slit', badge: 'Illustrative', what: 'The neighbouring block, drawn faintly.', why: 'A plane holds hundreds of blocks side by side; each can be erased on its own.' }),
  core: () => ({ title: 'Oxide core', subtitle: 'Fills the centre of the hole', badge: 'Typical', what: 'Insulating oxide filling the middle of the hole.', why: 'Making the channel a thin tube rather than a solid rod lets the gate control all of it, so the transistor switches cleanly ("macaroni" channel).' }),
  channel: () => ({ title: 'Channel', subtitle: 'Polysilicon tube', badge: 'Typical', what: 'A thin tube of polycrystalline silicon running the whole height of the string.', why: 'It is the transistors\' channel: current flows along it when the cells are on. It is polysilicon, not single-crystal silicon, because it must be deposited inside a tall hole, which is one reason 3D NAND cells are noisier than planar ones.' }),
  tunnel: () => ({ title: 'Tunnel oxide', subtitle: 'A few nanometres of silicon dioxide', badge: 'Typical', what: 'The thin insulator between channel and storage layer.', why: 'Thin enough that a strong field lets electrons tunnel through it (programming, erasing), thick enough that without a field they stay put for years. Every cycle damages it a little: this is what wears flash out.' }),
  fgRing: () => ({ title: 'Floating gate', subtitle: 'Polysilicon ring, insulated all round', badge: 'Typical', what: 'A small ring of conducting polysilicon in each cell, surrounded by insulators: "floating" because it is connected to nothing.', why: 'Electrons placed on it are trapped. Because it conducts, the charge spreads evenly round the ring and couples strongly to the word line; Intel and Micron kept this design up to 96 layers.' }),
  ctFilm: () => ({ title: 'Charge-trap film', subtitle: 'Silicon nitride', badge: 'Typical', what: 'A continuous insulating film down the whole hole. Electrons are caught in defects ("traps") in it.', why: 'Because the film is an insulator, charge stays where it was put: neighbouring cells on the same film do not share it, and one flaw cannot drain a whole cell.' }),
  ipd: () => ({ title: 'Inter-gate insulator', subtitle: 'Between floating gate and word line', badge: 'Typical', what: 'An insulating layer (often oxide-nitride-oxide) wrapped round the floating gate.', why: 'It keeps electrons from leaking out to the word line while letting the word line\'s voltage act on the floating gate by capacitance.' }),
  blockOx: () => ({ title: 'Blocking oxide', subtitle: 'Between trap film and word line', badge: 'Typical', what: 'An insulator between the nitride film and the word line.', why: 'It stops trapped electrons from escaping to the gate, and gate electrons from entering the film during erase.' }),
  wlPlate: () => ({ title: 'Word line (control gate)', subtitle: 'One layer of the stack', badge: 'Typical', what: 'The metal plate that surrounds the hole at this layer: the gate of this cell, and of every cell at this layer in the block.', why: 'Its voltage both reads the cell (a reference voltage) and programs it (a high pulse that pulls electrons across the tunnel oxide).' }),
  selGates: () => ({ title: 'Select gates', subtitle: 'Top and bottom of the string', badge: 'Typical', what: 'Ordinary transistors with no storage layer, at both ends of the string.', why: 'They connect the string to its bit line (top) and to the common source (bottom), or isolate it.' }),
};
