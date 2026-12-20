// Level 2: the ESP32-D0WDQ6 package, QFN-48 6 × 6 mm, opened. Mould compound, die, bond wires, the
// 48 lead-frame pads and the exposed ground pad underneath. Pin list: Standard (ESP32 datasheet, QFN pin layout).
// Wire count and paddle size: Typical. Die 2.96 × 2.85 mm: Typical (Zeptobars die photo).
import * as THREE from 'three';
import { makePart, boxWithFaces, MAT } from './common.js';
import { chipTop, mmTexture } from '../util/textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });

export const QFN_PINS = [null,
  'VDDA', 'LNA_IN', 'VDD3P3', 'VDD3P3', 'SENSOR_VP (GPIO36)', 'SENSOR_CAPP (GPIO37)', 'SENSOR_CAPN (GPIO38)', 'SENSOR_VN (GPIO39)', 'CHIP_PU (EN)', 'VDET_1 (GPIO34)', 'VDET_2 (GPIO35)', '32K_XP (GPIO32)',
  '32K_XN (GPIO33)', 'GPIO25', 'GPIO26', 'GPIO27', 'MTMS (GPIO14)', 'MTDI (GPIO12)', 'VDD3P3_RTC', 'MTCK (GPIO13)', 'MTDO (GPIO15)', 'GPIO2', 'GPIO0', 'GPIO4',
  'GPIO16', 'VDD_SDIO', 'GPIO17', 'SD_DATA_2 (GPIO9)', 'SD_DATA_3 (GPIO10)', 'SD_CMD (GPIO11)', 'SD_CLK (GPIO6)', 'SD_DATA_0 (GPIO7)', 'SD_DATA_1 (GPIO8)', 'GPIO5', 'GPIO18', 'GPIO23',
  'VDD3P3_CPU', 'GPIO19', 'GPIO22', 'U0RXD (GPIO3)', 'U0TXD (GPIO1)', 'GPIO21', 'VDDA', 'XTAL_N', 'XTAL_P', 'VDDA', 'CAP2', 'CAP1'];
export const DIE = { x: 2.96, z: 2.85, t: 0.2 };

// pad k (1..48) position in package coordinates: pin 1 at the top of the left side, counter-clockwise seen from above
export function qfnPad(k) {
  const i = (k - 1) % 12, a = (i - 5.5) * 0.4, e = 2.75;
  if (k <= 12) return { x: -e, z: a, rot: true };
  if (k <= 24) return { x: a, z: e, rot: false };
  if (k <= 36) return { x: e, z: -a, rot: true };
  return { x: -a, z: -e, rot: false };
}

const GROUPS = [
  { name: 'Power', test: (n) => /^VDD|^CAP/.test(n), color: 0xf43f5e, text: 'Power. Nine pins bring 3.3 V to different parts of the chip: VDDA for the analog and radio circuits, VDD3P3 for the power amplifier, VDD3P3_RTC for the always-on RTC domain, VDD3P3_CPU for the digital core, VDD_SDIO for the flash. Separate pins keep the noisy digital currents away from the sensitive radio. CAP1 and CAP2 take a filter capacitor for an internal regulator.' },
  { name: 'Radio', test: (n) => n === 'LNA_IN', color: 0x38bdf8, text: 'Radio. One pin, LNA_IN, is both the receiver\'s input (to the low-noise amplifier) and the transmitter\'s output: a switch inside the chip changes direction. It goes to the matching network and the antenna. Being pin 2, it is right at the corner closest to the antenna.' },
  { name: 'Crystals', test: (n) => /XTAL|32K/.test(n), color: 0x4ade80, text: 'Clocks. XTAL_P and XTAL_N join the 40 MHz crystal. 32K_XP and 32K_XN (GPIO32 and 33) can take an optional 32.768 kHz watch crystal, which keeps accurate time during deep sleep.' },
  { name: 'Flash', test: (n) => /^SD_/.test(n), color: 0xfacc15, text: 'Flash. SD_CLK, SD_CMD and SD_DATA_0..3 (GPIO6 to 11) are the six lines to the SPI flash beside the chip. The names come from SD cards: the same pins can drive an SD card in other designs.' },
  { name: 'Strapping', test: (n) => /GPIO0$|^GPIO2$|MTDI|MTDO|^GPIO5$/.test(n), color: 0xa78bfa, text: 'Strapping pins: GPIO0, GPIO2, MTDI (GPIO12), MTDO (GPIO15), GPIO5. At the instant the chip leaves reset, it latches their levels into a register (GPIO_STRAP) and uses them to choose the boot mode, the flash voltage, the boot messages and the SDIO timing. Afterwards they are ordinary GPIOs.' },
  { name: 'Exposed pad', test: () => false, pad: true, color: 0x94a3b8, text: 'Pin 49: the large exposed pad under the chip is ground, soldered to the module\'s ground plane. It is also the main path for heat out of the die: at 240 mA transmit the chip dissipates most of a watt.' },
];

