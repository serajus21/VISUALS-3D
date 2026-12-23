// Level 4 for the USB cable: the pair as a transmission line, and the skin effect in one strand.
// Station 1, "the travelling edge": a 1 m pair, a 3.3 V step from the driver, the wave front running
// along at about 0.66 c, echoes at each end (reflection coefficient Γ = (Z − Z0)/(Z + Z0), Standard).
// Full-speed USB is "source terminated": the far end (the receiver) is nearly open, and the echo is
// absorbed back at the sender, whose driver plus 22 Ω series resistor match the line (Standard principle,
// USB 2.0 §7.1.1; the exact driver impedance is in the specification's range 28–44 Ω per line).
// Station 2, "the skin effect": current density across one 36 AWG strand at several frequencies,
// J ∝ exp(−(R − r)/δ) (a standard approximation; Illustrative near DC where R ≈ δ).
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { USB, C, skinDepth, awgD, si } from '../../shared/physics.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Z0 = USB.zDiff;
const SRC = { matched: { z: 90, name: 'Matched (as USB full speed)' }, low: { z: 10, name: 'Strong driver, no resistors' } };
const LOAD = { open: { z: 1e9, name: 'Open (a receiver)' }, matched: { z: 90, name: '90 Ω resistor' }, short: { z: 0.01, name: 'Short circuit' } };
const FREQS = [0, 1e6, 6e6, 12e6, 240e6];
const fname = (f) => (f ? si(f, 'Hz') : 'DC');

