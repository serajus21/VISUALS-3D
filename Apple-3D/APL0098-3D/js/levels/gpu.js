// Level 4: the PowerVR MBX Lite and tile-based deferred rendering, shown on the iPhone's 320 x 480 screen.
// Left: the GPU with its tiny on-chip tile buffer. Centre: the screen, divided into tiles. Right: the
// Mobile DDR on top of the stack, holding the triangle lists and the frame buffer.
// Action "Render one frame": first every triangle is sorted into the tiles it touches (binning), then each tile
// is drawn completely on chip and written to memory once.
import * as THREE from 'three';
import { makePart } from './common.js';
import { V, block, Swarm } from './kit.js';
import { MEM_MBS } from '../data/apl.js';
import { screenTexture } from '../util/textures.js';

const TW = 32, TH = 16;                   // tile size in pixels: Illustrative
const NX = 320 / TW, NY = 480 / TH;       // 10 x 30 tiles
const SC = 0.05;                          // 1 pixel = 0.05 units: the screen is 16 x 24 units
const PIX = 320 * 480;
// Traffic per frame (derived; overdraw 2.5 assumed, Illustrative)
const OVER = 2.5;
const IMR_MBS = Math.round(PIX * OVER * (4 + 4 + 4) * 60 / 1e6);   // colour write + depth read + depth write, every layer
const TBDR_MBS = Math.round(PIX * 4 * 60 / 1e6 + 6);              // one colour write per pixel + ≈ 6 MB/s of triangle lists

export const GPUINFO = {
  levelInfo(level) {
    if (level !== 'gpu') return null;
    return {
      title: 'PowerVR MBX Lite', subtitle: 'tile-based deferred rendering on a 320 × 480 screen', badge: 'Typical', noScale: true,
      what: `The graphics core, shown by what it does. A frame is drawn in two passes. First, binning: every triangle is transformed and sorted into the ${NX} × ${NY} = ${NX * NY} screen tiles it touches, and the lists are stored in memory. Then, tile by tile, all the triangles of one tile are drawn inside the chip, in a tile buffer of only ${TW} × ${TH} pixels, with the depth test done there too; only the finished tile is written to the frame buffer in memory.`,
      why: `Memory bandwidth was the scarcest thing in a 2007 phone: about ${MEM_MBS} MB/s for everything (CPU, GPU, video, display). A conventional "immediate-mode" GPU reads and writes depth and colour in memory for every layer of every triangle; this one does that on chip and writes each pixel once. "Deferred": hidden surfaces are removed before texturing, so no time is wasted shading pixels that will be covered.`,
      deeper: [
        'Press "Render one frame" to watch binning, then the tiles filling in, one by one.',
        `The bars below compare the memory traffic of the two methods for 60 frames a second with an average of ${OVER} layers per pixel (derived, Illustrative).`,
        'The M1\'s GPU (M1-3D) still renders in tiles: Apple\'s GPUs descend directly from PowerVR\'s ideas, which Apple licensed from 2007 until about 2017.',
        `Tile size drawn as ${TW} × ${TH} pixels (Illustrative). OpenGL ES 1.1, fixed function: no programmable shaders (Typical).`,
      ],
      facts: [['API', 'OpenGL ES 1.1 (Typical)'], ['Clock', '≈ 60–103 MHz (sources differ)'], ['Screen', '320 × 480 = 153,600 pixels (Apple)'], ['Tiles drawn', `${NX * NY} of ${TW} × ${TH} px (Illustrative)`], ['Frame buffer', `${(PIX * 4 / 1e6).toFixed(2)} MB at 4 bytes a pixel`]],
      bars: [['Available, shared by all', MEM_MBS, '#94a3b8'], ['Immediate-mode GPU', IMR_MBS, '#ef4444'], ['Tile-based (MBX)', TBDR_MBS, '#a78bfa']],
      barsTitle: 'Memory traffic for 3D at 60 frames/s, MB/s',
      actions: [['tbdr', '▶ Render one frame']],
      space: 'Satellites rarely carry GPUs, but the lesson transfers: on a spacecraft, power and memory bandwidth are the scarce resources, and processing data where it lies (on-chip, or on the sensor) instead of moving it is the main way to save both.',
    };
  },
  PARTS: {
    g: (s, k) => ({
      tsp: { title: 'Tile buffer and depth test (on chip)', badge: 'Typical', what: `A small on-chip memory holding one tile: ${TW} × ${TH} pixels of colour and depth. The hidden-surface removal works here, before any texturing.`, why: 'Everything that would cost memory traffic in another GPU happens in this little buffer.', facts: [['Size', `${TW * TH} pixels (Illustrative)`]] },
      geo: { title: 'Geometry and binning', badge: 'Typical', what: 'Transforms each triangle to screen coordinates (on MBX Lite, partly by the CPU) and writes it into the list of every tile it covers.', why: 'Sorting first lets the second pass treat each tile as a tiny, complete screen.', facts: [] },
      tex: { title: 'Texturing and shading', badge: 'Typical', what: 'Fixed-function: reads the texture, blends, fogs. Runs only for the pixels that survived the depth test.', why: '"Deferred": no work on pixels that will be hidden.', facts: [] },
      screen: { title: 'The screen: 320 × 480 pixels', badge: 'Standard', what: 'The iPhone\'s 3.5-inch display, 163 pixels per inch, divided here into tiles.', why: 'The display controller reads the finished frame buffer from memory 60 times a second.', facts: [['Pixels', '153,600']] },
      fb: { title: 'Frame buffer (in the Mobile DDR)', badge: 'Typical', what: `${(PIX * 4 / 1e6).toFixed(2)} MB holding the finished picture, written once per pixel per frame.`, why: 'This is the only colour traffic a tile-based GPU makes.', facts: [] },
      plist: { title: 'Triangle lists (in the Mobile DDR)', badge: 'Illustrative', what: 'For every tile, the list of triangles that touch it, written during binning and read back during rendering.', why: 'The extra cost of tiling: small for the simple scenes of 2007.', facts: [] },
    }[k]),
  },
};

