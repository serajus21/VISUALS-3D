// Level 5: the molecules. Units: 1 = 1 ångström (Å) = 0.1 nm.
// One molecule: 4-cyano-4'-pentylbiphenyl, "5CB" (C18H19N), made by George Gray's group at Hull in 1972,
// the first stable room-temperature nematic and the ancestor of display mixtures (Standard).
// Your module's actual mixture is a maker's secret, typically a blend of a dozen or more such
// molecules (Typical); 5CB is shown as the classic example (Illustrative for your module).
// Geometry: bond lengths from standard values (aromatic C–C 1.39 Å, ring–ring 1.48 Å, C–C 1.53 Å,
// C≡N 1.16 Å, C–H 1.08–1.09 Å); the ring twist of about 30° and the chain shape are Illustrative.
// Many molecules: the nematic phase between 22.5 °C and 35.0 °C (Standard, 5CB); order parameter
// values are Illustrative but in the published range (about 0.3 to 0.7).
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function build5CB() {
  const atoms = []; // {el, p}
  const bonds = [];
  const A = (el, p) => { atoms.push({ el, p }); return atoms.length - 1; };
  const ring = (cx, twist) => {
    const idx = [];
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; const y = 1.39 * Math.sin(a), x = 1.39 * Math.cos(a); idx.push(A('C', V(cx + x, y * Math.cos(twist), y * Math.sin(twist)))); }
    for (let k = 0; k < 6; k++) bonds.push([idx[k], idx[(k + 1) % 6], k % 2 ? 2 : 1]);
    // hydrogens on the four non-para carbons (k = 1, 2, 4, 5)
    for (const k of [1, 2, 4, 5]) { const c = atoms[idx[k]].p; const dir = c.clone().sub(V(cx, 0, 0)).normalize(); bonds.push([idx[k], A('H', c.clone().addScaledVector(dir, 1.08)), 1]); }
    return idx;
  };
  const r1 = ring(0, 0), r2 = ring(1.39 + 1.48 + 1.39, 30 * Math.PI / 180);
  bonds.push([r1[0], r2[3], 1]);                       // ring to ring
  // C≡N on ring 2's far para carbon
  const cC = A('C', V(4.26 + 1.39 + 1.44, 0, 0)), nN = A('N', V(4.26 + 1.39 + 1.44 + 1.16, 0, 0));
  bonds.push([r2[0], cC, 1], [cC, nN, 3]);
  // pentyl chain on ring 1's far para carbon (zig-zag in the ring plane)
  let prev = r1[3], x = -1.39;
  for (let i = 0; i < 5; i++) {
    x -= 1.28; const y = i % 2 === 0 ? 0.86 : 0;
    const c = A('C', V(x, y, 0)); bonds.push([prev, c, 1]); prev = c;
    const nH = i === 4 ? 3 : 2;
    const hs = nH === 2 ? [V(0, y ? 0.5 : -0.5, 0.89), V(0, y ? 0.5 : -0.5, -0.89)] : [V(0, -0.5, 0.89), V(0, -0.5, -0.89), V(-1.0, 0.45, 0)];
    for (const h of hs) bonds.push([c, A('H', atoms[c].p.clone().add(h)), 1]);
  }
  return { atoms, bonds };
}

