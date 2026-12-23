// Level 4: one OLED pixel, as a cut-out of its layer stack. Units: 1 = 1 nanometre (nm).
// Light leaves upwards, through the ITO and the glass, towards you ("bottom emission").
// Thicknesses (Typical, from DESIGN 2.6): Al cathode 150, LiF 1, electron transport 30, emissive 30,
// hole transport 50, hole injection 15, ITO 100 nm; glass about 0.7 mm, drawn cut short unless
// "true scale" is chosen. The footprint is drawn 300 nm wide; a real pixel is about 210 000 nm.
// Energy levels (Typical, commonly quoted values; measurements vary by a few tenths of an eV):
//   ITO work function 4.7 eV; NPB (hole transport) HOMO 5.4 / LUMO 2.4; Alq3 HOMO 5.7 / LUMO 3.0;
//   aluminium work function 4.2 eV, lowered in effect to about 3 eV by the LiF film.
// Your panel's real materials are not published: Alq3 and NPB stand for the families (Illustrative),
// as in Tang and VanSlyke's first efficient OLED (Kodak, 1987).
// The current-voltage curve is Illustrative (exponential above about 2.6 V).
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const LAYERS = [
  // from the bottom up: id, name, thickness nm, colour, info, energy (HOMO, LUMO) or work function
  { id: 'al', name: 'Aluminium cathode (row)', t: 150, color: 0xc0c6cf, info: 'o4al', wf: 4.2, metal: true },
  { id: 'lif', name: 'LiF, about 1 nm (drawn 4)', t: 4, color: 0xe9d5ff, info: 'o4lif' },
  { id: 'etl', name: 'Electron transport (Alq3)', t: 30, color: 0x2dd4bf, info: 'o4etl', homo: 5.7, lumo: 3.0 },
  { id: 'eml', name: 'Emissive layer (host + dye)', t: 30, color: 0xa3e635, info: 'o4eml', homo: 5.7, lumo: 3.0 },
  { id: 'htl', name: 'Hole transport (NPB)', t: 50, color: 0xfb923c, info: 'o4htl', homo: 5.4, lumo: 2.4 },
  { id: 'hil', name: 'Hole injection', t: 15, color: 0xf472b6, info: 'o4hil', homo: 5.1, lumo: 2.0 },
  { id: 'ito', name: 'ITO anode (column)', t: 100, color: 0x67e8f9, info: 'o4ito', wf: 4.7, metal: true },
];
// Illustrative I-V: current density (mA/cm²) versus bias (V)
export const jOf = (v) => (v <= 0 ? 0 : 0.002 * (Math.exp(Math.max(0, v - 2.6) / 0.32) - 1) + (v > 2.6 ? 0 : 0));

