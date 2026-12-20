// Level 2: one Willow Cove core, laid out by function in the order an instruction travels.
// Not the physical layout (not public). Units are arbitrary ("factory floor"), x to the right,
// z towards the viewer, y up. Back row: front end. Middle: out-of-order engine.
// Front row: execution ports. Foreground: memory units and L2.
import * as THREE from 'three';
import { makePart, boxWithFaces, MAT, instanced } from './common.js';
import { PORTS } from '../data/tgl.js';
import { mmTexture } from '../util/textures.js';

const COL = { front: '#b97824', ooo: '#3c6e8f', exec: '#d4953a', mem: '#2b9bc4', l2: '#e6b25c', thread: '#c0507a' };
const LIFT = { front: 3.0, ooo: 1.5, exec: 0, mem: -1.6, l2: -3.2 };

// Block top texture: a name and a smaller second line.
function labelTexture(w, d, color, title, sub) {
  const k = 60;
  return mmTexture(w, d, k, (ctx, W, H) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(0, H - 0.08, W, 0.08);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const fs = Math.min(0.42, (W * 0.9) / Math.max(4, title.length * 0.56));
    ctx.font = `bold ${fs}px "DejaVu Sans", sans-serif`;
    ctx.fillText(title, W / 2, sub ? H / 2 - fs * 0.45 : H / 2);
    if (sub) {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.font = `${fs * 0.72}px "DejaVu Sans", sans-serif`;
      ctx.fillText(sub, W / 2, H / 2 + fs * 0.65);
    }
  });
}

const BLOCKS = [
  // Front end (back row)
  { id: 'bpu', info: 'bpu', g: 'front', name: 'Branch predictor', sub: 'BTB ≈ 4–5 K', x: -9.2, z: -6, w: 2.8, d: 2.0, h: 0.5 },
  { id: 'l1i', info: 'l1i', g: 'front', name: 'L1 instruction', sub: '32 KB · ITLB', x: -5.8, z: -6, w: 3.0, d: 2.0, h: 0.6 },
  { id: 'fetch', info: 'fetch', g: 'front', name: 'Fetch / pre-decode', sub: 'instruction queue', x: -2.2, z: -6, w: 3.4, d: 2.0, h: 0.45 },
  { id: 'decode', info: 'decode', g: 'front', name: 'Decoders', sub: '1 complex + 4 simple', x: 1.8, z: -6, w: 3.6, d: 2.0, h: 0.45 },
  { id: 'uopc', info: 'uopc', g: 'front', name: 'Micro-op cache', sub: '≈ 2.25 K micro-ops', x: 1.8, z: -3.3, w: 3.6, d: 1.6, h: 0.55 },
  { id: 'msrom', info: 'msrom', g: 'front', name: 'Microcode ROM', sub: 'MSROM', x: -2.2, z: -3.3, w: 3.0, d: 1.6, h: 0.4 },
  { id: 'idq', info: 'idq', g: 'front', name: 'Micro-op queue', sub: '', x: 6.6, z: -4.7, w: 2.4, d: 3.4, h: 0.45 },
  // Out-of-order engine (middle)
  { id: 'rename', info: 'rename', g: 'ooo', name: 'Rename / allocate', sub: '5 per cycle', x: 6.6, z: -0.6, w: 3.0, d: 2.0, h: 0.5 },
  { id: 'thread0', info: 'threads', g: 'ooo', name: 'Thread 0 state', sub: 'RIP · register map', x: 9.6, z: -1.2, w: 2.2, d: 0.9, h: 0.35, color: COL.thread },
  { id: 'thread1', info: 'threads', g: 'ooo', name: 'Thread 1 state', sub: 'RIP · register map', x: 9.6, z: 0.0, w: 2.2, d: 0.9, h: 0.35, color: '#a8507f' },
  { id: 'rob', info: 'rob', g: 'ooo', name: 'Reorder buffer', sub: '352 micro-ops, in program order', x: 0.2, z: -0.6, w: 8.2, d: 1.5, h: 0.45 },
  { id: 'sched', info: 'sched', g: 'ooo', name: 'Scheduler', sub: '≈ 160 entries', x: -6.6, z: -0.6, w: 4.4, d: 2.0, h: 0.55 },
  { id: 'prf', info: 'prf', g: 'ooo', name: 'Register files', sub: 'integer · vector (512-bit)', x: 0.2, z: 1.3, w: 8.2, d: 1.2, h: 0.4 },
  // Memory (foreground)
  { id: 'lb', info: 'lb', g: 'mem', name: 'Load buffer', sub: '128', x: -7.6, z: 7.4, w: 3.0, d: 1.5, h: 0.4 },
  { id: 'sb', info: 'sb', g: 'mem', name: 'Store buffer', sub: '72', x: -4.2, z: 7.4, w: 3.0, d: 1.5, h: 0.4 },
  { id: 'dtlb', info: 'dtlb', g: 'mem', name: 'Data TLB', sub: '48 → 39 bits', x: -1.0, z: 7.4, w: 2.6, d: 1.5, h: 0.4 },
  { id: 'l1d', info: 'l1d', g: 'mem', name: 'L1 data cache', sub: '48 KB · 5 cycles', x: 3.0, z: 7.4, w: 4.6, d: 1.5, h: 0.6 },
  { id: 'l2', info: 'l2', g: 'l2', name: 'L2 cache · 1.25 MB · ≈ 14 cycles', sub: 'to the ring and L3', x: -1.6, z: 9.7, w: 17.6, d: 1.6, h: 0.7 },
];

