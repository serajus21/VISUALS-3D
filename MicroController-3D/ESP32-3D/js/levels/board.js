// Level 0: the ESP32-DevKitC V4. The board in its layers, the WROOM-32 module, the USB bridge and
// regulator, the auto-reset transistors, the headers, and two acts: Power paths and Signal paths.
// Axes: x along the board (USB on the left, antenna on the right), z across it (J2 at the back, -z), y up.
import * as THREE from 'three';
import { makePart, boxWithFaces, instanced } from './common.js';
import { Swarm } from './kit.js';
import { BOARD, COMP, HEADERS, MOD, PATHS, toX, toZ } from '../data/esp32.js';
import { maskTexture, copperTexture, chipTop, moduleTexture, canTop } from '../util/textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const B = (bx, by, y = 0) => V(toX(bx), y, toZ(by));
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });

// The WROOM-32 as one object (also used, opened up, by the module level). Origin: centre of its underside.
export function moduleModel({ withCan = true } = {}) {
  const g = new THREE.Group();
  const pcbTop = new THREE.MeshStandardMaterial({ map: moduleTexture(), roughness: 0.5 });
  const pcb = boxWithFaces(MOD.w, MOD.pcb, MOD.d, mat(0x1d4d3a), pcbTop, mat(0x1d4d3a));
  pcb.position.y = MOD.pcb / 2; g.add(pcb);
  if (withCan) {
    const c = MOD.can;
    const can = boxWithFaces(c.len, c.h, c.d, mat(0xb8bec6, { metalness: 0.9, roughness: 0.32 }), new THREE.MeshStandardMaterial({ map: canTop(), metalness: 0.75, roughness: 0.35 }), mat(0x9aa1aa));
    can.position.set(-MOD.w / 2 + 0.5 + c.len / 2, MOD.pcb + c.h / 2, 0);
    can.userData.isShell = true;
    g.add(can);
  }
  return g;
}

