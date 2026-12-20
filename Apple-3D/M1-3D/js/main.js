// M1-3D: wiring between the 3D viewer, the levels and the page controls.
import { Viewer } from './engine.js';
import { GPU_VAR, RAM_VAR, PARTS as PARTS1, levelInfo as levelInfo1 } from './data/m1.js';
import { PARTS2, levelInfo2 } from './data/levels2.js';
import { buildPackage } from './levels/package.js';
import { buildDie } from './levels/die.js';
import { buildMemory, MEMINFO } from './levels/memory.js';
import { buildLpddr4x, LPINFO } from './levels/lpddr4x.js';
import { buildCores, COREINFO } from './levels/cores.js';
import { buildGpu, GPUINFO } from './levels/gpu.js';
import { buildNpu, NPUINFO } from './levels/npu.js';
import { buildFinfet } from './levels/finfet.js';
import { levelInfo3, PARTS3 } from './data/levels3.js';
import { initJourney } from './journey.js';
import { initPolish } from './polish.js';

const EXTRA = [MEMINFO, LPINFO, COREINFO, GPUINFO, NPUINFO, { levelInfo: levelInfo3, PARTS: PARTS3 }];
const PARTS = Object.assign({ ...PARTS1, ...PARTS2 }, ...EXTRA.map((e) => e.PARTS));
const levelInfo = (k, s, st) => levelInfo1(k, s, st) || levelInfo2(k, s, st) || EXTRA.reduce((r, e) => r || e.levelInfo(k, s, st), null);

// The levels. Those without a build function arrive in later build steps.
const LEVELS = [
  { key: 'package', name: 'Package', build: buildPackage },
  { key: 'die', name: 'Die', build: buildDie },
  { key: 'memory', name: 'Memory', build: buildMemory },
  { key: 'lpddr4x', name: 'LPDDR4X', build: buildLpddr4x },
  { key: 'firestorm', name: 'Cores', build: buildCores },
  { key: 'gpu', name: 'GPU', build: buildGpu },
  { key: 'npu', name: 'Neural Eng.', build: buildNpu },
  { key: 'finfet', name: 'Transistor', build: buildFinfet },
];

const $ = (id) => document.getElementById(id);
const state = { gpu: GPU_VAR.g8, ram: RAM_VAR.r8, level: 'package', space: false };
const viewer = new Viewer($('canvasHost'), $('labels'));
viewer.setLabels(false);   // names are off at the start; the Labels button (L) shows them

// ---------- Levels and breadcrumb ----------
function goTo(key, { keepExplode = false } = {}) {
  const L = LEVELS.find((l) => l.key === key);
  if (!L) return;
  if (!L.build) { toast(`The ${L.name.toLowerCase()} level arrives in build step ${L.step}.`); return; }
  viewer.level?.stop?.();
  const prevSel = keepExplode && viewer.selected ? viewer.selected.userData.part.id : null;
  state.level = key;
  levelUI.caption(0);
  viewer.setLevel(L.build(state, state), { keepExplode });
  viewer.level.init?.(levelUI);
  if (!keepExplode && viewer.level.initialExplode) viewer.setExplode(viewer.level.initialExplode, true);
  $('explode').value = Math.round(viewer.explode * 100);
  renderCrumb();
  state.unitMM = levelInfo(key, state, state)?.unitMM || 1;
  document.querySelector('.scale').style.visibility = levelInfo(key, state, state)?.noScale ? 'hidden' : '';
  const again = prevSel && viewer.level.parts.find((p) => p.userData.part.id === prevSel);
  if (again) viewer.select(again); else renderPanel(null);
}

function renderCrumb() {
  const nav = $('crumb');
  nav.innerHTML = '';
  LEVELS.forEach((L, i) => {
    if (L.side && state.level !== L.key) return; // the side branch shows only while it is open
    if (i) { const s = document.createElement('i'); s.textContent = L.side ? '│' : '›'; nav.appendChild(s); }
    const b = document.createElement('button');
    b.textContent = L.name;
    if (L.key === state.level) b.className = 'on';
    if (!L.build) { b.disabled = true; b.title = `Arrives in build step ${L.step}`; }
    b.onclick = () => goTo(L.key);
    nav.appendChild(b);
  });
}

function goUp() {
  const i = LEVELS.findIndex((l) => l.key === state.level);
  if (LEVELS[i].parent) goTo(LEVELS[i].parent); else if (i > 0) goTo(LEVELS[i - 1].key);
}

