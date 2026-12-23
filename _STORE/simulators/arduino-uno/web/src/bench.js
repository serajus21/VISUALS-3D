// bench.js — the Bench (Phase 3b): the Uno in three dimensions on a workbench, built from Arduino's board file
// (bench_data.js) and from the makers' drawings (bodies.js), worked with real tools in the manner of Serajus's ESP32
// test bench (D50): every part can be heated off, carried about the table, turned, flipped, set back on its footprint
// and soldered again. It is the same running board as the Codespace's: the LEDs glow with the currents the circuit
// solver computes, a part is in the circuit only while it is soldered in place, and the multimeter's reading is a
// solve of the board with the meter connected (D49).
//
// Coordinates: millimetres, z up. The board is drawn in its CAD frame (x right, y away from the viewer) inside a group
// that can be carried anywhere on the table; the anti-static mat's top is z = 0.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BENCH } from './bench_data.js';
import { BOARD } from './board_data.js';
import { BODIES, PCB, LED_COLOR } from './bodies.js';
import { unlock, sfx, toolLoop, isOn, setOn, beep } from './sound.js';

const T = PCB.thickness;
const deg = Math.PI / 180;

// ---- materials ----------------------------------------------------------------------------------------------
function materials() {
  const std = (color, roughness, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  return {
    mask: std(0x00636b, 0.38), edge: std(0xcdbf8a, 0.85), track: std(0x0b7880, 0.36),
    tin: std(0xd6d8d3, 0.26, 0.9), gold: std(0xd8b25a, 0.25, 0.95), steel: std(0xc3c8cc, 0.3, 0.92),
    alu: std(0xd9dde0, 0.22, 0.85), black: std(0x18191b, 0.55), plastic: std(0x232527, 0.6), white: std(0xe8e8e2, 0.5),
    silk: new THREE.MeshBasicMaterial({ color: 0xf4f7f6 }), hole: std(0x0b0c0d, 0.9),
    desk: std(0x2d3a3c, 0.92), ghost: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false }),
    probeRed: std(0xc62b22, 0.4), probeBlack: std(0x111213, 0.4), tip: std(0xcfd3d6, 0.2, 0.95),
  };
}

// ---- the board outline, as one closed path -----------------------------------------------------------------
function outlinePoints() {
  const segs = BOARD.outline.map((s) => ({ ...s }));
  const near = (a, b) => Math.abs(a - b) < 1e-3;
  const pts = [];
  let cur = segs.shift();
  pts.push([cur.x1, cur.y1]);
  for (;;) {
    if (cur.curve) {                                    // an arc through 'curve' degrees, counter-clockwise if positive
      const a = cur.curve * deg, c = Math.hypot(cur.x2 - cur.x1, cur.y2 - cur.y1), r = c / (2 * Math.sin(Math.abs(a) / 2));
      const mx = (cur.x1 + cur.x2) / 2, my = (cur.y1 + cur.y2) / 2, d = Math.sqrt(Math.max(0, r * r - c * c / 4));
      const nx = -(cur.y2 - cur.y1) / c, ny = (cur.x2 - cur.x1) / c, s = a > 0 ? 1 : -1;
      const cx = mx + s * nx * d, cy = my + s * ny * d, a0 = Math.atan2(cur.y1 - cy, cur.x1 - cx);
      for (let i = 1; i <= 8; i++) pts.push([cx + r * Math.cos(a0 + a * i / 8), cy + r * Math.sin(a0 + a * i / 8)]);
    } else pts.push([cur.x2, cur.y2]);
    const i = segs.findIndex((s) => (near(s.x1, cur.x2) && near(s.y1, cur.y2)) || (near(s.x2, cur.x2) && near(s.y2, cur.y2)));
    if (i < 0) break;
    let s = segs.splice(i, 1)[0];
    if (!(near(s.x1, cur.x2) && near(s.y1, cur.y2))) s = { x1: s.x2, y1: s.y2, x2: s.x1, y2: s.y1, curve: -s.curve };
    cur = s;
  }
  return pts;
}

// a flat strip from (x1,y1) to (x2,y2), width w, at height z (for tracks and silkscreen)
function strip(x1, y1, x2, y2, w, z, h = 0.012) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const g = new THREE.BoxGeometry(len + w, w, h);
  g.rotateZ(Math.atan2(y2 - y1, x2 - x1));
  g.translate((x1 + x2) / 2, (y1 + y2) / 2, z + h / 2);
  return g;
}
function arcStrips(x1, y1, x2, y2, curve, w, z) {
  if (!curve) return [strip(x1, y1, x2, y2, w, z)];
  const a = curve * deg, c = Math.hypot(x2 - x1, y2 - y1), r = c / (2 * Math.sin(Math.abs(a) / 2));
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, d = Math.sqrt(Math.max(0, r * r - c * c / 4));
  const nx = -(y2 - y1) / c, ny = (x2 - x1) / c, s = a > 0 ? 1 : -1;
  const cx = mx + s * nx * d, cy = my + s * ny * d, a0 = Math.atan2(y1 - cy, x1 - cx);
  const out = [], n = Math.max(4, Math.ceil(Math.abs(curve) / 12));
  let px = x1, py = y1;
  for (let i = 1; i <= n; i++) {
    const qx = cx + r * Math.cos(a0 + a * i / n), qy = cy + r * Math.sin(a0 + a * i / n);
    out.push(strip(px, py, qx, qy, w, z)); px = qx; py = qy;
  }
  return out;
}

// text drawn into a texture, laid flat on the board
function textPlane(text, sizeMm, color = '#f4f7f6', bold = 600) {
  const px = 64, cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  ctx.font = `${bold} ${px}px Barlow, system-ui, sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + 8;
  cv.width = w; cv.height = px + 16;
  ctx.font = `${bold} ${px}px Barlow, system-ui, sans-serif`;
  ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.fillText(text, 4, cv.height / 2);
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
  const h = sizeMm * cv.height / px, mesh = new THREE.Mesh(new THREE.PlaneGeometry(h * cv.width / cv.height, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  mesh.userData.width = h * cv.width / cv.height; mesh.userData.height = h;
  return mesh;
}

function glowTexture(color) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const ctx = cv.getContext('2d'), g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  const c = new THREE.Color(color);
  const rgb = `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`;
  g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.2, `rgba(${rgb},0.9)`); g.addColorStop(0.6, `rgba(${rgb},0.22)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---- the bodies ---------------------------------------------------------------------------------------------
// Each builder returns a THREE.Group in package coordinates (the part's own frame, as in the board file).
function box(L, W, H, mat, x = 0, y = 0, z0 = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(L, W, H), mat);
  m.position.set(x, y, z0 + H / 2);
  return m;
}

// the moulded epoxy of a chip: decap acid dissolves it (its size is the body's, from bodies.js)
function mould(mesh, L, W, H, z0) { mesh.userData.mould = { L, W, H, z0 }; return mesh; }

