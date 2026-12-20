// Textures drawn at run time on an HTML canvas, so no image files are needed.
// Each function draws in millimetres: ctx is pre-scaled so that 1 unit = 1 mm.
import * as THREE from 'three';
import { FLOOR, DIE, BOARD, PKG, GDDR, CPUPKG } from '../data/gp108.js';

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

// ---------- GP108 die face (circuit side), from FLOOR. Illustrative placement. ----------
export function floorplanTexture() {
  return mmTexture(DIE.x, DIE.z, 220, (ctx) => {
    ctx.fillStyle = '#1b2230'; ctx.fillRect(0, 0, DIE.x, DIE.z);
    const R = rng(7);
    for (const b of FLOOR) {
      const w = b.x1 - b.x0, h = b.z1 - b.z0;
      ctx.fillStyle = b.color; ctx.fillRect(b.x0, b.z0, w, h);
      if (b.id.startsWith('sm')) {
        // 4 partitions, each: register file (lighter), 32 lanes (grid), plus a shared-memory strip.
        for (let p = 0; p < 4; p++) {
          const px = b.x0 + 0.06 + p * (w - 0.12) / 4, pw = (w - 0.12) / 4 - 0.05;
          ctx.fillStyle = '#7fd6a0'; ctx.fillRect(px, b.z0 + 0.08, pw, h * 0.3);
          ctx.fillStyle = '#1f7a46';
          for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) ctx.fillRect(px + 0.02 + c * pw / 4, b.z0 + 0.12 + h * 0.3 + r * h * 0.06, pw / 4 - 0.04, h * 0.045);
        }
        ctx.fillStyle = '#3fbfa0'; ctx.fillRect(b.x0 + 0.06, b.z1 - h * 0.13, w - 0.12, h * 0.1);
      } else if (b.id.startsWith('l2')) {
        ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 0.01;
        for (let x = b.x0; x < b.x1; x += 0.08) { ctx.beginPath(); ctx.moveTo(x, b.z0); ctx.lineTo(x, b.z1); ctx.stroke(); }
        for (let z = b.z0; z < b.z1; z += 0.08) { ctx.beginPath(); ctx.moveTo(b.x0, z); ctx.lineTo(b.x1, z); ctx.stroke(); }
      } else {
        for (let i = 0; i < 40; i++) {
          ctx.fillStyle = `rgba(255,255,255,${0.05 + R() * 0.1})`;
          ctx.fillRect(b.x0 + R() * w * 0.9, b.z0 + R() * h * 0.9, w * 0.1 * R() + 0.03, h * 0.08 * R() + 0.03);
        }
      }
    }
  });
}

// ---------- Motherboard top: copper pours, traces, silkscreen. ----------
export function boardTexture() {
  const W = BOARD.x1 - BOARD.x0, H = BOARD.z1 - BOARD.z0;
  return mmTexture(W, H, 14, (ctx) => {
    const X = (x) => x - BOARD.x0, Z = (z) => z - BOARD.z0;
    ctx.fillStyle = '#1f4a36'; ctx.fillRect(0, 0, W, H);
    const R = rng(3);
    ctx.strokeStyle = 'rgba(120,180,140,.18)'; ctx.lineWidth = 0.25;
    for (let i = 0; i < 70; i++) {
      const y = R() * H, x = R() * W, l = 5 + R() * 20;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y); ctx.lineTo(x + l + 3, y + (R() < 0.5 ? 3 : -3)); ctx.stroke();
    }
    // Footprints (pads) under the GPU, memory and CPU.
    const pads = (cx, cz, w, h, pitch, col) => {
      ctx.fillStyle = col;
      for (let x = cx - w / 2 + pitch / 2; x < cx + w / 2; x += pitch) for (let z = cz - h / 2 + pitch / 2; z < cz + h / 2; z += pitch) {
        ctx.beginPath(); ctx.arc(X(x), Z(z), pitch * 0.28, 0, 7); ctx.fill();
      }
    };
    pads(PKG.cx, PKG.cz, PKG.x - 1, PKG.z - 1, 0.8, 'rgba(214,190,120,.55)');
    for (const cz of GDDR.cz) pads(GDDR.cx, cz, GDDR.x - 2, GDDR.z - 3, 0.8, 'rgba(214,190,120,.5)');
    pads(CPUPKG.cx, CPUPKG.cz, CPUPKG.x - 1, CPUPKG.z - 1, 0.65, 'rgba(214,190,120,.35)');
    // Silkscreen outlines and names.
    ctx.strokeStyle = 'rgba(235,240,245,.65)'; ctx.lineWidth = 0.25;
    ctx.strokeRect(X(PKG.cx - PKG.x / 2 - 0.8), Z(PKG.cz - PKG.z / 2 - 0.8), PKG.x + 1.6, PKG.z + 1.6);
    for (const cz of GDDR.cz) ctx.strokeRect(X(GDDR.cx - GDDR.x / 2 - 0.6), Z(cz - GDDR.z / 2 - 0.6), GDDR.x + 1.2, GDDR.z + 1.2);
    ctx.fillStyle = 'rgba(235,240,245,.7)'; ctx.font = '2.2px DejaVu Sans, sans-serif';
    ctx.fillText('U_GPU1', X(PKG.cx - PKG.x / 2), Z(PKG.cz + PKG.z / 2 + 3));
    ctx.fillText('U_VRAM1', X(GDDR.cx - GDDR.x / 2), Z(GDDR.cz[0] - GDDR.z / 2 - 1.5));
    ctx.fillText('U_VRAM2', X(GDDR.cx - GDDR.x / 2), Z(GDDR.cz[1] + GDDR.z / 2 + 3));
    ctx.fillText('U_CPU1', X(CPUPKG.cx - CPUPKG.x / 2), Z(CPUPKG.cz + CPUPKG.z / 2 + 3));
  });
}

// ---------- Package substrate top: bump field and solder-mask. ----------
export function substrateTexture(isBottom = false) {
  return mmTexture(PKG.x, PKG.z, 30, (ctx, W, H) => {
    ctx.fillStyle = isBottom ? '#24503d' : '#2a5a45'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(140,200,160,.2)'; ctx.lineWidth = 0.05;
    const R = rng(isBottom ? 9 : 5);
    for (let i = 0; i < 160; i++) {
      const a = R() * Math.PI * 2, r0 = 4.5, r1 = 6 + R() * 5;
      ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0); ctx.lineTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1); ctx.stroke();
    }
    if (!isBottom) {
      ctx.fillStyle = '#c2a46a';
      for (let x = W / 2 - DIE.x / 2 + 0.15; x < W / 2 + DIE.x / 2; x += 0.3) for (let z = H / 2 - DIE.z / 2 + 0.15; z < H / 2 + DIE.z / 2; z += 0.3) {
        ctx.beginPath(); ctx.arc(x, z, 0.07, 0, 7); ctx.fill();
      }
    }
  });
}
