// Level 4: logic. Three boards, one shown at a time: a full adder, a flip-flop with its
// clock, and an SRAM cell beside a DRAM cell. Wires are drawn on the board and redrawn
// whenever a value changes; gates, pads and cells are 3D parts.
// Board coordinates: u to the right, v downwards (0..W, 0..H); 3D x = u - W/2, z = v - H/2.
import * as THREE from 'three';
import { makePart, MAT } from './common.js';

const W = 15, H = 9;
const ON = '#22d3ee', OFF = '#334155', BOARD = '#0f1a2b';
const X = (u) => u - W / 2, Z = (v) => v - H / 2;

// ---------- Board with a redrawable canvas ----------
function makeBoard(draw) {
  const px = 110;
  const c = document.createElement('canvas');
  c.width = W * px; c.height = H * px;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(W, 0.2, H), [0, 0, 0, 0, 0, 0].map((_, i) => i === 2 ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }) : new THREE.MeshStandardMaterial({ color: 0x0b1220 })));
  mesh.position.y = -0.1;
  const redraw = () => {
    ctx.setTransform(px, 0, 0, px, 0, 0);
    ctx.fillStyle = BOARD; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(148,163,184,.07)'; ctx.lineWidth = 0.01;
    for (let u = 0; u <= W; u += 0.5) { ctx.beginPath(); ctx.moveTo(u, 0); ctx.lineTo(u, H); ctx.stroke(); }
    for (let v = 0; v <= H; v += 0.5) { ctx.beginPath(); ctx.moveTo(0, v); ctx.lineTo(W, v); ctx.stroke(); }
    draw(ctx);
    tex.needsUpdate = true;
  };
  return { mesh, redraw };
}

function wire(ctx, pts, on, width = 0.07) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (on) { ctx.strokeStyle = 'rgba(34,211,238,.25)'; ctx.lineWidth = width * 3.2; path(ctx, pts); ctx.stroke(); }
  ctx.strokeStyle = on ? ON : OFF; ctx.lineWidth = width; path(ctx, pts); ctx.stroke();
}
function path(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]); }
function dot(ctx, u, v, on) { ctx.fillStyle = on ? ON : '#475569'; ctx.beginPath(); ctx.arc(u, v, 0.09, 0, 7); ctx.fill(); }
function text(ctx, s, u, v, size = 0.32, color = '#cbd5e1', align = 'center', bold = false) {
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.font = `${bold ? 'bold ' : ''}${size}px "DejaVu Sans", sans-serif`; ctx.fillText(s, u, v);
}

// ---------- 3D pieces ----------
function gateShape(kind) {
  const s = new THREE.Shape();
  if (kind === 'and') {
    s.moveTo(-0.8, -0.6); s.lineTo(0.1, -0.6); s.absarc(0.1, 0, 0.6, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-0.8, 0.6); s.lineTo(-0.8, -0.6);
  } else {
    s.moveTo(-0.8, -0.6); s.quadraticCurveTo(0.25, -0.6, 0.8, 0); s.quadraticCurveTo(0.25, 0.6, -0.8, 0.6); s.quadraticCurveTo(-0.45, 0, -0.8, -0.6);
  }
  const shapes = [s];
  if (kind === 'xor') {
    const a = new THREE.Shape();
    a.moveTo(-1.02, -0.6); a.quadraticCurveTo(-0.67, 0, -1.02, 0.6); a.lineTo(-0.94, 0.6); a.quadraticCurveTo(-0.59, 0, -0.94, -0.6); a.lineTo(-1.02, -0.6);
    shapes.push(a);
  }
  const g = new THREE.ExtrudeGeometry(shapes, { depth: 0.35, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  g.rotateX(-Math.PI / 2);
  return g;
}
function inverterShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.5, -0.45); s.lineTo(0.4, 0); s.lineTo(-0.5, 0.45); s.lineTo(-0.5, -0.45);
  const b = new THREE.Shape(); b.absarc(0.52, 0, 0.12, 0, Math.PI * 2, false);
  const g = new THREE.ExtrudeGeometry([s, b], { depth: 0.3, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}
const litMat = (on, base = 0x64748b) => new THREE.MeshStandardMaterial({ color: on ? 0x67e8f9 : base, emissive: on ? 0x0e7490 : 0x000000, emissiveIntensity: on ? 1.2 : 0, roughness: 0.45 });
function setLit(mesh, on, base = 0x64748b) {
  const m = mesh.material;
  m.color.set(on ? 0x67e8f9 : base); m.emissive.set(on ? 0x0e7490 : 0x000000); m.emissiveIntensity = on ? 1.2 : 0;
}
function pad(u, v, r = 0.38) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, 28), litMat(false));
  m.position.set(X(u), 0.15, Z(v));
  return m;
}

