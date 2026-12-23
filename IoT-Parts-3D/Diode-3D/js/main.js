// Diode-3D: wiring between the 3D viewer, the diode registry, the levels and the page controls.
import { Viewer } from './engine.js';
import { DIODES, DIODE_ORDER } from './diodes/registry.js';
import { buildCircuit } from './shared/circuit.js';
import { PARTS as CIRCUIT_PARTS, levelInfo as circuitInfo } from './shared/circuit-info.js';
import { buildPackage } from './diodes/led/package.js';
import { buildDie } from './diodes/led/die.js';
import { PARTS as LED_PARTS, levelInfo as ledInfo } from './diodes/led/led-info.js';
import { buildJunction } from './shared/junction.js';
import { PARTS as JUNC_PARTS, levelInfo as juncInfo } from './shared/junction-info.js';
import { buildWell } from './diodes/led/well.js';
import { PARTS as WELL_PARTS, levelInfo as wellInfo } from './diodes/led/well-info.js';
import { buildCrystal } from './shared/crystal.js';
import { PARTS as CRYS_PARTS, levelInfo as crysInfo } from './shared/crystal-info.js';
import { initJourney } from './journey.js';
import { sfx } from './sound.js';

// Level builders and their panel texts. Levels without a builder arrive in later build steps.
const BUILD = { circuit: buildCircuit, package: buildPackage, die: buildDie, junction: buildJunction, well: buildWell, crystal: buildCrystal };
const INFO = [{ PARTS: CIRCUIT_PARTS, levelInfo: circuitInfo }, { PARTS: LED_PARTS, levelInfo: ledInfo }, { PARTS: JUNC_PARTS, levelInfo: juncInfo }, { PARTS: WELL_PARTS, levelInfo: wellInfo }, { PARTS: CRYS_PARTS, levelInfo: crysInfo }];
const PARTS = Object.assign({}, ...INFO.map((e) => e.PARTS));
const levelInfo = (level, s) => INFO.reduce((r, e) => r || e.levelInfo(level, s), null);

const $ = (id) => document.getElementById(id);
const state = { diode: 'led', chip: DIODES.led.defaultChip, level: 'circuit', space: false };
state.chipData = DIODES.led.chips[state.chip];
const levels = () => DIODES[state.diode].levels;
const viewer = new Viewer($('canvasHost'), $('labels'));

// ---------- Levels and breadcrumb ----------
function goTo(key, { keepExplode = false } = {}) {
  const L = levels().find((l) => l.key === key);
  if (!L) return;
  const build = BUILD[L.key];
  if (!build) { toast(`The ${L.name.toLowerCase()} level arrives in build step ${L.step}.`); return; }
  { const ls = levels(), from = ls.findIndex((l) => l.key === state.level), to = ls.indexOf(L);
    if (from >= 0 && to > from) sfx.deeper(); else if (from >= 0 && to < from) sfx.upward(); }
  viewer.level?.stop?.();
  const prevSel = keepExplode && viewer.selected ? viewer.selected.userData.part.id : null;
  state.level = key;
  levelUI.caption(0);
  viewer.setLevel(build(state, state), { keepExplode });
  viewer.level.init?.(levelUI);
  if (!keepExplode && viewer.level.initialExplode) viewer.setExplode(viewer.level.initialExplode, true);
  $('explode').value = Math.round(viewer.explode * 100); syncFill($('explode'));
  renderCrumb();
  state.unitMM = levelInfo(key, state)?.unitMM || 1;
  const again = prevSel && viewer.level.parts.find((p) => p.userData.part.id === prevSel);
  if (again) viewer.select(again); else renderPanel(null);
}

function renderCrumb() {
  const nav = $('crumb');
  nav.innerHTML = '';
  levels().forEach((L, i) => {
    if (i) { const s = document.createElement('i'); s.textContent = '›'; nav.appendChild(s); }
    const b = document.createElement('button');
    b.textContent = L.name;
    if (L.key === state.level) b.className = 'on';
    if (!BUILD[L.key]) { b.disabled = true; b.title = `Arrives in build step ${L.step}`; }
    b.onclick = () => goTo(L.key);
    nav.appendChild(b);
  });
}

function goUp() {
  const ls = levels(); const i = ls.findIndex((l) => l.key === state.level);
  if (i > 0) goTo(ls[i - 1].key);
}

