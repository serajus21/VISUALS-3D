// Side branch: one GDDR5 chip (8 Gbit, x32), opened up.
// Local axes: x across the 12 mm side, z along the 14 mm side, y up; y = 0 is the substrate's top.
// Package size and ball count Standard (Micron); die size, bank layout and ball map Illustrative.
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces, instanced } from './common.js';
import { mmTexture } from '../util/textures.js';
import { makeFlows } from './die.js';

const PX = 12, PZ = 14, SUB = 0.25, DIE_X = 9.4, DIE_Z = 11.4, DIE_T = 0.12, MOULD = 0.8;

function timingTexture() {
  return mmTexture(18, 7, 70, (ctx, W, H) => {
    ctx.fillStyle = 'rgba(11,18,32,.92)'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 0.03; ctx.strokeRect(0.05, 0.05, W - 0.1, H - 0.1);
    const x0 = 2.6, x1 = W - 0.4, ck = (x1 - x0) / 4; // 4 CK cycles shown
    ctx.font = '0.42px DejaVu Sans, sans-serif'; ctx.fillStyle = '#e2e8f0';
    const wave = (y, period, col, label) => {
      ctx.fillStyle = '#e2e8f0'; ctx.fillText(label, 0.3, y + 0.15);
      ctx.strokeStyle = col; ctx.lineWidth = 0.05; ctx.beginPath();
      let hi = true, x = x0; ctx.moveTo(x, y - 0.35);
      while (x < x1 - 1e-6) { const nx = Math.min(x1, x + period / 2); ctx.lineTo(nx, hi ? y - 0.35 : y + 0.35); hi = !hi; if (nx < x1) ctx.lineTo(nx, hi ? y - 0.35 : y + 0.35); x = nx; }
      ctx.stroke();
    };
    wave(1.2, ck, '#a78bfa', 'CK  1752 MHz');
    wave(2.5, ck / 2, '#c4b5fd', 'WCK 3504 MHz');
    // Command row
    ctx.fillStyle = '#e2e8f0'; ctx.fillText('Command', 0.3, 3.65);
    ctx.fillStyle = '#f2994a'; ctx.fillRect(x0 + 0.05, 3.25, ck - 0.1, 0.55); ctx.fillStyle = '#0b1220'; ctx.fillText('READ', x0 + 0.3, 3.68);
    // DQ: 8 beats over 2 CK cycles, starting at CK 2 (latency shortened, Illustrative)
    ctx.fillStyle = '#e2e8f0'; ctx.fillText('DQ (1 of 32)', 0.3, 4.95);
    const bits = [1, 0, 1, 1, 0, 0, 1, 0];
    for (let i = 0; i < 8; i++) {
      const bx = x0 + 2 * ck + i * ck / 4;
      ctx.fillStyle = i % 2 ? '#0e7490' : '#155e75'; ctx.fillRect(bx + 0.02, 4.55, ck / 4 - 0.04, 0.6);
      ctx.fillStyle = '#e0f2fe'; ctx.fillText(String(bits[i]), bx + ck / 8 - 0.1, 4.98);
    }
    ctx.fillStyle = '#e2e8f0'; ctx.fillText('EDC', 0.3, 6.2);
    ctx.fillStyle = '#22c55e'; ctx.fillRect(x0 + 2 * ck + 0.02, 5.85, 2 * ck - 0.04, 0.5); ctx.fillStyle = '#052e16'; ctx.fillText('CRC-8 of the burst', x0 + 2 * ck + 0.3, 6.22);
    ctx.fillStyle = '#94a3b8'; ctx.font = '0.32px DejaVu Sans, sans-serif';
    ctx.fillText('1 CK cycle = 0.57 ns = 2 WCK cycles = 4 bits per pin. Burst of 8 = 2 CK ≈ 1.14 ns. Read latency shortened (Illustrative).', 0.3, 0.5);
  });
}

