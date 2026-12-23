// Side-panel texts for Level 0, the circuit. Numbers that change with the switches are read from
// state.circuitSol (the solved circuit) and state.chipData (the LED chosen at the top right).
import { PIN, Q, driftSpeed, RESISTORS, fmtOhm, colourCode, BAND_NAMES } from './iv.js';

const mA = (a) => `${(a * 1000).toFixed(1)} mA`;
const tryBox = (title, steps) => `<div class="try"><h3>Try it on your bench</h3><b>${title}</b><ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol></div>`;

export function levelInfo(level, s) {
  if (level !== 'circuit') return null;
  const c = s.chipData, sol = s.circuitSol, r = RESISTORS[s.circuit?.rIdx ?? 3];
  return {
    title: 'The circuit on your breadboard',
    subtitle: `Uno pin 13 → ${fmtOhm(r)} → ${c.short} LED → ground`,
    badge: 'Standard',
    what: 'A closed loop. Current leaves pin 13 of the Arduino, passes through the resistor, then through the LED from its anode (long leg) to its cathode (short leg), into the ground rail, and back to the Arduino\'s GND pin. Break the loop anywhere and the current stops everywhere at once.',
    why: 'An LED needs current, not merely voltage, and it cannot limit that current by itself: its current rises exponentially with voltage. The resistor turns the 5 V of the pin into a sensible current. The breadboard simply holds the legs in metal clips so that you can build without solder.',
    deeper: [
      'How the current is found (Ohm\'s law around the loop): the pin\'s 5 V is shared between the pin\'s own transistor, the resistor and the LED. The LED takes roughly its "forward voltage" (about 1.9 V for this red, 3.2 V for blue), and the resistor takes the rest. With 220 Ω and the red LED: I ≈ (5.0 − 1.9) / (220 + 25) ≈ 12.7 mA. The panel\'s exact answer is about 13.0 mA, slightly more, because at 13 mA the LED needs a little less than the 1.9 V it needs at 20 mA.',
      'The live panel solves this exactly, using the LED\'s real curve. Move the resistor slider and watch the white dot slide along the curve: it always sits where the LED\'s curve crosses the dashed "load line" of the pin and resistor. Engineers solve every non-linear circuit this way.',
      'Press "Electrons" to see the electrons themselves: they move the opposite way, from ground, through the LED from cathode to anode, and back into pin 13. "Current" was defined (by Benjamin Franklin\'s convention, long before the electron was discovered in 1897) as the flow of positive charge, so the arrow and the electrons disagree. Both pictures give the same answers.',
      'Turn the LED round and nothing flows: a diode conducts in one direction only.',
      'X-ray (X) or Explode (E) the breadboard to see the metal clips that join each column of five holes. The highlighted clips are the ones your current passes through.',
      'Double-click the LED to go inside it.',
    ],
    facts: [
      ['LED (reference part)', c.ref],
      ['Forward voltage, 20 mA', `${c.vfTyp} V typical, ${c.vfMax} V max`],
      ['LED current limit', `${c.iMaxmA} mA continuous`],
      ['Pin 13 limits', `${PIN.recmA} mA recommended, ${PIN.absMaxmA} mA absolute max`],
      ['Pin output (datasheet)', '≥ 4.2 V at 20 mA, 5 V supply'],
      ['Current now', sol ? mA(sol.i) : '—'],
    ],
    html: tryBox('Measure the loop with a multimeter', [
      'Build the circuit exactly as shown, with the 220 Ω resistor. Upload Blink, or a sketch that sets pin 13 HIGH and leaves it.',
      'Set the meter to DC volts. Touch the probes across the LED\'s legs, then across the resistor. The two readings should add up to a little under 5 V (the rest is lost inside the pin).',
      'Divide the resistor\'s voltage by its resistance: that is the current, by Ohm\'s law, without breaking the circuit. Compare it with the panel.',
      'Swap the red LED for a blue one: its voltage rises to about 3 V, so the resistor gets less, and the current falls.',
    ]) + tryBox('PWM brightness (sketch: sketches/pwm_breathe)', [
      'Move the resistor\'s jumper from pin 13 to pin 9, keep the 220 Ω resistor.',
      'Upload pwm_breathe: analogWrite(9, v) switches the pin fully on and off about 490 times a second (Timer1), with v setting the share of time it is on.',
      'The LED is either at the full current or off; your eye averages the flicker into a steady brightness. The sketch raises v along a curve (gamma 2.2) because the eye\'s sense of brightness is far from proportional to light.',
      'Timer1 itself, counting and comparing, is drawn in ArduinoUno-3D\'s timer level.',
    ]),
    hint: 'Click any part to read about it. The panel at the top left of the view is live: change the resistor, turn the LED round, or switch pin 13 LOW.',
    space: 'Spacecraft do not use breadboards: their spring clips can lose contact under launch vibration, and the plastic can release gases in vacuum. Flight circuits are soldered (or crimped) and often conformally coated. But engineers still prototype on breadboards on the ground, exactly as you do.',
  };
}

