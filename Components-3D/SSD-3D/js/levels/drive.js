// Level 0: the drive in its M.2 socket, with the laptop around it (faint).
// Local axes: x along the drive from its connector edge (x = 0) to the screw end (x = 80),
// z across it, y up; y = 0 is the laptop motherboard's top surface.
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces, instanced } from './common.js';
import { M2, CTRL, DRAM, NAND, PMIC, MB, SOCKET, CPUPKG, CPUDIE, SODIMM, PCIE, READ_STEPS_US as T } from '../data/ssd.js';
import { m2Texture, chipTop, labelTexture, mbTexture } from '../util/textures.js';

const COL = { cmd: 0xf2994a, dma: 0x56ccf2, map: 0x56ccf2, hmb: 0xf2c94c, chan: 0xa78bfa, ndata: 0x56ccf2 };

export function buildDrive(v, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const y0 = M2.y0, yT = M2.y0 + M2.t, zN0 = -M2.W / 2;
  const pinS = (n) => (n - 1) * 0.25;                // position of pin n along the edge (0.5 mm pitch per side, sides offset)
  const pinZ = (n) => pinS(n) - pinS(75) / 2;        // centred on the card
  const notchZ0 = pinZ(58.5), notchZ1 = pinZ(66.5);

  // ----- Laptop motherboard (faint) -----
  const mbW = MB.x1 - MB.x0, mbH = MB.z1 - MB.z0;
  const mbMat = MAT.textured(mbTexture(), { roughness: 0.75, transparent: true, opacity: 0.85 });
  const mb = boxWithFaces(mbW, MB.t, mbH, MAT.fr4Edge(), mbMat, MAT.substrate());
  mb.position.set((MB.x0 + MB.x1) / 2, -MB.t / 2, (MB.z0 + MB.z1) / 2);
  mb.userData.isShell = true;
  add(mb, { id: 'mbd', info: 'mbd', name: 'Laptop motherboard', labelMinExplode: 0.95, labelAnchor: new THREE.Vector3(mbW / 2 - 10, 0, mbH / 2 - 4) });

  // ----- Drive circuit board: body plus the two tongues either side of the M key notch -----
  const pcb = new THREE.Group();
  const topTex = m2Texture(v);
  const bodyTex = topTex.clone(); bodyTex.repeat.x = (M2.L - M2.notchDepth) / M2.L; bodyTex.offset.x = M2.notchDepth / M2.L; bodyTex.needsUpdate = true;
  const botTex = m2Texture(v, true);
  const botBody = botTex.clone(); botBody.repeat.x = bodyTex.repeat.x; botBody.offset.x = bodyTex.offset.x; botBody.needsUpdate = true;
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0x8f8a5a, roughness: 0.8 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x164530, roughness: 0.6 });
  const body = boxWithFaces(M2.L - M2.notchDepth, M2.t, M2.W, edgeMat, MAT.textured(bodyTex, { roughness: 0.55 }), MAT.textured(botBody, { roughness: 0.6 }));
  body.position.set(M2.notchDepth + (M2.L - M2.notchDepth) / 2, y0 + M2.t / 2, 0);
  pcb.add(body);
  const tongue = (za, zb) => {
    const m = boxWithFaces(M2.notchDepth, M2.t, zb - za, edgeMat, greenMat, greenMat);
    m.position.set(M2.notchDepth / 2, y0 + M2.t / 2, (za + zb) / 2);
    pcb.add(m);
  };
  tongue(zN0, notchZ0); tongue(notchZ1, -zN0);
  add(pcb, { id: 'pcb', info: 'pcb', name: 'Drive board (M.2 2280)', labelAnchor: new THREE.Vector3(74, yT, 9), explode: new THREE.Vector3(0, 2, 0) });

  // ----- Gold fingers: odd pins on top, even pins underneath -----
  const fTop = [], fBot = [];
  for (let n = 1; n <= 75; n++) {
    if (n >= 59 && n <= 66) continue;
    (n % 2 ? fTop : fBot).push([M2.fingerLen / 2, 0, pinZ(n)]);
  }
  const fGeo = new THREE.BoxGeometry(M2.fingerLen, 0.03, 0.32);
  const fingers = new THREE.Group();
  const ft = instanced(fGeo, MAT.gold(), fTop); ft.position.y = yT + 0.015;
  const fb = instanced(fGeo, MAT.gold(), fBot); fb.position.y = y0 - 0.015;
  fingers.add(ft, fb);
  add(fingers, { id: 'fingers', info: 'fingers', name: 'M key edge connector', labelAnchor: new THREE.Vector3(1.4, yT, pinZ(30)), explode: new THREE.Vector3(0, 2, 0) });

  // ----- Controller, DRAM, flash packages -----
  const chip = (c, cx, cz, lines, id, info, name, opts = {}) => {
    const g = new THREE.Group();
    const b = boxWithFaces(c.x, c.t, c.z, MAT.mould(), MAT.textured(chipTop(c.x, c.z, lines), { roughness: 0.7 }));
    b.position.y = 0.25 + c.t / 2;
    const balls = new THREE.Mesh(new THREE.BoxGeometry(c.x - 1.2, 0.25, c.z - 1.2), MAT.solder());
    balls.position.y = 0.125;
    g.add(b, balls);
    g.position.set(cx, yT, cz);
    return add(g, { id, info, name, labelAnchor: new THREE.Vector3(opts.ax ?? 0, 0.25 + c.t, (opts.az ?? 1) * c.z / 2), explode: new THREE.Vector3(0, opts.up || 5, 0), ...opts });
  };
  chip(CTRL, CTRL.cx, CTRL.cz, ['NVMe CTRL', '4-CH', 'PCIe 3.0', 'x4'], 'controller', 'controller', 'Controller', { drill: 'controller', up: 6, ax: -2, az: -1 });
  if (v.dram) chip(DRAM, DRAM.cx, DRAM.cz, ['DDR3L', '256MB', 'x16'], 'dram', 'dram', 'DRAM (256 MB)', { up: 5, az: 1 });
  for (let i = 0; i < v.packages; i++) {
    chip(NAND, NAND.cx[i], NAND.cz, ['NAND FLASH', v.key === 'p660' ? '4 x 1Tb QLC' : '4 x 512Gb TLC', `${v.layers}L 3D`, `CH0-3  CE0-3`], `nand${i}`, 'nand', v.packages > 1 ? `NAND package ${i}` : 'NAND flash package', { drill: 'package', extra: i, up: 7, ax: 4, az: -1 });
  }
  if (v.packages < 2) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(NAND.x, 0.02, NAND.z), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    pad.position.set(NAND.cx[1], yT + 0.02, NAND.cz);
    add(pad, { id: 'emptyPad', info: 'emptyPad', name: 'Empty footprint', labelMinExplode: 0.3, labelAnchor: new THREE.Vector3(NAND.x / 2 - 3, 0, NAND.z / 2) });
  }
  if (!v.dram) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(DRAM.x, 0.02, DRAM.z), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    pad.position.set(DRAM.cx, yT + 0.02, DRAM.cz);
    add(pad, { id: 'hmbNote', info: 'hmbNote', name: 'No DRAM (HMB instead)', labelAnchor: new THREE.Vector3(0, 0, DRAM.z / 2) });
  }

  // ----- Power parts -----
  const pw = new THREE.Group();
  const pm = boxWithFaces(PMIC.x, PMIC.t, PMIC.z, MAT.mould(), MAT.mould());
  pm.position.set(PMIC.cx, yT + PMIC.t / 2, PMIC.cz); pw.add(pm);
  const ind = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.0, 2.0), new THREE.MeshStandardMaterial({ color: 0x5b6270, roughness: 0.5, metalness: 0.4 }));
  ind.position.set(4.9, yT + 0.5, 7.4); pw.add(ind);
  const capGeo = new THREE.BoxGeometry(1.0, 0.5, 0.5);
  const cp = [];
  for (let i = 0; i < 5; i++) cp.push([6.8 + i * 1.3, yT + 0.25, -9.8], [6.8 + i * 1.3, yT + 0.25, 9.8]);
  for (let i = 0; i < 4; i++) cp.push([31.5 + i * 1.3, yT + 0.25, -9.8], [52 + i * 1.3, yT + 0.25, 9.8]);
  pw.add(instanced(capGeo, MAT.capBody(), cp, [0.6, 1, 1]));
  pw.add(instanced(capGeo, MAT.capEnd(), cp.map(([x, y, z]) => [x - 0.4, y, z]), [0.2, 1.02, 1.02]));
  pw.add(instanced(capGeo, MAT.capEnd(), cp.map(([x, y, z]) => [x + 0.4, y, z]), [0.2, 1.02, 1.02]));
  add(pw, { id: 'pmic', info: 'pmic', name: 'Power regulation', labelMinExplode: 0.85, labelAnchor: new THREE.Vector3(4.9, yT + 1.0, 8.4), explode: new THREE.Vector3(0, 3, 0) });

  // ----- Label (lies on the chips; peels up when exploded) -----
  const lab = boxWithFaces(62, 0.08, 20, new THREE.MeshStandardMaterial({ color: 0xdfe3e8 }), MAT.textured(labelTexture(v), { roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: 0x6d5a3c, metalness: 0.6, roughness: 0.4 }));
  lab.position.set(41, yT + 0.25 + NAND.t + 0.04, 0);
  lab.userData.isShell = true;
  add(lab, { id: 'label', info: 'label', name: 'Label', labelAnchor: new THREE.Vector3(20, 0.04, 10), explode: new THREE.Vector3(0, 12, -27) });

  // ----- M.2 socket, standoff and screw -----
  const sock = new THREE.Group();
  const sb = new THREE.Mesh(new THREE.BoxGeometry(SOCKET.x1 - SOCKET.x0, SOCKET.h, SOCKET.z), new THREE.MeshStandardMaterial({ color: 0x23262d, roughness: 0.7 }));
  sb.position.set((SOCKET.x0 + SOCKET.x1) / 2, SOCKET.h / 2, 0);
  const sk = new THREE.Mesh(new THREE.BoxGeometry(0.8, SOCKET.h - 0.4, 1.2), new THREE.MeshStandardMaterial({ color: 0x23262d, roughness: 0.7 }));
  sk.position.set(SOCKET.x1 + 0.2, SOCKET.h / 2, (notchZ0 + notchZ1) / 2);
  sock.add(sb, sk);
  add(sock, { id: 'socket', info: 'socket', name: 'M.2 socket', labelAnchor: new THREE.Vector3(SOCKET.x0, SOCKET.h, -SOCKET.z / 2), explode: new THREE.Vector3(-12, 0, 0) });

  const scr = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: 0xc8a45c, metalness: 0.85, roughness: 0.35 });
  const so = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, y0, 20), brass); so.position.set(M2.L, y0 / 2, 0);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.8, 24), new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.9, roughness: 0.3 }));
  head.position.set(M2.L, yT + 0.4, 0);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(3, 0.2, 0.5), new THREE.MeshStandardMaterial({ color: 0x333a44 }));
  slot.position.set(M2.L, yT + 0.82, 0);
  scr.add(so, head, slot);
  add(scr, { id: 'screw', info: 'screw', name: 'Screw and standoff', labelMinExplode: 0.3, labelAnchor: new THREE.Vector3(M2.L + 2, yT + 0.8, 0), explode: new THREE.Vector3(0, 9, 0) });

  // ----- The i5-1135G7 and system RAM, faint (CPU-3D and RAM-3D have them in full) -----
  const ghost = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, transparent: true, opacity: o, depthWrite: false });
  const cpu = new THREE.Group();
  const cs = new THREE.Mesh(new THREE.BoxGeometry(CPUPKG.x, 0.9, CPUPKG.z), ghost(0x3e6a55, 0.5)); cs.position.y = 0.45;
  const cd = new THREE.Mesh(new THREE.BoxGeometry(CPUDIE.x, 0.35, CPUDIE.z), ghost(0x8a93a3, 0.65)); cd.position.set(-8, 1.07, 0.6);
  const pch = new THREE.Mesh(new THREE.BoxGeometry(7, 0.35, 5.6), cd.material); pch.position.set(12.5, 1.07, 0.6);
  cpu.add(cs, cd, pch);
  cpu.position.set(CPUPKG.cx, 0, CPUPKG.cz);
  add(cpu, { id: 'cpuGhost', info: 'cpuGhost', name: 'i5-1135G7 (CPU-3D)', labelAnchor: new THREE.Vector3(-CPUPKG.x / 2 + 3, 1.2, CPUPKG.z / 2) });

  const ram = new THREE.Group();
  const rb = new THREE.Mesh(new THREE.BoxGeometry(SODIMM.x, 1.0, SODIMM.z), ghost(0x2f5d46, 0.45)); rb.position.y = 2.5;
  ram.add(rb);
  for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(9, 1.0, 11), ghost(0x30343c, 0.7)); c.position.set(-25 + k * 15, 3.5, 2); ram.add(c); }
  ram.position.set(SODIMM.cx, 0, SODIMM.cz);
  add(ram, { id: 'ramGhost', info: 'ramGhost', name: 'System RAM (RAM-3D)', labelAnchor: new THREE.Vector3(SODIMM.x / 2 - 4, 4, SODIMM.z / 2) });

  // ----- PCIe: 4 lanes x 2 pairs x 2 wires, from the socket to the processor. Two lanes lit. -----
  const xA = SOCKET.x0, xB = CPUPKG.cx + CPUPKG.x / 2;
  const S = state.drive || (state.drive = { four: false, paused: false });
  const live = new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.7, roughness: 0.4, emissive: 0x3a2c00 });
  const dull = new THREE.MeshStandardMaterial({ color: 0x55606e, metalness: 0.4, roughness: 0.6 });
  const pcieG = new THREE.Group();
  const laneZ = [];
  const laneMeshes = [];
  for (let l = 0; l < 4; l++) for (let d = 0; d < 2; d++) {
    const z0 = -6.2 + l * 3.2 + d * 1.2;
    laneZ.push({ z: z0 + 0.2, dir: d ? -1 : 1, lane: l }); // d=0: drive -> CPU, d=1: CPU -> drive
    for (let w = 0; w < 2; w++) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(xA - xB, 0.05, 0.18), l < 2 || S.four ? live : dull);
      t.position.set((xA + xB) / 2, 0.03, z0 + w * 0.4);
      t.userData.lane = l;
      pcieG.add(t); laneMeshes.push(t);
    }
  }
  add(pcieG, { id: 'lanes', info: 'lanes', name: S.four ? 'PCIe 3.0 x4 (capable)' : 'PCIe 3.0 x2 (your link)', labelAnchor: new THREE.Vector3((xA + xB) / 2, 0.05, 6.5) });

  // ----- Traffic pulses (not selectable) -----
  const flows = Object.fromEntries(Object.keys(COL).map((k) => [k, []]));
  const pulseGeo = new THREE.BoxGeometry(2.4, 0.8, 0.8);
  const mk = (kind, curve, n, speed, lane = -1) => {
    const mat = new THREE.MeshBasicMaterial({ color: COL[kind], transparent: true, opacity: 0.95 });
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(pulseGeo, mat);
      m.raycast = () => {};
      m.visible = false;
      group.add(m);
      flows[kind].push({ m, curve, off: i / n + Math.random() * 0.06, speed, lane });
    }
  };
  const line = (a, b) => new THREE.LineCurve3(a, b);
  for (const { z, dir, lane } of laneZ) {
    const a = new THREE.Vector3(xB, 0.3, z), b = new THREE.Vector3(xA, 0.3, z);
    if (dir > 0) mk('dma', line(b, a), 3, 0.7, lane); else mk('cmd', line(a, b), 3, 0.7, lane);
  }
  const yP = yT + 0.35;
  const cR = CTRL.cx + CTRL.x / 2, nL = NAND.cx[0] - NAND.x / 2;
  for (let c = 0; c < 4; c++) {
    const z = -4.5 + c * 3;
    mk('chan', line(new THREE.Vector3(cR, yP, z), new THREE.Vector3(nL, yP, z)), 2, 0.8);
    mk('ndata', line(new THREE.Vector3(nL, yP, z + 0.8), new THREE.Vector3(cR, yP, z + 0.8)), 3, 0.8);
    if (v.packages > 1) mk('chan', line(new THREE.Vector3(NAND.cx[0] + NAND.x / 2, yP, z), new THREE.Vector3(NAND.cx[1] - NAND.x / 2, yP, z)), 1, 0.8);
  }
  if (v.dram) {
    for (let k = 0; k < 3; k++) {
      const z = -3 + k * 3;
      mk('map', line(new THREE.Vector3(cR, yP, z), new THREE.Vector3(DRAM.cx - DRAM.x / 2, yP, z)), 2, 1.3);
    }
  } else {
    // Host Memory Buffer: from the controller, out through the socket, across to system RAM.
    const hmb = new THREE.CatmullRomCurve3([
      new THREE.Vector3(CTRL.cx, yT + 1.6, 0), new THREE.Vector3(2, 6, -2), new THREE.Vector3(-14, 9, -18),
      new THREE.Vector3(SODIMM.cx + 12, 5.5, SODIMM.cz + 6),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(hmb, 60, 0.12, 6), new THREE.MeshBasicMaterial({ color: 0xf2c94c, transparent: true, opacity: 0.35 }));
    tube.raycast = () => {};
    group.add(tube);
    mk('hmb', hmb, 4, 0.45);
  }

  // ----- Behaviour: the "Read 4 KiB" walkthrough, four/two lanes, pause -----
  let time = 0, walk = null, walkUI = null;
  const mapText = v.dram
    ? `The controller looks up logical block → physical page in its own DRAM (cyan): about ${T.mapDram} µs. Your nvme output "hmpre 0" confirms it borrows none of your RAM.`
    : `No DRAM: the controller reads the map entry from its Host Memory Buffer in your system RAM, across PCIe and back (yellow): about ${T.mapHmb} µs.`;
  const PHASES = [
    { on: ['cmd'], text: `Linux's NVMe driver writes a 64-byte read command into a submission queue in RAM, then writes the queue's new tail position into the drive's "doorbell" register across PCIe (amber): about ${T.doorbell} µs.`, badge: 'Standard' },
    { on: ['cmd'], text: `The controller fetches the 64-byte command from RAM itself, by DMA: about ${T.fetch} µs. It asks for 4 KiB at a logical block address: a number, not a place.`, badge: 'Standard' },
    { on: [v.dram ? 'map' : 'hmb'], text: mapText, badge: v.dram ? 'Typical' : 'Illustrative' },
    { on: ['chan'], text: `On one of the four channels (violet) the controller raises the chip enable of one die and sends "read page" with the address. The die senses the page: tens of microseconds (~${T.sense} µs drawn; this QLC die's figure is not published, a TLC die takes 51–88 µs).`, badge: 'Illustrative' },
    { on: ['ndata'], text: `The 16 KiB page streams out over the 8-bit channel (cyan), ~${T.channel} µs, and the error-correction engine checks it against its spare-area parity and corrects any flipped bits.`, badge: 'Illustrative' },
    { on: ['dma'], text: `The 4 KiB requested is copied by DMA straight into RAM across your two lanes: 4096 B ÷ ${PCIE.x2} GB/s ≈ ${T.dma} µs. A 16-byte completion entry follows and an interrupt wakes the CPU. Total ≈ 100 µs, about 1,000 times a DRAM read.`, badge: 'Typical' },
  ];
  const IDLE = ['cmd', 'dma', 'chan', 'ndata', v.dram ? 'map' : 'hmb'];
  const update = (dt, viewer) => {
    if (walk) {
      walk.t += dt;
      if (walk.t > 7) { walk.t = 0; walk.i++; if (walk.i >= PHASES.length) { walk = null; walkUI?.caption(0); } else showPhase(); }
    }
    if (S.paused) return false;
    time += dt;
    const on = walk ? PHASES[walk.i].on : IDLE;
    for (const [kind, list] of Object.entries(flows)) {
      const vis = on.includes(kind);
      list.forEach((p, i) => {
        const laneOK = p.lane < 0 || p.lane < 2 || S.four;
        const show = vis && laneOK && (walk || i % 2 === 0);
        p.m.visible = show;
        if (!show) return;
        const u = (time * p.speed * (walk ? 1 : 0.4) + p.off) % 1;
        p.m.position.copy(p.curve.getPoint(u));
        const tg = p.curve.getTangent(u);
        p.m.rotation.set(0, -Math.atan2(tg.z, tg.x), 0);
      });
    }
    viewer.invalidate();
    return true;
  };
  const showPhase = () => walkUI?.caption(walk.i + 1, PHASES.length, PHASES[walk.i].text, PHASES[walk.i].badge);
  const act = (id, ui) => {
    walkUI = ui;
    if (id === 'read') { walk = { i: 0, t: 0 }; S.paused = false; ui.setExplode(0.6); showPhase(); }
    else if (id === 'lanes') {
      S.four = !S.four;
      laneMeshes.forEach((m) => { m.material = m.userData.lane < 2 || S.four ? live : dull; });
      parts.find((p) => p.userData.part.id === 'lanes').userData.part.name = S.four ? 'PCIe 3.0 x4 (capable)' : 'PCIe 3.0 x2 (your link)';
      ui.toast(S.four ? `Four lanes, as the drive could use (LnkCap x4): ${PCIE.x4} GB/s each way.` : `Two lanes, as in your laptop (LnkSta x2): ${PCIE.x2} GB/s each way.`);
    } else if (id === 'pause') { S.paused = !S.paused; ui.toast(S.paused ? 'Traffic paused.' : 'Traffic resumed.'); }
  };
  const stop = () => { walk = null; walkUI?.caption(0); };

  return { key: 'drive', group, parts, frameScale: 0.86, viewDir: new THREE.Vector3(0.28, 0.8, 1.0), initialExplode: 0.7, update, act, stop };
}
