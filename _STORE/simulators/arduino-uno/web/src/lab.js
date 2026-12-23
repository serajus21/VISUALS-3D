// lab.js — the Circuit Lab (Phase 4): a breadboard beside the Uno, drawn in millimetres from the makers' figures;
// parts plugged into it and wires to the Uno's header sockets. The page draws and listens; the circuit itself is
// solved in the board's WebAssembly (board/lab.c), with the chip's pins in it. Holes are numbered as lab.h says:
// column * 16 + row (rows 0-4 a-e, 5-9 f-j, 10-13 the rails top to bottom); header sockets 4096 + k.
import { BOARD } from './board_data.js';
import { boardSVG } from './board.js';
import { unlock, buzzers, relayClick } from './sound.js';

const P = 2.54;                                      // the breadboard's pitch, 0.1 in
const SOCKET = 4096;
// the header sockets in the order of lab.c's LAB_SOCKET: POWER 1-8, IOH 1-10, IOL 1-8, AD 1-6
const HEADERS = [['POWER', 8], ['IOH', 10], ['IOL', 8], ['AD', 6]];
const SOCKET_NAMES = [...BOARD.headers.POWER.map((n, i) => n || `NC (POWER ${i + 1})`), ...BOARD.headers.IOH, ...BOARD.headers.IOL, ...BOARD.headers.AD];
// the Arduino pins of the report (D0-D13, A0-A5)
const ST = 12;                                       // doubles per part in a report (lab.h, LAB_STRIDE)
const PIN_NAMES = ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12', 'D13', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'];

// ---- the parts' facts, as the page shows them (the circuit's values are in lab.c, with their sources) ---------
export const LEDS = [
  { name: 'red', part: 'Kingbright WP7113ID', color: '#ff3b2f', lens: 'rgba(255,70,50,.55)', ifMax: 30, ifp: 160, pd: 75 },
  { name: 'green', part: 'Kingbright WP7113GD', color: '#3dff6a', lens: 'rgba(60,220,90,.5)', ifMax: 25, ifp: 140, pd: 62.5 },
  { name: 'yellow', part: 'Kingbright WP7113YD', color: '#ffd23a', lens: 'rgba(255,210,60,.55)', ifMax: 30, ifp: 140, pd: 75 },
  { name: 'blue', part: 'Kingbright WP7113QBC/D', color: '#3a8bff', lens: 'rgba(150,190,255,.35)', ifMax: 30, ifp: 150, pd: 120 },
  { name: 'white', part: 'Kingbright WP7113QWC/D', color: '#f4f8ff', lens: 'rgba(235,240,255,.35)', ifMax: 30, ifp: 150, pd: 120 },
];
// ---- Phase 5a ------------------------------------------------------------------------------------------------
export const RGBS = [
  { name: 'common cathode', part: 'Kingbright WP154A4SUREQBFZGC', ifMax: [30, 25, 30], ifp: [200, 150, 150], pd: [75, 102.5, 120] },
  { name: 'common anode', part: 'Kingbright WP154A4SEJ3VBDZGC/CA', ifMax: [30, 25, 30], ifp: [150, 150, 100], pd: [84, 102.5, 120] },
];
export const DIODES = [
  { name: '1N4148', what: 'small-signal diode', src: 'onsemi 1N914/D Rev. 6: fitted to Figs. 3-5 (1 µA to 800 mA, within 32 mV); 100 V, 300 mA, 500 mW.' },
  { name: '1N4007', what: 'rectifier, 1 A', src: 'onsemi 1N4001/D Rev. 18: fitted to Fig. 1 (0.1 to 4.5 A, within 1.6 mV; below 0.1 A extrapolated); 1000 V, 1 A.' },
  { name: '1N5231B', what: 'Zener, 5.1 V', src: 'onsemi 1N5221B/D Rev. 5: 5.1 V at 20 mA, ZZT 17 Ω max.; the shape of the knee below 20 mA is assumed (no curve is given); 500 mW.' },
];
export const BJTS = [
  { name: 'BC547B', type: 'NPN', pins: ['C', 'B', 'E'], src: 'onsemi BC546/D Rev. 8: Gummel-Poon fitted to its typical curves (hFE within 9 %); Early voltage assumed 80 V; 45 V, 100 mA, 625 mW.' },
  { name: 'P2N2222A', type: 'NPN', pins: ['C', 'B', 'E'], src: 'onsemi P2N2222A/D Rev. 7: Gummel-Poon fitted to its typical curves (hFE within 5 %); 40 V, 600 mA, 625 mW.' },
  { name: '2N3906', type: 'PNP', pins: ['E', 'B', 'C'], src: 'onsemi 2N3906/D Rev. 4: Gummel-Poon fitted to its typical curves (hFE within 10 %); 40 V, 200 mA, 625 mW.' },
];
export const MOSFETS = [
  { name: '2N7000', pins: ['S', 'G', 'D'], src: 'onsemi 2N7000/D Rev. 8: fitted to Figs. 1-2 (within 17 %; within 7 % at VGS 5 V); 60 V, 200 mA, 350 mW, VGS(th) 0.8-3 V.' },
  { name: 'IRLZ44N', pins: ['G', 'D', 'S'], src: 'Infineon IRLZ44NPbF Rev. 2.1: fitted to Figs. 1 and 3 (within 16 %); 55 V; logic level: 25 mΩ max. at VGS 5 V. Without a heat sink about 2.4 W.' },
];
export const BUZZERS = [
  { name: 'active', part: 'Same Sky CEM-1205-IC', src: 'Same Sky (CUI) CEM-1205-IC: its own 2400 Hz oscillator; 3-6 V, 30 mA max.; current and loudness read from its curves. Mind the + leg.' },
  { name: 'passive', part: 'Same Sky CEM-1206S', src: 'Same Sky CEM-1206S: a 47 Ω coil that sounds at the frequency you drive it (tone()); loudest near 2.4 kHz (its response curve). Its inductance is not given and not modelled.' },
];
// sound pressure at 10 cm: CEM-1205-IC against voltage (its p. 2 curve); CEM-1206S against frequency at 5 V (its p. 2 response)
// ---- Phase 5b: parts that keep time --------------------------------------------------------------------------
export const DHTS = [
  { name: 'DHT11', src: 'Aosong DHT11 (v1.3): 20-90 %RH and 0-50 °C in whole units; 3-5.5 V; one reading a second at most. The answer\'s timing as its sheet gives it.' },
  { name: 'DHT22', src: 'Aosong DHT22 / AM2302: 0-100 %RH and -40 to 80 °C in tenths; 3.3-6 V; one reading every 2 s at most. (Its sheet\'s text on the data format disagrees with its own example: the example is followed.)' },
];
export const DRIVERS = [{ name: 'L293D', pins: 16 }, { name: 'L298', pins: 15 }];
const LAB_SET = { TEMP: 0, DISTANCE: 1, HUMIDITY: 2, MOTION: 3, DELAY: 4, TURN: 5, PRESS: 6, HOLD: 7, RETRIGGER: 8 };   // lab.h
const SPL_ACTIVE = [[3, 81.5], [4, 88.2], [5, 91.8], [6, 93.9]];
const SPL_PASSIVE = [[100, 64.5], [150, 65], [200, 66], [300, 68], [400, 67], [500, 69], [600, 72], [700, 67], [800, 69], [900, 72], [1000, 77],
  [1100, 75], [1300, 69], [1500, 70], [1800, 69], [2000, 72], [2200, 85], [2400, 91.5], [2500, 88], [2700, 77], [3000, 74], [3500, 75],
  [4000, 80], [4300, 84], [4600, 76], [5000, 70], [6000, 66], [7000, 63], [8000, 64]];
function interp(tab, x, log) {
  const f = (q) => (log ? Math.log(q) : q);
  if (x <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) {
    const [x0, y0] = tab[i - 1], [x1, y1] = tab[i];
    return y0 + (y1 - y0) * (f(x) - f(x0)) / (f(x1) - f(x0));
  }
  return tab[tab.length - 1][1];
}

const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
export const RES_VALUES = [];
for (let d = 10; d <= 1e5; d *= 10) for (const m of E12) RES_VALUES.push(Math.round(m * d * 100) / 100);
RES_VALUES.push(1e6);
const CER_VALUES = [22e-12, 100e-12, 1e-9, 10e-9, 100e-9, 1e-6];
const ELEC_VALUES = [1e-6, 10e-6, 47e-6, 100e-6, 220e-6, 470e-6, 1000e-6];
const ELEC_VOLTS = [6.3, 10, 16, 25, 35, 50];
const WIRE_COLOURS = ['#d8342c', '#1f1f1f', '#e0a019', '#2b6fd6', '#2e9d4f', '#f1f1f1', '#8c4fd1', '#e2701b'];
const METER_MODES = ['V⎓', 'mA', 'A', 'Ω', 'Diode', 'Beep'];

export const FLAGS = [
  [1, 'over its continuous current rating'], [2, 'over its peak current rating'], [4, 'over its power rating'],
  [8, 'reverse voltage beyond its rating'], [16, 'over its voltage rating'], [32, 'the supply is limiting the current (CC)'],
  [64, 'switching less than the 1 mA its maker rates it for'], [128, 'over range'], [256, 'beep'], [512, 'over the breadboard contact\'s 2 A'],
  [1024, 'in breakdown: above its VCEO or VDSS (a coil switched off without a diode does this)'],
  [2048, 'below its operating voltage'], [4096, 'its own heating moves its reading by more than 0.5 °C'],
  [8192, 'gate or emitter-base voltage beyond its rating'],
];
const KIND_NAMES = { R: 'Resistor', L: 'LED', B: 'Pushbutton', P: 'Potentiometer', T: 'Trimmer', C: 'Ceramic capacitor', E: 'Electrolytic capacitor', W: 'Wire', S: 'Bench supply', M: 'Multimeter',
  G: 'RGB LED', D: 'Diode', Q: 'Transistor', F: 'MOSFET', Z: 'Buzzer', N: 'Thermistor', K: 'LM35', Y: 'Relay',
  J: 'Servo', U: 'Ultrasonic sensor', I: 'Motion sensor', O: 'DS18B20', H: 'DHT sensor', A: 'Rotary encoder', V: 'Motor driver',
  u: 'ULN2003A', m: 'DC motor', p: 'Stepper motor' };

export function fmtOhms(r) {
  if (r >= 1e6) return `${+(r / 1e6).toPrecision(3)} MΩ`;
  if (r >= 1e3) return `${+(r / 1e3).toPrecision(3)} kΩ`;
  return `${+r.toPrecision(3)} Ω`;
}
export function fmtFarads(c) {
  if (c >= 1e-6) return `${+(c * 1e6).toPrecision(3)} µF`;
  if (c >= 1e-9) return `${+(c * 1e9).toPrecision(3)} nF`;
  return `${+(c * 1e12).toPrecision(3)} pF`;
}
export function fmtAmps(a) {
  const x = Math.abs(a);
  if (x < 0.5e-9) return '0 nA';
  if (x < 1e-6) return `${(a * 1e9).toFixed(0)} nA`;
  if (x < 1e-3) return `${(a * 1e6).toFixed(1)} µA`;
  if (x < 1) return `${(a * 1e3).toFixed(2)} mA`;
  return `${a.toFixed(3)} A`;
}
export const fmtVolts = (v) => (Math.abs(v) < 1 ? `${(v * 1000).toFixed(1)} mV` : `${v.toFixed(3)} V`);

// colour bands of a 5 % carbon-film resistor (IEC 60062): two digits, the multiplier, gold
const BAND = ['#1b1b1b', '#7a4a1e', '#d0261d', '#ee7f16', '#f3d12b', '#2c9a45', '#2367c9', '#7d3fb8', '#8d8d8d', '#f4f4f4'];
function bands(ohms) {
  let e = Math.floor(Math.log10(ohms)) - 1;
  let d = Math.round(ohms / 10 ** e);
  if (d >= 100) { d = Math.round(d / 10); e++; }
  const mult = e < 0 ? '#c9a640' : BAND[e];          // 1-9.1 ohm: gold multiplier
  return [BAND[Math.floor(d / 10)], BAND[d % 10], mult, '#c9a640'];
}

// ---- geometry ------------------------------------------------------------------------------------------------
const BB = { 830: { cols: 63, rail: 60, w: 165.1, h: 54.6 }, 400: { cols: 30, rail: 30, w: 82.3, h: 54.6 } };
const BBX = 0, BBY = 70;                             // where the breadboard lies in the scene (mm)
const UX = 6, UY = 2;                                // where the Uno's drawing is placed
const ROW_Y = [11.0, 13.54, 16.08, 18.62, 21.16, 28.78, 31.32, 33.86, 36.4, 38.94];   // a-j (the channel: 7.62 mm)
const RAIL_Y = [3.0, 5.54, 46.56, 49.1];             // the rails, top to bottom
const RAIL_SIGN = ['−', '+', '+', '−'];
const colX = (c) => BBX + 4.6 + c * P;
export function holeXY(h) {
  if (h >= SOCKET) return socketXY(h - SOCKET);
  const c = Math.floor(h / 16), r = h % 16;
  return [colX(c), BBY + (r < 10 ? ROW_Y[r] : RAIL_Y[r - 10])];
}
const SOCKET_XY = (() => {
  const out = [];
  for (const [hdr, n] of HEADERS) for (let i = 1; i <= n; i++) {
    const q = BOARD.pads.find((p) => p.p === hdr && +p.n === i);
    out.push([UX + 16 + q.x, UY + 4 + (BOARD.size[1] - q.y)]);
  }
  return out;
})();
function socketXY(k) { return SOCKET_XY[k] || [0, 0]; }
function railHoleOk(board, c) { return c < BB[board].rail && c % 6 !== 5; }
function holeExists(board, h) {
  if (h >= SOCKET) return h - SOCKET < SOCKET_XY.length;
  const c = Math.floor(h / 16), r = h % 16;
  if (c < 0 || c >= BB[board].cols || r > 13) return false;
  return r < 10 || railHoleOk(board, c);
}
function holeName(board, h) {
  if (h >= SOCKET) return `the Uno's ${SOCKET_NAMES[h - SOCKET]} socket`;
  const c = Math.floor(h / 16), r = h % 16;
  if (r >= 10) return `the ${['top outer', 'top inner', 'bottom inner', 'bottom outer'][r - 10]} rail (${RAIL_SIGN[r - 10]})`;
  return `${'abcdefghij'[r]}${c + 1}`;
}
// which holes are joined inside the breadboard (for the highlight under the pointer)
function stripOf(h) {
  if (h >= SOCKET) return `S${h}`;
  const c = Math.floor(h / 16), r = h % 16;
  return r >= 10 ? `R${r}` : `C${c}${r < 5 ? 't' : 'b'}`;
}

