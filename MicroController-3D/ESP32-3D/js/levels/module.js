// Level 1: inside the ESP32-WROOM-32 module. The shield can lifts off; under it the ESP32 chip, the 4 MB
// SPI flash, the 40 MHz crystal and the radio's matching network; at the end, the printed antenna.
// Parts and dimensions: Standard (module datasheet). Positions under the can: Typical (teardown photos), simplified.
import * as THREE from 'three';
import { makePart, boxWithFaces } from './common.js';
import { Swarm, tube } from './kit.js';
import { MOD } from '../data/esp32.js';
import { chipTop, canTop } from '../util/textures.js';
import { moduleModel } from './board.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
const U = (u) => u - MOD.w / 2; // u: mm from the pad end

export const POS = { chip: [14.0, 0], flash: [5.0, 0.3], xtal: [10.0, -6.0], match: [18.3, 3.8], ant: [MOD.w - MOD.ant / 2, 0] };

export function buildModule(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.modUI || (state.modUI = { a: 0 });
  const y0 = MOD.pcb;

  const pcb = moduleModel({ withCan: false });
  add(pcb, { id: 'mpcb', info: 'mpcb', name: 'Module PCB', explode: V(0, -3, 0), labelAnchor: V(U(1.5), 0.8, MOD.d / 2 - 1) });
  // the antenna as its own pickable strip
  const ant = new THREE.Mesh(new THREE.BoxGeometry(MOD.ant - 0.2, 0.05, MOD.d - 0.4), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
  ant.position.set(U(POS.ant[0]), y0 + 0.03, 0);
  add(ant, { id: 'ant', info: 'ant', name: 'PCB antenna', explode: V(0, -3, 0), labelAnchor: V(0, 0, -MOD.d / 2 + 2) });

  const c = MOD.can;
  const can = boxWithFaces(c.len, c.h, c.d, mat(0xb8bec6, { metalness: 0.9, roughness: 0.32, transparent: true, opacity: 0.96 }), new THREE.MeshStandardMaterial({ map: canTop(), metalness: 0.75, roughness: 0.35 }), mat(0x9aa1aa));
  can.position.set(U(0.5 + c.len / 2), y0 + c.h / 2, 0); can.userData.isShell = true;
  add(can, { id: 'can', info: 'can', name: 'Shield can', explode: V(-2, 11, -16) });

  const black = mat(0x1d1e22, { roughness: 0.7 });
  const tin = mat(0xd5d8dd, { metalness: 0.95, roughness: 0.25 });
  // ESP32-D0WDQ6, QFN-48 6 × 6 × 0.9 mm
  const chip = new THREE.Group();
  const body = boxWithFaces(6, 0.85, 6, black, new THREE.MeshStandardMaterial({ map: chipTop(6, 6, ['ESP32', 'D0WDQ6', '1652', 'ESPRESSIF'], { fs: 0.8, ppm: 80 }), roughness: 0.6 }), black);
  body.position.y = 0.45; chip.add(body);
  for (let side = 0; side < 4; side++) for (let i = 0; i < 12; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.5), tin);
    const a = (i - 5.5) * 0.4;
    if (side < 2) p.position.set(a, 0.06, (side ? 1 : -1) * 2.85); else { p.rotation.y = Math.PI / 2; p.position.set((side === 2 ? 1 : -1) * 2.85, 0.06, a); }
    chip.add(p);
  }
  chip.position.set(U(POS.chip[0]), y0, POS.chip[1]);
  add(chip, { id: 'chip', info: 'mchip', name: 'ESP32-D0WDQ6', drill: 'package', explode: V(0, 5, 0) });

  // SPI flash, 8 pins (Typical: a 5.3 × 5.3 mm SOP-8 / WSON-8 class package)
  const flash = new THREE.Group();
  const fb = boxWithFaces(5.3, 0.8, 5.3, black, new THREE.MeshStandardMaterial({ map: chipTop(5.3, 5.3, ['25Q32', '4 MB', 'SPI NOR'], { fs: 0.75, ppm: 80 }), roughness: 0.6 }), black);
  fb.position.y = 0.45; flash.add(fb);
  for (let i = 0; i < 8; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.9), tin); l.position.set((i % 4 - 1.5) * 1.27, 0.08, (i < 4 ? -1 : 1) * 3.0); flash.add(l); }
  flash.position.set(U(POS.flash[0]), y0, POS.flash[1]);
  add(flash, { id: 'flash', info: 'mflash', name: '4 MB SPI flash', explode: V(0, 5, 0) });

  const xt = new THREE.Group();
  const xb = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.75, 2.5), mat(0xc9ccd2, { metalness: 0.9, roughness: 0.3 })); xb.position.y = 0.42; xt.add(xb);
  xt.position.set(U(POS.xtal[0]), y0, POS.xtal[1]);
  add(xt, { id: 'xtal', info: 'mxtal', name: '40 MHz crystal', explode: V(0, 5, 0) });

  const match = new THREE.Group();
  for (const [du, dv, col] of [[0, 0, 0xb59263], [0.9, 0.4, 0x6b5b4b], [1.8, 0, 0xb59263], [0.9, -0.9, 0x6b5b4b]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.3), mat(col)); m.position.set(du, 0.2, dv); match.add(m); }
  match.position.set(U(POS.match[0]), y0, POS.match[1]);
  add(match, { id: 'match', info: 'mmatch', name: 'RF matching network', explode: V(0, 5, 0) });

  const caps = new THREE.Group();
  for (const [u, v] of [[9.5, 4.5], [10.8, 4.5], [17.2, -3.2], [17.2, -4.4], [2.0, -5.8], [2.0, 5.8], [12.5, 6.3], [8.5, -3.6]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.5, 0.5), mat(0xb59263)); m.position.set(U(u), y0 + 0.25, v); caps.add(m); }
  add(caps, { id: 'caps', info: 'mcaps', name: 'Decoupling capacitors', explode: V(0, 5, 0), labelAnchor: V(U(2.0), y0 + 0.3, 5.8) });

  // ---------- Acts: the flash read, the radio, the clock ----------
  const fx = new THREE.Group(); group.add(fx);
  const lanes = [];
  const LCOL = [0xfacc15, 0xa78bfa, 0x22d3ee, 0x22d3ee, 0x22d3ee, 0x22d3ee];
  for (let i = 0; i < 6; i++) {
    const dv = (i - 2.5) * 0.7;
    const pts = [V(U(POS.flash[0]) + 2.7, y0 + 0.5, dv), V(U(POS.chip[0]) - 3.0, y0 + 0.5, dv * 0.8)];
    const t = tube(pts, 0.12, LCOL[i], LCOL[i]); t.material.depthTest = false; t.renderOrder = 20; t.visible = false; fx.add(t);
    const sw = new Swarm(fx, 0xffffff, 6, 0.16); sw.dots.forEach((d) => { d.material.depthTest = false; d.renderOrder = 21; });
    lanes.push({ t, sw, pts });
  }
  const rings = [];
  for (let i = 0; i < 5; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 48), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.8 }));
    r.rotation.x = Math.PI / 2; r.visible = false; fx.add(r); rings.push(r);
  }
  const rfPts = [V(U(POS.chip[0]) + 3, y0 + 0.5, 0.6), V(U(POS.match[0]), y0 + 0.5, POS.match[1]), V(U(MOD.w - MOD.ant + 0.6), y0 + 0.5, 2.5)];
  const rfT = tube(rfPts, 0.14, 0x38bdf8, 0x38bdf8); rfT.material.depthTest = false; rfT.renderOrder = 20; rfT.visible = false; fx.add(rfT);
  const rfSw = new Swarm(fx, 0xffffff, 8, 0.2); rfSw.dots.forEach((d) => { d.material.depthTest = false; d.renderOrder = 21; });
  const clkPts = [V(U(POS.xtal[0]), y0 + 0.9, POS.xtal[1]), V(U(POS.chip[0]) - 1, y0 + 0.9, -3.2)];
  const clkT = tube(clkPts, 0.12, 0x4ade80, 0x4ade80); clkT.material.depthTest = false; clkT.renderOrder = 20; clkT.visible = false; fx.add(clkT);
  const clkSw = new Swarm(fx, 0xffffff, 4, 0.2); clkSw.dots.forEach((d) => { d.material.depthTest = false; d.renderOrder = 21; });

  const TEXT = {
    flash: 'Your program lives in the flash chip, not in the ESP32. Six wires join them: CLK (yellow), CS (violet) and four data lines (cyan). In quad mode ("QIO") each clock moves 4 bits: at 80 MHz that is 40 MB/s. The chip copies what it needs into its cache as it runs: a program larger than its RAM can run straight from flash ("execute in place").',
    rf: 'Transmit. The ESP32\'s own power amplifier drives the RF pin; the matching network (a few tiny capacitors and inductors) transforms the chip\'s impedance to the antenna\'s, so that most power leaves as a radio wave instead of being reflected back. The printed inverted-F antenna is about a quarter wavelength long: 2.4 GHz → 12.5 cm in air, 3.1 cm for a quarter, folded to fit.',
    clk: 'The 40 MHz crystal is a sliver of quartz that vibrates mechanically at exactly 40 MHz (± 10 ppm: ± 400 Hz). Circuits in the chip multiply it with phase-locked loops: to 240 MHz for the cores and to 2.4 GHz for the radio. Every Wi-Fi channel and every UART baud rate is derived from this one tick.',
  };
  const ACTS = ['flash', 'rf', 'clk'];
  function apply(ui) {
    lanes.forEach((l) => { l.t.visible = false; l.sw.stop(); });
    rings.forEach((r) => { r.visible = false; });
    rfT.visible = false; rfSw.stop(); clkT.visible = false; clkSw.stop();
    const a = ACTS[S.a - 1];
    if (a === 'flash') lanes.forEach((l, i) => { l.t.visible = true; if (i !== 1) l.sw.start(i === 0 ? [l.pts[1], l.pts[0]] : l.pts, i === 0 ? 0.5 : 1.2, true); });
    if (a === 'rf') { rfT.visible = true; rfSw.start(rfPts, 1.2, true); rings.forEach((r) => { r.visible = true; }); }
    if (a === 'clk') { clkT.visible = true; clkSw.start(clkPts, 0.6, true); }
    if (a) { ui?.caption(S.a, 3, TEXT[a], 'Standard'); } else ui?.caption(0);
  }
  const act = (id, ui) => {
    const k = ACTS.indexOf(id) + 1;
    S.a = S.a === k ? 0 : k;
    if (S.a) ui.setExplode(0.6);
    apply(ui);
  };
  let clock = 0;
  const update = (dt, viewer) => {
    let m = false;
    for (const l of lanes) m = l.sw.update(dt) || m;
    m = rfSw.update(dt) || m; m = clkSw.update(dt) || m;
    if (ACTS[S.a - 1] === 'rf') {
      clock += dt;
      rings.forEach((r, i) => { const k = ((clock * 0.6 + i / rings.length) % 1); r.scale.setScalar(2 + k * 22); r.material.opacity = 0.8 * (1 - k); r.position.set(U(POS.ant[0]), y0 + 0.6, 0); });
      m = true;
    }
    if (m) viewer.invalidate();
    return m;
  };
  const init = (ui) => apply(ui);
  return { key: 'module', group, parts, frameScale: 1.05, viewDir: V(-0.25, 1.0, 0.75), initialExplode: 0.55, update, act, init, stop: () => { lanes.forEach((l) => l.sw.stop()); rfSw.stop(); clkSw.stop(); } };
}

