// Textures drawn at run time on an HTML canvas, so no image files are needed.
// Each function draws in millimetres: ctx is pre-scaled so that 1 unit = 1 mm.
import * as THREE from 'three';
import { FLOOR, DIE, PKG, LID } from '../data/m1.js';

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
  return mmTexture(w, h, 40, (ctx, W, H) => {
    ctx.fillStyle = dark; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(215,220,230,.8)';
    const fs = Math.min(fsMax, W / 9);
    ctx.font = `${fs}px DejaVu Sans Mono, monospace`;
    lines.forEach((l, i) => ctx.fillText(l, fs * 0.9, fs * 2.1 + i * fs * 1.5));
    ctx.beginPath(); ctx.arc(fs, H - fs, fs * 0.35, 0, 7); ctx.fill();
  });
}

// The die floorplan, as an infrared camera sees it through the back of the silicon.
// gpuCores = 8 or 7 (the seventh-core version greys one core out).
export function dieFloorTexture(gpuCores, highlight = null) {
  return mmTexture(DIE.x, DIE.z, 110, (ctx, W, H) => {
    ctx.fillStyle = '#1a2130'; ctx.fillRect(0, 0, W, H);
    const R = rng(5);
    // faint "standard cell" texture everywhere
    ctx.fillStyle = 'rgba(160,180,210,.05)';
    for (let i = 0; i < 1400; i++) ctx.fillRect(R() * W, R() * H, 0.25 + R() * 0.5, 0.03);
    for (const b of FLOOR) {
      ctx.globalAlpha = highlight && highlight !== b.id ? 0.35 : 0.9;
      ctx.fillStyle = b.c; ctx.fillRect(b.x, b.z, b.w, b.h);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(10,15,25,.9)'; ctx.lineWidth = 0.05; ctx.strokeRect(b.x, b.z, b.w, b.h);
    }
    const f = (id) => FLOOR.find((b) => b.id === id);
    // four Firestorm cores (2 x 2), each with its L1 strip
    const p = f('pclu');
    for (let i = 0; i < 4; i++) {
      const x = p.x + 0.12 + (i % 2) * (p.w / 2), z = p.z + 0.12 + Math.floor(i / 2) * (p.h / 2);
      ctx.strokeStyle = 'rgba(255,240,210,.85)'; ctx.lineWidth = 0.05; ctx.strokeRect(x, z, p.w / 2 - 0.24, p.h / 2 - 0.24);
      ctx.fillStyle = 'rgba(255,230,180,.35)'; ctx.fillRect(x + 0.1, z + p.h / 2 - 0.75, p.w / 2 - 0.44, 0.35);
    }
    const e = f('eclu');
    for (let i = 0; i < 4; i++) { ctx.strokeStyle = 'rgba(255,240,210,.8)'; ctx.strokeRect(e.x + 0.08 + i * (e.w / 4), e.z + 0.1, e.w / 4 - 0.16, e.h - 0.2); }
    // GPU: 8 cores in 2 rows of 4
    const g = f('gpu');
    for (let i = 0; i < 8; i++) {
      const cw = g.w / 4, ch = g.h / 2;
      const x = g.x + (i % 4) * cw + 0.1, z = g.z + Math.floor(i / 4) * ch + 0.1;
      if (i >= gpuCores) { ctx.fillStyle = 'rgba(40,44,56,.92)'; ctx.fillRect(x, z, cw - 0.2, ch - 0.2); }
      ctx.strokeStyle = 'rgba(230,220,255,.8)'; ctx.lineWidth = 0.05; ctx.strokeRect(x, z, cw - 0.2, ch - 0.2);
      for (let k = 0; k < 4; k++) { ctx.fillStyle = i >= gpuCores ? 'rgba(90,90,100,.4)' : 'rgba(220,210,255,.28)'; ctx.fillRect(x + 0.12, z + 0.2 + k * (ch - 0.4) / 4, cw - 0.44, (ch - 0.4) / 4 - 0.12); }
    }
    // Neural Engine: 16 cores in 2 rows of 8
    const n = f('npu');
    for (let i = 0; i < 16; i++) { ctx.strokeStyle = 'rgba(200,255,250,.75)'; ctx.strokeRect(n.x + 0.1 + (i % 8) * (n.w - 0.2) / 8, n.z + 0.15 + Math.floor(i / 8) * (n.h - 0.3) / 2, (n.w - 0.2) / 8 - 0.06, (n.h - 0.3) / 2 - 0.08); }
    // SLC: an SRAM grid
    const s = f('slc');
    ctx.strokeStyle = 'rgba(10,40,60,.6)';
    for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(s.x + i * s.w / 8, s.z); ctx.lineTo(s.x + i * s.w / 8, s.z + s.h); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(s.x, s.z + s.h / 2); ctx.lineTo(s.x + s.w, s.z + s.h / 2); ctx.stroke();
    // eight memory interfaces
    const ph = f('phy');
    for (let i = 0; i < 8; i++) { ctx.strokeStyle = 'rgba(60,40,0,.8)'; ctx.strokeRect(ph.x + 0.05, ph.z + i * ph.h / 8 + 0.05, ph.w - 0.1, ph.h / 8 - 0.1); }
    // small labels
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.font = '0.42px DejaVu Sans, sans-serif';
    const lab = (id, t, dx = 0.15, dz = 0.5) => { const b = f(id); ctx.fillText(t, b.x + dx, b.z + dz); };
    lab('pl2', '12 MB L2 (shared by 4 Firestorm)', 0.2, 0.9);
    lab('slc', 'SLC 8 MB', 0.2, 1.2);
    lab('npu', '', 0, 0);
    ctx.font = '0.32px DejaVu Sans, sans-serif';
    lab('el2', 'L2 4 MB', 0.1, 0.5);
    lab('media', 'ISP · media', 0.1, 0.5);
    lab('media', 'display', 0.1, 0.95);
    lab('io', 'TB/USB4', 0.1, 0.5);
    lab('io', 'SSD · SEP', 0.1, 0.95);
    lab('io', 'other / ?', 0.1, 1.4);
    lab('amx', 'AMX', 0.35, 1.5);
    lab('el2', '', 0, 0);
    ctx.font = '0.36px DejaVu Sans, sans-serif';
    ctx.fillText(`GPU · ${gpuCores} of 8 cores`, g.x + 0.15, g.z + g.h - 0.12);
    ctx.fillText('Neural Engine · 16 cores', n.x + 0.15, n.z + n.h - 0.05);
  });
}

