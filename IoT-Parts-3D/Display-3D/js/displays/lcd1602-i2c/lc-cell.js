// Level 4: one dot of the LCD, as a cut-out block of the cell. Units: 1 = 1 micrometre (µm).
// Light comes from the backlight (below) and leaves towards you (above).
// To scale: the liquid-crystal gap (6 µm, Typical) and the footprint. NOT to scale: the glass (about
// 700 µm) and polarizers (about 200 µm) are cut short, and the ITO and alignment films (about 0.1 µm)
// are drawn thicker so they can be seen. The rods show the average direction of the molecules
// (the "director"); each real molecule is only about 2 nm long.
//
// Physics (Standard, textbook; Schadt and Helfrich 1971 for the twisted nematic):
//  - rubbed alignment films fix the director at each glass; the two rubbing directions differ by the
//    twist angle, so with no voltage the director turns steadily through the gap;
//  - in a 90° cell thick enough (Mauguin condition) the light's plane of polarization follows the twist;
//  - a voltage above threshold tilts the molecules upright in the middle of the gap; the twist
//    collapses and the plane is no longer turned;
//  - crossed polarizers make this a bright dot at 0 V and a dark dot when driven ("positive" mode).
// Your blue module is STN in "negative" mode: the twist is 180–270° and the effect works by
// interference of two light components (birefringence), not by simple following; the model shows the
// resulting colours and labels that part Illustrative.
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { rms, stn } from './matrix.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const tn = (v) => sm(1.0, 2.6, v);    // Illustrative TN response (threshold near 1 V rms)

