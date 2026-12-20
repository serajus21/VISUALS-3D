// GPU-3D: wiring between the 3D viewer, the levels and the page controls.
import { Viewer } from './engine.js';
import { VARIANT, PARTS as PARTS1, levelInfo as levelInfo1, GPU, IRIS, tflops, irisTflops } from './data/gp108.js';
import { PARTS2, levelInfo2 } from './data/levels2.js';
import { PARTS3, levelInfo3 } from './data/levels3.js';
import { buildCuda } from './levels/cuda.js';
import { buildFinfet } from './levels/finfet.js';
import { initJourney } from './journey.js';
import { sfx } from './sound.js';
import { buildBoard } from './levels/board.js';
import { buildPackage } from './levels/package.js';
import { buildDie } from './levels/die.js';
import { buildGddr5 } from './levels/gddr5.js';
import { buildSm } from './levels/sm.js';
import { buildWarp } from './levels/warp.js';

const PARTS = { ...PARTS1, ...PARTS2, ...PARTS3 };
const levelInfo = (k, v, st) => levelInfo1(k, v, st) || levelInfo2(k, v, st) || levelInfo3(k, v, st);

// Main path, then the side branch (GDDR5 chip). Levels without a build function arrive later.
const LEVELS = [
  { key: 'board', name: 'Board', build: buildBoard },
  { key: 'package', name: 'Package', build: buildPackage },
  { key: 'die', name: 'Die', build: buildDie },
  { key: 'sm', name: 'SM', build: buildSm },
  { key: 'warp', name: 'Warp', build: buildWarp },
  { key: 'cuda', name: 'CUDA core', build: buildCuda },
  { key: 'transistor', name: 'Transistor', build: buildFinfet },
  { key: 'gddr5', name: 'GDDR5 chip', build: buildGddr5, side: true, parent: 'board' },
];

const $ = (id) => document.getElementById(id);
const state = { variant: VARIANT.g3, level: 'board', space: false };
let levelQuiet = false;   // changing level is silent (no explode/assemble sound from its opening pose)
const viewer = new Viewer($('canvasHost'), $('labels'));
viewer.setLabels(false);   // names are off at the start; the Labels button (L) shows them

// ---------- Levels and breadcrumb ----------
function goTo(key, { keepExplode = false, intro = false } = {}) {
  const L = LEVELS.find((l) => l.key === key);
  if (!L) return;
  if (!L.build) { toast(`The ${L.name.toLowerCase()} level arrives in build step ${L.step}.`); return; }
  const prevSel = keepExplode && viewer.selected ? viewer.selected.userData.part.id : null;
  state.level = key;
  levelUI.caption(0);
  viewer.setLevel(L.build(state.variant, state), { keepExplode });
  levelQuiet = true;
  viewer.level.init?.(levelUI);
  if (!keepExplode && !intro && viewer.level.initialExplode) viewer.setExplode(viewer.level.initialExplode, true);
  levelQuiet = false;
  $('explode').value = Math.round(viewer.explode * 100); syncFill($('explode'));
  renderCrumb();
  state.unitMM = levelInfo(key, state.variant, state)?.unitMM || 1;
  document.querySelector('.scale').style.visibility = levelInfo(key, state.variant, state)?.noScale ? 'hidden' : '';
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
  const info = part ? PARTS[part.userData.part.info](state.variant, part.userData.part.extra) : levelInfo(state.level, state.variant, state);
  if (!info) { $('panel').innerHTML = ''; return; }
  const drill = part?.userData.part.drill;
  const drillL = drill && LEVELS.find((l) => l.key === drill);
  $('panel').innerHTML = `
    <h2>${esc(info.title)}</h2>
    <div class="sub">${esc(info.subtitle || '')}</div>
    <span class="badge ${info.badge}">${info.badge}</span>
    <h3>What it is</h3><p>${esc(info.what)}</p>
    <h3>Why it exists</h3><p>${esc(info.why)}</p>
    ${info.deeper?.length ? `<h3>Going deeper</h3><ul>${info.deeper.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
    ${info.facts?.length ? `<h3>Figures</h3><table>${info.facts.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>` : ''}
    ${info.bars?.length ? `<h3>${esc(info.barsTitle || 'Bandwidth')}</h3>${bars(info.bars)}` : ''}
    ${state.space && info.space ? `<div class="space"><h3>✦ In space</h3><p>${esc(info.space)}</p><small>Background knowledge about space hardware, not a property of your MX330.</small></div>` : ''}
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

document.querySelectorAll('#varSwitch button').forEach((b) => b.addEventListener('click', () => {
  state.variant = VARIANT[b.dataset.var];
  document.querySelectorAll('#varSwitch button').forEach((x) => x.classList.toggle('on', x === b));
  goTo(state.level, { keepExplode: true });
  const v = state.variant;
  toast(`${v.name} (${v.code}): boost ${v.boostMHz} MHz, peak ≈ ${tflops(v)} TFLOPS.`);
}));

// ---------- "Your two GPUs": one card comparing Iris Xe and the MX330 ----------
function twoGpus() {
  const v = state.variant;
  $('cardTitle').textContent = 'YOUR TWO GPUS';
  $('cardStep').textContent = '';
  $('cardPrev').classList.add('hidden');
  $('cardNext').textContent = 'Close';
  $('cardBody').innerHTML = `
    <h4>Iris Xe and the MX330, side by side</h4>
    <table class="cmp">
      <tr><th></th><th>Iris Xe</th><th>MX330</th></tr>
      <tr><td>Where it lives</td><td>inside the i5</td><td>own chip</td></tr>
      <tr><td>Arithmetic lanes</td><td>${IRIS.eus} × ${IRIS.lanesPerEU} = ${IRIS.eus * IRIS.lanesPerEU}</td><td>${GPU.cores}</td></tr>
      <tr><td>Highest clock</td><td>${IRIS.ghz * 1000} MHz</td><td>${v.boostMHz} MHz</td></tr>
      <tr><td>Peak FP32</td><td>≈ ${irisTflops()} TFLOPS</td><td>≈ ${tflops(v)} TFLOPS</td></tr>
      <tr><td>Own memory</td><td>none</td><td>2 GB GDDR5</td></tr>
      <tr><td>Memory bandwidth</td><td>${IRIS.memGBs} GB/s, shared</td><td>${GPU.memGBs} GB/s</td></tr>
      <tr><td>Power</td><td>shares 12–28 W</td><td>own ${v.tgp} W</td></tr>
      <tr><td>Drives the screen</td><td>yes</td><td>no (Optimus)</td></tr>
    </table>
    <p><b>The 2 GB + 2 GB question.</b> Only the MX330 has memory of its own. Iris Xe borrows system RAM as it needs it, from the same 8 GB the CPU uses; Intel says its integrated graphics "doesn't use a separate memory bank". <span class="badge Standard">Standard</span></p>
    <p><b>Which is faster?</b> On paper Iris Xe can do more arithmetic per second. In practice the MX330 often wins, because it has its own 56 GB/s of memory and its own power budget, while Iris Xe shares both with four busy CPU cores. Which wins depends on the program. <span class="badge Typical">Typical</span></p>
    <p class="note">Lanes per Iris Xe execution unit (8) and both TFLOPS figures are calculated from published counts and clocks: lanes × 2 (multiply and add) × clock.</p>`;
  $('card').classList.remove('hidden');
  $('cardNext').onclick = () => $('card').classList.add('hidden');
}
$('twoBtn').onclick = twoGpus;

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

const journey = initJourney({ viewer, goTo, state, $, levelUI });
$('journeyBtn').onclick = () => journey.journey();
$('tourBtn').onclick = () => journey.tour();

// ---------- Draggable divider between the view and the panel ----------
{
  const sp = $('splitter'), root = document.documentElement;
  // 600 px is kept for the view: the narrowest toolbar (icons only) needs about 570 px.
  const setW = (w) => { w = Math.max(260, Math.min(window.innerWidth - 600, w)); root.style.setProperty('--panel-w', `${w}px`); return w; };
  const saved = Number(localStorage.getItem('gpu3d.panelW'));
  if (saved) setW(saved);
  window.addEventListener('resize', () => { const w = Number(localStorage.getItem('gpu3d.panelW')); if (w) setW(w); });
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
      localStorage.setItem('gpu3d.panelW', String(setW(window.innerWidth - ev.clientX - 3)));
      requestAnimationFrame(finish);
    };
    sp.addEventListener('pointercancel', up);
    sp.addEventListener('pointermove', move); sp.addEventListener('pointerup', up);
  });
  sp.addEventListener('dblclick', () => { view.classList.add('settling'); root.style.removeProperty('--panel-w'); localStorage.removeItem('gpu3d.panelW'); setTimeout(() => view.classList.remove('settling'), 260); });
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

