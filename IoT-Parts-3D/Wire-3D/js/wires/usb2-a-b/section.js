// Level 3 for the USB cable, the centrepiece: the cable cut open layer by layer.
// Units: millimetres, true size (zoom in). From outside in: PVC jacket, tinned-copper braid,
// aluminium-polyester foil, bare drain wire, the twisted data pair (D+ green, D− white, 28 AWG) and the
// power pair (VBUS red, GND black). Colours and gauges Standard (USB 2.0 §6); layer thicknesses, the
// 12 mm twist length and the stranding Typical of cable datasheets. The Explode slider slides the outer
// layers back like sleeves.
// Overlays: outside noise (magnetic field through the pair's loops), the shield stopping an electric
// field, and an impedance calculator (Z of two parallel wires: (120/√εr)·acosh(s/d), Standard, scaled to
// read 90 Ω at the drawn spacing; Illustrative because the shield and the jacket also change it).
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { WIRE_COL } from './geometry.js';
import { awgD, USB, C } from '../../shared/physics.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const R = { jacket: 2.1, jacketIn: 1.68, braid: 1.62, foil: 1.5, insData: 0.46, insPow: 0.43 };
export const TWIST = 12;   // mm per full twist (Typical)

function strandsAt(p, r) {
  const g = new THREE.Group(); g.position.copy(p);
  const cu = new THREE.MeshStandardMaterial({ color: 0xd2d6dc, metalness: 1, roughness: 0.3 });
  const sr = r / 3;
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(sr, sr, 2.4, 10).rotateZ(Math.PI / 2).translate(-1.2, 0, 0), cu));
  for (let k = 0; k < 6; k++) {
    const pts = []; for (let i = 0; i <= 20; i++) { const x = -2.4 * i / 20, a = k * Math.PI / 3 + x * 1.6, rr = 2 * sr + (i > 12 ? (i - 12) * 0.03 : 0); pts.push(V(x, Math.cos(a) * rr, Math.sin(a) * rr)); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, sr, 8), cu));
  }
  return g;
}