// =====================================================================
export function buildLogic(fusing, st = {}) {
  const view = st.logicView || 'adder';
  if (view === 'ff') return buildFlipFlop();
  if (view === 'cell') return buildCells();
  return buildAdder();
}

// ---------- Full adder ----------
function buildAdder() {
  const group = new THREE.Group();
  const parts = [];
  const v = { A: 1, B: 0, Cin: 1 };
  const G = { x1: [5.2, 2.3], x2: [9.6, 3.3], n1: [5.2, 7.0], n2: [9.6, 5.5], o1: [12.2, 6.2] };
  const inT = (g, xor) => [G[g][0] - (xor ? 0.95 : 0.8), G[g][1] - 0.3];
  const inB = (g, xor) => [G[g][0] - (xor ? 0.95 : 0.8), G[g][1] + 0.3];
  const out = (g) => [G[g][0] + 0.8, G[g][1]];
  const PADS = { A: [1.0, 1.6], B: [1.0, 3.2], Cin: [1.0, 5.8], S: [14.2, 3.3], Cout: [14.2, 6.2] };

  const calc = () => {
    const x1 = v.A ^ v.B, s = x1 ^ v.Cin, n1 = v.A & v.B, n2 = x1 & v.Cin, c = n1 | n2;
    return { x1, s, n1, n2, c };
  };

  const board = makeBoard((ctx) => {
    const r = calc();
    text(ctx, '1-bit full adder', 0.5, 0.45, 0.4, '#e2e8f0', 'left', true);
    // A
    wire(ctx, [[1.4, 1.6], [3.0, 1.6], [3.0, 2.0], inT('x1', 1)], v.A);
    wire(ctx, [[3.0, 2.0], [3.0, 6.7], inT('n1')], v.A); dot(ctx, 3.0, 2.0, v.A);
    // B
    wire(ctx, [[1.4, 3.2], [3.6, 3.2], [3.6, 2.6], inB('x1', 1)], v.B);
    wire(ctx, [[3.6, 3.2], [3.6, 7.3], inB('n1')], v.B); dot(ctx, 3.6, 3.2, v.B);
    // Cin
    wire(ctx, [[1.4, 5.8], inB('n2')], v.Cin);
    wire(ctx, [[7.6, 5.8], [7.6, 3.6], inB('x2', 1)], v.Cin); dot(ctx, 7.6, 5.8, v.Cin);
    // X1 out
    wire(ctx, [out('x1'), [7.0, 2.3], [7.0, 3.0], inT('x2', 1)], r.x1);
    wire(ctx, [[7.0, 3.0], [7.0, 5.2], inT('n2')], r.x1); dot(ctx, 7.0, 3.0, r.x1);
    // to outputs
    wire(ctx, [out('x2'), [13.8, 3.3]], r.s);
    wire(ctx, [out('n1'), [10.8, 7.0], [10.8, 6.5], inB('o1')], r.n1);
    wire(ctx, [out('n2'), [11.0, 5.5], [11.0, 5.9], inT('o1')], r.n2);
    wire(ctx, [out('o1'), [13.8, 6.2]], r.c);
    // names
    text(ctx, 'A', 1.0, 0.95, 0.34, '#e2e8f0', 'center', true); text(ctx, 'B', 1.0, 2.55, 0.34, '#e2e8f0', 'center', true); text(ctx, 'Cin', 1.0, 5.15, 0.34, '#e2e8f0', 'center', true);
    text(ctx, 'S', 14.2, 2.65, 0.34, '#e2e8f0', 'center', true); text(ctx, 'Cout', 14.2, 5.55, 0.34, '#e2e8f0', 'center', true);
    for (const [g, n] of [['x1', 'XOR'], ['x2', 'XOR'], ['n1', 'AND'], ['n2', 'AND'], ['o1', 'OR']]) text(ctx, n, G[g][0], G[g][1] + 0.95, 0.26, '#94a3b8');
    const sum = v.A + v.B + v.Cin;
    text(ctx, `A + B + Cin = ${v.A} + ${v.B} + ${v.Cin} = ${sum}  =  binary ${r.c}${r.s}   →   Cout = ${r.c},  S = ${r.s}`, 7.5, 8.45, 0.34, '#f8fafc', 'center', true);
  });
  group.add(board.mesh);

  const gates = {};
  for (const [g, kind] of [['x1', 'xor'], ['x2', 'xor'], ['n1', 'and'], ['n2', 'and'], ['o1', 'or']]) {
    const m = new THREE.Mesh(gateShape(kind), litMat(false));
    m.position.set(X(G[g][0]), 0.02, Z(G[g][1]));
    group.add(m); gates[g] = m;
    parts.push(makePart(m, { id: g, info: kind, name: `${kind.toUpperCase()} gate`, label: false, drill: 'transistor', explode: new THREE.Vector3(0, 1.2, 0) }));
  }
  const pads = {};
  for (const n of ['A', 'B', 'Cin', 'S', 'Cout']) {
    const isIn = ['A', 'B', 'Cin'].includes(n);
    const m = pad(...PADS[n], isIn ? 0.38 : 0.32);
    group.add(m); pads[n] = m;
    parts.push(makePart(m, { id: `pad-${n}`, info: isIn ? 'padIn' : 'padOut', extra: n, name: isIn ? `Input ${n} (click to switch)` : `Output ${n}`, label: false, explode: new THREE.Vector3(0, 0.6, 0) }));
    if (isIn) m.userData.onPick = (ui) => { v[n] ^= 1; refresh(); ui.toast(`${n} = ${v[n]}`); };
  }

  function refresh() {
    const r = calc();
    setLit(gates.x1, r.x1); setLit(gates.x2, r.s); setLit(gates.n1, r.n1); setLit(gates.n2, r.n2); setLit(gates.o1, r.c);
    setLit(pads.A, v.A, 0x475569); setLit(pads.B, v.B, 0x475569); setLit(pads.Cin, v.Cin, 0x475569); setLit(pads.S, r.s, 0x475569); setLit(pads.Cout, r.c, 0x475569);
    board.redraw();
    level.dirty = true;
  }
  const level = { key: 'logic', group, parts, frameScale: 0.62, viewDir: new THREE.Vector3(0, 1.6, 0.85),
    update() { if (level.dirty) { level.dirty = false; return true; } return false; } };
  refresh();
  return level;
}

