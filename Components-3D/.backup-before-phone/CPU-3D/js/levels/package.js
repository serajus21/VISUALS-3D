// Level 0: the processor package (FCBGA1449), opened up.
// Local axes: x along the 45.5 mm side, z along the 25 mm side, y up.
// y = 0 is the top surface of the substrate.
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces, instanced } from './common.js';
import { PKG, DIES } from '../data/tgl.js';
import { floorplanTexture, substrateTopTexture, layerTexture } from '../util/textures.js';

// 1449 ball positions: complete rings around the edge, then a central island
// for power and ground. The count is Intel's; the arrangement is Illustrative.
export function ballGrid(total = 1449) {
  const p = PKG.ballPitch;
  const nx = Math.floor((PKG.x - 1.4) / p) + 1, nz = Math.floor((PKG.z - 1.4) / p) + 1;
  const at = (i, j) => [(i - (nx - 1) / 2) * p, (j - (nz - 1) / 2) * p];
  const out = [];
  let ring = 0;
  for (;;) {
    const n = 2 * (nx - 2 * ring) + 2 * (nz - 2 * ring) - 4;
    if (out.length + n > total || ring > 6) break;
    for (let i = ring; i < nx - ring; i++) for (let j = ring; j < nz - ring; j++) {
      if (i === ring || i === nx - 1 - ring || j === ring || j === nz - 1 - ring) out.push(at(i, j));
    }
    ring++;
  }
  // Central island under the CPU die, filled row by row until the total is reached.
  const left = total - out.length;
  const cols = Math.ceil(Math.sqrt(left * 1.3));
  const i0 = Math.round((DIES.cpu.cx) / p + (nx - 1) / 2 - cols / 2);
  const rows = Math.ceil(left / cols);
  const j0 = Math.round((nz - rows) / 2);
  for (let k = 0; k < left; k++) out.push(at(i0 + (k % cols), j0 + Math.floor(k / cols)));
  return out;
}

function dieGroup(d, faceTex, isCpu) {
  const g = new THREE.Group();
  // The die is face down: circuits on the bottom (meeting the bumps), plain silicon on top.
  const back = new THREE.Mesh(new THREE.BoxGeometry(d.x, d.t - 0.02, d.z), MAT.silicon());
  back.position.y = 0.01 + (d.t - 0.02) / 2;
  back.userData.isShell = true;
  const faceMat = faceTex ? MAT.textured(faceTex, { roughness: 0.4, metalness: 0.15 }) : new THREE.MeshStandardMaterial({ color: 0x4a5866, roughness: 0.45, metalness: 0.3 });
  const edge = new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.5 });
  // Seen from above through the silicon (X-ray), the circuit appears mirror-reversed.
  let topMat = faceMat;
  if (faceTex) {
    const mir = faceTex.clone();
    mir.wrapS = THREE.RepeatWrapping; mir.repeat.x = -1; mir.offset.x = 1; mir.needsUpdate = true;
    topMat = MAT.textured(mir, { roughness: 0.4, metalness: 0.15 });
  }
  const face = boxWithFaces(d.x, 0.02, d.z, edge, topMat, faceMat);
  face.position.y = 0.01;
  g.add(back, face);
  if (!isCpu) back.material.color.set(0x7d8794);
  return g;
}

