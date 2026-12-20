// Textures drawn at run time on an HTML canvas, so no image files are needed.
// Each function draws in millimetres: ctx is pre-scaled so that 1 unit = 1 mm,
// with (0,0) at the top-left of the area being drawn.
import * as THREE from 'three';
import { floorplan, GROUP_COLORS } from '../data/floorplan.js';

let maxAniso = 4;
export function setMaxAnisotropy(a) { maxAniso = Math.min(8, a || 4); }

// A small deterministic random generator, so the board looks the same each time.
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// Make a canvas texture covering widthMm × heightMm, at pxPerMm resolution.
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

// ---------- Module board layers ----------
// Board coordinates used below: x from 0 (left) to 69.6, y from 0 (top edge) to 30 (contact edge).

function drawVias(ctx, vias, r, fill, ring) {
  for (const [x, y] of vias) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill; ctx.fill();
    if (ring) { ctx.lineWidth = 0.05; ctx.strokeStyle = ring; ctx.stroke(); }
  }
}

function ballPads(ctx, cx, cy, build, color) {
  const cols = [-3.2, -2.4, -1.6, 1.6, 2.4, 3.2];
  ctx.fillStyle = color;
  for (let r = 0; r < build.ballRows; r++) {
    const y = cy + (r - (build.ballRows - 1) / 2) * 0.8;
    for (const dx of cols) { ctx.beginPath(); ctx.arc(cx + dx, y, 0.22, 0, Math.PI * 2); ctx.fill(); }
  }
}

// Draws copper traces from each chip down to its share of the contacts.
function dataTraces(ctx, chipXs, build, chipY, color, width) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
  const per = build.width + 2; // DQ lines plus a strobe pair
  const segment = 64 / chipXs.length;
  chipXs.forEach((cx, k) => {
    for (let i = 0; i < per; i++) {
      const sx = cx - 2.8 + (i / (per - 1)) * 5.6;
      const sy = chipY + build.pkg.z / 2 - 0.4;
      const ex = 2.6 + (k * segment) + (i / (per - 1)) * (segment - 1.5);
      const ey = 26.6;
      ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(sx, sy + 4, ex, ey - 5, ex, ey);
      ctx.stroke();
    }
  });
}

