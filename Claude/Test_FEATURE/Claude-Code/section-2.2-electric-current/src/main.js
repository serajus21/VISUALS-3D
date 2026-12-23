import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const holder = document.getElementById('stage');
const readout = document.getElementById('readout');
const labelsEl = document.getElementById('labels');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
holder.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf4f1ea);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
camera.position.set(5.5, 6, 8);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8575, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(4, 8, 5);
scene.add(sun);

const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.5, metalness: 0.1 }, o));
const sphereG = new THREE.SphereGeometry(1, 16, 12);

// ---------- labels (HTML placed over 3D points) ----------
const labels = [];
function label(text, obj, dy = 0.5, cls = '') {
  const el = document.createElement('div');
  el.className = 'lbl ' + cls; el.textContent = text; labelsEl.appendChild(el);
  const l = { el, obj, dy, view: null }; labels.push(l); return l;
}
const tmp = new THREE.Vector3();
function placeLabels() {
  const w = holder.clientWidth, h = holder.clientHeight;
  for (const l of labels) {
    l.obj.getWorldPosition(tmp); tmp.y += l.dy; tmp.project(camera);
    const vis = l.view === view && tmp.z < 1;
    l.el.style.display = vis ? 'block' : 'none';
    l.el.style.transform = `translate(${(tmp.x * 0.5 + 0.5) * w}px, ${(-tmp.y * 0.5 + 0.5) * h}px) translate(-50%,-50%)`;
  }
}
function anchor(parent, x, y, z) { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; }

function cyl(a, b, r, mat) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 16), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

// =====================================================
// VIEW 1: the whole circuit
// =====================================================
const circuit = new THREE.Group(); scene.add(circuit);
const A = new THREE.Vector3(-3, 0.3, 1.6), B = new THREE.Vector3(3, 0.3, 1.6),
      C = new THREE.Vector3(3, 0.3, -1.6), D = new THREE.Vector3(-3, 0.3, -1.6);
