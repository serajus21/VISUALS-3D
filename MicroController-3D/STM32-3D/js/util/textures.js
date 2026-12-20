// Textures drawn at run time on an HTML canvas, so no image files are needed.
// Each function draws in millimetres: ctx is pre-scaled so that 1 unit = 1 mm.
import * as THREE from 'three';
import { BOARD, HEADERS, COMP, SWD, BOOT, PATHS, PKG, LQFP, pinKind, KIND_COL, pinName } from '../data/bluepill.js';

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

// Black package top with printed lines and a pin-1 dot.
export function chipTop(w, h, lines, opts = {}) {
  return mmTexture(w, h, opts.ppm || 60, (ctx, W, H) => {
    ctx.fillStyle = opts.dark || '#1b1d22'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(215,220,230,.85)';
    const fs = Math.min(opts.fs || 0.8, W / 9);
    ctx.textAlign = 'center';
    lines.forEach((l, i) => { ctx.font = `${i === 0 && opts.logo ? 'bold ' : ''}${fs}px DejaVu Sans, sans-serif`; ctx.fillText(l, W / 2, H / 2 - (lines.length - 1) * fs * 0.75 + fs * 0.35 + i * fs * 1.5); });
    if (opts.dot !== false) { ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.beginPath(); ctx.arc(opts.dotX ?? 0.9, opts.dotY ?? 0.9, 0.32, 0, 7); ctx.fill(); }
  });
}

const cy = (by) => BOARD.h - by;

// The 48 pad centres of the LQFP footprint, in board mm. The chip is turned 45° on the board.
// Package coordinates: pin 1 at the top of the left side, counter-clockwise (left side top→bottom, bottom side
// left→right, right side bottom→top, top side right→left), as in the datasheet's figure 8.
export function lqfpLocal(i, r = PKG.span / 2 - 0.5) {
  const side = Math.floor(i / 12), k = i % 12, o = (k - 5.5) * PKG.pitch;
  // u to the right, v up (datasheet drawing)
  return [[-r, -o], [o, -r], [r, o], [-o, r]][side];
}
export const CHIP_ROT = Math.PI / 4;
export function lqfpPad(i) {
  const [u, v] = lqfpLocal(i), c = Math.cos(CHIP_ROT), s = Math.sin(CHIP_ROT);
  return [COMP.chip.bx + u * c - v * s, COMP.chip.by + u * s + v * c];
}

const line = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, cy(y)) : ctx.moveTo(x, cy(y)))); ctx.stroke(); };

