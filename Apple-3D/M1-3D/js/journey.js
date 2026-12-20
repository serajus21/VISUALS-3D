// Build step 5: the "One photo through the whole chip" journey, the guided tour and the history card,
// in one card docked left of the view (the same card as in the sister models).
// Times are peak-bandwidth arithmetic (derived), not measurements; see SOURCES.md.
import * as THREE from 'three';
import { MEM_GBS, YOURS } from './data/m1.js';
import { HISTORY } from './data/levels3.js';

const PHOTO_MB = 4032 * 3024 * 4 / 1e6;              // a 12-megapixel frame, 4 bytes a pixel: 48.8 MB
const SCREEN_MB = 2560 * 1600 * 4 / 1e6;             // the MacBook Air's screen, one frame: 16.4 MB
const ms = (mb, gbs) => mb / gbs;                     // MB ÷ GB/s = milliseconds
const f = (x) => (x < 10 ? x.toFixed(2) : x.toFixed(1));
const RAM_URL = `${location.protocol}//${location.hostname}:8000/`;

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
  // Every demonstration starts from its beginning when the card calls it.
  const fresh = () => { state.mem = null; state.gpuUI = null; state.npuUI = null; state.coreUI = null; state.lp = null; state.die = null; state.pkg = null; };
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
    // Upright phone (js/phone.js): the card sits below the scene, not beside it, so there is nothing to clear.
    if (document.documentElement.matches('.phone-ui:not(.phone-land)')) return;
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
  const badge = (b) => `<span class="badge ${b}">${b}</span>`;

  // ---------- "One photo through the whole chip" ----------
  function journey() {
    const w = ms(PHOTO_MB, MEM_GBS);
    const rows = [
      ['ISP writes the photo once', w],
      ['Neural Engine reads it', w],
      ['GPU reads it and writes the result', 2 * w],
      ['Display engine reads one screenful', ms(SCREEN_MB, MEM_GBS)],
    ];
    let run = 0;
    const cum = rows.map((r) => (run += r[1]));
    const tally = (upto) => `<table>${rows.slice(0, upto + 1).map((r) => `<tr><td>${r[0]}</td><td>${f(r[1])} ms</td></tr>`).join('')}<tr><td><b>Memory traffic so far</b></td><td><b>${f(cum[upto])} ms</b></td></tr></table><p class="note">Peak-bandwidth arithmetic at ${MEM_GBS} GB/s (derived); real engines overlap their work and rarely reach the peak.</p>`;
    const pcie = ms(PHOTO_MB, YOURS.pcieGBs);
    open('ONE PHOTO', [
      { heading: '1 · A frame arrives', enter: () => at('die', 'media', 0),
        html: `<p>You open a video call. The camera sensor sends a raw frame to the <b>image signal processor (ISP)</b>, a fixed-function block on the die beside the media engines. It removes noise, balances colour and builds a 12-megapixel picture: 4032 × 3024 pixels × 4 bytes ≈ <b>${f(PHOTO_MB)} MB</b>. ${badge('Illustrative')}</p><p>The ISP's exact position on the die is not published; it is drawn inside the grey "ISP · media · display" block.</p>` },
      { heading: '2 · Written once, into the one pool', enter: () => { at('memory', null, 0); later('pool'); },
        html: () => `<p>The ISP writes the finished frame into unified memory, through the system level cache and the memory controllers, to the two LPDDR4X packages. ${badge('Typical')}</p><p>From now on the photo does not move between engines. Each engine is told <b>where</b> it lies: an 8-byte address, a "pointer".</p>${tally(0)}` },
      { heading: '3 · Where the bytes land', enter: () => at('lpddr4x', 'lpDie0', 0.6),
        html: () => `<p>The memory controllers spread consecutive pieces of the photo across all <b>8 channels</b> (4 in each package), so that all 128 data wires work at once: that is how ${MEM_GBS} GB/s is reached. ${badge('Typical')}</p><p>How large each piece is and how addresses map to channels, banks and rows is not published. ${badge('Illustrative')}</p><p>Each byte ends up as charge in a 1T1C cell, exactly as in RAM-3D. <a class="btnlink" href="${RAM_URL}" target="_blank">Open RAM-3D ↗</a></p>` },
      { heading: '4 · The Neural Engine finds the faces', enter: () => { at('npu', null, 0); later('conv'); },
        html: () => `<p>The Neural Engine is handed the photo's address. It reads the pixels from the same memory and runs a face-finding network: layer after layer of multiply-and-add, like the convolution shown here. Its answer is tiny: a few rectangles, a few dozen bytes. ${badge('Typical')}</p><p>Press "Convolution, step by step" in the side panel to watch one filter at work.</p>${tally(1)}` },
      { heading: '5 · The GPU applies a filter', enter: () => { at('gpu', null, 0); later('tbdr'); },
        html: () => `<p>Next the GPU is given the same address and the face rectangles, and blurs the background. Its ${state.gpu.cores} cores split the picture into tiles; each tile is finished in the core's own tile memory, and only the result is written back. ${badge('Typical')}</p>${tally(2)}` },
      { heading: '6 · On the die: the shared cache', enter: () => at('die', 'slc', 0),
        html: `<p>Every one of these reads and writes passed through the fabric and the <b>8 MB system level cache</b>. The cache cannot hold a 48.8 MB photo, so the photo streams through it; but small, much-reused things (the face rectangles, the network's weights, the CPU's instructions) stay in it and never reach the memory packages at all. ${badge('Typical')}</p><p>Press "Why one die?" in the side panel to see what a trip off the die costs in energy.</p>` },
      { heading: '7 · The CPU decides', enter: () => at('firestorm', null, 0),
        html: `<p>A Firestorm core runs the video-call program. It hardly touches the pixels: it receives the face positions, decides how to frame the picture, passes addresses between the engines and hands the frame to the video encoder and to the display. ${badge('Typical')}</p><p>This is the CPU's real job in an SoC: conducting, while specialised engines do the heavy, regular work for far less energy per operation.</p>` },
      { heading: '8 · Onto the screen', enter: () => at('die', 'media', 0),
        html: () => `<p>The display engine reads the finished frame, scaled to the screen (2560 × 1600 × 4 bytes ≈ ${f(SCREEN_MB)} MB), and sends it down the display link, 60 times a second: about ${f(SCREEN_MB * 60 / 1000)} GB/s, under ${Math.ceil(SCREEN_MB * 60 / 1000 / MEM_GBS * 100)} % of the memory's peak. ${badge('Typical')}</p>${tally(3)}` },
      { heading: '9 · All of it is switches', enter: () => at('finfet', 'fins', 0),
        html: `<p>Every engine on this journey, and every byte it moved, is the work of transistors like these: 16 billion of them, about 51 nm apart, switching on and off billions of times a second. ${badge('Typical')}</p><p>Each switch charges a tiny capacitance, so the energy goes as C × V². Short distances (small C) and low voltage (small V) are the whole secret of the M1's efficiency.</p>` },
      { heading: '10 · The same photo in your laptop', enter: () => { at('memory', null, 0); later('copy'); },
        html: () => `<p>On your laptop, if the MX330 did the GPU's work, the photo would be <b>copied</b> across PCIe 3.0 x4 into the MX330's own GDDR5 (${f(pcie)} ms), and the result copied back (another ${f(pcie)} ms). The M1 path above took about ${f(cum[3])} ms of memory traffic with no copies. Press "Your laptop" in the side panel to step through it. ${badge('Typical')}</p><p class="note">Your Iris Xe shares your DDR4 with the CPU, so it can avoid the copy, as the M1 does; what the M1 adds is scale: a larger GPU and a Neural Engine on the same pool, a shared cache in front of it, and memory on the package.</p>` },
    ]);
  }

  // ---------- Guided tour: from the outside in ----------
  function tour() {
    open('TOUR', [
      { heading: 'The package', enter: () => at('package', 'die', 0.6), html: '<p>The M1 is not one chip but one <b>package</b>: the silicon die under a metal lid, and two LPDDR4X memory packages beside it on the same substrate. Try "What is in the M1" and "Your laptop" in the side panel.</p>' },
      { heading: 'The die', enter: () => at('die', null, 0), html: '<p>119 mm² holding the CPU clusters, GPU, Neural Engine, system level cache, media engines and memory interfaces. Try "Power view" and "Why one die?".</p>' },
      { heading: 'Unified memory', enter: () => at('memory', null, 0), html: '<p>The centrepiece: every engine shares one pool of memory, so data is handed over by address instead of being copied. Compare "One pool" with "Your laptop".</p>' },
      { heading: 'A memory package', enter: () => at('lpddr4x', null, 0.6), html: '<p>Stacked DRAM dies, each with two 16-bit channels. Low voltage (0.6 V) and short wires make it fast and frugal.</p>' },
      { heading: 'A CPU core', enter: () => at('firestorm', null, 0), html: '<p>Firestorm: 8 instructions decoded per cycle, about 630 in flight. Swap to Icestorm, put your i5\'s core beside it, and see why fixed-length Arm instructions allow such width.</p>' },
      { heading: 'A GPU core', enter: () => at('gpu', null, 0), html: '<p>128 small arithmetic units sharing a large register file, and tile memory that saves memory bandwidth. Try "Tile-based rendering".</p>' },
      { heading: 'The Neural Engine', enter: () => at('npu', null, 0), html: '<p>16 cores that only multiply and add, 11 trillion operations a second. Try the convolution.</p>' },
      { heading: 'The transistor', enter: () => at('finfet', null, 0), html: '<p>TSMC N5 beside your i5\'s Intel 10 nm, at the same scale. Switch the gates to see a NAND gate\'s pull-down path conduct.</p>' },
      { heading: 'Follow one photo', enter: () => at('package', null, 0.6), html: '<p>Press <b>➜ One photo</b> at the top to follow a camera frame through every engine, with the memory traffic counted.</p><p>Press <b>✦ Space notes</b> (key P) to add, at the foot of the side panel, how radiation and orbit affect each part, and <b>History</b> for how the M1 came to be.</p>' },
    ]);
  }

  function history() {
    open('HISTORY', HISTORY.map((h) => ({ heading: h.heading, html: h.html })));
  }

  return { journey, tour, history };
}
