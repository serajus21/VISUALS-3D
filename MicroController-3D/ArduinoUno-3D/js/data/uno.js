// All numbers, positions and explanations for ArduinoUno-3D live here, in one place.
// Units: millimetres. Badges:
//   Standard     = Microchip datasheet, official Arduino Uno Rev3 schematic / product page, or a public specification
//   Typical      = measured or photographed by independent people
//   Illustrative = not public, or simplified, so drawn to be understood rather than exact
// Sources: see SOURCES.md.

// ---------- Board coordinates ----------
// bx, by: mm from the board's lower-left corner, seen from above with the USB socket on the left
// and the digital header along the top edge (the way the Uno is usually photographed).
// In 3D: x = bx - w/2, z = h/2 - by, y up, y = 0 is the top of the solder mask.
export const BOARD = { w: 68.6, h: 53.4, t: 1.6, grams: 25 };
export const toX = (bx) => bx - BOARD.w / 2;
export const toZ = (by) => BOARD.h / 2 - by;

// Mounting holes (3.2 mm), Standard (board drawing).
export const HOLES = [[13.97, 2.54], [15.24, 50.8], [66.04, 7.62], [66.04, 35.56]];

// ---------- The ATmega328P-PU in its 28-pin DIP socket ----------
// Pin functions: Standard (datasheet). On the Uno the notch faces the right-hand edge, so pin 1 (RESET)
// is at the right end of the upper row and pins 23 to 28 (PC0 to PC5) sit just above A0 to A5.
const PIN_FN = [null,
  'PC6 · RESET', 'PD0 · RXD · D0', 'PD1 · TXD · D1', 'PD2 · INT0 · D2', 'PD3 · INT1 · OC2B · D3', 'PD4 · D4', 'VCC',
  'GND', 'PB6 · XTAL1', 'PB7 · XTAL2', 'PD5 · OC0B · D5', 'PD6 · OC0A · D6', 'PD7 · D7', 'PB0 · ICP1 · D8',
  'PB1 · OC1A · D9', 'PB2 · SS · OC1B · D10', 'PB3 · MOSI · OC2A · D11', 'PB4 · MISO · D12', 'PB5 · SCK · D13', 'AVCC', 'AREF',
  'GND', 'PC0 · ADC0 · A0', 'PC1 · ADC1 · A1', 'PC2 · ADC2 · A2', 'PC3 · ADC3 · A3', 'PC4 · SDA · A4', 'PC5 · SCL · A5'];
export const CHIP = {
  cx: 46.5, cy: 14.0,
  body: { x: 35.0, y: 3.3, z: 7.3 },    // DIP-28 narrow body (Standard outline, rounded)
  socket: { x: 36.6, y: 3.2, z: 10.4 },
  seat: 3.4,                            // height of the body's underside when pressed into the socket (Illustrative)
  pins: Array.from({ length: 28 }, (_, i) => {
    const k = i + 1;
    return k <= 14 ? { k, x: 63.0 - (k - 1) * 2.54, y: 17.81, fn: PIN_FN[k] } : { k, x: 30.0 + (k - 15) * 2.54, y: 10.19, fn: PIN_FN[k] };
  }),
  tqfp: { x: 7.0, y: 1.0, z: 7.0, pitch: 0.8 }, // the SMD edition's 32-pin TQFP (Standard outline)
};
export const DIE328 = { x: 2.99, z: 2.95, mm2: 8.8 }; // ATmega328P-AU die photo, Typical (CPU Graveyard archive)

