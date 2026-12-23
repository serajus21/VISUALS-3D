// Level 4 for the jumper: one strand, cut along its length and etched, as a metallurgist would look at it.
// Units: micrometres (1 unit = 1 µm). Strand 160 µm across (34 AWG, Standard).
// Typical (metallurgy textbooks): drawing a wire stretches its crystal grains along it; annealing (heating)
// lets new, rounder grains grow, often crossed by straight "annealing twins" in copper. The grain sizes
// drawn (a few µm as drawn, tens of µm annealed) and the tin coating's thickness (about 1 µm) are
// Typical-to-Illustrative: they vary with each maker's process.
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { CONDUCTORS, awgD } from '../../shared/physics.js';
import { rng } from '../../util/textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A grain map on a canvas: Voronoi cells, stretched along the wire by `aspect`, with twin bands if annealed.
export function grainTexture(wUm, hUm, sizeUm, aspect, twins, palette, seed = 5) {
  const W = 480, H = Math.max(64, Math.round(W * hUm / wUm));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const r = rng(seed);
  const n = Math.max(12, Math.round((wUm * hUm) / (sizeUm * sizeUm * aspect)));
  const seeds = Array.from({ length: Math.min(400, n) }, () => [r() * W, r() * H, r(), r() * Math.PI]);
  const sx = W / wUm, sy = H / hUm;
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let b = 1e18, b2 = 1e18, bi = 0;
    for (let i = 0; i < seeds.length; i++) {
      const dx = (x - seeds[i][0]) / sx / aspect, dy = (y - seeds[i][1]) / sy;
      const d = dx * dx + dy * dy;
      if (d < b) { b2 = b; b = d; bi = i; } else if (d < b2) b2 = d;
    }
    const edge = Math.sqrt(b2) - Math.sqrt(b) < 0.45;
    const s = seeds[bi];
    let t = s[2];
    if (twins && s[2] > 0.45) { // a straight band across the grain
      const u = (x / sx) * Math.cos(s[3]) + (y / sy) * Math.sin(s[3]);
      if (((u / (sizeUm * 0.22)) % 2 + 2) % 2 < 0.55) t = 1 - t;
    }
    const [r0, g0, b0] = palette(t);
    const o = (y * W + x) * 4;
    img.data[o] = edge ? r0 * 0.35 : r0; img.data[o + 1] = edge ? g0 * 0.35 : g0; img.data[o + 2] = edge ? b0 * 0.35 : b0; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
export const COPPER_PAL = (t) => [150 + 90 * t, 70 + 60 * t, 40 + 40 * t];
const AL_PAL = (t) => [160 + 70 * t, 168 + 66 * t, 178 + 60 * t];
const FE_PAL = (t) => [80 + 60 * t, 84 + 60 * t, 92 + 60 * t];

export function buildJumperConductor(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.jcond = { anneal: 0, ...(state.jcond || {}) };
  const cond = CONDUCTORS[state.v.jumper.cond];
  const solid = cond.strands === 1;
  const R = awgD(solid ? cond.awg : cond.strandAwg) * 1000 / 2;   // µm
  const L = solid ? 1400 : 560;
  const clad = cond.mat === 'cca' || cond.mat === 'ccs';
  const rc = clad ? R * Math.sqrt(1 - (cond.mat === 'cca' ? 0.10 : 0.15)) : 0;

  const tex = () => {
    const size = 4 + S.anneal * 22, aspect = 1 + (1 - S.anneal) * 4.5;
    return grainTexture(L, 2 * R, size, aspect, S.anneal > 0.6, COPPER_PAL);
  };
  // the cut face (a flat rectangle through the axis) carrying the grain map
  const faceM = new THREE.MeshStandardMaterial({ map: tex(), roughness: 0.5, metalness: 0.3 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(L, 2 * R), faceM);
  face.rotation.x = -Math.PI / 2;
  add(face, { id: 'face', info: 'grains', name: 'Cut and etched face: crystal grains', labelAnchor: V(-L * 0.3, 0, R * 0.4) });
  if (clad) {
    // the core of a clad wire: a different metal, its own grains
    const coreTex = grainTexture(L, 2 * rc, 6 + S.anneal * 18, 1 + (1 - S.anneal) * 4, false, cond.mat === 'cca' ? AL_PAL : FE_PAL, 9);
    const core = new THREE.Mesh(new THREE.PlaneGeometry(L, 2 * rc), new THREE.MeshStandardMaterial({ map: coreTex, roughness: 0.5, metalness: 0.4 }));
    core.rotation.x = -Math.PI / 2; core.position.y = 0.4;
    add(core, { id: 'core', info: 'core', extra: cond.mat, name: cond.mat === 'cca' ? 'Aluminium core' : 'Steel core', labelAnchor: V(L * 0.2, 0, 0) });
  }
  // the lower half of the strand, as a half cylinder under the face
  const half = new THREE.Mesh(new THREE.CylinderGeometry(R, R, L, 48, 1, true, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0xc98058, metalness: 1, roughness: 0.35, side: THREE.DoubleSide }));
  half.rotation.z = Math.PI / 2; half.rotation.y = 0;
  add(half, { id: 'body', info: 'strandBody', name: solid ? 'The solid conductor (half)' : 'One strand (half)', labelAnchor: V(L * 0.42, -R * 0.7, 0) });
  // the tin coating: a thin shell on the outside
  if (cond.tinned) {
    const t = 1.2;
    const coat = new THREE.Mesh(new THREE.CylinderGeometry(R + t, R + t, L, 48, 1, true, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0xd8dce2, metalness: 1, roughness: 0.25, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
    coat.rotation.z = Math.PI / 2;
    add(coat, { id: 'tin', info: 'tinCoat', name: 'Tin coating, about 1 µm', labelAnchor: V(-L * 0.45, -R * 0.75, R * 0.5) });
  }
  // a scale stick: 10 µm
  const stick = new THREE.Mesh(new THREE.BoxGeometry(10, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  stick.position.set(-L / 2 + 10, 1, R + 12); group.add(stick);

  let hud = null, ui = null;
  function renderHud() {
    if (!hud) return;
    const g = (4 + S.anneal * 22).toFixed(0);
    hud.innerHTML = `
      <div class="bt"><span style="color:var(--accent)">ONE ${solid ? 'CONDUCTOR' : 'STRAND'}, ETCHED</span><span>${(2 * R).toFixed(0)} µm across</span></div>
      <div class="brow"><i>Anneal</i><input type="range" min="0" max="1" step="0.05" value="${S.anneal}" data-a><b>${S.anneal < 0.2 ? 'as drawn' : S.anneal > 0.8 ? 'annealed' : 'partly'}</b></div>
      <table><tr><td>Typical grain width (Illustrative)</td><td>≈ ${g} µm</td></tr>
      <tr><td>Copper atoms across one grain</td><td>≈ ${Math.round(g * 1000 / 0.256).toLocaleString('en-GB')}</td></tr>
      ${clad ? `<tr><td>Copper skin</td><td>≈ ${(R - rc).toFixed(1)} µm</td></tr>` : ''}</table>
      <div class="verdict">Each patch is one crystal: inside it the atoms stand in perfect rows, but the rows point a different way in each patch. The dark lines are the grain boundaries, where the rows meet out of step. ${S.anneal < 0.5 ? 'As drawn through the dies, the grains are squeezed long and thin, and the metal is hard and springy.' : 'After annealing (heating, then cooling), new rounder grains have grown, many crossed by straight twin bands. The metal is soft again: easy to bend and crimp, and its resistance falls slightly, because there are fewer defects to scatter electrons.'} Double-click the face to go down to the atoms.</div>`;
    const a = hud.querySelector('[data-a]');
    a.oninput = () => { S.anneal = +a.value; renderHud(); };
    a.onchange = () => { faceM.map.dispose(); faceM.map = tex(); faceM.needsUpdate = true; ui.invalidate(); };
  }
  parts[0].userData.part.drill = 'atoms';
  return {
    group, parts, unitMM: 0.001,
    frameCenter: V(0, 0, 0), frameSize: L * 0.95, viewDir: V(0.15, 1, 0.55), frameScale: 0.85,
    init(u) { ui = u; hud = u.hud.show(); renderHud(); },
    stop() { hud = null; },
  };
}
