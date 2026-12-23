// A half-size solderless breadboard (400 tie points). Typical: 82 × 55 × 8.5 mm, ABS body, 2.54 mm grid,
// 30 columns of two five-hole strips (rows a–e and f–j) with a channel between them, and two power
// rails on each long side. Units: millimetres; y = 0 is the board's top face.
import * as THREE from 'three';
import { boxWithFaces } from './common.js';
import { mmTexture } from '../util/textures.js';

export const BB = { w: 82, d: 55, h: 8.5, p: 2.54, cols: 30 };
// x of column c (1…30); z of row r ('a'…'j'): a is nearest you (+z).
export const colX = (c) => -BB.w / 2 + 4.3 + (c - 1) * BB.p;
export const rowZ = (r) => { const i = 'abcdefghij'.indexOf(r); return i < 5 ? 3.81 + (4 - i) * BB.p : -3.81 - (i - 5) * BB.p; };
export const hole = (c, r) => new THREE.Vector3(colX(c), 0, rowZ(r));

export function buildBreadboard() {
  const g = new THREE.Group();
  const tex = mmTexture(BB.w, BB.d, 14, (ctx, W, H) => {
    ctx.fillStyle = '#eef0f2'; ctx.fillRect(0, 0, W, H);
    // the centre channel
    ctx.fillStyle = '#d4d8dd'; ctx.fillRect(0, H / 2 - 1.2, W, 2.4);
    const zToY = (z) => H / 2 - z;
    for (let c = 1; c <= BB.cols; c++) for (const r of 'abcdefghij') {
      const x = colX(c) + W / 2, y = zToY(rowZ(r));
      ctx.fillStyle = '#3b4048'; ctx.fillRect(x - 0.55, y - 0.55, 1.1, 1.1);
    }
    // power rails: red (+) and blue (−) stripes with groups of five holes
    for (const [z, col] of [[22.9, '#dc2626'], [20.3, '#2563eb'], [-20.3, '#dc2626'], [-22.9, '#2563eb']]) {
      const y = zToY(z);
      ctx.strokeStyle = col; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(3, y + (z > 0 ? 1.5 : -1.5) * (Math.abs(z) > 21 ? 1 : -1)); ctx.lineTo(W - 3, y + (z > 0 ? 1.5 : -1.5) * (Math.abs(z) > 21 ? 1 : -1)); ctx.stroke();
      for (let k = 0; k < 25; k++) { if (k % 6 === 5) continue; const x = 8 + k * BB.p; ctx.fillStyle = '#3b4048'; ctx.fillRect(x - 0.55, y - 0.55, 1.1, 1.1); }
    }
    ctx.fillStyle = '#9aa1ab'; ctx.font = '1.5px DejaVu Sans, sans-serif'; ctx.textAlign = 'center';
    for (const c of [1, 5, 10, 15, 20, 25, 30]) { ctx.fillText(String(c), colX(c) + W / 2, zToY(rowZ('a')) + 2.6); ctx.fillText(String(c), colX(c) + W / 2, zToY(rowZ('j')) - 1.8); }
    for (const r of 'abcdefghij') ctx.fillText(r, 1.6, zToY(rowZ(r)) + 0.5);
  });
  const side = new THREE.MeshStandardMaterial({ color: 0xe2e5e9, roughness: 0.7 });
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 });
  const body = boxWithFaces(BB.w, BB.h, BB.d, side, top, side);
  body.position.y = -BB.h / 2;
  g.add(body);
  g.userData.body = body;
  return g;
}

// One metal spring clip: a strip with five V-shaped jaw pairs, the part that really joins the holes.
// Typical: phosphor bronze or similar copper alloy, often nickel-plated.
export function buildClip(mat) {
  const g = new THREE.Group();
  const m = mat || new THREE.MeshStandardMaterial({ color: 0xc4ccd4, metalness: 1, roughness: 0.3 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 4 * BB.p + 1.6), m); base.position.y = -6.6; g.add(base);
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.6, 1.9), m);
    leaf.position.set(s * 0.55, -3.9, (k - 2) * BB.p); leaf.rotation.z = s * 0.13; g.add(leaf);
  }
  return g;
}
