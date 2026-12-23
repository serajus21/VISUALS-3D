// Compare mode: the jumper and the USB cable cut square, side by side at true size (magnified together).
// Units: mm. Figures in the side panel are listed in SOURCES.md (each with its badge).
import * as THREE from 'three';
import { makePart } from './common.js';
import { CONDUCTORS, resistance, awgD, awgArea, RHO_CU } from './physics.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tube = (r, len, color, opts = {}) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 48, 1, opts.open), new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: opts.metal || 0, side: THREE.DoubleSide }));
const copper = () => new THREE.MeshStandardMaterial({ color: 0xd8dade, metalness: 0.9, roughness: 0.3 });

// seven strands (one in the middle, six around), along x
function seven(d, len, mat) {
  const g = new THREE.Group();
  const pts = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3) * d, Math.sin(i * Math.PI / 3) * d])];
  for (const [y, z] of pts) { const s = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, len, 14), mat); s.rotation.z = Math.PI / 2; s.position.set(0, y, z); g.add(s); }
  return g;
}
// an insulated wire of radius r with a 7-strand conductor, end face at x = 0, running to −len
function wire(r, d, len, color) {
  const g = new THREE.Group();
  const ins = tube(r, len, color); ins.rotation.z = Math.PI / 2; ins.position.x = -len / 2 - 0.4; g.add(ins);
  const st = seven(d, len, copper()); st.position.x = -len / 2; g.add(st);
  return g;
}

export function buildCompare(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const L = 9;
  // ---- jumper: 26 AWG, 7 × 34, PVC about 1.3 mm across (Typical) ----
  const j = wire(0.65, awgD(34), L, 0xe11d48);
  j.position.set(0, 0, -5);
  add(j, { id: 'cmpJumper', info: 'cmpJumper', extra: 'jumper', name: 'Jumper wire: one conductor, 1.3 mm', drill: 'section', labelAnchor: V(0, 0.7, 0) });
  // ---- USB cable: jacket 4 mm, braid, foil, 4 wires ----
  const u = new THREE.Group();
  const jacket = tube(2.0, L - 3, 0x2b2d33); jacket.rotation.z = Math.PI / 2; jacket.position.x = -(L - 3) / 2 - 3; u.add(jacket);
  const braid = tube(1.62, L - 1.8, 0xc0c4ca, { metal: 0.8 }); braid.rotation.z = Math.PI / 2; braid.position.x = -(L - 1.8) / 2 - 1.8; u.add(braid);
  const foil = tube(1.5, L - 0.9, 0xd1d5db, { metal: 0.9, open: true }); foil.rotation.z = Math.PI / 2; foil.position.x = -(L - 0.9) / 2 - 0.9; u.add(foil);
  const d36 = awgD(36);
  for (const [y, z, c] of [[0.52, 0.5, 0x16a34a], [0.52, -0.5, 0xf1f5f9], [-0.62, 0.55, 0xdc2626], [-0.62, -0.55, 0x111827]]) {
    const w = wire(0.45, d36, L, c); w.position.set(0, y, z); u.add(w);
  }
  u.position.set(0, 0, 5);
  add(u, { id: 'cmpUsb', info: 'cmpUsb', extra: 'usb', name: 'USB 2.0 cable: four wires and a shield, 4 mm', drill: 'section', labelAnchor: V(0, 2.1, 0) });
  // a 5 mm ruler
  const r = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 5), m); r.add(bar);
  for (let i = 0; i <= 5; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.04, i % 5 ? 0.25 : 0.5, 0.04), m); t.position.set(0, 0.12, -2.5 + i); r.add(t); }
  r.position.set(0.5, -2.4, 0); group.add(r);
  return { group, parts, frameCenter: V(0, -0.6, 0), frameSize: 17, viewDir: V(1, 0.32, 0.1), frameScale: 1, hudShift: 0 };
}

const rpm = (c) => resistance(c, 1);
const usbData = RHO_CU / (7 * awgArea(36) * 1e-6);
const ROWS = () => [
  ['Conductors', '1', '4: a twisted data pair and a power pair'],
  ['Each conductor', `7 strands of 34 AWG (26 AWG in all), ${rpm(CONDUCTORS.cu).toFixed(3)} Ω/m`, `7 strands of 36 AWG (28 AWG) for data, ${usbData.toFixed(3)} Ω/m; power 20–28 AWG`],
  ['Shield', 'none', 'aluminium foil + tinned copper braid + drain wire'],
  ['Signals', 'DC and slow logic, one wire against GND', 'differential, 12 Mbit/s, 90 Ω ± 15 %'],
  ['Insulation', 'PVC', 'PE or PP on the data pair (Typical), PVC jacket'],
  ['Ends', 'crimped terminal, tin or gold, in a nylon housing; friction only', 'gold-flash contacts in steel shells; power pins longer (make first)'],
  ['Usual length', '10–30 cm', 'up to 5 m (full speed)'],
  ['Current', 'about 1 A or more, limited by the contacts (Typical)', '500 mA on VBUS (USB 2.0)'],
];

export const COMPARE_PARTS = {
  cmpJumper: () => ({ title: 'Jumper wire, cut square', subtitle: 'one conductor in PVC', badge: 'Typical', what: 'Seven fine copper strands in a thin PVC sleeve.', why: 'It only has to join two points a few centimetres apart at low speed, so it is as simple as a wire can be.', deeper: ['Double-click to open the jumper\'s cross-section level.'] }),
  cmpUsb: () => ({ title: 'USB cable, cut square', subtitle: 'four conductors and a shield', badge: 'Standard', what: 'Two power wires, a twisted data pair, a foil, a braid and a jacket.', why: 'It must carry 12 million bits a second over metres without letting noise in or out, so its geometry is controlled.', deeper: ['Double-click to open the USB cable\'s cross-section level.'] }),
};

export function compareInfo() {
  return {
    title: 'Compare: jumper and USB cable', subtitle: 'cut square, side by side, same scale', badge: 'Typical',
    what: 'The two wires you are studying, their ends cut square, magnified together. The grey ruler is 5 mm.',
    why: 'Both are only copper in plastic. What differs is what they must do: the jumper carries a steady current a short way; the USB cable carries fast signals a long way, so its wires are paired, twisted and shielded, and their spacing is fixed.',
    deeper: [...ROWS().map(([k, a, b]) => `${k}. Jumper: ${a}. USB: ${b}.`), 'Badges: the USB figures are Standard (USB 2.0 specification); the jumper figures are Typical, since jumpers follow no single standard.'],
    space: 'A satellite harness is closer to the USB cable than to the jumper: every signal pair twisted, shields bonded to the structure at defined points, and every wire chosen for weight, because each gram launched costs money.',
  };
}