export function buildBoard(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.board || (state.board = { power: 0, signal: 0 });
  const UP = 7;
  const t = BOARD.t;

  // ---------- The board's layers ----------
  const fr4Side = mat(0xb9a978, { roughness: 0.85 });
  const blackSide = mat(0x15161a, { roughness: 0.5 });
  const mask = boxWithFaces(BOARD.w, 0.06, BOARD.h, blackSide, new THREE.MeshStandardMaterial({ map: maskTexture(state.pins), roughness: 0.4, metalness: 0.05 }), blackSide);
  mask.position.y = -0.03; mask.userData.isShell = true;
  add(mask, { id: 'mask', info: 'mask', name: 'Solder mask + silkscreen', labelMinExplode: 0.55, labelAnchor: V(-BOARD.w / 2 + 2, 0, BOARD.h / 2 - 3) });
  const cuMat = (which) => new THREE.MeshStandardMaterial({ map: copperTexture(which), transparent: true, alphaTest: 0.3, metalness: 0.75, roughness: 0.35, side: THREE.DoubleSide });
  const plane = (which, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(BOARD.w, BOARD.h), cuMat(which)); m.rotation.x = -Math.PI / 2; m.position.y = y; const g = new THREE.Group(); g.add(m); return g; };
  add(plane('top', -0.08), { id: 'topCu', info: 'topCu', name: 'Top copper', labelMinExplode: 0.55, labelAnchor: V(-BOARD.w / 2 + 2, -0.08, BOARD.h / 2 - 3), explode: V(0, -3, 6) });
  const core = boxWithFaces(BOARD.w, t - 0.2, BOARD.h, fr4Side, mat(0xcdbb84, { roughness: 0.9 }), mat(0xcdbb84, { roughness: 0.9 }));
  core.position.y = -0.1 - (t - 0.2) / 2;
  add(core, { id: 'core', info: 'core', name: 'FR-4 core', labelMinExplode: 0.55, labelAnchor: V(-BOARD.w / 2 + 2, -(t - 0.2) / 2, BOARD.h / 2 - 3), explode: V(0, -6, 12) });
  add(plane('bottom', -t + 0.08), { id: 'botCu', info: 'botCu', name: 'Bottom copper (ground)', labelMinExplode: 0.55, labelAnchor: V(-BOARD.w / 2 + 2, -t + 0.08, BOARD.h / 2 - 3), explode: V(0, -9, 18) });
  const botMask = boxWithFaces(BOARD.w, 0.06, BOARD.h, blackSide, mat(0x15161a), mat(0x15161a));
  botMask.position.y = -t + 0.03; group.add(botMask);
  parts.push(makePart(botMask, { id: 'botMask', info: 'mask', name: 'Bottom solder mask', label: false, explode: V(0, -12, 24) }));

  // ---------- Helpers ----------
  const black = mat(0x1d1e22, { roughness: 0.7 });
  const metal = mat(0xc9ccd2, { metalness: 0.9, roughness: 0.3 });
  const tin = mat(0xd5d8dd, { metalness: 0.95, roughness: 0.25 });
  const place = (obj, c, id, info, name, opts = {}) => {
    obj.position.copy(B(c.bx, c.by, 0));
    return add(obj, { id, info, name, explode: V(0, opts.up ?? UP, 0), labelMinExplode: opts.minEx ?? 0, labelAnchor: opts.anchor || null, drill: opts.drill, extra: opts.extra, label: opts.label });
  };
  const smd = (w, d, h, bodyMat, nLeads = 0, top = null) => {
    const g = new THREE.Group();
    const b = top ? boxWithFaces(w, h, d, bodyMat, new THREE.MeshStandardMaterial({ map: top, roughness: 0.6 }), bodyMat) : new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
    b.position.y = h / 2 + 0.05; g.add(b);
    const n = Math.ceil(nLeads / 2);
    for (let i = 0; i < nLeads; i++) {
      const side = i % 2 ? 1 : -1, k = Math.floor(i / 2);
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.6), tin);
      l.position.set((k - (n - 1) / 2) * w / n, 0.08, side * (d / 2 + 0.25)); g.add(l);
    }
    return g;
  };

  // ---------- The WROOM-32 module ----------
  {
    const m = moduleModel();
    m.position.copy(B(MOD.x0 + MOD.w / 2, MOD.cy, 0));
    add(m, { id: 'module', info: 'module', name: 'ESP32-WROOM-32', drill: 'module', explode: V(0, 9, 0), labelAnchor: V(-3, 3.2, 0) });
  }

  // ---------- Micro-USB socket ----------
  {
    const c = COMP.usb, g = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), metal); shell.position.y = c.h / 2; g.add(shell);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.3, c.h - 1.0, c.d - 1.2), mat(0x0d0e10)); mouth.position.set(-c.w / 2 + 0.1, c.h / 2, 0); g.add(mouth);
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.5, c.d - 2.6), mat(0x222428)); tongue.position.set(-c.w / 2 + 0.2, c.h / 2 + 0.2, 0); g.add(tongue);
    place(g, c, 'usb', 'usb', 'Micro-USB', { up: 5 });
  }
  // ---------- Chips and small parts ----------
  place(smd(COMP.cp.w, COMP.cp.d, COMP.cp.h, black, 0, chipTop(5, 5, ['SILABS', 'CP2102N', 'A02'], { fs: 0.75 })), COMP.cp, 'cp', 'cp', 'CP2102N');
  {
    const c = COMP.ldo, g = smd(c.w, c.d, c.h, black, 0, chipTop(c.w, c.d, ['AMS1117', '3.3'], { fs: 0.9, dot: false }));
    for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 1.6), tin); l.position.set((i - 1) * 2.3, 0.1, -c.d / 2 - 0.8); g.add(l); }
    const tab = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.2, 1.4), tin); tab.position.set(0, 0.1, c.d / 2 + 0.7); g.add(tab);
    place(g, c, 'ldo', 'ldo', 'AMS1117-3.3 regulator');
  }
  place(smd(COMP.diode.w, COMP.diode.d, COMP.diode.h, black), COMP.diode, 'diode', 'diode', 'Schottky diode');
  place(smd(COMP.q1.w, COMP.q1.d, COMP.q1.h, black, 3), COMP.q1, 'q1', 'q1', 'Q1 (RTS → EN)');
  place(smd(COMP.q2.w, COMP.q2.d, COMP.q2.h, black, 3), COMP.q2, 'q2', 'q2', 'Q2 (DTR → GPIO0)');
  const ledMat = mat(0xb91c1c, { roughness: 0.3, emissive: 0x000000 });
  place(smd(COMP.led.w, COMP.led.d, COMP.led.h, ledMat), COMP.led, 'led', 'led', 'Power LED');
  place(smd(COMP.capIn.w, COMP.capIn.d, COMP.capIn.h, mat(0xb59263)), COMP.capIn, 'capIn', 'capIn', 'Capacitor', { label: false });
  place(smd(COMP.capEN.w, COMP.capEN.d, COMP.capEN.h, mat(0xb59263)), COMP.capEN, 'capEN', 'capEN', 'EN capacitor', { label: false });
  const button = (c) => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h * 0.6, c.d), metal); b.position.y = c.h * 0.3; g.add(b); const k = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, c.h * 0.5, 20), black); k.position.y = c.h * 0.6 + c.h * 0.25; g.add(k); return g; };
  place(button(COMP.btnEN), COMP.btnEN, 'btnEN', 'btnEN', 'EN button');
  place(button(COMP.btnBOOT), COMP.btnBOOT, 'btnBOOT', 'btnBOOT', 'BOOT button');

  // ---------- Headers: plastic bar under the board, pins through it ----------
  const pinGeo = new THREE.BoxGeometry(0.64, 11.5, 0.64);
  for (const hd of HEADERS) {
    const g = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.BoxGeometry(19 * 2.54, 2.5, 2.5), black);
    bar.position.set(toX((hd.pins[0].x + hd.pins[18].x) / 2), -t - 1.25, toZ(hd.y)); g.add(bar);
    g.add(instanced(pinGeo, mat(0xe7c76a, { metalness: 1, roughness: 0.25 }), hd.pins.map((p) => [toX(p.x), -t - 3.0, toZ(p.y)])));
    add(g, { id: hd.id, info: 'header', extra: hd, name: hd.name, explode: V(0, -8, hd.id === 'j2' ? -3 : 3), labelAnchor: V(toX(hd.pins[9].x), -t - 1.25, toZ(hd.y)) });
  }

  // ---------- Paths for the acts ----------
  const COL = { power: 0xf43f5e, data: 0x22d3ee, ctrl: 0xa78bfa, off: 0x64748b, low: 0xfacc15 };
  const pathGroup = new THREE.Group(); group.add(pathGroup);
  const tubes = {};
  for (const [key, p] of Object.entries(PATHS)) {
    const pts = p.map(([x, y]) => B(x, y, 0.5));
    const curve = pts.length === 2 ? new THREE.LineCurve3(pts[0], pts[1]) : new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, p.length * 14, 0.32, 6), new THREE.MeshStandardMaterial({ color: COL.power, emissive: COL.power, emissiveIntensity: 0.45, transparent: true, opacity: 0.85, depthTest: false }));
    m.renderOrder = 20; m.visible = false; pathGroup.add(m); tubes[key] = { mesh: m, pts };
  }
  const swarms = [];
  const show = (key, color, flow = true, dur = 2.2) => {
    const tb = tubes[key]; tb.mesh.visible = true; tb.mesh.material.color.setHex(color); tb.mesh.material.emissive.setHex(color);
    tb.mesh.material.emissiveIntensity = color === COL.off ? 0.05 : 0.45;
    if (flow && color !== COL.off) { const sw = new Swarm(pathGroup, 0xffffff, 8, 0.55); sw.dots.forEach((d) => { d.material.depthTest = false; d.renderOrder = 21; }); sw.start(tb.pts.map((v) => v.clone().setY(0.7)), dur, true); swarms.push(sw); }
  };

  function applyActs(ui) {
    swarms.forEach((w) => w.stop()); swarms.length = 0;
    Object.values(tubes).forEach((tb) => { tb.mesh.visible = false; });
    ledMat.emissive.setHex(0);
    const p = S.power, g = S.signal;
    if (p === 1) { show('vbus', COL.power); show('ldoIn', COL.power); show('v5', COL.power, true, 3); show('v33', COL.power); show('v33hdr', COL.power, true, 3); show('led', COL.power, false); }
    if (p === 2) { show('v5', COL.power, true); show('ldoIn', COL.power); show('vbus', COL.off, false); show('v33', COL.power); show('v33hdr', COL.power, true, 3); show('led', COL.power, false); }
    if (p === 3) { show('v33hdr', COL.power); show('v33', COL.power); show('ldoIn', COL.off, false); show('vbus', COL.off, false); }
    if (p === 4) { show('vbus', COL.power, true, 0.7); show('ldoIn', COL.power, true, 0.5); show('v33', COL.power, true, 0.7); show('led', COL.power, false); }
    if (p && p !== 3) ledMat.emissive.setHex(0xff2020);
    if (g) { ledMat.emissive.setHex(0xff2020); show('usbData', COL.data, true, 1.4); }
    if (g === 1) show('txd', COL.data, true, 2.6);
    if (g === 2) show('rxd', COL.data, true, 2.6);
    if (g === 3) { show('rts', COL.ctrl); show('en', COL.low, true, 1.6); }
    if (g === 4) { show('dtr', COL.ctrl); show('io0', COL.low, true, 1.6); show('en', COL.power, false); }
    if (g === 5) { show('btnBOOT', COL.low, true, 1.6); show('btnEN', COL.low, true, 1.6); }
    ui?.refresh?.();
  }
  const POWER_TEXT = [null,
    'USB. 5 V arrives on VBUS, passes the Schottky diode (losing about 0.3 V) and reaches the 5V header pin and the AMS1117. The regulator delivers 3.3 V to the module\'s pin 2 and to the 3V3 header pin. The red LED lights. Your ESP32 never sees 5 V.',
    'An external 5 V supply on the 5V pin (say a phone charger\'s output, or a battery pack). It feeds the regulator directly; the diode stops it from pushing current back into USB (grey). Use one supply at a time: Espressif\'s guide says "one and only one" of USB, the 5V pin or the 3V3 pin.',
    'A 3.3 V supply on the 3V3 pin: it bypasses the regulator and feeds the module directly. Nothing checks the voltage: more than 3.6 V can damage the chip. The LED stays dark here because it hangs on the 5 V side in this simplified drawing.',
    'A Wi-Fi transmit burst. When the radio sends at full power the chip draws about 240 mA for a few hundred microseconds, then drops back. The capacitors supply the first moments; the regulator catches up. A weak USB cable (thin wires, high resistance) can let the 3.3 V sag at that moment, and the chip resets with "Brownout detector was triggered": a classic ESP32 problem.',
  ];
  const SIGNAL_TEXT = [null,
    'Laptop to chip. USB packets (D+ and D−) reach the CP2102N, which unpacks each byte and sends it, one bit at a time, out of its TXD pin into the module\'s RXD0 pad and on to GPIO3, the ESP32\'s UART0 receive pin.',
    'Chip to laptop: Serial.print(). The ESP32\'s UART0 sends each byte on GPIO1 (TXD0); the CP2102N receives it and forwards it as a USB packet. The ROM, the bootloader and your program all print here at 115,200 baud by default.',
    'Reset. esptool makes RTS active while DTR is inactive. Q1 conducts and pulls EN low (yellow): the chip stops. When RTS is released, the EN capacitor lets the voltage rise slowly and the chip restarts from its ROM.',
    'Download mode. esptool now makes DTR active and releases RTS at the same moment. EN rises (the chip leaves reset) while Q2 holds GPIO0 low (yellow). The ROM reads GPIO0 = 0 and starts its serial bootloader instead of the program in flash. If both lines are active at once, neither transistor conducts: so a terminal program that sets both does not reset the chip by accident.',
    'The manual way, with the buttons: hold BOOT (GPIO0 to ground), press and release EN (reset), release BOOT. Older boards without a good EN capacitor sometimes need this.',
  ];
  const act = (id, ui) => {
    if (id === 'power') {
      S.power = (S.power + 1) % 5; S.signal = 0; applyActs(ui);
      if (S.power) { ui.caption(S.power, 4, POWER_TEXT[S.power], S.power === 4 ? 'Typical' : 'Standard'); ui.setExplode(0); } else { ui.caption(0); ui.toast('Power paths hidden.'); }
    } else if (id === 'signal') {
      S.signal = (S.signal + 1) % 6; S.power = 0; applyActs(ui);
      if (S.signal) { ui.caption(S.signal, 5, SIGNAL_TEXT[S.signal], 'Standard'); ui.setExplode(0); } else { ui.caption(0); ui.toast('Signal paths hidden.'); }
    } else if (id === 'layers') {
      S.power = 0; S.signal = 0; applyActs(ui); ui.caption(0); ui.setExplode(1);
      ui.toast('Top to bottom: the module (can lifted), the parts, solder mask with silkscreen, top copper, FR-4 core, bottom copper, then the headers.');
    }
  };
  let clock = 0;
  const update = (dt, viewer) => {
    let moved = false;
    for (const w of swarms) moved = w.update(dt) || moved;
    clock += dt;
    if (S.power === 4) { ledMat.emissive.setRGB(Math.sin(clock * 14) > 0 ? 1 : 0.55, 0.1, 0.1); moved = true; }
    if (moved) viewer.invalidate();
    return moved;
  };
  const init = (ui) => { applyActs(null); if (S.power) ui.caption(S.power, 4, POWER_TEXT[S.power], 'Standard'); else if (S.signal) ui.caption(S.signal, 5, SIGNAL_TEXT[S.signal], 'Standard'); };
  return { key: 'board', group, parts, frameScale: 0.82, viewDir: V(-0.1, 1.0, 0.8), initialExplode: 0.3, update, act, init, stop: () => swarms.forEach((w) => w.stop()) };
}
