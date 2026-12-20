// Peripheral level: I/O port B, bit by bit. Three registers (DDRB, PORTB, PINB) as rows of 8 bits wired to
// the 8 legs of port B. Click a bit to change it (as an instruction would); the legs, the pull-ups and the
// register watch follow. Behaviour Standard (datasheet "I/O Ports"); layout Illustrative.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube } from './kit.js';
import { liveBox } from './core.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LEG = ['PB0 D8', 'PB1 D9', 'PB2 D10', 'PB3 D11', 'PB4 D12', 'PB5 D13', 'PB6 XTAL1', 'PB7 XTAL2'];
const ROWS = [['DDRB', '0x24', -7], ['PORTB', '0x25', -4.2], ['PINB', '0x23', -1.4]];

export function buildGpio(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.gpioUI || (state.gpioUI = { ddr: 0, port: 0, button: false, step: 0, mode: null });
  S.step = 0; S.mode = null;
  let ui = null;
  const base = block(36, 0.2, 24, '#0f1828', '', ''); base.position.set(0, -0.1, 0.5); group.add(base);
  const bx = (b) => 9.8 - b * 2.8; // bit 7 on the left, bit 0 on the right

  // ---------- Register rows ----------
  const cells = {};
  for (const [name, addr, z] of ROWS) {
    const lab = liveBox(5.4, 0.4, 2, '#0f1828', { ppu: 60 }); lab.position.set(-14.5, 0.2, z); lab.userData.text([addr, name], '#cbd5e1'); group.add(lab);
    cells[name] = [];
    const row = new THREE.Group();
    for (let b = 0; b < 8; b++) {
      const m = liveBox(2.3, 0.7, 2, '#273449', { ppu: 80 }); m.position.set(bx(b), 0.35, z);
      m.userData.onPick = () => click(name, b);
      add(m, { id: `${name}${b}`, info: 'gbit', extra: { name, b }, name: `${name} bit ${b}`, label: false });
      cells[name].push(m);
    }
    group.add(row);
  }
  // ---------- Legs, pull-ups, the LED on PB5 and a push button on PB4 ----------
  const legs = [], pulls = [];
  for (let b = 0; b < 8; b++) {
    const leg = liveBox(2.5, 0.8, 2.6, '#64748b', { ppu: 70 }); leg.position.set(bx(b), 0.4, 6.4);
    add(leg, { id: `leg${b}`, info: 'gleg', extra: b, name: LEG[b], label: false });
    legs.push(leg);
    const pu = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 1.6), new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x3a2400 }));
    pu.position.set(bx(b) + 0.9, 0.9, 3.6); pu.visible = false; group.add(pu); pulls.push(pu);
    group.add(tube([V(bx(b), 0.75, -0.4), V(bx(b), 0.75, 5.1)], 0.08, 0x64748b));
  }
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0, transparent: true, opacity: 0.9 });
  const led = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.4, 20), ledMat); led.position.set(bx(5), 0.7, 9.6);
  const ledG = new THREE.Group(); ledG.add(led); add(ledG, { id: 'led', info: 'gpart', extra: 'led', name: '"L" LED on PB5', labelAnchor: V(bx(5) + 0.8, 1.4, 9.6) });
  const btn = liveBox(2.2, 0.9, 2.2, '#334155', { ppu: 60 }); btn.position.set(bx(4), 0.45, 9.6); btn.userData.onPick = () => { S.button = !S.button; refresh(); };
  add(btn, { id: 'button', info: 'gpart', extra: 'button', name: 'Push button on PB4 (to GND)', labelAnchor: V(-1.1, 0.45, 1.1) });

  // ---------- The logic of one port (datasheet behaviour) ----------
  const bit = (v, b) => (v >> b) & 1;
  function legLevel(b) {
    if (b >= 6) return { v: null, why: 'crystal' };
    if (bit(S.ddr, b)) return { v: bit(S.port, b), why: 'driven' };
    if (b === 4 && S.button) return { v: 0, why: 'button' };
    if (bit(S.port, b)) return { v: 1, why: 'pull-up' };
    return { v: null, why: 'floating' };
  }
  function pin() { let v = 0; for (let b = 0; b < 8; b++) { const l = legLevel(b); if (l.v) v |= 1 << b; } return v; }
  function drawBit(m, on, label) { m.userData.draw((x, W, H) => { x.fillStyle = on ? '#16a34a' : '#273449'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${H * 0.26}px DejaVu Sans Mono`; x.fillText(label, W / 2, H * 0.28); x.font = `bold ${H * 0.42}px DejaVu Sans Mono`; x.fillText(String(on), W / 2, H * 0.7); }); }
  function refresh() {
    const pv = pin();
    for (let b = 0; b < 8; b++) {
      drawBit(cells.DDRB[b], bit(S.ddr, b), `bit ${b}`); drawBit(cells.PORTB[b], bit(S.port, b), `bit ${b}`); drawBit(cells.PINB[b], bit(pv, b), `bit ${b}`);
      const l = legLevel(b);
      legs[b].userData.text([LEG[b], l.v === null ? (l.why === 'crystal' ? 'XTAL' : 'floats') : l.v ? '5 V' : '0 V'], l.v ? '#facc15' : '#fff');
      pulls[b].visible = !bit(S.ddr, b) && !!bit(S.port, b) && b < 6;
    }
    ledMat.emissive.setHex(legLevel(5).v ? 0xfacc15 : 0);
    btn.userData.text(['PB4', S.button ? 'pressed' : 'button'], S.button ? '#facc15' : '#fff');
    ui?.watch.show([{ name: 'DDRB', addr: '0x24', value: S.ddr, note: '1 = output' }, { name: 'PORTB', addr: '0x25', value: S.port, note: 'output level, or pull-up for an input' }, { name: 'PINB', addr: '0x23', value: pv, note: 'the legs as read (a floating leg is drawn as 0)' }], 'Register watch · port B');
  }
  function click(name, b) {
    if (b >= 6) { ui?.toast('PB6 and PB7 carry the 16 MHz resonator on the Uno: leave them alone.'); return; }
    if (name === 'DDRB') S.ddr ^= 1 << b;
    else if (name === 'PORTB') S.port ^= 1 << b;
    else { S.port ^= 1 << b; ui?.toast(`Writing 1 to PINB bit ${b} toggles PORTB bit ${b} (a hardware shortcut: one SBI instruction toggles a pin).`); }
    refresh();
  }

  const SCRIPTS = {
    output: [null,
      ['Make it an output', 'DDRB |= 1 << 5 (one SBI instruction). The output driver of PB5 is connected to the leg. PORTB bit 5 is still 0, so the driver pulls the leg to 0 V.', () => { S.ddr = 0x20; S.port = 0; }],
      ['Drive it high', 'PORTB |= 1 << 5. The driver now connects the leg to 5 V; the "L" LED (through the board\'s buffer) lights. PINB bit 5 also reads 1: the input side always watches the leg, even for an output.', () => { S.port = 0x20; }],
      ['Toggle with PINB', 'Writing 1 to PINB bit 5 flips PORTB bit 5: the LED goes out. This saves the read-modify-write of PORTB ^= 1 << 5.', () => { S.port ^= 0x20; }],
    ],
    pullup: [null,
      ['An input with nothing on it', 'DDRB bit 4 = 0, PORTB bit 4 = 0: the leg is an input and connected to nothing. It "floats": stray charge decides what PINB reads, and it can change with your hand nearby.', () => { S.ddr = 0; S.port = 0; S.button = false; }],
      ['Switch on the pull-up', 'pinMode(12, INPUT_PULLUP) sets PORTB bit 4 = 1 while DDRB bit 4 = 0: an internal resistor of 20–50 kΩ (amber) now pulls the leg up to 5 V. PINB bit 4 reads 1.', () => { S.port = 0x10; }],
      ['Press the button', 'The button connects the leg to GND, overpowering the weak pull-up (only about 0.1–0.25 mA flows). PINB bit 4 reads 0. Pressed = 0 is the usual convention with pull-ups.', () => { S.button = true; }],
      ['Release', 'The pull-up wins again: PINB bit 4 = 1. digitalRead(12) is, in the end, a read of PINB and a test of bit 4.', () => { S.button = false; }],
    ],
  };
  const act = (id, u) => {
    ui = u;
    if (id === 'clear') { S.ddr = 0; S.port = 0; S.button = false; S.mode = null; S.step = 0; u.caption(0); refresh(); return; }
    const sc = SCRIPTS[id]; if (!sc) return;
    if (S.mode !== id) { S.mode = id; S.step = 0; }
    S.step = (S.step + 1) % sc.length;
    if (!S.step) { u.caption(0); return; }
    sc[S.step][2](); refresh();
    u.caption(S.step, sc.length - 1, `${sc[S.step][0]}. ${sc[S.step][1]}`, 'Standard');
  };
  const init = (u) => { ui = u; refresh(); };
  return { key: 'gpio', group, parts, frameScale: 0.78, viewDir: V(0, 1, 0.8), initialExplode: 0, act, init };
}

export const GPIOINFO = {
  levelInfo(level) {
    if (level !== 'gpio') return null;
    return {
      title: 'I/O port B', subtitle: 'DDRB · PORTB · PINB · click any bit · layout Illustrative', badge: 'Standard', noScale: true,
      what: 'Each port has three registers with one bit per leg. DDRx chooses the direction (1 = output). PORTx sets the output level, or, for an input, switches on the pull-up resistor. PINx reads what is actually on the leg. Click any bit here to change it, as an instruction would.',
      why: 'Three plain registers are the whole interface between software and a pin: digitalWrite, pinMode and digitalRead end in exactly these bits. Knowing them lets you change eight pins in one instruction, or toggle one in two cycles.',
      deeper: ['Try "Output: light the LED" and "Input with pull-up".', 'Click a PINB bit: writing 1 there toggles the matching PORTB bit.', 'PB6 and PB7 are wired to the resonator on the Uno; with the internal oscillator they could be used as I/O.', 'The gates level shows the circuit behind one bit: two flip-flops, a driver, a pull-up transistor and a synchroniser.'],
      facts: [['Port B', 'PB0–PB7 (D8–D13, crystal)'], ['Port C', 'PC0–PC6 (A0–A5, RESET)'], ['Port D', 'PD0–PD7 (D0–D7)'], ['Pull-up', '20–50 kΩ'], ['Current per pin', '20 mA recommended, 40 mA absolute maximum']],
      html: '<div class="try"><b>Try it on your board</b><br>Upload: <code>void setup(){ DDRB = 0x20; } void loop(){ PINB = 0x20; delay(500); }</code>. The L LED blinks, toggled by writing to PINB.</div>',
      actions: [['output', '💡 Output: light the LED (3 steps)'], ['pullup', '⏚ Input with pull-up (4 steps)'], ['clear', '⟲ All bits to 0 (as after reset)']],
      space: 'An unused input left floating can switch on and off by itself and draw extra current; flight software sets every unused pin to a defined state (output low, or input with pull-up) at start-up and re-writes these registers periodically, in case a bit was flipped by radiation.',
    };
  },
  PARTS: {
    gbit: (s, { name, b }) => ({ title: `${name} bit ${b}`, subtitle: { DDRB: 'direction', PORTB: 'output level or pull-up', PINB: 'the leg as read' }[name], badge: 'Standard', what: { DDRB: '1 makes the leg an output: its driver is connected.', PORTB: 'For an output: 1 = 5 V, 0 = 0 V. For an input: 1 switches the pull-up resistor on.', PINB: 'Reading gives the logic level on the leg. Writing 1 toggles the PORTB bit.' }[name], why: 'Click it (in Inspect mode) to change it.' }),
    gleg: (s, b) => ({ title: `Leg: ${LEG[b]}`, subtitle: 'port B, bit ' + b, badge: 'Standard', what: 'The physical leg. Its voltage comes from the output driver (if DDRB bit is 1), the pull-up (input with PORTB bit 1), or whatever is connected outside.', why: 'This is where a register bit becomes a voltage.' }),
    gpart: (s, id) => (id === 'led' ? { title: '"L" LED', subtitle: 'PB5, through the LMV358 buffer', badge: 'Standard', what: 'Lights when PB5 is driven high.', why: 'The visible proof of one bit.' }
      : { title: 'Push button', subtitle: 'between PB4 (pin 12) and GND', badge: 'Illustrative', what: 'Not on the Uno: an example you could add on a breadboard. Click it to press or release.', why: 'Shows why inputs need a pull-up: without one, a released button leaves the leg floating.' }),
  },
};
