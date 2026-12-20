// VISUALS-3D front page.
// Three collections stand on an invisible turntable. The one in front lives through a slow cycle:
// it turns, eases to a stop, comes apart layer by layer with callouts, settles back, and turns again.
import * as THREE from 'three';

// ---------------------------------------------------------------- the collections
const COLLECTIONS = [
  { title: 'Components',      caption: '4 explorers · Intel laptop',   url: 'Components-3D/',                     build: buildComponents },
  { title: 'Apple',           caption: '1 explorer · M1',              url: 'Apple-3D/',                          build: buildApple },
  { title: 'MicroController', caption: '3 explorers · Uno, ESP32, STM32', url: 'MicroController-3D/',               build: buildMcu },
];

// Timing of the cycle, in seconds
const T = { turn: 10, stop: 2, explode: 2, hold: 6, assemble: 2 };
const REST_YAW = -0.42;            // the three-quarter view the model stops at
const SPIN = 0.22, SIDE_SPIN = 0.12, QUIET = 4;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- page elements
const $ = id => document.getElementById(id);
const stage = $('stage'), nameEl = $('name'), titleEl = $('title'), captionEl = $('caption');
const calloutBox = $('callouts'), calloutSvg = $('calloutLines'), dotsEl = $('dots');
const dots = COLLECTIONS.map((c, i) => {
  const b = document.createElement('button');
  b.title = c.title; b.setAttribute('aria-label', c.title);
  b.addEventListener('click', () => go(i));
  dotsEl.appendChild(b); return b;
});

// ---------------------------------------------------------------- renderer, camera, lights
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
cam.position.set(0, 4.6, 15); cam.lookAt(0, 1.5, 0);
const hemi = new THREE.HemisphereLight(), key = new THREE.DirectionalLight(), rim = new THREE.DirectionalLight();
key.position.set(-5, 9, 7); rim.position.set(6, 3, -8);
scene.add(hemi, key, rim);

// ---------------------------------------------------------------- materials and helpers
let dark = document.documentElement.classList.contains('dark');
function palette() {
  return dark
    ? { base: 0x3d4046, mid: 0x50545b, deep: 0x1d1e21, comp: 0x7f9c8c, compInk: 0x6f8b7c, apple: 0xa89a86, appleInk: 0x968873, mcu: 0x7d8fa8, shadow: 'rgba(0,0,0,.55)' }
    : { base: 0xf7f5f0, mid: 0xe6e1d7, deep: 0x55524c, comp: 0x9db5a7, compInk: 0x89a394, apple: 0xcdbda5, appleInk: 0xb9a98f, mcu: 0xa5b4c8, shadow: 'rgba(60,50,40,.28)' };
}
function lights() {
  hemi.color.set(dark ? 0x9aa3b5 : 0xffffff); hemi.groundColor.set(dark ? 0x0c0d0f : 0xd9d2c4); hemi.intensity = dark ? 1.4 : 2.0;
  key.intensity = dark ? 1.6 : 1.4;
  rim.color.set(dark ? 0x9fb7d9 : 0xfff3df); rim.intensity = dark ? 1.8 : 0.6;
}

