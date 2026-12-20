// Apple-3D home page: the explorer list, a small 3D M1 package taken apart on a silver tray, and the links.
// Same pattern as Components-3D/hub and MicroController-3D/hub: the scene is drawn only when something changes.

// ---- The explorers (add the next Apple chip here, and its card appears) ----
const EXPLORERS = [
  { k: 'm1', name: 'M1-3D', url: 'M1-3D/', part: 'Apple M1 · 5 nm system on a chip · unified memory', short: 'M1', tag: 'M1',
    status: 'Complete', done: true,
    q: 'How does one slab of silicon hold the CPU, the GPU and the Neural Engine, and share one pool of memory with all of them?',
    levels: ['Package', 'Die', 'Memory', 'LPDDR4X', 'Cores', 'GPU', 'Neural Engine', 'Transistor'], extra: '<b>➜ One photo</b> · Tour · History' },
  { k: 'apl', name: 'APL0098-3D', url: 'APL0098-3D/', part: 'Samsung S5L8900 · the first iPhone\'s processor · 2007 · memory stacked on top', short: 'APL0098', tag: 'APL0098',
    status: 'Complete', done: true,
    q: 'How did one ARM11 core at 412 MHz, with 128 MB stacked on its back, run the first iPhone, and how does the M1 descend from it?',
    levels: ['Package on package', 'Die', 'Mobile DDR', 'ARM11 core', 'GPU', 'Transistor'], extra: '<b>➜ One tap</b> · Tour · History' },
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
  const i = '12'.indexOf(ev.key);
  if (i >= 0 && EXPLORERS[i]) location.href = EXPLORERS[i].url;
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
  stage.innerHTML = '<img src="hub/still.jpg" alt="The M1 package taken apart on a silver tray">';
}