export function buildPackage(fusing) {
  const group = new THREE.Group();
  const parts = [];
  const { x: PX, z: PZ } = PKG;
  const T1 = PKG.subTop, T2 = PKG.subCore, T3 = PKG.subBottom;

  // ----- Substrate: three slabs that separate when exploded -----
  const topTex = substrateTopTexture(PKG, DIES);
  const top = boxWithFaces(PX, T1, PZ, MAT.fr4Edge(), MAT.textured(topTex, { roughness: 0.55 }), MAT.textured(layerTexture(PKG, 'signal')));
  top.position.y = -T1 / 2;
  group.add(top);
  parts.push(makePart(top, { id: 'subTop', info: 'subTop', name: 'Substrate: top layers', labelMinExplode: 0.3, labelAnchor: new THREE.Vector3(PX / 2 - 3, 0, PZ / 2 - 2), explode: new THREE.Vector3(0, 0, 0) }));

  const core = boxWithFaces(PX, T2, PZ, new THREE.MeshStandardMaterial({ color: 0x6b4c2a, roughness: 0.8 }), MAT.textured(layerTexture(PKG, 'core'), { roughness: 0.8 }));
  core.position.y = -T1 - T2 / 2;
  group.add(core);
  parts.push(makePart(core, { id: 'subCore', info: 'subCore', name: 'Substrate: core', labelMinExplode: 0.3, labelAnchor: new THREE.Vector3(PX / 2 - 3, 0, PZ / 2 - 2), explode: new THREE.Vector3(0, -3.5, 0) }));

  const bot = boxWithFaces(PX, T3, PZ, MAT.fr4Edge(), MAT.textured(layerTexture(PKG, 'signal')), MAT.substrate());
  bot.position.y = -T1 - T2 - T3 / 2;
  group.add(bot);
  parts.push(makePart(bot, { id: 'subBottom', info: 'subBottom', name: 'Substrate: bottom layers', labelMinExplode: 0.3, labelAnchor: new THREE.Vector3(PX / 2 - 3, 0, PZ / 2 - 2), explode: new THREE.Vector3(0, -7.0, 0) }));

  // ----- Dies, bumps and underfill -----
  const bumpGeo = new THREE.CylinderGeometry(0.06, 0.06, PKG.bumpH, 8);
  const ufMat = new THREE.MeshStandardMaterial({ color: 0xd8b060, roughness: 0.5, transparent: true, opacity: 0.55, depthWrite: false });
  for (const [key, d] of Object.entries(DIES)) {
    const isCpu = key === 'cpu';
    const lift = isCpu ? 13 : 9;

    const bpos = [];
    for (let x = -d.x / 2 + 0.15; x < d.x / 2; x += 0.3) for (let z = -d.z / 2 + 0.15; z < d.z / 2; z += 0.3) bpos.push([x, 0, z]);
    const bumps = instanced(bumpGeo, MAT.solder(), bpos);
    bumps.position.set(d.cx, PKG.bumpH / 2, d.cz);
    group.add(bumps);
    parts.push(makePart(bumps, { id: `bumps-${key}`, info: 'bumps', name: isCpu ? 'Bumps (CPU)' : 'Bumps (PCH)', label: isCpu, labelMinExplode: 0.3, labelAnchor: new THREE.Vector3(d.x / 2 - 0.2, 0, d.z / 2 - 0.2), explode: new THREE.Vector3(0, lift * 0.38, 0) }));

    const uf = new THREE.Mesh(new THREE.BoxGeometry(d.x + 0.5, PKG.bumpH, d.z + 0.5), ufMat);
    uf.position.set(d.cx, PKG.bumpH / 2, d.cz);
    uf.renderOrder = 2;
    group.add(uf);
    parts.push(makePart(uf, { id: `uf-${key}`, info: 'underfill', name: 'Underfill', label: isCpu, labelMinExplode: 0.3, labelAnchor: new THREE.Vector3(-d.x / 2 - 0.25, 0, d.z / 2 + 0.25), explode: new THREE.Vector3(0, lift * 0.16, 0) }));

    const die = dieGroup(d, isCpu ? floorplanTexture(fusing) : null, isCpu);
    die.position.set(d.cx, PKG.bumpH, d.cz);
    die.userData.shell = false;
    group.add(die);
    parts.push(makePart(die, { id: `${key}Die`, info: `${key}Die`, name: isCpu ? 'CPU die' : 'PCH die', drill: isCpu ? 'die' : null, explode: new THREE.Vector3(0, lift * 0.62, 0) }));
  }

  // ----- Capacitors on top (die side) -----
  const capGeo = new THREE.BoxGeometry(1.0, 0.5, 0.5);
  const capPos = [];
  const c = DIES.cpu, p = DIES.pch;
  for (let i = 0; i < 9; i++) { capPos.push([c.cx - c.x / 2 + 0.9 + i * 1.5, 0.25, c.cz - c.z / 2 - 1.4]); capPos.push([c.cx - c.x / 2 + 0.9 + i * 1.5, 0.25, c.cz + c.z / 2 + 1.4]); }
  for (let i = 0; i < 5; i++) { capPos.push([c.cx + c.x / 2 + 1.6, 0.25, c.cz - 3.6 + i * 1.8]); capPos.push([c.cx - c.x / 2 - 1.6, 0.25, c.cz - 3.6 + i * 1.8]); }
  for (let i = 0; i < 4; i++) { capPos.push([p.cx - 2.4 + i * 1.6, 0.25, p.cz - p.z / 2 - 1.2]); capPos.push([p.cx - 2.4 + i * 1.6, 0.25, p.cz + p.z / 2 + 1.2]); }
  const caps = capGroup(capGeo, capPos);
  group.add(caps);
  parts.push(makePart(caps, { id: 'dieCaps', info: 'dieCaps', name: 'Capacitors (die side)', labelMinExplode: 0.3, labelAnchor: new THREE.Vector3(capPos[capPos.length - 10][0], 0.3, capPos[capPos.length - 10][2]), explode: new THREE.Vector3(0, 1.5, 0) }));

  // ----- Solder balls and land-side capacitors (underneath) -----
  const yBottom = -T1 - T2 - T3;
  const grid = ballGrid(1449);
  const f = grid.reduce((a, b) => (b[0] + b[1] > a[0] + a[1] ? b : a));
  const front = new THREE.Vector3(f[0], 0, f[1]);
  const balls = instanced(new THREE.SphereGeometry(PKG.ballR, 10, 8), MAT.solder(), grid.map(([x, z]) => [x, 0, z]), [1, 0.75, 1]);
  balls.position.y = yBottom - PKG.ballR * 0.7;
  balls.userData.count = grid.length;
  group.add(balls);
  parts.push(makePart(balls, { id: 'balls', info: 'balls', name: `Solder balls (${grid.length})`, labelMinExplode: 0.3, labelAnchor: front, explode: new THREE.Vector3(0, -11, 0) }));

  const lsPos = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) lsPos.push([p.cx - 3 + i * 1.2, yBottom - 0.25, p.cz - 1.5 + j * 1.5]);
  const lsc = capGroup(capGeo, lsPos);
  group.add(lsc);
  parts.push(makePart(lsc, { id: 'landCaps', info: 'landCaps', name: 'Land-side capacitors', labelMinExplode: 0.3, explode: new THREE.Vector3(0, -7.8, 0) }));

  return { key: 'package', group, parts, frameScale: 1.2, viewDir: new THREE.Vector3(0.6, 0.75, 0.95) };
}

function capGroup(geo, pos) {
  const g = new THREE.Group();
  g.add(instanced(geo, MAT.capBody(), pos, [0.6, 1, 1]));
  g.add(instanced(geo, MAT.capEnd(), pos.map(([x, y, z]) => [x - 0.4, y, z]), [0.2, 1.02, 1.02]));
  g.add(instanced(geo, MAT.capEnd(), pos.map(([x, y, z]) => [x + 0.4, y, z]), [0.2, 1.02, 1.02]));
  return g;
}
