// Interface polish, as in RAM-3D: panel splitter, full screen, slider fill, Spin, opening animation and
// sound hooks. Self-contained on purpose: it only needs the viewer and a few element ids, so it can later
// be merged into one file shared by every explorer.
//   initPolish({ viewer, store, introLevel, getLevel, switches })
//     store      - prefix for localStorage keys (e.g. 'm1-3d')
//     introLevel - the level on which the opening animation plays
//     getLevel   - () => current level key
//     switches   - ids of on/off buttons (class "on") that get the rising/falling two-note sound
import { sfx } from './sound.js';

const $ = (id) => document.getElementById(id);

export function initPolish({ viewer, store, introLevel, getLevel, switches = [] }) {
  const root = document.documentElement;
  const view = $('canvasHost').parentElement;
  const card = $('card');

  // ---------- Draggable divider between the view and the panel ----------
  {
    const sp = $('splitter');
    const KEY = `${store}.panelW`;
    // Panel at least 260 px; the view keeps room for the toolbar on one line.
    const setW = (w) => { w = Math.max(260, Math.min(window.innerWidth - 720, w)); root.style.setProperty('--panel-w', `${w}px`); return w; };
    // In a narrow window the default panel is narrowed too, so the toolbar keeps its one line.
    const fit = () => {
      const cur = parseFloat(root.style.getPropertyValue('--panel-w')) || Number(localStorage.getItem(KEY));
      if (cur) setW(cur);
      else if (window.innerWidth < 1000) root.style.setProperty('--panel-w', `${Math.max(260, window.innerWidth - 580)}px`);
    };
    fit();
    window.addEventListener('resize', fit);
    // While dragging, the 3D picture is held still and centred (redrawing at each step reallocates the
    // drawing buffer and flashes), the labels fade; on release it is redrawn once and fades back in.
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
  const syncFill = (el) => {
    const min = Number(el.min || 0), max = Number(el.max || 100);
    el.style.setProperty('--fill', `${((Number(el.value) - min) / (max - min || 1)) * 100}%`);
  };
  const syncAll = () => document.querySelectorAll('input[type=range]').forEach(syncFill);
  document.addEventListener('input', (e) => { if (e.target.type === 'range') syncFill(e.target); }, true);
  viewer.addEventListener('explode', () => syncFill($('explode')));
  new MutationObserver(syncAll).observe(document.body, { childList: true, subtree: true });
  syncAll();

  // ---------- Spin (button, O): pauses while you handle the model or a card is open, resumes 3 s later ----------
  let spinOn = true, spinHeld = false, spinTimer = null;
  const applySpin = () => {
    const c = viewer.controls;
    c.autoRotate = spinOn && !spinHeld && card.classList.contains('hidden');
    c.autoRotateSpeed = 1.2;                  // about one turn every 50 s
    $('spinBtn').classList.toggle('on', spinOn);
    viewer.invalidate();
  };
  const setSpin = (on) => { spinOn = on; applySpin(); };
  $('spinBtn').onclick = () => setSpin(!spinOn);
  $('canvasHost').addEventListener('pointerdown', () => { spinHeld = true; clearTimeout(spinTimer); applySpin(); });
  window.addEventListener('pointerup', () => {
    if (!spinHeld) return;
    clearTimeout(spinTimer); spinTimer = setTimeout(() => { spinHeld = false; applySpin(); }, 3000);
  });
  new MutationObserver(applySpin).observe(card, { attributes: true, attributeFilter: ['class'] });
  applySpin();

  // ---------- Opening: a slow turn, a partial explode, then back together; any input cancels it ----------
  {
    let done = false;
    ['pointerdown', 'keydown', 'wheel'].forEach((ev) => window.addEventListener(ev, () => { done = true; }, { once: true, capture: true }));
    setTimeout(() => { if (!done && getLevel() === introLevel) viewer.setExplode(0.55, true); }, 600);
    setTimeout(() => { if (!done && getLevel() === introLevel) viewer.setExplode(0, true); }, 3400);
  }

  // ---------- Sound (button, V; remembered) ----------
  const setSound = (on) => { sfx.setOn(on); $('soundBtn').classList.toggle('on', on); };
  $('soundBtn').classList.toggle('on', sfx.on);
  $('soundBtn').onclick = () => setSound(!sfx.on);

  // ---------- Keys: O spin, Z full screen, V sound, Esc leaves full screen ----------
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === 'o') setSpin(!spinOn);
    else if (k === 'z') setFull(!root.classList.contains('fs'));
    else if (k === 'v') setSound(!sfx.on);
    else if (k === 'escape' && root.classList.contains('fs')) setFull(false);
  });

  // ---------- Sound hooks ----------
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

    // Explode slider: a quiet glide that follows the slider's speed
    { const ex = $('explode'); let last = null;
      ex.addEventListener('pointerdown', () => { last = null; sfx.dragStart(); });
      ex.addEventListener('input', () => {
        const now = performance.now(), v = Number(ex.value);
        if (last) sfx.dragMove(Math.abs(v - last.v) * 4 / Math.max(1, now - last.t));
        last = { v, t: now };
      });
      window.addEventListener('pointerup', () => sfx.dragEnd()); }

    // Selecting; picking up, moving and putting down a part (Move mode or the rotate rings)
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

    // On/off switches: two notes, rising when turned on, falling when turned off (mouse or keyboard)
    const sw = [...switches, 'spinBtn', 'fsBtn'];
    for (const id of sw) {
      const el = $(id); if (!el) continue;
      let was = el.classList.contains('on');
      new MutationObserver(() => { const now = el.classList.contains('on'); if (now !== was) { was = now; sfx.toggle(now); } })
        .observe(el, { attributes: true, attributeFilter: ['class'] });
    }
    // Mode buttons (Inspect / Move / Rotate): a quiet click when chosen
    document.querySelectorAll('[data-mode]').forEach((el) => {
      let was = el.classList.contains('on');
      new MutationObserver(() => { const now = el.classList.contains('on'); if (now && !was) sfx.click(); was = now; })
        .observe(el, { attributes: true, attributeFilter: ['class'] });
    });

    // Every other button: level changes silent; card Next/Back a crisp double tick; the journey ticks;
    // two-way switches in the header rise or fall; the rest a quiet click.
    const own = new Set([...sw, 'flip', 'reset', 'soundBtn']);
    document.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled || own.has(b.id) || b.dataset.mode || b.closest('#crumb')) return;
      if (b.id === 'cardNext' || b.id === 'cardPrev') sfx.page(b.id === 'cardPrev');
      else if (b.id === 'journeyBtn') sfx.ticking();
      else if (b.parentElement?.classList.contains('seg')) { if (!b.classList.contains('on')) sfx.toggle(b === b.parentElement.lastElementChild); }
      else sfx.click();
    }, true);
  }

  return { setSpin, setFull, setSound };
}
