// Textures drawn at run time on an HTML canvas, so no image files are needed.
// Each function draws in millimetres: ctx is pre-scaled so that 1 unit = 1 mm.
import * as THREE from 'three';
import { M2, CTRL, DRAM, NAND, PMIC, MB, CPUPKG, SODIMM } from '../data/ssd.js';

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

// ---------- Drive board top: solder mask, traces, silkscreen, pads. ----------
// Canvas x = drive x (0..80), canvas y = drive z + 11 (0..22).
export function m2Texture(v, bottom = false) {
  return mmTexture(M2.L, M2.W, 40, (ctx, W, H) => {
    const Z = (z) => z + W * 0 + H / 2;
    ctx.fillStyle = bottom ? '#123826' : '#164530'; ctx.fillRect(0, 0, W, H);
    const R = rng(bottom ? 17 : 11);
    ctx.strokeStyle = 'rgba(130,200,150,.16)'; ctx.lineWidth = 0.12;
    for (let i = 0; i < 90; i++) {
      const x = 3 + R() * 74, y = 1 + R() * 20, l = 2 + R() * 8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y); ctx.lineTo(x + l + 1, y + (R() < 0.5 ? 1 : -1)); ctx.stroke();
    }
    if (bottom) {
      ctx.fillStyle = 'rgba(214,190,120,.55)';
      for (let i = 0; i < 24; i++) { ctx.beginPath(); ctx.arc(8 + R() * 66, 2 + R() * 18, 0.35, 0, 7); ctx.fill(); }
      ctx.fillStyle = 'rgba(235,240,245,.6)'; ctx.font = '1.4px DejaVu Sans, sans-serif';
      ctx.fillText('single-sided: no parts on this side', 20, H / 2);
      return;
    }
    // Fan-out traces: connector to controller (PCIe), controller to DRAM and NAND.
    ctx.strokeStyle = 'rgba(190,230,200,.32)'; ctx.lineWidth = 0.14;
    for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(3.1, 3 + i * 1.3); ctx.lineTo(5.5, 3 + i * 1.3); ctx.lineTo(CTRL.cx - CTRL.x / 2, Z(-4.4 + i * 0.8)); ctx.stroke(); }
    const nx = NAND.cx[0] - NAND.x / 2;
    for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.moveTo(CTRL.cx + CTRL.x / 2, Z(-5.6 + i * 0.75)); ctx.lineTo(nx - 2, Z(-5.6 + i * 0.75)); ctx.lineTo(nx, Z(-4.5 + i * 0.6)); ctx.stroke(); }
    // Pads: NAND footprints (the second one bare on the 660p), DRAM footprint.
    const pads = (cx, cz, w, h, pitch, col) => {
      ctx.fillStyle = col;
      for (let x = cx - w / 2 + pitch / 2; x < cx + w / 2; x += pitch) for (let z = cz - h / 2 + pitch / 2; z < cz + h / 2; z += pitch) {
        ctx.beginPath(); ctx.arc(x, Z(z), pitch * 0.3, 0, 7); ctx.fill();
      }
    };
    pads(NAND.cx[1], NAND.cz, 11, 10, 1.0, 'rgba(214,190,120,.75)');
    if (!v.dram) pads(DRAM.cx, DRAM.cz, DRAM.x - 2.5, DRAM.z - 2, 0.8, 'rgba(214,190,120,.6)');
    ctx.strokeStyle = 'rgba(235,240,245,.7)'; ctx.lineWidth = 0.15;
    const outline = (cx, cz, w, h) => ctx.strokeRect(cx - w / 2 - 0.5, Z(cz - h / 2 - 0.5), w + 1, h + 1);
    outline(CTRL.cx, CTRL.cz, CTRL.x, CTRL.z);
    outline(DRAM.cx, DRAM.cz, DRAM.x, DRAM.z);
    outline(NAND.cx[0], NAND.cz, NAND.x, NAND.z);
    outline(NAND.cx[1], NAND.cz, NAND.x, NAND.z);
    ctx.fillStyle = 'rgba(235,240,245,.75)'; ctx.font = '1.3px DejaVu Sans, sans-serif';
    ctx.fillText('U1', CTRL.cx - CTRL.x / 2, Z(CTRL.cz + CTRL.z / 2 + 2));
    ctx.fillText('U2', DRAM.cx - DRAM.x / 2, Z(DRAM.cz + DRAM.z / 2 + 2));
    ctx.fillText('U3', NAND.cx[0] - NAND.x / 2, Z(NAND.cz + NAND.z / 2 + 2));
    ctx.fillText('U4', NAND.cx[1] - NAND.x / 2, Z(NAND.cz + NAND.z / 2 + 2));
    ctx.fillText('2280', 74.5, Z(9.6));
    // Gold pad round the screw notch.
    ctx.fillStyle = 'rgba(220,180,90,.9)';
    ctx.beginPath(); ctx.arc(M2.L, H / 2, M2.screwR + 1.0, Math.PI / 2, Math.PI * 1.5); ctx.fill();
    ctx.fillStyle = '#0b1220';
    ctx.beginPath(); ctx.arc(M2.L, H / 2, M2.screwR, 0, 7); ctx.fill();
  });
}

// ---------- Chip tops: generic markings (no maker logos). ----------
export function chipTop(w, h, lines, dark = '#1c1e24', fsMax = 1.5) {
  return mmTexture(w, h, 40, (ctx, W, H) => {
    ctx.fillStyle = dark; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(210,215,225,.78)';
    const fs = Math.min(fsMax, W / 9);
    ctx.font = `${fs}px DejaVu Sans Mono, monospace`;
    lines.forEach((l, i) => ctx.fillText(l, fs * 0.8, fs * 2 + i * fs * 1.45));
    ctx.beginPath(); ctx.arc(fs * 0.9, H - fs * 0.9, fs * 0.35, 0, 7); ctx.fill();
  });
}