// A small toolkit handed to each builder: every model gets its own materials, so it can fade on its own.
function kit(item) {
  const P = palette(), mats = item.mats;
  const clay = c => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: .82, metalness: 0, transparent: true }); mats.push(m); return m; };
  const m = { base: clay(P.base), mid: clay(P.mid), deep: clay(P.deep), comp: clay(P.comp), apple: clay(P.apple), mcu: clay(P.mcu) };
  // Printed marking on a chip's top face, readable from a distance like a real chip
  // Text height is set in model units, not by the chip's size, so a long chip does not get oversized lettering.
  function printed(bg, lines, w, d, size = 1, flip = false) {
    const k = Math.round(Math.min(1024, Math.max(256, w * 600)));      // canvas pixels across the chip
    const ppu = k / w;                                                 // pixels per model unit
    const c = document.createElement('canvas'); c.width = k; c.height = Math.max(32, Math.round(ppu * d));
    const g = c.getContext('2d');
    g.fillStyle = '#' + bg.toString(16).padStart(6, '0'); g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = 'rgba(240,238,232,.8)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((t, i) => {
      const fs = (i ? .036 : .058) * size * ppu; g.font = `${i ? 400 : 600} ${fs}px Inter, system-ui, sans-serif`;
      const s = Math.min(1, (k - 24) / g.measureText(t).width); g.font = `${i ? 400 : 600} ${Math.floor(fs * s)}px Inter, system-ui, sans-serif`;
      g.fillText(t, k / 2, c.height / 2 + (i - (lines.length - 1) / 2) * .06 * size * ppu);
    });
    g.beginPath(); g.arc(.03 * ppu, .03 * ppu, .012 * ppu, 0, 7); g.fillStyle = 'rgba(240,238,232,.35)'; g.fill();   // pin-1 dot
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; item.textures.push(t);
    if (flip) { t.center.set(.5, .5); t.rotation = Math.PI; }   // reads upright from the side the model rests on
    const mat = new THREE.MeshStandardMaterial({ map: t, roughness: .75, transparent: true }); mats.push(mat); return mat;
  }
  // box(w, h, d, material, x, y, z, options): options lift/out (explode), print, callout, side, anchor
  function box(w, h, d, mat, x, y, z, o = {}) {
    const face = o.print ? printed(o.printColor ?? P.deep, o.print, w, d, o.printSize, o.printFlip) : mat;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), o.print ? [mat, mat, face, mat, mat, mat] : mat);
    mesh.position.set(x, y, z); item.model.add(mesh);
    item.parts.push({ mesh, home: mesh.position.clone(), lift: o.lift ?? 0, out: o.out ?? 0, outX: o.outX ?? 0, callout: o.callout, side: o.side, anchor: o.anchor });
    return mesh;
  }
  return { P, m, box };
}

