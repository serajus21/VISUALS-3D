// RAM-3D: wiring between the 3D viewer, the levels and the page controls.
import { Viewer } from './engine.js';
import { BUILDS, PARTS, levelInfo } from './data/ddr4.js';
import { buildModule } from './levels/module.js';
import { buildPackage } from './levels/package.js';
import { buildDie } from './levels/die.js';
import { buildBank } from './levels/bank.js';
import { buildSubarray } from './levels/subarray.js';
import { buildCell } from './levels/cell.js';
import { initJourney } from './journey.js';
import { sfx } from './sound.js';
import { PHYS, READ_PHASES, READ_DURATION, phaseAt, readState } from './data/physics.js';

const LEVELS = [
  { key: 'module', name: 'Module', build: buildModule },
  { key: 'package', name: 'Chip package', build: buildPackage },
  { key: 'die', name: 'Die', build: buildDie },
  { key: 'bank', name: 'Bank', build: (b) => buildBank(b, state.bank) },
  { key: 'subarray', name: 'Subarray', build: buildSubarray },
  { key: 'cell', name: 'Cell', build: buildCell },
];

const $ = (id) => document.getElementById(id);
const state = { build: BUILDS.A, level: 'module', bank: { g: 0, b: 0 } };
const viewer = new Viewer($('canvasHost'), $('labels'));
viewer.setLabels(false);   // names are off at the start; the Labels button (L) shows them

// ---------- Levels and breadcrumb ----------
function goTo(key, { keepExplode = false } = {}) {
  const L = LEVELS.find((l) => l.key === key);
  if (!L) return;
  if (!L.build) { toast(`The ${L.name.toLowerCase()} level arrives in build step ${L.step}.`); return; }
  { const from = LEVELS.findIndex((l) => l.key === state.level), to = LEVELS.indexOf(L);
    if (to > from) sfx.deeper(); else if (to < from) sfx.upward(); }
  state.level = key;
  clock.playing = false;
  viewer.setLevel(L.build(state.build), { keepExplode });
  $('explode').value = Math.round(viewer.explode * 100); syncFill($('explode'));
  renderCrumb();
  renderPanel(null);
}

