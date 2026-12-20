// Level 2: the 1 Gb Mobile DDR die stacked on top. Four banks of cell arrays with their row decoders
// and sense amplifiers, a central strip of control logic and 16 data pads.
// Actions: one READ step by step (ACTIVATE, READ, burst, PRECHARGE), and the sleep modes that make it "mobile".
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces } from './common.js';
import { V, block } from './kit.js';
import { DRAM, MEM, MEM_MBS } from '../data/apl.js';
import { mmTexture } from '../util/textures.js';

const ROWS = 16384, COLS = 1024, BANKS = 4;   // Typical (Samsung 1 Gb x16 Mobile DDR datasheets)
const TCK = 7.5;                              // ns at 133 MHz (266 MT/s), derived

export const MDDRINFO = {
  levelInfo(level, s) {
    if (level !== 'mddr') return null;
    return {
      title: '1 Gb Mobile DDR die', subtitle: '128 MB · 16 bits wide · 4 banks · 1.8 V', badge: 'Typical',
      what: `The memory die from the top of the stack, opened out. Its area is almost all cell array, split into ${BANKS} banks. Each bank is a grid of ${ROWS.toLocaleString('en')} rows × ${COLS.toLocaleString('en')} columns of 16-bit words: ${BANKS} × ${ROWS.toLocaleString('en')} × ${COLS.toLocaleString('en')} × 16 = 1,073,741,824 bits. Along each bank run the row decoder (which picks a row) and the sense amplifiers (which read it); in the middle lie the control logic and the 16 data pads.`,
      why: 'Every bit is one transistor and one capacitor (1T1C), the cheapest memory cell there is; RAM-3D shows one up close. Banks exist so that the controller can open a row in one bank while another bank is still busy, hiding some of the waiting.',
      deeper: [
        'Press "One READ, step by step" to watch the controller open a row, read a column and stream 32 bytes out.',
        'Press "Sleep modes" to see what makes it Mobile DDR: refreshing only part of the array, adjusting refresh to temperature, or switching off altogether.',
        `Peak rate: ${MEM.mtps} million transfers a second × 2 bytes = ${MEM_MBS} MB/s (derived). Your laptop's DDR4 moves about 96 times more.`,
        'Row and column counts are those of Samsung\'s 1 Gb ×16 Mobile DDR parts (Typical); the floorplan is Illustrative.',
      ],
      facts: [['Capacity', '1 Gb = 128 MB'], ['Organisation', `${BANKS} banks × ${ROWS / 1024}K rows × 1K columns × 16 bits`], ['Supply (Standard)', '1.8 V'], ['Data rate', `${MEM.mtps} MT/s (Typical)`], ['Clock period', `${TCK} ns`], ['Refresh', 'every row once in 64 ms (Standard)']],
      hint: 'Click a bank or the control strip. Drag Explode to lift the banks apart.',
      actions: [['read', '▶ One READ, step by step'], ['sleep', '☾ Sleep modes (what makes it mobile)']],
      space: 'Each cell holds a few femtocoulombs; a heavy ion crossing the array can flip several neighbouring cells at once (a "multiple-bit upset"). Space memory spreads the bits of each word far apart on the die and adds error-correcting codes, so that one strike never hits two bits of the same word.',
    };
  },
  PARTS: {
    bank: (s, i) => ({ title: `Bank ${i}`, subtitle: `${ROWS.toLocaleString('en')} rows × ${COLS.toLocaleString('en')} columns × 16 bits = 32 MB`, badge: 'Typical', what: 'A grid of 1T1C cells. A row (word line) runs across it; reading opens a whole row of 16,384 bits into the sense amplifiers at once.', why: 'Opening a whole row is slow (tens of nanoseconds), but once open any column in it can be read quickly: programs that read neighbouring addresses go fast.', facts: [['Capacity', '256 Mb = 32 MB'], ['Row size', '1,024 × 16 bits = 2 KB']] }),
    rowdec: () => ({ title: 'Row decoder', badge: 'Illustrative', what: 'Takes the 14-bit row address and raises exactly one of 16,384 word lines.', why: 'Raising a word line switches on the access transistor of every cell in that row, connecting each capacitor to its bit line.', facts: [['Row address', '14 bits (A0–A13)']] }),
    sense: () => ({ title: 'Sense amplifiers', badge: 'Illustrative', what: 'One small amplifier per bit line. Each compares its bit line with a reference and drives it fully to 0 or 1.', why: 'A cell\'s charge shifts its bit line by only tens of millivolts; reading destroys it, so the amplifier also writes the value back (that is why a row must be "precharged" before the next).', facts: [] }),
    ctrl: () => ({ title: 'Control logic and data pads', badge: 'Illustrative', what: 'Decodes the commands (ACTIVATE, READ, WRITE, PRECHARGE, REFRESH), holds the mode registers, and drives the 16 data pins on both edges of the clock (double data rate).', why: 'All 128 MB pass through these 16 pins, which is why the bus width sets the bandwidth.', facts: [['Data pins', '16 (DQ0–DQ15)'], ['Transfers', '2 per clock (DDR)']] }),
  },
};

