// Level 1: the CPU die, circuit side up, with the ring and its traffic.
// Local axes: x to the right (0..13.6 mm on the die), z towards the viewer (0..10.7 mm), y up.
// y = 0 is the top surface of the silicon, where the transistors are.
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces, instanced } from './common.js';
import { FLOOR, RING, DIE_W, DIE_H } from '../data/tgl.js';
import { blockTexture, gpuSubslices } from '../util/textures.js';

const SI_T = 0.6;     // silicon thickness as drawn (Illustrative; real ≈ 0.3 mm or less)
const BLOCK_T = 0.1;  // device layer, raised a little so each block can be picked and lifted
const METAL_T = 0.22; // metal stack, drawn as one translucent slab

const X = (x) => x - DIE_W / 2;
const Z = (z) => z - DIE_H / 2;

// A point moving around a racetrack loop: t in [0, 1).
function loopPoint(half, t, out) {
  const L = RING.x1 - RING.x0, straight = L - 2 * half;
  const arc = Math.PI * half;
  const total = 2 * straight + 2 * arc;
  let d = ((t % 1) + 1) % 1 * total;
  const xa = RING.x0 + half, xb = RING.x1 - half;
  if (d < straight) return out.set(X(xa + d), 0, Z(RING.zc - half));
  d -= straight;
  if (d < arc) { const a = -Math.PI / 2 + d / half; return out.set(X(xb + Math.cos(a) * half), 0, Z(RING.zc + Math.sin(a) * half)); }
  d -= arc;
  if (d < straight) return out.set(X(xb - d), 0, Z(RING.zc + half));
  d -= straight;
  const a = Math.PI / 2 + d / half;
  return out.set(X(xa + Math.cos(a) * half), 0, Z(RING.zc + Math.sin(a) * half));
}

function loopGeometry(half) {
  const pts = [];
  const v = new THREE.Vector3();
  for (let i = 0; i <= 160; i++) pts.push(loopPoint(half, i / 160, v).clone());
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 240, 0.05, 6, true);
}

