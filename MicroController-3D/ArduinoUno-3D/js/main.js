// ArduinoUno-3D: wiring between the 3D viewer, the levels and the page controls.
import { Viewer } from './engine.js';
import { PARTS as BOARD_PARTS, levelInfo as boardInfo } from './data/uno.js';
import { buildBoard } from './levels/board.js';
import { buildPackage, PKGINFO } from './levels/package.js';
import { buildDie, DIEINFO } from './levels/die.js';
import { buildUsb16u2, U2INFO } from './levels/usb16u2.js';
import { buildCore, COREINFO } from './levels/core.js';
import { buildMemories, MEMINFO } from './levels/memories.js';
import { buildPeriph, PERINFO } from './levels/periph.js';
import { buildGpio, GPIOINFO } from './levels/gpio.js';
import { buildTimer, TIMERINFO } from './levels/timer.js';
import { buildUsart, USARTINFO } from './levels/usart.js';
import { buildAdc, ADCINFO } from './levels/adc.js';
import { buildGates, GATESINFO } from './levels/gates.js';
import { buildTransistor, TRINFO } from './levels/transistor.js';
import { buildBench, BENCHINFO } from './levels/bench.js';
import { initJourney } from './journey.js';
import { Watch, Scope } from './watch.js';
import { initPolish, quietly } from './polish/polish.js';

// Panel texts: the board's, then each level's own.
const EXTRA = [PKGINFO, DIEINFO, U2INFO, COREINFO, MEMINFO, PERINFO, GPIOINFO, TIMERINFO, USARTINFO, ADCINFO, GATESINFO, TRINFO, BENCHINFO];
const PARTS = Object.assign({}, BOARD_PARTS, ...EXTRA.map((e) => e.PARTS));
const levelInfo = (level, s, state) => boardInfo(level, s, state) || EXTRA.reduce((r, e) => r || e.levelInfo(level, s, state), null);

// The levels. Those without a build function arrive in later build steps (step = which one).
const LEVELS = [
  { key: 'board', name: 'Board', build: buildBoard },
  { key: 'package', name: 'ATmega328P', build: buildPackage },
  { key: 'die', name: 'Die', build: buildDie },
  { key: 'core', name: 'AVR core', build: buildCore },
  { key: 'memories', name: 'Memories', build: buildMemories },
  { key: 'periph', name: 'Peripherals', build: buildPeriph },
  { key: 'gates', name: 'Gates', build: buildGates },
  { key: 'transistor', name: 'Transistor', build: buildTransistor },
  { key: 'usb16u2', name: '16U2', build: buildUsb16u2, side: true, parent: 'board' },
  { key: 'bench', name: 'Bench', build: buildBench, side: true, parent: 'board', nocrumb: true }, // opened by the ⚙ Bench button
  // the peripherals, each at register level (shown in the breadcrumb while one of them is open)
  { key: 'gpio', name: 'GPIO', build: buildGpio, side: true, parent: 'periph', sub: true },
  { key: 'timer', name: 'Timer', build: buildTimer, side: true, parent: 'periph', sub: true },
  { key: 'usart', name: 'USART', build: buildUsart, side: true, parent: 'periph', sub: true },
  { key: 'adc', name: 'ADC', build: buildAdc, side: true, parent: 'periph', sub: true },
];

const $ = (id) => document.getElementById(id);
const state = { pins: 'arduino', pkg: 'dip', level: 'board', space: false };
const viewer = new Viewer($('canvasHost'), $('labels'));
const watch = new Watch($('view'));
const scope = new Scope($('view'));

