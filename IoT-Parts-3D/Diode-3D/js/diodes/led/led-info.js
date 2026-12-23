// Side-panel texts for Level 1 (the 5 mm package) and Level 2 (the die).
// Every figure has a badge; sources are listed in SOURCES.md (step 2).
import { DIES, INSIDE, dieFor } from './data.js';
import { fmtUm } from './stack.js';

const deg = (r) => `${(r * 180 / Math.PI).toFixed(1)}°`;
const tryBox = (title, steps) => `<div class="try"><h3>Try it on your bench</h3><b>${title}</b><ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol></div>`;
// Escape cone: light can leave a flat surface only within the critical angle asin(n_out / n_in).
// The share of light from a point that falls inside one such cone is (1 - cos θc) / 2.
export const cone = (nIn, nOut) => { const t = Math.asin(Math.min(1, nOut / nIn)); return { t, share: (1 - Math.cos(t)) / 2 }; };
const pct = (x) => `${(x * 100).toFixed(1)}%`;

export function levelInfo(level, s) {
  const c = s.chipData;
  const D = DIES[dieFor(c.key, s.blueSub)];
  if (level === 'package') {
    return {
      title: 'Inside the 5 mm LED',
      subtitle: `${c.short} · T-1¾ package, 5.0 mm × 8.6 mm`,
      badge: 'Typical',
      what: 'Two metal leads cast into a block of clear epoxy. The cathode lead ends in a broad "anvil" whose top is a small polished bowl, the reflector cup. The die, a crystal smaller than a grain of salt, is glued into the bottom of the cup. A gold wire thinner than a hair joins the top of the die to the anode lead\'s "post". The epoxy\'s rounded top is a lens.',
      why: 'Every piece answers a need. The leads carry current in and heat out. The cup catches the light that leaves the die sideways and turns it forward. The wire reaches the die\'s top contact without shading much of it. The epoxy holds the wire still, keeps out moisture, and, being denser than air optically, helps light escape from the die; its dome then shapes the beam.',
      deeper: [
        `Light at the dome: epoxy has a refractive index of about ${INSIDE.epoxyN}. A ray meeting the epoxy-to-air surface more steeply than ${deg(Math.asin(1 / INSIDE.epoxyN))} from the surface's perpendicular cannot leave: it is reflected back inside (total internal reflection). The dome is curved so that rays from the die meet it nearly head-on, and leave.`,
        'Show the rays (panel at the top left) and compare a clear lens with a diffused one. The clear lens gives the narrow beam of the datasheet\'s viewing angle; the diffused one spreads the same light evenly.',
        'Explode (E) to lift the lens away and raise the die and wire out of the cup. Section (S) cuts the LED in half, as in a microscope photograph of a sawn LED.',
        D.pPad ? 'This blue die sits on sapphire, which does not conduct, so it needs two wires: one to each contact on its top. Switch to "SiC · 1 wire" to see the other way of making blue LEDs.' : 'This die conducts through its substrate: the current enters by the wire at the top and leaves through the glue into the cup, so one wire is enough.',
        'Double-click the die to go inside it.',
      ],
      facts: [
        ['Lens diameter · height', '5.0 mm · 8.6 mm (Standard, datasheet drawing)'],
        ['Lead pitch · section', '2.54 mm · 0.5 mm square (Standard)'],
        ['Epoxy refractive index', `${INSIDE.epoxyN} (Standard)`],
        ['Bond wire', '25 µm gold (Typical)'],
        ['Die', `${D.w} × ${D.d} µm (${D.badge})`],
        ['Viewing angle 2θ½', `${c.angle}° (Standard, ${c.ref})`],
      ],
      html: tryBox('Look inside a real LED', [
        'Hold a clear 5 mm LED against a bright window and look through the side with a magnifying glass, or your phone\'s camera at its closest focus.',
        'Find the broad anvil and the thin post. Check which leg the anvil belongs to: usually the shorter (cathode) leg, on the side of the flat.',
        'Look for the tiny square die in the cup and the gold hairline arching from it to the post. A blue or white LED may show two wires.',
        'Light it through 1 kΩ from your Uno (about 3 mA) and look again: the die alone glows; the cup and lens merely redirect its light.',
      ]),
      hint: 'Click any part. Use Explode to separate them, X-ray to see through the lens, and the panel at the top left for the light rays.',
      space: 'Epoxy darkens (turns yellow-brown) under ultraviolet light, heat and radiation, absorbing more of the LED\'s own light over the years. This is one reason spacecraft use LEDs in silicone or glass packages, screened by tests such as those in ESA\'s ESCC and NASA\'s parts programmes. The bond wire is another concern: launch vibration and thousands of heating and cooling cycles can fatigue it, so wire loops are shaped and tested for exactly that.',
    };
  }
  if (level === 'die') {
    const air = cone(D.nChip, 1.0), epx = cone(D.nChip, INSIDE.epoxyN);
    return {
      title: D.title,
      subtitle: `${D.w} × ${D.d} µm · ${D.wires === 2 ? 'two wires' : 'one wire'} · ${D.contacts}`,
      badge: D.badge,
      what: `A slab of crystal grown layer upon layer on a substrate. From the bottom: ${D.layers.map((l) => `${l.name} (${fmtUm(l.t)})`).join(', ')}. Light is made only in one of them, the ${D.layers.find((l) => l.active).name}; every other layer exists to bring current to it, or to let its light out.`,
      why: 'To make light, electrons must arrive from one side and holes from the other and meet in a thin region. So the chip needs an n-type layer (full of free electrons), a p-type layer (full of holes), the light-making layer between them, and contacts on both. The substrate is the crystal the layers were grown on: it gives them a template of atoms to follow.',
      deeper: [
        'The thin layers are drawn stretched so that you can see them (switch to "True scale" in the panel to see the honest proportions). Every label gives the true thickness.',
        `Escape cone: the chip's refractive index is about ${D.nChip}, so light from the active region can leave its top surface only within ${deg(epx.t)} of the perpendicular into epoxy, or ${deg(air.t)} into air. That cone holds only ${pct(epx.share)} of the light (${pct(air.share)} into air), ignoring reflections at the surface. The rest is reflected back inside and must find another way out, or be absorbed. Show the cone in the panel.`,
        'Current spreading: the light comes from where the current flows. Show the current in the panel to see why the top layer must conduct sideways.',
        'Double-click any layer near the middle to go down to the junction, where the light is made.',
      ],
      facts: [
        ['Size', `${D.w} × ${D.d} µm${D.wBottom ? ` (bottom ${D.wBottom} µm)` : ''}`],
        ['Contacts', D.contacts],
        ['Refractive index (chip)', `≈ ${D.nChip} (Typical)`],
        ['Critical angle into epoxy · air', `${deg(epx.t)} · ${deg(air.t)}`],
        ['Light inside one cone (epoxy)', `${pct(epx.share)} (derived)`],
      ],
      html: tryBox('An LED as a light sensor (sketch: sketches/led_sensor)', [
        'Connect the LED\'s anode to pin 2 and its cathode, through 220 Ω, to pin 3. No other parts.',
        'The sketch first lights it briefly (pin 2 HIGH, pin 3 LOW), then turns it round (pin 3 HIGH, pin 2 LOW), charging the junction\'s tiny capacitance (a few tens of picofarads) like a capacitor.',
        'Then pin 3 becomes an input and the sketch times how long the charge takes to leak away. Light falling on the active layer frees electron-hole pairs that discharge it: the brighter the room, the shorter the time.',
        'Cover the LED with your finger and the time grows from milliseconds to much longer. The same layer that makes light can detect it: an LED is a weak photodiode, sensitive mainly to colours at or above its own photon energy.',
      ]),
      hint: 'Click a layer to read about it. The panel at the top left shows the current, the escape cone, and true scale.',
      space: 'Radiation damages the crystal itself: fast protons and neutrons knock atoms out of place, and each displaced atom is a defect where electrons and holes can meet without making light. LEDs therefore grow dimmer in orbit. NASA JPL tests (Johnston and Rax) found that double-heterojunction LEDs degrade at least ten times less than older diffused (homojunction) LEDs under the same proton dose: the trapped carriers meet each other before a defect can catch them. How quantum-well blue LEDs compare is outside that study.',
      unitMM: 0.001,
    };
  }
  return null;
}