export const MODINFO = {
  levelInfo(level) {
    if (level !== 'module') return null;
    return {
      title: 'Inside the ESP32-WROOM-32', subtitle: '18.00 × 25.50 × 3.10 mm · under the shield can', badge: 'Standard',
      what: 'Four things do almost all the work: the ESP32 chip, a 4 MB SPI flash chip that holds your program, a 40 MHz crystal that gives every clock, and a small matching network that joins the chip\'s radio pin to the antenna printed on the module\'s end. A dozen capacitors keep the supply clean.',
      why: 'This is the minimum around an ESP32 to make it a working Wi-Fi computer. The ESP32 has no flash of its own (the D0WD chips; some variants add it inside the package), so a separate chip, wired by six fast lines, holds the program.',
      deeper: [
        'The metal can is a Faraday shield: it keeps the radio\'s 2.4 GHz energy in, and outside noise out, so that the module passes radio certification once for every product that uses it.',
        'No copper or metal may sit under or near the antenna: that is why the module\'s end overhangs a bare area of the DevKitC, and why you should not mount the board with its antenna against metal.',
        'Press the three acts: the flash read, the radio, and the clock. Double-click the chip to open its package.',
        'Shapes and positions under the can follow teardown photographs (Typical); the flash maker varies by batch (GigaDevice, Winbond, and others).',
      ],
      facts: [['Chip', 'ESP32-D0WDQ6, QFN-48, 6 × 6 mm'], ['Flash', '4 MB (32 Mbit) quad SPI NOR, ≤ 80 MHz'], ['Crystal', '40 MHz ± 10 ppm'], ['Wi-Fi TX power', '≈ 19.5 dBm (802.11b), 13–14 dBm at top rates'], ['Bluetooth LE TX', '0 dBm typical, −12 to +9 dBm'], ['Status', 'not recommended for new designs: use WROOM-32E']],
      actions: [['flash', '⇉ Read from flash (quad SPI)'], ['rf', '〰 Transmit through the antenna'], ['clk', '◷ The 40 MHz clock']],
      space: 'In orbit, flash is the module\'s weak point: a high-energy particle can disturb a cell or, worse, the flash chip\'s own control logic, which can hang it until power is cycled. Space designs keep two or three copies of the program, check them with CRCs at boot, and can switch to a backup.',
    };
  },
  PARTS: {
    mpcb: () => ({ title: 'Module PCB', subtitle: '4 layers (Typical)', badge: 'Typical', what: 'A thin board of its own, with a solid ground layer under the can, the 38 half-hole pads on three edges, and the antenna at the free end.', why: 'The radio needs a carefully controlled ground and trace geometry; doing it once on a small board is cheaper than on every product.' }),
    can: () => ({ title: 'Shield can', subtitle: 'tin-plated steel lid', badge: 'Standard', what: 'A soldered metal lid over everything except the antenna. It carries the name and the radio approval numbers (FCC, CE).', why: 'It confines the 2.4 GHz energy and shields the sensitive receiver from noise. Press X to see through it.' }),
    ant: () => ({ title: 'Printed antenna', subtitle: 'meandered inverted-F, about a quarter wave', badge: 'Standard', what: 'A copper trace folded back and forth on the module\'s end. One end is grounded, a "feed" near it connects to the radio.', why: 'Free: it is part of the circuit board. The folding makes a 31 mm quarter-wavelength fit into 6 mm.', deeper: ['The WROOM-32U variant has a small socket for an external antenna instead.', 'The shape here is drawn plausibly (Illustrative).'] }),
    mchip: () => ({ title: 'ESP32-D0WDQ6', subtitle: 'QFN-48, 6 × 6 mm · D0 = dual core, no flash inside, W = Wi-Fi, D = dual-mode Bluetooth, Q6 = 6 mm QFN', badge: 'Standard', what: 'The ESP32 itself: two 32-bit processor cores, 520 KB of RAM, 448 KB of ROM, a Wi-Fi and Bluetooth radio and some forty peripherals, in a flat leadless package.', why: 'Everything else on the module exists to serve it. Double-click to open its package.' }),
    mflash: () => ({ title: 'SPI flash', subtitle: '4 MB NOR flash, 8 pins', badge: 'Standard', what: 'Holds the second-stage bootloader, the partition table, your program and any files (SPIFFS or LittleFS). Connected by CLK, CS and four data lines (SD0–SD3) to the ESP32\'s pins GPIO6–11.', why: 'The ESP32 has no flash on its die. Keeping it separate let Espressif use a cheaper logic process for the chip and offer modules with 4, 8 or 16 MB.', deeper: ['This is why GPIO6–11 (CLK, SD0–SD3, CMD on the headers) must never be used: they are this chip\'s wires.', 'NOR flash can be read at random addresses, fast, which is what "execute in place" needs; it is erased in 4 KB sectors.'] }),
    mxtal: () => ({ title: '40 MHz crystal', subtitle: '± 10 ppm', badge: 'Standard', what: 'A quartz resonator in a 3.2 × 2.5 mm metal package (Typical size).', why: 'Wi-Fi requires the carrier frequency to be accurate to about ± 25 ppm; an on-chip RC oscillator drifts by percent. Quartz is stable enough.' }),
    mmatch: () => ({ title: 'RF matching network', subtitle: 'a few 0201 capacitors and inductors', badge: 'Typical', what: 'Tiny parts between the chip\'s radio pin and the antenna feed.', why: 'Maximum power passes from a source to a load only when their impedances match. The network transforms one into the other at 2.4 GHz and filters harmonics.' }),
    mcaps: () => ({ title: 'Decoupling capacitors', subtitle: 'beside each power pin', badge: 'Typical', what: 'Small ceramic capacitors from each supply pin of the chip to ground.', why: 'Logic switching and radio bursts draw current in nanosecond spikes; the capacitors supply them locally so the supply voltage stays flat.' }),
  },
};
