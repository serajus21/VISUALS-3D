// Shared "polish" for the 3D explorers (first made for RAM-3D, kept self-contained so it can later
// move into one common file): draggable splitter, full screen, slider fill, Spin, the opening
// animation and the sound effects. main.js calls initPolish() once, after its own buttons are wired.
//
// What it expects in the page: #canvasHost inside .view, #splitter before .panel, #card, toolbar
// buttons #explode #flip #reset #xray #labelsBtn #section #spinBtn #soundBtn #fsBtn and [data-mode].
import { sfx } from './sound.js';

export { sfx };

// Run fn without the explode / assemble sound (level changes and journeys are silent by request).
let quiet = false;
export function quietly(fn) { const q = quiet; quiet = true; try { return fn(); } finally { quiet = q; } }

export function initPolish({ viewer, state, prefix, homeLevel, spinOff = [], switches = [] }) {
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  sfx.useKey(`${prefix}.sound`);

  // ---------- Draggable divider between the view and the panel ----------
  // While dragging, the picture is not redrawn at each step (a new size reallocates the GPU drawing
  // buffer and briefly shows a blank canvas). It is held still and centred, the labels fade, and on
  // release the view is redrawn once at its new size and fades back in.
  {
    const sp = $('splitter'), view = $('canvasHost').parentElement, KEY = `${prefix}.panelW`;
    // the panel may grow until the view is about 550 px wide: the narrowest view the toolbar still fits on one line
    const setW = (w) => { w = Math.max(260, Math.min(window.innerWidth - 560, w)); root.style.setProperty('--panel-w', `${w}px`); return w; };
    const saved = Number(localStorage.getItem(KEY));
    if (saved) setW(saved);
    window.addEventListener('resize', () => { const w = Number(localStorage.getItem(KEY)); if (w) setW(w); });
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
        sp.classList.remove('drag');
        sp.removeEventListener('pointermove', move); sp.removeEventListener('pointerup', up); sp.removeEventListener('pointercancel', up);
        localStorage.setItem(KEY, String(setW(window.innerWidth - ev.clientX - 3)));
        requestAnimationFrame(finish);
      };
      sp.addEventListener('pointermove', move); sp.addEventListener('pointerup', up); sp.addEventListener('pointercancel', up);
    });
    sp.addEventListener('dblclick', () => {
      view.classList.add('settling'); root.style.removeProperty('--panel-w'); localStorage.removeItem(KEY);
      setTimeout(() => view.classList.remove('settling'), 260);
    });
  }

  // ---------- Full screen: only the 3D view and its toolbar (button, Z; Esc leaves) ----------
  function setFull(on) {
    if (on === root.classList.contains('fs')) return;
    const view = $('canvasHost').parentElement;
    view.classList.add('settling'); setTimeout(() => view.classList.remove('settling'), 260);
    root.classList.toggle('fs', on);
    $('fsBtn').classList.toggle('on', on);
    $('fsBtn').querySelector('.tx').textContent = on ? ' Exit full screen' : ' Full screen';
    $('fsBtn').querySelector('.ic').textContent = on ? '⤡' : '⤢';
    if (on && !document.fullscreenElement && root.requestFullscreen) root.requestFullscreen().catch(() => {});
    if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  $('fsBtn').onclick = () => setFull(!root.classList.contains('fs'));
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) setFull(false); });

  // ---------- Sliders: the filled part of each track follows its value ----------
  function syncFill(el) {
    const min = Number(el.min || 0), max = Number(el.max || 100);
    el.style.setProperty('--fill', `${((Number(el.value) - min) / (max - min || 1)) * 100}%`);
  }
  const syncAllFills = () => document.querySelectorAll('input[type=range]').forEach(syncFill);
  document.addEventListener('input', (e) => { if (e.target.type === 'range') syncFill(e.target); }, true);
  new MutationObserver(syncAllFills).observe(document.body, { childList: true, subtree: true });
  viewer.addEventListener('explode', () => syncFill($('explode')));
  syncAllFills();

  // ---------- Spin: the model turns slowly on its own (button, O) ----------
  // Pauses while you handle the model or a tour/journey card is open, and resumes 3 s after you let go.
  // Levels listed in spinOff are flat diagrams with writing on them: they stay still so they can be read.
  let spinOn = true, spinHeld = false, spinTimer = null;
  const off = new Set(spinOff);
  function applySpin() {
    const c = viewer.controls, still = off.has(state.level);
    c.autoRotate = spinOn && !spinHeld && !still && $('card').classList.contains('hidden');
    c.autoRotateSpeed = 1.2;               // about one turn every 50 s
    $('spinBtn').classList.toggle('on', spinOn);
    $('spinBtn').title = still && spinOn ? 'Spin is paused on this level so its writing stays readable (O)' : 'Spin: the model turns slowly on its own (O)';
    viewer.invalidate();
  }
  const setSpin = (on) => { spinOn = on; applySpin(); };
  $('spinBtn').onclick = () => setSpin(!spinOn);
  $('canvasHost').addEventListener('pointerdown', () => { spinHeld = true; clearTimeout(spinTimer); applySpin(); });
  window.addEventListener('pointerup', () => {
    if (!spinHeld) return;
    clearTimeout(spinTimer); spinTimer = setTimeout(() => { spinHeld = false; applySpin(); }, 3000);
  });
  new MutationObserver(applySpin).observe($('card'), { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(applySpin).observe($('crumb'), { childList: true, subtree: true });   // the crumb is redrawn on every level change
  applySpin();

  // ---------- Sound: wrap the viewer's actions ----------
  const setSound = (on) => { sfx.setOn(on); $('soundBtn').classList.toggle('on', on); };
  $('soundBtn').classList.toggle('on', sfx.on);
  $('soundBtn').onclick = () => setSound(!sfx.on);
  {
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
    viewer.reset = () => { sfx.reset(); quietly(reset); };

    // Explode slider: a quiet glide that follows how fast the slider moves
    const ex = $('explode'); let last = null;
    ex.addEventListener('pointerdown', () => { last = null; sfx.dragStart(); });
    ex.addEventListener('input', () => {
      const now = performance.now(), v = Number(ex.value);
      if (last) sfx.dragMove(Math.abs(v - last.v) * 4 / Math.max(1, now - last.t));
      last = { v, t: now };
    });
    window.addEventListener('pointerup', () => sfx.dragEnd());

    // Selecting, and picking up / moving / putting down a part
    let pDown = false, grabbing = false, prev = null, lastPt = null;
    const startDrag = () => { grabbing = true; lastPt = null; sfx.grab(); sfx.dragStart(); };
    const endDrag = () => { if (!grabbing) return; grabbing = false; sfx.dragEnd(); sfx.drop(); };
    $('canvasHost').addEventListener('pointerdown', () => { pDown = true; }, true);
    window.addEventListener('pointerup', () => { pDown = false; endDrag(); });
    window.addEventListener('pointermove', (e) => {
      if (!grabbing) return;
      const now = performance.now();
      if (lastPt) sfx.dragMove(Math.hypot(e.clientX - lastPt.x, e.clientY - lastPt.y) / Math.max(1, now - lastPt.t));
      lastPt = { x: e.clientX, y: e.clientY, t: now };
    });
    viewer.addEventListener('select', (e) => {
      const p = e.detail;
      if (p && viewer.mode === 'move' && pDown) startDrag();
      else if (p && p !== prev) sfx.select();
      prev = p;
    });
    viewer.gizmo.addEventListener('dragging-changed', (e) => (e.value ? startDrag() : endDrag()));

    // Switches: two rising notes when turned on, falling when turned off (mouse or keyboard alike)
    const sw = ['xray', 'labelsBtn', 'section', 'spinBtn', 'fsBtn', ...switches];
    for (const id of sw) {
      const el = $(id); if (!el) continue;
      let was = el.classList.contains('on');
      new MutationObserver(() => { const now = el.classList.contains('on'); if (now !== was) { was = now; sfx.toggle(now); } })
        .observe(el, { attributes: true, attributeFilter: ['class'] });
    }
    document.querySelectorAll('[data-mode]').forEach((el) => {
      let was = el.classList.contains('on');
      new MutationObserver(() => { const now = el.classList.contains('on'); if (now && !was) sfx.click(); was = now; })
        .observe(el, { attributes: true, attributeFilter: ['class'] });
    });

    // Every other button: a quiet click; tour/journey pages a crisp double tick; the crumb (level change) is silent
    const own = new Set([...sw, 'flip', 'reset', 'soundBtn']);
    document.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled || own.has(b.id) || b.dataset.mode || b.closest('#crumb')) return;
      if (b.id === 'cardNext' || b.id === 'cardPrev') sfx.page(b.id === 'cardPrev'); else sfx.click();
    }, true);
  }

  // ---------- Keys: O spin, Z full screen, V sound, Esc leaves full screen ----------
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
    if (e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
    const k = e.key.toLowerCase();
    if (k === 'o') setSpin(!spinOn);
    else if (k === 'z') setFull(!root.classList.contains('fs'));
    else if (k === 'v') setSound(!sfx.on);
    else if (k === 'escape' && root.classList.contains('fs')) setFull(false);
  });

  // ---------- Opening: the model comes apart a little and settles back, while it turns ----------
  let introDone = false;
  ['pointerdown', 'keydown', 'wheel'].forEach((ev) => window.addEventListener(ev, () => { introDone = true; }, { once: true, capture: true }));
  setTimeout(() => { if (!introDone && state.level === homeLevel) viewer.setExplode(0.55, true); }, 600);
  setTimeout(() => { if (!introDone && state.level === homeLevel) viewer.setExplode(0, true); }, 3400);

  return { sfx, quietly, setSpin, setFull, setSound };
}
