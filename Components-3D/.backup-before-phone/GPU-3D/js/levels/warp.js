// Level 4: what a warp scheduler does, in three small demonstrations.
// ① latency hiding  ② branch divergence  ③ memory coalescing.
// Timings shortened (Illustrative); the principles are Standard (NVIDIA CUDA documentation).
import * as THREE from 'three';
import { makePart } from './common.js';
import { mmTexture } from '../util/textures.js';

// A flat text label lying in the scene (not selectable).
function text(str, w, h, { color = '#e2e8f0', size = 0.6, align = 'left', bg = null } = {}) {
  const tex = mmTexture(w, h, 64, (ctx, W, H) => {
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = color; ctx.font = `${size}px DejaVu Sans, sans-serif`; ctx.textBaseline = 'middle';
    ctx.textAlign = align; ctx.fillText(str, align === 'center' ? W / 2 : align === 'right' ? W - 0.1 : 0.1, H / 2);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.raycast = () => {};
  return m;
}

function grid(cols, rows, cw, rd, h, gap = 0.12) {
  const n = cols * rows;
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(cw - gap, h, rd - gap), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), n);
  const o = new THREE.Object3D(), c = new THREE.Color(0x111827);
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    o.position.set((k - (cols - 1) / 2) * cw, h / 2, (r - (rows - 1) / 2) * rd); o.updateMatrix();
    m.setMatrixAt(r * cols + k, o.matrix); m.setColorAt(r * cols + k, c);
  }
  m.instanceColor.needsUpdate = true;
  m.computeBoundingSphere();
  return m;
}
const setC = (m, i, hex) => { m.setColorAt(i, new THREE.Color(hex)); };

// ---------- ① Latency hiding: a tiny scheduler simulation ----------
export function simulate(nWarps, cycles = 48, mem = 24) {
  // Each element: LD x, LD y, (wait for memory), FMA, ST. Then the next element.
  const prog = ['LD', 'LD', 'FMA', 'ST'];
  const warps = Array.from({ length: nWarps }, () => ({ pc: 0, readyAt: 0 }));
  const cells = Array.from({ length: nWarps }, () => Array(cycles).fill('idle'));
  const issue = Array(cycles).fill(false);
  let last = -1;
  for (let t = 0; t < cycles; t++) {
    for (let w = 0; w < nWarps; w++) if (warps[w].readyAt > t) cells[w][t] = 'wait';
    // Greedy-then-oldest: keep issuing from the same warp while it is ready, else the lowest-numbered ready warp.
    const order = [last, ...Array.from({ length: nWarps }, (_, i) => i)].filter((w) => w >= 0);
    for (const w of order) {
      if (warps[w].readyAt <= t) {
        const op = prog[warps[w].pc % 4];
        cells[w][t] = op;
        issue[t] = true; last = w;
        warps[w].pc++;
        warps[w].readyAt = op === 'LD' && warps[w].pc % 4 === 2 ? t + mem : t + 1; // FMA needs both loads
        break;
      }
    }
  }
  const half = issue.slice(cycles / 2);
  return { cells, issue, util: Math.round(100 * issue.filter(Boolean).length / cycles), steady: Math.round(100 * half.filter(Boolean).length / half.length) };
}