// how each part sits: its leads from the hole clicked, by orientation
function legsOf(kind, h, orient) {           // kind: the tool (V2 is the L298)
  if (h >= SOCKET) return null;
  const c = Math.floor(h / 16), r = h % 16;
  if (r >= 10) return null;
  const at = (dc, dr) => (c + dc) * 16 + (r + dr);
  const sameHalf = (dr) => (r < 5) === (r + dr < 5) && r + dr >= 0 && r + dr <= 9;
  switch (kind) {
    case 'B':      // Omron B3F: 6.5 x 4.5 mm between legs; legs 1-2 one conductor, 3-4 the other
      if (orient % 2 === 0) { if (r !== 4) return null; return [at(0, 0), at(0, 1), at(2, 0), at(2, 1)]; }   // across the channel
      if (!sameHalf(2)) return null;
      return [at(0, 0), at(3, 0), at(0, 2), at(3, 2)];                                                         // turned: 1-2 along a row
    case 'P':      // Bourns PTV09: three pins 5.0 mm apart
      if (orient % 2 === 0) return [at(0, 0), at(2, 0), at(4, 0)];
      if (!sameHalf(4)) return null;
      return [at(0, 0), at(0, 2), at(0, 4)];
    case 'T':      // Bourns 3362P: pins 1 and 3 5.08 mm apart, the wiper 2.54 mm off the line
      if (orient % 2 === 0) { if (!sameHalf(1)) return null; return [at(0, 0), at(1, 1), at(2, 0)]; }
      if (!sameHalf(2) || !sameHalf(1)) return null;
      return [at(0, 0), at(1, 1), at(0, 2)];
    case 'Q': case 'F': case 'K': case 'G': {   // TO-92, TO-220 and the RGB LED's four legs: 2.54 mm apart, in a row
      const n = kind === 'G' ? 4 : 3;
      if (orient % 2 === 0) return Array.from({ length: n }, (_, k) => at(k, 0));
      if (!sameHalf(n - 1)) return null;
      return Array.from({ length: n }, (_, k) => at(0, k));
    }
    case 'J': case 'I': case 'O': case 'U': case 'H': case 'p': {   // pin headers and TO-92: 2.54 mm in a row
      const n = 'JIO'.includes(kind) ? 3 : kind === 'p' ? 5 : 4;
      if (orient % 2 === 0) return Array.from({ length: n }, (_, k) => at(k, 0));
      if (!sameHalf(n - 1)) return null;
      return Array.from({ length: n }, (_, k) => at(0, k));
    }
    case 'A':      // PEC11R: A, C, B in a row on one side; the switch's two pins 5 mm apart on the other (across the channel)
      if (r > 4) return null;
      return [at(0, 0), at(1, 0), at(2, 0), at(0, 5), at(2, 5)];
    case 'V': case 'u':   // DIP-16 across the centre channel: pin 1 in row f, pins 1-8 to the right, 9-16 back along row e
      if (r !== 5) return null;
      return [...Array.from({ length: 8 }, (_, k) => at(k, 0)), ...Array.from({ length: 8 }, (_, k) => at(7 - k, -1))];
    case 'V2':     // the L298's Multiwatt15: its two staggered rows put on one row of the grid (SPEC 8.55)
      return Array.from({ length: 15 }, (_, k) => at(k, 0));
    case 'Y':      // the relay, its five pins moved onto the 2.54 mm grid (the SRD's own pitch is not: SPEC 8.49): across the channel
      if (r !== 4) return null;
      return [at(2, 0), at(2, 1), at(0, 0), at(6, 1), at(6, 0)];     // coil 1, coil 2, COM, NO, NC
    default: return null;
  }
}

// ---- the scene -----------------------------------------------------------------------------------------------
function prefixIds(svg) {        // the lab's copy of the board drawing must not reuse the Codespace's ids
  return svg.replace(/\bid="([^"]+)"/g, 'id="lab-$1"').replace(/url\(#([^)]+)\)/g, 'url(#lab-$1)').replace(/href="#([^"]+)"/g, 'href="#lab-$1"');
}
function breadboardSVG(board) {
  const g = BB[board];
  let s = `<g class="bb"><rect x="${BBX}" y="${BBY}" width="${g.w}" height="${g.h}" rx="1.6" fill="url(#bb-body)" stroke="#c9c6bd" stroke-width="0.3"/>`;
  s += `<rect x="${BBX + 1.5}" y="${BBY + 24.2}" width="${g.w - 3}" height="2.0" rx="0.6" fill="#d9d6cc"/>`;           // the centre channel
  for (let k = 0; k < 4; k++) {
    const y = BBY + RAIL_Y[k];
    const lineY = k < 2 ? (k === 0 ? y - 1.6 : y + 1.6) : (k === 2 ? y - 1.6 : y + 1.6);
    const red = RAIL_SIGN[k] === '+';
    s += `<line x1="${colX(0) - 1}" y1="${lineY}" x2="${colX(g.rail - 1) + 1}" y2="${lineY}" stroke="${red ? '#d8342c' : '#2b62c9'}" stroke-width="0.35"/>`;
    s += `<text x="${BBX + 1.6}" y="${y + 0.7}" class="bbl" fill="${red ? '#d8342c' : '#2b62c9'}">${RAIL_SIGN[k]}</text>`;
    for (let c = 0; c < g.rail; c++) if (railHoleOk(board, c)) s += hole(c * 16 + 10 + k);
  }
  for (let c = 0; c < g.cols; c++) {
    if ((c + 1) % 5 === 0 || c === 0) {
      s += `<text x="${colX(c)}" y="${BBY + 8.6}" class="bbn">${c + 1}</text><text x="${colX(c)}" y="${BBY + 42.6}" class="bbn">${c + 1}</text>`;
    }
    for (let r = 0; r < 10; r++) s += hole(c * 16 + r);
  }
  for (let r = 0; r < 10; r++) {
    s += `<text x="${BBX + 1.9}" y="${BBY + ROW_Y[r] + 0.6}" class="bbl">${'abcdefghij'[r]}</text>`;
    s += `<text x="${BBX + g.w - 1.9}" y="${BBY + ROW_Y[r] + 0.6}" class="bbl">${'abcdefghij'[r]}</text>`;
  }
  return s + '</g>';
}
function hole(h) {
  const [x, y] = holeXY(h);
  return `<rect class="hole" data-h="${h}" data-s="${stripOf(h)}" x="${(x - 0.6).toFixed(2)}" y="${(y - 0.6).toFixed(2)}" width="1.2" height="1.2" rx="0.15"/>`;
}
function socketTargets() {
  return SOCKET_XY.map(([x, y], k) => (SOCKET_NAMES[k].startsWith('NC') ? '' :
    `<rect class="sock" data-h="${SOCKET + k}" data-s="S${SOCKET + k}" x="${(x - 1.1).toFixed(2)}" y="${(y - 1.1).toFixed(2)}" width="2.2" height="2.2" rx="0.3"><title>${SOCKET_NAMES[k]}</title></rect>`)).join('');
}

// the instruments' bodies stand beside the Uno; their leads end in holes
const PSU_BOX = [112, 3, 52, 28], METER_BOX = [112, 35, 52, 31];
const MULTI = new Set(['B', 'P', 'T', 'G', 'Q', 'F', 'K', 'Y', 'J', 'U', 'I', 'O', 'H', 'A', 'V', 'V2', 'u', 'p']);   // placed by one click
const kindOfTool = (t) => (t === 'V2' ? 'V' : t);

