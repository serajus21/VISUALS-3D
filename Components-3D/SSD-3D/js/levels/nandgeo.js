// Shapes for the string and cell levels: cylindrical layers and word-line plates, each with
// one quarter cut away (the quarter facing +x, +z) so the layers inside can be seen.
import * as THREE from 'three';

// An annulus from r0 to r1, three-quarters round, height h, standing on y = 0.
export function sector(r0, r1, h, mat, seg = 40) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, Math.PI / 2, Math.PI * 2, false);
  if (r0 > 0) { s.lineTo(r0, 0); s.absarc(0, 0, r0, Math.PI * 2, Math.PI / 2, true); }
  else s.lineTo(0, 0);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: seg });
  g.rotateX(Math.PI / 2);      // shape y -> world z; extrusion -> world -y
  g.translate(0, h, 0);
  return new THREE.Mesh(g, mat);
}

// A square word-line plate of side `size` with a round hole of radius r, the same quarter cut away.
export function plate(size, r, h, mat) {
  const a = size / 2;
  const s = new THREE.Shape();
  s.moveTo(-a, -a); s.lineTo(a, -a); s.lineTo(a, 0); s.lineTo(r, 0);
  s.absarc(0, 0, r, 0, Math.PI / 2, true);
  s.lineTo(0, a); s.lineTo(-a, a); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 40 });
  g.rotateX(Math.PI / 2);
  g.translate(0, h, 0);
  return new THREE.Mesh(g, mat);
}

// Radii (nm) of the layers in the hole, from the centre outwards. Typical orders of magnitude;
// makers do not publish exact values (Illustrative).
export const RAD = {
  core: 15, channel: 25, tunnel: 31,
  fg: { store: 48, ipd: 55, hole: 55 },       // floating gate: a polysilicon ring recessed into each word line
  ct: { store: 38, block: 46, hole: 46 },     // charge trap: continuous silicon nitride film
};
export const WLT = 30, OXT = 25, PITCH = WLT + OXT, PLATE = 210;

export const LMAT = {
  core: () => new THREE.MeshStandardMaterial({ color: 0xdbe7f3, roughness: 0.6, side: THREE.DoubleSide }),
  channel: () => new THREE.MeshStandardMaterial({ color: 0xc9a46a, roughness: 0.5, side: THREE.DoubleSide, emissive: 0x000000 }),
  tunnel: () => new THREE.MeshStandardMaterial({ color: 0x9ad1f5, roughness: 0.3, transparent: true, opacity: 0.75, side: THREE.DoubleSide }),
  fg: () => new THREE.MeshStandardMaterial({ color: 0x8a6d3b, roughness: 0.45, metalness: 0.2, side: THREE.DoubleSide, emissive: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }),
  ct: () => new THREE.MeshStandardMaterial({ color: 0x5e7d5a, roughness: 0.45, side: THREE.DoubleSide, emissive: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }),
  ipd: () => new THREE.MeshStandardMaterial({ color: 0xe9d8a6, roughness: 0.4, side: THREE.DoubleSide }),
  wl: () => new THREE.MeshStandardMaterial({ color: 0x8d94a3, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide, emissive: 0x000000 }),
  oxide: () => new THREE.MeshStandardMaterial({ color: 0x9fb4c8, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
  sel: () => new THREE.MeshStandardMaterial({ color: 0xa78bfa, metalness: 0.4, roughness: 0.4, side: THREE.DoubleSide, emissive: 0x000000 }),
};

// A random point inside a three-quarter annulus (for drawing electrons).
export function pointIn(r0, r1, y0, y1, rand) {
  const a = Math.PI / 2 + rand() * Math.PI * 1.5;
  const r = r0 + (r1 - r0) * (0.15 + 0.7 * rand());
  // matches sector(): shape (x, y) -> world (x, z) with z = y
  return new THREE.Vector3(Math.cos(a) * r, y0 + (y1 - y0) * (0.15 + 0.7 * rand()), Math.sin(a) * r);
}
