// Level 0: the graphics corner of the motherboard: GPU, its memory, its power stage,
// the PCIe link to the i5 and the heat pipe they share. Traffic is animated as pulses.
// Local axes: x to the right, z towards you, y up; y = 0 is the board's top surface.
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces, instanced } from './common.js';
import { BOARD, PKG, DIE, GDDR, CPUPKG, CPUDIE, PCIE } from '../data/gp108.js';
import { boardTexture, floorplanTexture, mmTexture } from '../util/textures.js';

const COL = { cmd: 0xf2994a, frame: 0xf2c94c, mem: 0x56ccf2, disp: 0xffffff };

function chipTopTexture(lines) {
  return mmTexture(GDDR.x, GDDR.z, 30, (ctx, W, H) => {
    ctx.fillStyle = '#1c1e24'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(210,215,225,.75)'; ctx.font = '1.4px DejaVu Sans Mono, monospace';
    lines.forEach((l, i) => ctx.fillText(l, 1.2, 3 + i * 2));
    ctx.beginPath(); ctx.arc(1.2, H - 1.2, 0.5, 0, 7); ctx.fill();
  });
}

export function buildBoard(variant, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };

  // ----- The motherboard -----
  const BW = BOARD.x1 - BOARD.x0, BH = BOARD.z1 - BOARD.z0;
  const board = boxWithFaces(BW, BOARD.t, BH, MAT.fr4Edge(), MAT.textured(boardTexture(), { roughness: 0.6 }), MAT.substrate());
  board.position.set((BOARD.x0 + BOARD.x1) / 2, -BOARD.t / 2, (BOARD.z0 + BOARD.z1) / 2);
  add(board, { id: 'board', info: 'board', name: 'Motherboard', labelMinExplode: 0.3, labelAnchor: new THREE.Vector3(-BW / 2 + 6, 0, BH / 2 - 4) });

  // ----- GPU package (simplified here; its own level shows every layer) -----
  const ballH = PKG.ballH, subTop = ballH + PKG.sub;
  const gpu = new THREE.Group();
  const sub = new THREE.Mesh(new THREE.BoxGeometry(PKG.x, PKG.sub, PKG.z), [MAT.fr4Edge(), MAT.fr4Edge(), MAT.substrate(), MAT.substrate(), MAT.fr4Edge(), MAT.fr4Edge()]);
  sub.position.y = ballH + PKG.sub / 2;
  const die = new THREE.Mesh(new THREE.BoxGeometry(DIE.x, DIE.t, DIE.z), MAT.silicon());
  die.position.y = subTop + PKG.bumpH + DIE.t / 2;
  const balls = new THREE.Mesh(new THREE.BoxGeometry(PKG.x - 1, ballH, PKG.z - 1), MAT.solder());
  balls.position.y = ballH / 2; balls.scale.set(1, 1, 1);
  gpu.add(sub, die, balls);
  const capGeo = new THREE.BoxGeometry(1.0, 0.5, 0.5);
  const cp = [];
  for (let i = 0; i < 6; i++) { cp.push([-5 + i * 2, subTop + 0.25, -6.3]); cp.push([-5 + i * 2, subTop + 0.25, 6.3]); cp.push([-6.3, subTop + 0.25, -5 + i * 2]); cp.push([6.3, subTop + 0.25, -5 + i * 2]); }
  gpu.add(instanced(capGeo, MAT.capBody(), cp, [0.6, 1, 1]));
  gpu.position.set(PKG.cx, 0, PKG.cz);
  const gpuTop = subTop + PKG.bumpH + DIE.t;
  add(gpu, { id: 'gpuPkg', info: 'gpuPkg', name: 'GeForce MX330 (GP108)', drill: 'package', labelAnchor: new THREE.Vector3(DIE.x / 2, gpuTop, DIE.z / 2), explode: new THREE.Vector3(0, 7, 0) });

  // ----- Two GDDR5 chips -----
  GDDR.cz.forEach((cz, i) => {
    const top = MAT.textured(chipTopTexture(['GDDR5 SGRAM', '8Gb  x32', '7 Gbps', `CH ${i}`]), { roughness: 0.7 });
    const chip = new THREE.Group();
    const body = boxWithFaces(GDDR.x, GDDR.t, GDDR.z, MAT.mould(), top);
    body.position.y = 0.3 + GDDR.t / 2;
    const bl = new THREE.Mesh(new THREE.BoxGeometry(GDDR.x - 2, 0.3, GDDR.z - 3), MAT.solder());
    bl.position.y = 0.15;
    chip.add(body, bl);
    chip.position.set(GDDR.cx, 0, cz);
    add(chip, { id: `gddr${i}`, info: 'gddr', extra: i, name: `GDDR5 chip ${i}`, drill: 'gddr5', labelAnchor: new THREE.Vector3(-GDDR.x / 2, 1.3, i ? GDDR.z / 2 : -GDDR.z / 2), explode: new THREE.Vector3(0, 4.5, 0) });
  });

  // ----- Power stage: inductors and switching transistors (Illustrative) -----
  const indG = new THREE.Group();
  const indMat = new THREE.MeshStandardMaterial({ color: 0x5b6270, roughness: 0.5, metalness: 0.4 });
  for (let k = 0; k < 3; k++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(6, 3.2, 6), indMat);
    m.position.set(-30 + k * 7.5, 1.6, 23); indG.add(m);
  }
  add(indG, { id: 'vrmL', info: 'vrmL', name: 'Inductors (power stage)', labelAnchor: new THREE.Vector3(-15, 3.2, 26), explode: new THREE.Vector3(0, 3.5, 0) });
  const qG = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(5, 0.9, 5), MAT.mould());
    m.position.set(-30 + k * 7.5, 0.45, 16.2); qG.add(m);
  }
  add(qG, { id: 'vrmQ', info: 'vrmQ', name: 'Switching transistors', labelAnchor: new THREE.Vector3(-15, 0.9, 18.5), explode: new THREE.Vector3(0, 2.0, 0) });

  // Decoupling capacitors scattered round the GPU and memory.
  const cpos = [];
  for (let i = 0; i < 10; i++) cpos.push([-33 + i * 1.6, 0.25, -14.5], [-33 + i * 1.6, 0.25, 14.0]);
  for (let i = 0; i < 8; i++) cpos.push([-6.5, 0.25, -10 + i * 2.6]);
  for (let i = 0; i < 6; i++) cpos.push([-52.5, 0.25, -12 + i * 4.6]);
  const capsG = new THREE.Group();
  capsG.add(instanced(capGeo, MAT.capBody(), cpos, [0.6, 1, 1]));
  capsG.add(instanced(capGeo, MAT.capEnd(), cpos.map(([x, y, z]) => [x - 0.4, y, z]), [0.2, 1.02, 1.02]));
  capsG.add(instanced(capGeo, MAT.capEnd(), cpos.map(([x, y, z]) => [x + 0.4, y, z]), [0.2, 1.02, 1.02]));
  add(capsG, { id: 'caps', info: 'caps', name: 'Capacitors', labelMinExplode: 0.9, labelAnchor: new THREE.Vector3(-6.5, 0.5, 8), explode: new THREE.Vector3(0, 1.5, 0) });

  // ----- PCIe x4: 4 lanes x (transmit pair + receive pair) = 16 thin traces -----
  const xA = PKG.cx + PKG.x / 2, xB = CPUPKG.cx - CPUPKG.x / 2;
  const pcieMat = new THREE.MeshStandardMaterial({ color: 0x7a6320, metalness: 0.6, roughness: 0.5 });
  const pcieG = new THREE.Group();
  const laneZ = [];
  for (let l = 0; l < 4; l++) for (let d = 0; d < 2; d++) {
    const z0 = -4.2 + l * 2.4 + d * 1.0;
    laneZ.push({ z: z0 + 0.15, dir: d ? -1 : 1 }); // d=0: GPU -> CPU, d=1: CPU -> GPU
    for (let w = 0; w < 2; w++) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(xB - xA, 0.04, 0.14), pcieMat);
      t.position.set((xA + xB) / 2, 0.02, z0 + w * 0.3);
      pcieG.add(t);
    }
  }
  add(pcieG, { id: 'pcie', info: 'pcie', name: 'PCIe 3.0 x4', labelAnchor: new THREE.Vector3((xA + xB) / 2, 0.05, 5.5) });

  // ----- Memory bus: 2 x 32 data traces, fanned from each chip to the GPU -----
  const busMat = new THREE.MeshStandardMaterial({ color: 0xb98d4a, metalness: 0.8, roughness: 0.4 });
  const busG = new THREE.Group();
  const memPaths = [];
  const gx = PKG.cx - PKG.x / 2, cxEdge = GDDR.cx + GDDR.x / 2;
  GDDR.cz.forEach((cz, i) => {
    for (let k = 0; k < 8; k++) {
      const a = new THREE.Vector3(cxEdge, 0.02, cz - 4 + k * 1.1);
      const b = new THREE.Vector3(gx, 0.02, (i ? 1.5 : -8.5) + k * 1.0);
      const len = a.distanceTo(b);
      const t = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 0.22), busMat);
      t.position.copy(a).add(b).multiplyScalar(0.5);
      t.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      busG.add(t);
      memPaths.push([a.clone().setY(0.25), b.clone().setY(0.25)]);
    }
  });
  add(busG, { id: 'memBus', info: 'memBus', name: 'Memory bus (64 bits)', labelMinExplode: 0, labelAnchor: new THREE.Vector3((gx + cxEdge) / 2, 0.05, -12) });

  // ----- The i5-1135G7, drawn faintly (CPU-3D has the full model) -----
  const ghostMat = new THREE.MeshStandardMaterial({ color: 0x3e6a55, roughness: 0.6, transparent: true, opacity: 0.45, depthWrite: false });
  const cpu = new THREE.Group();
  const cs = new THREE.Mesh(new THREE.BoxGeometry(CPUPKG.x, 0.56, CPUPKG.z), ghostMat);
  cs.position.y = 0.4 + 0.28;
  const cd = new THREE.Mesh(new THREE.BoxGeometry(CPUDIE.x, 0.33, CPUDIE.z), new THREE.MeshStandardMaterial({ color: 0x8a93a3, metalness: 0.5, roughness: 0.3, transparent: true, opacity: 0.6, depthWrite: false }));
  cd.position.set(CPUDIE.cx - CPUPKG.cx, 0.96 + 0.07 + 0.165, CPUDIE.cz - CPUPKG.cz);
  const pch = new THREE.Mesh(new THREE.BoxGeometry(7, 0.33, 5.6), cd.material);
  pch.position.set(12.5, cd.position.y, 0.6);
  cpu.add(cs, cd, pch);
  cpu.position.set(CPUPKG.cx, 0, CPUPKG.cz);
  add(cpu, { id: 'cpuGhost', info: 'cpuGhost', name: 'i5-1135G7 (Iris Xe inside)', labelAnchor: new THREE.Vector3(CPUPKG.x / 2 - 4, 1.2, CPUPKG.z / 2) });

  // ----- Display connector (eDP) -----
  const edp = new THREE.Mesh(new THREE.BoxGeometry(9, 1.6, 3.5), new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.6 }));
  edp.position.set(48, 0.8, 29);
  add(edp, { id: 'edp', info: 'edp', name: 'Display connector (eDP)', labelAnchor: new THREE.Vector3(4.5, 1.6, 0) });

  // ----- Heat pipe and cold plates (lifted when exploded) -----
  const cu = new THREE.MeshStandardMaterial({ color: 0xc27a45, metalness: 0.85, roughness: 0.32 });
  const hp = new THREE.Group();
  const yTop = 2.9;
  const pg = new THREE.Mesh(new THREE.BoxGeometry(14, yTop - gpuTop, 14), cu); pg.position.set(PKG.cx, (gpuTop + yTop) / 2, PKG.cz);
  const cpuTop = 0.96 + 0.07 + 0.33;
  const pc = new THREE.Mesh(new THREE.BoxGeometry(18, yTop - cpuTop, 14), cu); pc.position.set(CPUDIE.cx, (cpuTop + yTop) / 2, CPUDIE.cz);
  const pipeLen = BOARD.x1 + 6 - PKG.cx;
  const pipe = new THREE.Mesh(new THREE.BoxGeometry(pipeLen, 2.2, 7), cu); pipe.position.set(PKG.cx + pipeLen / 2, yTop + 1.1, 1.5);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 22), new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.7, roughness: 0.4 }));
  fin.position.set(BOARD.x1 + 3, yTop + 1, 1.5);
  for (const m of [pg, pc, pipe, fin]) { m.userData.isShell = true; hp.add(m); }
  add(hp, { id: 'heatpipe', info: 'heatpipe', name: 'Heat pipe (shared with the CPU)', labelAnchor: new THREE.Vector3(30, yTop + 2.2, -2), explode: new THREE.Vector3(0, 14, -30) });
  hp.userData.shell = true;

  // ----- Traffic pulses (not selectable) -----
  const flows = { cmd: [], frame: [], mem: [], disp: [] };
  const pulseGeo = new THREE.BoxGeometry(1.8, 0.6, 0.55);
  const mk = (kind, a, b, n, speed) => {
    const mat = new THREE.MeshBasicMaterial({ color: COL[kind], transparent: true, opacity: 0.95 });
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(pulseGeo, mat);
      m.raycast = () => {};
      m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      group.add(m);
      flows[kind].push({ m, a, b, off: i / n + Math.random() * 0.08, speed });
    }
  };
  for (const { z, dir } of laneZ) {
    const a = new THREE.Vector3(xA, 0.25, z), b = new THREE.Vector3(xB, 0.25, z);
    if (dir > 0) mk('frame', a, b, 3, 0.55); else mk('cmd', b, a, 3, 0.55);
  }
  memPaths.forEach(([a, b], k) => { mk('mem', a, b, 2, 0.9); if (k % 2) mk('mem', b, a, 1, 0.9); });
  const cpuDieC = new THREE.Vector3(CPUDIE.cx + 3, 0.25, CPUDIE.cz + 6);
  mk('disp', new THREE.Vector3(CPUDIE.cx + 7, 1.8, CPUDIE.cz), new THREE.Vector3(48, 1.8, 29), 5, 0.5);
  void cpuDieC;

  // ----- Behaviour: idle / busy link, the Optimus walkthrough, pause -----
  const S = state.board || (state.board = { busy: false, paused: false });
  let time = 0, walk = null;
  const PHASES = [
    { on: ['cmd'], busy: true, text: 'The CPU writes a list of drawing commands into system RAM and "rings the doorbell" of the MX330 across PCIe (amber). The link wakes from 2.5 to 8 GT/s.', badge: 'Typical' },
    { on: ['mem'], busy: true, text: 'The MX330 reads the commands, then works inside its own GDDR5 (cyan): textures and geometry in, pixels out, at up to 56 GB/s. The CPU is not involved.', badge: 'Standard' },
    { on: ['mem', 'frame'], busy: true, text: 'The finished frame lies in GDDR5. For a 1920 × 1080 screen it is about 8 MB. It is copied across PCIe into system RAM (yellow): about 2 ms at 3.9 GB/s, of the 16.7 ms a 60 Hz frame allows.', badge: 'Typical' },
    { on: ['disp'], busy: true, text: 'The display engine inside your i5 (part of Iris Xe) reads the frame from RAM and sends it through the eDP cable to the screen (white). This copying is called Optimus.', badge: 'Typical' },
    { on: [], busy: false, text: 'With nothing more to draw, the link drops back to 2.5 GT/s, which is the "(downgraded)" in your lspci, and the MX330 lowers its clock to save power.', badge: 'Standard' },
  ];
  const activeKinds = () => (walk ? PHASES[walk.i].on : S.busy ? ['cmd', 'frame', 'mem'] : ['cmd', 'mem']);
  const update = (dt, viewer) => {
    if (walk) {
      walk.t += dt;
      if (walk.t > 6.5) { walk.t = 0; walk.i++; if (walk.i >= PHASES.length) { walk = null; S.busy = false; walk_ui?.caption(0); } else showPhase(); }
    }
    if (S.paused) return false;
    time += dt;
    const busy = walk ? PHASES[walk.i].busy : S.busy;
    const on = activeKinds();
    for (const [kind, list] of Object.entries(flows)) {
      const vis = on.includes(kind);
      const sp = kind === 'mem' ? (busy ? 1 : 0.25) : kind === 'disp' ? 1 : busy ? 1 : 0.22;
      list.forEach((p, i) => {
        // Idle: show one pulse in three (fewer, slower transfers).
        const show = vis && (busy || kind === 'disp' || i % 3 === 0);
        p.m.visible = show;
        if (!show) return;
        const u = (time * p.speed * sp + p.off) % 1;
        p.m.position.lerpVectors(p.a, p.b, u);
      });
    }
    viewer.invalidate();
    return true;
  };
  let walk_ui = null;
  const showPhase = () => walk_ui?.caption(walk.i + 1, PHASES.length, PHASES[walk.i].text, PHASES[walk.i].badge);
  const act = (id, ui) => {
    walk_ui = ui;
    if (id === 'frame') { walk = { i: 0, t: 0 }; S.paused = false; ui.setExplode(0.8); showPhase(); }
    else if (id === 'link') {
      walk = null; ui.caption(0);
      S.busy = !S.busy;
      ui.toast(S.busy ? `Link busy: 8 GT/s × 4 lanes ≈ ${PCIE.gbsPerDir} GB/s each way (LnkCap).` : 'Link idle: 2.5 GT/s, "(downgraded)", as your lspci showed (LnkSta).');
    } else if (id === 'pause') { S.paused = !S.paused; ui.toast(S.paused ? 'Traffic paused.' : 'Traffic resumed.'); }
  };
  const stop = () => { walk = null; walk_ui?.caption(0); };

  return { key: 'board', group, parts, frameScale: 0.8, viewDir: new THREE.Vector3(0.1, 1.0, 0.62), initialExplode: 0.8, update, act, stop };
}