// ---- the lab ------------------------------------------------------------------------------------------------
export function mountLab(host, panel, hooks) {
  const state = {
    board: 830, parts: [], tool: 'select', pending: [], orient: 0, sel: -1, hover: null,
    report: null, seq: 0, wireColour: 0, values: { R: 220, L: 0, C: 100e-9, E: 100e-6, Ev: 16, P: 10e3, T: 10e3, G: 0, D: 0, Q: 0, F: 0, Z: 0 },
    relays: {}, spin: {},
  };
  try { const s = hooks.load(); if (s && Array.isArray(s.parts)) { state.parts = s.parts; state.board = s.board === 400 ? 400 : 830; } } catch { /* nothing kept */ }

  host.innerHTML = `
    <div class="lab-rack">
      <div class="rack-row" role="radiogroup" aria-label="Tool">${[
        ['select', 'Hand', 'Press buttons, turn knobs, choose a part'], ['W', 'Wire', 'Jumper wire, 22 AWG: click two holes or sockets'],
        ['R', 'Resistor', 'Yageo CFR-25, 1/4 W'], ['L', 'LED', 'Kingbright WP7113, 5 mm: the anode (long leg) first'],
        ['B', 'Button', 'Omron B3F, 6 x 6 mm: across the centre channel; R turns it'], ['P', 'Pot', 'Bourns PTV09, 10 kΩ'],
        ['T', 'Trimmer', 'Bourns 3362P'], ['C', 'Ceramic', 'Vishay K series'], ['E', 'Electrolytic', 'Nichicon UVR: + first'],
        ['G', 'RGB LED', 'Kingbright WP154A4, 5 mm, four legs: red, common, blue, green'], ['D', 'Diode', '1N4148, 1N4007 or 1N5231B Zener: the anode first'],
        ['Q', 'Transistor', 'BC547B, P2N2222A or 2N3906 (TO-92): three legs in a row'], ['F', 'MOSFET', '2N7000 (TO-92) or IRLZ44N (TO-220)'],
        ['Z', 'Buzzer', 'Same Sky CEM-1205-IC (active) or CEM-1206S (passive): + first'], ['N', 'Thermistor', 'Vishay NTCLE100E3103, 10 kΩ NTC'],
        ['K', 'LM35', 'TI LM35 temperature sensor: +VS, VOUT, GND'], ['Y', 'Relay', 'Songle SRD-05VDC-SL-C: across the centre channel'],
        ['J', 'Servo', 'TowerPro SG90 micro servo: brown (GND), red (+), orange (signal)'], ['U', 'Sonar', 'HC-SR04 ultrasonic sensor: VCC, Trig, Echo, GND'],
        ['I', 'PIR', 'HC-SR501 motion sensor: VCC, OUT, GND'], ['O', 'DS18B20', 'Maxim DS18B20 1-Wire thermometer (TO-92): GND, DQ, VDD'],
        ['H', 'DHT', 'Aosong DHT11 or DHT22: VDD, DATA, NC, GND'], ['A', 'Encoder', 'Bourns PEC11R rotary encoder with push switch'],
        ['V', 'L293D', 'TI L293D motor driver, DIP-16: across the centre channel, pin 1 in row f'], ['V2', 'L298', 'ST L298 dual full bridge (Multiwatt15): 15 pins in a row'],
        ['u', 'ULN2003A', 'TI ULN2003A Darlington array, DIP-16: across the centre channel, pin 1 in row f'],
        ['m', 'DC motor', 'Mabuchi FA-130RA-18100: either way round'], ['p', 'Stepper', '28BYJ-48 5 V stepper: red, orange, yellow, pink, blue'],
        ['S', 'Supply', 'Bench supply: + lead, then −'], ['M', 'Meter', 'Multimeter: red lead, then black'], ['X', 'Remove', 'Click a part to take it out']]
        .map(([t, label, tip]) => `<button data-ltool="${t}" role="radio" aria-checked="${t === 'select'}" title="${tip}">${label}</button>`).join('')}</div>
      <div class="rack-row small">
        <label class="lab-field">Breadboard <select id="lab-board"><option value="830">Full, 830 points (BB830)</option><option value="400">Half, 400 points (BB400)</option></select></label>
        <button data-lact="turn" title="Turn the part being placed (R)">Turn <kbd>R</kbd></button>
        <button data-lact="examples">Examples</button>
        <button data-lact="clear">Clear the breadboard</button>
      </div>
    </div>
    <svg class="lab-svg" viewBox="-3 -3 171 128" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The Circuit Lab: the Uno and a breadboard">
      <defs>
        <linearGradient id="bb-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f5ef"/><stop offset="1" stop-color="#e9e6dc"/></linearGradient>
        ${LEDS.map((l, i) => `<radialGradient id="ledglow-${i}"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".22" stop-color="${l.color}" stop-opacity=".8"/><stop offset=".6" stop-color="${l.color}" stop-opacity=".22"/><stop offset="1" stop-color="${l.color}" stop-opacity="0"/></radialGradient>`).join('')}
      </defs>
      <g class="uno"><svg x="${UX}" y="${UY}" width="90" height="61.5" viewBox="-16 -4 90 61.5">${prefixIds(boardSVG().replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, ''))}</svg></g>
      <g class="sockets">${socketTargets()}</g>
      <g class="instr"></g>
      <g class="bbwrap"></g>
      <g class="parts"></g>
      <g class="ghost"></g>
      <g class="hl"></g>
    </svg>
    <div class="lab-tip" hidden></div>
    <div class="lab-msg" hidden></div>`;
  const svg = host.querySelector('.lab-svg');
  const g = (c) => svg.querySelector('.' + c);
  const tip = host.querySelector('.lab-tip'), msg = host.querySelector('.lab-msg');
  host.querySelector('#lab-board').value = String(state.board);

  // ---- the description the board's WebAssembly reads (lab.h) ----
  function text() {
    let t = `board ${state.board}\n`;
    for (const p of state.parts) {
      const h = p.holes.join(' ');
      switch (p.kind) {
        case 'R': t += `R ${h} ${p.value}\n`; break;
        case 'L': t += `L ${h} ${p.colour}\n`; break;
        case 'B': t += `B ${h}\n`; break;
        case 'P': case 'T': t += `P ${h} ${p.value} ${p.kind === 'T' ? 1 : 0}\n`; break;
        case 'C': t += `C ${h} ${p.value}\n`; break;
        case 'E': t += `E ${h} ${p.value} ${p.volts}\n`; break;
        case 'W': t += `W ${h} ${p.metres.toFixed(4)}\n`; break;
        case 'S': t += `S ${h} ${p.volts} ${p.amps} ${p.on ? 1 : 0}\n`; break;
        case 'M': t += `M ${h} ${p.mode}\n`; break;
        case 'G': case 'D': case 'Q': case 'F': case 'Z': t += `${p.kind} ${h} ${p.type || 0}\n`; break;
        case 'N': case 'K': case 'Y': t += `${p.kind} ${h}\n`; break;
        case 'J': case 'U': case 'I': case 'O': case 'A': case 'u': case 'm': case 'p': t += `${p.kind} ${h}\n`; break;
        case 'H': t += `H ${h} ${p.type || 0}\n`; break;
        case 'V': t += `V ${p.type || 0} ${h}\n`; break;           // its type first: it decides how many pins follow
      }
    }
    return t;
  }
  function send() {
    state.report = null;
    hooks.post({ type: 'lab-load', text: text(), seq: ++state.seq });
    state.parts.forEach((p, i) => {
      if (p.kind === 'P' || p.kind === 'T') hooks.post({ type: 'lab-pot', part: i, pos: p.pos });
      if (p.kind === 'N' || p.kind === 'K') hooks.post({ type: 'lab-temp', part: i, celsius: p.celsius ?? 25 });
      settings(i, p);
    });
    state.relays = {};
    hooks.save({ board: state.board, parts: state.parts });
    draw(); renderPanel();
  }

  // Phase 5b: what the page sets on a part that keeps time (lab_set; temperatures by lab_temp)
  function settings(i, p) {
    const set = (key, value) => hooks.post({ type: 'lab-set', part: i, key, value });
    if ('UHO'.includes(p.kind)) hooks.post({ type: 'lab-temp', part: i, celsius: p.celsius ?? 25 });
    if (p.kind === 'U') set(LAB_SET.DISTANCE, p.distance ?? 1);
    if (p.kind === 'H') set(LAB_SET.HUMIDITY, p.humidity ?? 50);
    if (p.kind === 'I') { set(LAB_SET.DELAY, p.delay ?? 5); set(LAB_SET.RETRIGGER, p.retrigger ?? 1); set(LAB_SET.MOTION, p.motion ? 1 : 0); }
    if (p.kind === 'm') set(LAB_SET.HOLD, p.hold ? 1 : 0);
  }

  // ---- drawing ----
  function lead(x1, y1, x2, y2) { return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="lead"/>`; }
  function partSVG(p, i, ghost) {
    const xy = p.holes.map(holeXY);
    const sel = i === state.sel ? ' sel' : '';
    const cls = `part${sel}${ghost ? ' ghostpart' : ''}`;
    let s = `<g class="${cls}" data-i="${i}">`;
    const [a, b] = xy;
    switch (p.kind) {
      case 'W': {
        const [x1, y1] = a, [x2, y2] = b, d = Math.hypot(x2 - x1, y2 - y1);
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - Math.min(14, 2 + d * 0.18);
        const col = WIRE_COLOURS[p.colour % WIRE_COLOURS.length];
        s += `<path d="M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}" class="wire" stroke="${col}"/><path d="M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}" class="wire-hi"/>`;
        s += `<circle cx="${x1}" cy="${y1}" r="0.7" fill="#9aa0a4"/><circle cx="${x2}" cy="${y2}" r="0.7" fill="#9aa0a4"/>`;
        break;
      }
      case 'R': {
        const [x1, y1] = a, [x2, y2] = b, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
        s += lead(x1, y1, x2, y2);
        const bd = bands(p.value);
        s += `<g transform="translate(${mx} ${my}) rotate(${ang})"><rect x="-3.2" y="-1.15" width="6.4" height="2.3" rx="1.1" fill="#d9c08f" stroke="#a8915f" stroke-width="0.15"/>`;
        [-2.0, -1.1, -0.2, 1.7].forEach((x, k) => { s += `<rect x="${x - 0.28}" y="-1.12" width="0.56" height="2.24" fill="${bd[k]}"/>`; });
        s += '</g>';
        break;
      }
      case 'L': {
        const [x1, y1] = a, [x2, y2] = b, mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 3.2;
        const L = LEDS[p.colour];
        s += lead(x1, y1, mx - 0.6, my + 1.8) + lead(x2, y2, mx + 0.6, my + 1.8);
        s += `<circle class="glow" cx="${mx}" cy="${my}" r="9" fill="url(#ledglow-${p.colour})" opacity="0" pointer-events="none"/>`;
        s += `<circle cx="${mx}" cy="${my}" r="2.75" fill="${L.lens}" stroke="rgba(0,0,0,.35)" stroke-width="0.2"/>`;
        s += `<circle class="die" cx="${mx}" cy="${my}" r="1.2" fill="${L.color}" opacity="0.15"/>`;
        s += `<path d="M${mx + 2.3} ${my - 1.5}v3" stroke="rgba(0,0,0,.45)" stroke-width="0.35"/>`;      // the flat side: the cathode
        s += `<circle cx="${mx - 0.9}" cy="${my - 0.9}" r="0.6" fill="#fff" opacity=".55"/>`;
        break;
      }
      case 'B': {
        const xs = xy.map((q) => q[0]), ys = xy.map((q) => q[1]);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        for (const [x, y] of xy) s += `<circle cx="${x}" cy="${y}" r="0.55" fill="#b9bfc2"/>`;
        s += `<rect x="${cx - 3}" y="${cy - 3}" width="6" height="6" rx="0.5" fill="#24282b" stroke="#0e1011" stroke-width="0.2"/>`;
        s += `<circle class="btn${p.held ? ' down' : ''}" data-press="${i}" cx="${cx}" cy="${cy}" r="${p.held ? 1.55 : 1.75}" fill="#3a3f43" stroke="#121415" stroke-width="0.25"/>`;
        // which legs are one conductor: a faint line inside the body
        s += `<line x1="${xy[0][0]}" y1="${xy[0][1]}" x2="${xy[1][0]}" y2="${xy[1][1]}" stroke="rgba(255,255,255,.18)" stroke-width="0.3"/><line x1="${xy[2][0]}" y1="${xy[2][1]}" x2="${xy[3][0]}" y2="${xy[3][1]}" stroke="rgba(255,255,255,.18)" stroke-width="0.3"/>`;
        break;
      }
      case 'P': case 'T': {
        const cx = xy.reduce((t, q) => t + q[0], 0) / 3, cy = xy.reduce((t, q) => t + q[1], 0) / 3 - (p.kind === 'P' ? 3.5 : 0.6);
        for (const [x, y] of xy) s += `<circle cx="${x}" cy="${y}" r="0.55" fill="#b9bfc2"/>`;
        const ang = -140 + p.pos * 280;
        if (p.kind === 'P') {
          s += `<rect x="${cx - 4.85}" y="${cy - 5}" width="9.7" height="10" rx="0.8" fill="#2c4f8e" stroke="#1a2f55" stroke-width="0.2"/>`;
          s += `<g class="knob" data-knob="${i}" transform="translate(${cx} ${cy}) rotate(${ang})"><circle r="3.6" fill="#e9ecef" stroke="#7d8790" stroke-width="0.25"/><rect x="-0.35" y="-3.4" width="0.7" height="2.4" fill="#2a2f33"/></g>`;
        } else {
          s += `<rect x="${cx - 3.3}" y="${cy - 3.3}" width="6.6" height="6.6" rx="0.5" fill="#2f6fd0" stroke="#1d4589" stroke-width="0.2"/>`;
          s += `<g class="knob" data-knob="${i}" transform="translate(${cx} ${cy}) rotate(${ang})"><circle r="2.2" fill="#f0f2f3" stroke="#8b939a" stroke-width="0.2"/><rect x="-0.3" y="-1.9" width="0.6" height="3.8" fill="#4a535a"/><rect x="-1.9" y="-0.3" width="3.8" height="0.6" fill="#4a535a"/></g>`;
        }
        break;
      }
      case 'C': {
        const [x1, y1] = a, [x2, y2] = b, mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 2.4;
        s += lead(x1, y1, mx - 0.8, my + 1.2) + lead(x2, y2, mx + 0.8, my + 1.2);
        s += `<ellipse cx="${mx}" cy="${my}" rx="2.4" ry="1.9" fill="#e5b13a" stroke="#a87a1a" stroke-width="0.2"/><text x="${mx}" y="${my + 0.5}" class="capt">${capCode(p.value)}</text>`;
        break;
      }
      case 'E': {
        const [x1, y1] = a, [x2, y2] = b, mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 3.6;
        const r = Math.min(5, 1.9 + Math.log10(p.value * 1e6 + 1) * 0.9);
        s += lead(x1, y1, mx - 1.0, my + r * 0.6) + lead(x2, y2, mx + 1.0, my + r * 0.6);
        s += `<circle cx="${mx}" cy="${my}" r="${r}" fill="#1f2225" stroke="#0b0c0d" stroke-width="0.2"/>`;
        s += `<path d="M${mx + r * 0.45} ${my - r * 0.89}A${r} ${r} 0 0 1 ${mx + r * 0.45} ${my + r * 0.89}" fill="none" stroke="#c6ccd1" stroke-width="${r * 0.32}"/>`;   // the minus stripe
        s += `<text x="${mx - 0.6}" y="${my + 0.4}" class="capt light">${fmtFarads(p.value).replace(' ', '')}</text>`;
        break;
      }
      case 'G': {          // four legs: 1 red, 2 common (the longest), 3 blue, 4 green
        const cx = xy.reduce((t, q) => t + q[0], 0) / 4, cy = xy.reduce((t, q) => t + q[1], 0) / 4 - 4.2;
        xy.forEach(([x, y], k) => { s += lead(x, y, cx - 1.1 + k * 0.73, cy + 2.2); });
        s += `<circle class="rgbglow" cx="${cx}" cy="${cy}" r="10" fill="url(#rgbglow-${i < 0 ? 'g' : i})" opacity="0" pointer-events="none"/>`;
        s += `<defs><radialGradient id="rgbglow-${i < 0 ? 'g' : i}"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop class="gc1" offset=".25" stop-color="#fff" stop-opacity=".75"/><stop class="gc2" offset=".65" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`;
        s += `<circle cx="${cx}" cy="${cy}" r="2.95" fill="rgba(235,240,245,.45)" stroke="rgba(0,0,0,.35)" stroke-width="0.2"/>`;
        s += `<circle class="rgbdie" cx="${cx}" cy="${cy}" r="1.3" fill="#888" opacity="0.2"/>`;
        s += `<circle cx="${cx - 1}" cy="${cy - 1}" r="0.6" fill="#fff" opacity=".55"/>`;
        s += `<text x="${xy[1][0]}" y="${xy[1][1] + 2.3}" class="capt">${p.type ? '+' : '−'}</text>`;
        break;
      }
      case 'D': {
        const [x1, y1] = a, [x2, y2] = b, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
        const big = p.type === 1, body = p.type === 1 ? '#232323' : p.type === 2 ? '#d98c5f' : '#c7643a';
        s += lead(x1, y1, x2, y2);
        s += `<g transform="translate(${mx} ${my}) rotate(${ang})"><rect x="${big ? -2.6 : -1.9}" y="${big ? -1.35 : -0.85}" width="${big ? 5.2 : 3.8}" height="${big ? 2.7 : 1.7}" rx="${big ? 0.4 : 0.8}" fill="${body}" stroke="rgba(0,0,0,.35)" stroke-width="0.15" ${big ? '' : 'opacity=".9"'}/>`;
        s += `<rect x="${big ? 1.4 : 1.0}" y="${big ? -1.35 : -0.85}" width="${big ? 0.6 : 0.45}" height="${big ? 2.7 : 1.7}" fill="${big ? '#cfd3d6' : '#111'}"/></g>`;   // the cathode band
        break;
      }
      case 'Q': case 'F': case 'K': case 'O': {
        const cx = xy.reduce((t, q) => t + q[0], 0) / 3, cy = xy.reduce((t, q) => t + q[1], 0) / 3 - 3.6;
        const to220 = p.kind === 'F' && p.type === 1;
        xy.forEach(([x, y], k) => { s += lead(x, y, cx + (k - 1) * 1.27, cy + (to220 ? 3.4 : 1.6)); });
        if (to220) {
          s += `<rect x="${cx - 5.1}" y="${cy - 6.8}" width="10.2" height="3.4" rx="0.3" fill="#bfc5ca" stroke="#868c91" stroke-width="0.15"/><circle cx="${cx}" cy="${cy - 5.1}" r="0.9" fill="#8a9095"/>`;
          s += `<rect x="${cx - 5.1}" y="${cy - 3.6}" width="10.2" height="7.2" rx="0.4" fill="#1d1f21" stroke="#000" stroke-width="0.2"/>`;
        } else {
          s += `<path d="M${cx - 2.4} ${cy + 1.6}V${cy - 0.4}A2.4 2.4 0 0 1 ${cx + 2.4} ${cy - 0.4}V${cy + 1.6}Z" fill="#202224" stroke="#000" stroke-width="0.2"/>`;
        }
        const lab = p.kind === 'K' ? 'LM35' : p.kind === 'O' ? 'DS18B20' : p.kind === 'Q' ? BJTS[p.type || 0].name : MOSFETS[p.type || 0].name;
        s += `<text x="${cx}" y="${cy + (to220 ? 0.6 : 0.6)}" class="capt light" style="font-size:1.05px">${lab}</text>`;
        break;
      }
      case 'Z': {
        const [x1, y1] = a, [x2, y2] = b, mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 3.5;
        s += lead(x1, y1, mx - 1.0, my + 3) + lead(x2, y2, mx + 1.0, my + 3);
        s += `<circle class="bzring" cx="${mx}" cy="${my}" r="6" fill="none" stroke="#ffcf3a" stroke-width="0.35" opacity="0"/>`;
        s += `<circle cx="${mx}" cy="${my}" r="4.2" fill="#18191a" stroke="#000" stroke-width="0.2"/><circle cx="${mx}" cy="${my}" r="0.9" fill="#3a3c3e"/>`;
        s += `<text x="${mx - 2.6}" y="${my - 1.6}" class="capt light">+</text>`;
        if (!p.type) s += `<rect x="${mx - 2.1}" y="${my + 1.4}" width="4.2" height="1.1" fill="#f2f2f2" opacity=".85"/>`;   // the active one's seal label
        break;
      }
      case 'N': {
        const [x1, y1] = a, [x2, y2] = b, mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 2.6;
        s += lead(x1, y1, mx - 0.6, my + 1.2) + lead(x2, y2, mx + 0.6, my + 1.2);
        s += `<ellipse cx="${mx}" cy="${my}" rx="1.7" ry="1.9" fill="#2d2b28" stroke="#000" stroke-width="0.15"/><circle cx="${mx}" cy="${my - 0.6}" r="0.45" fill="#2f6fd0"/>`;
        break;
      }
      case 'Y': {
        const xs = xy.map((q) => q[0]), ys = xy.map((q) => q[1]);
        const x0 = Math.min(...xs) - 1.5, y0 = Math.min(...ys) - 3.2, w = Math.max(...xs) - x0 + 1.5, h = Math.max(...ys) - y0 + 3.2;
        for (const [x, y] of xy) s += `<circle cx="${x}" cy="${y}" r="0.6" fill="#b9bfc2"/>`;
        s += `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="0.6" fill="#1f5fbf" stroke="#123b7a" stroke-width="0.25"/>`;
        s += `<text x="${x0 + w / 2}" y="${y0 + 3}" class="capt light" style="font-size:1.4px">SRD-05VDC-SL-C</text>`;
        s += `<text x="${x0 + w / 2}" y="${y0 + h - 1.6}" class="capt light rlystate" style="font-size:1.3px;fill:#e9f1ff">released</text>`;
        const lbl = ['1', '2', 'COM', 'NO', 'NC'];
        xy.forEach(([x, y], k) => { s += `<text x="${x}" y="${y + (k === 1 || k === 3 ? 2.1 : -1.1)}" class="capt light" style="font-size:0.9px">${lbl[k]}</text>`; });
        break;
      }
      // ---- Phase 5b ----
      case 'J': {          // SG90: three coloured leads up to the body; the horn on its output shaft
        const cx = xy.reduce((t, q) => t + q[0], 0) / 3, cy = xy.reduce((t, q) => t + q[1], 0) / 3 - 9;
        ['#6b4423', '#d8342c', '#e8851c'].forEach((c, k) => { s += `<line x1="${xy[k][0]}" y1="${xy[k][1]}" x2="${cx - 1.27 + k * 1.27}" y2="${cy + 3.1}" stroke="${c}" stroke-width="0.55"/>`; });
        s += `<rect x="${cx - 6.2}" y="${cy - 3.1}" width="12.4" height="6.2" rx="0.6" fill="#2a63c4" stroke="#163a7a" stroke-width="0.2"/>`;
        s += `<text x="${cx - 2.4}" y="${cy + 0.5}" class="capt light" style="font-size:1.3px">SG90</text><circle cx="${cx + 3.2}" cy="${cy}" r="1.9" fill="#1a3f84"/>`;
        s += `<g class="horn" transform="translate(${cx + 3.2} ${cy}) rotate(0)"><path d="M-0.95 0L-0.5 -6.2A0.55 0.55 0 0 1 0.5 -6.2L0.95 0A0.95 0.95 0 0 1 -0.95 0Z" fill="#f4f4f4" stroke="#9a9a9a" stroke-width="0.15"/><circle r="0.45" fill="#c9c9c9"/></g>`;
        break;
      }
      case 'U': {          // HC-SR04: a blue board, its two transducers
        const cx = xy.reduce((t, q) => t + q[0], 0) / 4, cy = xy.reduce((t, q) => t + q[1], 0) / 4 - 6;
        xy.forEach(([x, y], k) => { s += lead(x, y, cx - 3.81 + k * 2.54, cy + 4); });
        s += `<rect x="${cx - 11}" y="${cy - 5}" width="22" height="9.5" rx="0.6" fill="#1f5fbf" stroke="#123b7a" stroke-width="0.2"/>`;
        for (const dx of [-6, 6]) s += `<circle cx="${cx + dx}" cy="${cy - 0.6}" r="3.6" fill="#c9cdd1" stroke="#7d848a" stroke-width="0.3"/><circle cx="${cx + dx}" cy="${cy - 0.6}" r="2.4" fill="#3a3d40"/>`;
        s += `<text x="${cx}" y="${cy + 3.4}" class="capt light" style="font-size:1.1px">HC-SR04</text>`;
        break;
      }
      case 'I': {          // HC-SR501: a green board under a white Fresnel dome; a dot shows its output
        const cx = xy.reduce((t, q) => t + q[0], 0) / 3, cy = xy.reduce((t, q) => t + q[1], 0) / 3 - 8.5;
        xy.forEach(([x, y], k) => { s += lead(x, y, cx - 2.54 + k * 2.54, cy + 6); });
        s += `<rect x="${cx - 7.5}" y="${cy - 6.5}" width="15" height="13" rx="0.6" fill="#2f7a3e" stroke="#1b4a25" stroke-width="0.2"/>`;
        s += `<circle cx="${cx}" cy="${cy - 0.4}" r="5.2" fill="#f2f2ee" stroke="#c4c4bc" stroke-width="0.25"/><path d="M${cx - 3.5} ${cy - 0.4}h7M${cx} ${cy - 3.9}v7" stroke="#dcdcd4" stroke-width="0.3"/>`;
        s += `<circle class="pirled" cx="${cx + 6}" cy="${cy + 5}" r="0.8" fill="#ff3b2f" opacity="0.12"/>`;
        break;
      }
      case 'H': {          // DHT11 (blue) or DHT22 (white): a grilled case on four pins
        const cx = xy.reduce((t, q) => t + q[0], 0) / 4, cy = xy.reduce((t, q) => t + q[1], 0) / 4 - 8.5;
        const dht22 = p.type === 1;
        xy.forEach(([x, y], k) => { s += lead(x, y, cx - 3.81 + k * 2.54, cy + 7.5); });
        s += `<rect x="${cx - 6}" y="${cy - 7.5}" width="12" height="15" rx="0.6" fill="${dht22 ? '#f1f1ee' : '#3b8fd8'}" stroke="${dht22 ? '#a9a9a2' : '#1f5f9e'}" stroke-width="0.2"/>`;
        for (let k = 0; k < 6; k++) s += `<rect x="${cx - 4.2}" y="${cy - 6 + k * 1.9}" width="8.4" height="0.9" rx="0.3" fill="${dht22 ? '#c8c8c0' : '#2a6db0'}"/>`;
        s += `<text x="${cx}" y="${cy + 6.2}" class="capt ${dht22 ? '' : 'light'}" style="font-size:1.1px">${dht22 ? 'DHT22' : 'DHT11'}</text>`;
        break;
      }
      case 'A': {          // PEC11R: a metal body, its knob with a mark that follows the detents
        const xs = xy.map((q) => q[0]), ys = xy.map((q) => q[1]);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        for (const [x, y] of xy) s += `<circle cx="${x}" cy="${y}" r="0.55" fill="#b9bfc2"/>`;
        s += `<rect x="${cx - 6}" y="${cy - 6.2}" width="12" height="12.4" rx="0.6" fill="#9aa1a6" stroke="#5f666b" stroke-width="0.25"/>`;
        s += `<g class="encknob" transform="translate(${cx} ${cy}) rotate(0)"><circle r="4.4" fill="#2a2d30" stroke="#111" stroke-width="0.25"/><rect x="-0.35" y="-4.2" width="0.7" height="2.4" fill="#e9ecef"/></g>`;
        break;
      }
      case 'V': case 'u': {
        if (p.kind === 'V' && p.type === 1) {          // L298 Multiwatt15: its body and heat tab above one row of pins
          const x0 = xy[0][0] - 1.6, x1 = xy[14][0] + 1.6, y = xy[0][1] - 4.5;
          xy.forEach(([x, yy]) => { s += lead(x, yy, x, y + 1); });
          s += `<rect x="${x0}" y="${y - 10}" width="${x1 - x0}" height="4" rx="0.3" fill="#bfc5ca" stroke="#868c91" stroke-width="0.15"/><circle cx="${(x0 + x1) / 2}" cy="${y - 8}" r="1.1" fill="#8a9095"/>`;
          s += `<rect x="${x0}" y="${y - 6.2}" width="${x1 - x0}" height="7.2" rx="0.4" fill="#1d1f21" stroke="#000" stroke-width="0.2"/><text x="${(x0 + x1) / 2}" y="${y - 2.2}" class="capt light" style="font-size:1.4px">L298</text>`;
          break;
        }
        // DIP-16 across the channel: pins 1-8 below (row f), 9-16 above (row e); the notch on pin 1's end
        const x0 = xy[0][0] - 1.6, x1 = xy[7][0] + 1.6, ya = xy[15][1] + 0.9, yb = xy[0][1] - 0.9;
        for (const [x, y] of xy) s += `<circle cx="${x}" cy="${y}" r="0.55" fill="#b9bfc2"/>`;
        s += `<rect x="${x0}" y="${ya}" width="${x1 - x0}" height="${yb - ya}" rx="0.4" fill="#1d1f21" stroke="#000" stroke-width="0.2"/>`;
        s += `<path d="M${x0} ${(ya + yb) / 2 - 1}A1 1 0 0 1 ${x0} ${(ya + yb) / 2 + 1}" fill="#3a3d40"/><circle cx="${x0 + 1.2}" cy="${yb - 1}" r="0.4" fill="#3a3d40"/>`;
        s += `<text x="${(x0 + x1) / 2}" y="${(ya + yb) / 2 + 0.5}" class="capt light" style="font-size:1.4px">${p.kind === 'u' ? 'ULN2003A' : 'L293D'}</text>`;
        break;
      }
      case 'm': {          // FA-130: a can between its two leads, a mark on its shaft that turns with it
        const [x1, y1] = a, [x2, y2] = b, mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 6;
        s += lead(x1, y1, mx - 1.5, my + 4) + lead(x2, y2, mx + 1.5, my + 4);
        s += `<rect x="${mx - 6.4}" y="${my - 4.7}" width="12.8" height="9.4" rx="2" fill="#c8ccd0" stroke="#7d848a" stroke-width="0.25"/><rect x="${mx + 6.4}" y="${my - 1.2}" width="2" height="2.4" fill="#8a9095"/>`;
        s += `<g class="mrot" transform="translate(${mx} ${my}) rotate(0)"><circle r="2.6" fill="#e9ecef" stroke="#8a9095" stroke-width="0.2"/><rect x="-0.35" y="-2.5" width="0.7" height="2.5" fill="#d8342c"/></g>`;
        s += `<text x="${mx}" y="${my + 4}" class="capt mrpm" style="font-size:1.1px"></text>`;
        break;
      }
      case 'p': {          // 28BYJ-48: five coloured leads up to the round body; a mark on its shaft
        const cx = xy.reduce((t, q) => t + q[0], 0) / 5, cy = xy.reduce((t, q) => t + q[1], 0) / 5 - 13;
        ['#d8342c', '#e8851c', '#f3d12b', '#ef8fb5', '#2b6fd6'].forEach((c, k) => { s += `<line x1="${xy[k][0]}" y1="${xy[k][1]}" x2="${cx - 2 + k}" y2="${cy + 6.5}" stroke="${c}" stroke-width="0.45"/>`; });
        s += `<circle cx="${cx}" cy="${cy}" r="7" fill="#b9bfc2" stroke="#6e757a" stroke-width="0.3"/><circle cx="${cx}" cy="${cy - 2.2}" r="2.3" fill="#d7dbde" stroke="#8a9095" stroke-width="0.2"/>`;
        s += `<g class="shaft" transform="translate(${cx} ${cy - 2.2}) rotate(0)"><rect x="-0.4" y="-2.2" width="0.8" height="2.2" fill="#3a3d40"/></g>`;
        s += `<text x="${cx}" y="${cy + 4.2}" class="capt" style="font-size:1.1px">28BYJ-48</text>`;
        break;
      }
      case 'S': case 'M': {
        const box = p.kind === 'S' ? PSU_BOX : METER_BOX;
        const t1 = [box[0] + 14, box[1] + box[3] - 2], t2 = [box[0] + 24, box[1] + box[3] - 2];
        s += `<path d="M${t1[0]} ${t1[1]}C${t1[0]} ${t1[1] + 18} ${a[0]} ${a[1] - 18} ${a[0]} ${a[1]}" class="probe" stroke="#d8342c"/>`;
        s += `<path d="M${t2[0]} ${t2[1]}C${t2[0]} ${t2[1] + 18} ${b[0]} ${b[1] - 18} ${b[0]} ${b[1]}" class="probe" stroke="#1d1f20"/>`;
        s += `<circle cx="${a[0]}" cy="${a[1]}" r="0.9" fill="#d8342c"/><circle cx="${b[0]}" cy="${b[1]}" r="0.9" fill="#1d1f20"/>`;
        break;
      }
    }
    return s + `<g class="warn" opacity="0"><circle cx="${xy[0][0]}" cy="${xy[0][1] - 4.5}" r="1.6" fill="#e0372c"/><text x="${xy[0][0]}" y="${xy[0][1] - 3.85}" class="warnt">!</text></g></g>`;
  }
  function capCode(c) {            // the EIA three-digit code printed on ceramic capacitors (pF)
    const pf = Math.round(c * 1e12);
    if (pf < 100) return String(pf);
    const e = Math.floor(Math.log10(pf)) - 1;
    return `${Math.round(pf / 10 ** e)}${e}`;
  }
  function instrumentsSVG() {
    let s = '';
    const psu = state.parts.findIndex((p) => p.kind === 'S'), met = state.parts.findIndex((p) => p.kind === 'M');
    if (psu >= 0) {
      const [x, y, w, h] = PSU_BOX, p = state.parts[psu];
      s += `<g class="ibox" data-i="${psu}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.6" fill="#2a3134" stroke="#151a1c" stroke-width="0.3"/>
        <text x="${x + 2.5}" y="${y + 4.2}" class="ilabel">BENCH SUPPLY</text>
        <rect x="${x + 2.5}" y="${y + 6}" width="${w - 5}" height="9" rx="0.8" fill="#0b1510"/>
        <text x="${x + 5}" y="${y + 12.6}" class="lcd" id="lab-psu-v">${p.volts.toFixed(2)} V</text><text x="${x + w - 5}" y="${y + 12.6}" class="lcd end" id="lab-psu-a">0.000 A</text>
        <text x="${x + w - 3}" y="${y + 19.5}" class="ilabel end" id="lab-psu-mode">${p.on ? 'CV' : 'OFF'}</text>
        <circle cx="${x + 14}" cy="${y + h - 2}" r="1.5" fill="#d8342c"/><circle cx="${x + 24}" cy="${y + h - 2}" r="1.5" fill="#1d1f20" stroke="#555" stroke-width="0.2"/></g>`;
    }
    if (met >= 0) {
      const [x, y, w, h] = METER_BOX, p = state.parts[met];
      s += `<g class="ibox" data-i="${met}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#e3b318" stroke="#9c7a0d" stroke-width="0.3"/>
        <rect x="${x + 2.5}" y="${y + 2.5}" width="${w - 5}" height="11" rx="1" fill="#b9c4a4" stroke="#6e775e" stroke-width="0.2"/>
        <text x="${x + w - 5}" y="${y + 10.8}" class="lcd dark end" id="lab-meter-v">- - - -</text>
        <text x="${x + 4}" y="${y + 18.5}" class="ilabel dark">${METER_MODES[p.mode]}</text>
        <circle cx="${x + 14}" cy="${y + h - 2}" r="1.5" fill="#d8342c"/><circle cx="${x + 24}" cy="${y + h - 2}" r="1.5" fill="#1d1f20"/></g>`;
    }
    return s;
  }
  function draw() {
    g('bbwrap').innerHTML = breadboardSVG(state.board);
    g('instr').innerHTML = instrumentsSVG();
    // the long parts first, wires last (on top), as one builds a real breadboard
    const order = state.parts.map((p, i) => i).sort((x, y) => (state.parts[x].kind === 'W') - (state.parts[y].kind === 'W'));
    g('parts').innerHTML = order.map((i) => partSVG(state.parts[i], i)).join('');
    drawGhost();
    applyReport();
  }
  function drawGhost() {
    let s = '';
    const t = state.tool, hv = state.hover;
    if (hv !== null && MULTI.has(t)) {
      const legs = legsOf(t, hv, state.orient);
      if (legs && legs.every((h) => holeExists(state.board, h))) s += partSVG({ kind: kindOfTool(t), holes: legs, pos: 0.5, value: 1e4, type: t === 'V2' ? 1 : state.values[t] || 0 }, -1, true);
    }
    if (state.pending.length && hv !== null && hv !== state.pending[0]) {
      const p = { kind: t, holes: [state.pending[0], hv], value: state.values.R, colour: state.values.L, mode: 0, volts: 5, amps: 0.1, metres: 0.1 };
      if (t === 'W') p.colour = state.wireColour;
      if (t === 'C') p.value = state.values.C;
      if (t === 'E') p.value = state.values.E;
      p.type = state.values[t] || 0;
      s += partSVG(p, -1, true);
    }
    for (const h of state.pending) { const [x, y] = holeXY(h); s += `<circle cx="${x}" cy="${y}" r="1.3" class="pend"/>`; }
    g('ghost').innerHTML = s;
    // the strip under the pointer: every hole joined to it
    let hl = '';
    if (hv !== null) {
      const strip = stripOf(hv);
      for (const el of svg.querySelectorAll(`[data-s="${strip}"]`)) {
        const [x, y] = holeXY(+el.dataset.h);
        hl += `<rect x="${x - 1}" y="${y - 1}" width="2" height="2" rx="0.4" class="hlh"/>`;
      }
    }
    g('hl').innerHTML = hl;
  }

  // ---- reports from the board ----
  function applyReport() {
    const r = state.report;
    for (const el of svg.querySelectorAll('.parts > .part')) {
      const i = +el.dataset.i, p = state.parts[i];
      if (!p) continue;
      const row = r ? r.slice(i * ST, i * ST + ST) : null;
      if (p.kind === 'L') {
        // brightness: luminous intensity follows the current (Kingbright, "Luminous Intensity vs. Forward Current");
        // the eye's response is taken as a square root, 20 mA as full (as D41 does for the board's LEDs, at 4 mA)
        const ia = row ? Math.max(0, row[0]) : 0, k = Math.sqrt(Math.min(1, ia / 0.02));
        el.querySelector('.glow').setAttribute('opacity', (k * 0.95).toFixed(3));
        el.querySelector('.die').setAttribute('opacity', (0.15 + 0.85 * k).toFixed(3));
      }
      if (p.kind === 'G') {
        // the three dies' light, mixed: each colour's brightness as the single LEDs' (the square root of its current
        // against 20 mA), red 630 nm, green 525 nm, blue 465 nm drawn as pure sRGB primaries (an approximation)
        const k = [0, 1, 2].map((c) => Math.sqrt(Math.min(1, Math.max(0, row ? row[8 + c] : 0) / 0.02)));
        const tot = Math.max(...k), col = `rgb(${Math.round(255 * k[0] / (tot || 1))},${Math.round(255 * k[1] / (tot || 1))},${Math.round(255 * k[2] / (tot || 1))})`;
        el.querySelector('.rgbglow').setAttribute('opacity', (tot * 0.95).toFixed(3));
        for (const st of el.querySelectorAll('.gc1, .gc2')) st.setAttribute('stop-color', col);
        const die = el.querySelector('.rgbdie'); die.setAttribute('fill', tot > 0.01 ? col : '#888'); die.setAttribute('opacity', (0.2 + 0.8 * tot).toFixed(3));
      }
      if (p.kind === 'Y' && row) {
        const pulled = row[8] > 0.5;
        if (state.relays[i] !== undefined && state.relays[i] !== pulled) relayClick(pulled);
        state.relays[i] = pulled;
        el.querySelector('.rlystate').textContent = pulled ? 'pulled in' : 'released';
      }
      if (p.kind === 'Z') {
        const db = buzzDb(p, row);
        el.querySelector('.bzring').setAttribute('opacity', db > 40 ? Math.min(1, (db - 40) / 50).toFixed(2) : '0');
      }
      if (p.kind === 'J' && row) el.querySelector('.horn').setAttribute('transform', el.querySelector('.horn').getAttribute('transform').replace(/rotate\([^)]*\)/, `rotate(${(row[8] - 90).toFixed(2)})`));
      if (p.kind === 'I') el.querySelector('.pirled').setAttribute('opacity', row && row[8] > 0.5 ? '1' : '0.12');
      if (p.kind === 'A' && row) { const k = el.querySelector('.encknob'); k.setAttribute('transform', k.getAttribute('transform').replace(/rotate\([^)]*\)/, `rotate(${(row[8] * 15).toFixed(1)})`)); }
      if (p.kind === 'p' && row) { const k = el.querySelector('.shaft'); k.setAttribute('transform', k.getAttribute('transform').replace(/rotate\([^)]*\)/, `rotate(${row[8].toFixed(3)})`)); }
      if (p.kind === 'm') {
        // the shaft's mark turns at the motor's speed, capped at two turns a second for the eye (thousands of r/min
        // would only flicker); the true speed is written on the can
        const rpm = row ? row[8] : 0, now = performance.now(), last = state.spin[i] || { a: 0, t: now };
        const a = last.a + Math.sign(rpm) * Math.min(Math.abs(rpm), 120) / 60 * 360 * Math.min(0.2, (now - last.t) / 1000);
        state.spin[i] = { a: a % 360, t: now };
        const k = el.querySelector('.mrot'); k.setAttribute('transform', k.getAttribute('transform').replace(/rotate\([^)]*\)/, `rotate(${(a % 360).toFixed(1)})`));
        el.querySelector('.mrpm').textContent = Math.abs(rpm) >= 1 ? `${Math.round(rpm)} r/min` : '';
      }
      const bad = row && (row[4] & ~(32 | 64 | 256)) !== 0;
      const note = row && (row[4] & 64);
      el.querySelector('.warn').setAttribute('opacity', bad ? '1' : note ? '0.55' : '0');
    }
    // the buzzers' voices
    buzzers(state.parts.map((p, i) => (p.kind === 'Z' && r ? { id: i, freq: buzzFreq(p, r.slice(i * ST, i * ST + ST)), db: buzzDb(p, r.slice(i * ST, i * ST + ST)) } : null)).filter(Boolean));
    const psu = state.parts.findIndex((p) => p.kind === 'S'), met = state.parts.findIndex((p) => p.kind === 'M');
    if (psu >= 0 && r) {
      const row = r.slice(psu * ST, psu * ST + ST), p = state.parts[psu];
      const v = svg.querySelector('#lab-psu-v'), a = svg.querySelector('#lab-psu-a'), m = svg.querySelector('#lab-psu-mode');
      if (v) v.textContent = `${(p.on ? row[2] : 0).toFixed(2)} V`;
      if (a) a.textContent = `${(p.on ? Math.max(0, row[0]) : 0).toFixed(3)} A`;
      if (m) m.textContent = !p.on ? 'OFF' : row[4] & 32 ? 'CC' : 'CV';
    }
    if (met >= 0) {
      const el = svg.querySelector('#lab-meter-v');
      if (el) el.textContent = r ? meterText(state.parts[met], r.slice(met * ST, met * ST + ST)).join(' ') : '- - - -';
    }
  }
  // an active buzzer sounds its own 2400 Hz while it has 3 V or more; a passive one at the frequency it is driven
  function buzzFreq(p, row) { return !row ? 0 : p.type ? row[8] : row[9] > 0.01 ? 2400 : 0; }
  function buzzDb(p, row) {
    if (!row) return 0;
    if (!p.type) return row[9] > 0.01 ? interp(SPL_ACTIVE, Math.min(6, row[10])) + 10 * Math.log10(row[9]) : 0;
    // the passive one: the sheet's response at 5 V peak, scaled with the drive (a linear transducer, assumed)
    return row[8] > 20 && row[11] > 0.5 ? interp(SPL_PASSIVE, row[8], true) + 20 * Math.log10(row[11] / 5) : 0;
  }
  function meterText(p, row) {
    const f = row[4];
    switch (p.mode) {
      case 0: { const v = row[2], a = Math.abs(v); return a < 0.2 ? [(v * 1e3).toFixed(1), 'mV'] : a < 2 ? [v.toFixed(3), 'V'] : a < 20 ? [v.toFixed(2), 'V'] : [v.toFixed(1), 'V']; }
      case 1: return f & 128 ? ['OL', 'mA'] : [(row[0] * 1e3).toFixed(Math.abs(row[0]) < 0.02 ? 2 : 1), 'mA'];
      case 2: return f & 128 ? ['OL', 'A'] : [row[0].toFixed(Math.abs(row[0]) < 2 ? 3 : 2), 'A'];
      case 3: { if (f & 128) return ['OL', 'Ω']; const x = row[5]; return x < 200 ? [x.toFixed(1), 'Ω'] : x < 2e3 ? [(x / 1e3).toFixed(3), 'kΩ'] : x < 2e4 ? [(x / 1e3).toFixed(2), 'kΩ'] : x < 2e5 ? [(x / 1e3).toFixed(1), 'kΩ'] : x < 2e6 ? [(x / 1e6).toFixed(3), 'MΩ'] : [(x / 1e6).toFixed(2), 'MΩ']; }
      case 4: return f & 128 ? ['OL', 'V'] : [row[5].toFixed(3), 'V'];
      case 5: return f & 128 ? ['OL', ''] : [row[5].toFixed(1), f & 256 ? 'Ω ♪' : 'Ω'];
    }
    return ['', ''];
  }

  // ---- the side panel: the chosen part, the instruments, warnings, the pins' currents ----
  function warningsOf(p, row) {
    const out = [];
    if (!row) return out;
    const f = row[4];
    for (const [bit, what] of FLAGS) if (f & bit && bit !== 256 && bit !== 128) out.push(what);
    return out;
  }
  function renderPanel() {
    const r = state.report;
    let h = '';
    const p = state.parts[state.sel];
    if (p) {
      const row = r ? r.slice(state.sel * ST, state.sel * ST + ST) : null;
      h += `<div class="card lab-card"><h3>${KIND_NAMES[p.kind]} <small>${esc(describe(p))}</small></h3>`;
      h += `<p class="muted">${p.holes.map((x) => holeName(state.board, x)).join(' · ')}</p>`;
      if (p.kind === 'R') h += `<label class="field">Value <select data-edit="value">${RES_VALUES.map((v) => `<option value="${v}" ${v === p.value ? 'selected' : ''}>${fmtOhms(v)}</option>`).join('')}</select></label>`;
      if (p.kind === 'L') h += `<label class="field">Colour <select data-edit="colour">${LEDS.map((l, i) => `<option value="${i}" ${i === p.colour ? 'selected' : ''}>${l.name} (${l.part})</option>`).join('')}</select></label>`;
      if (p.kind === 'C') h += `<label class="field">Value <select data-edit="value">${CER_VALUES.map((v) => `<option value="${v}" ${Math.abs(v - p.value) < v * 1e-6 ? 'selected' : ''}>${fmtFarads(v)}</option>`).join('')}</select></label>`;
      if (p.kind === 'E') h += `<label class="field">Value <select data-edit="value">${ELEC_VALUES.map((v) => `<option value="${v}" ${Math.abs(v - p.value) < v * 1e-6 ? 'selected' : ''}>${fmtFarads(v)}</option>`).join('')}</select></label>
        <label class="field">Rated <select data-edit="volts">${ELEC_VOLTS.map((v) => `<option value="${v}" ${v === p.volts ? 'selected' : ''}>${v} V</option>`).join('')}</select></label>`;
      if (p.kind === 'P' || p.kind === 'T') h += `<label class="field wide">Turned <input type="range" min="0" max="1000" value="${Math.round(p.pos * 1000)}" data-edit="pos"><output>${Math.round(p.pos * 100)} %</output></label>`;
      const typeSel = (list, label) => `<label class="field wide">${label} <select data-edit="type">${list.map((x, k) => `<option value="${k}" ${k === (p.type || 0) ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`;
      if (p.kind === 'G') h += typeSel(RGBS.map((x) => `${x.name} (${x.part})`), 'Type');
      if (p.kind === 'D') h += typeSel(DIODES.map((x) => `${x.name}, ${x.what}`), 'Type');
      if (p.kind === 'Q') h += typeSel(BJTS.map((x) => `${x.name} (${x.type}, pins ${x.pins.join(' ')})`), 'Type');
      if (p.kind === 'F') h += typeSel(MOSFETS.map((x) => `${x.name} (pins ${x.pins.join(' ')})`), 'Type');
      if (p.kind === 'Z') h += typeSel(BUZZERS.map((x) => `${x.name} (${x.part})`), 'Type');
      if (p.kind === 'N' || p.kind === 'K') h += `<label class="field wide">Temperature <input type="range" min="${p.kind === 'N' ? -40 : 0}" max="${p.kind === 'N' ? 125 : 150}" step="0.5" value="${p.celsius ?? 25}" data-edit="celsius"><output>${(p.celsius ?? 25).toFixed(1)} °C</output></label>`;
      // Phase 5b: what the world does to the part
      const slider = (label, key, min, max, step, value, shown) => `<label class="field wide">${label} <input type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-set="${key}"><output>${shown}</output></label>`;
      const tempSlider = (min, max, step) => `<label class="field wide">Temperature <input type="range" min="${min}" max="${max}" step="${step}" value="${p.celsius ?? 25}" data-edit="celsius"><output>${(p.celsius ?? 25).toFixed(step < 0.1 ? 4 : 1)} °C</output></label>`;
      if (p.kind === 'U') h += slider('Distance to the object', 'distance', 1, 500, 1, Math.round((p.distance ?? 1) * 100), `${Math.round((p.distance ?? 1) * 100)} cm`) + tempSlider(-20, 50, 0.5);
      if (p.kind === 'O') h += tempSlider(-55, 125, 0.0625);
      if (p.kind === 'H') h += typeSel(DHTS.map((x) => x.name), 'Type') + tempSlider(-40, 80, 0.1) + slider('Humidity', 'humidity', 0, 100, 0.1, p.humidity ?? 50, `${(p.humidity ?? 50).toFixed(1)} %RH`);
      if (p.kind === 'I') h += `<label class="switch"><input type="checkbox" data-set="motion" ${p.motion ? 'checked' : ''}><span></span>Someone moves in front of it</label>`
        + slider('Delay knob', 'delay', 3, 300, 1, p.delay ?? 5, `${p.delay ?? 5} s`)
        + `<label class="field wide">Jumper <select data-set="retrigger"><option value="1" ${(p.retrigger ?? 1) ? 'selected' : ''}>H: repeatable (motion keeps it on)</option><option value="0" ${(p.retrigger ?? 1) ? '' : 'selected'}>L: single (it goes off after the delay)</option></select></label>`;
      if (p.kind === 'A') h += `<div class="btnrow"><button data-enc="-1" title="Counter-clockwise">◀ One detent</button><button data-enc="1" title="Clockwise">One detent ▶</button><button data-encpress title="Held while you hold it">Press</button></div>`;
      if (p.kind === 'm') h += `<label class="switch"><input type="checkbox" data-set="hold" ${p.hold ? 'checked' : ''}><span></span>Hold its shaft still (stall it)</label>`;
      if (p.kind === 'W') h += `<label class="field">Colour <select data-edit="colour">${WIRE_COLOURS.map((c, i) => `<option value="${i}" ${i === p.colour ? 'selected' : ''}>${['red', 'black', 'orange', 'blue', 'green', 'white', 'violet', 'yellow'][i]}</option>`).join('')}</select></label>`;
      if (row) {
        if (p.kind === 'S' || p.kind === 'M') { /* shown with the instruments */ } else if ('GQFZNKYJUIOHAVump'.includes(p.kind)) {
          h += `<dl class="kv">${partRows(p, row)}</dl>`;
        } else {
          // passive parts carry current either way: their size is shown; for LEDs and capacitors the sign says which way
          const signed = 'LCE'.includes(p.kind), mag = (x) => (signed ? x : Math.abs(x));
          h += `<dl class="kv"><dt>Current</dt><dd>${fmtAmps(mag(row[0]))} <span class="muted">(peak ${fmtAmps(row[1])})</span></dd>
            <dt>Voltage</dt><dd>${fmtVolts(mag(row[2]))}${signed ? ' <span class="muted">(first lead against second)</span>' : ''}</dd>${p.kind === 'W' ? '' : `<dt>Power</dt><dd>${(Math.abs(row[3]) * 1e3).toFixed(2)} mW</dd>`}</dl>`;
        }
        const w = warningsOf(p, row);
        if (w.length) h += `<ul class="lab-warn">${w.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
      }
      h += `<p class="src">${esc(sourceOf(p))}</p><button class="quiet" data-act="remove">Take it out</button></div>`;
    } else {
      h += `<p class="hint">Choose a part above and click holes to place it; the Hand presses buttons, turns knobs and picks a part to see its current.
        Holes that light up together are joined inside the breadboard.</p>`;
    }
    const psu = state.parts.findIndex((q) => q.kind === 'S');
    if (psu >= 0) {
      const q = state.parts[psu];
      h += `<div class="card lab-card"><h3>Bench supply <small>constant voltage, current limit</small></h3>
        <label class="field wide">Voltage <input type="range" min="0" max="30000" step="10" value="${Math.round(q.volts * 1000)}" data-psu="volts"><output>${q.volts.toFixed(2)} V</output></label>
        <label class="field wide">Current limit <input type="range" min="0" max="3000" step="1" value="${Math.round(q.amps * 1000)}" data-psu="amps"><output>${(q.amps * 1000).toFixed(0)} mA</output></label>
        <label class="switch"><input type="checkbox" data-psu="on" ${q.on ? 'checked' : ''}><span></span>Output on</label>
        <p class="src">A typical adjustable laboratory supply (not a particular model): 1 mΩ output resistance, assumed.</p></div>`;
    }
    const met = state.parts.findIndex((q) => q.kind === 'M');
    if (met >= 0) {
      const q = state.parts[met];
      h += `<div class="card lab-card"><h3>Multimeter</h3><div class="dmm-modes" role="radiogroup">${METER_MODES.map((m, i) => `<button data-mmode="${i}" role="radio" aria-checked="${i === q.mode}">${m}</button>`).join('')}</div>
        <p class="hint">${['Volts: red against black, through the meter\'s 10 MΩ. The reading is the average, as a meter shows a PWM pin.',
          'Milliamperes, up to 200 mA: the meter is IN the circuit, so break the circuit and put the meter in the gap. Its 1 Ω shunt (typical) takes its share of the voltage.',
          'Amperes, up to 10 A, through 10 mΩ.', 'Ohms: 1.0 V behind the range resistor. Measured in circuit, as a real meter measures: take the power off first.',
          'Diode test: 3.0 V behind 2.2 kΩ (about 1 mA); OL above 2 V.', 'Continuity: sounds below 50 Ω.'][q.mode]}</p></div>`;
    }
    if (r) {
      const n = state.parts.length, pins = [];
      for (let k = 0; k < 20; k++) {
        const a = r[n * ST + k * 3], peak = r[n * ST + k * 3 + 1];
        if (hooks.pinsInLab & (1 << k)) pins.push([PIN_NAMES[k], a, peak]);
      }
      if (pins.length) {
        h += `<div class="card lab-card"><h3>The Uno's pins in the circuit</h3><table class="lab-pins"><tr><th>Pin</th><th>Current out (average)</th><th>Peak</th></tr>
          ${pins.map(([nm, a, pk]) => `<tr class="${Math.abs(pk) > 0.040 ? 'over' : Math.abs(a) > 0.020 ? 'warnrow' : ''}"><td>${nm}</td><td>${fmtAmps(a)}</td><td>${fmtAmps(pk)}</td></tr>`).join('')}</table>
          <p class="src">Absolute maximum 40 mA per pin [ATmega328P DS, Table 30-1 note]; Arduino recommends 20 mA. A pin driven high sources current (positive); driven low, it sinks it (negative).</p></div>`;
      }
      const all = [];
      state.parts.forEach((q, i) => { const w = warningsOf(q, r.slice(i * ST, i * ST + ST)); for (const x of w) all.push(`${KIND_NAMES[q.kind]} ${i + 1}: ${x}`); });
      if (all.length) h += `<div class="card lab-card"><h3>Warnings</h3><ul class="lab-warn">${all.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
    }
    panel.innerHTML = h;
  }
  function partRows(p, row) {
    const dd = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
    switch (p.kind) {
      case 'G': return dd('Red', fmtAmps(row[8])) + dd('Green', fmtAmps(row[9])) + dd('Blue', fmtAmps(row[10])) + dd('Power', `${(row[3] * 1e3).toFixed(2)} mW`);
      case 'Q': return dd('IC', fmtAmps(row[0])) + dd('IB', fmtAmps(row[8])) + dd('IC / IB', Math.abs(row[8]) > 1e-9 ? (row[0] / row[8]).toFixed(1) : '—')
        + dd(BJTS[p.type || 0].type === 'PNP' ? 'VEB' : 'VBE', fmtVolts(row[9])) + dd(BJTS[p.type || 0].type === 'PNP' ? 'VEC' : 'VCE', fmtVolts(row[10]))
        + dd('Power', `${(row[3] * 1e3).toFixed(2)} mW`);
      case 'F': return dd('ID', fmtAmps(row[0])) + dd('VGS', fmtVolts(row[8])) + dd('VDS', fmtVolts(row[9]))
        + dd('RDS', Math.abs(row[0]) > 1e-6 ? fmtOhms(Math.abs(row[9] / row[0])) : '—') + dd('Power', `${(row[3] * 1e3).toFixed(2)} mW`);
      case 'Z': return dd('Current', fmtAmps(row[0])) + dd('Driven', `${(row[9] * 100).toFixed(0)} % of the time`)
        + dd('Frequency', p.type ? (row[8] > 0 ? `${row[8].toFixed(1)} Hz` : 'not driven') : (row[9] > 0.01 ? '2400 Hz (its own)' : 'silent'))
        + dd('Sound', `${buzzDb(p, row) > 0 ? buzzDb(p, row).toFixed(0) + ' dB at 10 cm' : 'silent'} <span class="muted">(from the sheet's curve)</span>`);
      case 'N': return dd('Resistance', fmtOhms(row[8])) + dd('Current', fmtAmps(Math.abs(row[0]))) + dd('Its own heating', `${row[9].toFixed(3)} °C <span class="muted">(reported, not applied)</span>`);
      case 'K': return dd('VOUT', fmtVolts(row[8])) + dd('= temperature', `${(row[8] * 100).toFixed(1)} °C`) + dd('Supply', fmtVolts(row[10])) + dd('Output current', fmtAmps(row[9]));
      case 'Y': return dd('Armature', row[8] > 0.5 ? 'pulled in: COM to NO' : 'released: COM to NC') + dd('Coil current', `${fmtAmps(row[9])} <span class="muted">(pulls in at 53.6 mA, drops out below 7.1 mA)</span>`)
        + dd('Coil voltage', fmtVolts(row[11])) + dd('Contact current', fmtAmps(Math.abs(row[10])));
      // ---- Phase 5b ----
      case 'J': return dd('Horn', `${row[8].toFixed(1)}° <span class="muted">(${row[11] ? `moving to ${row[9].toFixed(1)}°` : 'at rest'})</span>`)
        + dd('Pulse it follows', row[10] > 0 ? `${row[10].toFixed(1)} µs <span class="muted">(0.5 ms 0°, 2.4 ms 180°)</span>` : 'none yet') + dd('Supply', fmtVolts(row[2])) + dd('Current', fmtAmps(row[0]));
      case 'U': return dd('Object at', `${(row[8] * 100).toFixed(1)} cm`) + dd('Speed of sound', `${row[10].toFixed(1)} m/s <span class="muted">(331.3 √(1 + T/273.15))</span>`)
        + dd('Last echo', row[9] > 0 ? `${row[9].toFixed(1)} µs <span class="muted">(there and back)</span>` : '—') + dd('Supply', fmtVolts(row[2]));
      case 'I': return dd('Output', row[8] > 0.5 ? 'on (3.3 V)' : 'off') + dd('State', ['warming up', 'watching', 'on: motion seen', 'blind (3 s after)'][row[11]] || '—')
        + (row[9] > 0 ? dd('Settled in', `${row[9].toFixed(1)} s`) : '') + dd('Delay', `${row[10].toFixed(0)} s`) + dd('Supply', fmtVolts(row[2]));
      case 'O': return dd('In its scratchpad', `${row[8].toFixed(4)} °C <span class="muted">(${row[9]} bits)</span>`) + dd('Converting', row[10] ? 'yes' : 'no')
        + dd('VDD', fmtVolts(row[2])) + (row[11] ? '' : dd('Powered', 'no: parasite power is not modelled'));
      case 'H': return dd('Humidity', `${row[8].toFixed(1)} %RH`) + dd('Temperature', `${row[9].toFixed(1)} °C`) + dd('Answering', row[11] ? 'now' : 'no') + dd('Supply', fmtVolts(row[2]));
      case 'A': return dd('Position', `${row[8].toFixed(0)} detents`) + dd('Contacts', `A ${row[9] ? 'closed' : 'open'}, B ${row[10] ? 'closed' : 'open'}`) + dd('Switch', row[11] ? 'pressed' : 'released');
      case 'V': return [0, 1, 2, 3].map((c) => dd(p.type ? `OUT${c + 1}` : `${c + 1}Y`, fmtVolts(row[8 + c]))).join('') + dd('Its own current (VS)', fmtAmps(row[0]))
        + dd('VS', fmtVolts(row[2]));
      case 'u': return [0, 1, 2, 3].map((c) => dd(`OUT${c + 1} sinks`, fmtAmps(row[8 + c]))).join('') + dd('OUT1 at', fmtVolts(row[2]));
      case 'm': return dd('Speed', `${row[8].toFixed(0)} r/min`) + dd('Current', fmtAmps(row[9])) + dd('Back-EMF', fmtVolts(row[10])) + dd('Across it', fmtVolts(row[2]));
      case 'p': return dd('Shaft', `${row[8].toFixed(3)}° <span class="muted">(${row[9].toFixed(0)} half-steps of 5.625°/64)</span>`) + dd('Steps lost', row[10].toFixed(0))
        + dd('Coils on', ['orange', 'yellow', 'pink', 'blue'].filter((_, c) => row[11] & (1 << c)).join(', ') || 'none') + dd('Current', fmtAmps(row[0]));
    }
    return '';
  }
  function describe(p) {
    switch (p.kind) {
      case 'R': return `${fmtOhms(p.value)}, 1/4 W, ±5 %`;
      case 'L': return `${LEDS[p.colour].name}, 5 mm`;
      case 'B': return '6 × 6 mm tactile switch';
      case 'P': return `${fmtOhms(p.value)}, linear, 9 mm`;
      case 'T': return `${fmtOhms(p.value)}, ¼ in square`;
      case 'C': return `${fmtFarads(p.value)}, 50 V`;
      case 'E': return `${fmtFarads(p.value)}, ${p.volts} V`;
      case 'W': return `${(p.metres * 100).toFixed(1)} cm, 22 AWG`;
      case 'G': return `${RGBS[p.type || 0].name}, 5 mm`;
      case 'D': return DIODES[p.type || 0].name;
      case 'Q': return `${BJTS[p.type || 0].name}, ${BJTS[p.type || 0].type}`;
      case 'F': return `${MOSFETS[p.type || 0].name}, N-channel`;
      case 'Z': return `${BUZZERS[p.type || 0].name}, 12 mm`;
      case 'N': return '10 kΩ at 25 °C, B 3977 K';
      case 'K': return '10 mV/°C';
      case 'Y': return '5 V coil, form C';
      case 'J': return 'micro servo, 180°';
      case 'U': return 'ultrasonic, 2 cm to 4 m';
      case 'I': return 'passive infrared';
      case 'O': return '1-Wire, 9-12 bits';
      case 'H': return `${DHTS[p.type || 0].name}, humidity and temperature`;
      case 'A': return '24 detents, push switch';
      case 'V': return DRIVERS[p.type || 0].name;
      case 'u': return 'seven Darlington pairs';
      case 'm': return '1.5-3 V hobby motor';
      case 'p': return '5 V, 2048 steps a turn';
      default: return '';
    }
  }
  function sourceOf(p) {
    switch (p.kind) {
      case 'R': return 'Yageo CFR-25 data sheet (V.2, 2023): 1/4 W at 70 °C, 250 V.';
      case 'L': { const L = LEDS[p.colour]; return `${L.part}: fitted to its Forward Current vs. Forward Voltage curve; ratings ${L.ifMax} mA continuous, ${L.ifp} mA peak, ${L.pd} mW, 5 V reverse.`; }
      case 'B': return 'Omron B3F: contact 100 mΩ, bounce 5 ms max. (the bounce\'s pattern within that is assumed), rated 1 to 50 mA.';
      case 'P': return 'Bourns PTV09: ±20 %, residual resistance 500 Ω max. at each end (taken at the maximum), 0.05 W.';
      case 'T': return 'Bourns 3362: ±10 %, end resistance 1 % (100 Ω for 10 kΩ), 0.5 W.';
      case 'C': return 'Vishay K series: 50 V; insulation resistance 100 GΩ or 1000 ΩF, whichever is less.';
      case 'E': return 'Nichicon UVR: leakage 0.01 CV µA; series resistance from tan δ at 120 Hz. Mind the polarity: the stripe is the minus lead.';
      case 'W': return '22 AWG solid copper, 53 mΩ per metre; 20 mΩ per breadboard contact (assumed: BusBoard gives no figure).';
      case 'G': { const g = RGBS[p.type || 0]; return `${g.part}: each colour fitted to its own Forward Current vs. Forward Voltage curve; red ${g.ifMax[0]} mA, green ${g.ifMax[1]} mA, blue ${g.ifMax[2]} mA continuous.`; }
      case 'D': return DIODES[p.type || 0].src;
      case 'Q': return BJTS[p.type || 0].src;
      case 'F': return MOSFETS[p.type || 0].src;
      case 'Z': return BUZZERS[p.type || 0].src;
      case 'N': return 'Vishay NTCLE100E3103: R(T) by the sheet\'s own Steinhart-Hart law (it agrees with its table within 0.05 %); 7 mW/K; -40 to 125 °C.';
      case 'K': return 'TI LM35 (SNIS159H): 10 mV/°C; 56 µA quiescent; 0.4 Ω output (its load regulation); it only sources; 4-30 V.';
      case 'J': return 'TowerPro SG90: 0.1 s per 60° at 4.8 V; its two sheets disagree on the pulses (1-2 ms, 0.5-2.4 ms): 0.5-2.4 ms is used. Its current (220 mA moving, 6 mA at rest) is assumed.';
      case 'U': return 'HC-SR04: 5 V, 15 mA; a 10 µs trigger; the echo high for the flight there and back; 2 cm to 4 m. Assumed: the echo starts 200 µs after the trigger, and stays high 38 ms when nothing is in range.';
      case 'I': return 'HC-SR501 (with its BISS0001): 3.3 V out; delay 3 s to 5 min; blind about 3 s afterwards; H repeatable, L single. Assumed: 30 s to settle after power.';
      case 'O': return 'Maxim DS18B20 (19-7487 Rev 6): 1-Wire timing and commands as its sheet; 750 ms at 12 bits (the maximum, used as the time). Its serial number is made up per part. Parasite power is not modelled: wire VDD.';
      case 'H': return DHTS[p.type || 0].src;
      case 'A': return 'Bourns PEC11R-4220F-S0024: 24 detents and pulses a turn; contact bounce 2 ms max.; 10 mA at 5 V. Assumed: one detent turned in 20 ms, with 1-3 bounces at each change.';
      case 'V': return p.type ? 'ST L298 (DS0218 Rev 5): drops from its typical figures, 1.35 V source and 1.2 V sink at 1 A; no clamp diodes: add your own across the load. Its Multiwatt15 pins are put on one row.'
        : 'TI L293D (SLRS008D): VOH = VCC2 - 1.4 V, VOL 1.2 V at 0.6 A (typical); its own clamp diodes; inputs low below 1.5 V, high above 2.3 V; VCC1 (pin 16) must be 4.5 V or more.';
      case 'u': return 'TI ULN2003A (SLRS027T): 2.7 kΩ into each Darlington pair, clamp diodes to COM; VCE(sat) 0.9 V typ. at 100 mA. Its transistors modelled as the P2N2222A (assumed).';
      case 'm': return 'Mabuchi FA-130RA-18100, its table at 3 V: no load 12 300 r/min, 0.15 A; stall 2.10 A, 3.53 mN m. Its inertia is assumed (a 20 ms time constant); no inductance.';
      case 'p': return '28BYJ-48: 50 Ω per phase, gear 1:64; follows up to 1000 steps a second (600 from rest). Assumed: the first field only lines the rotor up; a pattern of coils must last 100 µs to act.';
      case 'Y': return 'Songle SRD-05VDC-SL-C: 70 Ω coil, pull-in 75 %, drop-out 10 %; 2.85 ms of armature travel and 0.20 H, both derived from its timing graph (assumed); contacts 100 mΩ, 7 A at 28 V DC. Put a diode across the coil.';
      default: return '';
    }
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  panel.addEventListener('input', (e) => {
    const t = e.target, p = state.parts[state.sel];
    if (t.dataset.edit === 'pos' && p) {
      p.pos = +t.value / 1000; t.nextElementSibling.textContent = `${Math.round(p.pos * 100)} %`;
      hooks.post({ type: 'lab-pot', part: state.sel, pos: p.pos }); drawPart(state.sel); hooks.save({ board: state.board, parts: state.parts });
    }
    if (t.dataset.edit === 'celsius' && p) {
      p.celsius = +t.value; t.nextElementSibling.textContent = `${p.celsius.toFixed(p.kind === 'O' ? 4 : 1)} °C`;
      hooks.post({ type: 'lab-temp', part: state.sel, celsius: p.celsius }); hooks.save({ board: state.board, parts: state.parts });
    }
    if (t.dataset.set && p && t.type === 'range') {
      const v = +t.value, k = t.dataset.set;
      if (k === 'distance') { p.distance = v / 100; t.nextElementSibling.textContent = `${v} cm`; }
      if (k === 'humidity') { p.humidity = v; t.nextElementSibling.textContent = `${v.toFixed(1)} %RH`; }
      if (k === 'delay') { p.delay = v; t.nextElementSibling.textContent = `${v} s`; }
      settings(state.sel, p); hooks.save({ board: state.board, parts: state.parts });
    }
    if (t.dataset.psu === 'volts' || t.dataset.psu === 'amps') {
      const i = state.parts.findIndex((q) => q.kind === 'S'), q = state.parts[i];
      if (t.dataset.psu === 'volts') { q.volts = +t.value / 1000; t.nextElementSibling.textContent = `${q.volts.toFixed(2)} V`; }
      else { q.amps = +t.value / 1000; t.nextElementSibling.textContent = `${(q.amps * 1000).toFixed(0)} mA`; }
      hooks.post({ type: 'lab-psu', part: i, volts: q.volts, amps: q.amps, on: q.on }); hooks.save({ board: state.board, parts: state.parts });
    }
  });
  panel.addEventListener('change', (e) => {
    const t = e.target, p = state.parts[state.sel];
    if (t.dataset.psu === 'on') {
      const i = state.parts.findIndex((q) => q.kind === 'S'), q = state.parts[i];
      q.on = t.checked; hooks.post({ type: 'lab-psu', part: i, volts: q.volts, amps: q.amps, on: q.on }); hooks.save({ board: state.board, parts: state.parts }); draw();
      return;
    }
    if (p && t.dataset.set && t.type !== 'range') {           // Phase 5b: a switch or a choice that is not a part of the circuit
      if (t.dataset.set === 'motion') p.motion = t.checked;
      if (t.dataset.set === 'hold') p.hold = t.checked;
      if (t.dataset.set === 'retrigger') p.retrigger = +t.value;
      settings(state.sel, p); hooks.save({ board: state.board, parts: state.parts });
      return;
    }
    if (!p || !t.dataset.edit || t.dataset.edit === 'pos' || t.dataset.edit === 'celsius') return;
    p[t.dataset.edit] = +t.value;
    if (t.dataset.edit === 'type') state.values[p.kind] = p.type;
    if (t.dataset.edit === 'value' && p.kind === 'R') state.values.R = p.value;
    send();
  });
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.act === 'remove' && state.sel >= 0) { state.parts.splice(state.sel, 1); state.sel = -1; send(); }
    if (b.dataset.enc !== undefined && state.sel >= 0) hooks.post({ type: 'lab-set', part: state.sel, key: LAB_SET.TURN, value: +b.dataset.enc });
    if (b.dataset.mmode !== undefined) { const i = state.parts.findIndex((q) => q.kind === 'M'); state.parts[i].mode = +b.dataset.mmode; send(); }
  });
  // the encoder's push switch: held while the pointer is
  panel.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-encpress]');
    if (!b || state.sel < 0) return;
    const i = state.sel;
    hooks.post({ type: 'lab-set', part: i, key: LAB_SET.PRESS, value: 1 }); b.classList.add('down');
    const up = () => { hooks.post({ type: 'lab-set', part: i, key: LAB_SET.PRESS, value: 0 }); b.classList.remove('down'); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointerup', up);
  });
  function drawPart(i) {
    const el = svg.querySelector(`.parts > .part[data-i="${i}"]`);
    if (el) el.outerHTML = partSVG(state.parts[i], i);
    applyReport();
  }

  // ---- the pointer ----
  function holeAt(ev) {
    const t = ev.target.closest('[data-h]');
    if (t) return +t.dataset.h;
    // near a hole: the nearest within 1.6 mm
    const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    const m = svg.getScreenCTM(); if (!m) return null;
    const q = pt.matrixTransform(m.inverse());
    let best = null, bd = 1.6;
    for (const el of svg.querySelectorAll('[data-h]')) {
      const [x, y] = holeXY(+el.dataset.h), d = Math.hypot(x - q.x, y - q.y);
      if (d < bd) { bd = d; best = +el.dataset.h; }
    }
    return best;
  }
  function say(text) { msg.textContent = text; msg.hidden = !text; clearTimeout(say.t); if (text) say.t = setTimeout(() => { msg.hidden = true; }, 4200); }
  function setTool(t) {
    state.tool = t; state.pending = [];
    for (const b of host.querySelectorAll('[data-ltool]')) b.setAttribute('aria-checked', String(b.dataset.ltool === t));
    svg.classList.toggle('placing', t !== 'select' && t !== 'X');
    hooks.help(TOOL_HELP[t] || '');
    drawGhost();
  }
  const TOOL_HELP = {
    select: 'Hand: press a button, drag a knob up or down to turn it, click any part to see its current and voltage.',
    W: 'Wire: click a hole or one of the Uno\'s header sockets, then another.',
    R: 'Resistor: click the hole for one lead, then the other.', L: 'LED: click the hole for the anode (the long leg), then the cathode.',
    B: 'Button: across the centre channel, its top legs in row e. R turns it: then both legs of one side share a strip, and the button seems always pressed, the classic mistake.',
    P: 'Potentiometer: three pins in a row, 5 mm apart. R stands it on end.', T: 'Trimmer: pins in a triangle.',
    C: 'Ceramic capacitor: either way round.', E: 'Electrolytic capacitor: the + lead first, then the − (the striped side).',
    S: 'Bench supply: click the hole for its red (+) lead, then the black (−).', M: 'Multimeter: the red lead, then the black. Choose its function in the panel.',
    G: 'RGB LED: click where its first leg (red) goes; the four legs follow in a row: red, common (the long one), blue, green. R stands it on end. Its type (common cathode or anode) is chosen in the panel.',
    D: 'Diode: click the hole for the anode, then the cathode (the banded end). Choose 1N4148, 1N4007 or the 1N5231B Zener in the panel.',
    Q: 'Transistor: click where its first leg goes; the three follow in a row. Mind the pin order: BC547B and P2N2222A are C B E, the 2N3906 is E B C (flat face towards you).',
    F: 'MOSFET: click where its first leg goes. 2N7000: S G D; IRLZ44N: G D S.',
    Z: 'Buzzer: click the hole for its + leg, then the −. Active (it sounds by itself) or passive (it sounds at the frequency you drive, with tone()).',
    N: 'Thermistor: either way round. Its temperature is set in the panel.',
    K: 'LM35: click where +VS goes; VOUT and GND follow (flat face towards you). Its temperature is set in the panel.',
    Y: 'Relay: across the centre channel; click the hole in row e for its COM pin. Coil 1 and 2, COM, NO and NC are marked.',
    J: 'Servo: click where its brown lead (ground) goes; red (+) and orange (signal) follow. Its horn shows the angle.',
    U: 'Ultrasonic sensor: click where VCC goes; Trig, Echo and GND follow. Set the distance to the object in the panel.',
    I: 'Motion sensor: click where VCC goes; OUT and GND follow. Make someone move, set its delay and jumper in the panel.',
    O: 'DS18B20: click where GND goes; DQ and VDD follow (flat face towards you). DQ needs a 4.7 kΩ pull-up to 5 V.',
    H: 'DHT11 or DHT22: click where VDD goes; DATA, NC and GND follow. DATA needs a pull-up (10 kΩ).',
    A: 'Rotary encoder: click a hole in the top half for pin A; C and B follow, its switch\'s pins land across the channel. Turn it in the panel.',
    V: 'L293D: across the centre channel, click the hole in row f for its pin 1 (1,2EN). VCC1 (pin 16) is the logic supply, VCC2 (pin 8) the motors\'.',
    V2: 'L298: click where its pin 1 (sense A) goes; the 15 pins follow in a row. Join sense A and B to ground for a simple circuit.',
    u: 'ULN2003A: across the centre channel, click the hole in row f for its pin 1 (input 1). Pin 8 to ground, pin 9 (COM) to the motor\'s supply.',
    m: 'DC motor: click a hole for one lead, then the other. It needs far more current than a pin gives: drive it through a bridge.',
    p: 'Stepper: click where its red lead goes; orange, yellow, pink and blue follow. Red to 5 V, the others to a ULN2003A\'s outputs.',
    X: 'Remove: click a part to take it out.',
  };
  function place(h) {
    const t = state.tool;
    if (!holeExists(state.board, h)) return;
    if (MULTI.has(t)) {
      const legs = legsOf(t, h, state.orient);
      if (!legs || !legs.every((x) => holeExists(state.board, x))) {
        say(t === 'B' && state.orient % 2 === 0 ? 'A 6 × 6 mm button straddles the centre channel: click a hole in row e.'
          : t === 'Y' ? 'The relay straddles the centre channel: click a hole in row e.'
          : t === 'V' || t === 'u' ? 'A DIP-16 chip straddles the centre channel: click the hole in row f for its pin 1.'
          : t === 'A' ? 'The encoder\'s three pins go in the top half (rows a-e); its switch pins land across the channel.' : 'It does not fit there.');
        return;
      }
      const np = { kind: kindOfTool(t), holes: legs, value: state.values[t] || 1e4, pos: 0.5 };
      if ('GQFH'.includes(t)) np.type = state.values[t] || 0;
      if (t === 'K' || t === 'O') np.celsius = 25;
      if (t === 'V' || t === 'V2') np.type = t === 'V2' ? 1 : 0;
      if (t === 'U') { np.distance = 1.0; np.celsius = 20; }
      if (t === 'H') { np.celsius = 25; np.humidity = 50; }
      if (t === 'I') { np.delay = 5; np.retrigger = 1; np.motion = false; }
      state.parts.push(np);
      state.sel = state.parts.length - 1;
      send(); return;
    }
    if (h >= SOCKET && t !== 'W') { say('Only a wire goes into the Uno\'s header sockets.'); return; }
    if (!state.pending.length) { state.pending = [h]; drawGhost(); return; }
    const a = state.pending[0];
    if (a === h) { state.pending = []; drawGhost(); return; }
    state.pending = [];
    if ((t === 'S' || t === 'M') && state.parts.some((p) => p.kind === t)) state.parts = state.parts.filter((p) => p.kind !== t);   // one of each
    const p = { kind: t, holes: [a, h] };
    if (t === 'R') p.value = state.values.R;
    if (t === 'L') p.colour = state.values.L;
    if (t === 'C') p.value = state.values.C;
    if (t === 'E') { p.value = state.values.E; p.volts = state.values.Ev; }
    if (t === 'W') {
      const [x1, y1] = holeXY(a), [x2, y2] = holeXY(h);
      p.metres = Math.max(0.02, Math.hypot(x2 - x1, y2 - y1) * 1.3 / 1000 + 0.01);
      p.colour = state.wireColour; state.wireColour = (state.wireColour + 1) % WIRE_COLOURS.length;
    }
    if (t === 'S') { p.volts = 5; p.amps = 0.1; p.on = true; }
    if (t === 'M') p.mode = 0;
    if (t === 'D' || t === 'Z') p.type = state.values[t] || 0;
    if (t === 'N') p.celsius = 25;
    if (t === 'm') p.hold = false;
    state.parts.push(p);
    state.sel = state.parts.length - 1;
    send();
  }
  let drag = null;
  svg.addEventListener('pointerdown', (e) => {
    unlock();
    const press = e.target.closest('[data-press]'), knob = e.target.closest('[data-knob]');
    if (state.tool === 'select' && press) {
      const i = +press.dataset.press;
      state.parts[i].held = true; hooks.post({ type: 'lab-button', part: i, pressed: true });
      drag = { button: i }; drawPart(i); e.preventDefault(); svg.setPointerCapture(e.pointerId); return;
    }
    if (state.tool === 'select' && knob) {
      const i = +knob.dataset.knob;
      drag = { knob: i, y: e.clientY, pos: state.parts[i].pos }; state.sel = i; renderPanel();
      e.preventDefault(); svg.setPointerCapture(e.pointerId); return;
    }
    const partEl = e.target.closest('.part:not(.ghostpart), .ibox');
    if (state.tool === 'X' && partEl) { state.parts.splice(+partEl.dataset.i, 1); state.sel = -1; send(); return; }
    if (state.tool === 'select') { state.sel = partEl ? +partEl.dataset.i : -1; draw(); renderPanel(); return; }
    const h = holeAt(e);
    if (h !== null) place(h);
  });
  svg.addEventListener('pointermove', (e) => {
    if (drag && drag.knob !== undefined) {
      const p = state.parts[drag.knob];
      p.pos = Math.max(0, Math.min(1, drag.pos + (drag.y - e.clientY) / 160));
      hooks.post({ type: 'lab-pot', part: drag.knob, pos: p.pos }); drawPart(drag.knob);
      const r = panel.querySelector('[data-edit=pos]'); if (r) { r.value = Math.round(p.pos * 1000); r.nextElementSibling.textContent = `${Math.round(p.pos * 100)} %`; }
      return;
    }
    const h = state.tool === 'select' || state.tool === 'X' ? null : holeAt(e);
    const over = e.target.closest('[data-h]');
    tip.hidden = !over;
    if (over) {
      const r = host.getBoundingClientRect();
      tip.textContent = holeName(state.board, +over.dataset.h);
      tip.style.left = `${e.clientX - r.left}px`; tip.style.top = `${e.clientY - r.top}px`;
    }
    if (h !== state.hover) { state.hover = h; drawGhost(); }
  });
  const end = () => {
    if (drag && drag.button !== undefined) {
      const i = drag.button; state.parts[i].held = false;
      hooks.post({ type: 'lab-button', part: i, pressed: false }); drawPart(i);
    }
    if (drag && drag.knob !== undefined) hooks.save({ board: state.board, parts: state.parts });
    drag = null;
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('pointerleave', () => { tip.hidden = true; if (state.hover !== null) { state.hover = null; drawGhost(); } });
  for (const b of host.querySelectorAll('[data-ltool]')) b.onclick = () => setTool(b.dataset.ltool);
  host.querySelector('#lab-board').onchange = (e) => {
    const nb = +e.target.value;
    const keep = state.parts.filter((p) => p.holes.every((h) => holeExists(nb, h)));
    if (keep.length < state.parts.length) say(`${state.parts.length - keep.length} part(s) did not fit on the smaller breadboard and were taken out.`);
    state.board = nb; state.parts = keep; state.sel = -1; send();
  };
  host.querySelector('[data-lact=turn]').onclick = () => { state.orient++; drawGhost(); };
  host.querySelector('[data-lact=clear]').onclick = () => { state.parts = []; state.sel = -1; send(); };
  host.querySelector('[data-lact=examples]').onclick = (e) => { e.stopPropagation(); hooks.examples(e.currentTarget); };
  window.addEventListener('keydown', (e) => {
    if (!hooks.active() || e.target.closest('input,select,textarea,.cm-editor')) return;
    if (e.key === 'r' || e.key === 'R') { state.orient++; drawGhost(); }
    if (e.key === 'Escape') { state.pending = []; drawGhost(); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && state.sel >= 0) { state.parts.splice(state.sel, 1); state.sel = -1; send(); }
  });

  setTool('select');
  draw(); renderPanel();
  let panelTick = 0;
  return {
    send,
    setReport(r) { if (r && r.length !== state.parts.length * ST + 60) return; state.report = r; applyReport(); if (++panelTick % 6 === 0) renderPanel(); },
    loaded(n) { if (n < 0) say('The board refused the circuit (a part in a hole that does not exist).'); },
    load(desc) { state.board = desc.board; state.parts = desc.parts.map((p) => ({ ...p })); state.sel = -1; host.querySelector('#lab-board').value = String(state.board); send(); },
    get parts() { return state.parts; },
  };
}

