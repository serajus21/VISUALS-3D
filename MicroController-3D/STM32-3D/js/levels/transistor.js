// Level 5: transistors, in cross-section. A planar CMOS inverter (the kind of pair that drives a pin),
// a floating-gate flash cell, and a six-transistor SRAM cell. How they work: Standard (textbook device
// physics). Dimensions: Illustrative (ST does not publish the STM32F103's process in its datasheet).
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm, liveBox } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const link = (port) => `${location.protocol}//${location.hostname}:${port}/`;

export function buildTransistor(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.trUI || (state.trUI = {});
  S.inv = 0; S.flash = 0; S.sram = 0;
  const box = (w, h, d, color, x, y, z, opts = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.6, transparent: !!opts.op, opacity: opts.op || 1, emissive: 0 })); m.position.set(x, y, z); return m; };
  // labels stand upright above each structure, facing the viewer
  const tag = (x, z, lines, c = '#0f1828', w = 5) => { const m = liveBox(w, 0.2, 2.2, c, { ppu: 60 }); m.rotation.x = Math.PI / 2; m.position.set(x, 6, 0); m.userData.text(lines, '#e2e8f0'); group.add(m); return m; };
  const sw = new Swarm(group, 0x93c5fd, 10, 0.18), sw2 = new Swarm(group, 0xfca5a5, 10, 0.18);

  // ---------- 1. CMOS inverter, cut open (x -30 .. -8) ----------
  const inv = new THREE.Group();
  inv.add(box(22, 3, 6, 0x8b6f4e, -19, -1.5, 0)); // p-type substrate
  const well = box(10, 2.4, 6, 0x4f6fa8, -13.5, -1.2, 0, { op: 0.9 }); inv.add(well); // n-well
  const nmos = [box(2.4, 0.8, 6, 0x60a5fa, -27, -0.4, 0), box(2.4, 0.8, 6, 0x60a5fa, -21.5, -0.4, 0)];
  const pmos = [box(2.4, 0.8, 6, 0xf87171, -16.5, -0.4, 0), box(2.4, 0.8, 6, 0xf87171, -11, -0.4, 0)];
  nmos.concat(pmos).forEach((m) => inv.add(m));
  const chN = box(3.1, 0.25, 6, 0x60a5fa, -24.25, -0.15, 0, { op: 0.0 }), chP = box(3.1, 0.25, 6, 0xf87171, -13.75, -0.15, 0, { op: 0.0 });
  inv.add(chN, chP);
  for (const x of [-24.25, -13.75]) { inv.add(box(3.1, 0.12, 6, 0xe5e7eb, x, 0.06, 0)); inv.add(box(3.1, 0.9, 6, 0x9ca3af, x, 0.57, 0)); }
  add(inv, { id: 'inv', info: 'tr', extra: 'inv', name: 'CMOS inverter (NMOS left, PMOS right)', labelAnchor: V(-30, 0, 3) });
  const metal = new THREE.Group();
  const post = (x, c) => metal.add(box(0.5, 3, 0.5, c, x, 1.3, 0));
  post(-27, 0x64748b); post(-21.5, 0xfacc15); post(-16.5, 0xfacc15); post(-11, 0xef4444); post(-24.25, 0x22d3ee); post(-13.75, 0x22d3ee);
  metal.add(box(5.6, 0.3, 0.6, 0xfacc15, -19, 2.8, 0), box(10.6, 0.3, 0.6, 0x22d3ee, -19, 3.4, 0.9));
  add(metal, { id: 'metal', info: 'tr', extra: 'metal', name: 'Metal: IN (cyan), OUT (yellow), GND, VDD', labelAnchor: V(-19, 3.4, 0.9), explode: V(0, 2, 0) });
  const invTag = tag(-19, 5, ['input → output', 'IN = 0 → OUT = 1'], '#0f1828', 9);

  // ---------- 2. Flash cell (x -3 .. 9) ----------
  const fl = new THREE.Group();
  fl.add(box(12, 3, 6, 0x8b6f4e, 3, -1.5, 0));
  fl.add(box(2.4, 0.8, 6, 0x60a5fa, -1.5, -0.4, 0), box(2.4, 0.8, 6, 0x60a5fa, 7.5, -0.4, 0));
  fl.add(box(7, 0.1, 6, 0xe5e7eb, 3, 0.05, 0)); // tunnel oxide
  const fg = box(6.4, 0.8, 6, 0x6b7280, 3, 0.5, 0); fl.add(fg); // floating gate
  fl.add(box(6.4, 0.25, 6, 0xe5e7eb, 3, 1.03, 0)); // inter-poly dielectric
  const cg = box(6.4, 0.9, 6, 0x9ca3af, 3, 1.6, 0); fl.add(cg); // control gate
  add(fl, { id: 'flash', info: 'tr', extra: 'flash', name: 'Flash cell: floating gate', labelAnchor: V(-3, 0, 3) });
  const eGroup = new THREE.Group(); fl.add(eGroup);
  for (let i = 0; i < 18; i++) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshStandardMaterial({ color: 0x93c5fd, emissive: 0x1e3a8a })); e.position.set(0.3 + (i % 9) * 0.68, 0.5, -1.5 + Math.floor(i / 9) * 3); eGroup.add(e); }
  eGroup.visible = false;
  const flTag = tag(3, 5, ['floating gate', 'erased: reads 1'], '#0f1828', 8);

  // ---------- 3. SRAM cell, six transistors (x 14 .. 32) ----------
  const sr = new THREE.Group();
  const T6 = {};
  const tr = (id, x, z, c, t) => { const m = liveBox(3, 0.8, 2.2, c, { ppu: 60 }); m.position.set(x, 0.4, z); m.userData.text([t]); sr.add(m); T6[id] = m; };
  tr('p1', 19, -3, '#b91c1c', 'P1'); tr('n1', 19, 1, '#1d4ed8', 'N1'); tr('p2', 27, -3, '#b91c1c', 'P2'); tr('n2', 27, 1, '#1d4ed8', 'N2');
  tr('a1', 15, -1, '#475569', 'access'); tr('a2', 31, -1, '#475569', 'access');
  sr.add(tube([V(20.5, 1, -1), V(25.5, 1, -2.5)], 0.12, 0x22d3ee), tube([V(25.5, 1, -1), V(20.5, 1, 0.5)], 0.12, 0x22d3ee));
  sr.add(tube([V(13.5, 1, -6), V(13.5, 1, 4)], 0.14, 0xa78bfa), tube([V(32.5, 1, -6), V(32.5, 1, 4)], 0.14, 0xa78bfa), tube([V(13, 1, -1), V(33, 1, -1)].map((v) => v.setY(1.4)), 0.08, 0xf59e0b));
  add(sr, { id: 'sram', info: 'tr', extra: 'sram', name: 'SRAM cell: 6 transistors', labelAnchor: V(13.5, 1, -6) });
  const qTag = tag(23, 5, ['Q · Q̄', '1 · 0'], '#0f1828', 7);

  // ---------- Acts ----------
  function paintInv(inp) {
    chN.material.opacity = inp ? 0.95 : 0; chP.material.opacity = inp ? 0 : 0.95;
    chN.material.emissive.setHex(inp ? 0x1e40af : 0); chP.material.emissive.setHex(inp ? 0 : 0x991b1b);
    invTag.userData.text(['input → output', `IN = ${inp} → OUT = ${1 - inp}`]);
  }
  const INV = [null,
    ['IN = 0', 'The input is 0 V. The PMOS gate is 1.8 V below its source (the core logic runs at 1.8 V): holes gather under it and form a channel (red glow), connecting OUT to the supply. The NMOS has no channel: no electrons are attracted under its gate. OUT = 1, and almost no current flows, because one of the two is always off.', 0],
    ['IN = 1', 'The input rises to 1.8 V. Now electrons are drawn up under the NMOS gate and form an n-type channel (blue glow) from OUT to GND; the PMOS channel vanishes. OUT falls to 0 V. In between, for a nanosecond, both conduct a little: that switching moment is where CMOS spends most of its energy.', 1],
    ['The pin driver', 'The output driver of a pin is this same pair, made very wide (many gate fingers side by side), and powered from the 3.3 V I/O supply instead of the 1.8 V core supply, so that it can push 8 to 20 mA into an LED. An internal gate needs only microamps. Compare the 3D "FinFET" of your i5 in CPU-3D: the same idea, with the gate wrapped round a thin fin.', 0],
  ];
  const FL = [null,
    ['Erased', 'No extra electrons on the floating gate. A normal read voltage on the control gate is enough to open a channel: current flows, and the cell reads 1. Erased STM32 flash reads 0xFFFF_FFFF.', false, 'erased: reads 1'],
    ['Programming', 'A high voltage (made on the chip by a charge pump) on the control gate pulls electrons through the thin tunnel oxide onto the floating gate, which is surrounded by insulator on all sides.', 'go', 'programming…'],
    ['Programmed', 'The trapped electrons repel the channel: the same read voltage no longer opens it, no current flows, and the cell reads 0. Nothing holds them but the insulator, and they stay for decades (datasheet: 30 years at 85 °C after 1,000 cycles, Standard) without power.', true, 'programmed: reads 0'],
    ['Wear', 'Each erase pushes the electrons back out through the oxide, and each passage damages it a little, trapping charge in it. After many cycles the two states can no longer be told apart: hence the datasheet\'s 10,000 erase/write cycles for the STM32\'s flash. (It has no EEPROM; libraries emulate one by spreading writes over flash pages.)', true, 'after ~10,000 cycles: wears'],
  ];
  const SR = [null,
    ['Holding a 1', 'Two inverters, each feeding the other: P1/N1 and P2/N2. If Q = 1, the second inverter makes Q̄ = 0, which makes the first keep Q = 1. The loop holds itself as long as power is on: no refresh, unlike the DRAM cell of RAM-3D.', '1 · 0'],
    ['Reading', 'The word line (amber) opens the two access transistors; the cell gently pulls one of the bit lines (violet) down, and a sense amplifier sees which. Reading does not disturb the loop.', '1 · 0'],
    ['Writing a 0', 'The write driver forces the bit lines to 0 and 1, stronger than the small cell transistors; the loop flips to Q = 0, Q̄ = 1 and holds the new value when the word line closes. Six transistors per bit: that is why 20 KB of SRAM takes so much die area beside 64 KB of one-transistor flash.', '0 · 1'],
  ];
  const act = (id, ui) => {
    if (id === 'inv') {
      S.inv = (S.inv + 1) % INV.length;
      if (!S.inv) { paintInv(0); ui.caption(0); sw.stop(); sw2.stop(); return; }
      const [n, t, inp] = INV[S.inv]; paintInv(inp);
      if (inp) { sw2.stop(); sw.start([V(-21.5, 0.2, 0), V(-27, 0.2, 0)], 0.8, true); } else { sw.stop(); sw2.start([V(-11, 0.2, 0), V(-16.5, 0.2, 0)], 0.8, true); }
      ui.caption(S.inv, INV.length - 1, `${n}. ${t}`, 'Standard');
    } else if (id === 'flash') {
      S.flash = (S.flash + 1) % FL.length;
      if (!S.flash) { eGroup.visible = false; flTag.userData.text(['floating gate', 'erased: reads 1']); ui.caption(0); sw.stop(); return; }
      const [n, t, e, txt] = FL[S.flash];
      eGroup.visible = e === true; fg.material.emissive.setHex(e === true ? 0x1e3a8a : 0);
      if (e === 'go') sw.start([V(3, -0.1, 0), V(3, 0.5, 0)], 0.6, true); else sw.stop();
      flTag.userData.text(['floating gate', txt]);
      ui.caption(S.flash, FL.length - 1, `${n}. ${t}`, 'Standard');
    } else if (id === 'sram') {
      S.sram = (S.sram + 1) % SR.length;
      if (!S.sram) { qTag.userData.text(['Q · Q̄', '1 · 0']); ui.caption(0); Object.values(T6).forEach((m) => m.userData.topMat.emissive.setHex(0)); return; }
      const [n, t, q] = SR[S.sram];
      qTag.userData.text(['Q · Q̄', q]);
      const on = q === '1 · 0' ? ['p1', 'n2'] : ['p2', 'n1'];
      Object.entries(T6).forEach(([k, m]) => m.userData.topMat.emissive.setHex(on.includes(k) || (S.sram >= 2 && k.startsWith('a')) ? 0x2a2a10 : 0));
      ui.caption(S.sram, SR.length - 1, `${n}. ${t}`, 'Standard');
    }
  };
  const update = (dt, viewer) => { const a = sw.update(dt), b = sw2.update(dt); if (a || b) viewer.invalidate(); return a || b; };
  const init = () => paintInv(0);
  return { key: 'transistor', group, parts, frameScale: 0.74, viewDir: V(0, 0.5, 1), initialExplode: 0, update, act, init, stop: () => { sw.stop(); sw2.stop(); } };
}

