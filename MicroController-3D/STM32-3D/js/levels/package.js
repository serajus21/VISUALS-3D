// Level 1: the STM32F103C8T6 in its LQFP48 package (Standard: datasheet table 58), opened up.
// The epoxy mould in two halves, the copper lead frame with its die paddle, the die and the gold bond
// wires; beside it, the datasheet's pinout. Acts highlight groups of pins (power, clocks, debug, boot).
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces } from './common.js';
import { tube } from './kit.js';
import { PKG, DIE, LQFP, pinKind } from '../data/bluepill.js';
import { chipTop, lqfpLocal, pinoutTexture } from '../util/textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
const idx = (re) => new Set(LQFP.map((n, i) => (re.test(n) ? i : -1)).filter((i) => i >= 0));

const GROUPS = [
  null,
  ['Power: four pairs of supply pins, VDD and VSS, one pair on each side (red and grey), plus VDDA/VSSA for the analogue circuits and VBAT for the backup domain. Spreading them around the package keeps every supply path short.', /^(VDD|VSS|VBAT)/, 'Standard'],
  ['Clocks: PD0/PD1 carry the 8 MHz crystal (OSC_IN, OSC_OUT); PC14/PC15 carry the 32.768 kHz watch crystal.', /OSC|PC14|PC15/, 'Standard'],
  ['Debug: PA13 (SWDIO) and PA14 (SWCLK) are the Serial Wire Debug port. After reset they belong to the debugger, not to your program, which is why you can always reconnect an ST-Link.', /^PA1[34]$/, 'Standard'],
  ['Boot and reset: BOOT0 (pin 44), BOOT1 (= PB2, pin 20) and NRST (pin 7). These three decide what runs, and when.', /BOOT|NRST/, 'Standard'],
  ['USART1 and USB: PA9/PA10 (the serial bootloader\'s TX and RX) and PA11/PA12 (USB D− and D+).', /^PA(9|10|11|12)$/, 'Standard'],
];

export function buildPackage(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.pkgUI || (state.pkgUI = { g: 0 });
  const H = PKG.h, bw = PKG.body;

  // mould: top half and bottom half (in reality one moulding; drawn split so the inside can be seen)
  const mould = mat(0x1b1c20, { roughness: 0.75 });
  const top = new THREE.MeshStandardMaterial({ map: chipTop(bw, bw, ['STM32F103', 'C8T6', '991KA 93', 'CHN 622'], { fs: 0.6, logo: true, ppm: 120 }), roughness: 0.75 });
  const upper = boxWithFaces(bw, H * 0.55, bw, mould, top, mould);
  upper.position.y = H * 0.45 + H * 0.55 / 2; upper.userData.shell = true;
  add(upper, { id: 'mouldTop', info: 'mould', name: 'Epoxy mould (top)', explode: V(0, 4.5, 0), labelAnchor: V(bw / 2, H * 0.27, bw / 2) });
  const lower = boxWithFaces(bw, H * 0.45, bw, mould, mould, mould);
  lower.position.y = H * 0.45 / 2; lower.userData.shell = true;
  add(lower, { id: 'mouldBot', info: 'mould', name: 'Epoxy mould (bottom)', explode: V(0, -3, 0), labelMinExplode: 0.3, labelAnchor: V(bw / 2, 0, bw / 2) });

  // lead frame: 48 gull-wing leads (individual meshes so they can light up) and the die paddle
  const frame = new THREE.Group();
  const leadMat = mat(0xd5d8dd, { metalness: 0.95, roughness: 0.25 });
  const leads = [];
  for (let i = 0; i < 48; i++) {
    const side = Math.floor(i / 12), g = new THREE.Group();
    const inner = lqfpLocal(i, bw / 2 - 0.6), out = lqfpLocal(i, bw / 2 + 0.25), foot = lqfpLocal(i, PKG.span / 2 - 0.3);
    const m = leadMat.clone();
    const seg = (a, b, y0, y1) => {
      const p0 = V(a[0], y0, -a[1]), p1 = V(b[0], y1, -b[1]);
      const len = p0.distanceTo(p1), mesh = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, PKG.lead), m);
      mesh.position.copy(p0).add(p1).multiplyScalar(0.5);
      mesh.lookAt(p1); mesh.rotateY(Math.PI / 2);
      g.add(mesh);
    };
    seg(inner, out, H * 0.45, H * 0.45); seg(out, lqfpLocal(i, bw / 2 + 0.55), H * 0.45, 0.08); seg(lqfpLocal(i, bw / 2 + 0.55), foot, 0.08, 0.06);
    frame.add(g); leads.push({ m, kind: pinKind(LQFP[i]), side });
  }
  const paddle = new THREE.Mesh(new THREE.BoxGeometry(DIE.x + 0.6, 0.12, DIE.z + 0.6), leadMat); paddle.position.y = H * 0.45 - 0.05; frame.add(paddle);
  add(frame, { id: 'frame', info: 'frame', name: 'Lead frame (48 leads)', labelAnchor: V(lqfpLocal(30, PKG.span / 2)[0], 0.1, -lqfpLocal(30, PKG.span / 2)[1]) });

  // the die and its bond wires
  const die = new THREE.Mesh(new THREE.BoxGeometry(DIE.x, 0.3, DIE.z), MAT.silicon());
  die.position.y = H * 0.45 + 0.16;
  const dieG = new THREE.Group(); dieG.add(die);
  add(dieG, { id: 'die', info: 'die', name: 'Silicon die', drill: 'die', explode: V(0, 2.4, 0), labelAnchor: V(DIE.x / 2, H * 0.45 + 0.3, -DIE.z / 2) });
  const wires = new THREE.Group();
  for (let i = 0; i < 48; i++) {
    const a = lqfpLocal(i, DIE.x / 2 - 0.12), b = lqfpLocal(i, bw / 2 - 0.75);
    wires.add(tube([V(a[0], H * 0.45 + 0.32, -a[1]), V((a[0] * 0.6 + b[0] * 0.4), H * 0.45 + 0.75, -(a[1] * 0.6 + b[1] * 0.4)), V(b[0], H * 0.45 + 0.06, -b[1])], 0.012, 0xffcc55));
  }
  add(wires, { id: 'wires', info: 'wires', name: 'Gold bond wires', explode: V(0, 1.2, 0), labelMinExplode: 0.3, labelAnchor: V(0, H * 0.45 + 0.75, -bw / 2 + 1.2) });

  // pinout card beside the package
  const P = 13;
  const cardMat = new THREE.MeshStandardMaterial({ map: pinoutTexture(P), roughness: 0.8 });
  const card = boxWithFaces(P, 0.1, P, mat(0x0b1322), cardMat, mat(0x0b1322));
  card.position.set(bw / 2 + 2.5 + P / 2, 0.05, 0);
  add(card, { id: 'pinout', info: 'pinout', name: 'Pinout (datasheet figure 8)', labelAnchor: V(-P / 2, 0.1, -P / 2) });

  let ui = null;
  const apply = () => {
    const G = GROUPS[S.g];
    const hl = G ? idx(G[1]) : null;
    cardMat.map.dispose(); cardMat.map = pinoutTexture(P, hl); cardMat.needsUpdate = true;
    leads.forEach((l, i) => { const on = hl && hl.has(i); l.m.emissive.setHex(on ? 0xffcc33 : 0); l.m.emissiveIntensity = on ? 0.9 : 0; });
    if (G) ui?.caption(S.g, GROUPS.length - 1, G[0], G[2]); else ui?.caption(0);
  };
  const act = (id, u) => { ui = u; if (id === 'groups') { S.g = (S.g + 1) % GROUPS.length; if (!S.g) u.toast('All 48 pins.'); apply(); } };
  const init = (u) => { ui = u; apply(); };
  return { key: 'package', group, parts, frameScale: 0.95, viewDir: V(0.15, 1, 0.75), initialExplode: 0.55, act, init };
}