// ---------- Headers (Standard pinout; R3 added SDA, SCL and IOREF) ----------
const row = (x0, y, list) => list.map(([label, port, fn], i) => ({ x: x0 + i * 2.54, y, label, port, fn }));
export const HEADERS = [
  { id: 'hdrHigh', name: 'Digital header 8–13 + I²C', x0: 18.8, y: 50.8, n: 10, labelDy: -2.0, pins: row(18.8, 50.8, [
    ['SCL', 'PC5', 'I²C clock (same wire as A5)'], ['SDA', 'PC4', 'I²C data (same wire as A4)'], ['AREF', 'AREF', 'ADC reference'], ['GND', 'GND', 'ground'],
    ['13', 'PB5', 'SCK, and the "L" LED'], ['12', 'PB4', 'MISO'], ['~11', 'PB3', 'MOSI · PWM (Timer2)'], ['~10', 'PB2', 'SS · PWM (Timer1)'], ['~9', 'PB1', 'PWM (Timer1)'], ['8', 'PB0', 'ICP1 (input capture)']]) },
  { id: 'hdrLow', name: 'Digital header 0–7', x0: 45.72, y: 50.8, n: 8, labelDy: -2.0, pins: row(45.72, 50.8, [
    ['7', 'PD7', 'AIN1'], ['~6', 'PD6', 'PWM (Timer0)'], ['~5', 'PD5', 'PWM (Timer0)'], ['4', 'PD4', ''], ['~3', 'PD3', 'INT1 · PWM (Timer2)'], ['2', 'PD2', 'INT0'], ['TX→1', 'PD1', 'USART transmit'], ['RX←0', 'PD0', 'USART receive']]) },
  { id: 'hdrPower', name: 'Power header', x0: 27.94, y: 2.54, n: 8, labelDy: 2.0, pins: row(27.94, 2.54, [
    ['NC', 'NC', 'not connected'], ['IOREF', 'IOREF', 'tells shields the I/O voltage (5 V)'], ['RESET', 'PC6', 'reset, active low'], ['3.3V', '3.3V', 'from the LP2985, 50 mA'], ['5V', '5V', 'the board\'s 5 V'], ['GND', 'GND', 'ground'], ['GND', 'GND', 'ground'], ['VIN', 'VIN', 'jack voltage after the diode']]) },
  { id: 'hdrAnalog', name: 'Analog header A0–A5', x0: 50.8, y: 2.54, n: 6, labelDy: 2.0, pins: row(50.8, 2.54, [
    ['A0', 'PC0', 'ADC0'], ['A1', 'PC1', 'ADC1'], ['A2', 'PC2', 'ADC2'], ['A3', 'PC3', 'ADC3'], ['A4', 'PC4', 'ADC4 · SDA'], ['A5', 'PC5', 'ADC5 · SCL']]) },
];
export const ICSP1 = { xs: [63.5, 66.04], ys: [24.13, 26.67, 29.21] };      // 2 x 3, for the 328P
export const ICSP2 = { xs: [19.5, 22.04, 24.58], ys: [44.5, 47.04] };       // 2 x 3, for the 16U2
export const pinName = (hd, i, mode) => (mode === 'port' ? HEADERS.find((h) => h.id === hd).pins[i].port : HEADERS.find((h) => h.id === hd).pins[i].label);

// ---------- Components: centre (bx, by), size w (x) × d (y) × h (height). Parts Standard; positions follow photos of the board (Typical), small ones Illustrative ----------
export const COMP = {
  usb: { bx: 1.8, by: 38.1, w: 16.0, d: 12.0, h: 10.9 },
  jack: { bx: 5.4, by: 7.8, w: 14.4, d: 9.0, h: 11.0 },
  reset: { bx: 6.5, by: 49.0, w: 6.0, d: 6.0, h: 3.5 },
  u2: { bx: 19.5, by: 37.0, w: 5.0, d: 5.0, h: 0.9 },
  xtal: { bx: 19.0, by: 29.5, w: 11.4, d: 4.7, h: 3.5 },
  fuse: { bx: 11.6, by: 25.5, w: 3.2, d: 4.5, h: 1.0 },
  fet: { bx: 15.2, by: 20.5, w: 2.9, d: 1.3, h: 1.0 },
  lmv: { bx: 24.0, by: 21.5, w: 3.0, d: 3.0, h: 1.1 },
  ncp: { bx: 7.0, by: 17.0, w: 6.5, d: 7.0, h: 1.6 },
  diode: { bx: 14.6, by: 13.0, w: 2.6, d: 4.3, h: 2.1 },
  capA: { bx: 19.6, by: 6.2, r: 3.3, h: 5.4 },
  capB: { bx: 19.6, by: 14.2, r: 3.3, h: 5.4 },
  lp: { bx: 25.5, by: 7.5, w: 2.9, d: 1.6, h: 1.1 },
  res: { bx: 41.4, by: 21.3, w: 3.2, d: 1.3, h: 1.0 },
  rcap: { bx: 26.0, by: 33.5, w: 1.6, d: 0.8, h: 0.8 },
  ledL: { bx: 27.6, by: 43.6, w: 2.0, d: 1.25, h: 0.8, c: 0xfacc15 },
  ledTX: { bx: 27.6, by: 40.6, w: 2.0, d: 1.25, h: 0.8, c: 0xfacc15 },
  ledRX: { bx: 27.6, by: 37.6, w: 2.0, d: 1.25, h: 0.8, c: 0xfacc15 },
  ledON: { bx: 60.5, by: 42.0, w: 2.0, d: 1.25, h: 0.8, c: 0x4ade80 },
};

