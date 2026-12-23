// Side-panel texts for level 5, the atoms (shared by every wire). Sources in SOURCES.md.
import { CRYSTALS, POLYMERS, mfpAt, tauOf } from './atoms.js';
import { si } from './physics.js';

export const PARTS = {
  lattice: (s, m) => {
    const c = CRYSTALS[m || 'cu'];
    return {
      title: `${c.name} crystal`, subtitle: 'face-centred cubic', badge: 'Standard',
      what: `The ions of the metal (atoms that have given away their outer electron${m === 'al' ? 's: three each' : ': one each'}) sit in a repeating pattern: a cube with an atom at each corner and one in the centre of each face. The cube's edge is ${c.a} nm.`,
      why: 'This packing is the densest possible for equal spheres, and its many slip planes let rows of atoms glide past each other. That is why copper and aluminium bend and draw into wire instead of cracking.',
      deeper: ['The ions tremble with heat (drawn five times larger than the real ≈ 0.008 nm). Their trembling is what scatters electrons in pure metal, so resistance rises with temperature.', 'A grain, at the level above, is one region where this pattern runs unbroken in one direction.'],
      facts: [['Lattice constant', `${c.a} nm (Standard)`], ['Atoms per unit cell', '4'], ['Free electrons per atom', m === 'al' ? '3' : '1']],
      space: 'Heavy radiation (protons and heavy ions in orbit) can knock ions out of their places. In a wire this hardly matters: metals have no band gap to spoil, and the displaced atoms add only a trace of resistance. The same damage ruins solar cells and transistors, which is where radiation hardening is spent.',
    };
  },
  cell: () => ({ title: 'One unit cell', subtitle: 'the repeating block', badge: 'Standard', what: 'Eight corners shared with eight neighbouring cubes (1 atom in all) plus six face atoms shared by two cubes (3 atoms): 4 atoms per cell.', why: 'Knowing the cell and its size gives the number of atoms per cubic metre, and so (one free electron per copper atom) the electron density: 4 / (0.3615 nm)³ ≈ 8.47 × 10²⁸ per m³.' }),
  impurity: () => ({ title: 'Impurity atom', subtitle: 'a foreign atom in the lattice', badge: 'Illustrative', what: 'An atom of another element sitting in a copper site (drawn violet): oxygen, phosphorus, iron or silver, in parts per million.', why: 'Each breaks the perfect order and scatters electrons, whatever the temperature. This is why the purest copper (oxygen-free, 99.99 %) conducts best, and why even 0.1 % of some elements raises copper\'s resistance measurably.', deeper: ['Matthiessen\'s rule: resistivity = (part from vibration, which grows with temperature) + (part from impurities and defects, which does not). At very low temperatures only the second remains.'] }),
  electrons: (s, m) => {
    const c = CRYSTALS[m || 'cu']; const T = s.atoms?.T ?? 20;
    return {
      title: 'Free electrons', subtitle: 'the "electron gas"', badge: 'Standard',
      what: 'The outer electrons of the metal atoms are not tied to any one atom: they move through the whole crystal. Each blue dot is one of them.',
      why: 'They are what make a metal conduct. In an insulator every electron is held in a bond.',
      deeper: [`They already fly at about ${si(c.vF, 'm/s')} in random directions (the Fermi speed): the Pauli principle forbids them all to sit still, so most must move fast even at absolute zero.`, `Between two collisions each travels about ${mfpAt(c, T).toFixed(0)} nm, around a hundred atoms, in ${si(tauOf(c, T), 's')}. Quantum mechanics explains why: an electron is a wave, and a wave passes a perfect lattice without scattering.`, 'If I may correct a common picture: electrons do not bounce from atom to atom like a ball in a pinball machine. That classical picture (Drude, 1900) gives the right formula for resistance but the wrong reason.'],
      facts: [['Density', `${(c.n / 1e28).toFixed(2)} × 10²⁸ per m³`], ['Fermi speed', `${si(c.vF, 'm/s')} (free-electron model)`], ['Mean free path, 20 °C', `${c.mfp} nm (Typical, calculated)`]],
    };
  },
  field: (s) => ({
    title: 'The electric field', subtitle: s.atoms?.station === 'ins' ? 'across the insulation' : 'along the wire', badge: 'Standard',
    what: s.atoms?.station === 'ins' ? 'The voltage between this wire and its neighbour puts a field across the insulation.' : 'When pin 13 goes HIGH, a small electric field appears along the whole wire, pointing from the + end towards the − end.',
    why: s.atoms?.station === 'ins' ? 'Insulation must withstand it without letting charge through. A jumper\'s PVC is good for hundreds of volts; your 5 V is nothing to it.' : 'The field pushes every free electron a little the other way (electrons are negative). Its push is tiny compared with their random speed, so the result is only a slow common drift: the current.',
    deeper: s.atoms?.station === 'ins' ? [] : ['How strong is it? The field equals the voltage drop per metre: current times resistance per metre. In the stranded jumper (about 0.12 Ω per metre) carrying 13 mA it is about 1.6 millivolts per metre. Inside a lamp\'s filament or a heater it is thousands of times larger.'],
  }),
  polymer: (s, p) => {
    const P = POLYMERS[p || 'pe'];
    return {
      title: P.name, subtitle: p === 'pvc' ? '–(CH₂–CHCl)– repeated' : '–(CH₂–CH₂)– repeated', badge: 'Standard',
      what: p === 'pvc' ? 'Long zig-zag chains of carbon, each carbon also holding hydrogen, and every second carbon one chlorine atom instead of one hydrogen. Plasticisers (not drawn) sit between the chains and make it soft.' : 'Long zig-zag chains of carbon atoms, each also holding two hydrogen atoms. Thousands of carbons per chain, tangled like cooked spaghetti, partly crystalline.',
      why: 'Every electron is locked in a covalent bond between two atoms; none is free to move. So no current flows, however long the field acts.',
      facts: [['Relative permittivity', `${P.er} (Typical)`], ['Band gap', P.gap], ['Resistivity', P.rho], ['Used for', P.use]],
      space: 'Spacecraft wire is insulated with fluoropolymers (PTFE, ETFE) or polyimide: they hardly outgas in vacuum, stay flexible from about −65 °C to +200 °C, and resist atomic oxygen in low orbit better than PVC or PE (Typical, e.g. SAE AS22759 wire).',
    };
  },
  clouds: () => ({ title: 'Bound electron clouds', subtitle: 'they shift, they do not flow', badge: 'Illustrative', what: 'Each translucent sphere stands for the electrons around one carbon atom. Under the field they shift a little toward the positive side (drawn far larger than the real fraction of an atom\'s width).', why: 'This shift is polarisation. It stores energy (the wire pair is a small capacitor) and slows waves on the wire: the velocity factor of about 0.66 in the USB cable comes from it.' }),
};

export function levelInfo(level, s) {
  if (level !== 'atoms') return null;
  const ins = s.atoms?.station === 'ins';
  return {
    title: 'Level 5 · the atoms', subtitle: ins ? 'inside the insulation · 1 unit = 1 nm' : 'inside the metal · 1 unit = 1 nm', badge: 'Standard',
    what: ins ? 'A few chains of the insulating plastic, with the electron clouds of their atoms.' : 'A block of the metal seven cells long: its ions, trembling with heat, and its free electrons flying through.',
    why: ins ? 'Why one material conducts and the other does not comes down to this: free electrons, or none.' : 'This is what resistance really is: electrons losing the extra speed the field gave them, each time they scatter.',
    hint: ins ? 'Drag Field; switch between PE and PVC.' : 'Drag Temperature and Current; turn on "Drift, magnified" and "Impurities".',
    unitMM: 1e-6,
  };
}
