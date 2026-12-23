// Shapes of one Dupont-style jumper wire, in millimetres, shared by the circuit and assembly levels.
// Dimensions: pitch and mating post Standard (2.54 mm, 0.635 mm square: Amphenol PV); housing length,
// pin length, insulation diameter Typical for the cheap pre-made jumpers (measured on common packs,
// to be checked against your own with a ruler).
import * as THREE from 'three';

export const J = {
  housing: { w: 2.5, l: 14.0 },      // Typical: 2.5 × 2.5 × 14 mm one-way housing
  pin: { s: 0.635, out: 6.0 },       // Standard post size; Typical length out of the housing
  ins: { d: 1.3 },                   // Typical PVC outside diameter for 26 AWG jumpers
};
export const COLORS = { red: 0xd0312d, black: 0x23252b, yellow: 0xe6b800, green: 0x1f9d55, blue: 0x2563eb, orange: 0xea7a1a, white: 0xe9e9e4, brown: 0x7a4a25 };

const mat = {
  nylon: () => new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.55 }),
  gold: () => new THREE.MeshStandardMaterial({ color: 0xe5c060, metalness: 1, roughness: 0.25 }),
  tin: () => new THREE.MeshStandardMaterial({ color: 0xc8cdd4, metalness: 1, roughness: 0.3 }),
  pvc: (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.42 }),
};
export { mat as JMAT };

// One end: the housing standing on the table axis -y (pin pointing down), top at y = 0 + housing length.
// Returns a group whose origin is the tip of the pin (male) or the mouth of the socket (female).
export function jumperEnd(kind, opts = {}) {
  const g = new THREE.Group();
  const H = J.housing;
  const pinOut = kind === 'm' ? J.pin.out : 0;
  const hous = new THREE.Mesh(new THREE.BoxGeometry(H.w, H.l, H.w), opts.housingMat || mat.nylon());
  hous.position.y = pinOut + H.l / 2; g.add(hous);
  g.userData.housing = hous;
  if (kind === 'm') {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(J.pin.s, pinOut + 1, J.pin.s), opts.pinMat || mat.gold());
    pin.position.y = (pinOut + 1) / 2 - 0.5; g.add(pin);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(J.pin.s * 0.72, 0.8, 4), pin.material);
    tip.rotation.set(Math.PI, Math.PI / 4, 0); tip.position.y = -0.85; g.add(tip);
    g.userData.pin = pin;
  } else {
    // the socket's mouth: a dark square hole in the housing's lower face
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 1.0), new THREE.MeshBasicMaterial({ color: 0x050505 }));
    mouth.position.y = -0.02; g.add(mouth);
  }
  g.userData.top = pinOut + H.l;      // where the insulation leaves the housing
  return g;
}

// A whole jumper between two points (where the pin tips or socket mouths sit), arching up between them.
export function jumperWire(a, b, color, ends = 'mm', opts = {}) {
  const g = new THREE.Group();
  const eA = jumperEnd(ends[0], opts), eB = jumperEnd(ends[1], opts);
  eA.position.copy(a); eB.position.copy(b);
  g.add(eA, eB);
  const tA = a.clone().add(new THREE.Vector3(0, eA.userData.top, 0));
  const tB = b.clone().add(new THREE.Vector3(0, eB.userData.top, 0));
  const lift = opts.lift ?? 22;
  const mid = tA.clone().lerp(tB, 0.5); mid.y = Math.max(tA.y, tB.y) + lift;
  const pts = [tA, tA.clone().add(new THREE.Vector3(0, lift * 0.45, 0)), mid, tB.clone().add(new THREE.Vector3(0, lift * 0.45, 0)), tB];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const ins = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, J.ins.d / 2, 12, false), mat.pvc(color));
  g.add(ins);
  g.userData = { curve, ins, ends: [eA, eB], length: curve.getLength() };
  return g;
}