// ---------- Silkscreen, trace hints and small footprints (routing Illustrative: it follows the nets, not the real copper) ----------
const P = (k) => [CHIP.pins[k - 1].x, CHIP.pins[k - 1].y];
const H = (id, i) => { const p = HEADERS.find((h) => h.id === id).pins[i]; return [p.x, p.y]; };
const traces = [];
const T = (w, ...pts) => traces.push({ w, pts });
// analog inputs straight up into PC0..PC5
for (let i = 0; i < 6; i++) T(0.3, H('hdrAnalog', i), [H('hdrAnalog', i)[0], 6], P(23 + i));
// D0..D7 to port D (upper row of the chip)
[[2, 7], [3, 6], [4, 5], [5, 4], [6, 3], [11, 2], [12, 1], [13, 0]].forEach(([k, i], n) => T(0.3, P(k), [P(k)[0], 24 + n * 0.9], [H('hdrLow', i)[0], 40 - n * 0.6], H('hdrLow', i)));
// D8..D13 to port B
[[14, 9], [15, 8], [16, 7], [17, 6], [18, 5], [19, 4]].forEach(([k, i], n) => T(0.3, P(k), [P(k)[0] - 1.27, k === 14 ? 20.5 : 12.5], [P(k)[0] - 1.27, 22 + n], [H('hdrHigh', i)[0] + 0.6, 44 - n * 0.8], H('hdrHigh', i)));
T(0.3, P(19), [38.9, 12.6], [36, 24], [26, 22.5]);              // PB5 to the LMV358 LED buffer
T(0.3, [24, 20], [27.6, 30], [27.6, 43]);                         // buffer to the "L" LED
T(0.3, P(2), [61, 30], [32, 33.5], [22.5, 37.5]);                  // RX from the 16U2 (through 1 kΩ)
T(0.3, P(3), [58.5, 31], [31, 34.5], [22.5, 36.5]);                // TX to the 16U2
T(0.3, P(1), [64.5, 21], [64.5, 31], [30, 32.5], [26.8, 33.5]);   // RESET to the 100 nF capacitor
T(0.3, [25.2, 33.5], [22.5, 35.5]);                                // capacitor to the 16U2's DTR pin
T(0.3, [9.8, 38.6], [17, 37.6]); T(0.3, [9.8, 37.6], [17, 36.6]);  // USB D+ and D-
T(0.3, P(17), [35.1, 8], [62, 6], [66.04, 24.13]);                 // MOSI to ICSP
T(0.3, P(9), [42.7, 21.3]); T(0.3, P(10), [40.2, 21.3]);           // resonator
T(1.2, [12.6, 9], [14.6, 10.8]); T(1.2, [14.6, 15.2], [12, 18], [10.3, 17]);   // jack, diode, regulator in
T(1.2, [7, 20.5], [12, 23], [27, 24.5], [47.8, 19.5], P(7));       // 5 V to VCC
T(1.0, [27, 24.5], [26.5, 12], [38.1, 5.5], H('hdrPower', 4));     // 5 V to the header
T(1.0, [9.8, 34], [11.6, 27.8]); T(1.0, [11.6, 23.2], [15.2, 21.2], [17, 23.5], [27, 24.5]); // USB 5 V, fuse, MOSFET
T(0.6, [25.5, 8.3], [33, 5.5], H('hdrPower', 3));                  // 3.3 V
T(0.6, [26.5, 12], [25.5, 8.3]);
T(1.0, P(8), [45.2, 24]); T(1.0, P(22), [45.7, 6.5]);              // grounds to vias

export const SILK = {
  traceHints: traces,
  bottomCuts: [{ w: 0.5, pts: [[3, 20], [30, 26], [64, 26]] }, { w: 0.5, pts: [[20, 45], [40, 30], [60, 30]] }, { w: 0.5, pts: [[30, 6], [50, 8], [64, 12]] }],
  texts: [
    { t: 'UNO', x: 47, y: 31.5, fs: 6.5, bold: true },
    { t: 'ARDUINO', x: 47, y: 26.0, fs: 2.4, bold: true },
    { t: 'DIGITAL (PWM~)', x: 44, y: 45.3, fs: 1.3, bold: true },
    { t: 'POWER', x: 36.8, y: 7.5, fs: 1.3, bold: true },
    { t: 'ANALOG IN', x: 57.2, y: 7.5, fs: 1.3, bold: true },
    { t: 'ON', x: 60.5, y: 44.0, fs: 1.2, bold: true },
    { t: 'L', x: 30.0, y: 43.6, fs: 1.2, bold: true },
    { t: 'TX', x: 30.2, y: 40.6, fs: 1.2, bold: true },
    { t: 'RX', x: 30.2, y: 37.6, fs: 1.2, bold: true },
    { t: 'RESET', x: 6.5, y: 45.0, fs: 1.2, bold: true },
    { t: 'ICSP', x: 61.2, y: 26.7, fs: 1.2, bold: true, rot: -Math.PI / 2 },
    { t: 'ICSP', x: 22.0, y: 42.6, fs: 1.0, bold: true },
    { t: '16MHz', x: 19.0, y: 26.3, fs: 0.9 },
    { t: 'R3', x: 60.0, y: 31.0, fs: 1.6, bold: true },
  ],
  smallPads: [
    [23, 40, 0], [23, 42, 0], [30.5, 22, 1.57], [32.5, 22, 1.57], [33.5, 36, 0], [35.5, 36, 0], [37.5, 36, 0], [20, 41.5, 0],
    [15.5, 33, 1.57], [16.5, 41, 0], [24, 25, 0], [21, 18.5, 0], [29, 6, 1.57], [31, 11, 1.57], [56, 22, 0], [52, 22, 0],
    [44, 22.5, 1.57], [38.5, 22, 1.57], [62, 39, 0], [57, 39, 0], [11, 31, 1.57], [16.5, 44, 0],
  ],
};

