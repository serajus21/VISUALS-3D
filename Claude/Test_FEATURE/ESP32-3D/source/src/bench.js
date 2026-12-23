import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { unlock, sfx, toolLoop, isOn, setOn } from './sound.js';

// Units: 1 = 1 mm. Y is up. The table top is y = 0.
const DARK = window.BENCH_THEME === 'dark';
const TW = DARK ? 360 : 420, TD = DARK ? 230 : 260;   // usable bench size
const MW = DARK ? TW : 300, MD = DARK ? TD : 200;     // mat size
const LIFT = 8;                      // how high a part is held while carried
const SNAP = 8, SNAP_SHOW = 24;      // mm: seat distance, and distance at which the outline appears

const TOOLS = {
  hand: { name: 'Hand', status: 'Hand: drag loose parts; drop one on its outline to seat it, then solder it. Right-click or long-press for all tools.' },
  iron: { name: 'Soldering iron', time: 1.0, status: 'Soldering iron: press and hold on a soldered part until its joints melt.' },
  air:  { name: 'Hot air', time: 1.6, status: 'Hot air: hold over a surface-mount part until the solder hidden underneath melts.' },
  acid: { name: 'Decap acid', time: 2.2, status: 'Decap acid: hold on a chip package to dissolve its black mould. In real life this is a fume-hood lab job.' },
};

// [name, what it is, how it is removed in real life, hint when the wrong tool is used]
const INFO = {
  board:  ['Main circuit board', 'Fibreglass with copper tracks inside and on top. Everything else is soldered to it.', 'Not removed: it is what everything else comes off.', 'This is the board itself. Heat the parts on it instead.'],
  hdrA:   ['Pin header (row 1)', '19 gold pins in a plastic strip, 2.54 mm apart, so the board fits a breadboard.', 'Heat each through-hole joint and pull, or clear the solder with a desoldering pump or braid.', 'Through-hole pins: use the soldering iron.'],
  hdrB:   ['Pin header (row 2)', '19 gold pins in a plastic strip, 2.54 mm apart, so the board fits a breadboard.', 'Heat each through-hole joint and pull, or clear the solder with a desoldering pump or braid.', 'Through-hole pins: use the soldering iron.'],
  usb:    ['Micro-USB port', 'Brings in 5 V and the serial link to your computer.', 'Its metal shell has wide solder tabs: hot air melts every joint at once.', 'The shell tabs and pads need hot air.'],
  en:     ['EN button', 'Resets the ESP32 by pulling its enable pin low.', 'Four small legs: an iron with a little fresh solder on the tip.', 'Small through-hole-style legs: use the soldering iron.'],
  boot:   ['BOOT button', 'Holds GPIO0 low at reset, so the chip waits for new firmware.', 'Four small legs: an iron with a little fresh solder on the tip.', 'Small through-hole-style legs: use the soldering iron.'],
  reg:    ['Voltage regulator', 'Turns 5 V from USB into the 3.3 V the ESP32 runs on.', 'Its big tab sinks heat away: hot air, or a large iron tip.', 'Use the iron or hot air.'],
  uart:   ['USB-to-serial chip', 'Converts USB into the UART signals (TX, RX) the ESP32 understands.', 'Its pads are hidden underneath (QFN), so only hot air can reach them.', 'The pads are underneath the chip: only hot air reaches them.'],
  led:    ['Power LED', 'Lights whenever 3.3 V is present.', 'Two tiny pads: an iron, or hot air with tweezers.', 'Use the iron or hot air.'],
  part:   ['Resistor or capacitor', 'A tiny surface-mount part that limits current or smooths the supply.', 'Two pads: an iron, or two irons at once like tweezers.', 'Use the iron or hot air.'],
  module: ['ESP32 module', 'A small board of its own, carrying the chip, flash, crystal and antenna under a metal shield.', 'Dozens of castellated joints all round: hot air across the whole module, then lift.', 'Soldered on three sides at once: only hot air heats them all together.'],
  shield: ['Metal shield (RF can)', 'Stamped metal cover that keeps radio noise in and outside noise out.', 'Soldered at its edges: hot air, then lift with tweezers.', 'Its edges are soldered all round: use hot air.'],
  chip:   ['ESP32 chip (QFN)', 'The processor: two 32-bit cores, RAM, Wi-Fi and Bluetooth radio, in a 6 × 6 mm package.', 'Pads and a large heat pad underneath: hot air only.', 'Its pads are underneath: only hot air reaches them.'],
  lid:    ['Mould compound', 'Black epoxy protecting the die and bond wires.', 'Dissolved with hot fuming nitric acid in a fume hood (decapping). Never at home.', 'Solder does not hold this: it must be dissolved with decap acid.'],
  flash:  ['SPI flash memory', 'Holds your program. The ESP32 reads its code from here over a 4-wire SPI bus.', 'Eight legs on two sides: drag the iron along each side, or hot air.', 'Use the iron or hot air.'],
  crystal:['40 MHz crystal', 'A quartz slice vibrating 40 million times a second; every clock in the chip comes from it.', 'Pads underneath its metal lid: hot air.', 'Its pads are underneath: use hot air.'],
  rf:     ['RF matching part', 'Tiny inductor or capacitor matching the radio output to the antenna.', 'Two pads: iron or hot air.', 'Use the iron or hot air.'],
};
const SUB = {
  die:     ['Silicon die', 'The integrated circuit itself: millions of transistors etched into a few square millimetres of silicon.'],
  wires:   ['Bond wires', 'Wires thinner than a hair joining the die to the package pads.'],
  frame:   ['Lead frame', 'The metal base of the package: a paddle under the die and a ring of pads around it.'],
  antenna: ['PCB antenna', 'A zig-zag copper trace tuned for 2.4 GHz Wi-Fi and Bluetooth.'],
  castel:  ['Castellated edge', 'Half-holes plated with copper; solder flows into them to join the module to the board.'],
  pads:    ['Module footprint', 'Copper pads where the module was soldered. No copper sits under the antenna.'],
};