function buildHide(group, parts, state, ctx) {
  const n = state.hideWarps || 4, C = 60;
  const sim = simulate(n, C);
  const g = grid(C, n + 1, 1.0, 1.7, 0.5);
  group.add(g);
  parts.push(makePart(g, { id: 'cells', info: 'wCell', name: 'Issue slots (one per warp per cycle)', labelAnchor: new THREE.Vector3(C / 2, 0.5, -(n + 1) * 0.85) }));
  const z0 = -((n + 1) - 1) / 2 * 1.7;
  for (let w = 0; w < n; w++) { const t = text(`warp ${w}`, 5, 1.2, { align: 'right' }); t.position.set(-C / 2 - 3, 0.01, z0 + w * 1.7); group.add(t); }
  const tl = text('lanes busy', 5, 1.2, { align: 'right', color: '#fcd34d' }); tl.position.set(-C / 2 - 3, 0.01, z0 + n * 1.7); group.add(tl);
  const ax = text('cycle →  (each column is one clock cycle; memory wait shortened to 24 cycles)', 40, 1.2, { color: '#94a3b8', size: 0.55 }); ax.position.set(-C / 2 + 20, 0.01, z0 - 1.8); group.add(ax);
  const key = text('■ green: issued   ■ cyan: waiting for memory   ■ dark: ready, not chosen', 40, 1.2, { color: '#94a3b8', size: 0.55 }); key.position.set(-C / 2 + 20, 0.01, z0 + (n + 1) * 1.7); group.add(key);
  const colOf = (s) => ({ LD: 0x56ccf2, FMA: 0x22c55e, ST: 0x86efac, wait: 0x0e4a5c, idle: 0x1f2937 }[s]);
  let t = 0, col = 0;
  ctx.update = (dt) => {
    t += dt;
    if (col > C + 40) { col = 0; for (let i = 0; i < C * (n + 1); i++) setC(g, i, 0x111827); }
    while (t > 0.16) {
      t -= 0.16;
      if (col < C) {
        for (let w = 0; w < n; w++) { const s = sim.cells[w][col]; setC(g, w * C + col, s === 'LD' ? 0x22c55e : s === 'FMA' ? 0x22c55e : s === 'ST' ? 0x22c55e : colOf(s)); }
        setC(g, n * C + col, sim.issue[col] ? 0xfcd34d : 0x3b1d1d);
        if (col === C - 1) ctx.ui?.caption(1, -1, `${n} warp${n > 1 ? 's' : ''}: the lanes were busy in ${sim.util} % of all cycles, ${sim.steady} % in the second half. ${sim.steady < 30 ? 'Most of the time the only warp was waiting for memory.' : sim.steady < 95 ? 'Better: while some warps wait, others issue, but not enough to fill every cycle.' : 'Enough warps: after the first loads returned, the scheduler always found one that was ready.'}`, 'Illustrative');
      }
      col++;
    }
    g.instanceColor.needsUpdate = true;
    return true;
  };
  ctx.replay = () => { col = 0; t = 0; for (let i = 0; i < C * (n + 1); i++) setC(g, i, 0x111827); g.instanceColor.needsUpdate = true; ctx.ui?.caption(0); };
  return { frameScale: 1.05, viewDir: new THREE.Vector3(0, 1.6, 0.9) };
}

// ---------- ② Branch divergence ----------
function signs(pattern) {
  const R = () => Math.random() < 0.5;
  return Array.from({ length: 32 }, (_, i) => ({ all: true, half: i < 16, alt: i % 2 === 0, rand: R() }[pattern]));
}
function buildDiverge(group, parts, state, ctx) {
  const pat = state.divPattern || 'half';
  const pos = state.divSigns?.pat === pat ? state.divSigns.s : signs(pat);
  state.divSigns = { pat, s: pos };
  const p = pos.filter(Boolean).length;
  const rows = [
    { label: 'if (x > 0)', mask: pos.map(() => true) },
    { label: 'then: y = a·x', mask: pos, skip: p === 0 },
    { label: 'else: y = −x', mask: pos.map((v) => !v), skip: p === 32 },
    { label: 'store y', mask: pos.map(() => true) },
  ].filter((r) => !r.skip);
  const xr = grid(32, 1, 1.3, 1.3, 0.4);
  pos.forEach((v, i) => setC(xr, i, v ? 0x3b82f6 : 0xf97316));
  xr.position.z = -6; group.add(xr);
  parts.push(makePart(xr, { id: 'xs', info: 'wLane', name: 'x of each lane (blue +, orange −)', labelAnchor: new THREE.Vector3(21, 0.4, 0) }));
  const tx = text('x per lane:', 6, 1.2, { align: 'right', color: '#94a3b8' }); tx.position.set(-25, 0.01, -6); group.add(tx);
  const g = grid(32, rows.length, 1.3, 1.8, 0.6);
  group.add(g);
  parts.push(makePart(g, { id: 'lanes', info: 'wLane', name: 'Lanes × steps', labelAnchor: new THREE.Vector3(21, 0.6, -2) }));
  const z0 = -(rows.length - 1) / 2 * 1.8;
  rows.forEach((r, k) => { const t = text(r.label, 8, 1.2, { align: 'right' }); t.position.set(-26, 0.01, z0 + k * 1.8); group.add(t); });
  const useful = 32 * 2 + p + (32 - p), total = 32 * rows.length;
  let t = 0, row = 0;
  ctx.update = (dt) => {
    t += dt;
    if (t > 1.1) {
      t = 0;
      if (row < rows.length) {
        rows[row].mask.forEach((on, i) => setC(g, row * 32 + i, on ? 0x22c55e : 0x2a1e1e));
        g.instanceColor.needsUpdate = true;
        row++;
        if (row === rows.length) ctx.ui?.caption(1, -1, `${p} lanes take "then", ${32 - p} take "else". The warp spent ${rows.length} steps; useful lane-slots ${useful} of ${total}: ${Math.round(100 * useful / total)} % efficiency.${rows.length === 3 ? ' No divergence: the empty path was skipped entirely.' : ''}`, 'Standard');
      } else if (row > rows.length + 3) { row = 0; for (let i = 0; i < 32 * rows.length; i++) setC(g, i, 0x111827); g.instanceColor.needsUpdate = true; ctx.ui?.caption(0); }
      else row++;
    }
    return true;
  };
  return { frameScale: 1.05, viewDir: new THREE.Vector3(0, 1.6, 0.9) };
}

