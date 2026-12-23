// Side-panel texts for the jumper wire, levels 0 to 4. Badges: Standard, Typical, Illustrative.
// Sources are listed in SOURCES.md.
import { CONDUCTORS, MATERIALS, resistance, condArea, awgD, si } from '../../shared/physics.js';
import { circuitCurrent } from './circuit.js';

const cond = (s) => CONDUCTORS[s.v.jumper.cond];

export const PARTS = {
  // ---------------- L0 circuit ----------------
  uno: () => ({
    title: 'Arduino Uno R3', subtitle: 'pin 13 drives the circuit; GND takes the current home', badge: 'Standard',
    what: 'The board you know. Its header sockets are female: springy metal boxes inside the black plastic, waiting for a male pin.',
    why: 'Pin 13 is an output of the ATmega328P: when your sketch writes HIGH, a transistor inside the chip joins the pin to 5 V. GND is the other end of every circuit.',
    deeper: ['The full board, down to its transistors, is in ArduinoUno-3D. Here only the two sockets matter.'],
    facts: [['Pin output resistance (model)', '≈ 25 Ω (Typical, as in Diode-3D)'], ['Supply', '5 V']],
  }),
  breadboard: () => ({
    title: 'Solderless breadboard', subtitle: '400 tie points · 2.54 mm grid', badge: 'Typical',
    what: 'A plastic block with holes on a 2.54 mm (0.1 inch) grid. Under each column of five holes (a–e, or f–j) lies one metal spring clip, so the five holes are joined.',
    why: 'It lets you build and change a circuit without solder. The grid is the same 2.54 mm as the Uno\'s header and the Dupont housings, a pitch set decades ago for integrated-circuit legs.',
    deeper: ['Press X-ray or Explode to see the three clips this circuit uses.', 'The long lines along each edge (red and blue) are the power rails: one clip running nearly the board\'s length.'],
    facts: [['Size', '≈ 82 × 55 × 8.5 mm (Typical)'], ['Pitch', '2.54 mm (Standard)'], ['Wire it accepts', 'about 20–29 AWG (Typical)']],
  }),
  clip: (s, c) => ({
    title: `Spring clip under strip ${c}`, subtitle: 'five pairs of jaws in one strip of metal', badge: 'Typical',
    what: 'A strip of springy copper alloy (often phosphor bronze, often nickel-plated) folded into five V-shaped pairs of jaws, one under each hole.',
    why: 'A pin pushed into a hole spreads one pair of jaws; their spring presses back on the pin from both sides, and the strip joins it to the other four holes. This is where a jumper\'s current really leaves the jumper.',
    deeper: ['A clip that has gripped many thick legs (or a stripped stranded wire, which frays) loosens and makes intermittent contact: the commonest breadboard fault.', 'Double-click to see what "contact" means under a microscope.'],
  }),
  res: () => ({ title: '220 Ω resistor', subtitle: 'red, red, brown, gold', badge: 'Standard', what: 'A carbon or metal film on a ceramic rod, with tinned legs.', why: 'It limits the current. With a red LED (about 1.85 V) and 5 V, it sets roughly 13 mA. Each jumper adds only milliohms, a ten-thousandth of this resistor.', facts: [['Value', '220 Ω ± 5 %']] }),
  led: () => ({ title: 'Red LED', subtitle: 'the subject of Diode-3D', badge: 'Typical', what: 'A red AlGaInP light-emitting diode in a 5 mm package.', why: 'Here it simply shows that current flows. Its inside, down to the quantum well, is in Diode-3D.', facts: [['Forward voltage (model)', '1.85 V (Typical)']] }),
  jumper: (s, which) => {
    const c = cond(s); const { rw, I } = circuitCurrent(c, s.jc?.len ?? 0.2);
    return {
      title: which === 'sig' ? 'Jumper wire: pin 13 to strip 5' : 'Jumper wire: strip 11 to GND', subtitle: `${c.name} · ${((s.jc?.len ?? 0.2) * 100).toFixed(0)} cm`, badge: 'Typical',
      what: 'A short flexible wire with a crimped male pin in a black plastic housing at each end. It joins one socket to one hole.',
      why: 'A breadboard joins holes in fives; a jumper joins anything to anything, and can be moved in a second.',
      deeper: ['If I may correct a common picture: the electrons in this wire do not run from the Uno to the LED. They drift a few micrometres per second. What travels fast is the push, the electric field, which fills the whole wire in about a nanosecond.', 'Double-click to take the jumper apart.'],
      facts: [['Resistance (this jumper)', si(rw, 'Ω')], ['Current', si(I, 'A')], ['Voltage it drops', si(I * rw, 'V')], ['Copper area', `${condArea(c).toFixed(3)} mm²`]],
      space: 'Spacecraft never use push-in jumpers: vibration at launch would shake them loose. Every connection is crimped or soldered, and every connector is locked, often by screws or a bayonet ring, and tied down.',
    };
  },
  // ---------------- L1 assembly ----------------
  ins: (s) => ({
    title: 'Insulation', subtitle: 'PVC, about 1.3 mm across (Typical)', badge: 'Typical',
    what: 'A tube of polyvinyl chloride (PVC) plastic extruded round the strands. The middle of the wire is cut out here: a real jumper is 100 to 300 mm long.',
    why: 'It stops this wire touching its neighbours, and your fingers. PVC is cheap, flexible (thanks to added softeners, "plasticisers"), flame-retardant and easy to colour.',
    deeper: ['The colour means nothing electrically. It is only for you: the convention red for +, black for GND is worth keeping.', 'PVC insulates very well at DC: roughly 10^11 to 10^14 Ω·m (Typical). The 5 V on this wire pushes a leakage current far below a picoampere through it.'],
    space: 'PVC is avoided in spacecraft: in vacuum its plasticisers slowly evaporate ("outgassing") and condense on cold lenses and sensors. Fluoropolymer insulation (PTFE, ETFE) is used instead.',
  }),
  insSolid: () => ({ title: 'Insulation of a pre-formed jumper', subtitle: 'PVC or polyethylene', badge: 'Typical', what: 'A stiffer tube on a solid wire, cut to a length that fits the 2.54 mm grid.', why: 'Pre-formed jumpers lie flat on the board and keep their shape: neat circuits, no loops to snag.' }),
  bareSolid: () => ({ title: 'Bare tinned end', subtitle: 'solid 22 AWG, 0.64 mm', badge: 'Standard', what: 'The stripped end of a single solid copper wire, coated with tin.', why: 'A solid end is stiff and round, so it slides cleanly between a clip\'s jaws and is gripped firmly. That is why the breadboard maker\'s own jumpers are solid. Stranded ends, stripped, would fray.', facts: [['Diameter', `${awgD(22).toFixed(3)} mm`]] }),
  strands: (s) => {
    const c = cond(s);
    return {
      title: c.strands === 7 ? 'Seven strands' : 'Conductor', subtitle: c.name, badge: c.mat === 'cu' ? 'Typical' : 'Typical',
      what: c.strands === 7 ? 'Seven fine wires, each 0.16 mm across (34 AWG): one straight in the middle and six twisted round it. Together they hold about as much metal as one 26 AWG wire.' : 'One solid wire.',
      why: 'Many thin strands bend easily and survive thousands of bends; one thick wire of the same area would crack. The twist keeps the bundle round and stops strands springing out.',
      deeper: [
        c.mat === 'cca' ? 'These are copper-clad aluminium: an aluminium core with a thin copper skin (look at the cut ends). Cheaper and lighter than copper, but about 1.6 times the resistance and harder to crimp reliably.' :
          c.mat === 'ccs' ? 'These are copper-clad steel: a steel core with a copper skin. A magnet sticks to them. They have several times copper\'s resistance. Hackaday (2024) found such wire in cheap clip leads, measuring 260 mΩ.' :
            'Plain copper, tinned. Tin keeps the copper from tarnishing and makes crimping and soldering easier.',
        'Double-click for the wire cut square, at the same scale as the other kinds.'],
      facts: [['Copper (or metal) area', `${condArea(c).toFixed(3)} mm²`], ['Material', MATERIALS[c.mat].name], ['Resistance', `${(resistance(c, 1) * 1000).toFixed(0)} mΩ per metre`]],
    };
  },
  termM: () => ({
    title: 'Crimp terminal (male)', subtitle: 'one stamped strip of brass, folded', badge: 'Typical',
    what: 'A single piece of thin brass or phosphor bronze, stamped flat and folded: a square pin at the front, a box in the middle with a barb (the locking lance) on top, and two pairs of wings at the back, one round the bare strands (conductor crimp) and one round the insulation (insulation crimp). The pin is gold-plated over nickel.',
    why: 'The pin is 0.635 mm square, the size every 2.54 mm socket expects. The wings join the wire without solder. The lance stops the terminal being pulled back out of the housing.',
    deeper: ['Standard, from the Amphenol (FCI) PV datasheet: 0.025 inch (0.635 mm) square post; gold 0.38 to 0.91 µm or tin, over nickel; contact resistance under 2 mΩ. Your clone\'s metal and plating are not published (Typical).', 'Double-click to see the crimp cut in half and the pin touching a clip under a microscope.'],
    facts: [['Post', '0.635 mm square (Standard)'], ['Length out of the housing', '≈ 6 mm (Typical)'], ['Plating', 'gold or tin over nickel']],
    space: 'Space wiring standards (for example NASA-STD-8739.4) prefer crimps to solder for wires: a good crimp has no brittle solder fillet for vibration to crack, and it is inspected by measuring the crimp\'s height and pull strength.',
  }),
  termF: () => ({
    title: 'Crimp terminal (female)', subtitle: 'a box with a spring finger', badge: 'Standard',
    what: 'The same folded strip, but the front is a square box. Inside, a springy finger presses any 0.635 mm post against the box\'s far wall.',
    why: 'It grips a header pin (on a sensor module, for example) from two sides. In Amphenol\'s PV receptacle the body is brass and the spring beryllium copper, chosen because it stays springy after thousands of insertions.',
    facts: [['Mates with', '0.635 mm square post'], ['Contact resistance', '< 2 mΩ (Amphenol PV)']],
  }),
  housing: () => ({
    title: 'Housing', subtitle: 'nylon, 2.54 × 2.54 mm, about 14 mm long', badge: 'Typical',
    what: 'A small black sleeve of nylon (polyamide) with a ledge inside. The terminal slides in from the back until its locking lance snaps past the ledge (the small window on top lets you see it, and lets you lift it with a pin to remove the terminal).',
    why: 'It gives your fingers something to hold, keeps the metal from touching its neighbours, and fixes the 2.54 mm pitch when several housings are combined.',
    deeper: ['"Dupont" is a habit of speech, not a standard. Berg Electronics made these "PV" connectors from the 1950s; du Pont owned Berg from 1972 to 1993, and the name stuck to the copies that followed (M. Millman\'s history).'],
  }),
  // ---------------- L2 contact ----------------
  crimpStrands: (s) => ({ title: 'Strands in the crimp', subtitle: { loose: 'too loose', right: 'correctly crimped', over: 'over-crimped' }[s.jcon?.crimp || 'right'], badge: 'Illustrative', what: 'The seven strands, cut across, magnified about two hundred times.', why: 'A good crimp squeezes them until they fill the barrel with no gaps. The exact shapes are Illustrative; the principle (close the gaps, break the oxide, do not cut the strands) is what terminal makers\' crimping guides describe.' }),
  barrel: () => ({ title: 'Conductor barrel', subtitle: 'the wings, rolled by the crimping die', badge: 'Typical', what: 'The two wings of the terminal, rolled over by a shaped die into a "B" whose tips dig into the bundle.', why: 'The B shape forces the strands together from above as the base pushes from below. Crimping tools are made to close it to one exact height for each wire size.' }),
  aspots: (s) => ({
    title: 'Two metal surfaces, touching', subtitle: '120 × 120 µm, heights exaggerated', badge: 'Standard',
    what: 'The pin\'s surface (below) and the clip\'s leaf (above, see-through), magnified about a thousand times. The yellow spots are where they really touch.',
    why: 'No metal surface is flat at this scale. Two pressed together touch only at their highest peaks, the "a-spots", and their total area is about the force divided by the softer metal\'s hardness. Current must squeeze through those spots: that squeeze is contact resistance.',
    deeper: ['Holm\'s formula for one circular spot of radius a: R = ρ / (2a), with ρ the metal\'s resistivity. The spot count, heights and hardness values drawn are Illustrative.', 'This is why a loose breadboard clip (low force) gives a flickering LED, and why good connectors are gold-plated: gold does not grow an oxide film.'],
  }),
  // ---------------- L3 section ----------------
  sample: (s, k) => {
    const c = CONDUCTORS[k];
    return {
      title: c.short, subtitle: c.name, badge: MATERIALS[c.mat].badge,
      what: { cu: 'Seven tinned copper strands in PVC: what a good jumper contains.', solid: 'One solid copper wire, 22 AWG: what pre-formed breadboard jumpers and hook-up wire contain.', cca: 'Seven strands of aluminium, each with a thin copper skin (the silver cores show on the cut faces).', ccs: 'Seven strands of steel, each with a copper skin. A magnet sticks to it.' }[k],
      why: { cu: 'Flexible and low in resistance.', solid: 'Stiff: keeps its shape, grips a breadboard clip cleanly, and has the lowest resistance of the four, being thicker.', cca: 'Cheaper and lighter. About 1.6 times copper\'s resistance for the same size, and the aluminium creeps under a crimp, which may loosen.', ccs: 'Cheap and strong, but several times copper\'s resistance. Fine for an LED; poor for power.' }[k],
      facts: [['Resistance', `${(resistance(c, 1) * 1000).toFixed(0)} mΩ per metre`], ['Metal area', `${condArea(c).toFixed(3)} mm²`], ['Magnetic', MATERIALS[c.mat].magnetic ? 'yes' : 'no']],
    };
  },
  // ---------------- L4 conductor ----------------
  grains: () => ({
    title: 'Crystal grains', subtitle: 'the face etched, as under a metallurgical microscope', badge: 'Typical',
    what: 'Copper is a crystal, but not one crystal: a wire is millions of small ones ("grains") packed together. Etching with acid attacks each grain at a slightly different rate, so they show as patches.',
    why: 'Drawing the wire through dies squeezes the grains long and hardens the metal; annealing grows new soft grains. Makers anneal jumper and cable strands so they bend without cracking.',
    deeper: ['Grain boundaries scatter electrons a little, so very fine grains raise resistance slightly. For wire of this size the effect is small; it matters greatly in the copper lines inside chips, which are only tens of nanometres wide.'],
  }),
  core: (s, m) => ({ title: m === 'cca' ? 'Aluminium core' : 'Steel core', subtitle: 'under the copper skin', badge: 'Typical', what: m === 'cca' ? 'Aluminium, bonded to the copper skin by drawing the two together.' : 'Low-carbon steel, with copper bonded or plated on.', why: m === 'cca' ? 'Aluminium is a third the weight and far cheaper than copper, but conducts only about 61 % as well.' : 'Steel is strong and cheap, but conducts several times worse than copper, and is magnetic.' }),
  strandBody: () => ({ title: 'The strand', subtitle: 'cut lengthwise; this is the lower half', badge: 'Standard', what: 'A copper strand 160 µm across (34 AWG), about twice a human hair.', why: 'Double-click the etched face to see the atoms of one grain.' }),
  tinCoat: () => ({ title: 'Tin coating', subtitle: 'about 1 µm (Typical)', badge: 'Typical', what: 'A thin layer of tin, applied by dipping the wire in molten tin or by plating.', why: 'Bare copper tarnishes (its oxide is a poor conductor) and is harder to solder. Tin protects it, and its softness helps strands cold-weld in a crimp.', space: 'Pure tin is banned on spacecraft electronics: it can grow hair-thin metal "whiskers" that bridge and short neighbouring conductors. Tin alloyed with a little lead, or silver plating, is used instead.' }),
};