export function buildStack(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.stack = { v: 0, trueScale: false, ...(state.stack || {}) };
  const W = 300;
  let y = 0; const yAt = {};
  const n = LAYERS.length;
  LAYERS.forEach((L, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(W, L.t, W), new THREE.MeshStandardMaterial({ color: L.color, transparent: !L.metal, opacity: L.metal ? 1 : 0.55, metalness: L.metal ? 0.8 : 0, roughness: 0.4, depthWrite: !!L.metal }));
    m.position.y = y + L.t / 2; yAt[L.id] = [y, y + L.t];
    add(m, { id: L.id, info: L.info, name: L.name, explode: V(0, (i - (n - 1) / 2) * 25, 0), labelMinExplode: L.t < 20 ? 0.2 : 0, labelAnchor: V(W / 2, 0, W / 2) });
    y += L.t;
  });
  const top = y;
  const gT = S.trueScale ? 700000 : 160;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(W, gT, W), new THREE.MeshPhysicalMaterial({ color: 0xdfe8f0, transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false }));
  glass.position.y = top + gT / 2;
  add(glass, { id: 'glass', info: 'o4glass', name: S.trueScale ? 'Glass, true thickness: 700 000 nm' : 'Glass (cut short: really ≈ 700 000 nm)', explode: V(0, 90, 0), labelAnchor: V(-W / 2, -gT / 2 + 40, W / 2) });

  // carriers and photons
  const N = 24;
  const mk = (c, r) => { const g = new THREE.SphereGeometry(r, 12, 8), mm = new THREE.MeshBasicMaterial({ color: c }); return Array.from({ length: N }, () => { const d = new THREE.Mesh(g, mm); d.visible = false; group.add(d); return d; }); };
  const holes = mk(0xef4444, 7), elecs = mk(0x3b82f6, 7), phot = mk(0xfde047, 6), flash = mk(0xffffff, 14);
  const rnd = (() => { let s = 7; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
  const emlMid = (yAt.eml[0] + yAt.eml[1]) / 2;
  const ev = Array.from({ length: N }, () => ({ t: -1, x: 0, z: 0 }));
  const spawn = (e) => { e.t = 0; e.x = (rnd() - 0.5) * W * 0.85; e.z = (rnd() - 0.5) * W * 0.85; e.meet = emlMid + (rnd() - 0.5) * 20; };
  let acc = 0;

  let hud = null, ui = null;
  function svgIV() {
    const X = (v) => 30 + v / 10 * 270, Y = (j) => 110 - Math.min(1, Math.log10(1 + j * 10) / 3) * 95;
    let d = ''; for (let v = 0; v <= 10; v += 0.1) d += `${d ? 'L' : 'M'}${X(v).toFixed(1)},${Y(jOf(v)).toFixed(1)}`;
    return `<svg width="310" height="128" viewBox="0 0 310 128"><path d="M30,10V110H300" stroke="#475569" fill="none"/>
      <path d="${d}" stroke="#a3e635" stroke-width="2" fill="none"/><circle cx="${X(S.v)}" cy="${Y(jOf(S.v))}" r="4" fill="#fde047"/>
      ${[0, 2, 4, 6, 8, 10].map((v) => `<text x="${X(v)}" y="123" fill="#64748b" font-size="9" text-anchor="middle">${v} V</text>`).join('')}
      <text x="34" y="18" fill="#64748b" font-size="9">current (log scale) · Illustrative</text></svg>`;
  }
  function svgEnergy() {
    // vacuum level at top; energies 2 to 6 eV below it
    const Y = (e) => 14 + (e - 1.8) / 4.4 * 110;
    const cols = [...LAYERS].reverse(); // ITO first (left), as energy diagrams are usually drawn
    const w = 290 / cols.length;
    let s = '';
    cols.forEach((L, i) => {
      const x = 12 + i * w, c = '#' + L.color.toString(16).padStart(6, '0');
      if (L.metal) s += `<rect x="${x}" y="${Y(L.wf)}" width="${w - 4}" height="${Y(6.2) - Y(L.wf)}" fill="${c}" opacity=".35"/><line x1="${x}" x2="${x + w - 4}" y1="${Y(L.wf)}" y2="${Y(L.wf)}" stroke="${c}" stroke-width="2"/><text x="${x + (w - 4) / 2}" y="${Y(L.wf) - 3}" fill="#cbd5e1" font-size="8" text-anchor="middle">${L.wf}</text>`;
      else if (L.homo) s += `<rect x="${x}" y="${Y(L.lumo)}" width="${w - 4}" height="${Y(L.homo) - Y(L.lumo)}" fill="${c}" opacity=".3" stroke="${c}"/><text x="${x + (w - 4) / 2}" y="${Y(L.lumo) - 3}" fill="#cbd5e1" font-size="8" text-anchor="middle">${L.lumo}</text><text x="${x + (w - 4) / 2}" y="${Y(L.homo) + 10}" fill="#cbd5e1" font-size="8" text-anchor="middle">${L.homo}</text>`;
      else s += `<text x="${x + (w - 4) / 2}" y="${Y(3.4)}" fill="#94a3b8" font-size="8" text-anchor="middle">LiF</text>`;
      s += `<text x="${x + (w - 4) / 2}" y="140" fill="#64748b" font-size="8" text-anchor="middle">${L.id.toUpperCase()}</text>`;
    });
    return `<svg width="310" height="146" viewBox="0 0 310 146">${s}<text x="306" y="${Y(3.0)}" fill="#60a5fa" font-size="8" text-anchor="end">e⁻ ←</text><text x="12" y="${Y(5.9)}" fill="#f87171" font-size="8">h⁺ →</text></svg>`;
  }
  function renderHud() {
    if (!hud) return;
    const j = jOf(S.v);
    const txt = S.v < 2.4 ? 'Below about 2.5 V almost no current flows: holes and electrons cannot yet climb the steps into the organic layers. The pixel is dark, which is why an OLED\'s black is truly black.'
      : S.v < 4 ? 'The pixel turns on: holes climb from the ITO into the hole-transport layer, electrons from the aluminium into the electron-transport layer. Where they meet, in the emissive layer, they pair up as excitons and some of those give light.'
        : 'Current rises steeply, roughly ten times for every few tenths of a volt: why a pixel is driven by a controlled CURRENT, not a voltage. In a passive matrix each pixel needs high instantaneous current, so the panel supply is about 8 V (Typical).';
    hud.innerHTML = `<div class="bt"><span style="color:var(--accent)">ONE PIXEL · LIVE</span><span>${S.trueScale ? 'true scale' : 'glass cut short'}</span></div>
      <div class="brow"><i>Bias</i><input type="range" min="0" max="10" step="0.1" value="${S.v}" data-h="v"><b>${S.v.toFixed(1)} V</b></div>
      <div class="brow"><i>Glass</i><div class="seg mini"><button data-h="cut" class="${S.trueScale ? '' : 'on'}">cut short</button><button data-h="true" class="${S.trueScale ? 'on' : ''}">true thickness</button></div></div>
      ${svgIV()}
      <div class="sub2">Energy steps (eV below the vacuum level; Typical values)</div>
      ${svgEnergy()}
      <table><tr><td>Current density (Illustrative)</td><td>${j < 0.01 ? j.toExponential(1) : j.toFixed(2)} mA/cm²</td></tr><tr><td>Whole organic stack</td><td>≈ 0.13 µm</td></tr></table>
      <div class="verdict">${txt}</div>`;
    const v = hud.querySelector('[data-h=v]'); v.oninput = () => { S.v = +v.value; renderHud(); ui.invalidate(); };
    hud.querySelector('[data-h=cut]').onclick = () => { if (S.trueScale) { S.trueScale = false; ui.reload(); } };
    hud.querySelector('[data-h=true]').onclick = () => { if (!S.trueScale) { S.trueScale = true; ui.reload(); } };
  }

  return {
    group, parts, unit: 'nm',
    frameCenter: S.trueScale ? V(0, 350000, 0) : V(0, top / 2 + 60, 0), frameSize: S.trueScale ? 900000 : 720, viewDir: V(0.75, 0.38, 1), frameScale: 0.95,
    init(u) { ui = u; hud = u.hud.show(); hud.classList.add('bus'); renderHud(); if (S.trueScale) u.caption(-1, -1, 'True thickness: the glass is about 700 000 nm; the whole organic stack and its electrodes (about 380 nm) are the thin coloured line at the bottom. Zoom in with the wheel to find it.'); },
    stop() { hud?.classList.remove('bus'); hud = null; },
    update(dt, viewer) {
      const j = jOf(S.v);
      if (j < 0.005) { [...holes, ...elecs, ...phot, ...flash].forEach((d) => { d.visible = false; }); return false; }
      acc += dt * Math.min(18, 1.5 + Math.log10(1 + j * 100) * 5);
      while (acc > 1) { acc -= 1; const e = ev.find((q) => q.t < 0); if (e) spawn(e); }
      ev.forEach((e, i) => {
        if (e.t < 0) { holes[i].visible = elecs[i].visible = phot[i].visible = flash[i].visible = false; return; }
        e.t += dt;
        const T1 = 1.6, T2 = 0.25, T3 = 1.4;
        if (e.t < T1) {
          const u = e.t / T1;
          holes[i].visible = elecs[i].visible = true; phot[i].visible = flash[i].visible = false;
          holes[i].position.set(e.x, yAt.ito[0] + (e.meet - yAt.ito[0]) * u, e.z);
          elecs[i].position.set(e.x, yAt.al[1] + (e.meet - yAt.al[1]) * u, e.z);
        } else if (e.t < T1 + T2) {
          holes[i].visible = elecs[i].visible = false; flash[i].visible = true; flash[i].position.set(e.x, e.meet, e.z);
          flash[i].scale.setScalar(1 + (e.t - T1) / T2);
        } else if (e.t < T1 + T2 + T3) {
          flash[i].visible = false;
          // about 1 exciton in 4 gives light in a simple fluorescent emitter (spin statistics); the rest only heat
          if (i % 4 === 0) { phot[i].visible = true; phot[i].position.set(e.x, e.meet + (e.t - T1 - T2) / T3 * (top + 200 - e.meet), e.z); }
        } else { e.t = -1; phot[i].visible = false; }
      });
      viewer.invalidate();
      return true;
    },
  };
}