export function buildPackage(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.pkgUI || (state.pkgUI = { g: 0 });

  // mould compound
  const mould = boxWithFaces(6, 0.62, 6, mat(0x1b1c20, { transparent: true, opacity: 0.97 }), new THREE.MeshStandardMaterial({ map: chipTop(6, 6, ['ESP32', 'D0WDQ6', '1652', 'ESPRESSIF'], { fs: 0.8, ppm: 90 }), roughness: 0.6 }), mat(0x1b1c20));
  mould.position.y = 0.2 + 0.31 + 0.12; mould.userData.isShell = true;
  add(mould, { id: 'mould', info: 'pmould', name: 'Mould compound', explode: V(0, 4, -7) });

  // die
  const dieTop = mmTexture(DIE.x, DIE.z, 300, (ctx, W, H) => {
    ctx.fillStyle = '#5e6676'; ctx.fillRect(0, 0, W, H);
    const blk = [[0.1, 0.1, 1.1, 1.3, '#7c6aa8'], [1.25, 0.1, 1.6, 0.6, '#4e7aa8'], [1.25, 0.75, 1.6, 0.65, '#4e7aa8'], [0.1, 1.5, 0.9, 1.25, '#a86a4e'], [1.1, 1.55, 0.9, 1.2, '#4ea87a'], [2.1, 1.55, 0.76, 1.2, '#8a8f5a']];
    for (const [x, y, w, h, c] of blk) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
    ctx.fillStyle = '#c9b46a';
    for (let i = 0; i < 48; i++) { const t = (i % 12) / 11; const side = Math.floor(i / 12); const p = 0.06 + t * (side % 2 ? W - 0.12 : H - 0.12); const xy = [[0.04, p], [p, H - 0.1], [W - 0.1, p], [p, 0.04]][side]; ctx.fillRect(xy[0], xy[1], 0.06, 0.06); }
  });
  const die = boxWithFaces(DIE.x, DIE.t, DIE.z, MAT.silicon(), new THREE.MeshStandardMaterial({ map: dieTop, roughness: 0.3, metalness: 0.4 }), MAT.silicon());
  die.position.y = 0.2 + 0.03 + DIE.t / 2;
  add(die, { id: 'die', info: 'pdie', name: 'ESP32 die', drill: 'die', explode: V(0, 2.6, 0) });

  // paddle (exposed pad) and the 48 lead-frame pads
  const cu = mat(0xc08040, { metalness: 0.85, roughness: 0.35 });
  const paddle = boxWithFaces(4.4, 0.2, 4.4, cu, mat(0xd7a06a, { metalness: 0.9, roughness: 0.3 }), mat(0xd5d8dd, { metalness: 0.95, roughness: 0.25 }));
  paddle.position.y = 0.1;
  add(paddle, { id: 'paddle', info: 'ppaddle', name: 'Exposed pad (GND)', explode: V(0, -1.5, 0) });
  const lf = new THREE.Group(); const padMats = [];
  for (let k = 1; k <= 48; k++) {
    const p = qfnPad(k); const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.5), mat(0xc08040, { metalness: 0.85, roughness: 0.35 }));
    m.position.set(p.x, 0.1, p.z); if (p.rot) m.rotation.y = Math.PI / 2; lf.add(m); padMats[k] = m.material;
  }
  add(lf, { id: 'leads', info: 'pleads', name: '48 lead-frame pads', explode: V(0, -1.5, 0), labelAnchor: V(-2.75, 0.1, -2.2) });

  // bond wires, die pad to lead pad, arched
  const wires = new THREE.Group();
  const wm = mat(0xe8c77a, { metalness: 1, roughness: 0.25 });
  for (let k = 1; k <= 48; k++) {
    const p = qfnPad(k);
    const sx = p.x === 0 ? 0 : Math.sign(p.x), sz = Math.sign(p.z);
    const along = Math.abs(p.x) > 2.7 ? p.z : p.x;
    const dieP = Math.abs(p.x) > 2.7 ? V(sx * (DIE.x / 2 - 0.08), 0, along * 0.42) : V(along * 0.42, 0, sz * (DIE.z / 2 - 0.08));
    const leadP = V(p.x * 0.97, 0, p.z * 0.97);
    const top = 0.2 + 0.03 + DIE.t;
    const c = new THREE.QuadraticBezierCurve3(dieP.clone().setY(top), dieP.clone().lerp(leadP, 0.35).setY(top + 0.35), leadP.clone().setY(0.2));
    wires.add(new THREE.Mesh(new THREE.TubeGeometry(c, 12, 0.012, 4), wm));
  }
  add(wires, { id: 'wires', info: 'pwires', name: 'Bond wires', explode: V(0, 1.3, 0), labelAnchor: V(0, 0.6, 2.2) });

  // ---------- Act: find the pin groups ----------
  const base = new THREE.Color(0xc08040);
  function apply(ui) {
    for (let k = 1; k <= 48; k++) { padMats[k].color.copy(base); padMats[k].emissive.setHex(0); }
    paddle.material[2].emissive.setHex(0);
    const g = GROUPS[S.g - 1];
    if (!g) { ui?.caption(0); return; }
    if (g.pad) paddle.material[2].emissive.setHex(0x445566);
    for (let k = 1; k <= 48; k++) if (g.test(QFN_PINS[k])) { padMats[k].color.setHex(g.color); padMats[k].emissive.setHex(g.color); padMats[k].emissiveIntensity = 0.5; }
    const list = g.pad ? '' : ` Pins: ${QFN_PINS.map((n, k) => (k && g.test(n) ? `${k} ${n}` : null)).filter(Boolean).join(' · ')}.`;
    ui?.caption(S.g, GROUPS.length, g.text + list, 'Standard');
  }
  const act = (id, ui) => { if (id !== 'pins') return; S.g = (S.g + 1) % (GROUPS.length + 1); if (S.g) ui.setExplode(0.75); apply(ui); };
  const init = (ui) => apply(ui);
  return { key: 'package', group, parts, frameScale: 1.1, viewDir: V(-0.35, 1.0, 0.8), initialExplode: 0.6, act, init };
}

