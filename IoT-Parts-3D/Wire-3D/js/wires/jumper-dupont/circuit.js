// Level 0 for the jumper: the LED circuit you know from Diode-3D, with the two jumpers at true size.
// Uno pin 13 → jumper → breadboard strip 5 → 220 Ω → strip 10 → LED → strip 11 → jumper → Uno GND.
// The live panel computes each jumper's resistance and voltage drop for the conductor chosen in the
// header, and "Switch on" shows, in slow motion, the field filling the wire while one electron barely moves.
//
// Axes (millimetres): x to the right, y up, z towards you; y = 0 is the breadboard's top face.
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { buildUno, socketTop, UNO } from '../../shared/uno.js';
import { buildBreadboard, buildClip, hole, BB, colX } from '../../shared/breadboard.js';
import { jumperWire, COLORS } from './geometry.js';
import { CONDUCTORS, resistance, drift, condArea, si, fmtTime } from '../../shared/physics.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const LED_MODEL = { vf: 1.85, rPin: 25, r: 220, vcc: 5 };   // Typical: red AlGaInP LED; pin 25 Ω as in Diode-3D

export function circuitCurrent(cond, lenM) {
  const rw = resistance(cond, lenM);
  const I = (LED_MODEL.vcc - LED_MODEL.vf) / (LED_MODEL.r + LED_MODEL.rPin + 2 * rw);
  return { rw, I };
}

