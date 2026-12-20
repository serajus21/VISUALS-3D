// Level 4: a corner of one mat, 16 wordlines × 16 bitlines (of 512 × 1,024), with an
// animated ACTIVATE → READ → PRECHARGE. Units: nanometres (unitMm = 1e-6).
// Layout and spacing are Illustrative; the open-bitline arrangement is Typical of 6F² DRAM.
import * as THREE from 'three';
import { makePart, instanced } from './common.js';
import { PHYS, readState } from '../data/physics.js';

const NW = 16, NB = 16, P = 40;          // wordlines, bitlines, drawn pitch (nm)
const CAP_H = 150, CAP_R = 8;            // capacitor drawn height and radius (nm)
const SA_Z = (NW / 2) * P + 50;          // sense-amplifier rows, either end

const wx = (j) => (j - (NB - 1) / 2) * P;  // bitline j along x
const wz = (i) => (i - (NW - 1) / 2) * P;  // wordline i along z

const C_LOW = new THREE.Color('#1e3a8a'), C_MID = new THREE.Color('#38bdf8'), C_HIGH = new THREE.Color('#f0fdff');
function voltColor(v, out) { // 0 V dark blue, 0.55 V sky, 1.1 V near white
  const x = Math.max(0, Math.min(1, v / PHYS.VARRAY));
  return x < 0.5 ? out.copy(C_LOW).lerp(C_MID, x * 2) : out.copy(C_MID).lerp(C_HIGH, (x - 0.5) * 2);
}
const C_ONE = new THREE.Color('#fb923c'), C_ZERO = new THREE.Color('#3b82f6'), C_HALF = new THREE.Color('#64748b');
function cellColor(v, out) { // charge relative to the half-level: orange (+) or blue (−)
  const d = (v - PHYS.VH) / PHYS.VH;
  return d >= 0 ? out.copy(C_HALF).lerp(C_ONE, d) : out.copy(C_HALF).lerp(C_ZERO, -d);
}