export function buildMolecule(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.mol = { view: 'one', temp: 25, field: false, ...(state.mol || {}) };

  if (S.view === 'one') {
    const { atoms, bonds } = build5CB();
    const COL = { C: 0x4b5563, H: 0xf1f5f9, N: 0x3b82f6 }, RAD = { C: 0.42, H: 0.25, N: 0.42 };
    const groups = { core: new THREE.Group(), cn: new THREE.Group(), chain: new THREE.Group() };
    const which = (p) => (p.x > 6.4 ? 'cn' : p.x < -1.9 ? 'chain' : 'core');
    atoms.forEach((a) => { const m = new THREE.Mesh(new THREE.SphereGeometry(RAD[a.el], 20, 14), new THREE.MeshStandardMaterial({ color: COL[a.el], roughness: 0.35 })); m.position.copy(a.p); groups[which(a.p)].add(m); });
    const bm = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.5 });
    for (const [i, j, order] of bonds) {
      const a = atoms[i].p, b = atoms[j].p; const d = b.clone().sub(a); const len = d.length();
      const n = order === 3 ? 3 : order === 2 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, len, 8), bm);
        c.position.copy(a).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
        const off = (k - (n - 1) / 2) * 0.2; c.position.add(V(0, 0, off)); groups[which(a.clone().add(b).multiplyScalar(0.5))].add(c);
      }
    }
    add(groups.core, { id: 'core', info: 'l5core', name: 'Biphenyl core: two benzene rings', explode: V(0, 0, 0), labelAnchor: V(2, 1.6, 0) });
    add(groups.cn, { id: 'cn', info: 'l5cn', name: 'Cyano group C≡N: the strong dipole', explode: V(3, 0, 0), labelAnchor: V(7.9, 0.5, 0) });
    add(groups.chain, { id: 'chain', info: 'l5chain', name: 'Pentyl tail: C5H11', explode: V(-3, 0, 0), labelAnchor: V(-5.5, 1.1, 0) });
    // dipole arrow and length bar
    const arr = new THREE.Group();
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4, 10), new THREE.MeshBasicMaterial({ color: 0xa78bfa })); sh.rotation.z = -Math.PI / 2; arr.add(sh);
    const hd = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1, 12), sh.material); hd.rotation.z = -Math.PI / 2; hd.position.x = 2.4; arr.add(hd);
    arr.position.set(6.5, -2.4, 0); group.add(arr);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(20, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: 0x94a3b8 })); bar.position.set(-0.4, -3.8, 0); group.add(bar);
    for (const x of [-10.4, 9.6]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.08), bar.material); t.position.set(x, -3.8, 0); group.add(t); }
    return {
      group, parts, hudShift: 110, frameCenter: V(0, -0.8, 0), frameSize: 26, viewDir: V(0.15, 0.55, 1), frameScale: 0.95, unit: 'A',
      init(ui) { ui.caption(-1, -1, 'One 5CB molecule, about 20 Å (2 nm) long. Violet arrow: its electric dipole, along the long axis, drawn as chemists draw it, pointing to the slightly negative C≡N end (physicists point the dipole vector the other way, from − to +). Grey bar: 2 nm.'); const h = ui.hud.show(); h.classList.add('bus'); hudOne(h, ui, S); },
      stop() {},
    };
  }

  // ---------- Many molecules ----------
  const N = 700, BOX = 140; // Å
  const rodGeo = new THREE.CapsuleGeometry(2.4, 15, 3, 8);
  const rods = new THREE.InstancedMesh(rodGeo, new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 }), N);
  const rnd = (() => { let s = 12345; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
  const base = Array.from({ length: N }, (_, i) => ({ p: V((rnd() - 0.5) * BOX, (rnd() - 0.5) * BOX * 0.6, (rnd() - 0.5) * BOX), a: rnd(), b: rnd(), c: rnd(), lat: V(((i % 14) - 6.5) * 10, (Math.floor(i / 196) - 1.5) * 22, ((Math.floor(i / 14) % 14) - 6.5) * 10) }));
  const g = new THREE.Group(); g.add(rods);
  add(g, { id: 'bulk', info: 'l5bulk', name: '700 molecules (rods)', labelAnchor: V(BOX / 2, BOX * 0.3, BOX / 2) });
  // field plates
  const plates = new THREE.Group();
  for (const y of [-BOX * 0.36, BOX * 0.36]) { const p = new THREE.Mesh(new THREE.BoxGeometry(BOX * 1.05, 1.2, BOX * 1.05), new THREE.MeshStandardMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.25, depthWrite: false })); p.position.y = y; plates.add(p); }
  add(plates, { id: 'plates', info: 'l5plates', name: 'Electrodes (field on/off)', labelAnchor: V(-BOX / 2, BOX * 0.36, BOX / 2) });

  const phase = (t) => (t < 22.5 ? 'crystal' : t <= 35 ? 'nematic' : 'isotropic');
  const order = (t) => (t < 22.5 ? 0.95 : t <= 35 ? 0.62 * Math.pow((35.6 - t) / 13.1, 0.22) : 0);
  const dummy = new THREE.Object3D(), up = V(0, 1, 0);
  function place() {
    const ph = phase(S.temp), Sv = order(S.temp);
    const director = S.field && ph === 'nematic' ? V(0, 1, 0) : V(1, 0, 0.25).normalize();
    const sigma = ph === 'isotropic' ? null : Math.sqrt(Math.max(0.002, (1 - Sv) / 1.5));
    base.forEach((b, i) => {
      let d;
      if (!sigma) { const z = 2 * b.a - 1, t = 2 * Math.PI * b.b; d = V(Math.sqrt(1 - z * z) * Math.cos(t), z, Math.sqrt(1 - z * z) * Math.sin(t)); }
      else {
        const th = sigma * Math.sqrt(-2 * Math.log(Math.max(1e-6, b.a))) * 0.8, ps = 2 * Math.PI * b.b;
        const perp1 = V(-director.z, 0, director.x).normalize(); const perp2 = director.clone().cross(perp1).normalize();
        d = director.clone().multiplyScalar(Math.cos(th)).addScaledVector(perp1, Math.sin(th) * Math.cos(ps)).addScaledVector(perp2, Math.sin(th) * Math.sin(ps));
        if (b.c < 0.5) d.negate();
      }
      dummy.position.copy(ph === 'crystal' ? b.lat : b.p);
      dummy.quaternion.setFromUnitVectors(up, d.normalize()); dummy.updateMatrix(); rods.setMatrixAt(i, dummy.matrix);
    });
    rods.instanceMatrix.needsUpdate = true;
    plates.children.forEach((p) => { p.material.opacity = S.field ? 0.55 : 0.2; p.material.color.setHex(S.field ? 0x22d3ee : 0x67e8f9); });
    return { ph, Sv };
  }
  let st = place();
  let hud = null, ui = null;
  function renderHud() {
    if (!hud) return;
    const txt = st.ph === 'crystal' ? 'Below 22.5 °C 5CB is a solid crystal: molecules fixed in place and in direction. (A display mixture is blended to stay liquid far colder.)'
      : st.ph === 'nematic' ? `<b>Nematic</b> (from the Greek for "thread"): a true liquid, the molecules wander freely, yet they keep pointing roughly the same way. Order parameter S ≈ ${st.Sv.toFixed(2)} (1 = perfectly parallel, 0 = random).${S.field ? ' With the field on, the whole crowd turns to line up with it: this is all an LCD dot does.' : ''}`
        : 'Above 35.0 °C the order melts: an ordinary clear liquid, directions random (S = 0). The display would go dark or blank: why LCDs fail in strong heat.';
    hud.innerHTML = `<div class="bt"><span style="color:var(--accent)">MOLECULES · LIVE</span><span>5CB</span></div>
      <div class="brow"><i>View</i><div class="seg mini"><button data-h="one">One molecule</button><button data-h="many" class="on">Many molecules</button></div></div>
      <div class="brow"><i>Temperature</i><input type="range" min="10" max="45" step="0.5" value="${S.temp}" data-h="t"><b>${S.temp.toFixed(1)} °C</b></div>
      <div class="brow"><i>Field</i><div class="seg mini"><button data-h="f0" class="${S.field ? '' : 'on'}">off</button><button data-h="f1" class="${S.field ? 'on' : ''}">on (vertical)</button></div></div>
      <table><tr><td>Phase</td><td>${st.ph}</td></tr><tr><td>Order parameter S (Illustrative)</td><td>${st.Sv.toFixed(2)}</td></tr><tr><td>5CB melts / clears</td><td>22.5 / 35.0 °C</td></tr></table>
      <div class="verdict">${txt}</div>`;
    hud.querySelectorAll('[data-h]').forEach((el) => {
      const h = el.dataset.h;
      if (h === 't') { el.oninput = () => { S.temp = +el.value; st = place(); renderHud(); ui.invalidate(); }; return; }
      el.onclick = () => { if (h === 'one') { S.view = 'one'; ui.reload(); return; } if (h === 'f0' || h === 'f1') S.field = h === 'f1'; st = place(); renderHud(); ui.invalidate(); };
    });
  }
  return {
    group, parts, frameCenter: V(0, 0, 0), frameSize: 230, viewDir: V(0.6, 0.5, 1), frameScale: 0.9, unit: 'A',
    init(u) { ui = u; hud = u.hud.show(); hud.classList.add('bus'); renderHud(); u.caption(-1, -1, 'Each rod stands for one molecule like the 5CB before (about 2 nm long). The box is about 14 nm across.'); },
    stop() { hud?.classList.remove('bus'); },
  };
}

function hudOne(h, ui, S) {
  h.innerHTML = `<div class="bt"><span style="color:var(--accent)">MOLECULES</span><span>5CB · C18H19N</span></div>
    <div class="brow"><i>View</i><div class="seg mini"><button data-h="one" class="on">One molecule</button><button data-h="many">Many molecules</button></div></div>
    <table><tr><td>Length</td><td>≈ 2 nm (20 Å)</td></tr><tr><td>Molar mass</td><td>249.4 g/mol</td></tr><tr><td>Nematic between</td><td>22.5 and 35.0 °C</td></tr><tr><td>Refractive index ∥ / ⊥</td><td>1.71 / 1.53</td></tr></table>
    <div class="verdict">Why this shape? A stiff, flat, rod-like core (the two rings) makes neighbours line up; the floppy tail keeps the crowd liquid; the C≡N end makes the molecule electrically lopsided, so an electric field can turn it. Light moving through a crowd of aligned rods travels at different speeds depending on its plane of swing (1.71 versus 1.53): the "birefringence" that lets the layer twist light.</div>`;
  h.querySelector('[data-h=many]').onclick = () => { S.view = 'many'; ui.reload(); };
}
