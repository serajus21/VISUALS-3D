// Level 3: the junction, the centrepiece. The die's layer stack (3D, in micrometres) beside a live
// energy-band diagram, the I-V curve and a bias slider, with five short acts.
//
// What is computed and what is drawn:
//   * The current at each voltage comes from the LED's I-V model (iv.js): anchored to the datasheet.
//   * The band diagram is a qualitative picture (Illustrative): its shapes follow textbook physics
//     (the barrier shrinks by the junction voltage, the depletion region narrows as sqrt(Vbi - Vj),
//     the quasi-Fermi levels split by q*Vj) but the sizes of offsets and widths are chosen to be read,
//     not measured.
//
// Energy in electronvolts (eV): the energy one electron gains crossing one volt. Electron energy
// increases upwards in the diagram; a hole's energy increases downwards, which is why holes float
// to the top of the valence band as electrons sink to the bottom of the conduction band.
import * as THREE from 'three';
import { DIES, dieFor, CHIPS } from '../diodes/led/data.js';
import { buildStack } from '../diodes/led/stack.js';
import { diodeModel, Q, HC_EVNM } from './iv.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const NS = 'http://www.w3.org/2000/svg';
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

// The structure actually used by each chip.
export const REAL_STRUCT = { red: 'dh', blue: 'mqw', white: 'mqw', gaasp: 'homo' };
export const STRUCT_NAMES = { homo: 'Homojunction', dh: 'Double heterostructure', mqw: 'Quantum wells' };

// Model constants (Illustrative)
const DELTA = 0.075;     // eV between each band edge and its Fermi level far from the junction (heavy doping)
const DGAP = 0.45;       // eV: how much wider the cladding / barrier gap is than the active layer's
const CB_SHARE = 0.6;    // share of a gap difference that appears in the conduction band
const WELLS = [0.42, 0.46, 0.50, 0.54, 0.58], WELL_W = 0.016;

// Band edges along the position x (0 = far n-side, 1 = far p-side) for a structure and a junction voltage.
export function bandModel(struct, eg, vj) {
  const side = struct === 'homo' ? eg : eg + DGAP;
  const vbi = side - 2 * DELTA;                                  // built-in voltage (makes EFn - EFp = Vj)
  const vjc = Math.min(vj, vbi - 0.02);                          // the barrier never quite vanishes
  const B = vbi - vjc;                                           // barrier height, eV
  const hmin = struct === 'homo' ? 0 : struct === 'dh' ? 0.06 : 0.12;   // undoped middle region
  const h = hmin + 0.07 * Math.sqrt(B / vbi);
  const x1 = 0.5 - h, x2 = 0.5 + h;
  const gap = (x) => {
    if (struct === 'homo') return eg;
    if (struct === 'dh') return Math.abs(x - 0.5) < 0.05 ? eg : side;
    if (x > 0.635 && x < 0.66) return side + 0.5;                 // electron-blocking layer (p-AlGaN)
    return WELLS.some((w) => Math.abs(x - w) < WELL_W / 2) ? eg : side;
  };
  const U = (x) => { if (x <= x1) return 0; if (x >= x2) return B; const u = (x - x1) / (x2 - x1); return B * (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u)); };
  const ec = (x) => U(x) + CB_SHARE * (gap(x) - eg);
  const ev = (x) => ec(x) - gap(x);
  const efn = ec(0) - DELTA, efp = ev(1) + DELTA;
  return { side, vbi, vj: vjc, B, x1, x2, h, gap, ec, ev, efn, efp, struct };
}

