// Build step 5: the two journeys ("One electron, to a photon in your eye" and "Why this colour?"),
// the guided tour, the history and the bench list, in one card docked at the left of the view
// (the same card as in the sister models). Numbers are derived in the text or listed in SOURCES.md.
import { HC_EVNM } from './shared/iv.js';

const badge = (b) => `<span class="badge ${b}">${b}</span>`;

const HISTORY = [
  { heading: '1 · 1907: a yellow glow from carborundum', html: `<p><b>H. J. Round</b>, working for Marconi in England, touched a crystal of silicon carbide (carborundum) with metal contacts, applied 10 to 110 volts and saw a yellowish light. He published a two-paragraph note in <i>Electrical World</i> and moved on. It was the first recorded electroluminescence from a solid. ${badge('Standard')}</p>` },
  { heading: '2 · The 1920s: Oleg Losev', html: `<p>In Russia, the self-taught radio engineer <b>Oleg Losev</b> studied the same glow from silicon carbide point contacts in detail, published a series of papers from 1924, and understood that it was not heat (incandescence) but something new. He died in the siege of Leningrad in 1942, and his work was largely forgotten for decades. ${badge('Standard')}</p>` },
  { heading: '3 · 1961–1962: infrared and visible', html: `<p>At Texas Instruments, <b>James Biard and Gary Pittman</b> found that gallium arsenide junctions emit infrared light (1961; patent granted 1966). In October 1962 <b>Nick Holonyak Jr.</b> at General Electric made the first visible LED and laser, red, from <b>GaAsP</b>, the material of this model's "older red" chip. ${badge('Standard')}</p><p>Holonyak predicted that LEDs would one day replace the light bulb.</p>` },
  { heading: '4 · 1963–1970: the double heterostructure', html: `<p><b>Herbert Kroemer</b> (1963) and <b>Zhores Alferov</b> proposed sandwiching a narrow-gap layer between wider-gap layers to trap carriers: the structure of your red AlGaInP chip, shown on the junction level. Alferov's group made room-temperature heterostructure lasers in 1970. They shared the <b>Nobel Prize in Physics in 2000</b>. ${badge('Standard')}</p>` },
  { heading: '5 · 1968–1990: indicator lights', html: `<p>Monsanto and Hewlett-Packard sold the first mass-produced red LEDs and numeric displays from 1968. <b>George Craford</b> (a student of Holonyak) made the first yellow LED in 1972. Through the 1980s and 1990s, AlGaAs and then AlGaInP (Hewlett-Packard, Toshiba) made red, orange and yellow LEDs bright enough for car tail lights and traffic signals. ${badge('Standard')}</p>` },
  { heading: '6 · 1986–1992: GaN, against the odds', html: `<p>Most laboratories gave up on gallium nitride: the crystals were full of flaws and p-type GaN seemed impossible. At Nagoya, <b>Isamu Akasaki and Hiroshi Amano</b> grew smooth GaN on sapphire with a thin AlN buffer (1986) and made the first p-type GaN with an electron beam (1989). At Nichia, <b>Shuji Nakamura</b> built his own growth reactor, found that heating drives out the hydrogen that disables magnesium (1992), and grew InGaN. ${badge('Standard')}</p><p>See the crystal level: switch "As grown (H)".</p>` },
  { heading: '7 · 1993–1996: blue, then white', html: `<p>Nichia announced a bright blue InGaN LED in <b>1993</b>, followed by green, the blue laser diode, and in <b>1996</b> the white LED: a blue die under the yellow Ce:YAG phosphor that you see in the package level. ${badge('Standard')}</p>` },
  { heading: '8 · 2014: the Nobel Prize', html: `<p>Akasaki, Amano and Nakamura received the <b>Nobel Prize in Physics 2014</b> "for the invention of efficient blue light-emitting diodes which has enabled bright and energy-saving white light sources". With red and green already available, blue completed the set; white LED lighting followed and now uses a fraction of the electricity of the bulbs it replaced. ${badge('Standard')}</p>` },
];

