// Level 3 for the jumper: the wire cut square, four kinds side by side at the same scale, and a bending
// test. Units: millimetres. Gauge sizes Standard (AWG); insulation diameters Typical; copper skin of the
// clad wires drawn at 10 % of the area (CCA, Typical ASTM B566 class A) and 15 % (CCS, Illustrative).
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { CONDUCTORS, MATERIALS, awgD, resistance } from '../../shared/physics.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cuM = () => new THREE.MeshStandardMaterial({ color: 0xd9875a, metalness: 1, roughness: 0.3 });
const tinM = () => new THREE.MeshStandardMaterial({ color: 0xd2d6dc, metalness: 1, roughness: 0.3 });
const CORE = { cca: 0xdfe4ea, ccs: 0x6b7280 };
const SKIN = { cca: 0.10, ccs: 0.15 };

function conductorRod(r, len, cond) {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 28), cond.tinned ? tinM() : cuM());
  g.add(outer);
  if (CORE[cond.mat]) {
    // end faces show the core (silver aluminium or grey steel) inside the copper skin
    const rc = r * Math.sqrt(1 - SKIN[cond.mat]);
    for (const s of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CircleGeometry(rc, 28), new THREE.MeshStandardMaterial({ color: CORE[cond.mat], metalness: 0.9, roughness: 0.3 }));
      cap.rotation.x = s * -Math.PI / 2; cap.position.y = s * (len / 2 + 0.002); g.add(cap);
    }
  }
  return g;
}

function sample(cond, len) {
  const g = new THREE.Group();
  const insR = cond.key === 'solid' ? 0.8 : 0.65;
  const ins = new THREE.Mesh(new THREE.CylinderGeometry(insR, insR, len * 0.8, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xd0312d, roughness: 0.45, side: THREE.DoubleSide }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(cond.key === 'solid' ? awgD(22) / 2 : awgD(cond.strandAwg) * 1.5, insR, 40), ins.material);
  ring.rotation.x = -Math.PI / 2; ring.position.y = len * 0.4;
  g.add(ins, ring);
  if (cond.strands === 1) g.add(conductorRod(awgD(cond.awg) / 2, len, cond));
  else {
    const r = awgD(cond.strandAwg) / 2;
    g.add(conductorRod(r, len, cond));
    for (let k = 0; k < 6; k++) { const s = conductorRod(r, len, cond); s.position.set(Math.cos(k * Math.PI / 3) * 2 * r, 0, Math.sin(k * Math.PI / 3) * 2 * r); g.add(s); }
  }
  g.rotation.x = Math.PI / 2;   // lying along z, cut face towards you
  return g;
}

export function buildJumperSection(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.jsec = { bend: 5, ...(state.jsec || {}) };
  const mine = state.v.jumper.cond;
  const keys = ['cu', 'solid', 'cca', 'ccs'];
  keys.forEach((k, i) => {
    const s = sample(CONDUCTORS[k], 3);
    s.position.set((i - 1.5) * 2.6, 0, 0);
    add(s, { id: `s_${k}`, info: 'sample', extra: k, name: `${CONDUCTORS[k].short}${k === mine ? ' (chosen)' : ''}`, drill: 'conductor', labelAnchor: V(0, 0, 0) });
  });
  // a marker under the chosen sample
  const mark = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.08, 48), new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
  mark.position.set((keys.indexOf(mine) - 1.5) * 2.6, 0, 1.55); group.add(mark);

  // ---------- bending: one strand and one solid wire round the same radius ----------
  const bendG = new THREE.Group(); bendG.position.set(0, -4.5, -1); group.add(bendG);
  function drawBend() {
    bendG.children.forEach((c) => c.geometry?.dispose()); bendG.clear();
    const R = S.bend;
    const sc = 2.2 / (R + 1);        // drawn smaller so a 20 mm bend fits; both wires use the same scale
    const arc = (r, x, mat) => {
      const pts = []; for (let i = 0; i <= 40; i++) { const a = Math.PI * i / 40; pts.push(V(x + Math.cos(a) * R * sc, -Math.sin(a) * R * sc, 0)); }
      pts.unshift(V(x + R * sc, 1.2, 0)); pts.push(V(x - R * sc, 1.2, 0));
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, r * sc, 14), mat);
      bendG.add(m);
    };
    arc(awgD(34) / 2, -3, tinM()); arc(awgD(22) / 2, 3, tinM());
  }
  drawBend();

  let hud = null, ui = null;
  function renderHud() {
    if (!hud) return;
    const eS = awgD(34) / 2 / S.bend, eB = awgD(22) / 2 / S.bend;
    const rows = keys.map((k) => { const c = CONDUCTORS[k]; return `<tr${k === mine ? ' style="color:#7dd3fc"' : ''}><td>${c.short}</td><td>${(resistance(c, 1) * 1000).toFixed(0)} mΩ/m${MATERIALS[c.mat].magnetic ? ' · magnetic' : ''}</td></tr>`; }).join('');
    hud.innerHTML = `
      <div class="bt"><span style="color:var(--accent)">CUT SQUARE · SAME SCALE</span><span>left to right</span></div>
      <table>${rows}</table>
      <div class="sub2">Bending test (below the samples): one 0.16 mm strand and one 0.64 mm solid wire round the same radius.</div>
      <div class="brow"><i>Radius</i><input type="range" min="1" max="20" step="0.5" value="${S.bend}" data-b><b>${S.bend} mm</b></div>
      <table>
        <tr><td>Stretch of the outer edge, strand</td><td>${(eS * 100).toFixed(1)} %</td></tr>
        <tr><td>Stretch of the outer edge, solid</td><td>${(eB * 100).toFixed(1)} %</td></tr>
        <tr><td>Copper starts to yield at about</td><td>0.1 %</td></tr>
      </table>
      <div class="verdict">Bend a rod round a radius R and its outer edge stretches by r / R, where r is the rod's own radius. A strand a quarter as thick stretches a quarter as much. Every bend beyond about 0.1 % leaves a little permanent damage, and the damage per bend grows roughly with the square of the stretch (Coffin and Manson's rule, exponent Illustrative), so the thin strands survive very roughly ${Math.round((eB / eS) ** 2)} times more bends. That is the whole reason flying leads are stranded.</div>`;
    const b = hud.querySelector('[data-b]');
    b.oninput = () => { S.bend = +b.value; drawBend(); renderHud(); ui.invalidate(); };
  }
  return {
    group, parts,
    frameCenter: V(0, -1.5, 0), frameSize: 13, viewDir: V(0.25, 0.3, 1), frameScale: 0.85,
    init(u) { ui = u; hud = u.hud.show(); renderHud(); },
    stop() { hud = null; },
  };
}