export const PARTS = {
  uno: () => ({
    title: 'Arduino Uno R3', subtitle: 'the 5 V source and the switch', badge: 'Standard',
    what: 'Here the Uno plays two roles: it is the battery (its 5 V supply, from USB) and the switch (pin 13, which your program can connect to 5 V or to 0 V). The full board, its two microcontrollers and the path from digitalWrite(13, HIGH) to the voltage on the pin are explored in ArduinoUno-3D.',
    why: 'A microcontroller pin is a convenient source because a program can switch it a million times a second. But it is a weak source: it can safely give only about 20 mA, so it is used to light an LED, not to drive a motor.',
    deeper: ['This model draws the Uno simply; open ArduinoUno-3D (http://localhost:8200, Board level, "Signal paths", act 4) to follow pin 13 inside it.', 'Pin 13 also drives the little "L" LED on the board, through one half of an LMV358 op-amp used as a buffer, so the on-board LED takes almost no current from your pin.'],
    facts: [['Board', '68.6 × 53.4 mm'], ['Supply on the pins', '5 V (from USB or the regulator)'], ['Pin 13', 'PB5: port B, bit 5']],
  }),
  pin13: (s) => ({
    title: 'Pin 13 (PB5)', subtitle: 'a transistor switch inside the ATmega328P', badge: 'Standard',
    what: 'The header socket marked 13 is wired to leg 19 of the ATmega328P, which the chip calls PB5. Inside the chip, two transistors sit behind it: one connects the leg to 5 V (HIGH), the other to 0 V (LOW). digitalWrite(13, HIGH) switches on the first.',
    why: 'Those transistors are not perfect conductors. The datasheet promises at least 4.2 V on the pin while it supplies 20 mA (5 V supply, up to 85 °C), so the switch behaves like 5 V behind a resistance of at most 40 Ω. This model uses 25 Ω, a room-temperature estimate.',
    deeper: [`Now: the pin sits at ${s.circuitSol ? s.circuitSol.vPin.toFixed(2) : '—'} V while it supplies ${s.circuitSol ? mA(s.circuitSol.i) : '—'}.`, 'The absolute maximum is 40 mA per pin and 200 mA through the chip\'s VCC and GND legs in total. Beyond that the datasheet promises nothing; the metal tracks inside the chip can be damaged.'],
    facts: [['Recommended', '20 mA'], ['Absolute maximum', '40 mA per pin'], ['VOH (5 V, 20 mA)', '≥ 4.2 V'], ['Model resistance', '25 Ω (Illustrative)']],
  }),
  gndPin: () => ({
    title: 'GND', subtitle: 'the 0 V return', badge: 'Standard',
    what: 'Ground: the Uno\'s 0 V reference, joined to the negative side of its supply and to the GND legs of the ATmega328P. Every current that leaves a pin must come back here.',
    why: 'Voltage is always a difference between two points. "Pin 13 is at 5 V" means 5 V above GND. Without the return wire the loop is open and no current flows, however high the pin is.',
  }),
  wire13: (s) => ({
    title: 'Jumper wire from pin 13', subtitle: 'a copper conductor in PVC insulation', badge: 'Typical',
    what: 'A short length of copper wire (here 22 AWG, 0.64 mm across, Typical of solid jumper wire) with a metal pin at each end.',
    why: 'Copper offers a sea of free electrons, about one per atom (8.5 × 10²⁸ per cubic metre), so it conducts with very little resistance: R = ρ L / A = 1.7 × 10⁻⁸ Ω·m ÷ 0.326 mm² ≈ 0.05 Ω per metre, or half a milliohm per centimetre of this wire.',
    deeper: [
      `How fast do the electrons go? Divide the current by the number of free electrons, their charge and the wire's area: v = I / (n q A). At ${s.circuitSol ? mA(s.circuitSol.i) : '—'} that is about ${s.circuitSol && s.circuitSol.i > 0 ? (driftSpeed(s.circuitSol.i) * 1e6).toFixed(1) : '0'} µm per second: several hundred times slower than a garden snail (about 1 mm per second).`,
      'Yet the LED lights the instant the pin goes HIGH. The electrons do not have to travel from the pin to the LED: the wire is already full of them, and the push (the electric field) travels along it at a large fraction of the speed of light, like water leaving the far end of a full hose the moment you open the tap.',
      'The moving dots are drawn far faster than the real drift, so that you can see them.',
    ],
    facts: [['Copper diameter', '0.64 mm (22 AWG)'], ['Free electrons in copper', '8.5 × 10²⁸ per m³'], ['Resistance', '≈ 0.05 Ω per metre']],
  }),
  wireK: () => ({
    title: 'Jumper to the ground rail', subtitle: 'from the LED\'s cathode column to the − rail', badge: 'Typical',
    what: 'Joins the clip under the LED\'s cathode leg (column 15) to the long ground rail along the edge of the breadboard.',
    why: 'The rails carry 0 V (and often 5 V) along the whole board, so that many parts can reach ground with short wires.',
  }),
  wireGnd: () => ({
    title: 'Jumper from GND', subtitle: 'the return path to the Uno', badge: 'Typical',
    what: 'Joins the breadboard\'s ground rail to the Uno\'s GND socket, which sits right beside pin 13 on the digital header.',
    why: 'It closes the loop. Black for ground is only a habit, but a very useful one when you debug.',
  }),
  resistor: (s) => {
    const r = RESISTORS[s.circuit?.rIdx ?? 3];
    if (!r) return {
      title: 'No resistor: a bare wire', subtitle: 'shown so that you can see why you need one', badge: 'Illustrative',
      what: 'The resistor has been replaced by a plain wire. Now only the pin\'s own transistor (about 25 Ω) and the LED\'s small internal resistance limit the current.',
      why: 'An LED\'s current rises exponentially with voltage: each extra few tenths of a volt multiplies it many times. Without a resistor the pin is pushed past its limits. The panel shows the result; please do not repeat it on your Uno.',
    };
    const cc = colourCode(r);
    return {
      title: `Resistor, ${fmtOhm(r)}`, subtitle: 'carbon film, ¼ W (about 6 × 2.3 mm, Typical)', badge: 'Standard',
      what: 'A thin film of carbon on a ceramic rod, with a spiral cut into it to make the path long and narrow. It obeys Ohm\'s law: the voltage across it is its resistance times the current through it, V = I R, in either direction.',
      why: 'It sets the current. Because the LED holds its own voltage almost constant, the resistor takes up the difference between the pin\'s 5 V and the LED, and that difference divided by R is the current.',
      deeper: [
        `Colour bands: ${BAND_NAMES[cc.d1]}, ${BAND_NAMES[cc.d2]}, ${BAND_NAMES[cc.mult]}, gold. Read: ${cc.d1}${cc.d2} × 10^${cc.mult} = ${r} Ω, ±5 % (gold).`,
        'Choosing R yourself: R = (V_supply − V_LED) / I_wanted. For red at 15 mA: (5 − 1.9) / 0.015 ≈ 207 Ω, so 220 Ω, the nearest standard value, is the classic choice.',
        `Power: P = I² R. Now ${s.circuitSol ? (s.circuitSol.pR * 1000).toFixed(1) : '—'} mW, far below its ¼ W (250 mW) rating, so it stays barely warm.`,
        'It makes no difference whether the resistor comes before or after the LED: the same current flows through every part of a single loop.',
      ],
      facts: [['Value', `${r} Ω ± 5 %`], ['Rating', '0.25 W'], ['Standard series', 'E12: 100, 120, 150, 180, 220, 270, 330 …']],
    };
  },
  led: (s) => {
    const c = s.chipData;
    return {
      title: `LED: ${c.name}`, subtitle: `5 mm (T-1¾) · ${c.ref}`, badge: c.badge,
      what: `A tiny crystal chip (about 0.25 mm square) inside a clear epoxy bullet. When current flows through it the right way, it glows ${c.key === 'white' ? 'white: really blue light, part of which a yellow phosphor coating turns into yellow' : `at about ${c.peakNm} nm`}. Its chip is ${c.material}.`,
      why: 'An LED turns electrical energy straight into light, with no hot filament, by letting electrons fall across an energy gap in a crystal. The size of that gap sets the colour, and it also sets the voltage the LED needs: this is why a blue LED needs more voltage than a red one.',
      deeper: [
        `The photon energy: about ${(1239.84 / c.peakNm).toFixed(2)} eV (1240 ÷ ${c.peakNm} nm). The forward voltage at 20 mA is ${c.vfTyp} V: the difference is lost in the resistance of the chip's layers and contacts.`,
        'Inside, through the clear lens: the broad metal "anvil" with a tiny cup holding the chip (usually on the cathode leg), a thinner "post" (anode), and a gold wire 25 µm thick between them.',
        'Double-click to go inside the package.',
      ],
      facts: [['Peak wavelength', `${c.peakNm} nm`], ['Forward voltage (20 mA)', `${c.vfTyp} V typ · ${c.vfMax} V max`], ['Max current', `${c.iMaxmA} mA`], ['Reverse voltage limit', `${c.vr} V`], ['Viewing angle', `${c.angle}°`]],
      space: 'LEDs (often infrared) are used on spacecraft inside optocouplers, which pass signals across an isolation gap by light. Proton radiation knocks atoms out of place in the LED\'s crystal and its light fades; NASA traced optocoupler failures on the TOPEX/Poseidon satellite to exactly this. The Junction level (step 3) shows why some LED structures resist it about ten times better.',
    };
  },
  anode: () => ({
    title: 'Anode (+)', subtitle: 'the longer leg', badge: 'Typical',
    what: 'The leg through which conventional current enters the LED. It connects, inside the lens, to the small post and the gold bond wire, which reaches the top of the chip (its p-type side).',
    why: 'Making the anode longer lets you, and the assembly machines in the factory, find the polarity at a glance. Once the legs are trimmed, use the flat on the rim instead: it marks the cathode.',
    facts: [['Typical length', 'about 25 mm (≈ 1 mm longer than the cathode)'], ['Cross-section', '0.5 mm square'], ['Spacing', '2.54 mm (breadboard pitch)']],
  }),
  cathode: () => ({
    title: 'Cathode (−)', subtitle: 'the shorter leg, on the flat side', badge: 'Typical',
    what: 'The leg through which conventional current leaves (and electrons enter). In most 5 mm LEDs its top is the broad "anvil" holding the chip in its reflector cup.',
    why: 'The chip\'s n-type side is glued to the cathode\'s cup with silver-filled epoxy, which is both the mechanical mount and the electrical contact. If I may repeat the caution: the big anvil being the cathode is common, not universal. Trust the shorter leg, the flat, or the datasheet.',
  }),
  breadboard: () => ({
    title: 'Solderless breadboard', subtitle: '400 tie points · about 83 × 55 × 10 mm · ABS plastic', badge: 'Typical',
    what: 'A plastic block with holes on a 2.54 mm (0.1 inch) grid. Under each column of five holes (a to e, and f to j) is one metal spring clip, so the five holes are joined. Along the edges, four long rails join 25 holes each. The groove in the middle separates the two halves, so that a chip can straddle it.',
    why: 'It lets you build and change a circuit in minutes, without solder. The 2.54 mm grid matches the legs of LEDs, resistors and DIP chips like the ATmega328P.',
    deeper: ['Press X-ray (X) to see through the plastic, or Explode (E) to lift it off the clips.', 'The name is old: early radio builders really did nail parts onto a wooden bread board.', 'Hole spacing 2.54 mm; rows a–e and f–j; columns 1–30; 300 + 100 = 400 tie points.'],
    facts: [['Tie points', '300 in strips + 100 in rails'], ['Grid', '2.54 mm (0.1 in)'], ['Wire', '20–29 AWG (20–26 best)'], ['Contacts', 'stainless steel or phosphor bronze, plated']],
  }),
  clip: () => ({
    title: 'Spring clip', subtitle: 'one per column of five holes', badge: 'Typical',
    what: 'A folded strip of springy metal under each group of five holes. When a leg is pushed in, two fingers part and then grip it from both sides.',
    why: 'This is the only reason two legs in the same column are "connected": they touch the same piece of metal. Legs in different columns, or across the middle groove, are not.',
    deeper: ['The highlighted clips carry your circuit\'s current: column 10 (wire and resistor), 14 (resistor and LED anode) and 15 (LED cathode and the ground jumper).', 'Pushed with thick wires the fingers can be bent open for good; then thin legs make a poor contact. A loose LED that flickers when touched is a common first fault.'],
  }),
  rail: () => ({
    title: 'Power rails', subtitle: 'four long strips along the edges', badge: 'Typical',
    what: 'Long clips running the length of the board, marked + (red) and − (blue). Here the inner rail on the Uno\'s side carries ground (0 V).',
    why: 'Almost every part needs ground and many need 5 V, so the rails bring both within reach of every column. On some longer breadboards each rail is split in the middle; it is worth checking with a meter.',
  }),
  tape: () => ({
    title: 'Adhesive backing', subtitle: 'foam tape under the clips', badge: 'Typical',
    what: 'A layer of double-sided tape that holds the clips in place from below and sticks the breadboard to a base.',
    why: 'Without it the clips could be pushed out of the bottom. Peel it off only if you wish to see the clips directly.',
  }),
};
