// The LED die as a stack of layers, in micrometres (1 scene unit = 1 µm).
// Used by the die level (step 2) and the junction level (step 3).
//
// The thin layers are a problem for any honest drawing: a 250 µm substrate under a 0.084 µm
// active region is a ratio of 3000 to 1. With "stretch" on, every layer thinner than 20 µm is drawn
// at a thickness that grows with the logarithm of its true thickness, so the order of thicknesses
// is kept but every layer can be seen. Labels and the panel always give the true thickness.
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { DIES } from './data.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const fmtUm = (t) => (t >= 1 ? `${+t.toPrecision(3)} µm` : `${Math.round(t * 1000)} nm`);
// 0.01 µm -> 6, 20 µm -> 20 (drawing units), smoothly in between on a log scale
export const stretchT = (t) => (t >= 20 ? t : 6 + 14 * (Math.log10(Math.max(t, 0.01)) + 2) / (Math.log10(20) + 2));

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0, ...o });

// Build the stack into `group`. Returns geometry facts the levels need for their animations.
export function buildStack(dieKey, { group, parts, stretch = true, gap = 0.16, phosphor = false, wireUp = 260, glow = 0xff2a1a }) {
  const D = DIES[dieKey];
  const add = (obj, opts, parent = group) => { parent.add(obj); const p = makePart(obj, opts); parts.push(p); return obj; };
  const T = (t) => (stretch ? stretchT(t) : t);
  const w = D.w, d = D.d;
  const gapU = gap * Math.max(w, d);                     // explode spacing between layers
  const out = { D, layers: {}, w, d, top: 0, active: null, mats: {}, gapU };
  let y = 0, k = 0;

  // Back metal (the cathode contact under vertical chips): about 1 µm of metal (Typical), drawn 2 µm.
  if (D.backMetal) {
    const t = stretch ? 3 : 1;
    const bw = D.wBottom || w, bd = D.wBottom || d;
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, t, bd), mat(0xc9ccd2, { metalness: 0.9, roughness: 0.3 }));
    m.position.y = -t / 2;
    add(m, { id: 'back', info: 'dieBack', extra: { dieKey }, name: 'Back contact (cathode)', explode: V(0, -gapU, 0), labelMinExplode: 0.2 });
  }

  for (const L of D.layers) {
    const t = T(L.t);
    const mesa = L.mesa ? D.mesaCut : 0;
    const lw = w - mesa;
    let geo;
    if (L.id === 'sub' && D.wBottom) {
      // SiC chips are shaped like an upside-down pyramid with its tip cut off: wide on top, narrow below,
      // so that light reaching the slanted sides escapes (Cree UT190: 190 µm top, 150 µm bottom).
      geo = new THREE.CylinderGeometry(w / Math.SQRT2, D.wBottom / Math.SQRT2, t, 4, 1);
      geo.rotateY(Math.PI / 4);
    } else geo = new THREE.BoxGeometry(lw, t, d);
    const m = new THREE.Mesh(geo, mat(L.c, {
      transparent: !!L.clear, opacity: L.clear ? 0.55 : 1,
      emissive: L.active ? glow : 0x000000, emissiveIntensity: 0,
    }));
    m.position.set(mesa / 2, y + t / 2, 0);
    const name = `${L.name} · ${fmtUm(L.t)}`;
    add(m, { id: L.id, info: 'dieLayer', extra: { dieKey, layer: L.id }, name, explode: V(0, gapU * k, 0), labelMinExplode: L.t < 20 && !L.active ? 0.25 : 0 });
    out.layers[L.id] = { y0: y, y1: y + t, x0: -w / 2 + mesa, x1: w / 2, mesh: m, k, L };
    out.mats[L.id] = m.material;
    if (L.active) out.active = out.layers[L.id];
    y += t; k++;
  }
  out.top = y;
  out.kTop = k;

  // Contact pads and bond wires. The pad is a few µm of gold (Typical); drawn 3 µm thick.
  const gold = () => mat(0xffcc55, { metalness: 1, roughness: 0.25 });
  const padT = 3;
  const pad = (id, name, x, yBase, dia, kExp, info) => {
    const g = new THREE.Group();
    const p = new THREE.Mesh(new THREE.CylinderGeometry(dia / 2, dia / 2, padT, 40), gold());
    p.position.set(x, yBase + padT / 2, 0); g.add(p);
    // the ball bond: the end of a 25 µm wire, melted into a ball about 2.5 times its diameter (Typical)
    const ball = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 14), gold());
    ball.scale.set(1, 0.55, 1); ball.position.set(x, yBase + padT + 12, 0); g.add(ball);
    add(g, { id, info, extra: { dieKey }, name, explode: V(0, gapU * (kExp + 0.6), 0) });
    // the wire rising from the ball (25 µm across, Typical)
    const wg = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([V(x, yBase + padT + 18, 0), V(x, yBase + padT + wireUp * 0.6, 0), V(x + (x < 0 ? -1 : 1) * 40 - 20, yBase + padT + wireUp, 0)]);
    wg.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 12.5, 10), gold()));
    add(wg, { id: `${id}Wire`, info: 'bondWire', extra: { dieKey }, name: 'Gold bond wire · 25 µm', explode: V(0, gapU * (kExp + 1.4), 0), labelMinExplode: 0 });
    return { x, y: yBase + padT };
  };
  out.pads = [];
  if (D.topPad) out.pads.push(pad('pad', 'Top contact pad (anode, +)', 0, y, D.topPad.d, k, 'diePad'));
  if (D.pPad) {
    out.pads.push(pad('pPad', 'p-contact pad (anode, +)', w / 2 - D.pPad.d / 2 - 12, y, D.pPad.d, k, 'diePad'));
    const nTop = out.layers.n.y1;
    out.pads.push(pad('nPad', 'n-contact pad (cathode, −)', -w / 2 + D.mesaCut / 2, nTop, D.nPad.d, out.layers.n.k, 'dieNPad'));
  }

  // White: a layer of yellow phosphor over the blue die (Illustrative: in a 5 mm white LED the
  // phosphor is a blob of phosphor powder in silicone or epoxy filling the cup).
  if (phosphor) {
    const pt = 40;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * pt, y + pt, d + 2 * pt), mat(0xf5d90a, { transparent: true, opacity: 0.32, roughness: 0.9, depthWrite: false }));
    m.position.y = (y + pt) / 2;
    add(m, { id: 'phosphor', info: 'phosphor', name: 'Ce:YAG phosphor coat', explode: V(0, gapU * (k + 2.4), 0) });
    m.userData.shell = true;
  }
  return out;
}