export function buildDie(fusing) {
  const group = new THREE.Group();
  const parts = [];

  // ----- Silicon substrate -----
  const si = boxWithFaces(DIE_W, SI_T, DIE_H, MAT.silicon(), new THREE.MeshStandardMaterial({ color: 0x1a222c, roughness: 0.6 }), MAT.silicon());
  si.position.y = -SI_T / 2;
  group.add(si);
  parts.push(makePart(si, { id: 'silicon', info: 'silicon', name: 'Silicon', label: false }));

  // ----- Functional blocks -----
  const byId = {};
  const edge = new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.6 });
  for (const b of FLOOR) {
    const w = b.x1 - b.x0, h = b.z1 - b.z0;
    const top = MAT.textured(blockTexture(b, fusing), { roughness: 0.45, metalness: 0.1 });
    const m = boxWithFaces(w - 0.03, BLOCK_T, h - 0.03, edge, top, edge);
    m.position.set(X((b.x0 + b.x1) / 2), BLOCK_T / 2, Z((b.z0 + b.z1) / 2));
    group.add(m);
    if (b.info === 'gpu') addEUs(m, b, fusing);
    const small = w * h < 3;
    parts.push(makePart(m, {
      id: b.id, info: b.info, extra: b.extra, name: b.name, drill: b.drill || null,
      label: !['phy', 'gna', 'ipu', 'pcie'].includes(b.id) || false,
      labelMinExplode: small ? 0.25 : 0,
      explode: new THREE.Vector3(0, b.lift, 0),
    }));
    byId[b.id] = m;
  }

  // ----- The ring: two loops, stops, and moving traffic -----
  const ring = new THREE.Group();
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0x6b4a10, metalness: 0.6, roughness: 0.3 });
  ring.add(new THREE.Mesh(loopGeometry(RING.outer), ringMat), new THREE.Mesh(loopGeometry(RING.inner), ringMat));
  const stopGeo = new THREE.BoxGeometry(0.26, 0.09, 0.26);
  const stopMat = new THREE.MeshStandardMaterial({ color: 0xfff1c2, emissive: 0x8a6a20, roughness: 0.4 });
  const stopPos = RING.stops.map((s) => [X(s.x), 0, Z(RING.zc + s.side * (RING.outer + 0.08))]);
  ring.add(instanced(stopGeo, stopMat, stopPos));
  // Traffic: dots on both rings, in both directions (Illustrative pattern).
  const N = 28;
  const dotGeo = new THREE.SphereGeometry(0.075, 10, 8);
  const dotMat = new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x0e7490, emissiveIntensity: 1.6 });
  const dots = new THREE.InstancedMesh(dotGeo, dotMat, N);
  const flows = [];
  for (let i = 0; i < N; i++) flows.push({ half: i % 2 ? RING.outer : RING.inner, dir: i % 4 < 2 ? 1 : -1, t: Math.random(), speed: 0.05 + Math.random() * 0.04 });
  ring.add(dots);
  // The cache-miss demonstration packet.
  const probe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 2 }));
  probe.visible = false;
  ring.add(probe);
  ring.position.y = BLOCK_T + 0.04;
  group.add(ring);
  parts.push(makePart(ring, { id: 'ring', info: 'ring', name: 'Ring (2 loops)', labelAnchor: new THREE.Vector3(X(RING.x1 - 0.1), 0, Z(RING.zc)), explode: new THREE.Vector3(0, 0.9, 0) }));

  // ----- Metal stack (see-through) -----
  const metalMat = new THREE.MeshPhysicalMaterial({ color: 0xc8a070, metalness: 0.3, roughness: 0.35, transparent: true, opacity: 0.22, depthWrite: false });
  const metal = new THREE.Mesh(new THREE.BoxGeometry(DIE_W - 0.05, METAL_T, DIE_H - 0.05), metalMat);
  metal.position.y = BLOCK_T + 0.25 + METAL_T / 2;
  metal.renderOrder = 3;
  metal.userData.shell = true;
  group.add(metal);
  parts.push(makePart(metal, { id: 'metal', info: 'metal', name: 'Metal wiring stack', labelAnchor: new THREE.Vector3(DIE_W / 2 - 0.4, 0, DIE_H / 2 - 0.4), explode: new THREE.Vector3(0, 4.4, 0) }));

  // ----- Animation -----
  const tmp = new THREE.Vector3(), o = new THREE.Object3D();
  let playing = true;
  let demo = null;

  function placeDots() {
    flows.forEach((f, i) => {
      loopPoint(f.half, f.t, tmp);
      o.position.copy(tmp); o.updateMatrix(); dots.setMatrixAt(i, o.matrix);
    });
    dots.instanceMatrix.needsUpdate = true;
  }
  placeDots();

  // Route of one L3 miss from Core 2 (positions in ring-local coordinates, y = height above the ring).
  const P = (x, z, y = 0) => new THREE.Vector3(X(x), y, Z(z));
  const TOP = RING.zc - RING.outer, BOT = RING.zc + RING.outer, STOP_T = TOP - 0.08, STOP_B = BOT + 0.08;
  const route = [
    { to: P(4.0, 8.6, 0.12), text: 'Core 2 needs 8 bytes at some address. Its L1 cache (≈ 5 cycles) and L2 (≈ 14 cycles) do not have it.', badge: 'Typical', dwell: 1.6 },
    { to: P(4.0, STOP_B), text: 'The request goes to Core 2\'s ring stop.', dwell: 0.5 },
    { to: P(4.0, BOT), text: 'A hash of the address says the line lives in L3 slice 1, so the request rides the ring there.', dwell: 0.2 },
    { to: P(6.45, BOT), text: 'A hash of the address says the line lives in L3 slice 1, so the request rides the ring there.', dwell: 0 },
    { to: P(6.45, STOP_T), text: 'A hash of the address says the line lives in L3 slice 1, so the request rides the ring there.', dwell: 0.4 },
    { to: P(6.45, 4.5, 0.12), text: 'L3 slice 1 checks its tags: a miss. The data is not on the die at all.', dwell: 1.2 },
    { to: P(6.45, TOP), text: 'The request returns to the ring, now bound for the memory controller.', dwell: 0.3 },
    { to: P(2.25, TOP), text: 'Along the ring to the system agent.', dwell: 0.3 },
    { to: P(1.7, 2.0, 0.12), text: 'The memory controller turns it into DDR4 commands: ACTIVATE the row, then READ. (This is where RAM-3D takes over.)', dwell: 1.4 },
    { to: P(0.35, 2.0, 0.12), text: 'Out through the DDR PHY to your RAM module. About 100 ns later, a 64-byte burst arrives back.', badge: 'Typical', dwell: 1.8 },
    { to: P(2.25, TOP), text: 'The 64-byte line comes back onto the ring...', dwell: 0.3 },
    { to: P(6.45, STOP_T), text: '...a copy is placed in L3 slice 1 for next time...', dwell: 0.5 },
    { to: P(6.45, BOT), text: '...and the line travels on to Core 2.', dwell: 0 },
    { to: P(4.0, BOT), text: '...and the line travels on to Core 2.', dwell: 0 },
    { to: P(4.0, STOP_B), text: '...and the line travels on to Core 2.', dwell: 0.2 },
    { to: P(4.0, 8.6, 0.12), text: 'Core 2 fills its L1 and L2 and continues. Total: roughly 400 clock cycles at 4.2 GHz, about 100 ns. Meanwhile its other thread, and the out-of-order engine, kept working.', badge: 'Typical', dwell: 2.6 },
  ];

  const level = {
    key: 'die', group, parts, frameScale: 0.88, viewDir: new THREE.Vector3(0.0, 1.25, 0.95),
    update(dt) {
      if (!playing && !demo) return false;
      if (playing) {
        for (const f of flows) f.t += f.dir * f.speed * dt * (demo ? 0.35 : 1);
        placeDots();
      }
      if (demo) stepDemo(dt);
      return true;
    },
    act(id, ui) {
      if (id === 'pause') { playing = !playing; ui.toast(playing ? 'Ring traffic resumed.' : 'Ring traffic paused.'); return; }
      if (id === 'demo') {
        ui.setExplode(0);
        probe.position.copy(route[0].to);
        probe.visible = true;
        demo = { i: 0, from: route[0].to.clone(), k: 1, wait: route[0].dwell, ui };
        say(0);
      }
    },
    stop() { demo = null; probe.visible = false; },
  };

  // Captions: consecutive steps that share a text count as one step.
  const texts = [...new Set(route.map((r) => r.text))];
  function say(i) { const r = route[i]; demo.ui.caption(texts.indexOf(r.text) + 1, texts.length, r.text, r.badge); }

  function stepDemo(dt) {
    if (demo.wait > 0) { demo.wait -= dt; return; }
    const next = route[demo.i + 1];
    if (!next) { demo.ui.caption(0); level.stop(); return; }
    const dist = demo.from.distanceTo(next.to);
    demo.k = Math.min(1, (demo.k >= 1 ? 0 : demo.k) + (dt * 3.2) / Math.max(dist, 0.3));
    probe.position.lerpVectors(demo.from, next.to, demo.k);
    if (demo.k >= 1) {
      demo.i++; demo.from.copy(next.to); demo.wait = next.dwell;
      say(demo.i);
    }
  }

  return level;
}

// The execution units as small raised tiles on the graphics block (instanced).
function addEUs(block, b, fusing) {
  const w = b.x1 - b.x0, h = b.z1 - b.z0;
  const on = [], off = [];
  for (const ss of gpuSubslices(fusing, b)) for (const e of ss.eus) {
    (ss.off ? off : on).push([e.x + e.w / 2 - w / 2, BLOCK_T / 2 + 0.03, e.y + e.h / 2 - h / 2]);
  }
  const e0 = gpuSubslices(fusing, b)[0].eus[0];
  const geo = new THREE.BoxGeometry(e0.w, 0.06, e0.h);
  block.add(instanced(geo, new THREE.MeshStandardMaterial({ color: 0xa58bea, roughness: 0.4, emissive: 0x2a1a55 }), on));
  if (off.length) block.add(instanced(geo, new THREE.MeshStandardMaterial({ color: 0x2c2443, roughness: 0.7 }), off));
}