// ---------- ③ Memory coalescing ----------
function buildCoalesce(group, parts, state, ctx) {
  const pat = state.coPattern || 'seq';
  const SEG = 40, SW = 1.3;
  const idx = Array.from({ length: 32 }, (_, i) => ({ seq: i, s2: 2 * i, s32: 32 * i, rand: Math.floor(Math.random() * SEG * 32) }[pat]));
  const segOf = idx.map((e) => Math.floor(e / 32) % SEG);
  const touched = [...new Set(segOf)];
  const th = grid(32, 1, 1.3, 1.3, 0.5);
  for (let i = 0; i < 32; i++) setC(th, i, 0x22c55e);
  th.position.z = -7; group.add(th);
  parts.push(makePart(th, { id: 'threads', info: 'wLane', name: '32 threads of one warp', labelAnchor: new THREE.Vector3(21, 0.5, 0) }));
  const mem = grid(SEG, 1, SW, 2.2, 0.4, 0.06);
  for (let s = 0; s < SEG; s++) setC(mem, s, 0x1f2937);
  mem.position.z = 7; group.add(mem);
  parts.push(makePart(mem, { id: 'segs', info: 'wSeg', name: 'Memory: 40 segments of 128 bytes', labelAnchor: new THREE.Vector3(SEG * SW / 2, 0.4, 1.1) }));
  const lines = new THREE.BufferGeometry();
  const pts = [];
  idx.forEach((e, i) => {
    const x0 = (i - 15.5) * 1.3, s = segOf[i], within = (e % 32) / 32;
    const x1 = (s - (SEG - 1) / 2) * SW - SW / 2 + within * SW + SW / 64;
    pts.push(x0, 0.5, -6.3, x1, 0.4, 5.9);
  });
  lines.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const ln = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.0 }));
  ln.raycast = () => {}; group.add(ln);
  const t1 = text('threads 0 … 31', 10, 1.2, { color: '#94a3b8' }); t1.position.set(-26, 0.01, -9); group.add(t1);
  const t2 = text('memory, 128-byte segments', 14, 1.2, { color: '#94a3b8' }); t2.position.set(-24, 0.01, 9.5); group.add(t2);
  let t = 0, shown = false;
  ctx.update = (dt) => {
    t += dt;
    const k = Math.min(1, t / 1.5);
    ln.material.opacity = 0.85 * k;
    if (k >= 1 && !shown) {
      shown = true;
      touched.forEach((s) => setC(mem, s, 0xf2c94c)); mem.instanceColor.needsUpdate = true;
      const n = touched.length;
      ctx.ui?.caption(1, -1, `${n} segment${n > 1 ? 's' : ''} fetched = ${n * 128} bytes moved for 128 useful bytes: ${Math.round(100 / n)} % of the bandwidth did useful work.${n === 1 ? ' Perfectly coalesced.' : ''}`, 'Typical');
    }
    if (t > 7) { t = 0; shown = false; for (let s = 0; s < SEG; s++) setC(mem, s, 0x1f2937); mem.instanceColor.needsUpdate = true; ctx.ui?.caption(0); }
    return true;
  };
  return { frameScale: 1.05, viewDir: new THREE.Vector3(0, 1.6, 0.9) };
}

export function buildWarp(variant, state) {
  const group = new THREE.Group();
  const parts = [];
  const view = state.warpView || 'hide';
  const ctx = { ui: null, update: () => false, replay: null };
  const cam = (view === 'hide' ? buildHide : view === 'diverge' ? buildDiverge : buildCoalesce)(group, parts, state, ctx);
  return {
    key: 'warp', group, parts, ...cam,
    init(ui) { ctx.ui = ui; },
    update(dt, viewer) { const r = ctx.update(dt); viewer.invalidate(); return r; },
    act(id, ui) {
      ctx.ui = ui;
      if (id.startsWith('v-')) { state.warpView = id.slice(2); ui.reload(); return; }
      const W = { w1: 1, w4: 4, w8: 8 }[id];
      if (W) { state.hideWarps = W; ui.reload(); return; }
      if (id === 'replay') { ctx.replay?.(); return; }
      if (id.startsWith('p-')) { state.divPattern = id.slice(2); state.divSigns = null; ui.reload(); return; }
      if (id.startsWith('c-')) { state.coPattern = id.slice(2); ui.reload(); }
    },
    stop() { ctx.ui?.caption(0); },
  };
}
