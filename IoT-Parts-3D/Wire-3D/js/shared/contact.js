// "The touch": two metal surfaces pressed together, magnified until their roughness shows.
// Shared by the jumper (pin in a breadboard clip) and the USB plug (contact on contact).
// Units: micrometres (1 unit = 1 µm). Shown: a 120 × 120 µm patch of each surface.
//
// Physics (Standard: R. Holm, Electric Contacts, 1958/1967; Bowden and Tabor 1950; Greenwood 1966):
//  - real surfaces touch only at a few peaks ("a-spots"); the real contact area is about F / H
//    (force divided by the softer metal's hardness), far smaller than the apparent area;
//  - current crowding into a circular spot of radius a adds a "constriction resistance" ρ / (2a);
//    n separate spots in a cluster of radius α give about ρ / (2 n a) + ρ / (2 α);
//  - a film (oxide, dirt) on the surfaces adds more; gold does not oxidise, tin does, which is why
//    tin contacts need more force and suffer when they slide back and forth ("fretting").
// The surface heights, the spot count and the hardness values are Illustrative.
import * as THREE from 'three';
import { rng } from '../util/textures.js';

const P = 120, N = 72;   // patch size (µm), grid
export const PLATINGS = {
  gold: { name: 'Gold (hard gold, about 1.5 GPa)', H: 1.5e9, film: 0, color: 0xe5c060 },
  tin: { name: 'Tin (soft, about 0.1 GPa; grows oxide)', H: 0.1e9, film: 2e-3, color: 0xc8cdd4 },
};
export function holm(F, plating, rho = 7e-8, alpha = 40e-6) {
  const pl = PLATINGS[plating];
  const A = F / pl.H;                         // m², real contact area
  const n = Math.max(1, Math.round(4 + 9 * Math.sqrt(F)));
  const a = Math.sqrt(A / n / Math.PI);       // m, one spot's radius
  const R = rho / (2 * n * a) + rho / (2 * alpha) + pl.film / Math.max(0.3, F);
  return { A, n, a, R };
}

function surface(seed, rough) {
  const r = rng(seed);
  const bumps = Array.from({ length: 70 }, () => [r() * P - P / 2, r() * P - P / 2, 4 + r() * 10, (0.4 + r()) * rough]);
  const h = (x, z) => bumps.reduce((s, [bx, bz, w, a]) => s + a * Math.exp(-((x - bx) ** 2 + (z - bz) ** 2) / (w * w)), 0);
  const g = new THREE.PlaneGeometry(P, P, N, N); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, h(pos.getX(i), pos.getZ(i)));
  g.computeVertexNormals();
  return { g, h };
}

// Adds the two surfaces to `group` and returns { set(F, plating) } which moves the upper one down.
export function buildTouch(group, opts = {}) {
  const lower = surface(11, 1.0), upper = surface(29, 1.0);
  const lowM = new THREE.MeshStandardMaterial({ color: opts.lowColor ?? 0xe5c060, metalness: 1, roughness: 0.35, side: THREE.DoubleSide });
  const upM = new THREE.MeshStandardMaterial({ color: opts.upColor ?? 0xb8c0c8, metalness: 1, roughness: 0.35, side: THREE.DoubleSide, transparent: true, opacity: 0.55 });
  const lo = new THREE.Mesh(lower.g, lowM); group.add(lo);
  const upG = upper.g.clone(); upG.scale(1, -1, 1); upG.computeVertexNormals();
  const up = new THREE.Mesh(upG, upM); group.add(up);
  // a little depth under the lower surface and above the upper one, so they read as solid metal
  const slabL = new THREE.Mesh(new THREE.BoxGeometry(P, 14, P), lowM); slabL.position.y = -7.2; group.add(slabL);
  const slabU = new THREE.Mesh(new THREE.BoxGeometry(P, 14, P), upM); group.add(slabU);
  // contact spots (where the gap closes) and current lines converging on them
  const spotM = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  const spots = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), spotM, 400); spots.count = 0; group.add(spots);
  const lineG = new THREE.Group(); group.add(lineG);
  const lineM = new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.8 });
  const o = new THREE.Object3D();
  function set(F, plating) {
    const { n } = holm(F, plating);
    // lower the upper surface until about n regions touch (search on the grid; Illustrative)
    const grid = [];
    for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) { const x = -P / 2 + i * P / 40, z = -P / 2 + j * P / 40; grid.push([x, z, lower.h(x, z) + upper.h(x, z)]); }
    grid.sort((a, b) => b[2] - a[2]);
    // pick separated high points as spots
    const picked = [];
    for (const g of grid) { if (picked.length >= n) break; if (picked.every((p) => Math.hypot(p[0] - g[0], p[1] - g[1]) > 12)) picked.push(g); }
    const sep = picked[picked.length - 1][2] * 0.995;          // distance between the two mean planes
    up.position.y = sep; slabU.position.y = sep + 7.2;
    spots.count = picked.length;
    picked.forEach(([x, z, s], k) => {
      const rr = 1.2 + 2.2 * Math.min(1, (s - sep) / 1.2 + 0.4);
      o.position.set(x, lower.h(x, z) + 0.15, z); o.scale.setScalar(rr); o.updateMatrix(); spots.setMatrixAt(k, o.matrix);
    });
    spots.instanceMatrix.needsUpdate = true;
    lineG.children.forEach((c) => c.geometry.dispose()); lineG.clear();
    picked.slice(0, 14).forEach(([x, z]) => {
      const y = lower.h(x, z);
      for (const s of [-1, 1]) {
        const c = new THREE.CatmullRomCurve3([new THREE.Vector3(x + s * 22, y + 30, z + 10), new THREE.Vector3(x + s * 4, y + 6, z + 2), new THREE.Vector3(x, y, z), new THREE.Vector3(x - s * 4, y - 6, z - 2), new THREE.Vector3(x - s * 22, y - 26, z - 10)]);
        lineG.add(new THREE.Mesh(new THREE.TubeGeometry(c, 24, 0.35, 5), lineM));
      }
    });
    lowM.color.setHex(PLATINGS[plating].color);
    return picked.length;
  }
  return { set, lower: lo, upper: up, slabL, slabU, spots };
}
