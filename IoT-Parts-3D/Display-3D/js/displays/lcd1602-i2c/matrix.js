// Level 3: the dot matrix. The glass carries 16 transparent COMMON electrodes (one per row of dots) on
// one plate and 80 SEGMENT electrodes (one per column of dots) on the other. A dot exists only where a
// common and a segment cross; the liquid crystal between them is what changes.
// The controller selects one common at a time (1/16 duty) and puts the dots of that row on the segments.
// (Standard: HD44780U datasheet: 16 commons, 40 + 40 segments, 1/16 duty, 1/5 bias.)
// Real dimensions in mm (character 3.00 x 5.23, dot 0.56 x 0.61, GDM1602K); which plate carries which
// electrodes is not published for these modules: drawn with the commons on the rear plate (Illustrative).
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { glyph, dot } from '../../shared/font5x7.js';
import { HD44780 } from './module.js';
import { LCD } from './data.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// RMS voltages across an ON and an OFF dot for duty 1/N and bias 1/a (Standard: Alt and Pleshko, 1974).
export function rms(vop, N = 16, a = 5) {
  const on = vop * Math.sqrt((1 + (N - 1) / (a * a)) / N);
  const off = vop * Math.sqrt((((a - 2) / a) ** 2 + (N - 1) / (a * a)) / N);
  return { on, off, ratio: on / off, best: Math.sqrt((Math.sqrt(N) + 1) / (Math.sqrt(N) - 1)) };
}
// Illustrative STN response (fraction of the way from OFF-look to ON-look) versus rms voltage.
export const VTH = 1.18, VSAT = 1.40;
export const stn = (v) => { const t = Math.min(1, Math.max(0, (v - VTH) / (VSAT - VTH))); return t * t * (3 - 2 * t); };

