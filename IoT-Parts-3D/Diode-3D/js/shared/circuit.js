// Level 0: the circuit on the breadboard, shared by every diode.
// Arduino Uno pin 13 -> jumper -> resistor -> LED -> jumper -> ground rail -> jumper -> Uno GND.
// The breadboard opens (X-ray, Explode) to show the metal clips that actually join the holes,
// and a live panel solves the circuit for the current from the LED's real I-V curve.
//
// Axes (millimetres): x along the breadboard (column 1 at the left), z across it (the Uno behind,
// at -z), y up; y = 0 is the top face of the breadboard.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makePart, MAT, boxWithFaces } from './common.js';
import { tube, along } from './kit.js';
import { mmTexture, chipTop } from '../util/textures.js';
import { PKG5 } from '../diodes/led/data.js';
import { solveLoop, diodeModel, colourCode, BAND, RESISTORS, fmtOhm, PIN, Q, driftSpeed } from './iv.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
const P = 2.54;

// ---------- The breadboard: 400 tie points (Typical: 83 x 55 x 10 mm, ABS body, 2.54 mm grid) ----------
// 30 columns x 10 rows (a-e, f-j) of terminal strips, plus four power rails of 25 holes.
export const BB = { w: 83, d: 55, h: 9.5, tape: 0.5, cols: 30 };
export const colX = (c) => (c - 15.5) * P;                       // column 1 .. 30
const ROWS = 'abcdefghij';
export const rowZ = (r) => { const i = ROWS.indexOf(r); return i < 5 ? 3.81 + (4 - i) * P : -(3.81 + (i - 5) * P); };
const RAIL_Z = { backMinus: -19.05, backPlus: -21.59, frontMinus: 19.05, frontPlus: 21.59 };
const railX = (p) => (p - 14) * P;                               // p = g*6 + k, groups of five with a gap
const railHoles = () => { const out = []; for (let g = 0; g < 5; g++) for (let k = 0; k < 5; k++) out.push(g * 6 + k); return out; };
const CLIP_Y = -3.2;                                              // where current runs along a clip (inside the body)

// ---------- Where everything sits ----------
const C = { wire13: 10, r1: 10, r2: 14, ledA: 14, ledK: 15, wireK: 15, railK: 13, railGnd: 10 };
// The Uno, turned so that its digital header faces the breadboard. Pin 13 of the header is at
// board coordinates (28.96, 50.8) and GND at (26.42, 50.8) (Standard: Uno R3 drawing).
const UNO = { w: 68.6, h: 53.4, t: 1.6, y: -7.4, rot: Math.PI };
const unoLocal = (bx, by) => V(bx - UNO.w / 2, 0, UNO.h / 2 - by);
// Rotating the Uno by half a turn maps its local (x, z) to (-x, -z), so a header socket lands at
// world (cx - x, cz - z). Choose the centre so that pin 13 sits right behind column 10 and the
// header row 11 mm behind the breadboard (z = -37.9).
UNO.cx = colX(C.wire13) + (28.96 - UNO.w / 2);
UNO.cz = -37.9 + (UNO.h / 2 - 50.8);
const pinWorld = (bx, by) => V(UNO.cx - (bx - UNO.w / 2), 0, UNO.cz - (UNO.h / 2 - by));
const HDR_TOP = UNO.y + UNO.t + 8.5;    // top of the female header (8.5 mm tall, Typical)