// ---------- Renderer, scene, light ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
// Quality: tablets and phones start lighter; any device steps down further if frames are slow.
const COARSE = matchMedia('(pointer: coarse)').matches;
let pixelRatio = Math.min(devicePixelRatio, COARSE ? 1.25 : 1.5);
renderer.setPixelRatio(pixelRatio);
let dirty = true;                    // draw only when something changed
const need = () => { dirty = true; };
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(34, 1, 1, 3000);
scene.add(DARK ? new THREE.HemisphereLight(0xdfe9ff, 0x0b0f14, 0.5) : new THREE.HemisphereLight(0xfff6ea, 0x3a3226, 0.55));
if (DARK) { const rim = new THREE.DirectionalLight(0x9fd8ff, 0.9); rim.position.set(-80, 70, -160); scene.add(rim); }
const sun = new THREE.DirectionalLight(0xffffff, 2.3);
sun.position.set(80, 220, 90);
sun.castShadow = true;
sun.shadow.mapSize.set(COARSE ? 1024 : 2048, COARSE ? 1024 : 2048);
sun.shadow.bias = -0.0004;
Object.assign(sun.shadow.camera, { left: -230, right: 230, top: 150, bottom: -150, near: 20, far: 600 });
scene.add(sun);

// ---------- Table and cutting mat ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}
const wood = canvasTex(1024, 640, (g, w, h) => {
  g.fillStyle = '#8b5e3a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 140; i++) {
    const y = Math.random() * h, a = 0.04 + Math.random() * 0.08;
    g.strokeStyle = `rgba(${Math.random() < 0.5 ? '60,35,18' : '170,120,80'},${a})`;
    g.lineWidth = 1 + Math.random() * 4;
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= w; x += 64) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 6);
    g.stroke();
  }
});
const edge = new THREE.MeshStandardMaterial({ color: 0x6e4a2e, roughness: 0.8 });
const table = new THREE.Mesh(new THREE.BoxGeometry(TW, 24, TD), [edge, edge, new THREE.MeshStandardMaterial({ map: wood, roughness: 0.75 }), edge, edge, edge]);
table.position.y = -12.8; table.receiveShadow = true;
if (!DARK) scene.add(table);
const C = DARK ? { base: '#141c23', thin: 'rgba(110,200,205,.07)', thick: 'rgba(110,200,205,.17)', text: 'rgba(150,215,220,.38)' }
               : { base: '#2d6b66', thin: 'rgba(255,255,255,.16)', thick: 'rgba(255,255,255,.34)', text: 'rgba(255,255,255,.5)' };
const mat = canvasTex(1500, Math.round(1500 * MD / MW), (g, w, h) => {
  g.fillStyle = C.base; g.fillRect(0, 0, w, h);
  const s = w / MW;
  for (let x = 0; x <= MW; x += 10) { g.strokeStyle = x % 50 ? C.thin : C.thick; g.lineWidth = x % 50 ? 1 : 2; g.beginPath(); g.moveTo(x * s, 0); g.lineTo(x * s, h); g.stroke(); }
  for (let y = 0; y <= MD; y += 10) { g.strokeStyle = y % 50 ? C.thin : C.thick; g.lineWidth = y % 50 ? 1 : 2; g.beginPath(); g.moveTo(0, y * s); g.lineTo(w, y * s); g.stroke(); }
  g.fillStyle = C.text; g.font = '600 22px system-ui, sans-serif';
  for (let x = 50; x < MW; x += 50) g.fillText(x + ' mm', x * s + 6, 26);
  g.fillText(DARK ? 'Anti-static work mat' : 'Heat-resistant silicone mat', 24, h - 24);
});
const matTop = new THREE.MeshStandardMaterial({ map: mat, roughness: DARK ? 0.9 : 0.85 });
const matSide = new THREE.MeshStandardMaterial({ color: DARK ? 0x0a0f13 : 0x24564f, roughness: 0.9 });
const MT = DARK ? 6 : 0.8;
const matMesh = new THREE.Mesh(new THREE.BoxGeometry(MW, MT, MD), [matSide, matSide, matTop, matSide, matSide, matSide]);
matMesh.position.set(0, -MT / 2, 0); matMesh.receiveShadow = true;
scene.add(matMesh);
const SURFACE = 0;               // mat top
const BOUND_X = TW / 2 - 3, BOUND_Z = TD / 2 - 3;

