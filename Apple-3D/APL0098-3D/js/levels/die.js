// Level 1: the S5L8900 die. Each floorplan block (Illustrative positions) is a raised tile; the bus
// strip joins them; dots show requests travelling to the memory controller. Actions: power view
// (four situations), follow one cache miss, pause traffic.
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces } from './common.js';
import { SOC, FLOOR, APL } from '../data/apl.js';
import { mmTexture, rng } from '../util/textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BASE_T = 0.25, TILE_T = 0.12;

// How busy each block is in four everyday situations (0 = off, 1 = flat out). Illustrative: Apple never published it.
export const SCEN = {
  sleep: { name: 'Asleep, waiting for a call', pll: 0.15, io: 0.15, memc: 0.08, aes: 0.02 },
  music: { name: 'Music, screen off', arm: 0.25, l1: 0.2, io: 0.6, nand: 0.35, memc: 0.3, bus: 0.3, pll: 0.3, aes: 0.2 },
  video: { name: 'Watching a video', video: 0.95, lcd: 0.8, memc: 0.7, bus: 0.75, arm: 0.3, l1: 0.3, nand: 0.5, io: 0.4, pll: 0.5, aes: 0.3 },
  game: { name: 'Playing a 3D game', gpu: 1, arm: 0.9, l1: 0.85, vfp: 0.7, memc: 0.9, bus: 0.95, lcd: 0.8, io: 0.4, pll: 0.6, sram: 0.3 },
};
const ORDER = [null, 'sleep', 'music', 'video', 'game'];

function tileTexture(b) {
  return mmTexture(b.w, b.h, 120, (ctx, W, H) => {
    ctx.fillStyle = b.c; ctx.fillRect(0, 0, W, H);
    const R = rng(b.id.length * 11 + 5);
    ctx.fillStyle = 'rgba(0,0,0,.09)';
    for (let i = 0; i < 160; i++) ctx.fillRect(R() * W, R() * H, 0.1 + R() * 0.3, 0.02);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 0.025;
    if (b.id === 'l1') { for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(i * W / 8, 0); ctx.lineTo(i * W / 8, H); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.lineWidth = 0.06; ctx.stroke(); }
    if (b.id === 'gpu') for (let i = 0; i < 6; i++) ctx.strokeRect(0.15 + (i % 3) * (W - 0.3) / 3, 0.2 + Math.floor(i / 3) * (H - 0.4) / 2, (W - 0.3) / 3 - 0.1, (H - 0.4) / 2 - 0.1);
    if (b.id === 'arm') { for (let i = 0; i < 8; i++) ctx.strokeRect(0.15 + i * (W - 0.3) / 8, H * 0.35, (W - 0.3) / 8 - 0.05, H * 0.3); }
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    const fs = Math.min(0.26, H * 0.24);
    ctx.font = `bold ${fs}px DejaVu Sans, sans-serif`;
    const words = b.name.split(' ');
    let line = '', y = fs * 1.3;
    for (const w of words) {
      const t = line ? `${line} ${w}` : w;
      if (ctx.measureText(t).width > W - 0.2 && line) { ctx.fillText(line, 0.1, y); y += fs * 1.15; line = w; } else line = t;
    }
    ctx.fillText(line, 0.1, y);
  });
}

