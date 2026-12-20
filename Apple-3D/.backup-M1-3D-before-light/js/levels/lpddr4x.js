// Step 3: one LPDDR4X package opened up: substrate, stacked DRAM dies, bond wires, mould, balls.
// LPDDR4 organisation (2 channels × 16 bit per die, 8 banks per channel) is Standard (JEDEC JESD209-4);
// the number of dies, their size and the package geometry are Illustrative.
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces, instanced } from './common.js';
import { V } from './kit.js';
import { DRAMP } from '../data/m1.js';
import { mmTexture, chipTop } from '../util/textures.js';

const DIE_GB = 2; // a 16 Gbit die = 2 GB (Illustrative choice; common for LPDDR4X of this period)

export const LPINFO = {
  levelInfo(level, s) {
    if (level !== 'lpddr4x') return null;
    const n = s.ram.perPkg / DIE_GB;
    return {
      title: 'LPDDR4X memory package', subtitle: `${s.ram.perPkg} GB · ${n} dies of 16 Gbit (Illustrative) · 4 channels × 16 bit`, badge: 'Typical',
      what: `One of the M1's two memory packages, opened: ${n} DRAM dies stacked like a staircase on a small substrate, joined to it by gold bond wires, sealed in black mould, with solder balls underneath. Each die is two independent 16-bit channels, each channel eight banks of the same 1T1C cells you met in RAM-3D.`,
      why: 'LPDDR ("low-power DDR") was made for phones: narrow 16-bit channels, very low signalling voltage, and a deep self-refresh for sleep. Short wires on the M1 package let it run at 4,266 MT/s while swinging only 0.6 V.',
      deeper: [
        'The "X" in LPDDR4X: the output voltage (VDDQ) drops from 1.1 V in LPDDR4 to 0.6 V; the energy to signal a bit falls by about (1.1 ÷ 0.6)² ≈ 3.4 times (derived from E = C × V²).',
        'Each 16-bit channel sends 16 transfers per command (burst length 16): 16 × 16 bits = 32 bytes, half of a 64-byte cache line; LPDDR4 can also do bursts of 32.',
        'Self-refresh: in sleep the die refreshes its own cells, so the M1 can switch its memory controllers off. This is part of why a sleeping MacBook loses so little battery.',
        'For the cells themselves, open RAM-3D (DDR4, but the bank, row and 1T1C cell are the same idea).',
      ],
      facts: [['Channels per die', '2 × 16 bit (Standard)'], ['Banks per channel', '8 (Standard)'], ['Burst length', '16 or 32 (Standard)'], ['I/O voltage VDDQ', '0.6 V (Standard)'], ['Core voltages', '1.8 V and 1.1 V (Standard)'], ['Dies', `${n} × 16 Gbit (Illustrative)`], ['Data rate', '4,266 MT/s']],
      html: '<p style="margin-top:12px"><a class="open" style="text-decoration:none" href="' + location.protocol + '//' + location.hostname + ':8000/" target="_blank">Open RAM-3D (cells, banks) ›</a><small style="color:#64748b">Needs RAM-3D running: in Components-3D/RAM-3D, ./run.sh</small></p>',
      hint: 'Drag Explode to fan the dies apart. Press "Light the channels" to see which half of each die serves which channel.',
      actions: [['ch', '◐ Light the channels: A, then B'], ['refresh', '↻ Self-refresh (sleep)']],
      space: 'DRAM in orbit suffers single-event upsets (a particle flips a cell) and, worse, functional interrupts that hang a whole die. Space computers use ECC across extra chips and scrub memory continuously; the M1, a consumer chip, has no ECC on its LPDDR4X (Typical).',
    };
  },
  PARTS: {
    lpDie: (s, i) => ({ title: `DRAM die ${i + 1}`, subtitle: '16 Gbit · 2 channels × 8 banks', badge: 'Illustrative', what: 'One DRAM die: two independent halves (channel A and channel B), each with eight banks of cells and its own 16 data pads.', why: 'Two narrow channels per die let the controller serve two requests at once, and keep each channel\'s wires short.', facts: [['Capacity', '16 Gbit = 2 GB (Illustrative)'], ['Organisation', '2 ch × 8 banks (Standard)']] }),
    lpWires: () => ({ title: 'Bond wires', subtitle: 'gold wires from each die\'s pads', badge: 'Typical', what: 'Fine gold wires from the edge pads of each die down to the package substrate.', why: 'A staircase stack leaves each die\'s pad row uncovered, so every die can be wired.' }),
    lpMould: () => ({ title: 'Mould compound', subtitle: 'black epoxy', badge: 'Typical', what: 'The black body you see on the M1 package.', why: 'It protects the dies and wires from moisture and knocks.' }),
    lpSub: () => ({ title: 'Package substrate', subtitle: 'small circuit board', badge: 'Illustrative', what: 'Routes each die\'s pads to the balls.', why: 'Fan-out from fine pads to the coarser ball grid.' }),
    lpBalls: () => ({ title: 'Solder balls', subtitle: 'onto the M1 substrate', badge: 'Illustrative', what: 'Join this package to the M1 substrate, a few millimetres from the die.', why: 'The shorter these routes, the lower the voltage the signals need.' }),
  },
};

