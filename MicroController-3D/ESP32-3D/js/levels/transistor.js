// Level 9: one CMOS pair of the ESP32's 40 nm process, in cross-section. Planar (flat-channel) MOSFETs,
// shallow trench isolation, wells, gate oxide and polysilicon gate. Process node: Standard (datasheet: TSMC 40 nm LP).
// Dimensions and the drawing: Illustrative (foundries do not publish their exact geometry).
// Scene unit = 10 nm (unitMM 1e-5).
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube } from './kit.js';
import { liveBox } from './core.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (w, h, d, color, o = {}) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o }));

function mosfet(type) {
  const g = new THREE.Group();
  const n = type === 'n';
  const sd = n ? 0x2563eb : 0xdc2626;     // source/drain doping: n+ blue, p+ red
  const src = box(6, 2, 10, sd); src.position.set(-5.5, -1, 0); g.add(src);
  const drn = box(6, 2, 10, sd); drn.position.set(5.5, -1, 0); g.add(drn);
  const ox = box(4, 0.25, 10, 0xfef3c7, { transparent: true, opacity: 0.85 }); ox.position.set(0, 0.125, 0); g.add(ox);
  const gate = box(4, 5, 10, 0x9ca3af, { metalness: 0.3 }); gate.position.set(0, 2.75, 0); g.add(gate);
  const sp1 = box(1.6, 5, 10, 0xe5e7eb, { transparent: true, opacity: 0.6 }); sp1.position.set(-2.8, 2.75, 0); g.add(sp1);
  const sp2 = sp1.clone(); sp2.position.x = 2.8; g.add(sp2);
  const ch = box(4, 0.5, 10, n ? 0x60a5fa : 0xf87171, { emissive: 0x000000, transparent: true, opacity: 0 }); ch.position.set(0, -0.25, 0); g.add(ch);
  for (const x of [-5.5, 0, 5.5]) { const c = box(1.4, 6, 1.4, 0xd6894a, { metalness: 0.9, roughness: 0.3 }); c.position.set(x, x === 0 ? 8.2 : 3, 0); g.add(c); }
  g.userData.channel = ch;
  return g;
}

export function buildTransistor(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.trUI || (state.trUI = { vin: 0 });
  const sub = box(56, 14, 12, 0x6b7280); sub.position.set(0, -11, 0);
  add(sub, { id: 'sub', info: 'tr', extra: 'sub', name: 'p-type substrate', explode: V(0, -6, 0) });
  const pw = box(24, 6, 12, 0x9a7b5a, { transparent: true, opacity: 0.9 }); pw.position.set(-14, -3, 0);
  add(pw, { id: 'pwell', info: 'tr', extra: 'pwell', name: 'p-well', explode: V(0, -3, 0) });
  const nw = box(24, 6, 12, 0x5a7b9a, { transparent: true, opacity: 0.9 }); nw.position.set(14, -3, 0);
  add(nw, { id: 'nwell', info: 'tr', extra: 'nwell', name: 'n-well', explode: V(0, -3, 0) });
  const sti = new THREE.Group();
  for (const x of [-27, 0, 27]) { const m = box(4, 4, 12, 0xe0f2fe, { transparent: true, opacity: 0.55 }); m.position.set(x, -2, 0); sti.add(m); }
  add(sti, { id: 'sti', info: 'tr', extra: 'sti', name: 'Shallow trench isolation', labelAnchor: V(0, -2, 6) });
  const nm = mosfet('n'); nm.position.set(-14, 0, 0);
  add(nm, { id: 'nmos', info: 'tr', extra: 'nmos', name: 'NMOS', explode: V(0, 4, 0) });
  const pm = mosfet('p'); pm.position.set(14, 0, 0);
  add(pm, { id: 'pmos', info: 'tr', extra: 'pmos', name: 'PMOS', explode: V(0, 4, 0) });
  // metal-1 wiring of the inverter: gates joined (input), drains joined (output)
  const wires = new THREE.Group();
  wires.add(tube([V(-14, 11.2, 0), V(14, 11.2, 0)], 0.6, 0xd6894a));
  wires.add(tube([V(-8.5, 6.2, 0), V(-8.5, 7, -3.5), V(19.5, 7, -3.5), V(19.5, 6.2, 0)], 0.6, 0xd6894a));
  add(wires, { id: 'm1', info: 'tr', extra: 'm1', name: 'Copper wiring (inverter)', labelAnchor: V(0, 11.2, 0), explode: V(0, 6, 0) });
  const label = liveBox(16, 0.4, 7, '#0f172a', { ppu: 40 }); label.position.set(0, 17, -5); label.rotation.x = Math.PI / 2.2; group.add(label);

  function apply(ui) {
    const hi = S.vin;
    nm.userData.channel.material.opacity = hi ? 0.95 : 0; nm.userData.channel.material.emissive.setHex(hi ? 0x1d4ed8 : 0);
    pm.userData.channel.material.opacity = hi ? 0 : 0.95; pm.userData.channel.material.emissive.setHex(hi ? 0 : 0xb91c1c);
    label.userData.text(['CMOS inverter', `in = ${hi ? '1 (≈1.1 V)' : '0'}  →  out = ${hi ? '0' : '1'}`]);
    if (ui) ui.caption(hi ? 2 : 1, 2, hi
      ? 'Input high. The NMOS gate is positive relative to its source: it pulls electrons up under the thin oxide and forms an n-type channel (blue): the NMOS conducts and pulls the output to ground. The PMOS, with no voltage between its gate and source, is off. Only while switching does current flow from supply to ground; in between, only leakage.'
      : 'Input low. The PMOS gate is negative relative to its source (the supply): holes gather under the oxide and form a p-type channel (red): the output is pulled to the supply. The NMOS is off. One of the two is always off, which is why CMOS uses almost no power when standing still.', 'Illustrative');
  }
  const act = (id, ui) => {
    if (id === 'switch') { S.vin = S.vin ? 0 : 1; apply(ui); }
    if (id === 'cpu') window.open(`http://${location.hostname}:8001/`, '_blank');
    if (id === 'uno') window.open(`http://${location.hostname}:8200/`, '_blank');
  };
  const init = (ui) => apply(ui);
  return { key: 'transistor', group, parts, frameScale: 0.78, viewDir: V(0.12, 0.3, 1), initialExplode: 0, act, init };
}

