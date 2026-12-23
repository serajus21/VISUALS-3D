// Level 2: the die, in micrometres (1 scene unit = 1 µm). x along the chip's length, y up
// (y = 0 is the bottom of the substrate), z across.
import * as THREE from 'three';
import { along } from '../../shared/kit.js';
import { DIES, INSIDE, dieFor } from './data.js';
import { buildStack, fmtUm, stretchT } from './stack.js';
import { cone } from './led-info.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildDie(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const chip = state.chipData;
  if (!state.blueSub) state.blueSub = 'sapphire';
  const S = state.dieS = { stretch: true, show: 'current', compact: matchMedia('(max-width: 760px)').matches, ...(state.dieS || {}) };
  const dieKey = dieFor(chip.key, state.blueSub);
  const D = DIES[dieKey];
  const glow = chip.key === 'white' ? 0x2a6bff : chip.glow;
  const st = buildStack(dieKey, { group, parts, stretch: S.stretch, phosphor: chip.key === 'white', glow });
  // double-clicking a layer near the light-making region opens the junction
  for (const p of parts) { const x = p.userData.part.extra; if (x?.layer && ['act', 'mqw', 'ncl', 'pcl', 'ebl', 'p', 'n'].includes(x.layer)) p.userData.part.drill = 'junction'; }
  const act = st.active;
  act.mesh.material.emissiveIntensity = 0.9;

  // ================= Current paths (conventional current, anode pad -> cathode) =================
  let seed = 11; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const top = st.top, aY = (act.y0 + act.y1) / 2;
  const NP = 46;
  const paths = [];
  const topL = D.layers[D.layers.length - 1];
  const spreadY = (st.layers[topL.id].y0 + st.layers[topL.id].y1) / 2;
  for (let i = 0; i < NP; i++) {
    const pad = st.pads[0];
    if (D.pPad) {
      // lateral chip: p-pad -> spread in the ITO -> down through the wells -> sideways in n-GaN -> up to the n-pad
      const x = st.layers.mqw.x0 + rand() * (D.w / 2 - st.layers.mqw.x0), z = (rand() - 0.5) * D.d * 0.9;
      const nY = (st.layers.n.y0 + st.layers.n.y1) / 2, nPad = st.pads[1];
      paths.push([V(pad.x, pad.y, 0), V(pad.x, spreadY, 0), V(x, spreadY, z), V(x, aY, z), V(x, nY, z), V(nPad.x, nY, z * 0.3), V(nPad.x, nPad.y, 0)]);
    } else {
      // vertical chip: how far the current spreads depends on the top layer (Illustrative)
      const spread = dieKey === 'red' ? 0.95 : dieKey === 'gaasp' ? 0.75 : 0.62;
      const r = Math.sqrt(rand()) * spread, a = rand() * Math.PI * 2;
      const x = Math.cos(a) * r * D.w / 2, z = Math.sin(a) * r * D.d / 2;
      paths.push([V(pad.x, pad.y, 0), V(pad.x, spreadY, 0), V(x, spreadY, z), V(x, aY, z), V(x * (D.wBottom ? D.wBottom / D.w : 1), 0, z * (D.wBottom ? D.wBottom / D.w : 1))]);
    }
  }
  const curG = new THREE.Group(); group.add(curG);
  const dotGeo = new THREE.SphereGeometry(Math.max(D.w, D.d) * 0.012, 8, 6);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xf87171 });
  const dots = paths.map((p) => { const m = new THREE.Mesh(dotGeo, dotMat); curG.add(m); return m; });
  // photon flashes where the paths cross the active layer
  const phMat = new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.9 });
  const flashes = paths.map((p) => { const m = new THREE.Mesh(dotGeo, phMat); m.scale.setScalar(1.8); curG.add(m); return m; });

  // ================= Escape cone =================
  const coneG = new THREE.Group(); group.add(coneG);
  const cE = cone(D.nChip, INSIDE.epoxyN);
  {
    const h = top - aY + D.w * 0.15;
    const r = h * Math.tan(cE.t);
    const g = new THREE.ConeGeometry(r, h, 48, 1, true); g.translate(0, -h / 2, 0); g.rotateX(Math.PI);   // apex at the origin, opening up
    const cm = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
    cm.position.set(0, aY, 0); coneG.add(cm);
    const down = D.layers[0].clear || dieKey === 'gaasp';
    const hd = Math.min(aY, D.w * 0.6);
    const g2 = new THREE.ConeGeometry(hd * Math.tan(cE.t), hd, 48, 1, true); g2.translate(0, hd / 2, 0); g2.rotateX(Math.PI);
    const cm2 = new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ color: down ? glow : 0x444444, transparent: true, opacity: down ? 0.14 : 0.25, side: THREE.DoubleSide, depthWrite: false }));
    cm2.position.set(0, aY, 0); coneG.add(cm2);
    // a fan of rays in the plane z = 0: inside the cone they leave; outside it they are reflected
    const pos = [];
    for (let a = -80; a <= 80; a += 10) {
      const r0 = a * Math.PI / 180, dx = Math.sin(r0), dy = Math.cos(r0);
      const s = (top - aY) / dy; const hit = V(dx * s, top, 0);
      pos.push(0, aY, 0, hit.x, hit.y, 0);
      if (Math.abs(r0) <= cE.t) {
        // refracted into epoxy: n_chip sin(a) = n_epoxy sin(t)
        const t = Math.asin(D.nChip / INSIDE.epoxyN * Math.sin(Math.abs(r0))) * Math.sign(r0);
        pos.push(hit.x, hit.y, 0, hit.x + Math.sin(t) * D.w * 0.3, hit.y + Math.cos(t) * D.w * 0.3, 0);
      } else {
        const L2 = D.w * 0.25; pos.push(hit.x, hit.y, 0, hit.x + dx * L2, hit.y - dy * L2, 0);
      }
    }
    const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    coneG.add(new THREE.LineSegments(gl, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })));
  }

  function applyShow() {
    curG.visible = S.show === 'current';
    coneG.visible = S.show === 'cone';
    // see-through layers while the cone is shown
    for (const id in st.mats) {
      const m = st.mats[id], L = st.layers[id].L;
      const see = S.show === 'cone' ? 0.3 : S.show === 'current' ? 0.5 : 1;
      m.transparent = see < 1 || !!L.clear; m.opacity = Math.min(see, L.clear ? 0.55 : 1); m.depthWrite = see === 1; m.needsUpdate = true;
    }
  }
  applyShow();

  let ph = 0;
  const update = (dt, viewer) => {
    const apart = viewer.explode > 0.05;
    curG.visible = S.show === 'current' && !apart; coneG.visible = S.show === 'cone' && !apart;
    if (!curG.visible) return false;
    ph = (ph + dt * 0.3) % 1;
    paths.forEach((p, i) => {
      const u = (ph + i / NP) % 1;
      along(p, u, dots[i].position);
      // flash just after the dot crosses the active layer (about 60% of the way along)
      const f = D.pPad ? 0.55 : 0.72;
      const on = u > f && u < f + 0.12;
      flashes[i].visible = on;
      if (on) { along(p, f + 0.02, flashes[i].position); flashes[i].material.opacity = 1 - (u - f) / 0.12; }
    });
    viewer.invalidate();
    return true;
  };

  // ================= Panel =================
  let hudEl = null, ui = null;
  function renderHud() {
    if (!hudEl) return;
    hudEl.classList.toggle('compact', !!S.compact);
    const blue = chip.key === 'blue';
    const rows = D.layers.slice().reverse().map((l) => `<tr><td>${l.active ? '<b style="color:#fde68a">✦</b> ' : ''}${l.name}</td><td>${fmtUm(l.t)}${S.stretch && l.t < 20 ? ` <small style="color:#64748b">(drawn ${stretchT(l.t).toFixed(0)})</small>` : ''}</td></tr>`).join('');
    const verdict = S.show === 'current'
      ? (D.pPad ? 'Current enters at the p-pad, spreads across the mesa in the transparent ITO, passes down through the quantum wells (where each crossing may make a photon), then runs sideways through the n-GaN to the n-pad. Little light is made in the etched corner, which has no wells left.'
        : dieKey === 'red' ? 'Current enters at the pad and spreads sideways in the thick GaP window before crossing the active layer, so light is made across the whole chip, not only under the opaque pad.'
          : 'Without a thick spreading layer, current crosses the active layer mostly near the pad, where much of the light is hidden by the pad itself ("current crowding"). Better chips add a spreading layer or a patterned contact. (The amount of spreading drawn is Illustrative.)')
      : S.show === 'cone'
        ? `The cone holds the directions in which light from the active layer can leave the top face into epoxy: within ${(cE.t * 180 / Math.PI).toFixed(1)}° of straight up, ${(cE.share * 100).toFixed(1)}% of all directions. White rays outside it are reflected back inside. ${D.layers[0].clear ? 'Here the substrate is transparent, so light heading down can still escape through the sides or be reflected upwards by the cup.' : 'Here the GaAs substrate absorbs the light heading down: the grey cone is lost.'} This is why chips are shaped, roughened or given mirrors: to give trapped light more chances to escape.`
        : 'Choose what to show.';
    hudEl.innerHTML = `
      <div class="bt"><button data-h="fold">${S.compact ? '▸' : '▾'} THE DIE · ${D.w} × ${D.d} µm</button><span>${chip.name}</span></div>
      <div class="brow"><i>Layers</i><div class="seg mini"><button data-h="st1" class="${S.stretch ? 'on' : ''}">Stretched</button><button data-h="st0" class="${S.stretch ? '' : 'on'}">True scale</button></div></div>
      <div class="brow"><i>Show</i><div class="seg mini"><button data-h="current" class="${S.show === 'current' ? 'on' : ''}">Current</button><button data-h="cone" class="${S.show === 'cone' ? 'on' : ''}">Escape cone</button><button data-h="none" class="${S.show === 'none' ? 'on' : ''}">Nothing</button></div></div>
      ${blue ? `<div class="brow"><i>Substrate</i><div class="seg mini"><button data-h="sap" class="${state.blueSub === 'sapphire' ? 'on' : ''}">Sapphire · 2 wires</button><button data-h="sic" class="${state.blueSub === 'sic' ? 'on' : ''}">SiC · 1 wire</button></div></div>` : ''}
      <table><tr><td><i>Layer (top first)</i></td><td><i>True thickness</i></td></tr>${rows}</table>
      <div class="verdict">${verdict}</div>`;
    hudEl.querySelectorAll('[data-h]').forEach((el) => {
      el.onclick = () => {
        const h = el.dataset.h;
        if (h === 'fold') { S.compact = !S.compact; renderHud(); return; }
        if (h === 'st1' || h === 'st0') { S.stretch = h === 'st1'; ui.reload(); return; }
        if (h === 'sap' || h === 'sic') { state.blueSub = h === 'sap' ? 'sapphire' : 'sic'; ui.reload(); return; }
        S.show = h; applyShow(); renderHud(); ui.invalidate();
      };
    });
  }
  const init = (u) => { ui = u; hudEl = u.hud.show(); renderHud(); };
  const stop = () => { ui?.hud.hide(); };
  const size = Math.max(D.w, D.d, top);
  return { key: 'die', group, parts, frameScale: 0.95, frameCenter: V(0, top * 0.5, 0), frameSize: size * 3.0, viewDir: V(0.7, 0.45, 1.0), initialExplode: 0, update, init, stop };
}
