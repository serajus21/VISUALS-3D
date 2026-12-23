import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Units: 1 = 1 mm. Y is up. The board's top copper surface sits at y = 0.
const RECORD = new URLSearchParams(location.search).has('record');

const PARTS = {
  board:   ['Circuit board (PCB)', 'Fibreglass sheet with copper tracks inside and on top. The tracks carry power and signals between every part.'],
  module:  ['ESP32 module', 'The ESP32 chip, its flash memory and a 40 MHz crystal, sealed under a metal shield that blocks radio interference.'],
  antenna: ['PCB antenna', 'A zig-zag copper trace tuned for 2.4 GHz Wi-Fi and Bluetooth. It overhangs the board so no copper or metal sits beneath it.'],
  usb:     ['Micro-USB port', 'Brings in 5 V power and carries the serial link to your computer, used to upload code and read Serial output.'],
  uart:    ['USB-to-serial chip', 'Converts USB from your laptop into the plain UART signals (TX and RX) that the ESP32 understands.'],
  reg:     ['Voltage regulator', 'Turns the 5 V from USB into the steady 3.3 V the ESP32 runs on.'],
  en:      ['EN button', 'Pulls the chip enable pin low. Releasing it restarts the ESP32, like a reset button.'],
  boot:    ['BOOT button', 'Holds GPIO0 low while the chip restarts, so it enters download mode and waits for new firmware.'],
  led:     ['Power LED', 'Lights whenever 3.3 V is present on the board.'],
  pins:    ['Pin headers', 'Two rows of 19 pins, 2.54 mm (0.1 inch) apart, so the board plugs straight into a breadboard.'],
  small:   ['Resistors and capacitors', 'Tiny surface-mount parts that limit currents and smooth the power supply.'],
};

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: RECORD });
renderer.setPixelRatio(RECORD ? 1 : Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(32, 1, 1, 2000);
const HOME = new THREE.Vector3(62, 58, 78), TARGET = new THREE.Vector3(2, -2, 0);
camera.position.copy(HOME);

scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 0.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(40, 90, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 250 });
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
};

const board = new THREE.Group();
scene.add(board);
const pickable = [];

function box(w, h, d, m, x, y, z, part) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = mesh.receiveShadow = true;
  if (part) { mesh.userData.part = part; pickable.push(mesh); }
  board.add(mesh);
  return mesh;
}

function label(text, w, h, x, y, z, opts = {}) {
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
  board.add(m);
}

// Board: 55 x 28 mm, 1.6 mm thick
box(55, 1.6, 28, M.pcb, 0, -1.6, 0, 'board');

// ESP32 module: 25.5 x 18 mm, overhanging the +X edge so the antenna is clear of the board
box(25.5, 0.8, 18, M.module, 21.75, 0, 0, 'module');
box(17.6, 2.4, 16, M.shield, 18.4, 0.8, 0, 'module');
label('ESP32', 12, 4, 18.4, 3.22, 0, { color: '#3a3d42', weight: 700, opacity: 0.75, rotZ: Math.PI / 2 });
// Antenna: meandering gold trace on the module's free end
const ax0 = 28.2, ay = 0.81;
for (let i = 0; i < 6; i++) {
  const z = -6.5 + i * 2.6;
  box(5.4, 0.04, 0.5, M.gold, ax0 + 2.7, ay, z, 'antenna');
  if (i < 5) box(0.5, 0.04, 2.6, M.gold, i % 2 ? ax0 + 0.25 : ax0 + 5.15, ay, z + 1.3, 'antenna');
}
box(7.0, 0.05, 18.2, mat(0x24364d, 0.6), 30.75, 0.78, 0, 'antenna');

// Micro-USB connector at the -X edge
box(5.6, 2.6, 7.6, M.silver, -25.7, 0, 0, 'usb');
box(0.3, 1.5, 6.2, M.dark, -28.55, 0.55, 0, 'usb');

