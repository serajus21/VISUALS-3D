// The 1.3-inch 128 x 64 OLED module, assembled (Level 0). Own coordinates: millimetres, the
// screen faces +z, the board's centre is the origin, the four header pins stick out of the back.
import * as THREE from 'three';
import { boxWithFaces } from '../../shared/common.js';
import { mmTexture } from '../../util/textures.js';
import { glyph } from '../../shared/font5x7.js';
import { OLED } from './data.js';
import { SH1106_OFFSET } from '../../shared/i2c.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
const P = 2.54;

// ---------- A tiny SH1106 in software: 8 pages x 132 columns of bytes ----------
// (Standard: SH1106 datasheet: 132 x 64-bit RAM in 8 pages; commands B0-B7 page, 00-0F and 10-1F
// column; a control byte 0x00 means commands follow, 0x40 means RAM data follows.)
export class SH1106 {
  constructor() { this.ram = Array.from({ length: 8 }, () => new Uint8Array(132)); this.page = 0; this.col = 0; this.mode = null; this.first = true; }
  begin() { this.first = true; this.mode = null; }        // a new I2C message: the next byte is a control byte
  byte(v) {
    if (this.first) { this.first = false; this.mode = (v & 0x40) ? 'data' : 'cmd'; return { kind: 'ctl', text: this.mode === 'data' ? 'Control byte 0x40: the bytes that follow go into display RAM' : 'Control byte 0x00: the bytes that follow are commands' }; }
    if (this.mode === 'data') {
      const p = this.page, c = this.col;
      if (c < 132) this.ram[p][c] = v;
      this.col = Math.min(131, c + 1);
      return { kind: 'px', page: p, col: c, v, text: `RAM page ${p}, column ${c} ← ${v.toString(2).padStart(8, '0')}: ${c - SH1106_OFFSET >= 0 && c - SH1106_OFFSET < 128 ? `lights pixel column ${c - SH1106_OFFSET}, rows ${p * 8}–${p * 8 + 7}` : 'outside the 128 visible columns'}` };
    }
    if (v >= 0xB0 && v <= 0xB7) { this.page = v & 7; return { kind: 'cmd', text: `Command 0x${v.toString(16).toUpperCase()}: page ${this.page}` }; }
    if (v <= 0x0F) { this.col = (this.col & 0xF0) | v; return { kind: 'cmd', text: `Command 0x0${v.toString(16).toUpperCase()}: low half of the column address` }; }
    if (v >= 0x10 && v <= 0x1F) { this.col = (this.col & 0x0F) | ((v & 0x0F) << 4); return { kind: 'cmd', text: `Command 0x${v.toString(16).toUpperCase()}: high half; the column is now ${this.col}` }; }
    return { kind: 'cmd', text: `Command 0x${v.toString(16).toUpperCase()}` };
  }
  // Write text straight into RAM (to fill the screen at start, without animating every byte).
  text(str, page, x) { let c = x + SH1106_OFFSET; for (const ch of str) { for (const b of [...glyph(ch), 0]) { if (c < 132) this.ram[page][c++] = b; } } }
  clear() { this.ram.forEach((p) => p.fill(0)); }
  pixel(x, y) { return (this.ram[y >> 3][x + SH1106_OFFSET] >> (y & 7)) & 1; }
}

// ---------- The glowing area: 128 x 64 pixels, 4 texels each (3 lit, 1 gap) so they stay distinct ----------
function drawPixels(sc, sh) {
  const { ctx } = sc;
  ctx.fillStyle = '#05070b'; ctx.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) {
    if (sh.pixel(x, y)) { ctx.fillStyle = '#f4f8ff'; ctx.fillRect(x * 4, y * 4, 3.3, 3.3); }
    else { ctx.fillStyle = '#0c1018'; ctx.fillRect(x * 4, y * 4, 3.3, 3.3); }
  }
}