export function boardLayerTexture(kind, build, chipXs, chipY, vias, keyX) {
  return mmTexture(69.6, 30, 28, (ctx) => {
    const W = 69.6, H = 30;
    if (kind === 'outerTop' || kind === 'outerBottom') {
      // solder mask
      ctx.fillStyle = '#1d6a44'; ctx.fillRect(0, 0, W, H);
      const r = rng(kind === 'outerTop' ? 7 : 11);
      for (let i = 0; i < 2500; i++) { // slight texture
        ctx.fillStyle = `rgba(255,255,255,${r() * 0.025})`;
        ctx.fillRect(r() * W, r() * H, 0.4, 0.4);
      }
      const chipsHere = kind === 'outerTop' || build.chipsBottom > 0;
      if (chipsHere) dataTraces(ctx, chipXs, build, chipY, 'rgba(120,200,140,0.35)', 0.1);
      if (kind === 'outerTop') {
        // fly-by command/address bus: up from the centre contacts, across the top, past every chip
        ctx.strokeStyle = 'rgba(150,220,160,0.45)'; ctx.lineWidth = 0.1;
        for (let i = 0; i < 10; i++) {
          const y = 1.0 + i * 0.22;
          ctx.beginPath();
          ctx.moveTo(keyX + 2 + i * 0.25, 26.4);
          ctx.lineTo(keyX + 2 + i * 0.25, 22);
          ctx.lineTo(W - 4.5, 22);
          ctx.lineTo(W - 4.5, y);
          ctx.lineTo(3.0, y);
          ctx.stroke();
          for (const cx of chipXs) { // stub to each chip
            ctx.beginPath(); ctx.moveTo(cx - 1 + i * 0.2, y); ctx.lineTo(cx - 1 + i * 0.2, chipY - build.pkg.z / 2 + 0.3); ctx.stroke();
          }
        }
      }
      if (chipsHere) for (const cx of chipXs) ballPads(ctx, cx, chipY, build, '#c9a45a');
      drawVias(ctx, vias, 0.18, '#d2b06a', null);
      // silkscreen
      ctx.fillStyle = '#e8eef0'; ctx.strokeStyle = '#e8eef0'; ctx.lineWidth = 0.12;
      ctx.font = '1.3px sans-serif';
      if (kind === 'outerTop') {
        ctx.fillText(`DDR4 SO-DIMM  8GB  1R x${build.width}`, 40.5, 24.3);
        ctx.fillText('PC4-3200', 40.5, 25.8);
        chipXs.forEach((cx, i) => {
          ctx.strokeRect(cx - build.pkg.x / 2 - 0.3, chipY - build.pkg.z / 2 - 0.3, build.pkg.x + 0.6, build.pkg.z + 0.6);
          ctx.fillText(`U${i + 1}`, cx - build.pkg.x / 2, chipY + build.pkg.z / 2 + 1.6);
        });
        ctx.fillText('SPD', 61.5, 19.5);
        ctx.fillText('RN1', 1.2, 19.5);
        ctx.fillText('1', 2.0, 25.9);
      } else if (build.chipsBottom > 0) {
        chipXs.forEach((cx, i) => {
          ctx.strokeRect(cx - build.pkg.x / 2 - 0.3, chipY - build.pkg.z / 2 - 0.3, build.pkg.x + 0.6, build.pkg.z + 0.6);
          ctx.fillText(`U${i + 5}`, cx - build.pkg.x / 2, chipY + build.pkg.z / 2 + 1.6);
        });
      }
    } else if (kind === 'ground') {
      ctx.fillStyle = '#b8743a'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#d18a4a'; ctx.font = 'bold 1.6px sans-serif';
      ctx.fillText('GND  0 V', 3, 20);
      drawVias(ctx, vias, 0.32, '#c9b07a', '#8a5a2a'); // clearances
    } else if (kind === 'power') {
      ctx.fillStyle = '#c9b07a'; ctx.fillRect(0, 0, W, H);
      const regions = [
        { x: 0.3, y: 0.3, w: 57, h: 25.5, c: '#b8743a', t: 'VDD 1.2 V' },
        { x: 57.6, y: 0.3, w: 11.7, h: 12, c: '#a8652e', t: 'VPP 2.5 V' },
        { x: 57.6, y: 12.6, w: 11.7, h: 6, c: '#c2803f', t: 'VDDSPD' },
        { x: 0.3, y: 26.1, w: 69, h: 3.6, c: '#9a5a28', t: '' },
      ];
      for (const g of regions) { ctx.fillStyle = g.c; ctx.fillRect(g.x, g.y, g.w, g.h); }
      ctx.fillStyle = '#b8743a'; ctx.fillRect(0.3, 0.3, 4.5, 6); // VTT island near termination
      ctx.fillStyle = '#f0d2a8'; ctx.font = 'bold 1.6px sans-serif';
      ctx.fillText('VDD 1.2 V', 25, 21);
      ctx.fillText('VPP', 59.5, 6); ctx.fillText('2.5 V', 59.5, 8);
      ctx.font = 'bold 1.1px sans-serif';
      ctx.fillText('VDDSPD', 58.5, 16);
      ctx.fillText('VTT', 1.2, 3); ctx.fillText('0.6 V', 0.9, 4.4);
      drawVias(ctx, vias, 0.32, '#c9b07a', '#7a4a20');
    } else { // inner signal layer: FR-4 with copper traces
      ctx.fillStyle = '#b9a76a'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#c47a3c'; ctx.lineWidth = 0.1; ctx.lineCap = 'round';
      const r = rng(kind === 'signalA' ? 3 : 5);
      const horizontal = kind === 'signalA';
      for (let i = 0; i < 70; i++) {
        ctx.beginPath();
        if (horizontal) {
          const y = 2 + r() * 22; const x0 = r() * 40; const x1 = x0 + 10 + r() * 25;
          ctx.moveTo(x0, y); ctx.lineTo(x0 + 2, y);
          // length-matching wiggle on some traces
          if (i % 6 === 0) { for (let k = 0; k < 6; k++) { const x = x0 + 2 + k * 0.6; ctx.lineTo(x, y - 0.4); ctx.lineTo(x + 0.3, y - 0.4); ctx.lineTo(x + 0.3, y); ctx.lineTo(x + 0.6, y); } }
          ctx.lineTo(x1, y);
        } else {
          const x = 2 + r() * 65; const y0 = r() * 10; const y1 = y0 + 8 + r() * 14;
          ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.lineTo(x + 1, y1 + 1);
        }
        ctx.stroke();
      }
      drawVias(ctx, vias, 0.18, '#d08a4a', null);
    }
  });
}

// ---------- DRAM package ----------