export function buildUsbLine(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.uline = { station: 'edge', src: 'matched', load: 'open', f: 12e6, ...(state.uline || {}) };
  let hud = null, ui = null, t = 0, running = false;
  const T = 1 / (USB.vf * C);         // s per metre: one-way delay of the 1 m line
  const Vs = 3.3;

  if (S.station === 'edge') {
    // two lines of 60 small blocks each (D+ and D−); block heights show each wire's voltage
    const N = 60, Lx = 120;
    const geo = new THREE.BoxGeometry(Lx / N * 0.85, 1, 1.2);
    const mk = (z, color) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.5 }), N); m.position.z = z; return m; };
    const dp = mk(-2.5, 0x22c55e), dm = mk(2.5, 0xe5e7eb);
    const lines = new THREE.Group(); lines.add(dp, dm);
    add(lines, { id: 'lineBars', info: 'tline', name: 'The pair, 1 m, drawn as voltage bars', labelAnchor: V(Lx * 0.7, 3, 2) });
    const baseM = new THREE.MeshStandardMaterial({ color: 0x334155 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(Lx + 4, 0.3, 7), baseM); base.position.set(Lx / 2, -0.2, 0); group.add(base);
    const srcB = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 8), new THREE.MeshStandardMaterial({ color: 0x1e3a5f })); srcB.position.set(-5, 3, 0);
    add(srcB, { id: 'driver', info: 'driver', name: 'Sender: driver + 22 Ω', labelAnchor: V(0, 3, 0) });
    const ldB = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 8), new THREE.MeshStandardMaterial({ color: 0x3b2a5f })); ldB.position.set(Lx + 5, 3, 0);
    add(ldB, { id: 'receiver', info: 'receiver', name: 'Far end', labelAnchor: V(0, 3, 0) });
    const o = new THREE.Object3D();
    const gS = (SRC[S.src].z - Z0) / (SRC[S.src].z + Z0), gL = (LOAD[S.load].z - Z0) / (LOAD[S.load].z + Z0);
    const a0 = Vs * Z0 / (Z0 + SRC[S.src].z);
    // differential voltage at position u (0…1) and time tt (in units of the one-way delay)
    const vAt = (u, tt) => {
      let v = 0, a = a0;
      for (let n = 0; n < 10; n++) {
        const fwd = n % 2 === 0, start = n;
        const reach = fwd ? u : 1 - u;
        if (tt - start >= reach) v += a; else break;
        a *= fwd ? gL : gS;
      }
      return v;
    };
    const draw = () => {
      const tt = t;
      for (let i = 0; i < N; i++) {
        const u = (i + 0.5) / N, v = vAt(u, tt);
        // D+ rises by v/2, D− falls by v/2 about a 1.65 V middle (differential drawing, Illustrative)
        for (const [m, s] of [[dp, 1], [dm, -1]]) {
          const h = Math.max(0.05, 1.65 + s * v / 2) * 3;
          o.position.set(u * Lx, h / 2, 0); o.scale.set(1, h, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
        }
      }
      dp.instanceMatrix.needsUpdate = true; dm.instanceMatrix.needsUpdate = true;
      const el = document.getElementById('scope'); if (el) el.innerHTML = scope(vAt, tt);
    };
    draw();
    group.userData.draw = draw;
    group.userData.unitT = T;
  } else {
    // ---------- skin effect: one strand, coloured by current density ----------
    const Rr = awgD(36) * 1000 / 2;   // µm
    const tex = () => {
      const c = document.createElement('canvas'); c.width = c.height = 256; const ctx = c.getContext('2d');
      const d = S.f ? skinDepth(S.f) * 1e6 : Infinity;
      const img = ctx.createImageData(256, 256);
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
        const r = Math.hypot(x - 128, y - 128) / 128 * Rr;
        const o = (y * 256 + x) * 4;
        if (r > Rr) { img.data[o + 3] = 0; continue; }
        const j = isFinite(d) ? Math.exp(-(Rr - r) / d) : 1;
        img.data[o] = 30 + 225 * j; img.data[o + 1] = 40 + 180 * j * j; img.data[o + 2] = 90 * (1 - j) + 20; img.data[o + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      const t2 = new THREE.CanvasTexture(c); t2.colorSpace = THREE.SRGBColorSpace; return t2;
    };
    const disk = new THREE.Mesh(new THREE.CircleGeometry(Rr, 64), new THREE.MeshBasicMaterial({ map: tex(), transparent: true }));
    add(disk, { id: 'skin', info: 'skin', drill: 'atoms', name: 'One strand, 127 µm: current density', labelAnchor: V(Rr * 0.7, Rr * 0.7, 0) });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(Rr, Rr, 300, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0xd2d6dc, metalness: 1, roughness: 0.3 }));
    rod.rotation.x = Math.PI / 2; rod.position.z = -150.5; group.add(rod);
    if (S.f) {
      const d = skinDepth(S.f) * 1e6;
      if (d < Rr) { const ring = new THREE.Mesh(new THREE.RingGeometry(Rr - d - 0.6, Rr - d + 0.6, 96), new THREE.MeshBasicMaterial({ color: 0xffffff })); ring.position.z = 0.3; group.add(ring); }
    }
  }

  function scope(vAt, tt) {
    const W = 300, H = 104, x0 = 28, y0 = 90, tw = 6, vmax = 4.5;
    const gx = (x) => x0 + x / tw * (W - x0 - 6), gy = (v) => y0 - v / vmax * 78;
    let pn = '', pf = '';
    for (let k = 0; k <= 240; k++) { const x = tw * k / 240; if (x > tt) break; pn += `${pn ? 'L' : 'M'}${gx(x).toFixed(1)} ${gy(vAt(0.001, x)).toFixed(1)}`; pf += `${pf ? 'L' : 'M'}${gx(x).toFixed(1)} ${gy(vAt(0.999, x)).toFixed(1)}`; }
    return `<svg width="${W}" height="${H + 12}"><line x1="${x0}" y1="${y0}" x2="${W}" y2="${y0}" stroke="#475569"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="8" stroke="#475569"/>
      ${[0, 1, 2, 3, 4, 5, 6].map((k) => `<text x="${gx(k)}" y="${y0 + 11}" fill="#64748b" font-size="9" text-anchor="middle">${(k * T * 1e9).toFixed(0)}</text>`).join('')}
      <text x="${W - 4}" y="${y0 + 11}" fill="#64748b" font-size="9" text-anchor="end">ns</text>
      ${[0, 3.3].map((v) => `<text x="${x0 - 3}" y="${gy(v) + 3}" fill="#64748b" font-size="9" text-anchor="end">${v}</text>`).join('')}
      <path d="${pn}" stroke="#7dd3fc" stroke-width="2" fill="none"/><path d="${pf}" stroke="#f472b6" stroke-width="2" fill="none"/>
      <text x="${x0 + 6}" y="14" fill="#7dd3fc" font-size="9.5">sending end</text><text x="${x0 + 80}" y="14" fill="#f472b6" font-size="9.5">far end (D+ − D−, V)</text></svg>`;
  }

  function renderHud() {
    if (!hud) return;
    if (S.station === 'edge') {
      const gS = (SRC[S.src].z - Z0) / (SRC[S.src].z + Z0), gL = (LOAD[S.load].z - Z0) / (LOAD[S.load].z + Z0);
      hud.innerHTML = `<div class="bt"><span style="color:var(--accent)">THE PAIR AS A LINE</span><span>1 m · ${(T * 1e9).toFixed(1)} ns one way</span></div>
        <div class="brow"><i>Station</i><div class="seg mini"><button data-h="edge" class="on">1 · Travelling edge</button><button data-h="skin">2 · Skin effect</button></div></div>
        <div class="brow"><i>Sender</i><select data-src>${Object.entries(SRC).map(([k, v]) => `<option value="${k}"${k === S.src ? ' selected' : ''}>${v.name}</option>`).join('')}</select></div>
        <div class="brow"><i>Far end</i><select data-load>${Object.entries(LOAD).map(([k, v]) => `<option value="${k}"${k === S.load ? ' selected' : ''}>${v.name}</option>`).join('')}</select></div>
        <div class="brow"><i>Edge</i><button class="go" data-go>▶ Send a step</button></div>
        <table><tr><td>Γ at the far end</td><td>${gL.toFixed(2)}</td></tr><tr><td>Γ at the sender</td><td>${gS.toFixed(2)}</td></tr><tr><td>Speed (0.66 c)</td><td>${si(USB.vf * C, 'm/s')}</td></tr></table>
        <div id="scope"></div>
        <div class="verdict">${S.src === 'matched' && S.load === 'open' ? 'This is how full-speed USB works: the receiver at the far end is nearly open, so the edge arrives, doubles, and an echo runs back. The sender\'s driver and 22 Ω resistor together match the line, so the echo is swallowed there and the line settles after one round trip (about 10 ns), long before the next bit (83 ns).' : S.src === 'low' && S.load === 'open' ? 'No match anywhere: the edge rings back and forth, overshooting and undershooting. At 12 Mbit/s and 1 m this might still be readable; at 480 Mbit/s (high speed, 2 ns a bit) it would not, which is why high speed terminates both ends with 45 Ω per line.' : S.load === 'matched' ? 'A 90 Ω far end swallows the edge with no echo at all: it behaves like an endless line.' : 'A short reflects the edge upside down: the far end can never rise.'}</div>`;
      hud.querySelector('[data-go]').onclick = () => { t = 0; running = true; };
      hud.querySelector('[data-src]').onchange = (e) => { S.src = e.target.value; ui.reload(); };
      hud.querySelector('[data-load]').onchange = (e) => { S.load = e.target.value; ui.reload(); };
      group.userData.draw?.();
    } else {
      const d = S.f ? skinDepth(S.f) : Infinity, Rr = awgD(36) / 2 * 1e-3;
      const ratio = !S.f || d >= Rr ? 1 : (Rr * Rr) / (Rr * Rr - (Rr - d) ** 2);
      hud.innerHTML = `<div class="bt"><span style="color:var(--accent)">THE SKIN EFFECT</span><span>one 36 AWG strand</span></div>
        <div class="brow"><i>Station</i><div class="seg mini"><button data-h="edge">1 · Travelling edge</button><button data-h="skin" class="on">2 · Skin effect</button></div></div>
        <div class="brow"><i>Frequency</i><div class="seg mini">${FREQS.map((f) => `<button data-f="${f}" class="${S.f === f ? 'on' : ''}">${fname(f)}</button>`).join('')}</div></div>
        <table><tr><td>Skin depth δ in copper</td><td>${isFinite(d) ? si(d, 'm') : '∞ (DC)'}</td></tr><tr><td>Strand radius</td><td>63.5 µm</td></tr><tr><td>Resistance vs DC (approx.)</td><td>× ${ratio.toFixed(2)}</td></tr></table>
        <div class="verdict">A changing current makes a changing magnetic field inside the metal, which pushes back against current in the middle (eddy currents). So fast-changing current crowds towards the surface, within about one skin depth δ = √(ρ / (π f μ0)). Bright = more current. At 12 MHz δ is about 19 µm, less than the strand's 63.5 µm radius, so the middle carries less; at 480 Mbit/s high speed (whose fastest pattern is a 240 MHz square wave) only a skin about 4.3 µm deep works. One reason fine strands, and silver or tin skins, matter at high frequency. (The white ring marks one δ in from the surface.)</div>`;
      hud.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { S.f = +b.dataset.f; ui.reload(); }; });
    }
    hud.querySelectorAll('[data-h]').forEach((b) => { b.onclick = () => { if (S.station !== b.dataset.h) { S.station = b.dataset.h; ui.reload(); } }; });
  }
  const edge = S.station === 'edge';
  return {
    group, parts, unitMM: edge ? 1 : 0.001,
    frameCenter: edge ? V(62, 2, 0) : V(0, 0, 0), frameSize: edge ? 200 : 260, viewDir: edge ? V(0, 0.8, 1) : V(0.2, 0.15, 1), frameScale: 0.85, hudShift: 170,
    playing: () => running,
    init(u) { ui = u; hud = u.hud.show(); renderHud(); },
    stop() { hud = null; },
    update(dt) {
      if (!running || !edge) return false;
      t += dt * 0.9;     // one-way delays per real second (slowed about 10^8 times)
      if (t > 6) { t = 6; running = false; }
      group.userData.draw();
      return true;
    },
  };
}
