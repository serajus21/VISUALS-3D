// Level 3: the passive matrix of the OLED. 128 transparent ITO column stripes (anodes) on the glass,
// the organic film over them, and 64 aluminium row stripes (cathodes) on top, kept apart by rows of
// overhanging photoresist ribs ("cathode separators", Typical for PMOLED manufacture).
// A pixel is where a column crosses a row. The SH1106 pulls one row low at a time (1/64 duty) and
// each column's current source pushes current into the pixels of that row that should glow.
// Real dimensions: active area 29.42 x 14.7 mm (Standard, DM-OLED13-627), so the pitch is 0.23 mm.
// Current arithmetic (Standard reasoning from the SH1106's 200 µA maximum segment current):
//   average panel current = (lit pixels) x I_seg / 64; all 8 192 lit at 200 µA gives 25.6 mA, close to
//   the datasheet's "about 23 mA, all pixels on" for the module.
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { SH1106 } from './module.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const ISEG_MAX = 200e-6;

export function buildOledMatrix(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.omatrix = { speed: 1, content: 'text', contrast: 0x7F, ...(state.omatrix || {}) };
  const AW = 29.42, AH = 14.7, PX = AW / 128, PY = AH / 64, DOT = 0.2;
  const colX = (c) => -AW / 2 + (c + 0.5) * PX, rowY = (r) => AH / 2 - (r + 0.5) * PY;

  // content
  const sh = new SH1106();
  const fill = () => {
    sh.clear();
    if (S.content === 'text') { sh.text('Display-3D', 0, 0); sh.text('passive matrix', 2, 0); sh.text('64 rows, 1 at', 4, 0); sh.text('a time', 6, 0); }
    else if (S.content === 'all') sh.ram.forEach((p) => p.fill(0xFF));
    else sh.ram.forEach((p, i) => p.forEach((_, c) => { p[c] = c % 2 ? 0xAA : 0x55; }));
  };
  fill();

  // glass (seen from behind the cathodes, light leaves towards -z through the glass; we look from the front)
  const glass = new THREE.Mesh(new THREE.BoxGeometry(AW + 3, AH + 3, 0.7), new THREE.MeshPhysicalMaterial({ color: 0xdfe8f0, transparent: true, opacity: 0.12, depthWrite: false, roughness: 0.05 }));
  glass.position.z = 0.55; group.add(glass);

  // ITO columns
  const ito = new THREE.InstancedMesh(new THREE.BoxGeometry(DOT, AH + 1, 0.02), new THREE.MeshStandardMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.55 }), 128);
  const o = new THREE.Object3D();
  for (let c = 0; c < 128; c++) { o.position.set(colX(c), 0, 0.18); o.updateMatrix(); ito.setMatrixAt(c, o.matrix); }
  const itoG = new THREE.Group(); itoG.add(ito);
  add(itoG, { id: 'cols', info: 'o3cols', name: '128 ITO columns (anodes)', explode: V(0, 0, 2), labelAnchor: V(AW / 2, AH / 2 + 0.5, 0.18) , describe: (id) => `Column ${id} · fed by segment driver ${id + 2} (the 2-column offset)` });

  // pixels (the organic film at each crossing)
  const pix = new THREE.InstancedMesh(new THREE.BoxGeometry(DOT, DOT * 0.92, 0.06), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 128 * 64);
  for (let r = 0; r < 64; r++) for (let c = 0; c < 128; c++) { o.position.set(colX(c), rowY(r), 0.1); o.updateMatrix(); pix.setMatrixAt(r * 128 + c, o.matrix); }
  const pixG = new THREE.Group(); pixG.add(pix);
  add(pixG, { id: 'pix', info: 'o3pix', name: 'Organic film at the crossings: 8 192 pixels', drill: 'pixel', labelAnchor: V(colX(20), rowY(10), 0.1) , describe: (id) => { const r = Math.floor(id / 128), c = id % 128; return `Pixel row ${r}, column ${c} · RAM page ${r >> 3}, bit ${r & 7}, RAM column ${c + 2} · ${sh.pixel(c, r) ? 'lit' : 'dark'}`; } });

  // aluminium rows + separator ribs
  const al = new THREE.InstancedMesh(new THREE.BoxGeometry(AW + 1, DOT * 0.95, 0.03), new THREE.MeshStandardMaterial({ color: 0xc0c6cf, metalness: 0.9, roughness: 0.35 }), 64);
  for (let r = 0; r < 64; r++) { o.position.set(0, rowY(r), 0.0); o.updateMatrix(); al.setMatrixAt(r, o.matrix); }
  const alG = new THREE.Group(); alG.add(al);
  add(alG, { id: 'rows', info: 'o3rows', name: '64 aluminium rows (cathodes)', explode: V(0, 0, -2), labelAnchor: V(-AW / 2 - 0.5, -AH / 2, 0) , describe: (id) => `Row ${id} · page ${id >> 3}, bit ${id & 7}` });
  const ribs = new THREE.InstancedMesh(new THREE.BoxGeometry(AW + 1, 0.02, 0.12), new THREE.MeshStandardMaterial({ color: 0x3f3f46 }), 63);
  for (let r = 0; r < 63; r++) { o.position.set(0, rowY(r) - PY / 2, -0.04); o.updateMatrix(); ribs.setMatrixAt(r, o.matrix); }
  const ribG = new THREE.Group(); ribG.add(ribs);
  add(ribG, { id: 'ribs', info: 'o3ribs', name: 'Separator ribs', explode: V(0, 0, -3.2), labelMinExplode: 0.2, labelAnchor: V(AW / 2, -AH / 2 + PY, -0.04) });

  // selected-row marker
  const marker = new THREE.Mesh(new THREE.BoxGeometry(AW + 2, PY, 0.02), new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.35, depthWrite: false }));
  marker.position.z = -0.12; group.add(marker);

  const on = new THREE.Color(0xf4f8ff), dim = new THREE.Color(0x141a24), mid = new THREE.Color(0x5b6474);
  let row = 0, acc = 0;
  const SPEEDS = [{ n: 'real (≈ 104 frames/s)', rows: 0 }, { n: 'slow: 8 rows/s', rows: 8 }, { n: 'very slow: 1 row/s', rows: 1 }];
  function paint() {
    const slow = SPEEDS[S.speed].rows > 0;
    for (let r = 0; r < 64; r++) for (let c = 0; c < 128; c++) {
      const lit = sh.pixel(c, r);
      pix.setColorAt(r * 128 + c, !lit ? dim : !slow || r === row ? on : mid);
    }
    pix.instanceColor.needsUpdate = true;
    marker.visible = slow; marker.position.y = rowY(row);
  }
  paint();

  const lit = () => { let n = 0; for (let r = 0; r < 64; r++) for (let c = 0; c < 128; c++) n += sh.pixel(c, r); return n; };
  let hud = null, ui = null;
  function renderHud() {
    if (!hud) return;
    const n = lit(), iseg = ISEG_MAX * (S.contrast + 1) / 256;
    const iAvg = n * iseg / 64, rowLit = [...Array(128).keys()].reduce((a, c) => a + sh.pixel(c, row), 0);
    hud.innerHTML = `<div class="bt"><span style="color:var(--accent)">THE MATRIX · LIVE</span><span>1/64 duty</span></div>
      <div class="brow"><i>Scan</i><div class="seg mini">${SPEEDS.map((s, i) => `<button data-sp="${i}" class="${S.speed === i ? 'on' : ''}">${s.n}</button>`).join('')}</div></div>
      <div class="brow"><i>Picture</i><div class="seg mini"><button data-c="text" class="${S.content === 'text' ? 'on' : ''}">text</button><button data-c="half" class="${S.content === 'half' ? 'on' : ''}">half</button><button data-c="all" class="${S.content === 'all' ? 'on' : ''}">all on</button></div></div>
      <div class="brow"><i>Contrast</i><input type="range" min="0" max="255" value="${S.contrast}" data-h="k"><b>0x${S.contrast.toString(16).toUpperCase().padStart(2, '0')}</b></div>
      <table>
        <tr><td>Pixels lit</td><td>${n} of 8 192</td></tr>
        <tr><td>Current per lit pixel, while its row is selected</td><td>${(iseg * 1e6).toFixed(0)} µA</td></tr>
        <tr><td>Panel current, average (lit × I ÷ 64)</td><td>${(iAvg * 1000).toFixed(2)} mA</td></tr>
        <tr><td>Each pixel is on for</td><td>1/64 of the frame</td></tr>
        <tr><td>so it must flash about</td><td>64 × brighter</td></tr>
        ${SPEEDS[S.speed].rows ? `<tr><td>Selected row</td><td id="orow">${row} (${rowLit} lit)</td></tr>` : ''}
      </table>
      <div class="verdict">A pixel that looks steady at 100 cd/m² is really flashing at about 6 400 cd/m² for 1/64 of each frame, and your eye averages the flashes. Driving organic films that hard shortens their life and wastes power: this is why passive-matrix OLEDs stop at about 128 rows and a few centimetres, and why phones give every pixel its own transistors (active matrix). The contrast-to-current scale is drawn linear (Illustrative); the arithmetic is Standard.</div>`;
    hud.querySelectorAll('[data-sp]').forEach((b) => { b.onclick = () => { S.speed = +b.dataset.sp; paint(); renderHud(); ui.invalidate(); }; });
    hud.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { S.content = b.dataset.c; fill(); paint(); renderHud(); ui.invalidate(); }; });
    const k = hud.querySelector('[data-h=k]'); k.oninput = () => { S.contrast = +k.value; renderHud(); };
  }

  return {
    group, parts, frameCenter: V(0, 0, 0), frameSize: 40, viewDir: V(0.35, 0.3, 1), frameScale: 0.95, initialExplode: 0.3,
    init(u) { ui = u; hud = u.hud.show(); hud.classList.add('bus'); renderHud(); },
    stop() { hud?.classList.remove('bus'); hud = null; },
    update(dt, viewer) {
      const rps = SPEEDS[S.speed].rows; if (!rps) return false;
      acc += dt * rps; if (acc < 1) return false;
      row = (row + Math.floor(acc)) % 64; acc %= 1; paint();
      const cell = hud?.querySelector('#orow'); if (cell) cell.textContent = `${row} (${[...Array(128).keys()].reduce((a, c) => a + sh.pixel(c, row), 0)} lit)`;
      viewer.invalidate(); return true;
    },
  };
}