export function buildJumperCircuit(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.jc = { len: 0.2, on: false, ...(state.jc || {}) };
  const cond = CONDUCTORS[state.v.jumper.cond];
  const ends = state.v.jumper.ends;

  // ---------- breadboard ----------
  const bb = buildBreadboard();
  bb.userData.body.userData.isShell = true;
  add(bb, { id: 'bb', info: 'breadboard', name: 'Breadboard (400 tie points)', explode: V(0, -10, 0), labelAnchor: V(BB.w / 2 - 8, 0, BB.d / 2 - 3) });
  bb.userData.shell = false;
  // the clips under the three strips this circuit uses (visible with X-ray or Explode)
  for (const c of [5, 10, 11]) {
    const clip = buildClip(); clip.position.set(colX(c), 0, 3.81 + 2 * BB.p);
    add(clip, { id: `clip${c}`, info: 'clip', extra: c, name: `Spring clip, strip ${c} (a–e)`, drill: 'contact', explode: V(0, -12, 0), labelMinExplode: 0.4 }, bb);
  }

  // ---------- Uno ----------
  const uno = buildUno();
  uno.position.set(-92, -BB.h, -6);
  add(uno, { id: 'uno', info: 'uno', name: 'Arduino Uno R3', explode: V(-10, 0, 0), labelAnchor: V(-12, UNO.t, 10) });
  group.updateMatrixWorld(true);
  const sockW = (n) => uno.localToWorld(socketTop(n).clone());

  // ---------- resistor and LED ----------
  const res = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 6.2, 20), new THREE.MeshStandardMaterial({ color: 0xd8c29a, roughness: 0.6 }));
  body.rotation.z = Math.PI / 2; body.position.y = 4; res.add(body);
  [[0xdc2626, -1.8], [0xdc2626, -0.9], [0x7a4a25, 0], [0xd4af37, 1.8]].forEach(([c, x]) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.93, 0.93, 0.45, 20), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })); b.rotation.z = Math.PI / 2; b.position.set(x, 4, 0); res.add(b); });
  const legM = new THREE.MeshStandardMaterial({ color: 0xc8cdd4, metalness: 1, roughness: 0.3 });
  const xa = colX(5), xb = colX(10), zr = hole(5, 'b').z;
  const leg = (pts) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 24, 0.25, 6), legM);
  const cx = (xa + xb) / 2;
  res.add(leg([V(xa - cx, -6, 0), V(xa - cx, 3.2, 0), V(xa - cx + 0.6, 4, 0), V(-3.1, 4, 0)]));
  res.add(leg([V(xb - cx, -6, 0), V(xb - cx, 3.2, 0), V(xb - cx - 0.6, 4, 0), V(3.1, 4, 0)]));
  res.position.set(cx, 0, zr);
  add(res, { id: 'res', info: 'res', name: '220 Ω resistor', explode: V(0, 10, 0), labelAnchor: V(0, 5, 0) });

  const led = new THREE.Group();
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xc81e1e, transparent: true, opacity: 0.85, roughness: 0.2, emissive: 0xff2a2a, emissiveIntensity: 0 });
  const dome = new THREE.Mesh(new THREE.CapsuleGeometry(2.5, 3.2, 8, 20), ledMat); dome.position.y = 9.5; led.add(dome);
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 1, 24), ledMat); flange.position.y = 6.4; led.add(flange);
  const zl = hole(10, 'd').z, x1 = colX(10), x2 = colX(11), lx = (x1 + x2) / 2;
  led.add(leg([V(x1 - lx, -6, 0), V(x1 - lx, 6, 0)]));
  led.add(leg([V(x2 - lx, -6, 0), V(x2 - lx, 6, 0)]));
  led.position.set(lx, 0, zl);
  add(led, { id: 'led', info: 'led', name: 'Red LED (Diode-3D)', explode: V(0, 14, 0), labelAnchor: V(0, 12, 0) });

  // ---------- the two jumpers (always male–male here: only a male pin fits a breadboard hole or the Uno's socket) ----------
  const p13 = sockW('D13'), pG = sockW('GND');
  const wA = jumperWire(p13, hole(5, 'a'), COLORS.yellow, 'mm', { lift: 26 });
  const wB = jumperWire(pG, hole(11, 'a'), COLORS.black, 'mm', { lift: 20 });
  add(wA, { id: 'j13', info: 'jumper', extra: 'sig', name: 'Jumper: pin 13 → strip 5', drill: 'assembly', explode: V(0, 16, 6), labelAnchor: wA.userData.curve.getPoint(0.5) });
  add(wB, { id: 'jgnd', info: 'jumper', extra: 'gnd', name: 'Jumper: strip 11 → GND', drill: 'assembly', explode: V(0, 10, 12), labelAnchor: wB.userData.curve.getPoint(0.55) });

  // glow tubes that grow along the jumpers when the field front passes (drawRange animation)
  const glowM = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.55, depthWrite: false });
  const glow = [wA, wB].map((w) => { const t = new THREE.Mesh(new THREE.TubeGeometry(w.userData.curve, 80, 0.95, 10, false), glowM); t.geometry.setDrawRange(0, 0); w.add(t); return t; });
  // the tagged electron (blue), near the Uno end of the pin-13 jumper
  const eDot = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10), new THREE.MeshBasicMaterial({ color: 0x60a5fa }));
  eDot.position.copy(wA.userData.curve.getPoint(0.12)); wA.add(eDot);

  // ---------- live behaviour ----------
  let hud = null, ui = null, anim = null, sinceOn = 0;
  const calc = () => {
    const { rw, I } = circuitCurrent(cond, S.len);
    const v = drift(I, condArea(cond));
    return { rw, I, v, drop: I * rw, p: I * I * rw };
  };
  function setOn(on) {
    S.on = on; sinceOn = 0;
    ledMat.emissiveIntensity = 0;
    glow.forEach((t) => { t.geometry.setDrawRange(0, 0); t.visible = true; });
    anim = on ? { t: 0 } : null;
    renderHud(); ui?.invalidate();
  }
  function renderHud() {
    if (!hud) return;
    const c = calc();
    const fieldT = S.len / (0.95 * 3e8); // Illustrative: a bare wire in air carries the front at nearly c
    hud.innerHTML = `
      <div class="bt"><span style="color:var(--accent)">THE CIRCUIT · LIVE</span><span>${cond.short}</span></div>
      <div class="brow"><i>Pin 13</i><div class="seg mini"><button data-h="on" class="${S.on ? 'on' : ''}">HIGH (switch on)</button><button data-h="off" class="${S.on ? '' : 'on'}">LOW</button></div></div>
      <div class="brow"><i>Length</i><div class="seg mini">${[0.1, 0.2, 0.3].map((l) => `<button data-len="${l}" class="${S.len === l ? 'on' : ''}">${l * 100} cm</button>`).join('')}</div></div>
      <table>
        <tr><td>Current through both jumpers</td><td>${si(c.I, 'A')}</td></tr>
        <tr><td>Resistance of one jumper</td><td>${si(c.rw, 'Ω')}</td></tr>
        <tr><td>Voltage it drops</td><td>${si(c.drop, 'V')}</td></tr>
        <tr><td>Heat in it</td><td>${si(c.p, 'W')}</td></tr>
        <tr><td>Electron drift speed</td><td>${si(c.v, 'm/s')}</td></tr>
        <tr><td>One electron, end to end</td><td>${fmtTime(S.len / c.v)}</td></tr>
        <tr><td>The field, end to end</td><td>≈ ${si(fieldT, 's', 2)}</td></tr>
        <tr><td>Tagged electron moved since ON</td><td id="eMoved">${S.on ? '0 nm' : '-'}</td></tr>
      </table>
      <div class="verdict">${ends !== 'mm' ? '<b>Note:</b> a female end cannot go into a breadboard hole or the Uno\'s socket, so this circuit always uses male–male jumpers. Female ends are for module pins: see the Assembly level. ' : ''}${S.on
        ? `The LED is lit. Each jumper drops only ${si(c.drop, 'V', 2)} out of 5 V: ${cond.mat === 'ccs' ? 'more than copper, yet still harmless for an LED. It would matter for a motor or a long power lead.' : 'harmless. The resistor and the LED take almost all of it.'}`
        : 'Press HIGH. In slow motion (about a billion times slower than life) the yellow front of the electric field runs along both jumpers in about a nanosecond, and the LED lights. The blue electron hardly moves at all.'}</div>`;
    hud.querySelectorAll('[data-h]').forEach((b) => { b.onclick = () => setOn(b.dataset.h === 'on'); });
    hud.querySelectorAll('[data-len]').forEach((b) => { b.onclick = () => { S.len = +b.dataset.len; renderHud(); ui?.refresh(); }; });
  }

  return {
    group, parts,
    frameCenter: V(-30, 6, 0), frameSize: 150, viewDir: V(0.2, 0.75, 0.9), frameScale: 0.8, hudShift: 170,
    init(u) { ui = u; hud = u.hud.show(); renderHud(); if (S.on) ledMat.emissiveIntensity = 3; },
    stop() { hud = null; },
    update(dt) {
      if (anim) {
        anim.t += dt / 1.6;
        const k = Math.min(1, anim.t);
        glow.forEach((t) => t.geometry.setDrawRange(0, Math.floor(t.geometry.index.count * k / 6) * 6));
        if (k >= 1) { anim = null; ledMat.emissiveIntensity = 3; glow.forEach((t) => { t.visible = false; }); ui?.toast('About 1 ns of real time. In it the blue electron moved about 10 femtometres: a hundred-thousandth of the gap between two atoms.'); }
        return true;
      }
      if (S.on && hud) {
        sinceOn += dt;
        const el = document.getElementById('eMoved');
        if (el) el.textContent = si(calc().v * sinceOn, 'm', 2);
      }
      return false;
    },
  };
}