export function buildJunction(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const chip = state.chipData;
  if (!state.blueSub) state.blueSub = 'sapphire';
  const model = diodeModel(chip);
  const vMax = Math.ceil(model.v(chip.iMaxmA / 1000) * 20) / 20;
  const S = state.junc || (state.junc = { v: null, struct: null, heat: false, compact: matchMedia('(max-width: 760px)').matches });
  if (S.chip !== chip.key) { S.chip = chip.key; S.struct = REAL_STRUCT[chip.key]; S.v = Math.round(chip.vfTyp * 100) / 100; }
  S.v = Math.min(S.v, vMax);
  S.form = null;
  const dieKey = dieFor(chip.key, state.blueSub);
  const D = DIES[dieKey];
  const glow = chip.key === 'white' ? 0x2a6bff : chip.glow;
  const st = buildStack(dieKey, { group, parts, stretch: true, gap: 0.16, phosphor: false, glow, wireUp: 160 });
  for (const p of parts) { const x = p.userData.part.extra; if (x?.layer && st.layers[x.layer].L.active) p.userData.part.drill = 'well'; }

  // ---------- Electrical state ----------
  const current = (v) => { if (v <= 0) return 0; let lo = 0, hi = 1; for (let k = 0; k < 70; k++) { const m = (lo + hi) / 2; if (model.v(m) > v) hi = m; else lo = m; } return lo; };
  let I = 0, band = null;
  function solve() {
    const vj = S.form != null ? band0().vbi * (1 - S.form) : S.v - current(S.v) * chip.rs;
    I = S.form != null ? 0 : current(S.v);
    band = bandModel(S.struct, chip.eg, S.form != null ? vj : S.v > 0 ? vj : S.v);
    state.juncSol = { v: S.v, i: I, vj: band.vj, B: band.B, struct: S.struct };
    st.active.mesh.material.emissiveIntensity = I > 1e-6 ? 0.4 + 2.6 * Math.min(1.3, I / 0.02) : 0;
  }
  const band0 = () => bandModel(S.struct, chip.eg, 0);
  solve();

  // ---------- Band diagram (SVG) ----------
  const W = 560, H = 270, PX0 = 44, PX1 = 548, PY0 = 26, PY1 = 236;
  const tx = (x) => PX0 + x * (PX1 - PX0);
  let eMin = 0, eMax = 1;
  const ty = (e) => PY1 - (e - eMin) / (eMax - eMin) * (PY1 - PY0);
  let svg = null, gBands = null, gDyn = null;

  function drawBands() {
    if (!gBands) return;
    const b = band;
    const xs = []; for (let i = 0; i <= 500; i++) xs.push(i / 500);
    const all = xs.flatMap((x) => [b.ec(x), b.ev(x)]);
    const lo = Math.min(...all), hi = Math.max(...all), pad = Math.max(0.3, (hi - lo) * 0.1);
    eMin = lo - pad * 1.4; eMax = hi + pad * 1.6;
    const path = (f) => xs.map((x, i) => `${i ? 'L' : 'M'}${tx(x).toFixed(1)} ${ty(f(x)).toFixed(1)}`).join('');
    let g = '';
    g += `<rect x="${PX0}" y="${PY0}" width="${tx(b.x1) - PX0}" height="${PY1 - PY0}" fill="#1d4ed8" opacity=".10"/>`;
    g += `<rect x="${tx(b.x2)}" y="${PY0}" width="${PX1 - tx(b.x2)}" height="${PY1 - PY0}" fill="#dc2626" opacity=".10"/>`;
    g += `<rect x="${tx(b.x1)}" y="${PY0}" width="${tx(b.x2) - tx(b.x1)}" height="${PY1 - PY0}" fill="#e2e8f0" opacity=".05"/>`;
    // fixed charges in the depletion region: ionised donors (+) on the n-side, acceptors (−) on the p-side
    const nI = Math.max(1, Math.round((b.x2 - b.x1) * 40));
    for (let i = 0; i < nI; i++) {
      const fx = (i + 0.5) / nI;
      const x = b.x1 + fx * (b.x2 - b.x1);
      if (Math.abs(x - 0.5) < (b.struct === 'homo' ? 0.002 : b.struct === 'dh' ? 0.06 : 0.12)) continue;
      const pos = x < 0.5;
      g += `<text x="${tx(x)}" y="${ty((b.ec(x) + b.ev(x)) / 2) + 4}" fill="${pos ? '#60a5fa' : '#f87171'}" font-size="11" text-anchor="middle" opacity=".8">${pos ? '⊕' : '⊖'}</text>`;
    }
    if (b.struct === 'mqw') for (const w of WELLS) g += `<rect x="${tx(w - WELL_W / 2)}" y="${PY0}" width="${tx(WELL_W) - PX0}" height="${PY1 - PY0}" fill="${hex(glow)}" opacity=".07"/>`;
    if (b.struct === 'dh') g += `<rect x="${tx(0.45)}" y="${PY0}" width="${tx(0.1) - PX0}" height="${PY1 - PY0}" fill="${hex(glow)}" opacity=".07"/>`;
    g += `<path d="${path(b.ec)}" stroke="#7dd3fc" stroke-width="2.2" fill="none"/>`;
    g += `<path d="${path(b.ev)}" stroke="#fca5a5" stroke-width="2.2" fill="none"/>`;
    // Fermi levels: one level at zero bias; split into two "quasi-Fermi levels" by the bias
    const split = Math.abs(b.efn - b.efp) > 0.03;
    g += `<line x1="${tx(0)}" x2="${tx(split ? b.x2 : 1)}" y1="${ty(b.efn)}" y2="${ty(b.efn)}" stroke="#93c5fd" stroke-dasharray="5 4" opacity=".8"/>`;
    if (split) g += `<line x1="${tx(b.x1)}" x2="${tx(1)}" y1="${ty(b.efp)}" y2="${ty(b.efp)}" stroke="#fda4af" stroke-dasharray="5 4" opacity=".8"/>`;
    g += `<text x="${tx(0.01)}" y="${ty(b.efn) - 4}" fill="#93c5fd" font-size="10">${split ? 'E<tspan font-size="7">Fn</tspan>' : 'E<tspan font-size="7">F</tspan> (Fermi level: the same everywhere)'}</text>`;
    if (split) g += `<text x="${tx(0.99)}" y="${ty(b.efp) + 12}" fill="#fda4af" font-size="10" text-anchor="end">E<tspan font-size="7">Fp</tspan></text>`;
    if (split) {
      const xm = tx(0.985);
      g += `<line x1="${xm - 30}" x2="${xm - 30}" y1="${ty(b.efn)}" y2="${ty(b.efp)}" stroke="#e2e8f0" stroke-width="1" marker-end="url(#ah)" marker-start="url(#ah)" opacity=".6"/>`;
      g += `<text x="${xm - 36}" y="${(ty(b.efn) + ty(b.efp)) / 2 + 4}" fill="#e2e8f0" font-size="10" text-anchor="end">${b.efn > b.efp ? '' : '−'}qV = ${Math.abs(b.efn - b.efp).toFixed(2)} eV</text>`;
    }
    // band names
    g += `<text x="${tx(0.01)}" y="${ty(b.ec(0.02)) - 20}" fill="#7dd3fc" font-size="10.5">E<tspan font-size="7.5">c</tspan> conduction band: free electrons travel here</text>`;
    g += `<text x="${tx(0.01)}" y="${ty(b.ev(0.02)) + 16}" fill="#fca5a5" font-size="10.5">E<tspan font-size="7.5">v</tspan> valence band: holes travel here</text>`;
    // the barrier seen by electrons
    const xb = Math.min(0.97, b.x2 + 0.07);
    g += `<line x1="${tx(xb)}" x2="${tx(xb)}" y1="${ty(b.ec(0))}" y2="${ty(b.ec(0) + b.B)}" stroke="#facc15" stroke-width="1.2" marker-end="url(#ah)"/>`;
    g += `<line x1="${tx(0.0)}" x2="${tx(xb)}" y1="${ty(b.ec(0))}" y2="${ty(b.ec(0))}" stroke="#facc15" stroke-width=".6" stroke-dasharray="2 3" opacity=".5"/>`;
    g += `<text x="${tx(xb) + 5}" y="${(ty(b.ec(0)) + ty(b.ec(0) + b.B)) / 2 + 4}" fill="#facc15" font-size="10">barrier ${b.B.toFixed(2)} eV</text>`;
    // the electric field in the depletion region points from + to −, from n to p
    if (b.x2 - b.x1 > 0.04) g += `<line x1="${tx(b.x1 + 0.01)}" x2="${tx(b.x2 - 0.01)}" y1="${PY0 + 12}" y2="${PY0 + 12}" stroke="#e2e8f0" marker-end="url(#ah)" opacity=".7"/><text x="${tx(0.5)}" y="${PY0 + 8}" fill="#e2e8f0" font-size="9.5" text-anchor="middle" opacity=".8">electric field</text>`;
    // gap scale bar
    const e0 = b.ev(0.02), e1 = b.ec(0.02);
    g += `<line x1="${PX0 - 14}" x2="${PX0 - 14}" y1="${ty(e0)}" y2="${ty(e1)}" stroke="#94a3b8" marker-end="url(#ah)" marker-start="url(#ah)"/>`;
    g += `<text transform="translate(${PX0 - 20} ${(ty(e0) + ty(e1)) / 2}) rotate(-90)" fill="#94a3b8" font-size="9.5" text-anchor="middle">gap ${b.gap(0.02).toFixed(2)} eV</text>`;
    // regions along the bottom
    g += `<text x="${tx(Math.max(0.05, b.x1 / 2))}" y="${H - 18}" fill="#60a5fa" font-size="11" text-anchor="middle">n-side</text>`;
    g += `<text x="${tx(0.5)}" y="${H - 18}" fill="#cbd5e1" font-size="11" text-anchor="middle">${b.struct === 'homo' ? 'depletion region' : b.struct === 'dh' ? 'active layer' : 'wells'}</text>`;
    g += `<text x="${tx(Math.min(0.95, (1 + b.x2) / 2))}" y="${H - 18}" fill="#f87171" font-size="11" text-anchor="middle">p-side</text>`;
    if (b.struct === 'mqw') g += `<text x="${tx(0.648)}" y="${ty(b.ec(0.648)) - 5}" fill="#c4b5fd" font-size="9" text-anchor="middle">EBL</text>`;
    if (S.heat) g += `<line x1="${tx(0.47)}" x2="${tx(0.53)}" y1="${ty((b.ec(0.5) + b.ev(0.5)) / 2)}" y2="${ty((b.ec(0.5) + b.ev(0.5)) / 2)}" stroke="#fb923c" stroke-width="2"/><text x="${tx(0.535)}" y="${ty((b.ec(0.5) + b.ev(0.5)) / 2) + 4}" fill="#fb923c" font-size="9.5">defect level</text>`;
    g += `<text x="${PX0}" y="${H - 4}" fill="#64748b" font-size="9">Position through the chip → (not to scale; shapes Illustrative, current from the datasheet-anchored model)</text>`;
    gBands.innerHTML = g;
  }

  // ---------- Moving carriers ----------
  // "Idle" majority carriers wander on their own side; "pairs" travel to the active region and recombine.
  let seed = 5; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const idle = [];
  const pairs = [];
  const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); gDyn.appendChild(e); return e; };
  function makeDyn() {
    gDyn.innerHTML = ''; idle.length = 0; pairs.length = 0;
    for (let i = 0; i < 16; i++) {
      const isE = i < 8;
      idle.push({ e: isE, u: rand(), du: (rand() - 0.5) * 0.06, el: mk('circle', { r: 4.2, fill: isE ? '#38bdf8' : 'none', stroke: isE ? 'none' : '#f87171', 'stroke-width': 1.8 }) });
    }
    for (let i = 0; i < 9; i++) {
      pairs.push({
        t: -rand() * 2, dur: 1, xr: 0.5, nr: false,
        e: mk('circle', { r: 4.2, fill: '#38bdf8' }), h: mk('circle', { r: 4.2, fill: 'none', stroke: '#f87171', 'stroke-width': 1.8 }),
        ph: mk('path', { stroke: hex(glow === 0x2a6bff ? 0x60a5fa : glow), 'stroke-width': 2, fill: 'none' }), heat: mk('path', { stroke: '#fb923c', 'stroke-width': 1.6, fill: 'none' }),
        link: mk('line', { stroke: '#fde68a', 'stroke-dasharray': '2 3', 'stroke-width': 1 }),
      });
    }
  }
  const recombSpot = () => (band.struct === 'homo' ? 0.5 + (rand() - 0.5) * 0.3 : band.struct === 'dh' ? 0.455 + rand() * 0.09 : WELLS[Math.floor(rand() * WELLS.length)]);
  const show = (el, on) => el.setAttribute('visibility', on ? 'visible' : 'hidden');
  function stepDyn(dt) {
    if (!gDyn || !band) return;
    const b = band;
    // idle carriers: electrons on the n-side just above Ec, holes on the p-side just below Ev
    for (const c of idle) {
      c.u += c.du * dt; if (c.u < 0 || c.u > 1) { c.du = -c.du; c.u = Math.max(0, Math.min(1, c.u)); }
      const x = c.e ? 0.02 + c.u * (b.x1 - 0.04) : b.x2 + 0.02 + c.u * (0.96 - b.x2);
      c.el.setAttribute('cx', tx(x)); c.el.setAttribute('cy', c.e ? ty(b.ec(x)) - 6 : ty(b.ev(x)) + 6);
    }
    // pairs: as many at once as the current allows (log scale, so microamperes still show a trickle)
    const active = I > 1e-7 ? Math.round(1 + 8 * Math.min(1, Math.log10(I / 1e-7) / 5.5)) : 0;
    const speed = 0.55 + 0.6 * Math.min(1, I / 0.02);
    pairs.forEach((p, k) => {
      const live = k < active;
      if (!live) { [p.e, p.h, p.ph, p.heat, p.link].forEach((e) => show(e, false)); p.t = -rand(); return; }
      p.t += dt * speed;
      if (p.t < 0) { [p.e, p.h, p.ph, p.heat, p.link].forEach((e) => show(e, false)); return; }
      if (p.fresh !== false) { p.nr = S.heat && rand() < 0.4; p.xr = p.nr ? 0.5 : recombSpot(); p.fresh = false; }
      const T1 = 1.3, T2 = 0.5, T3 = 1.0;
      const yc = (x) => ty(b.ec(x)) - 6, yv = (x) => ty(b.ev(x)) + 6;
      if (p.t < T1) {
        const u = p.t / T1, s = u * u * (3 - 2 * u);
        const xe = 0.02 + s * (p.xr - 0.02), xh = 0.98 - s * (0.98 - p.xr);
        p.e.setAttribute('cx', tx(xe)); p.e.setAttribute('cy', yc(xe)); p.h.setAttribute('cx', tx(xh)); p.h.setAttribute('cy', yv(xh));
        show(p.e, true); show(p.h, true); show(p.ph, false); show(p.heat, false); show(p.link, false);
      } else if (p.t < T1 + T2) {
        const u = (p.t - T1) / T2;
        const x = tx(p.xr), y1 = yc(p.xr), y2 = yv(p.xr);
        if (p.nr) {
          // non-radiative: the electron drops first to the defect level, then to the hole; the energy shakes the lattice
          const ym = ty((b.ec(p.xr) + b.ev(p.xr)) / 2);
          const ye = u < 0.5 ? y1 + (ym - y1) * u * 2 : ym + (y2 - ym) * (u - 0.5) * 2;
          p.e.setAttribute('cx', x + 3); p.e.setAttribute('cy', ye);
        } else { p.e.setAttribute('cx', x); p.e.setAttribute('cy', y1 + (y2 - y1) * u); }
        p.link.setAttribute('x1', x); p.link.setAttribute('x2', x); p.link.setAttribute('y1', y1); p.link.setAttribute('y2', y2);
        show(p.link, true); show(p.e, true); show(p.h, true);
      } else if (p.t < T1 + T2 + T3) {
        const u = (p.t - T1 - T2) / T3;
        show(p.e, false); show(p.h, false); show(p.link, false);
        const x0 = tx(p.xr), y0 = (yc(p.xr) + yv(p.xr)) / 2;
        if (p.nr) {
          let d = `M${x0} ${y0}`; for (let i = 1; i <= 8; i++) d += `L${x0 + (i % 2 ? -5 : 5) * (1 - u)} ${y0 + i * 3 * (0.4 + u)}`;
          p.heat.setAttribute('d', d); p.heat.setAttribute('opacity', 1 - u); show(p.heat, true); show(p.ph, false);
        } else {
          // the photon: a little wave packet leaving the chip
          const L = 46, x1 = x0 + u * 90, y1 = y0 - u * 40;
          let d = ''; for (let i = 0; i <= 20; i++) { const f = i / 20; d += `${i ? 'L' : 'M'}${(x1 + f * L).toFixed(1)} ${(y1 - f * L * 0.45 + Math.sin(f * Math.PI * 4) * 5).toFixed(1)}`; }
          p.ph.setAttribute('d', d); p.ph.setAttribute('opacity', 1 - u * 0.8); show(p.ph, true); show(p.heat, false);
        }
      } else { p.t = -rand() * 0.8; p.fresh = true; show(p.ph, false); show(p.heat, false); }
    });
  }

  // ---------- I-V chart ----------
  function ivSvg() {
    const W2 = 250, H2 = 150, x0 = 30, y0 = 128, xw = 210, yh = 110, VM = 4.5, IM = 0.03;
    const gx = (v) => x0 + v / VM * xw, gy = (i) => y0 - Math.min(i, IM) / IM * yh;
    let s2 = `<svg width="100%" viewBox="0 0 ${W2} ${H2}"><line x1="${x0}" y1="${y0}" x2="${x0 + xw}" y2="${y0}" stroke="#475569"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y0 - yh}" stroke="#475569"/>`;
    for (let v = 0; v <= 4; v++) s2 += `<text x="${gx(v)}" y="${y0 + 12}" fill="#64748b" font-size="9" text-anchor="middle">${v} V</text>`;
    for (const i of [10, 20, 30]) s2 += `<text x="${x0 - 4}" y="${gy(i / 1000) + 3}" fill="#64748b" font-size="9" text-anchor="end">${i}</text>`;
    for (const k of ['red', 'blue']) {
      const c = CHIPS[k], m = diodeModel(c); let d = '';
      for (let j = 0; j <= 60; j++) { const i = IM * j / 60; d += `${j ? 'L' : 'M'}${gx(m.v(i)).toFixed(1)} ${gy(i).toFixed(1)}`; }
      const mine = (chip.key === 'white' ? 'blue' : chip.key === 'gaasp' ? 'red' : chip.key) === k;
      s2 += `<path d="${d}" stroke="${hex(c.glow)}" stroke-width="${mine ? 2.2 : 1.2}" opacity="${mine ? 1 : 0.45}" fill="none"/>`;
    }
    if (chip.key === 'gaasp') { const m = diodeModel(chip); let d = ''; for (let j = 0; j <= 60; j++) { const i = IM * j / 60; d += `${j ? 'L' : 'M'}${gx(m.v(i)).toFixed(1)} ${gy(i).toFixed(1)}`; } s2 += `<path d="${d}" stroke="#fb923c" stroke-width="2" fill="none"/>`; }
    s2 += `<circle cx="${gx(Math.max(0, S.v))}" cy="${gy(I)}" r="4.5" fill="#fff"/>`;
    s2 += `<text x="${x0 + 4}" y="${y0 - yh - 2}" fill="#94a3b8" font-size="9.5">mA</text>`;
    if (S.v < 0) s2 += `<text x="${x0 + 8}" y="${y0 - 8}" fill="#e2e8f0" font-size="9.5">reverse ${S.v.toFixed(1)} V: ≈ 0</text>`;
    return s2 + '</svg>';
  }

  // ---------- The panel ----------
  let hudEl = null, ui = null;
  const sci = (x) => { if (x <= 0) return '0'; const e = Math.floor(Math.log10(x)); return `${(x / 10 ** e).toFixed(2)} × 10<sup>${e}</sup>`; };
  const fmtI = (i) => (S.v <= 0 ? (S.v < 0 ? '≈ 0 (leakage)' : '0') : i < 1e-6 ? `${(i * 1e9).toFixed(1)} nA` : i < 1e-3 ? `${(i * 1e6).toFixed(1)} µA` : `${(i * 1e3).toFixed(1)} mA`);
  function verdict() {
    if (S.form != null) return 'The junction forms: electrons from the crowded n-side spread into the p-side and holes the other way, and each that crosses meets a partner and vanishes. They leave behind fixed charges (⊕ donor ions, ⊖ acceptor ions) whose electric field pushes back. Within a tiny fraction of a second the pushing back balances the spreading: a barrier has formed, and one single Fermi level runs through the whole crystal.';
    const b = band;
    if (S.v < 0) return `Reverse bias: the battery pulls electrons and holes away from the junction. The barrier grows to ${b.B.toFixed(2)} eV and the depletion region widens. Almost no current flows (the datasheet allows at most 10 µA at 5 V) and nothing lights. Push much further and the field becomes strong enough to tear electrons from their bonds: breakdown, the zener diode's story, which joins later. Do not reverse an LED beyond its rated ${chip.vr} V.`;
    if (S.v < 0.05) return 'Zero bias: balance. Electrons on the n-side would gladly roll into the p-side, but the barrier (the step in the bands) holds back all but the most energetic few, and those are matched by a few going the other way. Net current: zero. The dashed Fermi level is flat: no energy is being supplied.';
    if (I < 1e-6) return `Forward bias of ${S.v.toFixed(2)} V: the barrier has shrunk by ${band.vj.toFixed(2)} eV, but it is still far too high for more than a trickle. The current grows about ten-fold for every ${(chip.n * 0.02585 * Math.LN10 * 1000).toFixed(0)} mV here (Shockley's law with this chip's ideality factor).`;
    const real = REAL_STRUCT[chip.key];
    const s2 = S.struct === 'homo' ? 'In a homojunction nothing holds the carriers together: they spread over a wide region before meeting, and many meet a defect first. That is why the first LEDs were dim.' : S.struct === 'dh' ? 'In the double heterostructure the wider-gap claddings form walls: electrons and holes fall into the narrow active layer and cannot climb out, so they meet quickly.' : 'In the quantum wells the carriers are confined to slices a few nanometres thick, and the electron-blocking layer stops electrons that overshoot.';
    const lead = S.struct === 'homo'
      ? `Forward bias: the barrier has shrunk to ${b.B.toFixed(2)} eV, so electrons pour across from the left and holes from the right.`
      : `Forward bias: the step between the n-side and the middle has all but vanished, so electrons roll into the middle from the left and holes from the right. The step that remains (${b.B.toFixed(2)} eV, from the n-side's wide-gap layer to the p-side's) now serves as a wall that keeps electrons from running on to the p-side.`;
    return `${lead} Each meeting can release one photon of about ${chip.eg.toFixed(2)} eV (${Math.round(HC_EVNM / chip.eg)} nm). ${s2}${S.struct !== real ? ` (A comparison: this chip is actually built as ${STRUCT_NAMES[real].toLowerCase()}.)` : ''}${S.heat ? ' With defects: here about 4 in 10 meetings happen at a defect (an Illustrative share), in two small steps, and their energy becomes vibration of the atoms, that is, heat (orange). Real chips lose from a few per cent to over half their electrons this way, depending on the crystal\'s quality and the current.' : ''}${I * 1000 > chip.iMaxmA - 0.5 ? ` At ${(I * 1000).toFixed(0)} mA you are at the chip's ${chip.iMaxmA} mA limit.` : ''}`;
  }
  function renderHud() {
    if (!hudEl) return;
    hudEl.classList.add('wide');
    hudEl.classList.toggle('compact', !!S.compact);
    const real = REAL_STRUCT[chip.key];
    hudEl.innerHTML = `
      <div class="bt"><button data-h="fold">${S.compact ? '▸' : '▾'} THE JUNCTION · ENERGY BANDS</button><span>${chip.name}</span></div>
      <div class="jgrid">
        <div class="jband"><svg viewBox="0 0 ${W} ${H}" width="100%"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#e2e8f0"/></marker></defs><g class="bands"></g><g class="dyn"></g></svg></div>
        <div class="jctl">
          <div class="brow"><i>Bias</i><input type="range" min="-5" max="${vMax}" step="0.01" value="${S.v}" data-h="v"><b>${S.v.toFixed(2)} V</b></div>
          <div class="brow"><i>Structure</i><div class="seg mini">${['homo', 'dh', 'mqw'].map((k) => `<button data-h="${k}" class="${S.struct === k ? 'on' : ''}" title="${k === real ? 'this chip' : 'for comparison'}">${{ homo: 'Homo', dh: 'Double hetero', mqw: 'Quantum wells' }[k]}${k === real ? ' ✦' : ''}</button>`).join('')}</div></div>
          <div class="brow"><i>Defects</i><div class="seg mini"><button data-h="heat0" class="${S.heat ? '' : 'on'}">Perfect crystal</button><button data-h="heat1" class="${S.heat ? 'on' : ''}">With defects</button></div></div>
          <table class="jread">
            <tr><td>Current</td><td class="ji">${fmtI(I)}</td></tr>
            <tr><td>Across the junction itself</td><td class="jvj">${S.form != null ? 'forming' : `${band.vj.toFixed(2)} V`}</td></tr>
            <tr><td>Barrier for electrons</td><td class="jb">${band.B.toFixed(2)} eV</td></tr>
            <tr><td>Electrons per second</td><td class="je">${sci(I / Q)}</td></tr>
            <tr><td>Photon energy · wavelength</td><td>${chip.eg.toFixed(2)} eV · ${Math.round(HC_EVNM / chip.eg)} nm</td></tr>
          </table>
        </div>
        <div class="jiv">${ivSvg()}</div>
      </div>
      <div class="verdict">${verdict()}</div>`;
    svg = hudEl.querySelector('.jband svg'); gBands = svg.querySelector('.bands'); gDyn = svg.querySelector('.dyn');
    drawBands(); makeDyn();
    hudEl.querySelectorAll('[data-h]').forEach((el) => {
      const h = el.dataset.h;
      if (h === 'v') {
        el.addEventListener('input', () => { S.v = +el.value; S.form = null; solve(); quick(); });
        el.addEventListener('change', () => { renderHud(); ui.refresh(); });
        return;
      }
      el.onclick = () => {
        if (h === 'fold') S.compact = !S.compact;
        else if (h === 'heat0' || h === 'heat1') S.heat = h === 'heat1';
        else { S.struct = h; S.form = null; }
        solve(); renderHud(); ui.invalidate(); ui.refresh();
      };
    });
  }
  // a light refresh while the slider moves
  function quick() {
    if (!hudEl) return;
    drawBands();
    hudEl.querySelector('.brow b').textContent = `${S.v.toFixed(2)} V`;
    hudEl.querySelector('.ji').textContent = fmtI(I);
    hudEl.querySelector('.jvj').textContent = S.form != null ? 'forming' : `${band.vj.toFixed(2)} V`;
    hudEl.querySelector('.jb').textContent = `${band.B.toFixed(2)} eV`;
    hudEl.querySelector('.je').innerHTML = sci(I / Q);
    hudEl.querySelector('.jiv').innerHTML = ivSvg();
    hudEl.querySelector('.verdict').textContent = verdict();
    ui.invalidate();
  }

  // ---------- Acts ----------
  const ACTS = {
    forms: { n: 1, text: 'The junction forms: carriers spread across, leave fixed charges behind, and a barrier builds up until spreading and pushing back balance.' },
    zero: { n: 2, v: 0, text: 'Zero bias: balance. A barrier, a depletion region empty of free carriers, and one flat Fermi level. No current, no light.' },
    fwd: { n: 3, v: null, text: 'Forward bias: the battery lowers the barrier, electrons and holes pour into the middle, meet, and photons leave.' },
    rev: { n: 4, v: -5, text: 'Reverse bias: the barrier grows, the depletion region widens, almost nothing flows.' },
    heat: { n: 5, v: null, text: 'Heat versus light: at a crystal defect, an electron can meet a hole in two small steps, and its energy shakes the atoms (heat) instead of making a photon.' },
  };
  let formT = null;
  function act(id) {
    const A = ACTS[id]; if (!A) return;
    S.heat = id === 'heat';
    if (id === 'forms') { S.form = 0; formT = 0; S.v = 0; }
    else { S.form = null; formT = null; S.v = A.v == null ? Math.round(chip.vfTyp * 100) / 100 : A.v; }
    if (id === 'heat' || id === 'fwd') S.struct = REAL_STRUCT[chip.key];
    ui.caption(A.n, 5, A.text, 'Illustrative');
    solve(); renderHud(); ui.refresh(); ui.invalidate();
  }

  const update = (dt, viewer) => {
    if (formT != null) {
      formT += dt / 6;
      S.form = Math.min(1, formT);
      solve(); drawBands();
      if (formT >= 1) { formT = null; S.form = null; S.v = 0; solve(); renderHud(); }
    }
    stepDyn(Math.min(dt, 0.05));
    viewer.invalidate();
    return true;
  };
  const init = (u) => { ui = u; hudEl = u.hud.show(); renderHud(); };
  const stop = () => { hudEl?.classList.remove('wide'); ui?.hud.hide(); ui?.caption(0); };
  const size = Math.max(D.w, D.d, st.top);
  const phone = document.documentElement.classList.contains('phone-ui');
  // the stack sits on the left of the view; the band diagram panel covers the right
  return { key: 'junction', group, parts, frameScale: 1.0, frameCenter: phone ? V(0, st.top * 1.5, 0) : V(size * 0.9, st.top * 0.9, -size * 0.6), frameSize: size * (phone ? 2.6 : 3.6), viewDir: V(0.7, 0.4, 1.0), initialExplode: 0.6, update, init, stop, act, ACTS };
}
