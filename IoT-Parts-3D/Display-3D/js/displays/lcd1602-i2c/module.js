// The 16 x 2 LCD module with its I2C backpack, assembled, as it sits on your bench (Level 0).
// Its own coordinates: millimetres, the screen faces +z, x along the length, y up.
// The PCB's centre is the origin; the backpack hangs behind it (-z).
// Level 1 (build step 2) takes all of this apart.
import * as THREE from 'three';
import { boxWithFaces } from '../../shared/common.js';
import { mmTexture, chipTop } from '../../util/textures.js';
import { glyph, dot } from '../../shared/font5x7.js';
import { LCD } from './data.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
const P = 2.54;

// ---------- A tiny HD44780 in software: the 80-byte display RAM and the 4-bit interface ----------
// (Standard: HD44780U datasheet: DDRAM 80 bytes, row 2 starts at address 0x40; in 4-bit mode
// the high nibble comes first; data is taken on the falling edge of E.)
export class HD44780 {
  constructor() { this.ddram = new Uint8Array(0x68).fill(0x20); this.ac = 0; this.half = null; this.prevE = 0; this.log = []; }
  print(text, addr = this.ac) { this.ac = addr; for (const ch of text) this.data(ch.charCodeAt(0)); }
  data(code) { this.ddram[this.ac] = code; this.ac = this.ac === 0x27 ? 0x40 : this.ac === 0x67 ? 0x00 : this.ac + 1; }
  command(code) {
    if (code === 0x01) { this.ddram.fill(0x20); this.ac = 0; return 'Clear display: all 80 bytes become spaces; cursor home'; }
    if (code & 0x80) { this.ac = code & 0x7F; return `Set DDRAM address ${code & 0x7F}`; }
    return 'Command';
  }
  // One byte arriving on the PCF8574's pins: P0 RS, P2 E, P4..P7 = D4..D7.
  pins(byte) {
    const e = (byte >> 2) & 1, rs = byte & 1, nib = byte >> 4;
    let ev = null;
    if (this.prevE === 1 && e === 0) {          // falling edge of E: the LCD takes D7..D4
      if (this.half === null) { this.half = nib; ev = { kind: 'nibble', text: `E fell: the LCD stored the high half ${nib.toString(2).padStart(4, '0')}` }; }
      else {
        const code = (this.half << 4) | nib; this.half = null;
        if (rs) { const at = this.ac; this.data(code); ev = { kind: 'char', code, at, text: `E fell: low half ${nib.toString(2).padStart(4, '0')}; the byte 0x${code.toString(16).toUpperCase()} ("${String.fromCharCode(code)}") is now in display RAM at address 0x${at.toString(16).toUpperCase().padStart(2, '0')}` }; }
        else ev = { kind: 'cmd', code, text: `E fell: the command 0x${code.toString(16).toUpperCase().padStart(2, '0')} is carried out: ${this.command(code)}` };
      }
    }
    this.prevE = e;
    return ev;
  }
  row(r) { const base = r ? 0x40 : 0; return Array.from(this.ddram.slice(base, base + 16)); }
}

// ---------- The screen: 16 x 2 characters of 5 x 8 dots, drawn from the display RAM ----------
export function screenCanvas() {
  const c = document.createElement('canvas');
  const ppm = 18; c.width = Math.round(LCD.bezel.winW * ppm); c.height = Math.round(LCD.bezel.winH * ppm);
  return { c, ctx: c.getContext('2d'), ppm };
}
export function drawScreen(sc, lcd, backlight) {
  const { ctx, ppm, c } = sc; const col = LCD.colours.blue;
  ctx.setTransform(ppm, 0, 0, ppm, 0, 0);
  ctx.fillStyle = backlight ? col.bg : '#0b1640'; ctx.fillRect(0, 0, c.width / ppm, c.height / ppm);
  const { w, h, pitchX, pitchY } = LCD.chr;
  const x0 = (LCD.bezel.winW - (15 * pitchX + w)) / 2, y0 = (LCD.bezel.winH - (pitchY + h)) / 2;
  const dw = w / 5, dh = h / 8;
  for (let r = 0; r < 2; r++) {
    const codes = lcd.row(r);
    codes.forEach((code, i) => {
      const g = glyph(code);
      for (let x = 0; x < 5; x++) for (let y = 0; y < 8; y++) {
        const on = y < 7 && dot(g, x, y);
        ctx.fillStyle = on ? (backlight ? col.on : '#93a3c8') : (backlight ? col.dot : '#13225a');
        ctx.fillRect(x0 + i * pitchX + x * dw + dw * 0.06, y0 + r * pitchY + y * dh + dh * 0.06, dw * 0.88, dh * 0.88);
      }
    });
  }
}