function buildScene(THREE, OrbitControls) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  cam.position.set(3.2, 9.6, 15.2);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8b8c0, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(6, 20, 10); scene.add(sun);

  const controls = new OrbitControls(cam, renderer.domElement);
  controls.target.set(0.2, 1.4, 0.2);
  controls.enablePan = false;
  controls.minDistance = 8; controls.maxDistance = 30;
  controls.minPolarAngle = 0.15; controls.maxPolarAngle = 1.4;
  controls.update();

  // Materials and a small box helper
  const M = (c, r = .6, m = .1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const box = (w, h, d, mat, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); parent.add(o); return o; };
  const pad = M(0xc9a227, .35, .8), black = M(0x111827, .35, .3), socket = M(0x1e293b);

  // A silver tray, and the M1 package on it (proportions Illustrative; the parts are the real ones)
  const tray = new THREE.Group(); tray.rotation.y = -.35; scene.add(tray);
  const board = tray;
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640;
  const g = cv.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 1024, 640); grd.addColorStop(0, '#f1f1f3'); grd.addColorStop(1, '#dedee3');
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 640);
  g.strokeStyle = 'rgba(0,0,0,.045)'; g.lineWidth = 1;                 // a faint grid
  for (let x = 0; x <= 1024; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 640); g.stroke(); }
  for (let y = 0; y <= 640; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const traySide = M(0xd1d1d6, .45, .3);
  tray.add(new THREE.Mesh(new THREE.BoxGeometry(11, .12, 7), [traySide, traySide, new THREE.MeshStandardMaterial({ map: tex, roughness: .7, metalness: .05 }), traySide, traySide, traySide]));

  // Brushed metal for the lid, drawn as fine streaks on a canvas
  const bc = document.createElement('canvas'); bc.width = 256; bc.height = 256; const bg = bc.getContext('2d');
  bg.fillStyle = '#b9bdc6'; bg.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { bg.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '90,95,105'},${Math.random() * .18})`; bg.fillRect(0, Math.random() * 256, 256, 1); }
  const brushed = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(bc), roughness: .35, metalness: .75 });

  const parts = {}, pickables = [];
  const line = new THREE.LineDashedMaterial({ color: 0x8e8e93, dashSize: .2, gapSize: .16, transparent: true, opacity: .7 });
  // part(id, label, home, lift, build, k): each part belongs to one explorer (k: 'm1' or 'apl')
  function part(id, label, home, lift, build, k = 'm1', parent = board) {
    const grp = new THREE.Group(); build(grp);
    grp.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.userData.k = k; pickables.push(o); } });
    const guide = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(home[0], home[1], home[2]), new THREE.Vector3(home[0], home[1] + lift, home[2])]), line);
    guide.computeLineDistances(); parent.add(guide);
    parent.add(grp);
    parts[id] = { grp, home: new THREE.Vector3(...home), lift, guide, label, k };
  }
  part('balls', ['Solder balls', 'to the logic board'], [0, .2, 0], 0, p => {
    for (let x = -6; x <= 6; x++) for (let z = -4; z <= 4; z++) box(.13, .09, .13, M(0xc0c4cc, .3, .85), x * .4, 0, z * .4, p);
  });
  part('sub', ['Package substrate', 'layered laminate'], [0, .5, 0], .7, p => {
    box(5.4, .16, 3.8, M(0xa9acb3, .45, .25), 0, 0, 0, p);
    box(5.4, .04, 3.8, M(0xd6c9ad, .45, .35), 0, -.1, 0, p);
    for (let i = 0; i < 7; i++) box(.16, .08, .1, M(0xe2dccf, .4, .4), -2.3 + i * .32, .12, 1.65, p);   // capacitors
  });
  part('die', ['M1 die', '5 nm · 16 billion transistors'], [-1.15, .62, 0], 1.6, p => {
    box(2.2, .1, 2.2, M(0x55585f, .25, .7), 0, 0, 0, p);
  });
  part('lid', ['Lid', 'over the die only'], [-1.15, .8, 0], 2.9, p => {
    box(2.6, .14, 3.2, brushed, 0, 0, 0, p);
  });
  part('mem', ['LPDDR4X × 2', 'the unified memory'], [1.55, .7, 0], 1.9, p => {
    box(1.7, .22, 1.45, M(0x1c1c1e, .5, .2), 0, 0, -.82, p);
    box(1.7, .22, 1.45, M(0x1c1c1e, .5, .2), 0, 0, .82, p);
  });

  // The APL0098: a small package-on-package stack on its own coaster, in front of the tray (proportions Illustrative)
  const coaster = new THREE.Group(); coaster.position.set(-2.4, 0, 4.7); coaster.rotation.y = -.35; scene.add(coaster);
  coaster.add(new THREE.Mesh(new THREE.BoxGeometry(2.6, .1, 2.6), M(0xd1d1d6, .45, .3)));
  part('aplBot', ['APL0098 processor', 'S5L8900 · ARM11 · 2007'], [0, .2, 0], 0, p => {
    box(1.6, .06, 1.6, M(0xa9acb3, .45, .25), 0, 0, 0, p);
    box(.9, .05, .9, M(0x55585f, .25, .7), 0, .055, 0, p);
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { box(.07, .07, .07, M(0xc0c4cc, .3, .85), -.68 + i * .17, .06, s * .72, p); box(.07, .07, .07, M(0xc0c4cc, .3, .85), s * .72, .06, -.68 + i * .17, p); }
  }, 'apl', coaster);
  part('aplTop', ['128 MB on top', 'memory stacked on the processor'], [0, .34, 0], 1.0, p => {
    box(1.6, .14, 1.6, M(0x1c1c1e, .5, .2), 0, 0, 0, p);
  }, 'apl', coaster);

  // HTML labels that follow the parts; each opens its explorer
  const L = document.getElementById('labels'), labels = {};
  for (const [id, p] of Object.entries(parts)) {
    const d = document.createElement('div');
    d.className = 'label3d' + (id === 'die' ? ' left' : ''); d.dataset.k = p.k;
    d.innerHTML = `${p.label[0]}<small>${p.label[1]}</small><em>open ›</em>`;
    d.addEventListener('mouseenter', () => setHot(p.k));
    d.addEventListener('mouseleave', () => setHot(null));
    d.addEventListener('click', () => { location.href = byKey[p.k].url; });
    L.appendChild(d); labels[id] = d;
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
    cam.zoom = PHONE.matches ? Math.min(1, cam.aspect / 1.3) : 1;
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
      p.guide.visible = ease > .15 && p.lift > 0;
    }
  }
  function placeLabels() {
    for (const [k, p] of Object.entries(parts)) {
      p.grp.getWorldPosition(v); v.y += .25;
      if (k === 'die') v.x -= 1.0;          // the die's name sits to the left, clear of the memory's
      v.project(cam);
      const d = labels[k];
      const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
      d.style.transform = k === 'die' ? `translate(${x}px, ${y}px) translateX(-100%) translateX(-20px)` : `translate(${x}px, ${y}px)`;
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
      for (const p of Object.values(parts))
        p.grp.traverse(o => { if (o.isMesh) o.material.emissive.set(k === p.k ? 0x1a1d24 : 0x000000); });
      stage.classList.toggle('hover', !!k);
      request();
    },
    lift(to) { target = to; last = 0; request(); },
  };
}
