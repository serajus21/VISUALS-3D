// Level 5, shared by every wire: the atoms. 1 scene unit = 1 nm.
// Station 1, "inside the metal": a block of the face-centred cubic crystal (copper or aluminium), its ions
// trembling with heat, and the free electrons flying through it at the Fermi speed. They scatter only
// where the perfect order is broken (a vibrating ion, an impurity), on average once per mean free path.
// An electric field along the wire adds a drift far too small to see; a switch magnifies it.
// Station 2, "inside the insulation": a polymer (polyethylene or PVC). No free electrons: a field only
// shifts each atom's electron cloud a little (polarisation), and in PVC also turns the C–Cl dipoles.
//
// Figures (Standard unless marked): lattice constants (Cu 0.3615 nm, Al 0.4050 nm), free-electron
// densities n (Cu 8.47e28 m^-3, Al 18.1e28), Fermi speeds (Cu 1.57e6, Al 2.03e6 m/s; free-electron model,
// Ashcroft & Mermin table 2.1), mean free paths at room temperature (Cu 39.9 nm, Al 18.9 nm; Gall 2016,
// Typical: from first-principles calculation), resistivity temperature coefficients (Cu 0.00393 /K IACS;
// Al 0.0043 /K Typical). Thermal vibration amplitude about 0.008 nm rms per axis at 293 K (from Debye–Waller
// factors, Typical), drawn 5 times larger (Illustrative). Electron speeds are slowed about 10^15 times.
import * as THREE from 'three';
import { makePart } from './common.js';
import { CONDUCTORS, condArea, awgD, E, si, fmtTime } from './physics.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ME = 9.109e-31;

export const CRYSTALS = {
  cu: { name: 'Copper', a: 0.3615, r: 0.128, n: 8.47e28, vF: 1.57e6, mfp: 39.9, rho20: 1.7241e-8, alpha: 0.00393, color: 0xd9895a },
  al: { name: 'Aluminium', a: 0.4050, r: 0.143, n: 18.1e28, vF: 2.03e6, mfp: 18.9, rho20: 2.65e-8, alpha: 0.0043, color: 0xc8ced6 },
};
export const POLYMERS = {
  pe: { name: 'Polyethylene (PE)', er: 2.3, gap: '≈ 8.8 eV', rho: '> 10^16 Ω·m', use: 'USB data-pair insulation (Typical)' },
  pvc: { name: 'PVC', er: 3.5, gap: '≈ 7 eV (Illustrative)', rho: '10^11 – 10^14 Ω·m', use: 'jumper insulation and USB jacket (Typical)' },
};

// what the atoms level should start with for each wire
function defaults(state) {
  const jc = state.v.jumper?.cond;
  return {
    station: 'metal',
    metal: state.wire === 'jumper' && jc === 'cca' ? 'al' : 'cu',
    poly: state.wire === 'usb' ? 'pe' : 'pvc',
    T: 20, I: state.wire === 'usb' ? 0.05 : 0.013, drift: false, impure: false, field: 0.6,
  };
}

export const rhoAt = (c, T) => c.rho20 * (1 + c.alpha * (T - 20));
export const mfpAt = (c, T) => c.mfp * c.rho20 / rhoAt(c, T);          // Matthiessen, pure metal (approximation)
export const tauOf = (c, T) => ME / (c.n * E * E * rhoAt(c, T));      // Drude relaxation time
// copper area used for drift: the chosen jumper conductor, or one 28 AWG (7 × 36) USB wire
export function wireArea(state) {
  if (state.wire === 'usb') return 7 * Math.PI / 4 * awgD(36) ** 2;
  return condArea(CONDUCTORS[state.v.jumper.cond]);
}