export function buildGpu(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.gpuUI || (state.gpuUI = { phase: 0 });

  // The screen, lying flat, with a cover tile over every tile not yet drawn
  const W = 320 * SC, D = 480 * SC;
  const scr = new THREE.Mesh(new THREE.BoxGeometry(W, 0.2, D), [0, 0, 0, 0, 0, 0].map((_, i) => i === 2 ? new THREE.MeshStandardMaterial({ map: screenTexture(null), roughness: 0.4 }) : new THREE.MeshStandardMaterial({ color: 0x1d1d1f })));
  scr.position.y = 0.1;
  add(scr, { id: 'screen', info: 'g', extra: 'screen', name: 'Screen 320 × 480', labelAnchor: V(-W / 2, 0.1, -D / 2) });
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(W + 2, 0.18, D + 5), new THREE.MeshStandardMaterial({ color: 0xc7c7cc, metalness: 0.7, roughness: 0.35 }));
  bezel.position.y = 0.0; group.add(bezel);
  const cover = new THREE.InstancedMesh(new THREE.BoxGeometry(TW * SC * 0.98, 0.04, TH * SC * 0.98), new THREE.MeshBasicMaterial({ color: 0x0c0e14 }), NX * NY);
  const o = new THREE.Object3D();
  const tileAt = (i) => V(-W / 2 + (i % NX + 0.5) * TW * SC, 0.23, -D / 2 + (Math.floor(i / NX) + 0.5) * TH * SC);
  const setTiles = (done) => {
    for (let i = 0; i < NX * NY; i++) { o.position.copy(tileAt(i)); o.scale.setScalar(i < done ? 0 : 1); o.updateMatrix(); cover.setMatrixAt(i, o.matrix); }
    cover.instanceMatrix.needsUpdate = true;
  };
  setTiles(S.phase === 0 ? NX * NY : 0);
  cover.visible = S.phase !== 0;
  group.add(cover);
  const hi = new THREE.Mesh(new THREE.BoxGeometry(TW * SC, 0.08, TH * SC), new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.85 }));
  hi.visible = false; group.add(hi);

  // GPU blocks on the left, memory on the right
  const gx = -W / 2 - 7.5, mx = W / 2 + 7.5;
  const gpu = (k, w, d, z, col, t, sub) => { const b = block(w, 0.6, d, col, t, sub); b.position.set(gx, 0.3, z); add(b, { id: k, info: 'g', extra: k, name: t, labelAnchor: V(-w / 2, 0.6, -d / 2) }); return b; };
  gpu('geo', 8, 3.2, -7, '#6d28d9', 'Geometry · binning', 'sort triangles into tiles');
  const tsp = gpu('tsp', 8, 3.2, 0, '#7c3aed', 'Tile buffer', `${TW} × ${TH} px · depth on chip`);
  gpu('tex', 8, 3.2, 7, '#5b21b6', 'Texture · shade', 'visible pixels only');
  const mem = (k, w, d, z, col, t, sub) => { const b = block(w, 0.6, d, col, t, sub); b.position.set(mx, 0.3, z); add(b, { id: k, info: 'g', extra: k, name: t, labelAnchor: V(-w / 2, 0.6, -d / 2) }); return b; };
  mem('plist', 8, 4.5, -5, '#3b4a6b', 'Triangle lists', 'in Mobile DDR');
  const fb = mem('fb', 8, 4.5, 5, '#1e3a5f', 'Frame buffer', 'in Mobile DDR · 0.61 MB');

  const swarm = new Swarm(group, 0xa78bfa, 10, 0.25);
  let t = 0, tile = 0, vref = null;
  const update = (dt, viewer) => {
    vref = viewer;
    let moved = swarm.update(dt);
    if (S.phase === 1) {             // binning: dots from geometry to the triangle lists
      t += dt;
      if (!swarm.pts) swarm.start([V(gx + 4, 0.8, -7), V(0, 1.6, -9), V(mx - 4, 0.8, -5)], 0.9, false, 0xa78bfa);
      if (t > 3.2) { S.phase = 2; t = 0; tile = 0; S.ui?.caption(2, 3, 'Pass 2, tile by tile: the GPU reads one tile\'s triangle list, finds the nearest surface for each of its pixels in the on-chip tile buffer, textures only those, and writes the finished tile to the frame buffer once (violet).', 'Typical'); }
      moved = true;
    } else if (S.phase === 2) {
      t += dt;
      const per = 0.045;
      while (t > per && tile < NX * NY) { t -= per; tile++; }
      setTiles(tile);
      hi.visible = tile < NX * NY;
      if (hi.visible) hi.position.copy(tileAt(tile)).setY(0.27);
      tsp.userData.topMat.emissive.setHex(tile % 2 ? 0x2a1960 : 0x110a30);
      if (!swarm.pts && tile < NX * NY) swarm.start([tileAt(tile).setY(0.6), V(mx - 4, 0.9, 5)], 0.5, false, 0xc4b5fd);
      if (tile >= NX * NY) { S.phase = 3; tsp.userData.topMat.emissive.setHex(0); S.ui?.caption(3, 3, `Done: ${NX * NY} tiles, each pixel's colour written to memory once (${(PIX * 4 / 1e6).toFixed(2)} MB). Depth never left the chip. At 60 frames a second that is about ${TBDR_MBS} MB/s, against about ${IMR_MBS} MB/s for an immediate-mode GPU with the same scene (derived, Illustrative).`, 'Illustrative'); }
      moved = true;
    }
    if (moved) viewer.invalidate();
    return moved;
  };
  const act = (id, ui) => {
    S.ui = ui;
    if (id === 'tbdr') {
      S.phase = 1; t = 0; tile = 0; cover.visible = true; setTiles(0); swarm.stop();
      ui.caption(1, 3, 'Pass 1, binning: every triangle of the frame is transformed and written into the list of each tile it touches (violet dots, to the triangle lists in memory). Nothing is drawn yet.', 'Typical');
      vref?.invalidate();
    }
  };
  const init = (ui) => { S.ui = ui; };
  return { key: 'gpu', group, parts, frameScale: 0.78, viewDir: V(0, 1.4, 0.75), initialExplode: 0, update, act, init, stop: () => {} };
}
