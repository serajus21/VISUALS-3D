// Side branch (build step 4): the controller as working machinery. A functional layout
// (Illustrative: the SM2263 floor plan is not public), with its DRAM, the host side and one
// die per channel, and traffic that follows whichever demonstration is chosen.
// Units: arbitrary "mm" of a 10 x 10 functional block diagram; no scale bar is shown.
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces } from './common.js';
import { mmTexture } from '../util/textures.js';
import { ctrlState } from '../data/levels3.js';
import { ftlStep, gcStep, newFlash, wearYear, newWear, eccRead } from '../data/ftlsim.js';

const H = 0.3, BH = 0.22, Y = H + BH + 0.12;
const CHZ = [-3.3, -1.1, 1.1, 3.3];

function blockTex(w, d, color, lines) {
  return mmTexture(w, d, 90, (ctx, W, D) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, W, D);
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 0.04; ctx.strokeRect(0.04, 0.04, W - 0.08, D - 0.08);
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    const fs = Math.min(0.34, W / 6.5);
    ctx.font = `bold ${fs}px DejaVu Sans, sans-serif`;
    lines.forEach((l, i) => ctx.fillText(l, 0.14, 0.2 + fs * (1.15 + i * 1.3)));
  });
}

export function buildController(v, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const C = ctrlState(v, state);

  // ----- The chip's silicon -----
  const base = boxWithFaces(10.4, H, 10.4, MAT.silicon(), new THREE.MeshStandardMaterial({ color: 0x2a3340, roughness: 0.5, metalness: 0.3 }));
  base.position.y = H / 2;
  group.add(base); // not a part: the blocks are the parts

  const mats = {};
  const blk = (id, info, name, x, z, w, d, color, lines, extra, explode) => {
    const top = MAT.textured(blockTex(w, d, color, lines), { roughness: 0.45, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0 });
    const m = boxWithFaces(w, BH, d, new THREE.MeshStandardMaterial({ color }), top);
    m.position.set(x, H + BH / 2, z);
    mats[id] = top;
    return add(m, { id, info, extra, name, labelAnchor: new THREE.Vector3(0, BH / 2, -d / 2 + 0.2), explode: explode || new THREE.Vector3(0, 0.6, 0) });
  };
  blk('nvme', 'cNvme', 'PCIe + NVMe front end', -4.0, 0, 1.2, 9.2, '#8a6d16', ['PCIe 3.0', 'PHY', '', 'NVMe', 'queues'], null, new THREE.Vector3(-0.8, 0.4, 0));
  blk('dma', 'cDma', 'DMA engine', -2.7, 1.6, 1.0, 3.6, '#1d6a96', ['DMA']);
  blk('cpu', 'cCpu', 'Processor cores (firmware)', -0.4, -1.6, 3.2, 2.2, '#5b3fa8', ['CPU 0   CPU 1', 'firmware: FTL'], null, new THREE.Vector3(0, 0.9, 0));
  blk('sram', 'cSram', 'SRAM', -0.4, 1.1, 3.2, 1.9, '#2f6f5a', ['SRAM', 'buffers, firmware']);
  blk('dramc', 'cDramc', v.dram ? 'DRAM interface' : 'Map cache (SRAM) + HMB', 0.6, -3.95, 4.0, 1.1, v.dram ? '#a4492f' : '#7a4b3a', [v.dram ? 'DDR3L interface' : 'map cache · HMB']);
  blk('ecc', 'cEcc', 'LDPC + RAID engine', 2.6, -0.2, 1.6, 4.6, '#8f2d56', ['LDPC', 'ECC', '', 'RAID', 'parity'], null, new THREE.Vector3(0, 1.0, 0));
  blk('misc', 'cMisc', 'Power, clocks, sensors', 0.6, 3.5, 4.0, 1.6, '#3f4a5a', ['power · clocks', 'temperature']);
  CHZ.forEach((z, i) => blk(`ch${i}`, 'cChan', `Channel ${i}`, 4.25, z, 1.1, 1.8, '#1f6f78', [`CH${i}`], i, new THREE.Vector3(0.5, 0.4, 0)));

  // ----- Outside the chip: DRAM (or nothing), the host, the dies -----
  const pts = {};
  if (v.dram) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.6, 2.2), [MAT.mould(), MAT.mould(), MAT.textured(blockTex(4.2, 2.2, '#1c1e24', ['DDR3L', '256 MB'])), MAT.mould(), MAT.mould(), MAT.mould()]);
    d.position.set(0.6, 0.3, -7.6);
    add(d, { id: 'dram', info: 'cDram', name: 'DRAM (address map)', explode: new THREE.Vector3(0, 0, -1.2) });
    pts.dram = new THREE.Vector3(0.6, 0.75, -7.6);
  }
  const host = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 6), new THREE.MeshStandardMaterial({ color: 0x334155, transparent: true, opacity: 0.55 }));
  host.position.set(-8.6, 0.25, 0);
  add(host, { id: 'host', info: 'cHost', name: 'Your RAM, via PCIe', explode: new THREE.Vector3(-1.2, 0, 0) });
  const perCh = v.key === 'p660' ? 1 : 2;
  const dieMat = MAT.textured(blockTex(2.4, 1.5, '#24506f', ['NAND', `${v.cell}`]));
  CHZ.forEach((z, i) => {
    const g = new THREE.Group();
    for (let k = 0; k < perCh; k++) {
      const m = boxWithFaces(2.4, 0.18, 1.5, MAT.silicon(), dieMat);
      m.position.set(8.2, 0.12 + k * 0.32, z);
      g.add(m);
    }
    add(g, { id: `die${i}`, info: 'cDie', name: perCh > 1 ? `Dies on channel ${i}` : `Die ${i}`, drill: 'die', labelAnchor: new THREE.Vector3(8.2, 0.2 + perCh * 0.3, z - 0.6), explode: new THREE.Vector3(1.2, 0, 0) });
  });
  // the buses: thin gold lines from each channel to its die(s), and the PCIe lanes to the host
  const busMat = MAT.gold();
  CHZ.forEach((z) => { for (const dz of [-0.3, 0, 0.3]) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.03, 0.05), busMat); b.position.set(5.95, H + 0.02, z + dz); b.raycast = () => {}; group.add(b); } });
  for (const dz of [-0.4, 0.4]) { const b = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.03, 0.08), busMat); b.position.set(-6.3, H + 0.02, dz); b.raycast = () => {}; group.add(b); }
  if (v.dram) for (const dx of [-0.8, 0, 0.8]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 2.4), busMat); b.position.set(0.6 + dx, H + 0.02, -5.6); b.raycast = () => {}; group.add(b); }

  // ----- Traffic: a few glowing packets running along the route of the chosen demonstration -----
  const P = (x, z) => new THREE.Vector3(x, Y, z);
  Object.assign(pts, { host: P(-8.6, 0), nvme: P(-4.0, 0), dma: P(-2.7, 1.6), cpu: P(-0.4, -1.6), sram: P(-0.4, 1.1), dramc: P(0.6, -3.95), ecc: P(2.6, -0.2) });
  CHZ.forEach((z, i) => { pts[`ch${i}`] = P(4.25, z); pts[`die${i}`] = P(8.2, z); });
  const mapHop = v.dram ? ['dramc', 'dram', 'dramc'] : ['dramc', 'nvme', 'host', 'nvme', 'dramc'];
  const ROUTES = {
    ftl: ['host', 'nvme', 'cpu', ...mapHop, 'cpu', 'ch1', 'die1', 'ch1', 'ecc', 'sram', 'dma', 'nvme', 'host'],
    gc: ['die0', 'ch0', 'ecc', 'sram', 'ecc', 'ch2', 'die2'],
    wear: ['cpu', ...mapHop, 'cpu', 'ch3', 'die3', 'ch3', 'sram', 'ch0', 'die0'],
    ecc: ['die1', 'ch1', 'ecc', 'ch1', 'die1', 'ch1', 'ecc', 'sram', 'dma', 'nvme', 'host'],
  };
  const pkGeo = new THREE.SphereGeometry(0.16, 12, 8);
  const pkMat = new THREE.MeshBasicMaterial({ color: 0xf2c94c });
  const packets = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(pkGeo, pkMat); m.raycast = () => {}; group.add(m); return m; });
  let route = [], lens = [], total = 1;
  const setRoute = () => {
    route = ROUTES[C.demo].map((k) => pts[k]).filter(Boolean);
    lens = [0];
    for (let i = 1; i < route.length; i++) lens.push(lens[i - 1] + route[i].distanceTo(route[i - 1]));
    total = lens[lens.length - 1];
    for (const id in mats) mats[id].emissiveIntensity = ROUTES[C.demo].includes(id) ? 0.12 : 0;
  };
  setRoute();
  const posAt = (d, out) => {
    let i = 1;
    while (i < lens.length - 1 && lens[i] < d) i++;
    const f = (d - lens[i - 1]) / Math.max(1e-6, lens[i] - lens[i - 1]);
    return out.lerpVectors(route[i - 1], route[i], Math.min(1, Math.max(0, f)));
  };
  let t = 0;
  const S = C.anim || (C.anim = { paused: false });
  const update = (dt, viewer) => {
    if (S.paused) return false;
    t += dt;
    const speed = 5; // units per second
    packets.forEach((m, k) => {
      const d = ((t * speed) + k * 1.4) % (total + 6);
      m.visible = d <= total;
      if (m.visible) { posAt(d, m.position); m.position.y += viewer.explode * 0.5; }
    });
    viewer.invalidate();
    return true;
  };

  const act = (id, ui) => {
    if (id.startsWith('d_')) { C.demo = id.slice(2); setRoute(); ui.refresh(); return; }
    let msg = '';
    if (C.demo === 'ftl') {
      if (id === 'reset') { C.F = newFlash(); msg = 'The drive is empty again.'; } else msg = ftlStep(C.F, id);
    } else if (C.demo === 'gc') {
      if (id === 'reset') { C.G = newFlash(); msg = 'The drive is empty again.'; } else msg = gcStep(C.G, id === 'gtrim' ? 'trim' : id);
    } else if (C.demo === 'wear') {
      if (id === 'year') { wearYear(C.W); msg = `Year ${C.W.years}: about ${C.W.years * 20} TB written so far.`; }
      else if (id === 'level') { const on = !C.W.level; C.W = newWear(C.W.limit); C.W.level = on; msg = `New drive, wear levelling ${on ? 'on' : 'off'}.`; }
      else if (id === 'reset') { const on = C.W.level; C.W = newWear(C.W.limit); C.W.level = on; msg = 'A new drive.'; }
    } else if (C.demo === 'ecc') {
      const E = C.E;
      if (id === 'readp') { const r = eccRead(E); msg = { hard: 'Corrected on the first read.', retry: 'Read retry needed.', soft: 'Soft decoding needed.', raid: 'Rebuilt from RAID parity.' }[r.stage]; }
      else if (id === 'age') { E.years++; E.last = null; msg = `${E.years} year${E.years > 1 ? 's' : ''} unpowered: charge has leaked.`; }
      else if (id === 'ewear') { E.kc = +(E.kc + (E.mode === 'QLC' ? 0.25 : 0.75)).toFixed(2); E.last = null; msg = `${Math.round(E.kc * 1000)} erase cycles.`; }
      else if (id === 'fresh') { E.years = 0; E.kc = 0; E.last = null; msg = 'A new drive.'; }
    }
    if (msg) ui.toast(msg);
    ui.refresh();
  };

  return { key: 'controller', group, parts, frameScale: 1.0, viewDir: new THREE.Vector3(0.1, 1.0, 0.75), initialExplode: 0, update, act, stop: () => {} };
}
