// Display-3D: wiring between the 3D viewer, the display registry, the levels and the page controls.
import { Viewer } from './engine.js';
import { DISPLAYS, BUILT, LATER } from './displays/registry.js';
import { buildCircuit } from './shared/circuit.js';
import { PARTS as CIRCUIT_PARTS, levelInfo as circuitInfo } from './shared/circuit-info.js';
import { buildModule } from './displays/lcd1602-i2c/exploded.js';
import { buildElectronics } from './displays/lcd1602-i2c/electronics.js';
import { buildMatrix } from './displays/lcd1602-i2c/matrix.js';
import { buildCell } from './displays/lcd1602-i2c/lc-cell.js';
import { buildMolecule } from './displays/lcd1602-i2c/molecule.js';
import { PARTS as LCD_PARTS, levelInfo as lcdInfo } from './displays/lcd1602-i2c/info.js';
import { buildOledExploded } from './displays/oled13-sh1106/exploded.js';
import { buildOledElectronics } from './displays/oled13-sh1106/electronics.js';
import { buildOledMatrix } from './displays/oled13-sh1106/matrix.js';
import { buildStack } from './displays/oled13-sh1106/stack.js';
import { buildOledMolecule } from './displays/oled13-sh1106/molecule.js';
import { PARTS as OLED_PARTS, levelInfo as oledInfo } from './displays/oled13-sh1106/info.js';
import { buildCompare, compareInfo } from './shared/compare.js';
import { initJourney } from './journey.js';
import { sfx } from './sound.js';

// Level builders per display, and the panel texts. Levels without a builder arrive in later build steps.
const BUILD = {
  lcd: { circuit: buildCircuit, module: buildModule, electronics: buildElectronics, matrix: buildMatrix, pixel: buildCell, molecule: buildMolecule },
  oled: { circuit: buildCircuit, module: buildOledExploded, electronics: buildOledElectronics, matrix: buildOledMatrix, pixel: buildStack, molecule: buildOledMolecule },
};
const INFO = [{ PARTS: CIRCUIT_PARTS, levelInfo: circuitInfo }, { PARTS: LCD_PARTS, levelInfo: lcdInfo }, { PARTS: OLED_PARTS, levelInfo: oledInfo }];
const PARTS = Object.assign({}, ...INFO.map((e) => e.PARTS));
const levelInfo = (level, s) => (level === 'compare' ? compareInfo() : INFO.reduce((r, e) => r || e.levelInfo(level, s), null));
PARTS.cmpLcd = () => ({ ...PARTS.lcdModule(), subtitle: 'double-click to take it apart' });
PARTS.cmpOled = () => ({ ...PARTS.oledModule(), subtitle: 'double-click to take it apart' });
const built = (key) => !!BUILD[state.display]?.[key];

const $ = (id) => document.getElementById(id);
const state = { display: 'lcd', level: 'circuit', space: false };
const levels = () => DISPLAYS[state.display].levels;
const viewer = new Viewer($('canvasHost'), $('labels'));

// ---------- Levels and breadcrumb ----------
function goTo(key, { keepExplode = false } = {}) {
  const L = levels().find((l) => l.key === key);
  if (!L) return;
  if (!built(L.key)) { toast(`The ${L.name.toLowerCase()} level arrives in build step ${L.step}.`); return; }
  viewer.level?.stop?.();
  levelUI.hud.hide(); levelUI.strip.hide();
  state.level = key;
  levelUI.caption(0);
  viewer.setLevel(BUILD[state.display][L.key](state), { keepExplode });
  viewer.level.init?.(levelUI);
  if (!keepExplode && viewer.level.initialExplode) viewer.setExplode(viewer.level.initialExplode, true);
  $('explode').value = Math.round(viewer.explode * 100);
  renderCrumb();
  state.unitMM = levelInfo(key, state)?.unitMM || 1;
  renderPanel(null);
}

// Compare mode: both modules side by side (build step 5). It is not one of a display's levels.
function openCompare() {
  viewer.level?.stop?.();
  levelUI.hud.hide(); levelUI.strip.hide(); levelUI.caption(0);
  state.level = 'compare'; state.unitMM = 1;
  viewer.setLevel(buildCompare(state));
  renderCrumb(); renderPanel(null);
  document.getElementById('compareBtn')?.classList.add('on');
}