export function buildLcdModule() {
  const g = new THREE.Group();
  const lcd = new HD44780();
  lcd.print('Hello, Serajus!', 0x00);
  lcd.ac = 0x40;
  const { pcb, bezel, backpack: bp } = LCD;

  // PCB (green) with the 16 pads along the top and four mounting holes
  const pcbTex = mmTexture(pcb.w, pcb.h, 10, (ctx, W, H) => {
    ctx.fillStyle = '#1f7a3a'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#2c9a4c'; ctx.lineWidth = 0.35;
    for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + LCD.pins16.x0 + i * P, 2.7); ctx.lineTo(W / 2 + LCD.pins16.x0 + i * P, 7 + (i % 4)); ctx.stroke(); }
    for (const [x, y] of [[2.5, 2.5], [W - 2.5, 2.5], [2.5, H - 2.5], [W - 2.5, H - 2.5]]) { ctx.fillStyle = '#d6c27a'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); ctx.fillStyle = '#0d1526'; ctx.beginPath(); ctx.arc(x, y, 1.25, 0, 7); ctx.fill(); }
    for (let i = 0; i < 16; i++) { ctx.fillStyle = '#d6c27a'; ctx.beginPath(); ctx.arc(W / 2 + LCD.pins16.x0 + i * P, H / 2 - LCD.pins16.y, 0.8, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#e8efe8'; ctx.font = '1.4px DejaVu Sans, sans-serif'; ctx.fillText('1', W / 2 + LCD.pins16.x0 - 0.5, 5); ctx.fillText('16', W / 2 + LCD.pins16.x0 + 15 * P - 1, 5);
  });
  const green = mat(0x1f7a3a);
  const board = boxWithFaces(pcb.w, pcb.t, pcb.h, green, new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.55 }), green);
  board.rotation.x = Math.PI / 2; // top face (+y) turned to face +z
  g.add(board);
  // the two epoxy "blobs" on the back: the controller and the extension driver dies (Typical positions)
  const blob = mat(0x070707, { roughness: 0.25, metalness: 0.1 });
  for (const x of [-6, 12]) { const s = new THREE.Mesh(new THREE.SphereGeometry(4.8, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), blob); s.scale.set(1, 0.32, 1); s.rotation.x = -Math.PI / 2; s.position.set(x, -6.5, -pcb.t / 2); g.add(s); }

  // Metal bezel: a frame around the glass, bolted on with tabs through the PCB
  const steel = mat(0x23272e, { metalness: 0.7, roughness: 0.35 });
  const sh = new THREE.Shape(); sh.moveTo(-bezel.w / 2, -bezel.h / 2); sh.lineTo(bezel.w / 2, -bezel.h / 2); sh.lineTo(bezel.w / 2, bezel.h / 2); sh.lineTo(-bezel.w / 2, bezel.h / 2); sh.closePath();
  const hole = new THREE.Path(); hole.moveTo(-bezel.winW / 2, -bezel.winH / 2); hole.lineTo(bezel.winW / 2, -bezel.winH / 2); hole.lineTo(bezel.winW / 2, bezel.winH / 2); hole.lineTo(-bezel.winW / 2, bezel.winH / 2); hole.closePath(); sh.holes.push(hole);
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: false }), steel);
  frame.position.set(0, -0.6, pcb.t / 2 + bezel.t - 0.5); g.add(frame);
  const side = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, bezel.t - 0.5), steel); m.position.set(x, y - 0.6, pcb.t / 2 + (bezel.t - 0.5) / 2); g.add(m); };
  side(bezel.w, 0.5, 0, bezel.h / 2 - 0.25); side(bezel.w, 0.5, 0, -bezel.h / 2 + 0.25); side(0.5, bezel.h, bezel.w / 2 - 0.25, 0); side(0.5, bezel.h, -bezel.w / 2 + 0.25, 0);

  // The screen, seen through the window
  const sc = screenCanvas();
  const screenTex = new THREE.CanvasTexture(sc.c); screenTex.colorSpace = THREE.SRGBColorSpace; screenTex.anisotropy = 8;
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(bezel.winW, bezel.winH), screenMat);
  screen.position.set(0, -0.6, pcb.t / 2 + bezel.t - 0.9); g.add(screen);
  let backlight = true;
  const refresh = () => { drawScreen(sc, lcd, backlight); screenTex.needsUpdate = true; };
  refresh();

  // 16 header pins through the PCB, joining the LCD to the backpack behind it
  const brass = mat(0xd4af37, { metalness: 0.9, roughness: 0.3 });
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.64, bp.gap + 2.4), brass); m.position.set(LCD.pins16.x0 + i * P, LCD.pins16.y, -(bp.gap + 2.4) / 2 + 1.2); g.add(m); }

  // ---------- The backpack (black), behind the LCD ----------
  const back = new THREE.Group();
  const bpx = LCD.pins16.x0 + 7.5 * P, bpy = LCD.pins16.y - bp.h / 2 + 1.6, bpz = -pcb.t / 2 - bp.gap - bp.t / 2;
  back.position.set(bpx, bpy, bpz);
  const blk = mat(0x111214, { roughness: 0.5 });
  const bpTex = mmTexture(bp.w, bp.h, 12, (ctx, W, H) => {
    ctx.fillStyle = '#111214'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#e5e7eb'; ctx.font = '1.4px DejaVu Sans, sans-serif';
    // the back face is seen from -z: mirror so the print reads correctly from behind
    ctx.translate(W, 0); ctx.scale(-1, 1);
    ctx.fillText('GND', 1.3, H / 2 - 4.6); ctx.fillText('VCC', 1.3, H / 2 - 2.0); ctx.fillText('SDA', 1.3, H / 2 + 0.5); ctx.fillText('SCL', 1.3, H / 2 + 3.1);
    ctx.fillText('A0 A1 A2', 22, H - 1.6); ctx.fillText('LED', 6.5, 3.2);
  });
  const bpb = boxWithFaces(bp.w, bp.t, bp.h, blk, blk, new THREE.MeshStandardMaterial({ map: bpTex, roughness: 0.5 }));
  bpb.rotation.x = Math.PI / 2; back.add(bpb);
  const zB = -bp.t / 2; // the backpack's outer (component) face
  const chip = new THREE.Mesh(new THREE.BoxGeometry(10.3, 7.5, 2.4), [blk, blk, blk, blk, blk, new THREE.MeshStandardMaterial({ map: chipTop(10.3, 7.5, ['PCF8574T'], { fs: 1.3 }), roughness: 0.5 })]);
  chip.position.set(2.5, 0.5, zB - 1.2); back.add(chip);
  for (let i = 0; i < 8; i++) for (const sy of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.2, 0.25), mat(0xc0c4ca, { metalness: 0.9, roughness: 0.3 })); l.position.set(2.5 - 4.445 + i * 1.27, 0.5 + sy * 4.3, zB - 0.2); back.add(l); }
  const trim = new THREE.Group();
  const tb = new THREE.Mesh(new THREE.BoxGeometry(6.6, 6.6, 4.4), mat(0x1d4ed8, { roughness: 0.45 })); trim.add(tb);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.6, 20), mat(0xf1f5f9)); knob.rotation.x = Math.PI / 2; knob.position.z = -2.4; trim.add(knob);
  trim.position.set(14.5, 2.5, zB - 2.2); back.add(trim);
  const jump = new THREE.Group();
  jump.add(new THREE.Mesh(new THREE.BoxGeometry(2.5, 5.1, 2.5), blk));
  const cap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.4, 3.0), mat(0x1f2937)); cap.position.z = -2.6; jump.add(cap);
  jump.position.set(-15.5, 6.0, zB - 1.25); back.add(jump);
  // the four-pin header at the left end, pins pointing left (-x)
  const hdr = new THREE.Mesh(new THREE.BoxGeometry(2.5, 4 * P, 2.5), blk); hdr.position.set(-bp.w / 2 + 1.6, 0, zB - 1.25); back.add(hdr);
  const pinTips = {};
  ['GND', 'VCC', 'SDA', 'SCL'].forEach((n, i) => {
    const y = 1.5 * P - i * P;
    const pin = new THREE.Mesh(new THREE.BoxGeometry(9, 0.64, 0.64), brass); pin.position.set(-bp.w / 2 - 3.2, y, zB - 1.25); back.add(pin);
    pinTips[n] = { pos: V(-bp.w / 2 - 7.7, y, zB - 1.25), dir: V(-1, 0, 0), parent: back };
  });
  g.add(back);

  return {
    group: g, backpack: back, screen, lcd,
    parts: { chip, trim, jump },
    pinTips, refresh,
    setBacklight(on) { backlight = on; refresh(); },
    get backlight() { return backlight; },
    size: V(pcb.w, pcb.h, 22),
  };
}
