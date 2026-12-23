// Side-panel texts for Level 5, the crystal.
import { LAT } from './crystal.js';

const tryBox = (title, steps) => `<div class="try"><h3>Try it on your bench</h3><b>${title}</b><ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol></div>`;

export function levelInfo(level, s) {
  if (level !== 'crystal') return null;
  const gan = (s.crys?.lattice || 'gan') === 'gan';
  return {
    title: gan ? 'The crystal: wurtzite GaN' : 'The crystal: zincblende AlGaInP',
    subtitle: gan ? 'gallium and nitrogen, with indium in the well' : 'aluminium, gallium, indium and phosphorus',
    badge: 'Standard',
    what: gan
      ? `Gallium and nitrogen atoms in a hexagonal pattern called wurtzite, each atom bonded to four of the other kind in a small pyramid (a tetrahedron). The spacing is fixed by nature: a = ${LAT.gan.a} Å across, c = ${LAT.gan.c} Å up the growth direction. In the well, about one gallium site in five holds an indium atom instead.`
      : `Metal atoms (aluminium, gallium and indium, mixed at random) and phosphorus atoms in a cubic pattern called zincblende, the same as silicon's diamond pattern but with two kinds of atom. The cube is ${LAT.zb.a} Å on a side, chosen to match the GaAs substrate exactly: half the metal sites hold indium.`,
    why: 'Everything on the levels above comes from here. The bonds between the atoms set the band gap: an electron in the valence band is one held in a bond, an electron in the conduction band is one freed from it, and a hole is a bond missing an electron. Light is a freed electron dropping back into a broken bond, repairing it.',
    deeper: [
      'Why these atoms? Gallium has three outer electrons and nitrogen five: together they average four, like silicon, and form four bonds each. Smaller atoms hold their bonds tighter, so the gap is wider: GaN (small nitrogen) 3.4 eV, ultraviolet; GaAs (larger arsenic) 1.42 eV, infrared. Mixing in indium (a large atom) narrows GaN\'s gap toward blue and green.',
      'Dopants: silicon has four outer electrons. On a gallium site, which needs three, it has one to spare: that electron is so loosely held that room temperature frees it. Magnesium (two outer electrons) on a gallium site is one short: a hole. In GaN the magnesium holds its hole tightly (about 0.2 eV), so only about 1% of them are free at room temperature.',
      'The donor\'s electron orbits very widely: in GaN its orbit has a radius of about 2.4 nm (the hydrogen atom\'s 0.053 nm times the dielectric constant 8.9, divided by the effective mass 0.20), wider than this whole slab. The blue cloud is drawn smaller to fit.',
      'Magnesium and hydrogen: switch "As grown (H)" to see why p-type GaN was impossible until 1989.',
      'Count the dopants honestly: at 5 × 10¹⁸ per cm³ there is one dopant per several thousand atoms. The slab shows one of each so that you can find them.',
    ],
    facts: gan
      ? [['Structure', 'wurtzite (hexagonal)'], ['a · c', `${LAT.gan.a} · ${LAT.gan.c} Å (Standard, Ioffe)`], ['Ga–N bond', `${LAT.gan.bond} Å (Standard)`], ['Band gap GaN · InN', '3.4 · 0.77 eV (Standard)'], ['Dielectric constant', '8.9 (Standard, Ioffe)'], ['Mg acceptor depth', '≈ 0.2 eV (Typical)']]
      : [['Structure', 'zincblende (cubic)'], ['a', `${LAT.zb.a} Å, matched to GaAs (Standard)`], ['Metal–P bond', `${LAT.zb.bond.toFixed(2)} Å (derived: a√3/4)`], ['Active layer', '(Al₀.₃Ga₀.₇)₀.₅In₀.₅P (Typical)'], ['Cladding', '(Al₀.₇Ga₀.₃)₀.₅In₀.₅P (Typical)']],
    html: tryBox('Colour and voltage: Planck\'s constant at the bench', [
      'Wire each LED you have (red, yellow, green, blue) in turn: pin 9 → 10 kΩ → LED → GND, with A0 on the anode (sketch: sketches/planck).',
      'The sketch raises the voltage slowly and prints the LED voltage at which a tiny current (10 µA) begins.',
      'Plot that voltage against 1 / wavelength. The slope is h c / q; with c and q known, it gives Planck\'s constant h. Expect within about 20% of 6.63 × 10⁻³⁴ J·s: the turn-on voltage is not exactly the photon energy (heat helps the electrons over, and the blue LED\'s extra resistance and built-in fields add voltage).',
    ]),
    hint: 'Turn the crystal with the mouse. Click an element to read about it. The blue dot is an electron, the red ring a hole; watch them meet.',
    space: 'Gallium nitride\'s strong, short bonds make it hard to knock atoms out of place: it needs about 20 eV or more to displace an atom, more than gallium arsenide. That is one reason GaN transistors are attractive for satellite power amplifiers and radiation-tolerant power supplies (Typical; displacement energies quoted in the literature vary).',
    unitMM: 1e-7,
  };
}