// ---------- Flip-flop with clock ----------
function buildFlipFlop() {
  const group = new THREE.Group();
  const parts = [];
  const PERIOD = 2.0;
  let t = 0, D = 1, Q = 0, master = 0, clk = 0, hist = [], lastDraw = 0;

  const WV = { u0: 3.2, u1: 14.6, v0: 6.0, span: 8 }; // waveform area and seconds shown
  const board = makeBoard((ctx) => {
    text(ctx, 'D flip-flop and clock', 0.5, 0.45, 0.4, '#e2e8f0', 'left', true);
    wire(ctx, [[1.6, 2.6], [5.0, 2.6]], D); text(ctx, 'D', 1.2, 1.95, 0.34, '#e2e8f0', 'center', true);
    wire(ctx, [[1.6, 4.4], [5.0, 4.4]], clk); text(ctx, 'CLK', 1.2, 3.75, 0.3, '#e2e8f0', 'center', true);
    wire(ctx, [[8.6, 2.6], [12.6, 2.6]], Q); text(ctx, 'Q', 13.1, 1.95, 0.34, '#e2e8f0', 'center', true);
    // Waveforms
    ctx.fillStyle = '#0b1424'; ctx.fillRect(WV.u0 - 2.6, WV.v0 - 0.3, WV.u1 - WV.u0 + 2.8, 3.1);
    const rows = [['CLK', 'clk', 0], ['D', 'd', 1], ['Q', 'q', 2]];
    for (const [name, key, i] of rows) {
      const base = WV.v0 + 0.75 + i * 0.95;
      text(ctx, name, WV.u0 - 0.5, base - 0.25, 0.28, '#cbd5e1', 'right', true);
      ctx.strokeStyle = 'rgba(148,163,184,.2)'; ctx.lineWidth = 0.01; ctx.beginPath(); ctx.moveTo(WV.u0, base); ctx.lineTo(WV.u1, base); ctx.stroke();
      ctx.strokeStyle = key === 'clk' ? '#a78bfa' : key === 'd' ? '#f5a524' : ON; ctx.lineWidth = 0.05; ctx.beginPath();
      hist.forEach((h, k) => {
        const u = WV.u1 - (t - h.t) / WV.span * (WV.u1 - WV.u0);
        const y = base - h[key] * 0.55;
        if (k === 0) ctx.moveTo(Math.max(WV.u0, u), y); else ctx.lineTo(Math.max(WV.u0, u), y);
      });
      ctx.stroke();
    }
    // rising-edge markers
    ctx.strokeStyle = 'rgba(167,139,250,.35)'; ctx.lineWidth = 0.015;
    for (let k = 1; k < hist.length; k++) if (hist[k].clk && !hist[k - 1].clk) { const u = WV.u1 - (t - hist[k].t) / WV.span * (WV.u1 - WV.u0); if (u > WV.u0) { ctx.beginPath(); ctx.moveTo(u, WV.v0); ctx.lineTo(u, WV.v0 + 2.7); ctx.stroke(); } }
    text(ctx, 'Q copies D only at the rising edges of CLK (faint lines). Click D to change it.', 8.9, WV.v0 - 0.62, 0.27, '#94a3b8');
  });
  group.add(board.mesh);

  const dPad = pad(1.2, 2.6); group.add(dPad);
  parts.push(makePart(dPad, { id: 'pad-D', info: 'padIn', extra: 'D', name: 'Input D (click to switch)', label: false, explode: new THREE.Vector3(0, 0.6, 0) }));
  dPad.userData.onPick = (ui) => { D ^= 1; ui.toast(`D = ${D}. Q will follow at the next rising clock edge.`); };
  const cPad = pad(1.2, 4.4); group.add(cPad);
  parts.push(makePart(cPad, { id: 'clk', info: 'clk', name: 'Clock', label: false, explode: new THREE.Vector3(0, 0.6, 0) }));
  const qPad = pad(13.1, 2.6, 0.32); group.add(qPad);
  parts.push(makePart(qPad, { id: 'pad-Q', info: 'padOut', extra: 'Q', name: 'Output Q', label: false, explode: new THREE.Vector3(0, 0.6, 0) }));

  // The flip-flop: a lid over two latches.
  const ffU = 6.8, ffV = 3.5;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.7, 2.8), new THREE.MeshStandardMaterial({ color: 0x3c5f7f, roughness: 0.5, transparent: false }));
  lid.position.set(X(ffU), 0.35, Z(ffV));
  lid.userData.shell = true;
  group.add(lid);
  parts.push(makePart(lid, { id: 'ff', info: 'ff', name: 'D flip-flop', label: false, explode: new THREE.Vector3(0, 2.2, 0) }));
  const mL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 2.2), litMat(false, 0x475569));
  mL.position.set(X(ffU - 0.85), 0.2, Z(ffV)); group.add(mL);
  parts.push(makePart(mL, { id: 'master', info: 'latch', extra: 'Master', name: 'Master latch', label: false, explode: new THREE.Vector3(0, 0.5, 0) }));
  const sL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 2.2), litMat(false, 0x475569));
  sL.position.set(X(ffU + 0.85), 0.2, Z(ffV)); group.add(sL);
  parts.push(makePart(sL, { id: 'slave', info: 'latch', extra: 'Slave', name: 'Slave latch', label: false, explode: new THREE.Vector3(0, 0.5, 0) }));

  return {
    key: 'logic', group, parts, frameScale: 0.62, viewDir: new THREE.Vector3(0, 1.6, 0.85),
    update(dt) {
      t += dt;
      const newClk = (t % PERIOD) < PERIOD / 2 ? 1 : 0;
      if (newClk && !clk) Q = master;        // rising edge: slave takes the master's value
      clk = newClk;
      if (!clk) master = D;                   // master is transparent while the clock is low
      hist.push({ t, clk, d: D, q: Q });
      while (hist.length && t - hist[0].t > WV.span + 0.5) hist.shift();
      setLit(dPad, D, 0x475569); setLit(cPad, clk, 0x475569); setLit(qPad, Q, 0x475569);
      setLit(mL, master, 0x475569); setLit(sL, Q, 0x475569);
      if (t - lastDraw > 0.08) { lastDraw = t; board.redraw(); }
      return true;
    },
  };
}

