// Level 4: gates. Left, the circuit behind one I/O pin as the datasheet draws it ("General Digital I/O"):
// two D flip-flops, the output driver, the pull-up, the Schmitt trigger and the two-stage synchroniser.
// Right, an 8-bit ripple-carry adder made of 40 gates, adding 0x7F + 0x01 as the ADD on the core level did,
// with H, V and C coming out of the carries. Logic Standard; physical layout Illustrative.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm } from './kit.js';
import { liveBox } from './core.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const A_ = 0x7f, B_ = 0x01;

function adderTrace(a, b) {
  const cols = []; let c = 0;
  for (let i = 0; i < 8; i++) {
    const x = (a >> i) & 1, y = (b >> i) & 1, x1 = x ^ y, a1 = x & y, a2 = x1 & c, s = x1 ^ c, co = a1 | a2;
    cols.push({ i, x, y, cin: c, x1, a1, a2, s, co }); c = co;
  }
  return cols;
}

export function buildGates(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.gUI || (state.gUI = {});
  S.pin = 0; S.add = 0;
  const base = block(70, 0.2, 30, '#0f1828', '', ''); base.position.set(0, -0.1, 0); group.add(base);
  const sw = new Swarm(group, 0xffffff, 8, 0.3);

  // ---------- The pin circuit (left half) ----------
  const P = {};
  const PB = (id, x, z, w, d, c, t, sub) => { const m = liveBox(w, 1, d, c, { ppu: 54 }); m.position.set(x, 0.5, z); m.userData.text([sub, t]); P[id] = m; add(m, { id, info: 'gpin', extra: id, name: t, label: false }); return m; };
  PB('bus', -31, -2, 3, 18, '#155e75', 'Data bus', 'from the core');
  PB('ddr', -24, -8, 6, 3, '#1d4ed8', 'DDxn', 'D flip-flop');
  PB('port', -24, -2, 6, 3, '#1d4ed8', 'PORTxn', 'D flip-flop');
  PB('tog', -24, 4, 6, 3, '#334155', 'toggle', 'write 1 to PINxn');
  PB('pu', -15, -11, 6, 3, '#b45309', 'pull-up', 'PMOS, 20–50 kΩ');
  PB('drv', -15, -3.5, 6, 3.4, '#be185d', 'driver', 'enabled by DDxn');
  PB('pad', -6, -3.5, 4, 5, '#9ca3af', 'PIN', 'leg + ESD diodes');
  PB('schmitt', -15, 4, 6, 3, '#15803d', 'Schmitt', 'trigger');
  PB('sync', -15, 10, 6, 3.4, '#166534', 'synchroniser', 'latch + flip-flop');
  PB('pin', -24, 10, 6, 3, '#0f766e', 'PINxn', 'read through');
  const pw = new THREE.Group();
  for (const p of [[[-29.5, -8], [-27, -8]], [[-29.5, -2], [-27, -2]], [[-29.5, 4], [-27, 4]], [[-29.5, 10], [-27, 10]], [[-21, -8], [-18, -3.5]], [[-21, -2], [-18, -3.5]], [[-21, 4], [-21, -2]], [[-21, -8], [-18, -11]], [[-12, -11], [-6, -6]], [[-12, -3.5], [-8, -3.5]], [[-6, -1], [-6, 4], [-12, 4]], [[-15, 5.5], [-15, 8.3]], [[-18, 10], [-21, 10]]]) pw.add(tube(p.map(([x, z]) => V(x, 1.1, z)), 0.13, 0x22d3ee, 0x0a4050));
  add(pw, { id: 'pwires', info: 'gpin', extra: 'wires', name: 'One I/O pin, as the datasheet draws it', labelAnchor: V(-31, 1.1, -11) });
  const PIN_STEPS = [null,
    ['Write DDxn', 'pinMode(13, OUTPUT) ends in an instruction that writes DDRB. On the next clock edge the DDxn flip-flop (a D flip-flop: it copies its input when the clock rises, and holds it in between) stores 1. Its output switches the driver on.', ['bus', 'ddr', 'drv'], { ddr: 1, port: 0, pad: 0 }],
    ['Write PORTxn', 'digitalWrite(13, HIGH) writes PORTB. The PORTxn flip-flop stores 1; the enabled driver now connects the pad to VCC through its PMOS transistor (the next level shows it).', ['bus', 'port', 'drv', 'pad'], { ddr: 1, port: 1, pad: 1 }],
    ['The pad', 'The leg rises to 5 V in a few nanoseconds. Two diodes beside the pad clamp anything above VCC or below GND, protecting the gates from static electricity.', ['pad'], { ddr: 1, port: 1, pad: 1 }],
    ['Schmitt trigger', 'The input side always watches the pad. A Schmitt trigger switches at two different thresholds (higher going up, lower going down), so a slow or noisy edge gives one clean transition instead of a burst of them.', ['pad', 'schmitt'], { ddr: 1, port: 1, pad: 1 }],
    ['Synchroniser', 'The outside world is not in step with the clock. If a flip-flop samples a signal exactly while it changes, it can hang between 0 and 1 for a moment ("metastability"). Two stages in a row give the first one a whole clock period to settle. Cost: PINxn shows the pad about one clock late.', ['schmitt', 'sync'], { ddr: 1, port: 1, pad: 1 }],
    ['Read PINxn', 'digitalRead or IN r24, PINB puts the synchronised value on the data bus. The pull-up (top) stays off: it turns on only when DDxn = 0 and PORTxn = 1.', ['sync', 'pin', 'bus'], { ddr: 1, port: 1, pad: 1 }],
  ];

  // ---------- The 8-bit adder (right half) ----------
  const cx = (i) => 27 - i * 3.6;
  const G = [];
  const gate = (i, row, z, kind, c) => { const m = liveBox(2.8, 0.8, 2.0, c, { ppu: 60 }); m.position.set(cx(i), 0.4, z); group.add(m); G.push({ m, i, row, kind }); return m; };
  const ins = [], outs = [];
  for (let i = 0; i < 8; i++) {
    const io = liveBox(2.8, 0.6, 2.4, '#334155', { ppu: 60 }); io.position.set(cx(i), 0.3, -11.5); group.add(io); ins.push(io);
    gate(i, 'x1', -8, 'XOR', '#7c3aed'); gate(i, 'a1', -5, 'AND', '#0f766e'); gate(i, 's', -2, 'XOR', '#7c3aed'); gate(i, 'a2', 1, 'AND', '#0f766e'); gate(i, 'co', 4, 'OR', '#b45309');
    const o = liveBox(2.8, 0.6, 2.4, '#334155', { ppu: 60 }); o.position.set(cx(i), 0.3, 8); group.add(o); outs.push(o);
  }
  const aw = new THREE.Group();
  for (let i = 0; i < 7; i++) aw.add(tube([V(cx(i), 1.0, 4), V(cx(i) - 1.8, 1.0, 4), V(cx(i) - 1.8, 1.0, -2), V(cx(i + 1), 1.0, -2)], 0.1, 0xf59e0b, 0x5a3a00));
  for (let i = 0; i < 8; i++) aw.add(tube([V(cx(i), 1.0, -10.3), V(cx(i), 1.0, 6.8)], 0.06, 0x64748b));
  group.add(aw);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(30, 1, 22), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(14.4, 0.5, -1.7);
  add(hit, { id: 'adder', info: 'gpin', extra: 'adder', name: '8-bit ripple-carry adder (40 gates)', labelAnchor: V(-15, 0.5, -11) });
  const flags = liveBox(12, 0.6, 2.6, '#273449', { ppu: 60 }); flags.position.set(14.4, 0.3, 11.6); group.add(flags);
  const fa = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1, 16), new THREE.MeshBasicMaterial({ visible: false })); fa.position.set(cx(0), 0.5, -2);
  add(fa, { id: 'fa', info: 'gpin', extra: 'fa', name: 'One full adder: 2 XOR, 2 AND, 1 OR', labelAnchor: V(1.6, 0.5, 8) });

  function paintAdder(upto) {
    const cols = adderTrace(A_, B_);
    for (let i = 0; i < 8; i++) {
      const c = cols[i], done = i <= upto;
      ins[i].userData.text([`bit ${i}: A B Cin`, `${c.x} ${c.y} ${done ? c.cin : '·'}`]);
      outs[i].userData.text(['sum', done ? String(c.s) : '·'], done && c.s ? '#86efac' : '#fff');
    }
    for (const g of G) { const c = cols[g.i], done = g.i <= upto; const v = c[g.row]; g.m.userData.text([`${g.kind} ${done ? v : '·'}`], done && v ? '#facc15' : '#fff'); g.m.userData.topMat.emissive.setHex(g.i === upto ? 0x2a1f00 : 0); }
    const C = cols[7].co, H = cols[3].co, Vf = cols[7].cin ^ cols[7].co, R = cols.reduce((r, c) => r | (c.s << c.i), 0);
    flags.userData.text(['result · flags', upto >= 7 ? `${'0x' + R.toString(16).toUpperCase()}  H${H} V${Vf} C${C}` : 'adding…'], upto >= 7 ? '#86efac' : '#fff');
    return { cols, R, C, H, Vf };
  }
  function paintPin(st) {
    for (const [k, m] of Object.entries(P)) m.userData.topMat.emissive.setHex(st && st.hi.includes(k) ? 0x2a2a10 : 0);
    const v = st?.v || { ddr: 0, port: 0, pad: 0 };
    P.ddr.userData.text(['D flip-flop', `DDxn = ${v.ddr}`]); P.port.userData.text(['D flip-flop', `PORTxn = ${v.port}`]); P.pad.userData.text(['leg', v.pad ? '5 V' : '0 V'], v.pad ? '#facc15' : '#fff');
  }

  const act = (id, ui) => {
    if (id === 'pin') {
      S.pin = (S.pin + 1) % PIN_STEPS.length;
      if (!S.pin) { paintPin(null); ui.caption(0); return; }
      const [n, t, hi, v] = PIN_STEPS[S.pin];
      paintPin({ hi, v });
      ui.caption(S.pin, PIN_STEPS.length - 1, `${n}. ${t}`, 'Standard');
      if (S.pin === 5) ui.scope.show({ title: 'pad and PINxn', unit: '62.5 ns per division', channels: [{ name: 'CLK', color: '#a78bfa', levels: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0], hi: '5 V' }, { name: 'pad', color: '#facc15', levels: [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1], hi: '5 V' }, { name: 'PINxn', color: '#4ade80', levels: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1], hi: '1' }], marks: [{ from: 3, to: 8, label: 'synchroniser delay' }] });
      else ui.scope.hide();
      return;
    }
    if (id !== 'add') return;
    S.add = (S.add + 1) % 10;
    if (!S.add) { paintAdder(-1); ui.caption(0); ui.watch.hide(); return; }
    const k = S.add - 1;
    if (k <= 7) {
      const { cols } = paintAdder(k); const c = cols[k];
      sw.start([V(cx(k), 1.4, -10), V(cx(k), 1.4, 4), ...(k < 7 ? [V(cx(k) - 1.8, 1.4, 4), V(cx(k) - 1.8, 1.4, -2), V(cx(k + 1), 1.4, -2)] : [])], 0.9);
      ui.caption(S.add, 9, `Bit ${k}: A = ${c.x}, B = ${c.y}, carry in = ${c.cin}. XOR gives ${c.x1}; XOR with the carry gives the sum ${c.s}. The two ANDs and the OR make the carry out ${c.co}, which ripples to bit ${k + 1}.${k === 0 ? ' A full adder adds three bits and outputs two: sum and carry, the same as adding one column of a written sum.' : ''}${k === 3 ? ' This carry out of bit 3 becomes the H flag (half carry), used for decimal arithmetic.' : ''}`, 'Standard');
    } else {
      const { R, C, H, Vf } = paintAdder(7);
      ui.caption(S.add, 9, `Result 0x${R.toString(16).toUpperCase()}: the carry stopped at bit 7, so C = ${C}. H = ${H} (carry out of bit 3). V = carry into bit 7 XOR carry out of bit 7 = ${Vf}: two positive numbers gave a negative one. Exactly the flags the core level showed for ADD r17, r18. The real ALU is faster than this ripple (the carry would otherwise cross 8 stages), but its logic is the same.`, 'Standard');
      ui.watch.show([{ name: 'A (r17)', value: A_ }, { name: 'B (r18)', value: B_ }, { name: 'sum', value: R }, { name: 'SREG', addr: '0x5F', value: (H << 5) | ((((R >> 7) & 1) ^ Vf) << 4) | (Vf << 3) | (((R >> 7) & 1) << 2) | ((R === 0 ? 1 : 0) << 1) | C, bits: ['I', 'T', 'H', 'S', 'V', 'N', 'Z', 'C'] }], 'Register watch · adder');
    }
  };
  const update = (dt, viewer) => { const m = sw.update(dt); if (m) viewer.invalidate(); return m; };
  const init = () => { paintAdder(-1); paintPin(null); };
  return { key: 'gates', group, parts, frameScale: 0.76, viewDir: V(0, 1, 0.75), initialExplode: 0, update, act, init, stop: () => sw.stop() };
}

