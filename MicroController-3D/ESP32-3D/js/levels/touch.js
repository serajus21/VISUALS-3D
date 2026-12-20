// Sub-level of the peripherals: a capacitive touch pad, and the 12-bit ADC beside it.
// Touch principle (charge and discharge between two thresholds, counted over a fixed time): Standard (ESP32 TRM).
// Capacitances and counts: Illustrative / Typical. ADC facts: Standard (datasheet, ESP-IDF ADC docs).
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube } from './kit.js';
import { liveBox } from './core.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildTouch(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.touchUI || (state.touchUI = { finger: 0, adc: 0 });

  // a pad on a board, under a sheet of plastic
  const pcb = block(16, 1.2, 12, '#14532d', '', ''); pcb.position.set(-8, -0.6, 0);
  add(pcb, { id: 'tpcb', info: 'tblk', extra: 'pcb', name: 'Circuit board', label: false });
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 0.15, 40), new THREE.MeshStandardMaterial({ color: 0xd6894a, metalness: 0.8, roughness: 0.3 }));
  pad.position.set(-8, 0.08, 0);
  add(pad, { id: 'tpad', info: 'tblk', extra: 'pad', name: 'Touch pad (T0 = GPIO4)' });
  const cover = new THREE.Mesh(new THREE.BoxGeometry(16, 0.8, 12), new THREE.MeshStandardMaterial({ color: 0xbfdbfe, transparent: true, opacity: 0.25, roughness: 0.1 }));
  cover.position.set(-8, 0.6, 0); cover.userData.isShell = true;
  add(cover, { id: 'tcover', info: 'tblk', extra: 'cover', name: 'Plastic cover', explode: V(0, 3, 0) });
  const fingerMat = new THREE.MeshStandardMaterial({ color: 0xe0ac8a, roughness: 0.7 });
  const finger = new THREE.Mesh(new THREE.CapsuleGeometry(1.6, 7, 6, 20), fingerMat);
  finger.rotation.z = 0.35;
  add(finger, { id: 'finger', info: 'tblk', extra: 'finger', name: 'Your finger' });
  // the field lines: arcs from pad to ground plane / finger
  const field = new THREE.Group(); group.add(field);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const c = new THREE.QuadraticBezierCurve3(V(-8 + Math.cos(a) * 2.6, 0.2, Math.sin(a) * 2.6), V(-8 + Math.cos(a) * 4.5, 2.2, Math.sin(a) * 4.5), V(-8 + Math.cos(a) * 6.5, -0.1, Math.sin(a) * 5.2));
    const m = new THREE.Mesh(new THREE.TubeGeometry(c, 16, 0.05, 5), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.6 }));
    field.add(m);
  }
  const toFinger = new THREE.Group(); group.add(toFinger);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const m = tube([V(-8 + Math.cos(a) * 1.6, 0.2, Math.sin(a) * 1.6), V(-8 + Math.cos(a) * 0.8, 1.6, Math.sin(a) * 0.8)], 0.06, 0xfacc15, 0x664400); toFinger.add(m); }

  // the measuring circuit
  const osc = liveBox(9, 0.8, 4.2, '#0e7490', { ppu: 60 }); osc.position.set(7, 0.4, -3.5);
  add(osc, { id: 'osc', info: 'tblk', extra: 'osc', name: 'Charge/discharge oscillator' });
  const ctr = liveBox(9, 0.8, 4.2, '#155e75', { ppu: 60 }); ctr.position.set(7, 0.4, 2.2);
  add(ctr, { id: 'ctr', info: 'tblk', extra: 'ctr', name: 'Cycle counter' });
  const adc = liveBox(9, 0.8, 4.2, '#166534', { ppu: 60 }); adc.position.set(18, 0.4, -0.6);
  add(adc, { id: 'adcb', info: 'tblk', extra: 'adc', name: '12-bit SAR ADC' });
  group.add(tube([V(-5, 0.3, 0), V(2.5, 0.3, -3.5)], 0.12, 0x22d3ee));
  group.add(tube([V(7, 0.9, -1.4), V(7, 0.9, 0.1)], 0.12, 0x22d3ee));

  const ATT = [['0 dB', '≈ 100–950 mV', 0.8], ['2.5 dB', '≈ 100–1250 mV', 1.1], ['6 dB', '≈ 150–1750 mV', 1.5], ['11 dB', '≈ 150–2450 mV', 2.2]];
  let t = 0;
  function draw(ui) {
    const on = S.finger;
    finger.position.set(-8, on ? 5.2 : 10.5, on ? 0.2 : 2.5);
    toFinger.visible = !!on;
    const C = on ? 18 : 6, cnt = on ? 14 : 68;
    osc.userData.text(['pad capacitance', `≈ ${C} pF (Illustrative)`]);
    ctr.userData.text(['touchRead(T0)', `${cnt}`]);
    const [att, range, v] = ATT[S.adc];
    adc.userData.text(['analogRead(34)', S.adc >= 0 ? `${Math.round(v / 3.3 * 4095 * 1.15)} · ${att}` : '']);
    const lv = []; const per = on ? 10 : 3;
    for (let i = 0; i < 60; i++) lv.push(Math.floor(i / per) % 2 ? 0 : 1);
    ui?.scope.show({ title: `${on ? 'touched: slower charging, fewer cycles' : 'untouched: fast charging, many cycles'}`, unit: 'same measurement window', channels: [{ name: 'charge', color: '#22d3ee', levels: lv, hi: 'DREFH' }], marks: [] });
  }
  const act = (id, ui) => {
    if (id === 'touch') {
      S.finger = S.finger ? 0 : 1; draw(ui);
      ui.caption(S.finger ? 2 : 1, 2, S.finger
        ? 'Touched. Your finger is a conductor connected (loosely) to ground through your body: it adds capacitance between the pad and ground, here from about 6 to about 18 pF. A bigger capacitor takes longer to charge with the same current, so fewer charge-discharge cycles fit into the measurement window: touchRead() falls from about 68 to about 14. A program compares it with a threshold, or the hardware does and wakes the chip from deep sleep.'
        : 'Untouched. The touch circuit charges the pad with a small constant current until it reaches an upper threshold (DREFH), then discharges it to a lower one (DREFL), again and again. It counts how many cycles happen in a fixed time window. A small capacitance charges fast: many cycles.', 'Standard');
    }
    if (id === 'adc') {
      S.adc = (S.adc + 1) % ATT.length; draw(ui);
      const [att, range] = ATT[S.adc];
      ui.caption(S.adc + 1, ATT.length, `ADC attenuation ${att}: the ESP32's ADC measures 0–1.1 V internally; an attenuator in front of it scales larger inputs down. At ${att} the useful range is ${range} (Standard, ESP-IDF). analogRead() gives 0–4095 (12 bits). The response is not straight near the ends, and its internal reference varies from chip to chip between about 1.0 and 1.2 V: ESP-IDF corrects it with calibration values burnt into eFuse at the factory. Arduino defaults to 11 dB, so 3.3 V reads close to 4095. And remember: ADC2 pins cannot be read while Wi-Fi is on; use ADC1 pins (32–39).`, 'Standard');
    }
  };
  const update = (dt, viewer) => { t += dt; field.children.forEach((m, i) => { m.material.opacity = 0.35 + 0.3 * Math.sin(t * 3 + i); }); viewer.invalidate(); return true; };
  const init = (ui) => draw(ui);
  return { key: 'touch', group, parts, frameScale: 0.75, viewDir: V(-0.2, 0.9, 0.9), initialExplode: 0, update, act, init };
}

