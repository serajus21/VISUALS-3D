import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Units: 1 = 1 mm. Y is up. The board's top copper surface sits at y = 0.
const PARTS = {
  board:   ['Circuit board (PCB)', 'Fibreglass sheet with copper tracks inside and on top. The tracks carry power and signals between every part.'],
  module:  ['ESP32 module board', 'A small four-layer PCB of its own. It carries the chip, flash, crystal and radio parts, and is soldered onto the main board as one part.'],
  shield:  ['Metal shield (RF can)', 'A thin stamped metal cover. It keeps the radio noise from the chip in, and outside noise out. The "ESP32" marking is printed on it.'],
  antenna: ['PCB antenna', 'A zig-zag copper trace tuned for 2.4 GHz Wi-Fi and Bluetooth. It overhangs the board so no copper or metal sits beneath it.'],
  chip:    ['ESP32 chip (QFN package)', 'The processor itself: two 32-bit cores, RAM, the Wi-Fi and Bluetooth radio and all the peripherals, in a 6 × 6 mm package with pads underneath and on the edges.'],
  lid:     ['Mould compound', 'Black epoxy poured over the die and wires to protect them. Cutting it away (decapping) is how engineers photograph real dies.'],
  die:     ['Silicon die', 'The actual integrated circuit: millions of transistors etched into a sliver of silicon a few millimetres across.'],
  wires:   ['Bond wires', 'Gold or copper wires, thinner than a hair, that join pads on the die to the package pads. This is where the chip meets the outside world.'],
  frame:   ['Lead frame', 'The metal base of the package: a centre paddle the die sits on (it also carries heat away) and the ring of pads around it.'],
  flash:   ['SPI flash memory', 'Stores your program and files. The ESP32 has no built-in flash; it reads code from this chip over a 4-wire SPI bus.'],
  crystal: ['40 MHz crystal', 'A quartz slice that vibrates at exactly 40 million times per second. Every clock in the chip, including the radio, is derived from it.'],
  rf:      ['RF matching network', 'Tiny inductors and capacitors that match the chip radio output to the antenna, so the signal is sent out rather than reflected back.'],
  pads:    ['Module footprint', 'Copper pads on the main board where the module castellations are soldered. Note the copper-free area under the antenna.'],
  castel:  ['Castellated edges', 'Half-holes plated with copper along the module edge. Solder flows into them, joining the module to the main board.'],
  usb:     ['Micro-USB port', 'Brings in 5 V power and carries the serial link to your computer, used to upload code and read Serial output.'],
  uart:    ['USB-to-serial chip', 'Converts USB from your laptop into the plain UART signals (TX and RX) that the ESP32 understands.'],
  reg:     ['Voltage regulator', 'Turns the 5 V from USB into the steady 3.3 V the ESP32 runs on.'],
  en:      ['EN button', 'Pulls the chip enable pin low. Releasing it restarts the ESP32, like a reset button.'],
  boot:    ['BOOT button', 'Holds GPIO0 low while the chip restarts, so it enters download mode and waits for new firmware.'],
  led:     ['Power LED', 'Lights whenever 3.3 V is present on the board.'],
  pins:    ['Pin headers', 'Two rows of 19 pins, 2.54 mm (0.1 inch) apart, so the board plugs straight into a breadboard.'],
  small:   ['Resistors and capacitors', 'Tiny surface-mount parts that limit currents and smooth the power supply.'],
};
const STAGES = ['Assembled', 'Shield removed', 'Module lifted off the board', 'Chip opened: die and bond wires'];

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 2000);
const HOME = new THREE.Vector3(66, 64, 84), TARGET = new THREE.Vector3(4, 2, 0);
camera.position.copy(HOME);

scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 0.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(40, 110, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 300 });
scene.add(sun);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.22 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -10.2; ground.receiveShadow = true;
scene.add(ground);

