// Textures drawn at run time on an HTML canvas, so no image files are needed.
// Each function draws in millimetres: ctx is pre-scaled so that 1 unit = 1 mm.
import * as THREE from 'three';
import { FLOOR, SOC, BOT, DRAM } from '../data/apl.js';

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

// Black package top with printed lines.
export function chipTop(w, h, lines, dark = '#1b1d22', fsMax = 1.3) {
  return mmTexture(w, h, 60, (ctx, W, H) => {
    ctx.fillStyle = dark; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(215,220,230,.8)';
    const fs = Math.min(fsMax, W / 9);
    ctx.font = `${fs}px DejaVu Sans Mono, monospace`;
    lines.forEach((l, i) => ctx.fillText(l, fs * 0.9, fs * 2.1 + i * fs * 1.5));
    ctx.beginPath(); ctx.arc(fs, H - fs, fs * 0.35, 0, 7); ctx.fill();
  });
}

// The processor die's floorplan (Illustrative), with bond pads around the edge.
export function socTexture() {
  return mmTexture(SOC.x, SOC.z, 160, (ctx, W, H) => {
    ctx.fillStyle = '#1a2130'; ctx.fillRect(0, 0, W, H);
    const R = rng(7);
    ctx.fillStyle = 'rgba(160,180,210,.06)';
    for (let i = 0; i < 900; i++) ctx.fillRect(R() * W, R() * H, 0.15 + R() * 0.35, 0.02);
    for (const b of FLOOR) {
      ctx.globalAlpha = 0.85; ctx.fillStyle = b.c; ctx.fillRect(b.x, b.z, b.w, b.h); ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(10,15,25,.9)'; ctx.lineWidth = 0.03; ctx.strokeRect(b.x, b.z, b.w, b.h);
    }
    // bond pads all round
    ctx.fillStyle = '#d4c08a';
    const n = 34;
    for (let i = 0; i < n; i++) {
      const t = 0.25 + i * (W - 0.5) / (n - 1);
      ctx.fillRect(t - 0.05, 0.04, 0.1, 0.14); ctx.fillRect(t - 0.05, H - 0.18, 0.1, 0.14);
      ctx.fillRect(0.04, t - 0.05, 0.14, 0.1); ctx.fillRect(W - 0.18, t - 0.05, 0.14, 0.1);
    }
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.font = '0.3px DejaVu Sans, sans-serif';
    const f = (id) => FLOOR.find((b) => b.id === id);
    const lab = (id, t, dz = 0.42) => { const b = f(id); ctx.fillText(t, b.x + 0.1, b.z + dz); };
    lab('arm', 'ARM1176JZF-S'); lab('gpu', 'PowerVR MBX Lite'); lab('l1', 'L1 16+16 KB'); lab('memc', 'Mobile DDR ctrl');
    lab('video', 'Video · JPEG'); lab('lcd', 'Display'); lab('nand', 'NAND'); lab('io', 'USB · I²S · UART · SPI · I²C');
  });
}

// The DRAM die: four banks of cell arrays, a central strip of row decoders and a pad row (Illustrative layout).
export function dramTexture() {
  return mmTexture(DRAM.x, DRAM.z, 140, (ctx, W, H) => {
    ctx.fillStyle = '#20283a'; ctx.fillRect(0, 0, W, H);
    const bw = (W - 0.9) / 2, bh = (H - 1.1) / 2;
    for (let i = 0; i < 4; i++) {
      const x = 0.3 + (i % 2) * (bw + 0.3), z = 0.3 + Math.floor(i / 2) * (bh + 0.5);
      ctx.fillStyle = '#3b4a6b'; ctx.fillRect(x, z, bw, bh);
      ctx.strokeStyle = 'rgba(200,215,255,.18)'; ctx.lineWidth = 0.015;
      for (let k = 1; k < 16; k++) { ctx.beginPath(); ctx.moveTo(x + k * bw / 16, z); ctx.lineTo(x + k * bw / 16, z + bh); ctx.stroke(); }
      for (let k = 1; k < 8; k++) { ctx.beginPath(); ctx.moveTo(x, z + k * bh / 8); ctx.lineTo(x + bw, z + k * bh / 8); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '0.32px DejaVu Sans, sans-serif';
      ctx.fillText(`Bank ${i}`, x + 0.12, z + 0.4);
    }
    ctx.fillStyle = '#c8a64a';
    for (let i = 0; i < 40; i++) ctx.fillRect(0.4 + i * (W - 0.8) / 40, H / 2 - 0.08, 0.08, 0.16);
  });
}

// Top of the bottom substrate: silver-grey solder mask, fine traces, the ring of PoP landing pads.
export function substrateTexture(ring) {
  return mmTexture(BOT.x, BOT.z, 50, (ctx, W, H) => {
    ctx.fillStyle = '#74777e'; ctx.fillRect(0, 0, W, H);   // silver-grey (the real substrate is green or brown)
    const R = rng(23);
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 0.035;
    for (let i = 0; i < 140; i++) {
      const x = R() * W, y = R() * H, l = 0.6 + R() * 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y); ctx.lineTo(x + l + 0.3, y + (R() < 0.5 ? 0.3 : -0.3)); ctx.stroke();
    }
    ctx.fillStyle = '#d9c48a';
    for (const [x, z] of ring) { ctx.beginPath(); ctx.arc(x + W / 2, z + H / 2, 0.16, 0, 7); ctx.fill(); }
  });
}

// The phone's screen as the GPU sees it: 320 x 480 pixels, a simple home screen (Illustrative).
export function screenTexture(tilesDone = null, tileW = 32, tileH = 16) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 480;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 480); grd.addColorStop(0, '#2b3a55'); grd.addColorStop(1, '#0d1220');
  g.fillStyle = grd; g.fillRect(0, 0, 320, 480);
  const cols = ['#34c759', '#ff9f0a', '#0a84ff', '#ff375f', '#5e5ce6', '#64d2ff', '#ffd60a', '#bf5af2'];
  for (let i = 0; i < 16; i++) {
    const x = 18 + (i % 4) * 76, y = 34 + Math.floor(i / 4) * 92;
    g.fillStyle = cols[i % cols.length]; roundRect(g, x, y, 57, 57, 12); g.fill();
    g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x + 8, y + 64, 41, 5);
  }
  g.fillStyle = 'rgba(200,205,215,.35)'; g.fillRect(0, 400, 320, 80);
  for (let i = 0; i < 4; i++) { g.fillStyle = cols[(i + 3) % cols.length]; roundRect(g, 18 + i * 76, 410, 57, 57, 12); g.fill(); }
  if (tilesDone !== null) {
    const nx = 320 / tileW, ny = 480 / tileH;
    for (let i = tilesDone; i < nx * ny; i++) { g.fillStyle = 'rgba(12,14,20,.86)'; g.fillRect((i % nx) * tileW, Math.floor(i / nx) * tileH, tileW, tileH); }
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1;
    for (let x = 0; x <= 320; x += tileW) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 480); g.stroke(); }
    for (let y = 0; y <= 480; y += tileH) { g.beginPath(); g.moveTo(0, y); g.lineTo(320, y); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
  return t;
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
