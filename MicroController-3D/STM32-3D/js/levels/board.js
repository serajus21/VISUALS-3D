// Level 0: the Blue Pill board. The PCB in its layers, every part at true size, the STM32 turned 45°,
// and the two acts: Power paths and Signal paths.
// Axes: x along the board (micro-USB on the left), z across it (back row of pins at -z), y up;
// y = 0 is the top of the solder mask. Board coordinates (bx, by) are converted with toX / toZ.
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces, instanced } from './common.js';
import { Swarm, tube } from './kit.js';
import { BOARD, COMP, HEADERS, SWD, BOOT, PATHS, PKG, DIE, toX, toZ } from '../data/bluepill.js';
import { maskTexture, copperTexture, headerTop, chipTop, lqfpLocal, CHIP_ROT } from '../util/textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const B = (bx, by, y = 0) => V(toX(bx), y, toZ(by));
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });

export function buildBoard(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.board || (state.board = { power: 0, signal: 0 });
  const UP = 6;
  const t = BOARD.t;

  // ---------- The board's layers ----------
  const fr4Side = mat(0xb9a978, { roughness: 0.85 });
  const blueSide = mat(0x1a55a8, { roughness: 0.5 });
  const maskTop = new THREE.MeshStandardMaterial({ map: maskTexture(state.pins), roughness: 0.42, metalness: 0.05 });
  const mask = boxWithFaces(BOARD.w, 0.06, BOARD.h, blueSide, maskTop, blueSide);
  mask.position.y = -0.03; mask.userData.isShell = true;
  add(mask, { id: 'mask', info: 'mask', name: 'Solder mask + silkscreen', labelMinExplode: 0.55, labelAnchor: V(BOARD.w / 2 - 1, 0, BOARD.h / 2 - 1) });

  const cuMat = (which) => new THREE.MeshStandardMaterial({ map: copperTexture(which), transparent: true, alphaTest: 0.3, metalness: 0.75, roughness: 0.35, side: THREE.DoubleSide });
  const layer = (which, y, id, name, ex) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(BOARD.w, BOARD.h), cuMat(which)); m.rotation.x = -Math.PI / 2; m.position.y = y;
    const g = new THREE.Group(); g.add(m);
    add(g, { id, info: id, name, labelMinExplode: 0.55, labelAnchor: V(BOARD.w / 2 - 1, y, BOARD.h / 2 - 1), explode: ex });
  };
  layer('top', -0.08, 'topCu', 'Top copper', V(0, -3, 6));
  const core = boxWithFaces(BOARD.w, t - 0.2, BOARD.h, fr4Side, mat(0xcdbb84, { roughness: 0.9 }), mat(0xcdbb84, { roughness: 0.9 }));
  core.position.y = -0.1 - (t - 0.2) / 2;
  add(core, { id: 'core', info: 'core', name: 'FR-4 core', labelMinExplode: 0.55, labelAnchor: V(BOARD.w / 2 - 1, -(t - 0.2) / 2, BOARD.h / 2 - 1), explode: V(0, -6, 12) });
  layer('bottom', -t + 0.08, 'botCu', 'Bottom copper (ground)', V(0, -9, 18));
  const botMask = boxWithFaces(BOARD.w, 0.06, BOARD.h, blueSide, mat(0x1a55a8), mat(0x1a55a8));
  botMask.position.y = -t + 0.03;
  add(botMask, { id: 'botMask', info: 'mask', name: 'Bottom solder mask', label: false, explode: V(0, -12, 24) });

  // ---------- Helpers ----------
  const black = mat(0x1d1e22, { roughness: 0.7 });
  const metal = mat(0xc9ccd2, { metalness: 0.9, roughness: 0.3 });
  const tin = mat(0xd5d8dd, { metalness: 0.95, roughness: 0.25 });
  const gold = MAT.gold();
  const part = (obj, c, id, info, name, opts = {}) => {
    obj.position.copy(B(c.bx, c.by, opts.y || 0));
    return add(obj, { id, info, name, explode: opts.explode || V(0, opts.up ?? UP, 0), labelMinExplode: opts.minEx ?? 0, labelAnchor: opts.anchor || null, drill: opts.drill, extra: opts.extra, label: opts.label });
  };
  const chip0603 = (color, endMat = metal, w = 1.6, d = 0.8, h = 0.45) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, h, d), mat(color)); b.position.y = h / 2; g.add(b);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(w * 0.2, h, d), endMat); e.position.set(sx * w * 0.4, h / 2, 0); g.add(e); }
    return g;
  };

  // ---------- Micro-USB receptacle ----------
  {
    const c = COMP.usb, g = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), metal); shell.position.y = c.h / 2; g.add(shell);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.3, c.h - 1.0, c.d - 1.4), mat(0x0d0e10)); mouth.position.set(-c.w / 2 + 0.1, c.h / 2, 0); g.add(mouth);
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, c.d - 2.6), mat(0x202226)); tongue.position.set(-c.w / 2 + 0.25, c.h / 2 + 0.2, 0); g.add(tongue);
    part(g, c, 'usb', 'usb', 'Micro-USB', { anchor: V(-c.w / 2, c.h, -c.d / 2) });
  }
  // ---------- Regulator (SOT-23-5) ----------
  {
    const c = COMP.reg, g = new THREE.Group();
    const top = new THREE.MeshStandardMaterial({ map: chipTop(c.w, c.d, ['DE=A1D'], { fs: 0.5, dot: false, ppm: 120 }), roughness: 0.7 });
    const b = boxWithFaces(c.w, c.h, c.d, black, top, black); b.position.y = c.h / 2 + 0.05; g.add(b);
    for (const [x, z] of [[-0.95, 1.1], [0, 1.1], [0.95, 1.1], [-0.95, -1.1], [0.95, -1.1]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.6), tin); l.position.set(x, 0.08, z); g.add(l); }
    part(g, c, 'reg', 'reg', '3.3 V regulator', { minEx: 0.3 });
  }
  // ---------- Reset button ----------
  {
    const c = COMP.reset, g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), mat(0xe5e7eb)); base.position.y = c.h / 2; g.add(base);
    const knob = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.6), black); knob.position.y = c.h + 0.45; g.add(knob);
    part(g, c, 'reset', 'reset', 'Reset button');
  }
  // ---------- R10 and the other small parts ----------
  part(chip0603(0x1b1c20), COMP.r10, 'r10', 'r10', 'R10 (USB pull-up)', { minEx: 0.3 });
  const caps = new THREE.Group();
  COMP.caps.forEach(([bx, by]) => { const cp = chip0603(0xb59263, MAT.capEnd()); cp.position.copy(B(bx, by)).sub(B(COMP.chip.bx, COMP.chip.by)); caps.add(cp); });
  part(caps, COMP.chip, 'caps', 'caps', 'Decoupling capacitors', { minEx: 0.6, up: UP * 0.6, anchor: B(COMP.caps[0][0], COMP.caps[0][1], 0.5).sub(B(COMP.chip.bx, COMP.chip.by)) });

  // ---------- 8 MHz crystal (HC-49 SMD can, along z) ----------
  {
    const c = COMP.xtal, g = new THREE.Group();
    const can = new THREE.Mesh(new THREE.CapsuleGeometry(c.w / 2 - 0.2, c.d - c.w, 6, 16), metal); can.rotation.x = Math.PI / 2; can.scale.set(1, 1, 0.85); can.position.y = c.h / 2; g.add(can);
    const base = new THREE.Mesh(new THREE.BoxGeometry(c.w + 0.4, 0.4, c.d + 0.6), black); base.position.y = 0.2; g.add(base);
    part(g, c, 'xtal', 'xtal', '8 MHz crystal', { drill: 'clock' });
  }
  // ---------- 32.768 kHz crystal (cylinder, along x) ----------
  {
    const c = COMP.lse, g = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(c.r, c.r, c.l, 16), metal); cyl.rotation.z = Math.PI / 2; cyl.position.y = c.r; g.add(cyl);
    part(g, c, 'lse', 'lse', '32.768 kHz crystal', { minEx: 0.3 });
  }
  // ---------- LEDs and their resistors ----------
  const ledMat = { pwr: mat(0xff5a4a, { transparent: true, opacity: 0.9, emissive: 0x000000 }), pc13: mat(0x5cff7a, { transparent: true, opacity: 0.9, emissive: 0x000000 }) };
  const led = (m) => { const g = chip0603(0xffffff); const lens = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.75), m); lens.position.y = 0.6; g.add(lens); return g; };
  part(led(ledMat.pwr), COMP.ledPwr, 'ledPwr', 'ledPwr', 'Power LED', { minEx: 0.3 });
  part(led(ledMat.pc13), COMP.ledPc13, 'ledPc13', 'ledPc13', 'PC13 LED', { minEx: 0 });
  const rr = new THREE.Group();
  for (const c of [COMP.rPwr, COMP.rPc13]) { const r = chip0603(0x1b1c20); r.position.copy(B(c.bx, c.by)).sub(B(COMP.rPwr.bx, COMP.rPwr.by)); rr.add(r); }
  part(rr, COMP.rPwr, 'ledR', 'caps', 'LED resistors', { minEx: 0.6, label: false });
  const setLeds = () => {
    ledMat.pwr.emissive.setHex(S.power >= 2 || S.signal ? 0xff2a10 : 0); ledMat.pwr.emissiveIntensity = 1.4;
    ledMat.pc13.emissive.setHex(S.led ? 0x10ff40 : 0); ledMat.pc13.emissiveIntensity = 1.6;
  };

  // ---------- Pin headers: plastic under the board, long pins down into the breadboard ----------
  for (const h of HEADERS) {
    const L = 20 * 2.54, g = new THREE.Group();
    const strip = boxWithFaces(L, 2.5, 2.54, black, new THREE.MeshStandardMaterial({ map: headerTop(20), roughness: 0.7 }), black);
    strip.position.y = -t - 1.25; g.add(strip);
    const pinsPos = h.pins.map((p) => [toX(p.x) - toX(BOARD.w / 2), -t - 1.6, 0]);
    g.add(instanced(new THREE.BoxGeometry(0.64, 11.5, 0.64), gold, pinsPos));
    const cx = BOARD.w / 2;
    g.position.copy(B(cx, h.by, 0));
    const dz = h.by > BOARD.h / 2 ? -1.27 : 1.27;
    add(g, { id: h.id, info: 'header', extra: h.id, name: h.name, explode: V(0, -UP * 1.2, 0), labelMinExplode: 0.3, labelAnchor: V(-L / 2, -t - 2.5, dz) });
  }
  // ---------- SWD header (pins up) ----------
  {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.54, 2.5, 4 * 2.54), black); base.position.y = 1.25; g.add(base);
    const cyy = (SWD.pins[0][1] + SWD.pins[3][1]) / 2;
    SWD.pins.forEach(([, y]) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.64, 8.5, 0.64), gold); p.position.set(0, 4.25, -(y - cyy)); g.add(p); });
    part(g, { bx: SWD.bx, by: cyy }, 'swd', 'swd', 'SWD header');
  }
  // ---------- Boot jumpers ----------
  const jumpers = {};
  for (const [id, b] of [['b0', BOOT.b0], ['b1', BOOT.b1]]) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.54, 2.5, 3 * 2.54), black); base.position.y = 1.25; g.add(base);
    BOOT.ys.forEach((y) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.64, 8.0, 0.64), gold); p.position.set(0, 4.0, -(y - BOOT.ys[1])); g.add(p); });
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.5, 6.0, 5.0), mat(id === 'b0' ? 0xf5c542 : 0x2b2d33)); cap.position.y = 2.5 + 3.0; g.add(cap);
    jumpers[id] = cap;
    part(g, { bx: b.bx, by: BOOT.ys[1] }, id, 'boot', b.label, { extra: id });
  }
  const setJumpers = () => {
    // the cap bridges the middle pin with "0" (front, +z) or "1" (back, -z)
    jumpers.b0.position.z = (S.boot0 ? -1 : 1) * 1.27;
    jumpers.b1.position.z = 1.27;
  };

  // ---------- The STM32 in its LQFP48, turned 45° ----------
  const chipG = new THREE.Group();
  {
    const body = new THREE.Group();
    const top = new THREE.MeshStandardMaterial({ map: chipTop(PKG.body, PKG.body, ['STM32F103', 'C8T6', 'ARM'], { fs: 0.75, logo: true, dotX: 0.9, dotY: 0.9, ppm: 90 }), roughness: 0.75 });
    const mould = mat(0x1b1c20, { roughness: 0.75 });
    const m = boxWithFaces(PKG.body, PKG.h, PKG.body, mould, top, mould);
    m.position.y = 0.1 + PKG.h / 2; m.userData.isShell = true; m.renderOrder = 2;
    body.add(m);
    // gull-wing leads: a flat foot on the pad plus a bent shoulder up into the body
    const foot = [], shoulder = [];
    for (let i = 0; i < 48; i++) {
      const [u, v] = lqfpLocal(i, PKG.span / 2 - 0.3), side = Math.floor(i / 12);
      const [su, sv] = lqfpLocal(i, PKG.body / 2 + 0.35);
      foot.push([u, 0.06, -v, side]); shoulder.push([su, 0.45, -sv, side]);
    }
    const leadGeo = new THREE.BoxGeometry(0.6, 0.12, PKG.lead), leadGeoS = new THREE.BoxGeometry(0.75, 0.6, PKG.lead);
    for (const [arr, geo] of [[foot, leadGeo], [shoulder, leadGeoS]]) {
      const im = new THREE.InstancedMesh(geo, tin, 48), o = new THREE.Object3D();
      arr.forEach(([x, y, z, side], i) => { o.position.set(x, y, z); o.rotation.set(0, side % 2 ? Math.PI / 2 : 0, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
      im.computeBoundingSphere(); body.add(im);
    }
    // inside (seen with X-ray): the die on its paddle, gold bond wires
    const die = new THREE.Mesh(new THREE.BoxGeometry(DIE.x, 0.25, DIE.z), MAT.silicon()); die.position.y = 0.75; body.add(die);
    const wires = new THREE.Group();
    for (let i = 0; i < 48; i += 2) {
      const [u, v] = lqfpLocal(i, PKG.body / 2 - 0.4), [a, b] = lqfpLocal(i, DIE.x / 2 - 0.1);
      wires.add(tube([V(a, 0.88, -b), V((a + u) / 2, 1.2, -(b + v) / 2), V(u, 0.6, -v)], 0.025, 0xffcc55));
    }
    body.add(wires);
    body.rotation.y = CHIP_ROT;
    chipG.add(body);
  }
  part(chipG, COMP.chip, 'chip', 'chip', 'STM32F103C8T6', { up: UP * 1.8, drill: 'package', anchor: V(0, PKG.h + 0.2, 0) });

  // ---------- Power and signal paths ----------
  const pathG = new THREE.Group();
  const P3 = (k, y = 0.35) => PATHS[k].map(([x, z]) => B(x, z, y));
  const tubes = {};
  const COL = { vbus: 0xef4444, v5pin: 0xef4444, v33: 0xf59e0b, v33led: 0xf59e0b, v33pin: 0xf59e0b, r10: 0xf59e0b, dm: 0x60a5fa, dp: 0x22d3ee, swdio: 0x4ade80, swclk: 0xa3e635, boot0: 0xe879f9, tx1: 0xfacc15, rx1: 0xfb923c, hse: 0xf472b6, hse2: 0xf472b6, pc13: 0x4ade80, led13: 0x4ade80, led13b: 0xf59e0b };
  for (const k of Object.keys(PATHS)) {
    const m = tube(P3(k), /v33|vbus|v5/.test(k) ? 0.28 : 0.18, COL[k], COL[k]);
    m.material.emissiveIntensity = 0.5; m.material.depthTest = false; m.renderOrder = 12; m.visible = false;
    tubes[k] = m; pathG.add(m);
  }
  group.add(pathG);
  const swarms = [0, 1, 2, 3].map(() => new Swarm(pathG, 0xffffff, 8, 0.32));
  swarms.forEach((w) => w.dots.forEach((d) => { d.material.depthTest = false; d.renderOrder = 13; }));
  const show = (keys, flows) => {
    for (const k of Object.keys(tubes)) tubes[k].visible = keys.includes(k);
    swarms.forEach((w) => w.stop());
    (flows || []).forEach(([k, dur, rev], i) => { const pts = P3(k, 0.4); swarms[i].start(rev ? pts.reverse() : pts, dur, true, COL[k]); });
  };

  const POWER = [
    null,
    ['USB plugged in: 5 V arrives on VBUS (red). It goes to the regulator\'s input, and also, with no diode in between, straight to the 5V header pin.', ['vbus', 'v5pin'], [['vbus', 1.2], ['v5pin', 1.6]], 'Typical'],
    ['The regulator makes 3.3 V (amber). It feeds every VDD pin of the STM32, the power LED, and the two 3.3 pins of the header. The chip itself runs its logic at 1.8 V from a second regulator inside it.', ['vbus', 'v33', 'v33led', 'v33pin'], [['v33', 1.3], ['v33led', 1.6], ['v33pin', 1.4]], 'Standard'],
    ['Danger: plug USB in AND feed 5 V into the 5V pin, and the two supplies are joined directly. If they differ by even a few tenths of a volt, current flows from one into the other, which can damage the board or your computer\'s USB port. Use one supply at a time.', ['vbus', 'v5pin'], [['v5pin', 1.0, true], ['vbus', 1.0]], 'Typical'],
  ];
  const SIGNAL = [
    null,
    ['USB data: D− and D+ run straight to PA11 and PA12, the chip\'s own USB interface. R10 pulls D+ up to 3.3 V: that is how the computer knows a full-speed device is attached. On many Blue Pills R10 is 10 kΩ instead of 1.5 kΩ, and some computers then do not see the board.', ['dm', 'dp', 'r10', 'v33'], [['dp', 1.4], ['dm', 1.4, true], ['r10', 1.0, true]], 'Standard'],
    ['Programming through SWD: an ST-Link drives SWCLK (PA14) and sends and receives data on SWDIO (PA13). The debug port inside the processor can then write flash and halt, step and inspect the core.', ['swdio', 'swclk'], [['swclk', 0.8, true], ['swdio', 1.2, true]], 'Standard'],
    ['BOOT0 = 1 (the jumper moved): after reset the chip runs ST\'s bootloader from system memory, which listens on USART1: TX on PA9, RX on PA10. A USB-serial adapter can then load a new program.', ['boot0', 'tx1', 'rx1'], [['boot0', 1.0], ['rx1', 1.2, true], ['tx1', 1.2]], 'Standard'],
    ['The 8 MHz crystal (pink) is driven by an amplifier inside the chip on OSC_OUT and fed back on OSC_IN. Its steady oscillation becomes the reference for the PLL, which multiplies it by 9 to 72 MHz.', ['hse', 'hse2'], [['hse', 0.5], ['hse2', 0.5, true]], 'Standard'],
    ['PC13 driven LOW: current flows from 3.3 V through the resistor and the LED into the PC13 pin, and the LED lights. Driven HIGH, both ends of the LED are at 3.3 V and it is dark. The LED is "active-low".', ['led13', 'led13b'], [['led13b', 1.0], ['led13', 1.0]], 'Standard'],
  ];
  let ui = null;
  const apply = () => {
    S.led = S.signal === 5;
    S.boot0 = S.signal === 3 ? 1 : 0;
    setLeds(); setJumpers();
    if (S.power) { const p = POWER[S.power]; show(p[1], p[2]); ui?.caption(S.power, POWER.length - 1, p[0], p[3]); }
    else if (S.signal) { const p = SIGNAL[S.signal]; show(p[1], p[2]); ui?.caption(S.signal, SIGNAL.length - 1, p[0], p[3]); }
    else { show([], []); ui?.caption(0); }
  };
  const act = (id, u) => {
    ui = u;
    if (id === 'power') { S.signal = 0; S.power = (S.power + 1) % POWER.length; if (!S.power) u.toast('Power paths hidden.'); }
    if (id === 'signal') { S.power = 0; S.signal = (S.signal + 1) % SIGNAL.length; if (!S.signal) u.toast('Signal paths hidden.'); }
    apply();
  };
  const update = (dt, viewer) => { let moved = false; for (const w of swarms) moved = w.update(dt) || moved; if (moved) viewer.invalidate(); return moved; };
  const init = (u) => { ui = u; apply(); };
  return { key: 'board', group, parts, frameScale: 0.78, viewDir: V(0.35, 0.8, 0.75), initialExplode: 0, act, update, init, stop: () => swarms.forEach((w) => w.stop()) };
}
