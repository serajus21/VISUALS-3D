// Textures drawn at run time on an HTML canvas, so no image files are needed.
// Each function draws in millimetres: ctx is pre-scaled so that 1 unit = 1 mm.
import * as THREE from 'three';
import { BOARD, HEADERS, CHIP, HOLES, SILK, ICSP1, ICSP2, pinName } from '../data/uno.js';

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

// Black package top with printed lines, a pin-1 dot and (optionally) a notch.
export function chipTop(w, h, lines, opts = {}) {
  return mmTexture(w, h, opts.ppm || 40, (ctx, W, H) => {
    ctx.fillStyle = opts.dark || '#1b1d22'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(215,220,230,.82)';
    const fs = Math.min(opts.fs || 1.3, W / 9);
    ctx.font = `${fs}px DejaVu Sans Mono, monospace`;
    ctx.textAlign = opts.center ? 'center' : 'left';
    const x0 = opts.center ? W / 2 : fs * 0.9;
    const y0 = opts.center ? H / 2 - (lines.length - 1) * fs * 0.75 + fs * 0.35 : fs * 2.1;
    lines.forEach((l, i) => ctx.fillText(l, x0, y0 + i * fs * 1.5));
    if (opts.notch) { ctx.fillStyle = '#0c0d10'; ctx.beginPath(); ctx.arc(opts.notch === 'right' ? W : 0, H / 2, H * 0.12, 0, 7); ctx.fill(); }
    if (opts.dot !== false) { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.beginPath(); ctx.arc(opts.dotX ?? fs, opts.dotY ?? H - fs, fs * 0.38, 0, 7); ctx.fill(); }
  });
}

// Board coordinates: bx, by in mm from the board's lower-left corner (USB at left, digital header at top).
// Canvas y runs downwards, so canvas y = BOARD.h - by.
const cy = (by) => BOARD.h - by;

// The top of the board: blue solder mask, white silkscreen, tinned pads and holes.
// names: 'arduino' (D13, A0 ...) or 'port' (PB5, PC0 ...).
export function maskTexture(names, smd = false) {
  return mmTexture(BOARD.w, BOARD.h, 34, (ctx, W, H) => {
    // the mask is a thin green-blue lacquer; copper traces beneath show as slightly lighter lines
    ctx.fillStyle = '#145c9e'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(120,180,240,.22)'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const t of SILK.traceHints) { ctx.lineWidth = t.w; ctx.beginPath(); t.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, cy(y)) : ctx.moveTo(x, cy(y)))); ctx.stroke(); }
    // board outline: the Uno has one bevelled corner by the digital header's end
    // tinned pads for every header pin and the chip socket
    const pad = (x, y, r = 0.85) => { ctx.fillStyle = '#c9ccd2'; ctx.beginPath(); ctx.arc(x, cy(y), r, 0, 7); ctx.fill(); ctx.fillStyle = '#20262e'; ctx.beginPath(); ctx.arc(x, cy(y), r * 0.5, 0, 7); ctx.fill(); };
    for (const hd of HEADERS) hd.pins.forEach((p) => pad(p.x, p.y));
    if (!smd) CHIP.pins.forEach((p) => pad(p.x, p.y, 0.8));
    // mounting holes
    for (const [x, y] of HOLES) { ctx.fillStyle = '#c9ccd2'; ctx.beginPath(); ctx.arc(x, cy(y), 2.4, 0, 7); ctx.fill(); ctx.fillStyle = '#0b1220'; ctx.beginPath(); ctx.arc(x, cy(y), 1.6, 0, 7); ctx.fill(); }
    // silkscreen
    ctx.fillStyle = '#f1f5fb'; ctx.strokeStyle = '#f1f5fb';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const hd of HEADERS) {
      ctx.font = `bold 1.25px DejaVu Sans, sans-serif`;
      hd.pins.forEach((p) => {
        const txt = names === 'port' ? (p.port || p.label) : p.label;
        ctx.save(); ctx.translate(p.x, cy(p.y + hd.labelDy)); ctx.rotate(-Math.PI / 2);
        ctx.textAlign = hd.labelDy < 0 ? 'right' : 'left'; ctx.fillText(txt, 0, 0); ctx.restore();
      });
      ctx.lineWidth = 0.18; ctx.strokeRect(hd.x0 - 1.4, cy(hd.y + 1.4), hd.n * 2.54 + 0.3, 2.8);
    }
    for (const s of SILK.texts) {
      ctx.font = `${s.bold ? 'bold ' : ''}${s.fs}px ${s.serif ? 'DejaVu Serif' : 'DejaVu Sans'}, sans-serif`;
      ctx.save(); ctx.translate(s.x, cy(s.y)); if (s.rot) ctx.rotate(s.rot); ctx.fillText(s.t, 0, 0); ctx.restore();
    }
    // chip outline with its notch on the pin-1 end
    ctx.lineWidth = 0.22;
    const xs = CHIP.pins.map((p) => p.x), ys = CHIP.pins.map((p) => p.y);
    const x0 = Math.min(...xs) - 2.2, x1 = Math.max(...xs) + 2.2, y0 = Math.min(...ys) - 1.6, y1 = Math.max(...ys) + 1.6;
    if (smd) { const q = CHIP.tqfp; ctx.strokeRect(CHIP.cx - q.x / 2 - 1.6, cy(CHIP.cy + q.z / 2 + 1.6), q.x + 3.2, q.z + 3.2); } else ctx.strokeRect(x0, cy(y1), x1 - x0, y1 - y0);
    if (!smd) { ctx.beginPath(); ctx.arc(x1, cy((y0 + y1) / 2), 1.0, Math.PI / 2, Math.PI * 1.5); ctx.stroke(); } // notch: pin 1 end
    // ICSP pads
    for (const g of [ICSP1, ICSP2]) for (const x of g.xs) for (const y of g.ys) pad(x, y, 0.8);
    // a sprinkling of 0603 resistor and capacitor footprints (positions Illustrative)
    ctx.fillStyle = '#c9ccd2';
    for (const [x, y, rot] of SILK.smallPads) { ctx.save(); ctx.translate(x, cy(y)); ctx.rotate(rot); ctx.fillRect(-1.1, -0.45, 0.7, 0.9); ctx.fillRect(0.4, -0.45, 0.7, 0.9); ctx.restore(); }
  });
}