function dieTexture(w, d) {
  return mmTexture(w, d, 60, (ctx, W, H) => {
    ctx.fillStyle = '#5b6474'; ctx.fillRect(0, 0, W, H);
    for (let half = 0; half < 2; half++) {
      const x0 = half * W / 2;
      for (let b = 0; b < 8; b++) {
        const bx = x0 + 0.25 + (b % 4) * (W / 2 - 0.5) / 4, bz = 0.3 + Math.floor(b / 4) * (H / 2 + 0.2);
        ctx.fillStyle = half ? '#3b5b8a' : '#3d6e5b';
        ctx.fillRect(bx, bz, (W / 2 - 0.5) / 4 - 0.15, H / 2 - 0.9);
        ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '0.5px DejaVu Sans, sans-serif';
        ctx.fillText(`${half ? 'B' : 'A'}${b}`, bx + 0.12, bz + 0.6);
      }
    }
    ctx.fillStyle = '#c9a34a';
    for (let i = 0; i < 28; i++) ctx.fillRect(0.2 + i * (W - 0.4) / 28, H / 2 - 0.35, 0.18, 0.3);
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = '0.45px DejaVu Sans, sans-serif';
    ctx.fillText('channel A', 0.3, H - 0.15); ctx.fillText('channel B', W / 2 + 0.3, H - 0.15);
  });
}