export function levelInfo(level, s) {
  if (s.wire !== 'jumper') return null;
  const c = cond(s);
  if (level === 'circuit') return {
    title: 'Level 0 · the circuit', subtitle: 'pin 13 → jumper → 220 Ω → LED → jumper → GND', badge: 'Standard',
    what: 'The LED circuit of Diode-3D, with the two jumpers at true size. The live panel computes each jumper\'s resistance and voltage drop for the conductor you chose in the header.',
    why: 'Press HIGH and watch, in slow motion, what really happens when a wire "carries" current: the field front runs along it in about a nanosecond, while each electron creeps forward by micrometres per second.',
    deeper: ['Change the conductor in the header (copper, aluminium, steel) and the length, and see how little a jumper matters to an LED, and how much it would matter to a motor.'],
    hint: 'Double-click a jumper to take it apart; double-click a clip (X-ray on) to see contact under a microscope.',
  };
  if (level === 'assembly') return {
    title: 'Level 1 · the jumper, taken apart', subtitle: c.key === 'solid' ? 'a pre-formed solid jumper' : 'housing · crimp terminal · strands · insulation', badge: 'Typical',
    what: c.key === 'solid' ? 'A pre-formed jumper is simpler: a solid wire with its ends stripped and bent at 90°. No housing, no terminal.' : 'Both ends pulled apart: the black nylon housing slides off, the brass crimp terminal comes away from the strands, and the insulation is cut short in the middle.',
    why: 'Every part has one job: the housing to hold, the terminal to touch, the crimp to join, the strands to bend, the insulation to keep apart.',
    hint: 'Change the ends (M–M, M–F, F–F) and the conductor in the header. Double-click a terminal for the contact level.',
  };
  if (level === 'contact') return {
    title: 'Level 2 · where metal meets metal', subtitle: s.jcon?.station === 'touch' ? 'the touch: µm scale' : 'the crimp, cut across: mm scale, magnified', badge: 'Standard',
    what: 'Two joints decide whether a jumper works: the crimp (wire to terminal) and the touch (terminal to the clip or socket).',
    why: 'Both rely on the same idea: metal conducts only where it really meets metal, and air and oxide must be kept out.',
    unitMM: s.jcon?.station === 'touch' ? 0.001 : 1,
  };
  if (level === 'section') return {
    title: 'Level 3 · the wire cut square', subtitle: 'four kinds of conductor, same scale', badge: 'Standard',
    what: 'From left: stranded copper (26 AWG), solid copper (22 AWG), copper-clad aluminium and copper-clad steel (both 26 AWG). The one chosen in the header is ringed.',
    why: 'What is inside the insulation decides resistance, flexibility, weight and price. The bending test below shows why jumpers are stranded.',
    hint: 'Double-click a sample to look inside one strand.',
  };
  if (level === 'conductor') return {
    title: 'Level 4 · inside one strand', subtitle: 'cut lengthwise, polished and etched · 1 unit = 1 µm', badge: 'Typical',
    what: 'One strand of the chosen conductor, its cut face showing the metal\'s crystal grains, its outside coated in tin.',
    why: 'Move the anneal slider to see what heating does to a drawn wire.',
    unitMM: 0.001,
  };
  return null;
}
