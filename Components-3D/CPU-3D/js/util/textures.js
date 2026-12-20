// Textures drawn at run time on an HTML canvas, so no image files are needed.
// Each function draws in millimetres: ctx is pre-scaled so that 1 unit = 1 mm.
import * as THREE from 'three';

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

// ---------- CPU die floorplan (circuit side) ----------
// Drawn from FLOOR in data/tgl.js, so the package level and the die level agree.
import { FLOOR, RING, DIE_W, DIE_H } from '../data/tgl.js';

// Inner detail of one block, drawn in block-local millimetres (w x h).
export function drawBlockDetail(ctx, b, w, h, fusing) {
  ctx.fillStyle = b.color; ctx.fillRect(0, 0, w, h);
  if (b.info === 'core') {
    // Illustrative: L2 strip on the side facing the L3, then front end, out-of-order, execution, L1.
    const top = b.z0 < 5;
    const l2y = top ? h - 0.95 : 0.05;
    ctx.fillStyle = '#e6b25c'; ctx.fillRect(0.06, l2y, w - 0.12, 0.9);
    ctx.strokeStyle = 'rgba(80,50,10,.45)'; ctx.lineWidth = 0.015;
    for (let x = 0.1; x < w - 0.1; x += 0.12) { ctx.beginPath(); ctx.moveTo(x, l2y); ctx.lineTo(x, l2y + 0.9); ctx.stroke(); }
    const y0 = top ? 0.08 : 1.0, hh = h - 1.08;
    const r = (x, y, ww, hh2, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, ww, hh2); };
    r(0.08, y0, w * 0.45, hh * 0.3, '#b97824');           // front end
    r(0.08, y0 + hh * 0.33, w * 0.45, hh * 0.3, '#a86a1f'); // out-of-order engine
    r(w * 0.55, y0, w * 0.42, hh * 0.63, '#d4953a');        // execution units
    r(0.08, y0 + hh * 0.66, w * 0.45, hh * 0.31, '#7fb8d8'); // L1 data
    r(w * 0.55, y0 + hh * 0.66, w * 0.42, hh * 0.31, '#93c4dc'); // L1 instruction
  } else if (b.info === 'l3') {
    const on = w * (fusing.l3MB / 12);
    ctx.fillStyle = '#123444'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = b.color; ctx.fillRect(0, 0, on, h);
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 0.012;
    for (let x = 0; x < w; x += 0.1) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 0.1) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  } else if (b.info === 'gpu') {
    ctx.fillStyle = '#4a3480'; ctx.fillRect(w * 0.04, h * 0.8, w * 0.92, h * 0.17); // fixed-function and L3 of the GPU
    gpuSubslices(fusing).forEach((ss) => {
      ctx.fillStyle = ss.off ? '#211a33' : '#5a3f99'; ctx.fillRect(ss.x, ss.y, ss.w, ss.h);
      for (const e of ss.eus) { ctx.fillStyle = ss.off ? '#2c2443' : '#a58bea'; ctx.fillRect(e.x, e.y, e.w, e.h); }
    });
  } else if (b.info === 'phy') {
    ctx.fillStyle = '#6f8396';
    for (let y = 0.1; y < h; y += 0.22) ctx.fillRect(0.05, y, w - 0.1, 0.12);
  } else {
    const R = rng(b.id.length * 97 + Math.round(b.x0 * 10));
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    for (let i = 0; i < 40; i++) ctx.fillRect(R() * w, R() * h, 0.1 + R() * w * 0.3, 0.05 + R() * 0.2);
  }
  ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 0.03; ctx.strokeRect(0, 0, w, h);
}

// The graphics block: 6 sub-slices x 16 EUs, in block-local mm. One is fused off in the i5.
export function gpuSubslices(fusing, b = FLOOR.find((f) => f.id === 'gpu')) {
  const w = b.x1 - b.x0, h = b.z1 - b.z0;
  const out = [];
  for (let s = 0; s < 6; s++) {
    const sw = (w * 0.92 - 0.1) / 3, sh = (h * 0.74 - 0.1) / 2;
    const x = w * 0.04 + (s % 3) * (sw + 0.05), y = h * 0.03 + Math.floor(s / 3) * (sh + 0.1);
    const eus = [];
    for (let i = 0; i < 16; i++) {
      const ew = (sw - 0.25) / 4, eh = (sh - 0.25) / 4;
      eus.push({ x: x + 0.1 + (i % 4) * (ew + 0.017), y: y + 0.1 + Math.floor(i / 4) * (eh + 0.017), w: ew * 0.9, h: eh * 0.9 });
    }
    out.push({ x, y, w: sw, h: sh, eus, off: fusing.subslices < 6 && s === 5 });
  }
  return out;
}

