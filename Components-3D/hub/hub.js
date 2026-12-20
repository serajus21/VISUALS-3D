// Components-3D home page: the explorer list, the small 3D board in the hero, and the links between them.
// The scene is drawn only when something changes (drag, hover, the lift animation), never in a constant loop,
// so the page costs almost nothing while you read it.

// ---- The four explorers (edit a status line here when an explorer changes) ----
const EXPLORERS = [
  { k: 'cpu', name: 'CPU-3D', url: 'CPU-3D/', part: 'Intel Core i5-1135G7 · Tiger Lake', short: 'i5-1135G7', tag: 'CPU',
    status: 'Complete', done: true,
    q: 'How does one instruction travel from the package, through the cache and pipeline, down to a FinFET switching?',
    levels: ['Package', 'Die', 'Core', 'Pipeline', 'Logic', 'Transistor'], extra: '<b>➜ Instruction journey</b> · Tour' },
  { k: 'ram', name: 'RAM-3D', url: 'RAM-3D/', part: 'DDR4 SO-DIMM · 8 GB', short: 'DDR4 8 GB', tag: 'RAM',
    status: 'Complete', done: true,
    q: 'Where, physically, does a byte live, and why must every capacitor be refreshed many times a second?',
    levels: ['Module', 'Package', 'Die', 'Bank', 'Subarray', 'Cell'], extra: '<b>➜ Address journey</b> · Tour' },
  { k: 'gpu', name: 'GPU-3D', url: 'GPU-3D/', part: 'NVIDIA GeForce MX330 · GP108', short: 'MX330', tag: 'GPU',
    status: 'Complete', done: true,
    q: 'How do 384 small cores share one program, and why does a warp wait for memory?',
    levels: ['Board', 'Package', 'Die', 'SM', 'Warp', 'CUDA core', 'Transistor'], extra: '<b>➜ Kernel journey</b> · Two GPUs · Tour' },
  { k: 'ssd', name: 'SSD-3D', url: 'SSD-3D/', part: 'Intel SSD 660p 512 GB · M.2 NVMe · QLC', short: '660p 512 GB', tag: 'SSD',
    status: 'Complete', done: true,
    q: 'How can trapped electrons in a floating gate hold four bits for years without power?',
    levels: ['Drive', 'Package', 'Die', 'Block', 'String', 'Cell', 'Controller'], extra: '<b>➜ Read a file</b> · Tour · Space notes' },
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
  const i = '1234'.indexOf(ev.key);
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
  stage.innerHTML = '<img src="hub/still.jpg" alt="The four parts lifted off a laptop board">';
}

