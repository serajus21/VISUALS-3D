// Level 4: the quantum well, in nanometres (1 scene unit = 1 nm).
// Shown: the last few nanometres of a blue InGaN chip's active region, monolayer by monolayer:
// n-GaN, InGaN wells between GaN barriers, the p-AlGaN electron-blocking layer, p-GaN.
// The panel solves the "particle in a finite box" for the electron and the hole in one well,
// and gives the photon's energy and colour; and the ABC model for efficiency and droop.
//
// Physics used (sources in SOURCES.md, step 4):
//   InGaN gap  Eg(x) = 3.42 (1 - x) + 0.77 x - 1.43 x (1 - x) eV   (Wu et al. 2002, x = indium share)
//   band offset: 70% of the gap difference in the conduction band (Typical)
//   effective masses in GaN: electron 0.20 m0, heavy hole 1.4 m0 (Ioffe, Standard)
//   monolayer thickness along c: c / 2 = 0.259 nm (GaN c = 5.185 Å, Standard)
// Not included (named in the panel): the built-in polarisation field that tilts real c-plane wells.
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { HC_EVNM, Q } from '../../shared/iv.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ML = 0.2593;                            // one monolayer (one Ga plane + one N plane), nm
const HBAR2_2M0 = 0.0380998;                  // ħ²/(2 m0) in eV·nm²
export const egInGaN = (x) => 3.42 * (1 - x) + 0.77 * x - 1.43 * x * (1 - x);
const ME = 0.20, MH = 1.4, CB = 0.7;

// Bound states of a finite square well (depth V0 eV, width L nm, mass m in m0), same mass inside and out.
// Even states: k tan(kL/2) = κ; odd states: -k cot(kL/2) = κ, with k = sqrt(2mE)/ħ, κ = sqrt(2m(V0-E))/ħ.
export function wellLevels(V0, L, m) {
  const k = (E) => Math.sqrt(m * E / HBAR2_2M0), kap = (E) => Math.sqrt(m * (V0 - E) / HBAR2_2M0);
  const fe = (E) => k(E) * Math.sin(k(E) * L / 2) - kap(E) * Math.cos(k(E) * L / 2);   // even (no poles)
  const fo = (E) => -k(E) * Math.cos(k(E) * L / 2) - kap(E) * Math.sin(k(E) * L / 2);  // odd
  const out = [];
  for (const [f, parity] of [[fe, 0], [fo, 1]]) {
    const N = 4000; let prev = f(1e-9);
    for (let i = 1; i <= N; i++) {
      const E = V0 * i / N * 0.99999, cur = f(E);
      if (prev * cur < 0) { let a = V0 * (i - 1) / N, b = E; for (let j = 0; j < 60; j++) { const m2 = (a + b) / 2; if (f(a) * f(m2) <= 0) b = m2; else a = m2; } out.push({ E: (a + b) / 2, parity, k: k((a + b) / 2), kap: kap((a + b) / 2) }); }
      prev = cur;
    }
  }
  return out.sort((a, b) => a.E - b.E);
}
// The photon from the lowest electron level to the lowest hole level.
export function wellPhoton(x, L) {
  const eg = egInGaN(x), dEg = 3.42 - eg;
  const e = wellLevels(CB * dEg, L, ME), h = wellLevels((1 - CB) * dEg, L, MH);
  const E = eg + (e[0]?.E || 0) + (h[0]?.E || 0);
  return { eg, dEg, e, h, E, nm: HC_EVNM / E };
}
// Indium share that gives a wanted photon energy in a well of width L (bisection).
export function xFor(E, L) { let a = 0.02, b = 0.45; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (wellPhoton(m, L).E > E) a = m; else b = m; } return (a + b) / 2; }

// ABC model of efficiency: carriers are lost at defects (A n), make light (B n²), or are lost to
// Auger collisions of three carriers (C n³). Generation G = I / (q · volume) = A n + B n² + C n³.
// Coefficients: typical published values for InGaN (Illustrative for this chip).
export const ABC = { A: 1e7, B: 2e-11, C: 2e-30, areaCm2: (233 - 95) * 183e-8, dCm: 2 * 2.5e-7 };
export function iqe(iAmp) {
  const G = iAmp / (Q * ABC.areaCm2 * ABC.dCm);
  let lo = 0, hi = 1e21; for (let k = 0; k < 90; k++) { const n = (lo + hi) / 2; if (ABC.A * n + ABC.B * n * n + ABC.C * n ** 3 > G) hi = n; else lo = n; }
  const n = lo; const tot = ABC.A * n + ABC.B * n * n + ABC.C * n ** 3;
  return { n, iqe: tot ? ABC.B * n * n / tot : 0, defect: tot ? ABC.A * n / tot : 0, auger: tot ? ABC.C * n ** 3 / tot : 0 };
}

