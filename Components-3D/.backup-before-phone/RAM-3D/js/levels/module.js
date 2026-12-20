// Level 0: the SO-DIMM module.
// World axes: x = along the contacts (69.6 mm), z = towards the contact edge (30 mm), y = up.
// The board is centred on the origin; its top surface is at y = +0.6.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MODULE, LAYERS } from '../data/ddr4.js';
import { makePart, MAT, boxWithFaces, ballPositions, instanced } from './common.js';
import { boardLayerTexture, chipMarkingTexture, rng } from '../util/textures.js';

const HW = MODULE.width / 2;   // 34.8
const HH = MODULE.height / 2;  // 15
const T = MODULE.thickness;    // 1.2
const LAYER_T = T / LAYERS.length;
const KEY_X = 3.5;             // key notch centre (approximate)

// Board outline in "shape" coordinates: sx = world x, sy = -world z.
function boardShape() {
  const s = new THREE.Shape();
  s.moveTo(-HW, -HH);
  s.lineTo(KEY_X - 0.55, -HH);
  s.lineTo(KEY_X - 0.55, -HH + 3.5);
  s.absarc(KEY_X, -HH + 3.5, 0.55, Math.PI, 0, true);
  s.lineTo(KEY_X + 0.55, -HH);
  s.lineTo(HW, -HH);
  s.lineTo(HW, -2);
  s.absarc(HW, -1, 1, -Math.PI / 2, Math.PI / 2, true); // latch notch
  s.lineTo(HW, HH);
  s.lineTo(-HW, HH);
  s.lineTo(-HW, 0);
  s.absarc(-HW, -1, 1, Math.PI / 2, -Math.PI / 2, true); // latch notch
  s.lineTo(-HW, -HH);
  return s;
}

function layerGeometry() {
  const g = new THREE.ExtrudeGeometry(boardShape(), { depth: LAYER_T, bevelEnabled: false, curveSegments: 10 });
  g.rotateX(-Math.PI / 2);          // shape plane -> horizontal, depth -> +y
  g.translate(0, -LAYER_T / 2, 0);  // centre the layer on its own origin
  return g;
}

// Positions of the contacts along x: 130 per side, 0.5 mm pitch, wider gap at the key.
function contactXs() {
  const xs = [];
  const extra = 1.0;
  const span = (MODULE.contactsPerSide - 1) * MODULE.pitch + extra;
  for (let i = 0; i < MODULE.contactsPerSide; i++) {
    xs.push(-span / 2 + i * MODULE.pitch + (i >= 72 ? extra : 0) + 0.5);
  }
  return xs;
}

// A simplified DRAM package for the module view (the full one is the next level).
function simplePackage(build, index) {
  const g = new THREE.Group();
  const side = MAT.mould();
  const top = MAT.textured(chipMarkingTexture(build, index), { roughness: 0.7 });
  const mould = boxWithFaces(build.pkg.x, 0.69, build.pkg.z, side, top);
  mould.position.y = 0.6 - 0.345;
  const sub = new THREE.Mesh(new THREE.BoxGeometry(build.pkg.x, 0.21, build.pkg.z), MAT.substrate());
  sub.position.y = -0.195;
  const pos = ballPositions(build).map(([x, z]) => [x, -0.443, z]);
  const balls = instanced(new THREE.SphereGeometry(0.225, 10, 8), MAT.solder(), pos, [1, 0.7, 1]);
  g.add(mould, sub, balls);
  return g;
}

