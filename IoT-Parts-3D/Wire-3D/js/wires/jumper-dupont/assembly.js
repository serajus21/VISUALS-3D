// Level 1 for the jumper: one wire taken apart. Units: millimetres. The wire lies along x; the left end
// points to -x, the right end to +x. The middle of the wire is cut out (a real jumper is 100–300 mm long).
// Variants (header): ends M–M / M–F / F–F; conductor stranded copper / solid copper / CCA / CCS.
// A solid-core jumper is a different object altogether (pre-formed, bare tinned ends, no housing), and
// is drawn as such.
// Dimensions: post 0.635 mm and pitch 2.54 mm Standard; the terminal's lengths and wing shapes Typical
// (common crimp terminals for 2.54 mm housings), drawn to the size you would measure with calipers.
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { J, JMAT, COLORS } from './geometry.js';
import { CONDUCTORS, awgD } from '../../shared/physics.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const brass = () => new THREE.MeshStandardMaterial({ color: 0xc9a35a, metalness: 1, roughness: 0.3 });
const CORE = { cu: null, cca: 0xd5dbe2, ccs: 0x6b7280 };

// A wing wrapped round a cylinder of radius r (a crimp barrel), as an open C seen end-on.
function barrel(r, len, mat, gap = 0.5) {
  const g = new THREE.CylinderGeometry(r + 0.08, r + 0.08, len, 24, 1, true, gap / 2 + Math.PI / 2, Math.PI * 2 - gap);
  g.rotateZ(Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.material.side = THREE.DoubleSide; return m;
}

// One crimp terminal, mating end towards -x, the rear of the insulation crimp at x = 0.
export function terminal(kind) {
  const g = new THREE.Group();
  const m = brass(), au = JMAT.gold();
  const ins = barrel(J.ins.d / 2, 1.6, m); ins.position.x = -0.8; g.add(ins);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.7), m); neck.position.set(-2.0, -0.55, 0); g.add(neck);
  const cond = barrel(0.36, 2.0, m); cond.position.x = -3.4; g.add(cond);
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.95, 0.95), m); body.position.x = -5.5; g.add(body);
  const lance = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.55), m); lance.position.set(-5.4, 0.62, 0); lance.rotation.z = -0.32; g.add(lance);
  if (kind === 'm') {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(12.6, J.pin.s, J.pin.s), au); pin.position.x = -6.6 - 6.3; g.add(pin);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(J.pin.s * 0.72, 0.8, 4), au); tip.rotation.set(0, 0, Math.PI / 2); tip.rotateY(Math.PI / 4); tip.position.x = -19.3; g.add(tip);
  } else {
    const box = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.95, 0.95), au); box.position.x = -6.6 - 3.3; g.add(box);
    const spring = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.07, 0.6), m); spring.position.set(-10, 0.2, 0); spring.rotation.z = 0.05; g.add(spring);
  }
  g.userData.parts = { ins, cond, body, lance };
  return g;
}

// Stranded conductor between x0 and x1 (x0 < x1): a straight core strand and six around it in a helix.
function strands(x0, x1, cond, pitch = 9) {
  const g = new THREE.Group();
  const d = awgD(cond.strandAwg), r = d / 2;
  const cu = cond.tinned ? JMAT.tin() : new THREE.MeshStandardMaterial({ color: 0xd9875a, metalness: 1, roughness: 0.3 });
  const capM = CORE[cond.mat] ? new THREE.MeshStandardMaterial({ color: CORE[cond.mat], metalness: 0.9, roughness: 0.35 }) : cu;
  const add = (curve) => {
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 60, r, 10, false), cu));
    // cut ends: show the core metal (silver aluminium, grey steel) inside its thin copper skin
    for (const t of [0, 1]) {
      const p = curve.getPoint(t), tg = curve.getTangent(t);
      const cap = new THREE.Mesh(new THREE.CircleGeometry(r * (CORE[cond.mat] ? 0.88 : 1), 14), capM);
      cap.position.copy(p); cap.lookAt(p.clone().addScaledVector(tg, t ? 1 : -1)); g.add(cap);
    }
  };
  if (cond.strands === 1) { add(new THREE.LineCurve3(V(x0, 0, 0), V(x1, 0, 0))); return g; }
  add(new THREE.LineCurve3(V(x0, 0, 0), V(x1, 0, 0)));
  for (let k = 0; k < 6; k++) {
    const pts = [];
    for (let i = 0; i <= 40; i++) { const x = x0 + (x1 - x0) * i / 40, a = k * Math.PI / 3 + 2 * Math.PI * x / pitch; pts.push(V(x, Math.cos(a) * d, Math.sin(a) * d)); }
    add(new THREE.CatmullRomCurve3(pts));
  }
  return g;
}

