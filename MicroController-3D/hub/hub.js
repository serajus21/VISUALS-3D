// MicroController-3D home page: the explorer list, a small 3D bench with the three boards, and the links between them.
// Same pattern as Components-3D/hub: the scene is drawn only when something changes, never in a constant loop.

// ---- The three explorers (edit a status line here when an explorer changes; add a new board here too) ----
const EXPLORERS = [
  { k: 'uno', name: 'ArduinoUno-3D', url: 'ArduinoUno-3D/', part: 'Arduino Uno R3 · ATmega328P', short: 'ATmega328P', tag: 'Uno',
    status: 'Complete', done: true,
    q: 'How does an 8-bit chip at 16 MHz run your sketch, one instruction per clock tick?',
    levels: ['Board', 'Package', 'Die', 'AVR core', 'Memories', 'Peripherals', 'Gates', 'Transistor'], extra: '<b>➜ digitalWrite</b> · Upload · Bench' },
  { k: 'esp32', name: 'ESP32-3D', url: 'ESP32-3D/', part: 'ESP32-DevKitC V4 · WROOM-32', short: 'WROOM-32', tag: 'ESP32',
    status: 'Complete', done: true,
    q: 'How do two 32-bit cores, Wi-Fi and Bluetooth fit under one small metal can?',
    levels: ['Board', 'Module', 'Package', 'Die', 'Xtensa core', 'Memories', 'Peripherals', 'Radio', 'Power', 'Transistor'], extra: '<b>➜ digitalWrite</b> · Upload · Tour' },
  { k: 'stm32', name: 'STM32-3D', url: 'STM32-3D/', part: 'Blue Pill · STM32F103C8T6', short: 'STM32F103', tag: 'Blue Pill',
    status: 'Complete', done: true,
    q: 'What does a 32-bit ARM core add over the Uno, from the pipeline to bit-banding?',
    levels: ['Board', 'Package', 'Die', 'Cortex-M3', 'Memory map', 'Peripherals', 'Gates', 'Transistor'], extra: '<b>➜ Light the LED</b> · Reset to main()' },
];
const byKey = Object.fromEntries(EXPLORERS.map(e => [e.k, e]));

// ---- Cards and top-bar links ----
const grid = document.getElementById('grid'), nav = document.getElementById('nav');
EXPLORERS.forEach((e, i) => {
  const a = document.createElement('a');
  a.className = 'card'; a.href = e.url; a.dataset.k = e.k;
  a.innerHTML = `<div class="thumb" style="background-image:url(hub/thumbs/${e.k}.jpg)">
      <span class="st${e.done ? '' : ' wip'}">${e.status}</span><span class="key" title="Press ${i + 1} to open">${i + 1}</span></div>
    <div class="body"><h3>${e.name}</h3><div class="part">${e.part}</div><div class="q">${e.q}</div>
      <div class="levels">${e.levels.map(l => `<span>${l}</span>`).join('')}</div>
      <div class="meta">Journey: ${e.extra}</div>
      <div class="open">Open explorer ›<small>/${e.url}</small></div></div>`;
  grid.appendChild(a);
  const n = document.createElement('a'); n.href = e.url; n.textContent = e.name; n.dataset.k = e.k; nav.appendChild(n);
  for (const el of [a, n]) {
    el.addEventListener('mouseenter', () => setHot(e.k));
    el.addEventListener('mouseleave', () => setHot(null));
  }
});
addEventListener('keydown', ev => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey || /INPUT|TEXTAREA/.test(ev.target.tagName)) return;
  const i = '123'.indexOf(ev.key);
  if (i >= 0) location.href = EXPLORERS[i].url;
  if (ev.key === 'e' || ev.key === 'E') setExploded(!exploded);
});

// Highlight one explorer everywhere at once: card, top-bar link, label and the part in the scene.
let hot = null, scene3d = null;
function setHot(k) {
  if (k === hot) return;
  hot = k;
  document.querySelectorAll('[data-k]').forEach(el => el.classList.toggle('hot', el.dataset.k === k));
  scene3d?.highlight(k);
}

