// Textures drawn at run time on an HTML canvas, so no image files are needed.
// Each function draws in millimetres: ctx is pre-scaled so that 1 unit = 1 mm.
import * as THREE from 'three';
import { BOARD, HEADERS, MOD, MODPIN_LIST, PATHS, pinText } from '../data/esp32.js';

let maxAniso = 4;
export function setMaxAnisotropy(a) { maxAniso = Math.min(8, a || 4); }

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function mmTexture(widthMm, heightMm, pxPerMm, draw) {
  const c = document.createElement('canvas');
  c.width = Math.min(4096, Math.round(widthMm * pxPerMm));
  c.height = Math.min(4096, Math.round(heightMm * pxPerMm));
  const ctx = c.getContext('2d');
  ctx.scale(c.width / widthMm, c.height / heightMm);
  draw(ctx, widthMm, heightMm);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}

// Package top with printed lines and a pin-1 dot.
export function chipTop(w, h, lines, opts = {}) {
  return mmTexture(w, h, opts.ppm || 60, (ctx, W, H) => {
    ctx.fillStyle = opts.dark || '#1b1d22'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = opts.ink || 'rgba(215,220,230,.82)';
    const fs = Math.min(opts.fs || 1.0, W / 9);
    ctx.font = `${fs}px DejaVu Sans Mono, monospace`;
    ctx.textAlign = 'center';
    const y0 = H / 2 - (lines.length - 1) * fs * 0.75 + fs * 0.35;
    lines.forEach((l, i) => ctx.fillText(l, W / 2, y0 + i * fs * 1.5));
    if (opts.dot !== false) { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.beginPath(); ctx.arc(opts.dotX ?? fs * 0.9, opts.dotY ?? fs * 0.9, fs * 0.35, 0, 7); ctx.fill(); }
  });
}

const cy = (by) => BOARD.h - by;
const poly = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, cy(y)) : ctx.moveTo(x, cy(y)))); ctx.stroke(); };

// Board top: black solder mask, white silkscreen, tinned pads. names: 'silk' or 'func'.
export function maskTexture(names) {
  return mmTexture(BOARD.w, BOARD.h, 40, (ctx, W, H) => {
    ctx.fillStyle = '#121316'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 0.35;
    for (const k of Object.keys(PATHS)) poly(ctx, PATHS[k]);
    for (const hd of HEADERS) hd.pins.forEach((p) => { const m = MODPIN_LIST.find((q) => q.name.replace('IO', 'GPIO') === p.gpio); if (m) poly(ctx, [[p.x, p.y], [p.x, (p.y + m.y) / 2], [m.x, m.y]]); });
    // pads
    const pad = (x, y, r = 0.85, sq = false) => { ctx.fillStyle = '#d0d3d8'; if (sq) ctx.fillRect(x - r, cy(y) - r, 2 * r, 2 * r); else { ctx.beginPath(); ctx.arc(x, cy(y), r, 0, 7); ctx.fill(); } ctx.fillStyle = '#26292e'; ctx.beginPath(); ctx.arc(x, cy(y), r * 0.5, 0, 7); ctx.fill(); };
    for (const hd of HEADERS) hd.pins.forEach((p, i) => pad(p.x, p.y, 0.85, i === 0));
    // the module's footprint: pads under its castellations
    ctx.fillStyle = '#c9ccd2';
    for (const p of MODPIN_LIST) { if (p.side === 'end') ctx.fillRect(p.x - 0.5, cy(p.y) - 0.45, 1.0, 0.9); else ctx.fillRect(p.x - 0.45, cy(p.y) - 0.5, 0.9, 1.0); }
    // no copper and no mask print under the antenna: a bare rectangle at the board's end
    ctx.fillStyle = '#2a2b2f'; ctx.fillRect(MOD.x1 - MOD.ant, cy(MOD.cy + MOD.d / 2), MOD.ant, MOD.d);
    // silkscreen
    ctx.fillStyle = '#f3f4f6'; ctx.strokeStyle = '#f3f4f6'; ctx.textBaseline = 'middle';
    for (const hd of HEADERS) {
      ctx.font = `bold ${names === 'func' ? 0.78 : 1.05}px DejaVu Sans, sans-serif`;
      hd.pins.forEach((p) => {
        ctx.save(); ctx.translate(p.x, cy(p.y + hd.labelDy)); ctx.rotate(-Math.PI / 2);
        ctx.textAlign = hd.labelDy < 0 ? 'right' : 'left'; ctx.fillText(pinText(p, names), 0, 0); ctx.restore();
      });
      ctx.lineWidth = 0.15; ctx.strokeRect(hd.pins[18].x - 1.3, cy(hd.y + 1.3), 19 * 2.54, 2.6);
    }
    ctx.textAlign = 'center';
    const t = (s, x, y, fs, rot = 0, bold = true) => { ctx.font = `${bold ? 'bold ' : ''}${fs}px DejaVu Sans, sans-serif`; ctx.save(); ctx.translate(x, cy(y)); ctx.rotate(rot); ctx.fillText(s, 0, 0); ctx.restore(); };
    t('EN', 6.2, 19.6, 1.0); t('BOOT', 6.2, 8.4, 1.0);
    t('ESP32-DevKitC V4', 15.0, 14.6, 1.25);
    t('CP2102N', 15.0, 5.9, 0.8, 0, false); t('3V3', 15.0, 23.0, 0.8, 0, false);
    t('ESPRESSIF', 24.8, 14.0, 0.9, -Math.PI / 2);
    // outlines of the buttons and the module
    ctx.lineWidth = 0.15;
    for (const [x, y] of [[6.2, 22.2], [6.2, 5.7]]) ctx.strokeRect(x - 2.3, cy(y + 1.8), 4.6, 3.6);
    ctx.strokeRect(MOD.x0 - 0.4, cy(MOD.cy + MOD.d / 2 + 0.4), MOD.w + 0.4, MOD.d + 0.8);
    // a sprinkling of 0402/0603 footprints (Illustrative)
    ctx.fillStyle = '#c9ccd2';
    const r = rng(7);
    for (let i = 0; i < 26; i++) { const x = 9 + r() * 17, y = 4 + r() * 20; if (Math.abs(x - 15) < 4.2 && (Math.abs(y - 9.2) < 4.2 || Math.abs(y - 20.2) < 3.6)) continue; if (Math.abs(y - 14.6) < 1.6 || x > 23.5) continue; const rot = r() > 0.5 ? Math.PI / 2 : 0; ctx.save(); ctx.translate(x, cy(y)); ctx.rotate(rot); ctx.fillRect(-0.8, -0.35, 0.5, 0.7); ctx.fillRect(0.3, -0.35, 0.5, 0.7); ctx.restore(); }
  });
}