const board = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.2, 5), M(0x3f6b4f, { roughness: 0.9 }));
board.position.y = -0.1; circuit.add(board);
const wireMat = M(0xc77d3a, { metalness: 0.7, roughness: 0.35 });
const P = [A, B, C, D]; // electron route: battery(−) → A → B → lamp → C → switch → D → battery(+)
const segLen = [A.distanceTo(B), B.distanceTo(C), C.distanceTo(D), D.distanceTo(A)];
const LEN = segLen.reduce((a, b) => a + b, 0);
function pathPoint(s, out) {
  s = ((s % LEN) + LEN) % LEN;
  for (let i = 0; i < 4; i++) {
    if (s < segLen[i]) return out.lerpVectors(P[i], P[(i + 1) % 4], s / segLen[i]);
    s -= segLen[i];
  }
  return out.copy(A);
}
const swGap = 0.9; // half-gap when the switch is open
const topMid = new THREE.Vector3().lerpVectors(C, D, 0.5);
// wires: bottom (A-B), right (B-C), top split by switch, left is the battery
circuit.add(cyl(A, B, 0.07, wireMat), cyl(B, C, 0.07, wireMat));
const topL = new THREE.Vector3(topMid.x + swGap * 0.5, 0.3, topMid.z), topR = new THREE.Vector3(topMid.x - swGap * 0.5, 0.3, topMid.z);
circuit.add(cyl(C, topL, 0.07, wireMat), cyl(topR, D, 0.07, wireMat));
// battery on the left side (D to A)
const bat = new THREE.Group(); bat.position.set(-3, 0.3, 0); circuit.add(bat);
const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 2.4), M(0x333a44)); bat.add(body);
const plus = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.2, 16), M(0xc53030)); plus.rotation.x = Math.PI / 2; plus.position.z = -1.3; bat.add(plus);
const minus = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.2, 16), M(0x2b6cb0)); minus.rotation.x = Math.PI / 2; minus.position.z = 1.3; bat.add(minus);
circuit.add(cyl(new THREE.Vector3(-3, 0.3, 1.2), A, 0.07, wireMat), cyl(new THREE.Vector3(-3, 0.3, -1.2), D, 0.07, wireMat));
// lamp on the right side
const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 16), M(0xfff3b0, { emissive: 0xffc400, emissiveIntensity: 1.2, transparent: true, opacity: 0.95 }));
lamp.position.set(3, 0.7, 0); circuit.add(lamp);
const lampLight = new THREE.PointLight(0xffd35a, 6, 6); lampLight.position.copy(lamp.position); circuit.add(lampLight);
const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.35, 16), M(0x777777)); lampBase.position.set(3, 0.3, 0); circuit.add(lampBase);
// switch lever
const lever = new THREE.Group(); lever.position.copy(topL); circuit.add(lever);
const leverBar = new THREE.Mesh(new THREE.BoxGeometry(swGap + 0.15, 0.06, 0.1), M(0x222222)); leverBar.position.x = -(swGap + 0.15) / 2 + 0.05; lever.add(leverBar);
const pivot = new THREE.Mesh(sphereG, M(0x222222)); pivot.scale.setScalar(0.1); lever.add(pivot);
// cross-section ring on the bottom wire at x = 0
const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 8, 40), M(0x2d7d46, { emissive: 0x2d7d46, emissiveIntensity: 0.5 }));
ring.rotation.y = Math.PI / 2; ring.position.set(0, 0.3, 1.6); circuit.add(ring);
const disc = new THREE.Mesh(new THREE.CircleGeometry(0.28, 32), new THREE.MeshBasicMaterial({ color: 0x2d7d46, transparent: true, opacity: 0.25, side: THREE.DoubleSide }));
disc.rotation.y = Math.PI / 2; disc.position.copy(ring.position); circuit.add(disc);
const MARK_S = 3; // arc length of x = 0 on the bottom wire
// electrons
const NE = 48;
const eMesh = new THREE.InstancedMesh(sphereG, M(0x2b6cb0, { emissive: 0x1a3f6b, emissiveIntensity: 0.6 }), NE);
circuit.add(eMesh);
const eS = Array.from({ length: NE }, (_, i) => (i * LEN) / NE);
// conventional current arrows (cones) pointing opposite to the electrons
const NA = 8, arrows = new THREE.InstancedMesh(new THREE.ConeGeometry(0.13, 0.4, 12), M(0xe08a00, { emissive: 0x7a4300, emissiveIntensity: 0.5 }), NA);
circuit.add(arrows);
const aS = Array.from({ length: NA }, (_, i) => (i * LEN) / NA);
const L1 = label('battery', bat, 0.9, 'dark'), L2 = label('+', anchor(circuit, -3, 0.3, -1.3), 0.45, 'plus'),
      L3 = label('−', anchor(circuit, -3, 0.3, 1.3), 0.45, 'minus'), L4 = label('lamp', lamp, 0.7, 'dark'),
      L5 = label('switch', lever, 0.5, 'dark'), L6 = label('cross-section A', ring, 0.55, 'green');
[L1, L2, L3, L4, L5, L6].forEach(l => l.view = 'circuit');

