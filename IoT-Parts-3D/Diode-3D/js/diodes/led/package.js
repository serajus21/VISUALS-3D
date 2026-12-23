// Level 1: the 5 mm LED package, in millimetres, in the LED's own frame:
// y up, y = 0 at the underside of the flange, the cathode (with the flat on the flange) towards +x.
//
// Inside: two lead frames. The cathode lead ends in the "anvil", whose top carries a polished
// reflector cup; the die sits glued in the bottom of the cup. The anode lead ends in the "post";
// a 25 µm gold wire joins the top of the die to the post. Everything is cast in clear epoxy,
// whose domed top acts as a lens.
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { tube, along } from '../../shared/kit.js';
import { PKG5, INSIDE, DIES, dieFor } from './data.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0, ...o });
const P = PKG5.pitch;

// Geometry shared with the light-ray tracer.
const LENS_R = PKG5.lensD / 2;
const DOME_C = PKG5.height - LENS_R;                 // centre of the dome's sphere (6.1 mm)
const CUP_B = INSIDE.cupTop - INSIDE.cupDepth;        // bottom of the cup (3.45 mm)
const cupWallX = (y) => INSIDE.cupR0 + (y - CUP_B) * (INSIDE.cupR1 - INSIDE.cupR0) / INSIDE.cupDepth;

// ---------- 2D ray tracing in the plane z = 0 (a slice through the axis) ----------
// Snell's law at the epoxy surface: n1 sin(i) = n2 sin(t). Beyond the critical angle
// asin(n2 / n1) the ray cannot leave: total internal reflection.
function refract(d, N, n1, n2) {
  const eta = n1 / n2, cosi = d.dot(N);
  const k = 1 - eta * eta * (1 - cosi * cosi);
  if (k < 0) return null;                                    // total internal reflection
  return d.clone().multiplyScalar(eta).add(N.clone().multiplyScalar(Math.sqrt(k) - eta * cosi)).normalize();
}
const reflect = (d, N) => d.clone().sub(N.clone().multiplyScalar(2 * d.dot(N))).normalize();

// Where a ray from p in direction d first meets the lens surface (cylinder wall or dome), and the
// outward normal there. Works in 2D (x, y).
function hitLens(p, d) {
  let best = null;
  // dome: |q - C| = R with q = p + s d
  const cx = p.x, cy = p.y - DOME_C;
  const b = cx * d.x + cy * d.y, c = cx * cx + cy * cy - LENS_R * LENS_R;
  const disc = b * b - c;
  if (disc >= 0) {
    const s = -b + Math.sqrt(disc);
    const q = V(p.x + s * d.x, p.y + s * d.y, 0);
    if (s > 1e-6 && q.y >= DOME_C) best = { s, q, N: V(q.x, q.y - DOME_C, 0).normalize() };
  }
  // side walls x = +-R
  for (const sx of [1, -1]) {
    if (d.x * sx <= 0) continue;
    const s = (sx * LENS_R - p.x) / d.x;
    const q = V(p.x + s * d.x, p.y + s * d.y, 0);
    if (s > 1e-6 && q.y < DOME_C && q.y > 0 && (!best || s < best.s)) best = { s, q, N: V(sx, 0, 0) };
  }
  return best;
}

