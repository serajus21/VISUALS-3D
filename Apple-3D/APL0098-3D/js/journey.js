// The "One tap" journey, the guided tour and the history card, in one card docked left of the view
// (the same card as in M1-3D). Times are peak-bandwidth arithmetic (derived), not measurements; see SOURCES.md.
import * as THREE from 'three';
import { MEM_MBS, APL, YOURS } from './data/apl.js';
import { HISTORY } from './data/history.js';

const FRAME_MB = 320 * 480 * 4 / 1e6;   // one screenful at 4 bytes a pixel: 0.61 MB
const f = (x) => (x < 10 ? x.toFixed(2) : x.toFixed(1));
const RAM_URL = `${location.protocol}//${location.hostname}:8000/`;
const M1_URL = `${location.protocol}//${location.hostname}:8100/`;

export function initJourney(app) {
  const { viewer, goTo, state, $, levelUI } = app;
  const card = $('card');
  let steps = [], idx = 0, title = '';

  function open(t, s) {
    title = t; steps = s; idx = 0;
    $('cardPrev').onclick = () => { if (idx > 0) { idx--; show(); } };
    $('cardNext').onclick = () => { if (idx < steps.length - 1) { idx++; show(); } else close(); };
    $('cardClose').onclick = close;
    card.classList.remove('hidden');
    show();
  }
  function close() { card.classList.add('hidden'); steps = []; levelUI.caption(0); }
  function show() {
    const s = steps[idx];
    $('cardTitle').textContent = title;
    $('cardStep').textContent = `${idx + 1} / ${steps.length}`;
    $('cardPrev').disabled = idx === 0;
    $('cardNext').textContent = idx === steps.length - 1 ? 'Finish' : 'Next ›';
    $('cardBody').innerHTML = `<h4>${s.heading}</h4>${typeof s.html === 'function' ? s.html() : s.html}`;
    $('cardBody').scrollTop = 0;
    levelUI.caption(0);
    s.enter?.();
  }
  const fresh = () => { state.pkg = null; state.die = null; state.mddr = null; state.coreUI = null; state.gpuUI = null; state.mos = null; };
  const part = (id) => viewer.level.parts.find((p) => p.userData.part.id === id);
  const at = (level, sel, explode = 0) => {
    fresh();
    goTo(level);
    viewer.setExplode(explode, true);
    viewer.select(sel ? part(sel) || null : null);
    clearOfCard();
  };
  // The card covers the left of the view: step the camera back a little and slide the scene right.
  function clearOfCard() {
    if (document.documentElement.matches('.phone-ui:not(.phone-land)')) return;   // upright phone: the card is below
    const cam = viewer.camera, ctl = viewer.controls;
    const back = cam.position.clone().sub(ctl.target).multiplyScalar(0.3);
    cam.position.add(back);
    cam.updateMatrixWorld();
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const d = (card.offsetWidth + 24) / 2 * viewer.mmPerPixel();
    cam.position.addScaledVector(right, -d); ctl.target.addScaledVector(right, -d);
    ctl.update(); viewer.invalidate();
  }
  const later = (id, ms_ = 300) => setTimeout(() => levelUI.act(id), ms_);
  const badge = (x) => `<span class="badge ${x}">${x}</span>`;

  // ---------- "One tap": a finger scrolls a list ----------
  function journey() {
    const fms = FRAME_MB / MEM_MBS * 1000;
    open('ONE TAP', [
      { heading: '1 · A finger touches the glass', enter: () => at('package', null, 0.6),
        html: () => `<p>You drag a finger up the ${state.dev.name}'s screen to scroll a list. The touch is not sensed by the APL0098: a separate touch-controller chip on the main board measures the change in capacitance under the glass and works out where the finger is. ${badge('Typical')}</p><p>It then signals the processor package through a few wires (a serial bus) and raises an <b>interrupt</b> line.</p>` },
      { heading: '2 · Into the SoC', enter: () => at('die', 'io', 0),
        html: `<p>The signal enters the S5L8900 through the serial interface block, the same kind of SPI or I²C port you have used on your Arduino and ESP32. The interrupt controller tells the CPU that something needs attention. ${badge('Illustrative')}</p>` },
      { heading: '3 · The CPU drops what it was doing', enter: () => { at('core', null, 0); },
        html: `<p>The ARM11 finishes the instruction it can, abandons those behind it in the pipeline (as in a mispredicted branch), saves its place and jumps to the operating system's interrupt handler. A few dozen cycles at ${APL.mhz} MHz: well under a microsecond. ${badge('Typical')}</p><p>Press "The loop ends" in the side panel to see the same kind of flush.</p>` },
      { heading: '4 · Code and data come from the stack above', enter: () => { at('die', null, 0); later('miss'); },
        html: `<p>The handler and the app's code are in the 128 MB of Mobile DDR on top of the stack. Whatever is not already in the 16 KB caches must come down through the ring of PoP balls: about 180 ns, ≈ 75 CPU cycles per miss, with no L2 cache to help. ${badge('Typical')}</p><p>Press "Follow one cache miss" in the side panel to step through one.</p>` },
      { heading: '5 · The app works out the new picture', enter: () => at('core', 'vfp', 0),
        html: `<p>The app computes where every row of the list should now be, with a little momentum so it keeps gliding after your finger lifts. Such fractional arithmetic goes to the VFP floating-point unit. ${badge('Illustrative')}</p><p>The CPU then hands a list of textured rectangles to the GPU rather than drawing pixels itself: the iPhone's smooth scrolling depended on that hand-over.</p>` },
      { heading: '6 · The GPU draws it, tile by tile', enter: () => { at('gpu', null, 0); later('tbdr'); },
        html: () => `<p>The PowerVR MBX Lite sorts the rectangles into tiles, draws each tile on chip and writes the finished frame, ${f(FRAME_MB)} MB, into the Mobile DDR once: about ${f(fms)} ms of the memory's full peak rate. ${badge('Illustrative')}</p>` },
      { heading: '7 · Onto the screen', enter: () => at('die', 'lcd', 0),
        html: () => `<p>The display controller reads the frame from memory and sends it to the screen, 60 times a second: ${f(FRAME_MB * 60)} MB/s, about ${Math.round(FRAME_MB * 60 / MEM_MBS * 100)} % of the ${MEM_MBS} MB/s the memory can give, continuously, whatever else is happening. ${badge('Illustrative')}</p>` },
      { heading: '8 · Every byte through 16 wires', enter: () => { at('mddr', null, 0.3); later('read'); },
        html: `<p>The CPU's misses, the GPU's lists and frame, and the display's reads all went through the same 16 data wires to the same four banks. Press "One READ, step by step" to see how each request opens a row and streams a burst. Each bit is a 1T1C cell, as in RAM-3D. <a class="btnlink" href="${RAM_URL}" target="_blank">Open RAM-3D ↗</a></p>` },
      { heading: '9 · All of it is switches', enter: () => at('mos', 'gate', 0),
        html: `<p>Every step of this journey is the work of 90 nm transistors like this one, switching on and off hundreds of millions of times a second. Each switching charges a tiny capacitance: energy ∝ C × V². ${badge('Typical')}</p>` },
      { heading: '10 · The same tap today', enter: () => at('package', null, 0.6),
        html: () => `<p>Your laptop's DDR4 moves about ${Math.round(YOURS.ramGBs * 1000 / MEM_MBS)} times more data per second than this stack, and an M1 about ${Math.round(68300 / MEM_MBS)} times more. Yet the plan is the one you have just followed: a CPU that conducts, a GPU that draws in tiles, memory as close as it can be put, and everything on one die. <a class="btnlink" href="${M1_URL}" target="_blank">Open M1-3D ↗</a> ${badge('Typical')}</p>` },
    ]);
  }

  function tour() {
    open('TOUR', [
      { heading: 'The stack', enter: () => at('package', 'ring', 0.6), html: '<p>Two packages in one: the processor below, the memory on top, joined by a ring of solder balls. Try "Why stack the memory?" and "Size beside your chips".</p>' },
      { heading: 'The die', enter: () => at('die', null, 0), html: '<p>One ARM11 core, a PowerVR GPU, and a ring of controllers for the outside world. Try "Power view" and "Follow one cache miss".</p>' },
      { heading: 'The memory die', enter: () => at('mddr', null, 0.3), html: '<p>128 MB in four banks. Watch a READ, and the sleep modes that make it "mobile".</p>' },
      { heading: 'The CPU core', enter: () => at('core', null, 0), html: '<p>An 8-stage, one-at-a-time pipeline. Run the loop, then watch a mispredicted branch.</p>' },
      { heading: 'The GPU', enter: () => at('gpu', null, 0), html: '<p>Tile-based deferred rendering: why a phone with ~530 MB/s could scroll smoothly.</p>' },
      { heading: 'The transistor', enter: () => at('mos', null, 0), html: '<p>A planar 90 nm MOSFET, and your i5\'s FinFETs beside it at the same scale.</p>' },
      { heading: 'Follow one tap', enter: () => at('package', null, 0.6), html: '<p>Press <b>➜ One tap</b> at the top to follow a finger\'s touch through the whole chip. Press <b>✦ Space notes</b> (key P) for how orbit and radiation affect each part, and <b>History</b> for how this chip led to the M1.</p>' },
    ]);
  }

  function history() { open('HISTORY', HISTORY.map((h) => ({ heading: h.heading, html: h.html }))); }

  return { journey, tour, history };
}