// ---------------------------------------------------------------- the models (simple clay, real proportions loosely kept)
function buildComponents(item) {
  const { P, m, box } = kit(item);
  item.explodes = true;
  box(3.4, .12, 2.4, m.base, 0, 0, 0, { callout: ['Motherboard', 'ASUS X513EP · Illustrative'], side: 'l', anchor: [-1.45, .06, 1.0] });
  box(1.05, .08, .8, m.mid, -.85, .1, -.45, { lift: .8, callout: ['CPU package', 'FCBGA-1449'], side: 'l' });
  box(.62, .09, .5, m.comp, -.95, .19, -.45, { lift: 1.55, print: ['i5-1135G7', 'Tiger Lake'], printColor: P.compInk, callout: ['CPU die', '4 cores · 8 threads'], side: 'l' });
  box(.6, .1, .6, m.deep, .25, .11, -.65, { lift: 1.15, out: -.25, print: ['MX330', 'GP108'], callout: ['GPU', 'NVIDIA MX330'], side: 'r' });
  box(2.2, .05, .6, m.comp, -.15, .11, .7, { lift: .75, out: .75, callout: ['SO-DIMM', 'DDR4 · 8 GB'], side: 'l', anchor: [-.95, .03, .1] });
  for (let i = 0; i < 4; i++) box(.38, .07, .4, m.deep, -.9 + i * .5, .17, .66, { lift: 1.25, out: .75, print: ['DDR4', '16Gb'], callout: i === 0 ? ['DRAM chips', '4 × 2 GB'] : null, side: 'l' });
  box(.55, .04, 1.7, m.mid, 1.3, .08, .05, { lift: .9, callout: ['M.2 SSD', '660p · 512 GB'], side: 'r' });
  box(.38, .07, .38, m.deep, 1.3, .13, .55, { lift: 1.35, print: ['NVMe', 'SM2263'], callout: ['Controller', '4 channels'], side: 'r' });
  box(.42, .08, .55, m.deep, 1.3, .13, -.35, { lift: 1.35, print: ['QLC', 'NAND'], callout: ['NAND flash', '64-layer QLC'], side: 'r' });
}
// Apple M1: the package, taken apart from the solder balls up to the lid
function buildApple(item) {
  const { P, m, box } = kit(item);
  item.explodes = true;
  box(2.4, .05, 2.4, m.mid, 0, -.1, 0, { lift: -.3, callout: ['Solder balls', 'to the logic board'], side: 'l', anchor: [-1.1, 0, 1.1] });
  box(2.4, .14, 2.4, m.base, 0, 0, 0, { callout: ['Package substrate', 'flip-chip BGA'], side: 'l', anchor: [-1.1, .07, 1.1] });
  box(1.15, .03, 1.15, m.mid, -.35, .085, 0, { lift: .45, callout: ['Bumps', 'die to substrate'], side: 'l', anchor: [-.5, .015, .5] });
  box(1.15, .1, 1.15, m.apple, -.35, .15, 0, { lift: .95, print: ['M1'], printColor: P.appleInk, printSize: 2.2, callout: ['M1 die', '5 nm · 16 billion transistors'], side: 'l' });
  box(1.25, .04, 1.25, m.base, -.35, .22, 0, { lift: 1.5, callout: ['Lid', 'over the die only'], side: 'l' });
  box(.6, .16, .9, m.deep, .75, .15, -.5, { lift: .75, out: -.15, print: ['LPDDR4X'], callout: ['LPDDR4X', 'memory package'], side: 'r' });
  box(.6, .16, .9, m.deep, .75, .15, .5, { lift: .75, out: .15, print: ['LPDDR4X'], callout: ['LPDDR4X', 'unified memory · 128-bit'], side: 'r' });
  for (let i = 0; i < 6; i++) box(.08, .05, .12, m.mid, 1.1, .1, -.75 + i * .3, { lift: .35, callout: i === 5 ? ['Capacitors', 'steady power'] : null, side: 'r' });
}
// Arduino Uno R3: the board, its two chips, and what plugs into it
function buildMcu(item) {
  const { m, box } = kit(item);
  item.explodes = true;
  item.restYaw = REST_YAW + Math.PI;            // stop with the USB side towards you
  box(3.0, .1, 2.2, m.base, 0, 0, 0, { callout: ['Board', '68.6 × 53.4 mm'], side: 'l', anchor: [1.4, .05, -1.0] });
  box(1.75, .06, .62, m.mid, .2, .08, .25, { lift: .5, callout: ['DIP-28 socket', 'the chip lifts out'], side: 'l' });
  box(1.7, .22, .55, m.deep, .2, .22, .25, { lift: .9, print: ['ATMEGA328P', 'AVR · 16 MHz'], printFlip: true, callout: ['ATmega328P', '16 MHz · 32 KB flash'], side: 'l' });
  for (let i = 0; i < 14; i++) { box(.05, .12, .08, m.mid, -.45 + i * .1, .12, -.05, { lift: .9 }); box(.05, .12, .08, m.mid, -.45 + i * .1, .12, .55, { lift: .9 }); }
  box(.3, .06, .3, m.deep, -.55, .08, -.5, { lift: .35, outX: -.2, print: ['16U2'], printFlip: true, callout: ['ATmega16U2', 'USB to serial'], side: 'r' });
  box(2.4, .22, .18, m.mcu, .1, .16, -.95, { lift: .45, out: -.2, callout: ['Headers', 'digital pins 0–13'], side: 'l' });
  box(1.9, .22, .18, m.mcu, .3, .16, .98, { lift: .45, out: .2 });
  box(.5, .3, .45, m.mid, -1.25, .2, -.6, { lift: .3, outX: -.5, callout: ['USB-B', 'power and data'], side: 'r' });
  box(.55, .32, .4, m.deep, -1.25, .21, .55, { lift: .3, outX: -.5, callout: ['Power jack', '7–12 V'], side: 'r' });
}

// ---------------------------------------------------------------- building the turntable
const R = 4.6;
let items = [];
function shadowMaterial() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64); grd.addColorStop(0, palette().shadow); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
}
function buildAll() {
  const keep = items.map(it => ({ yaw: it.yaw }));
  for (const it of items) {
    scene.remove(it.outer, it.shadow);
    it.outer.traverse(o => o.geometry?.dispose());
    it.mats.forEach(m => m.dispose()); it.textures.forEach(t => t.dispose());
    it.shadow.material.map.dispose(); it.shadow.material.dispose(); it.shadow.geometry.dispose();
    it.labels.forEach(l => l.el.remove());
  }
  calloutSvg.innerHTML = '';
  lights();
  items = COLLECTIONS.map((c, i) => {
    const outer = new THREE.Group(), tilt = new THREE.Group(), model = new THREE.Group();
    tilt.rotation.x = .3; outer.add(tilt); tilt.add(model); scene.add(outer);
    const it = { i, outer, model, parts: [], mats: [], textures: [], labels: [], explodes: false, yaw: keep[i]?.yaw ?? (i ? -0.5 + i * 0.4 : REST_YAW), E: 0 };
    c.build(it);
    model.traverse(o => { if (o.isMesh) o.userData.item = i; });
    it.shadow = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.6), shadowMaterial());
    it.shadow.rotation.x = -Math.PI / 2; scene.add(it.shadow);
    // Callout labels: made once, placed every frame while shown
    for (const p of it.parts) if (p.callout) {
      const el = document.createElement('div'); el.className = 'co ' + p.side;
      el.innerHTML = `${p.callout[0]}<small>${p.callout[1]}</small>`; calloutBox.appendChild(el);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); dot.setAttribute('r', '2.5');
      calloutSvg.append(line, dot);
      it.labels.push({ p, el, line, dot });
    }
    return it;
  });
}