// The top of the board: blue solder mask, white silkscreen, tinned pads.
// names: 'port' (PA9 ...) or 'fn' (TX1 ...).
export function maskTexture(names) {
  return mmTexture(BOARD.w, BOARD.h, 40, (ctx, W, H) => {
    ctx.fillStyle = '#1a55a8'; ctx.fillRect(0, 0, W, H);
    // copper beneath the mask shows as faintly lighter lines
    ctx.strokeStyle = 'rgba(130,185,245,.25)'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [k, pts] of Object.entries(PATHS)) { ctx.lineWidth = /v33|vbus|v5/.test(k) ? 0.6 : 0.25; line(ctx, pts); }
    const pad = (x, y, r = 0.8) => { ctx.fillStyle = '#c9ccd2'; ctx.beginPath(); ctx.arc(x, cy(y), r, 0, 7); ctx.fill(); ctx.fillStyle = '#20262e'; ctx.beginPath(); ctx.arc(x, cy(y), r * 0.5, 0, 7); ctx.fill(); };
    for (const hd of HEADERS) hd.pins.forEach((p) => pad(p.x, p.y));
    for (const [, y] of SWD.pins) pad(SWD.bx, y);
    for (const b of [BOOT.b0, BOOT.b1]) for (const y of BOOT.ys) pad(b.bx, y, 0.7);
    // LQFP pads, turned 45°
    ctx.fillStyle = '#c9ccd2';
    for (let i = 0; i < 48; i++) { const [x, y] = lqfpPad(i); const side = Math.floor(i / 12); ctx.save(); ctx.translate(x, cy(y)); ctx.rotate(-CHIP_ROT - (side % 2 ? Math.PI / 2 : 0)); ctx.fillRect(-0.75, -0.14, 1.5, 0.28); ctx.restore(); }
    // silkscreen
    ctx.fillStyle = '#f1f5fb'; ctx.strokeStyle = '#f1f5fb';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const hd of HEADERS) {
      ctx.font = 'bold 0.95px DejaVu Sans, sans-serif';
      hd.pins.forEach((p) => {
        const txt = pinName(p, names).replace(/^P(?=[ABC]\d)/, names === 'port' ? '' : 'P');
        ctx.save(); ctx.translate(p.x, cy(p.y + hd.labelDy)); ctx.rotate(-Math.PI / 2);
        ctx.textAlign = hd.labelDy < 0 ? 'left' : 'right'; ctx.fillText(txt, 0, 0); ctx.restore();
      });
    }
    ctx.font = '0.9px DejaVu Sans, sans-serif';
    SWD.pins.forEach(([n, y]) => ctx.fillText(n, SWD.bx - 2.4, cy(y)));
    ctx.font = 'bold 0.85px DejaVu Sans, sans-serif';
    for (const b of [BOOT.b0, BOOT.b1]) { ctx.fillText(b.label, b.bx, cy(BOOT.ys[0] + 1.7)); }
    ctx.fillText('1', BOOT.b0.bx - 1.3, cy(BOOT.ys[0])); ctx.fillText('0', BOOT.b0.bx - 1.3, cy(BOOT.ys[2]));
    ctx.fillText('RESET', COMP.reset.bx, cy(COMP.reset.by - 2.5));
    ctx.fillText('PWR', COMP.ledPwr.bx, cy(COMP.ledPwr.by + 1.4)); ctx.fillText('PC13', COMP.ledPc13.bx, cy(COMP.ledPc13.by - 1.4));
    ctx.fillText('R10', COMP.r10.bx, cy(COMP.r10.by - 1.2));
    ctx.font = 'italic bold 1.5px DejaVu Serif, serif';
    ctx.save(); ctx.translate(48.4, cy(11.43)); ctx.rotate(-Math.PI / 2); ctx.fillText('STM32', 0, 0); ctx.restore();
    // chip outline (turned 45°) with its pin-1 mark
    ctx.save(); ctx.translate(COMP.chip.bx, cy(COMP.chip.by)); ctx.rotate(-CHIP_ROT); ctx.lineWidth = 0.15; ctx.strokeRect(-5.2, -5.2, 10.4, 10.4); ctx.beginPath(); ctx.arc(-4.4, -4.4, 0.35, 0, 7); ctx.fill(); ctx.restore();
    // footprints of the small parts
    ctx.fillStyle = '#c9ccd2';
    const small = [...COMP.caps, [COMP.r10.bx, COMP.r10.by], [COMP.ledPwr.bx, COMP.ledPwr.by], [COMP.ledPc13.bx, COMP.ledPc13.by], [COMP.rPwr.bx, COMP.rPwr.by], [COMP.rPc13.bx, COMP.rPc13.by]];
    for (const [x, y] of small) { ctx.fillRect(x - 1.1, cy(y) - 0.45, 0.7, 0.9); ctx.fillRect(x + 0.4, cy(y) - 0.45, 0.7, 0.9); }
  });
}