// Colour of a wavelength for display (approximate sRGB; Illustrative).
export function nmToRgb(nm) {
  let r = 0, g = 0, b = 0;
  if (nm < 440) { r = (440 - nm) / 60; b = 1; } else if (nm < 490) { g = (nm - 440) / 50; b = 1; } else if (nm < 510) { g = 1; b = (510 - nm) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1; } else if (nm < 645) { r = 1; g = (645 - nm) / 65; } else r = 1;
  return `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;
}

export function buildWell(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); const p = makePart(obj, opts); parts.push(p); return obj; };
  const chip = state.chipData;
  const blueish = chip.key === 'blue' || chip.key === 'white';
  const S = state.wellS || (state.wellS = { L: 2.5, x: null, mA: 20, compact: matchMedia('(max-width: 760px)').matches });
  if (S.x == null || S.chip !== chip.key) { S.chip = chip.key; S.L = 2.5; S.x = Math.round(xFor(blueish ? chip.eg : 2.65, 2.5) * 1000) / 1000; }

  // ---------- The layers, monolayer by monolayer ----------
  const W = 12;                                   // lateral size shown, nm
  const wellML = Math.max(2, Math.round(S.L / ML)), barML = 31, eblML = 8;   // 8 nm barriers, 2 nm EBL (Typical)
  const stack = [['n', 'n-GaN', 12, 0x3b82f6, 'ngan'], ['b', 'GaN barrier', barML, 0x64748b, 'barrier']];
  for (let i = 0; i < 3; i++) { stack.push(['w', `InGaN well ${i + 1}`, wellML, 0x22d3ee, 'well']); stack.push(['b', 'GaN barrier', i === 2 ? 12 : barML, 0x64748b, 'barrier']); }
  stack.push(['e', 'p-AlGaN electron-blocking layer', eblML, 0xa78bfa, 'ebl'], ['p', 'p-GaN', 12, 0xef4444, 'pgan']);
  const plate = new THREE.BoxGeometry(W, ML * 0.82, W);
  let y = 0, idx = 0;
  const wellYs = [];
  let seed = 3; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const [kind, name, n, col, info] of stack) {
    const g = new THREE.Group();
    const m = new THREE.InstancedMesh(plate, new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, emissive: kind === 'w' ? chip.glow : 0, emissiveIntensity: kind === 'w' ? 0.25 : 0, transparent: kind === 'w', opacity: kind === 'w' ? 0.85 : 1 }), n);
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { o.position.set(0, y + (i + 0.5) * ML, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    g.add(m);
    if (kind === 'w') {
      // indium atoms: x of the metal sites in each monolayer, scattered at random (Illustrative arrangement)
      const perML = Math.round((W / 0.3189) ** 2 * 0.2 * S.x);    // a sample of sites, not all of them
      const pos = [];
      for (let i = 0; i < n; i++) for (let k = 0; k < perML; k++) pos.push([(rand() - 0.5) * W * 0.96, y + (i + 0.5) * ML, (rand() - 0.5) * W * 0.96]);
      const ins = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 }), pos.length);
      pos.forEach((p, i) => { o.position.set(...p); o.updateMatrix(); ins.setMatrixAt(i, o.matrix); });
      g.add(ins);
      wellYs.push([y, y + n * ML]);
    }
    const t = n * ML;
    add(g, { id: `L${idx}`, info: 'wellLayer', extra: { kind: info, ml: n, nm: t, name }, name: `${name} · ${t.toFixed(1)} nm (${n} monolayers)`, explode: V(0, idx * 1.6, 0), labelAnchor: V(W / 2, y + t / 2, W / 2), labelMinExplode: kind === 'w' || kind === 'e' ? 0 : 0.2 });
    y += t; idx++;
  }
  const H = y;

  // ---------- Moving carriers in the 3D view: electrons from below, holes from above, meeting in the wells ----------
  const dots = [];
  const eGeo = new THREE.SphereGeometry(0.28, 10, 8);
  const eMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 }), hMat = new THREE.MeshBasicMaterial({ color: 0xf87171, wireframe: true });
  const phMat = new THREE.MeshBasicMaterial({ color: nmToRgb(wellPhoton(S.x, S.L).nm) });
  for (let i = 0; i < 10; i++) {
    const e = new THREE.Mesh(eGeo, eMat), h = new THREE.Mesh(eGeo, hMat), ph = new THREE.Mesh(eGeo, phMat);
    group.add(e, h, ph);
    dots.push({ e, h, ph, t: -rand() * 3, w: 0, x: 0, z: 0 });
  }
  const update = (dt, viewer) => {
    const apart = viewer.explode > 0.05;
    dots.forEach((d) => {
      d.t += dt * 0.5;
      if (d.t < 0 || apart) { d.e.visible = d.h.visible = d.ph.visible = false; return; }
      if (d.fresh !== false) { d.w = Math.floor(rand() * 3); d.x = (rand() - 0.5) * W * 0.8; d.z = (rand() - 0.5) * W * 0.8; d.fresh = false; }
      const [w0, w1] = wellYs[d.w] || [0, 1], wy = (w0 + w1) / 2;
      if (d.t < 1) {
        const u = d.t * d.t * (3 - 2 * d.t);
        d.e.position.set(d.x, u * wy, d.z + W * 0.6); d.h.position.set(d.x, H - u * (H - wy), d.z + W * 0.6);
        d.e.visible = d.h.visible = true; d.ph.visible = false;
      } else if (d.t < 2) {
        const u = d.t - 1; d.e.visible = d.h.visible = false; d.ph.visible = true;
        d.ph.position.set(d.x + u * W * 0.9, wy + u * 2, d.z + W * 0.6 + u * W * 0.4);
      } else { d.t = -rand() * 1.5; d.fresh = true; d.ph.visible = false; }
    });
    viewer.invalidate();
    return true;
  };

  // ---------- Panel ----------
  let hudEl = null, ui = null;
  function wellSvg(P) {
    // energy diagram of one well: conduction band (top) and valence band (bottom), levels and wavefunctions
    const Wd = 300, Hd = 230, x0 = 20, x1 = 290, L = S.L, span = L + 6;   // nm shown: 3 nm of barrier each side
    const tx = (nm) => x0 + (nm + span / 2) / span * (x1 - x0);
    const eTop = 3.42 + P.e.length * 0 + 0.15, eBot = -0.45;           // energy axis: valence top of the barrier = 0
    const ty = (E) => 214 - (E - eBot) / (eTop + 0.55 - eBot) * 196;
    const vbW = -(1 - CB) * P.dEg, cbW = vbW + P.eg;                     // well band edges (barrier Ev = 0, Ec = 3.42)
    let s = `<svg viewBox="0 0 ${Wd} ${Hd}" width="100%">`;
    const edge = (eb, ew, col) => `<path d="M${x0} ${ty(eb)}L${tx(-L / 2)} ${ty(eb)}L${tx(-L / 2)} ${ty(ew)}L${tx(L / 2)} ${ty(ew)}L${tx(L / 2)} ${ty(eb)}L${x1} ${ty(eb)}" stroke="${col}" stroke-width="2" fill="none"/>`;
    s += `<rect x="${tx(-L / 2)}" y="10" width="${tx(L / 2) - tx(-L / 2)}" height="${Hd - 24}" fill="#22d3ee" opacity=".06"/>`;
    s += edge(3.42, cbW, '#7dd3fc') + edge(0, vbW, '#fca5a5');
    const wave = (lv, base, sign, col, m) => {
      // ψ inside: cos or sin; outside: decaying exponential; drawn as an offset curve around its level
      let d = ''; const amp = 9;
      for (let i = 0; i <= 120; i++) {
        const z = -span / 2 + span * i / 120;
        let psi;
        if (Math.abs(z) <= L / 2) psi = lv.parity ? Math.sin(lv.k * z) : Math.cos(lv.k * z);
        else { const zz = Math.abs(z) - L / 2; const edgeV = lv.parity ? Math.sin(lv.k * L / 2) * Math.sign(z) : Math.cos(lv.k * L / 2); psi = edgeV * Math.exp(-lv.kap * zz); }
        d += `${i ? 'L' : 'M'}${tx(z).toFixed(1)} ${(ty(base) - sign * amp * psi).toFixed(1)}`;
      }
      return `<line x1="${tx(-L / 2 - 1.2)}" x2="${tx(L / 2 + 1.2)}" y1="${ty(base)}" y2="${ty(base)}" stroke="${col}" stroke-dasharray="3 2" opacity=".7"/><path d="${d}" stroke="${col}" fill="none" stroke-width="1.4"/>`;
    };
    P.e.slice(0, 2).forEach((lv) => { s += wave(lv, cbW + lv.E, 1, '#bae6fd'); });
    P.h.slice(0, 2).forEach((lv) => { s += wave(lv, vbW - lv.E, -1, '#fecdd3'); });
    const eL = cbW + (P.e[0]?.E || 0), hL = vbW - (P.h[0]?.E || 0), xm = tx(L / 2 + 1.6);
    s += `<line x1="${xm}" x2="${xm}" y1="${ty(eL)}" y2="${ty(hL)}" stroke="${nmToRgb(P.nm)}" stroke-width="2.4" marker-end="url(#wah)"/>`;
    s += `<text x="${xm + 5}" y="${(ty(eL) + ty(hL)) / 2}" fill="${nmToRgb(P.nm)}" font-size="11">${P.E.toFixed(2)} eV</text><text x="${xm + 5}" y="${(ty(eL) + ty(hL)) / 2 + 13}" fill="${nmToRgb(P.nm)}" font-size="11">${P.nm.toFixed(0)} nm</text>`;
    s += `<text x="${x0}" y="${ty(3.42) - 5}" fill="#7dd3fc" font-size="9.5">GaN barrier E<tspan font-size="7">c</tspan></text><text x="${x0}" y="${ty(0) + 13}" fill="#fca5a5" font-size="9.5">GaN barrier E<tspan font-size="7">v</tspan></text>`;
    s += `<text x="${tx(0)}" y="${Hd - 4}" fill="#94a3b8" font-size="9.5" text-anchor="middle">well ${L.toFixed(1)} nm</text>`;
    s += '<defs><marker id="wah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#fff"/></marker></defs>';
    return `${s}</svg>`;
  }
  function droopSvg() {
    const Wd = 250, Hd = 120, x0 = 30, xw = 210, y0 = 100, yh = 84;
    const lx = (mA) => x0 + (Math.log10(mA) + 1) / 3 * xw, ly = (f) => y0 - f * yh;   // 0.1 to 100 mA
    let d = '', d2 = '';
    for (let i = 0; i <= 90; i++) { const mA = 10 ** (-1 + 3 * i / 90); const r = iqe(mA / 1000); d += `${i ? 'L' : 'M'}${lx(mA).toFixed(1)} ${ly(r.iqe).toFixed(1)}`; d2 += `${i ? 'L' : 'M'}${lx(mA).toFixed(1)} ${ly(r.auger).toFixed(1)}`; }
    const r = iqe(S.mA / 1000);
    let s = `<svg viewBox="0 0 ${Wd} ${Hd + 16}" width="100%"><line x1="${x0}" y1="${y0}" x2="${x0 + xw}" y2="${y0}" stroke="#475569"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y0 - yh}" stroke="#475569"/>`;
    for (const mA of [0.1, 1, 10, 100]) s += `<text x="${lx(mA)}" y="${y0 + 11}" fill="#64748b" font-size="9" text-anchor="middle">${mA} mA</text>`;
    for (const f of [0.5, 1]) s += `<text x="${x0 - 3}" y="${ly(f) + 3}" fill="#64748b" font-size="9" text-anchor="end">${f * 100}%</text>`;
    s += `<path d="${d}" stroke="#facc15" stroke-width="2" fill="none"/><path d="${d2}" stroke="#fb923c" stroke-width="1.2" stroke-dasharray="3 3" fill="none"/>`;
    s += `<circle cx="${lx(S.mA)}" cy="${ly(r.iqe)}" r="4" fill="#fff"/><text x="${x0 + xw}" y="${Hd + 12}" fill="#94a3b8" font-size="9" text-anchor="end">yellow: light share · orange dashed: Auger loss</text></svg>`;
    return s;
  }
  function dynHtml() {
    const P = wellPhoton(S.x, S.L), r = iqe(S.mA / 1000);
    phMat.color.set(nmToRgb(P.nm));
    return {
      top: `${wellSvg(P)}
      <table>
        <tr><td>Band gap of the InGaN (x = ${S.x.toFixed(3)})</td><td>${P.eg.toFixed(2)} eV</td></tr>
        <tr><td>+ electron's lowest level</td><td>${(P.e[0]?.E * 1000 || 0).toFixed(0)} meV</td></tr>
        <tr><td>+ hole's lowest level</td><td>${(P.h[0]?.E * 1000 || 0).toFixed(0)} meV</td></tr>
        <tr><td>= photon (no polarisation field)</td><td>${P.E.toFixed(2)} eV · ${P.nm.toFixed(0)} nm</td></tr>
        <tr><td>Levels that fit: electron · hole</td><td>${P.e.length} · ${P.h.length}</td></tr>
      </table>`,
      bot: `${droopSvg()}
      <table>
        <tr><td>Of 100 electrons reaching the wells</td><td></td></tr>
        <tr><td>&nbsp; make a photon (B n²)</td><td>${(r.iqe * 100).toFixed(0)}</td></tr>
        <tr><td>&nbsp; lost at defects (A n)</td><td>${(r.defect * 100).toFixed(0)}</td></tr>
        <tr><td>&nbsp; lost to Auger collisions (C n³)</td><td>${(r.auger * 100).toFixed(0)}</td></tr>
        <tr><td>Carriers per cm³ in the wells</td><td>${r.n.toExponential(1)}</td></tr>
      </table>`,
    };
  }
  function fill() {
    const d = dynHtml();
    hudEl.querySelector('.wtop').innerHTML = d.top; hudEl.querySelector('.wbot').innerHTML = d.bot;
    hudEl.querySelector('[data-v=x]').textContent = `${(S.x * 100).toFixed(1)}%`;
    hudEl.querySelector('[data-v=L]').textContent = `${S.L.toFixed(2)} nm`;
    hudEl.querySelector('[data-v=i]').textContent = `${S.mA < 1 ? S.mA.toFixed(2) : S.mA.toFixed(1)} mA`;
  }
  function renderHud() {
    if (!hudEl) return;
    hudEl.classList.toggle('compact', !!S.compact);
    hudEl.innerHTML = `
      <div class="bt"><button data-h="fold">${S.compact ? '▸' : '▾'} ONE QUANTUM WELL</button><span>InGaN / GaN</span></div>
      ${blueish ? '' : `<div class="verdict" style="margin-bottom:8px">Your ${chip.short} LED has no InGaN wells (${chip.key === 'red' ? 'its light comes from a 0.5 µm AlGaInP layer, too thick for quantum effects' : 'its light comes from a diffused GaAsP junction'}). This level shows the InGaN wells of blue, green and white LEDs.</div>`}
      <div class="brow"><i>Indium x</i><input type="range" min="0.05" max="0.4" step="0.005" value="${S.x}" data-h="x"><b data-v="x"></b></div>
      <div class="brow"><i>Well width</i><input type="range" min="1" max="5" step="0.25" value="${S.L}" data-h="L"><b data-v="L"></b></div>
      <div class="wtop"></div>
      <div class="brow"><i>Current</i><input type="range" min="-1" max="2" step="0.02" value="${Math.log10(S.mA)}" data-h="i"><b data-v="i"></b></div>
      <div class="wbot"></div>
      <div class="verdict">Narrower well: the levels climb (the box squeezes them), so the light turns bluer. More indium: a smaller gap and a deeper well, so redder; green needs about 30% indium, which is hard to grow well (the "green gap"). The lower chart shows "droop": as the current grows, the share that becomes light rises, peaks, then falls, because three-carrier Auger collisions grow fastest of all. The ABC coefficients are typical published values; for this chip they are Illustrative. Real c-plane wells also carry a built-in electric field that tilts them and shifts the light towards red; it is left out here.</div>`;
    fill();
    hudEl.querySelectorAll('[data-h]').forEach((el) => {
      const h = el.dataset.h;
      if (h === 'fold') { el.onclick = () => { S.compact = !S.compact; renderHud(); }; return; }
      el.addEventListener('input', () => { if (h === 'x') S.x = +el.value; else if (h === 'L') S.L = +el.value; else S.mA = 10 ** +el.value; fill(); ui.refresh(); });
      el.addEventListener('change', () => { if (h === 'L' || h === 'x') ui.reload(); });
    });
  }
  const init = (u) => { ui = u; hudEl = u.hud.show(); renderHud(); };
  const stop = () => { ui?.hud.hide(); };
  state.wellSol = () => ({ P: wellPhoton(S.x, S.L), r: iqe(S.mA / 1000), S });
  return { key: 'well', group, parts, frameScale: 1.0, frameCenter: V(-2, H * 0.5, 0), frameSize: H * 1.25, viewDir: V(0.75, 0.3, 1.0), initialExplode: 0, update, init, stop };
}