// ---------- Layer texts, by die and layer ----------
const LAYER = {
  'red.sub': ['The crystal the layers were grown on. AlGaInP of the right recipe, (Al,Ga)₀.₅In₀.₅P, has exactly the same atom spacing as gallium arsenide, so its layers grow on GaAs almost without flaws.', 'The price: GaAs has a band gap of 1.42 eV, smaller than the red photon\'s 1.94 eV, so it absorbs every red photon that heads downwards. Roughly half the light is lost here. The best red chips (since Hewlett-Packard\'s work in the 1990s) remove the GaAs and replace it with transparent GaP or a mirror.'],
  'red.ncl': ['The n-type cladding: AlGaInP with more aluminium, giving a wider band gap than the active layer. It supplies electrons.', 'Its wider gap makes a wall that the electrons and holes in the active layer cannot climb. They are trapped together and meet far more often: this is the "double heterostructure" (Kroemer and Alferov, Nobel Prize 2000).'],
  'red.act': ['The active layer, where the light is made: AlGaInP with less aluminium, whose band gap (about 1.9 eV) sets the colour, about 640 nm.', 'Electrons from below and holes from above meet here; each meeting can release one photon. Its thickness, a fraction of a micrometre, is a compromise between trapping carriers well and holding enough of them.'],
  'red.pcl': ['The p-type cladding: wide-gap AlGaInP doped with zinc or magnesium, supplying holes.', 'It is the second wall of the double heterostructure.'],
  'red.win': ['A thick layer of p-type gallium phosphide, the "window". GaP\'s band gap (2.26 eV) is wider than the red photon\'s energy, so it is transparent to the light.', 'AlGaInP conducts poorly sideways, so without the window the current would flow straight down under the opaque pad, and the light would be made exactly where the pad hides it. Ten micrometres of GaP spreads the current across the chip (Hewlett-Packard patent US 5,359,209, 1994).'],
  'blueSapphire.sub': ['Sapphire: crystalline aluminium oxide, transparent and electrically insulating. GaN is grown on it at about 1000 °C.', 'There was no affordable GaN crystal to grow on, and sapphire survives the heat and the chemistry. Its atoms are about 16% out of step with GaN\'s (Typical), which leaves a hundred million or more dislocations per square centimetre, yet InGaN still glows brightly: one of the surprises of blue LEDs. Because sapphire does not conduct, both contacts must be on top.'],
  'blueSapphire.buf': ['Undoped GaN grown over a thin, low-temperature "buffer" that absorbs the mismatch with sapphire.', 'The low-temperature buffer (Amano and Akasaki, 1986, with AlN; Nakamura, 1991, with GaN) was the step that first made smooth GaN films possible.'],
  'blueSapphire.n': ['GaN doped with silicon: each silicon atom on a gallium site gives one spare electron. It supplies the electrons and carries the current sideways to the n-pad.', 'It is thicker than the p-side because it must also be a sideways wire: current enters it under the mesa and travels across to the n-contact step.'],
  'blueSapphire.mqw': ['Multiple quantum wells: here eight very thin layers of InGaN (about 2.5 nm each), separated by GaN barriers (about 8 nm). The light is made in the wells.', 'Indium narrows GaN\'s band gap; about 20% indium gives blue (about 2.7 eV). The wells are so thin that electrons are confined in them like marbles in a groove, which makes them meet holes efficiently. The quantum well level (step 4) opens them up.'],
  'blueSapphire.ebl': ['An electron-blocking layer of AlGaN, with a wider band gap than GaN.', 'Electrons are much more mobile than holes and tend to overshoot the wells into the p-side, where their energy is wasted. This thin wall turns them back.'],
  'blueSapphire.p': ['GaN doped with magnesium, supplying holes. It is thin because it conducts badly.', 'Magnesium holds its hole tightly, so only about 1% of the magnesium atoms free a hole at room temperature, and holes move slowly. For decades p-type GaN could not be made at all: hydrogen from the growth gas bonded to the magnesium. Amano and Akasaki (1989) and Nakamura (1992) found how to free it; Nobel Prize 2014.'],
  'blueSapphire.ito': ['Indium tin oxide, a transparent conductor (the same material that makes phone screens touch-sensitive).', 'p-GaN cannot spread current sideways, so this thin film covers the whole mesa and spreads it, while letting the light through.'],
  'blueSiC.sub': ['Silicon carbide, a hard crystal that conducts electricity. Cree grew its blue LEDs on SiC.', 'Because SiC conducts, the current can flow straight down through the chip to a contact on its underside, so only one wire is needed. The substrate is shaped (wide on top, narrow below) so that light reaching its slanted sides escapes (Cree UT190 datasheet). SiC is far costlier than sapphire.'],
  'blueSiC.n': ['n-type GaN (silicon-doped), supplying electrons.', 'The detailed recipe of this chip is not published; the layer thicknesses here are Illustrative.'],
  'blueSiC.mqw': ['InGaN quantum wells, where the light is made, as in the sapphire chip.', 'Same physics as the sapphire chip; only the substrate and contacts differ.'],
  'blueSiC.p': ['p-type GaN (magnesium-doped), supplying holes.', 'Under the top pad, a metal contact covers it.'],
  'gaasp.sub': ['Gallium phosphide, transparent to red light. The older red LEDs were grown on it.', 'GaAsP\'s atom spacing does not match GaP, so the layers above are graded slowly from one to the other.'],
  'gaasp.grade': ['A layer whose phosphorus share changes gradually from the GaP below to the GaAsP above.', 'Changing slowly lets the crystal adjust its spacing without too many flaws.'],
  'gaasp.n': ['n-type GaAsP. Its arsenic-to-phosphorus ratio sets the band gap, and so the colour.', 'GaAsP is near the point where the band gap stops being "direct", so it makes light less efficiently than AlGaInP. This is why these older red LEDs are dimmer at the same current.'],
  'gaasp.p': ['A p-type region made by diffusing zinc into the top of the n-type layer.', 'The junction is simply where the zinc stops: a "homojunction", the same material on both sides, with no walls to trap the carriers. Compare it with the double heterostructure on the junction level.'],
};

