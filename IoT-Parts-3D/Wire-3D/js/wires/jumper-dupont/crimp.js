// Level 2 for the jumper: where metal meets metal. Two stations, chosen in the live panel:
//  1. The crimp, cut across: seven strands in the conductor barrel, before and after crimping.
//     Units: millimetres, magnified. Strand 0.160 mm (34 AWG, Standard); barrel sheet about 0.2 mm
//     (Typical); the B-shaped wing curl and the compaction are Illustrative but follow the principle
//     described in terminal makers' crimp guides: close the gaps, break the oxide, do not cut strands.
//  2. The touch: a pin in a breadboard clip, magnified to micrometres (js/shared/contact.js).
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { buildTouch, holm, PLATINGS } from '../../shared/contact.js';
import { awgD, CONDUCTORS, si } from '../../shared/physics.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CRIMPS = {
  loose: { name: 'Too loose', fill: 1.0, gap: 1.12, close: 0.0 },
  right: { name: 'Correct', fill: 0.85, gap: 1.0, close: 1.0 },
  over: { name: 'Too tight', fill: 0.7, gap: 1.0, close: 1.25 },
};

// A sheet of thickness t following a 2D path (x, y), extruded `len` along z.
function sheet(pts, t, len, mat) {
  const sh = new THREE.Shape();
  const off = (i, s) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    return [pts[i][0] - dy / L * s * t / 2, pts[i][1] + dx / L * s * t / 2];
  };
  pts.forEach((_, i) => { const [x, y] = off(i, 1); i ? sh.lineTo(x, y) : sh.moveTo(x, y); });
  for (let i = pts.length - 1; i >= 0; i--) { const [x, y] = off(i, -1); sh.lineTo(x, y); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -len / 2);
  return new THREE.Mesh(g, mat);
}

function buildCrimpStation(group, parts, add, S, cond) {
  const r = awgD(cond.strandAwg) / 2;            // 0.080 mm for 34 AWG
  const C = CRIMPS[S.crimp];
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a35a, metalness: 1, roughness: 0.3, side: THREE.DoubleSide });
  const metal = cond.tinned ? new THREE.MeshStandardMaterial({ color: 0xd2d6dc, metalness: 1, roughness: 0.3 }) : new THREE.MeshStandardMaterial({ color: 0xd9875a, metalness: 1, roughness: 0.3 });
  const len = 0.9;
  // ---- the strands ----
  const sg = new THREE.Group();
  const positions = [[0, 0]];
  const hexS = r * Math.sqrt(C.fill * Math.PI / (1.5 * Math.sqrt(3))); // circumradius of a hexagon with C.fill × the strand's area
  const pitch = S.crimp === 'loose' ? 2 * r * C.gap * 1.05 : Math.sqrt(3) * hexS;
  for (let k = 0; k < 6; k++) positions.push([Math.cos(k * Math.PI / 3 + Math.PI / 6) * pitch, Math.sin(k * Math.PI / 3 + Math.PI / 6) * pitch]);
  const strandsN = cond.strands === 1 ? [[0, 0]] : positions;
  strandsN.forEach(([x, y], i) => {
    const solid1 = cond.strands === 1;
    const geo = S.crimp === 'loose' || solid1 ? new THREE.CylinderGeometry(solid1 ? awgD(cond.awg) / 2 : r, solid1 ? awgD(cond.awg) / 2 : r, len, 24) : new THREE.CylinderGeometry(hexS, hexS, len, 6);
    geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, metal);
    m.position.set(x, y, 0);
    if (S.crimp !== 'loose' && !solid1) m.rotation.z = Math.PI / 6;
    if (S.crimp === 'over') { m.scale.set(1.18, 0.78, 1); m.position.y *= 0.78; m.position.x *= 1.15; }
    if (S.crimp === 'over' && (i === 2 || i === 5)) m.material = new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.6, roughness: 0.4 });
    sg.add(m);
  });
  add(sg, { id: 'cstrands', info: 'crimpStrands', name: S.crimp === 'loose' ? 'Strands, still round: gaps between them' : S.crimp === 'right' ? 'Strands pressed into hexagons: no gaps' : 'Strands flattened; red ones nicked', labelAnchor: V(0, 0, len / 2) });
  // ---- the barrel (conductor crimp), end-on ----
  const bundleR = cond.strands === 1 ? awgD(cond.awg) / 2 : (S.crimp === 'loose' ? 2 * r * 1.05 + r : pitch + hexS * 0.9);
  const R = (S.crimp === 'loose' ? bundleR * 1.15 : bundleR) + 0.06;
  const pts = [];
  if (S.crimp === 'loose') {
    // an open U: the wings have not yet been rolled over
    for (let a = 200; a <= 340; a += 10) pts.push([Math.cos(a * Math.PI / 180) * R, Math.sin(a * Math.PI / 180) * R]);
    const L0 = pts[0], L1 = pts[pts.length - 1];
    pts.unshift([L0[0] - 0.04, L0[1] + 0.55]); pts.push([L1[0] + 0.04, L1[1] + 0.55]);
  } else {
    const k = C.close;
    // right half: from the bottom round to the top, then the tip curls down into the middle
    const half = [];
    for (let a = -90; a <= 70; a += 10) half.push([Math.cos(a * Math.PI / 180) * R, Math.sin(a * Math.PI / 180) * R * (S.crimp === 'over' ? 0.82 : 1)]);
    half.push([R * 0.32, R * 0.86], [R * 0.12, R * (0.86 - 0.12 * k)]);
    const left = half.slice().reverse().map(([x, y]) => [-x, y]);
    pts.push(...left, ...half.slice(1));
  }
  const bar = sheet(pts, 0.11, len * 0.6, brass);
  add(bar, { id: 'barrel', info: 'barrel', name: S.crimp === 'loose' ? 'Conductor barrel, open (before crimping)' : 'Conductor barrel, rolled into a "B"', labelAnchor: V(R, 0, 0) });
  return { frameSize: 2.2, unitMM: 1 };
}