export function buildOledModule() {
  const g = new THREE.Group();
  const sh = new SH1106();
  sh.text('Display-3D', 0, 0); sh.text('1.3in SH1106', 2, 0); sh.text('128 x 64 OLED', 4, 0);
  const cursor = { page: 6, x: 0 };
  const { pcb, panel } = OLED;

  // Board (black solder mask) with four mounting holes and the pin names
  const pcbTex = mmTexture(pcb.w, pcb.h, 14, (ctx, W, H) => {
    ctx.fillStyle = '#17191d'; ctx.fillRect(0, 0, W, H);
    for (const [x, y] of [[pcb.holeInset, pcb.holeInset], [W - pcb.holeInset, pcb.holeInset], [pcb.holeInset, H - pcb.holeInset], [W - pcb.holeInset, H - pcb.holeInset]]) {
      ctx.fillStyle = '#c9ccd2'; ctx.beginPath(); ctx.arc(x, y, 2.3, 0, 7); ctx.fill(); ctx.fillStyle = '#0d1526'; ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#e5e7eb'; ctx.font = '1.3px DejaVu Sans, sans-serif'; ctx.textAlign = 'center';
    OLED.pins.names.forEach((n, i) => { const x = W / 2 + (i - 1.5) * P; ctx.fillText(n, x, H / 2 - OLED.pins.y + 2.6); ctx.fillStyle = '#c9ccd2'; ctx.beginPath(); ctx.arc(x, H / 2 - OLED.pins.y, 0.85, 0, 7); ctx.fill(); ctx.fillStyle = '#e5e7eb'; });
  });
  const blk = mat(0x17191d, { roughness: 0.9 });
  const board = boxWithFaces(pcb.w, pcb.t, pcb.h, blk, new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.9 }), blk);
  board.rotation.x = Math.PI / 2; g.add(board);

  // The panel: a glass sandwich (substrate + sealed cover), 34.5 x 23 x 1.4 mm
  const py = -1.6;
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xdfe8f0, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18, depthWrite: false });
  const glassBody = new THREE.Mesh(new THREE.BoxGeometry(panel.w, panel.h, panel.t), glass);
  glassBody.position.set(0, py, pcb.t / 2 + 0.25 + panel.t / 2); g.add(glassBody);
  // black frame and the glowing area
  const black = new THREE.Mesh(new THREE.PlaneGeometry(panel.aw + 2.2, panel.ah + 2.2), mat(0x06080c, { roughness: 0.3 }));
  black.position.set(0, py + 1.2, pcb.t / 2 + 0.25 + panel.t + 0.01); g.add(black);
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const sc = { c, ctx: c.getContext('2d') };
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = true;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(panel.aw, panel.ah), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.set(0, py + 1.2, pcb.t / 2 + 0.25 + panel.t + 0.02); g.add(screen);
  const refresh = () => { drawPixels(sc, sh); tex.needsUpdate = true; };
  refresh();
  // the flexible ribbon (amber polyimide) folding from the glass's lower edge round to the back
  const amber = mat(0xd08a1c, { roughness: 0.4, transparent: true, opacity: 0.92 });
  const rib = new THREE.Mesh(new THREE.BoxGeometry(12, 0.15, 3.2), amber); rib.position.set(0, py - panel.h / 2 - 0.1, pcb.t / 2 + 1.2); g.add(rib);
  const rib2 = new THREE.Mesh(new THREE.BoxGeometry(12, 4.5, 0.15), amber); rib2.position.set(0, py - panel.h / 2 + 2.2, -pcb.t / 2 - 0.1); g.add(rib2);

  // four header pins, through the board, sticking out of the back (-z), with the black spacer
  const brass = mat(0xd4af37, { metalness: 0.9, roughness: 0.3 });
  const pinTips = {};
  const spacer = new THREE.Mesh(new THREE.BoxGeometry(4 * P, 2.5, 2.5), mat(0x111214)); spacer.position.set(0, OLED.pins.y, -pcb.t / 2 - 1.25); g.add(spacer);
  OLED.pins.names.forEach((n, i) => {
    const x = (i - 1.5) * P;
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.64, 10), brass); pin.position.set(x, OLED.pins.y, -pcb.t / 2 - 5 + 1.5); g.add(pin);
    pinTips[n] = { pos: V(x, OLED.pins.y, -pcb.t / 2 - 8.4), dir: V(0, 0, -1), parent: g };
  });
  // the back: a 3.3 V regulator and small parts (Typical: Silicon Chip 2024 describes a regulator and 4.7 kΩ pull-ups)
  const reg = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.6, 1.1), mat(0x1b1c20)); reg.position.set(-8, 8, -pcb.t / 2 - 0.55); g.add(reg);
  for (const [x, y] of [[6, 9], [8.2, 9], [10.4, 9], [-11, 3], [-11, 1]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.5), mat(0x2a2b2f)); r.position.set(x, y, -pcb.t / 2 - 0.25); g.add(r); }

  return {
    group: g, screen, sh, cursor, pinTips, refresh,
    size: V(pcb.w, pcb.h, 14),
  };
}