export const PKGINFO = {
  levelInfo(level) {
    if (level !== 'package') return null;
    return {
      title: 'STM32F103C8T6 package', subtitle: 'LQFP48: 7 × 7 mm body, 48 leads at 0.5 mm, 1.4 mm thick', badge: 'Standard',
      what: 'A "low-profile quad flat package": the die sits on a copper paddle, gold wires join its pads to 48 leads, and black epoxy is moulded around it all. The leads leave all four sides and bend down into "gull wings" that are soldered flat onto the board.',
      why: 'Your Uno\'s DIP-28 has its pins 2.54 mm apart, big enough to plug into a socket; this package fits 48 pins into a quarter of the area by putting them 0.5 mm apart. The price is that it must be soldered by machine, which is exactly why breakout boards like the Blue Pill exist.',
      deeper: ['Press "Pin groups" to light up the power, clock, debug and boot pins on both the package and the pinout.', 'The four VDD/VSS pairs sit on four different sides: every group of output drivers has its own short path to the supply.', 'The marking on top is a lot code and a date; ST\'s own scheme is not fully published. Many cheap boards carry copies marked like genuine parts.'],
      facts: [['Body', '7.0 × 7.0 mm'], ['Lead tip to tip', '9.0 mm'], ['Pitch', '0.5 mm'], ['Height', '1.4 mm body (1.6 mm max)'], ['I/O pins', '37 of 48'], ['Die', 'size not published (drawn Illustrative)']],
      hint: 'Double-click the die to go inside it.',
      actions: [['groups', '◎ Pin groups']],
      space: 'Space-grade parts come in hermetic ceramic packages instead of epoxy: plastic absorbs moisture and gives off gas in vacuum (outgassing), and its leads can grow tin whiskers. Commercial LQFPs in CubeSats are often "baked" and coated to reduce both.',
    };
  },
  PARTS: {
    mould: () => ({ title: 'Epoxy mould', subtitle: 'filled epoxy resin, moulded around the die', badge: 'Standard', what: 'A black plastic filled with fine glass (silica) particles. In reality one piece; drawn here in two halves so the inside can be seen.', why: 'It protects the die and the fragile bond wires from light, moisture and knocks, and matches the expansion of silicon as it warms.' }),
    frame: () => ({ title: 'Lead frame', subtitle: 'one copper-alloy sheet, stamped and plated', badge: 'Standard', what: 'All 48 leads and the central die paddle start as one etched or stamped metal sheet; after moulding, the joining bars are cut away and the leads bent into shape.', why: 'A cheap, robust way to bring 48 separate connections out of the mould, with the paddle carrying heat away from the die.' }),
    die: () => ({ title: 'Silicon die', subtitle: 'size not published', badge: 'Illustrative', what: 'The chip itself: processor, memories and peripherals on one slab of silicon.', why: 'Double-click to see what is on it.', drill: 'die' }),
    wires: () => ({ title: 'Bond wires', subtitle: 'gold, about 25 µm thick', badge: 'Typical', what: 'Each wire is welded by ultrasound to a pad on the die at one end and to a lead at the other.', why: 'The die\'s pads are far too small and close for anything but fine wire. One wire per pin, plus a few extra for power.' }),
    pinout: () => ({ title: 'Pinout', subtitle: 'datasheet figure 8, LQFP48', badge: 'Standard', what: 'The names of all 48 pins, counted counter-clockwise from the dot (pin 1, VBAT).', why: 'Colours: red supply, grey ground, amber clocks, pink control, cyan debug, blue port A, green port B, yellow port C.' }),
  },
};