// USB-to-serial chip, regulator, LED, buttons
box(5, 0.9, 5, M.black, -12, 0, 5, 'uart');
box(6.5, 1.6, 3.5, M.black, -12, 0, -6, 'reg');
box(3.2, 0.2, 1.4, M.copper, -12, 0, -8.6, 'reg');
box(1.6, 0.6, 0.8, M.red, -3, 0, -9, 'led');
for (const [z, part] of [[9.5, 'en'], [-9.5, 'boot']]) {
  box(3.6, 1.4, 6, mat(0x9ea3aa, 0.35, 1), -20.5, 0, z, part);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.9, 32), M.cap);
  cap.position.set(-20.5, 1.85, z); cap.castShadow = true; cap.userData.part = part;
  pickable.push(cap); board.add(cap);
}
label('EN', 4, 2, -16.8, 0.02, 9.5, { rotZ: Math.PI / 2 });
label('BOOT', 6, 2, -16.8, 0.02, -9.5, { rotZ: Math.PI / 2 });
label('ESP32 DEV BOARD', 16, 2.2, -1, 0.02, 2, { opacity: 0.8 });

// Small passives
for (const [x, z, m, r] of [[-6, 3, M.tan, 0], [-6, 6, M.brown, 0], [-17, 4, M.tan, 1], [-8, -3, M.brown, 1],
  [-4, -6, M.tan, 0], [2, -6, M.brown, 0], [2, 6, M.tan, 1], [-15, -2, M.brown, 0], [5, 0, M.tan, 1]]) {
  const b = box(r ? 0.6 : 1.2, 0.5, r ? 1.2 : 0.6, m, x, 0, z, 'small');
  box(0.3, 0.52, r ? 0.62 : 0.62, M.silver, x + (r ? 0 : 0.45), 0, z + (r ? 0.45 : 0));
  b.userData.part = 'small';
}

// Pin headers: 2 rows x 19, 2.54 mm pitch, rows 25.4 mm apart, pins pointing down
const N = 19, P = 2.54, ROW = 12.7, x0 = -((N - 1) * P) / 2;
const pinGeo = new THREE.BoxGeometry(0.64, 11.1, 0.64);
const solderGeo = new THREE.CylinderGeometry(0.45, 0.85, 0.7, 16);
const pins = new THREE.InstancedMesh(pinGeo, M.gold, N * 2);
const solder = new THREE.InstancedMesh(solderGeo, M.silver, N * 2);
const tmp = new THREE.Object3D();
let i = 0;
for (const z of [-ROW, ROW]) {
  box(N * P, 2.5, P, M.plastic, 0, -4.1, z, 'pins');
  for (let n = 0; n < N; n++, i++) {
    tmp.position.set(x0 + n * P, 1 - 11.1 / 2, z); tmp.updateMatrix(); pins.setMatrixAt(i, tmp.matrix);
    tmp.position.set(x0 + n * P, 0.35, z); tmp.updateMatrix(); solder.setMatrixAt(i, tmp.matrix);
  }
}
for (const m of [pins, solder]) { m.castShadow = true; m.userData.part = 'pins'; pickable.push(m); board.add(m); }

// ---- Controls, resize, picking, render loop ----
const controls = new OrbitControls(camera, canvas);
controls.target.copy(TARGET);
controls.enableDamping = true;
controls.minDistance = 35; controls.maxDistance = 260;
controls.autoRotate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
controls.autoRotateSpeed = 1.2;

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (!touched) fit();
}
let touched = false;
function fit() {
  const k = Math.max(1, 1.2 / camera.aspect);
  camera.position.copy(HOME).sub(TARGET).multiplyScalar(k).add(TARGET);
  controls.target.copy(TARGET);
}
new ResizeObserver(resize).observe(canvas);
resize();

const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
const card = document.getElementById('card');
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

if (RECORD) {
  document.body.classList.add('rec');
  controls.enabled = false;
  window.setFrame = (f, n) => {
    const a = (f / n) * Math.PI * 2 + 0.9, rad = 92;
    camera.position.set(Math.cos(a) * rad, 50 + Math.sin(a * 2) * 6, Math.sin(a) * rad);
    camera.lookAt(TARGET);
    renderer.render(scene, camera);
  };
  window.ready = true;
} else {
  renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
}