// A copper layer on a transparent background, so the layers below show when exploded.
export function copperTexture(which) {
  return mmTexture(BOARD.w, BOARD.h, 22, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = '#d6894a'; ctx.fillStyle = '#d6894a'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (which === 'bottom') {
      ctx.globalAlpha = 0.9; ctx.fillRect(1, 1, MOD.x1 - MOD.ant - 1.5, H - 2);
      ctx.globalCompositeOperation = 'destination-out';
      for (const hd of HEADERS) hd.pins.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, cy(p.y), 1.2, 0, 7); ctx.fill(); });
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      for (const hd of HEADERS) hd.pins.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, cy(p.y), 0.8, 0, 7); ctx.fill(); });
      return;
    }
    ctx.lineWidth = 0.3;
    for (const k of Object.keys(PATHS)) poly(ctx, PATHS[k]);
    for (const hd of HEADERS) hd.pins.forEach((p) => { const m = MODPIN_LIST.find((q) => q.name.replace('IO', 'GPIO') === p.gpio); if (m) poly(ctx, [[p.x, p.y], [p.x, (p.y + m.y) / 2], [m.x, m.y]]); ctx.beginPath(); ctx.arc(p.x, cy(p.y), 0.85, 0, 7); ctx.fill(); });
    for (const p of MODPIN_LIST) ctx.fillRect(p.x - 0.45, cy(p.y) - 0.45, 0.9, 0.9);
  });
}

// The module's own PCB top: ground copper under the can, and the printed inverted-F antenna at its end.
// Drawn in module coordinates: u along the module (0 at the pad end, 25.5 at the antenna end), v across (0..18).
export function moduleTexture() {
  return mmTexture(MOD.w, MOD.d, 60, (ctx, W, H) => {
    ctx.fillStyle = '#1d4d3a'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#2e6b52'; ctx.fillRect(0.6, 0.9, W - MOD.ant - 1.0, H - 1.8);  // ground pour under the can
    // castellated pads
    ctx.fillStyle = '#d9b46a';
    for (let k = 0; k < 14; k++) { const u = W - MOD.ant - 1.6 - k * 1.27; ctx.fillRect(u - 0.45, 0, 0.9, 0.9); ctx.fillRect(u - 0.45, H - 0.9, 0.9, 0.9); }
    for (let k = 0; k < 10; k++) { const v = H / 2 - 4.5 * 1.27 + k * 1.27; ctx.fillRect(0, v - 0.45, 0.9, 0.9); }
    // antenna: a meandered inverted-F trace in the keep-out area (shape Illustrative)
    const a0 = W - MOD.ant + 0.4;
    ctx.fillStyle = '#163a2c'; ctx.fillRect(W - MOD.ant, 0, MOD.ant, H);
    ctx.strokeStyle = '#d9b46a'; ctx.lineWidth = 0.5; ctx.lineJoin = 'miter';
    ctx.beginPath(); ctx.moveTo(a0, H * 0.25); ctx.lineTo(a0 + 1.2, H * 0.25); ctx.lineTo(a0 + 1.2, 1.2);
    let u = a0 + 1.2, up = true;
    for (let i = 0; i < 4; i++) { ctx.lineTo(u + 1.1, up ? 1.2 : H - 1.2); u += 1.1; up = !up; ctx.lineTo(u, up ? 1.2 : H - 1.2); }
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(a0, H * 0.35); ctx.lineTo(a0 + 1.2, H * 0.35); ctx.stroke(); // the feed
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '0.8px DejaVu Sans, sans-serif'; ctx.textAlign = 'center';
    ctx.save(); ctx.translate(W - MOD.ant / 2, H / 2); ctx.rotate(Math.PI / 2); ctx.fillText('printed antenna', 0, 0); ctx.restore();
  });
}

// Laser-etched shield can lid.
export function canTop() {
  const c = MOD.can;
  return mmTexture(c.len, c.d, 50, (ctx, W, H) => {
    const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#d9dde3'); g.addColorStop(1, '#aeb4bd');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#4b5563'; ctx.textAlign = 'center';
    ctx.font = 'bold 1.5px DejaVu Sans, sans-serif'; ctx.fillText('ESP32-WROOM-32', W / 2, H * 0.36);
    ctx.font = '1.0px DejaVu Sans, sans-serif'; ctx.fillText('ESPRESSIF', W / 2, H * 0.52);
    ctx.fillText('FCC ID: 2AC7Z-ESPWROOM32', W / 2, H * 0.64);
    ctx.strokeStyle = '#4b5563'; ctx.lineWidth = 0.12; ctx.strokeRect(W * 0.4, H * 0.72, W * 0.2, W * 0.2 * 0.6);
  });
}