export const TOUCHINFO = {
  levelInfo(level) {
    if (level !== 'touch') return null;
    return {
      title: 'Touch sensing and the ADC', subtitle: '10 touch pads · 2 × 12-bit SAR ADC, 18 channels · 2 × 8-bit DAC', badge: 'Standard', noScale: true,
      what: 'A touch sensor measures capacitance: how much charge a pad holds per volt. The ESP32 charges and discharges the pad between two thresholds with a fixed current and counts the cycles in a fixed time; a finger near the pad adds capacitance, slows the cycles and lowers the count. Beside it, the ADC turns a voltage into a 12-bit number.',
      why: 'Touch buttons have no moving parts, work through glass or plastic, and cost only a copper shape on the board. The ADC is how sensors that produce a voltage (light, temperature, a potentiometer) become numbers.',
      deeper: [
        'Press "Touch the pad" to see the count fall, and "ADC attenuation" for the four input ranges.',
        'Try it: Serial.println(touchRead(4)); in loop(), then touch a jumper wire on GPIO4. The exact numbers depend on wire length and the board.',
        'Touch pads can wake the chip from deep sleep: esp_sleep_enable_touchpad_wakeup().',
        'Your Uno\'s ADC was 10-bit with a 5 V reference; the ESP32\'s is 12-bit but less linear: good for "how bright", less for precise measurement. External ADC chips are used when precision matters.',
      ],
      facts: [['Touch pads', 'T0–T9 on GPIO4, 0, 2, 15, 13, 12, 14, 27, 33, 32'], ['ADC1', '8 channels, GPIO32–39'], ['ADC2', '10 channels, not usable with Wi-Fi on'], ['Resolution', '12 bits (0–4095)'], ['DAC', '8 bits on GPIO25 and GPIO26'], ['Hall sensor', 'built in (removed in later ESP32 chips)']],
      actions: [['touch', '☝ Touch the pad'], ['adc', '⏚ ADC attenuation (4 steps)']],
      space: 'Analog circuits drift with temperature, and a satellite swings by tens of degrees every orbit as it passes from sunlight into Earth\'s shadow. Flight designs measure a known reference voltage with every reading and correct for it, the same idea as the ESP32\'s eFuse calibration but repeated continuously.',
    };
  },
  PARTS: {
    tblk: (s, id) => {
      const T = {
        pcb: ['Circuit board', 'ground plane underneath', 'The pad\'s neighbour: the ground copper forms the other plate of the pad\'s capacitor.', 'Every capacitance is between two conductors.'],
        pad: ['Touch pad', 'a copper area wired to T0 (GPIO4)', 'Any conductor can be a pad: a copper shape, a wire, a screw.', 'The sensor is just geometry.'],
        cover: ['Plastic cover', 'a dielectric', 'An insulator between the finger and the pad. Thin covers work; thick ones reduce the change and need a lower threshold.', 'Sealed, waterproof buttons.'],
        finger: ['Your finger', 'a conductor tied loosely to ground', 'Your body is a large conductor with capacitance to its surroundings; near the pad it adds a capacitor in parallel.', 'That extra capacitance is what is detected.'],
        osc: ['Charge/discharge oscillator', 'between DREFH and DREFL', 'A current source charges the pad to the upper threshold, then discharges it to the lower one, repeatedly.', 'Turns a capacitance into a frequency.'],
        ctr: ['Cycle counter', 'over a fixed window', 'Counts oscillation cycles during the measurement time. More capacitance, fewer cycles.', 'Turns the frequency into a number.'],
        adc: ['12-bit SAR ADC', 'successive approximation', 'Finds the voltage by a binary search of 12 comparisons against an internal DAC, like your Uno\'s 10-bit ADC.', 'Voltages into numbers.'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: id === 'pcb' || id === 'cover' || id === 'finger' ? 'Illustrative' : 'Standard', what: T[2], why: T[3] };
    },
  },
};