// A copper layer: traces on a transparent background, so the layers below show through when exploded.
export function copperTexture(which) {
  return mmTexture(BOARD.w, BOARD.h, 20, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = '#d6894a'; ctx.fillStyle = '#d6894a'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const holes = [...HEADERS.flatMap((h) => h.pins.map((p) => [p.x, p.y])), ...SWD.pins.map(([, y]) => [SWD.bx, y]), ...[BOOT.b0, BOOT.b1].flatMap((b) => BOOT.ys.map((y) => [b.bx, y]))];
    if (which === 'bottom') {
      ctx.globalAlpha = 0.9; ctx.fillRect(0.6, 0.6, W - 1.2, H - 1.2);
      ctx.globalCompositeOperation = 'destination-out';
      for (const [x, y] of holes) { ctx.beginPath(); ctx.arc(x, cy(y), 1.1, 0, 7); ctx.fill(); }
      ctx.lineWidth = 0.6; line(ctx, [[4, 7], [20, 4.8]]); line(ctx, [[36, 18], [50, 17]]);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      for (const [x, y] of holes) { ctx.beginPath(); ctx.arc(x, cy(y), 0.8, 0, 7); ctx.fill(); }
      return;
    }
    for (const [k, pts] of Object.entries(PATHS)) { ctx.lineWidth = /v33|vbus|v5/.test(k) ? 0.6 : 0.25; line(ctx, pts); }
    for (const [x, y] of holes) { ctx.beginPath(); ctx.arc(x, cy(y), 0.85, 0, 7); ctx.fill(); }
    for (let i = 0; i < 48; i++) { const [x, y] = lqfpPad(i); ctx.beginPath(); ctx.arc(x, cy(y), 0.18, 0, 7); ctx.fill(); }
  });
}

// The pinout drawing of the LQFP48, as in the datasheet: the package square with all 48 names around it.
// hl: a set of pin indices (0-based) to highlight; the others are dimmed.
export function pinoutTexture(size, hl = null) {
  return mmTexture(size, size, 90, (ctx, W) => {
    ctx.fillStyle = '#0b1322'; ctx.fillRect(0, 0, W, W);
    const c = W / 2, bodyHalf = W * 0.2, s = (W * 0.4) / 13;
    ctx.fillStyle = '#1b1d22'; ctx.fillRect(c - bodyHalf, c - bodyHalf, bodyHalf * 2, bodyHalf * 2);
    ctx.fillStyle = 'rgba(220,225,235,.85)'; ctx.font = `bold ${W * 0.03}px DejaVu Sans`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('LQFP48', c, c - W * 0.02); ctx.font = `${W * 0.022}px DejaVu Sans`; ctx.fillText('top view', c, c + W * 0.025);
    ctx.beginPath(); ctx.arc(c - bodyHalf + W * 0.025, c - bodyHalf + W * 0.025, W * 0.008, 0, 7); ctx.fill();
    const fs = W * 0.021;
    for (let i = 0; i < 48; i++) {
      const name = LQFP[i], kind = pinKind(name), side = Math.floor(i / 12), k = i % 12;
      const o = (k - 5.5) * s * 0.98;
      const dim = hl && !hl.has(i);
      ctx.globalAlpha = dim ? 0.22 : 1;
      ctx.fillStyle = KIND_COL[kind];
      const L = W * 0.035, T = s * 0.45, g = fs * 0.4, B = bodyHalf;
      ctx.font = `${fs}px DejaVu Sans Mono, monospace`;
      const label = side === 0 || side === 1 ? `${name} ${i + 1}` : `${i + 1} ${name}`;
      if (side === 0) { ctx.fillRect(c - B - L, c + o - T / 2, L, T); ctx.textAlign = 'right'; ctx.fillText(label, c - B - L - g, c + o); }
      else if (side === 2) { ctx.fillRect(c + B, c - o - T / 2, L, T); ctx.textAlign = 'left'; ctx.fillText(label, c + B + L + g, c - o); }
      else {
        const x = side === 1 ? c + o : c - o;
        ctx.fillRect(x - T / 2, side === 1 ? c + B : c - B - L, T, L);
        ctx.save(); ctx.translate(x, side === 1 ? c + B + L + g : c - B - L - g); ctx.rotate(-Math.PI / 2);
        ctx.textAlign = side === 1 ? 'right' : 'left'; ctx.fillText(label, 0, 0); ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  });
}

// Holes of a strip of black header plastic, seen from above.
export function headerTop(n, pitch = 2.54) {
  return mmTexture(n * pitch, pitch, 40, (ctx) => {
    ctx.fillStyle = '#16171a'; ctx.fillRect(0, 0, n * pitch, pitch);
    for (let i = 0; i < n; i++) { ctx.strokeStyle = '#2a2c31'; ctx.lineWidth = 0.08; ctx.strokeRect(i * pitch + 0.15, 0.15, pitch - 0.3, pitch - 0.3); }
  });
}

export { pinName };