export const PKGINFO = {
  levelInfo(level) {
    if (level !== 'package') return null;
    return {
      title: 'QFN-48 package', subtitle: '6 × 6 × 0.9 mm · 0.4 mm pitch · 48 pads + exposed pad', badge: 'Standard', unitMM: 1,
      what: 'A Quad Flat No-lead package: a copper lead frame with 48 pads around the edge and a large square pad in the middle; the die glued to the middle pad; 48 fine gold or copper wires from the die\'s edge to the pads; all of it moulded in black epoxy. There are no legs: the pads are flush with the underside and soldered flat.',
      why: 'No legs means short connections (good for 2.4 GHz signals), a small footprint and a direct path for heat into the board through the exposed pad. Your Uno\'s DIP-28 is the opposite: long legs made for hands and sockets.',
      deeper: ['Press "Find the pin groups" to see how the pins are arranged: power, radio, crystals, flash, strapping, ground.', 'Every pad\'s name is in the datasheet\'s pin table; the radio pin sits in a corner, the flash pins together on one side, so the module\'s layout stays short.', 'Double-click the die to see what is on it.'],
      facts: [['Body', '6.0 × 6.0 × 0.9 mm (Standard)'], ['Pads', '48 at 0.4 mm pitch + exposed pad (pin 49, GND)'], ['Die', '2.96 × 2.85 mm ≈ 8.4 mm² (Typical)'], ['Newer revision', 'D0WD-V3 in a 5 × 5 mm QFN-48']],
      actions: [['pins', '◎ Find the pin groups (6 steps)']],
      space: 'Plastic packages like this one can outgas in vacuum and trap moisture that expands during soldering; space-grade parts come in hermetic ceramic packages. Commercial QFNs do fly on CubeSats, usually after a "screening" of their own: temperature cycling, burn-in and radiation tests on a sample of the same batch.',
    };
  },
  PARTS: {
    pmould: () => ({ title: 'Mould compound', subtitle: 'epoxy with silica filler', badge: 'Standard', what: 'Black epoxy loaded with tiny glass beads, moulded around the die and wires and laser-marked with the part number and date code.', why: 'Protects the die and the hair-thin wires from light, moisture and handling. Press X to see through it.' }),
    pdie: () => ({ title: 'The ESP32 die', subtitle: '2.96 × 2.85 mm · TSMC 40 nm low power', badge: 'Typical', what: 'The silicon itself: about 8.4 mm² holding two processor cores, 520 KB of SRAM, 448 KB of ROM, a complete 2.4 GHz radio and the peripherals.', why: 'Everything above this level exists to feed it power, clock, program and antenna. Double-click to open it.' }),
    ppaddle: () => ({ title: 'Exposed pad', subtitle: 'pin 49 · ground and heat', badge: 'Standard', what: 'The square copper pad the die sits on, bare on the underside of the package.', why: 'The main ground connection and the main way heat leaves the die.' }),
    pleads: () => ({ title: 'Lead-frame pads', subtitle: '48 · 0.4 mm pitch', badge: 'Standard', what: 'Copper pads, plated for soldering, exposed at the bottom and side of the package.', why: 'Each is one pin. Press "Find the pin groups" to see what they carry.' }),
    pwires: () => ({ title: 'Bond wires', subtitle: 'about 20–25 µm thick (Typical)', badge: 'Typical', what: 'One fine wire per pad, ultrasonically welded to the die\'s bond pad at one end and the lead frame at the other.', why: 'The die\'s pads are too small and too close for anything else. Each wire also has a little inductance (about 1 nH per mm), which the radio design must take into account.' }),
  },
};