// ---------------------------------------------------------------- state
let cur = 0, pos = 0;                 // chosen collection, and the turntable's smooth position (in collection steps)
let phase = 'turn', phaseT = 0, stopFrom = 0, stopTo = 0;
let paused = false, quietUntil = 0;
const wrap = x => { const n = COLLECTIONS.length; return ((x % n) + n * 1.5) % n - n / 2; };   // to (-1.5, 1.5]
const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;

function setPhase(p) { phase = p; phaseT = 0; }
// On arrival (opening the page, or turning to a collection) the model comes apart within about three seconds:
// half a second of turning, the two-second ease to rest, then the explosion. After that the normal cycle runs.
const FIRST_TURN = 0.5;
function startSoon() { phase = 'turn'; phaseT = T.turn - FIRST_TURN; }
function showName(i, instant) {
  const c = COLLECTIONS[i];
  const apply = () => { titleEl.textContent = c.title; captionEl.textContent = c.caption; nameEl.href = c.url; nameEl.classList.remove('fade'); };
  dots.forEach((d, k) => d.classList.toggle('on', k === i));
  if (instant) return apply();
  nameEl.classList.add('fade'); setTimeout(apply, 300);
}
function go(i) {
  const n = COLLECTIONS.length; i = ((i % n) + n) % n;
  if (i === cur) return;
  // travel the short way round
  let d = i - cur; if (d > n / 2) d -= n; if (d < -n / 2) d += n;
  cur = i; target += d; showName(i);
  if (reduced) pos = target;
  startSoon();
}
let target = 0;
const open = i => { location.href = COLLECTIONS[i].url; };

// ---------------------------------------------------------------- the cycle of the front model
function cycle(it, dt) {
  if (reduced || !it.explodes) { if (!reduced) it.yaw += SPIN * dt; it.E = 0; return; }
  phaseT += dt;
  switch (phase) {
    case 'turn':
      it.yaw += SPIN * dt; it.E = Math.max(0, it.E - dt / T.assemble);
      if (phaseT > T.turn && it.E === 0) {
        stopFrom = it.yaw;
        const tau = Math.PI * 2;
        const rest = it.restYaw ?? REST_YAW;
        stopTo = rest + tau * Math.ceil((stopFrom + 0.35 - rest) / tau);    // the next rest view ahead
        setPhase('stop');
      }
      break;
    case 'stop': {
      const k = Math.min(1, phaseT / T.stop);
      // gentle stop: starts at the turning speed and eases out
      it.yaw = stopFrom + (stopTo - stopFrom) * (1 - (1 - k) ** 2);
      if (k === 1) setPhase('explode');
      break;
    }
    case 'explode': it.E = ease(Math.min(1, phaseT / T.explode)); if (phaseT >= T.explode) setPhase('hold'); break;
    case 'hold': it.E = 1; if (phaseT >= T.hold) setPhase('assemble'); break;
    case 'assemble': it.E = 1 - ease(Math.min(1, phaseT / T.assemble)); if (phaseT >= T.assemble) { it.E = 0; setPhase('turn'); } break;
  }
}

