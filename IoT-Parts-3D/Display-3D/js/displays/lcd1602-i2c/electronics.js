// Level 2: the electronics of the backpack (PCF8574) and of the LCD's controller (HD44780-compatible),
// drawn as block diagrams laid out on a table. The blocks follow the datasheets' own block diagrams
// (Standard: TI PCF8574 Figure "Block diagram"; Hitachi HD44780U Figure 1 "Block diagram");
// their sizes and positions on the table are Illustrative.
// "Follow 0x41" walks one letter "A" from the I2C wires to the dots on the glass.
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { block, tube, along } from '../../shared/kit.js';
import { glyph, dot } from '../../shared/font5x7.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildElectronics(state) {
  const group = new THREE.Group();
  const parts = [];
  const B = {};
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const blk = (id, x, z, w, d, color, text, sub, info, opts = {}) => {
    const m = block(w, 3, d, color, text, sub, opts); m.position.set(x, 1.5, z);
    add(m, { id, info, name: text, labelMinExplode: 2, ...opts.part });
    B[id] = m; return m;
  };
  // base plates: the two chips
  const plate = (x, z, w, d, color, text, id, info) => {
    const m = block(w, 1, d, color, '', ''); m.position.set(x, -0.5, z);
    add(m, { id, info, name: text, labelAnchor: V(-w / 2 + 6, 0.5, -d / 2 + 3) });
  };
  plate(-104, 2, 52, 92, '#1f2430', 'PCF8574 (on the backpack)', 'chipPcf', 'l2pcf');
  plate(38, 12, 196, 112, '#1b2230', 'HD44780-compatible controller (under the blob)', 'chipHd', 'l2hd');

  // ---- PCF8574 ----
  blk('i2c', -104, -30, 40, 16, '#6d28d9', 'I2C interface', 'shift register · address 0100 A2A1A0', 'l2i2c');
  blk('latch', -104, -4, 40, 12, '#4338ca', '8-bit output latch', 'holds the last byte', 'l2latch');
  const PN = ['RS', 'R/W', 'E', 'BL', 'D4', 'D5', 'D6', 'D7'];
  const pins = [];
  for (let b = 0; b < 8; b++) {
    const x = -104 + (3.5 - (7 - b)) * 5.2; // P7 at left ... P0 at right? keep datasheet order: P0 left
    const xx = -104 - 18.2 + b * 5.2;
    const m = block(4.6, 2, 10, '#334155', `P${b}`, PN[b]); m.position.set(xx, 1, 18);
    add(m, { id: `p${b}`, info: 'l2pin', extra: b, name: `P${b} → ${PN[b]}`, labelMinExplode: 2 });
    pins.push(m); void x;
  }
  blk('bl', -104, 40, 30, 10, '#78350f', 'Backlight transistor', 'P3 = 1: LEDs on', 'l2bl');

  // ---- HD44780 ----
  blk('io', -40, 18, 26, 16, '#0f766e', 'I/O buffer', '4-bit mode: D4–D7', 'l2io');
  blk('osc', -40, -28, 26, 14, '#475569', 'Oscillator', '270 kHz · timing', 'l2osc');
  blk('ir', -6, -6, 26, 12, '#9d174d', 'Instruction register', 'RS = 0: commands', 'l2ir');
  blk('dr', -6, 22, 26, 12, '#15803d', 'Data register', 'RS = 1: characters', 'l2dr');
  blk('ac', 26, -6, 26, 12, '#a16207', 'Address counter', 'where the next byte goes', 'l2ac');
  blk('ddram', 34, 26, 40, 22, '#1d4ed8', 'Display RAM (DDRAM)', '80 bytes', 'l2ddram', { grid: [10, 4] });
  blk('cgrom', 84, 26, 34, 22, '#7c2d12', 'Character ROM (CGROM)', '208 patterns 5×8', 'l2cgrom', { grid: [12, 6] });
  blk('cgram', 84, -6, 34, 12, '#9a3412', 'Character RAM (CGRAM)', '64 bytes: 8 of yours', 'l2cgram');
  blk('div', -40, 50, 26, 12, '#3f3f46', 'Voltage divider', 'V1–V5 from V0', 'l2div');
  blk('com', -6, 50, 26, 12, '#0e7490', 'Common drivers', '16 rows', 'l2com');
  blk('seg', 34, 50, 40, 12, '#0369a1', 'Segment drivers', '40 columns (chars 1–8)', 'l2seg');
  blk('ext', 84, 50, 34, 12, '#155e75', 'Extension driver', '40 more (chars 9–16): 2nd blob', 'l2ext');

  // The 5 x 8 pattern of the current character, as real dots (it is what CGROM outputs)
  const pat = new THREE.Group();
  const dotGeo = new THREE.BoxGeometry(2.4, 1.2, 2.4);
  const offM = new THREE.MeshStandardMaterial({ color: 0x1e293b }), onM = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xffffff, emissiveIntensity: 0.6 });
  const patDots = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 5; x++) { const d = new THREE.Mesh(dotGeo, offM); d.position.set((x - 2) * 3, 0.6, (y - 3.5) * 3); pat.add(d); patDots.push({ d, x, y }); }
  pat.position.set(124, 0, 26);
  add(pat, { id: 'pattern', info: 'l2pattern', name: 'The dot pattern of the letter', labelAnchor: V(0, 1, -13) });
  const showPattern = (code) => { const g = code == null ? null : glyph(code); for (const p of patDots) p.d.material = g && p.y < 7 && dot(g, p.x, p.y) ? onM : offM; };

  // The glass, at the end of the line
  const glass = block(196, 1, 8, '#1c3fd6', 'to the glass: 16 common + 80 segment lines', ''); glass.position.set(38, 0.5, 70);
  add(glass, { id: 'glassOut', info: 'l2glass', name: 'Lines to the glass', drill: 'matrix', labelMinExplode: 2 });

  // Wires (thin tubes) between blocks, as in the datasheets' diagrams
  const wire = (a, b, color = 0x64748b) => { const pa = B[a]?.position || a, pb = B[b]?.position || b; const t = tube([V(pa.x, 3.2, pa.z), V(pb.x, 3.2, pb.z)], 0.35, color); group.add(t); };
  wire('i2c', 'latch'); wire('io', 'ir'); wire('io', 'dr'); wire('ir', 'ac'); wire('dr', 'ddram'); wire('ac', 'ddram'); wire('ddram', 'cgrom'); wire('cgram', 'cgrom');
  wire('cgrom', V(124, 0, 26)); wire('div', 'com'); wire('com', 'seg'); wire('seg', 'ext'); wire('osc', 'ir');
  for (const p of pins) { const t = tube([V(p.position.x, 2.2, 13), V(p.position.x, 2.2, B.latch.position.z + 6)], 0.3, 0x64748b); group.add(t); }
  // backpack pins to the LCD's I/O buffer (only RS, R/W, E and D4–D7 are wired)
  for (const b of [0, 1, 2, 4, 5, 6, 7]) { const p = pins[b]; const t = tube([V(p.position.x, 2.2, 23), V(p.position.x, 2.2, 30), V(-53, 2.2, 30), V(-53, 2.2, 18)], 0.25, 0x475569); group.add(t); }
  group.add(tube([V(pins[3].position.x, 2.2, 23), V(pins[3].position.x, 2.2, 35)], 0.3, 0x92400e));

  // ---------- "Follow 0x41" ----------
  const pinLit = new THREE.Color(0x22c55e), pinOff = new THREE.Color(0x334155);
  const setPins = (byte) => pins.forEach((m, b) => { m.userData.topMat.color.copy(byte != null && ((byte >> b) & 1) ? pinLit : new THREE.Color(0xffffff)); m.userData.topMat.emissive = new THREE.Color(byte != null && ((byte >> b) & 1) ? 0x166534 : 0x000000); });
  void pinOff;
  const hi = (ids) => { for (const [k, m] of Object.entries(B)) { m.userData.topMat.emissive = new THREE.Color(ids.includes(k) ? 0x334155 : 0x000000); } };
  const pos = (k) => (B[k] ? B[k].position.clone().setY(5) : k);
  const STEPS = [
    { at: [V(-104, 5, -60), pos('i2c')], hl: ['i2c'], pins: null, pat: null, badge: 'Standard', t: 'The Uno sends START, the address 0x27 and a write bit. The PCF8574 compares the address with its own (0100 + its pads A2 A1 A0 = 111) and answers ACK. Then the first data byte arrives, bit by bit, into its shift register.' },
    { at: [pos('i2c'), pos('latch')], hl: ['latch'], pins: 0x4D, pat: null, badge: 'Standard', t: 'Byte 0x4D = 0100 1101 is copied to the latch and appears on the pins: D7–D4 = 0100 (the HIGH half of "A" = 0x41), BL = 1, E = 1, R/W = 0, RS = 1 ("this is a character, not a command").' },
    { at: [pos('latch'), pos('io')], hl: ['io'], pins: 0x49, pat: null, badge: 'Standard', t: 'Byte 0x49: the same, but E = 0. The LCD reacts to the FALL of E: at that instant its I/O buffer takes D7–D4 = 0100 and keeps it as the high half.' },
    { at: [pos('latch'), pos('io')], hl: ['io'], pins: 0x19, pat: null, badge: 'Standard', t: 'Bytes 0x1D then 0x19: the LOW half, 0001, with E rising and falling again. The controller joins the halves: 0100 0001 = 0x41.' },
    { at: [pos('io'), pos('dr')], hl: ['dr'], pins: 0x19, pat: null, badge: 'Standard', t: 'Because RS was 1, the byte goes to the data register (with RS = 0 it would have gone to the instruction register and been obeyed as a command, such as "clear" or "move the cursor").' },
    { at: [pos('dr'), pos('ddram')], hl: ['ddram', 'ac'], pins: null, pat: null, badge: 'Standard', t: 'The data register writes 0x41 into display RAM at the address counter\'s position (0x40: the first character of row 2), and the counter steps on to 0x41. The controller has now stored a NUMBER, not a picture.' },
    { at: [pos('ddram'), pos('cgrom')], hl: ['cgrom'], pins: null, pat: null, badge: 'Standard', t: 'Many times a second, the controller reads display RAM and uses each byte as an address into its character ROM. Codes 0x00–0x07 would select your own patterns in character RAM instead.' },
    { at: [pos('cgrom'), V(124, 5, 26)], hl: ['cgrom'], pins: null, pat: 0x41, badge: 'Illustrative', t: 'Out comes the dot pattern of "A": 8 rows of 5 dots (the eighth row is kept for the underline cursor). The ROM holds 208 such patterns. (This model draws them with a public 5 × 7 font, close to the real ROM.)' },
    { at: [V(124, 5, 26), pos('seg')], hl: ['seg', 'ext', 'com'], pins: null, pat: 0x41, badge: 'Standard', t: 'Row by row, the dots of all 16 characters are shifted into the segment drivers (40 in the controller, 40 more in the extension driver), while the common drivers select one of the 16 dot-rows. One row at a time, 16 rows per frame, about 84 frames a second.' },
    { at: [pos('seg'), V(38, 5, 70)], hl: ['div'], pins: null, pat: 0x41, badge: 'Standard', t: 'The voltage divider makes the five in-between voltages (V1–V5) from V0, the contrast pin. Where a selected row meets a selected column the liquid crystal feels a larger voltage and the dot changes. Open the pixel matrix to watch it.' },
  ];
  let play = -1, tStep = 0; const DUR = 4.2;
  const dots = []; const dg = new THREE.SphereGeometry(1.2, 12, 8), dm = new THREE.MeshBasicMaterial({ color: 0x86efac });
  for (let i = 0; i < 8; i++) { const d = new THREE.Mesh(dg, dm); d.visible = false; group.add(d); dots.push(d); }
  let ui = null;
  function show(i) {
    const s = STEPS[i]; hi(s.hl); setPins(s.pins); showPattern(s.pat);
    ui?.caption(i + 1, STEPS.length, s.t, s.badge);
  }
  function stopPlay() { play = -1; dots.forEach((d) => { d.visible = false; }); hi([]); setPins(null); showPattern(0x41); ui?.caption(0); ui?.refresh(); }
  showPattern(0x41);

  return {
    group, parts,
    frameCenter: V(14, 0, 14), frameSize: 285, viewDir: V(0.05, 1.25, 0.72), frameScale: 0.82,
    init(u) { ui = u; },
    stop() { play = -1; ui?.caption(0); },
    playing: () => play >= 0,
    act(id) {
      if (id === 'follow') { if (play >= 0) { stopPlay(); return; } play = 0; tStep = 0; show(0); ui?.refresh(); }
      else if (id === 'next' && play >= 0) { tStep = DUR; }
    },
    update(dt, viewer) {
      if (play < 0) return false;
      tStep += dt;
      const s = STEPS[play];
      const u = Math.min(1, tStep / (DUR * 0.5));
      dots.forEach((d, i) => { const w = u - i * 0.04; d.visible = w > 0 && w < 1; if (d.visible) along(s.at, w, d.position); });
      if (tStep >= DUR) { play++; tStep = 0; if (play >= STEPS.length) { stopPlay(); } else show(play); }
      viewer.invalidate();
      return true;
    },
  };
}