export const TRINFO = {
  levelInfo(level) {
    if (level !== 'transistor') return null;
    return {
      title: 'Transistors', subtitle: 'planar CMOS · flash cell · SRAM cell · sizes Illustrative', badge: 'Standard', noScale: true,
      what: 'At the bottom of everything: MOSFET transistors, switches controlled by voltage. An NMOS conducts when its gate is high, a PMOS when its gate is low; a pair of them makes an inverter, the simplest gate. A flash cell is a transistor with an extra, insulated "floating" gate that traps electrons. An SRAM bit is two inverters holding each other, plus two access switches.',
      why: 'CMOS (complementary MOS) pairs one of each kind so that one is always off: a gate draws current only while switching. That is why the STM32 draws about 14 µA in Stop mode, with every clock halted but all memory kept, and why everything from the ATmega to the M1 is built this way.',
      deeper: [
        'These are "planar" transistors: the gate sits flat on the silicon, as in every chip of the STM32F1\'s generation (2007). ST\'s datasheet does not state the process; it is often reported as 180 nm, which is plausible but not confirmed here. The proportions drawn are Illustrative.',
        `Compare the 3D FinFETs of your i5 in CPU-3D: ${'<'}a href="${link(8001)}" target="_blank">CPU-3D ↗</a> (if it is running).`,
        'The DRAM in your laptop (RAM-3D) stores a bit as charge on a capacitor with one transistor (1T1C) and must refresh it; SRAM needs six transistors but holds its bit as long as there is power; flash holds it without power.',
      ].map((t) => t.replace(/<a .*<\/a>/, 'CPU-3D (port 8001)')),
      facts: [['Inverter', '1 NMOS + 1 PMOS'], ['SRAM bit', '6 transistors'], ['Flash bit', '1 transistor with floating gate'], ['Flash endurance', '10,000 cycles'], ['Data retention', '30 years at 85 °C (after 1k cycles)'], ['Process', 'not published']],
      html: `<p><a class="btnlink" href="${link(8001)}" target="_blank">Open CPU-3D (FinFET) ↗</a> <a class="btnlink" href="${link(8000)}" target="_blank">Open RAM-3D (1T1C) ↗</a></p>`,
      actions: [['inv', '⇄ CMOS inverter: switch the input (3 steps)'], ['flash', '⚡ Flash cell: program and wear (4 steps)'], ['sram', '↻ SRAM cell: hold, read, write (3 steps)']],
      space: 'Radiation acts directly on these structures. A heavy ion leaves a trail of charge that can flip an SRAM loop (single-event upset) or switch on a parasitic path between VCC and GND that destroys the chip unless power is cut ("latch-up"). Total dose builds up charge in the oxides, shifting thresholds over the years. Larger, older transistors like the STM32F1\'s are generally more tolerant of total dose than the tiniest modern ones; commercial STM32s have been radiation-tested by many CubeSat teams, and ST also offers radiation-hardened parts for space.',
    };
  },
  PARTS: {
    tr: (s, id) => {
      const T = {
        inv: ['CMOS inverter', 'NMOS (blue n+ regions) in p-substrate, PMOS (red p+) in an n-well', 'Two transistors with joined gates (IN) and joined drains (OUT). One pulls OUT to GND, the other to VCC; never both for long.', 'The basic building block of all CMOS logic.'],
        metal: ['Metal wiring', 'contacts and interconnect', 'Aluminium (or copper in newer chips) lines above the transistors, joined to them by vertical contacts.', 'Turns separate transistors into circuits.'],
        flash: ['Flash cell', 'floating-gate transistor', 'A second gate, buried in insulator between the channel and the control gate, holds trapped electrons that change the voltage needed to switch the transistor on.', 'One transistor per bit, non-volatile: dense and cheap storage for programs.'],
        sram: ['SRAM cell', 'two cross-coupled inverters + 2 access transistors', 'A bistable loop: it has two stable states and stays in whichever it is put.', 'Fast, no refresh, but 6 transistors per bit.'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: 'Standard', what: T[2], why: T[3], deeper: ['Shapes and sizes Illustrative: the STM32F103\'s process is not published in its datasheet.'] };
    },
  },
};
