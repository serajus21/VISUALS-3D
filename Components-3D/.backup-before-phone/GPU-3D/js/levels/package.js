// Level 1: the GP108 package (FCBGA-595), opened up.
// Local axes: x and z across the 23 x 23 mm substrate (outline Illustrative), y up;
// y = 0 is the top surface of the substrate.
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces, instanced } from './common.js';
import { PKG, DIE, GPU } from '../data/gp108.js';
import { floorplanTexture, substrateTexture } from '../util/textures.js';

// 595 ball positions: complete rings round the edge, then a central island for power
// and ground. The count is Typical (TechPowerUp); the arrangement is Illustrative.
export function ballGrid(total = GPU.balls) {
  const p = PKG.ballPitch;
  const n = Math.floor((PKG.x - 1.2) / p) + 1;
  const at = (i, j) => [(i - (n - 1) / 2) * p, (j - (n - 1) / 2) * p];
  const out = [];
  let ring = 0;
  for (;;) {
    const k = 4 * (n - 2 * ring) - 4;
    if (out.length + k > total || ring > 6) break;
    for (let i = ring; i < n - ring; i++) for (let j = ring; j < n - ring; j++) {
      if (i === ring || i === n - 1 - ring || j === ring || j === n - 1 - ring) out.push(at(i, j));
    }
    ring++;
  }
  const left = total - out.length;
  const side = Math.ceil(Math.sqrt(left));
  const i0 = Math.round((n - side) / 2);
  for (let k = 0; k < left; k++) out.push(at(i0 + (k % side), i0 + Math.floor(k / side)));
  return out;
}

export function buildPackage() {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const T = PKG.sub;

  // ----- Substrate -----
  const sub = boxWithFaces(PKG.x, T, PKG.z, MAT.fr4Edge(), MAT.textured(substrateTexture(false), { roughness: 0.55 }), MAT.textured(substrateTexture(true), { roughness: 0.6 }));
  sub.position.y = -T / 2;
  add(sub, { id: 'substrate', info: 'substrate', name: 'Substrate', labelAnchor: new THREE.Vector3(PKG.x / 2 - 2, 0, PKG.z / 2 - 1.5) });

  // ----- Bumps, underfill, die -----
  const bpos = [];
  for (let x = -DIE.x / 2 + 0.15; x < DIE.x / 2; x += 0.3) for (let z = -DIE.z / 2 + 0.15; z < DIE.z / 2; z += 0.3) bpos.push([x, 0, z]);
  const bumps = instanced(new THREE.CylinderGeometry(0.06, 0.06, PKG.bumpH, 8), MAT.solder(), bpos);
  bumps.position.y = PKG.bumpH / 2;
  add(bumps, { id: 'bumps', info: 'bumps', name: 'Bumps', labelMinExplode: 0.3, labelAnchor: new THREE.Vector3(DIE.x / 2 - 0.2, 0, DIE.z / 2 - 0.2), explode: new THREE.Vector3(0, 3.0, 0) });

  const uf = new THREE.Mesh(new THREE.BoxGeometry(DIE.x + 0.5, PKG.bumpH, DIE.z + 0.5), new THREE.MeshStandardMaterial({ color: 0xd8b060, roughness: 0.5, transparent: true, opacity: 0.55, depthWrite: false }));
  uf.position.y = PKG.bumpH / 2; uf.renderOrder = 2;
  add(uf, { id: 'underfill', info: 'underfill', name: 'Underfill', labelMinExplode: 0.3, labelAnchor: new THREE.Vector3(-DIE.x / 2 - 0.25, 0, DIE.z / 2 + 0.25), explode: new THREE.Vector3(0, 1.3, 0) });

  // The die is face down: circuits on the bottom (meeting the bumps), plain silicon on top.
  const die = new THREE.Group();
  const back = new THREE.Mesh(new THREE.BoxGeometry(DIE.x, DIE.t - 0.02, DIE.z), MAT.silicon());
  back.position.y = 0.01 + (DIE.t - 0.02) / 2;
  back.userData.isShell = true;
  const faceTex = floorplanTexture();
  const mir = faceTex.clone();                        // seen through the silicon, mirror-reversed
  mir.wrapS = THREE.RepeatWrapping; mir.repeat.x = -1; mir.offset.x = 1; mir.needsUpdate = true;
  const face = boxWithFaces(DIE.x, 0.02, DIE.z, new THREE.MeshStandardMaterial({ color: 0x2a3138 }), MAT.textured(mir, { roughness: 0.4, metalness: 0.15 }), MAT.textured(faceTex, { roughness: 0.4, metalness: 0.15 }));
  face.position.y = 0.01;
  die.add(back, face);
  die.position.y = PKG.bumpH;
  add(die, { id: 'die', info: 'die', name: 'GP108 die', drill: 'die', explode: new THREE.Vector3(0, 5.5, 0) });

  // ----- Capacitors round the die -----
  const capGeo = new THREE.BoxGeometry(1.0, 0.5, 0.5);
  const cp = [];
  for (let i = 0; i < 6; i++) { cp.push([-5 + i * 2, 0.25, -6.4], [-5 + i * 2, 0.25, 6.4]); }
  for (let i = 0; i < 5; i++) { cp.push([-6.6, 0.25, -4 + i * 2], [6.6, 0.25, -4 + i * 2]); }
  const caps = new THREE.Group();
  caps.add(instanced(capGeo, MAT.capBody(), cp, [0.6, 1, 1]));
  caps.add(instanced(capGeo, MAT.capEnd(), cp.map(([x, y, z]) => [x - 0.4, y, z]), [0.2, 1.02, 1.02]));
  caps.add(instanced(capGeo, MAT.capEnd(), cp.map(([x, y, z]) => [x + 0.4, y, z]), [0.2, 1.02, 1.02]));
  add(caps, { id: 'pkgCaps', info: 'pkgCaps', name: 'Capacitors', labelMinExplode: 0.3, labelAnchor: new THREE.Vector3(5, 0.5, 6.4), explode: new THREE.Vector3(0, 1.0, 0) });

  // ----- Solder balls underneath -----
  const grid = ballGrid();
  const f = grid.reduce((a, b) => (b[0] + b[1] > a[0] + a[1] ? b : a));
  const balls = instanced(new THREE.SphereGeometry(PKG.ballR, 10, 8), MAT.solder(), grid.map(([x, z]) => [x, 0, z]), [1, 0.8, 1]);
  balls.position.y = -T - PKG.ballR * 0.75;
  add(balls, { id: 'balls', info: 'balls', name: `Solder balls (${grid.length})`, labelMinExplode: 0.3, labelAnchor: new THREE.Vector3(f[0], 0, f[1]), explode: new THREE.Vector3(0, -4.5, 0) });

  return { key: 'package', group, parts, frameScale: 1.3, viewDir: new THREE.Vector3(0.6, 0.75, 0.95) };
}