// ---------- Levels and breadcrumb ----------
function goTo(key, { keepExplode = false } = {}) {
  const L = LEVELS.find((l) => l.key === key);
  if (!L) return;
  if (!L.build) { toast(`The ${L.name.toLowerCase()} level arrives in build step ${L.step}.`); return; }
  viewer.level?.stop?.();
  watch.hide(); scope.hide(); document.body.classList.remove('scope-on');
  const prevSel = keepExplode && viewer.selected ? viewer.selected.userData.part.id : null;
  state.level = key;
  levelUI.caption(0);
  viewer.setLevel(L.build(state, state), { keepExplode });
  viewer.level.init?.(levelUI);
  if (!keepExplode && viewer.level.initialExplode) quietly(() => viewer.setExplode(viewer.level.initialExplode, true));   // level changes are silent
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
  // a peripheral's own level and the Bench appear in the breadcrumb only while they are open
  LEVELS.filter((L) => !(L.sub || L.nocrumb) || L.key === state.level).forEach((L, i) => {
    if (i) { const s = document.createElement('i'); s.textContent = L.side ? '·' : '›'; nav.appendChild(s); }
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
    ${state.space && info.space ? `<div class="space"><h3>✦ In space</h3><p>${esc(info.space)}</p><small>Background knowledge about space hardware, not a property of the Uno.</small></div>` : ''}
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
        viewer.invalidate(); // acts that only repaint textures still need a new frame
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
  act: (id) => { viewer.level?.act?.(id, levelUI); viewer.invalidate(); },
  setExplode: (v) => viewer.setExplode(v, true),
  watch: { show: (rows, t) => watch.show(rows, t), set: (v, n) => watch.set(v, n), hide: () => watch.hide() },
  scope: { show: (d) => { scope.show(d); document.body.classList.add('scope-on'); }, hide: () => { scope.hide(); document.body.classList.remove('scope-on'); } },
  selectPart(id) { const p = viewer.level?.parts.find((q) => q.userData.part.id === id); if (p) viewer.select(p); },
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
seg('pinSwitch', 'pins', (k) => { state.pins = k; toast(k === 'port' ? 'Port names: every header pin labelled with the register bit behind it (PB5 = port B, bit 5).' : 'Arduino names: D0 to D13, A0 to A5.'); });
seg('pkgSwitch', 'pkg', (k) => { state.pkg = k; toast(k === 'tqfp' ? 'The Uno SMD edition: the same die in a 7 x 7 mm TQFP-32, soldered flat, no socket.' : 'The classic Uno R3: a DIP-28 chip in a socket.'); });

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

// The two journeys, the guided tour, the history and the Bench (build steps 4 and 5).
const journey = initJourney({ viewer, goTo, state, $, levelUI });
$('journeyBtn').onclick = () => journey.journey();
$('uploadBtn').onclick = () => journey.upload();
$('tourBtn').onclick = () => journey.tour();
$('histBtn').onclick = () => journey.history();
$('benchBtn').onclick = () => goTo('bench');

// Shared polish: splitter, full screen, sliders, Spin, opening animation, sounds (js/polish/).
viewer.setLabels(false);   // names are off at the start; the Labels button (L) shows them
initPolish({ viewer, state, prefix: 'uno3d', homeLevel: 'board', switches: ['spaceBtn'],
  // flat diagrams with writing on them stay still so they can be read
  spinOff: ['core', 'memories', 'periph', 'gpio', 'timer', 'usart', 'adc', 'gates'] });

goTo('board');
window.uno = { viewer, goTo, state, journey }; // handy for experiments in the browser console

// --- Way home. Served by the VISUALS-3D launcher (port 5500), this page sits at /MicroController-3D/ArduinoUno-3D/,
// so the relative links in index.html work. Served on its own (./run.sh) there is nothing above it,
// so the links point at the launcher's address on the same computer instead.
if (!/\/MicroController-3D\/ArduinoUno-3D\//.test(location.pathname)) {
  const base = `${location.protocol === 'https:' ? 'https:' : 'http:'}//${location.hostname || 'localhost'}:5500/`;
  document.getElementById('homeFront').href = base; document.getElementById('homeHub').href = base + 'MicroController-3D/';
}
