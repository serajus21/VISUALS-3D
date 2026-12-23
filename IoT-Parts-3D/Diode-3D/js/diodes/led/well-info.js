// Side-panel texts for Level 4, the quantum well.
const tryBox = (title, steps) => `<div class="try"><h3>Try it on your bench</h3><b>${title}</b><ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol></div>`;

export function levelInfo(level, s) {
  if (level !== 'well') return null;
  const w = s.wellSol?.();
  return {
    title: 'The quantum well',
    subtitle: 'a few nanometres of InGaN between GaN barriers',
    badge: 'Illustrative',
    what: 'A slice of InGaN about ten atomic layers thick, sandwiched between thicker layers of GaN. Indium narrows the band gap, so the slice is a trough in the conduction band (and an upturned trough in the valence band). Electrons and holes fall in and are held there, a few nanometres apart at most, so they meet often.',
    why: 'A trough this narrow is smaller than the electron\'s own wavelength, so the electron cannot have any energy it likes: only certain "levels" fit, as only certain notes fit on a guitar string. Its lowest level sits above the trough\'s floor. The photon\'s energy is therefore the gap plus the electron\'s level plus the hole\'s level. Two dials set the colour: the indium share (the depth) and the width.',
    deeper: [
      'Particle in a box: an electron of mass m in a box of width L can only have wavelengths that fit, so its lowest energy is about h² / (8 m L²) for an infinitely deep box. Halve the width and that energy quadruples. A real well is not infinitely deep: the wavefunction leaks a little into the barriers (drawn in the panel), which lowers the levels. The panel solves the finite well exactly.',
      'The hole is about seven times heavier than the electron in GaN (1.4 against 0.20 of an electron\'s free mass), so its levels lie much closer to the floor.',
      `Without any built-in field, the model needs about 25% indium for blue in a 2.5 nm well. Real blue LEDs use about 15 to 20%, because GaN crystals grown along their c-axis carry a strong built-in electric field (from their polar structure) that tilts each well and lowers the photon energy. This "quantum-confined Stark effect" is left out of the panel's sum and is why its colour is only Illustrative.`,
      'The electron-blocking layer (violet): electrons are light and fast, and some would shoot past the wells into the p-GaN, where they are wasted. A thin AlGaN layer with a higher conduction band turns them back, while holes pass.',
      'Efficiency (the lower chart): electrons and holes in the wells can be lost in three ways. At crystal defects (rate A·n, one carrier at a time), by making light (B·n², needs an electron and a hole), or in Auger collisions where three carriers meet and one is flung away with the energy as heat (C·n³). Because n³ grows fastest, the light share falls at high current: "droop".',
      w ? `Now: ${(w.r.iqe * 100).toFixed(0)} of every 100 electrons reaching the wells make a photon at ${w.S.mA.toFixed(1)} mA (model). How many of those photons escape the chip is the die level's escape-cone question.` : '',
    ].filter(Boolean),
    facts: [
      ['InGaN band gap', 'Eg(x) = 3.42(1−x) + 0.77x − 1.43x(1−x) eV (Standard, Wu et al. 2002)'],
      ['One monolayer along c', '0.259 nm (Standard, GaN c = 5.185 Å)'],
      ['Effective masses (GaN)', 'electron 0.20 m₀, heavy hole 1.4 m₀ (Standard, Ioffe)'],
      ['Band offset in Ec', '≈ 70% (Typical)'],
      ['ABC coefficients', 'A 10⁷ s⁻¹, B 2×10⁻¹¹ cm³/s, C 2×10⁻³⁰ cm⁶/s (Typical)'],
    ],
    html: tryBox('See droop with your own eyes (roughly)', [
      'Light a blue LED from pin 9 through 220 Ω with analogWrite, and point a light-dependent resistor (LDR) at it, read on A0 through a 10 kΩ divider (sketch: sketches/droop_ldr).',
      'Step the PWM duty from 10% to 100% and print the duty against the LDR reading.',
      'PWM switches the full current on and off, so the average light should rise in proportion to the duty: a straight line. Then repeat with a steady current set by resistors (1 kΩ, 470 Ω, 220 Ω, 100 Ω): light per milliampere falls slightly at the highest currents. That is droop and heating together; a hobby LDR cannot separate them, so treat it as a demonstration, not a measurement.',
    ]),
    hint: 'Drag the indium and width sliders and watch the levels and the colour; drag the current to see droop. Click a layer to read about it.',
    space: 'Quantum-well LEDs and laser diodes are the light sources of satellite optical links, such as the laser terminals linking Starlink satellites and ESA\'s European Data Relay System. Their wells are only nanometres thick, so a displaced atom inside one matters, but carriers there recombine within nanoseconds, before most defects can catch them. That is one reason well-based devices tolerate radiation better than old thick-junction LEDs (my inference from the NASA result on the junction level, not a measured claim).',
    unitMM: 1e-6,
  };
}

const T = {
  ngan: ['n-GaN', 'GaN doped with silicon: the source of electrons, arriving from below.'],
  barrier: ['GaN barrier', 'Plain GaN, with the wider gap. It separates the wells so that each holds its own carriers, and it is the wall of each trough. About 8 nm thick here.'],
  well: ['InGaN well', 'About 2.5 nm (ten monolayers) of InGaN. The pink dots stand for a sample of the indium atoms that replace gallium on the metal sites, at random (the arrangement is Illustrative). Indium clusters slightly in real wells, which helps trap carriers away from defects.'],
  ebl: ['p-AlGaN electron-blocking layer', 'About 20 nm in a full chip (2 nm drawn here to fit). Aluminium widens the gap and raises the conduction band, turning back electrons that overshoot the wells.'],
  pgan: ['p-GaN', 'GaN doped with magnesium: the source of holes, arriving from above.'],
};

export const PARTS = {
  wellLayer: (s, x) => ({
    title: x.name, subtitle: `${x.nm.toFixed(1)} nm · ${x.ml} monolayers`, badge: x.kind === 'well' ? 'Typical' : 'Illustrative',
    what: T[x.kind][1],
    why: x.kind === 'well' ? 'The well is where the electrons and holes are held together; its depth and width set the colour.' : 'Every layer around the wells exists to deliver one kind of carrier to them, or to keep the other kind from slipping past.',
    deeper: ['One monolayer = one plane of metal atoms and one plane of nitrogen atoms, 0.259 nm along the growth direction. The crystal level shows them as atoms.'],
    facts: [['Thickness', `${x.nm.toFixed(2)} nm`], ['Monolayers', String(x.ml)]],
  }),
};
