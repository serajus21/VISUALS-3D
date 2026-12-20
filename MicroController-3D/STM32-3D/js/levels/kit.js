// Small building blocks shared by the functional levels (memory system, cores, GPU core, Neural Engine).
import * as THREE from 'three';
import { boxWithFaces } from './common.js';
import { mmTexture } from '../util/textures.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A coloured block with its name (and an optional second line) printed on top.
export function block(w, h, d, color, text, sub = '', opts = {}) {
  const tex = mmTexture(w, d, opts.ppm || Math.min(60, 1400 / Math.max(w, d)), (ctx, W, H) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = Math.min(W, H) * 0.02; ctx.strokeRect(0, 0, W, H);
    if (opts.grid) {
      const [nx, nz] = opts.grid;
      ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = Math.min(W / nx, H / nz) * 0.06;
      for (let i = 0; i < nx * nz; i++) {
        const cw = W / nx, ch = H / nz;
        ctx.strokeRect((i % nx) * cw + cw * 0.1, Math.floor(i / nx) * ch + ch * 0.1, cw * 0.8, ch * 0.8);
      }
    }
    if (text) {
      ctx.font = 'bold 1px DejaVu Sans, sans-serif';
      const fs = Math.min(H * (sub ? 0.26 : 0.34), W * 0.88 / Math.max(0.01, ctx.measureText(text).width));
      ctx.fillStyle = opts.ink || 'rgba(255,255,255,.95)'; ctx.font = `bold ${fs}px DejaVu Sans, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, W / 2, H / 2 - (sub ? fs * 0.55 : 0));
      if (sub) { ctx.font = '1px DejaVu Sans, sans-serif'; const fs2 = Math.min(fs * 0.72, W * 0.9 / Math.max(0.01, ctx.measureText(sub).width)); ctx.font = `${fs2}px DejaVu Sans, sans-serif`; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillText(sub, W / 2, H / 2 + fs * 0.75); }
    }
  });
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.05 });
  const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.55), roughness: 0.6 });
  const m = boxWithFaces(w, h, d, side, top, side);
  m.userData.topMat = top;
  return m;
}

// A tube along a list of points (a wire, a link, a lane).
export function tube(points, r, color, emissive = 0x000000) {
  const curve = points.length === 2 ? new THREE.LineCurve3(points[0], points[1]) : new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.05);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, points.length * 12), r, 6), new THREE.MeshStandardMaterial({ color, emissive, roughness: 0.4 }));
}

// Position along a polyline, t from 0 to 1.
export function along(pts, t, out) {
  let total = 0; const seg = [];
  for (let i = 0; i < pts.length - 1; i++) { const l = pts[i].distanceTo(pts[i + 1]); seg.push(l); total += l; }
  let d = Math.max(0, Math.min(1, t)) * total;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) return out.lerpVectors(pts[i], pts[i + 1], seg[i] ? Math.min(1, d / seg[i]) : 1);
    d -= seg[i];
  }
  return out.copy(pts[0]);
}

// A swarm of dots that travels a path once (for a "transfer"), then disappears.
export class Swarm {
  constructor(group, color, n = 10, r = 0.25) {
    this.dots = [];
    const g = new THREE.SphereGeometry(r, 10, 8), m = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < n; i++) { const d = new THREE.Mesh(g, m); d.visible = false; group.add(d); this.dots.push(d); }
    this.t = 0; this.pts = null; this.dur = 1; this.loop = false;
  }
  start(pts, dur, loop = false, color) { this.pts = pts; this.t = 0; this.dur = dur; this.loop = loop; if (color !== undefined) this.dots[0].material.color.setHex(color); }
  stop() { this.pts = null; this.dots.forEach((d) => { d.visible = false; }); }
  update(dt) {
    if (!this.pts) return false;
    this.t += dt / this.dur;
    if (this.t > 1 + 0.5 && !this.loop) { this.stop(); return true; }
    if (this.loop && this.t > 1.5) this.t -= 1.5;
    this.dots.forEach((d, i) => {
      const u = this.t - i * 0.05;
      d.visible = u >= 0 && u <= 1;
      if (d.visible) along(this.pts, u, d.position);
    });
    return true;
  }
}

// A block whose top face can be redrawn at any time (live register values, program listings).
// m.userData.draw(fn(ctx, W, H)) repaints; m.userData.text(lines, ink) prints centred lines.
export function liveBox(w, h, d, color, opts = {}) {
  const c = document.createElement('canvas');
  const ppu = opts.ppu || 64;
  c.width = Math.round(w * ppu); c.height = Math.round(d * ppu);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
  const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.5), roughness: 0.6 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, top, side, side, side]);
  const ctx = c.getContext('2d');
  m.userData.topMat = top;
  m.userData.draw = (fn) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = color; ctx.fillRect(0, 0, c.width, c.height); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, c.width - 3, c.height - 3); fn(ctx, c.width, c.height); tex.needsUpdate = true; };
  m.userData.text = (lines, ink = '#fff') => m.userData.draw((x, W, H) => {
    const n = lines.length; x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.forEach((l, i) => {
      const big = i === 0 && n > 1 ? 0.8 : 1;
      x.font = `${i === n - 1 && n > 1 ? 'bold ' : ''}${Math.min(H / (n + 0.6) * big, W / Math.max(4, l.length * 0.62))}px DejaVu Sans Mono, monospace`;
      x.fillStyle = i === 0 && n > 1 ? 'rgba(255,255,255,.75)' : ink;
      x.fillText(l, W / 2, H * (i + 0.8) / (n + 0.6));
    });
  });
  return m;
}

// 32-bit hex with an underscore in the middle, as in ST's reference manual: 0x4001_1010.
export const hex32 = (v) => { const h = (v >>> 0).toString(16).toUpperCase().padStart(8, '0'); return `0x${h.slice(0, 4)}_${h.slice(4)}`; };

// An invisible box that only widens the level's bounds, so the camera frames the model clear of the
// register watch (bottom right) and the oscilloscope (bottom left). It is never drawn or picked.
export function framePad(group, x0, x1, z0, z1) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.1, z1 - z0), new THREE.MeshBasicMaterial());
  m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  m.visible = false; m.raycast = () => {};
  group.add(m);
  return m;
}
