// Level 0: the Arduino Uno R3 board. The PCB in its five layers, every part at true size,
// the ATmega328P lifting out of its socket, and the two acts: Power paths and Signal paths.
// Axes: x along the board (USB on the left), z across it (digital header at the back, -z), y up;
// y = 0 is the top of the solder mask. Board coordinates (bx, by) are converted with toX / toZ.
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces, instanced } from './common.js';
import { Swarm } from './kit.js';
import { BOARD, CHIP, COMP, HEADERS, ICSP1, ICSP2, PATHS, SILK, DIE328, toX, toZ } from '../data/uno.js';
import { maskTexture, copperTexture, headerTop, chipTop, mmTexture } from '../util/textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const B = (bx, by, y = 0) => V(toX(bx), y, toZ(by));
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });

export function buildBoard(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.board || (state.board = { power: 0, signal: 0 });
  const tqfp = state.pkg === 'tqfp';
  const UP = 7; // how far the parts rise when exploded

  // ---------- The board's five layers ----------
  const t = BOARD.t;
  const fr4Side = mat(0xb9a978, { roughness: 0.85 });
  const blueSide = mat(0x145c9e, { roughness: 0.5 });
  const maskTop = new THREE.MeshStandardMaterial({ map: maskTexture(state.pins, tqfp), roughness: 0.42, metalness: 0.05 });
  const mask = boxWithFaces(BOARD.w, 0.06, BOARD.h, blueSide, maskTop, blueSide);
  mask.position.y = -0.03;
  mask.userData.isShell = true;
  add(mask, { id: 'mask', info: 'mask', name: 'Solder mask + silkscreen', labelMinExplode: 0.55, labelAnchor: V(BOARD.w / 2 - 1, 0, BOARD.h / 2 - 1) });

  const cuMat = (which) => new THREE.MeshStandardMaterial({ map: copperTexture(which), transparent: true, alphaTest: 0.3, metalness: 0.75, roughness: 0.35, side: THREE.DoubleSide });
  const topCu = new THREE.Mesh(new THREE.PlaneGeometry(BOARD.w, BOARD.h), cuMat('top'));
  topCu.rotation.x = -Math.PI / 2; topCu.position.y = -0.08;
  const topCuG = new THREE.Group(); topCuG.add(topCu);
  add(topCuG, { id: 'topCu', info: 'topCu', name: 'Top copper', labelMinExplode: 0.55, labelAnchor: V(BOARD.w / 2 - 1, -0.08, BOARD.h / 2 - 1), explode: V(0, -3, 7) });

  const core = boxWithFaces(BOARD.w, t - 0.2, BOARD.h, fr4Side, mat(0xcdbb84, { roughness: 0.9 }), mat(0xcdbb84, { roughness: 0.9 }));
  core.position.y = -0.1 - (t - 0.2) / 2;
  add(core, { id: 'core', info: 'core', name: 'FR-4 core', labelMinExplode: 0.55, labelAnchor: V(BOARD.w / 2 - 1, -(t - 0.2) / 2, BOARD.h / 2 - 1), explode: V(0, -6, 14) });

  const botCu = new THREE.Mesh(new THREE.PlaneGeometry(BOARD.w, BOARD.h), cuMat('bottom'));
  botCu.rotation.x = -Math.PI / 2; botCu.position.y = -t + 0.08;
  const botCuG = new THREE.Group(); botCuG.add(botCu);
  add(botCuG, { id: 'botCu', info: 'botCu', name: 'Bottom copper (ground)', labelMinExplode: 0.55, labelAnchor: V(BOARD.w / 2 - 1, -t + 0.08, BOARD.h / 2 - 1), explode: V(0, -9, 21) });

  const botMask = boxWithFaces(BOARD.w, 0.06, BOARD.h, blueSide, mat(0x145c9e), mat(0x145c9e));
  botMask.position.y = -t + 0.03;
  group.add(botMask);
  makePart(botMask, { id: 'botMask', info: 'mask', name: 'Bottom solder mask', label: false, explode: V(0, -12, 28) });
  parts.push(botMask);

  // ---------- Helpers for components ----------
  const black = mat(0x1d1e22, { roughness: 0.7 });
  const metal = mat(0xc9ccd2, { metalness: 0.9, roughness: 0.3 });
  const tin = mat(0xd5d8dd, { metalness: 0.95, roughness: 0.25 });
  const part = (obj, c, id, info, name, opts = {}) => {
    obj.position.copy(B(c.bx, c.by, 0));
    return add(obj, { id, info, name, explode: V(0, opts.up ?? UP, 0), labelMinExplode: opts.minEx ?? 0, labelAnchor: opts.anchor || null, drill: opts.drill, extra: opts.extra, label: opts.label });
  };
  const smd = (w, d, h, bodyMat, leadsAlong = 'x', nLeads = 0) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat); b.position.y = h / 2 + 0.05; g.add(b);
    for (let i = 0; i < nLeads; i++) {
      const side = i % 2 ? 1 : -1, k = Math.floor(i / 2), n = Math.ceil(nLeads / 2);
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.6), tin);
      const along = (k - (n - 1) / 2) * (leadsAlong === 'x' ? w : d) / n;
      if (leadsAlong === 'x') l.position.set(along, 0.08, side * (d / 2 + 0.25)); else { l.rotation.y = Math.PI / 2; l.position.set(side * (w / 2 + 0.25), 0.08, along); }
      g.add(l);
    }
    return g;
  };

  // ---------- USB-B socket ----------
  {
    const c = COMP.usb, g = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), metal); shell.position.y = c.h / 2; g.add(shell);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.4, c.h - 2.2, c.d - 2.2), mat(0x0d0e10)); mouth.position.set(-c.w / 2 + 0.15, c.h / 2, 0); g.add(mouth);
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.0, 5.0), mat(0xf2f2f2)); tongue.position.set(-c.w / 2 + 0.3, c.h / 2 - 0.8, 0); g.add(tongue);
    part(g, c, 'usb', 'usb', 'USB-B socket', { anchor: V(-c.w / 2, c.h, -c.d / 2) });
  }
  // ---------- DC jack ----------
  {
    const c = COMP.jack, g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), black); body.position.y = c.h / 2; g.add(body);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 0.5, 24), mat(0x060607)); hole.rotation.z = Math.PI / 2; hole.position.set(-c.w / 2 - 0.05, 6.0, 0); g.add(hole);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.0, 12), tin); pin.rotation.z = Math.PI / 2; pin.position.set(-c.w / 2 + 0.1, 6.0, 0); g.add(pin);
    part(g, c, 'jack', 'jack', 'DC barrel jack', { anchor: V(-c.w / 2, c.h, c.d / 2) });
  }
  // ---------- Reset button ----------
  {
    const c = COMP.reset, g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(c.w, 1.6, c.d), black); base.position.y = 0.8; g.add(base);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(c.w - 0.4, 0.3, c.d - 0.4), metal); frame.position.y = 1.75; g.add(frame);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 1.6, 24), mat(0x2a2b30)); knob.position.y = 2.7; g.add(knob);
    part(g, c, 'reset', 'reset', 'Reset button', { minEx: 0.55 });
  }

  // ---------- Female headers ----------
  for (const h of HEADERS) {
    const L = h.n * 2.54, H8 = 8.5;
    const g = new THREE.Group();
    const top = new THREE.MeshStandardMaterial({ map: headerTop(h.n), roughness: 0.7 });
    const b = boxWithFaces(L, H8, 2.54, black, top, black); b.position.y = H8 / 2; g.add(b);
    g.position.copy(B(h.x0 + L / 2 - 1.27, h.y, 0));
    add(g, { id: h.id, info: 'header', extra: h.id, name: h.name, explode: V(0, UP, 0), labelAnchor: V(-L / 2, H8, h.labelDy < 0 ? -1.27 : 1.27) });
  }
  // ---------- ICSP headers (male pins) ----------
  [[ICSP1, 'icsp1', 'ICSP (328P)'], [ICSP2, 'icsp2', 'ICSP (16U2)']].forEach(([I, id, name]) => {
    const g = new THREE.Group();
    const cx = (I.xs[0] + I.xs[I.xs.length - 1]) / 2, cy = (I.ys[0] + I.ys[I.ys.length - 1]) / 2;
    const base = new THREE.Mesh(new THREE.BoxGeometry(I.xs.length * 2.54, 2.5, I.ys.length * 2.54), black); base.position.y = 1.25; g.add(base);
    const gold = MAT.gold();
    for (const x of I.xs) for (const y of I.ys) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.64, 8.4, 0.64), gold); p.position.set(x - cx, 4.2, -(y - cy)); g.add(p); }
    part(g, { bx: cx, by: cy }, id, 'icsp', name, { extra: id, minEx: 0.55 });
  });

  // ---------- ATmega328P: socket + chip (or the SMD edition's TQFP) ----------
  const chipC = { bx: CHIP.cx, by: CHIP.cy };
  if (!tqfp) {
    const so = CHIP.socket;
    const sockTop = mmTexture(so.x, so.z, 30, (ctx, W, H) => {
      ctx.fillStyle = '#2b2c31'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#18191c'; ctx.fillRect(2, 2.6, W - 4, H - 5.2);
      for (const p of CHIP.pins) { const x = p.x - (CHIP.cx - so.x / 2), y = (CHIP.cy + so.z / 2) - p.y; ctx.fillStyle = '#0a0a0b'; ctx.fillRect(x - 0.55, y - 0.55, 1.1, 1.1); }
    });
    const sock = boxWithFaces(so.x, so.y, so.z, mat(0x26272b), new THREE.MeshStandardMaterial({ map: sockTop, roughness: 0.7 }), mat(0x26272b));
    sock.position.y = so.y / 2;
    const sg = new THREE.Group(); sg.add(sock);
    part(sg, chipC, 'socket', 'socket', 'DIP-28 socket', { minEx: 0.55, anchor: V(so.x / 2, so.y, so.z / 2) });

    const cb = CHIP.body, g = new THREE.Group();
    const top = new THREE.MeshStandardMaterial({ map: chipTop(cb.x, cb.z, ['ATMEGA328P-PU', '1049   ATMEL'], { fs: 1.6, center: true, notch: 'right', dotX: cb.x - 2.2, dotY: 1.6 }), roughness: 0.75 });
    const mould = mat(0x1b1c20, { roughness: 0.75 });
    const body = boxWithFaces(cb.x, cb.y, cb.z, mould, top, mould);
    body.position.y = CHIP.seat + cb.y / 2;
    body.userData.isShell = true; body.renderOrder = 2;
    g.add(body);
    // legs: shoulder + pin, 14 per side
    const legPos = [], shoulderPos = [];
    for (const p of CHIP.pins) {
      const lx = p.x - CHIP.cx, lz = -(p.y - CHIP.cy);
      const side = Math.sign(lz);
      shoulderPos.push([lx, CHIP.seat + 0.9, side * (cb.z / 2 + 0.2)]);
      legPos.push([lx, CHIP.seat - 1.4, side * 3.81]);
    }
    g.add(instanced(new THREE.BoxGeometry(1.5, 0.9, 0.25), tin, shoulderPos));
    g.add(instanced(new THREE.BoxGeometry(0.46, 3.2, 0.25), tin, legPos));
    // Inside the epoxy (seen with X-ray): lead frame, the die on its paddle, gold bond wires (Illustrative routing)
    const dieY = CHIP.seat + cb.y / 2;
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.15, 4.2), mat(0xb87333, { metalness: 0.7, roughness: 0.35 })); paddle.position.y = dieY - 0.2; g.add(paddle);
    const die = new THREE.Mesh(new THREE.BoxGeometry(DIE328.x, 0.3, DIE328.z), MAT.silicon()); die.position.y = dieY; g.add(die);
    const fingers = [], wires = new THREE.Group();
    const gold = MAT.gold();
    CHIP.pins.forEach((p, i) => {
      const lx = p.x - CHIP.cx, side = Math.sign(-(p.y - CHIP.cy));
      const tip = V(lx * 0.28, dieY - 0.05, side * 2.9);
      const end = V(lx, dieY - 0.05, side * (cb.z / 2 - 0.3));
      const mid = tip.clone().add(end).multiplyScalar(0.5);
      const len = tip.distanceTo(end);
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, len), mat(0xb87333, { metalness: 0.7, roughness: 0.35 }));
      f.position.copy(mid); f.lookAt(end); fingers.push(f);
      void i;
      const pad = V(Math.max(-DIE328.x / 2 + 0.15, Math.min(DIE328.x / 2 - 0.15, lx * 0.085)), dieY + 0.16, side * (DIE328.z / 2 - 0.15));
      const top2 = pad.clone().lerp(tip, 0.5); top2.y += 0.5;
      wires.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(pad, top2, tip), 10, 0.03, 4), gold));
    });
    fingers.forEach((f) => g.add(f)); g.add(wires);
    part(g, chipC, 'chip', 'chip', 'ATmega328P-PU', { up: 17, drill: 'package', anchor: V(-cb.x / 2, CHIP.seat + cb.y, -cb.z / 2) });
  } else {
    const q = CHIP.tqfp, g = new THREE.Group();
    const top = new THREE.MeshStandardMaterial({ map: chipTop(q.x, q.z, ['ATMEL', 'MEGA328P', '20AU 1049'], { fs: 0.75, center: true, dotX: 0.8, dotY: 0.8 }), roughness: 0.7 });
    const body = boxWithFaces(q.x, q.y, q.z, mat(0x1b1c20), top, mat(0x1b1c20)); body.position.y = 0.15 + q.y / 2; g.add(body);
    const lp = [];
    for (let i = 0; i < 8; i++) { const o = (i - 3.5) * q.pitch; lp.push([o, 0.1, q.z / 2 + 0.5], [o, 0.1, -q.z / 2 - 0.5]); }
    g.add(instanced(new THREE.BoxGeometry(0.37, 0.15, 1.0), tin, lp));
    const lp2 = [];
    for (let i = 0; i < 8; i++) { const o = (i - 3.5) * q.pitch; lp2.push([q.x / 2 + 0.5, 0.1, o], [-q.x / 2 - 0.5, 0.1, o]); }
    g.add(instanced(new THREE.BoxGeometry(1.0, 0.15, 0.37), tin, lp2));
    part(g, chipC, 'chip', 'chip', 'ATmega328P-AU (TQFP-32)', { up: 12, drill: 'package' });
  }

  // ---------- ATmega16U2 (QFN-32) ----------
  {
    const c = COMP.u2, g = new THREE.Group();
    const top = new THREE.MeshStandardMaterial({ map: chipTop(c.w, c.d, ['ATMEL', 'MEGA16U2', '-MU'], { fs: 0.65, center: true, dotX: 0.6, dotY: 0.6 }), roughness: 0.7 });
    const body = boxWithFaces(c.w, c.h, c.d, black, top, black); body.position.y = c.h / 2; g.add(body);
    const pp = [];
    for (let i = 0; i < 8; i++) { const o = (i - 3.5) * 0.5; pp.push([o, 0.05, c.d / 2 + 0.05], [o, 0.05, -c.d / 2 - 0.05], [c.w / 2 + 0.05, 0.05, o], [-c.w / 2 - 0.05, 0.05, o]); }
    g.add(instanced(new THREE.BoxGeometry(0.25, 0.1, 0.25), tin, pp));
    part(g, c, 'u2', 'u2', 'ATmega16U2 (USB bridge)', { drill: 'usb16u2', anchor: V(-c.w / 2, c.h, -c.d / 2) });
  }
  // ---------- 16 MHz crystal (HC-49/S style metal can) ----------
  {
    const c = COMP.xtal, g = new THREE.Group(), r = c.d / 2;
    const mid = new THREE.Mesh(new THREE.BoxGeometry(c.w - c.d, c.h, c.d), metal); mid.position.y = c.h / 2; g.add(mid);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(r, r, c.h, 20), metal); e.position.set(sx * (c.w - c.d) / 2, c.h / 2, 0); g.add(e); }
    part(g, c, 'xtal', 'xtal', '16 MHz crystal (16U2)', { minEx: 0.15 });
  }
  // ---------- Small parts ----------
  part(smd(COMP.res.w, COMP.res.d, COMP.res.h, mat(0xc49a6c), 'x', 0), COMP.res, 'res', 'res', '16 MHz resonator (328P)', { minEx: 0.55 });
  {
    const c = COMP.ncp, g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.5, c.h, 3.5), black); body.position.set(0, c.h / 2 + 0.05, 0.9); g.add(body);
    const tab = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.2, 2.2), tin); tab.position.set(0, 0.1, -2.1); g.add(tab);
    for (let i = -1; i <= 1; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 1.4), tin); l.position.set(i * 2.3, 0.1, 3.2); g.add(l); }
    part(g, c, 'ncp', 'ncp', 'NCP1117 5 V regulator', { minEx: 0.55 });
  }
  {
    const c = COMP.diode, g = smd(c.w, c.d, c.h, black, 'y', 0);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(c.w + 0.02, c.h + 0.02, 0.5), mat(0x9ca3af)); stripe.position.set(0, c.h / 2 + 0.05, -c.d / 2 + 0.6); g.add(stripe);
    part(g, c, 'diode', 'diode', 'M7 diode', { minEx: 0.55 });
  }
  for (const k of ['capA', 'capB']) {
    const c = COMP[k], g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(c.r * 2, 0.9, c.r * 2), black); base.position.y = 0.45; g.add(base);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(c.r, c.r, c.h - 0.9, 28), mat(0xd1d5db, { metalness: 0.8, roughness: 0.35 })); can.position.y = 0.9 + (c.h - 0.9) / 2; g.add(can);
    const mark = new THREE.Mesh(new THREE.CylinderGeometry(c.r * 0.98, c.r * 0.98, 0.02, 28, 1, false, 0, Math.PI * 0.6), mat(0x111111)); mark.position.y = c.h + 0.01; g.add(mark);
    part(g, c, k, 'caps', '47 µF capacitor', { minEx: 0.55, label: k === 'capA' });
  }
  part(smd(COMP.lp.w, COMP.lp.d, COMP.lp.h, black, 'x', 5), COMP.lp, 'lp', 'lp', 'LP2985 3.3 V regulator', { minEx: 0.6 });
  part(smd(COMP.lmv.w, COMP.lmv.d, COMP.lmv.h, black, 'x', 8), COMP.lmv, 'lmv', 'lmv', 'LMV358 op-amp', { minEx: 0.55 });
  const fet = part(smd(COMP.fet.w, COMP.fet.d, COMP.fet.h, black, 'x', 3), COMP.fet, 'fet', 'fet', 'FDN340P MOSFET', { minEx: 0.55 });
  const fuseMat = mat(0xc9a227, { roughness: 0.5 });
  part(smd(COMP.fuse.w, COMP.fuse.d, COMP.fuse.h, fuseMat, 'y', 0), COMP.fuse, 'fuse', 'fuse', '500 mA fuse', { minEx: 0.55 });
  part(smd(COMP.rcap.w, COMP.rcap.d, COMP.rcap.h, mat(0xb59263), 'x', 0), COMP.rcap, 'rcap', 'rcap', '100 nF reset capacitor', { minEx: 0.55 });
  const leds = {};
  for (const k of ['ledL', 'ledTX', 'ledRX', 'ledON']) {
    const c = COMP[k], g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(c.w, 0.35, c.d), mat(0xf4f4f5)); base.position.y = 0.2; g.add(base);
    const lens = new THREE.MeshStandardMaterial({ color: c.c, emissive: 0x000000, transparent: true, opacity: 0.85, roughness: 0.2 });
    const l = new THREE.Mesh(new THREE.BoxGeometry(c.w * 0.8, c.h - 0.35, c.d * 0.9), lens); l.position.y = 0.35 + (c.h - 0.35) / 2; g.add(l);
    leds[k] = lens;
    part(g, c, k, 'led', { ledL: '"L" LED (D13)', ledTX: 'TX LED', ledRX: 'RX LED', ledON: 'ON LED' }[k], { extra: k, minEx: k === 'ledL' ? 0 : 0.55 });
  }
  // the many small resistors and capacitors (Illustrative positions)
  {
    const pos = SILK.smallPads.map(([x, y]) => [toX(x), 0.3, toZ(y)]);
    const g = new THREE.Group();
    const m = instanced(new THREE.BoxGeometry(1.6, 0.5, 0.8), mat(0x26272b), pos.filter((_, i) => i % 2 === 0));
    const m2 = instanced(new THREE.BoxGeometry(1.6, 0.5, 0.8), mat(0xb59263), pos.filter((_, i) => i % 2 === 1));
    g.add(m, m2);
    add(g, { id: 'passives', info: 'passives', name: 'Resistors and capacitors', labelMinExplode: 0.6, explode: V(0, UP * 0.6, 0), labelAnchor: V(toX(35.5), 0.5, toZ(36)) });
  }

  // ---------- Power and signal paths (shown during the acts) ----------
  const pathGroup = new THREE.Group(); group.add(pathGroup);
  const pts = (list, y = 0.18) => list.map(([x, y2]) => B(x, y2, y));
  const tubes = {};
  const COL = { power: 0xef4444, data: 0x22d3ee, ctrl: 0xa78bfa, pin: 0xfacc15, off: 0x475569 };
  const mkTube = (key, color) => {
    const p = pts(PATHS[key]);
    const curve = new THREE.CatmullRomCurve3(p, false, 'catmullrom', 0.02);
    // drawn over everything (depthTest off), like a highlighter on a photograph, so parts never hide a path
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, p.length * 14, 0.42, 6), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.45, roughness: 0.4, transparent: true, opacity: 0.85, depthTest: false }));
    m.renderOrder = 20; m.visible = false; pathGroup.add(m); tubes[key] = { mesh: m, pts: p };
    return m;
  };
  Object.keys(PATHS).forEach((k) => mkTube(k, COL.power));
  const swarms = [];
  const swarm = (key, color, dur = 2.2, n = 8) => { const sw = new Swarm(pathGroup, 0xffffff, n, 0.75); sw.dots.forEach((d) => { d.material.depthTest = false; d.renderOrder = 21; }); sw.start(tubes[key].pts.map((v) => v.clone().setY(0.55)), dur, true); swarms.push(sw); };
  const show = (key, color, flow = true, dur) => { const t2 = tubes[key]; t2.mesh.visible = true; t2.mesh.material.color.setHex(color); t2.mesh.material.emissive.setHex(color); t2.mesh.material.emissiveIntensity = color === COL.off ? 0.05 : 0.45; if (flow && color !== COL.off) swarm(key, color, dur); };

  // ---------- Acts ----------
  const fuseBase = fuseMat.color.clone();
  let clock = 0;
  function applyActs(ui) {
    swarms.forEach((w) => w.stop()); swarms.length = 0;
    Object.values(tubes).forEach((t2) => { t2.mesh.visible = false; });
    Object.values(leds).forEach((l) => l.emissive.setHex(0));
    fuseMat.color.copy(fuseBase); fuseMat.emissive.setHex(0);
    const p = S.power, g = S.signal;
    if (p === 1) { show('usb5', COL.power); show('rail', COL.power); show('railHdr', COL.power); show('v33', COL.power, true, 3); show('gate', COL.ctrl, false); }
    if (p === 2 || p === 3) { show('jack', COL.power); show('regOut', COL.power); show('rail', COL.power); show('railHdr', COL.power); show('v33', COL.power, true, 3); show('sense', COL.ctrl, false); show('gate', COL.ctrl); }
    if (p === 3) show('usb5', COL.off, false);
    if (p === 4) { show('usb5', COL.power, true, 0.8); show('railHdr', COL.power, true, 0.8); }
    if (p >= 1 && p <= 3) leds.ledON.emissive.setHex(0x22c55e);
    if (g === 1) show('usbData', COL.data, true, 1.6), show('rx', COL.data, true, 2.6);
    if (g === 2) show('tx', COL.data, true, 2.6), show('usbData', COL.data, true, 1.6);
    if (g === 3) { show('usbData', COL.data, true, 1.6); show('dtr', COL.ctrl, true, 2.0); }
    if (g === 4) show('led13', COL.pin, true, 2.4);
    if (g) leds.ledON.emissive.setHex(0x22c55e);
    ui?.refresh?.();
  }

  const POWER_TEXT = [
    null,
    'USB only. 5 V arrives on VBUS, passes the 500 mA resettable fuse, then the FDN340P MOSFET. The comparator (half of the LMV358) sees no jack voltage, so its output is low (violet, idle), which turns the P-channel MOSFET on. The 5 V rail feeds the ATmega328P\'s VCC, the 5V header pin and the LP2985, which makes 3.3 V.',
    'Jack only (say 9 V). The M7 diode passes it (dropping about 0.7 V), the NCP1117 makes 5.0 V and burns off the rest as heat. The comparator sees VIN/2 ≈ 4.2 V, above its 3.3 V reference, so its output goes high (violet) and holds the MOSFET off.',
    'USB and jack together. The comparator still sees the jack, so the MOSFET stays off and the USB 5 V stops at it (grey): the board runs from the jack, and the regulator can never push current backwards into your laptop. USB still carries data.',
    'A mistake: 5 V shorted to GND (say a stray wire on the header). Current on the USB side rises past 500 mA, the fuse heats, its polymer swells and its resistance jumps from about 1 Ω to hundreds of ohms. Your laptop\'s port is protected. Remove the short, let it cool, and it conducts again.',
  ];
  const SIGNAL_TEXT = [
    null,
    'Laptop to sketch. Your laptop sends USB packets (D+ and D−, cyan) at 12 Mbit/s. The ATmega16U2 unpacks each byte and shifts it out, one bit at a time, on its TX pin, through a 1 kΩ resistor into the 328P\'s RXD (leg 2, also Arduino pin 0). The RX LED flashes: it is driven by the 16U2, not by your sketch.',
    'Sketch to laptop: Serial.print(). The 328P\'s USART shifts the byte out on TXD (leg 3, pin 1), the 16U2 receives it on its RX pin and sends it on as a USB packet. The TX LED flashes. At 9600 baud each character takes 10 bit-times: 1.04 ms.',
    'Auto-reset for upload. When avrdude (or the Serial Monitor) opens /dev/ttyACM0, the laptop lowers DTR. The 16U2 drives its DTR pin from 5 V to 0 V; the 100 nF capacitor passes that step and pulls RESET (leg 1) low for about a millisecond (τ = 10 kΩ × 100 nF). The 328P restarts in its bootloader, which listens for the upload.',
    'Pin 13. digitalWrite(13, HIGH) sets bit 5 of PORTB; leg 19 (PB5) rises to 5 V. Half of the LMV358 copies that voltage to the "L" LED, so the LED\'s current comes from the op-amp, not from your pin. The AVR core level shows the instructions behind it, cycle by cycle.',
  ];
  const act = (id, ui) => {
    if (id === 'power') {
      S.power = (S.power + 1) % 5; S.signal = 0; applyActs(ui);
      if (S.power) ui.caption(S.power, 4, POWER_TEXT[S.power], 'Standard'); else { ui.caption(0); ui.toast('Power paths hidden.'); }
      if (S.power) ui.setExplode(0);
    } else if (id === 'signal') {
      S.signal = (S.signal + 1) % 5; S.power = 0; applyActs(ui);
      if (S.signal) ui.caption(S.signal, 4, SIGNAL_TEXT[S.signal], 'Standard'); else { ui.caption(0); ui.toast('Signal paths hidden.'); }
      if (S.signal) ui.setExplode(0);
    } else if (id === 'layers') {
      S.power = 0; S.signal = 0; applyActs(ui); ui.caption(0);
      ui.setExplode(1);
      ui.toast('The board\'s layers, top to bottom: solder mask with silkscreen, top copper, FR-4 core, bottom copper (ground), bottom mask.');
    }
  };

  const update = (dt, viewer) => {
    let moved = false;
    for (const w of swarms) moved = w.update(dt) || moved;
    clock += dt;
    if (S.power === 4) { const k = Math.min(1, (clock % 4) / 2.5); fuseMat.color.copy(fuseBase).lerp(new THREE.Color(0xff3b1f), k); fuseMat.emissive.setRGB(0.6 * k, 0.1 * k, 0); moved = true; }
    if (S.signal === 1 || S.signal === 2 || S.signal === 3) { const on = Math.sin(clock * 22) > 0.2; leds[S.signal === 2 ? 'ledTX' : 'ledRX'].emissive.setHex(on ? 0xfacc15 : 0); if (S.signal === 3) leds.ledTX.emissive.setHex(0); moved = true; }
    if (S.signal === 4) { leds.ledL.emissive.setHex(Math.sin(clock * 3) > 0 ? 0xfacc15 : 0); moved = true; }
    if (moved) viewer.invalidate();
    return moved;
  };
  const init = (ui) => { applyActs(null); if (S.power) ui.caption(S.power, 4, POWER_TEXT[S.power], 'Standard'); else if (S.signal) ui.caption(S.signal, 4, SIGNAL_TEXT[S.signal], 'Standard'); };

  return { key: 'board', group, parts, frameScale: 0.86, viewDir: V(-0.08, 1.0, 0.78), initialExplode: 0.3, update, act, init, leds, stop: () => swarms.forEach((w) => w.stop()) };
}