// Trace one ray from the die: reflect from the cup's mirror wall if it meets it, then meet the lens.
function traceRay(p0, d0, diffuse, rand) {
  const pts = [p0.clone()];
  let p = p0.clone(), d = d0.clone().normalize();
  // the cup wall (a cone): march along the ray until above the rim or outside the wall
  if (p.y < INSIDE.cupTop) {
    for (let s = 0; s < 3; s += 0.004) {
      const q = V(p.x + s * d.x, p.y + s * d.y, 0);
      if (q.y >= INSIDE.cupTop) break;
      if (q.y < CUP_B) { pts.push(q); return { pts, out: false }; }   // into the floor: absorbed
      if (Math.abs(q.x) >= cupWallX(q.y)) {
        const sgn = Math.sign(q.x);
        // the wall's outward normal (pointing into the cup) for a cone of slope dr/dy
        const slope = (INSIDE.cupR1 - INSIDE.cupR0) / INSIDE.cupDepth;
        const N = V(-sgn, slope, 0).normalize();
        pts.push(q); p = q; d = reflect(d, N.multiplyScalar(-1));
        if (d.y < 0) return { pts, out: false };
        break;
      }
    }
  }
  for (let bounce = 0; bounce < 3; bounce++) {
    const h = hitLens(p, d);
    if (!h) break;
    pts.push(h.q);
    let t = refract(d, h.N, INSIDE.epoxyN, 1.0);
    if (!t) { d = reflect(d, h.N); p = h.q; continue; }      // trapped: bounces back inside
    if (diffuse) { const a = (rand() - 0.5) * 1.6; t = V(t.x * Math.cos(a) - t.y * Math.sin(a), t.x * Math.sin(a) + t.y * Math.cos(a), 0); }
    pts.push(h.q.clone().addScaledVector(t, 7));
    return { pts, out: true };
  }
  return { pts, out: false };
}