// ---------- SRAM cell beside a DRAM cell ----------
function buildCells() {
  const group = new THREE.Group();
  const parts = [];
  const s = { written: 1, q: 1, wl: 0, bl: 0.5, blb: 0.5, dWl: 0, dBl: 0.5, charge: 1, note: '' };
  let anim = null, t = 0, lastDraw = 0;

  const board = makeBoard((ctx) => {
    text(ctx, 'SRAM: 6 transistors', 3.8, 0.45, 0.36, '#e2e8f0', 'center', true);
    text(ctx, 'DRAM: 1 transistor + 1 capacitor', 11.3, 0.45, 0.36, '#e2e8f0', 'center', true);
    ctx.strokeStyle = 'rgba(148,163,184,.25)'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(7.6, 0.2); ctx.lineTo(7.6, 8.8); ctx.stroke();
    // SRAM: wordline, bitlines, nodes
    wire(ctx, [[0.6, 1.3], [7.0, 1.3]], s.wl, 0.09); text(ctx, 'wordline', 4.0, 1.0, 0.24, '#94a3b8', 'center');
    const blc = (x) => x > 0.75 ? ON : x < 0.25 ? OFF : '#64748b';
    for (const [u, val, name] of [[1.2, s.bl, 'BL'], [6.4, s.blb, 'BL̄']]) {
      ctx.strokeStyle = blc(val); ctx.lineWidth = 0.09; ctx.beginPath(); ctx.moveTo(u, 1.0); ctx.lineTo(u, 7.6); ctx.stroke();
      text(ctx, name, u, 7.95, 0.28, '#cbd5e1', 'center', true);
    }
    wire(ctx, [[1.2, 3.0], [1.75, 3.0]], s.q); wire(ctx, [[2.45, 3.0], [2.8, 3.0], [2.8, 3.6], [3.25, 3.6]], s.q); // Q node
    wire(ctx, [[2.8, 3.6], [2.8, 5.6], [3.25, 5.6]], s.q, 0.05);
    wire(ctx, [[4.85, 3.6], [5.15, 3.6], [5.15, 3.0], [5.55, 3.0]], 1 - s.q); wire(ctx, [[6.25, 3.0], [6.4, 3.0]], 1 - s.q);
    wire(ctx, [[5.15, 3.6], [5.15, 5.6], [4.6, 5.6]], 1 - s.q, 0.05);
    wire(ctx, [[2.1, 1.3], [2.1, 2.7]], s.wl, 0.04); wire(ctx, [[5.9, 1.3], [5.9, 2.7]], s.wl, 0.04);
    text(ctx, `Q = ${s.q}`, 2.8, 4.6, 0.28, s.q ? ON : '#94a3b8', 'right', true);
    text(ctx, `Q̄ = ${1 - s.q}`, 5.3, 4.6, 0.28, !s.q ? ON : '#94a3b8', 'left', true);
    text(ctx, 'The loop holds itself: no refresh needed.', 3.8, 6.9, 0.25, '#94a3b8');
    // DRAM
    wire(ctx, [[8.2, 1.3], [14.6, 1.3]], s.dWl, 0.09); text(ctx, 'wordline', 14.5, 1.0, 0.24, '#94a3b8', 'right');
    ctx.strokeStyle = blc(s.dBl); ctx.lineWidth = 0.09; ctx.beginPath(); ctx.moveTo(9.0, 1.0); ctx.lineTo(9.0, 7.6); ctx.stroke();
    text(ctx, 'BL', 9.0, 7.95, 0.28, '#cbd5e1', 'center', true);
    wire(ctx, [[9.0, 3.0], [10.0, 3.0]], s.dBl > 0.75);
    wire(ctx, [[10.9, 3.0], [12.2, 3.0], [12.2, 3.9]], s.charge > 0.5);
    wire(ctx, [[10.45, 1.3], [10.45, 2.6]], s.dWl, 0.04);
    wire(ctx, [[12.2, 6.3], [12.2, 6.9]], 0, 0.05); ctx.fillStyle = '#475569'; ctx.fillRect(11.8, 6.9, 0.8, 0.06);
    text(ctx, `charge ${Math.round(s.charge * 100)}%${s.charge < 0.55 ? '  (refresh needed!)' : ''}`, 13.0, 5.1, 0.26, s.charge < 0.55 ? '#f87171' : '#93c5fd', 'left', true);
    text(ctx, 'Charge leaks away (greatly sped up here).', 11.9, 7.5, 0.24, '#94a3b8');
    if (s.note) {
      ctx.font = 'bold 0.27px "DejaVu Sans", sans-serif';
      const words = s.note.split(' '), lines = ['']; 
      for (const w of words) { const t = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w; if (ctx.measureText(t).width > 14.2 && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = t; }
      const top = 8.6 - (lines.length - 1) * 0.34;
      lines.forEach((l, i) => text(ctx, l, 7.5, top + i * 0.34, 0.27, '#f8fafc', 'center', true));
    }
  });
  group.add(board.mesh);

  // SRAM: two inverters (cross-coupled) and two access transistors.
  const inv1 = new THREE.Mesh(inverterShape(), litMat(false, 0x64748b)); inv1.position.set(X(4.05), 0.02, Z(3.6)); group.add(inv1);
  const inv2 = new THREE.Mesh(inverterShape(), litMat(false, 0x64748b)); inv2.position.set(X(3.95), 0.02, Z(5.6)); inv2.rotation.y = Math.PI; group.add(inv2);
  parts.push(makePart(inv1, { id: 'inv1', info: 'sramInv', name: 'Inverter (Q → Q̄)', label: false, explode: new THREE.Vector3(0, 1.2, 0) }));
  parts.push(makePart(inv2, { id: 'inv2', info: 'sramInv', name: 'Inverter (Q̄ → Q)', label: false, explode: new THREE.Vector3(0, 1.2, 0) }));
  const accGeo = new THREE.BoxGeometry(0.7, 0.35, 0.6);
  const acc1 = new THREE.Mesh(accGeo, litMat(false, 0x7c6f9c)); acc1.position.set(X(2.1), 0.18, Z(3.0)); group.add(acc1);
  const acc2 = new THREE.Mesh(accGeo, litMat(false, 0x7c6f9c)); acc2.position.set(X(5.9), 0.18, Z(3.0)); group.add(acc2);
  parts.push(makePart(acc1, { id: 'acc1', info: 'sramAcc', name: 'Access transistor', label: false, explode: new THREE.Vector3(0, 0.8, 0) }));
  parts.push(makePart(acc2, { id: 'acc2', info: 'sramAcc', name: 'Access transistor', label: false, explode: new THREE.Vector3(0, 0.8, 0) }));

  // DRAM: access transistor and capacitor with a charge "fill".
  const dT = new THREE.Mesh(accGeo, litMat(false, 0x7c6f9c)); dT.position.set(X(10.45), 0.18, Z(3.0)); group.add(dT);
  parts.push(makePart(dT, { id: 'dramT', info: 'dramT', name: 'Access transistor', label: false, explode: new THREE.Vector3(0, 0.8, 0) }));
  const cap = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.2, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 2.0, 32), new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x1d4ed8, emissiveIntensity: 0.9 }));
  shell.position.y = 1.1; cap.add(shell, fill);
  cap.position.set(X(12.2), 0, Z(5.1)); group.add(cap);
  parts.push(makePart(cap, { id: 'dramC', info: 'dramC', name: 'Storage capacitor', label: false, explode: new THREE.Vector3(0, 1.0, 0) }));

  function show() {
    setLit(inv1, 1 - s.q, 0x64748b); setLit(inv2, s.q, 0x64748b); // lit when its output is 1
    setLit(acc1, s.wl, 0x7c6f9c); setLit(acc2, s.wl, 0x7c6f9c); setLit(dT, s.dWl, 0x7c6f9c);
    const h = Math.max(0.02, s.charge) * 2.0;
    fill.scale.y = Math.max(0.01, s.charge); fill.position.y = 0.05 + h / 2;
    fill.material.color.set(s.charge < 0.55 ? 0x60a5fa : 0x3b82f6);
  }

  // Short scripted sequences for write, read and refresh.
  function run(kind, ui) {
    const steps = [];
    const wr = (b) => [
      { d: 0.6, f: () => { s.bl = b; s.blb = 1 - b; s.dBl = b; s.note = `Bitlines driven to ${b} (and its opposite on BL̄).`; } },
      { d: 1.0, f: () => { s.wl = 1; s.dWl = 1; s.q = b; s.charge = b; s.written = b; s.note = 'Wordline rises: the access transistors open and the cells take the new value.'; } },
      { d: 0.8, f: () => { s.wl = 0; s.dWl = 0; s.bl = s.blb = s.dBl = 0.5; s.note = `Wordline falls: both cells now hold ${b}.`; } },
    ];
    if (kind === 'write1') steps.push(...wr(1));
    if (kind === 'write0') steps.push(...wr(0));
    if (kind === 'read') {
      const dv = s.charge > 0.55 ? 1 : 0;
      steps.push(
        { d: 0.8, f: () => { s.bl = s.blb = s.dBl = 0.5; s.note = 'Both bitlines are precharged to half the supply voltage.'; } },
        { d: 1.2, f: () => { s.wl = 1; s.dWl = 1; s.bl = s.q ? 0.6 : 0.4; s.blb = s.q ? 0.4 : 0.6; s.dBl = s.charge > 0.5 ? 0.58 : 0.42; s.charge = 0.5; s.note = 'Wordline rises. SRAM: the loop pulls one bitline down. DRAM: the charge spreads onto the bitline, and the cell is drained.'; } },
        { d: 1.2, f: () => { s.bl = s.q; s.blb = 1 - s.q; s.dBl = dv; s.charge = dv; s.note = `Sense amplifiers decide: SRAM read ${s.q}, DRAM read ${dv}. DRAM must write the value back (restore).`; } },
        { d: 0.8, f: () => { s.wl = 0; s.dWl = 0; s.bl = s.blb = s.dBl = 0.5; s.note = dv === s.written ? 'Done. SRAM was never disturbed; DRAM was read and restored.' : 'DRAM had leaked too far: it read 0 although 1 was written. Regular refresh prevents this.'; } },
      );
    }
    if (kind === 'refresh') {
      const dv = s.charge > 0.55 ? 1 : 0;
      steps.push(
        { d: 1.0, f: () => { s.dWl = 1; s.dBl = s.charge > 0.5 ? 0.58 : 0.42; s.note = 'Refresh = read and write back, row by row, every 64 ms.'; } },
        { d: 1.0, f: () => { s.dBl = dv; s.charge = dv; s.note = dv ? 'The charge is topped up to full.' : 'Too late: the charge was below the threshold, so it is restored as 0.'; } },
        { d: 0.6, f: () => { s.dWl = 0; s.dBl = 0.5; } },
      );
    }
    anim = { steps, i: 0, wait: 0 };
    ui?.toast?.({ write1: 'Writing 1 into both cells.', write0: 'Writing 0 into both cells.', read: 'Reading both cells.', refresh: 'Refreshing the DRAM cell.' }[kind]);
  }

  show();
  return {
    key: 'logic', group, parts, frameScale: 0.62, viewDir: new THREE.Vector3(0, 1.6, 0.85),
    update(dt) {
      t += dt;
      if (anim) {
        anim.wait -= dt;
        if (anim.wait <= 0) {
          const st = anim.steps[anim.i++];
          if (st) { st.f(); anim.wait = st.d; } else anim = null;
        }
      }
      if (!anim || !s.dWl) s.charge = Math.max(0, s.charge - dt * 0.035 * (s.charge > 0.02 ? 1 : 0)); // leak
      show();
      if (t - lastDraw > 0.1) { lastDraw = t; board.redraw(); }
      return true;
    },
    act(id, ui) { if (['write1', 'write0', 'read', 'refresh'].includes(id)) run(id, ui); },
  };
}