// A copper layer: traces on a transparent background, so the layers below show through when exploded.
export function copperTexture(which) {
  return mmTexture(BOARD.w, BOARD.h, 20, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = '#d6894a'; ctx.fillStyle = '#d6894a'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (which === 'bottom') {
      // the bottom is mostly a ground pour, with gaps around the through-holes and a few traces
      ctx.globalAlpha = 0.9; ctx.fillRect(1, 1, W - 2, H - 2);
      ctx.globalCompositeOperation = 'destination-out';
      for (const t of SILK.bottomCuts) { ctx.lineWidth = t.w; ctx.beginPath(); t.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, cy(y)) : ctx.moveTo(x, cy(y)))); ctx.stroke(); }
      for (const hd of HEADERS) hd.pins.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, cy(p.y), 1.1, 0, 7); ctx.fill(); });
      CHIP.pins.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, cy(p.y), 1.1, 0, 7); ctx.fill(); });
      for (const [x, y] of HOLES) { ctx.beginPath(); ctx.arc(x, cy(y), 2.6, 0, 7); ctx.fill(); }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      for (const hd of HEADERS) hd.pins.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, cy(p.y), 0.8, 0, 7); ctx.fill(); });
      CHIP.pins.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, cy(p.y), 0.8, 0, 7); ctx.fill(); });
      return;
    }
    for (const t of SILK.traceHints) { ctx.lineWidth = t.w; ctx.beginPath(); t.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, cy(y)) : ctx.moveTo(x, cy(y)))); ctx.stroke(); }
    for (const hd of HEADERS) hd.pins.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, cy(p.y), 0.85, 0, 7); ctx.fill(); });
    CHIP.pins.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, cy(p.y), 0.8, 0, 7); ctx.fill(); });
    for (const [x, y, rot] of SILK.smallPads) { ctx.save(); ctx.translate(x, cy(y)); ctx.rotate(rot); ctx.fillRect(-1.1, -0.45, 0.7, 0.9); ctx.fillRect(0.4, -0.45, 0.7, 0.9); ctx.restore(); }
  });
}

// The holes in a female header, seen from above.
export function headerTop(n) {
  return mmTexture(n * 2.54, 2.54, 40, (ctx, W, H) => {
    ctx.fillStyle = '#16171a'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < n; i++) { ctx.fillStyle = '#050506'; ctx.fillRect(i * 2.54 + 0.82, 0.82, 0.9, 0.9); ctx.strokeStyle = '#2a2c31'; ctx.lineWidth = 0.08; ctx.strokeRect(i * 2.54 + 0.15, 0.15, 2.24, 2.24); }
  });
}

export { pinName };