export function initJourney(app) {
  const { viewer, goTo, state, $, levelUI } = app;
  const card = $('card');
  let steps = [], idx = 0, title = '';

  function open(t, s) {
    title = t; steps = s; idx = 0;
    $('cardPrev').onclick = () => { if (idx > 0) { idx--; show(); } };
    $('cardNext').onclick = () => { if (idx < steps.length - 1) { idx++; show(); } else close(); };
    $('cardClose').onclick = close;
    card.classList.remove('hidden');
    document.documentElement.classList.add('carding');
    show();
  }
  function close() { card.classList.add('hidden'); document.documentElement.classList.remove('carding'); steps = []; levelUI.caption(0); }
  function show() {
    const s = steps[idx];
    $('cardTitle').textContent = title;
    $('cardStep').textContent = `${idx + 1} / ${steps.length}`;
    $('cardPrev').disabled = idx === 0;
    $('cardNext').textContent = idx === steps.length - 1 ? 'Finish' : 'Next ›';
    levelUI.caption(0);
    s.enter?.();
    $('cardBody').innerHTML = `<h4>${s.heading}</h4>${typeof s.html === 'function' ? s.html() : s.html}`;
    $('cardBody').scrollTop = 0;
  }
  const part = (id) => viewer.level.parts.find((p) => p.userData.part.id === id);
  const at = (level, sel, explode = 0) => {
    goTo(level);
    viewer.setExplode(explode, true);
    viewer.select(sel ? part(sel) || null : null);
  };
  const act = (id) => setTimeout(() => viewer.level?.act?.(id, levelUI), 300);
  const chip = (k) => { if (state.chip !== k) [...$('chipSwitch').children][['red', 'blue', 'white', 'gaasp'].indexOf(k)]?.click(); };
  const c = () => state.chipData;
  const isBlue = () => c().key === 'blue' || c().key === 'white';

  // ---------- Journey 1: one electron, from the ground rail to a photon in your eye ----------
  function journey() {
    open('➜ ONE ELECTRON', [
      { heading: '1 · The ground rail', enter: () => { state.circuit = { ...(state.circuit || {}), pin: 1, rIdx: 3, reversed: false, flow: 'elec' }; at('circuit', 'rails', 0); },
        html: () => `<p>Follow one electron. It starts in the ground rail of your breadboard and moves towards the LED, against the direction of "current": the blue dots show it.</p><p>How fast? At the circuit's ${((state.circuitSol?.i || 0.013) * 1000).toFixed(0)} mA, the electrons in a 22 AWG jumper drift at about <b>3 µm per second</b> (v = I / nqA), several hundred times slower than a garden snail. The 5 cm from the rail to the LED would take it about <b>four and a half hours</b>. ${badge('Typical')}</p><p>Yet the LED lights at once: the push (the electric field) travels along the wire at a large fraction of the speed of light, and every electron already in the loop starts moving together, like water in a full pipe.</p>` },
      { heading: '2 · A spring clip and the cathode leg', enter: () => at('circuit', 'cathode', 0.35),
        html: '<p>From the rail through a jumper into a breadboard clip, then into the LED\'s shorter leg, the cathode. Electrons enter the LED at its cathode (−) and leave at its anode (+).</p>' },
      { heading: '3 · Into the package', enter: () => at('package', 'anvil', 0),
        html: () => `<p>Up the cathode lead to the anvil and its reflector cup. ${isBlue() && state.blueSub !== 'sic' ? 'This die sits on insulating sapphire, so the electron cannot enter from below: it takes the second gold wire from the cup\'s rim to the n-pad on top of the die.' : 'The die sits in the cup on conducting silver-filled glue: the electron passes through the glue into the die\'s underside.'}</p>` },
      { heading: '4 · Into the die', enter: () => { state.dieS = { ...(state.dieS || {}), show: 'current' }; at('die', null, 0); },
        html: () => `<p>${isBlue() && state.blueSub !== 'sic' ? 'Through the n-pad into the n-GaN, then sideways under the mesa: n-GaN is the layer that spreads electrons across the chip.' : 'Up through the substrate into the n-type cladding.'} Distances here are micrometres: ${c().key === 'red' ? 'the GaAs substrate is 250 µm thick' : 'the n-GaN is about 3 µm thick'}. The red dots show conventional current, the opposite way.</p>` },
      { heading: '5 · Over the barrier', enter: () => { at('junction', null, 0.6); act('fwd'); },
        html: () => `<p>At the junction the n-side's electrons face a barrier. The forward bias (about ${c().vfTyp} V) has lowered it, so our electron, with a little thermal energy, gets over. Watch the blue dots roll into the middle of the band diagram.</p>` },
      { heading: '6 · Caught in a well', enter: () => at(isBlue() ? 'well' : 'junction', null, 0),
        html: () => (isBlue() ? '<p>It falls into an InGaN quantum well about 2.5 nm deep, losing a little energy to the crystal as vibration. Capture takes about a picosecond (10⁻¹² s). Inside, it can only sit on one of the allowed levels shown in the panel. ' + badge('Typical') + '</p>' : '<p>In this red chip it drops into the 0.5 µm active layer of the double heterostructure, trapped between the wider-gap claddings. Capture takes about a picosecond (10⁻¹² s). ' + badge('Typical') + '</p>') },
      { heading: '7 · It meets a hole', enter: () => at('crystal', null, 0),
        html: '<p>A hole arrives from the p-side: a bond somewhere missing an electron. After a few nanoseconds (10⁻⁹ s) of wandering, our electron drops into it, repairing the bond. ' + badge('Typical') + '</p><p>Most of the time (in a good chip) its energy leaves as one photon. Sometimes, at a defect, it shakes the atoms instead: heat. The junction level\'s act 5 shows the difference.</p>' },
      { heading: '8 · The photon escapes the chip', enter: () => { state.dieS = { ...(state.dieS || {}), show: 'cone' }; at('die', null, 0); },
        html: () => `<p>The photon carries ${c().eg.toFixed(2)} eV, a wavelength of ${Math.round(HC_EVNM / c().eg)} nm. It crosses the chip at the speed of light divided by the refractive index (about 2.5 to 3.3): 100 µm in under a picosecond.</p><p>Only if it reaches the surface inside the escape cone (shown) does it leave at once; otherwise it is reflected back and tries again, or is absorbed.</p>` },
      { heading: '9 · Cup, lens and out', enter: () => { state.pkg = { ...(state.pkg || {}), rays: true, lit: true }; at('package', null, 0); },
        html: '<p>If it left the chip sideways, the cup reflects it upwards. Crossing about 5 mm of epoxy takes some 25 ps; the dome bends it towards the axis, and it leaves into the air.</p>' },
      { heading: '10 · Your eye', enter: () => at('circuit', 'led', 0),
        html: () => `<p>Half a metre to your eye: about 1.7 nanoseconds. A cone cell in your retina absorbs it, and a molecule there (retinal) changes shape: the first step of seeing ${c().key === 'white' ? 'white' : c().key === 'blue' ? 'blue' : 'red'}.</p><p>Hours of crawling through copper; nanoseconds of light. The LED is where one becomes the other. ${badge('Typical')}</p>` },
    ]);
  }

  // ---------- Journey 2: why this colour? ----------
  function colour() {
    const forChip = (k, n) => [
      { heading: `${n}a · ${k === 'red' ? 'Red' : 'Blue'}: the atoms`, enter: () => { chip(k); state.crys = { ...(state.crys || {}), lattice: k === 'red' ? 'zb' : 'gan', hydrogen: false }; at('crystal', null, 0); },
        html: k === 'red' ? '<p>Aluminium, gallium, indium and phosphorus. Phosphorus is a fairly large atom, so the bonds are long and comparatively weak.</p>' : '<p>Gallium and nitrogen: nitrogen is a small atom, so the bonds are short and strong. Indium, mixed into the well, lengthens some of them.</p>' },
      { heading: `${n}b · The band gap`, enter: () => { at('junction', null, 0.6); act('fwd'); },
        html: () => `<p>The energy needed to break an electron free from a bond is the band gap: about ${state.chipData.eg.toFixed(2)} eV here. Weaker bonds, smaller gap. In the band diagram it is the distance between the two coloured lines in the middle region.</p>` },
      { heading: `${n}c · E = hc / λ`, enter: () => at(k === 'red' ? 'junction' : 'well', null, 0),
        html: () => `<p>The photon takes the energy the electron gives up: E ≈ the gap (plus, in a well, the small level energies). Its wavelength follows from Planck: λ = hc / E, or in handy units <b>λ (nm) = 1239.84 / E (eV)</b>.</p><p>${state.chipData.eg.toFixed(2)} eV → <b>${Math.round(HC_EVNM / state.chipData.eg)} nm</b>.</p>` },
      { heading: `${n}d · The colour you see`, enter: () => at('circuit', 'led', 0),
        html: () => `<p>${k === 'red' ? 'Around 630 to 640 nm your eye\'s long-wavelength cones respond strongly and the others hardly at all: red.' : 'Around 465 nm the short-wavelength cones respond most: blue.'} The datasheet gives a peak of ${state.chipData.peakNm} nm and a dominant wavelength (the colour a person matches it to) of ${state.chipData.domNm} nm. ${badge('Standard')}</p>` },
    ];
    open('◐ WHY THIS COLOUR?', [
      ...forChip('red', 1),
      ...forChip('blue', 2),
      { heading: '3 · White: blue plus yellow', enter: () => { chip('white'); at('package', 'phosphor', 0); },
        html: '<p>There is no white band gap. A white LED is the blue die under a yellow phosphor (Ce:YAG). The phosphor absorbs some blue photons and re-emits each as a lower-energy yellow one (about 550 nm), losing the difference as heat. Some blue passes through. Blue plus yellow stimulate all three kinds of cone, and the brain reports white. ' + badge('Typical') + '</p>' },
    ]);
  }

  // ---------- Guided tour ----------
  function tour() {
    open('TOUR', [
      { heading: 'The circuit', enter: () => at('circuit', null, 0), html: '<p>Your bench: Uno pin 13, a resistor, the LED, ground. The panel solves the current from the LED\'s real curve. Try "No resistor" (shown, not recommended) and "Turned round".</p>' },
      { heading: 'Inside the breadboard', enter: () => at('circuit', 'clips', 0.6), html: '<p>Exploded: the spring clips that join each column of five holes, and the long rails. The tinted ones carry your current.</p>' },
      { heading: 'The 5 mm package', enter: () => at('package', null, 0), html: '<p>Lens, anvil and cup, post, die and gold wire. Show the rays and compare a clear and a diffused lens.</p>' },
      { heading: 'The package, apart', enter: () => at('package', null, 1), html: '<p>The lens lifted off; the die and wire raised out of the cup.</p>' },
      { heading: 'The die', enter: () => at('die', null, 0), html: '<p>The real layer stack in micrometres. Current spreading, the escape cone, true scale. For blue, compare sapphire (two wires) with SiC (one).</p>' },
      { heading: 'The junction', enter: () => { at('junction', null, 0.6); act('forms'); }, html: '<p>The centrepiece: the band diagram, the I-V curve and the bias slider. Five acts in the side panel; this is act 1, the junction forming.</p>' },
      { heading: 'Quantum wells', enter: () => at('well', null, 0), html: '<p>Ten atomic layers of InGaN. Change the indium and the width and watch the levels and the colour move; drag the current to see droop.</p>' },
      { heading: 'The crystal', enter: () => at('crystal', null, 0), html: '<p>Atoms and bonds, a silicon donor and a magnesium acceptor, and an electron meeting a hole. Switch "As grown (H)" for the story of p-type GaN.</p>' },
      { heading: 'Try it on your bench', enter: () => at('circuit', null, 0), html: benchHtml },
      { heading: 'And next', enter: () => at('circuit', null, 0), html: '<p>The two journeys at the top (➜ One electron, ◐ Why this colour?), the History (❦), and the Space notes (✦, key P) on every level. The zener and laser diodes will join later, on the same junction.</p>' },
    ]);
  }
  function history() { open('HISTORY', HISTORY); }
  return { journey, colour, tour, history };
}

export const benchHtml = `<p>Five experiments for your Uno, each with a sketch in the <code>sketches/</code> folder (open the folder in the Arduino IDE). All are safe with the resistors named.</p>
<ol>
<li><b>Forward voltage and colour</b>: multimeter in diode mode across red and blue LEDs; compare with 1239.84 / λ. (Circuit level.)</li>
<li><b>Your LED's I-V curve</b>: <code>iv_curve</code>, pin 9 → 10 kΩ → LED, A0 on the anode. (Junction level.)</li>
<li><b>Planck's constant</b>: <code>planck</code>, the turn-on voltage of several colours. (Crystal level.)</li>
<li><b>An LED as a light sensor</b>: <code>led_sensor</code>, reverse-charge the junction and time its discharge. (Die level.)</li>
<li><b>PWM brightness</b>: <code>pwm_breathe</code>, analogWrite on pin 9 (Timer1 in ArduinoUno-3D). (Circuit level.)</li>
</ol><p>Also: <code>droop_ldr</code> (quantum-well level), a rough look at droop with a light-dependent resistor.</p>`;
