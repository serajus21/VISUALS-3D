// Side-panel text for Level 3, the junction. The layers keep their own texts (led-info.js).
import { REAL_STRUCT, STRUCT_NAMES } from './junction.js';
import { HC_EVNM, VT } from './iv.js';

const tryBox = (title, steps) => `<div class="try"><h3>Try it on your bench</h3><b>${title}</b><ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol></div>`;

export function levelInfo(level, s) {
  if (level !== 'junction') return null;
  const c = s.chipData, j = s.juncSol;
  const real = REAL_STRUCT[c.key];
  return {
    title: 'The junction: why an LED makes light',
    subtitle: `${c.short} · built as ${STRUCT_NAMES[real].toLowerCase()}`,
    badge: 'Illustrative',
    what: 'The place inside the die where n-type crystal (with spare electrons) meets p-type crystal (with holes, the empty places of missing electrons). The diagram on the right shows energy upwards and position through the chip across: the conduction band (where free electrons move) above, the valence band (where holes move) below, and between them the band gap, an energy range no electron may occupy.',
    why: 'An electron in the conduction band that falls into a hole in the valence band must lose the gap\'s energy. In these crystals it can lose it all at once as one photon, whose energy is the gap: that sets the colour. The junction exists to bring electrons and holes together in great numbers, and the bias voltage is what drives them there.',
    deeper: [
      'Why a barrier? Before contact the n-side\'s electrons sit at a higher energy than the p-side\'s. Once joined, some spread across and leave fixed charged atoms behind; their field builds a barrier until the flow stops. Act 1 shows this.',
      `Why exponential? Electrons have a spread of energies (set by temperature: kT ≈ ${(VT * 1000).toFixed(1)} meV at room temperature). Lowering the barrier by one kT multiplies the number able to cross by e ≈ 2.72. So the current grows exponentially with the voltage: Shockley's law, the curve on the I-V chart.`,
      'Quasi-Fermi levels: under bias the single dashed Fermi level splits in two, EFn for electrons and EFp for holes, separated by exactly the junction voltage times q. The bias pumps energy in; the photons carry it out.',
      `Colour: photon energy ≈ band gap. λ (nm) = 1239.84 / E (eV), so ${c.eg.toFixed(2)} eV gives ${Math.round(HC_EVNM / c.eg)} nm.`,
      'The structure switch compares the three historical designs on the same chip: homojunction (1960s), double heterostructure (red AlGaInP; Kroemer and Alferov, Nobel 2000), quantum wells (blue InGaN; Nobel 2014 for the blue LED). Each traps the carriers more tightly.',
      'Click any layer of the stack to read about it; double-click the active layer to go down to the quantum well (build step 4).',
    ],
    facts: [
      ['Bias now', j ? `${j.v.toFixed(2)} V` : '—'],
      ['Junction voltage (bias minus I·Rs)', j ? `${j.vj.toFixed(2)} V` : '—'],
      ['Barrier', j ? `${j.B.toFixed(2)} eV (Illustrative)` : '—'],
      ['Ideality factor n · Rs (fit)', `${c.n} · ${c.rs} Ω (Illustrative)`],
      ['Datasheet anchor', `${c.vfTyp} V at 20 mA (Standard)`],
    ],
    unitMM: 0.001,
    actions: [
      { id: 'forms', label: '1 · The junction forms' },
      { id: 'zero', label: '2 · Zero bias: balance' },
      { id: 'fwd', label: '3 · Forward bias: light' },
      { id: 'rev', label: '4 · Reverse bias: blocked' },
      { id: 'heat', label: '5 · Heat versus light' },
    ],
    html: tryBox('See the exponential law on your bench (sketch: sketches/iv_curve)', [
      'Wire pin 9 → 10 kΩ → LED → GND, and also connect A0 to the LED\'s anode.',
      'In a sketch, raise the pin\'s PWM duty with analogWrite(9, d) for d from 0 to 255 (add a 10 µF capacitor from the anode to GND to smooth it), and print analogRead(A0) × 5 / 1023, the LED\'s voltage.',
      'The current is (pin voltage − LED voltage) / 10 kΩ. Plot current against LED voltage: nearly nothing until about 1.6 V (red), then a steep rise. That is the barrier giving way.',
      'Breathe on the LED, or warm it in your fingers: at the same current its voltage drops by a couple of millivolts per degree, because warmer electrons climb the barrier more easily.',
    ]),
    hint: 'Drag the bias slider in the panel on the right, from reverse to forward. Or play the five acts with the buttons below.',
    space: 'Temperature matters greatly in space: a spacecraft\'s side facing the Sun and its shaded side can differ by more than a hundred degrees. An LED\'s forward voltage falls and its light output falls as it warms, and its colour shifts slightly towards longer wavelengths as the band gap shrinks. Designs for space therefore drive LEDs with a controlled current (not a fixed voltage) and allow margin for both ends of the temperature range.',
  };
}

export const PARTS = {};