// ---------------------------------------------------------------- per-frame placement
const v = new THREE.Vector3();
let W = 1, H = 1;
function place(dt) {
  if (!reduced) pos += (target - pos) * Math.min(1, dt * 4.2);
  if (Math.abs(target - pos) < 1e-3) pos = target;
  const frontE = items[cur].E;
  for (const it of items) {
    const rel = wrap(it.i - pos);
    const a = rel * Math.PI * 2 / COLLECTIONS.length;
    const f = Math.max(0, 1 - Math.abs(rel));                         // 1 in front, 0 at the sides
    const s = .55 + .4 * f;
    it.outer.position.set(Math.sin(a) * R, 1.5 + .05 * f, Math.cos(a) * R - R * .15);
    it.outer.scale.setScalar(s);
    if (it.i === cur && !paused) cycle(it, dt);
    else if (it.i !== cur) { if (!reduced) it.yaw += SIDE_SPIN * dt; it.E = Math.max(0, it.E - dt / T.assemble); }
    it.model.rotation.y = it.yaw;
    for (const p of it.parts) { p.mesh.position.y = p.home.y + p.lift * it.E; p.mesh.position.z = p.home.z + p.out * it.E; p.mesh.position.x = p.home.x + p.outX * it.E; }
    // while the front model is apart, the others step back and fade
    const op = it.i === cur ? 1 : 1 - .92 * frontE;
    for (const m of it.mats) m.opacity = op;
    it.shadow.material.opacity = op;
    it.shadow.position.set(it.outer.position.x, .3, it.outer.position.z);
    it.shadow.scale.setScalar(s);
  }
  placeCallouts(items[cur]);
}

function placeCallouts(it) {
  const show = it.E > .97;
  calloutBox.classList.toggle('show', show);
  for (const other of items) if (other !== it) for (const l of other.labels) { l.el.style.display = 'none'; l.line.style.display = l.dot.style.display = 'none'; }
  if (!it.labels.length) return;
  for (const l of it.labels) { l.el.style.display = ''; l.line.style.display = l.dot.style.display = ''; }
  it.outer.updateMatrixWorld(true);
  const pts = it.labels.map(l => {
    v.set(...(l.p.anchor ?? [0, 0, 0])); l.p.mesh.localToWorld(v); v.project(cam);
    return { l, x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H };
  });
  if (phoneUp) return placeCalloutsUpright(pts);
  const minX = Math.min(...pts.map(p => p.x)), maxX = Math.max(...pts.map(p => p.x));
  for (const side of ['l', 'r']) {
    const col = pts.filter(p => p.l.p.side === side).sort((a, b) => a.y - b.y);
    if (!col.length) continue;
    const top = Math.min(...col.map(p => p.y)) - 30, bot = Math.max(...col.map(p => p.y)) + 30;
    const lx = side === 'l' ? Math.max(200, minX - 150) : Math.min(W - 200, maxX + 150);
    col.forEach((p, k) => {
      const ly = col.length > 1 ? top + (bot - top) * k / (col.length - 1) : p.y;
      const end = lx + (side === 'l' ? 8 : -8);
      p.l.line.setAttribute('x1', p.x); p.l.line.setAttribute('y1', p.y); p.l.line.setAttribute('x2', end); p.l.line.setAttribute('y2', ly);
      p.l.dot.setAttribute('cx', p.x); p.l.dot.setAttribute('cy', p.y);
      p.l.el.style.transform = side === 'l' ? `translate(${lx}px, ${ly}px) translate(-100%, -50%)` : `translate(${lx}px, ${ly}px) translateY(-50%)`;
    });
  }
}

// Upright phone: no room beside the model, so each side's names stand in a column in the space above it,
// left names at the left edge and right names at the right edge, without hairlines (they crowd a small screen).
function placeCalloutsUpright(pts) {
  for (const side of ['l', 'r']) {
    const col = pts.filter(p => p.l.p.side === side).sort((a, b) => a.y - b.y);   // highest part first
    if (!col.length) continue;
    const n = col.length, y0 = 104, y1 = y0 + 48 * (n - 1);   // one even rhythm for every collection
    const lx = side === 'l' ? 16 : W - 16;
    col.forEach((p, k) => {
      const ly = n > 1 ? y0 + (y1 - y0) * k / (n - 1) : y0;
      p.l.line.style.display = p.l.dot.style.display = 'none';
      p.l.el.style.transform = side === 'l' ? `translate(${lx}px, ${ly}px) translateY(-50%)` : `translate(${lx}px, ${ly}px) translate(-100%, -50%)`;
    });
  }
}