export function buildCircuit(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); const p = makePart(obj, opts); parts.push(p); return obj; };
  const S = state.circuit = { pin: 1, rIdx: 3, reversed: false, flow: 'conv', compact: matchMedia('(max-width: 760px)').matches, ...(state.circuit || {}) };
  const chip = state.chipData;
  const LIFT = 22;

  // ================= Breadboard =================
  const bbTop = mmTexture(BB.w, BB.d, 22, (ctx, W, H) => {
    const cz = (z) => H / 2 + z;   // canvas y for world z
    const cx = (x) => W / 2 + x;
    ctx.fillStyle = '#f1efe8'; ctx.fillRect(0, 0, W, H);
    // centre channel
    ctx.fillStyle = '#d9d6cc'; ctx.fillRect(2, cz(-1.3), W - 4, 2.6);
    // rail lines
    const line = (z, col) => { ctx.strokeStyle = col; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(cx(-37.5), cz(z)); ctx.lineTo(cx(37.5), cz(z)); ctx.stroke(); };
    line(-24.0, '#d33'); line(-16.7, '#26c'); line(16.7, '#26c'); line(24.0, '#d33');
    ctx.font = 'bold 2.2px DejaVu Sans, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const sx of [-39.3, 39.3]) {
      ctx.fillStyle = '#26c'; ctx.fillText('−', cx(sx), cz(RAIL_Z.backMinus)); ctx.fillText('−', cx(sx), cz(RAIL_Z.frontMinus));
      ctx.fillStyle = '#d33'; ctx.fillText('+', cx(sx), cz(RAIL_Z.backPlus)); ctx.fillText('+', cx(sx), cz(RAIL_Z.frontPlus));
    }
    // holes
    const hole = (x, z) => { ctx.fillStyle = '#3a3a3a'; ctx.fillRect(cx(x) - 0.55, cz(z) - 0.55, 1.1, 1.1); ctx.fillStyle = '#151515'; ctx.fillRect(cx(x) - 0.35, cz(z) - 0.35, 0.7, 0.7); };
    for (let c = 1; c <= 30; c++) for (const r of ROWS) hole(colX(c), rowZ(r));
    for (const z of Object.values(RAIL_Z)) for (const p of railHoles()) hole(railX(p), z);
    // row letters and column numbers
    ctx.fillStyle = '#555'; ctx.font = '1.5px DejaVu Sans, sans-serif';
    for (const r of ROWS) { ctx.fillText(r, cx(colX(1) - 2.6), cz(rowZ(r))); ctx.fillText(r, cx(colX(30) + 2.6), cz(rowZ(r))); }
    for (let c = 1; c <= 30; c++) if (c === 1 || c % 5 === 0) { ctx.fillText(String(c), cx(colX(c)), cz(rowZ('a') + 2.3)); ctx.fillText(String(c), cx(colX(c)), cz(rowZ('j') - 2.3)); }
  });
  const ivory = mat(0xe8e5dc, { roughness: 0.75 });
  const body = boxWithFaces(BB.w, BB.h - BB.tape, BB.d, ivory, new THREE.MeshStandardMaterial({ map: bbTop, roughness: 0.7 }), ivory);
  body.position.y = -(BB.h - BB.tape) / 2;
  add(body, { id: 'bb', info: 'breadboard', name: 'Breadboard (400 tie points)', explode: V(0, LIFT * 0.5, 0), labelAnchor: V(BB.w / 2 - 6, (BB.h - BB.tape) / 2, BB.d / 2 - 2) });
  body.userData.shell = true;

  // The clips: each is a nickel-plated spring-metal channel under five holes (Typical).
  // Modelled as a U-shaped channel with five pairs of fingers; drawn as one instanced mesh.
  const clipGeo = (len, along) => {
    const g = [];
    const wall = (dx) => { const b = new THREE.BoxGeometry(along === 'z' ? 0.18 : len, 5.0, along === 'z' ? len : 0.18); b.translate(along === 'z' ? dx : 0, -0.6, along === 'z' ? 0 : dx); g.push(b); };
    wall(-0.65); wall(0.65);
    const base = new THREE.BoxGeometry(along === 'z' ? 1.48 : len, 0.18, along === 'z' ? len : 1.48); base.translate(0, -3.1, 0); g.push(base);
    return mergeGeometries(g);
  };
  const nickel = mat(0xc8ccd2, { metalness: 0.85, roughness: 0.35 });
  const termGeo = clipGeo(4 * P + 1.6, 'z');
  const clips = new THREE.InstancedMesh(termGeo, nickel.clone(), 60);
  const o = new THREE.Object3D();
  const clipIndex = (col, back) => (col - 1) * 2 + (back ? 1 : 0);
  for (let c = 1; c <= 30; c++) for (const back of [false, true]) {
    o.position.set(colX(c), -2.4, back ? -(3.81 + 2 * P) : (3.81 + 2 * P)); o.updateMatrix();
    clips.setMatrixAt(clipIndex(c, back), o.matrix);
    clips.setColorAt(clipIndex(c, back), new THREE.Color(0xffffff));
  }
  clips.computeBoundingSphere(); clips.computeBoundingBox();
  const clipsG = new THREE.Group(); clipsG.add(clips);
  add(clipsG, { id: 'clips', info: 'clip', name: 'Spring clips (one per five holes)', labelMinExplode: 0.15, labelAnchor: V(colX(22), -2.4, -(3.81 + 2 * P)) });

  const railGeo = clipGeo(28 * P + 1.6, 'x');
  const railsG = new THREE.Group();
  const railMeshes = {};
  for (const [k, z] of Object.entries(RAIL_Z)) {
    const m = new THREE.Mesh(railGeo, nickel.clone()); m.position.set(0, -2.4, z); railsG.add(m); railMeshes[k] = m;
  }
  add(railsG, { id: 'rails', info: 'rail', name: 'Power rails (four long strips)', labelMinExplode: 0.15, labelAnchor: V(colX(25), -2.4, RAIL_Z.backMinus) });

  const tape = new THREE.Mesh(new THREE.BoxGeometry(BB.w - 0.4, BB.tape, BB.d - 0.4), mat(0xd8d0b8, { roughness: 0.9 }));
  tape.position.y = -BB.h + BB.tape / 2;
  add(tape, { id: 'tape', info: 'tape', name: 'Adhesive backing', explode: V(0, -8, 0), labelMinExplode: 0.4 });

  // ================= Arduino Uno (simplified: the full board is in ArduinoUno-3D) =================
  const uno = new THREE.Group();
  const maskTex = mmTexture(UNO.w, UNO.h, 12, (ctx, W, H) => {
    ctx.fillStyle = '#145c9e'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f1f5fb'; ctx.font = 'bold italic 7px DejaVu Sans, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('UNO', 47, 33);
    ctx.font = '2.2px DejaVu Sans, sans-serif'; ctx.fillText('ARDUINO', 47, 38);
    ctx.font = 'bold 1.6px DejaVu Sans, sans-serif';
    ctx.textAlign = 'center';
    const lab = [['SCL', 18.8], ['SDA', 21.34], ['AREF', 23.88], ['GND', 26.42], ['13', 28.96], ['12', 31.5], ['~11', 34.04], ['~10', 36.58], ['~9', 39.12], ['8', 41.66]];
    for (const [t, x] of lab) { ctx.save(); ctx.translate(x, H - 47.8); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'right'; ctx.fillStyle = t === '13' || t === 'GND' ? '#fde68a' : '#f1f5fb'; ctx.fillText(t, 0, 0.55); ctx.restore(); }
    ctx.fillText('DIGITAL (PWM~)', 46, 8.5);
  });
  const pcb = boxWithFaces(UNO.w, UNO.t, UNO.h, mat(0x145c9e), new THREE.MeshStandardMaterial({ map: maskTex, roughness: 0.45 }), mat(0x0f4f88));
  pcb.position.y = UNO.y + UNO.t / 2; uno.add(pcb);
  const black = mat(0x1d1e22, { roughness: 0.7 });
  const header = (bx0, by, n) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(n * P, 8.5, P), black);
    m.position.copy(unoLocal(bx0 + (n - 1) * P / 2, by)); m.position.y = UNO.y + UNO.t + 4.25; uno.add(m);
  };
  header(18.8, 50.8, 10); header(45.72, 50.8, 8); header(27.94, 2.54, 8); header(50.8, 2.54, 6);
  const dip = new THREE.Mesh(new THREE.BoxGeometry(35, 3.3, 7.3), [black, black, new THREE.MeshStandardMaterial({ map: chipTop(35, 7.3, ['ATMEGA328P-PU'], { fs: 1.6, notch: 'right' }) }), black, black, black]);
  dip.position.copy(unoLocal(46.5, 14)); dip.position.y = UNO.y + UNO.t + 3.4 + 1.65; uno.add(dip);
  const usb = new THREE.Mesh(new THREE.BoxGeometry(16, 10.9, 12), mat(0xc9ccd2, { metalness: 0.85, roughness: 0.3 }));
  usb.position.copy(unoLocal(1.8, 38.1)); usb.position.y = UNO.y + UNO.t + 5.45; uno.add(usb);
  const jack = new THREE.Mesh(new THREE.BoxGeometry(14.4, 11, 9), black);
  jack.position.copy(unoLocal(5.4, 7.8)); jack.position.y = UNO.y + UNO.t + 5.5; uno.add(jack);
  uno.rotation.y = UNO.rot; uno.position.set(UNO.cx, 0, UNO.cz);
  add(uno, { id: 'uno', info: 'uno', name: 'Arduino Uno R3', explode: V(0, LIFT, 0), labelAnchor: V(-8, UNO.y + UNO.t, 6) });
  // pin 13 and GND sockets, as parts of their own (children of the Uno)
  const sock = (bx, id, info, name, col) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.3, 2.3), mat(col, { emissive: col, emissiveIntensity: 0.35 }));
    m.position.copy(unoLocal(bx, 50.8)); m.position.y = HDR_TOP + 0.16;
    return add(m, { id, info, name }, uno);
  };
  sock(28.96, 'pin13', 'pin13', 'Pin 13 (PB5)', 0xf59e0b);
  sock(26.42, 'gndPin', 'gndPin', 'GND', 0x94a3b8);
  parts.find((p) => p.userData.part.id === 'gndPin').userData.part.labelMinExplode = 0.3;

  // world positions of the two header sockets (top of the header, at rest)
  const p13 = pinWorld(28.96, 50.8); p13.y = HDR_TOP;
  const pG = pinWorld(26.42, 50.8); pG.y = HDR_TOP;

  // ================= Jumper wires =================
  const wireGroup = (id, info, name, pts, color) => {
    const g = new THREE.Group();
    g.add(tube(pts, 0.55, color));
    const pinMat = mat(0xd4d4d8, { metalness: 0.9, roughness: 0.3 });
    for (const [a, b] of [[pts[0], pts[1]], [pts[pts.length - 1], pts[pts.length - 2]]]) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.64, 6, 0.64), pinMat);
      pin.position.copy(a).add(V(0, -3 + 0.0, 0)); g.add(pin);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(2.4, 5, 2.4), mat(0x111111, { roughness: 0.5 }));
      sleeve.position.copy(a).add(V(0, 2.5, 0)); g.add(sleeve);
    }
    add(g, { id, info, name, explode: V(0, LIFT, 0), labelAnchor: pts[Math.floor(pts.length / 2)].clone() });
    return { g, pts };
  };
  const hole = (col, row) => V(colX(col), 0, rowZ(row));
  const h13 = hole(C.wire13, 'j');
  const W13 = [p13.clone(), p13.clone().add(V(0, 6, 0)), V(h13.x, 13, (p13.z + h13.z) / 2), h13.clone().add(V(0, 6, 0)), h13.clone()];
  const w13 = wireGroup('wire13', 'wire13', 'Jumper from pin 13', W13, 0xf59e0b);
  const hK = hole(C.wireK, 'j'), rK = V(railX(C.railK), 0, RAIL_Z.backMinus);
  const WK = [hK.clone(), hK.clone().add(V(0, 5.5, 0)), V((hK.x + rK.x) / 2, 7.5, (hK.z + rK.z) / 2), rK.clone().add(V(0, 5.5, 0)), rK.clone()];
  const wK = wireGroup('wireK', 'wireK', 'Jumper to the ground rail', WK, 0x1f2937);
  const rG = V(railX(C.railGnd), 0, RAIL_Z.backMinus);
  const WG = [pG.clone(), pG.clone().add(V(0, 9, 0)), V((pG.x + rG.x) / 2, 16, (pG.z + rG.z) / 2), rG.clone().add(V(0, 7, 0)), rG.clone()];
  const wG = wireGroup('wireGnd', 'wireGnd', 'Jumper from GND', WG, 0x1f2937);

  // ================= Resistor (carbon film, 1/4 W: body about 6.2 x 2.3 mm, Typical) =================
  const rOhm = RESISTORS[S.rIdx];
  const res = new THREE.Group();
  const ra = hole(C.r1, 'h'), rb = hole(C.r2, 'h');
  const RY = 3.2, RL = 6.2, RD = 2.3;
  const legMat = mat(0xd4d4d8, { metalness: 0.9, roughness: 0.3 });
  const legPts = [V(ra.x, -4.5, ra.z), V(ra.x, RY - 0.8, ra.z), V(ra.x + 0.8, RY, ra.z), V(rb.x - 0.8, RY, rb.z), V(rb.x, RY - 0.8, rb.z), V(rb.x, -4.5, rb.z)];
  if (rOhm > 0) {
    res.add(tube(legPts, 0.3, 0xd4d4d8));
    const cc = colourCode(rOhm);
    const bandTex = mmTexture(RL, Math.PI * RD, 40, (ctx, W, H) => {
      ctx.fillStyle = '#d9c4a0'; ctx.fillRect(0, 0, W, H);
      const band = (x, w, c) => { ctx.fillStyle = c; ctx.fillRect(x, 0, w, H); };
      band(1.0, 0.55, BAND[cc.d1]); band(1.9, 0.55, BAND[cc.d2]); band(2.8, 0.55, BAND[cc.mult]); band(4.7, 0.55, '#c9a227');
    });
    bandTex.wrapS = THREE.RepeatWrapping;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(RD / 2, RD / 2, RL, 28, 1), [new THREE.MeshStandardMaterial({ map: bandTex, roughness: 0.55 }), mat(0xd9c4a0), mat(0xd9c4a0)]);
    // CylinderGeometry's u runs round the circumference: rotate the texture so the bands go round it
    bandTex.center.set(0.5, 0.5); bandTex.rotation = Math.PI / 2;
    cyl.rotation.z = Math.PI / 2; cyl.position.set((ra.x + rb.x) / 2, RY, ra.z);
    const caps = [-1, 1].map((sg) => { const s = new THREE.Mesh(new THREE.SphereGeometry(RD / 2 * 1.08, 20, 12), mat(0xd9c4a0)); s.scale.set(0.55, 1, 1); s.position.set((ra.x + rb.x) / 2 + sg * (RL / 2), RY, ra.z); return s; });
    res.add(cyl, ...caps);
  } else {
    // no resistor: a bare wire link in its place (to show what happens without one)
    res.add(tube(legPts, 0.32, 0xd97706));
  }
  add(res, { id: 'resistor', info: 'resistor', name: rOhm ? `Resistor ${fmtOhm(rOhm)}` : 'No resistor (a bare wire)', explode: V(0, LIFT, 0), labelAnchor: V((ra.x + rb.x) / 2, RY + 1.2, ra.z) });

  // ================= The LED (5 mm) =================
  const led = new THREE.Group();
  const rev = S.reversed;
  const ax = colX(rev ? C.ledK : C.ledA), kx = colX(rev ? C.ledA : C.ledK); // anode and cathode leg positions
  const lz = rowZ('f');
  const FL = 5.5; // height of the flange's underside above the breadboard
  const lensMat = new THREE.MeshPhysicalMaterial({ color: chip.lens, roughness: chip.lensClear ? 0.08 : 0.45, transmission: 0, transparent: true, opacity: chip.lensClear ? 0.42 : 0.78, emissive: chip.glow, emissiveIntensity: 0, depthWrite: false });
  const g5 = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(PKG5.lensD / 2, PKG5.lensD / 2, PKG5.height - PKG5.flangeT - PKG5.lensD / 2, 40, 1, true), lensMat);
  cyl.position.y = PKG5.flangeT + (PKG5.height - PKG5.flangeT - PKG5.lensD / 2) / 2;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(PKG5.lensD / 2, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), lensMat);
  dome.position.y = PKG5.height - PKG5.lensD / 2;
  // flange: a disc with a flat on the cathode side (+x in the LED's own frame)
  const R = PKG5.flangeD / 2, fx = R - PKG5.flat, a0 = Math.acos(fx / R);
  const sh = new THREE.Shape(); sh.absarc(0, 0, R, a0, Math.PI * 2 - a0, false); sh.lineTo(fx, R * Math.sin(a0));
  const fg = new THREE.ExtrudeGeometry(sh, { depth: PKG5.flangeT, bevelEnabled: false, curveSegments: 40 }); fg.rotateX(-Math.PI / 2);
  const flange = new THREE.Mesh(fg, lensMat);
  g5.add(cyl, dome, flange);
  g5.userData.isShell = true; cyl.userData.isShell = true; dome.userData.isShell = true; flange.userData.isShell = true;
  // inside: anvil with cup (cathode), post (anode), die, bond wire (shapes Typical)
  const metal = mat(0xd9dde3, { metalness: 1, roughness: 0.25 });
  const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.5, 0.5), metal); anvil.position.set(P / 2 - 0.3, 1.6, 0);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.4, 0.5, 24, 1, true), mat(0xf1f5f9, { metalness: 1, roughness: 0.12, side: THREE.DoubleSide })); cup.position.set(P / 2 - 0.35, 2.6, 0);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.5), metal); post.position.set(-P / 2, 1.8, 0);
  const dieMat = mat(chip.glow, { emissive: chip.glow, emissiveIntensity: 0.0, roughness: 0.4 });
  const die = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.18, 0.25), dieMat); die.position.set(P / 2 - 0.35, 2.5, 0);
  const bw = tube([V(P / 2 - 0.35, 2.6, 0), V(P / 2 - 0.4, 3.6, 0), V(0, 3.9, 0), V(-P / 2, 2.35, 0)], 0.025, 0xffcc55); // real wire: 25 µm across, drawn twice as thick to be seen
  g5.add(anvil, cup, post, die, bw);
  g5.position.y = FL;
  if (rev) g5.rotation.y = Math.PI;      // turned round: the cathode now faces the resistor
  g5.position.x = (ax + kx) / 2; g5.position.z = lz;
  led.add(g5);
  // legs (anode longer; trimmed into the breadboard: shown from the flange down to the clip)
  // from inside the clip (y = -4.6) up into the epoxy, where they meet the post and the anvil (y = FL + 1.3)
  const legLen = FL + 1.3 + 4.6;
  const legA = new THREE.Mesh(new THREE.BoxGeometry(PKG5.lead, legLen, PKG5.lead), legMat); legA.position.set(ax, -4.6 + legLen / 2, lz);
  const legK = new THREE.Mesh(new THREE.BoxGeometry(PKG5.lead, legLen, PKG5.lead), legMat); legK.position.set(kx, -4.6 + legLen / 2, lz);
  led.add(legA, legK);
  // glow: a soft additive halo and a small light, both scaled by the current
  const haloTex = mmTexture(8, 8, 32, (ctx, W, H) => { const g = ctx.createRadialGradient(4, 4, 0, 4, 4, 4); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: chip.glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  halo.scale.set(14, 14, 1); halo.position.set((ax + kx) / 2, FL + 5.2, lz); led.add(halo);
  const lamp = new THREE.PointLight(chip.glow, 0, 60, 1.6); lamp.position.set((ax + kx) / 2, FL + 4, lz); led.add(lamp);
  add(led, { id: 'led', info: 'led', name: `LED · ${chip.short}`, drill: 'package', explode: V(0, LIFT, 0), labelAnchor: V((ax + kx) / 2, FL + PKG5.height + 0.5, lz) });
  // the two legs as parts of their own
  add(legA, { id: 'anode', info: 'anode', name: 'Anode (+), the longer leg', labelMinExplode: 0.3, labelAnchor: V(0, -1, 0) }, led);
  add(legK, { id: 'cathode', info: 'cathode', name: 'Cathode (−), the shorter leg', labelMinExplode: 0.3, labelAnchor: V(0, -1, 0) }, led);

  // ================= The current path (in each part's own coordinates, so it follows Explode) =================
  // Conventional current: pin 13 -> wire -> clip -> resistor -> clip -> LED -> clip -> wire -> rail -> wire -> GND.
  const segs = [];
  const seg = (obj, pts) => segs.push({ obj, pts });
  const toLocal = (obj, pts) => pts.map((p) => obj.worldToLocal(p.clone()));
  group.updateMatrixWorld(true);
  const lcl = (obj, pts) => { obj.updateMatrixWorld(true); return toLocal(obj, pts); };
  seg(w13.g, lcl(w13.g, [...W13.slice(0, -1), h13.clone(), V(h13.x, CLIP_Y, h13.z)]));
  seg(clipsG, lcl(clipsG, [V(colX(C.r1), CLIP_Y, rowZ('j')), V(colX(C.r1), CLIP_Y, rowZ('h'))]));
  seg(res, lcl(res, [V(ra.x, CLIP_Y, ra.z), ...legPts.slice(1, -1), V(rb.x, CLIP_Y, rb.z)]));
  seg(clipsG, lcl(clipsG, [V(colX(C.r2), CLIP_Y, rowZ('h')), V(colX(C.r2), CLIP_Y, rowZ('f'))]));
  const dieW = V((ax + kx) / 2 + (rev ? -1 : 1) * (P / 2 - 0.35), FL + 2.5, lz);
  seg(led, lcl(led, [V(colX(C.ledA), CLIP_Y, lz), V(colX(C.ledA), FL + 1.8, lz), V((ax + kx) / 2, FL + 3.9, lz), dieW, V(colX(C.ledK), FL + 1.4, lz), V(colX(C.ledK), CLIP_Y, lz)]));
  seg(clipsG, lcl(clipsG, [V(colX(C.ledK), CLIP_Y, rowZ('f')), V(colX(C.wireK), CLIP_Y, rowZ('j'))]));
  seg(wK.g, lcl(wK.g, [V(hK.x, CLIP_Y, hK.z), ...WK, V(rK.x, CLIP_Y, rK.z)]));
  seg(railsG, lcl(railsG, [V(rK.x, CLIP_Y, RAIL_Z.backMinus), V(rG.x, CLIP_Y, RAIL_Z.backMinus)]));
  seg(wG.g, lcl(wG.g, [V(rG.x, CLIP_Y, rG.z), ...WG.slice().reverse()]));
  // inside the Uno: from GND, through the chip, back out of pin 13 (drawn on the board's surface; Illustrative)
  const ul = (bx, by, y) => { const v = unoLocal(bx, by); v.y = y; return v; };
  segs.push({ obj: uno, pts: [ul(26.42, 50.8, HDR_TOP), ul(26.42, 50.8, UNO.y + UNO.t + 0.2), ul(45.7, 24, UNO.y + UNO.t + 0.2), ul(45.7, 17.8, UNO.y + UNO.t + 3.6), ul(40.6, 17.8, UNO.y + UNO.t + 3.6), ul(40.6, 24, UNO.y + UNO.t + 0.2), ul(28.96, 50.8, UNO.y + UNO.t + 0.2), ul(28.96, 50.8, HDR_TOP)] });

  // Moving dots along the loop
  const NDOT = 70;
  const dotGeo = new THREE.SphereGeometry(0.34, 10, 8);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xf87171 });
  const dots = new THREE.InstancedMesh(dotGeo, dotMat, NDOT); dots.frustumCulled = false; dots.count = 0;
  group.add(dots);
  let phase = 0;
  const worldLoop = () => {
    const out = [];
    for (const sg of segs) { sg.obj.updateMatrixWorld(true); for (const p of sg.pts) out.push(sg.obj.localToWorld(p.clone())); }
    return out;
  };

  // ================= Solving and showing the circuit =================
  let sol = null;
  const activeTint = new THREE.Color(0xfca5a5), plain = new THREE.Color(0xffffff);
  function solve() {
    const vsrc = S.pin ? PIN.vcc : 0;
    if (S.reversed) {
      // Reverse: the junction blocks. The datasheet allows at most 10 µA at 5 V reverse (Kingbright, Standard);
      // our pin gives about 5 V, so the current is a few microamperes at most: shown as zero.
      sol = { i: 0, vLed: -vsrc, vR: 0, vPin: vsrc, pLed: 0, pR: 0, reversed: true };
    } else sol = solveLoop(chip, rOhm, { vsrc });
    state.circuitSol = sol;
    const k = Math.min(2.2, sol.i / 0.020);
    const on = sol.i > 1e-5;
    lensMat.emissiveIntensity = on ? 0.12 + 0.55 * Math.min(1.4, k) : 0;
    dieMat.emissiveIntensity = on ? 1.5 + 2 * k : 0;
    halo.material.opacity = on ? Math.min(0.8, 0.15 + 0.35 * k) : 0;
    halo.scale.setScalar(on ? 5 + 4 * Math.min(1.5, k) : 1);
    lamp.intensity = on ? 30 * k : 0;
    // which clips carry the current
    for (let c = 1; c <= 30; c++) for (const back of [false, true]) clips.setColorAt(clipIndex(c, back), plain);
    if (on) for (const c of [C.r1, C.r2, C.ledK]) clips.setColorAt(clipIndex(c, true), activeTint);
    clips.instanceColor.needsUpdate = true;
    railMeshes.backMinus.material.color.copy(on ? activeTint : plain).multiplyScalar(on ? 1 : 0.85);
  }
  solve();

  const update = (dt, viewer) => {
    const flowing = sol.i > 1e-5 && S.flow !== 'off';
    if (!flowing) { if (dots.count) { dots.count = 0; viewer.invalidate(); } return false; }
    const pts = worldLoop();
    if (S.flow === 'elec') pts.reverse();
    let total = 0; for (let i = 0; i < pts.length - 1; i++) total += pts[i].distanceTo(pts[i + 1]);
    // dots move at a visible speed that grows with the current (the real drift is about a millionth of this)
    const speed = 14 * Math.min(2.5, Math.max(0.15, sol.i / 0.020)); // mm per second
    phase = (phase + dt * speed / total) % 1;
    const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4();
    dots.count = NDOT;
    for (let i = 0; i < NDOT; i++) { along(pts, (phase + i / NDOT) % 1, tmp); m4.makeTranslation(tmp.x, tmp.y, tmp.z); dots.setMatrixAt(i, m4); }
    dots.instanceMatrix.needsUpdate = true;
    dotMat.color.setHex(S.flow === 'elec' ? 0x60a5fa : 0xf87171);
    viewer.invalidate();
    return true;
  };

  // ================= The live panel over the view =================
  let hudEl = null;
  const fmtA = (a) => (a < 1e-6 ? '0' : a < 1e-3 ? `${(a * 1e6).toFixed(0)} µA` : `${(a * 1e3).toFixed(1)} mA`);
  const fmtW = (w) => (w < 1e-3 ? `${(w * 1e6).toFixed(0)} µW` : `${(w * 1e3).toFixed(1)} mW`);
  const sci = (x) => { if (x <= 0) return '0'; const e = Math.floor(Math.log10(x)); return `${(x / 10 ** e).toFixed(2)} × 10<sup>${e}</sup>`; };
  function ivSvg() {
    // I-V curve of the LED (0..4.2 V, 0..50 mA) with the load line of pin + resistor and the operating point
    const W = 300, H = 150, x0 = 34, y0 = 128, xw = 255, yh = 112, VMAX = 5.2, IMAX = 0.05;
    const gx = (v) => x0 + v / VMAX * xw, gy = (i) => y0 - Math.min(i, IMAX) / IMAX * yh;
    const m = diodeModel(chip);
    let d = '';
    for (let k = 0; k <= 80; k++) { const i = IMAX * k / 80; const v = m.v(i); if (v > VMAX) break; d += `${k ? 'L' : 'M'}${gx(v).toFixed(1)} ${gy(i).toFixed(1)}`; }
    let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
    s += `<line x1="${x0}" y1="${y0}" x2="${x0 + xw}" y2="${y0}" stroke="#475569"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y0 - yh}" stroke="#475569"/>`;
    for (let v = 0; v <= 5; v++) s += `<text x="${gx(v)}" y="${y0 + 12}" fill="#64748b" font-size="9.5" text-anchor="middle">${v} V</text>`;
    for (const i of [10, 20, 30, 40]) s += `<line x1="${x0}" x2="${x0 + xw}" y1="${gy(i / 1000)}" y2="${gy(i / 1000)}" stroke="#1e293b"/><text x="${x0 - 4}" y="${gy(i / 1000) + 3}" fill="#64748b" font-size="9.5" text-anchor="end">${i}</text>`;
    s += `<line x1="${x0}" x2="${x0 + xw}" y1="${gy(0.04)}" y2="${gy(0.04)}" stroke="#ef4444" stroke-dasharray="3 3" opacity=".6"/>`;
    s += `<path d="${d}" stroke="#${chip.glow.toString(16).padStart(6, '0')}" stroke-width="2.2" fill="none"/>`;
    if (!S.reversed && S.pin) {
      // load line: everything outside the LED, I = (5 - V) / (Rpin + R)
      const rt = PIN.rOn + rOhm; const i0 = Math.min(IMAX, PIN.vcc / rt); const vAt = PIN.vcc - i0 * rt;
      s += `<line x1="${gx(PIN.vcc)}" y1="${gy(0)}" x2="${gx(vAt)}" y2="${gy(i0)}" stroke="#cbd5e1" stroke-dasharray="5 4"/>`;
      s += `<circle cx="${gx(sol.vLed)}" cy="${gy(sol.i)}" r="4.5" fill="#fff"/>`;
    }
    s += `<text x="${x0 + 4}" y="${y0 - yh - 2}" fill="#94a3b8" font-size="10">mA</text><text x="${x0 + xw - 2}" y="${y0 - yh + 8}" fill="#94a3b8" font-size="9.5" text-anchor="end">dashed: load line (pin + resistor)</text>`;
    return s + '</svg>';
  }
  function verdict() {
    if (!S.pin) return 'Pin 13 is LOW (0 V): no voltage, no current, no light.';
    if (S.reversed) return 'Turned round, the LED blocks: its junction\'s barrier grows instead of shrinking. Only a leakage of microamperes flows (at most 10 µA at 5 V, says the datasheet), and there is no light. This is the "diode" in light-emitting diode: a one-way valve.';
    const mA = sol.i * 1000;
    if (mA > PIN.absMaxmA) return `${mA.toFixed(0)} mA: beyond the pin's absolute maximum of 40 mA and the LED's 30 mA. Nothing but the pin's own transistor and the LED's internal resistance limit it. In reality the pin would heat and could be damaged, and the LED would age quickly. This is why the resistor is not optional. (So far beyond the datasheet, the model\'s figure is only rough.)`;
    if (mA > chip.iMaxmA) return `${mA.toFixed(1)} mA: above the LED's 30 mA continuous rating, though under the pin's 40 mA absolute maximum. Use a larger resistor.`;
    if (mA > PIN.recmA) return `${mA.toFixed(1)} mA: within the LED's 30 mA, but above the 20 mA recommended for an ATmega328P pin. It works; a slightly larger resistor is kinder.`;
    if (mA < 0.5) return `${(mA * 1000).toFixed(0)} µA: the LED is barely awake. Notice that the LED's voltage hardly fell even though the current dropped a hundredfold: that is the exponential law at work.`;
    return `${mA.toFixed(1)} mA: comfortably within the pin's recommended 20 mA and the LED's 30 mA. Brightness is roughly proportional to current, so this LED shines at about ${Math.round(mA / 20 * 100)}% of its datasheet brightness.`;
  }
  function renderHud() {
    if (!hudEl) return;
    const i = sol.i, bar = Math.min(100, i / 0.05 * 100);
    hudEl.classList.toggle('compact', !!S.compact);
    const cc = rOhm ? colourCode(rOhm) : null;
    hudEl.innerHTML = `
      <div class="bt"><button data-h="fold" title="Fold or unfold this panel">${S.compact ? '▸' : '▾'} THE CIRCUIT · LIVE</button><span>${chip.name}</span></div>
      <div class="brow"><i>Pin 13</i><div class="seg mini"><button data-h="pin1" class="${S.pin ? 'on' : ''}">HIGH (5 V)</button><button data-h="pin0" class="${S.pin ? '' : 'on'}">LOW (0 V)</button></div></div>
      <div class="brow"><i>Resistor</i><input type="range" min="0" max="${RESISTORS.length - 1}" value="${S.rIdx}" data-h="r"><b>${fmtOhm(rOhm)}</b>${cc ? `<span class="bands">${[cc.d1, cc.d2, cc.mult].map((d) => `<em style="background:${BAND[d]}"></em>`).join('')}<em style="background:#c9a227"></em></span>` : ''}</div>
      <div class="brow"><i>LED</i><div class="seg mini"><button data-h="fwd" class="${S.reversed ? '' : 'on'}">Forward</button><button data-h="rev" class="${S.reversed ? 'on' : ''}">Turned round</button></div></div>
      <div class="brow"><i>Show</i><div class="seg mini"><button data-h="conv" class="${S.flow === 'conv' ? 'on' : ''}">Current</button><button data-h="elec" class="${S.flow === 'elec' ? 'on' : ''}">Electrons</button><button data-h="off" class="${S.flow === 'off' ? 'on' : ''}">Off</button></div></div>
      <div class="meter"><div style="width:${bar.toFixed(1)}%"></div><span style="left:40%"></span><span style="left:60%"></span><span class="red" style="left:80%"></span></div>
      <div class="mlab"><b>${fmtA(i)}</b><small>20 · 30 · <em>40 mA</em></small></div>
      <table>
        <tr><td>Pin 13 under load</td><td>${sol.vPin.toFixed(2)} V</td></tr>
        <tr><td>Across the resistor</td><td>${sol.vR.toFixed(2)} V</td></tr>
        <tr><td>Across the LED</td><td>${S.reversed ? `${(-sol.vPin).toFixed(2)} V (reverse)` : `${sol.vLed.toFixed(2)} V`}</td></tr>
        <tr><td>Power in the LED · resistor</td><td>${fmtW(sol.pLed)} · ${fmtW(sol.pR)}</td></tr>
        <tr><td>Electrons per second</td><td>${sci(i / Q)}</td></tr>
        <tr><td>Their drift speed in the wire</td><td>${i > 0 ? `${(driftSpeed(i) * 1e6).toFixed(1)} µm/s` : '0'}</td></tr>
      </table>
      ${ivSvg()}
      <div class="verdict">${verdict()}</div>`;
    hudEl.querySelectorAll('[data-h]').forEach((el) => {
      const h = el.dataset.h;
      const go = () => {
        if (h === 'pin1') S.pin = 1; else if (h === 'pin0') S.pin = 0;
        else if (h === 'fwd') S.reversed = false; else if (h === 'rev') S.reversed = true;
        else if (h === 'conv' || h === 'elec' || h === 'off') { S.flow = h; renderHud(); return; }
        else if (h === 'fold') { S.compact = !S.compact; renderHud(); return; }
        else if (h === 'r') { S.rIdx = +el.value; ui.reload(); return; }
        if (h === 'fwd' || h === 'rev') { ui.reload(); return; }
        solve(); renderHud(); ui.invalidate();
      };
      if (el.tagName === 'INPUT') el.addEventListener('change', go); else el.onclick = go;
    });
  }
  let ui = null;
  const init = (u) => { ui = u; hudEl = u.hud.show(); renderHud(); };
  const stop = () => { ui?.hud.hide(); };

  return { key: 'circuit', group, parts, frameScale: 0.85, frameCenter: V(-19, 2, -13), frameSize: 74, viewDir: V(0.55, 0.85, 1.0), initialExplode: 0, update, init, stop };
}
