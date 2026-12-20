// Level 1: one NAND flash package, opened up: substrate, staircase stack of dies,
// bond wires, mould compound, solder balls.
// Local axes: x along the 18 mm side, z along the 12 mm side, y up; y = 0 is the substrate's top.
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces, instanced } from './common.js';
import { PKGL } from '../data/ssd.js';
import { pkgSubTexture, dieFaceTexture, chipTop } from '../util/textures.js';

export function buildPackage(v, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const D = PKGL.die[v.key], n = v.diesPerPkg;
  const pitchY = PKGL.dieT + PKGL.daf;
  const span = D.x + (n - 1) * PKGL.step;
  const left0 = -span / 2 + 0.4;                       // left edge of the bottom die
  const fingerX = left0 - 0.55;                        // bond fingers on the substrate, just outside the stack
  const zs = Array.from({ length: PKGL.wiresPerDie }, (_, k) => -D.z / 2 + 0.6 + k * (D.z - 1.2) / (PKGL.wiresPerDie - 1));

  // ----- Substrate -----
  const sub = boxWithFaces(PKGL.x, PKGL.sub, PKGL.z, MAT.fr4Edge(), MAT.textured(pkgSubTexture(PKGL.x, PKGL.z, fingerX, PKGL.wiresPerDie), { roughness: 0.55 }), MAT.substrate());
  sub.position.y = -PKGL.sub / 2;
  add(sub, { id: 'pkgSub', info: 'pkgSub', name: 'Substrate', labelAnchor: new THREE.Vector3(PKGL.x / 2 - 1.5, 0, PKGL.z / 2) });

  // ----- The dies, each set back by one step: a staircase -----
  const face = dieFaceTexture(D.x, D.z, v.layers);
  const dieMats = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group();
    const daf = new THREE.Mesh(new THREE.BoxGeometry(D.x, PKGL.daf, D.z), new THREE.MeshStandardMaterial({ color: 0xc9b98a, roughness: 0.8 }));
    daf.position.y = PKGL.daf / 2;
    const top = MAT.textured(face, { roughness: 0.35, metalness: 0.2, emissive: 0x000000 });
    const d = boxWithFaces(D.x, PKGL.dieT, D.z, MAT.silicon(), top, MAT.silicon());
    d.position.y = PKGL.daf + PKGL.dieT / 2;
    g.add(daf, d);
    g.position.set(left0 + i * PKGL.step + D.x / 2, i * pitchY, 0);
    dieMats.push(top);
    add(g, { id: `die${i}`, info: 'die', extra: i, name: `Die ${i} (CE${i})`, drill: 'die', labelMinExplode: 0.25,
      labelAnchor: new THREE.Vector3(D.x / 2, pitchY, -D.z / 2), explode: new THREE.Vector3(0, 2.2 + i * 1.7, 0) });
  }

  // ----- Bond wires: from each die's exposed pad row down to the substrate's bond fingers -----
  const wireMat = new THREE.MeshStandardMaterial({ color: 0xffcc55, metalness: 1, roughness: 0.25, emissive: 0x000000 });
  const wires = new THREE.Group();
  const wireSets = [];
  for (let i = 0; i < n; i++) {
    const set = [];
    const xp = left0 + i * PKGL.step + 0.22, yp = i * pitchY + pitchY;
    for (const z of zs) {
      const a = new THREE.Vector3(xp, yp, z), b = new THREE.Vector3(fingerX, 0.005, z);
      const c = new THREE.Vector3((xp + fingerX) / 2 - 0.1, yp + 0.25 + i * 0.03, z);
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, c, b), 12, 0.018, 5), wireMat.clone());
      wires.add(m); set.push(m);
    }
    wireSets.push(set);
  }
  add(wires, { id: 'wires', info: 'wires', name: 'Bond wires', labelMinExplode: 2 });

  // ----- Mould compound (made see-through so the stack shows; X-ray hides it) -----
  const mouldH = PKGL.mould;
  const mt = MAT.textured(chipTop(PKGL.x, PKGL.z, ['NAND FLASH', v.key === 'p660' ? '4 x 1Tb QLC' : '4 x 512Gb TLC', `${v.layers}L 3D`, 'BGA-132 12x18'], '#1c1e24', 0.75), { roughness: 0.7, transparent: true, opacity: 0.4, depthWrite: false });
  const side = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.72, transparent: true, opacity: 0.35, depthWrite: false });
  const mould = boxWithFaces(PKGL.x, mouldH, PKGL.z, side, mt, side);
  mould.position.y = mouldH / 2;
  mould.userData.isShell = true; mould.renderOrder = 3;
  add(mould, { id: 'mould', info: 'mould', name: 'Mould compound', labelAnchor: new THREE.Vector3(-PKGL.x / 2 + 1, mouldH, PKGL.z / 2), explode: new THREE.Vector3(0, 11, 0) });

  // ----- Solder balls: 132 on a 1 mm grid (12 x 11, arrangement Illustrative) -----
  const bp = [];
  for (let i = 0; i < 12; i++) for (let j = 0; j < 11; j++) bp.push([(i - 5.5) * PKGL.ballPitch, 0, (j - 5) * PKGL.ballPitch]);
  const balls = instanced(new THREE.SphereGeometry(PKGL.ballR, 10, 8), MAT.solder(), bp, [1, 0.8, 1]);
  balls.position.y = -PKGL.sub - PKGL.ballR * 0.75;
  add(balls, { id: 'pkgBalls', info: 'pkgBalls', name: `Solder balls (${bp.length})`, labelMinExplode: 0.25, labelAnchor: new THREE.Vector3(5.5, 0, 5), explode: new THREE.Vector3(0, -3.5, 0) });

  // ----- Behaviour: wires hide once the stack is pulled apart; chip enable picks one die -----
  const S = state.pkg || (state.pkg = { ce: -1 });
  let wiresShown = true, glow = 0;
  const paint = () => {
    dieMats.forEach((m, i) => m.emissive.setHex(i === S.ce ? 0x1d4d6b : 0x000000));
    wireSets.forEach((set, i) => set.forEach((w) => w.material.emissive.setHex(i === S.ce ? 0x7a5a00 : 0x000000)));
  };
  paint();
  const update = (dt, viewer) => {
    const want = viewer.explode < 0.12;
    if (want !== wiresShown) { wiresShown = want; wires.visible = want; viewer.invalidate(); }
    if (S.ce >= 0) {
      glow += dt;
      const k = 0.5 + 0.5 * Math.sin(glow * 5);
      dieMats[S.ce].emissive.setRGB(0.05 + 0.12 * k, 0.2 + 0.2 * k, 0.3 + 0.25 * k);
      viewer.invalidate();
      return true;
    }
    return false;
  };
  const act = (id, ui) => {
    if (id !== 'ce') return;
    S.ce = S.ce + 1 >= n ? -1 : S.ce + 1;
    paint();
    if (S.ce < 0) { ui.caption(0); ui.toast('No chip enable raised: every die ignores the bus.'); return; }
    ui.caption(S.ce + 1, n, `Chip enable ${S.ce} is pulled low (active), so die ${S.ce} listens to the shared 8-bit bus and the other ${n - 1} ignore it. The controller sends it a command, then may raise the enable of another die while this one senses its page on its own. Press again for the next die.`, 'Standard');
  };
  const stop = () => {};

  return { key: 'package', group, parts, frameScale: 1.05, viewDir: new THREE.Vector3(-0.55, 0.62, 0.85), initialExplode: 0, update, act, stop };
}