export function buildJumperAssembly(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const cond = CONDUCTORS[state.v.jumper.cond];
  const ends = state.v.jumper.ends;
  const colour = COLORS.red;
  const insM = JMAT.pvc(colour);

  if (cond.key === 'solid') {
    // ---------- a pre-formed solid-core jumper: no housing, no crimp ----------
    const d = awgD(22);
    const insG = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 30, 20), insM); insG.rotation.z = Math.PI / 2;
    add(insG, { id: 'ins', info: 'insSolid', name: 'PVC insulation (about 1.6 mm)', explode: V(0, 4, 0) });
    const tin = JMAT.tin();
    for (const s of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([V(s * 15, 0, 0), V(s * 17, 0, 0), V(s * 18.2, -1.2, 0), V(s * 18.5, -3, 0), V(s * 18.5, -8, 0)]);
      const bare = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, d / 2, 12, false), tin);
      add(bare, { id: s < 0 ? 'bareL' : 'bareR', info: 'bareSolid', name: s < 0 ? 'Bare tinned end (22 AWG, 0.64 mm)' : 'Bare end, bent 90° to fit the 2.54 mm grid', explode: V(s * 4, -2, 0) });
    }
    return { group, parts, frameCenter: V(0, -2, 0), frameSize: 50, viewDir: V(0.3, 0.5, 1), initialExplode: 0.6 };
  }

  // ---------- the wire's middle part, cut short ----------
  const insLen = 26;
  const ins = new THREE.Mesh(new THREE.CylinderGeometry(J.ins.d / 2, J.ins.d / 2, insLen, 24), insM); ins.rotation.z = Math.PI / 2;
  const insG = new THREE.Group(); insG.add(ins);
  // the cut in the middle: two dark rings to say "cut short"
  for (const x of [-1.2, 1.2]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(J.ins.d / 2 + 0.03, J.ins.d / 2 + 0.03, 0.25, 24), new THREE.MeshBasicMaterial({ color: 0x0b1220 })); r.rotation.z = Math.PI / 2; r.position.x = x; insG.add(r); }
  add(insG, { id: 'ins', info: 'ins', name: 'PVC insulation (middle cut out)', explode: V(0, 0, 0), labelAnchor: V(6, J.ins.d / 2, 0) });

  const X = insLen / 2; // where each end's insulation stops
  for (const [side, kind] of [[-1, ends[0]], [1, ends[1]]]) {
    const tag = side < 0 ? 'L' : 'R';
    const endName = kind === 'm' ? 'male' : 'female';
    // strands from inside the insulation to the conductor crimp
    const st = strands(-1.5, 4.3, cond);
    st.position.x = side < 0 ? -X + 1.5 : X - 1.5; st.scale.x = side < 0 ? -1 : 1;
    add(st, { id: `strands${tag}`, info: 'strands', name: cond.strands === 7 ? `7 strands, ${cond.short.toLowerCase()}` : 'conductor', explode: V(side * 3, 0, 0), drill: 'section', labelMinExplode: 0.25 });
    // terminal
    const t = terminal(kind); t.scale.x = -side;    // mating end points away from the wire
    t.position.x = side * (X - 1.0);
    add(t, { id: `term${tag}`, info: kind === 'm' ? 'termM' : 'termF', name: `Crimp terminal (${endName})`, explode: V(side * 9, 0, 0), drill: 'contact', labelAnchor: V(-5.5, 0.5, 0) });
    // housing (the black sleeve)
    const hous = new THREE.Mesh(new THREE.BoxGeometry(J.housing.l, J.housing.w, J.housing.w), JMAT.nylon());
    const hG = new THREE.Group(); hG.add(hous);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 1.2), new THREE.MeshBasicMaterial({ color: 0x050505 })); win.position.set(side * 0.3, J.housing.w / 2 + 0.01, 0); hG.add(win);
    hG.position.x = side * (X - 1.2 + J.housing.l / 2 - 0.2);
    hG.userData.shell = true;
    add(hG, { id: `hous${tag}`, info: 'housing', name: 'Housing (nylon, 2.54 mm)', explode: V(side * 9, 7, 0), labelAnchor: V(0, J.housing.w / 2, 0) });
  }
  return {
    group, parts,
    frameCenter: V(0, 2, 0), frameSize: 74, viewDir: V(0.12, 0.42, 1), frameScale: 0.8,
    initialExplode: 0.7,
  };
}