// Top of the package substrate: solder mask, fine traces, outlines of what sits there.
export function substrateTexture() {
  return mmTexture(PKG.x, PKG.z, 30, (ctx, W, H) => {
    ctx.fillStyle = '#74777e'; ctx.fillRect(0, 0, W, H);   // silver-grey (the real substrate is green)
    const R = rng(23);
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 0.06;
    for (let i = 0; i < 160; i++) {
      const x = R() * W, y = R() * H, l = 1 + R() * 4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y); ctx.lineTo(x + l + 0.6, y + (R() < 0.5 ? 0.6 : -0.6)); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(150,135,100,.25)';
    ctx.fillRect(LID.cx + W / 2 - LID.x / 2, H / 2 - LID.z / 2, LID.x, 0.5);
    ctx.fillRect(LID.cx + W / 2 - LID.x / 2, H / 2 + LID.z / 2 - 0.5, LID.x, 0.5);
    ctx.fillStyle = 'rgba(29,29,31,.55)'; ctx.font = '0.9px DejaVu Sans, sans-serif';
    ctx.fillText('M1', 1.0, H - 1.0);
  });
}

// Brushed metal for the lid.
export function lidTexture() {
  return mmTexture(LID.x, LID.z, 30, (ctx, W, H) => {
    ctx.fillStyle = '#7f8894'; ctx.fillRect(0, 0, W, H);
    const R = rng(3);
    for (let i = 0; i < 500; i++) { ctx.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '60,70,80'},${0.03 + R() * 0.05})`; ctx.fillRect(0, R() * H, W, 0.05 + R() * 0.08); }
  });
}