// ---------- Information panel ----------
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function renderPanel(part) {
  const info = part ? PARTS[part.userData.part.info](state, part.userData.part.extra) : levelInfo(state.level, state, state);
  if (!info) { $('panel').innerHTML = ''; return; }
  const drill = part?.userData.part.drill;
  const drillL = drill && LEVELS.find((l) => l.key === drill);
  $('panel').innerHTML = `
    <h2>${esc(info.title)}</h2>
    <div class="sub">${esc(info.subtitle || '')}</div>
    <span class="badge ${info.badge}">${info.badge}</span>
    <h3>What it is</h3><p>${esc(info.what)}</p>
    <h3>Why it exists</h3><p>${esc(info.why)}</p>
    ${info.html || ''}
    ${info.deeper?.length ? `<h3>Going deeper</h3><ul>${info.deeper.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
    ${info.facts?.length ? `<h3>Figures</h3><table>${info.facts.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>` : ''}
    ${info.bars?.length ? `<h3>${esc(info.barsTitle || 'Bandwidth')}</h3>${bars(info.bars)}` : ''}
    ${state.space && info.space ? `<div class="space"><h3>✦ In space</h3><p>${esc(info.space)}</p><small>Background knowledge about space hardware, not a property of the M1.</small></div>` : ''}
    ${drill ? `<button class="open" id="openBtn">Open the ${esc(drillL.name.toLowerCase())} ›${drillL.build ? '' : ` <span style="font-weight:normal">(step ${drillL.step})</span>`}</button>` : ''}
    ${!part && info.hint ? `<div class="hint">${esc(info.hint)}</div>` : ''}
    ${!part && info.actions ? `<div class="actions">${info.actions.map(([id, l]) => `<button class="act" data-act="${id}">${esc(l)}</button>`).join('')}</div>` : ''}
    ${!part ? `<div class="keys">
      Mouse: left-drag turns the view, right-drag pans, wheel zooms. Click a part to read about it; double-click to go inside.<br>
      Keys: <kbd>E</kbd> explode · <kbd>F</kbd> flip · <kbd>X</kbd> X-ray · <kbd>S</kbd> section · <kbd>L</kbd> labels · <kbd>P</kbd> space notes · <kbd>R</kbd> reset ·
      <kbd>I</kbd> inspect · <kbd>M</kbd> move · <kbd>T</kbd> rotate · <kbd>O</kbd> spin · <kbd>Z</kbd> full screen · <kbd>V</kbd> sound · <kbd>Esc</kbd> deselect · <kbd>Backspace</kbd> up a level
    </div>` : ''}`;
  const ob = $('openBtn');
  if (ob) ob.onclick = () => goTo(drill);
  document.querySelectorAll('[data-act]').forEach((b) => { b.onclick = () => {
    const id = b.dataset.act;
        viewer.level?.act?.(id, levelUI);
  }; });
}

function bars(list) {
  const max = Math.max(...list.map((b) => b[1]));
  return `<div class="bars">${list.map(([n, v, c]) => `<div class="bar"><div class="bl"><span>${esc(n)}</span><b>${v}</b></div><div class="bt"><div style="width:${Math.max(0.6, v / max * 100).toFixed(1)}%;background:${c}"></div></div></div>`).join('')}</div>`;
}

viewer.addEventListener('select', (e) => {
  if (e.detail?.userData.onPick && viewer.mode === 'inspect') e.detail.userData.onPick(levelUI);
  renderPanel(e.detail);
});
viewer.addEventListener('drill', (e) => {
  const d = e.detail.userData.part.drill;
  if (d) goTo(d); else viewer.select(e.detail);
});

// ---------- What a level may use: toast, explode, caption ----------
const levelUI = {
  toast: (m) => toast(m),
  refresh: () => renderPanel(viewer.selected),
  reload: () => goTo(state.level, { keepExplode: true }),
  act: (id) => viewer.level?.act?.(id, levelUI),
  setExplode: (v) => viewer.setExplode(v, true),
  caption(i, n, text, badge) {
    const c = $('caption');
    if (!i) { c.classList.add('hidden'); return; }
    const tag = n === null ? `Cycle ${i}` : n < 0 ? '' : `${i} / ${n}`;
    c.innerHTML = `${tag ? `<span class="step">${tag}</span>` : ''}${esc(text)}${badge ? ` <span class="badge ${badge}">${badge}</span>` : ''}`;
    c.classList.remove('hidden');
  },
};

// ---------- Tooltip, toast, scale bar ----------
const tip = $('tooltip');
viewer.addEventListener('hover', (e) => {
  const { part, ev } = e.detail;
  if (!part || !ev) { tip.classList.add('hidden'); return; }
  const p = part.userData.part;
  const hint = viewer.mode === 'move' ? 'Drag to move it' : p.drill ? 'Double-click to open' : 'Click for details';
  tip.innerHTML = `<b>${esc(p.name)}</b>${hint}`;
  const r = $('view').getBoundingClientRect();
  tip.style.left = `${ev.clientX - r.left + 16}px`;
  tip.style.top = `${ev.clientY - r.top + 14}px`;
  tip.classList.remove('hidden');
});

let toastTimer = 0;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
}

const NICE = [0.00001, 0.00002, 0.00005, 0.0001, 0.0002, 0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
viewer.addEventListener('frame', () => {
  const mmpp = viewer.mmPerPixel() * (state.unitMM || 1);
  let len = NICE[0];
  for (const v of NICE) if (v / mmpp <= 120) len = v;
  $('scaleBar').style.width = `${len / mmpp}px`;
  $('scaleText').textContent = len >= 1 ? `${len} mm` : len >= 0.001 ? `${+(len * 1000).toPrecision(3)} µm` : `${+(len * 1e6).toPrecision(3)} nm`;
});

// ---------- Toolbar ----------
$('explode').addEventListener('input', (e) => viewer.setExplode(e.target.value / 100, false));
viewer.addEventListener('explode', (e) => { $('explode').value = Math.round(e.detail * 100); });

function setMode(m) {
  viewer.setMode(m);
  document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  if (m === 'rotate' && !viewer.selected) toast('Click a part, then turn it with the coloured rings.');
  if (m === 'move') toast('Drag any part to move it. Reset puts it back.');
}
document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

$('flip').onclick = () => viewer.flip();
$('reset').onclick = () => viewer.reset();
function toggleSection() {
  const on = !viewer.section.on;
  viewer.setSection(on, $('sectionPos').value / 100);
  $('section').classList.toggle('on', on);
  $('sectionPos').classList.toggle('hidden', !on);
}
$('section').onclick = toggleSection;
$('sectionPos').addEventListener('input', (e) => viewer.setSection(true, e.target.value / 100));
function toggleXray() { viewer.setXray(!viewer.xray); $('xray').classList.toggle('on', viewer.xray); }
$('xray').onclick = toggleXray;
function toggleLabels() { viewer.setLabels(!viewer.labelsOn); $('labelsBtn').classList.toggle('on', viewer.labelsOn); }
$('labelsBtn').onclick = toggleLabels;
function toggleSpace() {
  state.space = !state.space;
  $('spaceBtn').classList.toggle('on', state.space);
  renderPanel(viewer.selected);
  toast(state.space ? 'Space notes on: they appear at the foot of the side panel.' : 'Space notes off.');
}
$('spaceBtn').onclick = toggleSpace;

function seg(id, attr, apply) {
  document.querySelectorAll(`#${id} button`).forEach((b) => b.addEventListener('click', () => {
    apply(b.dataset[attr]);
    document.querySelectorAll(`#${id} button`).forEach((x) => x.classList.toggle('on', x === b));
    goTo(state.level, { keepExplode: true });
  }));
}
seg('gpuSwitch', 'gpu', (k) => { state.gpu = GPU_VAR[k]; toast(k === 'g7' ? 'The 7-core GPU: the same die with one GPU core switched off (drawn grey).' : 'All eight GPU cores working.'); });
seg('ramSwitch', 'ram', (k) => { state.ram = RAM_VAR[k]; toast(k === 'r16' ? '16 GB: the same two packages, each holding 8 GB.' : '8 GB: two packages of 4 GB.'); });

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
  const k = e.key.toLowerCase();
  if (k === 'backspace') { e.preventDefault(); goUp(); }
  else if (k === 'escape') viewer.select(null);
  else if (k === 'e') viewer.setExplode(viewer.explodeTarget > 0.5 ? 0 : 1, true);
  else if (k === 'f') viewer.flip();
  else if (k === 'x') toggleXray();
  else if (k === 's') toggleSection();
  else if (k === 'l') toggleLabels();
  else if (k === 'p') toggleSpace();
  else if (k === 'r') viewer.reset();
  else if (k === 'i') setMode('inspect');
  else if (k === 'm') setMode('move');
  else if (k === 't') setMode('rotate');
});