export const PARTS = {
  // ---------- Package level ----------
  lens: (s) => ({
    title: 'Epoxy lens and body', subtitle: `${s.chipData.lensClear ? 'water-clear' : 'diffused'} epoxy · n ≈ ${INSIDE.epoxyN}`, badge: 'Typical',
    what: 'The whole LED is cast in epoxy resin, which sets hard and clear. Its top is a hemisphere 5 mm across; at the bottom a flange, 5.8 mm across, rests on the board.',
    why: 'Epoxy does three jobs: it protects the die and the delicate wire from moisture and knocks, it helps light leave the die (the step from the die\'s refractive index to epoxy\'s 1.5 is smaller than to air\'s 1.0, so more light escapes), and its dome works as a lens. A diffused lens adds tiny particles that scatter the light for a wide, even glow.',
    deeper: [`Light can leave epoxy into air only within ${deg(Math.asin(1 / INSIDE.epoxyN))} of the surface's perpendicular. The domed top meets the rays from the die nearly head-on, so they escape.`, 'High-power LEDs use silicone instead: epoxy yellows under heat and blue or ultraviolet light.'],
    facts: [['Diameter · height', '5.0 mm · 8.6 mm (Standard)'], ['Flange', '5.8 mm, 1.0 mm thick (Typical)'], ['Refractive index', `${INSIDE.epoxyN} (Standard)`]],
  }),
  flat: () => ({
    title: 'The flat', subtitle: 'marks the cathode', badge: 'Standard',
    what: 'A flat edge moulded into the round flange, on the cathode side.',
    why: 'Once the legs are trimmed you can no longer tell the long one from the short one. The flat still tells you which way round the LED goes.',
    deeper: ['Many datasheets also show the anvil on the cathode side, but this is not a rule: trust the flat and the datasheet.'],
    facts: [['Side', 'cathode (−)']],
  }),
  anvil: () => ({
    title: 'Cathode lead, anvil and cup', subtitle: 'the die\'s seat, its mirror and its heat path', badge: 'Typical',
    what: 'The cathode lead widens at its top into a flat paddle, the "anvil". Pressed into its top is a polished conical bowl, the reflector cup, about 1.5 mm across. The die is glued in the bottom of the cup.',
    why: 'Light leaves the die in every direction, much of it sideways. The cup\'s silvered walls send that light upwards into the lens. The broad metal also carries the die\'s heat out through the leg into the board.',
    deeper: ['Lead frames are stamped from strip metal (steel or copper alloy), then silver-plated so that the cup reflects well (Typical; makers differ).', 'Show the rays: the rays from the die\'s sides strike the cup wall and turn upwards.'],
    facts: [['Cup', `${(INSIDE.cupR1 * 2).toFixed(2)} mm across, ${INSIDE.cupDepth} mm deep (Typical)`], ['Lead section', '0.5 mm square (Standard)']],
  }),
  post: () => ({
    title: 'Anode lead and post', subtitle: 'the longer leg', badge: 'Typical',
    what: 'The anode lead ends in a small "post" a little below the top of the cup. The bond wire lands on it.',
    why: 'The anode (+) must reach the top of the die, but a metal strip over the die would block its light. A wire is the smallest possible shadow.',
    deeper: ['The anode leg is made longer so that you can find it before the legs are cut.'],
    facts: [['Leg length (as sold)', 'about 25 mm (Typical)'], ['Section', '0.5 mm square (Standard)']],
  }),
  attach: (s, x) => {
    const D = DIES[x.dieKey];
    return {
      title: D.backMetal ? 'Die attach: silver-filled epoxy' : 'Die attach: clear epoxy', subtitle: 'the glue under the die', badge: 'Typical',
      what: D.backMetal ? 'A thin layer of epoxy loaded with silver flakes, which glues the die into the cup and conducts.' : 'A thin layer of epoxy glue under the die. It need not conduct, because this die\'s substrate (sapphire) is an insulator and both its contacts are on top.',
      why: D.backMetal ? 'This die\'s second contact is its whole underside, so the glue itself is part of the circuit: current leaves the die through it into the cathode. It also carries the die\'s heat away.' : 'It holds the die and carries a little heat. A white or reflective glue is often used, so that light heading down is sent back up.',
      deeper: ['The glue is cured in an oven before the wire is bonded.'],
      facts: [['Thickness', 'about 10 to 20 µm (Typical)']],
    };
  },
  pkgDie: (s, x) => {
    const D = DIES[x.dieKey];
    return {
      title: 'The die (LED chip)', subtitle: `${D.title} · ${D.w} × ${D.d} µm`, badge: D.badge,
      what: `The part that makes the light: a crystal ${D.w} × ${D.d} µm, about ${(D.layers.reduce((a, l) => a + l.t, 0)).toFixed(0)} µm thick, sawn from a wafer that held tens of thousands of them.`,
      why: 'Everything else in the package exists to bring current to this crystal and to let its light out.',
      deeper: [`Contacts: ${D.contacts}.`, 'Double-click it to go inside.'],
      facts: [['Size', `${D.w} × ${D.d} µm`], ['Wires', String(D.wires)]],
    };
  },
  pkgWire: (s, x) => {
    const D = DIES[x.dieKey];
    return {
      title: D.wires === 2 ? 'Two gold bond wires' : 'Gold bond wire', subtitle: '25 µm across: a third of a human hair', badge: 'Typical',
      what: D.wires === 2 ? 'One wire joins the p-pad to the post (anode); the other joins the n-pad to the rim of the cup (cathode).' : 'A gold wire from the pad on top of the die to the post (anode).',
      why: 'The top contact must be reached without covering the die. The wire is made in about a tenth of a second by a bonding machine: an electric spark melts the wire\'s tip into a ball, which is pressed onto the pad with heat and ultrasound (a "ball bond"); the wire is then drawn in a loop to the post and pressed flat there (a "stitch bond").',
      deeper: ['Gold does not tarnish and bends without cracking. Many chips now use copper to save cost, but LEDs still widely use gold.', 'The loop is shaped so that the epoxy\'s expansion when warm does not snap it: a broken wire is a classic cause of an LED that flickers when tapped.'],
      facts: [['Diameter', '25 µm (Typical)'], ['Ball', 'about 60 µm (Typical)']],
    };
  },
  pkgPhosphor: () => ({
    title: 'Phosphor', subtitle: 'cerium-doped YAG powder in silicone or epoxy', badge: 'Typical',
    what: 'A yellow paste of phosphor powder, Y₃Al₅O₁₂:Ce³⁺, filling the cup over a blue die.',
    why: 'There is no white-light semiconductor. The phosphor absorbs part of the blue light (around 450 to 460 nm) and re-emits it as a broad yellow band (peak about 550 nm). Our eyes see the leftover blue plus the yellow as white.',
    deeper: ['Each conversion wastes energy: a 455 nm photon carries 2.72 eV, a 550 nm photon 2.25 eV, so about 17% of the absorbed energy becomes heat in the phosphor (derived).', 'The phosphor was first described by Blasse and Bril in 1967; Nichia combined it with its blue LED in 1996 to make the first white LEDs.'],
    facts: [['Absorbs', '≈ 450 to 460 nm (Typical)'], ['Emits', 'peak ≈ 550 nm, broad to 650 nm (Typical)']],
  }),

  // ---------- Die level ----------
  dieLayer: (s, x) => {
    const D = DIES[x.dieKey];
    const L = D.layers.find((l) => l.id === x.layer);
    const t = LAYER[`${x.dieKey}.${x.layer}`] || LAYER[`blueSapphire.${x.layer}`] || ['', ''];
    return {
      title: L.name, subtitle: `${fmtUm(L.t)} thick${L.note ? ` · ${L.note}` : ''}`, badge: L.badge,
      what: t[0], why: t[1],
      deeper: L.active ? ['This is where the light is made. Double-click it to go down to the junction.'] : [],
      facts: [['True thickness', fmtUm(L.t)], ['In the die', D.title]],
    };
  },
  diePad: (s, x) => ({
    title: DIES[x.dieKey].pPad ? 'p-contact pad (anode, +)' : 'Top contact pad (anode, +)', subtitle: 'gold on top of a thin contact metal', badge: 'Typical',
    what: 'A round pad of metal where the bond wire is attached. Beneath the gold, a thin layer of another metal makes good electrical contact with the semiconductor.',
    why: 'Gold bonds well to gold wire but touches a semiconductor badly; so pads are a stack of metals, each chosen for one job. The pad is opaque: light made directly beneath it is lost, which is one reason the current is spread away from it.',
    deeper: [`Diameter here: ${DIES[x.dieKey].topPad?.d || DIES[x.dieKey].pPad.d} µm.`],
    facts: [['Diameter', `${DIES[x.dieKey].topPad?.d || DIES[x.dieKey].pPad.d} µm`]],
  }),
  dieNPad: (s, x) => ({
    title: 'n-contact pad (cathode, −)', subtitle: 'on the etched step', badge: 'Standard',
    what: 'A pad sitting on the n-GaN, where the layers above have been etched away (the "mesa" step).',
    why: 'Sapphire does not conduct, so the n-side cannot be reached from below. A corner of the chip is etched down through the p-GaN and the wells to expose the n-GaN, and the second contact is made there. That costs some light-making area, and needs a second wire.',
    deeper: ['Current enters at the p-pad, passes down through the wells, then runs sideways in the n-GaN to this pad. The n-GaN is made thick partly so that this sideways path is not too resistive.'],
    facts: [['Diameter', `${DIES[x.dieKey].nPad.d} µm (Standard, Epistar ES-EEBCA10A)`]],
  }),
  bondWire: () => PARTS.pkgWire({}, { dieKey: 'red' }),
  dieBack: () => ({
    title: 'Back contact (cathode, −)', subtitle: 'metal over the whole underside', badge: 'Typical',
    what: 'A thin film of metal covering the bottom of the die.',
    why: 'The substrate of this die conducts, so the current can flow straight down through it and out through this contact and the silver glue into the cup.',
    deeper: ['Vertical current flow uses the whole chip area evenly and needs one wire only.'],
    facts: [['Thickness', 'about 1 µm (Typical)']],
  }),
  phosphor: () => PARTS.pkgPhosphor(),
};