export function buildJumperContact(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.jcon = { station: 'crimp', crimp: 'right', F: 1.0, plating: 'gold', ...(state.jcon || {}) };
  const cond = CONDUCTORS[state.v.jumper.cond];
  let frame = { frameSize: 2.2, unitMM: 1 };
  let touch = null;
  if (S.station === 'crimp') {
    if (cond.key === 'solid') S.station = 'touch';
    else frame = buildCrimpStation(group, parts, add, S, cond);
  }
  if (S.station === 'touch') {
    const g = new THREE.Group();
    touch = buildTouch(g, { lowColor: PLATINGS[S.plating].color, upColor: 0xb8c0c8 });
    add(g, { id: 'touch', info: 'aspots', name: 'Pin surface (below) and clip leaf (above), 120 µm square', labelAnchor: V(-60, 0, 60) });
    touch.set(S.F, S.plating);
    frame = { frameSize: 190, unitMM: 0.001 };
  }

  let hud = null, ui = null;
  function renderHud() {
    if (!hud) return;
    const h = holm(S.F, S.plating);
    const crimpTxt = {
      loose: 'Too loose: the strands are still round, with air between them. Air brings oxygen and water, the oxide grows, and the joint\'s resistance creeps up and jumps when the wire is moved. This is the classic intermittent jumper.',
      right: 'Correct: the die has pressed the strands into close-packed hexagons and the wings curl down into the bundle. The gaps are gone, the oxide skins have cracked, and fresh metal is pressed on fresh metal. No air can reach it again: a "gas-tight" joint, with no solder and no heat.',
      over: 'Too tight: the strands are flattened and two are nicked (red). It conducts well today, but nicked strands break after some bending, and the barrel may crack.',
    }[S.crimp];
    hud.innerHTML = `
      <div class="bt"><span style="color:var(--accent)">WHERE METAL MEETS METAL</span><span>${S.station === 'crimp' ? 'the crimp' : 'the touch'}</span></div>
      <div class="brow"><i>Station</i><div class="seg mini"><button data-h="crimp" class="${S.station === 'crimp' ? 'on' : ''}"${cond.key === 'solid' ? ' disabled title="A solid pre-formed jumper has no crimp"' : ''}>1 · The crimp</button><button data-h="touch" class="${S.station === 'touch' ? 'on' : ''}">2 · The touch</button></div></div>
      ${S.station === 'crimp' ? `
      <div class="brow"><i>Crimp</i><div class="seg mini">${Object.entries(CRIMPS).map(([k, c]) => `<button data-c="${k}" class="${S.crimp === k ? 'on' : ''}">${c.name}</button>`).join('')}</div></div>
      <div class="verdict">${crimpTxt}</div>
      <table><tr><td>One strand (34 AWG)</td><td>0.160 mm</td></tr><tr><td>Seven strands' copper</td><td>0.141 mm²</td></tr><tr><td>Barrel sheet (Typical)</td><td>≈ 0.2 mm</td></tr></table>` : `
      <div class="brow"><i>Force</i><input type="range" min="0.1" max="3" step="0.05" value="${S.F}" data-f><b>${S.F.toFixed(2)} N</b></div>
      <div class="brow"><i>Plating</i><div class="seg mini"><button data-p="gold" class="${S.plating === 'gold' ? 'on' : ''}">Gold</button><button data-p="tin" class="${S.plating === 'tin' ? 'on' : ''}">Tin</button></div></div>
      <table>
        <tr><td>Real contact area F / H</td><td>${Math.round(h.A * 1e12).toLocaleString('en-GB')} µm²</td></tr>
        <tr><td>Touching spots (Illustrative)</td><td>${h.n}</td></tr>
        <tr><td>One spot's radius</td><td>${si(h.a, 'm', 2)}</td></tr>
        <tr><td>Contact resistance (Holm)</td><td>${si(h.R, 'Ω', 2)}</td></tr>
      </table>
      <div class="verdict">The two faces look flat but touch only at a few peaks (yellow). Current must squeeze through them (blue lines), and that squeeze is the contact's resistance. More force flattens the peaks and adds spots. ${S.plating === 'tin' ? 'Tin is soft, so it makes many big spots, but its oxide adds a film (included here) and grows again if the contact slides back and forth.' : 'Gold is hard, so the spots are small, but it never oxidises: the reason good connectors are gold-plated where they touch.'}</div>`}`;
    hud.querySelectorAll('[data-h]').forEach((b) => { b.onclick = () => { S.station = b.dataset.h; ui.reload(); }; });
    hud.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { S.crimp = b.dataset.c; ui.reload(); }; });
    hud.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { S.plating = b.dataset.p; touch.set(S.F, S.plating); renderHud(); ui.invalidate(); }; });
    const f = hud.querySelector('[data-f]');
    if (f) f.oninput = () => { S.F = +f.value; touch.set(S.F, S.plating); renderHud(); ui.invalidate(); };
  }
  return {
    group, parts, unitMM: frame.unitMM,
    frameCenter: V(0, S.station === 'touch' ? 10 : 0, 0), frameSize: frame.frameSize, viewDir: S.station === 'touch' ? V(0.6, 0.55, 0.9) : V(0.35, 0.3, 1), frameScale: 0.9,
    init(u) { ui = u; hud = u.hud.show(); renderHud(); },
    stop() { hud = null; },
  };
}