// Port towers: x positions, in Intel's grouping (arithmetic, load, store address, store data).
const PORT_X = (i) => -9.3 + i * 2.07 + (i >= 4 ? 0.35 : 0) + (i >= 6 ? 0.35 : 0) + (i >= 8 ? 0.35 : 0);
const PORT_Z = 3.9;
const PORT_COL = { alu: '#d4953a', load: '#2fa6c8', sta: '#3a8fb8', std: '#4f7fb0' };

export function buildCore() {
  const group = new THREE.Group();
  const parts = [];
  const edge = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.7 });
  const centres = {};

  for (const b of BLOCKS) {
    const color = b.color || COL[b.g];
    const top = MAT.textured(labelTexture(b.w, b.d, color, b.name, b.sub), { roughness: 0.55 });
    const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.55), roughness: 0.6 });
    const m = boxWithFaces(b.w, b.h, b.d, side, top, edge);
    m.position.set(b.x, b.h / 2, b.z);
    if (b.id === 'decode') {
      // The five decoders as small tiles.
      for (let i = 0; i < 5; i++) {
        const t = new THREE.Mesh(new THREE.BoxGeometry(i === 0 ? 0.8 : 0.5, 0.12, 0.35), new THREE.MeshStandardMaterial({ color: i === 0 ? 0xffd08a : 0xf2c27a }));
        t.position.set(-1.35 + (i === 0 ? 0 : 0.4 + i * 0.6), b.h / 2 + 0.06, 0.72);
        m.add(t);
      }
    }
    group.add(m);
    parts.push(makePart(m, { id: b.id, info: b.info, name: b.name, label: false, drill: ['rob', 'sched'].includes(b.id) ? 'pipeline' : null, explode: new THREE.Vector3(0, LIFT[b.g], 0) }));
    centres[b.id] = new THREE.Vector3(b.x, 0, b.z);
  }

  // Ports: a tower per port, one slab per execution unit.
  PORTS.forEach((P, i) => {
    const tower = new THREE.Group();
    const x = PORT_X(i);
    const base = boxWithFaces(1.7, 0.3, 1.7,
      new THREE.MeshStandardMaterial({ color: 0x334155 }),
      MAT.textured(labelTexture(1.7, 1.7, PORT_COL[P.kind], `Port ${P.n}`, P.kind === 'alu' ? 'ALU' : P.kind === 'load' ? 'load' : P.kind === 'sta' ? 'store addr' : 'store data')),
      edge);
    base.position.y = 0.15;
    tower.add(base);
    P.units.forEach((u, k) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 1.2), new THREE.MeshStandardMaterial({ color: new THREE.Color(PORT_COL[P.kind]).offsetHSL(0, 0, -0.08 + (k % 2) * 0.08), roughness: 0.5 }));
      slab.position.set(0, -0.1 - k * 0.2, 0); // units hang beneath the port, visible from the side
      tower.add(slab);
    });
    tower.position.set(x, 0, PORT_Z);
    group.add(tower);
    parts.push(makePart(tower, { id: `port${P.n}`, info: 'port', extra: P.n, name: `Port ${P.n}`, label: false, drill: P.kind === 'alu' ? 'logic' : null, explode: new THREE.Vector3(0, LIFT.exec, 0) }));
    centres[`port${P.n}`] = new THREE.Vector3(x, 0, PORT_Z);
  });

  // A thin floor, so the layout reads as one core.
  const floor = new THREE.Mesh(new THREE.BoxGeometry(23, 0.08, 19), new THREE.MeshStandardMaterial({ color: 0x141c2b, roughness: 0.9 }));
  floor.position.set(0, -1.6, 1.8);
  group.add(floor);

  // ----- Micro-op traffic: two threads, amber and pink -----
  const Y = 1.0;
  const c = (id, dz = 0, dx = 0) => centres[id].clone().add(new THREE.Vector3(dx, Y, dz));
  const front = [c('bpu'), c('l1i'), c('fetch'), c('decode'), c('idq', -1), c('idq', 1)];
  const fromCache = [c('bpu'), c('bpu', 2.7), c('uopc'), c('idq', 0.5), c('idq', 1)];
  const back = [c('rename'), c('rob', 0, 3), c('rob', 0, -3), c('sched')];
  const aluPorts = PORTS.filter((p) => p.kind === 'alu').map((p) => p.n);
  const paths = [];
  for (const head of [front, fromCache, fromCache, fromCache]) {
    for (const n of [...aluPorts, 2, 3]) {
      const p = [...head, ...back, c(`port${n}`, -1.2), c(`port${n}`)];
      if (n === 2 || n === 3) p.push(c(`port${n}`, 1.5), c('l1d', -0.3, -1.5 + (n - 2)));
      paths.push(p);
    }
  }
  const curves = paths.map((p) => new THREE.CatmullRomCurve3(p, false, 'catmullrom', 0.05));
  const N = 40;
  const geo = new THREE.SphereGeometry(0.17, 10, 8);
  const mats = [new THREE.MeshStandardMaterial({ color: 0xf5a524, emissive: 0x7a4a05, emissiveIntensity: 1.5 }), new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0x7a1f4f, emissiveIntensity: 1.5 })];
  const dots = mats.map((m) => new THREE.InstancedMesh(geo, m, N / 2));
  const flows = [];
  for (let i = 0; i < N; i++) flows.push({ th: i % 2, k: Math.floor(i / 2), curve: curves[Math.floor(Math.random() * curves.length)], t: Math.random(), speed: 0.08 + Math.random() * 0.05 });
  dots.forEach((d) => group.add(d));

  const o = new THREE.Object3D();
  function place() {
    for (const f of flows) {
      f.curve.getPointAt(Math.min(1, f.t), o.position);
      o.updateMatrix();
      dots[f.th].setMatrixAt(f.k, o.matrix);
    }
    dots.forEach((d) => { d.instanceMatrix.needsUpdate = true; d.computeBoundingSphere(); });
  }
  place();

  return {
    key: 'core', group, parts, frameScale: 0.78, viewDir: new THREE.Vector3(0, 1.15, 1.0),
    update(dt, viewer) {
      const show = (viewer?.explode ?? 0) < 0.03;
      dots.forEach((d) => { d.visible = show; });
      if (!show) return false;
      for (const f of flows) {
        f.t += f.speed * dt;
        if (f.t >= 1) { f.t = 0; f.curve = curves[Math.floor(Math.random() * curves.length)]; }
      }
      place();
      return true;
    },
  };
}