function buildBody(part, M, local) {
  const b = BODIES[part.pkg];
  const g = new THREE.Group();
  if (!b || b.kind === 'none') return g;
  const pads = local;                                  // pads in package coordinates
  // two-terminal parts lie along the line between their pads
  const along = () => {
    if (pads.length < 2) return 0;
    const dx = Math.abs(pads[0].x - pads[1].x), dy = Math.abs(pads[0].y - pads[1].y);
    return dy > dx ? 90 : 0;
  };
  switch (b.kind) {
    case 'chip': case 'chipcap': {
      const inner = new THREE.Group();
      const ends = b.ends !== false && !b.band && part.pkg !== 'L1812';
      if (ends) {
        const e = Math.min(0.35, b.L * 0.2);
        inner.add(box(b.L - 2 * e, b.W, b.H * 0.96, new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.5 })));
        inner.add(box(e, b.W, b.H, M.tin, -(b.L - e) / 2), box(e, b.W, b.H, M.tin, (b.L - e) / 2));
      } else {
        const mat = b.kind === 'chipcap' ? M.steel : new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.5 });
        inner.add(box(b.L, b.W, b.H, mat));
        if (part.pkg === 'L1812') inner.add(box(0.5, b.W * 1.01, b.H * 0.6, M.tin, -(b.L - 0.5) / 2), box(0.5, b.W * 1.01, b.H * 0.6, M.tin, (b.L - 0.5) / 2));
      }
      if (b.band) {                                    // the cathode band
        const c = pads.find((q) => q.n === 'C');
        const sx = c ? Math.sign(along() ? c.y : c.x) || -1 : -1;
        inner.add(box(Math.min(0.5, b.L * 0.12), b.W * 1.01, 0.02, new THREE.MeshStandardMaterial({ color: 0x9da3a6, roughness: 0.5 }),
          sx * b.L * 0.32, 0, b.H));
      }
      inner.rotation.z = along() * deg;
      g.add(inner);
      break;
    }
    case 'led': {
      const color = LED_COLOR[part.v] ?? LED_COLOR.YELLOW;
      const inner = new THREE.Group();
      inner.add(box(b.L, b.W, 0.3, M.white));
      inner.add(box(0.35, b.W, 0.32, M.tin, -(b.L - 0.35) / 2), box(0.35, b.W, 0.32, M.tin, (b.L - 0.35) / 2));
      const lens = new THREE.Mesh(new THREE.BoxGeometry(b.L - 0.7, b.W * 0.92, b.H - 0.3),
        new THREE.MeshStandardMaterial({ color, roughness: 0.15, transparent: true, opacity: 0.78, emissive: color, emissiveIntensity: 0 }));
      lens.position.z = 0.3 + (b.H - 0.3) / 2;
      inner.add(lens);
      inner.rotation.z = along() * deg;
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(color), transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, opacity: 0 }));
      glow.scale.set(7, 7, 1); glow.position.z = b.H + 0.2;
      g.add(inner, glow);
      g.userData.led = { lens, glow };
      break;
    }
    case 'gull': {
      g.add(mould(box(b.L, b.W, b.H - 0.1, M.black, 0, 0, 0.1), b.L, b.W, b.H - 0.1, 0.1));
      for (const q of pads) {                          // each lead from the body's edge down to its pad
        if (b.tab && q.n === '4') { g.add(box(3.0, 1.6, 0.25, M.tin, q.x, Math.sign(q.y) * (b.W / 2 + 0.6), 0.02)); continue; }
        const y0 = Math.sign(q.y) * b.W / 2, y1 = Math.sign(q.y) * b.span / 2, w = part.pkg === 'SOT223' ? 0.74 : part.pkg === 'MSOP08' ? 0.3 : 0.42;
        g.add(box(w, Math.abs(y1 - y0), 0.13, M.tin, q.x, (y0 + y1) / 2, 0.02));
      }
      const dot = new THREE.Mesh(new THREE.CircleGeometry(Math.min(b.L, b.W) * 0.08, 16), M.plastic);
      const p1 = pads.find((q) => q.n === '1');
      if (p1 && part.pkg !== 'SOT-23') { dot.position.set(p1.x * 0.75, Math.sign(p1.y) * b.W * 0.25, b.H + 0.002); g.add(dot); }
      break;
    }
    case 'qfn': {
      g.add(mould(box(b.L, b.W, b.H, M.black), b.L, b.W, b.H, 0));
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), M.plastic);
      const p1 = pads.find((q) => q.n === '1');
      dot.position.set(Math.sign(p1.x) * 1.8, Math.sign(p1.y) * 1.8, b.H + 0.002); g.add(dot);
      for (const q of pads) if (q.n !== '33') g.add(box(q.dx ?? 0.25, q.dy ?? 0.7, 0.04, M.tin, q.x, q.y, 0)).children;
      break;
    }
    case 'array': {
      g.add(box(b.L - 0.1, b.W - 0.5, b.H, M.black));
      for (const q of pads) g.add(box(0.42, 0.45, b.H * 0.9, M.tin, q.x, Math.sign(q.y) * (b.W / 2 - 0.2), 0));
      break;
    }
    case 'can': {
      g.add(box(b.base, b.base, 0.55, M.plastic));
      const can = new THREE.Mesh(new THREE.CylinderGeometry(b.D / 2, b.D / 2, b.H - 0.55, 40), M.alu);
      can.rotation.x = Math.PI / 2; can.position.z = 0.55 + (b.H - 0.55) / 2; g.add(can);
      const minus = pads.find((q) => q.n === '-');
      const moon = new THREE.Mesh(new THREE.CircleGeometry(b.D / 2 * 0.98, 32, Math.PI / 2, Math.PI), M.black);
      moon.position.z = b.H + 0.004;
      if (minus) moon.rotation.z = minus.x > 0 ? Math.PI : 0;
      g.add(moon);
      const vent = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 24), M.steel); vent.position.z = b.H + 0.006; g.add(vent);
      break;
    }
    case 'hc49': {
      const s = new THREE.Shape(), r = b.W / 2, l = b.L / 2 - r;
      s.absarc(l, 0, r, -Math.PI / 2, Math.PI / 2, false); s.absarc(-l, 0, r, Math.PI / 2, Math.PI * 1.5, false);
      const geo = new THREE.ExtrudeGeometry(s, { depth: b.H - 0.4, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 2 });
      const m = new THREE.Mesh(geo, M.steel); m.position.z = 0.25; g.add(m);
      g.add(box(b.L - 0.2, b.W - 0.2, 0.25, M.plastic));
      break;
    }
    case 'dip': {
      const sock = new THREE.Group();
      sock.add(box(b.L, b.W, 1.2, M.plastic, 0, 0, b.H - 1.2));
      for (const s of [-1, 1]) sock.add(box(b.L, 1.6, b.H - 1.2, M.plastic, 0, s * (b.W / 2 - 0.8), 0));
      for (const x of [-1, 1]) sock.add(box(1.4, b.W, b.H - 1.2, M.plastic, x * (b.L / 2 - 0.7), 0, 0));
      for (const q of pads) {                          // the contacts' openings
        const h = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), M.hole);
        h.position.set(q.x, q.y > 0 ? 3.81 : -3.81, b.H + 0.003); sock.add(h);
      }
      sock.userData.socket = true;
      g.add(sock);
      // the ATmega328P, seated in it
      const c = b.chip, chip = new THREE.Group();
      chip.add(mould(box(c.L, c.W, c.A2, M.black, 0, 0, b.H + c.A1), c.L, c.W, c.A2, b.H + c.A1));
      const notch = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.02, 24, 1, false, 0, Math.PI), M.plastic);
      const p1 = pads.find((q) => q.n === '1');
      notch.rotation.x = Math.PI / 2; notch.rotation.y = p1.x < 0 ? -Math.PI / 2 : Math.PI / 2;
      notch.position.set(Math.sign(p1.x) * (c.L / 2 - 0.02), 0, b.H + c.A1 + c.A2 + 0.005); chip.add(notch);
      for (const q of pads) {
        const y = q.y > 0 ? 1 : -1;
        chip.add(box(0.5, 0.25, 0.9, M.tin, q.x, y * (c.W / 2 + 0.12), b.H + c.A1 + 0.9));
        chip.add(box(0.46, 0.25, 1.4, M.tin, q.x, y * 3.81, b.H - 0.6));
      }
      const label = textPlane('ATMEGA328P-PU', 1.5, '#c9cdd0', 500);
      label.position.set(0, 0.4, b.H + c.A1 + c.A2 + 0.006); chip.add(label);
      chip.userData.chip = true;
      g.add(chip);
      g.userData.chip = chip;
      break;
    }
    case 'usb': {
      const y0 = b.cy;
      const shell = box(b.L, b.W, b.H - b.standoff, M.steel, 0, y0, b.standoff);
      g.add(shell);
      const mouthY = y0 - b.W / 2 - 0.01;              // the opening faces the board's edge (package -y)
      const mouth = new THREE.Mesh(new THREE.PlaneGeometry(8.45, 7.78), M.hole);
      mouth.rotation.x = Math.PI / 2; mouth.position.set(0, mouthY, b.standoff + 5.69); g.add(mouth);
      const tongue = box(5.6, 6, 3.18, M.white, 0, mouthY + 3.0, b.standoff + 4.1); g.add(tongue);
      g.userData.mouth = new THREE.Vector3(0, mouthY, b.standoff + 5.69);
      break;
    }
    case 'jack': {
      const yc = b.ymax - b.W / 2;
      g.add(box(b.L, b.W, b.H, M.black, b.cx, yc, 0));
      const hole = new THREE.Mesh(new THREE.CircleGeometry(b.hole / 2, 32), M.hole);
      hole.rotation.x = -Math.PI / 2; hole.position.set(b.cx, b.ymax + 0.01, b.barrel); g.add(hole);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(b.pin / 2, b.pin / 2, 8, 16), M.tin);
      pin.position.set(b.cx, b.ymax - 4, b.barrel); g.add(pin);
      g.userData.mouth = new THREE.Vector3(b.cx, b.ymax, b.barrel);
      break;
    }
    case 'switch': {
      g.add(box(b.L, b.W, 1.2, M.black));
      g.add(box(b.L - 0.2, b.W - 0.2, 0.15, M.steel, 0, 0, 1.2));
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(b.cap / 2 + 0.3, b.cap / 2 + 0.3, b.H - 1.35, 24), M.plastic);
      cap.rotation.x = Math.PI / 2; cap.position.z = 1.35 + (b.H - 1.35) / 2; g.add(cap);
      g.userData.cap = cap;
      break;
    }
    case 'socket': {
      const xs = pads.map((q) => q.x), len = 2.54 * pads.length + 0.51, cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      g.add(box(len, b.W, b.H, M.plastic, cx, 0, 0));
      for (const q of pads) {
        const h = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), M.hole);
        h.position.set(q.x, q.y, b.H + 0.003); g.add(h);
      }
      break;
    }
    case 'pins': {
      const xs = pads.map((q) => q.x), ys = pads.map((q) => q.y);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      g.add(box(Math.max(...xs) - Math.min(...xs) + 2.54, Math.max(...ys) - Math.min(...ys) + 2.54, b.base, M.plastic, cx, cy, 0));
      for (const q of pads) g.add(box(0.64, 0.64, b.base + b.post, M.gold, q.x, q.y, 0));
      break;
    }
  }
  return g;
}


// ---- the workbench -----------------------------------------------------------------------------------------
const LIFT = 8;                                        // mm: how high a part is held while it is carried
const SNAP = 6, SNAP_SHOW = 22;                        // mm: seating distance (at least), and where the outline appears
const MAT = { w: 440, d: 300, t: 2 }, TABLE = { w: 900, d: 600, t: 30 };

export const TOOLS = {
  hand: { name: 'Hand', key: '1' }, iron: { name: 'Soldering iron', key: '2' }, air: { name: 'Hot air', key: '3' },
  extractor: { name: 'IC extractor', key: '4' }, acid: { name: 'Decap acid', key: '5' }, meter: { name: 'Multimeter', key: '6' },
  loupe: { name: 'Magnifier', key: '7' },
};

// What each kind of part takes in real life, and how long the Bench asks the tool to be held. The seconds are
// chosen for play, not measured: a real joint takes as long as its copper and the iron's power make it take.
const RULES = {
  board: { how: 'The board itself: everything else comes off it.', hint: 'This is the bare board. Touch a part\'s joints instead.' },
  chip: { iron: 1.0, air: 1.4, how: 'Two end joints: heat each in turn with the iron, or use hot air and lift it with tweezers.',
    hint: 'Two end joints: the soldering iron or hot air.' },
  big2: { iron: 1.6, air: 1.8, how: 'Two wide end joints: a large iron tip on each in turn, or hot air.', hint: 'Use the soldering iron or hot air.' },
  led: { iron: 1.0, air: 1.4, polar: true, how: 'Two end joints: the iron on each in turn, or brief hot air (the clear lens dislikes heat).',
    hint: 'Two end joints: the soldering iron or hot air.' },
  resonator: { air: 1.6, how: 'Its three terminals are underneath the body: only hot air reaches them.',
    hint: 'Its terminals are underneath: use hot air.' },
  sot: { iron: 1.4, air: 1.6, acid: true, polar: true, how: 'Small legs on both sides: hot air, or an iron with a blob of fresh solder bridging every leg at once.',
    hint: 'Use hot air, or the soldering iron with plenty of solder.' },
  sot223: { iron: 2.8, air: 2.4, acid: true, polar: true, how: 'Its wide tab carries heat away into the copper: hot air, or a large iron tip.',
    hint: 'Use hot air, or the soldering iron.' },
  msop: { iron: 2.6, air: 2.0, acid: true, polar: true, how: 'Eight fine legs on two sides: hot air melts them all at once, or drag the iron along each side with flux.',
    hint: 'Use hot air, or the soldering iron dragged along each side.' },
  qfn: { air: 3.0, acid: true, polar: true, how: 'Its pads, and a large thermal pad, are underneath the body (QFN): only hot air reaches them.',
    hint: 'The pads are underneath the chip: only hot air reaches them.' },
  array: { iron: 2.2, air: 1.6, how: 'Eight small terminals on two sides: hot air, or an iron dragged along each side.',
    hint: 'Use hot air, or the soldering iron.' },
  can: { iron: 2.0, air: 2.2, polar: true, how: 'Two terminals under its plastic base: hot air, or the iron on each in turn while rocking it free.',
    hint: 'Use hot air, or the soldering iron.' },
  hc49: { iron: 1.8, how: 'Two leads through the board: heat each joint, clear it with a desoldering pump or braid, then pull.',
    hint: 'Through-hole leads: use the soldering iron.' },
  socket28: { iron: 4.0, polar: true, how: '28 pins through the board: clear each joint with the iron and a pump or braid. The Bench folds that into one long hold.',
    hint: 'Through-hole pins: use the soldering iron.' },
  usb: { iron: 3.0, polar: true, how: 'Four pins and two thick shell tabs through the board: a hot iron, with a pump or braid.',
    hint: 'Through-hole pins and tabs: use the soldering iron.' },
  jack: { iron: 3.0, polar: true, how: 'Three thick tabs through the board: a hot iron, a pump and patience.', hint: 'Through-hole tabs: use the soldering iron.' },
  switch: { iron: 1.4, air: 1.8, polar: true, how: 'Four small legs: an iron with a little fresh solder, or hot air.', hint: 'Use the soldering iron or hot air.' },
  header: { iron: 3.2, polar: true, how: 'One through-hole joint per contact: the iron with a pump or braid, one pin at a time.',
    hint: 'Through-hole pins: use the soldering iron.' },
  pins: { iron: 2.6, polar: true, how: 'Six through-hole pins: the iron with a pump or braid.', hint: 'Through-hole pins: use the soldering iron.' },
  dipchip: { extractor: 0.7, acid: true, polar: true, socketed: true,
    how: 'It sits in a socket, held by spring contacts, not solder: rock it out with an IC extractor, and press it back with pin 1 at the notch.',
    hint: 'The socket\'s springs hold it, not solder: use the IC extractor.' },
};
function ruleFor(p) {
  const b = BODIES[p.pkg] || {};
  switch (b.kind) {
    case 'chip': return ['SMB', 'L1812'].includes(p.pkg) ? RULES.big2 : RULES.chip;
    case 'led': return RULES.led;
    case 'chipcap': return RULES.resonator;
    case 'gull': return p.pkg === 'SOT223' ? RULES.sot223 : p.pkg === 'MSOP08' ? RULES.msop : RULES.sot;
    case 'qfn': return RULES.qfn;
    case 'array': return RULES.array;
    case 'can': return RULES.can;
    case 'hc49': return RULES.hc49;
    case 'dip': return RULES.socket28;
    case 'usb': return RULES.usb;
    case 'jack': return RULES.jack;
    case 'switch': return RULES.switch;
    case 'socket': return RULES.header;
    case 'pins': return RULES.pins;
  }
  return null;
}
const solderTools = (r) => ['iron', 'air'].filter((t) => r[t]);
const toolList = (ts) => ts.map((t) => TOOLS[t].name.toLowerCase()).join(' or ');

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// a cylinder, a cone or a capsule standing on z (three.js draws them along y)
const cyl = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg).rotateX(Math.PI / 2);