// ---------- Materials ----------
const M_ = (color, rough = 0.6, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const M = {
  pcb: M_(0x17202b, 0.55), module: M_(0x1d2b3d, 0.5), shield: M_(0xc9ccd1, 0.32, 1),
  gold: M_(0xd9a640, 0.3, 1), silver: M_(0xd6d8dc, 0.25, 1), black: M_(0x15161a, 0.45),
  plastic: M_(0x0e0f12, 0.7), dark: M_(0x050506, 0.9), cap: M_(0x2a2c31, 0.5), btn: M_(0x9ea3aa, 0.35, 1),
  tan: M_(0xb9915a, 0.6), brown: M_(0x5b4430, 0.6), copper: M_(0xb87333, 0.35, 1), ant: M_(0x24364d, 0.6),
  red: M_(0xff3030, 0.3, 0, { emissive: 0xff1010, emissiveIntensity: 3 }),
  die: M_(0x3d4a6b, 0.18, 0.6, { emissive: 0x101830 }), mould: M_(0x1b1c20, 0.6),
};

// ---------- Parts ----------
const world = new THREE.Group();
scene.add(world);
let items = [], byId = {}, pickables = [];

function item(id, parent, info, tools = [], needs = []) {
  const g = new THREE.Group();
  const it = { id, parent, info, tools, needs, g, state: parent ? 'attached' : 'loose', own: [], goalY: null };
  (parent ? byId[parent].g : world).add(g);
  items.push(it); byId[id] = it;
  return it;
}
function add(it, mesh, sub) {
  mesh.userData.item = it.id;
  if (sub) mesh.userData.sub = sub;
  mesh.castShadow = mesh.receiveShadow = true;
  it.g.add(mesh); it.own.push(mesh); pickables.push(mesh);
  return mesh;
}
function bx(it, w, h, d, m, x, y, z, sub) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  me.position.set(x, y + h / 2, z);
  return add(it, me, sub);
}
function inst(it, geo, m, pos, sub) {
  const im = new THREE.InstancedMesh(geo, m, pos.length), o = new THREE.Object3D();
  pos.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.computeBoundingBox(); im.computeBoundingSphere();
  return add(it, im, sub);
}
function label(it, text, w, h, x, y, z, opts = {}) {
  const k = 16;
  const tex = canvasTex(w * k, h * k, (g, cw, ch) => {
    g.fillStyle = opts.color || '#f2f2f2';
    g.font = `${opts.weight || 600} ${ch * 0.62}px system-ui, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, cw / 2, ch / 2);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: opts.opacity ?? 0.9, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  if (opts.rotZ) m.rotation.z = opts.rotZ;
  m.position.set(x, y, z);
  m.castShadow = false;
  it.g.add(m); it.own.push(m); m.userData.item = it.id;
  return m;
}
function mergeGeos(geos) {
  const pos = [], nor = [], idx = []; let base = 0;
  for (const g of geos) {
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); }
    for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + base);
    base += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}

function build() {
  // clear
  for (const it of items) it.g.removeFromParent();
  items = []; byId = {}; pickables = [];

  // Main board (55 x 28 mm)
  const B = item('board', null, 'board');
  bx(B, 55, 1.6, 28, M.pcb, 0, -1.6, 0);
  const padPos = [];
  for (let n = 0; n < 13; n++) { const x = 10.2 + n * 1.27; padPos.push([x, 0.02, -8.6], [x, 0.02, 8.6]); }
  for (let n = 0; n < 10; n++) padPos.push([9.4, 0.02, -5.7 + n * 1.27]);
  inst(B, new THREE.BoxGeometry(0.8, 0.04, 1.6), M.gold, padPos, 'pads');
  bx(B, 5, 0.04, 5, M.gold, 18.4, 0.0, 0, 'pads');
  const holes = [];
  const N = 19, P = 2.54, ROW = 12.7, x0 = -((N - 1) * P) / 2;
  for (const z of [-ROW, ROW]) for (let n = 0; n < N; n++) holes.push([x0 + n * P, 0.01, z]);
  inst(B, new THREE.CylinderGeometry(0.9, 0.9, 0.04, 16), M.gold, holes);
  label(B, 'EN', 4, 2, -16.8, 0.03, 9.5, { rotZ: Math.PI / 2 });
  label(B, 'BOOT', 6, 2, -16.8, 0.03, -9.5, { rotZ: Math.PI / 2 });
  label(B, 'ESP32 DEV BOARD', 16, 2.2, -1, 0.03, 2, { opacity: 0.8 });

  // Pin headers, each with its 19 solder joints
  for (const [id, z] of [['hdrA', -ROW], ['hdrB', ROW]]) {
    const H = item(id, 'board', id, ['iron']);
    bx(H, N * P, 2.5, P, M.plastic, 0, -4.1, z);
    const pins = [], sol = [];
    for (let n = 0; n < N; n++) { pins.push([x0 + n * P, 1 - 11.1 / 2, z]); sol.push([x0 + n * P, 0.35, z]); }
    inst(H, new THREE.BoxGeometry(0.64, 11.1, 0.64), M.gold, pins);
    inst(H, new THREE.CylinderGeometry(0.45, 0.85, 0.7, 16), M.silver, sol);
  }

  // Main-board parts
  const U = item('usb', 'board', 'usb', ['air']);
  bx(U, 5.6, 2.6, 7.6, M.silver, -25.7, 0, 0); bx(U, 0.3, 1.5, 6.2, M.dark, -28.55, 0.55, 0);
  const Q = item('uart', 'board', 'uart', ['air']); bx(Q, 5, 0.9, 5, M.black, -12, 0, 5);
  const R = item('reg', 'board', 'reg', ['iron', 'air']); bx(R, 6.5, 1.6, 3.5, M.black, -12, 0, -6); bx(R, 3.2, 0.2, 1.4, M.copper, -12, 0, -8.6);
  const L = item('led', 'board', 'led', ['iron', 'air']); bx(L, 1.6, 0.6, 0.8, M.red, -3, 0, -9);
  for (const [z, id] of [[9.5, 'en'], [-9.5, 'boot']]) {
    const K = item(id, 'board', id, ['iron']);
    bx(K, 3.6, 1.4, 6, M.btn, -20.5, 0, z);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.9, 32), M.cap);
    cap.position.set(-20.5, 1.85, z); add(K, cap);
  }
  [[-6, 3, M.tan, 0], [-6, 6, M.brown, 0], [-17, 4, M.tan, 1], [-8, -3, M.brown, 1], [-4, -6, M.tan, 0],
   [2, -6, M.brown, 0], [2, 6, M.tan, 1], [-15, -2, M.brown, 0], [5, 0, M.tan, 1]].forEach(([x, z, m, r], i) => {
    const S = item('p' + i, 'board', 'part', ['iron', 'air']);
    bx(S, r ? 0.6 : 1.2, 0.5, r ? 1.2 : 0.6, m, x, 0, z);
  });

  // ESP32 module
  const MO = item('module', 'board', 'module', ['air']);
  const Y = 0.8;
  bx(MO, 25.5, 0.8, 18, M.module, 21.75, 0, 0);
  const cast = [];
  for (let n = 0; n < 13; n++) { const x = 10.2 + n * 1.27; cast.push([x, 0.4, -9.0], [x, 0.4, 9.0]); }
  for (let n = 0; n < 10; n++) cast.push([9.0, 0.4, -5.7 + n * 1.27]);
  inst(MO, new THREE.BoxGeometry(0.55, 0.82, 0.55), M.gold, cast, 'castel');
  bx(MO, 7.0, 0.05, 18.2, M.ant, 30.75, 0.78, 0, 'antenna');
  for (let i = 0; i < 6; i++) {
    const z = -6.5 + i * 2.6;
    bx(MO, 5.4, 0.04, 0.5, M.gold, 30.9, Y + 0.01, z, 'antenna');
    if (i < 5) bx(MO, 0.5, 0.04, 2.6, M.gold, i % 2 ? 28.45 : 33.35, Y + 0.01, z + 1.3, 'antenna');
  }

  // ESP32 chip with die, bond wires and mould lid
  const CX = 17.5, CZ = 1.5;
  const C = item('chip', 'module', 'chip', ['air'], ['shield']);
  bx(C, 6, 0.2, 6, M.black, CX, Y, CZ);
  bx(C, 4.4, 0.06, 4.4, M.silver, CX, Y + 0.2, CZ, 'frame');
  const lead = [];
  for (let n = 0; n < 12; n++) {
    const t = -2.48 + n * 0.45;
    lead.push([CX + t, Y + 0.23, CZ - 2.75], [CX + t, Y + 0.23, CZ + 2.75], [CX - 2.75, Y + 0.23, CZ + t], [CX + 2.75, Y + 0.23, CZ + t]);
  }
  inst(C, new THREE.BoxGeometry(0.25, 0.06, 0.25), M.silver, lead, 'frame');
  bx(C, 3.6, 0.22, 3.6, M.die, CX, Y + 0.26, CZ, 'die');
  const wires = lead.map(([lx, ly, lz]) => {
    const dx = lx - CX, dz = lz - CZ, s = 1.6 / Math.max(Math.abs(dx), Math.abs(dz));
    const a = new THREE.Vector3(CX + dx * s, Y + 0.49, CZ + dz * s), b = new THREE.Vector3(lx, ly + 0.03, lz);
    const mid = a.clone().lerp(b, 0.35); mid.y += 0.45;
    return new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 8, 0.035, 4, false);
  });
  add(C, new THREE.Mesh(mergeGeos(wires), M.gold), 'wires');
  const LD = item('lid', 'chip', 'lid', ['acid'], ['shield']);
  bx(LD, 6, 0.7, 6, M.mould, CX, Y + 0.2, CZ);
  label(LD, 'ESP32', 4.6, 1.5, CX, Y + 0.91, CZ, { color: '#9da3ab', opacity: 0.85 });

  const F = item('flash', 'module', 'flash', ['iron', 'air'], ['shield']);
  bx(F, 4, 1.4, 4.9, M.black, 12.6, Y, -4.2);
  for (let n = 0; n < 4; n++) for (const s of [-1, 1]) bx(F, 1.2, 0.2, 0.4, M.silver, 12.6 + s * 2.4, Y, -6.1 + n * 1.27);
  label(F, 'FLASH', 3.2, 1, 12.6, Y + 1.42, -4.2, { color: '#8a9099', rotZ: Math.PI / 2 });
  const X = item('crystal', 'module', 'crystal', ['air'], ['shield']);
  bx(X, 3.2, 0.8, 2.5, M.silver, 23.6, Y, -5);
  [[24.8, 3.2, M.brown], [25.6, 4.6, M.tan], [24.4, 5.6, M.brown], [26.2, 2.4, M.tan]].forEach(([x, z, m], i) => {
    bx(item('rf' + i, 'module', 'rf', ['iron', 'air'], ['shield']), 0.6, 0.4, 1.0, m, x, Y, z);
  });
  [[11.5, 2], [11.5, 4.5], [14, 6.5], [21.5, 6.5], [21.8, -1.5], [16, -4.5], [19.5, -5.5], [11.2, 7]].forEach(([x, z], i) => {
    bx(item('mc' + i, 'module', 'part', ['iron', 'air'], ['shield']), 1.0, 0.5, 0.5, M.tan, x, Y, z);
  });

  // Shield
  const SHd = item('shield', 'module', 'shield', ['air']);
  const SH = 2.4, sx = 18.4, sw = 17.6, sd = 16;
  bx(SHd, sw, 0.15, sd, M.shield, sx, Y + SH - 0.15, 0);
  bx(SHd, sw, SH - 0.15, 0.15, M.shield, sx, Y, -sd / 2 + 0.075, 0);
  bx(SHd, sw, SH - 0.15, 0.15, M.shield, sx, Y, sd / 2 - 0.075);
  bx(SHd, 0.15, SH - 0.15, sd, M.shield, sx - sw / 2 + 0.075, Y, 0);
  bx(SHd, 0.15, SH - 0.15, sd, M.shield, sx + sw / 2 - 0.075, Y, 0);
  label(SHd, 'ESP32', 12, 4, sx, Y + SH + 0.03, 0, { color: '#3a3d42', weight: 700, opacity: 0.75, rotZ: Math.PI / 2 });

  // Give every part a pivot at its own centre (so it turns and flips about itself)
  const centres = {};
  world.updateMatrixWorld(true);
  for (const it of items) {
    const b = new THREE.Box3();
    for (const m of it.own) b.expandByObject(m);
    centres[it.id] = b.getCenter(new THREE.Vector3());
  }
  for (const it of items) {
    const c = centres[it.id];
    for (const m of it.own) m.position.sub(c);
    it.g.position.copy(c).sub(it.parent ? centres[it.parent] : new THREE.Vector3());
  }
  world.updateMatrixWorld(true);
  for (const it of items) {
    it.home = { pos: it.g.position.clone(), quat: it.g.quaternion.clone() };
    it.size = new THREE.Box3().setFromObject(it.g).getSize(new THREE.Vector3());
  }
  settleAll(true);
  updateCount();
  need();
}

// ---------- Physics-lite: let loose parts rest on the mat or on each other ----------
const down = new THREE.Vector3(0, -1, 0), rc = new THREE.Raycaster();
function settleAll(instant) {
  const loose = items.filter(i => i.state === 'loose');
  world.updateMatrixWorld(true);
  const boxes = new Map(loose.map(i => [i, new THREE.Box3().setFromObject(i.g)]));
  loose.sort((a, b) => boxes.get(a).min.y - boxes.get(b).min.y);
  const placed = [];
  for (const it of loose) {
    const b = boxes.get(it);
    let s = SURFACE;
    if (placed.length) {
      const targets = placed.map(p => p.g);
      for (const fx of [0.1, 0.5, 0.9]) for (const fz of [0.1, 0.5, 0.9]) {
        const o = new THREE.Vector3(b.min.x + (b.max.x - b.min.x) * fx, b.min.y + 0.02, b.min.z + (b.max.z - b.min.z) * fz);
        rc.set(o, down); rc.far = 400;
        const h = rc.intersectObjects(targets, true)[0];
        if (h) s = Math.max(s, h.point.y);
      }
    }
    const dy = s - b.min.y;
    it.g.position.y += dy; b.min.y += dy; b.max.y += dy;
    it.goalY = it.g.position.y;
    it.g.updateMatrixWorld(true);
    placed.push(it);
  }
  if (instant) for (const it of loose) it.g.position.y = it.goalY;
}
function clampInside(it) {
  it.g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(it.g);
  let dx = 0, dz = 0;
  if (b.min.x < -BOUND_X) dx = -BOUND_X - b.min.x; else if (b.max.x > BOUND_X) dx = BOUND_X - b.max.x;
  if (b.min.z < -BOUND_Z) dz = -BOUND_Z - b.min.z; else if (b.max.z > BOUND_Z) dz = BOUND_Z - b.max.z;
  it.g.position.x += dx; it.g.position.z += dz;
}

// ---------- Tools that follow the pointer ----------
function toolMesh(parts) {
  const g = new THREE.Group(), inner = new THREE.Group();
  for (const [geo, m, y] of parts) { const me = new THREE.Mesh(geo, m); me.position.y = y; me.castShadow = true; inner.add(me); }
  inner.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.5, 0.78, 0.38).normalize());
  g.add(inner); g.visible = false; scene.add(g);
  return g;
}
const tipMat = M_(0x9a9da3, 0.3, 1, { emissive: 0xff5a10, emissiveIntensity: 0 });
const toolGfx = {
  iron: toolMesh([[new THREE.CylinderGeometry(0.9, 0.12, 7, 16), tipMat, 3.5], [new THREE.CylinderGeometry(1.4, 0.9, 28, 16), M_(0xbfc3c8, 0.3, 1), 21],
    [new THREE.CylinderGeometry(4.2, 3.2, 62, 24), M_(0x2a5c8f, 0.5), 66], [new THREE.CylinderGeometry(4.6, 4.6, 10, 24), M_(0x111111, 0.8), 40]]),
  air: toolMesh([[new THREE.CylinderGeometry(3, 2.4, 26, 24), M_(0xc0c3c7, 0.35, 1), 16], [new THREE.CylinderGeometry(7, 5, 70, 24), M_(0xe7e2d8, 0.55), 64]]),
  acid: toolMesh([[new THREE.CylinderGeometry(1.3, 0.35, 18, 16), new THREE.MeshPhysicalMaterial({ color: 0xffe9a8, transmission: 0.6, roughness: 0.1, transparent: true, opacity: 0.7 }), 12],
    [new THREE.SphereGeometry(4.2, 20, 14), M_(0xb3261e, 0.5), 25]]),
};
const glow = new THREE.PointLight(0xff7a2a, 0, 40, 1.6);
scene.add(glow);

// Smoke puffs while heating
const puffTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const puffs = Array.from({ length: 26 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); return { s, life: 0 }; });
let puffClock = 0;
function emitPuff(p) {
  const f = puffs.find(q => q.life <= 0); if (!f) return;
  f.life = 1; f.s.position.copy(p).add(new THREE.Vector3((Math.random() - 0.5) * 2, 0.5, (Math.random() - 0.5) * 2)); f.s.visible = true;
}

// ---------- UI ----------
const $ = id => document.getElementById(id);
const statusEl = $('status'), tipEl = $('tip'), ring = $('ring'), ringArc = $('arc'), msgEl = $('msg'), card = $('card');
let tool = 'hand';
function setTool(t) {
  tool = t;
  document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === t));
  statusEl.textContent = TOOLS[t].status;
  for (const k in toolGfx) toolGfx[k].visible = false;
  canvas.style.cursor = t === 'hand' ? 'grab' : 'crosshair';
  need();
}
document.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => { unlock(); setTool(b.dataset.tool); sfx.select(); }));
const soundBtn = $('sound');
function syncSound() {
  soundBtn.setAttribute('aria-pressed', isOn());
  soundBtn.querySelector('use').setAttribute('href', isOn() ? '#i-sound' : '#i-mute');
  soundBtn.querySelector('span').textContent = isOn() ? 'Sound' : 'Muted';
}
function toggleSound() { unlock(); setOn(!isOn()); syncSound(); if (isOn()) sfx.select(); }
soundBtn.onclick = toggleSound;
syncSound();
let msgTimer;
function say(text) { msgEl.textContent = text; msgEl.hidden = false; clearTimeout(msgTimer); msgTimer = setTimeout(() => { msgEl.hidden = true; }, 3800); }
function nameOf(it) { return INFO[it.info][0]; }
function updateCount() {
  const rem = items.filter(i => i.tools.length);
  const off = rem.filter(i => i.state === 'loose' || i.state === 'gone').length, seated = rem.filter(i => i.state === 'seated').length;
  $('count').textContent = `${off} of ${rem.length} parts off the board` + (seated ? ` · ${seated} seated, not soldered` : '');
}
function showCard(it, sub) {
  const inf = INFO[it.info];
  card.querySelector('h2').textContent = sub ? SUB[sub][0] : inf[0];
  card.querySelector('.what').textContent = sub ? SUB[sub][1] : inf[1];
  card.querySelector('.how').textContent = sub ? '' : (it.tools.length ? 'Real life: ' + inf[2] : inf[2]);
  card.querySelector('.state').textContent = stateText(it);
  card.hidden = false;
}
function stateText(it) {
  if (it.state === 'loose') return it.id === 'board' ? 'On the bench' : 'Loose: pick it up with the Hand';
  if (it.state === 'seated') return 'Seated, not soldered: heat it with the ' + it.tools.map(t => TOOLS[t].name.toLowerCase()).join(' or ');
  if (it.state === 'gone') return 'Dissolved. Acid cannot be undone, in real life too';
  return 'Soldered: needs ' + it.tools.map(t => TOOLS[t].name.toLowerCase()).join(' or ');
}

// ---------- Camera ----------
let controls;   // created after our own pointer handlers, so they run first
const HOME = new THREE.Vector3(70, 95, 125), TARGET = new THREE.Vector3(0, 2, 0);
camera.position.copy(HOME);
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  if (camera.aspect < 0.8) camera.setViewOffset(w, h, 0, h * 0.1, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  need();
}
new ResizeObserver(resize).observe(canvas);
resize();
$('home').onclick = () => {
  const k = Math.max(1, 1.2 / camera.aspect);
  camera.position.copy(HOME).sub(TARGET).multiplyScalar(k).add(TARGET); controls.target.copy(TARGET);
};
$('overview').onclick = () => { camera.position.set(0.01, 430 * Math.max(1, 1.3 / camera.aspect), 140); controls.target.set(0, 0, 0); };

// ---------- Pointer interaction ----------
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
let heatSound = null;
let drag = null, heat = null, pressInfo = null, selected = null, lastHover = null;
const surfaces = DARK ? [matMesh] : [matMesh, table];

function cast(e) {
  const r = canvas.getBoundingClientRect();
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hits = ray.intersectObjects([...pickables, ...surfaces], false);
  return hits[0] || null;
}
const itemOf = h => h && h.object.userData.item ? byId[h.object.userData.item] : null;
const rootOf = it => { while (it.state === 'attached') it = byId[it.parent]; return it; };
const isWithin = (a, b) => { while (a) { if (a === b) return true; a = a.parent ? byId[a.parent] : null; } return false; };

function placeTool(h) {
  need();
  for (const k in toolGfx) toolGfx[k].visible = false;
  if (tool === 'hand' || !h) { glow.intensity = 0; return; }
  const g = toolGfx[tool];
  g.visible = true;
  g.position.copy(h.point);
  g.position.y += tool === 'iron' ? 0.1 : tool === 'air' ? 3 : 2;
}
function moveTip(e, text) {
  if (!text) { tipEl.hidden = true; return; }
  tipEl.textContent = text; tipEl.hidden = false;
  tipEl.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 14}px)`;
}

// ---------- Tool menu: right-click, or long-press on touch screens ----------
const menu = $('menu');
let rclick = null, lpress = null, menuTarget = null;
const touches = new Set();
function cancelLongPress() { if (lpress) { clearTimeout(lpress.timer); lpress = null; } }
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  touches.add(e.pointerId);
  if (touches.size > 1) cancelLongPress();
  if (e.button === 2) { rclick = { x: e.clientX, y: e.clientY, it: itemOf(cast(e)) }; }
});
canvas.addEventListener('pointerup', e => {
  touches.delete(e.pointerId);
  cancelLongPress();
  if (e.button === 2 && rclick && Math.hypot(e.clientX - rclick.x, e.clientY - rclick.y) < 6) openMenu(rclick.x, rclick.y, rclick.it);
  if (e.button === 2) rclick = null;
});
canvas.addEventListener('pointercancel', e => { touches.delete(e.pointerId); cancelLongPress(); });
canvas.addEventListener('pointermove', e => {
  if (lpress && Math.hypot(e.clientX - lpress.x, e.clientY - lpress.y) > 9) cancelLongPress();
});