export const TRINFO = {
  levelInfo(level) {
    if (level !== 'transistor') return null;
    return {
      title: 'A 40 nm CMOS pair', subtitle: 'planar MOSFETs · TSMC 40 nm low power · drawing Illustrative', badge: 'Illustrative', unitMM: 1e-5,
      what: 'The smallest building block: an NMOS and a PMOS transistor side by side, wired as an inverter. Each has a source and a drain (heavily doped silicon), a gate (polysilicon on a 2 nm-class layer of oxide), and a channel that appears under the gate only when the gate voltage attracts carriers there. Shallow trenches of oxide keep neighbours apart.',
      why: 'Every gate, flip-flop and SRAM cell on the ESP32 is built from pairs like this, tens of millions of transistors in all (Espressif does not publish the count; the 520 KB of SRAM alone, at six transistors per bit, is about 25 million). "40 nm" names a process generation; the gate length is of that order.',
      deeper: [
        'Press "Switch the input" to see which channel forms.',
        'Planar, like here, until about 28 nm; your laptop\'s i5-1135G7 uses FinFETs (Intel 10 nm SuperFin), where the channel is a thin vertical fin the gate wraps around on three sides: better control, less leakage. Open CPU-3D\'s FinFET to compare.',
        'Your Uno\'s ATmega328P is made on a much older process (its node is not published; a few hundred nanometres is typical for its generation), so its transistors are several times larger in each direction.',
        '"LP" (low power) processes use thicker oxide and higher threshold voltages than the fastest processes: slower transistors that leak far less, which is what makes 10 µA deep sleep possible.',
      ],
      facts: [['Process', 'TSMC 40 nm low power (Standard)'], ['Transistor type', 'planar bulk CMOS'], ['Gate oxide', '≈ 2 nm (Illustrative)'], ['Core supply', '≈ 1.1 V from an on-chip regulator (Illustrative)'], ['I/O supply', '3.3 V, with thicker-oxide transistors at the pads']],
      actions: [['switch', '⇅ Switch the input'], ['cpu', '↗ Compare: FinFET in CPU-3D (port 8001)'], ['uno', '↗ Compare: the Uno\'s transistor level (port 8200)']],
      space: 'Radiation affects transistors in two main ways. Total ionising dose slowly traps charge in the oxide and shifts the threshold voltage; thin modern oxides are fairly tolerant of this. Single events (one heavy ion) can flip a stored bit or trigger latch-up, where the parasitic transistors formed by the wells and the substrate switch on and short the supply. Rad-hard processes add guard rings or insulating layers (silicon-on-insulator) to prevent it.',
    };
  },
  PARTS: {
    tr: (s, id) => {
      const T = {
        sub: ['Substrate', 'lightly doped p-type silicon', 'The bulk of the wafer, a few hundred micrometres thick under a layer of devices a micrometre deep.', 'The mechanical and electrical base.'],
        pwell: ['p-well', 'home of the NMOS', 'A region doped with boron (p-type) in which the n+ source and drain are formed.', 'Sets the NMOS\'s body.'],
        nwell: ['n-well', 'home of the PMOS', 'A region doped with phosphorus or arsenic (n-type), tied to the supply.', 'PMOS transistors need an n-type body.'],
        sti: ['Shallow trench isolation', 'oxide-filled trenches', 'Trenches etched into the silicon and filled with silicon dioxide between devices.', 'Stops current leaking sideways from one transistor to the next.'],
        nmos: ['NMOS transistor', 'n+ source and drain in a p-well', 'Conducts when its gate is high: electrons form the channel.', 'Pulls outputs down to ground.'],
        pmos: ['PMOS transistor', 'p+ source and drain in an n-well', 'Conducts when its gate is low: holes form the channel. Holes move more slowly than electrons, so PMOS are drawn wider in real layouts.', 'Pulls outputs up to the supply.'],
        m1: ['Copper wiring', 'first metal layer and contacts', 'Contacts (tungsten plugs) join the silicon to the first copper layer; here they join both gates (the input) and both drains (the output).', 'Wiring turns transistors into gates.'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: 'Illustrative', what: T[2], why: T[3] };
    },
  },
};