// ---------- Animated paths for the Power and Signal acts (board coordinates, routing Illustrative) ----------
export const PATHS = {
  jack: [[12.6, 9], [14.6, 10.8], [14.6, 15.2], [12, 18], [10.3, 17]],
  regOut: [[7, 20.5], [12, 23], [27, 24.5]],
  usb5: [[9.8, 34], [11.6, 27.8], [11.6, 23.2], [15.2, 21.2], [17, 23.5], [27, 24.5]],
  rail: [[27, 24.5], [47.8, 19.5], [47.76, 17.81]],
  railHdr: [[27, 24.5], [26.5, 12], [38.1, 5.5], [38.1, 2.54]],
  v33: [[26.5, 12], [25.5, 8.3], [33, 5.5], [35.56, 2.54]],
  sense: [[14.6, 12.5], [21, 18], [22.6, 21.5]],
  gate: [[22.6, 21.5], [18.5, 21.6], [16, 20.8]],
  usbData: [[-6, 38.1], [9.8, 38.1], [17, 37.2]],
  tx: [[22.5, 36.5], [31, 34.5], [58.5, 31], [57.92, 17.81]],
  rx: [[57.92 + 2.54, 17.81], [61, 30], [32, 33.5], [22.5, 37.5]],
  dtr: [[22.5, 35.5], [25.2, 33.5], [26.8, 33.5], [30, 32.5], [64.5, 31], [64.5, 21], [63.0, 17.81]],
  led13: [[40.16, 10.19], [38.9, 12.6], [36, 24], [26, 22.5], [24, 20], [27.6, 30], [27.6, 43]],
};

// ---------- Small facts used in the texts ----------
export const UNO = {
  clockMHz: 16, cycleNs: 62.5,
  flashKB: 32, sramKB: 2, eepromKB: 1, bootBytes: 512,
  vinRec: '7–12 V', vinLim: '6–20 V', pinMA: 20, pinMaxMA: 40, v33MA: 50, fuseMA: 500,
};

// ---------- The board level as a whole ----------
export function levelInfo(level, s) {
  if (level !== 'board') return null;
  return {
    title: 'Arduino Uno R3',
    subtitle: `${BOARD.w} × ${BOARD.h} mm · ${BOARD.grams} g · ATmega328P + ATmega16U2`,
    badge: 'Standard',
    what: 'A small two-layer circuit board that carries everything one microcontroller needs to be useful at once: a clock, a 5 V and a 3.3 V supply, a way to talk to your laptop over USB, a reset button, an LED, and headers that bring almost every pin of the chip out to where a wire can reach it.',
    why: 'A bare ATmega328P is a black slab with 28 legs. To use it you would need a programmer, a regulated supply, a clock, and a breadboard. The Uno (2010) packaged all of that so that a student could plug in one USB cable and upload a program in a minute. Its header layout became a standard that thousands of add-on boards ("shields") still follow.',
    deeper: [
      'Two computers live on this board. The big DIP chip, the ATmega328P, runs your sketch. The small square chip by the USB socket, the ATmega16U2, is a second AVR microcontroller whose only job is to pretend to be a USB serial port. On Fedora it appears as /dev/ttyACM0.',
      'Drag Explode to lift every part off the board and split the board itself into its layers: solder mask with silkscreen, top copper, the glass-fibre FR-4 core, bottom copper.',
      'Press "Power paths" to see how the board chooses between USB and the barrel jack, and "Signal paths" to watch a byte cross from USB to the 328P, and the reset pulse that makes uploading possible.',
      'The switch at the top right renames every header pin from its Arduino name (D13, A0) to its true port name (PB5, PC0). Learning both is the first step to programming the registers directly.',
      'Part numbers come from the official schematic (Standard). The positions follow photographs of the board (Typical) and the copper routing is simplified (Illustrative): it joins the right pins, but not along the real paths.',
    ],
    facts: [
      ['Microcontroller', 'ATmega328P · 16 MHz'],
      ['USB bridge', 'ATmega16U2 · 16 MHz crystal'],
      ['Flash · SRAM · EEPROM', '32 KB · 2 KB · 1 KB'],
      ['Digital I/O', '14 (6 with PWM)'],
      ['Analog inputs', '6 (10-bit)'],
      ['Input (jack)', `${UNO.vinRec} recommended · ${UNO.vinLim} limits`],
      ['Per I/O pin', `${UNO.pinMA} mA (${UNO.pinMaxMA} mA absolute maximum)`],
      ['3.3 V pin', `${UNO.v33MA} mA`],
      ['USB protection', `${UNO.fuseMA} mA resettable fuse`],
      ['Board', `${BOARD.w} × ${BOARD.h} mm, ${BOARD.t} mm thick, 2 copper layers`],
    ],
    hint: 'Click any part to read about it; double-click the ATmega328P or the ATmega16U2 to go inside.',
    actions: [['power', '⚡ Power paths (USB · jack · both · short)'], ['signal', '⇄ Signal paths (USB · serial · reset · pin 13)'], ['layers', '☰ Show the board\'s layers']],
    space: 'Small boards like this have flown: CubeSats (satellites the size of a 10 cm cube) often began with hobby-grade microcontroller boards. What changes in orbit: the board cannot be touched again, so designers add watchdog resets and brown-out detection, coat the board (conformal coating) against vacuum effects and contamination, avoid sockets (vibration at launch can loosen a chip), and prefer parts whose behaviour under radiation has been measured.',
  };
}