export function buildAtoms(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const prev = state.atoms && (!state.atoms.wire || state.atoms.wire === state.wire) ? state.atoms : {};
  const S = state.atoms = { ...defaults(state), ...prev, wire: state.wire };
  let hud = null, ui = null, flashes = [];
  const SLOW = 1.57e15;                       // real m/s → scene nm per second (Cu's vF becomes 1 nm/s)
  const tick = { t: 0 };

  if (S.station === 'metal') {
    const c = CRYSTALS[S.metal];
    const NX = 7, NY = 3, NZ = 2, a = c.a, Lx = NX * a, Ly = NY * a, Lz = NZ * a;
    // FCC: corners plus face centres; keep every site inside the block
    const basis = [[0, 0, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5]];
    const sites = [];
    for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) for (let k = 0; k <= NZ; k++) for (const b of basis) {
      const x = (i + b[0]) * a, y = (j + b[1]) * a, z = (k + b[2]) * a;
      if (x <= Lx + 1e-6 && y <= Ly + 1e-6 && z <= Lz + 1e-6) sites.push([x - Lx / 2, y - Ly / 2, z - Lz / 2]);
    }
    const nImp = S.impure ? 9 : 0;
    const impIdx = new Set(); let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    while (impIdx.size < nImp) impIdx.add(Math.floor(rnd() * sites.length));
    const ionGeo = new THREE.SphereGeometry(c.r * 0.42, 14, 10);
    const ions = new THREE.InstancedMesh(ionGeo, new THREE.MeshStandardMaterial({ color: c.color, metalness: 0.5, roughness: 0.35 }), sites.length);
    const col = new THREE.Color(c.color), colImp = new THREE.Color(0x7c3aed);
    sites.forEach((_, i) => ions.setColorAt(i, impIdx.has(i) ? colImp : col));
    add(ions, { id: 'lattice', info: 'lattice', extra: S.metal, describe: (i) => (impIdx.has(i) ? 'An impurity atom in a lattice site: it scatters electrons at any temperature' : `${c.name} ion ${i + 1} of ${sites.length}, trembling about its site`), name: `${c.name} ions: face-centred cubic, a = ${c.a} nm`, labelAnchor: V(-Lx / 2, Ly / 2, Lz / 2) });
    // one unit cell outlined
    const cell = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(a, a, a)), new THREE.LineBasicMaterial({ color: 0xfbbf24 }));
    cell.position.set(-Lx / 2 + a / 2, -Ly / 2 + a / 2, Lz / 2 - a / 2); add(cell, { id: 'cell', info: 'cell', extra: S.metal, name: 'One unit cell: 4 atoms', labelAnchor: V(-a / 2, a / 2, a / 2) });
    if (nImp) {
      const p = sites[[...impIdx][0]];
      const mk = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), new THREE.MeshBasicMaterial({ visible: false })); mk.position.set(...p);
      add(mk, { id: 'impurity', info: 'impurity', name: 'Impurity atom (violet)', labelAnchor: V(0, 0.1, 0) });
    }
    // free electrons
    const NE = 40;
    const el = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }), NE);
    add(el, { id: 'electrons', info: 'electrons', extra: S.metal, describe: (i) => `Electron ${i + 1}: about ${(c.vF / 1e6).toFixed(2)} × 10⁶ m/s, about ${mfpAt(c, S.T).toFixed(0)} nm between collisions`, name: 'Free electrons (one per Cu atom; three per Al)', labelAnchor: V(Lx / 2, Ly / 2, 0) });
    const pos = [], vel = [];
    const randDir = () => { const u = rnd() * 2 - 1, ph = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u); return V(s * Math.cos(ph), u, s * Math.sin(ph)); };
    for (let i = 0; i < NE; i++) { pos.push(V((rnd() - 0.5) * Lx, (rnd() - 0.5) * Ly, (rnd() - 0.5) * Lz)); vel.push(randDir()); }
    // the field arrow above the block (E points from the + end to the − end of the wire: +x)
    const arrow = new THREE.ArrowHelper(V(1, 0, 0), V(-Lx / 2, Ly / 2 + 0.35, 0), Lx, 0xf472b6, 0.18, 0.1);
    add(arrow, { id: 'field', info: 'field', name: 'Electric field E along the wire (to the − end)', labelAnchor: V(Lx / 2, 0, 0) });
    arrow.visible = S.I > 0;
    // collision flashes
    const flashGeo = new THREE.SphereGeometry(0.07, 12, 8);
    const flash = (p) => { const m = new THREE.Mesh(flashGeo, new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9, depthWrite: false })); m.position.copy(p); group.add(m); flashes.push({ m, t: 0 }); };

    const o = new THREE.Object3D();
    const u0 = 0.0084 * 5;     // rms vibration per axis at 293 K, drawn ×5 (Illustrative)
    const vis = (c.vF / CRYSTALS.cu.vF);   // scene nm per second (Cu: 1)
    group.userData.step = (dt) => {
      tick.t += dt;
      const Tk = S.T + 273.15, amp = u0 * Math.sqrt(Tk / 293.15);
      for (let i = 0; i < sites.length; i++) {
        const p = sites[i];
        o.position.set(p[0] + amp * Math.sin(tick.t * 9.1 + i * 1.7), p[1] + amp * Math.sin(tick.t * 7.3 + i * 2.3), p[2] + amp * Math.sin(tick.t * 8.2 + i * 0.9));
        o.updateMatrix(); ions.setMatrixAt(i, o.matrix);
      }
      ions.instanceMatrix.needsUpdate = true;
      const mfp = mfpAt(c, S.T), lam = vis / mfp + (S.impure ? vis / 12 : 0); // collisions per second per electron
      const vd = S.drift && S.I > 0 ? Math.min(0.35, 0.18 + 0.05 * Math.log10(1 + S.I * 100)) : 0; // magnified drift, scene nm/s
      for (let i = 0; i < NE; i++) {
        const p = pos[i];
        p.addScaledVector(vel[i], vis * dt); p.x -= vd * dt;
        if (rnd() < lam * dt) { flash(p); vel[i] = randDir(); }
        if (p.x > Lx / 2) p.x -= Lx; if (p.x < -Lx / 2) p.x += Lx;
        if (p.y > Ly / 2) p.y -= Ly; if (p.y < -Ly / 2) p.y += Ly;
        if (p.z > Lz / 2) p.z -= Lz; if (p.z < -Lz / 2) p.z += Lz;
        o.position.copy(p); o.updateMatrix(); el.setMatrixAt(i, o.matrix);
      }
      el.instanceMatrix.needsUpdate = true;
      flashes = flashes.filter((f) => { f.t += dt; f.m.material.opacity = 0.9 * (1 - f.t / 0.5); f.m.scale.setScalar(1 + f.t * 2); if (f.t > 0.5) { group.remove(f.m); f.m.material.dispose(); return false; } return true; });
    };
    group.userData.step(0);
    group.userData.frame = { size: 4.4, center: V(0, 0.15, 0) };
  } else {
    // ---------- insulation: three polymer chains ----------
    const P = POLYMERS[S.poly];
    const cc = 0.154, ang = 112 * Math.PI / 180, dx = cc * Math.sin(ang / 2), dy = cc * Math.cos(ang / 2) / 2;
    const NC = 16;
    const cM = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.5 }), hM = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 }), clM = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 });
    const cloudM = new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.1, depthWrite: false });
    const chainsG = new THREE.Group(), clouds = [], dipoles = [];
    const bondM = new THREE.MeshStandardMaterial({ color: 0x94a3b8 });
    const bond = (a, b, r = 0.018) => { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), bondM); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m; };
    for (const [cy, cz] of [[0, -0.45], [0.45, 0.05], [-0.42, 0.4]]) {
      const ch = new THREE.Group(); ch.position.set(0, cy, cz);
      const cs = [];
      for (let i = 0; i < NC; i++) cs.push(V((i - NC / 2) * dx, i % 2 ? dy : -dy, 0));
      cs.forEach((p, i) => {
        const at = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), cM); at.position.copy(p); ch.add(at);
        const cl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), cloudM); cl.position.copy(p); cl.userData.home = p.clone(); ch.add(cl); clouds.push(cl);
        if (i) ch.add(bond(cs[i - 1], p));
        const out = i % 2 ? 1 : -1;
        for (const s of [-1, 1]) {
          const isCl = S.poly === 'pvc' && i % 2 === 1 && s === 1;
          const L = isCl ? 0.177 : 0.109;
          const hp = p.clone().add(V(0, out * L * 0.58, s * L * 0.81));
          const h = new THREE.Mesh(new THREE.SphereGeometry(isCl ? 0.09 : 0.04, 12, 8), isCl ? clM : hM); h.position.copy(hp); ch.add(h);
          const b = bond(p, hp, 0.013); ch.add(b);
          if (isCl) dipoles.push({ h, b, p: p.clone(), home: hp.clone(), L });
        }
      });
      chainsG.add(ch);
    }
    add(chainsG, { id: 'chains', info: 'polymer', extra: S.poly, name: `${P.name}: long chains of carbon (grey)${S.poly === 'pvc' ? ', hydrogen (white) and chlorine (green)' : ' and hydrogen (white)'}`, labelAnchor: V(-1, 0.5, 0) });
    const cloudsMk = new THREE.Mesh(new THREE.SphereGeometry(0.02, 4, 4), new THREE.MeshBasicMaterial({ visible: false })); cloudsMk.position.set(0.6, 0.45 + dy, 0.05);
    add(cloudsMk, { id: 'clouds', info: 'clouds', name: 'Electron clouds (bound: they shift, they do not flow)', labelAnchor: V(0, 0.1, 0) });
    const arrow = new THREE.ArrowHelper(V(1, 0, 0), V(-1.2, 0.95, 0), 2.4, 0xf472b6, 0.16, 0.09);
    add(arrow, { id: 'pfield', info: 'field', name: 'Field across the insulation', labelAnchor: V(1.2, 0, 0) });
    group.userData.step = (dt) => {
      tick.t += dt;
      const f = S.field;
      clouds.forEach((cl, i) => { cl.position.copy(cl.userData.home).add(V(-0.045 * f + 0.004 * Math.sin(tick.t * 3 + i), 0, 0)); });
      dipoles.forEach((d) => {
        // C–Cl dipoles lean a little toward the field (Cl carries the negative end, so it leans against E)
        const dir = d.home.clone().sub(d.p).normalize(); dir.x -= 0.35 * f; dir.normalize();
        d.h.position.copy(d.p).addScaledVector(dir, d.L);
        const mid = d.p.clone().add(d.h.position).multiplyScalar(0.5); d.b.position.copy(mid); d.b.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
      });
    };
    group.userData.step(0);
    group.userData.frame = { size: 3.8, center: V(0, 0.1, 0) };
  }

  function renderHud() {
    if (!hud) return;
    const st = `<div class="brow"><i>Station</i><div class="seg mini"><button data-h="metal" class="${S.station === 'metal' ? 'on' : ''}">1 · The metal</button><button data-h="ins" class="${S.station === 'ins' ? 'on' : ''}">2 · The insulation</button></div></div>`;
    if (S.station === 'metal') {
      const c = CRYSTALS[S.metal], A = wireArea(state) * 1e-6;
      const vd = S.I / (c.n * E * A), mfp = mfpAt(c, S.T), tau = tauOf(c, S.T);
      const len = state.wire === 'usb' ? 1.5 : (state.jc?.len ?? 0.2);
      const shown = S.drift && S.I > 0 ? Math.min(0.35, 0.18 + 0.05 * Math.log10(1 + S.I * 100)) * 1e-9 / (vd / SLOW * 1) : 0;
      hud.innerHTML = `<div class="bt"><span style="color:var(--accent)">INSIDE THE METAL</span><span>1 unit = 1 nm · slowed ≈ 10¹⁵ ×</span></div>${st}
        <div class="brow"><i>Metal</i><div class="seg mini">${Object.entries(CRYSTALS).map(([k, v]) => `<button data-m="${k}" class="${k === S.metal ? 'on' : ''}">${v.name}</button>`).join('')}</div></div>
        <div class="brow"><i>Temperature</i><input type="range" min="-50" max="150" step="5" value="${S.T}" data-t><b>${S.T} °C</b></div>
        <div class="brow"><i>Current</i><input type="range" min="0" max="3" step="0.05" value="${Math.log10(S.I * 1000 + 1).toFixed(2)}" data-i><b>${S.I >= 1 ? S.I.toFixed(2) + ' A' : (S.I * 1000).toFixed(0) + ' mA'}</b></div>
        <div class="brow"><i>Show</i><div class="seg mini"><button data-d class="${S.drift ? 'on' : ''}">Drift, magnified</button><button data-imp class="${S.impure ? 'on' : ''}">Impurities</button></div></div>
        <table>
          <tr><td>Free electrons per m³</td><td>${(c.n / 1e28).toFixed(2)} × 10²⁸</td></tr>
          <tr><td>Their speed (Fermi)</td><td>${si(c.vF, 'm/s')}</td></tr>
          <tr><td>Mean free path at ${S.T} °C</td><td>${mfp.toFixed(1)} nm ≈ ${Math.round(mfp / c.a)} cells</td></tr>
          <tr><td>Time between collisions</td><td>${si(tau, 's')}</td></tr>
          <tr><td>Resistivity</td><td>${(rhoAt(c, S.T) * 1e8).toFixed(3)} × 10⁻⁸ Ω·m</td></tr>
          <tr><td>Drift speed in this wire (${(A * 1e6).toFixed(3)} mm²)</td><td>${S.I > 0 ? si(vd, 'm/s') : '0'}</td></tr>
          <tr><td>Time to drift ${len * 100} cm</td><td>${S.I > 0 ? fmtTime(len / vd) : 'never'}</td></tr>
          ${shown ? `<tr><td>Drift drawn larger by</td><td>≈ 10^${Math.round(Math.log10(shown))} ×</td></tr>` : ''}
        </table>
        <div class="verdict">Each electron already flies at about ${si(c.vF, 'm/s')} in a random direction, even with no current at all: that is the Fermi speed, set by quantum mechanics, not by heat. A perfect crystal would not stop it. It scatters only where the order is broken: an ion displaced by heat, an impurity, a grain boundary. That is why resistance rises with temperature. A current adds only a tiny common drift, ${S.I > 0 ? `here ${si(vd, 'm/s')}, about ${(c.vF / vd).toExponential(0).replace('e+', ' × 10^')} times slower` : 'zero now'}. The signal is fast because the field, not the electrons, travels along the wire.</div>`;
      hud.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => { S.metal = b.dataset.m; ui.reload(); }; });
      hud.querySelector('[data-t]').oninput = (e) => { S.T = +e.target.value; renderHud(); };
      hud.querySelector('[data-i]').oninput = (e) => { S.I = (10 ** +e.target.value - 1) / 1000; group.traverse((o) => { if (o.userData.part?.id === 'field') o.visible = S.I > 0; }); renderHud(); };
      hud.querySelector('[data-d]').onclick = () => { S.drift = !S.drift; renderHud(); };
      hud.querySelector('[data-imp]').onclick = () => { S.impure = !S.impure; ui.reload(); };
    } else {
      const P = POLYMERS[S.poly];
      hud.innerHTML = `<div class="bt"><span style="color:var(--accent)">INSIDE THE INSULATION</span><span>1 unit = 1 nm</span></div>${st}
        <div class="brow"><i>Polymer</i><div class="seg mini">${Object.entries(POLYMERS).map(([k, v]) => `<button data-p="${k}" class="${k === S.poly ? 'on' : ''}">${k.toUpperCase()}</button>`).join('')}</div></div>
        <div class="brow"><i>Field</i><input type="range" min="0" max="1" step="0.05" value="${S.field}" data-f><b>${Math.round(S.field * 100)} %</b></div>
        <table><tr><td>Relative permittivity εr</td><td>${P.er} (Typical)</td></tr><tr><td>Band gap</td><td>${P.gap}</td></tr><tr><td>Resistivity</td><td>${P.rho}</td></tr><tr><td>Free electrons</td><td>practically none</td></tr><tr><td>Used for</td><td>${P.use}</td></tr></table>
        <div class="verdict">${S.poly === 'pe' ? 'Every electron here is held in a bond between carbon and carbon, or carbon and hydrogen. To free one would take about 9 eV, far beyond any voltage in your circuit. A field can only pull each electron cloud slightly sideways (drawn much exaggerated): this is polarisation, and it is why the insulation stores a little energy and slows the signal to about two-thirds of the speed of light.' : 'PVC is like polyethylene with a chlorine atom on every second carbon. The C–Cl bond is a small permanent dipole, so besides the clouds shifting, the dipoles lean with the field. That makes PVC\'s permittivity higher and lossier, and both change with frequency: fine for a jumper or a jacket, poor for a fast data pair, which is why USB data wires are usually insulated with polyethylene or polypropylene.'}</div>`;
      hud.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { S.poly = b.dataset.p; ui.reload(); }; });
      hud.querySelector('[data-f]').oninput = (e) => { S.field = +e.target.value; renderHud(); };
    }
    hud.querySelectorAll('[data-h]').forEach((b) => { b.onclick = () => { if (S.station !== b.dataset.h) { S.station = b.dataset.h; ui.reload(); } }; });
  }

  const fr = group.userData.frame;
  return {
    group, parts, unitMM: 1e-6,
    frameCenter: fr.center, frameSize: fr.size, viewDir: S.station === 'metal' ? V(0.35, 0.4, 1) : V(0.1, 0.25, 1), frameScale: 0.85, hudShift: 170,
    playing: () => true,
    init(u) { ui = u; hud = u.hud.show(); renderHud(); },
    stop() { hud = null; },
    update(dt) { group.userData.step(Math.min(dt, 0.05)); return true; },
  };
}
