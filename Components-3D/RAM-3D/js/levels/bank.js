// Level 3: one bank. Every subarray (mat) is drawn: 256 × 16 for Build A, 128 × 8 for Build B.
// The counts follow from the standard (rows, columns, width); the split into mats of
// 512 wordlines × 1,024 bitlines and the proportions are Illustrative.
// Local axes: x across the bank (along a row), z down the bank (across rows), y up.
import * as THREE from 'three';
import { makePart, instanced } from './common.js';
import { floorplan, GROUP_COLORS } from '../data/floorplan.js';

export const ROWS_PER_SUBARRAY = 512;
export const BITLINES_PER_MAT = 1024;

export function bankGeometry(build) {
  const subarrays = build.rows / ROWS_PER_SUBARRAY;               // 256 or 128
  const mats = (build.columns * build.width) / BITLINES_PER_MAT;   // 16 or 8
  return { subarrays, mats };
}

function noRaycast(o) { o.traverse((c) => { c.raycast = () => {}; }); return o; }

export function buildBank(build, which = { g: 0, b: 0 }) {
  const fp = floorplan(build);
  const k = fp.banks.find((x) => x.g === which.g && x.b === which.b) || fp.banks[0];
  const { subarrays: N, mats: M } = bankGeometry(build);
  const group = new THREE.Group();
  const parts = [];
  const color = GROUP_COLORS[k.g % 4];

  const W = k.w, H = k.h;
  const rowDecW = 0.14, colDecH = 0.12, lioH = 0.05;
  const ax0 = -W / 2 + rowDecW, ax1 = W / 2;
  const az0 = -H / 2, az1 = H / 2 - colDecH - lioH;
  const Aw = ax1 - ax0, Ah = az1 - az0;
  const pitch = Ah / (N + 0.3), saH = 0.3 * pitch, matH = 0.7 * pitch;
  const cPitch = Aw / (M + 0.15), swdW = 0.15 * cPitch, matW = 0.85 * cPitch;
  const matRowZ = (i) => az0 + i * pitch + saH + matH / 2;
  const matColX = (j) => ax0 + j * cPitch + swdW + matW / 2;

  // ----- Mats (subarrays of cells) -----
  const matPos = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) matPos.push([matColX(j), 0, matRowZ(i)]);
  const matGeo = new THREE.BoxGeometry(matW, 0.012, matH);
  const mats = instanced(matGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.25 }), matPos);
  const c1 = new THREE.Color('#8e98ad'), c2 = new THREE.Color('#7f899e');
  for (let n = 0; n < matPos.length; n++) mats.setColorAt(n, (Math.floor(n / M) + n) % 2 ? c1 : c2);
  mats.position.y = 0.006;
  group.add(mats);
  parts.push(makePart(mats, {
    id: 'mats', info: 'mats', name: 'Memory mats (cell arrays)', drill: 'subarray',
    describe: (id) => {
      const i = Math.floor(id / M), j = id % M;
      return `Subarray ${i} of ${N}, mat ${j} of ${M}: rows ${i * 512}–${i * 512 + 511}`;
    },
    labelAnchor: new THREE.Vector3(matColX(Math.floor(M / 2)), 0, matRowZ(Math.floor(N * 0.3))),
  }));

  // ----- Sense-amplifier stripes, between every two subarrays -----
  const saPos = [];
  for (let i = 0; i <= N; i++) saPos.push([ax0 + Aw / 2, 0, az0 + i * pitch + saH / 2]);
  const sa = instanced(new THREE.BoxGeometry(Aw, 0.006, saH), new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45, metalness: 0.2 }), saPos);
  sa.position.y = 0.003;
  group.add(sa);
  parts.push(makePart(sa, {
    id: 'sa', info: 'sa', name: 'Sense-amplifier stripes', explode: new THREE.Vector3(0, 0.12, 0),
    describe: (id) => (id === 0 || id === N ? `Edge stripe ${id}` : `Stripe ${id}: shared by subarrays ${id - 1} and ${id}`),
    labelAnchor: new THREE.Vector3(ax1 - 0.1, 0, az0 + Math.floor(N * 0.55) * pitch),
  }));

  // ----- Sub-wordline driver stripes, between mats -----
  const swdPos = [];
  for (let j = 0; j <= M; j++) swdPos.push([ax0 + j * cPitch + swdW / 2, 0, az0 + Ah / 2]);
  const swd = instanced(new THREE.BoxGeometry(swdW, 0.008, Ah), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.45, metalness: 0.2 }), swdPos);
  swd.position.y = 0.004;
  group.add(swd);
  parts.push(makePart(swd, {
    id: 'swd', info: 'swd', name: 'Sub-wordline drivers', explode: new THREE.Vector3(0, 0.22, 0),
    labelAnchor: new THREE.Vector3(ax0 + Math.floor(M * 0.25) * cPitch, 0, az0 + Ah * 0.15),
  }));

  // ----- Row decoder, along the left side -----
  const rowDec = new THREE.Mesh(new THREE.BoxGeometry(rowDecW - 0.02, 0.02, Ah),
    new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.2 }));
  rowDec.position.set(-W / 2 + rowDecW / 2, 0.01, az0 + Ah / 2);
  group.add(rowDec);
  parts.push(makePart(rowDec, { id: 'rowdec', info: 'rowdec', name: 'Row decoder', explode: new THREE.Vector3(-0.35, 0, 0) }));

  // ----- Local I/O lines and column decoder, along the bottom -----
  const lio = new THREE.Mesh(new THREE.BoxGeometry(Aw, 0.012, lioH - 0.01),
    new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0e7490, emissiveIntensity: 0.5, roughness: 0.4 }));
  lio.position.set(ax0 + Aw / 2, 0.006, az1 + lioH / 2);
  group.add(lio);
  parts.push(makePart(lio, { id: 'lio', info: 'lio', name: 'I/O lines to the bank group', explode: new THREE.Vector3(0, 0, 0.2) }));

  const colDec = new THREE.Mesh(new THREE.BoxGeometry(Aw, 0.02, colDecH - 0.02),
    new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.2 }));
  colDec.position.set(ax0 + Aw / 2, 0.01, H / 2 - colDecH / 2);
  group.add(colDec);
  parts.push(makePart(colDec, { id: 'coldec', info: 'coldec', name: 'Column decoder', explode: new THREE.Vector3(0, 0, 0.4) }));

  // ----- Highlights for "activate a row" (children, so they travel with their parts) -----
  const glow = (c, op) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false });
  const hiRow = noRaycast(new THREE.Mesh(new THREE.BoxGeometry(Aw, 0.004, Math.max(matH * 1.02, 0.018)), glow(0x7dd3fc, 0.6)));
  const hiWl = noRaycast(new THREE.Mesh(new THREE.BoxGeometry(Aw + 0.04, 0.006, Math.max(matH / 512 * 1.6, 0.005)), glow(0xffb020, 1)));
  const hiSa = noRaycast(new THREE.Group());
  for (let s = 0; s < 2; s++) hiSa.add(noRaycast(new THREE.Mesh(new THREE.BoxGeometry(Aw, 0.004, saH * 1.05), glow(0x86efac, 0.95))));
  const hiDec = noRaycast(new THREE.Mesh(new THREE.BoxGeometry(rowDecW - 0.01, 0.006, matH), glow(0xffffff, 0.9)));
  // A beacon above the open row, so it can be found when the whole bank is in view.
  const beacon = noRaycast(new THREE.Group());
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.35, 8), glow(0xffb020, 0.9));
  pole.position.y = 0.175;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.025, 16, 12), glow(0xffd166, 1));
  ball.position.y = 0.36;
  beacon.add(pole, ball); noRaycast(beacon);
  mats.add(hiRow, hiWl, beacon); sa.add(hiSa); rowDec.add(hiDec);
  const his = [hiRow, hiWl, hiSa, hiDec, beacon];
  his.forEach((h) => { h.visible = false; });

  function activateRow(row) {
    const i = Math.floor(row / ROWS_PER_SUBARRAY), w = row % ROWS_PER_SUBARRAY;
    const zRow = matRowZ(i);
    hiRow.position.set(ax0 + Aw / 2, 0.0075, zRow);
    hiWl.position.set(ax0 + Aw / 2, 0.009, zRow - matH / 2 + ((w + 0.5) / ROWS_PER_SUBARRAY) * matH);
    // sense-amp stripes directly above and below subarray i (in the stripes' own frame)
    hiSa.children[0].position.set(ax0 + Aw / 2, 0.004, az0 + i * pitch + saH / 2);
    hiSa.children[1].position.set(ax0 + Aw / 2, 0.004, az0 + (i + 1) * pitch + saH / 2);
    hiDec.position.set(0, 0.012, zRow - (az0 + Ah / 2));
    beacon.position.set(ax0 + 0.03, 0.006, zRow);
    his.forEach((h) => { h.visible = true; });
    return { subarray: i, wordline: w, subarrays: N };
  }
  function clearRow() { his.forEach((h) => { h.visible = false; }); }

  return {
    key: 'bank', group, parts, frameScale: 0.95, viewDir: new THREE.Vector3(0.35, 1.0, 0.75),
    bank: k, activateRow, clearRow, N, M,
  };
}