function buildScene(THREE, OrbitControls) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  cam.position.set(3.8, 12, 18.5);
  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x0b1220, 1.3));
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

  // Motherboard corner: dark green PCB with traces drawn on a canvas
  const board = new THREE.Group(); board.rotation.y = -.35; scene.add(board);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640;
  const g = cv.getContext('2d');
  g.fillStyle = '#0f3b2c'; g.fillRect(0, 0, 1024, 640);
  g.strokeStyle = 'rgba(212,175,55,.35)'; g.lineWidth = 2;
  for (let i = 0; i < 46; i++) { const y = 60 + i * 11; g.beginPath(); g.moveTo(330, y); g.lineTo(520, y); g.lineTo(560, y - 40); g.lineTo(760, y - 40); g.stroke(); }
  for (let i = 0; i < 18; i++) { const x = 250 + i * 9; g.beginPath(); g.moveTo(x, 420); g.lineTo(x, 520); g.lineTo(x + 60, 580); g.stroke(); }
  for (let i = 0; i < 14; i++) { const y = 140 + i * 10; g.beginPath(); g.moveTo(820, y); g.lineTo(900, y); g.lineTo(930, y + 30); g.lineTo(990, y + 30); g.stroke(); }
  g.fillStyle = 'rgba(226,232,240,.45)'; g.font = '22px sans-serif'; g.fillText('ILLUSTRATIVE BOARD', 40, 610);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const side = M(0x0f3b2c);
  board.add(new THREE.Mesh(new THREE.BoxGeometry(16, .25, 10), [side, side, new THREE.MeshStandardMaterial({ map: tex, roughness: .55 }), side, side, side]));

  // What stays on the board when the parts are lifted
  box(3.0, .03, 2.0, pad, -3.2, .14, -.6, board);               // CPU footprint
  box(1.8, .03, 1.6, pad, 2.2, .14, -1.8, board);               // GPU footprint
  box(.9, .18, .7, black, 3.9, .2, -2.6, board);                // GDDR5 chips beside the GPU
  box(.9, .18, .7, black, 3.9, .2, -1.2, board);
  box(6.4, .5, .7, socket, -1.0, .38, 3.6, board);              // SO-DIMM socket
  box(2.2, .45, .6, socket, 5.6, .35, 2.4, board);              // M.2 socket
  box(.4, .2, .4, M(0x94a3b8, .3, .9), 5.6, .2, -1.4, board);   // M.2 standoff

  // The four liftable parts
  const parts = {}, pickables = [];
  const line = new THREE.LineDashedMaterial({ color: 0x7dd3fc, dashSize: .25, gapSize: .2, transparent: true, opacity: .55 });
  function part(k, home, lift, build) {
    const grp = new THREE.Group(); build(grp);
    grp.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.userData.k = k; pickables.push(o); } });
    const guide = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(home[0], .2, home[2]), new THREE.Vector3(home[0], home[1] + lift - .2, home[2])]), line);
    guide.computeLineDistances(); board.add(guide);
    board.add(grp);
    parts[k] = { grp, home: new THREE.Vector3(...home), lift, guide };
  }
  part('cpu', [-3.2, .23, -.6], 3.4, grp => {               // package substrate, compute die, I/O die, capacitors
    box(3.0, .2, 1.7, M(0x14532d), 0, 0, 0, grp);
    box(1.35, .12, 1.05, M(0x1f2937, .25, .5), -.55, .16, 0, grp);
    box(.75, .12, .75, M(0x1f2937, .25, .5), .75, .16, .1, grp);
    for (let i = 0; i < 8; i++) box(.12, .06, .08, M(0xa16207), -1.3 + i * .33, .13, -.72, grp);
  });
  part('gpu', [2.2, .22, -1.8], 2.4, grp => {               // package with bare die
    box(1.7, .18, 1.7, M(0x14532d), 0, 0, 0, grp);
    box(.85, .14, .85, M(0x111827, .2, .6), 0, .15, 0, grp);
  });
  part('ram', [-1.0, .9, 2.6], 1.9, grp => {                // SO-DIMM with four chips and gold contacts
    box(6.0, .1, 2.6, M(0x166534), 0, 0, 0, grp);
    for (let i = 0; i < 4; i++) box(1.0, .16, .95, black, -2.1 + i * 1.4, .13, -.25, grp);
    box(6.0, .11, .25, pad, 0, 0, 1.2, grp);
  });
  part('ssd', [5.6, .4, .1], 3.4, grp => {                  // M.2 2280 (shortened): controller, DRAM, NAND, contacts
    box(1.6, .08, 4.6, M(0x0f172a), 0, 0, 0, grp);
    box(.8, .1, .8, M(0x1f2937, .3, .4), 0, .09, 1.2, grp);
    box(.6, .1, .45, black, 0, .09, .25, grp);
    box(1.1, .12, 1.3, black, 0, .1, -1.0, grp);
    box(1.6, .09, .25, pad, 0, 0, 2.2, grp);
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
        p.grp.traverse(o => { if (o.isMesh) o.material.emissive.set(pk === k ? 0x0c4a6e : 0x000000); });
      stage.classList.toggle('hover', !!k);
      request();
    },
    lift(to) { target = to; last = 0; request(); },
  };
}