export function buildUsbSection(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.usec = { noise: false, shield: false, twists: 8.3, s: 0.92, ...(state.usec || {}) };
  const charge = state.v.usb.build === 'charge';
  const xJ = 6, xB = 3, xF = 0, xI = -12, x0 = 26;   // where each layer ends (the cable runs to +x)
  const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, ...o });

  // ---------- jacket ----------
  const jg = new THREE.Group();
  const jOut = new THREE.Mesh(new THREE.CylinderGeometry(charge ? 1.5 : R.jacket, charge ? 1.5 : R.jacket, x0 - xJ, 48, 1, true), mat(0x2b2d33, { side: THREE.DoubleSide }));
  jOut.rotation.z = Math.PI / 2; jOut.position.x = (x0 + xJ) / 2; jg.add(jOut);
  const jEnd = new THREE.Mesh(new THREE.RingGeometry(charge ? 1.1 : R.jacketIn, charge ? 1.5 : R.jacket, 48), mat(0x3a3d44, { side: THREE.DoubleSide })); jEnd.rotation.y = Math.PI / 2; jEnd.position.x = xJ; jg.add(jEnd);
  add(jg, { id: 'jacket', info: 'jacket', name: 'Jacket: PVC, about 4 mm across', explode: V(14, 0, 0), labelAnchor: V(xJ + 10, charge ? 1.5 : R.jacket, 0) });

  let cores = [];
  if (!charge) {
    // ---------- braid (canvas texture of woven strands) ----------
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const cx = cv.getContext('2d');
    cx.fillStyle = '#4a5058'; cx.fillRect(0, 0, 256, 256);
    for (let i = -256; i < 512; i += 16) for (const d of [1, -1]) { cx.strokeStyle = '#d7dbe0'; cx.lineWidth = 6; cx.beginPath(); cx.moveTo(i, 0); cx.lineTo(i + d * 256, 256); cx.stroke(); }
    const bt = new THREE.CanvasTexture(cv); bt.wrapS = bt.wrapT = THREE.RepeatWrapping; bt.repeat.set(3, 4); bt.colorSpace = THREE.SRGBColorSpace;
    const braid = new THREE.Mesh(new THREE.CylinderGeometry(R.braid, R.braid, xJ - xB + 2, 48, 1, true), new THREE.MeshStandardMaterial({ map: bt, metalness: 0.8, roughness: 0.4, side: THREE.DoubleSide }));
    braid.rotation.z = Math.PI / 2; braid.position.x = (xJ + xB) / 2 + 1;
    add(braid, { id: 'braid', info: 'braid', name: 'Braid: woven tinned copper', explode: V(9, 0, 0), labelAnchor: V(0, R.braid, 0) });
    // ---------- foil ----------
    const foil = new THREE.Mesh(new THREE.CylinderGeometry(R.foil, R.foil, xB - xF + 2, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0xe6ebf0, metalness: 1, roughness: 0.15, side: THREE.DoubleSide }));
    foil.rotation.z = Math.PI / 2; foil.position.x = (xB + xF) / 2 + 1;
    add(foil, { id: 'foil', info: 'foil', name: 'Foil: aluminium on polyester', explode: V(5, 0, 0), labelAnchor: V(0, R.foil, 0) });
    // ---------- drain wire ----------
    const dr = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(xJ, -1.3, 0.2), V(xF, -1.3, 0.2), V(xI + 4, -1.8, 0.6), V(xI - 2, -2.6, 1.2)]), 40, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0xd2d6dc, metalness: 1, roughness: 0.3 }));
    add(dr, { id: 'drain', info: 'drain', name: 'Drain wire (bare, touches the foil)', labelAnchor: V(xI + 3, -1.9, 0.6) });
    // ---------- the twisted pair ----------
    const pitch = S.twists > 0.2 ? 100 / S.twists : 1e9;     // mm per full twist
    const pc = V(0, 0.55, 0), tr = 0.46;
    const pairG = new THREE.Group();
    const helix = (ph, color) => {
      const pts = []; for (let i = 0; i <= 160; i++) { const x = xI + (xJ - xI) * i / 160, a = ph + 2 * Math.PI * (x - xI) / pitch; pts.push(V(x, pc.y + Math.cos(a) * tr, pc.z + Math.sin(a) * tr)); }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, R.insData, 16), mat(color));
      pairG.add(m);
      const end = pts[0]; cores.push(strandsAt(end, awgD(28) / 2));
      return m;
    };
    helix(0, WIRE_COL.dp); helix(Math.PI, WIRE_COL.dm);
    add(pairG, { id: 'pair', info: 'pair', name: 'Data pair: D+ green, D− white, twisted', drill: 'conductor', labelAnchor: V(xI + 6, pc.y + tr + R.insData, 0) });
  }
  // ---------- the power pair ----------
  const pw = new THREE.Group();
  const powY = charge ? 0 : -0.62, pz = charge ? 0.5 : 0.62;
  for (const [z, c, n] of [[pz, WIRE_COL.vbus, 'VBUS'], [-pz, WIRE_COL.gnd, 'GND']]) {
    const pts = [V(xJ, powY, z), V(xI + 2, powY, z), V(xI - 2, powY - 0.6, z * 1.8)];
    pw.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, R.insPow, 16), mat(c)));
    cores.push(strandsAt(pts[2], awgD(28) / 2));
  }
  add(pw, { id: 'power', info: 'powerPair', name: 'Power pair: VBUS red, GND black', labelAnchor: V(xI - 1, powY - 0.6, pz * 1.8 + 0.4) });
  const cg = new THREE.Group(); cores.forEach((c) => cg.add(c));
  add(cg, { id: 'strands', info: 'usbStrands', name: 'Stranded tinned copper, 7 × 36 AWG', labelMinExplode: 0, labelAnchor: cores[cores.length - 1].position.clone().add(V(-2.4, 0, 0)) });

  // ---------- overlays ----------
  const over = new THREE.Group(); group.add(over);
  function drawOverlays() {
    over.children.forEach((c) => { c.geometry?.dispose(); }); over.clear();
    if (S.noise && !charge) {
      // a uniform magnetic field crossing the pair (magenta arrows, along z)
      const am = new THREE.MeshBasicMaterial({ color: 0xe879f9 });
      for (let x = xI; x <= xJ; x += 3) for (const y of [0.2, 0.9]) {
        const a = new THREE.ArrowHelper(V(0, 0, -1), V(x, y, 3.2), 6.4, 0xe879f9, 0.5, 0.3); over.add(a);
      }
      // the sign of the voltage each half-twist picks up (+ red, − blue)
      const pitch = S.twists > 0.2 ? 100 / S.twists : 1e9;
      const half = pitch / 2;
      for (let x = xI + half / 2, k = 0; x < xJ && k < 60; x += half, k++) {
        const plus = S.twists > 0.2 ? k % 2 === 0 : true;
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshBasicMaterial({ color: plus ? 0xef4444 : 0x3b82f6 })); s.position.set(x, 1.9, 0); over.add(s);
      }
      if (S.twists <= 0.2) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), am); s.position.set(xI, 1.9, 0); over.add(s); }
    }
    if (S.shield && !charge) {
      // an electric field from a charged object above: lines end on the foil (shield on) or reach the pair
      const src = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfacc15 })); src.position.set(-4, 7, 0); over.add(src);
      for (let k = -3; k <= 3; k++) {
        const end = V(-4 + k * 1.1, R.foil * Math.cos(k * 0.25), R.foil * Math.sin(k * 0.25) * 0.3);
        const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(V(-4 + k * 0.3, 6.2, 0), end), 4, 0.05, 6), new THREE.MeshBasicMaterial({ color: 0xfde047 })); over.add(l);
      }
    }
  }
  drawOverlays();

  let hud = null, ui = null;
  function renderHud() {
    if (!hud) return;
    const d = awgD(28), s0 = 0.92;
    const z = USB.zDiff * Math.acosh(S.s / d) / Math.acosh(s0 / d);
    const v = USB.vf * C, L = z / v, Cc = 1 / (z * v);
    const halves = S.twists > 0.2 ? Math.round(S.twists * 10 * 2) : 0; // half-twists per metre
    const resid = halves ? 100 / halves : 100;
    hud.innerHTML = `
      <div class="bt"><span style="color:var(--accent)">THE CABLE, OPENED</span><span>${charge ? 'charge-only' : 'shielded data'}</span></div>
      ${charge ? `<div class="verdict"><b class="warn">Only two wires inside.</b> A charge-only cable has VBUS and GND and nothing else: no data pair, usually no foil or braid. It is thinner, cheaper, and useless for uploading. The model's other overlays need the data pair: switch the Build drop-down back to "Shielded data cable".</div>` : `
      <div class="brow"><i>Overlays</i><div class="seg mini"><button data-o="noise" class="${S.noise ? 'on' : ''}">↯ Outside noise</button><button data-o="shield" class="${S.shield ? 'on' : ''}">⛨ Shield at work</button></div></div>
      <div class="brow"><i>Twists</i><input type="range" min="0" max="15" step="0.1" value="${S.twists}" data-t><b>${S.twists < 0.2 ? 'none' : S.twists.toFixed(1)}</b></div>
      <div class="sub2">full twists per 10 cm (drawn: about 8)</div>
      <table><tr><td>Half-twists in 1 m</td><td>${halves || 'none'}</td></tr><tr><td>Noise left, vs. untwisted (uniform field, Illustrative)</td><td>≤ ${resid.toFixed(resid < 10 ? 1 : 0)} %</td></tr></table>
      <div class="brow"><i>Spacing</i><input type="range" min="0.45" max="2" step="0.01" value="${S.s}" data-s><b>${S.s.toFixed(2)} mm</b></div>
      <table><tr><td>Differential impedance Z</td><td>${z.toFixed(0)} Ω</td></tr><tr><td>Inductance per metre (Z / v)</td><td>${(L * 1e9).toFixed(0)} nH</td></tr><tr><td>Capacitance per metre (1 / Z v)</td><td>${(Cc * 1e12).toFixed(0)} pF</td></tr></table>
      <div class="verdict">${S.noise ? 'A magnetic field from outside (a motor, a charger, mains wiring) makes a voltage in any loop. Each half-twist turns the loop over, so its voltage has the opposite sign (red +, blue −) and neighbours cancel. Drag the twists to zero and every piece adds up the same way. What is left lands on both wires equally, and the receiver, which only looks at D+ minus D−, ignores it.' : S.shield ? 'An electric field from a charged object (yellow) ends on the foil, which is joined through the drain wire and the plug shells to ground. Inside, the data pair never feels it. The braid does the same for lower frequencies and gives the strength; the foil gives full coverage.' : 'Slide the outer layers back with the Explode slider. Turn on the overlays to see why the pair is twisted and why the cable is shielded. Move the spacing to see why the geometry is held so precisely: the wires\' spacing and insulation set the pair\'s impedance, which must be 90 Ω ± 15 % so fast edges travel without echoes.'}</div>`}`;
    hud.querySelectorAll('[data-o]').forEach((b) => { b.onclick = () => { S[b.dataset.o] = !S[b.dataset.o]; drawOverlays(); renderHud(); ui.invalidate(); }; });
    const t = hud.querySelector('[data-t]'); if (t) { t.oninput = () => { S.twists = +t.value; renderHud(); }; t.onchange = () => ui.reload(); }
    const sl = hud.querySelector('[data-s]'); if (sl) sl.oninput = () => { S.s = +sl.value; renderHud(); };
  }
  return {
    group, parts,
    frameCenter: V(-2, 0.5, 0), frameSize: 34, viewDir: V(-0.35, 0.45, 1), frameScale: 0.8, initialExplode: 0.25,
    init(u) { ui = u; hud = u.hud.show(); renderHud(); },
    stop() { hud = null; },
  };
}