const mat = (color, rough = 0.6, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const M = {
  pcb: mat(0x17202b, 0.55), module: mat(0x1d2b3d, 0.5), shield: mat(0xc9ccd1, 0.32, 1),
  gold: mat(0xd9a640, 0.3, 1), silver: mat(0xd6d8dc, 0.25, 1), black: mat(0x15161a, 0.45),
  plastic: mat(0x0e0f12, 0.7), dark: mat(0x050506, 0.9), cap: mat(0x2a2c31, 0.5),
  tan: mat(0xb9915a, 0.6), brown: mat(0x5b4430, 0.6), copper: mat(0xb87333, 0.35, 1),
  red: mat(0xff3030, 0.3, 0, { emissive: 0xff1010, emissiveIntensity: 3 }),
  die: mat(0x3d4a6b, 0.18, 0.6, { emissive: 0x101830 }), mould: mat(0x1b1c20, 0.6),
};

const root = new THREE.Group();
scene.add(root);
const pickable = [];

function box(parent, w, h, d, m, x, y, z, part) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = mesh.receiveShadow = true;
  if (part) { mesh.userData.part = part; pickable.push(mesh); }
  parent.add(mesh);
  return mesh;
}

function label(parent, text, w, h, x, y, z, opts = {}) {
  const k = 16, c = document.createElement('canvas');
  c.width = w * k; c.height = h * k;
  const g = c.getContext('2d');
  g.fillStyle = opts.color || '#f2f2f2';
  g.font = `${opts.weight || 600} ${h * k * 0.62}px system-ui, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: opts.opacity ?? 0.9 }));
  m.rotation.x = -Math.PI / 2;
  if (opts.rotZ) m.rotation.z = opts.rotZ;
  m.position.set(x, y, z);
  parent.add(m);
}

function instanced(parent, geo, m, positions, part) {
  const im = new THREE.InstancedMesh(geo, m, positions.length), o = new THREE.Object3D();
  positions.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.castShadow = true; im.receiveShadow = true;
  if (part) { im.userData.part = part; pickable.push(im); }
  parent.add(im);
  return im;
}

// Exploding groups: each moves by `offset` while the slider passes through its [from, to] range.
const movers = [];
function mover(parent, offset, from, to) {
  const g = new THREE.Group();
  parent.add(g);
  movers.push({ g, offset: new THREE.Vector3(...offset), from, to });
  return g;
}

// ---------- Main board ----------
box(root, 55, 1.6, 28, M.pcb, 0, -1.6, 0, 'board');

// Footprint under the module: castellation pads on three sides (none under the antenna)
const padPos = [];
for (let n = 0; n < 13; n++) { const x = 10.2 + n * 1.27; padPos.push([x, 0.02, -8.6], [x, 0.02, 8.6]); }
for (let n = 0; n < 10; n++) padPos.push([9.4, 0.02, -5.7 + n * 1.27]);
instanced(root, new THREE.BoxGeometry(0.8, 0.04, 1.6), M.gold, padPos, 'pads');
instanced(root, new THREE.BoxGeometry(5, 0.04, 5), M.gold, [[18.4, 0.02, 0]], 'pads');

// ---------- ESP32 module (lifts in stage 2) ----------
const moduleG = mover(root, [0, 12, 0], 1 / 3, 2 / 3);
box(moduleG, 25.5, 0.8, 18, M.module, 21.75, 0, 0, 'module');
// Castellated edges
const cast = [];
for (let n = 0; n < 13; n++) { const x = 10.2 + n * 1.27; cast.push([x, 0.4, -9.0], [x, 0.4, 9.0]); }
for (let n = 0; n < 10; n++) cast.push([9.0, 0.4, -5.7 + n * 1.27]);
instanced(moduleG, new THREE.BoxGeometry(0.55, 0.82, 0.55), M.gold, cast, 'castel');

// Antenna trace
const ax0 = 28.2, ay = 0.81;
box(moduleG, 7.0, 0.05, 18.2, mat(0x24364d, 0.6), 30.75, 0.78, 0, 'antenna');
for (let i = 0; i < 6; i++) {
  const z = -6.5 + i * 2.6;
  box(moduleG, 5.4, 0.04, 0.5, M.gold, ax0 + 2.7, ay, z, 'antenna');
  if (i < 5) box(moduleG, 0.5, 0.04, 2.6, M.gold, i % 2 ? ax0 + 0.25 : ax0 + 5.15, ay, z + 1.3, 'antenna');
}

// Parts inside the shield (module top at y = 0.8)
const Y = 0.8;
// ESP32 QFN package: lead frame + die + bond wires + mould lid
const CX = 17.5, CZ = 1.5;
box(moduleG, 6, 0.2, 6, M.black, CX, Y, CZ, 'chip');
box(moduleG, 4.4, 0.06, 4.4, M.silver, CX, Y + 0.2, CZ, 'frame');
const lead = [];
for (let n = 0; n < 12; n++) {
  const t = -2.48 + n * 0.45;
  lead.push([CX + t, Y + 0.23, CZ - 2.75], [CX + t, Y + 0.23, CZ + 2.75], [CX - 2.75, Y + 0.23, CZ + t], [CX + 2.75, Y + 0.23, CZ + t]);
}
instanced(moduleG, new THREE.BoxGeometry(0.25, 0.06, 0.25), M.silver, lead, 'frame');
box(moduleG, 3.6, 0.22, 3.6, M.die, CX, Y + 0.26, CZ, 'die');
// Bond wires: arcs from the die edge to each lead
const wirePts = [];
for (const [lx, ly, lz] of lead) {
  const dx = lx - CX, dz = lz - CZ, s = 1.6 / Math.max(Math.abs(dx), Math.abs(dz));
  const a = new THREE.Vector3(CX + dx * s, Y + 0.49, CZ + dz * s), b = new THREE.Vector3(lx, ly + 0.03, lz);
  const mid = a.clone().lerp(b, 0.35); mid.y += 0.45;
  wirePts.push(new THREE.QuadraticBezierCurve3(a, mid, b));
}
const wireGeo = wirePts.map(c => new THREE.TubeGeometry(c, 8, 0.035, 4, false));
const wiresMesh = new THREE.Mesh(mergeGeos(wireGeo), M.gold);
wiresMesh.userData.part = 'wires'; pickable.push(wiresMesh); moduleG.add(wiresMesh);
// Die surface pads
const dpad = [];
for (let n = 0; n < 12; n++) { const t = -1.45 + n * 0.264; dpad.push([CX + t, Y + 0.49, CZ - 1.6], [CX + t, Y + 0.49, CZ + 1.6], [CX - 1.6, Y + 0.49, CZ + t], [CX + 1.6, Y + 0.49, CZ + t]); }
instanced(moduleG, new THREE.BoxGeometry(0.16, 0.02, 0.16), M.gold, dpad, 'die');

const lidG = mover(moduleG, [0, 6, -10], 2 / 3, 1);
box(lidG, 6, 0.7, 6, M.mould, CX, Y + 0.2, CZ, 'lid');
label(lidG, 'ESP32', 4.6, 1.5, CX, Y + 0.91, CZ, { color: '#9da3ab', opacity: 0.85 });

// SPI flash (SOIC-8), crystal, RF network, decoupling capacitors
box(moduleG, 4, 1.4, 4.9, M.black, 12.6, Y, -4.2, 'flash');
for (let n = 0; n < 4; n++) for (const s of [-1, 1]) box(moduleG, 1.2, 0.2, 0.4, M.silver, 12.6 + s * 2.4, Y, -6.1 + n * 1.27, 'flash');
label(moduleG, 'FLASH', 3.2, 1, 12.6, Y + 1.42, -4.2, { color: '#8a9099', rotZ: Math.PI / 2 });
box(moduleG, 3.2, 0.8, 2.5, M.silver, 23.6, Y, -5, 'crystal');
for (const [x, z, m] of [[24.8, 3.2, M.brown], [25.6, 4.6, M.tan], [24.4, 5.6, M.brown], [26.2, 2.4, M.tan]])
  box(moduleG, 0.6, 0.4, 1.0, m, x, Y, z, 'rf');
for (const [x, z] of [[11.5, 2], [11.5, 4.5], [14, 6.5], [21.5, 6.5], [21.8, -1.5], [16, -4.5], [19.5, -5.5], [11.2, 7]])
  box(moduleG, 1.0, 0.5, 0.5, M.tan, x, Y, z, 'small');

// Shield (lifts in stage 1)
const shieldG = mover(moduleG, [0, 16, 0], 0, 1 / 3);
const SH = 2.4, sx = 18.4, sw = 17.6, sd = 16;
box(shieldG, sw, 0.15, sd, M.shield, sx, Y + SH - 0.15, 0, 'shield');
box(shieldG, sw, SH - 0.15, 0.15, M.shield, sx, Y, -sd / 2 + 0.075, 'shield');
box(shieldG, sw, SH - 0.15, 0.15, M.shield, sx, Y, sd / 2 - 0.075, 'shield');
box(shieldG, 0.15, SH - 0.15, sd, M.shield, sx - sw / 2 + 0.075, Y, 0, 'shield');
box(shieldG, 0.15, SH - 0.15, sd, M.shield, sx + sw / 2 - 0.075, Y, 0, 'shield');
label(shieldG, 'ESP32', 12, 4, sx, Y + SH + 0.02, 0, { color: '#3a3d42', weight: 700, opacity: 0.75, rotZ: Math.PI / 2 });

// ---------- Other main-board parts ----------
box(root, 5.6, 2.6, 7.6, M.silver, -25.7, 0, 0, 'usb');
box(root, 0.3, 1.5, 6.2, M.dark, -28.55, 0.55, 0, 'usb');
box(root, 5, 0.9, 5, M.black, -12, 0, 5, 'uart');
box(root, 6.5, 1.6, 3.5, M.black, -12, 0, -6, 'reg');
box(root, 3.2, 0.2, 1.4, M.copper, -12, 0, -8.6, 'reg');
box(root, 1.6, 0.6, 0.8, M.red, -3, 0, -9, 'led');
for (const [z, part] of [[9.5, 'en'], [-9.5, 'boot']]) {
  box(root, 3.6, 1.4, 6, mat(0x9ea3aa, 0.35, 1), -20.5, 0, z, part);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.9, 32), M.cap);
  cap.position.set(-20.5, 1.85, z); cap.castShadow = true; cap.userData.part = part;
  pickable.push(cap); root.add(cap);
}
label(root, 'EN', 4, 2, -16.8, 0.02, 9.5, { rotZ: Math.PI / 2 });
label(root, 'BOOT', 6, 2, -16.8, 0.02, -9.5, { rotZ: Math.PI / 2 });
label(root, 'ESP32 DEV BOARD', 16, 2.2, -1, 0.02, 2, { opacity: 0.8 });
for (const [x, z, m, r] of [[-6, 3, M.tan, 0], [-6, 6, M.brown, 0], [-17, 4, M.tan, 1], [-8, -3, M.brown, 1],
  [-4, -6, M.tan, 0], [2, -6, M.brown, 0], [2, 6, M.tan, 1], [-15, -2, M.brown, 0], [5, 0, M.tan, 1]]) {
  box(root, r ? 0.6 : 1.2, 0.5, r ? 1.2 : 0.6, m, x, 0, z, 'small');
}

// Pin headers (drop down in stage 2) and their solder joints (stay on the board)
const N = 19, P = 2.54, ROW = 12.7, x0 = -((N - 1) * P) / 2;
const headerG = mover(root, [0, -8, 0], 1 / 3, 2 / 3);
const pinP = [], solP = [];
for (const z of [-ROW, ROW]) {
  box(headerG, N * P, 2.5, P, M.plastic, 0, -4.1, z, 'pins');
  for (let n = 0; n < N; n++) { pinP.push([x0 + n * P, 1 - 11.1 / 2, z]); solP.push([x0 + n * P, 0.35, z]); }
}
instanced(headerG, new THREE.BoxGeometry(0.64, 11.1, 0.64), M.gold, pinP, 'pins');
instanced(root, new THREE.CylinderGeometry(0.45, 0.85, 0.7, 16), M.silver, solP, 'pins');

function mergeGeos(geos) {
  let total = 0; for (const g of geos) total += g.index.count;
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

// ---------- Explode control ----------
const ease = x => x * x * (3 - 2 * x);
const slider = document.getElementById('explode'), stageEl = document.getElementById('stage');
let goal = 0, cur = 0;
function applyExplode(t) {
  for (const m of movers) {
    const k = ease(Math.min(1, Math.max(0, (t - m.from) / (m.to - m.from))));
    m.g.position.copy(m.offset).multiplyScalar(k);
  }
  ground.position.y = -10.2 - 8 * ease(Math.min(1, Math.max(0, (t - 1 / 3) * 3)));
}
function setStageText() {
  const t = goal;
  stageEl.textContent = STAGES[t >= 0.99 ? 3 : t >= 2 / 3 ? 2 : t >= 1 / 3 ? 1 : 0];
}
slider.addEventListener('input', () => { goal = slider.value / 100; setStageText(); });
document.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => {
  goal = +b.dataset.step / 3; slider.value = goal * 100; setStageText();
}));
setStageText();

// ---------- Controls, resize, picking, render loop ----------
const controls = new OrbitControls(camera, canvas);
controls.target.copy(TARGET);
controls.enableDamping = true;
controls.minDistance = 8; controls.maxDistance = 280;
controls.autoRotate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
controls.autoRotateSpeed = 1.0;

let touched = false;
function fit() {
  const k = Math.max(1, 1.2 / camera.aspect);
  camera.position.copy(HOME).sub(TARGET).multiplyScalar(k).add(TARGET);
  controls.target.copy(TARGET);
}
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  if (camera.aspect < 0.8) camera.setViewOffset(w, h, 0, h * 0.16, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  if (!touched) fit();
}
new ResizeObserver(resize).observe(canvas);
resize();

const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
const card = document.getElementById('card');
if (innerWidth < 760) card.hidden = true;
let down = null;
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; touched = true; });
canvas.addEventListener('wheel', () => { touched = true; }, { passive: true });
canvas.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
  const r = canvas.getBoundingClientRect();
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hit = ray.intersectObjects(pickable, false)[0];
  const info = hit && PARTS[hit.object.userData.part];
  if (info) {
    card.querySelector('h2').textContent = info[0];
    card.querySelector('p').textContent = info[1];
    card.hidden = false;
  } else card.hidden = true;
});

const autoBtn = document.getElementById('auto');
const syncAuto = () => { autoBtn.textContent = controls.autoRotate ? 'Pause rotation' : 'Rotate'; autoBtn.setAttribute('aria-pressed', controls.autoRotate); };
autoBtn.onclick = () => { controls.autoRotate = !controls.autoRotate; syncAuto(); };
syncAuto();
document.getElementById('reset').onclick = () => { touched = false; fit(); };
document.getElementById('top').onclick = () => { camera.position.set(0.01, 120 * Math.max(1, 1.2 / camera.aspect), 0.01); controls.target.set(0, 0, 0); };
document.getElementById('chipview').onclick = () => {
  goal = 1; slider.value = 100; setStageText(); controls.autoRotate = false; syncAuto(); touched = true;
  controls.target.set(CX, 13.3, CZ); camera.position.set(CX + 5, 24, CZ + 10);
};

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
window.__explode = v => { goal = cur = v; applyExplode(v); };
renderer.setAnimationLoop(() => {
  cur = reduce ? goal : cur + (goal - cur) * 0.12;
  if (Math.abs(goal - cur) < 1e-4) cur = goal;
  applyExplode(cur);
  controls.update();
  renderer.render(scene, camera);
});