export function buildPackage(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); const p = makePart(obj, opts); parts.push(p); return obj; };
  const chip = state.chipData;
  if (!state.blueSub) state.blueSub = 'sapphire';
  const S = state.pkg = { rays: true, lit: true, lens: null, compact: matchMedia('(max-width: 760px)').matches, ...(state.pkg || {}) };
  const clear = S.lens ? S.lens === 'clear' : chip.lensClear;
  const dieKey = dieFor(chip.key, state.blueSub);
  const D = DIES[dieKey];

  // ================= Lens (epoxy body): cylinder + dome + flange with the flat =================
  const lensMat = new THREE.MeshPhysicalMaterial({ color: chip.lens, roughness: clear ? 0.06 : 0.5, transparent: true, opacity: clear ? 0.22 : 0.62, emissive: chip.glow, emissiveIntensity: 0, depthWrite: false, side: THREE.DoubleSide });
  const lens = new THREE.Group();
  const cylH = DOME_C - PKG5.flangeT;
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(LENS_R, LENS_R, cylH, 48, 1, true), lensMat);
  cyl.position.y = PKG5.flangeT + cylH / 2;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(LENS_R, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), lensMat);
  dome.position.y = DOME_C;
  const R = PKG5.flangeD / 2, fx = R - PKG5.flat, a0 = Math.acos(fx / R);
  const sh = new THREE.Shape(); sh.absarc(0, 0, R, a0, Math.PI * 2 - a0, false); sh.lineTo(fx, R * Math.sin(a0));
  const fg = new THREE.ExtrudeGeometry(sh, { depth: PKG5.flangeT, bevelEnabled: false, curveSegments: 48 }); fg.rotateX(-Math.PI / 2);
  const flange = new THREE.Mesh(fg, lensMat);
  lens.add(cyl, dome, flange);
  add(lens, { id: 'lens', info: 'lens', name: clear ? 'Epoxy lens (clear)' : 'Epoxy lens (diffused)', explode: V(0, 8, 0), labelAnchor: V(-1.6, PKG5.height - 0.9, 1.2) });
  lens.userData.shell = true;
  const flat = new THREE.Group();   // the flat, as its own part (it marks the cathode)
  const flatM = new THREE.Mesh(new THREE.BoxGeometry(0.02, PKG5.flangeT * 0.98, 2 * R * Math.sin(a0)), mat(0xf59e0b, { emissive: 0xf59e0b, emissiveIntensity: 0.15, transparent: true, opacity: 0.35 }));
  flatM.position.set(fx + 0.01, PKG5.flangeT / 2, 0); flat.add(flatM);
  add(flat, { id: 'flat', info: 'flat', name: 'Flat on the flange (cathode side)', explode: V(0, 8, 0), labelAnchor: V(fx, PKG5.flangeT / 2, 0) }, lens);

  // ================= Lead frames (Typical shapes; 0.5 mm square leads at 2.54 mm pitch) =================
  const steel = mat(0xd9dde3, { metalness: 1, roughness: 0.28 });
  const L = PKG5.lead;
  // cathode: lead + anvil + cup
  const cath = new THREE.Group();
  const anvilBot = INSIDE.cupTop - INSIDE.anvilH;
  const kLead = new THREE.Mesh(new THREE.BoxGeometry(L, PKG5.cathodeLen + anvilBot, L), steel);
  kLead.position.set(P / 2, (anvilBot - PKG5.cathodeLen) / 2, 0); cath.add(kLead);
  // the anvil: a flat paddle running from the cathode lead towards the axis, widening at the top
  const an = new THREE.Shape();
  an.moveTo(P / 2 + L / 2, anvilBot); an.lineTo(P / 2 + L / 2, INSIDE.cupTop - 0.05);
  an.lineTo(-INSIDE.cupR1 - 0.2, INSIDE.cupTop - 0.05); an.lineTo(-INSIDE.cupR1 - 0.2, INSIDE.cupTop - 0.75);
  an.lineTo(P / 2 - L / 2, anvilBot + 0.2); an.lineTo(P / 2 - L / 2, anvilBot);
  const ang = new THREE.ExtrudeGeometry(an, { depth: L, bevelEnabled: false }); ang.translate(0, 0, -L / 2);
  cath.add(new THREE.Mesh(ang, steel));
  // the reflector cup: a bowl pressed into a thicker head on top of the anvil (lathe profile)
  const prof = [V(0.001, CUP_B - 0.12, 0), V(INSIDE.cupR1 + 0.14, CUP_B - 0.12, 0), V(INSIDE.cupR1 + 0.14, INSIDE.cupTop, 0), V(INSIDE.cupR1, INSIDE.cupTop, 0), V(INSIDE.cupR0, CUP_B, 0), V(0.001, CUP_B, 0)].map((v) => new THREE.Vector2(v.x, v.y));
  const cupM = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), mat(0xf1f5f9, { metalness: 1, roughness: 0.1, side: THREE.DoubleSide }));
  cath.add(cupM);
  add(cath, { id: 'anvil', info: 'anvil', name: 'Cathode lead, anvil and reflector cup', explode: V(0, 0, 0), labelAnchor: V(P / 2 + 0.3, 2.9, 0.3) });
  // anode: lead + post
  const anod = new THREE.Group();
  const postBot = INSIDE.cupTop + 0.2 - INSIDE.post.h;
  const aLead = new THREE.Mesh(new THREE.BoxGeometry(L, PKG5.anodeLen + postBot, L), steel);
  aLead.position.set(-P / 2, (postBot - PKG5.anodeLen) / 2, 0); anod.add(aLead);
  const post = new THREE.Mesh(new THREE.BoxGeometry(INSIDE.post.w, INSIDE.post.h, L), steel);
  post.position.set(-P / 2 + (INSIDE.post.w - L) / 2, postBot + INSIDE.post.h / 2, 0); anod.add(post);
  add(anod, { id: 'post', info: 'post', name: 'Anode lead and post', explode: V(-1.6, 0, 0), labelAnchor: V(-P / 2, postBot - 1.2, 0.3) });
  const postTop = V(-P / 2 + INSIDE.post.w / 2 + 0.05, INSIDE.cupTop + 0.2, 0);

  // ================= Die attach and the die (true size, from data.js) =================
  const dw = D.w / 1000, dd = D.d / 1000;
  const subT = D.layers[0].t / 1000, epiT = D.layers.slice(1).reduce((a, l) => a + l.t, 0) / 1000;
  const dieH = subT + Math.max(epiT, 0.006);
  const attach = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(dw, dd) * 0.62, Math.max(dw, dd) * 0.7, 0.015, 32), mat(D.backMetal ? 0xc0c4ca : 0xeef2f7, { metalness: D.backMetal ? 0.6 : 0, roughness: 0.5, transparent: !D.backMetal, opacity: 0.7 }));
  attach.position.y = CUP_B + 0.0075;
  add(attach, { id: 'attach', info: 'attach', extra: { dieKey }, name: D.backMetal ? 'Die attach (silver epoxy)' : 'Die attach (clear epoxy)', explode: V(0, 1.2, 0), labelMinExplode: 0.3 });
  const dieG = new THREE.Group();
  const y0 = CUP_B + 0.015;
  const sub = D.wBottom
    ? new THREE.Mesh(new THREE.CylinderGeometry(dw / Math.SQRT2, D.wBottom / 1000 / Math.SQRT2, subT, 4, 1).rotateY(Math.PI / 4), mat(D.layers[0].c, { transparent: !!D.layers[0].clear, opacity: 0.75 }))
    : new THREE.Mesh(new THREE.BoxGeometry(dw, subT, dd), mat(D.layers[0].c, { transparent: !!D.layers[0].clear, opacity: 0.75 }));
  sub.position.y = y0 + subT / 2; dieG.add(sub);
  const dieMat = mat(chip.key === 'white' ? 0x2a6bff : chip.glow, { emissive: chip.key === 'white' ? 0x2a6bff : chip.glow, emissiveIntensity: 0 });
  const epi = new THREE.Mesh(new THREE.BoxGeometry(dw, Math.max(epiT, 0.006), dd), dieMat);
  epi.position.y = y0 + subT + Math.max(epiT, 0.006) / 2; dieG.add(epi);
  const gold = mat(0xffcc55, { metalness: 1, roughness: 0.25 });
  const dieTop = y0 + dieH;
  // pads: one in the middle (vertical chips) or p and n at opposite ends (sapphire chips)
  const padsAt = D.pPad ? [[-dw / 2 + D.pPad.d / 2000 + 0.012, D.pPad.d / 1000], [dw / 2 - D.nPad.d / 2000 - 0.012, D.nPad.d / 1000]] : [[0, D.topPad.d / 1000]];
  for (const [x, dia] of padsAt) { const p = new THREE.Mesh(new THREE.CylinderGeometry(dia / 2, dia / 2, 0.004, 24), gold); p.position.set(x, dieTop + 0.002, 0); dieG.add(p); }
  add(dieG, { id: 'die', info: 'pkgDie', extra: { dieKey }, name: `${D.title} · ${D.w} × ${D.d} µm`, drill: 'die', explode: V(0, 2.4, 0), labelAnchor: V(0, dieTop, 0) });

  // ================= Bond wire(s): 25 µm gold, true thickness =================
  const wires = new THREE.Group();
  const wr = INSIDE.wireD / 2;
  const pA = V(padsAt[0][0], dieTop + 0.01, 0);
  wires.add(tube([pA, V(pA.x, dieTop + 0.55, 0), V(-0.55, INSIDE.cupTop + 0.85, 0), V(postTop.x + 0.2, postTop.y + 0.35, 0), postTop.clone()], wr, 0xffcc55));
  // the ball at the die end (about 60 µm) and the flattened "stitch" at the post end
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 10), gold); ball.scale.y = 0.55; ball.position.copy(pA); wires.add(ball);
  if (D.pPad) {
    // sapphire chips: a second wire from the n-pad to the rim of the cup (the cathode)
    const pB = V(padsAt[1][0], dieTop + 0.01, 0);
    const rim = V(INSIDE.cupR1 + 0.07, INSIDE.cupTop + 0.005, 0);
    wires.add(tube([pB, V(pB.x, dieTop + 0.4, 0), V((pB.x + rim.x) / 2 + 0.1, INSIDE.cupTop + 0.5, 0), rim], wr, 0xffcc55));
    const b2 = ball.clone(); b2.position.copy(pB); wires.add(b2);
  }
  add(wires, { id: 'wire', info: 'pkgWire', extra: { dieKey }, name: D.pPad ? 'Two gold bond wires · 25 µm' : 'Gold bond wire · 25 µm', explode: V(0, 3.4, 0), labelAnchor: V(-0.55, INSIDE.cupTop + 0.85, 0) });

  // ================= White: phosphor blob filling the cup =================
  if (chip.key === 'white') {
    const pb = new THREE.Mesh(new THREE.SphereGeometry(INSIDE.cupR1 + 0.02, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xeab308, { transparent: true, opacity: 0.8, roughness: 0.9, emissive: 0xeab308, emissiveIntensity: 0, depthWrite: false }));
    pb.scale.y = 0.35; pb.position.y = INSIDE.cupTop - 0.15;
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(INSIDE.cupR1, INSIDE.cupR0, INSIDE.cupDepth, 40), pb.material); fill.position.y = CUP_B + INSIDE.cupDepth / 2;
    const ph = new THREE.Group(); ph.add(pb, fill);
    add(ph, { id: 'phosphor', info: 'pkgPhosphor', name: 'Phosphor (Ce:YAG in silicone)', explode: V(0, 4.6, 0) });
    ph.userData.shell = true;
  }

  // ================= Glow =================
  const lamp = new THREE.PointLight(chip.glow, 0, 30, 1.5); lamp.position.set(0, INSIDE.cupTop + 0.6, 0); group.add(lamp);
  function setLit() {
    const on = S.lit;
    dieMat.emissiveIntensity = on ? 2.4 : 0;
    lensMat.emissiveIntensity = on ? (clear ? 0.06 : 0.35) : 0;
    lamp.intensity = on ? 2.5 : 0;
    const ph = parts.find((p) => p.userData.part.id === 'phosphor');
    ph?.children.forEach((m) => { m.material.emissiveIntensity = on ? 0.6 : 0; });
  }
  setLit();

  // ================= Light rays (a slice through the axis) =================
  const rayG = new THREE.Group(); group.add(rayG);
  let rays = [];
  const rayCol = chip.key === 'white' ? 0xfff6d5 : chip.glow;
  function buildRays() {
    rayG.clear(); rays = [];
    if (!S.rays || !S.lit) return;
    let seed = 7; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const src = [];
    for (let a = -72; a <= 72; a += 9) src.push([V(0, dieTop, 0), a]);                    // from the top face
    for (const sx of [-1, 1]) for (const a of [62, 76, 90, 104]) src.push([V(sx * dw / 2, y0 + dieH * 0.6, 0), sx * a]); // from the sides
    const pos = [];
    for (const [p, a] of src) {
      const r = a * Math.PI / 180;
      const t = traceRay(p, V(Math.sin(r), Math.cos(r), 0), !clear, rand);
      rays.push(t);
      for (let i = 0; i < t.pts.length - 1; i++) pos.push(t.pts[i].x, t.pts[i].y, 0.002, t.pts[i + 1].x, t.pts[i + 1].y, 0.002);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rayG.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: rayCol, transparent: true, opacity: 0.55, depthWrite: false })));
    const dg = new THREE.SphereGeometry(0.06, 8, 6), dm = new THREE.MeshBasicMaterial({ color: rayCol });
    rays.forEach((r) => { r.dot = new THREE.Mesh(dg, dm); rayG.add(r.dot); });
  }
  buildRays();
  let ph = 0;
  const update = (dt, viewer) => {
    if (!rays.length) return false;
    ph = (ph + dt * 0.35) % 1;
    rays.forEach((r, i) => along(r.pts, (ph + i * 0.137) % 1, r.dot.position));
    // the rays belong to the assembled LED: hide them when it is taken apart
    rayG.visible = viewer.explode < 0.05;
    viewer.invalidate();
    return true;
  };
  const exitStats = () => {
    const out = rays.filter((r) => r.out);
    const angs = out.map((r) => { const a = r.pts[r.pts.length - 2], b = r.pts[r.pts.length - 1]; return Math.abs(Math.atan2(b.x - a.x, b.y - a.y) * 180 / Math.PI); });
    return { n: rays.length, out: out.length, within20: angs.filter((a) => a <= 20).length };
  };

  // ================= The panel over the view =================
  let hudEl = null, ui = null;
  const crit = Math.asin(1 / INSIDE.epoxyN) * 180 / Math.PI;
  function renderHud() {
    if (!hudEl) return;
    const st = exitStats();
    hudEl.classList.toggle('compact', !!S.compact);
    const blue = chip.key === 'blue';
    hudEl.innerHTML = `
      <div class="bt"><button data-h="fold">${S.compact ? '▸' : '▾'} THE 5 MM LED · LIGHT</button><span>${chip.name}</span></div>
      <div class="brow"><i>Power</i><div class="seg mini"><button data-h="lit1" class="${S.lit ? 'on' : ''}">On (20 mA)</button><button data-h="lit0" class="${S.lit ? '' : 'on'}">Off</button></div></div>
      <div class="brow"><i>Rays</i><div class="seg mini"><button data-h="ray1" class="${S.rays ? 'on' : ''}">Show</button><button data-h="ray0" class="${S.rays ? '' : 'on'}">Hide</button></div></div>
      <div class="brow"><i>Lens</i><div class="seg mini"><button data-h="clear" class="${clear ? 'on' : ''}">Clear</button><button data-h="diff" class="${clear ? '' : 'on'}">Diffused</button></div></div>
      ${blue ? `<div class="brow"><i>Blue die</i><div class="seg mini"><button data-h="sap" class="${state.blueSub === 'sapphire' ? 'on' : ''}">Sapphire · 2 wires</button><button data-h="sic" class="${state.blueSub === 'sic' ? 'on' : ''}">SiC · 1 wire</button></div></div>` : ''}
      <table>
        <tr><td>Rays drawn (one slice)</td><td>${st.n}</td></tr>
        <tr><td>Leave the lens</td><td>${st.out}</td></tr>
        <tr><td>Leave within 20° of the axis</td><td>${st.within20}</td></tr>
        <tr><td>Critical angle, epoxy → air</td><td>${crit.toFixed(1)}°</td></tr>
        <tr><td>Datasheet viewing angle (2θ½)</td><td>${chip.angle}°</td></tr>
      </table>
      <div class="verdict">${S.rays && S.lit ? (clear
        ? 'Clear lens: rays from the die are bent towards the axis where they cross the dome, and the cup\'s mirror sends sideways light upwards. Most of the light leaves in a narrow cone: a bright spot straight ahead, dim from the side.'
        : 'Diffused lens: tiny particles in the epoxy scatter each ray in a new direction (drawn here, Illustrative, as a random turn at the surface). The beam spreads into a wide, even glow, so the LED looks equally lit from any angle.')
        : 'Switch the power on and show the rays to follow the light out of the die.'} Rays are drawn in one flat slice through the axis; the real light leaves in all directions around it.</div>`;
    hudEl.querySelectorAll('[data-h]').forEach((el) => {
      el.onclick = () => {
        const h = el.dataset.h;
        if (h === 'fold') { S.compact = !S.compact; renderHud(); return; }
        if (h === 'lit1' || h === 'lit0') { S.lit = h === 'lit1'; setLit(); buildRays(); }
        if (h === 'ray1' || h === 'ray0') { S.rays = h === 'ray1'; buildRays(); }
        if (h === 'clear' || h === 'diff') { S.lens = h === 'clear' ? 'clear' : 'diff'; ui.reload(); return; }
        if (h === 'sap' || h === 'sic') { state.blueSub = h === 'sap' ? 'sapphire' : 'sic'; ui.reload(); return; }
        renderHud(); ui.invalidate();
      };
    });
  }
  const init = (u) => { ui = u; hudEl = u.hud.show(); renderHud(); };
  const stop = () => { ui?.hud.hide(); };

  return { key: 'package', group, parts, frameScale: 0.95, frameCenter: V(0, 4.2, 0), frameSize: 21, viewDir: V(0.55, 0.32, 1.0), initialExplode: 0, update, init, stop };
}