// The "One photo" journey, the guided tour and the history card (build step 5).
const journey = initJourney({ viewer, goTo, state, $, levelUI });
$('journeyBtn').onclick = () => journey.journey();
$('tourBtn').onclick = () => journey.tour();
$('histBtn').onclick = () => journey.history();

goTo('package');
viewer.setExplode(0, false);   // the opening animation (js/polish.js) starts from the assembled package
// Splitter, full screen, sliders, Spin, opening animation and sounds (js/polish.js, as in RAM-3D)
const polish = initPolish({ viewer, store: 'm1-3d', introLevel: 'package', getLevel: () => state.level, switches: ['xray', 'labelsBtn', 'section', 'spaceBtn'] });
window.m1 = { viewer, goTo, state, journey, polish }; // handy for experiments in the browser console

// --- Way home. Served by the VISUALS-3D launcher (port 5500), this page sits at /Apple-3D/M1-3D/,
// so the relative links in index.html work. Served on its own (./run.sh) there is nothing above it,
// so the links point at the launcher's address on the same computer instead.
if (!/\/Apple-3D\/M1-3D\//.test(location.pathname)) {
  const base = `${location.protocol === 'https:' ? 'https:' : 'http:'}//${location.hostname || 'localhost'}:5500/`;
  document.getElementById('homeFront').href = base; document.getElementById('homeHub').href = base + 'Apple-3D/';
}
