// Level 5: the molecule. Units: 1 = 1 ångström (Å) = 0.1 nm.
// Alq3, tris(8-hydroxyquinolinato)aluminium, Al(C9H6NO)3: the green emitter and electron carrier of
// Tang and VanSlyke's first efficient OLED (Kodak, 1987) (Standard). Your white panel's real materials
// are not published; Alq3 stands for the family (Illustrative for your module).
// Geometry: one aluminium atom with three flat 8-quinolinolate ligands, each holding it by an oxygen
// and a nitrogen, in the "meridional" arrangement (mer-Alq3, the usual form) (Standard).
// Coordinates are built from regular hexagons (C–C 1.40 Å, C–O 1.33 Å, C–H 1.08 Å, Al–O 1.86 Å,
// Al–N 2.05 Å, typical values); the small distortions of the real molecule are left out (Illustrative).
// Where the frontier orbitals sit (HOMO on the phenoxide ring, LUMO on the pyridyl ring) follows
// published calculations (Typical; e.g. Curioni, Boero and Andreoni, 1998).
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function ligandTemplate() {
  const s = 1.40, h = s * Math.sqrt(3) / 2; // 1.212
  const A = {
    C8a: [0, 0.7], C4a: [0, -0.7],
    N1: [h, 1.4], C2: [2 * h, 0.7], C3: [2 * h, -0.7], C4: [h, -1.4],
    C8: [-h, 1.4], C7: [-2 * h, 0.7], C6: [-2 * h, -0.7], C5: [-h, -1.4],
  };
  A.O = [-h, 1.4 + 1.33];
  const H = {};
  for (const [k, c] of [['C2', [h, 0]], ['C3', [h, 0]], ['C4', [h, 0]], ['C5', [-h, 0]], ['C6', [-h, 0]], ['C7', [-h, 0]]]) {
    const p = A[k], d = [p[0] - c[0], p[1] - c[1]], L = Math.hypot(...d);
    H['H' + k] = [p[0] + d[0] / L * 1.08, p[1] + d[1] / L * 1.08];
  }
  // aluminium: 2.05 Å from N1 and 1.86 Å from O, on the far side from the rings
  const n = A.N1, o = A.O, dx = o[0] - n[0], dy = o[1] - n[1], D = Math.hypot(dx, dy);
  const a = (2.05 ** 2 - 1.86 ** 2 + D * D) / (2 * D), hh = Math.sqrt(Math.max(0, 2.05 ** 2 - a * a));
  const mx = n[0] + a * dx / D, my = n[1] + a * dy / D;
  const c1 = [mx + hh * dy / D, my - hh * dx / D], c2 = [mx - hh * dy / D, my + hh * dx / D];
  const Al = c1[1] > c2[1] ? c1 : c2;
  const bonds = [['C8a', 'N1'], ['N1', 'C2', 2], ['C2', 'C3'], ['C3', 'C4', 2], ['C4', 'C4a'], ['C4a', 'C8a', 2], ['C8a', 'C8'], ['C8', 'C7', 2], ['C7', 'C6'], ['C6', 'C5', 2], ['C5', 'C4a'], ['C8', 'O'],
    ...['C2', 'C3', 'C4', 'C5', 'C6', 'C7'].map((k) => [k, 'H' + k])];
  return { A: { ...A, ...H }, Al, bonds };
}