const MENU = [
  ['tools', [['hand', 'Hand'], ['iron', 'Iron'], ['air', 'Hot air'], ['acid', 'Acid']]],
  ['part', [['turn', 'Turn', 'turn'], ['flip', 'Flip over', 'flip']]],
  ['view', [['home', 'My view', 'eye'], ['overview', 'Whole table', 'table']]],
  ['other', [['reset', 'Start over', 'reset'], ['sound', 'Sound', 'sound']]],
];
function openMenu(x, y, it) {
  cancelLongPress();
  menuTarget = null;
  if (it) { const r = rootOf(it); if (r.state === 'loose') { selected = r; menuTarget = r; } else menuTarget = it; }
  const canTurn = selected && selected.state === 'loose';
  const head = it ? `${nameOf(it)} · ${stateText(it)}` : 'Workbench';
  const icon = id => `<svg class="i" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  let html = `<p class="mhead"></p>`;
  for (const [group, entries] of MENU) {
    html += `<div class="mgroup ${group}">`;
    for (const [id, label, ic] of entries) {
      if (group === 'tools') html += `<button type="button" role="menuitemradio" aria-checked="${tool === id}" data-mtool="${id}">${icon(id)}<span>${label}</span></button>`;
      else {
        const lab = id === 'sound' ? (isOn() ? 'Sound on' : 'Muted') : label;
        const ico = id === 'sound' ? (isOn() ? 'sound' : 'mute') : ic;
        const dis = group === 'part' && !canTurn ? ' disabled' : '';
        html += `<button type="button" role="menuitem" data-mact="${id}"${dis}>${icon(ico)}<span>${lab}</span></button>`;
      }
    }
    html += '</div>';
  }
  menu.innerHTML = html;
  menu.querySelector('.mhead').textContent = canTurn && !it ? `Workbench · selected: ${nameOf(selected)}` : head;
  menu.hidden = false;
  const w = menu.offsetWidth, h = menu.offsetHeight;
  menu.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + 'px';
  menu.style.top = Math.max(8, Math.min(y, innerHeight - h - 8)) + 'px';
  tipEl.hidden = true;
  sfx.select();
  const first = menu.querySelector('button:not([disabled])'); if (first) first.focus({ preventScroll: true });
}
function closeMenu() { if (!menu.hidden) { menu.hidden = true; canvas.focus && canvas.focus(); } }
menu.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.mtool) { setTool(b.dataset.mtool); sfx.select(); }
  else if (b.dataset.mact === 'turn') turn('y');
  else if (b.dataset.mact === 'flip') turn('x');
  else $(b.dataset.mact).click();
  closeMenu();
});
document.addEventListener('pointerdown', e => {
  if (menu.hidden || menu.contains(e.target)) return;
  closeMenu();
  e.stopPropagation(); e.preventDefault();          // the tap that closes the menu does nothing else
}, true);
addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
addEventListener('resize', closeMenu);
menu.addEventListener('keydown', e => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const bs = [...menu.querySelectorAll('button:not([disabled])')], i = bs.indexOf(document.activeElement);
  bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus(); e.preventDefault();
});

canvas.addEventListener('pointerdown', e => {
  unlock();
  if (e.button !== 0 || drag || heat) return;
  const h = cast(e); let it = itemOf(h);
  pressInfo = { x: e.clientX, y: e.clientY, it, sub: h && h.object.userData.sub, moved: false };
  // Long-press opens the menu, except while holding a heating tool on a part (that is how parts are heated)
  if (e.pointerType !== 'mouse' && touches.size === 1 && (!it || tool === 'hand')) {
    const x = e.clientX, y = e.clientY;
    lpress = { x, y, timer: setTimeout(() => {
      lpress = null;
      if (drag) { drag.root.g.position.copy(drag.pos0); hideGhost(); drag = null; need(); }
      if (pressInfo) pressInfo.moved = true;      // no info card for this press
      if (navigator.vibrate) try { navigator.vibrate(12); } catch (err) { /* not allowed */ }
      openMenu(x, y, it);
    }, 480) };
  }
  if (!it) return;                          // empty bench: the camera handles it
  controls.enabled = false;
  canvas.setPointerCapture(e.pointerId);
  if (tool === 'hand') {
    const root = rootOf(it);
    root.g.updateMatrixWorld(true);
    drag = { root, plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -h.point.y), start: h.point.clone(), pos0: root.g.position.clone(), unseat: root.state === 'seated' };
    selected = root;
    canvas.style.cursor = 'grabbing';
    sfx.pick();
    return;
  }
  // a heating tool: if this part does not take this tool, the heat reaches the part it sits on
  let target = it;
  while (target && target.state === 'attached' && !target.tools.includes(tool)) target = target.parent ? byId[target.parent] : null;
  if (target && target.state === 'attached') it = target;
  if (it.state === 'seated') {
    if (!it.tools.includes(tool)) { sfx.nope(); say(`${TOOLS[tool].name} will not solder this. ${INFO[it.info][3]}`); return; }
    const block = it.needs.map(n => byId[n]).find(n => n.state === 'attached' || n.state === 'seated');
    if (block) { sfx.nope(); say(`The ${nameOf(block).toLowerCase()} is in the way. Take it off first.`); return; }
    heat = { it, t: 0, need: TOOLS[tool].time, over: true, point: h.point.clone(), solder: true };
    heatSound = toolLoop(tool);
    ring.style.transform = `translate(${e.clientX - 22}px, ${e.clientY - 22}px)`;
    return;
  }
  if (it.state !== 'attached') { say(`${nameOf(it)} is already loose. Use the Hand to move it.`); return; }
  if (!it.tools.length) { sfx.nope(); say(INFO[it.info][3]); return; }
  if (!it.tools.includes(tool)) { sfx.nope(); say(`${TOOLS[tool].name} will not work here. ${INFO[it.info][3]}`); return; }
  const missing = it.needs.map(n => byId[n]).find(n => n.state === 'attached' || n.state === 'seated');
  if (missing) { sfx.nope(); say(`The ${nameOf(missing).toLowerCase()} is in the way. Remove it first.`); return; }
  heat = { it, t: 0, need: TOOLS[tool].time, over: true, point: h.point.clone() };
  heatSound = toolLoop(tool);
  ring.style.transform = `translate(${e.clientX - 22}px, ${e.clientY - 22}px)`;
});

canvas.addEventListener('pointermove', e => {
  if (pressInfo && Math.hypot(e.clientX - pressInfo.x, e.clientY - pressInfo.y) > 5) pressInfo.moved = true;
  if (drag) {
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const p = new THREE.Vector3();
    if (drag.unseat) {
      drag.unseat = false;
      world.attach(drag.root.g);
      drag.root.state = 'loose';
      drag.pos0 = drag.root.g.position.clone();
      updateCount();
    }
    if (ray.ray.intersectPlane(drag.plane, p)) {
      showGhost(drag.root);
      drag.root.g.position.set(drag.pos0.x + p.x - drag.start.x, drag.pos0.y + LIFT, drag.pos0.z + p.z - drag.start.z);
      clampInside(drag.root);
      need();
    }
    moveTip(e, null);
    return;
  }
  const h = cast(e), it = itemOf(h);
  placeTool(h);
  if (heat) {
    heat.over = !!it && isWithin(it, heat.it);
    if (h) heat.point.copy(h.point);
    ring.style.transform = `translate(${e.clientX - 22}px, ${e.clientY - 22}px)`;
    moveTip(e, null);
    return;
  }
  lastHover = it;
  if (e.pointerType === 'mouse') moveTip(e, it ? `${nameOf(it)} · ${stateText(it)}` : null);
});

function endPress(e) {
  if (drag) {
    hideGhost();
    if (drag.root.state === 'loose' && pressInfo && pressInfo.moved && trySeat(drag.root)) { /* seated in its slot */ }
    else if (drag.root.state === 'loose') { drag.root.g.position.y = drag.pos0.y + LIFT; sfx.drop(); }
    settleAll(false);
    drag = null;
    canvas.style.cursor = tool === 'hand' ? 'grab' : 'crosshair';
  }
  if (heat) {
    if (heat.t < heat.need) say(heat.t < 0.15 ? `Press and hold: the solder needs a moment to melt.` : 'Released too soon: the solder set again.');
    heat = null; ring.hidden = true; glow.intensity = 0; tipMat.emissiveIntensity = 0;
    if (heatSound) { heatSound.stop(); heatSound = null; }
  }
  if (pressInfo && !pressInfo.moved && pressInfo.it && tool === 'hand') showCard(pressInfo.it, pressInfo.sub);
  if (pressInfo && !pressInfo.moved && !pressInfo.it) card.hidden = true;
  pressInfo = null;
  controls.enabled = true;
}
canvas.addEventListener('pointerup', endPress);
canvas.addEventListener('pointercancel', endPress);
canvas.addEventListener('pointerleave', () => { tipEl.hidden = true; if (!heat) for (const k in toolGfx) toolGfx[k].visible = false; need(); });

function detach(it) {
  need();
  if (it.info === 'lid') {
    it.state = 'gone';
    it.g.removeFromParent();
    pickables = pickables.filter(m => !it.own.includes(m));
    sfx.dissolve();
    say('Mould dissolved. The silicon die and its bond wires are exposed. Zoom in to look.');
  } else {
    it.state = 'loose';
    world.attach(it.g);
    settleAll(true);
    it.g.position.y += 2.5;          // a little hop, then it settles
    sfx.melt();
    say(`${nameOf(it)} is loose. Switch to the Hand to pick it up.`);
  }
  selected = it.state === 'loose' ? it : selected;
  updateCount();
}

controls = new OrbitControls(camera, canvas);
controls.target.copy(TARGET);
controls.enableDamping = true;
controls.minDistance = 12; controls.maxDistance = 520;
controls.maxPolarAngle = 1.42;
controls.zoomToCursor = true;
controls.addEventListener('change', need);

// ---------- Putting parts back ----------
const ghostMat = new THREE.MeshBasicMaterial({ color: 0x4fc3c9, transparent: true, opacity: 0.25, depthWrite: false });
const ghostEdge = new THREE.LineBasicMaterial({ color: 0x7fe3e8, transparent: true, opacity: 0.9 });
const ghost = new THREE.Group();
ghost.visible = false; scene.add(ghost);
function homeWorld(it) {
  const parent = byId[it.parent];
  parent.g.updateMatrixWorld(true);
  const pos = parent.g.localToWorld(it.home.pos.clone());
  const quat = parent.g.getWorldQuaternion(new THREE.Quaternion()).multiply(it.home.quat);
  return { pos, quat, parent };
}
function canSeat(it) {
  if (!it.parent) return null;
  const parent = byId[it.parent];
  if (!parent || parent.state === 'gone' || isWithin(parent, it)) return null;
  return parent;
}
function showGhost(it) {
  if (!canSeat(it)) { hideGhost(); return; }
  const { pos, quat } = homeWorld(it);
  it.g.updateMatrixWorld(true);
  const here = new THREE.Box3().setFromObject(it.g).getCenter(new THREE.Vector3());
  const d = Math.hypot(here.x - pos.x, here.z - pos.z);
  if (d > SNAP_SHOW) { hideGhost(); return; }
  if (ghost.userData.id !== it.id) {
    ghost.clear();
    const geo = new THREE.BoxGeometry(it.size.x + 0.4, it.size.y + 0.4, it.size.z + 0.4);
    ghost.add(new THREE.Mesh(geo, ghostMat), new THREE.LineSegments(new THREE.EdgesGeometry(geo), ghostEdge));
    ghost.userData.id = it.id;
  }
  ghost.position.copy(pos); ghost.quaternion.copy(quat);
  ghostMat.opacity = d < SNAP ? 0.45 : 0.18;
  ghost.visible = true;
}
function hideGhost() { if (ghost.visible) { ghost.visible = false; need(); } }
function trySeat(it) {
  const parent = canSeat(it);
  if (!parent) return false;
  const { pos } = homeWorld(it);
  it.g.updateMatrixWorld(true);
  const here = new THREE.Box3().setFromObject(it.g).getCenter(new THREE.Vector3());
  if (Math.hypot(here.x - pos.x, here.z - pos.z) > SNAP) return false;
  const block = it.needs.map(n => byId[n]).find(n => n.state === 'attached' || n.state === 'seated');
  if (block) { sfx.nope(); say(`The ${nameOf(block).toLowerCase()} is in the way. Take it off before seating the ${nameOf(it).toLowerCase()}.`); return false; }
  parent.g.add(it.g);
  it.g.position.copy(it.home.pos);
  it.g.quaternion.copy(it.home.quat);
  it.state = 'seated';
  selected = it;
  sfx.seat();
  say(`${nameOf(it)} is seated. Now solder it: ${it.tools.map(t => TOOLS[t].name.toLowerCase()).join(' or ')}.`);
  updateCount(); need();
  return true;
}
function resolder(it) {
  it.state = 'attached';
  sfx.melt();
  const left = items.filter(i => i.tools.length && i.state !== 'attached' && i.state !== 'gone').length;
  say(left ? `${nameOf(it)} is soldered back in place.` : `${nameOf(it)} is soldered. The board is whole again.`);
  updateCount(); need();
}

// Turn, flip, start over
function turn(axis) {
  const it = selected && selected.state === 'loose' ? selected : null;
  if (!it) { say('Pick up a loose part (or the board) with the Hand first, then turn or flip it.'); return; }
  sfx.swish();
  if (axis === 'y') it.g.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  else { it.g.rotateOnWorldAxis(new THREE.Vector3(1, 0, 0), Math.PI); }
  clampInside(it);
  settleAll(true);
  it.g.position.y += axis === 'y' ? 2 : 14;
  need();
}
$('turn').onclick = () => turn('y');
$('flip').onclick = () => turn('x');
$('reset').onclick = () => { hideGhost(); ghost.userData.id = null; build(); selected = null; card.hidden = true; say('Fresh board on the bench.'); };
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,textarea')) return;
  unlock();
  const k = e.key.toLowerCase();
  if (k === 'm') { toggleSound(); return; }
  const tk = { 1: 'hand', 2: 'iron', 3: 'air', 4: 'acid' }[k];
  if (tk) { setTool(tk); sfx.select(); }
  else if (k === 'r') turn('y'); else if (k === 'f') turn('x');
});

// ---------- Adaptive quality ----------
const perf = { last: 0, prev: false, sum: 0, n: 0, lowShadow: COARSE };
function degrade() {
  if (pixelRatio > 1) pixelRatio = Math.max(1, pixelRatio - 0.25);
  else if (!perf.lowShadow) {
    perf.lowShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  } else if (pixelRatio > 0.8) pixelRatio = 0.8;
  else return;
  renderer.setPixelRatio(pixelRatio);
  resize();
}

// ---------- Loop ----------
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const real = Math.min(clock.getDelta(), 1), dt = Math.min(real, 0.05);
  if (heat) {
    if (heat.over) heat.t += real;
    const k = Math.min(1, heat.t / heat.need);
    ring.hidden = false;
    ringArc.style.strokeDashoffset = String(125.6 * (1 - k));
    glow.position.copy(heat.point).add(new THREE.Vector3(0, 2, 0));
    glow.intensity = heat.over ? 30 + 80 * k : 10;
    if (tool === 'iron') tipMat.emissiveIntensity = 0.6 + 1.6 * k;
    puffClock += dt;
    if (heat.over && tool !== 'acid' && puffClock > 0.07) { puffClock = 0; emitPuff(heat.point); }
    if (heat.over && tool === 'acid' && puffClock > 0.12) { puffClock = 0; emitPuff(heat.point); }
    if (heatSound) heatSound.tick(real, heat.over);
    if (heat.t >= heat.need) { if (heatSound) { heatSound.stop(); heatSound = null; } const it = heat.it, solder = heat.solder; heat = null; ring.hidden = true; glow.intensity = 0; tipMat.emissiveIntensity = 0; solder ? resolder(it) : detach(it); }
  }
  for (const p of puffs) if (p.life > 0) {
    p.life -= dt * 0.8;
    p.s.position.y += dt * 9; p.s.position.x += dt * 1.5;
    const sc = 2 + (1 - p.life) * 7; p.s.scale.set(sc, sc, 1);
    p.s.material.opacity = Math.max(0, p.life) * 0.5;
    if (p.life <= 0) p.s.visible = false;
  }
  let busy = !!heat || !!drag || puffs.some(p => p.life > 0);
  for (const it of items) if (it.state === 'loose' && it.goalY !== null && (!drag || drag.root !== it)) {
    const d = it.goalY - it.g.position.y;
    if (Math.abs(d) > 0.005) { it.g.position.y += d * Math.min(1, dt * 14); busy = true; }
    else it.g.position.y = it.goalY;
  }
  controls.target.x = THREE.MathUtils.clamp(controls.target.x, -TW / 2, TW / 2);
  controls.target.z = THREE.MathUtils.clamp(controls.target.z, -TD / 2, TD / 2);
  controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0, 40);
  if (controls.update()) busy = true;
  if (busy || dirty) {
    const now = performance.now();
    if (perf.prev && now - perf.last < 250) { perf.sum += now - perf.last; perf.n++; }
    perf.last = now; perf.prev = true;
    renderer.render(scene, camera); dirty = false;
    if (perf.n >= 45) { const avg = perf.sum / perf.n; perf.sum = perf.n = 0; if (avg > 24) degrade(); }
  } else perf.prev = false;
});

build();
setTool('hand');
$('home').onclick();
window.__bench = { quality: () => ({ pixelRatio, lowShadow: perf.lowShadow }), openMenu, renderer, byId: () => byId, detach: id => detach(byId[id]), turn, setTool, settleAll, camera, controls };
