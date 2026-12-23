// Level 1: the 1.3-inch OLED module, every layer separable.
// Own coordinates (mm): the screen faces +z (towards you); the board's front face is z = +0.6.
// A passive-matrix OLED panel emits through its substrate ("bottom emission", Typical for PMOLED):
//   front (you) · substrate glass · ITO columns, organic layers, aluminium rows (on its BACK face)
//   · sealed gap with desiccant · glass cap · double-sided tape · board · parts on the back.
// Panel 34.5 x 23.0 x 1.4 mm and active area 29.42 x 14.7 mm (Standard, DM-OLED13-627 datasheet);
// the split of the 1.4 mm into substrate and cap, and the desiccant, are Typical.
import * as THREE from 'three';
import { makePart, boxWithFaces } from '../../shared/common.js';
import { mmTexture, chipTop } from '../../util/textures.js';
import { SH1106 } from './module.js';
import { OLED } from './data.js';
import { SH1106_OFFSET } from '../../shared/i2c.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
const P = 2.54;

export function buildOledExploded(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const { pcb, panel } = OLED;
  const F = pcb.t / 2;           // board front face
  const py = -1.6;               // panel centre height on the board

  // ---------- Board ----------
  const tex = mmTexture(pcb.w, pcb.h, 14, (ctx, W, H) => {
    ctx.fillStyle = '#17191d'; ctx.fillRect(0, 0, W, H);
    for (const [x, y] of [[pcb.holeInset, pcb.holeInset], [W - pcb.holeInset, pcb.holeInset], [pcb.holeInset, H - pcb.holeInset], [W - pcb.holeInset, H - pcb.holeInset]]) {
      ctx.fillStyle = '#c9ccd2'; ctx.beginPath(); ctx.arc(x, y, 2.3, 0, 7); ctx.fill(); ctx.fillStyle = '#0d1526'; ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#e5e7eb'; ctx.font = '1.3px DejaVu Sans, sans-serif'; ctx.textAlign = 'center';
    OLED.pins.names.forEach((n, i) => { const x = W / 2 + (i - 1.5) * P; ctx.fillText(n, x, H / 2 - OLED.pins.y + 2.6); ctx.fillStyle = '#c9ccd2'; ctx.beginPath(); ctx.arc(x, H / 2 - OLED.pins.y, 0.85, 0, 7); ctx.fill(); ctx.fillStyle = '#e5e7eb'; });
  });
  const blk = mat(0x17191d, { roughness: 0.9 });
  const board = boxWithFaces(pcb.w, pcb.t, pcb.h, blk, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), blk);
  board.rotation.x = Math.PI / 2;
  const boardG = new THREE.Group(); boardG.add(board);
  add(boardG, { id: 'pcb', info: 'o1pcb', name: 'Board 35.4 × 33.5 mm', labelAnchor: V(pcb.w / 2 - 3, -pcb.h / 2 + 2, F) });

  // ---------- Tape, cap, desiccant ----------
  const tape = new THREE.Mesh(new THREE.BoxGeometry(panel.w - 4, panel.h - 4, 0.15), mat(0xe5e1d0, { roughness: 0.9 }));
  tape.position.set(0, py, F + 0.08); add(tape, { id: 'tape', info: 'o1tape', name: 'Double-sided tape', explode: V(0, 0, 3), labelMinExplode: 0.3, labelAnchor: V(-panel.w / 2 + 3, -panel.h / 2 + 3, 0.1) });
  const glassM = (o = 0.28) => new THREE.MeshPhysicalMaterial({ color: 0xdfe8f0, roughness: 0.05, transparent: true, opacity: o, depthWrite: false });
  const capT = 0.6, subT = 0.7;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(panel.w - 1.2, panel.h - 3.2, capT), glassM(0.32));
  const z0 = F + 0.25;
  cap.position.set(0, py + 1.0, z0 + capT / 2); add(cap, { id: 'cap', info: 'o1cap', name: 'Glass cap (sealing lid)', explode: V(0, 0, 6), labelAnchor: V(panel.w / 2 - 1, panel.h / 2 - 3, capT / 2) });
  const des = new THREE.Mesh(new THREE.BoxGeometry(panel.aw - 2, panel.ah - 4, 0.12), mat(0xf3f4f6, { roughness: 1 }));
  des.position.set(0, py + 1.0, z0 + capT + 0.07); add(des, { id: 'des', info: 'o1des', name: 'Desiccant (getter)', explode: V(0, 0, 9), labelMinExplode: 0.2, labelAnchor: V(-panel.aw / 2 + 2, 0, 0.06) });

  // ---------- The emitting layers (on the back of the substrate), drawn as one glowing sheet ----------
  const sh = new SH1106();
  sh.text('Display-3D', 0, 0); sh.text('1.3in SH1106', 2, 0); sh.text('128 x 64 OLED', 4, 0); sh.text('organic LEDs', 6, 0);
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#05070b'; ctx.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) { ctx.fillStyle = sh.pixel(x, y) ? '#f4f8ff' : '#11151d'; ctx.fillRect(x * 4, y * 4, 3.3, 3.3); }
  const ptex = new THREE.CanvasTexture(c); ptex.colorSpace = THREE.SRGBColorSpace; ptex.magFilter = THREE.NearestFilter;
  const layer = new THREE.Group();
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(panel.aw, panel.ah), new THREE.MeshBasicMaterial({ map: ptex, toneMapped: false, side: THREE.DoubleSide }));
  layer.add(sheet);
  const sZ = z0 + capT + 0.45;
  layer.position.set(0, py + 1.2, sZ);
  add(layer, { id: 'stack', info: 'o1stack', name: 'Organic layers + electrodes (≈ 0.2 µm, drawn as a sheet)', drill: 'pixel', explode: V(0, 0, 12), labelAnchor: V(panel.aw / 2, panel.ah / 2, 0) });

  // ---------- Substrate glass (front) with its ledge ----------
  const sub = new THREE.Mesh(new THREE.BoxGeometry(panel.w, panel.h, subT), glassM(0.22));
  sub.position.set(0, py, sZ + 0.05 + subT / 2);
  add(sub, { id: 'sub', info: 'o1sub', name: 'Substrate glass (you look through it)', explode: V(0, 0, 15), labelAnchor: V(-panel.w / 2, panel.h / 2, subT / 2) });
  // black frame printed round the active area
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(panel.aw + 2.2, panel.ah + 2.2), mat(0x06080c));
  frame.position.set(0, 1.2, -subT / 2 - 0.005); frame.rotation.y = Math.PI; sub.add(frame);

  // ---------- Controller die on the glass ledge (chip on glass) and the ribbon ----------
  const die = new THREE.Mesh(new THREE.BoxGeometry(14, 1.1, 0.3), mat(0x2b2e35, { metalness: 0.5, roughness: 0.3 }));
  die.position.set(0, py - panel.h / 2 + 1.4, sZ - 0.2);
  add(die, { id: 'cog', info: 'o1cog', name: 'SH1106 die, bonded to the glass', drill: 'electronics', explode: V(0, -2, 12), labelAnchor: V(7, 0, 0) });
  const amber = mat(0xd08a1c, { roughness: 0.4, transparent: true, opacity: 0.92 });
  const fpc = new THREE.Group();
  const shape = [[0, py - panel.h / 2 + 0.4, sZ - 0.1], [0, py - panel.h / 2 - 1.0, sZ - 0.4], [0, py - panel.h / 2 - 1.4, z0], [0, py - panel.h / 2 - 1.0, -F - 0.6], [0, py - panel.h / 2 + 4.0, -F - 0.2]];
  const curve = new THREE.CatmullRomCurve3(shape.map((p) => V(...p)));
  const ribGeo = new THREE.TubeGeometry(curve, 40, 0.1, 4, false);
  for (let k = -5; k <= 5; k++) { const t = new THREE.Mesh(ribGeo, amber); t.position.x = k * 1.15; fpc.add(t); }
  add(fpc, { id: 'fpc', info: 'o1fpc', name: 'Flexible ribbon (FPC), folded behind', explode: V(0, -3, 0), labelAnchor: V(6, py - panel.h / 2 - 1.3, z0) });

  // ---------- Back of the board ----------
  const back = new THREE.Group(); group.add(back);
  const brass = mat(0xd4af37, { metalness: 0.9, roughness: 0.3 });
  const hdr = new THREE.Group();
  const spacer = new THREE.Mesh(new THREE.BoxGeometry(4 * P, 2.5, 2.5), mat(0x111214)); spacer.position.set(0, OLED.pins.y, -F - 1.25); hdr.add(spacer);
  for (let i = 0; i < 4; i++) { const pin = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.64, 10), brass); pin.position.set((i - 1.5) * P, OLED.pins.y, -F - 3.5); hdr.add(pin); }
  add(hdr, { id: 'hdr', info: 'o1hdr', name: 'GND · VCC · SCL · SDA', explode: V(0, 0, -8), labelAnchor: V(5.5, OLED.pins.y, -F - 2.5) });
  const reg = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.6, 1.1), mat(0x1b1c20)); reg.position.set(-8, 8, -F - 0.55);
  add(reg, { id: 'reg', info: 'o1reg', name: '3.3 V regulator (SOT-23)', explode: V(0, 0, -5), labelMinExplode: 0.2 });
  const pu = new THREE.Group();
  for (const x of [6, 8.2]) { const r = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.5), mat(0x2a2b2f)); r.position.set(x, 9, -F - 0.25); pu.add(r); }
  add(pu, { id: 'pullups', info: 'o1pull', name: 'Pull-up resistors (SDA, SCL)', explode: V(0, 0, -5), labelMinExplode: 0.2, labelAnchor: V(7, 9, -F - 0.5) });
  const caps = new THREE.Group();
  for (const [x, y] of [[10.4, 9], [-11, 3], [-11, 1], [-11, -1], [-11, -3]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.6), mat(0xa58a63)); r.position.set(x, y, -F - 0.3); caps.add(r); }
  add(caps, { id: 'caps', info: 'o1caps', name: 'Capacitors (supply and panel voltage)', explode: V(0, 0, -5), labelMinExplode: 0.2, labelAnchor: V(-11, 0, -F - 0.6) });
  void chipTop; void SH1106_OFFSET;

  return {
    group, parts,
    initialExplode: 0.7,
    frameCenter: V(0, 0, 2), frameSize: 62, viewDir: V(1.3, 0.45, 0.6), frameScale: 0.95,
  };
}