export function mountBench(host, hooks) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  } catch {
    host.innerHTML = '<p class="bench-msg">This browser cannot draw in 3D (WebGL is off or missing). The board still runs in the Codespace.</p>';
    return null;
  }
  const COARSE = matchMedia('(pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, COARSE ? 1.25 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.append(renderer.domElement);
  const el = renderer.domElement;
  el.tabIndex = 0;
  const M = materials();
  let need = true;                                     // draw only when something changed
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x191d1f);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  scene.add(new THREE.HemisphereLight(0xfff3e4, 0x2a2622, 0.55));
  const sun = new THREE.DirectionalLight(0xfff8ee, 2.2);
  sun.position.set(-140, -170, 360);
  sun.castShadow = true;
  sun.shadow.mapSize.set(COARSE ? 1024 : 2048, COARSE ? 1024 : 2048);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -300, right: 300, top: 230, bottom: -230, near: 50, far: 900 });
  scene.add(sun);

  // ---- the table and the anti-static mat ----
  const wood = canvasTex(1024, 680, (g, w, h) => {
    g.fillStyle = '#7d5634'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      const y = Math.random() * h, a = 0.04 + Math.random() * 0.09;
      g.strokeStyle = `rgba(${Math.random() < 0.5 ? '55,32,16' : '168,118,76'},${a})`;
      g.lineWidth = 1 + Math.random() * 4;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 48) g.lineTo(x, y + Math.sin(x * 0.009 + i) * 6);
      g.stroke();
    }
  });
  const edge = new THREE.MeshStandardMaterial({ color: 0x5e3e24, roughness: 0.8 });
  const table = new THREE.Mesh(new THREE.BoxGeometry(TABLE.w, TABLE.d, TABLE.t),
    [edge, edge, edge, edge, new THREE.MeshStandardMaterial({ map: wood, roughness: 0.72 }), edge]);
  table.position.z = -MAT.t - TABLE.t / 2; table.receiveShadow = true;
  table.userData.surface = -MAT.t;
  scene.add(table);
  const matTex = canvasTex(1760, 1200, (g, w, h) => {
    const s = w / MAT.w;
    g.fillStyle = '#26333b'; g.fillRect(0, 0, w, h);
    for (let x = 0; x <= MAT.w; x += 10) { g.strokeStyle = x % 50 ? 'rgba(150,190,205,.08)' : 'rgba(150,190,205,.2)'; g.lineWidth = x % 50 ? 1 : 2;
      g.beginPath(); g.moveTo(x * s, 0); g.lineTo(x * s, h); g.stroke(); }
    for (let y = 0; y <= MAT.d; y += 10) { g.strokeStyle = y % 50 ? 'rgba(150,190,205,.08)' : 'rgba(150,190,205,.2)'; g.lineWidth = y % 50 ? 1 : 2;
      g.beginPath(); g.moveTo(0, y * s); g.lineTo(w, y * s); g.stroke(); }
    g.fillStyle = 'rgba(170,205,215,.42)'; g.font = '600 26px system-ui, sans-serif';
    for (let x = 50; x < MAT.w; x += 50) g.fillText(x + ' mm', x * s + 6, 30);
    g.fillText('Anti-static work mat · 10 mm grid', 26, h - 26);
    g.fillStyle = '#c9a23a'; g.beginPath(); g.arc(w - 60, h - 60, 26, 0, Math.PI * 2); g.fill();          // the earth stud
    g.fillStyle = '#26333b'; g.beginPath(); g.arc(w - 60, h - 60, 10, 0, Math.PI * 2); g.fill();
  });
  const matSide = new THREE.MeshStandardMaterial({ color: 0x1b252b, roughness: 0.9 });
  const matMesh = new THREE.Mesh(new THREE.BoxGeometry(MAT.w, MAT.d, MAT.t),
    [matSide, matSide, matSide, matSide, new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.92 }), matSide]);
  matMesh.position.z = -MAT.t / 2; matMesh.receiveShadow = true; matMesh.userData.surface = 0;
  scene.add(matMesh);
  const surfaces = [matMesh, table];
  const surfaceAt = (x, y) => (Math.abs(x) <= MAT.w / 2 && Math.abs(y) <= MAT.d / 2 ? 0 : -MAT.t);
  const BOUND = { x: TABLE.w / 2 - 6, y: TABLE.d / 2 - 6 };

  // ---- the board and its parts: built afresh by build() ----
  const world = new THREE.Group();
  scene.add(world);
  let items = [], byId = {}, partItem = {}, padMeshes = [], boardIt = null, pcbMesh = null;
  const nets = {};
  const cable = { usb: null, jack: null };
  let usbIn = true, jackIn = false;
  let ledItems = {};
  let ledLevels = { ON: 0, L: 0, TX: 0, RX: 0 };

  function own(g, out = []) {                          // the meshes of an item, without the items seated on it
    for (const c of g.children) {
      if (c.userData.itemRoot || c.userData.cableRoot) continue;
      if (c.isMesh) out.push(c);
      own(c, out);
    }
    return out;
  }
  function localBox(it) {
    it.g.updateMatrixWorld(true);
    const inv = it.g.matrixWorld.clone().invert(), box = new THREE.Box3(), b = new THREE.Box3(), m4 = new THREE.Matrix4();
    for (const m of own(it.g)) {
      if (!m.geometry || m.userData.noBox) continue;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      box.union(b.copy(m.geometry.boundingBox).applyMatrix4(m4.multiplyMatrices(inv, m.matrixWorld)));
    }
    return box;
  }
  function mkItem(id, parent, g, extra) {
    g.userData.itemRoot = true; g.userData.id = id;
    const it = { id, parent, g, state: parent ? 'attached' : 'loose', goalZ: null, decapped: false, acidT: 0, ...extra };
    items.push(it); byId[id] = it;
    return it;
  }

  function build() {
    world.clear();
    items = []; byId = {}; partItem = {}; padMeshes = []; ledItems = {};
    for (const k of Object.keys(nets)) delete nets[k];
    const boardG = new THREE.Group();
    world.add(boardG);
    boardIt = mkItem('board', null, boardG, { name: 'Board', rule: RULES.board });

    // the board: soldermask over FR-4, with every drilled hole
    const shape = new THREE.Shape(outlinePoints().map(([x, y]) => new THREE.Vector2(x, y)));
    const drills = [...BOARD.holes.map((h) => [h.x, h.y, h.drill / 2])];
    for (const p of BENCH.parts) for (const q of p.pads) if (q.drill) drills.push([q.x, q.y, q.drill / 2]);
    for (const v of BENCH.vias) drills.push([v[0], v[1], v[2] / 2]);
    for (const [x, y, r] of drills) { const h = new THREE.Path(); h.absarc(x, y, r, 0, Math.PI * 2, true); shape.holes.push(h); }
    const pcbGeo = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false, curveSegments: 10 });
    pcbGeo.translate(0, 0, -T);
    pcbMesh = new THREE.Mesh(pcbGeo, [M.mask, M.edge]);
    pcbMesh.castShadow = pcbMesh.receiveShadow = true;
    boardG.add(pcbMesh);
    for (const h of BOARD.holes) {                     // brass standoffs under the mounting holes
      const s = new THREE.Mesh(cyl(2.4, 2.4, 3.5, 6), M.gold);
      s.position.set(h.x, h.y, -T - 1.75); s.castShadow = true; boardG.add(s);
    }
    const trackGeos = BENCH.tracks.map(([x1, y1, x2, y2, w]) => strip(x1, y1, x2, y2, w, 0.0, 0.018));
    boardG.add(new THREE.Mesh(mergeGeometries(trackGeos), M.track));
    const viaGeos = BENCH.vias.map(([x, y, d, dia]) => { const g = new THREE.RingGeometry(d / 2, (dia || d * 1.8) / 2, 16); g.translate(x, y, 0.03); return g; });
    boardG.add(new THREE.Mesh(mergeGeometries(viaGeos), M.tin));
    const silkGeos = BENCH.silk.map(([x1, y1, x2, y2, w]) => strip(x1, y1, x2, y2, Math.max(w, 0.15), 0.02, 0.01));

    for (const p of BENCH.parts) {
      const a = p.rot * deg, ca = Math.cos(a), sa = Math.sin(a);
      const local = p.pads.map((q) => ({ ...q, x: (q.x - p.x) * ca + (q.y - p.y) * sa, y: -(q.x - p.x) * sa + (q.y - p.y) * ca }));
      for (const q of p.pads) {                        // the pads stay on the board
        let geo;
        if (q.drill) {
          geo = q.shape === 'square' || q.shape === 'octagon'
            ? new THREE.RingGeometry(q.drill / 2, q.dia / 2 * (q.shape === 'square' ? Math.SQRT2 : 1.08), q.shape === 'square' ? 4 : 8)
            : new THREE.RingGeometry(q.drill / 2, q.dia / 2, 20);
          if (q.shape === 'square') geo.rotateZ(Math.PI / 4);
          if (q.shape === 'octagon') geo.rotateZ(Math.PI / 8);
          geo.rotateZ(q.rot * deg); geo.translate(q.x, q.y, 0.035);
        } else {
          geo = new THREE.BoxGeometry(q.dx, q.dy, 0.035); geo.rotateZ(q.rot * deg); geo.translate(q.x, q.y, 0.0175);
        }
        const m = new THREE.Mesh(geo, M.tin);
        m.userData = { pad: q.n, part: p.n, net: q.net };
        boardG.add(m); padMeshes.push(m);
        if (q.net) (nets[q.net] = nets[q.net] || []).push([p.n, q.n]);
      }
      const o = BENCH.outlines[p.pkg];
      if (o && BODIES[p.pkg]?.kind !== 'dip') for (const [x1, y1, x2, y2, w, c] of o.w) {
        const T2 = (x, y) => [p.x + x * ca - y * sa, p.y + x * sa + y * ca];
        const [X1, Y1] = T2(x1, y1), [X2, Y2] = T2(x2, y2);
        silkGeos.push(...arcStrips(X1, Y1, X2, Y2, c, Math.max(w, 0.12), 0.02));
      }
      const rule = ruleFor(p);
      if (!rule) continue;                             // copper only (a solder jumper, an unfitted header)
      const body = buildBody(p, M, local);
      const g = new THREE.Group();
      g.position.set(p.x, p.y, 0.035); g.rotation.z = a; g.add(body);
      boardG.add(g);
      const isDip = BODIES[p.pkg].kind === 'dip';
      const it = mkItem(isDip ? 'ZU4.socket' : p.n, 'board', g, { p, rule, cname: isDip ? null : p.n, name: isDip ? 'ZU4 socket' : p.n });
      partItem[p.n] = it;
      if (body.userData.led) ledItems[p.n] = body.userData.led;
      if (body.userData.cap) it.cap = body.userData.cap;
      if (body.userData.mouth) it.mouth = body.userData.mouth;
      if (isDip) {                                     // the ATmega328P is an item of its own, seated in the socket
        const chip = body.userData.chip;
        body.remove(chip);
        const cg = new THREE.Group(); cg.add(chip); g.add(cg);
        const ci = mkItem('ZU4', 'ZU4.socket', cg, { p, rule: RULES.dipchip, cname: 'ZU4', name: 'ZU4' });
        partItem.ZU4chip = ci;
      }
    }
    boardG.add(new THREE.Mesh(mergeGeometries(silkGeos), M.silk));
    for (const t of BENCH.texts) {
      if (!t.t.trim() || t.y >= BOARD.size[1] + 1) continue;
      const m = textPlane(t.t, t.size * 1.1);
      const a = t.rot * deg, w = m.userData.width, h = m.userData.height;
      m.position.set(t.x + Math.cos(a) * w / 2 - Math.sin(a) * h / 2, t.y + Math.sin(a) * w / 2 + Math.cos(a) * h / 2, 0.03);
      m.rotation.z = a;
      boardG.add(m);
    }
    for (const n of Object.keys(ledItems)) { const s = ledItems[n].glow; s.raycast = () => {}; s.userData.noBox = true; }

    // the cables: the USB lead and the adapter's plug, carried with the board
    cable.usb = makeCable(0x2b2e31, [12.0, 10.8, 22], 'usb');
    cable.jack = makeCable(0x1a1b1c, [9.5, 9.5, 20], 'jack');
    boardG.add(cable.usb, cable.jack);

    // every item turns and flips about its own middle
    for (const it of items) {
      const c = localBox(it).getCenter(new THREE.Vector3());
      for (const ch of it.g.children) ch.position.sub(c);
      it.g.position.add(c.applyQuaternion(it.g.quaternion));
    }
    for (const it of [...items].reverse()) {             // the innermost first: each mesh belongs to its own part
      it.home = { pos: it.g.position.clone(), quat: it.g.quaternion.clone() };
      it.size = localBox(it).getSize(new THREE.Vector3());
      it.g.traverse((m) => {
        if (!m.isMesh && !m.isSprite) return;
        if (m.userData.item === undefined) m.userData.item = it.id;
        if (it !== boardIt && m.isMesh) m.castShadow = true;
      });
    }
    // the board's pivot is its middle: put it in the middle of the mat
    boardG.position.set(0, 6, 0);
    settleAll(true);
    placeCables(true);
    applyLeds(true);
    updateCount();
    need = true;
  }

  function makeCable(color, [w, h, l], kind) {
    const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
    const plug = box(w, l, h, mat, 0, -l / 2, -h / 2); plug.castShadow = true;
    const boot = new THREE.Mesh(cyl(2.6, 3.4, 8, 16).rotateX(Math.PI / 2), mat); boot.position.set(0, -l - 4, 0);
    const lead = new THREE.Mesh(cyl(1.8, 1.8, 120, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color, roughness: 0.7 }));
    lead.position.set(0, -l - 68, 0); lead.castShadow = true;
    g.add(plug, boot, lead);
    g.traverse((m) => { if (m.isMesh) m.userData.cable = kind; });
    g.userData.cableRoot = true;
    return g;
  }
  // the plug sits in its connector's opening, pushed in or drawn back; the opening comes from the part's own frame
  function plugPose(it, inserted) {
    const m = it.mouth, out = it.p.pkg === 'PN61729' ? -1 : 1;     // USB opens towards package -y, the jack towards +y
    const body = it.g.children[0];
    const local = new THREE.Vector3(m.x, m.y + out * (inserted ? -7.5 : 16), m.z).add(body.position);
    const pos = local.applyQuaternion(it.home.quat).add(it.home.pos);
    const quat = it.home.quat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), out < 0 ? 0 : Math.PI));
    return { pos, quat };
  }
  function placeCables(instant) {
    for (const [kind, it, inn] of [['usb', partItem.X2, usbIn], ['jack', partItem.X1, jackIn]]) {
      const c = cable[kind];
      if (!c || !it) continue;
      c.visible = it.state === 'attached';
      const { pos, quat } = plugPose(it, inn);
      if (instant) { c.position.copy(pos); c.quaternion.copy(quat); } else tween(c, pos, quat, 260);
    }
    need = true;
  }

  // ---- tools that follow the pointer, and rest on the table when put down ----
  const toolGfx = {};
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x9a9da3, roughness: 0.3, metalness: 1, emissive: 0xff5a10, emissiveIntensity: 0 });
  const up = new THREE.Vector3(0, 0, 1);
  const lean = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(0.5, -0.38, 0.78).normalize());
  const lying = (dir) => new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(...dir).normalize());
  function toolMesh(parts, rest, follow = lean, lift = 0) {
    const g = new THREE.Group();
    for (const [geo, m, z] of parts) { const me = new THREE.Mesh(geo, m); me.position.z = z; me.castShadow = true; g.add(me); }
    g.position.copy(rest.pos); g.quaternion.copy(rest.quat);
    scene.add(g);
    return { g, rest, follow, lift };
  }
  const std = (color, r = 0.5, m = 0, x = {}) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...x });
  // the iron's stand and sponge, the acid's bottle: props on the table
  {
    const stand = new THREE.Group();
    stand.add(box(56, 38, 7, std(0x1d1f21, 0.6), 0, 0, 0));
    stand.add(box(30, 22, 5, std(0xd9b43a, 0.95), -8, 0, 7));                          // the wet sponge
    const coil = new THREE.Mesh(new THREE.TorusGeometry(7, 0.9, 8, 24), std(0xb8bcc0, 0.35, 1));
    coil.rotation.y = Math.PI / 2 + 0.6; coil.position.set(18, 0, 17); stand.add(coil);
    stand.position.set(-170, 108, 0);
    stand.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    scene.add(stand);
    const bottle = new THREE.Group();
    const glass = new THREE.Mesh(cyl(11, 11, 40, 28), std(0x6b3a12, 0.15, 0, { transparent: true, opacity: 0.85 }));
    glass.position.z = 20; bottle.add(glass);
    const neck = new THREE.Mesh(cyl(5, 9, 8, 20), glass.material); neck.position.z = 44; bottle.add(neck);
    const label = textPlane('HNO₃ fuming', 3.2, '#f3e7c8', 700);
    label.rotation.x = Math.PI / 2; label.position.set(0, -11.2, 22); bottle.add(label);
    bottle.position.set(40, 118, 0);
    bottle.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    scene.add(bottle);
  }
  toolGfx.iron = toolMesh([[cyl(0.9, 0.12, 7, 16), tipMat, 3.5], [cyl(1.4, 0.9, 28, 16), std(0xbfc3c8, 0.3, 1), 21],
    [cyl(4.6, 4.6, 10, 24), std(0x111111, 0.8), 40], [cyl(4.2, 3.2, 62, 24), std(0x2a5c8f, 0.5), 76]],
    { pos: new THREE.Vector3(-152, 108, 16.5), quat: lying([-1, 0, 0.42]) });
  toolGfx.air = toolMesh([[cyl(3, 2.4, 26, 24), std(0xc0c3c7, 0.35, 1), 13], [cyl(7, 5, 70, 24), std(0xe7e2d8, 0.55), 61]],
    { pos: new THREE.Vector3(-95, 92, 7.2), quat: lying([0, 1, 0]) }, lean, 5);
  toolGfx.extractor = toolMesh([[new THREE.BoxGeometry(0.8, 3, 14), std(0xb8bcc0, 0.3, 1), 7], [new THREE.BoxGeometry(0.8, 3, 14), std(0xb8bcc0, 0.3, 1), 7],
    [new THREE.BoxGeometry(10, 3, 1.2), std(0xb8bcc0, 0.3, 1), 14], [cyl(3.5, 3.5, 26, 16), std(0x2b2b2b, 0.7), 27]],
    { pos: new THREE.Vector3(-35, 96, 3.5), quat: lying([0, 1, 0]) }, lean, 0.6);
  { const [a, b] = toolGfx.extractor.g.children; a.position.x = -4.6; b.position.x = 4.6; }
  toolGfx.acid = toolMesh([[cyl(1.3, 0.35, 22, 16), std(0xfff0c0, 0.1, 0, { transparent: true, opacity: 0.55 }), 11],
    [new THREE.SphereGeometry(4.4, 20, 14), std(0xb3261e, 0.5), 26]],
    { pos: new THREE.Vector3(40, 118, 30), quat: new THREE.Quaternion() }, lying([0.25, -0.2, 1]), 3);
  {                                                    // the magnifier: a lens in a ring, on a handle
    const ring = new THREE.Mesh(new THREE.TorusGeometry(15, 1.6, 10, 40), std(0x222426, 0.5));
    const lens = new THREE.Mesh(new THREE.CircleGeometry(14.6, 40), new THREE.MeshBasicMaterial({ color: 0xbfe0ff,
      transparent: true, opacity: 0.07, depthWrite: false }));
    const handle = new THREE.Mesh(cyl(2.4, 2.8, 46, 16).rotateX(Math.PI / 2), std(0x7a4a26, 0.6));
    handle.position.set(0, -38, 0);
    const g = new THREE.Group(); g.add(ring, lens, handle);
    g.traverse((m) => { if (m.isMesh) m.castShadow = m !== lens; });
    const rest = { pos: new THREE.Vector3(100, 112, 1.7), quat: new THREE.Quaternion() };
    g.position.copy(rest.pos); scene.add(g);
    toolGfx.loupe = { g, rest, follow: lying([0, 0.18, 1]), lift: 30, off: new THREE.Vector3(26, 14, 0) };   // held beside the point, not over it
  }

  // ---- the multimeter: on the table, with its leads and probes ----
  const dmm = new THREE.Group();
  const lcdCanvas = document.createElement('canvas'); lcdCanvas.width = 320; lcdCanvas.height = 140;
  const lcdTex = new THREE.CanvasTexture(lcdCanvas); lcdTex.colorSpace = THREE.SRGBColorSpace; lcdTex.anisotropy = 4;
  const dial = new THREE.Group();
  const jacks = { red: new THREE.Vector3(14, -58, 33), black: new THREE.Vector3(-14, -58, 33) };
  {
    dmm.add(box(82, 156, 30, std(0xe0a92e, 0.75), 0, 0, 0));                           // the rubber holster
    dmm.add(box(70, 140, 2.6, std(0x24272a, 0.6), 0, 0, 30));                          // the face
    const lcd = new THREE.Mesh(new THREE.PlaneGeometry(60, 26), new THREE.MeshBasicMaterial({ map: lcdTex }));
    lcd.position.set(0, 44, 32.7); dmm.add(lcd);
    const knob = new THREE.Mesh(cyl(17, 17, 4, 40), std(0x111213, 0.55)); knob.position.z = 34.6; dial.add(knob);
    dial.add(box(4, 30, 1.4, std(0xdcdcdc, 0.5), 0, 0, 36.6));
    dial.position.set(0, -4, 0); dmm.add(dial);
    [['V⎓', -55], ['Ω', -18], ['diode', 18], ['beep', 55]].forEach(([t, a]) => {
      const m = textPlane(t, 3.2, '#e8e8e0', 600);
      m.position.set(Math.sin(a * deg) * 23, -4 + Math.cos(a * deg) * 23, 32.8); dmm.add(m);
    });
    for (const [k, v] of Object.entries(jacks)) {
      const j = new THREE.Mesh(cyl(3.6, 3.6, 1.4, 20), std(k === 'red' ? 0xc62b22 : 0x111213, 0.4)); j.position.set(v.x, v.y, 32.3); dmm.add(j);
      const h = new THREE.Mesh(new THREE.CircleGeometry(1.8, 16), M.hole); h.position.set(v.x, v.y, 33.05); dmm.add(h);
    }
    const lab = textPlane('COM        VΩ', 3, '#e8e8e0', 600); lab.position.set(0, -66, 32.8); dmm.add(lab);
    dmm.position.set(178, 4, 0); dmm.rotation.z = 0.12;
    dmm.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    scene.add(dmm);
  }
  function drawLcd(value = '- - - -', unit = '', mode = 0) {
    const g = lcdCanvas.getContext('2d'), w = lcdCanvas.width, h = lcdCanvas.height;
    g.fillStyle = '#b6c2a2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b2414'; g.textBaseline = 'alphabetic';
    g.font = '600 82px ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'right';
    g.fillText(value, w - 86, 104);
    g.font = '700 34px system-ui, sans-serif'; g.textAlign = 'left'; g.fillText(unit, w - 78, 104);
    g.font = '600 20px system-ui, sans-serif'; g.fillText(['DC V', 'Ω', 'DIODE', '•)))'][mode] || '', 12, 26);
    lcdTex.needsUpdate = true; need = true;
  }
  drawLcd();
  function probe(mat) {
    const g = new THREE.Group();
    const tip = new THREE.Mesh(cyl(0.35, 0.02, 4, 12), M.tip); tip.position.z = 2; g.add(tip);
    const grip = new THREE.Mesh(cyl(1.05, 0.8, 22, 16), mat); grip.position.z = 15; g.add(grip);
    const guard = new THREE.Mesh(cyl(1.7, 1.7, 0.8, 16), mat); guard.position.z = 4.6; g.add(guard);
    g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    scene.add(g);
    return g;
  }
  const probes = { red: probe(M.probeRed), black: probe(M.probeBlack) };
  const probeRest = {
    red: { pos: new THREE.Vector3(150, -112, 1.1), quat: lying([0.25, 1, 0]) },
    black: { pos: new THREE.Vector3(136, -116, 1.1), quat: lying([0.1, 1, 0]) },
  };
  for (const k of ['red', 'black']) { probes[k].position.copy(probeRest[k].pos); probes[k].quaternion.copy(probeRest[k].quat); }
  const leads = { red: new THREE.Mesh(new THREE.BufferGeometry(), M.probeRed), black: new THREE.Mesh(new THREE.BufferGeometry(), M.probeBlack) };
  for (const l of Object.values(leads)) { l.castShadow = true; scene.add(l); }
  const tail = new THREE.Vector3(0, 0, 27);
  function updateLeads() {
    dmm.updateMatrixWorld(true);
    for (const k of ['red', 'black']) {
      probes[k].updateMatrixWorld(true);
      const a = dmm.localToWorld(jacks[k].clone()), b = probes[k].localToWorld(tail.clone());
      const axis = up.clone().applyQuaternion(probes[k].getWorldQuaternion(new THREE.Quaternion()));
      const b2 = b.clone().addScaledVector(axis, 9), mid = a.clone().lerp(b2, 0.5);
      const sag = new THREE.Vector3(mid.x, mid.y - 10, Math.max(1.5, Math.min(a.z, b2.z) - 30));
      const curve = new THREE.CatmullRomCurve3([a, a.clone().add(new THREE.Vector3(0, -12, 4)), sag, b2, b], false, 'centripetal');
      leads[k].geometry.dispose();
      leads[k].geometry = new THREE.TubeGeometry(curve, 48, 0.9, 6, false);
    }
  }

  // ---- particles: smoke, acid fumes and drops, molten-solder flashes ----
  const puffTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const puffs = Array.from({ length: 30 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 }));
    s.visible = false; s.raycast = () => {}; scene.add(s); return { s, life: 0 };
  });
  function emitPuff(p, color) {
    const f = puffs.find((q) => q.life <= 0); if (!f) return;
    f.life = 1; f.s.material.color.set(color);
    f.s.position.copy(p).add(new THREE.Vector3((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 0.6)); f.s.visible = true;
  }
  const flashTex = glowTexture(0xffc56a);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  flash.raycast = () => {}; scene.add(flash);
  let flashLife = 0;
  function spark(p, color = 0xffc56a) { flash.material.color.set(color); flash.position.copy(p).add(new THREE.Vector3(0, 0, 1)); flashLife = 1; }
  const drops = Array.from({ length: 10 }, () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffe28a, roughness: 0.1,
      transparent: true, opacity: 0.85 }));
    m.visible = false; scene.add(m); return { m, life: 0, z0: 0, to: new THREE.Vector3() };
  });
  function emitDrop(from, to) {
    const d = drops.find((q) => q.life <= 0); if (!d) return;
    d.life = 1; d.m.position.copy(from); d.to.copy(to); d.z0 = from.z; d.m.visible = true;
  }
  const glow = new THREE.PointLight(0xff7a2a, 0, 40, 1.6);
  scene.add(glow);

  // ---- the camera ----
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 4000);
  camera.up.set(0, 0, 1);
  const views = { home: { pos: new THREE.Vector3(-10, -185, 175), target: new THREE.Vector3(-4, 0, 4) },
    table: { pos: new THREE.Vector3(0, -470, 560), target: new THREE.Vector3(0, 10, 0) } };
  camera.position.copy(views.home.pos);

  // ---- the overlays: a message line, the heating ring, the tool menu, the count ----
  const ov = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; d.hidden = true; host.append(d); return d; };
  const msgEl = ov('bx-msg'), countEl = ov('bx-count'), menuEl = ov('bx-menu');
  menuEl.setAttribute('role', 'menu');
  const ringEl = ov('bx-ring', '<svg viewBox="0 0 44 44" width="44" height="44"><circle cx="22" cy="22" r="20" stroke="rgba(0,0,0,.3)"/>' +
    '<circle class="arc" cx="22" cy="22" r="20" stroke="#ff7a2a" stroke-dasharray="125.6" stroke-dashoffset="125.6" transform="rotate(-90 22 22)"/></svg>');
  const arcEl = ringEl.querySelector('.arc');
  countEl.hidden = false;
  let msgTimer;
  function say(text) {
    msgEl.textContent = text; msgEl.hidden = false;
    clearTimeout(msgTimer); msgTimer = setTimeout(() => { msgEl.hidden = true; }, 4200);
    hooks.say?.(text);
  }

  // ---- state ----
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let tool = 'hand', active = false, selected = null, hover = null;
  let drag = null, heat = null, heatSound = null, press = null, pressing = false, cursor = null;
  const meter = { mode: 0, red: null, black: null, next: 'red' };
  const tweens = [];
  const pending = {}, circuit = {};                    // the circuit's view of each part, and the changes we asked for

  function tween(obj, pos, quat, ms, done) {
    for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].obj === obj) tweens.splice(i, 1);
    tweens.push({ obj, p0: obj.position.clone(), q0: obj.quaternion.clone(), pos: pos.clone(), quat: quat.clone(), t0: performance.now(), ms, done });
    need = true;
  }
  const chainAttached = (it) => { for (let x = it; x.parent; x = byId[x.parent]) if (x.state !== 'attached') return false; return true; };
  const rootOf = (it) => { while (it.state === 'attached' && it.parent) it = byId[it.parent]; return it; };
  const within = (a, b) => { for (let x = a; x; x = x.parent ? byId[x.parent] : null) if (x === b) return true; return false; };
  const isShown = (m) => { for (let o = m; o; o = o.parent) if (!o.visible) return false; return true; };

  function cast(ev) {
    const r = el.getBoundingClientRect();
    ptr.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    for (const h of ray.intersectObjects([world, ...surfaces], true)) {
      if (!isShown(h.object)) continue;
      if (drag && within(byId[h.object.userData.item] || {}, drag.root)) continue;
      return h;
    }
    return null;
  }
  // which item a hit belongs to: a pad stands for its part (touching a joint heats the part soldered there)
  function itemOf(h, forHeat) {
    if (!h) return null;
    const ud = h.object.userData;
    if (forHeat && ud.pad !== undefined) {
      if (ud.part === 'ZU4') return byId['ZU4.socket'];
      return partItem[ud.part] || boardIt;
    }
    return ud.item !== undefined ? byId[ud.item] : null;
  }
  function stateText(it) {
    if (it === boardIt) return 'On the bench';
    let s;
    if (it.state === 'loose') s = 'Loose on the bench: carry it with the Hand';
    else if (it.state === 'seated') s = `Seated, not soldered (no reliable contact yet): solder it with the ${toolList(solderTools(it.rule))}`;
    else if (!chainAttached(it)) s = it.rule.socketed ? 'In its socket, but the socket is off the board' : 'On a part that is off the board';
    else s = it.rule.socketed ? 'Seated in its socket' : 'Soldered in place';
    return it.decapped ? s + ' · decapped' : s;
  }
  function info(it, sub) {
    if (!it || it === boardIt) return { name: 'Board', value: 'UNO Rev3e', pkg: 'PCB, 4 layers of copper drawn as the top one', src: PCB.src, pid: PCB.pid,
      typical: PCB.typical, present: true, pads: [], mech: true, how: RULES.board.how, state: 'On the bench' };
    const p = it.p, b = BODIES[p.pkg] || {};
    const what = sub === 'die' ? 'The silicon die: the circuit itself. Drawn at an illustrative size, not measured.'
      : sub === 'wires' ? 'Bond wires, finer than a hair, joining the die to the leads. Drawn illustratively.'
      : it.id === 'ZU4.socket' ? 'DIP-28 socket: 28 spring contacts that hold the ATmega328P without solder.' : undefined;
    return { name: it.cname || p.n, label: it.name, what, value: p.v, pkg: p.pkg, src: b.src || '', pid: b.pid || '', typical: !!b.typical,
      present: chainAttached(it), mech: !it.cname, how: it.rule.how, state: stateText(it),
      pads: p.pads.map((q) => [q.n, q.net]) };
  }
  function updateCount() {
    const parts = items.filter((i) => i !== boardIt);
    const off = parts.filter((i) => i.state === 'loose').length, seated = parts.filter((i) => i.state === 'seated').length;
    countEl.textContent = !off && !seated ? 'Every part in place' : `${off} off the board` + (seated ? ` · ${seated} seated, not soldered` : '');
  }

  // ---- the circuit follows the bench: a part is in it only while it, and what it sits on, are fixed in place ----
  function syncCircuit() {
    for (const it of items) {
      if (!it.cname || !hooks.removable?.(it.cname)) continue;
      const want = chainAttached(it), now = pending[it.cname] ?? circuit[it.cname] ?? true;
      if (want !== now) { pending[it.cname] = want; hooks.setPart?.(it.cname, want); }
    }
  }

  // ---- physics-lite: loose things rest on the mat, the table, or each other ----
  const down = new THREE.Vector3(0, 0, -1), rc = new THREE.Raycaster();
  function settleAll(instant) {
    const loose = items.filter((i) => i.state === 'loose' && (!drag || drag.root !== i));
    world.updateMatrixWorld(true);
    const boxes = new Map(loose.map((i) => [i, new THREE.Box3().setFromObject(i.g)]));
    loose.sort((a, b) => boxes.get(a).min.z - boxes.get(b).min.z);
    const placed = [];
    for (const it of loose) {
      const b = boxes.get(it);
      let s = surfaceAt((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2);
      if (placed.length) {
        const targets = placed.map((p) => p.g);
        for (const fx of [0.1, 0.5, 0.9]) for (const fy of [0.1, 0.5, 0.9]) {
          rc.set(new THREE.Vector3(b.min.x + (b.max.x - b.min.x) * fx, b.min.y + (b.max.y - b.min.y) * fy, b.max.z + 40), down); rc.far = 600;
          const h = rc.intersectObjects(targets, true).find((q) => isShown(q.object) && !q.object.isSprite);
          if (h) s = Math.max(s, h.point.z);
        }
      }
      const dz = s - b.min.z;
      it.goalZ = it.g.position.z + dz;
      if (instant) it.g.position.z = it.goalZ;
      b.min.z += dz; b.max.z += dz;
      it.g.updateMatrixWorld(true);
      placed.push(it);
    }
    need = true;
  }
  // the height of whatever lies under a point (the carried thing itself left out)
  function groundAt(x, y, skip) {
    rc.set(new THREE.Vector3(x, y, 400), down); rc.far = 800;
    for (const h of rc.intersectObjects([world, ...surfaces], true)) {
      if (!isShown(h.object) || h.object.isSprite) continue;
      const it = byId[h.object.userData.item];
      if (skip && it && within(it, skip)) continue;
      return h.point.z;
    }
    return surfaceAt(x, y);
  }
  function clampInside(it) {
    it.g.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(it.g);
    let dx = 0, dy = 0;
    if (b.min.x < -BOUND.x) dx = -BOUND.x - b.min.x; else if (b.max.x > BOUND.x) dx = BOUND.x - b.max.x;
    if (b.min.y < -BOUND.y) dy = -BOUND.y - b.min.y; else if (b.max.y > BOUND.y) dy = BOUND.y - b.max.y;
    it.g.position.x += dx; it.g.position.y += dy;
  }

  // ---- the outline that shows where a carried part belongs ----
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0x4fc3c9, transparent: true, opacity: 0.25, depthWrite: false });
  const ghostEdge = new THREE.LineBasicMaterial({ color: 0x7fe3e8, transparent: true, opacity: 0.9 });
  const ghost = new THREE.Group(); ghost.visible = false; scene.add(ghost);
  function homeWorld(it) {
    const parent = byId[it.parent];
    parent.g.updateMatrixWorld(true);
    return { pos: parent.g.localToWorld(it.home.pos.clone()), quat: parent.g.getWorldQuaternion(new THREE.Quaternion()).multiply(it.home.quat), parent };
  }
  function canSeat(it) {
    if (!it.parent) return null;
    const parent = byId[it.parent];
    return parent && !within(parent, it) ? parent : null;
  }
  function centreOf(it) { it.g.updateMatrixWorld(true); return new THREE.Box3().setFromObject(it.g).getCenter(new THREE.Vector3()); }
  function showGhost(it) {
    if (!canSeat(it)) { hideGhost(); return; }
    const { pos, quat } = homeWorld(it), here = centreOf(it);
    const d = Math.hypot(here.x - pos.x, here.y - pos.y);
    if (d > SNAP_SHOW) { hideGhost(); return; }
    if (ghost.userData.id !== it.id) {
      ghost.clear();
      const geo = new THREE.BoxGeometry(it.size.x + 0.4, it.size.y + 0.4, it.size.z + 0.4);
      ghost.add(new THREE.Mesh(geo, ghostMat), new THREE.LineSegments(new THREE.EdgesGeometry(geo), ghostEdge));
      ghost.userData.id = it.id;
    }
    ghost.position.copy(pos); ghost.quaternion.copy(quat);
    ghostMat.opacity = d < snapOf(it) ? 0.45 : 0.18;
    ghost.visible = true;
  }
  const snapOf = (it) => Math.max(SNAP, 0.3 * Math.max(it.size.x, it.size.y));
  function hideGhost() { if (ghost.visible) { ghost.visible = false; need = true; } }
  // is it the right way up, and turned as its footprint wants?
  function fits(it) {
    const { quat } = homeWorld(it);
    const q = it.g.getWorldQuaternion(new THREE.Quaternion());
    const zNow = up.clone().applyQuaternion(q), zHome = up.clone().applyQuaternion(quat);
    if (zNow.dot(zHome) < 0.7) return 'It is upside down: flip it over (F) first.';
    const xNow = new THREE.Vector3(1, 0, 0).applyQuaternion(q), xHome = new THREE.Vector3(1, 0, 0).applyQuaternion(quat);
    const c = xNow.x * xHome.x + xNow.y * xHome.y;
    if (c > 0.7) return null;
    if (c < -0.7 && !it.rule.polar) return null;
    return it.rule.socketed ? 'Pin 1 must sit at the socket\'s notch: turn the chip (R) until the notches match.'
      : it.rule.polar ? 'It only fits one way round: turn it (R) to match its outline.' : 'Turn it (R) to lie along its pads.';
  }
  function trySeat(it) {
    const parent = canSeat(it);
    if (!parent) return false;
    const { pos } = homeWorld(it), here = centreOf(it);
    if (Math.hypot(here.x - pos.x, here.y - pos.y) > snapOf(it)) return false;
    const wrong = fits(it);
    if (wrong) { sfx.nope(); say(wrong); return false; }
    parent.g.attach(it.g);
    tween(it.g, it.home.pos, it.home.quat, 140);
    it.goalZ = null;
    selected = it;
    if (it.rule.socketed) {
      it.state = 'attached'; sfx.seat();
      say(`The ${it.id === 'ZU4' ? 'ATmega328P' : it.name} is pressed into its socket${chainAttached(it) ? ': it is in the circuit again' : ''}.`);
    } else {
      it.state = 'seated'; sfx.seat();
      say(`${it.name} is seated. Now solder it: ${toolList(solderTools(it.rule))}.`);
    }
    updateCount(); syncCircuit(); placeCables(false);
    return true;
  }

  // ---- taking off, soldering back, dissolving ----
  function blocker(it) {
    if (it.id === 'ZU4.socket' && byId.ZU4.parent === 'ZU4.socket' && byId.ZU4.state === 'attached')
      return 'The ATmega328P is still in the socket: lift it out with the IC extractor first.';
    if (it.id === 'X2' && usbIn) return 'Pull the USB cable out first (click its plug with the Hand).';
    if (it.id === 'X1' && jackIn) return 'Pull the adapter\'s plug out first (click it with the Hand).';
    return null;
  }
  function detach(it, how) {
    world.attach(it.g);
    it.state = 'loose';
    settleAll(true);
    it.g.position.z += how === 'pull' ? 6 : 2.5;     // a little hop, then it settles
    settleAll(false);
    if (how === 'pull') sfx.pull(); else sfx.melt();
    selected = it;
    say(how === 'pull' ? 'The ATmega328P is out of its socket. Take the Hand to carry it.'
      : `${it.name} is off the board${it.cname && hooks.removable?.(it.cname) ? ' and out of the circuit' : ''}. Take the Hand to carry it.`);
    updateCount(); syncCircuit(); placeCables(false);
  }
  function resolder(it) {
    it.state = 'attached';
    sfx.melt();
    const left = items.filter((i) => i !== boardIt && i.state !== 'attached').length;
    say(`${it.name} is soldered back${chainAttached(it) && it.cname && hooks.removable?.(it.cname) ? ' and in the circuit again' : ''}.` +
      (left ? '' : ' The board is whole again.'));
    updateCount(); syncCircuit(); placeCables(false);
  }
  const dieMat = new THREE.MeshStandardMaterial({ color: 0x4a4f7a, roughness: 0.15, metalness: 0.7, emissive: 0x10142a });
  const wireMat = new THREE.MeshStandardMaterial({ color: 0xe8c25a, roughness: 0.25, metalness: 1 });
  function mouldOf(it) { let m = null; it.g.traverse((o) => { if (o.userData.mould && !m) m = o; }); return m; }
  function decap(it) {
    const mesh = mouldOf(it);
    if (!mesh) return;
    const { L, W, H, z0 } = mesh.userData.mould, parent = mesh.parent, c = mesh.position.clone();
    mesh.visible = false;
    const t = Math.min(L, W) * 0.14, fh = H * 0.42;
    const add = (geo, mat, x, y, z, sub) => { const m = new THREE.Mesh(geo, mat); m.position.set(c.x + x, c.y + y, z); m.castShadow = true;
      m.userData.item = it.id; if (sub) m.userData.sub = sub; parent.add(m); return m; };
    add(new THREE.BoxGeometry(L, W, fh), M.black, 0, 0, z0 + fh / 2);
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(L, t, H), M.black, 0, s * (W - t) / 2, z0 + H / 2);
      add(new THREE.BoxGeometry(t, W - 2 * t, H), M.black, s * (L - t) / 2, 0, z0 + H / 2);
    }
    const dL = Math.min(L - 2 * t, W - 2 * t) * 0.55, dW = dL * 0.9;               // illustrative, not measured
    add(new THREE.BoxGeometry(dL, dW, 0.2), dieMat, 0, 0, z0 + fh + 0.1, 'die');
    const n = 10;
    for (let i = 0; i < n; i++) {                      // bond wires from the die's edge to the frame
      const side = i < n / 2 ? -1 : 1, k = (i % (n / 2)) / (n / 2 - 1) - 0.5;
      const a = new THREE.Vector3(k * dL * 0.8, side * dW / 2 * 0.85, z0 + fh + 0.2), b = new THREE.Vector3(k * (L - 2 * t) * 0.9, side * (W / 2 - t * 0.6), z0 + fh + 0.05);
      const mid = a.clone().lerp(b, 0.5); mid.z += 0.5;
      const geo = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 8, 0.03, 4, false);
      const m = add(geo, wireMat, 0, 0, 0, 'wires'); m.position.set(c.x, c.y, 0);
    }
    it.decapped = true;
    sfx.dissolve();
    say(`The epoxy is dissolved: the silicon die and its bond wires lie bare. Come close with the Magnifier. ` +
      `Fuming nitric acid is a fume-cupboard job, never a kitchen-table one.`);
    need = true;
  }

  // ---- the tool menu: right-click, or a long press on a touch screen ----
  const MENU = [
    ['tools', Object.keys(TOOLS).map((k) => [k, TOOLS[k].name])],
    ['part', [['turn', 'Turn (R)'], ['flip', 'Flip over (F)']]],
    ['view', [['home', 'My view'], ['table', 'Whole table']]],
    ['other', [['reset', 'Start over'], ['sound', 'Sound']]],
  ];
  let lpress = null;
  const touches = new Set();
  function cancelLongPress() { if (lpress) { clearTimeout(lpress.timer); lpress = null; } }
  function openMenu(x, y, it) {
    cancelLongPress();
    if (it) { const r = rootOf(it); if (r.state === 'loose') selected = r; }
    const canTurn = selected && selected.state === 'loose';
    let html = '<p class="mhead"></p>';
    for (const [group, entries] of MENU) {
      html += `<div class="mgroup ${group}">`;
      for (const [id, label] of entries) {
        if (group === 'tools') html += `<button type="button" role="menuitemradio" aria-checked="${tool === id}" data-mtool="${id}">${label}<kbd>${TOOLS[id].key}</kbd></button>`;
        else html += `<button type="button" role="menuitem" data-mact="${id}"${group === 'part' && !canTurn ? ' disabled' : ''}>${id === 'sound' ? (isOn() ? 'Sound on' : 'Muted') : label}</button>`;
      }
      html += '</div>';
    }
    menuEl.innerHTML = html;
    menuEl.querySelector('.mhead').textContent = it ? `${it === boardIt ? 'Board' : it.name} · ${stateText(it)}` : canTurn ? `Workbench · holding: ${selected.name}` : 'Workbench';
    menuEl.hidden = false;
    const r = host.getBoundingClientRect(), w = menuEl.offsetWidth, h = menuEl.offsetHeight;
    menuEl.style.left = Math.max(8, Math.min(x - r.left, r.width - w - 8)) + 'px';
    menuEl.style.top = Math.max(8, Math.min(y - r.top, r.height - h - 8)) + 'px';
    hooks.onHover?.(null);
    sfx.select();
    menuEl.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
  }
  function closeMenu() { if (!menuEl.hidden) { menuEl.hidden = true; el.focus({ preventScroll: true }); } }
  menuEl.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.mtool) { hooks.tool?.(b.dataset.mtool); sfx.select(); }
    else action(b.dataset.mact);
    closeMenu();
  });
  menuEl.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeMenu(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const bs = [...menuEl.querySelectorAll('button:not([disabled])')], i = bs.indexOf(document.activeElement);
    bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus(); e.preventDefault();
  });
  document.addEventListener('pointerdown', (e) => {
    if (menuEl.hidden || menuEl.contains(e.target)) return;
    closeMenu(); e.stopPropagation(); e.preventDefault();          // the press that closes the menu does nothing else
  }, true);

  function action(a) {
    unlock();
    if (a === 'turn') turn('z');
    else if (a === 'flip') turn('x');
    else if (a === 'home') goView(views.home);
    else if (a === 'table') goView(views.table);
    else if (a === 'reset') startOver();
    else if (a === 'sound') { setOn(!isOn()); if (isOn()) sfx.select(); else beep(false); hooks.sound?.(isOn()); }
  }
  function turn(axis) {
    const it = selected && selected.state === 'loose' ? selected : null;
    if (!it) { say('Pick up a loose part, or the board, with the Hand first; then turn it (R) or flip it over (F).'); return; }
    sfx.swish();
    if (axis === 'z') it.g.rotateOnWorldAxis(up, Math.PI / 2);
    else it.g.rotateOnWorldAxis(new THREE.Vector3(1, 0, 0), Math.PI);
    clampInside(it);
    settleAll(true);
    it.g.position.z += axis === 'z' ? 2 : 14;
    settleAll(false);
    need = true;
  }
  function startOver() {
    hideGhost(); ghost.userData.id = null;
    for (const t of tweens.splice(0)) t.done?.();
    clearProbes();
    build();
    selected = null; hooks.onSelect?.(null);
    syncCircuit();
    say('A fresh board on the bench: every part soldered in place.');
  }
  function goView(v) {
    const from = { p: camera.position.clone(), t: controls.target.clone() }, t0 = performance.now();
    const k = Math.max(1, 1.25 / camera.aspect);
    const to = v.pos.clone().sub(v.target).multiplyScalar(k).add(v.target);
    const step = () => {
      const s = 1 - Math.pow(1 - Math.min(1, (performance.now() - t0) / 600), 3);
      camera.position.lerpVectors(from.p, to, s); controls.target.lerpVectors(from.t, v.target, s); need = true;
      if (s < 1) requestAnimationFrame(step);
    };
    step();
  }
  function flyTo(target, size = 6) {
    const t = target.clone(), d = 16 + size * 1.6;
    goView({ pos: new THREE.Vector3(t.x, t.y - d * 0.55, t.z + d * 0.85), target: t });
  }

  // ---- the multimeter's probes ----
  function padCentre(m) {
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    return m.localToWorld(m.geometry.boundingBox.getCenter(new THREE.Vector3()));
  }
  function nearestPad(name, point) {
    let best = null, bd = 1e9;
    for (const m of padMeshes) {
      if (m.userData.part !== name) continue;
      const c = padCentre(m), d = Math.hypot(c.x - point.x, c.y - point.y);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }
  function placeProbe(which, pad) {
    const name = pad.userData.part;
    meter[which] = { part: name, pad: pad.userData.pad, net: pad.userData.net };
    const it = name === 'ZU4' ? byId.ZU4 : partItem[name];
    const atTop = it && chainAttached(it) && it.state === 'attached';
    const lift = !atTop ? 0.06 : name === 'ZU4' ? 5.2 : partItem[name]?.p.pkg?.startsWith('1X') ? 8.6 : partItem[name]?.p.pkg === '2X03' ? 8.4 : 0.06;
    const boardG = boardIt.g;
    boardG.updateMatrixWorld(true);
    const c = boardG.worldToLocal(padCentre(pad));
    c.z = pcbMesh.position.z + lift;
    boardG.attach(probes[which]);
    probes[which].position.copy(c);
    probes[which].rotation.set(-0.35, which === 'red' ? -0.22 : 0.22, 0);
    sfx.probe();
    meter.next = which === 'red' ? 'black' : 'red';
    need = true;
    hooks.onProbe?.({ ...meter });
  }
  function clearProbes() {
    meter.red = meter.black = null; meter.next = 'red';
    for (const k of ['red', 'black']) { scene.attach(probes[k]); tween(probes[k], probeRest[k].pos, probeRest[k].quat, 300); }
    beep(false);
    drawLcd('- - - -', '', meter.mode);
    hooks.onProbe?.({ ...meter });
  }

  // ---- the pointer ----
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  let rclick = null;
  el.addEventListener('pointerdown', (e) => {
    touches.add(e.pointerId);
    if (touches.size > 1) cancelLongPress();
    if (e.button === 2) rclick = { x: e.clientX, y: e.clientY, it: itemOf(cast(e)) };
  });
  el.addEventListener('pointerup', (e) => {
    touches.delete(e.pointerId);
    cancelLongPress();
    if (e.button === 2 && rclick && Math.hypot(e.clientX - rclick.x, e.clientY - rclick.y) < 6) openMenu(rclick.x, rclick.y, rclick.it);
    if (e.button === 2) rclick = null;
  });
  el.addEventListener('pointercancel', (e) => { touches.delete(e.pointerId); cancelLongPress(); });

  el.addEventListener('pointerdown', (e) => {
    unlock();
    if (e.button !== 0 || drag || heat) return;
    const h = cast(e), hitIt = itemOf(h);
    press = { x: e.clientX, y: e.clientY, h, it: hitIt, moved: false };
    if (e.pointerType !== 'mouse' && touches.size === 1 && (!hitIt || tool === 'hand')) {
      const x = e.clientX, y = e.clientY;
      lpress = { x, y, timer: setTimeout(() => {
        lpress = null;
        if (drag) { drag.root.g.position.copy(drag.pos0); hideGhost(); drag = null; }
        if (press) press.moved = true;
        try { navigator.vibrate?.(12); } catch { /* not allowed */ }
        openMenu(x, y, hitIt);
      }, 480) };
    }
    if (!h || !hitIt) return;                          // the table itself: the camera turns
    const ud = h.object.userData;
    if (tool === 'hand') {
      if (ud.cable) { press.cable = ud.cable; controls.enabled = false; return; }
      if (hitIt.id === 'RESET' && chainAttached(hitIt)) {
        pressing = true; controls.enabled = false;
        if (hitIt.cap) hitIt.cap.position.z -= 0.25;
        sfx.press(true); hooks.reset?.(true); need = true;
        return;
      }
      const root = rootOf(hitIt);
      controls.enabled = false;
      el.setPointerCapture(e.pointerId);
      drag = { root, plane: new THREE.Plane(up, -h.point.z), start: h.point.clone(), pos0: root.g.position.clone(), unseat: root.state === 'seated', lifted: false };
      selected = root;
      el.style.cursor = 'grabbing';
      return;
    }
    if (!['iron', 'air', 'acid', 'extractor'].includes(tool)) return;
    controls.enabled = false;
    el.setPointerCapture(e.pointerId);
    startHeat(e, h);
  });

  function startHeat(e, h) {
    let it = itemOf(h, true);
    if (tool === 'acid') it = itemOf(h);
    if (!it) return;
    if (tool === 'extractor' && it.id === 'ZU4.socket' && byId.ZU4.parent === 'ZU4.socket' && byId.ZU4.state === 'attached') it = byId.ZU4;
    const fail = (t) => { sfx.nope(); say(t); };
    if (it === boardIt) {
      if (tool === 'acid') return fail('Decap acid is for chips sealed in black epoxy. On bare board it would only eat the soldermask.');
      return fail(tool === 'extractor' ? 'The IC extractor grips a chip in its socket: the ATmega328P.' : 'Touch a part, or the pads it is soldered to.');
    }
    const r = it.rule;
    if (tool === 'acid') {
      if (!r.acid) return fail('Decap acid is for chips sealed in black epoxy. This part holds no die to uncover.');
      if (it.decapped) return fail('Already decapped: the die is bare.');
      heat = { it, mode: 'decap', t: it.acidT, need: 2.6, over: true, point: h.point.clone() };
    } else if (tool === 'extractor') {
      if (!r.extractor) return fail(it.id === 'ZU4.socket' ? 'The socket is soldered: the IC extractor lifts the chip out of it.' : 'The IC extractor is for a chip in a socket: the ATmega328P.');
      if (it.state !== 'attached') return fail('The chip is already out of its socket. Carry it with the Hand.');
      heat = { it, mode: 'extract', t: 0, need: r.extractor, over: true, point: h.point.clone() };
    } else {
      if (r.socketed) return fail(r.hint);
      if (!r[tool]) return fail(`The ${TOOLS[tool].name.toLowerCase()} will not do here. ${r.hint}`);
      if (it.state === 'loose') return fail(`${it.name} is already off the board. Carry it with the Hand.`);
      if (it.state === 'attached') {
        const b = blocker(it); if (b) return fail(b);
        heat = { it, mode: 'detach', t: 0, need: r[tool], over: true, point: h.point.clone() };
      } else heat = { it, mode: 'solder', t: 0, need: r[tool] * 0.8, over: true, point: h.point.clone() };
    }
    if (tool !== 'extractor') heatSound = toolLoop(tool);
    hooks.onHover?.(null);
    moveRing(e);
  }
  function moveRing(e) { const r = host.getBoundingClientRect(); ringEl.style.transform = `translate(${e.clientX - r.left - 22}px, ${e.clientY - r.top - 22}px)`; }
  function stopHeat(early) {
    if (!heat) return;
    if (early) {
      if (heat.mode === 'decap') { heat.it.acidT = heat.t; if (heat.t > 0.1) say('Partly dissolved: hold the acid on it a little longer.'); }
      else if (heat.mode === 'extract') { tween(heat.it.g, heat.it.home.pos, heat.it.home.quat, 120); say('Rock it a little longer: the socket\'s springs grip every pin.'); }
      else say(heat.t < 0.15 ? 'Press and hold: the solder needs a moment to melt.' : 'Released too soon: the solder set again.');
    }
    heat = null; ringEl.hidden = true; glow.intensity = 0; tipMat.emissiveIntensity = 0;
    if (heatSound) { heatSound.stop(); heatSound = null; }
    need = true;
  }

  el.addEventListener('pointermove', (e) => {
    if (lpress && Math.hypot(e.clientX - lpress.x, e.clientY - lpress.y) > 9) cancelLongPress();
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) press.moved = true;
    if (drag) {
      if (!press?.moved) return;
      const r = el.getBoundingClientRect();
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ptr, camera);
      if (!drag.lifted) {
        drag.lifted = true; sfx.pick();
        if (drag.unseat) { world.attach(drag.root.g); drag.root.state = 'loose'; drag.pos0 = drag.root.g.position.clone(); updateCount(); }
      }
      const p = new THREE.Vector3();
      if (ray.ray.intersectPlane(drag.plane, p)) {
        const g = drag.root.g;
        g.position.x = drag.pos0.x + p.x - drag.start.x; g.position.y = drag.pos0.y + p.y - drag.start.y;
        clampInside(drag.root);
        const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3());
        showGhost(drag.root);
        const lift = ghost.visible ? 2.5 : LIFT;          // lowered over its outline, so that it lines up by eye
        g.position.z += Math.max(groundAt(c.x, c.y, drag.root), surfaceAt(c.x, c.y)) + lift - b.min.z;   // held clear of what lies beneath
        need = true;
      }
      hooks.onHover?.(null);
      return;
    }
    const h = cast(e);
    cursor = h ? h.point.clone() : null;
    need = true;
    if (heat) {
      const it = tool === 'acid' ? itemOf(h) : itemOf(h, true);
      heat.over = !!it && (it === heat.it || within(it, heat.it) || (tool === 'extractor' && it.id === 'ZU4.socket'));
      if (h) heat.point.copy(h.point);
      moveRing(e);
      hooks.onHover?.(null);
      return;
    }
    if (e.buttons) return;
    const it = itemOf(h), ud = h?.object.userData;
    const label = !h || !it ? null : ud.cable ? (ud.cable === 'usb' ? 'USB cable: click to ' + (usbIn ? 'pull it out' : 'plug it in') : '9 V adapter: click to ' + (jackIn ? 'pull it out' : 'plug it in'))
      : tool === 'meter' && ud.pad !== undefined ? `${ud.part} pad ${ud.pad}${ud.net ? ' · ' + ud.net : ''}`
      : ud.pad !== undefined && tool !== 'hand' && tool !== 'loupe' ? `${ud.part} pad ${ud.pad}`
      : it === boardIt ? 'Board · drag it to move it' : `${it.name} · ${stateText(it)}`;
    if (label !== hover) { hover = label; }
    hooks.onHover?.(label, e);
    el.style.cursor = tool === 'hand' ? (it ? 'grab' : 'default') : 'crosshair';
  });

  function endPress(e) {
    if (pressing) {
      pressing = false;
      const it = byId.RESET; if (it?.cap) it.cap.position.z += 0.25;
      sfx.press(false); hooks.reset?.(false); need = true;
    }
    if (drag) {
      hideGhost();
      const { root, lifted } = drag;
      drag = null;
      if (lifted && root.state === 'loose' && trySeat(root)) { /* seated in its place */ }
      else if (lifted) { settleAll(false); sfx.drop(); }
      el.style.cursor = 'grab';
    }
    if (heat) stopHeat(true);
    if (press && !press.moved) click(press);
    press = null;
    controls.enabled = true;
  }
  el.addEventListener('pointerup', (e) => { if (e.button === 0) endPress(e); });
  el.addEventListener('pointercancel', endPress);
  el.addEventListener('pointerleave', () => { hooks.onHover?.(null); hover = null; });

  function click(pr) {
    const h = pr.h, it = pr.it, ud = h?.object.userData || {};
    if (tool === 'hand') {
      if (pr.cable) {
        const conn = pr.cable === 'usb' ? partItem.X2 : partItem.X1;
        if (!conn || conn.state !== 'attached') { sfx.nope(); say('That connector is off the board.'); return; }
        if (pr.cable === 'usb') hooks.usb?.(!usbIn); else hooks.jack?.(!jackIn);
        return;
      }
      if (!it) { selected = null; hooks.onSelect?.(null); return; }
      if (it.id === 'RESET' && chainAttached(it)) return;
      if (it.state === 'loose' && trySeat(it)) return;        // a part lying on its own place is pressed home
      selected = rootOf(it);
      hooks.onSelect?.(info(it, ud.sub));
      return;
    }
    if (tool === 'loupe') {
      if (!h) return;
      flyTo(h.point, it && it !== boardIt ? Math.max(it.size.x, it.size.y) : 30);
      if (it && it !== boardIt) hooks.onSelect?.(info(it, ud.sub));
      return;
    }
    if (tool === 'meter') {
      if (!h || !it) return;
      let pad = ud.pad !== undefined ? h.object : null;
      if (!pad && it !== boardIt) {
        const name = it.id === 'ZU4.socket' ? 'ZU4' : it.p.n;
        if (!chainAttached(it)) { sfx.nope(); say('The meter reads the board: put the probes on pads, pins or header sockets.'); return; }
        pad = nearestPad(name, h.point);
      }
      if (pad) placeProbe(meter.next, pad);
      else say('Put the probe on a pad, a pin or a header socket.');
    }
  }

  // ---- keys ----
  function onKey(e) {
    if (!active || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable="true"], .cm-editor')) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { closeMenu(); return; }
    const t = Object.keys(TOOLS).find((n) => TOOLS[n].key === k);
    if (t) { unlock(); hooks.tool?.(t); sfx.select(); e.preventDefault(); }
    else if (k === 'r') { action('turn'); e.preventDefault(); }
    else if (k === 'f') { action('flip'); e.preventDefault(); }
    else if (k === 'm') { action('sound'); e.preventDefault(); }
  }
  window.addEventListener('keydown', onKey);

  const controls = new OrbitControls(camera, el);     // created after our own handlers, so ours run first
  controls.target.copy(views.home.target);
  controls.enableDamping = true; controls.dampingFactor = 0.12;
  controls.minDistance = 10; controls.maxDistance = 1100; controls.maxPolarAngle = Math.PI * 0.47;
  controls.zoomToCursor = true;
  controls.addEventListener('change', () => { need = true; });

  // ---- drawing ----
  function applyLeds(force) {
    for (const [n, k] of Object.entries(ledLevels)) {
      const l = ledItems[n]; if (!l) continue;
      const lit = partItem[n] && chainAttached(partItem[n]) ? k : 0;
      if (!force && Math.abs((l.k ?? -1) - lit) < 0.01) continue;
      l.k = lit; l.lens.material.emissiveIntensity = lit * 2.4; l.glow.material.opacity = lit * 0.95; need = true;
    }
  }
  function resize() {
    const r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); need = true;
  }
  new ResizeObserver(resize).observe(host);

  let last = performance.now();
  const clock = { getDelta() { const n = performance.now(), d = (n - last) / 1000; last = n; return d; } };
  const tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3();
  function frame() {
    if (!active) return;
    requestAnimationFrame(frame);
    const real = Math.min(clock.getDelta(), 1), dt = Math.min(real, 0.05);
    let busy = false;
    if (heat) {
      busy = true;
      if (heat.over) heat.t += real;
      const k = Math.min(1, heat.t / heat.need), it = heat.it;
      ringEl.hidden = false;
      arcEl.style.strokeDashoffset = String(125.6 * (1 - k));
      arcEl.style.stroke = heat.mode === 'decap' ? '#e0c040' : heat.mode === 'extract' ? '#7fe3e8' : '#ff7a2a';
      if (tool === 'iron' || tool === 'air') {
        glow.position.copy(heat.point).add(new THREE.Vector3(0, 0, 2));
        glow.intensity = heat.over ? 30 + 80 * k : 10;
        if (tool === 'iron') tipMat.emissiveIntensity = 0.6 + 1.6 * k;
      }
      puffClock += dt;
      if (heat.over && (tool === 'iron' || tool === 'air') && puffClock > 0.07) { puffClock = 0; emitPuff(heat.point, 0xffffff); }
      if (heat.over && tool === 'acid' && puffClock > 0.11) {
        puffClock = 0; emitPuff(heat.point, 0xc8742a);                            // nitrogen dioxide is red-brown
        emitDrop(toolGfx.acid.g.localToWorld(new THREE.Vector3(0, 0, 0)), heat.point);
      }
      if (heat.mode === 'decap') {
        const m = mouldOf(it);
        if (m) { const { H, z0 } = m.userData.mould, s = 1 - 0.5 * k; m.scale.z = s; m.position.z = z0 + H * s / 2; }
      }
      if (heat.mode === 'extract') {                   // rocked out, a little more with each moment
        it.g.position.copy(it.home.pos); it.g.position.z += 1.6 * k;
        it.g.rotation.setFromQuaternion(it.home.quat); it.g.rotateY(Math.sin(heat.t * 26) * 0.03 * (1 - k));
      }
      if (heatSound) heatSound.tick(real, heat.over);
      if (heat.t >= heat.need) {
        const { mode, point } = heat;
        stopHeat(false);
        if (mode === 'decap') decap(it);
        else if (mode === 'extract') { it.g.quaternion.copy(it.home.quat); detach(it, 'pull'); }
        else { spark(point); mode === 'solder' ? resolder(it) : detach(it); }
      }
    }
    if (flashLife > 0) { flashLife -= dt * 3.5; const s = 4 + (1 - flashLife) * 6; flash.scale.set(s, s, 1); flash.material.opacity = Math.max(0, flashLife); busy = true; }
    for (const p of puffs) if (p.life > 0) {
      p.life -= dt * 0.8;
      p.s.position.z += dt * 9; p.s.position.x += dt * 1.5;
      const sc = 2 + (1 - p.life) * 7; p.s.scale.set(sc, sc, 1);
      p.s.material.opacity = Math.max(0, p.life) * 0.5;
      if (p.life <= 0) p.s.visible = false;
      busy = true;
    }
    for (const d of drops) if (d.life > 0) {
      d.life -= dt * 2.6;
      const k = 1 - Math.max(0, d.life);
      d.m.position.x += (d.to.x - d.m.position.x) * 0.25; d.m.position.y += (d.to.y - d.m.position.y) * 0.25;
      d.m.position.z = d.z0 + (d.to.z - d.z0) * k * k;
      if (d.life <= 0) d.m.visible = false;
      busy = true;
    }
    const now = performance.now();
    for (let i = tweens.length - 1; i >= 0; i--) {
      const t = tweens[i], k = Math.min(1, (now - t.t0) / t.ms), s = 1 - Math.pow(1 - k, 3);
      t.obj.position.lerpVectors(t.p0, t.pos, s); t.obj.quaternion.slerpQuaternions(t.q0, t.quat, s);
      if (k >= 1) { tweens.splice(i, 1); t.done?.(); }
      busy = true;
    }
    for (const it of items) if (it.state === 'loose' && it.goalZ !== null && (!drag || drag.root !== it)) {
      const d = it.goalZ - it.g.position.z;
      if (Math.abs(d) > 0.005) { it.g.position.z += d * Math.min(1, real * 14); busy = true; } else it.g.position.z = it.goalZ;
    }
    // the tools: in the hand that follows the pointer, or back in their places on the table
    const a = 1 - Math.exp(-dt * 22);
    for (const [name, t] of Object.entries(toolGfx)) {
      const held = name === tool && cursor;
      if (held) { tmpP.copy(cursor); tmpP.z += t.lift; if (t.off) tmpP.add(t.off); tmpQ.copy(t.follow); }
      else if (name !== tool) { tmpP.copy(t.rest.pos); tmpQ.copy(t.rest.quat); }
      else continue;
      if (t.g.position.distanceToSquared(tmpP) > 1e-4 || t.g.quaternion.angleTo(tmpQ) > 1e-3) {
        t.g.position.lerp(tmpP, held ? Math.max(a, 0.5) : a * 0.5); t.g.quaternion.slerp(tmpQ, held ? Math.max(a, 0.5) : a * 0.5); busy = true;
      }
    }
    if (tool === 'meter' && !meter[meter.next] && cursor) {   // the next probe is in the hand
      const pr = probes[meter.next];
      if (pr.parent !== scene) scene.attach(pr);
      for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].obj === pr) tweens.splice(i, 1);
      tmpP.copy(cursor); tmpP.z += 1;
      tmpQ.setFromEuler(new THREE.Euler(-0.35, meter.next === 'red' ? -0.22 : 0.22, 0));
      pr.position.lerp(tmpP, Math.max(a, 0.5)); pr.quaternion.slerp(tmpQ, Math.max(a, 0.5)); busy = true;
    } else for (const k of ['red', 'black']) {
      if (!meter[k] && probes[k].parent === scene && !tweens.some((t) => t.obj === probes[k]) && probes[k].position.distanceToSquared(probeRest[k].pos) > 0.01)
        tween(probes[k], probeRest[k].pos, probeRest[k].quat, 320);
    }
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -TABLE.w / 2, TABLE.w / 2);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, -TABLE.d / 2, TABLE.d / 2);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -5, 60);
    if (controls.update()) busy = true;
    if (!busy && !need) return;
    need = false;
    updateLeads();
    renderer.render(scene, camera);
  }
  let puffClock = 0;

  build();

  return {
    activate(on) {
      active = on;
      if (on) { resize(); need = true; clock.getDelta(); requestAnimationFrame(frame); } else { stopHeat(false); beep(false); }
    },
    setTool(t) {
      if (!TOOLS[t]) return;
      if (heat) stopHeat(true);
      tool = t; need = true;
      el.style.cursor = t === 'hand' ? 'grab' : 'crosshair';
    },
    resetView() { goView(views.home); },
    overview() { goView(views.table); },
    action,
    // LED currents in µA, brightness as in the Codespace (D41)
    setLeds(ua) {
      ['ON', 'L', 'TX', 'RX'].forEach((n, i) => { ledLevels[n] = Math.sqrt(Math.min(1, (ua[i] || 0) / 4000)); });
      applyLeds(false);
    },
    // the circuit's view: which parts are out of it (names from the circuit)
    setPresent(absent) {
      for (const it of items) {
        if (!it.cname) continue;
        const cp = !absent.has(it.cname);
        circuit[it.cname] = cp;
        if (pending[it.cname] !== undefined) { if (pending[it.cname] === cp) delete pending[it.cname]; continue; }
        if (chainAttached(it) === cp) continue;
        if (cp) {                                      // put back from the Codespace: it flies home, soldered
          for (let x = it; x.parent; x = byId[x.parent]) {
            if (x.state === 'attached') continue;
            byId[x.parent].g.attach(x.g); x.state = 'attached'; x.goalZ = null; tween(x.g, x.home.pos, x.home.quat, 420);
          }
        } else {                                       // taken off in the Codespace: it lies beside the board
          world.attach(it.g); it.state = 'loose';
          const b = new THREE.Box3().setFromObject(boardIt.g);
          it.g.position.set(Math.max(-MAT.w / 2 + 10, Math.min(MAT.w / 2 - 10, it.g.position.x)), b.min.y - 14 - Math.random() * 10, b.max.z + 10);
          settleAll(false);
        }
      }
      updateCount(); applyLeds(true); placeCables(false); need = true;
    },
    setPower(usb, jack) {
      const changed = usb !== usbIn || jack !== jackIn;
      usbIn = usb; jackIn = jack;
      if (changed && active) sfx.plug(usb || jack);
      placeCables(!active); need = true;
    },
    setMeterMode(m) {
      meter.mode = m;
      dial.rotation.z = -[-55, -18, 18, 55][m] * deg;
      if (active) sfx.dial();
      drawLcd('- - - -', '', m);
    },
    setMeterDisplay(value, unit, beeping) { drawLcd(value, unit, meter.mode); beep(!!beeping && active); },
    meterProbes() { return { red: meter.red, black: meter.black, next: meter.next }; },
    clearProbes,
    nextProbe(which) { meter.next = which; need = true; },
    focus(name) { const it = partItem[name] || byId[name]; if (it) flyTo(centreOf(it), Math.max(it.size.x, it.size.y)); },
    soundOn: () => isOn(),
    project([x, y, z]) { const c = new THREE.Vector3(x, y, z).project(camera), r = el.getBoundingClientRect();
      return { x: r.left + (c.x + 1) / 2 * r.width, y: r.top + (1 - c.y) / 2 * r.height }; },
    // where a pad, or a part, is on the screen (for the page's own tests)
    screenOf(part, pad) {
      let w;
      if (pad === undefined) { const it = byId[part] || partItem[part]; if (!it) return null; w = centreOf(it); }
      else { const m = padMeshes.find((q) => q.userData.part === part && q.userData.pad === pad); if (!m) return null; w = padCentre(m); }
      const c = w.project(camera), r = el.getBoundingClientRect();
      return { x: r.left + (c.x + 1) / 2 * r.width, y: r.top + (1 - c.y) / 2 * r.height };
    },
    box: (id) => { const b = new THREE.Box3().setFromObject(byId[id].g); return [b.min.toArray(), b.max.toArray(), byId[id].g.getWorldPosition(new THREE.Vector3()).toArray()]; },
    debug: () => ({ tool, items: items.map((i) => ({ id: i.id, state: i.state, chain: chainAttached(i), decapped: i.decapped,
      pos: i.g.getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2)),
      x: new THREE.Vector3(1, 0, 0).applyQuaternion(i.g.getWorldQuaternion(new THREE.Quaternion())).toArray().map((v) => +v.toFixed(2)),
      home: i.parent ? new THREE.Vector3(1, 0, 0).applyQuaternion(homeWorld(i).quat).toArray().map((v) => +v.toFixed(2)) : null,
      centre: centreOf(i).toArray(), homePos: i.parent ? homeWorld(i).pos.toArray() : null })), pending: { ...pending }, heat: !!heat, usbIn, jackIn }),
    nets,
  };
}