function renderCrumb() {
  const nav = $('crumb');
  nav.innerHTML = '';
  LEVELS.forEach((L, i) => {
    if (i) { const s = document.createElement('i'); s.textContent = '›'; nav.appendChild(s); }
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
  if (i > 0) goTo(LEVELS[i - 1].key);
}

// ---------- Information panel ----------
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function renderPanel(part) {
  let info;
  if (part) {
    const p = part.userData.part;
    info = PARTS[p.info](state.build, p.extra);
    if (p.id && /^U\d/.test(p.id)) info = { ...info, title: `${info.title} ${p.id}` };
  } else {
    info = levelInfo(state.level, state.build, { bank: state.bank });
  }
  if (!info) { $('panel').innerHTML = ''; return; }
  const drill = part?.userData.part.drill;
  const drillName = drill && LEVELS.find((l) => l.key === drill)?.name;
  $('panel').innerHTML = `
    <h2>${esc(info.title)}</h2>
    <div class="sub">${esc(info.subtitle || '')}</div>
    <span class="badge ${info.badge}">${info.badge}</span>
    <h3>What it is</h3><p>${esc(info.what)}</p>
    <h3>Why it exists</h3><p>${esc(info.why)}</p>
    ${info.deeper?.length ? `<h3>Going deeper</h3><ul>${info.deeper.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
    ${info.facts?.length ? `<h3>Figures</h3><table>${info.facts.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>` : ''}
    ${drill ? `<button class="open" id="openBtn">Open the ${esc(drillName.toLowerCase())} ›</button>` : ''}
    ${!part && info.hint ? `<div class="hint">${esc(info.hint)}</div>` : ''}
    ${!part ? `<div class="keys">
      Mouse: left-drag turns the view, right-drag pans, wheel zooms. Click a part to read about it; double-click to go inside.<br>
      Keys: <kbd>E</kbd> explode · <kbd>F</kbd> flip · <kbd>X</kbd> X-ray · <kbd>S</kbd> section · <kbd>L</kbd> labels · <kbd>R</kbd> reset ·
      <kbd>I</kbd> inspect · <kbd>M</kbd> move · <kbd>T</kbd> rotate · <kbd>O</kbd> spin · <kbd>Z</kbd> full screen · <kbd>V</kbd> sound · <kbd>Esc</kbd> deselect · <kbd>Backspace</kbd> up a level
    </div>` : ''}`;
  const ob = $('openBtn');
  if (ob) ob.onclick = () => { if (drill === 'bank') state.bank = { ...part.userData.part.extra }; goTo(drill); };
  if (!part && state.level === 'bank') bankPanel();
  if (!part && state.level === 'subarray') subarrayPanel();
  if (!part && state.level === 'cell') cellPanel();
}

viewer.addEventListener('select', (e) => renderPanel(e.detail));

// ---------- Bank level: activate a row ----------
let lastRow = null;
function bankPanel() {
  const lvl = viewer.level, b = state.build;
  if (!lvl || !lvl.activateRow) return;
  const box = document.createElement('div');
  box.className = 'try';
  box.innerHTML = `
    <h3>Try it: activate a row</h3>
    <p>Choose a row number (0 to ${(b.rows - 1).toLocaleString('en-GB')}) and the bank will open it.</p>
    <div class="tryrow"><input id="rowIn" type="number" min="0" max="${b.rows - 1}" value="${lastRow ?? 0}">
    <button id="rowGo">Activate</button><button id="rowRnd">Random</button><button id="rowPre">Precharge</button></div>
    <div id="rowOut"></div>`;
  const hint = $('panel').querySelector('.hint');
  $('panel').insertBefore(box, hint || null);
  const show = (row) => {
    row = Math.max(0, Math.min(b.rows - 1, Math.floor(row) || 0));
    lastRow = row; $('rowIn').value = row;
    const r = lvl.activateRow(row);
    viewer.invalidate();
    const bits = row.toString(2).padStart(b.rowBits, '0');
    const hi = bits.slice(0, b.rowBits - 9), lo = bits.slice(b.rowBits - 9);
    $('rowOut').innerHTML = `
      <div class="bits"><span class="hi">${hi}</span><span class="lo">${lo}</span></div>
      <table>
        <tr><td><span class="sw hi"></span>Upper ${b.rowBits - 9} bits: subarray</td><td>${r.subarray} of ${r.subarrays}</td></tr>
        <tr><td><span class="sw lo"></span>Lower 9 bits: wordline</td><td>${r.wordline} of 512</td></tr>
      </table>
      <p class="note">The wordline (amber) is raised. Every cell on it, ${(b.columns * b.width).toLocaleString('en-GB')} bits (${b.pageSize}), shares its charge with a bitline, and the sense-amplifier stripes on both sides (green) catch and hold the values. The row is now open: READs can pick bits from it until PRECHARGE closes it. (Mapping of row numbers to places: Illustrative.)</p>`;
  };
  $('rowGo').onclick = () => show(Number($('rowIn').value));
  $('rowRnd').onclick = () => show(Math.random() * b.rows);
  $('rowPre').onclick = () => { lvl.clearRow(); lastRow = null; $('rowOut').innerHTML = '<p class="note">Row closed. The bitlines are being returned to half voltage, ready for the next ACTIVATE.</p>'; viewer.invalidate(); };
  $('rowIn').onkeydown = (e) => { if (e.key === 'Enter') show(Number($('rowIn').value)); e.stopPropagation(); };
  if (lastRow !== null) show(lastRow);
}
viewer.addEventListener('drill', (e) => {
  const d = e.detail.userData.part.drill;
  if (d === 'bank') state.bank = { ...e.detail.userData.part.extra };
  if (d) goTo(d); else viewer.select(e.detail);
});

// ---------- Subarray level: animated read ----------
const clock = { playing: false, speed: 2.5, last: performance.now() };

function graphAxes(ctx, W, H, pad, yMax, yTicks, xLabel) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, W, H);
  ctx.font = '10px system-ui, sans-serif'; ctx.textBaseline = 'middle';
  for (const [v, lab] of yTicks) {
    const y = H - pad.b - (v / yMax) * (H - pad.t - pad.b);
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke();
    ctx.fillStyle = '#64748b'; ctx.fillText(lab, 2, y);
  }
  ctx.fillStyle = '#64748b'; ctx.textAlign = 'right'; ctx.fillText(xLabel, W - pad.r, H - 7); ctx.textAlign = 'left';
}

function drawReadGraph() {
  const cv = $('rdGraph'), lvl = viewer.level; if (!cv || !lvl?.sim) return;
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, pad = { l: 34, r: 8, t: 8, b: 18 };
  const yMax = 2.7;
  graphAxes(ctx, W, H, pad, yMax, [[0, '0 V'], [0.55, '0.55'], [1.1, '1.1'], [2.5, '2.5']], 'time (ns) →');
  const X = (t) => pad.l + (t / READ_DURATION) * (W - pad.l - pad.r);
  const Y = (v) => H - pad.b - (v / yMax) * (H - pad.t - pad.b);
  for (const ph of READ_PHASES.slice(1)) { ctx.strokeStyle = '#1e293b'; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(X(ph.t), pad.t); ctx.lineTo(X(ph.t), H - pad.b); ctx.stroke(); ctx.setLineDash([]); }
  const bit = lvl.sim.bits[lvl.sim.row][lvl.sim.col];
  const curve = (key, color, dash) => {
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash(dash || []);
    ctx.beginPath();
    for (let i = 0; i <= 250; i++) { const t = (i / 250) * READ_DURATION; const v = readState(t, bit)[key]; i ? ctx.lineTo(X(t), Y(v)) : ctx.moveTo(X(t), Y(v)); }
    ctx.stroke(); ctx.setLineDash([]);
  };
  curve('wl', '#ffb020'); curve('ref', '#38bdf8', [4, 3]); curve('bl', '#7dd3fc'); curve('cell', bit ? '#fb923c' : '#3b82f6');
  const t = lvl.sim.t;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(t), pad.t); ctx.lineTo(X(t), H - pad.b); ctx.stroke();
  const st = readState(t, bit);
  $('rdNow').innerHTML = `t = ${t.toFixed(1)} ns · wordline ${st.wl.toFixed(2)} V · bitline ${(st.bl * 1000).toFixed(0)} mV · reference ${(st.ref * 1000).toFixed(0)} mV · cell ${(st.cell * 1000).toFixed(0)} mV`;
  const ph = phaseAt(t);
  $('phName').textContent = ph.name; $('phText').textContent = ph.text;
}

function subarrayPanel() {
  const lvl = viewer.level; if (!lvl?.sim) return;
  const box = document.createElement('div');
  box.className = 'try';
  box.innerHTML = `
    <h3>Watch a read</h3>
    <div class="tryrow"><button id="rdPlay">▶ Play</button><button id="rdStep">Step ›</button><button id="rdRestart">⟲ Restart</button>
      <select id="rdSpeed"><option value="1">Slow</option><option value="2.5" selected>Normal</option><option value="6">Fast</option></select></div>
    <div class="tryrow small">Row <input id="rdRow" type="number" min="0" max="${lvl.NW - 1}" value="${lvl.sim.row}">
      Column <input id="rdCol" type="number" min="0" max="${lvl.NB - 1}" value="${lvl.sim.col}"><button id="rdRand">New data</button></div>
    <div class="phase"><b id="phName"></b><p id="phText"></p></div>
    <canvas id="rdGraph" width="330" height="170"></canvas>
    <div class="legend2"><span style="color:#ffb020">━ wordline</span><span style="color:#7dd3fc">━ bitline</span><span style="color:#38bdf8">┅ reference</span><span style="color:#fb923c">━ cell</span></div>
    <div id="rdNow" class="note mono"></div>`;
  const hint = $('panel').querySelector('.hint');
  $('panel').insertBefore(box, hint || null);
  const setPlay = (on) => { clock.playing = on; $('rdPlay').textContent = on ? '❚❚ Pause' : '▶ Play'; };
  $('rdPlay').onclick = () => { if (lvl.sim.t >= READ_DURATION) lvl.sim.setTime(0); setPlay(!clock.playing); };
  $('rdRestart').onclick = () => { setPlay(false); lvl.sim.setTime(0); viewer.invalidate(); drawReadGraph(); };
  $('rdStep').onclick = () => {
    setPlay(false);
    const next = READ_PHASES.find((p) => p.t > lvl.sim.t + 1e-6);
    lvl.sim.setTime(next ? next.t + 0.6 : 0); viewer.invalidate(); drawReadGraph();
  };
  $('rdSpeed').onchange = (e) => { clock.speed = Number(e.target.value); };
  $('rdSpeed').value = String(clock.speed);
  const clampIn = (el, max) => Math.max(0, Math.min(max, Math.floor(Number(el.value)) || 0));
  $('rdRow').onchange = () => { lvl.sim.row = clampIn($('rdRow'), lvl.NW - 1); lvl.sim.setTime(lvl.sim.t); viewer.invalidate(); drawReadGraph(); };
  $('rdCol').onchange = () => { lvl.sim.col = clampIn($('rdCol'), lvl.NB - 1); lvl.sim.setTime(lvl.sim.t); viewer.invalidate(); drawReadGraph(); };
  for (const id of ['rdRow', 'rdCol']) $(id).onkeydown = (e) => e.stopPropagation();
  $('rdRand').onclick = () => { lvl.sim.randomise(); viewer.invalidate(); drawReadGraph(); };
  setPlay(clock.playing);
  drawReadGraph();
}

// ---------- Cell level: write, read, leak, refresh ----------
function drawCellGraph() {
  const cv = $('clGraph'), lvl = viewer.level; if (!cv || !lvl?.sim) return;
  const sim = lvl.sim;
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, pad = { l: 34, r: 8, t: 8, b: 18 };
  const yMax = 1.2;
  graphAxes(ctx, W, H, pad, yMax, [[0, '0 V'], [0.55, '0.55'], [1.1, '1.1']], 'simulated time (ms) →');
  const t1 = Math.max(400, sim.simMs), t0 = t1 - 400;
  const X = (t) => pad.l + ((t - t0) / 400) * (W - pad.l - pad.r);
  const Y = (v) => H - pad.b - (v / yMax) * (H - pad.t - pad.b);
  // danger band: a stored 1 below this may be misread
  ctx.fillStyle = 'rgba(239,68,68,0.10)';
  ctx.fillRect(pad.l, Y(PHYS.VH + sim.MARGIN_V), W - pad.l - pad.r, Y(PHYS.VH - sim.MARGIN_V) - Y(PHYS.VH + sim.MARGIN_V));
  ctx.fillStyle = '#f87171'; ctx.fillText('uncertain', W - 60, Y(PHYS.VH));
  for (const e of sim.events) if (e >= t0) { ctx.strokeStyle = '#4ade80'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(e), pad.t); ctx.lineTo(X(e), H - pad.b); ctx.stroke(); ctx.setLineDash([]); }
  ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2; ctx.beginPath();
  let first = true;
  for (const [t, v] of sim.history) { if (t < t0) continue; first ? ctx.moveTo(X(t), Y(v)) : ctx.lineTo(X(t), Y(v)); first = false; }
  ctx.stroke();
  ctx.fillStyle = '#64748b'; ctx.fillText(`${Math.round(t0)}`, pad.l, H - 7);
  // readouts
  const n = sim.electrons();
  const wl = sim.wl > 0.5 ? 'high (2.5 V): transistor on' : 'low: transistor off, cell sealed';
  let read = '';
  if (sim.lastRead) {
    const r = sim.lastRead;
    read = `<tr><td>Last ${r.kind}</td><td>read ${r.result} (bitline ${r.dv >= 0 ? '+' : '−'}${Math.abs(r.dv * 1000).toFixed(0)} mV)${r.risky ? ' ⚠ too weak to trust' : ''}</td></tr>`;
  }
  $('clNow').innerHTML = `<table>
    <tr><td>Cell voltage</td><td>${(sim.v * 1000).toFixed(0)} mV</td></tr>
    <tr><td>Charge vs half-level</td><td>${n >= 0 ? '+' : '−'}${Math.abs(n).toLocaleString('en-GB')} e</td></tr>
    <tr><td>Wordline</td><td>${wl}</td></tr>
    <tr><td>Simulated time</td><td>${sim.simMs.toFixed(0)} ms</td></tr>${read}</table>`;
}

function cellPanel() {
  const lvl = viewer.level; if (!lvl?.sim) return;
  const sim = lvl.sim;
  const box = document.createElement('div');
  box.className = 'try';
  box.innerHTML = `
    <h3>Work the cell</h3>
    <div class="tryrow"><button id="clW1">Write 1</button><button id="clW0">Write 0</button><button id="clRd">Read</button><button id="clRf">Refresh</button></div>
    <div class="tryrow"><button id="clLeak">▶ Let it leak</button><label class="chk"><input id="clAuto" type="checkbox" ${sim.autoRefresh ? 'checked' : ''}> refresh every 64 ms</label></div>
    <canvas id="clGraph" width="330" height="150"></canvas>
    <div class="legend2"><span style="color:#fb923c">━ cell voltage</span><span style="color:#4ade80">┆ refresh</span><span style="color:#f87171">▒ uncertain zone</span></div>
    <div id="clNow" class="note"></div>
    <p class="note">The leak runs as a time-lapse (1 second = 100 ms). This drawn cell is a weak one, with a time constant of ${sim.TAU_MS} ms (Illustrative). Most cells hold for seconds; the 64 ms rule is set by the weakest cells at high temperature. Turn off automatic refresh and watch a stored 1 decay until a read gets it wrong.</p>`;
  const hint = $('panel').querySelector('.hint');
  $('panel').insertBefore(box, hint || null);
  const busy = () => sim.anim !== null;
  $('clW1').onclick = () => { if (!busy()) sim.start('write', 1); };
  $('clW0').onclick = () => { if (!busy()) sim.start('write', 0); };
  $('clRd').onclick = () => { if (!busy()) sim.start('read'); };
  $('clRf').onclick = () => { if (!busy()) sim.start('refresh'); };
  const setLeak = (on) => { sim.leaking = on; $('clLeak').textContent = on ? '❚❚ Pause leak' : '▶ Let it leak'; };
  $('clLeak').onclick = () => setLeak(!sim.leaking);
  $('clAuto').onchange = (e) => { sim.autoRefresh = e.target.checked; sim.nextRefresh = Math.ceil((sim.simMs + 0.01) / 64) * 64; };
  setLeak(sim.leaking);
  drawCellGraph();
}

// One clock for both animations.
function simLoop(now) {
  requestAnimationFrame(simLoop);
  const dt = Math.min(0.1, (now - clock.last) / 1000); clock.last = now;
  const lvl = viewer.level;
  if (!lvl?.sim) return;
  if (state.level === 'subarray' && clock.playing) {
    let t = lvl.sim.t + dt * clock.speed;
    if (t >= READ_DURATION) { t = READ_DURATION; clock.playing = false; if ($('rdPlay')) $('rdPlay').textContent = '▶ Play'; }
    lvl.sim.setTime(t); viewer.invalidate(); drawReadGraph();
  } else if (state.level === 'cell') {
    if (lvl.sim.update(dt)) { viewer.invalidate(); drawCellGraph(); }
  }
}
requestAnimationFrame(simLoop);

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
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
}

const NICE = [0.000001, 0.000002, 0.000005, 0.00001, 0.00002, 0.00005, 0.0001, 0.0002, 0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
viewer.addEventListener('frame', () => {
  const mmpp = viewer.mmPerPixel();
  let len = NICE[0];
  for (const v of NICE) if (v / mmpp <= 120) len = v;
  $('scaleBar').style.width = `${len / mmpp}px`;
  $('scaleText').textContent = len >= 1 ? `${len} mm` : len >= 0.001 ? `${Math.round(len * 1000)} µm` : `${Math.round(len * 1e6)} nm`;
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

document.querySelectorAll('#buildSwitch button').forEach((b) => b.addEventListener('click', () => {
  state.build = BUILDS[b.dataset.build];
  document.querySelectorAll('#buildSwitch button').forEach((x) => x.classList.toggle('on', x === b));
  goTo(state.level, { keepExplode: true });
}));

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
  else if (k === 'r') viewer.reset();
  else if (k === 'i') setMode('inspect');
  else if (k === 'm') setMode('move');
  else if (k === 't') setMode('rotate');
  else if (k === 'o') setSpin(!spinOn);
  else if (k === 'v') setSound(!sfx.on);
  else if (k === 'z') setFull(!document.documentElement.classList.contains('fs'));
});

const journey = initJourney({
  viewer, goTo, state, $,
  setLastRow: (r) => { lastRow = r; },
  playRead: () => {
    const lvl = viewer.level; if (!lvl?.sim) return;
    lvl.sim.setTime(0); clock.playing = true;
    if ($('rdPlay')) $('rdPlay').textContent = '❚❚ Pause';
    if ($('rdRow')) { $('rdRow').value = lvl.sim.row; $('rdCol').value = lvl.sim.col; }
    viewer.invalidate(); drawReadGraph();
  },
});
$('journeyBtn').onclick = () => journey.journey();
$('tourBtn').onclick = () => journey.tour();

// ---------- Draggable divider between the view and the panel ----------
{
  const sp = $('splitter'), root = document.documentElement;
  const setW = (w) => { w = Math.max(260, Math.min(window.innerWidth - 720, w)); root.style.setProperty('--panel-w', `${w}px`); return w; };
  const saved = Number(localStorage.getItem('ram3d.panelW'));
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
      localStorage.setItem('ram3d.panelW', String(setW(window.innerWidth - ev.clientX - 3)));
      requestAnimationFrame(finish);
    };
    sp.addEventListener('pointercancel', up);
    sp.addEventListener('pointermove', move); sp.addEventListener('pointerup', up);
  });
  sp.addEventListener('dblclick', () => { view.classList.add('settling'); root.style.removeProperty('--panel-w'); localStorage.removeItem('ram3d.panelW'); setTimeout(() => view.classList.remove('settling'), 260); });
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

goTo('module');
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

// --- Opening: the module comes apart a little and settles back together, while it turns ---
let introDone = false;
const stopIntro = () => { introDone = true; };
['pointerdown', 'keydown', 'wheel'].forEach((ev) => window.addEventListener(ev, stopIntro, { once: true, capture: true }));
setTimeout(() => { if (!introDone && state.level === 'module') viewer.setExplode(0.55, true); }, 600);
setTimeout(() => { if (!introDone && state.level === 'module') viewer.setExplode(0, true); }, 3400);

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
  const switches = ['xray', 'labelsBtn', 'section', 'spinBtn', 'fsBtn'];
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

// --- Way home. Served by the VISUALS-3D launcher (port 5500), this page sits at /Components-3D/RAM-3D/,
// so the relative links in index.html work. Served on its own (./run.sh, port 8000) there is nothing
// above it, so the links point at the launcher's address on the same computer instead.
if (!/\/Components-3D\/RAM-3D\//.test(location.pathname)) {
  const base = `${location.protocol === 'https:' ? 'https:' : 'http:'}//${location.hostname || 'localhost'}:5500/`;
  $('homeFront').href = base; $('homeHub').href = base + 'Components-3D/';
}

window.ram3d = { viewer, goTo, state, journey }; // handy for experiments in the browser console