export function buildMatrix(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.matrix = { vop: 4.5, speed: 1, persist: true, ...(state.matrix || {}) };
  const { chr } = LCD;
  const lcd = new HD44780(); lcd.print('Hello, Serajus!', 0x00); lcd.print('A=0x41  16x2 LCD', 0x40);

  // dot centres
  const dx = (chr.w - chr.dotW) / 4, dy = (chr.h - chr.dotH) / 7;
  const W = 15 * chr.pitchX + chr.w, H = chr.pitchY + chr.h;
  const colX = (c, i) => -W / 2 + c * chr.pitchX + chr.dotW / 2 + i * dx;      // character c, dot column i
  const rowY = (r, j) => H / 2 - r * chr.pitchY - chr.dotH / 2 - j * dy;        // line r, dot row j
  const GAP = 3; // separation of the two plates in this view (real: about 6 µm!)

  // Rear plate with 16 common electrodes (horizontal)
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0xd8e6f2, roughness: 0.05, transparent: true, opacity: 0.18, depthWrite: false });
  const rear = new THREE.Group();
  rear.add(new THREE.Mesh(new THREE.BoxGeometry(W + 6, H + 5, 0.7), glassM)).position.z = -0.35;
  const comM = []; const comMesh = [];
  for (let r = 0; r < 2; r++) for (let j = 0; j < 8; j++) {
    const m = new THREE.MeshStandardMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.35, emissive: 0x0e7490, emissiveIntensity: 0, depthWrite: false });
    const e = new THREE.Mesh(new THREE.BoxGeometry(W + 2, chr.dotH, 0.05), m); e.position.set(0, rowY(r, j), 0.03); rear.add(e);
    comM.push(m); comMesh.push(e);
  }
  add(rear, { id: 'rear', info: 'l3com', name: 'Rear glass: 16 common electrodes (rows)', explode: V(0, 0, -6), labelAnchor: V(-W / 2 - 1, -H / 2 - 1, 0) });

  // Front plate with 80 segment electrodes (vertical)
  const front = new THREE.Group();
  front.add(new THREE.Mesh(new THREE.BoxGeometry(W + 6, H + 5, 0.7), glassM)).position.z = GAP + 0.35;
  const segM = [];
  for (let c = 0; c < 16; c++) for (let i = 0; i < 5; i++) {
    const m = new THREE.MeshStandardMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.3, emissive: 0x16a34a, emissiveIntensity: 0, depthWrite: false });
    const e = new THREE.Mesh(new THREE.BoxGeometry(chr.dotW, H + 1, 0.05), m); e.position.set(colX(c, i), 0, GAP - 0.03); front.add(e);
    segM.push(m);
  }
  add(front, { id: 'front', info: 'l3seg', name: 'Front glass: 80 segment electrodes (columns)', explode: V(0, 0, 8), labelAnchor: V(W / 2 + 1, H / 2 + 1, GAP) });

  // The dots: 1 280 small squares of liquid crystal at the crossings (instanced)
  const N = 16 * 5 * 16;
  const dotsM = new THREE.InstancedMesh(new THREE.BoxGeometry(chr.dotW, chr.dotH, GAP * 0.6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), N);
  const info = [];
  const o = new THREE.Object3D();
  let k = 0;
  for (let r = 0; r < 2; r++) for (let j = 0; j < 8; j++) for (let c = 0; c < 16; c++) for (let i = 0; i < 5; i++) {
    o.position.set(colX(c, i), rowY(r, j), GAP / 2); o.updateMatrix(); dotsM.setMatrixAt(k, o.matrix);
    const g = glyph(lcd.row(r)[c]);
    info.push({ com: r * 8 + j, seg: c * 5 + i, on: j < 7 && dot(g, i, j) });
    k++;
  }
  dotsM.instanceMatrix.needsUpdate = true;
  const lc = new THREE.Group(); lc.add(dotsM);
  add(lc, { id: 'dots', info: 'l3dots', name: 'Liquid crystal at the crossings: 1 280 dots', drill: 'pixel', labelAnchor: V(colX(4, 2), rowY(0, 3), GAP / 2) , describe: (id) => { const d = info[id]; if (!d) return ''; const v = rms(S.vop); return `Row ${d.com + 1} of 16 × column ${d.seg + 1} of 80 · character ${Math.floor(d.seg / 5) + 1} of line ${d.com < 8 ? 1 : 2} · ${d.on ? `ON: feels ${v.on.toFixed(2)} V rms` : `OFF: feels ${v.off.toFixed(2)} V rms`}`; } });

  // ---------- Colours of the dots ----------
  const bg = new THREE.Color(0x1c3fd6), bright = new THREE.Color(0xeef4ff), tmp = new THREE.Color();
  let scanRow = 0, acc = 0;
  function paint() {
    const { on, off } = rms(S.vop);
    const fOn = stn(on), fOff = stn(off);
    for (let n = 0; n < N; n++) {
      const d = info[n];
      let f;
      if (S.persist) f = d.on ? fOn : fOff;                 // what the eye sees: the average over a frame
      else f = d.com === scanRow && d.on ? 1 : 0;           // slow motion: only the selected row's ON dots
      tmp.copy(bg).lerp(bright, f);
      if (!S.persist && d.com === scanRow && !d.on) tmp.lerp(new THREE.Color(0x3b5bff), 0.5);
      dotsM.setColorAt(n, tmp);
    }
    dotsM.instanceColor.needsUpdate = true;
    comM.forEach((m, r) => { m.emissiveIntensity = r === scanRow && !S.persist ? 1.2 : 0; m.opacity = r === scanRow && !S.persist ? 0.8 : 0.35; });
    segM.forEach((m, s) => { const lit = !S.persist && info.some((d) => d.com === scanRow && d.seg === s && d.on); m.emissiveIntensity = lit ? 1.2 : 0; m.opacity = lit ? 0.7 : 0.3; });
  }
  paint();

  // ---------- The panel ----------
  let hud = null;
  const SPEED = [{ n: 'real (84 frames/s)', rows: 0 }, { n: 'slow: 3 rows/s', rows: 3 }, { n: 'very slow: 1 row/s', rows: 1 }];
  function wave() {
    // one frame for an ON dot and an OFF dot in COM row 3: row voltage minus segment voltage, 16 row-times
    const a = 5, v = S.vop, Wd = 300, Hh = 92, x0 = 30, y0 = 46, sc = 34 / v;
    const seq = (isOn) => Array.from({ length: 16 }, (_, t) => (t === 3 ? (isOn ? v : v * (a - 2) / a) : (v / a) * (t % 2 ? 1 : -1)));
    const path = (vals) => vals.map((val, t) => `${t ? 'L' : 'M'}${x0 + t * 16} ${y0 - val * sc} L${x0 + (t + 1) * 16} ${y0 - val * sc}`).join(' ');
    return `<svg width="${Wd}" height="${Hh}" viewBox="0 0 ${Wd} ${Hh}"><line x1="${x0}" y1="${y0}" x2="${x0 + 256}" y2="${y0}" stroke="#334155"/>
      <rect x="${x0 + 48}" y="4" width="16" height="${Hh - 8}" fill="rgba(250,204,21,.12)"/><text x="${x0 + 56}" y="${Hh - 2}" fill="#facc15" font-size="9" text-anchor="middle">its row selected</text>
      <path d="${path(seq(true))}" stroke="#eef4ff" stroke-width="1.8" fill="none"/><path d="${path(seq(false))}" stroke="#60a5fa" stroke-width="1.4" fill="none" stroke-dasharray="4 2"/>
      <text x="2" y="${y0 - v * sc + 4}" fill="#94a3b8" font-size="9">${v.toFixed(1)}V</text><text x="2" y="${y0 + 4}" fill="#94a3b8" font-size="9">0</text></svg>`;
  }
  function renderHud() {
    if (!hud) return;
    const r = rms(S.vop);
    const fOn = stn(r.on), fOff = stn(r.off);
    const verdict = fOff > 0.25 ? 'Too much contrast: even OFF dots feel enough voltage to turn partly. The background fills with ghost blocks (the familiar "row of solid boxes" when the trimmer is wrong).'
      : fOn < 0.75 ? 'Too little: even ON dots do not get enough voltage to turn fully. The letters are faint or invisible.'
      : 'Good: OFF dots stay below the liquid crystal\'s threshold and ON dots go well past it.';
    hud.innerHTML = `
      <div class="bt"><span style="color:var(--accent)">THE MATRIX · LIVE</span><span>1/16 duty · 1/5 bias</span></div>
      <div class="brow"><i>Contrast</i><input type="range" min="3.0" max="6.0" step="0.05" value="${S.vop}" data-h="vop"><b>${S.vop.toFixed(2)} V</b></div>
      <div class="brow"><i>Scan</i><div class="seg mini">${SPEED.map((s, i) => `<button data-h="sp${i}" class="${S.speed === i ? 'on' : ''}">${s.n}</button>`).join('')}</div></div>
      <table><tr><td>ON dot feels (rms)</td><td>${r.on.toFixed(2)} V</td></tr><tr><td>OFF dot feels (rms)</td><td>${r.off.toFixed(2)} V</td></tr><tr><td>Ratio ON / OFF</td><td>${r.ratio.toFixed(3)}</td></tr><tr><td>Best possible for 16 rows</td><td>${r.best.toFixed(3)}</td></tr><tr><td>Liquid crystal threshold (Illustrative)</td><td>${VTH.toFixed(2)}–${VSAT.toFixed(2)} V</td></tr></table>
      ${wave()}
      <div class="verdict">${verdict}<br><small style="color:#94a3b8">White line: voltage across an ON dot through one frame; dashed: an OFF dot. Only during its own row's turn do they differ, yet the liquid crystal responds to the average (rms).</small></div>`;
    hud.querySelectorAll('[data-h]').forEach((el) => {
      const h = el.dataset.h;
      if (h === 'vop') el.oninput = () => { S.vop = +el.value; paint(); renderHud(); };
      else el.onclick = () => { S.speed = +h.slice(2); S.persist = S.speed === 0; scanRow = 0; acc = 0; paint(); renderHud(); };
    });
  }

  return {
    group, parts,
    frameCenter: V(0, 0, GAP / 2), frameSize: 70, viewDir: V(0.45, 0.35, 1), frameScale: 0.95,
    initialExplode: 0.35,
    init(ui) { hud = ui.hud.show(); hud.classList.add('bus'); renderHud(); },
    stop() { hud?.classList.remove('bus'); hud = null; },
    update(dt, viewer) {
      if (S.persist) return false;
      acc += dt * SPEED[S.speed].rows;
      if (acc >= 1) { acc -= 1; scanRow = (scanRow + 1) % 16; paint(); viewer.invalidate(); }
      return true;
    },
  };
}
