// Level 1: one DRAM package (FBGA), opened up.
// Typical DDR4 construction: the die lies face-down on the substrate; bonding wires pass
// through a slot in the middle of the substrate to bond fingers on its underside, and the
// slot is sealed by a ridge of plastic (the "window mould").
// Local axes: y = 0 is the top surface of the substrate.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makePart, MAT, boxWithFaces, ballPositions, instanced } from './common.js';
import { chipMarkingTexture, dieFaceTexture, substrateBottomTexture } from '../util/textures.js';

const SUB_T = 0.21;   // substrate thickness
const DAF_T = 0.02;   // die-attach film
const DIE_T = 0.10;   // die thickness
const MOULD_H = 0.95; // mould height above the substrate

function rectShape(hx, hz) {
  const s = new THREE.Shape();
  s.moveTo(-hx, -hz); s.lineTo(hx, -hz); s.lineTo(hx, hz); s.lineTo(-hx, hz); s.lineTo(-hx, -hz);
  return s;
}

export function buildPackage(build) {
  const group = new THREE.Group();
  const parts = [];
  const PX = build.pkg.x, PZ = build.pkg.z;
  const DX = build.die.x, DZ = build.die.z;
  const slotLen = PZ - 1.9;

  // ----- Mould compound -----
  const mould = boxWithFaces(PX, MOULD_H, PZ, MAT.mould(), MAT.textured(chipMarkingTexture(build, 0), { roughness: 0.7 }));
  mould.position.y = MOULD_H / 2;
  mould.userData.shell = true;
  group.add(mould);
  parts.push(makePart(mould, { id: 'mould', info: 'mould', name: 'Mould compound', explode: new THREE.Vector3(0, 2.6, 0) }));

  // ----- Die (face down: its circuit side is the bottom face) -----
  const faceTex = dieFaceTexture(build);
  const die = boxWithFaces(DX, DIE_T, DZ, MAT.silicon(), MAT.silicon(), MAT.textured(faceTex, { roughness: 0.35, metalness: 0.2 }));
  die.position.y = DAF_T + DIE_T / 2;
  group.add(die);
  parts.push(makePart(die, { labelMinExplode: 0.3, id: 'die', info: 'die', name: 'Silicon die', drill: 'die', explode: new THREE.Vector3(0, 1.5, 0) }));

  // ----- Die-attach film: two strips either side of the slot -----
  const dafMat = new THREE.MeshStandardMaterial({ color: 0xd9c9a0, roughness: 0.6, transparent: true, opacity: 0.85 });
  const dafW = DX / 2 - 0.6;
  const daf = new THREE.Group();
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(dafW, DAF_T, DZ), dafMat);
    m.position.x = s * (0.6 + dafW / 2);
    daf.add(m);
  }
  daf.position.y = DAF_T / 2;
  group.add(daf);
  parts.push(makePart(daf, { labelMinExplode: 0.3, id: 'daf', info: 'daf', name: 'Die-attach film', explode: new THREE.Vector3(0, 0.75, 0) }));

  // ----- Substrate with a central slot -----
  const shape = rectShape(PX / 2, PZ / 2);
  shape.holes.push(rectShape(0.5, slotLen / 2));
  const subGeo = new THREE.ExtrudeGeometry(shape, { depth: SUB_T, bevelEnabled: false });
  subGeo.rotateX(-Math.PI / 2);
  subGeo.translate(0, -SUB_T, 0); // top surface at y = 0
  const sub = new THREE.Group();
  const subMat = MAT.substrate();
  sub.add(new THREE.Mesh(subGeo, [subMat, MAT.fr4Edge()]));
  const decalTex = substrateBottomTexture(build);
  decalTex.repeat.set(1 / PX, 1 / PZ);
  decalTex.offset.set(0.5, 0.5);
  const decalGeo = new THREE.ShapeGeometry(shape);
  decalGeo.rotateX(Math.PI / 2); // face downwards
  const decal = new THREE.Mesh(decalGeo, MAT.textured(decalTex, { roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1 }));
  decal.position.y = -SUB_T - 0.002;
  sub.add(decal);
  group.add(sub);
  parts.push(makePart(sub, { labelMinExplode: 0.3, id: 'substrate', info: 'substrate', name: 'Package substrate', labelAnchor: new THREE.Vector3(PX / 2, -0.1, PZ / 4), explode: new THREE.Vector3(0, 0, 0) }));

  // ----- Bonding wires: die pads (centre) -> through the slot -> bond fingers underneath -----
  const nPads = 24;
  const kDie = DZ / 10.8, kSub = (PZ / 13.3) * 1.15;
  const tubes = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < nPads; i++) {
      const z0 = -4.6 * kDie + (i * 9.2 * kDie) / (nPads - 1);
      const z1 = -4.6 * kSub + (i * 9.2 * kSub) / (nPads - 1);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.15, DAF_T, z0),
        new THREE.Vector3(s * 0.2, -0.25, z0 + (z1 - z0) * 0.3),
        new THREE.Vector3(s * 0.5, -0.36, z0 + (z1 - z0) * 0.7),
        new THREE.Vector3(s * 0.77, -SUB_T - 0.004, z1),
      ]);
      tubes.push(new THREE.TubeGeometry(curve, 16, 0.0125, 5, false));
    }
  }
  const wires = new THREE.Mesh(mergeGeometries(tubes), MAT.gold());
  group.add(wires);
  parts.push(makePart(wires, { labelMinExplode: 0.3, id: 'wires', info: 'wires', name: 'Bonding wires', explode: new THREE.Vector3(0, 0, 0) }));

  // ----- Window mould: fills the slot and covers the wires underneath -----
  const wm = new THREE.Group();
  const wmMat = MAT.mould();
  const fill = new THREE.Mesh(new THREE.BoxGeometry(0.98, SUB_T, slotLen - 0.02), wmMat);
  fill.position.y = -SUB_T / 2;
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, slotLen + 0.4), wmMat);
  ridge.position.y = -SUB_T - 0.11;
  wm.add(fill, ridge);
  wm.userData.shell = true;
  group.add(wm);
  parts.push(makePart(wm, { labelMinExplode: 0.3, id: 'window', info: 'window', name: 'Window mould', explode: new THREE.Vector3(0, -1.3, 0) }));

  // ----- Solder balls -----
  const pos = ballPositions(build).map(([x, z]) => [x, 0, z]);
  const balls = instanced(new THREE.SphereGeometry(0.225, 14, 10), MAT.solder(), pos, [1, 0.7, 1]);
  balls.position.y = -SUB_T - 0.157;
  group.add(balls);
  parts.push(makePart(balls, { labelMinExplode: 0.3, id: 'balls', info: 'balls', name: 'Solder balls', labelAnchor: new THREE.Vector3(-3.2, 0, -PZ / 3), explode: new THREE.Vector3(0, -2.4, 0) }));

  // Centre the package vertically on the origin, for nicer rotation.
  group.position.y = -0.2;
  return { key: 'package', group, parts, frameScale: 1.15, viewDir: new THREE.Vector3(0.75, 0.45, 0.85) };
}