export function chipMarkingTexture(build, index) {
  return mmTexture(build.pkg.x, build.pkg.z, 60, (ctx, W, H) => {
    ctx.fillStyle = '#1b1c20'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#2a2c31';
    ctx.beginPath(); ctx.arc(0.9, 0.9, 0.35, 0, Math.PI * 2); ctx.fill(); // pin-1 mark
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#8b9099'; ctx.textAlign = 'center';
    ctx.font = 'bold 1.15px monospace';
    ctx.fillText(`D4 ${build.density.replace(' Gbit', 'Gb')} x${build.width}`, 0, -0.9);
    ctx.font = '0.85px monospace';
    ctx.fillText(`${build.balls}-FBGA  3200`, 0, 0.4);
    ctx.fillText(`LOT ${2600 + index * 17}`, 0, 1.6);
    ctx.restore();
  });
}

// Face of the die (the side with the circuits). Uses the shared floorplan.
export function dieFaceTexture(build) {
  const fp = floorplan(build);
  return mmTexture(fp.W, fp.H, 180, (ctx) => drawDieFace(ctx, fp));
}

export function drawDieFace(ctx, fp, { labels = true } = {}) {
  ctx.fillStyle = '#3c4250'; ctx.fillRect(0, 0, fp.W, fp.H);
  for (const k of fp.banks) drawBankTile(ctx, k, labels);
  // spine and band
  ctx.fillStyle = '#4b5263';
  ctx.fillRect(fp.W / 2 - fp.spine / 2, 0, fp.spine, fp.H);
  ctx.fillRect(0, fp.H / 2 - fp.band / 2, fp.W, fp.band);
  for (const b of fp.blocks) {
    ctx.fillStyle = b.color; ctx.globalAlpha = 0.75; ctx.fillRect(b.x, b.z, b.w, b.h); ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#e8c76a';
  for (const [x, z] of fp.pads) ctx.fillRect(x - 0.05, z - 0.05, 0.1, 0.1);
}

export function drawBankTile(ctx, k, labels = true) {
  const { x: bx, z: by, w: bw, h: bh } = k;
  ctx.fillStyle = '#8a93a6'; ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = 'rgba(40,46,60,0.55)';
  for (let y = by; y < by + bh; y += 0.12) ctx.fillRect(bx, y, bw, 0.02);   // sense-amp stripes
  for (let x = bx; x < bx + bw; x += 0.3) ctx.fillRect(x, by, 0.02, bh);    // sub-wordline drivers
  ctx.fillStyle = GROUP_COLORS[k.g % 4];
  ctx.fillRect(k.rowDecSide === 'right' ? bx + bw - 0.14 : bx, by, 0.14, bh);
  ctx.fillRect(bx, k.colDecSide === 'bottom' ? by + bh - 0.12 : by, bw, 0.12);
  if (labels) {
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 0.3px sans-serif';
    ctx.fillText(`BG${k.g}`, bx + 0.2, by + 0.5);
    ctx.fillText(`Bank ${k.b}`, bx + 0.2, by + 0.85);
  }
}

// Underside of the substrate: ball pads, traces and bond fingers beside the slot.
export function substrateBottomTexture(build) {
  const W = build.pkg.x, H = build.pkg.z;
  return mmTexture(W, H, 160, (ctx) => {
    ctx.fillStyle = '#2b5a47'; ctx.fillRect(0, 0, W, H);
    const cols = [-3.2, -2.4, -1.6, 1.6, 2.4, 3.2];
    ctx.strokeStyle = 'rgba(160,220,170,0.5)'; ctx.lineWidth = 0.05;
    const n = build.ballRows;
    for (let r = 0; r < n; r++) {
      const y = H / 2 + (r - (n - 1) / 2) * 0.8;
      for (const dx of cols) {
        const x = W / 2 + dx;
        const fx = W / 2 + Math.sign(dx) * 0.78;
        const fy = y + (Math.abs(dx) - 2.4) * 0.25;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.sign(dx) * 0.4, fy); ctx.lineTo(fx, fy); ctx.stroke();
      }
    }
    ctx.fillStyle = '#d6b56a';
    for (let r = 0; r < n; r++) {
      const y = H / 2 + (r - (n - 1) / 2) * 0.8;
      for (const dx of cols) { ctx.beginPath(); ctx.arc(W / 2 + dx, y, 0.2, 0, Math.PI * 2); ctx.fill(); }
    }
    // bond fingers either side of the slot
    for (let i = 0; i < 24; i++) {
      const y = H / 2 - 4.6 * (H / 13.3) * 1.15 + i * (9.2 * (H / 13.3) * 1.15) / 23;
      ctx.fillRect(W / 2 - 0.92, y - 0.06, 0.3, 0.12);
      ctx.fillRect(W / 2 + 0.62, y - 0.06, 0.3, 0.12);
    }
    ctx.fillStyle = '#e8eef0'; ctx.font = '0.4px sans-serif';
    ctx.fillText('A1', W / 2 - 3.5, H / 2 - (n - 1) / 2 * 0.8 - 0.35);
  });
}