// ---------------------------------------------------------------- loop: at most 30 frames a second; the browser pauses it in hidden tabs
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (now - last < 32) return;
  const dt = last ? Math.min(.1, (now - last) / 1000) : 1 / 30; last = now;
  if (paused && performance.now() > quietUntil && !dragging) {
    paused = false;
    setPhase(items[cur].E > 0 ? 'assemble' : 'turn');
  }
  place(dt);
  renderer.render(scene, cam);
}

// Phones (same test as the explorers' js/phone.js). Desktops and tablets never match, so they keep the view above.
const PHONE = matchMedia('(max-width: 760px), (orientation: landscape) and (max-height: 500px) and (max-width: 1000px)');
let phoneUp = false;                  // a phone held upright: callouts go in two columns above the model
function resize() {
  W = innerWidth; H = innerHeight;
  renderer.setSize(W, H, false); cam.aspect = W / H;
  phoneUp = PHONE.matches && H > W;
  if (PHONE.matches) {
    // Upright: step back so the model fits the width. Sideways: lift the scene clear of the title.
    cam.zoom = phoneUp ? Math.min(1, cam.aspect * 1.35) : 1;
    cam.setViewOffset(W, H, 0, Math.round(H * (phoneUp ? -.05 : .08)), W, H);   // upright: a little lower, clear of the names
  } else { cam.zoom = 1; cam.clearViewOffset(); }
  cam.updateProjectionMatrix();
}

// ---------------------------------------------------------------- input
$('prev').addEventListener('click', () => go(cur - 1));
$('next').addEventListener('click', () => go(cur + 1));
$('theme').addEventListener('click', toggleTheme);
function toggleTheme() {
  dark = !dark;
  document.documentElement.classList.toggle('dark', dark);
  localStorage.setItem('visuals3d.theme', dark ? 'dark' : 'light');
  const E = items.map(it => it.E); buildAll(); items.forEach((it, k) => it.E = E[k]);
}
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'ArrowLeft') go(cur - 1);
  else if (e.key === 'ArrowRight') go(cur + 1);
  else if (e.key === 'Enter') open(cur);
  else if (e.key === 'l' || e.key === 'L') toggleTheme();
});
let wheelAcc = 0, wheelLock = 0;
addEventListener('wheel', e => {
  const now = performance.now(); if (now < wheelLock) return;
  wheelAcc += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  if (Math.abs(wheelAcc) > 60) { go(cur + Math.sign(wheelAcc)); wheelAcc = 0; wheelLock = now + 700; }
}, { passive: true });

// Drag turns the front model by hand (and pauses its cycle); a click opens it, or brings a side model forward.
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(e) {
  ndc.set(e.clientX / W * 2 - 1, -e.clientY / H * 2 + 1); ray.setFromCamera(ndc, cam);
  const hit = ray.intersectObjects(items.map(it => it.model), true)[0];
  return hit ? hit.object.userData.item : null;
}
let dragging = false, downX = 0, downY = 0, lastX = 0, moved = false;
const cv = renderer.domElement;
cv.addEventListener('pointerdown', e => { dragging = true; moved = false; downX = lastX = e.clientX; downY = e.clientY; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => {
  if (!dragging) { stage.classList.toggle('over', pick(e) !== null); return; }
  if (!moved && Math.hypot(e.clientX - downX, e.clientY - downY) > 5) { moved = true; paused = true; stage.classList.add('grab'); }
  if (moved) { items[cur].yaw += (e.clientX - lastX) * .01; lastX = e.clientX; quietUntil = performance.now() + QUIET * 1000; }
});
cv.addEventListener('pointerup', e => {
  dragging = false; stage.classList.remove('grab');
  if (moved) { quietUntil = performance.now() + QUIET * 1000; return; }
  const k = pick(e); if (k === null) return;
  if (k === cur) open(k); else go(k);
});

// ---------------------------------------------------------------- start
buildAll();
showName(0, true);
startSoon();
addEventListener('resize', resize); PHONE.addEventListener('change', resize); resize();
requestAnimationFrame(frame);

// For screenshots and testing: ?state=exploded shows the hold, ?go=1 starts at another collection
const q = new URLSearchParams(location.search);
if (q.get('state') === 'exploded') { items[0].yaw = REST_YAW; items[0].E = 1; setPhase('hold'); }
window.__visuals = { go, get cur() { return cur; }, get phase() { return phase; }, items: () => items };