const ATOM = {
  Ga: ['Gallium (Ga)', 'Three outer electrons. With nitrogen or phosphorus it makes the "III-V" semiconductors of LEDs. Discovered in 1875 by Lecoq de Boisbaudran, and named after France (Gallia).'],
  N: ['Nitrogen (N)', 'Five outer electrons; a small atom that holds its bonds tightly, which is why GaN\'s band gap is wide (3.4 eV).'],
  In: ['Indium (In)', 'A large atom from the same column as gallium. It sits on gallium sites and narrows the gap: about 20% gives blue, about 30% green. It is hard to add much more without the crystal becoming uneven (the "green gap").'],
  Al: ['Aluminium (Al)', 'Same column as gallium, but a smaller atom that widens the gap. More aluminium in the claddings makes the walls of the double heterostructure.'],
  P: ['Phosphorus (P)', 'Five outer electrons, like nitrogen but larger. With aluminium, gallium and indium it makes AlGaInP, the material of bright red, orange and yellow LEDs.'],
  Si: ['Silicon donor', 'Four outer electrons on a site that needs three: one spare electron, freed at room temperature. This is what makes the n-side n-type. In GaN it gives up its electron easily (about 0.02 to 0.03 eV binding, Typical).'],
  Mg: ['Magnesium acceptor', 'Two outer electrons on a site that needs three: one bond is short of an electron, a hole. It is the only practical p-type dopant for GaN, and holds its hole tightly (about 0.2 eV).'],
  Zn: ['Zinc acceptor', 'In AlGaInP the p-side is doped with zinc or magnesium; zinc has two outer electrons, one short of the three a metal site needs: a hole.'],
};

export const PARTS = {
  atom: (s, x) => ({
    title: ATOM[x.el][0], subtitle: x.n > 1 ? `${x.n} drawn here` : 'one atom', badge: 'Standard',
    what: ATOM[x.el][1],
    why: 'Each kind of atom is chosen for its number of outer electrons (which decides whether it bonds neatly, donates or accepts) and for its size (which sets the bond length and so the band gap).',
    deeper: x.el === 'Mg' ? ['Switch "As grown (H)" to see the hydrogen that disabled magnesium for decades.'] : [],
    facts: [['Atoms of this kind drawn', String(x.n)]],
  }),
  bonds: (s, x) => ({
    title: 'Bonds', subtitle: `${x.n} drawn`, badge: 'Standard',
    what: 'Each stick is a shared pair of electrons holding two atoms together. Every atom has four, pointing to the corners of a tetrahedron.',
    why: 'An electron in a bond is in the valence band; to conduct it must break free into the conduction band, at a cost of the band gap\'s energy. That cost is the colour of the LED.',
    deeper: [`Bond length here: ${x.lattice === 'gan' ? `${LAT.gan.bond} Å` : `${LAT.zb.bond.toFixed(2)} Å`}.`],
    facts: [],
  }),
  hydrogen: () => ({
    title: 'Hydrogen', subtitle: 'the hidden obstacle to blue LEDs', badge: 'Standard',
    what: 'A hydrogen atom from the growth gases (ammonia and hydrogen carrier gas) sits beside each magnesium, bonded to a neighbouring nitrogen.',
    why: 'It gives the magnesium the electron it lacked, so the hole disappears and the "p-type" layer does not conduct. Heating the wafer to about 700 °C in nitrogen drives the hydrogen out (Nakamura, 1992); an electron beam had done the same on a small scale (Amano and Akasaki, 1989).',
    deeper: ['This is one of the steps for which Akasaki, Amano and Nakamura shared the Nobel Prize in Physics in 2014.'],
    facts: [['Annealing', 'about 700 °C, nitrogen gas (Typical)']],
  }),
  region: (s, x) => ({
    title: { rn: 'The n-side', rw: x.lattice === 'gan' ? 'The InGaN well' : 'The active layer', rp: 'The p-side' }[x.id],
    subtitle: 'a few atomic layers of it', badge: 'Illustrative',
    what: { rn: 'Crystal with silicon donors: free electrons.', rw: 'The light-making layer: the narrower gap where electrons and holes meet.', rp: 'Crystal with acceptors: holes.' }[x.id],
    why: 'The regions differ only in a few atoms in thousands, yet that decides everything about how the current flows.',
    deeper: [], facts: [],
  }),
};
