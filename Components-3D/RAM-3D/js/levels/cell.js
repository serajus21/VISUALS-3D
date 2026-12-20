// Level 5: one 1T1C DRAM cell: a recessed-gate access transistor and a tall cylindrical
// capacitor. Units: nanometres (unitMm = 1e-6). Structure Typical of modern DRAM (buried
// wordline, cylinder capacitor); dimensions Illustrative (the real capacitor is taller still).
import * as THREE from 'three';
import { makePart } from './common.js';
import { PHYS, electrons } from '../data/physics.js';

const CAP_H = 300, CAP_Y0 = 52, CAP_X = 26;
const TAU_MS = 480;            // leakage time constant of this (weak) cell, Illustrative
const MARGIN_V = 0.105;        // below VH + margin a stored 1 risks being misread

function mat(color, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...o }); }

export function buildCell() {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };

  // ----- Silicon substrate (p-type) -----
  const si = new THREE.Mesh(new THREE.BoxGeometry(120, 90, 60), mat(0x6b7280, { transparent: true, opacity: 0.45, depthWrite: false }));
  si.position.y = -45; si.userData.shell = true;
  add(si, { labelMinExplode: 0.3, id: 'psub', info: 'psub', name: 'Silicon (p-type)', explode: new THREE.Vector3(0, -60, 0), labelAnchor: new THREE.Vector3(-55, 30, 0) });

  // ----- Shallow-trench isolation -----
  const sti = new THREE.Group();
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(18, 70, 60), mat(0xe2e8f0, { transparent: true, opacity: 0.55, depthWrite: false }));
    b.position.set(s * 51, -35, 0); sti.add(b);
  }
  sti.userData.shell = true;
  add(sti, { labelMinExplode: 0.3, id: 'sti', info: 'sti', name: 'Isolation (oxide)', explode: new THREE.Vector3(0, -30, 0), labelAnchor: new THREE.Vector3(51, 0, 0) });

  // ----- n+ source and drain -----
  const nplus = new THREE.Group();
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(32, 18, 60), mat(0xd946ef, { roughness: 0.6 }));
    b.position.set(s * 26, -9, 0); nplus.add(b);
  }
  add(nplus, { labelMinExplode: 0.3, id: 'nplus', info: 'nplus', name: 'n+ source / drain', explode: new THREE.Vector3(0, 25, 0), labelAnchor: new THREE.Vector3(-26, -9, 30) });

  // ----- Gate oxide liner and buried wordline in its trench -----
  const gox = new THREE.Mesh(new THREE.BoxGeometry(21, 47, 60), mat(0xfef3c7, { transparent: true, opacity: 0.6, depthWrite: false }));
  gox.position.y = -23.5;
  add(gox, { labelMinExplode: 0.3, id: 'gox', info: 'gox', name: 'Gate oxide', explode: new THREE.Vector3(0, -45, 0), labelAnchor: new THREE.Vector3(10, -40, 30) });
  const wlMat = mat(0xffb020, { metalness: 0.6, roughness: 0.35, emissive: 0xff8c00, emissiveIntensity: 0 });
  const wl = new THREE.Group();
  const gate = new THREE.Mesh(new THREE.BoxGeometry(13, 28, 90), wlMat);
  gate.position.y = -29;
  const capN = new THREE.Mesh(new THREE.BoxGeometry(13, 14, 90), mat(0x94a3b8));
  capN.position.y = -8;
  wl.add(gate, capN);
  add(wl, { id: 'wlgate', info: 'wlgate', name: 'Wordline (buried gate)', explode: new THREE.Vector3(0, -90, 0), labelAnchor: new THREE.Vector3(0, -29, 45) });

  // ----- Channel: appears when the wordline is high -----
  const chCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-13, -12, 0), new THREE.Vector3(-13, -44, 0), new THREE.Vector3(0, -51, 0),
    new THREE.Vector3(13, -44, 0), new THREE.Vector3(13, -12, 0)]);
  const chMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0, depthWrite: false });
  const channel = new THREE.Mesh(new THREE.TubeGeometry(chCurve, 40, 2.5, 8, false), chMat);
  channel.raycast = () => {};
  gox.add(channel); channel.position.y = 23.5;

  // ----- Bitline contact and bitline -----
  const blMat = mat(0x38bdf8, { metalness: 0.6, roughness: 0.3, emissive: 0x0369a1, emissiveIntensity: 0.2 });
  const bl = new THREE.Group();
  const blc = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 30, 16), mat(0x9ca3af, { metalness: 0.7, roughness: 0.3 }));
  blc.position.set(-26, 15, 0);
  const line = new THREE.Mesh(new THREE.BoxGeometry(14, 12, 110), blMat);
  line.position.set(-26, 36, 0);
  bl.add(blc, line);
  add(bl, { id: 'blc', info: 'blCell', name: 'Bitline and its contact', explode: new THREE.Vector3(-40, 60, 0), labelAnchor: new THREE.Vector3(-26, 42, 55) });

  // ----- Storage-node contact -----
  const snc = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, CAP_Y0, 16), mat(0x9ca3af, { metalness: 0.7, roughness: 0.3 }));
  snc.position.set(CAP_X, CAP_Y0 / 2, 0);
  add(snc, { id: 'snc', info: 'snc', name: 'Storage-node contact', explode: new THREE.Vector3(0, 40, 0) });

  // ----- Capacitor: bottom electrode (storage node), dielectric, plate -----
  const be = new THREE.Group();
  const beSide = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, CAP_H, 32, 1, true), mat(0xc0c7d1, { metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide }));
  const beBot = new THREE.Mesh(new THREE.CircleGeometry(16, 32), beSide.material);
  beBot.rotation.x = -Math.PI / 2; beBot.position.y = -CAP_H / 2;
  be.add(beSide, beBot);
  be.position.set(CAP_X, CAP_Y0 + CAP_H / 2, 0);
  add(be, { id: 'be', info: 'be', name: 'Storage node (bottom electrode)', explode: new THREE.Vector3(0, 80, 0), labelAnchor: new THREE.Vector3(16, 0, 0) });

  const diel = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, CAP_H + 4, 32, 1, true),
    mat(0x86efac, { transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
  diel.position.set(CAP_X, CAP_Y0 + CAP_H / 2 + 2, 0);
  diel.userData.shell = true;
  add(diel, { id: 'diel', info: 'diel', name: 'Capacitor dielectric', explode: new THREE.Vector3(0, 220, 0), labelAnchor: new THREE.Vector3(18, CAP_H * 0.2, 0) });

  const plateMat = mat(0x8b95a5, { metalness: 0.75, roughness: 0.35, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
  const plate = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(23, 23, CAP_H + 14, 32, 1, true), plateMat);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 13.5, CAP_H - 6, 24), plateMat);
  core.position.y = 3;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(23, 23, 8, 32), plateMat);
  lid.position.y = CAP_H / 2 + 11;
  plate.add(outer, core, lid);
  plate.position.set(CAP_X, CAP_Y0 + CAP_H / 2 + 4, 0);
  plate.userData.shell = true;
  add(plate, { id: 'plate', info: 'plate', name: 'Cell plate (top electrode)', explode: new THREE.Vector3(0, 420, 0), labelAnchor: new THREE.Vector3(23, CAP_H * 0.35, 0) });

  // ----- Stored charge, drawn as particles inside the storage node -----
  const NP = 90;
  const pos = new Float32Array(NP * 3);
  for (let i = 0; i < NP; i++) {
    const a = Math.random() * Math.PI * 2, r = 15.2 + Math.random() * 0.6;
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = (Math.random() - 0.5) * (CAP_H - 20); pos[i * 3 + 2] = Math.sin(a) * r;
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color: 0xfb923c, size: 6, sizeAttenuation: true, depthTest: false, transparent: true });
  const charge = new THREE.Points(pg, pm);
  charge.raycast = () => {};
  charge.renderOrder = 5;
  be.add(charge);

  // ----- Simulation -----
  const sim = {
    v: PHYS.VARRAY,        // cell voltage
    blV: PHYS.VH,          // bitline voltage
    wl: 0,                 // 0..1 wordline level
    simMs: 0,              // simulated time for leakage (ms)
    history: [],           // [ms, v]
    anim: null,            // running animation
    lastRead: null,
    autoRefresh: true,
    leaking: false,
    nextRefresh: 64,
    events: [],            // refresh markers [ms]
    apply() {
      wlMat.emissiveIntensity = sim.wl * 1.2;
      chMat.opacity = sim.wl * 0.85;
      const d = (sim.v - PHYS.VH) / PHYS.VH;
      pg.setDrawRange(0, Math.round(Math.min(1, Math.abs(d)) * NP));
      pm.color.set(d >= 0 ? 0xfb923c : 0x3b82f6);
      const b = Math.max(0, Math.min(1, sim.blV / PHYS.VARRAY));
      blMat.emissiveIntensity = 0.15 + b * 0.9;
    },
    // Animated operations, run by update(dt) in seconds of real time.
    start(kind, arg) {
      const v0 = sim.v;
      sim.anim = { kind, t: 0, v0, arg };
      if (kind === 'read' || kind === 'refresh') {
        const shared = PHYS.VH + (v0 - PHYS.VH) * PHYS.K;
        const dv = shared - PHYS.VH;
        sim.anim.shared = shared; sim.anim.dv = dv;
        sim.anim.result = dv >= 0 ? 1 : 0;
        sim.anim.risky = Math.abs(dv) < MARGIN_V * PHYS.K;
      }
    },
    update(dt) {
      let changed = false;
      if (sim.anim) {
        const a = sim.anim; a.t += dt; changed = true;
        const k = (x0, x1) => Math.max(0, Math.min(1, (a.t - x0) / (x1 - x0)));
        if (a.kind === 'write') {
          const target = a.arg ? PHYS.VARRAY : 0;
          sim.wl = Math.min(k(0, 0.25), 1 - k(1.0, 1.25));
          sim.blV = PHYS.VH + (target - PHYS.VH) * Math.min(k(0.1, 0.3), 1 - k(1.3, 1.5));
          if (a.t > 0.3 && a.t < 1.0) sim.v = a.v0 + (target - a.v0) * k(0.3, 0.9);
          if (a.t >= 1.5) { sim.v = target; sim.anim = null; sim.lastRead = null; }
        } else {
          const target = a.result ? PHYS.VARRAY : 0;
          sim.wl = Math.min(k(0, 0.3), 1 - k(1.8, 2.1));
          if (a.t < 0.9) { // charge sharing
            const s = k(0.3, 0.8);
            sim.blV = PHYS.VH + (a.shared - PHYS.VH) * s;
            sim.v = a.v0 + (a.shared - a.v0) * s;
          } else if (a.t < 1.8) { // sense and restore
            const s = k(0.9, 1.5);
            sim.blV = a.shared + (target - a.shared) * s;
            sim.v = a.shared + (target - a.shared) * s;
          } else {
            sim.v = target;
            sim.blV = target + (PHYS.VH - target) * k(2.1, 2.4);
          }
          if (a.t >= 2.4) {
            sim.blV = PHYS.VH; sim.anim = null;
            sim.lastRead = { kind: a.kind, result: a.result, dv: a.dv, risky: a.risky };
            if (a.kind === 'refresh') sim.events.push(sim.simMs);
          }
        }
      }
      if (sim.leaking && !sim.anim) { // time-lapse: 1 real second = 100 ms
        const step = dt * 100;
        sim.simMs += step;
        sim.v *= Math.exp(-step / TAU_MS);
        if (sim.autoRefresh && sim.simMs >= sim.nextRefresh) {
          sim.nextRefresh += 64;
          const dv = (sim.v - PHYS.VH) * PHYS.K;
          sim.v = dv >= 0 ? PHYS.VARRAY : 0; // instantaneous refresh: read and restore
          sim.events.push(sim.simMs);
        }
        changed = true;
      }
      if (changed) {
        sim.history.push([sim.simMs, sim.v]);
        if (sim.history.length > 2000) sim.history.shift();
        sim.apply();
      }
      return changed;
    },
    electrons: () => electrons(sim.v),
    TAU_MS, MARGIN_V,
  };
  sim.apply();
  sim.history.push([0, sim.v]);

  return { key: 'cell', group, parts, unitMm: 1e-6, frameScale: 1.35, frameAssembled: true, viewDir: new THREE.Vector3(0.9, 0.3, 1.0), sim };
}
