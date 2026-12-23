// Textures drawn at run time on an HTML canvas, so no image files are needed.
// Each function draws in millimetres: ctx is pre-scaled so that 1 unit = 1 mm.
import * as THREE from 'three';

let maxAniso = 4;
export function setMaxAnisotropy(a) { maxAniso = Math.min(8, a || 4); }

// A small repeatable random-number generator (the same "random" scatter on every visit).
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

// Black package top with printed lines (used for the Uno's chip).
export function chipTop(w, h, lines, opts = {}) {
  return mmTexture(w, h, opts.ppm || 40, (ctx, W, H) => {
    ctx.fillStyle = opts.dark || '#1b1d22'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(215,220,230,.82)';
    const fs = Math.min(opts.fs || 1.3, W / 9);
    ctx.font = `${fs}px DejaVu Sans Mono, monospace`;
    ctx.textAlign = 'center';
    lines.forEach((l, i) => ctx.fillText(l, W / 2, H / 2 - (lines.length - 1) * fs * 0.75 + fs * 0.35 + i * fs * 1.5));
    if (opts.notch) { ctx.fillStyle = '#0c0d10'; ctx.beginPath(); ctx.arc(opts.notch === 'right' ? W : 0, H / 2, H * 0.12, 0, 7); ctx.fill(); }
  });
}