function renderCrumb() {
  document.getElementById('compareBtn')?.classList.toggle('on', state.level === 'compare');
  const nav = $('crumb');
  nav.innerHTML = '';
  levels().forEach((L, i) => {
    if (i) { const s = document.createElement('i'); s.textContent = '›'; nav.appendChild(s); }
    const b = document.createElement('button');
    b.textContent = L.name;
    if (L.key === state.level) b.className = 'on';
    if (!built(L.key)) { b.disabled = true; b.title = `Arrives in build step ${L.step}`; }
    b.onclick = () => goTo(L.key);
    nav.appendChild(b);
  });
}

function goUp() {
  if (state.level === 'compare') { goTo('circuit'); return; }
  const ls = levels(); const i = ls.findIndex((l) => l.key === state.level);
  if (i > 0) goTo(ls[i - 1].key);
}

// ---------- Information panel ----------
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function renderPanel(part) {
  state.playing = !!viewer.level?.playing?.();
  const info = part ? PARTS[part.userData.part.info]?.(state, part.userData.part.extra) : levelInfo(state.level, state);
  if (!info) { $('panel').innerHTML = ''; return; }
  const drill = part?.userData.part.drill;
  const drillL = drill && levels().find((l) => l.key === drill);
  $('panel').innerHTML = `
    <h2>${esc(info.title)}</h2>
    <div class="sub">${esc(info.subtitle || '')}</div>
    <span class="badge ${info.badge}">${info.badge}</span>
    <h3>What it is</h3><p>${esc(info.what)}</p>
    <h3>Why it exists</h3><p>${esc(info.why)}</p>
    ${info.deeper?.length ? `<h3>Going deeper</h3><ul>${info.deeper.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
    ${info.facts?.length ? `<h3>Figures</h3><table>${info.facts.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>` : ''}
    ${state.space && info.space ? `<div class="space"><h3>✦ In space</h3><p>${esc(info.space)}</p><small>Background knowledge about space hardware, not a property of this module.</small></div>` : ''}
    ${drill && drillL ? `<button class="open" id="openBtn">Open the ${esc(drillL.name.toLowerCase())} ›${built(drill) ? '' : ` <span style="font-weight:normal">(step ${drillL.step})</span>`}</button>` : ''}
    ${!part && info.actions?.length ? `<div class="actions">${info.actions.map((a) => `<button class="open act" data-act="${a.id}">${esc(a.label)}</button>`).join('')}</div>` : ''}
    ${!part && info.hint ? `<div class="hint">${esc(info.hint)}</div>` : ''}
    ${!part ? `<div class="keys">
      Mouse: left-drag turns the view, right-drag pans, wheel zooms. Click a part to read about it; double-click to go inside.<br>
      Keys: <kbd>E</kbd> explode · <kbd>F</kbd> flip · <kbd>X</kbd> X-ray · <kbd>S</kbd> section · <kbd>L</kbd> labels · <kbd>P</kbd> space notes · <kbd>R</kbd> reset ·
      <kbd>I</kbd> inspect · <kbd>M</kbd> move · <kbd>T</kbd> rotate · <kbd>O</kbd> spin · <kbd>V</kbd> sound · <kbd>Z</kbd> full screen · <kbd>Esc</kbd> deselect · <kbd>Backspace</kbd> up a level<br>Drag the bar at the panel's left edge to widen it; double-click it to reset.
    </div>` : ''}`;
  const ob = $('openBtn');
  if (ob) ob.onclick = () => (state.level === 'compare' ? setDisplay(part.userData.part.id === 'cmpOled' ? 'oled' : 'lcd', 'module') : goTo(drill));
  $('panel').querySelectorAll('[data-act]').forEach((b) => { b.onclick = () => { viewer.level?.act?.(b.dataset.act, levelUI); viewer.invalidate(); renderPanel(viewer.selected); }; });
}

viewer.addEventListener('select', (e) => renderPanel(e.detail));
viewer.addEventListener('drill', (e) => {
  const d = e.detail.userData.part.drill;
  if (state.level === 'compare') { setDisplay(e.detail.userData.part.id === 'cmpOled' ? 'oled' : 'lcd', 'module'); return; }
  if (d) goTo(d); else viewer.select(e.detail);
});

// ---------- What a level may use ----------
const box = (id, shift = 0) => ({
  show: () => { $(id).classList.remove('hidden'); if (shift) viewer.setShift(viewer.level?.hudShift ?? shift); return $(id); },
  hide: () => { $(id).classList.add('hidden'); $(id).innerHTML = ''; if (shift) viewer.setShift(0); },
});
const levelUI = {
  toast: (m) => toast(m),
  refresh: () => renderPanel(viewer.selected),
  reload: () => goTo(state.level, { keepExplode: true }),
  setExplode: (v) => viewer.setExplode(v, true),
  invalidate: () => viewer.invalidate(),
  hud: box('hud', 190),
  strip: box('strip'),
  caption(i, n, text, badge) {
    const c = $('caption');
    if (!i) { c.classList.add('hidden'); return; }
    c.innerHTML = `${n > 0 ? `<span class="step">${i} / ${n}</span>` : ''}${esc(text)}${badge ? ` <span class="badge ${badge}">${badge}</span>` : ''}`;
    c.classList.remove('hidden');
  },
};

// ---------- Tooltip, toast, scale bar ----------
const tip = $('tooltip');
viewer.addEventListener('hover', (e) => {
  const { part, ev, instanceId } = e.detail;
  if (!part || !ev) { tip.classList.add('hidden'); return; }
  const p = part.userData.part;
  const hint = viewer.mode === 'move' ? 'Drag to move it' : p.drill ? 'Double-click to open' : 'Click for details';
  const detail = p.describe && instanceId !== undefined ? `<span class="tipd">${esc(p.describe(instanceId))}</span>` : '';
  tip.innerHTML = `<b>${esc(p.name)}</b>${detail}${hint}`;
  const r = $('view').getBoundingClientRect();
  tip.style.left = `${ev.clientX - r.left + 16}px`;
  tip.style.top = `${ev.clientY - r.top + 14}px`;
  tip.classList.remove('hidden');
});

let toastTimer = 0;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 3400);
}

const NICE = [1e-7, 2e-7, 5e-7, 1e-6, 2e-6, 5e-6, 0.00001, 0.00002, 0.00005, 0.0001, 0.0002, 0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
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

// ---------- The display drop-down ----------
function setDisplay(k, level) {
  state.display = k; state.circuit = undefined;
  $('displaySwitch').value = k; $('brandSub').textContent = DISPLAYS[k].short;
  goTo(level || 'circuit');
}
function renderSwitch() {
  const d = $('displaySwitch'); d.innerHTML = '';
  const grp = (label, keys) => {
    const g = document.createElement('optgroup'); g.label = label;
    for (const k of keys) {
      const D = DISPLAYS[k]; const o = document.createElement('option');
      o.value = k; o.textContent = D.soon ? `${D.name} · later` : D.name;
      o.disabled = !!D.soon; o.title = D.soon || D.name; o.selected = k === state.display;
      g.appendChild(o);
    }
    d.appendChild(g);
  };
  grp('Built', BUILT); grp('Later', LATER);
  d.onchange = () => {
    const D = DISPLAYS[d.value];
    if (D.soon) { toast(D.soon); d.value = state.display; return; }
    state.display = d.value; state.circuit = undefined;
    $('brandSub').textContent = D.short;
    // stay at the matching level if it is built for the new display; otherwise the nearest one above it
    const ls = levels(); let i = Math.max(0, ls.findIndex((l) => l.key === state.level));
    while (i > 0 && !built(ls[i].key)) i--;
    goTo(ls[Math.max(0, i)].key);
    toast(`${D.name}`);
    d.blur();
  };
  $('brandSub').textContent = DISPLAYS[state.display].short;
}
renderSwitch();

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
  if (e.target.tagName === 'SELECT') return;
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
  else if (k === 'o') setSpin(!spinOn);
  else if (k === 'v') setSound(!sfx.on);
  else if (k === 'z') setFull(!document.documentElement.classList.contains('fs'));
});

// ?display=oled opens the OLED first (handy for bookmarks)
const q = new URLSearchParams(location.search).get('display');
if (q && BUILT.includes(q)) { state.display = q; renderSwitch(); }
goTo('circuit');
// Journeys, tour, history, bench and compare (build step 5)
const journey = initJourney({ viewer, goTo, state, $, levelUI, setDisplay, openCompare });
$('journeyBtn').onclick = () => journey.journey();
$('tourBtn').onclick = () => journey.tour();
$('histBtn').onclick = () => journey.history();
$('benchBtn').onclick = () => journey.bench();
$('compareBtn').onclick = () => (state.level === 'compare' ? goTo('circuit') : openCompare());
// ===== Brought over from RAM-3D (16 Dec 2026): panel splitter, full screen, filled sliders, spin, opening motion, sounds =====
// ---------- Draggable divider between the view and the panel ----------
{
  const sp = $('splitter'), root = document.documentElement;
  const setW = (w) => { w = Math.max(260, Math.min(window.innerWidth - 720, w)); root.style.setProperty('--panel-w', `${w}px`); return w; };
  const saved = Number(localStorage.getItem('display3d.panelW'));
  if (saved) setW(saved);
  // While dragging, the 3D picture is not redrawn at every step (each redraw at a new size reallocates
  // the GPU drawing buffer and briefly shows a blank canvas). It is held still and centred, the labels
  // fade out, and on release the view is redrawn once at its new size and fades back in.
  const view = $('canvasHost').parentElement;
  const finish = () => {
    viewer.holdSize = false; viewer.resize();
    view.classList.remove('resizing'); view.classList.add('settling');
    setTimeout(() => view.classList.remove('settling'), 260);
  };
  sp.addEventListener('pointerdown', (e) => {
    sp.setPointerCapture(e.pointerId); sp.classList.add('drag');
    viewer.holdSize = true; view.classList.add('resizing');
    const move = (ev) => setW(window.innerWidth - ev.clientX - 3);
    const up = (ev) => {
      sp.classList.remove('drag'); sp.removeEventListener('pointermove', move); sp.removeEventListener('pointerup', up);
      sp.removeEventListener('pointercancel', up);
      localStorage.setItem('display3d.panelW', String(setW(window.innerWidth - ev.clientX - 3)));
      requestAnimationFrame(finish);
    };
    sp.addEventListener('pointercancel', up);
    sp.addEventListener('pointermove', move); sp.addEventListener('pointerup', up);
  });
  sp.addEventListener('dblclick', () => { view.classList.add('settling'); root.style.removeProperty('--panel-w'); localStorage.removeItem('display3d.panelW'); setTimeout(() => view.classList.remove('settling'), 260); });
}

// --- Full screen: only the 3D view and its toolbar (button, key Z; Esc leaves) ---
function setFull(on) {
  const root = document.documentElement, view = $('view');
  if (on === root.classList.contains('fs')) return;
  view.classList.add('settling'); setTimeout(() => view.classList.remove('settling'), 260);
  root.classList.toggle('fs', on);
  $('fsBtn').classList.toggle('on', on);
  $('fsBtn').querySelector('.tx').textContent = on ? ' Exit full screen' : ' Full screen';
  $('fsBtn').querySelector('.ic').textContent = on ? '⤡' : '⤢';
  if (on && !document.fullscreenElement && root.requestFullscreen) root.requestFullscreen().catch(() => {});
  if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
$('fsBtn').onclick = () => setFull(!document.documentElement.classList.contains('fs'));
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) setFull(false); });

// --- Sliders: keep the filled part of each track in step with its value ---
function syncFill(el) {
  const min = Number(el.min || 0), max = Number(el.max || 100);
  el.style.setProperty('--fill', `${((Number(el.value) - min) / (max - min || 1)) * 100}%`);
}
const syncAllFills = () => document.querySelectorAll('input[type=range]').forEach(syncFill);
document.addEventListener('input', (e) => { if (e.target.type === 'range') syncFill(e.target); }, true);
new MutationObserver(syncAllFills).observe(document.body, { childList: true, subtree: true });
syncAllFills();

// --- Spin: the model turns slowly on its own (button, key O). It pauses while you handle the model
// or while a tour/journey card is open, and resumes 3 s after you let go. ---
let spinOn = true, spinHeld = false, spinTimer = null;
function applySpin() {
  const c = viewer.controls;
  c.autoRotate = spinOn && !spinHeld && $('card').classList.contains('hidden');
  c.autoRotateSpeed = 1.2;               // about one turn every 50 s: calm, not distracting
  $('spinBtn').classList.toggle('on', spinOn);
  viewer.invalidate();
}
function setSpin(on) { spinOn = on; applySpin(); }
$('spinBtn').onclick = () => setSpin(!spinOn);
$('canvasHost').addEventListener('pointerdown', () => { spinHeld = true; clearTimeout(spinTimer); applySpin(); });
window.addEventListener('pointerup', () => {
  if (!spinHeld) return;
  clearTimeout(spinTimer); spinTimer = setTimeout(() => { spinHeld = false; applySpin(); }, 3000);
});
new MutationObserver(applySpin).observe($('card'), { attributes: true, attributeFilter: ['class'] });
applySpin();

// --- Opening: the circuit's module lifts a little and settles back together, while it turns ---
let introDone = false;
const stopIntro = () => { introDone = true; };
['pointerdown', 'keydown', 'wheel'].forEach((ev) => window.addEventListener(ev, stopIntro, { once: true, capture: true }));
setTimeout(() => { if (!introDone && state.level === 'circuit') viewer.setExplode(0.55, true); }, 600);
setTimeout(() => { if (!introDone && state.level === 'circuit') viewer.setExplode(0, true); }, 3400);

// --- Sound effects (js/sound.js). Each action gets its own short sound; V or the top-bar button mutes. ---
function setSound(on) { sfx.setOn(on); $('soundBtn').classList.toggle('on', on); }
$('soundBtn').classList.toggle('on', sfx.on);
$('soundBtn').onclick = () => setSound(!sfx.on);
{
  let quiet = false;
  const setExplode = viewer.setExplode.bind(viewer);
  viewer.setExplode = (v, animate = false) => {
    if (animate && !quiet) {
      const d = Math.min(1, Math.max(0, v)) - viewer.explodeTarget;
      if (d > 0.15) sfx.explode(); else if (d < -0.15) sfx.assemble();
    }
    setExplode(v, animate);
  };
  const flip = viewer.flip.bind(viewer);
  viewer.flip = () => { sfx.flip(); flip(); };
  const reset = viewer.reset.bind(viewer);
  viewer.reset = () => { sfx.reset(); quiet = true; reset(); quiet = false; };

  // Explode slider: the same quiet gliding sound as moving a part, following how fast the slider moves
  { const ex = $('explode'); let last = null;
    ex.addEventListener('pointerdown', () => { last = null; sfx.dragStart(); });
    ex.addEventListener('input', () => {
      const now = performance.now(), v = Number(ex.value);
      if (last) sfx.dragMove(Math.abs(v - last.v) * 4 / Math.max(1, now - last.t));
      last = { v, t: now };
    });
    window.addEventListener('pointerup', () => sfx.dragEnd()); }

  // Selecting, and picking up / moving / putting down a part (Move mode, or the rotate rings)
  let pDown = false, grabbing = false, prev = null, lastPt = null;
  const startDrag = () => { grabbing = true; lastPt = null; sfx.grab(); sfx.dragStart(); };
  const endDrag = () => { if (!grabbing) return; grabbing = false; sfx.dragEnd(); sfx.drop(); };
  $('canvasHost').addEventListener('pointerdown', () => { pDown = true; }, true);
  window.addEventListener('pointerup', () => { pDown = false; endDrag(); });
  window.addEventListener('pointermove', (e) => {
    if (!grabbing) return;
    const now = performance.now();
    if (lastPt) { const dt = Math.max(1, now - lastPt.t); sfx.dragMove(Math.hypot(e.clientX - lastPt.x, e.clientY - lastPt.y) / dt); }
    lastPt = { x: e.clientX, y: e.clientY, t: now };
  });
  viewer.addEventListener('select', (e) => {
    const p = e.detail;
    if (p && viewer.mode === 'move' && pDown) startDrag();
    else if (p && p !== prev) sfx.select();
    prev = p;
  });
  viewer.gizmo.addEventListener('dragging-changed', (e) => (e.value ? startDrag() : endDrag()));

  // Switches: a rising pair of notes when turned on, falling when turned off (mouse or keyboard alike)
  const switches = ['xray', 'labelsBtn', 'section', 'spinBtn', 'fsBtn', 'spaceBtn'];
  for (const id of switches) {
    const el = $(id); let was = el.classList.contains('on');
    new MutationObserver(() => { const now = el.classList.contains('on'); if (now !== was) { was = now; sfx.toggle(now); } })
      .observe(el, { attributes: true, attributeFilter: ['class'] });
  }
  document.querySelectorAll('[data-mode]').forEach((el) => {
    let was = el.classList.contains('on');
    new MutationObserver(() => { const now = el.classList.contains('on'); if (now && !was) sfx.click(); was = now; })
      .observe(el, { attributes: true, attributeFilter: ['class'] });
  });

  // Every other button: a quiet click (tour pages get a soft chime)
  const own = new Set([...switches, 'flip', 'reset', 'soundBtn']);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled || own.has(b.id) || b.dataset.mode || b.closest('#crumb')) return;
    if (b.id === 'cardNext' || b.id === 'cardPrev') sfx.page(b.id === 'cardPrev'); else sfx.click();
  }, true);
}

window.display3d = { viewer, goTo, state, journey, openCompare, setDisplay }; // handy for experiments in the browser console
