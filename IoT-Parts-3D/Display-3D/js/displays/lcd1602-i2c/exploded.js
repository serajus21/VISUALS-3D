// Level 1: the 16 x 2 LCD module, every layer separable.
// Own coordinates (mm): the screen faces +z; the PCB's front face is z = +0.8.
// Assembled stack, front to back (Typical thicknesses; the real ones vary by maker):
//   metal bezel · front polarizer · front glass · liquid crystal (≈ 6 µm, drawn thicker) · rear glass ·
//   rear polarizer · diffuser · acrylic light guide with LEDs at its end · reflector · PCB · blobs ·
//   16-pin header · I2C backpack.
import * as THREE from 'three';
import { makePart, boxWithFaces } from '../../shared/common.js';
import { mmTexture, chipTop } from '../../util/textures.js';
import { HD44780, screenCanvas, drawScreen } from './module.js';
import { LCD } from './data.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
const P = 2.54;

export function buildModule(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const { pcb, bezel, backpack: bp } = LCD;
  const F = 0.8; // PCB front face

  // ---------- PCB ----------
  const pcbTex = mmTexture(pcb.w, pcb.h, 10, (ctx, W, H) => {
    ctx.fillStyle = '#1f7a3a'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#2c9a4c'; ctx.lineWidth = 0.3;
    // the contact pads under the zebra strips, and traces from them
    for (let i = 0; i < 60; i++) { const x = 9 + i * 1.04; ctx.fillStyle = '#d6c27a'; ctx.fillRect(x, H / 2 - 11.8, 0.6, 1.6); ctx.fillRect(x, H / 2 + 10.2, 0.6, 1.6); }
    for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + LCD.pins16.x0 + i * P, 2.7); ctx.lineTo(W / 2 + LCD.pins16.x0 + i * P, 5.5); ctx.stroke(); }
    for (const [x, y] of [[2.5, 2.5], [W - 2.5, 2.5], [2.5, H - 2.5], [W - 2.5, H - 2.5]]) { ctx.fillStyle = '#d6c27a'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); ctx.fillStyle = '#0d1526'; ctx.beginPath(); ctx.arc(x, y, 1.25, 0, 7); ctx.fill(); }
    for (let i = 0; i < 16; i++) { ctx.fillStyle = '#d6c27a'; ctx.beginPath(); ctx.arc(W / 2 + LCD.pins16.x0 + i * P, H / 2 - LCD.pins16.y, 0.8, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#e8efe8'; ctx.font = '1.3px DejaVu Sans, sans-serif';
    const names = ['VSS', 'VDD', 'V0', 'RS', 'RW', 'E', 'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'A', 'K'];
    names.forEach((n, i) => { ctx.save(); ctx.translate(W / 2 + LCD.pins16.x0 + i * P + 0.45, 6.2); ctx.rotate(Math.PI / 2); ctx.fillText(n, 0, 0); ctx.restore(); });
  });
  const green = mat(0x1f7a3a);
  const board = boxWithFaces(pcb.w, pcb.t, pcb.h, green, new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.55 }), green);
  board.rotation.x = Math.PI / 2;
  const pcbG = new THREE.Group(); pcbG.add(board);
  const brass = mat(0xd4af37, { metalness: 0.9, roughness: 0.3 });
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.64, 4.4), brass); m.position.set(LCD.pins16.x0 + i * P, LCD.pins16.y, -1.4); pcbG.add(m); }
  add(pcbG, { id: 'pcb', info: 'l1pcb', name: 'PCB 80 × 36 mm', labelAnchor: V(34, -14, F) });
  // the two epoxy blobs on the back
  const blobM = mat(0x070707, { roughness: 0.25, metalness: 0.1 });
  [[-6, 'blobCtl', 'l1blobCtl', 'Blob: the controller die'], [12, 'blobExt', 'l1blobExt', 'Blob: the 40-output extension driver']].forEach(([x, id, info, name]) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(4.8, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), blobM); s.scale.set(1, 0.32, 1); s.rotation.x = -Math.PI / 2; s.position.set(x, -6.5, -0.8);
    add(s, { id, info, name, explode: V(0, 0, -8), labelMinExplode: 0.2, labelAnchor: V(0, 0, 0) });
  });

  // ---------- Backlight: reflector, light guide with LEDs, diffuser ----------
  const refl = new THREE.Mesh(new THREE.BoxGeometry(66, 20, 0.15), mat(0xf5f5f4, { roughness: 0.9 }));
  refl.position.z = F + 0.15; add(refl, { id: 'refl', info: 'l1refl', name: 'Reflector sheet', explode: V(0, 0, 6), labelMinExplode: 0.3, labelAnchor: V(-28, -8, 0) });
  const lgM = new THREE.MeshPhysicalMaterial({ color: 0xe6f3ff, roughness: 0.1, transparent: true, opacity: 0.45, emissive: 0x9cc3ff, emissiveIntensity: 0.15, depthWrite: false });
  const lg = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(66, 20, 3), lgM); lg.add(plate);
  // dots printed on the guide's back scatter the light forwards (Typical)
  const dotsTex = mmTexture(66, 20, 8, (ctx, W, H) => { ctx.clearRect(0, 0, W, H); for (let x = 1; x < W; x += 1.4) for (let y = 1; y < H; y += 1.4) { const r = 0.12 + 0.3 * (x / W); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); } });
  const dots = new THREE.Mesh(new THREE.PlaneGeometry(66, 20), new THREE.MeshBasicMaterial({ map: dotsTex, transparent: true, opacity: 0.55, depthWrite: false })); dots.position.z = -1.49; lg.add(dots);
  lg.position.z = F + 0.3 + 1.5;
  add(lg, { id: 'guide', info: 'l1guide', name: 'Light guide (acrylic)', explode: V(0, 0, 12), labelAnchor: V(20, 9, 1.5) });
  const leds = new THREE.Group();
  for (const y of [-5, 5]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.2, 2.2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff7d6, emissiveIntensity: 2.0 })); l.position.set(-33.9, y, 0); leds.add(l); }
  leds.position.z = F + 0.3 + 1.5;
  add(leds, { id: 'leds', info: 'l1leds', name: 'White LEDs at the guide\'s edge', explode: V(-10, 0, 12), labelAnchor: V(-33.9, 5, 1.1) });
  const diff = new THREE.Mesh(new THREE.BoxGeometry(66, 20, 0.15), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, transparent: true, opacity: 0.6, depthWrite: false }));
  diff.position.z = F + 3.4; add(diff, { id: 'diff', info: 'l1diff', name: 'Diffuser sheet', explode: V(0, 0, 18), labelMinExplode: 0.3, labelAnchor: V(-28, 8, 0) });

  // ---------- Zebra strips: from the front glass's ledges down to the PCB pads ----------
  const zt = mmTexture(62, 4.4, 10, (ctx, W, H) => { for (let i = 0; i < 62 * 4; i++) { ctx.fillStyle = i % 2 ? '#2b2b2b' : '#bdbdbd'; ctx.fillRect(i * 0.25, 0, 0.25, H); } });
  for (const [sy, id] of [[1, 'zebraT'], [-1, 'zebraB']]) {
    const z = new THREE.Mesh(new THREE.BoxGeometry(62, 1.4, 4.4), [mat(0x9a9a9a), mat(0x9a9a9a), new THREE.MeshStandardMaterial({ map: zt }), new THREE.MeshStandardMaterial({ map: zt }), mat(0x9a9a9a), mat(0x9a9a9a)]);
    z.position.set(0, sy * 11.0, F + 2.2);
    add(z, { id, info: 'l1zebra', name: sy > 0 ? 'Zebra strip (top)' : 'Zebra strip (bottom)', explode: V(0, sy * 6, 22), labelMinExplode: 0.15, labelAnchor: V(20, 0, 0) });
  }

  // ---------- The glass cell ----------
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0xd8e6f2, roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false });
  const polM = new THREE.MeshPhysicalMaterial({ color: 0x5a6a85, roughness: 0.35, transparent: true, opacity: 0.55, depthWrite: false });
  const rpol = new THREE.Mesh(new THREE.BoxGeometry(64, 19.6, 0.2), polM); rpol.position.z = F + 3.7;
  add(rpol, { id: 'rpol', info: 'l1rpol', name: 'Rear polarizer', explode: V(0, 0, 26), labelAnchor: V(-30, -8, 0) });
  const cell = new THREE.Group();
  const rg = new THREE.Mesh(new THREE.BoxGeometry(66, 20, 0.7), glassM); rg.position.z = 0; cell.add(rg);
  const lc = new THREE.Mesh(new THREE.BoxGeometry(64, 18.4, 0.12), new THREE.MeshStandardMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.35, depthWrite: false })); lc.position.z = 0.41; cell.add(lc);
  const seal = new THREE.Mesh(new THREE.BoxGeometry(65.4, 19.4, 0.12), new THREE.MeshStandardMaterial({ color: 0xd6b36a, transparent: true, opacity: 0.35, depthWrite: false })); seal.position.z = 0.405; cell.add(seal);
  const fg = new THREE.Mesh(new THREE.BoxGeometry(66, 24, 0.7), glassM); fg.position.z = 0.82; cell.add(fg);
  // ITO pads on the ledges (the front glass is taller than the rear: its edges carry the contacts)
  const padTex = mmTexture(62, 1.5, 12, (ctx, W, H) => { ctx.clearRect(0, 0, W, H); for (let i = 0; i < 60; i++) { ctx.fillStyle = 'rgba(160,230,255,.8)'; ctx.fillRect(1 + i * 1.04, 0, 0.6, H); } });
  for (const sy of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(62, 1.5), new THREE.MeshBasicMaterial({ map: padTex, transparent: true, side: THREE.DoubleSide })); p.position.set(0, sy * 11, 0.46); cell.add(p); }
  // the picture: the controller's display RAM drawn as dots on the cell
  const lcd = new HD44780(); lcd.print('Hello, Serajus!', 0x00); lcd.print('16x2 LCD  0x27', 0x40);
  const sc = screenCanvas(); drawScreen(sc, lcd, true);
  const tex = new THREE.CanvasTexture(sc.c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(LCD.bezel.winW, LCD.bezel.winH), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true, opacity: 0.92 }));
  pic.position.z = 0.42; cell.add(pic);
  cell.position.z = F + 4.15;
  add(cell, { id: 'cell', info: 'l1cell', name: 'Glass cell (liquid crystal inside)', drill: 'pixel', explode: V(0, 0, 32), labelAnchor: V(26, 10, 1.2) });
  const fpol = new THREE.Mesh(new THREE.BoxGeometry(64, 19.6, 0.2), polM); fpol.position.z = F + 5.5;
  add(fpol, { id: 'fpol', info: 'l1fpol', name: 'Front polarizer', explode: V(0, 0, 40), labelAnchor: V(30, 8, 0) });

  // ---------- Bezel ----------
  const steel = mat(0x2a2f36, { metalness: 0.75, roughness: 0.35 });
  const bz = new THREE.Group();
  const sh = new THREE.Shape(); sh.moveTo(-bezel.w / 2, -bezel.h / 2); sh.lineTo(bezel.w / 2, -bezel.h / 2); sh.lineTo(bezel.w / 2, bezel.h / 2); sh.lineTo(-bezel.w / 2, bezel.h / 2); sh.closePath();
  const hole = new THREE.Path(); hole.moveTo(-bezel.winW / 2, -bezel.winH / 2); hole.lineTo(bezel.winW / 2, -bezel.winH / 2); hole.lineTo(bezel.winW / 2, bezel.winH / 2); hole.lineTo(-bezel.winW / 2, bezel.winH / 2); hole.closePath(); sh.holes.push(hole);
  const lip = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: false }), steel); lip.position.z = F + 6.4; bz.add(lip);
  const side = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 6.4), steel); m.position.set(x, y, F + 3.2); bz.add(m); };
  side(bezel.w, 0.4, 0, bezel.h / 2 - 0.2); side(bezel.w, 0.4, 0, -bezel.h / 2 + 0.2); side(0.4, bezel.h, bezel.w / 2 - 0.2, 0); side(0.4, bezel.h, -bezel.w / 2 + 0.2, 0);
  for (const [x, sy] of [[-30, 1], [30, 1], [-30, -1], [30, -1]]) { const t = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.4, 3.0), steel); t.position.set(x, sy * (bezel.h / 2 - 0.2), F - 1.5); bz.add(t); }
  bz.position.y = 0;
  add(bz, { id: 'bezel', info: 'l1bezel', name: 'Metal bezel', explode: V(0, 0, 52), labelAnchor: V(-bezel.w / 2, bezel.h / 2 - 2, F + 6.6) });

  // ---------- The backpack ----------
  const back = new THREE.Group();
  const bpx = LCD.pins16.x0 + 7.5 * P, bpy = LCD.pins16.y - bp.h / 2 + 1.6, bpz = -pcb.t / 2 - bp.gap - bp.t / 2;
  back.position.set(bpx, bpy, bpz);
  const blk = mat(0x111214, { roughness: 0.6 });
  const bpb = new THREE.Mesh(new THREE.BoxGeometry(bp.w, bp.h, bp.t), blk); back.add(bpb);
  const hdr16 = new THREE.Mesh(new THREE.BoxGeometry(16 * P, 2.5, 2.5), blk); hdr16.position.set(LCD.pins16.x0 + 7.5 * P - bpx, LCD.pins16.y - bpy, bp.t / 2 + 1.25); back.add(hdr16);
  add(back, { id: 'backpack', info: 'backpack', name: 'I2C backpack', drill: 'electronics', explode: V(0, 0, -26), labelAnchor: V(-bp.w / 2 + 4, -bp.h / 2, -bp.t / 2) });
  const zB = -bp.t / 2;
  const chip = new THREE.Mesh(new THREE.BoxGeometry(10.3, 7.5, 2.4), [blk, blk, blk, blk, blk, new THREE.MeshStandardMaterial({ map: chipTop(10.3, 7.5, ['PCF8574T'], { fs: 1.3 }), roughness: 0.5 })]);
  chip.position.set(2.5, 0.5, zB - 1.2);
  add(chip, { id: 'pcf', info: 'l1pcf', name: 'PCF8574 I/O expander', drill: 'electronics', explode: V(0, 0, -6), labelAnchor: V(0, 0, -1.2) }, back);
  const trim = new THREE.Group();
  trim.add(new THREE.Mesh(new THREE.BoxGeometry(6.6, 6.6, 4.4), mat(0x1d4ed8, { roughness: 0.45 })));
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.6, 20), mat(0xf1f5f9)); knob.rotation.x = Math.PI / 2; knob.position.z = -2.4; trim.add(knob);
  trim.position.set(14.5, 2.5, zB - 2.2);
  add(trim, { id: 'trim', info: 'l1trim', name: 'Contrast trimmer (10 kΩ)', explode: V(0, 0, -6), labelAnchor: V(0, 0, -2.6) }, back);
  const jump = new THREE.Group();
  jump.add(new THREE.Mesh(new THREE.BoxGeometry(2.5, 5.1, 2.5), blk));
  const cap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.4, 3.0), mat(0x1f2937)); cap.position.z = -2.6; jump.add(cap);
  jump.position.set(-15.5, 6.0, zB - 1.25);
  add(jump, { id: 'jumper', info: 'l1jumper', name: 'Backlight jumper', explode: V(0, 0, -6), labelMinExplode: 0.3 }, back);
  const tr = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.3, 1.0), blk); tr.position.set(-9, 6.2, zB - 0.5);
  add(tr, { id: 'transistor', info: 'l1transistor', name: 'Backlight transistor (SOT-23)', explode: V(0, 0, -6), labelMinExplode: 0.3 }, back);
  const hdr4 = new THREE.Group();
  hdr4.add(new THREE.Mesh(new THREE.BoxGeometry(2.5, 4 * P, 2.5), blk));
  for (let i = 0; i < 4; i++) { const pin = new THREE.Mesh(new THREE.BoxGeometry(9, 0.64, 0.64), brass); pin.position.set(-4.4, 1.5 * P - i * P, 0); hdr4.add(pin); }
  hdr4.position.set(-bp.w / 2 + 1.6, 0, zB - 1.25);
  add(hdr4, { id: 'hdr4', info: 'l1hdr4', name: 'GND · VCC · SDA · SCL', explode: V(-6, 0, -6), labelMinExplode: 0.3, labelAnchor: V(-8, 0, 0) }, back);

  return {
    group, parts,
    initialExplode: 0.8,
    frameCenter: V(0, 0, 4), frameSize: 118, viewDir: V(1.35, 0.38, 0.5), frameScale: 0.95,
    stop() {},
  };
}