goTo('board', { intro: true });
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

// --- Opening: the board starts assembled, comes apart while it turns, and settles at its usual
// resting pose (partly exploded, so the heat pipe does not hide the GPU). Any input cancels it. ---
let introDone = false;
const stopIntro = () => { introDone = true; };
['pointerdown', 'keydown', 'wheel'].forEach((ev) => window.addEventListener(ev, stopIntro, { once: true, capture: true }));
const rest = () => viewer.level?.initialExplode || 0;
setTimeout(() => { if (!introDone && state.level === 'board') viewer.setExplode(1, true); }, 600);
setTimeout(() => { if (!introDone && state.level === 'board') viewer.setExplode(rest(), true); }, 3400);
setTimeout(() => { if (introDone && state.level === 'board' && viewer.explodeTarget === 0) viewer.setExplode(rest(), true); }, 700);

// --- Sound effects (js/sound.js). Each action gets its own short sound; V or the top-bar button mutes. ---
function setSound(on) { sfx.setOn(on); $('soundBtn').classList.toggle('on', on); }
$('soundBtn').classList.toggle('on', sfx.on);
$('soundBtn').onclick = () => setSound(!sfx.on);
{
  let quiet = false;
  const setExplode = viewer.setExplode.bind(viewer);
  viewer.setExplode = (v, animate = false) => {
    if (animate && !quiet && !levelQuiet) {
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
  const switches = ['xray', 'labelsBtn', 'section', 'spaceBtn', 'spinBtn', 'fsBtn'];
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

window.gpu3d = { viewer, goTo, state, journey }; // handy for experiments in the browser console

// --- Way home. Served by the VISUALS-3D launcher (port 5500), this page sits at /Components-3D/GPU-3D/,
// so the relative links in index.html work. Served on its own (./run.sh) there is nothing above it,
// so the links point at the launcher's address on the same computer instead.
if (!/\/Components-3D\/GPU-3D\//.test(location.pathname)) {
  const base = `${location.protocol === 'https:' ? 'https:' : 'http:'}//${location.hostname || 'localhost'}:5500/`;
  document.getElementById('homeFront').href = base; document.getElementById('homeHub').href = base + 'Components-3D/';
}