export function buildSubarray() {
  const group = new THREE.Group();
  const parts = [];
  const bits = Array.from({ length: NW }, () => Array.from({ length: NB }, () => (Math.random() < 0.5 ? 1 : 0)));

  // ----- Silicon (translucent, so the buried wordlines show) -----
  const si = new THREE.Mesh(new THREE.BoxGeometry(NB * P + 140, 40, 2 * SA_Z + 80),
    new THREE.MeshStandardMaterial({ color: 0x5b6577, roughness: 0.6, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false }));
  si.position.y = -20;
  si.userData.shell = true;
  group.add(si);
  parts.push(makePart(si, { id: 'si', info: 'si', name: 'Silicon', label: false, explode: new THREE.Vector3(0, -60, 0) }));

  // ----- Buried wordlines (along x) -----
  const wlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.5 });
  const wls = instanced(new THREE.BoxGeometry(NB * P + 20, 12, 14), wlMat, Array.from({ length: NW }, (_, i) => [10, 0, wz(i)]));
  wls.position.y = -10;
  group.add(wls);
  parts.push(makePart(wls, { id: 'wl', info: 'wl', name: 'Wordlines (buried)', explode: new THREE.Vector3(0, -30, 0),
    describe: (i) => `Wordline ${i}`, labelAnchor: new THREE.Vector3(wx(NB - 1) + 20, 0, wz(NW - 1)) }));

  // ----- Sub-wordline drivers (left end of each wordline) -----
  const swd = instanced(new THREE.BoxGeometry(34, 16, 26), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.5 }),
    Array.from({ length: NW }, (_, i) => [wx(0) - 60, 0, wz(i)]));
  swd.position.y = -6;
  group.add(swd);
  parts.push(makePart(swd, { id: 'swd', info: 'swd', name: 'Sub-wordline drivers', explode: new THREE.Vector3(-80, 0, 0) }));

  // ----- Bitlines (along z); even ones go to the far sense amplifiers, odd ones to the near -----
  const blMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.6 });
  const bls = instanced(new THREE.BoxGeometry(10, 8, 2 * SA_Z - 30), blMat, Array.from({ length: NB }, (_, j) => [wx(j), 0, 0]));
  bls.position.y = 12;
  group.add(bls);
  parts.push(makePart(bls, { id: 'bl', info: 'bl', name: 'Bitlines', explode: new THREE.Vector3(0, 30, 0),
    describe: (j) => `Bitline ${j}: to the sense amplifier at the ${j % 2 ? 'near' : 'far'} end`,
    labelAnchor: new THREE.Vector3(wx(0), 0, wz(NW - 1) + 40) }));

  // ----- Reference bitlines from the neighbouring mats (open-bitline arrangement) -----
  const refPos = Array.from({ length: NB }, (_, j) => [wx(j), 0, (j % 2 ? 1 : -1) * (SA_Z + 115)]);
  const refs = instanced(new THREE.BoxGeometry(10, 8, 190), blMat.clone(), refPos);
  refs.position.y = 12;
  group.add(refs);
  parts.push(makePart(refs, { id: 'ref', info: 'ref', name: 'Reference bitlines (next mat)', explode: new THREE.Vector3(0, 30, 0),
    labelAnchor: new THREE.Vector3(wx(NB - 1), 0, -(SA_Z + 160)) }));

  // ----- Sense amplifiers -----
  const saPos = Array.from({ length: NB }, (_, j) => [wx(j), 0, (j % 2 ? 1 : -1) * SA_Z]);
  const saMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.2 });
  const sas = instanced(new THREE.BoxGeometry(30, 22, 40), saMat, saPos);
  sas.position.y = 12;
  group.add(sas);
  parts.push(makePart(sas, { id: 'sa', info: 'saCircuit', name: 'Sense amplifiers', explode: new THREE.Vector3(0, 60, 0),
    describe: (j) => `Sense amplifier of bitline ${j}` }));

  // ----- Storage-node contacts and capacitors -----
  const capPos = [], sncPos = [];
  for (let i = 0; i < NW; i++) for (let j = 0; j < NB; j++) {
    capPos.push([wx(j) + 18, 0, wz(i)]);
    sncPos.push([wx(j) + 18, 0, wz(i)]);
  }
  const snc = instanced(new THREE.CylinderGeometry(5, 5, 24, 8), new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.7, roughness: 0.3 }), sncPos);
  snc.position.y = 8;
  group.add(snc);
  const capMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.3 });
  const caps = instanced(new THREE.CylinderGeometry(CAP_R, CAP_R, CAP_H, 14), capMat, capPos);
  caps.position.y = 20 + CAP_H / 2;
  group.add(caps);
  parts.push(makePart(caps, { id: 'caps', info: 'capArray', name: 'Storage capacitors', drill: 'cell', explode: new THREE.Vector3(0, 120, 0),
    describe: (n) => { const i = Math.floor(n / NB), j = n % NB; return `Cell: wordline ${i}, bitline ${j}, stores ${bits[i][j]}`; } }));
  parts.push(makePart(snc, { id: 'snc', info: 'snc', name: 'Storage-node contacts', label: false, explode: new THREE.Vector3(0, 60, 0) }));

  // ----- Local I/O lines along each sense-amplifier row -----
  const lioMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0e7490, emissiveIntensity: 0.4, roughness: 0.4 });
  const lio = new THREE.Group();
  for (const s of [-1, 1]) for (const o of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(NB * P + 60, 6, 6), lioMat);
    m.position.set(0, 26, s * SA_Z + o * 12);
    lio.add(m);
  }
  group.add(lio);
  parts.push(makePart(lio, { id: 'lio', info: 'lioPair', name: 'Local I/O lines', explode: new THREE.Vector3(0, 80, 0),
    labelAnchor: new THREE.Vector3(wx(NB - 1) + 40, 26, SA_Z) }));

  // ----- Column select lines, high above the array (one per 4 bitlines here) -----
  const cslMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.4 });
  const cslPos = Array.from({ length: NB / 4 }, (_, k) => [wx(k * 4 + 1.5), 0, 0]);
  const csl = instanced(new THREE.BoxGeometry(14, 8, 2 * SA_Z + 40), cslMat, cslPos);
  csl.position.y = 20 + CAP_H + 40;
  group.add(csl);
  parts.push(makePart(csl, { id: 'csl', info: 'csl', name: 'Column select lines', explode: new THREE.Vector3(0, 160, 0),
    describe: (k) => `Column select ${k}: bitlines ${k * 4} to ${k * 4 + 3}` }));

  // ----- Data particles travelling along the local I/O lines during READ -----
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(7, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), 4);
  dots.raycast = () => {};
  dots.visible = false;
  lio.add(dots);

  // ----- Marker over the selected cell -----
  const marker = new THREE.Mesh(new THREE.TorusGeometry(15, 2.5, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  marker.rotation.x = Math.PI / 2;
  marker.raycast = () => {};
  caps.add(marker);

  // ----- Simulation -----
  const sim = {
    row: 5, col: 6, t: 0, bits,
    colsOfSelect: () => [0, 1, 2, 3].map((q) => Math.floor(sim.col / 4) * 4 + q),
    setTime(t) {
      sim.t = t;
      const c = new THREE.Color(), m = new THREE.Matrix4();
      const states = bits[sim.row].map((b) => readState(t, b));
      // wordlines: the selected one glows with its voltage
      for (let i = 0; i < NW; i++) {
        const v = i === sim.row ? states[0].wl / PHYS.VPP : 0;
        wls.setColorAt(i, c.set(i === sim.row ? '#8a5a12' : '#3a2a10').lerp(new THREE.Color('#ffd060'), v));
      }
      wls.instanceColor.needsUpdate = true;
      for (let j = 0; j < NB; j++) {
        bls.setColorAt(j, voltColor(states[j].bl, c));
        refs.setColorAt(j, voltColor(states[j].ref, c));
        sas.setColorAt(j, c.set(states[j].saOn ? '#4ade80' : '#14532d'));
      }
      bls.instanceColor.needsUpdate = true; refs.instanceColor.needsUpdate = true; sas.instanceColor.needsUpdate = true;
      for (let i = 0; i < NW; i++) for (let j = 0; j < NB; j++) {
        const v = i === sim.row ? states[j].cell : (bits[i][j] ? PHYS.VARRAY : 0);
        caps.setColorAt(i * NB + j, cellColor(v, c));
      }
      caps.instanceColor.needsUpdate = true;
      marker.position.set(wx(sim.col) + 18, CAP_H / 2 + 8, wz(sim.row));
      const sel = Math.floor(sim.col / 4);
      const k = states[0].csl;
      for (let q = 0; q < NB / 4; q++) csl.setColorAt(q, c.set('#3b2a5e').lerp(new THREE.Color('#c084fc'), q === sel ? k : 0));
      csl.instanceColor.needsUpdate = true;
      // data dots slide from the selected amplifiers along the I/O lines
      dots.visible = k > 0.05;
      if (dots.visible) {
        const prog = Math.max(0, Math.min(1, (t - 14.4) / 3.4));
        sim.colsOfSelect().forEach((jj, q) => {
          const z = (jj % 2 ? 1 : -1) * SA_Z;
          const x = wx(jj) + prog * (NB * P / 2 + 60 - wx(jj));
          m.makeTranslation(x, 0, z);
          dots.setMatrixAt(q, m);
          dots.setColorAt(q, c.set(bits[sim.row][jj] ? '#fb923c' : '#3b82f6'));
        });
        dots.instanceMatrix.needsUpdate = true; if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
      }
    },
    randomise() { for (const r of bits) for (let j = 0; j < NB; j++) r[j] = Math.random() < 0.5 ? 1 : 0; sim.setTime(sim.t); },
  };
  // InstancedMesh needs a colour attribute before the first frame
  for (const m of [wls, bls, refs, sas, caps, csl]) m.setColorAt(0, new THREE.Color());
  dots.setColorAt(0, new THREE.Color());
  sim.setTime(0);

  return { key: 'subarray', group, parts, unitMm: 1e-6, frameScale: 0.75, viewDir: new THREE.Vector3(0.6, 0.75, 0.9), sim, NW, NB };
}
