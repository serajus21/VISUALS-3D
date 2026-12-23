// Level 2: inside the SH1106, as tiles laid out after the block diagram in the Sino Wealth datasheet
// (simplified). "Follow one byte" sends the first column of the letter "A" from the I2C wire into
// display RAM page 0, column 2, and on to 8 pixels: the 2-column offset is drawn plainly.
// (Standard: SH1106 datasheet: 132 SEG + 64 COM, 132 x 64-bit RAM in 8 pages, internal DC-DC
// 6.4-9.0 V, 256-step contrast current, I2C address 0111 10 SA0.)
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { block, tube, along } from '../../shared/kit.js';
import { glyph } from '../../shared/font5x7.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildOledElectronics(state) {
  const group = new THREE.Group();
  const parts = [];
  const B = {};
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const blk = (id, x, z, w, d, color, text, sub, info, opts = {}) => {
    const m = block(w, 3, d, color, text, sub, opts); m.position.set(x, 1.5, z);
    add(m, { id, info, name: text, labelMinExplode: 2, ...opts.part });
    B[id] = m; return m;
  };
  const base = block(250, 1, 120, '#1b2230', '', ''); base.position.set(0, -0.5, 6);
  add(base, { id: 'chip', info: 'o2chip', name: 'SH1106 (a bare die on the glass ledge)', labelAnchor: V(-110, 0.5, -50) });

  blk('i2c', -96, -34, 40, 16, '#6d28d9', 'I2C interface', 'address 0111 10 SA0 = 0x3C', 'o2i2c');
  blk('ctl', -96, -8, 40, 14, '#7c3aed', 'Control-byte decoder', 'Co · D/C: command or data?', 'o2ctl');
  blk('cmd', -50, -34, 36, 14, '#9d174d', 'Command decoder', 'B0–B7 page · 0x/1x column · 81 contrast', 'o2cmd');
  blk('pa', -50, -8, 36, 14, '#a16207', 'Page + column counters', 'where the next byte goes', 'o2pa');
  blk('ram', 10, -10, 70, 40, '#1d4ed8', 'Display RAM', '8 pages × 132 columns = 8 448 bits', 'o2ram', { grid: [22, 8] });
  blk('osc', -96, 22, 40, 14, '#475569', 'Oscillator + timing', 'row scan ≈ 104 frames/s', 'o2osc');
  blk('dcdc', -96, 48, 40, 14, '#b45309', 'DC-DC converter', '3.3 V → about 8 V for the panel', 'o2dcdc');
  blk('contrast', -50, 22, 36, 14, '#0f766e', 'Contrast (current)', '256 steps, up to 200 µA', 'o2contrast');
  blk('com', -50, 48, 36, 14, '#0e7490', 'Common drivers', '64 rows: one pulled low at a time', 'o2com');
  blk('seg', 30, 36, 110, 14, '#0369a1', 'Segment drivers', '132 current sources (columns 2–129 reach the panel)', 'o2seg');
  // the 8 pixels lit by one byte
  const pg = new THREE.Group();
  const dg = new THREE.BoxGeometry(3, 1.2, 3);
  const offM = new THREE.MeshStandardMaterial({ color: 0x1e293b }), onM = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xffffff, emissiveIntensity: 0.7 });
  const px = [];
  for (let i = 0; i < 8; i++) { const d = new THREE.Mesh(dg, offM); d.position.set(0, 0.6, (i - 3.5) * 3.6); pg.add(d); px.push(d); }
  pg.position.set(98, 0, -10);
  add(pg, { id: 'pixels', info: 'o2pixels', name: 'One column of 8 pixels', labelAnchor: V(0, 1, -16) });
  const setPx = (v) => px.forEach((d, i) => { d.material = v != null && ((v >> i) & 1) ? onM : offM; });
  const glass = block(230, 1, 8, '#05070b', 'to the panel: 128 column lines (ITO) + 64 row lines (aluminium)', ''); glass.position.set(0, 0.5, 60);
  add(glass, { id: 'panel', info: 'o2panel', name: 'Lines to the panel', drill: 'matrix', labelMinExplode: 2 });

  const wire = (a, b, color = 0x64748b) => { const pa = B[a]?.position || a, pb = B[b]?.position || b; group.add(tube([V(pa.x, 3.2, pa.z), V(pb.x, 3.2, pb.z)], 0.35, color)); };
  wire('i2c', 'ctl'); wire('ctl', 'cmd'); wire('ctl', 'ram'); wire('cmd', 'pa'); wire('pa', 'ram'); wire('cmd', 'contrast'); wire('ram', 'seg');
  wire('osc', 'com'); wire('contrast', 'seg'); wire('dcdc', 'com'); wire(V(98, 0, -10), 'ram');

  // the 2-column offset, drawn plainly: two dim columns at the left edge of RAM
  const off = new THREE.Mesh(new THREE.BoxGeometry(70 * 2 / 22, 0.2, 40), new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.35 }));
  off.position.set(10 - 35 + 70 / 22, 3.2, -10); group.add(off);

  // ---------- "Follow one byte" ----------
  const COL = glyph('A')[0];
  const pos = (k) => (B[k] ? B[k].position.clone().setY(5) : k);
  const bin = (v) => v.toString(2).padStart(8, '0');
  const STEPS = [
    { at: [V(-96, 5, -70), pos('i2c')], hl: ['i2c'], px: null, badge: 'Standard', t: 'START, then the address 0x3C with the write bit: 0111 1000 on the wire (that is why some boards print "0x78"). The SH1106 recognises its address and pulls SDA low for one clock: ACK.' },
    { at: [pos('i2c'), pos('ctl')], hl: ['ctl'], px: null, badge: 'Standard', t: 'The first byte is a CONTROL byte: 0x00. Its bit 6 (D/C) is 0, so every byte after it in this message is a command. (The LCD used a separate wire, RS, for this choice; the OLED puts it inside the data.)' },
    { at: [pos('ctl'), pos('cmd')], hl: ['cmd', 'pa'], px: null, badge: 'Standard', t: 'Three commands: 0xB0 "go to page 0" (pixel rows 0–7), 0x02 and 0x10 "column 2" (low and high halves). Column 2, not 0: this panel is 128 pixels wide but the RAM is 132, and the glass is wired to columns 2–129.' },
    { at: [pos('i2c'), pos('ctl')], hl: ['ctl'], px: null, badge: 'Standard', t: 'STOP, then a second message: START, 0x3C again, and the control byte 0x40. Bit 6 is now 1: the bytes that follow are pixel DATA for the display RAM.' },
    { at: [pos('ctl'), pos('ram')], hl: ['ram', 'pa'], px: null, badge: 'Standard', t: `The data byte ${'0x' + COL.toString(16).toUpperCase()} = ${bin(COL)} is stored at page 0, column 2. The column counter steps on to 3, ready for the next byte. No font, no character codes: the controller stores pixels, and the Arduino library did the drawing.` },
    { at: [pos('ram'), V(98, 5, -10)], hl: ['ram'], px: COL, badge: 'Standard', t: 'One byte is a vertical stripe of 8 pixels. Bit 0 is the TOP pixel of the page, bit 7 the bottom. This byte is the left edge of an "A".' },
    { at: [pos('ram'), pos('seg')], hl: ['seg', 'com', 'osc'], px: COL, badge: 'Standard', t: 'About 104 times a second the controller scans the panel row by row: it pulls one of the 64 row lines low and, at the same moment, lets each of the 128 column current sources push current into the pixels of that row that should glow.' },
    { at: [pos('contrast'), pos('seg')], hl: ['contrast', 'dcdc'], px: COL, badge: 'Standard', t: 'The current, not the voltage, is what is controlled: up to 200 µA per column, set in 256 steps by the "contrast" command 0x81. The DC-DC converter makes the 8 V or so needed to push that current through the organic layers.' },
    { at: [pos('seg'), V(0, 5, 60)], hl: ['seg'], px: COL, badge: 'Standard', t: 'Out to the glass. Where a driven column crosses the selected row, holes and electrons meet in the organic film and it glows. Double-click the panel lines to see the matrix.' },
  ];
  let play = -1, tStep = 0; const DUR = 4.2;
  const dots = []; const sg = new THREE.SphereGeometry(1.2, 12, 8), sm = new THREE.MeshBasicMaterial({ color: 0x86efac });
  for (let i = 0; i < 8; i++) { const d = new THREE.Mesh(sg, sm); d.visible = false; group.add(d); dots.push(d); }
  const hi = (ids) => { for (const [k, m] of Object.entries(B)) m.userData.topMat.emissive = new THREE.Color(ids.includes(k) ? 0x334155 : 0x000000); };
  let ui = null;
  const show = (i) => { const s = STEPS[i]; hi(s.hl); setPx(s.px); ui?.caption(i + 1, STEPS.length, s.t, s.badge); };
  const stopPlay = () => { play = -1; dots.forEach((d) => { d.visible = false; }); hi([]); setPx(COL); ui?.caption(0); ui?.refresh(); };
  setPx(COL);

  return {
    group, parts,
    frameCenter: V(4, 0, 8), frameSize: 270, viewDir: V(0.05, 1.25, 0.72), frameScale: 0.82,
    init(u) { ui = u; },
    stop() { play = -1; ui?.caption(0); },
    playing: () => play >= 0,
    act(id) {
      if (id === 'follow') { if (play >= 0) { stopPlay(); return; } play = 0; tStep = 0; show(0); ui?.refresh(); }
      else if (id === 'next' && play >= 0) tStep = DUR;
    },
    update(dt, viewer) {
      if (play < 0) return false;
      tStep += dt;
      const s = STEPS[play]; const u = Math.min(1, tStep / (DUR * 0.5));
      dots.forEach((d, i) => { const w = u - i * 0.04; d.visible = w > 0 && w < 1; if (d.visible) along(s.at, w, d.position); });
      if (tStep >= DUR) { play++; tStep = 0; if (play >= STEPS.length) stopPlay(); else show(play); }
      viewer.invalidate();
      return true;
    },
  };
}