export function buildGddr5(variant, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };

  // ----- Substrate and balls -----
  const sub = boxWithFaces(PX, SUB, PZ, MAT.fr4Edge(), MAT.substrate(), MAT.substrate());
  sub.position.y = -SUB / 2;
  add(sub, { id: 'gSub', info: 'gSub', name: 'Substrate', labelAnchor: new THREE.Vector3(PX / 2 - 1, 0, PZ / 2 - 0.5) });
  const bp = [];
  for (let r = 0; r < 17; r++) for (const x of [-4.4, -3.6, -2.8, -2.0, -1.2, 1.2, 2.0, 2.8, 3.6, 4.4]) bp.push([x, 0, (r - 8) * 0.8]);
  const balls = instanced(new THREE.SphereGeometry(0.22, 10, 8), MAT.solder(), bp, [1, 0.8, 1]);
  balls.position.y = -SUB - 0.17;
  add(balls, { id: 'gBalls', info: 'gBalls', name: `Solder balls (${bp.length})`, labelMinExplode: 0.3, labelAnchor: new THREE.Vector3(4.4, 0, 6.4), explode: new THREE.Vector3(0, -2.2, 0) });

  // ----- Die with 16 banks round a central spine -----
  const die = boxWithFaces(DIE_X, DIE_T, DIE_Z, MAT.silicon(), new THREE.MeshStandardMaterial({ color: 0x263040, roughness: 0.5 }), MAT.silicon());
  die.position.y = DIE_T / 2;
  add(die, { id: 'gDie', info: 'gDie', name: 'GDDR5 die', labelAnchor: new THREE.Vector3(-DIE_X / 2, DIE_T, DIE_Z / 2), explode: new THREE.Vector3(0, 1.6, 0) });

  const spine = boxWithFaces(1.1, 0.12, DIE_Z - 0.4, new THREE.MeshStandardMaterial({ color: 0x334155 }), new THREE.MeshStandardMaterial({ color: 0x9fb3c4, roughness: 0.5 }));
  spine.position.y = DIE_T + 0.06;
  add(spine, { id: 'gIO', info: 'gIO', name: 'Interface (CK, WCK, 32 data pins)', labelAnchor: new THREE.Vector3(0, 0.12, DIE_Z / 2 - 0.4), explode: new THREE.Vector3(0, 2.2, 0) });

  const bankTops = [];
  const BGC = ['#2b8cc4', '#2fae66', '#c98a2e', '#7c5cd6'];
  const bankTex = (col) => mmTexture(1.85, 2.55, 120, (ctx, W, H) => {
    ctx.fillStyle = col; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 0.008;
    for (let x = 0; x < W; x += 0.06) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, H - 0.18, W, 0.18); ctx.fillRect(W - 0.12, 0, 0.12, H);
  });
  const bankPos = [];
  for (let bg = 0; bg < 4; bg++) {
    const right = bg >= 2, top = bg % 2 === 0;
    for (let k = 0; k < 4; k++) {
      const col = k % 2, row = Math.floor(k / 2);
      const x = (right ? 0.75 : -4.6) + col * 1.95 + 0.925;
      const z = (top ? -5.55 : 0.15) + row * 2.7 + 1.275;
      const top_ = MAT.textured(bankTex(BGC[bg]), { roughness: 0.45 });
      const m = boxWithFaces(1.85, 0.12, 2.55, new THREE.MeshStandardMaterial({ color: 0x1e293b }), top_);
      m.position.set(x, DIE_T + 0.06, z);
      const bank = bg * 4 + k;
      add(m, { id: `bank${bank}`, info: 'gBank', extra: { bank, bg }, name: `Bank ${bank}`, label: k === 0, labelMinExplode: 0, explode: new THREE.Vector3(0, 2.6 + bg * 0.15, 0) });
      bankTops.push(top_); bankPos.push(new THREE.Vector3(x, DIE_T + 0.2, z));
    }
  }

  // ----- Mould cap (see-through in X-ray) -----
  const mould = new THREE.Mesh(new THREE.BoxGeometry(PX - 0.02, MOULD, PZ - 0.02), new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.72, transparent: true, opacity: 0.93 }));
  mould.position.y = MOULD / 2; mould.userData.isShell = true;
  add(mould, { id: 'gMould', info: 'gMould', name: 'Mould cap', labelAnchor: new THREE.Vector3(PX / 2, MOULD, -PZ / 2 + 1), explode: new THREE.Vector3(17, 3, 0) });
  mould.userData.shell = true;

  // ----- Timing diagram, standing behind the chip -----
  const tp = new THREE.Mesh(new THREE.PlaneGeometry(18, 7), new THREE.MeshBasicMaterial({ map: timingTexture(), transparent: true, side: THREE.DoubleSide }));
  tp.position.set(0, 3.2, -PZ / 2 - 3); tp.rotation.x = -0.75;
  add(tp, { id: 'gTiming', info: 'gTiming', name: 'Timing: CK, WCK, data', labelAnchor: new THREE.Vector3(9, 3.5, 0) });

  // ----- Read walkthrough -----
  const B = 5; // bank 5, group 1
  const bpos = bankPos[B];
  const flows = makeFlows(group, [
    { kind: 'cmd', color: 0xf2994a, n: 4, r: 0.13, path: [new THREE.Vector3(0, -0.6, 3), new THREE.Vector3(0, 0.35, 3), new THREE.Vector3(0, 0.35, bpos.z), bpos.clone()], speed: 0.5 },
    { kind: 'data', color: 0x56ccf2, n: 8, r: 0.13, path: [bpos.clone(), new THREE.Vector3(0, 0.35, bpos.z), new THREE.Vector3(0, 0.35, 0), new THREE.Vector3(-1.6, -0.6, 0)], speed: 0.6 },
    { kind: 'data', color: 0x56ccf2, n: 8, r: 0.13, path: [bpos.clone(), new THREE.Vector3(0, 0.35, bpos.z), new THREE.Vector3(0, 0.35, -1), new THREE.Vector3(1.6, -0.6, -1)], speed: 0.6 },
    { kind: 'crc', color: 0x22c55e, n: 3, r: 0.15, path: [new THREE.Vector3(0, 0.35, -2), new THREE.Vector3(2.8, -0.6, -2)], speed: 0.5 },
  ]);
  let time = 0, walk = null, ui = null;
  const PH = [
    { on: ['cmd'], text: 'ACTIVATE: on the command pins, timed by CK, the GPU names a bank (here bank 5, in bank group 1) and a row. That row of cells is connected to the bank\'s sense amplifiers, exactly as in RAM-3D.', badge: 'Standard' },
    { on: ['cmd'], text: 'READ: some nanoseconds later (tRCD, roughly 10 to 15 ns, Typical) the GPU sends READ with a column address. 256 bits leave the bank at once: this is the 8n prefetch.', badge: 'Standard' },
    { on: ['data'], text: 'The serialisers in the spine send those 256 bits as 8 beats on 32 pins, one beat on each edge of WCK: 8 beats = 4 WCK cycles = 2 CK cycles ≈ 1.14 ns. 32 bytes delivered. See the timing panel.', badge: 'Standard' },
    { on: ['data', 'crc'], text: 'At the same time the chip computes a CRC-8 checksum of the burst and sends it on the EDC pins. If the GPU\'s own CRC differs, it repeats the read.', badge: 'Standard' },
    { on: [], text: 'Each of those bits was a charge on a tiny capacitor, a 1T1C cell, just like DDR4. Press "Open the storage cell in RAM-3D" to see one (run ./run.sh --with-ram).', badge: 'Standard' },
  ];
  const show = () => { ui?.caption(walk.i + 1, PH.length, PH[walk.i].text, PH[walk.i].badge); bankTops.forEach((m, i) => m.emissive.setHex(i === B && walk.i < 3 ? 0x555555 : 0)); };
  flows.step(0, []);

  return {
    key: 'gddr5', group, parts, frameScale: 1.05, viewDir: new THREE.Vector3(0.45, 1.0, 0.9), initialExplode: 0.6,
    update(dt, viewer) {
      if (!walk) return false;
      walk.t += dt; time += dt;
      if (walk.t > 6.5) { walk.t = 0; walk.i++; if (walk.i >= PH.length) { walk = null; mould.visible = true; ui?.caption(0); bankTops.forEach((m) => m.emissive.setHex(0)); flows.step(0, []); viewer.invalidate(); return false; } show(); }
      flows.step(time, PH[walk.i].on);
      viewer.invalidate();
      return true;
    },
    act(id, u) {
      ui = u;
      if (id === 'read') { walk = { i: 0, t: 0 }; u.setExplode(0); mould.visible = false; show(); }
      else if (id === 'cell') window.open(`${location.protocol}//${location.hostname}:8000/`, '_blank');
    },
    stop() { walk = null; mould.visible = true; ui?.caption(0); },
  };
}