// ---- Exploded / Assembled switch ----
let exploded = true;
const modeBtns = document.querySelectorAll('#mode button');
function setExploded(on) {
  exploded = on;
  modeBtns.forEach(b => b.classList.toggle('on', (b.dataset.m === '1') === on));
  scene3d?.lift(on ? 1 : 0);
}
modeBtns.forEach(b => b.addEventListener('click', () => setExploded(b.dataset.m === '1')));

// ---- The 3D board ----
// Loaded on its own, so that if Three.js could not be found the cards still work and a still picture is shown.
const stage = document.getElementById('stage');
try {
  const THREE = await import('three');
  const { OrbitControls } = await import('three/addons/OrbitControls.js');
  scene3d = buildScene(THREE, OrbitControls);
} catch (err) {
  console.warn('3D scene unavailable, showing a still picture:', err);
  stage.innerHTML = '<img src="hub/still.jpg" alt="Three microcontroller boards on a bench">';
}

function buildScene(THREE, OrbitControls) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  cam.position.set(4.2, 13.5, 21.5);
  scene.add(new THREE.HemisphereLight(0xf2f2f2, 0x111214, 1.3));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(6, 20, 10); scene.add(sun);

  const controls = new OrbitControls(cam, renderer.domElement);
  controls.target.set(0, 1.2, 0.4);
  controls.enablePan = false;
  controls.minDistance = 10; controls.maxDistance = 36;
  controls.minPolarAngle = 0.15; controls.maxPolarAngle = 1.4;
  controls.update();

  // Materials and a small box helper
  const M = (c, r = .6, m = .1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const box = (w, h, d, mat, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); parent.add(o); return o; };
  const pad = M(0xc9a227, .35, .8), black = M(0x111827, .35, .3), socket = M(0x1e293b);

  // The bench: a dark mat, with the three boards drawn at true relative size (1 unit = 10 mm)
  const bench = new THREE.Group(); bench.rotation.y = -.35; scene.add(bench);
  const board = bench;                                          // the rest of the file calls it "board"
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640;
  const g = cv.getContext('2d');
  g.fillStyle = '#2b2d32'; g.fillRect(0, 0, 1024, 640);
  g.strokeStyle = 'rgba(220,220,225,.09)'; g.lineWidth = 1;            // a cutting-mat grid, 10 mm squares
  for (let x = 0; x <= 1024; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 640); g.stroke(); }
  for (let y = 0; y <= 640; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  g.fillStyle = 'rgba(226,232,240,.35)'; g.font = '20px sans-serif'; g.fillText('10 mm grid', 24, 618);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const matSide = M(0x222428);
  bench.add(new THREE.Mesh(new THREE.BoxGeometry(16, .12, 10), [matSide, matSide, new THREE.MeshStandardMaterial({ map: tex, roughness: .9 }), matSide, matSide, matSide]));

  const silver = M(0xcbd5e1, .3, .85), gold = M(0xc9a227, .35, .8), hdr = M(0x0f1115, .5, .2);
  const pcbBlue = M(0x1d5fa8, .55), pcbBlack = M(0x15181d, .55), yellow = M(0xeab308, .5);
  const boards = {};
  function boardOf(k, x, z, build) {                            // a board stays on the bench; it is clickable too
    const grp = new THREE.Group(); grp.position.set(x, .06, z); build(grp);
    grp.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.userData.k = k; pickables.push(o); } });
    bench.add(grp); boards[k] = grp; return grp;
  }

  // The liftable main chip of each board
  const parts = {}, pickables = [];
  const line = new THREE.LineDashedMaterial({ color: 0xb9d7cc, dashSize: .25, gapSize: .2, transparent: true, opacity: .55 });
  function part(k, home, lift, build) {
    const grp = new THREE.Group(); build(grp);
    grp.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.userData.k = k; pickables.push(o); } });
    const guide = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(home[0], .3, home[2]), new THREE.Vector3(home[0], home[1] + lift - .2, home[2])]), line);
    guide.computeLineDistances(); board.add(guide);
    board.add(grp);
    parts[k] = { grp, home: new THREE.Vector3(...home), lift, guide };
  }

  // Arduino Uno R3: 68.6 x 53.4 mm
  const UX = -4.2, UZ = .3;
  boardOf('uno', UX, UZ, b => {
    box(6.86, .16, 5.34, pcbBlue, 0, 0, 0, b);
    box(1.6, 1.1, 1.2, silver, -3.0, .63, -1.55, b);            // USB-B
    box(1.3, 1.0, .9, hdr, -3.1, .58, 1.6, b);                  // power jack
    box(4.0, .8, .25, hdr, .8, .48, -2.45, b);                  // digital headers
    box(3.1, .8, .25, hdr, 1.25, .48, 2.45, b);                 // power + analog headers
    box(3.7, .18, .95, hdr, 1.0, .17, .55, b);                  // DIP-28 socket
    box(.5, .1, .5, hdr, -1.6, .13, -1.2, b);                   // ATmega16U2
    box(.5, .35, .2, silver, -1.7, .26, .6, b);                 // 16 MHz crystal
  });
  part('uno', [UX + 1.0, .5, UZ + .55], 2.2, c => {             // ATmega328P, DIP-28
    box(3.5, .35, .75, hdr, 0, 0, 0, c);
    for (let i = 0; i < 14; i++) { box(.08, .3, .1, silver, -1.63 + i * .254, -.2, -.42, c); box(.08, .3, .1, silver, -1.63 + i * .254, -.2, .42, c); }
  });

  // ESP32-DevKitC V4: 54.4 x 27.9 mm, with the WROOM-32 module (18 x 25.5 mm)
  const EX = 2.6, EZ = -2.1;
  boardOf('esp32', EX, EZ, b => {
    box(5.44, .16, 2.79, pcbBlack, 0, 0, 0, b);
    box(5.0, .5, .25, hdr, -.1, -.33, -1.27, b);                // header rows (pins point down into the mat)
    box(5.0, .5, .25, hdr, -.1, -.33, 1.27, b);
    box(.8, .3, .75, silver, -2.45, .23, 0, b);                 // micro-USB
    box(.45, .1, .45, hdr, -1.2, .13, .5, b);                   // CP2102N
  });
  part('esp32', [EX + 1.35, .24, EZ], 2.0, c => {               // WROOM-32: module board, metal can, antenna
    box(2.55, .1, 1.8, M(0x14532d, .5), 0, 0, 0, c);
    box(1.75, .3, 1.6, silver, -.35, .2, 0, c);
    box(.62, .02, 1.6, M(0x1f6b3a, .5), .92, .06, 0, c);
  });

  // Blue Pill: 53 x 22.9 mm, STM32F103C8T6 in LQFP-48 (7 x 7 mm)
  const BX = 2.4, BZ = 2.3;
  boardOf('stm32', BX, BZ, b => {
    box(5.3, .16, 2.29, pcbBlue, 0, 0, 0, b);
    box(5.0, .5, .25, hdr, .05, -.33, -1.02, b);
    box(5.0, .5, .25, hdr, .05, -.33, 1.02, b);
    box(.75, .28, .7, silver, -2.35, .22, 0, b);                // micro-USB
    box(.5, .5, .5, yellow, -1.2, .33, -.45, b);                // BOOT jumpers
    box(.4, .28, .25, silver, -.3, .22, .65, b);                // 8 MHz crystal
  });
  part('stm32', [BX + .6, .22, BZ], 2.2, c => {                 // LQFP-48 with its gull-wing pins
    box(.7, .14, .7, hdr, 0, 0, 0, c);
    box(.9, .03, .9, silver, 0, -.06, 0, c);
  });

  // HTML labels that follow the parts
  const L = document.getElementById('labels'), labels = {};
  for (const e of EXPLORERS) {
    const d = document.createElement('div');
    d.className = 'label3d'; d.dataset.k = e.k;
    d.innerHTML = `${e.tag}<small>${e.short}</small><em>open ›</em>`;
    d.addEventListener('mouseenter', () => setHot(e.k));
    d.addEventListener('mouseleave', () => setHot(null));
    d.addEventListener('click', () => { location.href = e.url; });
    L.appendChild(d); labels[e.k] = d;
  }

  // Size: the board is drawn to the right of the introduction text by shifting the view, not the model,
  // so turning it still turns about its own centre.
  let W = 1, H = 1;
  const PHONE = matchMedia('(max-width: 760px), (orientation: landscape) and (max-height: 500px) and (max-width: 1000px)');
  PHONE.addEventListener('change', () => resize());
  function resize() {
    W = stage.clientWidth; H = stage.clientHeight;
    renderer.setSize(W, H, false);
    cam.aspect = W / H;
    const shift = W > 900 ? Math.min(0.17 * W, 300) : 0;
    cam.setViewOffset(W, H, -shift, 0, W, H);
    // On a phone held upright the scene is nearly square: step back so the whole board fits (hub.css, phone section).
    cam.zoom = PHONE.matches ? Math.min(1, cam.aspect / 1.9) : 1;
    cam.updateProjectionMatrix();
    request();
  }

  // Lifting: t = 0 seated, 1 exploded. On load the parts rise once from their sockets.
  let t = 0, target = 1, last = 0;
  const v = new THREE.Vector3();
  function applyLift() {
    const ease = t * t * (3 - 2 * t);
    for (const p of Object.values(parts)) {
      p.grp.position.copy(p.home); p.grp.position.y += p.lift * ease;
      p.guide.visible = ease > .15;
    }
  }
  function placeLabels() {
    for (const [k, p] of Object.entries(parts)) {
      p.grp.getWorldPosition(v); v.y += .5; v.project(cam);
      const d = labels[k];
      d.style.transform = `translate(${(v.x + 1) / 2 * W}px, ${(1 - v.y) / 2 * H}px)`;
    }
  }

  let queued = false;
  function request() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  function frame(now) {
    queued = false;
    if (t !== target) {
      const dt = last ? Math.min((now - last) / 1000, .05) : .016;
      t = target > t ? Math.min(target, t + dt * 1.6) : Math.max(target, t - dt * 1.6);
      applyLift();
      last = t === target ? 0 : now;
      if (t !== target) request();
    }
    renderer.render(scene, cam);
    placeLabels();
  }
  controls.addEventListener('change', request);
  new ResizeObserver(resize).observe(stage);
  applyLift(); resize();

  // Pointer: hover glows a part, a click (not a drag) opens its explorer
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, cam);
    return ray.intersectObjects(pickables, false)[0]?.object.userData.k ?? null;
  }
  let down = null;
  renderer.domElement.addEventListener('pointermove', ev => { if (!ev.buttons) setHot(pick(ev)); });
  renderer.domElement.addEventListener('pointerleave', () => setHot(null));
  renderer.domElement.addEventListener('pointerdown', ev => { down = [ev.clientX, ev.clientY]; });
  renderer.domElement.addEventListener('pointerup', ev => {
    if (down && Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) < 5) { const k = pick(ev); if (k) location.href = byKey[k].url; }
    down = null;
  });

  return {
    highlight(k) {
      for (const [pk, p] of Object.entries(parts))
        for (const grp of [p.grp, boards[pk]])
          grp.traverse(o => { if (o.isMesh) o.material.emissive.set(pk === k ? 0x2c3d37 : 0x000000); });
      stage.classList.toggle('hover', !!k);
      request();
    },
    lift(to) { target = to; last = 0; request(); },
  };
}
