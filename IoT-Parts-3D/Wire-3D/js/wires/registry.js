// The wires, cables and cords offered in the drop-down, their variants, and the levels each one shows.
// Both built wires share one six-level shape, so the drop-down can jump between them at any depth.
// Adding a wire later: one folder beside these, and one entry here.
const LEVELS = [
  { key: 'circuit', name: 'Circuit', step: 1 },
  { key: 'assembly', name: 'Assembly', step: 2 },
  { key: 'contact', name: 'Contact', step: 2 },
  { key: 'section', name: 'Cross-section', step: 2 },
  { key: 'conductor', name: 'Conductor', step: 2 },
  { key: 'atoms', name: 'Atoms', step: 4 },
];

export const WIRES = {
  jumper: {
    key: 'jumper', name: 'Breadboard jumper wire (Dupont, 2.54 mm)', short: 'Jumper wire · Dupont',
    levels: LEVELS,
    variants: [
      { key: 'ends', label: 'Ends', options: [['mm', 'Male–Male'], ['mf', 'Male–Female'], ['ff', 'Female–Female']] },
      { key: 'cond', label: 'Conductor', options: [['cu', 'Stranded copper'], ['solid', 'Solid copper (22 AWG)'], ['cca', 'Copper-clad aluminium'], ['ccs', 'Copper-clad steel']] },
    ],
    defaults: { ends: 'mm', cond: 'cu' },
  },
  usb: {
    key: 'usb', name: 'USB data cable (USB 2.0, A to B)', short: 'USB 2.0 cable · A to B',
    levels: LEVELS.map((l) => ({ ...l, step: l.key === 'circuit' ? 1 : l.key === 'atoms' ? 4 : 3 })),
    variants: [
      { key: 'ends', label: 'Ends', options: [['ab', 'A to B (Uno)'], ['amicro', 'A to micro-B (ESP32) · later', true], ['ac', 'A to C (ESP32) · later', true]] },
      { key: 'build', label: 'Build', options: [['data', 'Shielded data cable'], ['charge', 'Charge-only (no data pair)']] },
    ],
    defaults: { ends: 'ab', build: 'data' },
  },
  // listed, not yet built
  solid: { key: 'solid', name: 'Solid-core hook-up / pre-formed jumpers', soon: 'Later. Meanwhile, the jumper\'s Conductor drop-down already shows a solid 22 AWG wire.' },
  usbc: { key: 'usbc', name: 'USB-C cable (USB 2.0 and 3.x, CC, e-marker)', soon: 'Later: the same four USB 2.0 wires plus the CC wire, and in some cables a small chip.' },
  ribbon: { key: 'ribbon', name: 'Ribbon cable and IDC connector', soon: 'Later: flat cable and the connector that pierces its insulation.' },
  servo: { key: 'servo', name: 'Servo and sensor leads (JST, 3-pin)', soon: 'Later.' },
  magnet: { key: 'magnet', name: 'Enamelled magnet wire (motors, coils)', soon: 'Later: copper with a varnish skin instead of PVC.' },
  coax: { key: 'coax', name: 'Coaxial cable', soon: 'Later.' },
  ethernet: { key: 'ethernet', name: 'Ethernet Cat 5e / Cat 6', soon: 'Later: four twisted pairs, each with its own twist rate.' },
  mains: { key: 'mains', name: 'Mains power cord (220 V, 50 Hz)', soon: 'Later.' },
};
export const BUILT = ['jumper', 'usb'];
export const LATER = ['solid', 'usbc', 'ribbon', 'servo', 'magnet', 'coax', 'ethernet', 'mains'];