function bankTexture(w, d) {
  return mmTexture(w, d, 90, (ctx, W, H) => {
    ctx.fillStyle = '#3b4a6b'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(200,215,255,.16)'; ctx.lineWidth = 0.012;
    for (let k = 1; k < 48; k++) { ctx.beginPath(); ctx.moveTo(k * W / 48, 0); ctx.lineTo(k * W / 48, H); ctx.stroke(); }
    for (let k = 1; k < 32; k++) { ctx.beginPath(); ctx.moveTo(0, k * H / 32); ctx.lineTo(W, k * H / 32); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(200,215,255,.35)'; ctx.lineWidth = 0.03;
    for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(k * W / 4, 0); ctx.lineTo(k * W / 4, H); ctx.stroke(); }
  });
}

export function buildMddr(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.mddr || (state.mddr = { read: -1, sleep: 0 });

  const base = boxWithFaces(DRAM.x, 0.12, DRAM.z, MAT.silicon(), new THREE.MeshStandardMaterial({ color: 0x20283a, roughness: 0.4, metalness: 0.3 }), MAT.silicon());
  base.position.y = -0.06;
  group.add(base);

  const bw = (DRAM.x - 1.3) / 2, bd = (DRAM.z - 1.5) / 2, H = 0.12;
  const bankTops = [], bankPos = [];
  for (let i = 0; i < BANKS; i++) {
    const g = new THREE.Group();
    const top = MAT.textured(bankTexture(bw, bd), { roughness: 0.45 });
    const m = boxWithFaces(bw, H, bd, new THREE.MeshStandardMaterial({ color: 0x26314a }), top, MAT.silicon());
    m.position.y = H / 2;
    g.add(m);
    bankTops.push(top);
    const sx = i % 2 ? 1 : -1, sz = i < 2 ? -1 : 1;
    const x = sx * (bw / 2 + 0.55), z = sz * (bd / 2 + 0.55);
    g.position.set(x, 0, z); bankPos.push(g.position);
    add(g, { id: `bank${i}`, info: 'bank', extra: i, name: `Bank ${i}`, explode: V(sx * 0.9, 0.5, sz * 0.9), labelAnchor: V(-bw / 2, H, -bd / 2) });
    // row decoder strip on the inner side (x) and sense amplifiers on the inner side (z)
    const rd = block(0.3, H * 1.4, bd, '#0e9f9a', '', '');
    rd.position.set(x - sx * (bw / 2 + 0.2), H * 0.7, z);
    add(rd, { id: `rowdec${i}`, info: 'rowdec', name: 'Row decoder', label: i === 0, explode: V(sx * 0.9, 0.5, sz * 0.9) });
    const sa = block(bw, H * 1.4, 0.3, '#d97706', '', '');
    sa.position.set(x, H * 0.7, z - sz * (bd / 2 + 0.2));
    add(sa, { id: `sense${i}`, info: 'sense', name: 'Sense amplifiers', label: i === 0, explode: V(sx * 0.9, 0.5, sz * 0.9) });
  }
  // central control strip with 16 pads
  const ctrl = block(DRAM.x - 0.4, H, 0.42, '#475569', '', '');
  ctrl.position.set(0, H / 2, 0);
  add(ctrl, { id: 'ctrl', info: 'ctrl', name: 'Control logic and data pads', labelAnchor: V(DRAM.x / 2 - 1, H, 0), explode: V(0, 1.2, 0) });
  const padMat = new THREE.MeshStandardMaterial({ color: 0xe8c66a, metalness: 1, roughness: 0.3, emissive: 0x000000 });
  const pads = [];
  for (let i = 0; i < 16; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.14), padMat.clone());
    p.position.set(-3.2 + i * 0.43, H + 0.03, 0);
    ctrl.add(p); pads.push(p);
  }

  // The open row and column (shown during the READ), and data dots
  const rowBar = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.03, 0.06), new THREE.MeshBasicMaterial({ color: 0x5eead4 }));
  const colBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, bd), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  rowBar.visible = colBar.visible = false;
  group.add(rowBar, colBar);
  const dots = [];
  for (let i = 0; i < 16; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    d.visible = false; group.add(d); dots.push(d);
  }

  const STEPS = [
    { t: `The controller sends ACTIVATE with bank 1 and a 14-bit row address. The row decoder raises one word line (teal): all 16,384 cells of that row share their charge with their bit lines, and the sense amplifiers (amber) latch the whole row. Waiting time tRCD ≈ 3 clocks ≈ ${3 * TCK} ns.`, b: 'Typical' },
    { t: `READ with a 10-bit column address picks one 16-bit word in the open row (gold). After the CAS latency, about 3 clocks (${3 * TCK} ns), the first 16 bits appear on the data pins.`, b: 'Typical' },
    { t: `The burst: 16 transfers of 16 bits, two per clock (on the rising and the falling edge): 32 bytes, one CPU cache line, in 8 clocks = ${8 * TCK} ns.`, b: 'Typical' },
    { t: `PRECHARGE closes the row: the sense amplifiers have already written every value back (reading DRAM destroys it), and the bit lines return to half voltage, ready for another row. In all ≈ ${(14 * TCK).toFixed(0)} ns in the memory, ≈ 180 ns seen from the CPU (7-cpu.com) once the controller and bus are added.`, b: 'Typical' },
  ];
  const SLEEP = [
    null,
    { t: 'Self-refresh: the phone sleeps, the clock stops, and the memory refreshes itself, every row once in 64 ms, using its own timer. All four banks keep their data.', on: [1, 1, 1, 1] },
    { t: 'Partial-array self-refresh (PASR): the operating system tells the memory that only half (or a quarter) holds anything worth keeping. Only those banks are refreshed; the rest are let go, saving refresh power. Desktop DDR has nothing like it.', on: [1, 1, 0, 0] },
    { t: 'Temperature-compensated self-refresh: a cool cell leaks its charge more slowly, so at room temperature the refresh can run slower than the 64 ms needed at 85 °C. Deep power-down: everything is switched off and the contents are lost.', on: [0.5, 0.5, 0.5, 0.5] },
  ];
  let t = 0, vref = null;
  const paintSleep = () => {
    bankTops.forEach((m, i) => {
      const k = S.sleep ? SLEEP[S.sleep].on[i] : 1;
      m.color.setScalar(k ? 1 : 0.25);
      m.emissive.setHex(0x000000);
    });
  };
  paintSleep();

  const update = (dt, viewer) => {
    vref = viewer;
    t += dt;
    let moved = false;
    const b = bankPos[1];
    rowBar.visible = S.read >= 0 && S.read <= 2;
    colBar.visible = S.read === 1 || S.read === 2;
    if (rowBar.visible) { rowBar.position.set(b.x, 0.16 + b.y, b.z - bd * 0.15); moved = true; }
    if (colBar.visible) colBar.position.set(b.x + bw * 0.2, 0.17 + b.y, b.z);
    dots.forEach((d, i) => {
      d.visible = S.read === 2;
      if (!d.visible) return;
      const u = ((t * 0.8) + i / 16) % 1;
      const a = V(b.x + bw * 0.2, 0.2 + b.y, b.z - bd * 0.15), c = pads[i].getWorldPosition(new THREE.Vector3()).sub(group.position);
      d.position.lerpVectors(a, c, u);
    });
    if (S.read === 2) moved = true;
    if (S.sleep) {
      const on = SLEEP[S.sleep].on;
      bankTops.forEach((m, i) => { const k = 0.5 + 0.5 * Math.sin(t * 5 + i); m.emissive.setRGB(0, 0.12 * on[i] * k, 0.1 * on[i] * k); });
      moved = true;
    }
    pads.forEach((p) => p.material.emissive.setHex(S.read === 2 ? 0x6b4e00 : 0x000000));
    if (moved) viewer.invalidate();
    return moved;
  };

  const act = (id, ui) => {
    if (id === 'read') {
      S.sleep = 0; paintSleep();
      S.read = S.read + 1 >= STEPS.length ? -1 : S.read + 1;
      if (S.read >= 0) ui.caption(S.read + 1, STEPS.length, `${STEPS[S.read].t}  (press again for the next step)`, STEPS[S.read].b);
      else { ui.caption(0); ui.toast('READ finished.'); }
    }
    if (id === 'sleep') {
      S.read = -1;
      S.sleep = (S.sleep + 1) % SLEEP.length; paintSleep();
      if (S.sleep) ui.caption(S.sleep, SLEEP.length - 1, SLEEP[S.sleep].t, 'Standard');
      else { ui.caption(0); ui.toast('Awake again.'); }
    }
    vref?.invalidate();
  };

  return { key: 'mddr', group, parts, frameScale: 0.95, viewDir: V(0.3, 1.0, 0.8), initialExplode: 0.3, update, act, stop: () => {} };
}