export function blockTexture(b, fusing) {
  const w = b.x1 - b.x0, h = b.z1 - b.z0;
  return mmTexture(w, h, 120, (ctx) => drawBlockDetail(ctx, b, w, h, fusing));
}

// Whole die face, for the package level.
export function floorplanTexture(fusing) {
  return mmTexture(DIE_W, DIE_H, 90, (ctx, W, H) => {
    ctx.fillStyle = '#1a222c'; ctx.fillRect(0, 0, W, H);
    for (const b of FLOOR) {
      ctx.save(); ctx.translate(b.x0, b.z0);
      drawBlockDetail(ctx, b, b.x1 - b.x0, b.z1 - b.z0, fusing);
      ctx.restore();
    }
    ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 0.05;
    for (const d of [RING.outer, RING.inner]) ctx.strokeRect(RING.x0, RING.zc - d, RING.x1 - RING.x0, 2 * d);
  });
}

// ---------- Substrate artwork ----------
export function substrateTopTexture(pkg, dies) {
  return mmTexture(pkg.x, pkg.z, 40, (ctx, W, H) => {
    ctx.fillStyle = '#2d5a44'; ctx.fillRect(0, 0, W, H);
    const R = rng(7);
    ctx.fillStyle = 'rgba(255,255,255,.04)';
    for (let i = 0; i < 900; i++) ctx.fillRect(R() * W, R() * H, 0.6, 0.04);
    for (const d of Object.values(dies)) {
      const x = W / 2 + d.cx - d.x / 2, y = H / 2 + d.cz - d.z / 2;
      ctx.fillStyle = '#1d3d2f'; ctx.fillRect(x - 0.5, y - 0.5, d.x + 1, d.z + 1);
      ctx.fillStyle = '#c9a85a';
      for (let px = x + 0.15; px < x + d.x; px += 0.3) for (let pz = y + 0.15; pz < y + d.z; pz += 0.3) ctx.fillRect(px - 0.05, pz - 0.05, 0.1, 0.1);
    }
    ctx.strokeStyle = '#c9a85a'; ctx.lineWidth = 0.2; ctx.strokeRect(0.5, 0.5, W - 1, H - 1);
    ctx.beginPath(); ctx.moveTo(0.5, 2.5); ctx.lineTo(2.5, 0.5); ctx.stroke(); // pin-1 corner mark
  });
}

export function layerTexture(pkg, kind) {
  return mmTexture(pkg.x, pkg.z, 24, (ctx, W, H) => {
    const R = rng(kind === 'core' ? 3 : 11);
    if (kind === 'core') {
      ctx.fillStyle = '#7a5a33'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,230,180,.12)'; ctx.lineWidth = 0.06;
      for (let x = 0; x < W; x += 0.5) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 0.5) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ctx.fillStyle = '#d9b26a';
      for (let i = 0; i < 700; i++) { ctx.beginPath(); ctx.arc(1 + R() * (W - 2), 1 + R() * (H - 2), 0.12, 0, 7); ctx.fill(); }
    } else {
      ctx.fillStyle = '#3e2c1c'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#d39a4f'; ctx.lineWidth = 0.08; ctx.lineCap = 'round';
      for (let i = 0; i < 520; i++) {
        let x = 1 + R() * (W - 2), y = 1 + R() * (H - 2);
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let k = 0; k < 3; k++) { if (R() < 0.5) x += (R() - 0.5) * 6; else y += (R() - 0.5) * 4; ctx.lineTo(Math.max(0.5, Math.min(W - 0.5, x)), Math.max(0.5, Math.min(H - 0.5, y))); }
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(211,154,79,.55)';
      ctx.fillRect(W * 0.08, H * 0.15, W * 0.36, H * 0.7); // a power plane area
    }
  });
}