export function buildDie(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.die || (state.die = { scen: null, paused: false, walk: -1 });
  const C = (b) => V(b.x + b.w / 2 - SOC.x / 2, 0, b.z + b.h / 2 - SOC.z / 2);
  const f = (id) => FLOOR.find((b) => b.id === id);

  const baseTop = new THREE.MeshStandardMaterial({ color: 0x1a2130, metalness: 0.3, roughness: 0.4 });
  const base = boxWithFaces(SOC.x, BASE_T, SOC.z, MAT.silicon(), baseTop, MAT.silicon());
  base.position.y = -BASE_T / 2;
  add(base, { id: 'base', info: 'dieBase', name: 'Silicon and wiring', drill: 'mos', labelMinExplode: 0.3, labelAnchor: V(-SOC.x / 2, BASE_T / 2, SOC.z / 2) });

  // bond pads round the edge
  const padMat = new THREE.MeshStandardMaterial({ color: 0xd4c08a, metalness: 0.8, roughness: 0.3 });
  const pads = new THREE.Group();
  for (let i = 0; i < 30; i++) {
    const t = -SOC.x / 2 + 0.3 + i * (SOC.x - 0.6) / 29;
    for (const [x, z] of [[t, -SOC.z / 2 + 0.12], [t, SOC.z / 2 - 0.12], [-SOC.x / 2 + 0.12, t], [SOC.x / 2 - 0.12, t]]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.1), padMat); p.position.set(x, 0.01, z); pads.add(p);
    }
  }
  group.add(pads);

  const tileMats = {}, centres = {};
  for (const b of FLOOR) {
    const top = MAT.textured(tileTexture(b), { roughness: 0.45, metalness: 0.1 });
    const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(b.c).multiplyScalar(0.6), roughness: 0.5 });
    const t = boxWithFaces(b.w - 0.04, TILE_T, b.h - 0.04, side, top, side);
    const c = C(b);
    t.position.set(c.x, TILE_T / 2, c.z);
    centres[b.id] = c; tileMats[b.id] = top;
    const drill = { arm: 'core', l1: 'core', vfp: 'core', gpu: 'gpu', memc: 'mddr' }[b.id] || null;
    add(t, { id: b.id, info: 'blk', extra: b.id, name: b.name, drill, label: b.id !== 'bus',
      labelAnchor: V(-b.w / 2 + 0.1, TILE_T / 2, -b.h / 2 + 0.1), explode: V(c.x * 0.3, 1.0 + (b.id === 'bus' ? 0.4 : 0), c.z * 0.3) });
  }

  // ----- Traffic on the bus: block → bus strip → memory controller -----
  const bus = f('bus');
  const busZ = C(bus).z, yF = TILE_T + 0.03;
  const SRC = [['arm', 0xf59e0b], ['gpu', 0xa78bfa], ['lcd', 0x94a3b8], ['video', 0x94a3b8], ['nand', 0x2dd4bf], ['arm', 0xf59e0b]];
  const memc = centres.memc;
  const dotGeo = new THREE.SphereGeometry(0.07, 10, 8);
  const dots = [];
  for (let i = 0; i < 24; i++) {
    const [src, col] = SRC[i % SRC.length];
    const m = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: col }));
    const a = centres[src];
    m.userData = { src, t: (i * 0.173) % 1, pts: [V(a.x, yF, a.z), V(a.x, yF, busZ), V(memc.x, yF, busZ), V(memc.x, yF, memc.z)] };
    group.add(m); dots.push(m);
  }
  const along = (pts, t, out) => {
    let total = 0; const seg = [];
    for (let i = 0; i < pts.length - 1; i++) { const l = pts[i].distanceTo(pts[i + 1]); seg.push(l); total += l; }
    let d = Math.max(0, Math.min(1, t)) * total;
    for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) return out.lerpVectors(pts[i], pts[i + 1], seg[i] ? Math.min(1, d / seg[i]) : 1); d -= seg[i]; }
    return out.copy(pts[0]);
  };

  // ----- Power view -----
  const COLD = new THREE.Color(0x3a0a04), HOT = new THREE.Color(0xffc040), OFF = new THREE.Color(0x16181e);
  const paint = () => {
    const sc = S.scen ? SCEN[S.scen] : null;
    for (const b of FLOOR) {
      const m = tileMats[b.id];
      if (!m.userData.map) m.userData.map = m.map;
      if (!sc) { m.map = m.userData.map; m.color.setHex(0xffffff); m.emissive.setHex(0x000000); m.needsUpdate = true; continue; }
      const p = sc[b.id] ?? 0;
      m.map = null; m.needsUpdate = true;
      if (p < 0.02) { m.color.copy(OFF); m.emissive.setHex(0x000000); }
      else { m.color.copy(COLD).lerp(HOT, p * p); m.emissive.copy(m.color).multiplyScalar(0.4 * p); }
    }
  };
  paint();
  const active = (src) => !S.scen || (SCEN[S.scen][src] ?? 0) > 0.1;

  // ----- Follow one cache miss -----
  const walker = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  walker.visible = false; group.add(walker);
  const up = V(memc.x, 2.6, memc.z);
  const WALK = [
    { pts: [V(centres.arm.x, yF, centres.arm.z)], text: `The CPU wants 4 bytes at some address. It looks first in its 16 KB L1 data cache (1 cycle to start, a few to finish). Here the line is not there: a miss.` },
    { pts: [V(centres.l1.x, yF, centres.l1.z), V(centres.l1.x, yF, busZ)], text: 'With no L2 cache on this chip, the miss goes straight onto the AXI bus as a request for the whole 32-byte line, so that the neighbouring bytes come too.' },
    { pts: [V(memc.x, yF, busZ), V(memc.x, yF, memc.z)], text: 'The bus runs at about 103 MHz, a quarter of the CPU\'s clock. The memory controller turns the request into Mobile DDR commands: ACTIVATE the row, then READ the column.' },
    { pts: [up], text: 'The signals leave through the die\'s pads, the bond wires and the ring of PoP balls, up to the memory die stacked on top. The row is opened, and 32 bytes come back as a burst of 16 transfers of 16 bits.' },
    { pts: [V(memc.x, yF, memc.z), V(memc.x, yF, busZ), V(centres.l1.x, yF, busZ), V(centres.l1.x, yF, centres.l1.z)], text: `The line is written into the L1 and the waiting instruction continues. In all, about 180 ns (7-cpu.com, measured on this core): ≈ ${Math.round(0.18 * APL.mhz)} CPU cycles in which a 1-wide, in-order core can do almost nothing. This is why caches, and later an L2, mattered so much.` },
  ];
  let wt = 0, vref = null;

  const update = (dt, viewer) => {
    vref = viewer;
    let moved = false;
    if (!S.paused) {
      for (const d of dots) {
        d.visible = active(d.userData.src) && S.walk < 0;
        if (!d.visible) continue;
        d.userData.t = (d.userData.t + dt * 0.4) % 1;
        along(d.userData.pts, d.userData.t, d.position);
      }
      moved = true;
    } else dots.forEach((d) => { d.visible = false; });
    if (S.walk >= 0) {
      wt = Math.min(1, wt + dt * 0.7);
      const w = WALK[S.walk];
      const from = S.walk === 0 ? w.pts[0] : WALK[S.walk - 1].pts[WALK[S.walk - 1].pts.length - 1];
      along([from, ...w.pts], wt, walker.position);
      walker.visible = true;
      moved = true;
    } else walker.visible = false;
    if (moved) viewer.invalidate();
    return moved;
  };

  const act = (id, ui) => {
    if (id === 'power') {
      const i = (ORDER.indexOf(S.scen) + 1) % ORDER.length;
      S.scen = ORDER[i]; paint();
      if (S.scen) ui.caption(i, ORDER.length - 1, `Power view: ${SCEN[S.scen].name}. Dark blocks are switched off or clock-stopped; the brighter the colour, the harder the block works. Which blocks wake for which task is drawn from what each block does; the levels themselves are Illustrative.`, 'Illustrative');
      else { ui.caption(0); ui.toast('Power view off.'); }
      vref?.invalidate();
      return;
    }
    if (id === 'miss') {
      S.walk = S.walk + 1 >= WALK.length ? -1 : S.walk + 1; wt = 0;
      if (S.walk >= 0) ui.caption(S.walk + 1, WALK.length, `${WALK[S.walk].text}  (press again for the next step)`, S.walk === 4 ? 'Typical' : 'Illustrative');
      else { ui.caption(0); ui.toast('Cache miss walk finished.'); }
      return;
    }
    if (id === 'traffic') { S.paused = !S.paused; ui.toast(S.paused ? 'Traffic paused.' : 'Traffic: amber CPU, violet GPU, grey display and video, teal flash, all heading for the memory controller.'); }
  };
  const init = () => { if (S.walk >= 0) S.walk = -1; };

  return { key: 'die', group, parts, frameScale: 0.95, viewDir: V(0.1, 1.0, 0.75), initialExplode: 0, update, act, init, stop: () => {} };
}