export function buildModule(build) {
  const group = new THREE.Group();
  const parts = [];

  // Board coordinates used by the textures: bx = x + 34.8, by = z + 15.
  const chipBXs = [11.3, 24.3, 37.3, 50.3];
  const chipBY = 11.5;
  const chipX = (bx) => bx - HW;
  const chipZ = chipBY - HH;

  // Vias shared by all layers, so the holes line up through the stack.
  const r = rng(42);
  const vias = [];
  for (const bx of chipBXs) {
    for (let i = 0; i < 26; i++) vias.push([bx - 4.6 + r() * 9.2, chipBY + build.pkg.z / 2 + 0.6 + r() * 3.5]);
    for (let i = 0; i < 6; i++) vias.push([bx + (r() < 0.5 ? -4.3 : 4.3), chipBY - 5 + r() * 10]);
  }
  for (let i = 0; i < 20; i++) vias.push([4 + r() * 62, 1.0 + r() * 2.5]);

  // ----- The six board layers -----
  const geo = layerGeometry();
  const edgeMat = MAT.fr4Edge();
  LAYERS.forEach((L, i) => {
    let kind = L.kind;
    if (kind === 'outer') kind = i === 0 ? 'outerTop' : 'outerBottom';
    if (kind === 'signal') kind = i === 2 ? 'signalA' : 'signalB';
    const tex = boardLayerTexture(kind, build, chipBXs, chipBY, vias, KEY_X + HW);
    tex.repeat.set(1 / MODULE.width, 1 / MODULE.height);
    tex.offset.set(0.5, 0.5);
    const isCopper = kind === 'ground' || kind === 'power';
    const face = MAT.textured(tex, {
      metalness: isCopper ? 0.7 : 0.0,
      roughness: isCopper ? 0.35 : (kind.startsWith('outer') ? 0.42 : 0.6),
    });
    const mesh = new THREE.Mesh(geo, [face, edgeMat]);
    mesh.position.y = T / 2 - LAYER_T * (i + 0.5);
    group.add(mesh);
    parts.push(makePart(mesh, {
      id: L.id, info: 'layer', extra: L, name: L.title,
      explode: new THREE.Vector3(0, -3.6 * i, 0), label: true, labelMinExplode: 0.35,
    }));
  });

  // ----- Gold contacts, front (top) and back (bottom) -----
  const cg = new THREE.BoxGeometry(0.3, 0.03, 2.6);
  const gold = MAT.gold();
  const xs = contactXs();
  const topC = instanced(cg, gold, xs.map((x) => [x, 0, 0]));
  topC.position.set(0, T / 2 + 0.015, HH - 1.55);
  group.add(topC);
  parts.push(makePart(topC, { id: 'contactsTop', info: 'contacts', name: 'Gold contacts (front)', explode: new THREE.Vector3(0, 0, 0) }));
  const botC = instanced(cg, gold, xs.map((x) => [x, 0, 0]));
  botC.position.set(0, -T / 2 - 0.015, HH - 1.55);
  group.add(botC);
  parts.push(makePart(botC, { id: 'contactsBottom', info: 'contacts', name: 'Gold contacts (back)', explode: new THREE.Vector3(0, -3.6 * 5, 0), label: false }));

  // ----- DRAM chips -----
  for (let k = 0; k < build.chipsTop; k++) {
    const pkg = simplePackage(build, k);
    pkg.position.set(chipX(chipBXs[k]), T / 2 + 0.6, chipZ);
    group.add(pkg);
    parts.push(makePart(pkg, { id: `U${k + 1}`, info: 'chip', name: `DRAM chip U${k + 1}`, drill: 'package', explode: new THREE.Vector3(0, 7, 0) }));
  }
  for (let k = 0; k < build.chipsBottom; k++) {
    const pkg = simplePackage(build, k + 4);
    pkg.rotation.x = Math.PI; // upside down, on the underside
    pkg.position.set(chipX(chipBXs[k]), -T / 2 - 0.6, chipZ);
    group.add(pkg);
    parts.push(makePart(pkg, { id: `U${k + 5}`, info: 'chip', name: `DRAM chip U${k + 5}`, drill: 'package', explode: new THREE.Vector3(0, -3.6 * 5 - 7, 0) }));
  }

  // ----- Decoupling capacitors (0402: 1.0 × 0.5 × 0.5 mm) -----
  const body = new THREE.BoxGeometry(0.6, 0.5, 0.5);
  const endL = new THREE.BoxGeometry(0.2, 0.5, 0.5).translate(-0.4, 0, 0);
  const endR = new THREE.BoxGeometry(0.2, 0.5, 0.5).translate(0.4, 0, 0);
  const capGeo = mergeGeometries([body, mergeGeometries([endL, endR])], true);
  const capPos = [];
  for (const bx of chipBXs) {
    const x = chipX(bx);
    for (let i = 0; i < 4; i++) capPos.push([x - 3 + i * 2, 0, chipZ + build.pkg.z / 2 + 1.4]);
    capPos.push([x + 4.6, 0, chipZ - 3], [x + 4.6, 0, chipZ + 1]);
  }
  capPos.push([27.2 + 2, 0, 6], [-32.3, 0, -1]);
  const caps = instanced(capGeo, [MAT.capBody(), MAT.capEnd()], capPos);
  caps.position.y = T / 2 + 0.25;
  group.add(caps);
  parts.push(makePart(caps, { id: 'caps', info: 'caps', name: 'Decoupling capacitors', explode: new THREE.Vector3(0, 3.5, 0) }));

  // ----- SPD EEPROM -----
  const spd = boxWithFaces(2, 0.55, 3, MAT.mould(), MAT.mould());
  spd.position.set(27.2, T / 2 + 0.275, 6);
  group.add(spd);
  parts.push(makePart(spd, { id: 'spd', info: 'spd', name: 'SPD EEPROM', explode: new THREE.Vector3(0, 3.5, 0) }));

  // ----- Termination resistor networks at the end of the fly-by bus -----
  const termG = new THREE.Group();
  const rnMat = MAT.mould();
  for (let i = 0; i < 4; i++) {
    const rn = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.45, 2.0), rnMat);
    rn.position.set((i % 2) * 1.4 - 0.7, 0, Math.floor(i / 2) * 2.4 - 1.2);
    termG.add(rn);
  }
  termG.position.set(-31.6, T / 2 + 0.225, 4);
  group.add(termG);
  parts.push(makePart(termG, { id: 'term', info: 'term', name: 'Termination resistors', explode: new THREE.Vector3(0, 3.5, 0) }));

  return { key: 'module', group, parts, frameScale: 0.85 };
}