const tryBox = (title, lines) => `<div class="try"><h3>Try it on your board</h3><b>${title}</b><ol>${lines.map((l) => `<li>${l}</li>`).join('')}</ol></div>`;

// ---------- One entry per part ----------
export const PARTS = {
  mask: () => ({
    title: 'Solder mask and silkscreen', subtitle: 'the blue lacquer and white printing on top', badge: 'Standard',
    what: 'A thin layer of hard lacquer (blue on the Uno) covers all the copper except the pads where parts are soldered. The white letters on top of it, the silkscreen, name every pin and part.',
    why: 'The mask stops solder from flowing along the traces and bridging neighbours, and protects the copper from air and fingers. The silkscreen is for people: it is why you can find "13" and "GND" without a drawing.',
    deeper: ['Look closely at a real Uno: the faint lighter lines under the blue are the copper traces showing through the mask.', 'The pin labels change when you flip the D13 / PB5 switch: same copper, two names.'],
  }),
  topCu: () => ({
    title: 'Top copper layer', subtitle: 'traces 35 µm thick (Typical for 1 oz copper)', badge: 'Illustrative',
    what: 'A sheet of copper, etched away except where wires are wanted. What remains are the traces: flat copper wires joining the pins of the parts. Thicker traces carry power; thin ones carry signals.',
    why: 'A printed circuit replaces hundreds of hand-soldered wires with one etched pattern, identical on every board. Where a trace must cross another, it dives through a plated hole (a "via") to the bottom layer.',
    deeper: ['The routing drawn here joins the correct pins but is simplified: it is not the real Uno artwork (Illustrative).', 'Resistance of a trace: about 0.5 mΩ per millimetre for a 1 mm wide trace of 35 µm copper (copper resistivity 1.7 × 10⁻⁸ Ω·m). Tiny, but it matters for the 5 V supply when hundreds of milliamps flow.'],
  }),
  core: () => ({
    title: 'FR-4 core', subtitle: 'woven glass fibre in epoxy resin', badge: 'Standard',
    what: 'The rigid middle of the board: glass-fibre cloth soaked in flame-retardant epoxy ("FR" = flame retardant), about 1.5 mm thick. It does not conduct; it holds the two copper layers apart and stiff.',
    why: 'It gives strength and electrical insulation at low cost. Its insulating properties (relative permittivity about 4.5) also set how fast signals travel along the traces, which matters for USB at 12 Mbit/s.',
    space: 'In orbit the board swings between sunlight and shadow every 90 minutes or so. FR-4 and copper expand by different amounts when heated, so repeated cycles crack solder joints and vias; space boards use materials and joint shapes chosen to survive thousands of such cycles.',
  }),
  botCu: () => ({
    title: 'Bottom copper layer', subtitle: 'mostly a ground plane', badge: 'Illustrative',
    what: 'The second copper layer, on the underside. Much of it is a wide flooded area joined to ground (0 V), with a few traces where the top layer had no room.',
    why: 'A large ground plane gives every signal a short, low-resistance return path to the supply, which keeps voltages steady and reduces electrical noise radiated by the board.',
  }),
  chip: (s) => ({
    title: s.pkg === 'tqfp' ? 'ATmega328P-AU (TQFP-32)' : 'ATmega328P-PU (DIP-28)',
    subtitle: '8-bit AVR microcontroller · runs your sketch', badge: 'Standard',
    what: 'The computer that runs your program: an 8-bit AVR processor with 32 general registers, 32 KB of flash for the program, 2 KB of SRAM for variables, 1 KB of EEPROM, three timers, a 10-bit ADC and serial ports (USART, SPI, I²C), all on one silicon die of about 8.8 mm².',
    why: 'A microcontroller is a whole small computer on one chip, so that a product (a thermostat, a washing machine, a satellite subsystem) needs no separate memory or support chips. On the Uno it sits in a socket so that you can replace it if you damage it, or pull it out and use it alone on a breadboard.',
    deeper: [
      s.pkg === 'tqfp' ? 'The surface-mount version (the "Uno SMD") uses the same die in a flat 7 × 7 mm package with 32 legs; it has two extra ADC inputs (ADC6, ADC7) that the DIP has no legs for.' : 'X-ray (X) shows the die inside the black epoxy and the gold bond wires that join its pads to the 28 legs.',
      'Every leg has several names. Click the legs in the next level (double-click the chip) to see them all: for example leg 19 is PB5, also SCK (the SPI clock), also Arduino pin 13.',
      'At 16 MHz one clock cycle lasts 62.5 ns. Most of its 131 instructions take one cycle, so it does about 16 million simple operations per second.',
    ],
    facts: [['Clock (on the Uno)', '16 MHz · 62.5 ns'], ['Registers', '32 × 8 bit'], ['Instructions', '131, mostly 1 cycle'], ['Flash', '32 KB, 10,000 writes'], ['SRAM · EEPROM', '2 KB · 1 KB'], ['I/O lines', '23 (ports B, C, D)'], ['Supply', '1.8–5.5 V (5 V here)'], ['Die', `≈ ${DIE328.mm2} mm² (Typical)`]],
    html: tryBox('Find the chip\'s name with avrdude', ['Plug in the Uno and run <code>ls /dev/ttyACM*</code>: the 16U2 shows up as a serial port.', 'With the Arduino IDE installed, run <code>avrdude -p m328p -c arduino -P /dev/ttyACM0 -b 115200 -v</code>. The bootloader replies with the chip\'s signature: <code>0x1e950f</code> means ATmega328P.']),
    space: 'Sockets are avoided in spacecraft: launch vibration can walk a chip out of its socket. The chip would be soldered directly, often in a ceramic package rather than plastic, which tolerates vacuum and heat better.',
  }),
  socket: () => ({
    title: 'DIP-28 socket', subtitle: '0.1 inch pitch, 0.3 inch row spacing', badge: 'Standard',
    what: 'A plastic frame with 28 spring contacts, soldered to the board. The chip\'s legs push into it.',
    why: 'It lets you replace the ATmega328P without a soldering iron. If you short a pin and kill the chip, a new one with the bootloader costs little.',
  }),
  u2: () => ({
    title: 'ATmega16U2', subtitle: 'USB-to-serial bridge · QFN-32, 5 × 5 mm', badge: 'Standard',
    what: 'A second AVR microcontroller, with 16 KB of flash, 512 bytes of SRAM and a built-in full-speed USB controller (12 Mbit/s). Its firmware makes it appear to your laptop as a "CDC ACM" serial device: /dev/ttyACM0 on Fedora.',
    why: 'The ATmega328P has no USB, only a UART (two wires, TX and RX). The 16U2 translates: USB packets from the laptop become UART bytes on the 328P\'s RX pin, and bytes from the 328P\'s TX pin go back as USB packets. When your laptop opens the port, it also lowers a control line (DTR), which the 16U2 passes on to reset the 328P for uploading.',
    deeper: ['Older Unos (R1, R2) used the ATmega8U2; boards before the Uno used an FTDI chip. Many clones use a CH340 instead, which is why they appear as /dev/ttyUSB0 rather than /dev/ttyACM0.', 'Its own firmware can be replaced over USB (DFU mode), which is how people turn an Uno into a USB keyboard.', 'Double-click it to go inside.'],
    html: tryBox('Watch the 16U2 introduce itself', ['Run <code>sudo dmesg -w</code> in a terminal.', 'Plug in the Uno. You will see a USB device with vendor id 2341 (Arduino) and "cdc_acm ... ttyACM0: USB ACM device".', 'Run <code>lsusb</code>: the line with vendor 2341 (product 0043 on most Uno R3 boards) is the 16U2 running Arduino\'s firmware.']),
  }),
  xtal: () => ({
    title: '16 MHz quartz crystal', subtitle: 'clock of the ATmega16U2', badge: 'Standard',
    what: 'A thin slice of quartz in a metal can. Quartz bends slightly when a voltage is applied, and produces a voltage when bent; cut to the right size, it rings like a bell at exactly 16 million vibrations per second.',
    why: 'USB requires the device\'s clock to be accurate to within about 0.25 %. A quartz crystal is accurate to about 0.003 %. The 328P, which needs no such precision, is clocked by a cheaper ceramic resonator instead.',
  }),
  res: () => ({
    title: '16 MHz ceramic resonator', subtitle: 'CSTCE16M0V53 · clock of the ATmega328P', badge: 'Standard',
    what: 'A tiny ceramic block that vibrates at 16 MHz, with its two load capacitors built in. It sits between the 328P\'s XTAL1 and XTAL2 pins (legs 9 and 10).',
    why: 'Every instruction the 328P executes is timed by this clock: one tick every 62.5 ns. A resonator is cheaper and smaller than a crystal but only accurate to about 0.5 %, which is why millis() on an Uno drifts by seconds per hour.',
    html: tryBox('See the clock\'s inaccuracy', ['Upload a sketch that prints <code>millis()/1000</code> once a second for an hour.', 'Compare with your laptop\'s clock (which is corrected over the internet). A drift of a few seconds is the resonator, not your code.']),
  }),
  usb: () => ({
    title: 'USB-B socket', subtitle: '5 V power and data from your laptop', badge: 'Standard',
    what: 'A square USB connector with four contacts: VBUS (5 V), D− and D+ (the data pair), and ground.',
    why: 'One cable gives both power (up to 500 mA from a laptop port) and the data link for uploading and Serial.print. The sturdy B shape was chosen to survive years of plugging in.',
  }),
  jack: () => ({
    title: 'DC barrel jack', subtitle: `2.1 mm centre-positive · ${UNO.vinRec} recommended`, badge: 'Standard',
    what: 'A socket for an external power supply or a battery pack. Its voltage goes through a protection diode to the 5 V regulator and to the VIN header pin.',
    why: 'To run the Uno without a laptop, or to supply more current than USB can. Below 7 V the regulator cannot keep 5 V steady; above 12 V it wastes so much power as heat that it may shut down.',
  }),
  diode: () => ({
    title: 'M7 protection diode', subtitle: '1 A rectifier', badge: 'Standard',
    what: 'A diode lets current pass one way only. This one stands between the jack and everything else.',
    why: 'If you plug in a supply with the polarity reversed, the diode blocks it and nothing is damaged. The price: it drops about 0.7 V, so 9 V at the jack is about 8.3 V at VIN.',
  }),
  ncp: () => ({
    title: 'NCP1117 5 V regulator', subtitle: 'low-dropout linear regulator, SOT-223', badge: 'Standard',
    what: 'A chip that turns a higher, unsteady voltage (from the jack) into a steady 5.0 V. It is "linear": it behaves like a variable resistor that is adjusted thousands of times per second to keep its output exact.',
    why: 'The ATmega328P and everything else expect 5 V. The cost of the linear method is heat: the regulator burns the difference. At 12 V in and 200 mA out it dissipates (12 − 0.7 − 5) × 0.2 ≈ 1.3 W, enough to make it too hot to touch.',
    deeper: ['"Low dropout" means it needs only about 1 to 1.2 V more at its input than its output, hence the 7 V lower limit (with the diode\'s 0.7 V).', 'Its metal tab is soldered to a copper area that acts as a small heat sink.'],
    space: 'Power is precious on a satellite, so switching regulators (which waste perhaps 10 to 15 % instead of half or more) are the rule, and regulators are chosen for their behaviour under radiation, which can make some types latch up or oscillate.',
  }),
  lp: () => ({
    title: 'LP2985 3.3 V regulator', subtitle: `SOT-23-5 · ${UNO.v33MA} mA available at the 3.3V pin`, badge: 'Standard',
    what: 'A second, smaller linear regulator that makes 3.3 V from the 5 V supply.',
    why: 'Many sensors and modules run at 3.3 V. It also gives the power-selection comparator a steady reference voltage to compare against.',
  }),
  lmv: () => ({
    title: 'LMV358 dual op-amp', subtitle: 'one half a comparator, the other a buffer', badge: 'Standard',
    what: 'Two amplifiers in one small package. Half A compares half of VIN with the steady 3.3 V. Half B copies the voltage of pin 13 to the "L" LED.',
    why: 'Half A is the board\'s power switch: when VIN/2 is above 3.3 V (VIN above 6.6 V), a jack supply is present, its output goes high and turns the USB supply\'s MOSFET off. Half B means the LED draws its current from the op-amp, not from pin 13, so pin 13 still behaves like any other pin when you connect something to it (earlier boards such as the Duemilanove hung the LED and its resistor directly on the pin).',
  }),
  fet: () => ({
    title: 'FDN340P MOSFET', subtitle: 'P-channel transistor, SOT-23 · the USB power switch', badge: 'Standard',
    what: 'A transistor used as a switch between USB\'s 5 V and the board\'s 5 V. P-channel: it conducts when its gate is pulled low.',
    why: 'With USB alone, the comparator\'s output is low, the MOSFET conducts and USB powers the board. With a jack supply, the comparator goes high and the MOSFET opens, so the regulator never pushes current backwards into your laptop\'s USB port.',
  }),
  fuse: () => ({
    title: 'Resettable fuse (PTC)', subtitle: `MF-MSMF050-2 · ${UNO.fuseMA} mA`, badge: 'Standard',
    what: 'A polymer filled with carbon. When too much current flows it warms, the polymer swells, the carbon grains part, and its resistance jumps from a fraction of an ohm to hundreds of ohms.',
    why: 'If you short 5 V to ground by mistake, the fuse limits the current before your laptop\'s USB port is damaged. When it cools, it conducts again: no replacement needed.',
  }),
  caps: () => ({
    title: 'Electrolytic capacitors', subtitle: '47 µF aluminium, on the input and output of the regulator', badge: 'Standard',
    what: 'Small reservoirs of charge (Q = C·V). They absorb ripples on the supply and give the regulator a stable load.',
    why: 'When the chip suddenly draws more current (say, a motor or an LED switches on), the voltage would dip for an instant before the regulator reacts; the capacitor supplies that instant\'s charge instead.',
  }),
  rcap: () => ({
    title: '100 nF auto-reset capacitor', subtitle: 'between the 16U2\'s DTR and the 328P\'s RESET', badge: 'Standard',
    what: 'A small capacitor in series with the reset line. RESET is held at 5 V by a 10 kΩ resistor; when DTR falls from 5 V to 0 V, the capacitor passes that sudden step, dragging RESET low for about a millisecond, before the resistor recharges it.',
    why: 'A capacitor passes changes, not steady levels. So when the laptop opens the port (DTR falls) the 328P gets one short reset pulse, not a permanent reset. The bootloader then starts, listens for avrdude, and the upload begins: no button pressing needed.',
    deeper: ['Time constant: τ = R × C = 10 kΩ × 100 nF = 1 ms. The pulse is short, but far longer than the 2.5 µs minimum reset pulse the datasheet requires.', 'Side effect: opening the Serial Monitor resets the board too, which is why your sketch restarts every time you open it.'],
  }),
  led: (s, k) => ({
    title: { ledL: '"L" LED (pin 13)', ledTX: 'TX LED', ledRX: 'RX LED', ledON: 'ON LED' }[k],
    subtitle: { ledL: 'driven by PB5 through the LMV358', ledTX: 'flashes when the 16U2 sends to your laptop', ledRX: 'flashes when the 16U2 receives from your laptop', ledON: 'lit whenever the board has 5 V' }[k],
    badge: 'Standard',
    what: k === 'ledL' ? 'The LED that "Blink" flashes. It follows the voltage of leg 19 of the 328P (port B, bit 5), copied by half of the LMV358.' : k === 'ledON' ? 'A green LED with a resistor straight across the 5 V supply.' : 'Driven by the ATmega16U2\'s firmware, not by the 328P: it shows USB traffic, not your sketch\'s own pins 0 and 1.',
    why: k === 'ledL' ? 'So that the very first program needs no wiring at all.' : 'So you can see at a glance that the board is powered and talking.',
    html: k === 'ledL' ? tryBox('Light it from a register', ['In a sketch: <code>DDRB |= 1 &lt;&lt; 5;</code> (make PB5 an output) then <code>PORTB |= 1 &lt;&lt; 5;</code> (drive it high).', 'The LED lights exactly as with <code>pinMode(13, OUTPUT); digitalWrite(13, HIGH);</code>, but with two instructions instead of dozens. The AVR core level shows each instruction executing, one clock cycle at a time.']) : '',
  }),
  reset: () => ({
    title: 'Reset button', subtitle: 'pulls RESET (leg 1) to 0 V', badge: 'Standard',
    what: 'A push switch from the RESET line to ground.',
    why: 'Pressing it holds the 328P in reset; releasing it lets the chip start again from its reset vector, which on the Uno is the bootloader (for about a second, in case an upload is coming), then your sketch from address 0.',
  }),
  icsp: (s, k) => ({
    title: k === 'icsp2' ? 'ICSP header for the 16U2' : 'ICSP header for the 328P',
    subtitle: 'In-Circuit Serial Programming · 6 pins: MISO, VCC, SCK, MOSI, RESET, GND', badge: 'Standard',
    what: 'A connector that gives direct access to the chip\'s SPI programming pins.',
    why: 'With RESET held low, the AVR\'s built-in programming interface accepts commands over SPI and can write any part of flash, the EEPROM and the fuses. This is how the bootloader itself is written into a new chip, before USB uploading can work at all.',
    deeper: ['You can program one Uno from another: the "ArduinoISP" example turns an Uno into a programmer.', 'The ICSP pins of the 328P are the same wires as D11, D12 and D13, which is why the L LED flickers during ICSP programming.'],
  }),
  header: (s, id) => {
    const h = HEADERS.find((x) => x.id === id);
    return {
      title: h.name, subtitle: `${h.n} female sockets, 0.1 inch (2.54 mm) apart`, badge: 'Standard',
      what: 'Sockets that bring the chip\'s pins to where a jumper wire or a shield can reach them. Each socket is joined by a copper trace to one leg of the ATmega328P (or to a supply).',
      why: 'So that you can connect sensors and outputs without soldering. The Arduino header layout (with its famous odd 0.16 inch gap between the two digital headers) is a de facto standard shared by thousands of shields.',
      html: `<h3>Pins (Arduino name → port)</h3><table>${h.pins.map((p) => `<tr><td>${p.label}</td><td>${p.port}${p.fn ? ` · ${p.fn}` : ''}</td></tr>`).join('')}</table>`,
    };
  },
  passives: () => ({
    title: 'Resistors and capacitors', subtitle: '0603 size, 1.6 × 0.8 mm', badge: 'Illustrative',
    what: 'Pull-up and series resistors (for example 10 kΩ on RESET, 1 kΩ in the TX and RX lines between the two chips, current-limiting resistors for the LEDs) and 100 nF decoupling capacitors beside each chip\'s supply pins.',
    why: 'Decoupling capacitors are the chip\'s local energy store: every clock edge draws a pulse of current lasting nanoseconds, far too fast for the regulator a few centimetres away to supply. Positions and count here are Illustrative.',
  }),
  holes: () => ({
    title: 'Mounting holes', subtitle: '3.2 mm, four', badge: 'Standard', what: 'Holes for screws or stand-offs.', why: 'To fix the board in a case or to a base. Their positions are part of the Uno standard.',
  }),
};