// ---------- Information panel ----------
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function renderPanel(part) {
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
    ${info.actions?.length ? `<div class="actions">${info.actions.map((a) => `<button data-act="${a.id}" class="${a.on ? 'on' : ''}">${esc(a.label)}</button>`).join('')}</div>` : ''}
    ${info.html || ''}
    ${state.space && info.space ? `<div class="space"><h3>✦ In space</h3><p>${esc(info.space)}</p><small>Background knowledge about space hardware, not a property of this LED.</small></div>` : ''}
    ${drill && drillL ? `<button class="open" id="openBtn">Open the ${esc(drillL.name.toLowerCase())} ›${BUILD[drill] ? '' : ` <span style="font-weight:normal">(step ${drillL.step})</span>`}</button>` : ''}
    ${!part && info.hint ? `<div class="hint">${esc(info.hint)}</div>` : ''}
    ${!part ? `<div class="keys">
      Mouse: left-drag turns the view, right-drag pans, wheel zooms. Click a part to read about it; double-click to go inside.<br>
      Keys: <kbd>E</kbd> explode · <kbd>F</kbd> flip · <kbd>X</kbd> X-ray · <kbd>S</kbd> section · <kbd>L</kbd> labels · <kbd>P</kbd> space notes · <kbd>R</kbd> reset ·
      <kbd>I</kbd> inspect · <kbd>M</kbd> move · <kbd>T</kbd> rotate · <kbd>O</kbd> spin · <kbd>Z</kbd> full screen · <kbd>V</kbd> sound · <kbd>Esc</kbd> deselect · <kbd>Backspace</kbd> up a level
    </div>` : ''}`;
  $('panel').querySelectorAll('[data-act]').forEach((b) => { b.onclick = () => viewer.level?.act?.(b.dataset.act, levelUI); });
  const ob = $('openBtn');
  if (ob) ob.onclick = () => goTo(drill);
}

viewer.addEventListener('select', (e) => renderPanel(e.detail));
viewer.addEventListener('drill', (e) => {
  const d = e.detail.userData.part.drill;
  if (d) goTo(d); else viewer.select(e.detail);
});

// ---------- What a level may use ----------
const hud = $('hud');
const levelUI = {
  toast: (m) => toast(m),
  refresh: () => renderPanel(viewer.selected),
  reload: () => goTo(state.level, { keepExplode: true }),
  invalidate: () => { viewer.invalidate(); renderPanel(viewer.selected); },
  setExplode: (v) => viewer.setExplode(v, true),
  hud: { show: () => { hud.classList.remove('hidden'); return hud; }, hide: () => { hud.classList.add('hidden'); hud.innerHTML = ''; } },
  selectPart(id) { const p = viewer.level?.parts.find((q) => q.userData.part.id === id); if (p) viewer.select(p); },
  caption(i, n, text, badge) {
    const c = $('caption');
    if (!i) { c.classList.add('hidden'); return; }
    const tag = n < 0 ? '' : `${i} / ${n}`;
    c.innerHTML = `${tag ? `<span class="step">${tag}</span>` : ''}${esc(text)}${badge ? ` <span class="badge ${badge}">${badge}</span>` : ''}`;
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
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 3200);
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
viewer.addEventListener('explode', (e) => { $('explode').value = Math.round(e.detail * 100); syncFill($('explode')); });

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
$('slowBtn').onclick = () => { viewer.timeScale = viewer.timeScale === 0.25 ? 1 : 0.25; $('slowBtn').classList.toggle('on', viewer.timeScale < 1); toast(viewer.timeScale < 1 ? 'Slow motion: a quarter speed. (Even so, the real events take picoseconds to nanoseconds.)' : 'Normal speed.'); };

// ---------- Header switches: diode type and chip ----------
function renderSwitches() {
  // the diode type: a drop-down menu; types not yet built are listed but cannot be chosen
  const d = $('diodeSwitch'); d.innerHTML = '';
  for (const k of DIODE_ORDER) {
    const D = DIODES[k]; const o = document.createElement('option');
    o.value = k; o.textContent = D.soon ? `${D.name} (coming later)` : `${D.name} · ${D.title}`;
    o.disabled = !!D.soon; o.title = D.soon || D.title; o.selected = k === state.diode;
    d.appendChild(o);
  }
  d.onchange = () => { const D = DIODES[d.value]; if (D.soon) { toast(D.soon); d.value = state.diode; } };
  const c = $('chipSwitch'); c.innerHTML = '';
  const D = DIODES[state.diode];
  for (const k of D.chipOrder) {
    const b = document.createElement('button'); const ch = D.chips[k];
    b.textContent = ch.name; b.title = `${ch.material}. Electrical figures from ${ch.ref}.`;
    if (k === state.chip) b.className = 'on';
    b.onclick = () => {
      state.chip = k; state.chipData = ch; renderSwitches();
      $('brandSub').textContent = `5 mm LED · ${ch.short}`;
      goTo(state.level, { keepExplode: true });
      toast(`${ch.name}: ${ch.material}. Figures from ${ch.ref}.`);
    };
    c.appendChild(b);
  }
}
renderSwitches();

// The two journeys, the tour and the history (build step 5).
const journey = initJourney({ viewer, goTo, state, $, levelUI });
$('journeyBtn').onclick = () => journey.journey();
$('colourBtn').onclick = () => journey.colour();
$('tourBtn').onclick = () => journey.tour();
$('histBtn').onclick = () => journey.history();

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
  else if (k === 'o') setSpin(!spinOn);
  else if (k === 'v') setSound(!sfx.on);
  else if (k === 'z') setFull(!document.documentElement.classList.contains('fs'));
});

// ---------- Draggable divider between the view and the panel ----------
{
  const sp = $('splitter'), root = document.documentElement;
  const setW = (w) => { w = Math.max(260, Math.min(window.innerWidth - 720, w)); root.style.setProperty('--panel-w', `${w}px`); return w; };
  const saved = Number(localStorage.getItem('diode3d.panelW'));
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
      localStorage.setItem('diode3d.panelW', String(setW(window.innerWidth - ev.clientX - 3)));
      requestAnimationFrame(finish);
    };
    sp.addEventListener('pointercancel', up);
    sp.addEventListener('pointermove', move); sp.addEventListener('pointerup', up);
  });
  sp.addEventListener('dblclick', () => { view.classList.add('settling'); root.style.removeProperty('--panel-w'); localStorage.removeItem('diode3d.panelW'); setTimeout(() => view.classList.remove('settling'), 260); });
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

goTo('circuit');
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

// --- Opening: the circuit comes apart a little and settles back together, while it turns ---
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
  const switches = ['xray', 'labelsBtn', 'section', 'spinBtn', 'fsBtn', 'spaceBtn', 'slowBtn'];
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

window.diode = { viewer, goTo, state, journey }; // handy for experiments in the browser console