export const GATESINFO = {
  levelInfo(level) {
    if (level !== 'gates') return null;
    return {
      title: 'Gates', subtitle: 'one I/O pin · an 8-bit adder · logic Standard, layout Illustrative', badge: 'Standard', noScale: true,
      what: 'Below the registers are logic gates: AND, OR, XOR, NOT, and flip-flops that remember one bit. Left: the circuit behind every I/O pin, as drawn in the datasheet. Right: an 8-bit adder built from 40 gates, eight "full adders" in a row, each passing its carry to the next.',
      why: 'Every register bit you have met is a flip-flop, and every calculation is gates. Seeing the adder makes the flags concrete: C, H and V are just particular carry wires.',
      deeper: ['"Follow one pin" goes from a write on the data bus, through the flip-flops and the driver to the leg, and back through the Schmitt trigger and the synchroniser.', '"Add 0x7F + 0x01" ripples a carry from bit 0 to bit 7 and produces H, V and C.', 'A D flip-flop is itself about 20 transistors; a 2-input NAND is 4. The transistor level shows how a gate is built from switches.', 'The AVR\'s real ALU is not documented at gate level; this adder shows the principle (Illustrative structure, Standard logic).'],
      facts: [['Full adder', 'S = A ⊕ B ⊕ Cin; Cout = AB + Cin(A ⊕ B)'], ['Gates per bit', '5 (2 XOR, 2 AND, 1 OR)'], ['H flag', 'carry out of bit 3'], ['V flag', 'carry into bit 7 ⊕ carry out of bit 7'], ['Synchroniser delay', 'about 1 clock (datasheet: ½–1½)']],
      actions: [['pin', '↯ Follow one pin (6 steps)'], ['add', '+ Add 0x7F + 0x01 (9 steps)']],
      space: 'A flip-flop can be flipped by a single heavy ion: a "single-event upset". Radiation-hardened designs replace each flip-flop with three and a voting gate (triple modular redundancy), or with special "DICE" cells that need two nodes hit at once to change state.',
    };
  },
  PARTS: {
    gpin: (s, id) => {
      const T = {
        bus: ['Data bus', '8 bits', 'Carries the value of an OUT, SBI or ST instruction to the selected register.', 'The write path into the pin logic.'],
        ddr: ['DDxn flip-flop', 'direction', 'Stores 1 for output. Its output enables the driver.', 'A register bit is a flip-flop.'],
        port: ['PORTxn flip-flop', 'level or pull-up', 'Stores the output level; for an input it enables the pull-up.', 'One bit, two jobs.'],
        tog: ['Toggle logic', 'write 1 to PINxn', 'Writing 1 to PINxn inverts PORTxn: a small XOR in front of the flip-flop.', 'One instruction toggles a pin.'],
        pu: ['Pull-up transistor', 'PMOS, 20–50 kΩ', 'On when DDxn = 0, PORTxn = 1 and the global PUD bit is 0.', 'A defined input level without an external resistor.'],
        drv: ['Output driver', 'a large CMOS inverter pair', 'Enabled by DDxn; drives the pad high or low with up to 20 mA (40 mA maximum).', 'Many times stronger than an internal gate.'],
        pad: ['Pad', 'leg, with protection diodes', 'Where the bond wire lands; two diodes clamp it to VCC and GND.', 'Survives static discharges when you touch the pins.'],
        schmitt: ['Schmitt trigger', 'hysteresis', 'Switches high above about 0.6 VCC and low below about 0.3 VCC.', 'Clean edges from slow or noisy inputs.'],
        sync: ['Synchroniser', 'latch and flip-flop', 'Two stages clocked by the system clock.', 'Prevents metastability from reaching the core.'],
        pin: ['PINxn', 'read port', 'Puts the synchronised value on the data bus when PINx is read.', 'The read path.'],
        wires: ['Pin circuit', 'datasheet figure "General Digital I/O"', 'The same circuit repeats for each of the 23 I/O legs.', 'Simplified: the real figure adds sleep control and alternate functions.'],
        adder: ['8-bit ripple-carry adder', '8 full adders', 'Adds two bytes; the carry ripples from bit 0 to bit 7.', 'The heart of ADD, ADC, SUB, CP.'],
        fa: ['Full adder', 'one bit column', 'Adds A, B and a carry in; gives a sum bit and a carry out.', 'Chain eight for a byte, 32 for a 32-bit CPU.'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: id === 'adder' || id === 'fa' ? 'Illustrative' : 'Standard', what: T[2], why: T[3] };
    },
  },
};