// =====================================================
// VIEW 2: inside the copper wire
// =====================================================
const inside = new THREE.Group(); scene.add(inside); inside.visible = false;
const HL = 6, WR = 1.4; // half-length and radius
const tube = new THREE.Mesh(new THREE.CylinderGeometry(WR, WR, HL * 2, 32, 1, true),
  new THREE.MeshStandardMaterial({ color: 0xd9a36b, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
tube.rotation.z = Math.PI / 2; inside.add(tube);
const ionPos = [];
for (let x = -HL + 0.6; x <= HL; x += 1.4)
  for (let y = -1; y <= 1.01; y += 1) for (let z = -1; z <= 1.01; z += 1) ionPos.push(new THREE.Vector3(x, y, z));
const ions = new THREE.InstancedMesh(sphereG, M(0x9aa0a6, { roughness: 0.4, metalness: 0.4 }), ionPos.length);
const dm = new THREE.Object3D();
ionPos.forEach((p, i) => { dm.position.copy(p); dm.scale.setScalar(0.22); dm.updateMatrix(); ions.setMatrixAt(i, dm.matrix); });
inside.add(ions);
const plane = new THREE.Mesh(new THREE.CircleGeometry(WR, 48), new THREE.MeshBasicMaterial({ color: 0x2d7d46, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
plane.rotation.y = Math.PI / 2; inside.add(plane);
const NI = 60;
const iElectrons = new THREE.InstancedMesh(sphereG, M(0x2b6cb0, { emissive: 0x1a3f6b, emissiveIntensity: 0.7 }), NI);
inside.add(iElectrons);
const iPos = Array.from({ length: NI }, () => new THREE.Vector3((Math.random() * 2 - 1) * HL, (Math.random() * 2 - 1) * 0.9, (Math.random() * 2 - 1) * 0.9));
function arrow3(dir, color, y) {
  const g = new THREE.Group();
  const shaft = cyl(new THREE.Vector3(-2, 0, 0), new THREE.Vector3(1.6, 0, 0), 0.05, M(color)); g.add(shaft);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 12), M(color)); head.rotation.z = -Math.PI / 2; head.position.x = 1.8; g.add(head);
  g.scale.x = dir; g.position.set(0, y, 0); return g;
}
const eArrow = arrow3(1, 0x2b6cb0, 2.1), iArrow = arrow3(-1, 0xe08a00, 2.8);
inside.add(eArrow, iArrow);
const I1 = label('fixed Cu⁺ ions', anchor(inside, -HL + 1, -1.5, 1), 0.2, 'dark'), I2 = label('free electron (−)', iElectrons.position && anchor(inside, 3.5, 1.6, 0), 0.2, 'blue'),
      I3 = label('cross-section A', plane, WR + 0.3, 'green'), I4 = label('electrons drift', eArrow, 0.35, 'blue'), I5 = label('conventional current I', iArrow, 0.35, 'orange');
[I1, I2, I3].forEach(l => l.view = 'inside'); I4.view = I5.view = 'inside';

// =====================================================
// state + UI
// =====================================================
let view = 'circuit', closed = true, volt = true, speed = 1.2;
const $ = id => document.getElementById(id);
function setView(v) {
  view = v; circuit.visible = v === 'circuit'; inside.visible = v === 'inside';
  scene.background.set(v === 'circuit' ? 0xf4f1ea : 0xefece6);
  $('circuitCtl').style.display = v === 'circuit' ? '' : 'none';
  $('insideCtl').style.display = v === 'inside' ? '' : 'none';
  $('tabC').classList.toggle('on', v === 'circuit'); $('tabI').classList.toggle('on', v === 'inside');
  camera.position.set(...(v === 'circuit' ? [3.8, 4.2, 5.6] : [6, 4, 15])); controls.target.set(0, 0, 0);
  hits = []; seen = 0;
}
$('tabC').onclick = () => setView('circuit'); $('tabI').onclick = () => setView('inside');
$('switchBtn').onclick = () => { closed = !closed; $('switchBtn').textContent = closed ? 'Switch: closed (press to open)' : 'Switch: open (press to close)'; hits = []; };
$('vBtn').onclick = () => { volt = !volt; $('vBtn').textContent = volt ? 'Voltage: ON (press to switch off)' : 'Voltage: OFF (press to switch on)'; hits = []; };
$('speed').oninput = e => speed = parseFloat(e.target.value);

const E = 1.602e-19, PER_DOT = 1e18, WIN = 3;
let hits = [], t = 0, seen = 0, last = performance.now() / 1000;
const v3 = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
const mm = new THREE.Matrix4();

function stepCircuit(dt) {
  const v = closed ? speed : 0;
  for (let i = 0; i < NE; i++) {
    const prev = eS[i]; eS[i] = (eS[i] + v * dt) % LEN;
    if (v > 0 && prev < MARK_S && eS[i] >= MARK_S) hits.push(t);
    pathPoint(eS[i], v3);
    const inBattery = eS[i] > LEN - segLen[3]; // inside the battery: not drawn (the battery's chemistry does the work)
    const onTopGap = !closed && Math.abs(v3.x - topMid.x) < swGap * 0.5 && Math.abs(v3.z - topMid.z) < 0.01;
    v3.y += 0.0; dm.position.copy(v3); dm.scale.setScalar(inBattery || onTopGap ? 0.0001 : 0.13); dm.updateMatrix();
    eMesh.setMatrixAt(i, dm.matrix);
  }
  eMesh.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < NA; i++) {
    aS[i] = ((aS[i] - v * dt) % LEN + LEN) % LEN; // conventional current: the opposite way
    pathPoint(aS[i], v3);
    const ahead = pathPoint(aS[i] - 0.05 + LEN, new THREE.Vector3());
    const dir = ahead.sub(v3).normalize();
    q.setFromUnitVectors(up, dir);
    v3.y += 0.18;
    const hide = !closed || aS[i] > LEN - segLen[3];
    mm.compose(v3, q, hide ? new THREE.Vector3(0.0001, 0.0001, 0.0001) : one); arrows.setMatrixAt(i, mm);
  }
  arrows.instanceMatrix.needsUpdate = true;
  lamp.material.emissiveIntensity = closed ? 1.4 : 0; lamp.material.color.set(closed ? 0xfff3b0 : 0xcfcfcf); lampLight.intensity = closed ? 6 : 0;
  lever.rotation.z = closed ? 0 : 0.7;
  hits = hits.filter(h => t - h <= WIN);
  readout.innerHTML = `Dots crossing the green ring in the last ${WIN} s: <b>${hits.length}</b> (each dot stands for a huge number of electrons)<br>` +
    `Electrons travel <b>− → lamp → +</b>, while the conventional current I is drawn <b>+ → lamp → −</b>.<br>` +
    (closed ? 'Circuit closed: charge flows through every cross-section at the same rate.' : 'Switch open: the loop is broken, so no charge passes any cross-section: I = 0.');
}
function stepInside(dt) {
  for (let i = 0; i < NI; i++) {
    const p = iPos[i], px = p.x;
    p.x += (Math.random() - 0.5) * 0.3 + (volt ? 1.0 * dt : 0); // random thermal jiggle + slow drift toward +x
    p.y += (Math.random() - 0.5) * 0.3; p.z += (Math.random() - 0.5) * 0.3;
    if (p.x > HL) p.x -= 2 * HL; if (p.x < -HL) p.x += 2 * HL;
    const r = Math.hypot(p.y, p.z); if (r > 1.2) { p.y *= 1.2 / r; p.z *= 1.2 / r; }
    if (px < 0 && p.x >= 0 && p.x - px < 1) hits.push(t); else if (px >= 0 && p.x < 0 && px - p.x < 1) hits.push(-t);
    dm.position.copy(p); dm.scale.setScalar(0.17); dm.updateMatrix(); iElectrons.setMatrixAt(i, dm.matrix);
  }
  iElectrons.instanceMatrix.needsUpdate = true;
  eArrow.visible = iArrow.visible = I4.el.style.visibility !== 'x' && volt;
  hits = hits.filter(h => t - Math.abs(h) <= WIN);
  const net = hits.reduce((s, h) => s + (h > 0 ? 1 : -1), 0), dQ = Math.abs(net) * PER_DOT * E;
  readout.innerHTML = `Net dots crossing A in the last ${WIN} s: <b>${Math.abs(net)}</b> (each dot ≈ 10¹⁸ electrons)<br>` +
    `|ΔQ| ≈ <b>${dQ.toFixed(2)} C</b>, so I = ΔQ/Δt ≈ <b>${(dQ / WIN).toFixed(2)} A</b> (illustrative numbers)<br>` +
    (volt ? 'Voltage on: the random jiggle is the same, but there is a slow net drift of electrons, so a current flows.' : 'No voltage: electrons cross both ways about equally, so the net current is about zero.');
}

function resize() {
  const w = holder.clientWidth, h = holder.clientHeight;
  renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
setView(location.hash === '#inside' ? 'inside' : 'circuit');
renderer.setAnimationLoop(() => {
  const now = performance.now() / 1000, dt = Math.min(0.05, now - last); last = now; t += dt;
  if (view === 'circuit') stepCircuit(dt); else stepInside(dt);
  controls.update(); renderer.render(scene, camera); placeLabels();
});