export function labelTexture(v) {
  return mmTexture(62, 20, 30, (ctx, W, H) => {
    ctx.fillStyle = '#eef1f5'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#1f2937'; ctx.fillRect(0, 0, W, 4.2);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 2.4px DejaVu Sans, sans-serif';
    ctx.fillText(v.key === 'p660' ? 'SOLID STATE DRIVE · 512 GB · QLC' : 'SOLID STATE DRIVE · 512 GB · TLC', 2, 3);
    ctx.fillStyle = '#334155'; ctx.font = '1.6px DejaVu Sans, sans-serif';
    ['M.2 2280 · NVMe · PCIe 3.0 x4', '3.3 V  ⎓  (rating on the real label)', 'S/N  ▮▮▮▮▮▮▮▮▮▮▮▮', 'Illustrative label'].forEach((l, i) => ctx.fillText(l, 2, 7 + i * 2.6));
    const R = rng(5);
    for (let x = 40; x < 59; x += 0.35) { if (R() < 0.6) ctx.fillRect(x, 7, 0.18 + R() * 0.12, 7); }
  });
}

// ---------- Laptop motherboard (faint context). ----------
export function mbTexture() {
  const W = MB.x1 - MB.x0, H = MB.z1 - MB.z0;
  return mmTexture(W, H, 8, (ctx) => {
    const X = (x) => x - MB.x0, Z = (z) => z - MB.z0;
    ctx.fillStyle = '#183a2b'; ctx.fillRect(0, 0, W, H);
    const R = rng(4);
    ctx.strokeStyle = 'rgba(120,180,140,.14)'; ctx.lineWidth = 0.3;
    for (let i = 0; i < 80; i++) {
      const x = R() * W, y = R() * H, l = 6 + R() * 22;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(235,240,245,.4)'; ctx.lineWidth = 0.35;
    ctx.strokeRect(X(CPUPKG.cx - CPUPKG.x / 2 - 1), Z(CPUPKG.cz - CPUPKG.z / 2 - 1), CPUPKG.x + 2, CPUPKG.z + 2);
    ctx.strokeRect(X(SODIMM.cx - SODIMM.x / 2 - 1), Z(SODIMM.cz - SODIMM.z / 2 - 1), SODIMM.x + 2, SODIMM.z + 2);
    ctx.strokeRect(X(-1), Z(-12), M2.L + 2, 24);
    ctx.fillStyle = 'rgba(235,240,245,.45)'; ctx.font = '2.4px DejaVu Sans, sans-serif';
    ctx.fillText('M.2 (M key) 2280', X(30), Z(14.5));
  });
}

// ---------- Package substrate: bond fingers along the staircase edge. ----------
export function pkgSubTexture(x, z, fingerX, nWires) {
  return mmTexture(x, z, 40, (ctx, W, H) => {
    ctx.fillStyle = '#2a5a45'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(140,200,160,.22)'; ctx.lineWidth = 0.05;
    const R = rng(8);
    for (let i = 0; i < 60; i++) { const y = R() * H; ctx.beginPath(); ctx.moveTo(0.3, y); ctx.lineTo(W - 0.3, y + (R() - 0.5) * 2); ctx.stroke(); }
    ctx.fillStyle = '#d9b45a';
    const fx = fingerX + W / 2;
    for (let k = 0; k < nWires; k++) {
      const zz = H / 2 - 4.4 + k * (8.8 / (nWires - 1));
      for (let d = 0; d < 4; d++) ctx.fillRect(fx - 0.25 - d * 0.0, zz - 0.12 + (d - 1.5) * 0.0, 0.5, 0.24);
    }
  });
}

// ---------- NAND die face: four planes, page buffers, staircase, periphery, pads. ----------
export function dieFaceTexture(dx, dz, layers) {
  return mmTexture(dx, dz, 90, (ctx, W, H) => {
    ctx.fillStyle = '#20262f'; ctx.fillRect(0, 0, W, H);
    // Pad row along the left (bonded) edge.
    ctx.fillStyle = '#d0b26a';
    for (let k = 0; k < 24; k++) ctx.fillRect(0.12, 0.5 + k * (H - 1) / 24, 0.28, (H - 1) / 24 * 0.55);
    // Periphery strip (logic and charge pumps).
    ctx.fillStyle = '#3c4a5e'; ctx.fillRect(0.55, 0.3, W * 0.09, H - 0.6);
    const x0 = 0.6 + W * 0.09 + 0.15, x1 = W - 0.3;
    const pw = (x1 - x0) / 2, ph = (H - 0.9) / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const px = x0 + i * pw, pz = 0.3 + j * (ph + 0.3);
      // staircase strip at plane edge
      ctx.fillStyle = '#6b5a8e'; ctx.fillRect(px, pz, pw * 0.05, ph);
      ctx.fillStyle = '#2f6f95'; ctx.fillRect(px + pw * 0.05, pz, pw * 0.92, ph - 0.35);
      ctx.fillStyle = '#56ccf2'; ctx.fillRect(px + pw * 0.05, pz + ph - 0.32, pw * 0.92, 0.28); // page buffer
      ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 0.012;
      for (let b = 0; b < 60; b++) { const yy = pz + b * (ph - 0.35) / 60; ctx.beginPath(); ctx.moveTo(px + pw * 0.05, yy); ctx.lineTo(px + pw * 0.97, yy); ctx.stroke(); }
    }
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '0.42px DejaVu Sans, sans-serif';
    ctx.fillText(`${layers} layers · 4 planes`, x0 + 0.2, H / 2 + 0.15);
  });
}