export function buildLpddr4x(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.lp || (state.lp = { ch: -1, refresh: false });
  S.ch = -1; S.refresh = false;
  const n = s.ram.perPkg / DIE_GB;
  const sub = 0.25, dieT = 0.08, gap = 0.03, step = 0.45;
  const dw = 9.6, dd = 7.8;

  const subM = boxWithFaces(DRAMP.x, sub, DRAMP.z, MAT.fr4Edge(), MAT.substrate(), MAT.substrate());
  subM.position.y = -sub / 2;
  add(subM, { id: 'lpSub', info: 'lpSub', name: 'Substrate', labelMinExplode: 0.3, labelAnchor: V(DRAMP.x / 2, 0, DRAMP.z / 2) });

  const mats = [];
  for (let i = 0; i < n; i++) {
    const top = MAT.textured(dieTexture(dw, dd), { roughness: 0.35, metalness: 0.2 });
    mats.push(top);
    const d = boxWithFaces(dw, dieT, dd, MAT.silicon(), top, MAT.silicon());
    d.position.set(-0.6 + i * step, (i + 0.5) * (dieT + gap), -0.2 - i * step * 0.3);
    add(d, { id: `lpDie${i}`, info: 'lpDie', extra: i, name: `Die ${i + 1}`, labelMinExplode: 0.25, labelAnchor: V(dw / 2, dieT / 2, -dd / 2), explode: V(0, 1.4 + i * 1.3, 0) });
  }
  const wires = new THREE.Group();
  const wm = new THREE.MeshStandardMaterial({ color: 0xffcc55, metalness: 1, roughness: 0.25 });
  for (let i = 0; i < n; i++) for (let k = 0; k < 10; k++) {
    const z = -0.2 - i * step * 0.3 - dd / 2 + 0.6 + k * (dd - 1.2) / 9;
    const xa = -0.6 + i * step - dw / 2 + 0.2, ya = (i + 1) * (dieT + gap);
    const a = V(xa, ya, z), b = V(-DRAMP.x / 2 + 0.6, 0.01, z), c = V((xa + b.x) / 2, ya + 0.3, z);
    wires.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, c, b), 10, 0.025, 5), wm));
  }
  add(wires, { id: 'lpWires', info: 'lpWires', name: 'Bond wires', labelMinExplode: 2 });

  const mt = MAT.textured(chipTop(DRAMP.x, DRAMP.z, ['SK hynix', `LPDDR4X ${s.ram.perPkg} GB`, '4266 MT/s'], '#1b1d22', 0.8), { transparent: true, opacity: 0.35, depthWrite: false });
  const side = new THREE.MeshStandardMaterial({ color: 0x1b1d22, transparent: true, opacity: 0.3, depthWrite: false });
  const mould = boxWithFaces(DRAMP.x, DRAMP.t, DRAMP.z, side, mt, side);
  mould.position.y = DRAMP.t / 2; mould.userData.isShell = true; mould.renderOrder = 3;
  add(mould, { id: 'lpMould', info: 'lpMould', name: 'Mould compound', labelAnchor: V(-DRAMP.x / 2 + 1, DRAMP.t, DRAMP.z / 2), explode: V(0, 4 + n * 1.3, 0) });

  const bp = [];
  const rx = Math.floor((DRAMP.x - 1) / DRAMP.ballPitch), rz = Math.floor((DRAMP.z - 1) / DRAMP.ballPitch);
  for (let a = 0; a < rx; a++) for (let b = 0; b < rz; b++) bp.push([(a - (rx - 1) / 2) * DRAMP.ballPitch, 0, (b - (rz - 1) / 2) * DRAMP.ballPitch]);
  const balls = instanced(new THREE.SphereGeometry(DRAMP.ballR, 8, 6), MAT.solder(), bp, [1, 0.8, 1]);
  balls.position.y = -sub - DRAMP.ballR * 0.7;
  add(balls, { id: 'lpBalls', info: 'lpBalls', name: 'Solder balls', labelMinExplode: 0.3, labelAnchor: V(DRAMP.x / 2 - 0.5, 0, DRAMP.z / 2 - 0.5), explode: V(0, -2.5, 0) });

  // Channel lighting: a translucent overlay over half of every die.
  const overlays = [];
  for (let i = 0; i < n; i++) {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(dw / 2 - 0.1, dd - 0.2), new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.4, depthWrite: false, depthTest: false })); o.renderOrder = 6;
    o.rotation.x = -Math.PI / 2; o.visible = false; o.position.y = dieT / 2 + 0.005;
    parts.find((p) => p.userData.part.id === `lpDie${i}`).add(o);
    overlays.push(o);
  }
  let t = 0;
  const update = (dt, viewer) => {
    wires.visible = viewer.explode < 0.12;
    if (!S.refresh) return false;
    t += dt;
    mats.forEach((m, i) => m.emissive.setRGB(0, 0.12 + 0.12 * Math.sin(t * 3 + i), 0.08));
    viewer.invalidate();
    return true;
  };
  const act = (id, ui) => {
    if (id === 'ch') {
      S.ch = S.ch >= 1 ? -1 : S.ch + 1;
      overlays.forEach((o) => { o.visible = S.ch >= 0; o.position.x = S.ch === 0 ? -dw / 4 : dw / 4; o.material.color.setHex(S.ch === 0 ? 0x22c55e : 0x3b82f6); });
      if (S.ch < 0) { ui.caption(0); return; }
      ui.caption(S.ch + 1, 2, S.ch === 0
        ? 'Channel A: the left half of every die (banks A0 to A7), with its own 16 data wires and its own command wires. It works independently of channel B: the M1 can send a request to each half at the same moment.'
        : `Channel B: the right half (banks B0 to B7). Each package must provide four 16-bit channels. How its dies are wired to them is not published: with ${n} dies, ${n === 2 ? 'each half of each die can be one channel (2 dies × 2 halves = 4)' : 'two dies can share each channel, the controller choosing between them with "chip select" lines'} (Illustrative). Two packages × 4 channels = the M1's 8 channels, 128 bits.`, 'Standard');
      return;
    }
    if (id === 'refresh') {
      S.refresh = !S.refresh;
      if (!S.refresh) { mats.forEach((m) => m.emissive.setHex(0x000000)); ui.caption(0); return; }
      ui.caption(1, -1, 'Self-refresh: when the Mac sleeps, the M1 tells the memory to look after itself. Each die then refreshes its own rows on an internal timer (DRAM cells leak; RAM-3D showed the capacitor draining in milliseconds), and the M1\'s memory controllers and PHYs can be switched off. The memory keeps your open work for days on a little power.', 'Standard');
    }
  };
  return { key: 'lpddr4x', group, parts, frameScale: 1.05, viewDir: V(-0.5, 0.75, 0.9), initialExplode: 0.6, update, act, stop: () => {} };
}