export function buildCell(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.cell = { mode: 'tn', v: 0, ...(state.cell || {}) };
  const L = 14; // footprint, µm

  const slab = (y0, y1, color, o = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(L, y1 - y0, L), new THREE.MeshPhysicalMaterial({ color, roughness: 0.2, transparent: true, opacity: 0.35, depthWrite: false, ...o })); m.position.y = (y0 + y1) / 2; return m; };
  // polarizer: a slab with lines showing its pass direction
  const polarizer = (y0, y1, angle) => {
    const g = new THREE.Group(); g.add(slab(y0, y1, 0x64748b, { opacity: 0.5 }));
    const lineM = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    for (let i = -5; i <= 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(L - 0.6, 0.06, 0.12), lineM); b.position.set(0, y1 + 0.04, 0); b.rotation.y = -angle; b.translateZ(i * 1.2); g.add(b); }
    return g;
  };
  const deg = Math.PI / 180;
  const MODES = {
    tn: { twist: 90 * deg, pRear: 0, pFront: 90 * deg, name: 'Simple 90° twisted cell (TN, positive)' },
    stn: { twist: 240 * deg, pRear: 45 * deg, pFront: 105 * deg, name: 'Your blue STN cell (negative), Illustrative' },
  };
  const M = MODES[S.mode];

  // backlight
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(L + 2, 0.6, L + 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf2ff, emissiveIntensity: 1.3 }));
  lamp.position.y = -19; add(lamp, { id: 'lamp', info: 'l4lamp', name: 'Backlight (from the light guide)', labelAnchor: V(-L / 2, 0, L / 2) });
  add(polarizer(-15.6, -12.6, M.pRear), { id: 'rpol', info: 'l4pol', extra: 'rear', name: 'Rear polarizer (cut short)', explode: V(0, -4, 0), labelAnchor: V(-L / 2, -14, L / 2) });
  add(slab(-11.6, -3.6, 0xd8e6f2, { opacity: 0.2 }), { id: 'rglass', info: 'l4glass', name: 'Rear glass (cut short: really ≈ 700 µm)', explode: V(0, -2.5, 0), labelAnchor: V(-L / 2, -7.6, L / 2) });
  add(slab(-3.6, -3.3, 0x67e8f9, { opacity: 0.6 }), { id: 'rito', info: 'l4ito', name: 'ITO electrode (common)', explode: V(0, -1.5, 0), labelMinExplode: 0.2, labelAnchor: V(L / 2, -3.45, L / 2) });
  add(slab(-3.3, -3.0, 0xd6b36a, { opacity: 0.7 }), { id: 'rpi', info: 'l4pi', name: 'Rubbed polyimide (alignment)', explode: V(0, -0.8, 0), labelMinExplode: 0.2, labelAnchor: V(L / 2, -3.15, -L / 2) });
  add(slab(3.0, 3.3, 0xd6b36a, { opacity: 0.7 }), { id: 'fpi', info: 'l4pi', name: 'Rubbed polyimide (alignment)', explode: V(0, 0.8, 0), labelMinExplode: 0.2, labelAnchor: V(L / 2, 3.15, -L / 2) });
  add(slab(3.3, 3.6, 0x67e8f9, { opacity: 0.6 }), { id: 'fito', info: 'l4ito', name: 'ITO electrode (segment)', explode: V(0, 1.5, 0), labelMinExplode: 0.2, labelAnchor: V(L / 2, 3.45, L / 2) });
  add(slab(3.6, 11.6, 0xd8e6f2, { opacity: 0.2 }), { id: 'fglass', info: 'l4glass', name: 'Front glass (cut short)', explode: V(0, 2.5, 0), labelAnchor: V(-L / 2, 7.6, L / 2) });
  add(polarizer(12.6, 15.6, M.pFront), { id: 'fpol', info: 'l4pol', extra: 'front', name: 'Front polarizer (cut short)', explode: V(0, 4, 0), labelAnchor: V(-L / 2, 15.6, L / 2) });

  // rubbing-direction arrows on the alignment films
  const arrowGeo = new THREE.ConeGeometry(0.35, 1.0, 10);
  const rubArrow = (y, ang) => { const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.BoxGeometry(5, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: 0xb45309 })); g.add(s); const c = new THREE.Mesh(arrowGeo, s.material); c.rotation.z = -Math.PI / 2; c.position.x = 2.8; g.add(c); g.position.set(0, y, 0); g.rotation.y = -ang; return g; };
  group.add(rubArrow(-2.95, 0)); group.add(rubArrow(2.95, M.twist));

  // the liquid crystal: rods on a 4 x 4 grid, 9 layers through the 6 µm gap
  const rodGeo = new THREE.CapsuleGeometry(0.2, 1.3, 4, 10);
  const rodMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });
  const NL = 9, rods = new THREE.InstancedMesh(rodGeo, rodMat, NL * 16);
  const lcG = new THREE.Group(); lcG.add(rods);
  add(lcG, { id: 'lc', info: 'l4lc', name: 'Liquid crystal, 6 µm', drill: 'molecule', labelAnchor: V(L / 2, 0, L / 2) });

  // light: polarization arrows along the path (yellow), and the light that leaves
  const pathX = L / 2 + 3.5;
  const arrows = [];
  const arrM = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const mkArrow = () => { const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 0.16), arrM); g.add(s); for (const sg of [1, -1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.8, 10), arrM); c.rotation.z = -sg * Math.PI / 2; c.position.x = sg * 1.8; g.add(c); } group.add(g); return g; };
  const AY = [-17, -11, -2.4, -0.8, 0.8, 2.4, 9, 17];
  for (const y of AY) { const a = mkArrow(); a.position.set(pathX, y, 0); arrows.push(a); }
  const beamM = new THREE.MeshBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0.5 });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 36, 8), beamM); beam.position.set(pathX, -1, 0); group.add(beam);
  const out = new THREE.Mesh(new THREE.SphereGeometry(2.2, 24, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
  out.position.set(pathX, 21, 0); group.add(out);
  const outTop = new THREE.Mesh(new THREE.BoxGeometry(L, 0.3, L), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
  outTop.position.y = 16.2; group.add(outTop);

  // ---------- Physics of the director (Illustrative profile, standard behaviour) ----------
  const pretilt = (S.mode === 'tn' ? 2 : 5) * deg;
  const resp = (v) => (S.mode === 'tn' ? tn(v) : stn(v));
  const dummy = new THREE.Object3D(), up = V(0, 1, 0);
  function apply() {
    const g = resp(S.v);
    for (let l = 0; l < NL; l++) {
      const t = l / (NL - 1);
      const theta = pretilt + g * 85 * deg * Math.sin(Math.PI * t);
      const phi = M.twist * (t + g * (sm(0.38, 0.62, t) - t));
      const dir = V(Math.cos(theta) * Math.cos(phi), Math.sin(theta), Math.cos(theta) * Math.sin(phi));
      for (let i = 0; i < 16; i++) {
        dummy.position.set(((i % 4) - 1.5) * 3.1, -3 + 0.5 + t * 5, (Math.floor(i / 4) - 1.5) * 3.1);
        dummy.quaternion.setFromUnitVectors(up, dir.clone().normalize());
        dummy.updateMatrix(); rods.setMatrixAt(l * 16 + i, dummy.matrix);
      }
    }
    rods.instanceMatrix.needsUpdate = true;
    // polarization: enters along the rear polarizer; in TN it follows the twist (1 - g)
    const psiIn = M.pRear;
    const psiAt = (t) => psiIn + (1 - g) * M.twist * t;
    const show = S.mode === 'tn';
    arrows.forEach((a, i) => {
      const y = AY[i];
      let ang = psiIn, vis = true;
      if (y < -12) ang = i === 0 ? 0 : psiIn;
      else if (y > 12) { vis = false; }
      else if (y > 3) ang = psiAt(1);
      else { const t = (y + 3) / 6; ang = psiAt(t); vis = show; }
      if (i === 0) { a.visible = true; a.rotation.set(0, 0, 0); a.children.forEach((c) => { c.material = arrM; }); a.scale.setScalar(0.8); a.rotation.y = 0; a.rotation.y = 0; a.userData.unpol = true; }
      a.visible = vis; a.rotation.y = -ang;
    });
    // what leaves the front polarizer
    let col, T;
    if (S.mode === 'tn') { T = Math.sin((1 - g) * M.twist) ** 2; col = new THREE.Color(1, 1, 0.96).multiplyScalar(0.08 + 0.92 * T); }
    else { T = g; col = new THREE.Color(0x10237a).lerp(new THREE.Color(0xeef4ff), g); }
    out.material.color.copy(col); outTop.material.color.copy(col);
    arrows[arrows.length - 1].visible = S.mode === 'tn' ? T > 0.05 : true;
    if (S.mode === 'tn') arrows[arrows.length - 1].rotation.y = -M.pFront;
    beamM.opacity = 0.5;
    return { g, T };
  }
  let res = apply();

  // ---------- Panel ----------
  let hud = null;
  const r = rms(state.matrix?.vop ?? 4.5);
  function chart() {
    const W = 300, H = 120, x0 = 30, y0 = 100, xw = 260, yh = 84, VM = 4;
    const gx = (v) => x0 + v / VM * xw, gy = (t) => y0 - t * yh;
    let dT = '', dS = '';
    for (let k = 0; k <= 120; k++) { const v = VM * k / 120; dT += `${k ? 'L' : 'M'}${gx(v).toFixed(1)} ${gy(Math.sin((1 - tn(v)) * Math.PI / 2) ** 2).toFixed(1)}`; dS += `${k ? 'L' : 'M'}${gx(v).toFixed(1)} ${gy(stn(v)).toFixed(1)}`; }
    const yNow = S.mode === 'tn' ? res.T : res.g;
    return `<svg width="${W}" height="${H + 14}" viewBox="0 0 ${W} ${H + 14}"><line x1="${x0}" y1="${y0}" x2="${x0 + xw}" y2="${y0}" stroke="#475569"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y0 - yh}" stroke="#475569"/>
      ${[0, 1, 2, 3, 4].map((v) => `<text x="${gx(v)}" y="${y0 + 12}" fill="#64748b" font-size="9.5" text-anchor="middle">${v} V</text>`).join('')}
      <rect x="${gx(r.off)}" y="${y0 - yh}" width="${gx(r.on) - gx(r.off)}" height="${yh}" fill="rgba(250,204,21,.10)"/>
      <text x="${gx(r.off) - 2}" y="${y0 - yh + 9}" fill="#facc15" font-size="8.5" text-anchor="end">OFF dot ${r.off.toFixed(2)} V</text><text x="${gx(r.on) + 2}" y="${y0 - yh + 9}" fill="#facc15" font-size="8.5">ON ${r.on.toFixed(2)} V</text>
      <path d="${dT}" stroke="#94a3b8" stroke-width="1.8" fill="none"/><path d="${dS}" stroke="#7dd3fc" stroke-width="2.2" fill="none"/>
      <circle cx="${gx(Math.min(VM, S.v))}" cy="${gy(yNow)}" r="4.5" fill="#fff"/>
      <text x="${x0 + 4}" y="${y0 + 24}" fill="#94a3b8" font-size="9">grey: TN, light through (crossed polarizers) · blue: STN, how far the dot has switched</text></svg>`;
  }
  function renderHud() {
    if (!hud) return;
    const g = res.g;
    const txt = S.mode === 'tn'
      ? (g < 0.05 ? 'No voltage (or below threshold): the rods lie flat and twist 90° from the rear glass to the front. The light\'s plane of swing is carried round with them, arrives turned by 90° and passes the crossed front polarizer: <b>a bright dot</b>.'
        : g > 0.95 ? 'Well above threshold: the rods in the middle stand up along the field. Only thin layers at each glass stay held by the rubbing. The plane is no longer turned, so the crossed front polarizer blocks it: <b>a dark dot</b>.'
          : 'In between: the rods tilt part-way, the light is turned part-way, and part of it passes: grey. This is why a passive LCD can show only a few shades.')
      : (g < 0.05 ? 'Your blue STN cell, OFF: the rods twist 240° (Illustrative; real cells 180–270°). The two components of the light leave out of step, and what passes the front polarizer is a deep blue: <b>the background</b>.'
        : g > 0.95 ? 'ON: the rods stand up, the out-of-step effect changes, and nearly white light passes: <b>a lit dot</b>. Negative mode: the letters are the bright parts.'
          : 'Between threshold and saturation. The STN curve is far steeper than the TN one: a small change of voltage switches it. That steepness is what lets 16 rows share each segment wire.');
    hud.innerHTML = `
      <div class="bt"><span style="color:var(--accent)">ONE DOT · LIVE</span><span>${M.name}</span></div>
      <div class="brow"><i>Cell</i><div class="seg mini"><button data-h="tn" class="${S.mode === 'tn' ? 'on' : ''}">Simple 90° (TN)</button><button data-h="stn" class="${S.mode === 'stn' ? 'on' : ''}">Your blue STN</button></div></div>
      <div class="brow"><i>Voltage</i><input type="range" min="0" max="4" step="0.02" value="${S.v}" data-h="v"><b>${S.v.toFixed(2)} V</b></div>
      <div class="brow"><i>Presets</i><div class="seg mini"><button data-h="p0">0 V</button><button data-h="poff">OFF dot</button><button data-h="pon">ON dot</button><button data-h="p3">3 V</button></div></div>
      ${chart()}
      <div class="verdict">${txt}</div>`;
    hud.querySelectorAll('[data-h]').forEach((el) => {
      const h = el.dataset.h;
      if (h === 'v') { el.oninput = () => { S.v = +el.value; res = apply(); renderHud(); ui?.invalidate(); }; return; }
      el.onclick = () => {
        if (h === 'tn' || h === 'stn') { S.mode = h; ui.reload(); return; }
        S.v = h === 'p0' ? 0 : h === 'poff' ? r.off : h === 'pon' ? r.on : 3;
        res = apply(); renderHud(); ui?.invalidate();
      };
    });
  }
  let ui = null;

  return {
    group, parts,
    frameCenter: V(2, 0, 0), frameSize: 62, viewDir: V(0.75, 0.42, 1), frameScale: 0.95,
    init(u) { ui = u; hud = u.hud.show(); hud.classList.add('bus'); renderHud(); },
    stop() { hud?.classList.remove('bus'); hud = null; },
  };
}