export function buildOledMolecule(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.omol = { mode: 'fluo', glow: true, ...(state.omol || {}) };
  const T = ligandTemplate();
  const COL = { C: 0x4b5563, H: 0xf1f5f9, N: 0x3b82f6, O: 0xef4444, Al: 0xd1d5db }, RAD = { C: 0.42, H: 0.25, N: 0.42, O: 0.42, Al: 0.62 };
  const el = (k) => (k.startsWith('H') ? 'H' : k[0]);
  const bm = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.5 });
  const cyl = (a, b, r = 0.09) => { const d = b.clone().sub(a); const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), bm); c.position.copy(a).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return c; };

  const al = new THREE.Mesh(new THREE.SphereGeometry(RAD.Al, 24, 16), new THREE.MeshStandardMaterial({ color: COL.Al, metalness: 0.6, roughness: 0.3 }));
  add(al, { id: 'al', info: 'o5al', name: 'Aluminium atom (Al³⁺)' });

  // mer arrangement: (N, O) directions for the three ligands
  const SETS = [[V(1, 0, 0), V(0, 1, 0)], [V(-1, 0, 0), V(0, 0, 1)], [V(0, -1, 0), V(0, 0, -1)]];
  const glows = [];
  SETS.forEach(([dn, dox], li) => {
    const g = new THREE.Group();
    // template frame: Al->N vector and Al->O vector; map them onto dn and dox (approximately: N exact)
    const tn = [T.A.N1[0] - T.Al[0], T.A.N1[1] - T.Al[1]], to = [T.A.O[0] - T.Al[0], T.A.O[1] - T.Al[1]];
    const ln = Math.hypot(...tn); const u = [tn[0] / ln, tn[1] / ln]; const w = [-u[1], u[0]];
    const sgn = Math.sign(to[0] * w[0] + to[1] * w[1]) || 1;
    const ex = dn.clone().normalize(), ey = dox.clone().sub(ex.clone().multiplyScalar(dox.dot(ex))).normalize().multiplyScalar(sgn);
    const P = (k) => { const p = [T.A[k][0] - T.Al[0], T.A[k][1] - T.Al[1]]; return ex.clone().multiplyScalar(p[0] * u[0] + p[1] * u[1]).add(ey.clone().multiplyScalar(p[0] * w[0] + p[1] * w[1])); };
    for (const k of Object.keys(T.A)) { const m = new THREE.Mesh(new THREE.SphereGeometry(RAD[el(k)], 18, 12), new THREE.MeshStandardMaterial({ color: COL[el(k)], roughness: 0.35 })); m.position.copy(P(k)); g.add(m); }
    for (const [a, b, o] of T.bonds) {
      const pa = P(a), pb = P(b);
      if (o === 2) { const off = ey.clone().multiplyScalar(0.09); g.add(cyl(pa.clone().add(off), pb.clone().add(off), 0.07)); g.add(cyl(pa.clone().sub(off), pb.clone().sub(off), 0.07)); }
      else g.add(cyl(pa, pb));
    }
    g.add(cyl(V(0, 0, 0), P('N1'), 0.07)); g.add(cyl(V(0, 0, 0), P('O'), 0.07));
    // exciton cloud (on ligand 0): HOMO side (phenoxide ring) and LUMO side (pyridyl ring)
    if (li === 0) {
      const homo = new THREE.Mesh(new THREE.SphereGeometry(2.0, 24, 16), new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.22, depthWrite: false }));
      homo.position.copy(P('C8').add(P('C6')).multiplyScalar(0.5)); homo.scale.set(1, 1, 0.45);
      const lumo = new THREE.Mesh(new THREE.SphereGeometry(2.0, 24, 16), new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.22, depthWrite: false }));
      lumo.position.copy(P('N1').add(P('C3')).multiplyScalar(0.5)); lumo.scale.set(1, 1, 0.45);
      homo.quaternion.setFromUnitVectors(V(0, 0, 1), ex.clone().cross(ey).normalize()); lumo.quaternion.copy(homo.quaternion);
      g.add(homo, lumo); glows.push(homo, lumo);
    }
    const mid = P('C4a');
    add(g, { id: `lig${li}`, info: 'o5lig', extra: li, name: li === 0 ? 'Ligand 1 (with the exciton drawn)' : `Ligand ${li + 1}: 8-quinolinolate`, explode: mid.clone().normalize().multiplyScalar(3), labelAnchor: P('C6') });
  });
  const setGlow = () => glows.forEach((m) => { m.visible = S.glow; });
  setGlow();

  let hud = null, ui = null;
  function boxes() {
    const cell = (k, light) => `<div style="flex:1;border:1px solid ${light ? '#a3e635' : '#334155'};border-radius:6px;padding:4px 2px;text-align:center;background:${light ? 'rgba(163,230,53,.15)' : '#0b1220'}"><b style="font:bold 13px ui-monospace,monospace;color:#fff">${k === 'S' ? '↑↓' : '↑↑'}</b><small style="display:block;font-size:9.5px;color:#94a3b8">${k === 'S' ? 'singlet' : 'triplet'}</small><em style="display:block;font-style:normal;font-size:9.5px;color:${light ? '#bef264' : '#64748b'}">${light ? 'light' : 'heat'}</em></div>`;
    const ph = S.mode === 'phos';
    return `<div style="display:flex;gap:4px;margin:6px 0">${cell('S', true)}${cell('T', ph)}${cell('T', ph)}${cell('T', ph)}</div>`;
  }
  function renderHud() {
    if (!hud) return;
    const ph = S.mode === 'phos';
    hud.innerHTML = `<div class="bt"><span style="color:var(--accent)">THE MOLECULE</span><span>Alq3 · Al(C9H6NO)3</span></div>
      <div class="brow"><i>Exciton</i><div class="seg mini"><button data-h="g1" class="${S.glow ? 'on' : ''}">show</button><button data-h="g0" class="${S.glow ? '' : 'on'}">hide</button></div></div>
      <div class="brow"><i>Emitter</i><div class="seg mini"><button data-h="fluo" class="${ph ? '' : 'on'}">fluorescent</button><button data-h="phos" class="${ph ? 'on' : ''}">phosphorescent</button></div></div>
      <div class="sub2">Four excitons, as spin statistics make them</div>${boxes()}
      <table><tr><td>Atoms</td><td>1 Al, 27 C, 18 H, 3 N, 3 O</td></tr><tr><td>Molar mass</td><td>459.4 g/mol</td></tr><tr><td>Emission peak (Alq3)</td><td>≈ 520 nm, green</td></tr><tr><td>Light from excitons, at most</td><td>${ph ? '≈ 100 %' : '25 %'}</td></tr></table>
      <div class="verdict">${ph
        ? 'A heavy atom (iridium or platinum) inside the emitter mixes the spin states, so triplets can give light too: up to all four excitons, not one. Baldo, Forrest and colleagues showed this in 1998; most phone OLEDs now use phosphorescent red and green. (Blue phosphors remain short-lived.)'
        : 'When an electron (from the LUMO side, blue) and a hole (on the HOMO side, red) meet on one molecule they form an exciton. Their two spins can pair in four ways: one "singlet" (spins opposed) and three "triplets" (spins parallel). Only the singlet may fall back by giving out a photon quickly; in a simple fluorescent material like Alq3 the three triplets lose their energy as heat. So at most 25 % of excitons give light.'}</div>`;
    hud.querySelectorAll('[data-h]').forEach((b) => { b.onclick = () => { const h = b.dataset.h; if (h === 'g0' || h === 'g1') { S.glow = h === 'g1'; setGlow(); } else S.mode = h; renderHud(); ui.invalidate(); }; });
  }
  return {
    group, parts, unit: 'A', hudShift: 150,
    frameCenter: V(0, 0, 0), frameSize: 22, viewDir: V(0.7, 0.55, 1), frameScale: 0.95,
    init(u) { ui = u; hud = u.hud.show(); hud.classList.add('bus'); renderHud(); u.caption(-1, -1, 'Alq3: one aluminium atom held by three flat ligands. Red cloud: where the hole sits (HOMO, on the oxygen ring); blue cloud: where the electron sits (LUMO, on the nitrogen ring). The molecule is about 1 nm across.'); },
    stop() { hud?.classList.remove('bus'); hud = null; },
  };
}