// ---- examples: circuits a learner builds first ----------------------------------------------------------------
const H = (c, r) => (c - 1) * 16 + (typeof r === 'number' ? r : 'abcdefghij'.indexOf(r));
const S_ = (name) => 4096 + SOCKET_NAMES.indexOf(name);
const TOP_N = 10, TOP_P = 11;
export const LAB_EXAMPLES = [
  { id: 'led13', title: 'An LED and 220 Ω on pin 13 (upload "Blink")', desc: {
    board: 830, parts: [
      { kind: 'W', holes: [S_('13'), H(10, 'a')], metres: 0.12, colour: 2 },
      { kind: 'L', holes: [H(10, 'c'), H(13, 'c')], colour: 0 },
      { kind: 'R', holes: [H(13, 'e'), H(13, TOP_N)], value: 220 },
      { kind: 'W', holes: [S_('GND'), H(3, TOP_N)], metres: 0.10, colour: 1 }] } },
  { id: 'button', title: 'A button on pin 2, an LED on pin 12 (upload "Button and LED")', desc: {
    board: 830, parts: [
      { kind: 'W', holes: [S_('GND'), H(3, TOP_N)], metres: 0.10, colour: 1 },
      { kind: 'B', holes: [H(20, 'e'), H(20, 'f'), H(22, 'e'), H(22, 'f')] },
      { kind: 'W', holes: [S_('2'), H(20, 'a')], metres: 0.12, colour: 3 },
      { kind: 'W', holes: [H(22, 'j'), H(22, 13)], metres: 0.03, colour: 1 },
      { kind: 'W', holes: [H(1, TOP_N), H(1, 13)], metres: 0.06, colour: 1 },
      { kind: 'W', holes: [S_('12'), H(30, 'a')], metres: 0.12, colour: 2 },
      { kind: 'L', holes: [H(30, 'c'), H(33, 'c')], colour: 1 },
      { kind: 'R', holes: [H(33, 'e'), H(33, TOP_N)], value: 330 }] } },
  { id: 'pot', title: 'A potentiometer on A0 (upload "Read a potentiometer")', desc: {
    board: 830, parts: [
      { kind: 'W', holes: [S_('5V'), H(3, TOP_P)], metres: 0.10, colour: 0 },
      { kind: 'W', holes: [S_('GND'), H(4, TOP_N)], metres: 0.10, colour: 1 },
      { kind: 'P', holes: [H(20, 'c'), H(22, 'c'), H(24, 'c')], value: 1e4, pos: 0.5 },
      { kind: 'W', holes: [H(20, 'a'), H(20, TOP_N)], metres: 0.03, colour: 1 },
      { kind: 'W', holes: [H(24, 'a'), H(24, TOP_P)], metres: 0.03, colour: 0 },
      { kind: 'W', holes: [H(22, 'e'), S_('A0')], metres: 0.12, colour: 2 }] } },
  { id: 'rc', title: 'Pin 9\'s PWM through an RC filter, the meter across it (upload "PWM through a filter")', desc: {
    board: 830, parts: [
      { kind: 'W', holes: [S_('GND'), H(3, TOP_N)], metres: 0.10, colour: 1 },
      { kind: 'W', holes: [S_('~9'), H(30, 'a')], metres: 0.12, colour: 2 },
      { kind: 'R', holes: [H(30, 'c'), H(34, 'c')], value: 1e4 },
      { kind: 'E', holes: [H(34, 'e'), H(34, TOP_N)], value: 10e-6, volts: 16 },
      { kind: 'M', holes: [H(34, 'd'), H(40, TOP_N)], mode: 0 }] } },
  { id: 'supply', title: 'The bench supply, a resistor and an LED (no Uno needed)', desc: {
    board: 830, parts: [
      { kind: 'S', holes: [H(2, TOP_P), H(2, TOP_N)], volts: 9, amps: 0.05, on: true },
      { kind: 'R', holes: [H(10, TOP_P), H(10, 'a')], value: 470 },
      { kind: 'L', holes: [H(10, 'c'), H(13, 'c')], colour: 3 },
      { kind: 'M', holes: [H(13, 'e'), H(13, TOP_N)], mode: 1 }] } },
  // Phase 5a
  { id: 'rgb', title: 'An RGB LED on pins 9, 10 and 11 (upload "RGB colour mixing")', desc: {
    board: 830, parts: [
      { kind: 'W', holes: [S_('GND'), H(3, TOP_N)], metres: 0.10, colour: 1 },
      { kind: 'G', holes: [H(20, 'c'), H(21, 'c'), H(22, 'c'), H(23, 'c')], type: 0 },
      { kind: 'W', holes: [H(21, 'a'), H(21, TOP_N)], metres: 0.03, colour: 1 },
      { kind: 'W', holes: [S_('~9'), H(30, 'a')], metres: 0.12, colour: 0 },
      { kind: 'R', holes: [H(30, 'c'), H(20, 'a')], value: 220 },
      { kind: 'W', holes: [S_('~10'), H(34, 'a')], metres: 0.12, colour: 4 },
      { kind: 'R', holes: [H(34, 'c'), H(23, 'a')], value: 220 },
      { kind: 'W', holes: [S_('~11'), H(38, 'a')], metres: 0.12, colour: 3 },
      { kind: 'R', holes: [H(38, 'c'), H(22, 'a')], value: 220 }] } },
  { id: 'relay', title: 'A relay switched by a transistor on pin 7 (upload "A relay and a transistor")', desc: {
    board: 830, parts: [
      { kind: 'W', holes: [S_('5V'), H(3, TOP_P)], metres: 0.10, colour: 0 },
      { kind: 'W', holes: [S_('GND'), H(4, TOP_N)], metres: 0.10, colour: 1 },
      { kind: 'W', holes: [H(2, TOP_N), H(2, 13)], metres: 0.07, colour: 1 },
      { kind: 'Q', holes: [H(20, 'c'), H(21, 'c'), H(22, 'c')], type: 1 },
      { kind: 'W', holes: [H(22, 'a'), H(22, TOP_N)], metres: 0.03, colour: 1 },
      { kind: 'W', holes: [S_('7'), H(26, 'a')], metres: 0.12, colour: 2 },
      { kind: 'R', holes: [H(26, 'c'), H(21, 'a')], value: 1000 },
      { kind: 'Y', holes: [H(32, 'e'), H(32, 'f'), H(30, 'e'), H(36, 'f'), H(36, 'e')] },
      { kind: 'W', holes: [H(32, 'a'), H(32, TOP_P)], metres: 0.03, colour: 0 },
      { kind: 'W', holes: [H(32, 'j'), H(20, 'b')], metres: 0.08, colour: 6 },
      { kind: 'D', holes: [H(32, 'i'), H(32, 'b')], type: 1 },
      { kind: 'W', holes: [H(30, 'a'), H(30, TOP_P)], metres: 0.03, colour: 0 },
      { kind: 'L', holes: [H(36, 'h'), H(40, 'h')], colour: 1 },
      { kind: 'R', holes: [H(40, 'j'), H(40, 13)], value: 330 }] } },
  { id: 'buzzer', title: 'A passive buzzer and 150 Ω on pin 8 (upload "A melody on a passive buzzer")', desc: {
    board: 830, parts: [
      { kind: 'W', holes: [S_('GND'), H(3, TOP_N)], metres: 0.10, colour: 1 },
      { kind: 'Z', holes: [H(20, 'c'), H(23, 'c')], type: 1 },
      { kind: 'W', holes: [S_('8'), H(16, 'a')], metres: 0.12, colour: 2 },
      { kind: 'R', holes: [H(16, 'c'), H(20, 'a')], value: 150 },
      { kind: 'W', holes: [H(23, 'a'), H(23, TOP_N)], metres: 0.03, colour: 1 }] } },
  { id: 'thermo', title: 'Two thermometers: an LM35 on A0, an NTC on A1 (upload "Two thermometers")', desc: {
    board: 830, parts: [
      { kind: 'W', holes: [S_('5V'), H(3, TOP_P)], metres: 0.10, colour: 0 },
      { kind: 'W', holes: [S_('GND'), H(4, TOP_N)], metres: 0.10, colour: 1 },
      { kind: 'K', holes: [H(20, 'c'), H(21, 'c'), H(22, 'c')], celsius: 25 },
      { kind: 'W', holes: [H(20, 'a'), H(20, TOP_P)], metres: 0.03, colour: 0 },
      { kind: 'W', holes: [H(22, 'a'), H(22, TOP_N)], metres: 0.03, colour: 1 },
      { kind: 'W', holes: [H(21, 'a'), S_('A0')], metres: 0.12, colour: 2 },
      { kind: 'R', holes: [H(30, TOP_P), H(30, 'a')], value: 10000 },
      { kind: 'N', holes: [H(30, 'd'), H(30, TOP_N)], celsius: 25 },
      { kind: 'W', holes: [H(30, 'b'), S_('A1')], metres: 0.12, colour: 3 }] } },
  // Phase 5b: parts that keep time
  { id: 'servo', title: 'A servo on pin 9 (upload "A servo sweeps")', desc: {
    board: 830, parts: [
      { kind: 'W', holes: [S_('5V'), H(3, TOP_P)], metres: 0.10, colour: 0 },
      { kind: 'W', holes: [S_('GND'), H(4, TOP_N)], metres: 0.10, colour: 1 },
      { kind: 'J', holes: [H(20, 'c'), H(21, 'c'), H(22, 'c')] },
      { kind: 'W', holes: [H(20, 'a'), H(20, TOP_N)], metres: 0.03, colour: 1 },
      { kind: 'W', holes: [H(21, 'a'), H(21, TOP_P)], metres: 0.03, colour: 0 },
      { kind: 'W', holes: [S_('~9'), H(22, 'a')], metres: 0.12, colour: 2 }] } },
  { id: 'sonar', title: 'An ultrasonic distance sensor, Trig 7, Echo 8 (upload "Distance by ultrasound")', desc: {
    board: 830, parts: [
      { kind: 'W', holes: [S_('5V'), H(3, TOP_P)], metres: 0.10, colour: 0 },
      { kind: 'W', holes: [S_('GND'), H(4, TOP_N)], metres: 0.10, colour: 1 },
      { kind: 'U', holes: [H(20, 'c'), H(21, 'c'), H(22, 'c'), H(23, 'c')], distance: 1.0, celsius: 20 },
      { kind: 'W', holes: [H(20, 'a'), H(20, TOP_P)], metres: 0.03, colour: 0 },
      { kind: 'W', holes: [H(23, 'a'), H(23, TOP_N)], metres: 0.03, colour: 1 },
      { kind: 'W', holes: [S_('7'), H(21, 'a')], metres: 0.12, colour: 2 },
      { kind: 'W', holes: [S_('8'), H(22, 'a')], metres: 0.12, colour: 3 }] } },
  { id: 'ds18b20', title: 'A DS18B20 on pin 2, 4.7 kΩ pull-up (upload "A DS18B20 on one wire")', desc: {
    board: 830, parts: [
      { kind: 'W', holes: [S_('5V'), H(3, TOP_P)], metres: 0.10, colour: 0 },
      { kind: 'W', holes: [S_('GND'), H(4, TOP_N)], metres: 0.10, colour: 1 },
      { kind: 'O', holes: [H(20, 'c'), H(21, 'c'), H(22, 'c')], celsius: 23.5 },
      { kind: 'W', holes: [H(20, 'a'), H(20, TOP_N)], metres: 0.03, colour: 1 },
      { kind: 'W', holes: [H(22, 'a'), H(22, TOP_P)], metres: 0.03, colour: 0 },
      { kind: 'R', holes: [H(21, 'b'), H(21, TOP_P)], value: 4700 },
      { kind: 'W', holes: [S_('2'), H(21, 'a')], metres: 0.12, colour: 3 }] } },
  { id: 'dht22', title: 'A DHT22 on pin 2, 10 kΩ pull-up (upload "Humidity and temperature")', desc: {
    board: 830, parts: [
      { kind: 'W', holes: [S_('5V'), H(3, TOP_P)], metres: 0.10, colour: 0 },
      { kind: 'W', holes: [S_('GND'), H(4, TOP_N)], metres: 0.10, colour: 1 },
      { kind: 'H', holes: [H(20, 'c'), H(21, 'c'), H(22, 'c'), H(23, 'c')], type: 1, celsius: 22.4, humidity: 48.5 },
      { kind: 'W', holes: [H(20, 'a'), H(20, TOP_P)], metres: 0.03, colour: 0 },
      { kind: 'W', holes: [H(23, 'a'), H(23, TOP_N)], metres: 0.03, colour: 1 },
      { kind: 'R', holes: [H(21, 'b'), H(21, TOP_P)], value: 10000 },
      { kind: 'W', holes: [S_('2'), H(21, 'a')], metres: 0.12, colour: 3 }] } },
  { id: 'motor', title: 'A DC motor through an L293D, from a 5 V bench supply (upload "A DC motor through an L293D")', desc: {
    board: 830, parts: [
      { kind: 'W', holes: [S_('5V'), H(3, TOP_P)], metres: 0.10, colour: 0 },
      { kind: 'W', holes: [S_('GND'), H(3, 13)], metres: 0.12, colour: 1 },
      { kind: 'V', type: 0, holes: [...[20, 21, 22, 23, 24, 25, 26, 27].map((c) => H(c, 'f')), ...[27, 26, 25, 24, 23, 22, 21, 20].map((c) => H(c, 'e'))] },
      { kind: 'W', holes: [H(20, 'a'), H(20, TOP_P)], metres: 0.03, colour: 0 },         // VCC1, the logic supply
      { kind: 'W', holes: [S_('~9'), H(20, 'j')], metres: 0.14, colour: 2 },             // 1,2EN
      { kind: 'W', holes: [S_('4'), H(21, 'j')], metres: 0.14, colour: 3 },              // 1A
      { kind: 'W', holes: [S_('7'), H(26, 'j')], metres: 0.14, colour: 4 },              // 2A
      { kind: 'W', holes: [H(23, 'j'), H(23, 13)], metres: 0.03, colour: 1 },            // ground
      { kind: 'W', holes: [H(22, 'i'), H(33, 'i')], metres: 0.05, colour: 5 },           // 1Y
      { kind: 'W', holes: [H(25, 'h'), H(37, 'h')], metres: 0.05, colour: 5 },           // 2Y
      { kind: 'm', holes: [H(33, 'g'), H(37, 'g')], hold: false },                       // the motor between them
      { kind: 'S', holes: [H(27, 'h'), H(31, 13)], volts: 5, amps: 2, on: true }] } },   // VCC2, the motor's supply
  { id: 'stepper', title: 'A stepper motor through a ULN2003A on pins 8-11 (upload "A stepper motor")', desc: {
    board: 830, parts: [
      { kind: 'W', holes: [S_('5V'), H(3, TOP_P)], metres: 0.10, colour: 0 },
      { kind: 'W', holes: [S_('GND'), H(4, 13)], metres: 0.12, colour: 1 },
      { kind: 'u', holes: [...[40, 41, 42, 43, 44, 45, 46, 47].map((c) => H(c, 'f')), ...[47, 46, 45, 44, 43, 42, 41, 40].map((c) => H(c, 'e'))] },
      { kind: 'W', holes: [S_('8'), H(40, 'j')], metres: 0.12, colour: 2 },
      { kind: 'W', holes: [S_('~9'), H(41, 'j')], metres: 0.12, colour: 3 },
      { kind: 'W', holes: [S_('~10'), H(42, 'j')], metres: 0.12, colour: 4 },
      { kind: 'W', holes: [S_('~11'), H(43, 'j')], metres: 0.12, colour: 6 },
      { kind: 'W', holes: [H(47, 'j'), H(47, 13)], metres: 0.03, colour: 1 },            // pin 8: ground
      { kind: 'W', holes: [H(47, 'a'), H(47, TOP_P)], metres: 0.03, colour: 0 },         // pin 9: COM, the clamp diodes
      { kind: 'p', holes: [H(52, 'c'), H(53, 'c'), H(54, 'c'), H(55, 'c'), H(56, 'c')] },
      { kind: 'W', holes: [H(52, 'a'), H(52, TOP_P)], metres: 0.03, colour: 0 },         // red: 5 V
      { kind: 'W', holes: [H(40, 'a'), H(56, 'a')], metres: 0.08, colour: 3 },           // OUT1 to blue
      { kind: 'W', holes: [H(41, 'a'), H(55, 'a')], metres: 0.08, colour: 6 },           // OUT2 to pink
      { kind: 'W', holes: [H(42, 'a'), H(54, 'a')], metres: 0.08, colour: 7 },           // OUT3 to yellow
      { kind: 'W', holes: [H(43, 'a'), H(53, 'a')], metres: 0.08, colour: 2 }] } },      // OUT4 to orange
  { id: 'pir', title: 'A motion sensor on pin 2, an LED on pin 13 (upload "A motion sensor and an LED")', desc: {
    board: 830, parts: [
      { kind: 'W', holes: [S_('5V'), H(3, TOP_P)], metres: 0.10, colour: 0 },
      { kind: 'W', holes: [S_('GND'), H(4, TOP_N)], metres: 0.10, colour: 1 },
      { kind: 'I', holes: [H(20, 'c'), H(21, 'c'), H(22, 'c')], delay: 5, retrigger: 1, motion: false },
      { kind: 'W', holes: [H(20, 'a'), H(20, TOP_P)], metres: 0.03, colour: 0 },
      { kind: 'W', holes: [H(22, 'a'), H(22, TOP_N)], metres: 0.03, colour: 1 },
      { kind: 'W', holes: [S_('2'), H(21, 'a')], metres: 0.12, colour: 3 },
      { kind: 'W', holes: [S_('13'), H(30, 'a')], metres: 0.12, colour: 2 },
      { kind: 'L', holes: [H(30, 'c'), H(33, 'c')], colour: 0 },
      { kind: 'R', holes: [H(33, 'e'), H(33, TOP_N)], value: 220 }] } },
  { id: 'encoder', title: 'A rotary encoder on pins 2 and 3, its switch on 4 (upload "A rotary encoder")', desc: {
    board: 830, parts: [
      { kind: 'W', holes: [S_('GND'), H(3, TOP_N)], metres: 0.10, colour: 1 },
      { kind: 'W', holes: [H(1, TOP_N), H(1, 13)], metres: 0.06, colour: 1 },
      { kind: 'A', holes: [H(20, 'c'), H(21, 'c'), H(22, 'c'), H(20, 'h'), H(22, 'h')] },
      { kind: 'W', holes: [S_('2'), H(20, 'a')], metres: 0.12, colour: 3 },
      { kind: 'W', holes: [S_('~3'), H(22, 'a')], metres: 0.12, colour: 4 },
      { kind: 'W', holes: [H(21, 'a'), H(21, TOP_N)], metres: 0.03, colour: 1 },
      { kind: 'W', holes: [S_('4'), H(20, 'j')], metres: 0.14, colour: 2 },
      { kind: 'W', holes: [H(22, 'j'), H(22, 13)], metres: 0.03, colour: 1 }] } },
];
