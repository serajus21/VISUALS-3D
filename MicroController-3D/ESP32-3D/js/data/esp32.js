// All numbers, positions and explanations for the ESP32-3D board level live here, in one place.
// Units: millimetres. Badges:
//   Standard     = Espressif datasheet, technical reference manual, ESP-IDF / esptool documentation, official schematic
//   Typical      = measured or photographed by independent people
//   Illustrative = not public, or simplified, so drawn to be understood rather than exact
// Sources: see SOURCES.md.

// ---------- Board coordinates ----------
// The ESP32-DevKitC V4 with an ESP32-WROOM-32 module. bx, by: mm from the board's lower-left corner,
// seen from above with the micro-USB socket on the left and the module's antenna at the right.
// In 3D: x = bx - w/2, z = h/2 - by, y up, y = 0 is the top of the solder mask.
export const BOARD = { w: 54.4, h: 27.9, t: 1.6 };   // outline Typical (measured boards); 2.54 mm grid Standard
export const toX = (bx) => bx - BOARD.w / 2;
export const toZ = (by) => BOARD.h / 2 - by;

// ---------- The two 19-pin headers (Standard: DevKitC V4 user guide, J2 and J3) ----------
// J2 runs along the top edge, J3 along the bottom; pin 1 of each is at the antenna end.
// [silkscreen, GPIO, function name used by the "Functions" switch, description]
const J2 = [
  ['3V3', '3V3', '3V3', '3.3 V from the AMS1117 regulator (or a 3.3 V input)'],
  ['EN', 'EN', 'CHIP_PU', 'chip enable: low = reset; the EN button pulls it to ground'],
  ['VP', 'GPIO36', 'ADC1_0', 'SENSOR_VP: input only, ADC1 channel 0'],
  ['VN', 'GPIO39', 'ADC1_3', 'SENSOR_VN: input only, ADC1 channel 3'],
  ['34', 'GPIO34', 'ADC1_6', 'input only, ADC1 channel 6'],
  ['35', 'GPIO35', 'ADC1_7', 'input only, ADC1 channel 7'],
  ['32', 'GPIO32', 'T9 · X32P', 'touch 9, ADC1_4; or one leg of a 32.768 kHz crystal'],
  ['33', 'GPIO33', 'T8 · X32N', 'touch 8, ADC1_5; or the other leg of the 32.768 kHz crystal'],
  ['25', 'GPIO25', 'DAC1', '8-bit DAC channel 1, ADC2_8'],
  ['26', 'GPIO26', 'DAC2', '8-bit DAC channel 2, ADC2_9'],
  ['27', 'GPIO27', 'T7', 'touch 7, ADC2_7'],
  ['14', 'GPIO14', 'HSPI CLK', 'HSPI clock, touch 6, ADC2_6'],
  ['12', 'GPIO12', 'MTDI ⚑', 'strapping pin: high at reset selects 1.8 V flash. Keep it low or floating'],
  ['GND', 'GND', 'GND', 'ground'],
  ['13', 'GPIO13', 'HSPI MOSI', 'HSPI data out, touch 4, ADC2_4'],
  ['D2', 'GPIO9', 'flash SD2', 'wired to the module\'s flash chip: do not use'],
  ['D3', 'GPIO10', 'flash SD3', 'wired to the module\'s flash chip: do not use'],
  ['CMD', 'GPIO11', 'flash CMD', 'wired to the module\'s flash chip: do not use'],
  ['5V', '5V', '5V', '5 V from USB (after the diode), or a 5 V input'],
];
const J3 = [
  ['GND', 'GND', 'GND', 'ground'],
  ['23', 'GPIO23', 'VSPI MOSI', 'VSPI data out (the Arduino SPI default)'],
  ['22', 'GPIO22', 'I²C SCL', 'the Arduino Wire default clock'],
  ['TX', 'GPIO1', 'U0TXD', 'UART0 transmit, to the CP2102N: your Serial.print()'],
  ['RX', 'GPIO3', 'U0RXD', 'UART0 receive, from the CP2102N'],
  ['21', 'GPIO21', 'I²C SDA', 'the Arduino Wire default data'],
  ['GND', 'GND', 'GND', 'ground'],
  ['19', 'GPIO19', 'VSPI MISO', 'VSPI data in'],
  ['18', 'GPIO18', 'VSPI CLK', 'VSPI clock'],
  ['5', 'GPIO5', 'VSPI CS ⚑', 'VSPI chip select; strapping pin (SDIO timing)'],
  ['17', 'GPIO17', 'U2TXD', 'UART2 transmit (free on WROOM; used by PSRAM on WROVER)'],
  ['16', 'GPIO16', 'U2RXD', 'UART2 receive (free on WROOM; used by PSRAM on WROVER)'],
  ['4', 'GPIO4', 'T0', 'touch 0, ADC2_0'],
  ['0', 'GPIO0', 'BOOT ⚑', 'strapping pin: low at reset = download mode. The BOOT button pulls it low'],
  ['2', 'GPIO2', 'T2 ⚑', 'strapping pin (must be low or floating for download), touch 2'],
  ['15', 'GPIO15', 'MTDO ⚑', 'strapping pin: low silences the boot messages; HSPI CS'],
  ['D1', 'GPIO8', 'flash SD1', 'wired to the module\'s flash chip: do not use'],
  ['D0', 'GPIO7', 'flash SD0', 'wired to the module\'s flash chip: do not use'],
  ['CLK', 'GPIO6', 'flash CLK', 'wired to the module\'s flash chip: do not use'],
];
const PITCH = 2.54, PIN1_X = 51.0;
const row = (by, list) => list.map(([label, gpio, fn, desc], i) => ({ x: PIN1_X - i * PITCH, y: by, label, gpio, fn, desc }));
export const HEADERS = [
  { id: 'j2', name: 'Header J2 (19 pins)', y: 26.65, labelDy: -1.6, pins: row(26.65, J2) },
  { id: 'j3', name: 'Header J3 (19 pins)', y: 1.25, labelDy: 1.6, pins: row(1.25, J3) },
];
export const pinText = (p, mode) => (mode === 'func' ? p.fn : p.label);

// ---------- The ESP32-WROOM-32 module: 18.00 × 25.50 × 3.10 mm (Standard, module datasheet) ----------
// Lies along x with the antenna at the right (+x) edge of the board.
export const MOD = {
  x0: BOARD.w - 25.5, x1: BOARD.w, cy: BOARD.h / 2, w: 25.5, d: 18.0, h: 3.1, pcb: 0.8,
  ant: 6.4,                          // antenna area at the end, kept free of copper and metal (Typical)
  can: { len: 17.6, d: 16.2, h: 2.3 }, // the metal shield (Typical, measured photos)
  pitch: 1.27,
};
// The 38 castellated pads (Standard: module datasheet, pins 1–38).
const MODPINS = ['GND', '3V3', 'EN', 'SENSOR_VP', 'SENSOR_VN', 'IO34', 'IO35', 'IO32', 'IO33', 'IO25', 'IO26', 'IO27', 'IO14', 'IO12',
  'GND', 'IO13', 'SD2', 'SD3', 'CMD', 'CLK', 'SD0', 'SD1', 'IO15', 'IO2',
  'IO0', 'IO4', 'IO16', 'IO17', 'IO5', 'IO18', 'IO19', 'NC', 'IO21', 'RXD0', 'TXD0', 'IO22', 'IO23', 'GND'];
// pin k -> board position. 1–14 along the top side (antenna end first), 15–24 across the far end, 25–38 back along the bottom side.
export function modPin(k) {
  const first = MOD.x1 - MOD.ant - 1.6;
  if (k <= 14) return { k, name: MODPINS[k - 1], x: first - (k - 1) * MOD.pitch, y: MOD.cy + MOD.d / 2, side: 'top' };
  if (k <= 24) return { k, name: MODPINS[k - 1], x: MOD.x0, y: MOD.cy + 4.5 * MOD.pitch - (k - 15) * MOD.pitch, side: 'end' };
  return { k, name: MODPINS[k - 1], x: first - 13 * MOD.pitch + (k - 25) * MOD.pitch, y: MOD.cy - MOD.d / 2, side: 'bottom' };
}
export const MODPIN_LIST = Array.from({ length: 38 }, (_, i) => modPin(i + 1));

// ---------- Board components: centre (bx, by), size w (x) × d (y) × h. Part numbers Standard (official schematic);
// positions follow photographs (Typical), the smallest ones Illustrative ----------
export const COMP = {
  usb: { bx: 2.4, by: 13.95, w: 5.0, d: 7.5, h: 2.6 },
  cp: { bx: 15.0, by: 9.2, w: 5.0, d: 5.0, h: 0.9 },          // CP2102N-A02-GQFN28
  ldo: { bx: 15.0, by: 20.2, w: 6.5, d: 3.5, h: 1.6 },        // AMS1117-3.3, SOT-223
  diode: { bx: 9.4, by: 20.6, w: 2.6, d: 1.5, h: 1.0 },       // BAT760 Schottky
  q1: { bx: 21.6, by: 10.8, w: 2.9, d: 1.3, h: 1.0 },         // SS8050 (EN)
  q2: { bx: 21.6, by: 6.8, w: 2.9, d: 1.3, h: 1.0 },          // SS8050 (IO0)
  led: { bx: 22.4, by: 21.8, w: 2.0, d: 1.25, h: 0.8 },       // red power LED, 2 kΩ
  btnEN: { bx: 6.2, by: 22.2, w: 4.0, d: 3.0, h: 2.0 },
  btnBOOT: { bx: 6.2, by: 5.7, w: 4.0, d: 3.0, h: 2.0 },
  capIn: { bx: 19.6, by: 16.4, w: 2.0, d: 1.25, h: 1.25 },    // 10 µF on the regulator (Illustrative)
  capEN: { bx: 25.4, by: 20.4, w: 1.6, d: 0.8, h: 0.8 },      // the EN capacitor (Illustrative position)
};

// ---------- Animated paths for the acts (board coordinates; routing Illustrative) ----------
const MP = (k) => { const p = modPin(k); return [p.x, p.y]; };
export const PATHS = {
  vbus: [[0, 13.95], [5, 15.5], [9.4, 20.6]],
  v5: [[9.4, 20.6], [9.4, 24.8], [5.28, 26.65]],                       // 5V header pin (J2 19)
  ldoIn: [[9.4, 20.6], [11.8, 20.2]],
  v33: [[18.2, 20.2], [27.0, 24.4], [45.83, 24.4], MP(2)],
  v33hdr: [[27.0, 24.4], [48.5, 25.4], [51.0, 26.65]],                // 3V3 header pin (J2 1)
  usbData: [[0, 13.4], [8, 12.2], [12.5, 10.4]],
  txd: [[17.5, 10.0], [26, 14.5], [36, 3.4], MP(34)],                  // CP2102N TXD -> RXD0
  rxd: [MP(35), [38, 2.6], [26, 13.0], [17.5, 9.0]],                  // TXD0 -> CP2102N RXD
  dtr: [[17.5, 8.2], [21.6, 6.8]],
  rts: [[17.5, 11.0], [21.6, 10.8]],
  en: [[21.6, 10.8], [24.5, 14.5], [25.4, 20.4], [44.56, 24.0], MP(3)],
  io0: [[21.6, 6.8], [26, 3.8], MP(25)],
  btnEN: [[6.2, 22.2], [12, 24.2], [25.4, 20.4]],
  btnBOOT: [[6.2, 5.7], [14, 3.4], [26, 3.8]],
  led: [[18.2, 20.2], [22.4, 21.8]],
};

// ---------- Small facts used in the texts (Standard: ESP32 series datasheet) ----------
export const ESP = {
  cores: 2, mhz: 240, romKB: 448, sramKB: 520, rtcKB: 16, gpio: 34, flashMB: 4, xtal: 40,
  vMin: 2.3, vMax: 3.6, txmA: 240, rxmA: 100, lightmA: 0.8, deepuA: 10, ulpuA: 150, hibuA: 5,
};

// ---------- The board level as a whole ----------
export function levelInfo(level, s) {
  if (level !== 'board') return null;
  return {
    title: 'ESP32-DevKitC V4',
    subtitle: `${BOARD.w} × ${BOARD.h} mm · ESP32-WROOM-32 · CP2102N · AMS1117-3.3`,
    badge: 'Standard',
    what: 'A small black circuit board whose real content is the silver module at its right: an ESP32-WROOM-32, which itself holds the ESP32 chip, 4 MB of flash, a 40 MHz crystal and a printed antenna. The board around it adds only what a module cannot carry: a USB socket, a USB-to-serial chip, a 3.3 V regulator, two buttons, a power LED and two rows of pins.',
    why: 'The ESP32 runs at 3.3 V, has no USB of its own, and is only 5 or 6 mm square. Espressif made the module so that a product designer need not design a 2.4 GHz radio circuit, and the DevKitC so that a student can plug the module into a laptop and a breadboard and program it in a minute.',
    deeper: [
      'Compare it with your Uno: there, the board is the computer and its main chip is 8-bit at 16 MHz. Here, two 32-bit cores at up to 240 MHz, 520 KB of RAM and a Wi-Fi and Bluetooth radio sit in one 6 × 6 mm chip, under the metal can.',
      'Drag Explode: the module lifts, its can and its parts rise, the headers drop, and the board splits into its layers.',
      '"Power paths" follows 5 V from USB to the 3.3 V the chip needs. "Signal paths" follows a byte from your laptop to the chip, and the two-transistor trick that lets esptool reset the chip into download mode without your pressing a button.',
      'The switch at the top right renames the header pins from their silkscreen names (23, 22, TX) to the job they do by default (VSPI MOSI, I²C SCL, U0TXD). On the ESP32 most of these jobs can be moved to other pins: see the GPIO matrix.',
      'Your board may differ. Many ESP32 boards sold as "ESP32 DevKit" are 30-pin copies (often "DOIT DevKit V1") with a CH340 or CP2102 and a blue LED on GPIO2. The chip, the module and everything below this level are the same.',
    ],
    facts: [
      ['Module', 'ESP32-WROOM-32 · 18 × 25.5 × 3.1 mm'],
      ['Chip', 'ESP32-D0WDQ6 · 2 × Xtensa LX6 · 240 MHz'],
      ['Flash · SRAM · ROM', '4 MB (outside the chip) · 520 KB · 448 KB'],
      ['Radio', 'Wi-Fi 802.11 b/g/n · Bluetooth 4.2 BR/EDR + LE'],
      ['USB bridge', 'CP2102N, up to 3 Mbit/s'],
      ['Regulator', 'AMS1117-3.3: 5 V in, 3.3 V out'],
      ['GPIO on the headers', '32 signals + power (6 of them reserved for the flash)'],
      ['Chip supply', `${ESP.vMin}–${ESP.vMax} V (3.3 V recommended)`],
      ['Buttons', 'EN (reset) · BOOT (GPIO0)'],
      ['Board', `about ${BOARD.w} × ${BOARD.h} mm, rows 25.4 mm apart`],
    ],
    hint: 'Click any part to read about it; double-click the module to go inside.',
    actions: [['power', '⚡ Power paths (USB · 5V pin · 3V3 pin · Wi-Fi burst)'], ['signal', '⇄ Signal paths (USB · RX · TX · auto-reset · BOOT)'], ['layers', '☰ Show the board\'s layers']],
    space: 'ESP32 boards have been used in student and hobby small satellites (CubeSats and smaller "PocketQubes"), mainly for housekeeping and tests, but the chip is a commercial part: not tested or rated for radiation. In orbit the 4 MB flash and the 520 KB of SRAM are both exposed to bit flips from charged particles; designers add external watchdogs, store programs twice with checksums, and cut power on a latch-up (a radiation-triggered short inside the chip). The Wi-Fi radio is of little use in orbit: space links use licensed bands and far higher gain.',
  };
}

const tryBox = (title, lines) => `<div class="try"><h3>Try it on your board</h3><b>${title}</b><ol>${lines.map((l) => `<li>${l}</li>`).join('')}</ol></div>`;
export { tryBox };

// ---------- One entry per board part ----------
export const PARTS = {
  mask: () => ({
    title: 'Solder mask and silkscreen', subtitle: 'black lacquer, white printing', badge: 'Standard',
    what: 'A thin layer of hard lacquer covers the copper except the pads. On the DevKitC it is black; the white silkscreen names every pin on both sides of each header.',
    why: 'The mask keeps solder from bridging neighbouring pads and protects the copper. The silkscreen saves you from a pinout drawing: "EN", "VP", "D2" and the GPIO numbers are printed beside each pin.',
    deeper: ['The silkscreen uses GPIO numbers, not Arduino numbers: on the ESP32, the pin "23" in your sketch is GPIO23, the same name everywhere.'],
  }),
  topCu: () => ({
    title: 'Top copper', subtitle: 'traces and pads, 35 µm thick (Typical)', badge: 'Illustrative',
    what: 'The copper wiring on the top of the board: USB data to the CP2102N, the 3.3 V rail to the module, and the 38 header traces to the module\'s pads.',
    why: 'Every connection on the schematic becomes a strip of copper. The routing here is simplified: it joins the right pins, not along the real paths.',
  }),
  core: () => ({
    title: 'FR-4 core', subtitle: 'glass-fibre and epoxy, about 1.6 mm', badge: 'Typical',
    what: 'Woven glass cloth soaked in epoxy, with copper on both faces. It is the mechanical board and the insulator between the two copper layers.',
    why: 'Cheap, stiff, flame-retardant (the "FR"), and a decent insulator up to a few GHz. The module\'s antenna, however, has its own PCB: the main board has no copper under it.',
  }),
  botCu: () => ({
    title: 'Bottom copper', subtitle: 'mostly a ground plane', badge: 'Illustrative',
    what: 'The underside is mostly one continuous sheet of copper tied to ground, with islands cut around the header holes.',
    why: 'A solid ground plane gives every signal a short return path. That matters more than usual next to a 2.4 GHz radio: a noisy ground can leak into the receiver.',
  }),
  module: () => ({
    title: 'ESP32-WROOM-32', subtitle: '18.00 × 25.50 × 3.10 mm · 38 pads', badge: 'Standard',
    what: 'A small circuit board of its own under a metal can: the ESP32 chip, a 4 MB SPI flash chip, a 40 MHz crystal, the radio\'s matching network and, at its free end, an antenna drawn in copper. Its 38 edge pads are soldered to the DevKitC.',
    why: 'A 2.4 GHz radio is hard to lay out: the antenna, its matching parts and the crystal must be exactly right, and a product must pass radio certification. Espressif did that once, certified the module, and sells it, so that a designer can treat Wi-Fi as a part.',
    deeper: ['Double-click to open it.', 'Espressif marks the WROOM-32 "not recommended for new designs"; its successor, the WROOM-32E, uses the newer ESP32-D0WD-V3 chip revision in a 5 × 5 mm package. Everything you learn here applies to both.', 'The pads are "castellated": half-holes cut through the module\'s edge, so solder can be seen and inspected from the side.'],
    facts: [['Chip', 'ESP32-D0WDQ6 (QFN-48, 6 × 6 mm)'], ['Flash', '4 MB, quad SPI, up to 80 MHz'], ['Crystal', '40 MHz ± 10 ppm'], ['Antenna', 'printed on the module\'s PCB'], ['Supply', '3.0–3.6 V'], ['Temperature', '−40 to 85 °C']],
  }),
  usb: () => ({
    title: 'Micro-USB socket', subtitle: 'power and data from your laptop', badge: 'Standard',
    what: 'Five contacts: VBUS (5 V), D−, D+, ID (unused) and ground. The data pair goes to the CP2102N; VBUS powers the whole board.',
    why: 'One cable gives the board power and a serial link to your laptop.',
    html: tryBox('Find the port on Fedora', ['Plug the board in and run <code>ls /dev/ttyUSB*</code>. A CP210x or CH340 appears as <code>/dev/ttyUSB0</code> (your Uno\'s 16U2 appeared as <code>/dev/ttyACM0</code>).', '<code>sudo dmesg | tail</code> names the chip: "cp210x converter now attached to ttyUSB0".', 'If you get "Permission denied" when uploading, add yourself to the dialout group: <code>sudo usermod -aG dialout $USER</code>, then log out and in.']),
  }),
  cp: () => ({
    title: 'CP2102N', subtitle: 'USB-to-UART bridge · QFN-28, 5 × 5 mm', badge: 'Standard',
    what: 'A Silicon Labs chip that appears to your laptop as a USB serial port and, on its other side, speaks plain UART (TX and RX wires) to the ESP32\'s UART0 on GPIO1 and GPIO3. It also has the modem lines DTR and RTS, which the board uses to reset the ESP32.',
    why: 'The original ESP32 has no USB hardware. Something must turn USB packets into the timed bits of a serial line. On your Uno that job was done by a second microcontroller (the ATmega16U2); here it is a fixed-function chip.',
    deeper: ['Up to 3 Mbit/s; esptool usually uploads at 460,800 or 921,600 baud.', 'Cheaper boards use a WCH CH340 instead: same role, a different driver (ch341 in Linux).'],
  }),
  ldo: () => ({
    title: 'AMS1117-3.3', subtitle: 'linear regulator · SOT-223', badge: 'Standard',
    what: 'Takes about 5 V from USB and gives a steady 3.3 V. The difference (1.7 V) times the current is burnt as heat in the regulator.',
    why: 'The ESP32 must not see more than 3.6 V. A linear regulator is simple and quiet, which matters next to a radio.',
    deeper: ['At a Wi-Fi transmit peak of about 240 mA, the regulator burns 1.7 V × 0.24 A ≈ 0.4 W: you can feel it warm.', 'It needs about 1.1 V of headroom (its "dropout"), so it cannot make 3.3 V from a 3.7 V battery that has sagged to 3.5 V. Battery-powered designs use a low-dropout regulator or a buck converter.', 'The large tab is its output and its heat-sink, soldered to a copper area.'],
  }),
  diode: () => ({
    title: 'BAT760 Schottky diode', subtitle: 'between USB 5 V and the board\'s 5 V', badge: 'Standard',
    what: 'A one-way valve with a small voltage drop (a few tenths of a volt). Current can flow from USB into the board, but not back.',
    why: 'If you feed 5 V into the 5V pin while USB is plugged in, the diode stops that supply from pushing current back into your laptop\'s port.',
  }),
  q1: () => ({
    title: 'Q1 · SS8050', subtitle: 'NPN transistor: RTS → EN', badge: 'Standard',
    what: 'One half of the auto-reset circuit. Its collector pulls EN (the chip\'s reset input) low when RTS is active and DTR is not.',
    why: 'Two transistors wired crosswise let esptool reset the chip and choose its boot mode with two modem lines, yet keep the chip running if a terminal program sets both lines at once.',
    deeper: ['Press "Signal paths" four times to see the sequence.'],
  }),
  q2: () => ({
    title: 'Q2 · SS8050', subtitle: 'NPN transistor: DTR → GPIO0', badge: 'Standard',
    what: 'The other half: pulls GPIO0 low when DTR is active and RTS is not.',
    why: 'GPIO0 low at the moment the chip leaves reset selects the ROM\'s download mode. Q2 holds it low at exactly that moment.',
  }),
  led: () => ({
    title: 'Red power LED', subtitle: 'with a 2 kΩ resistor', badge: 'Standard',
    what: 'Lights whenever the board has power. It is not connected to any GPIO.',
    why: 'Unlike your Uno, the DevKitC V4 has no LED your program can blink. To blink one, wire an LED and a 330 Ω resistor from a GPIO (say 23) to GND.',
    html: tryBox('A first blink', ['Wire an LED (long leg) to GPIO23 through 330 Ω; short leg to GND.', 'In the Arduino IDE choose board "ESP32 Dev Module", then upload: <code>pinMode(23, OUTPUT); digitalWrite(23, HIGH);</code>', '3.3 V across a red LED (about 2 V) and 330 Ω gives about 4 mA: comfortable for the pin.']),
  }),
  btnEN: () => ({
    title: 'EN button', subtitle: 'reset', badge: 'Standard',
    what: 'Connects EN (CHIP_PU) to ground. While EN is low, the chip is held in reset; when you release it, it restarts from its ROM.',
    why: 'A way to restart the program without unplugging. A capacitor on EN makes the release slow and clean.',
  }),
  btnBOOT: () => ({
    title: 'BOOT button', subtitle: 'pulls GPIO0 low', badge: 'Standard',
    what: 'Connects GPIO0 to ground. Hold BOOT, press and release EN, then release BOOT: the chip starts in its ROM serial bootloader, ready for esptool.',
    why: 'GPIO0 is a strapping pin: the chip reads it once, at the moment it leaves reset, to decide how to boot. Normally the auto-reset circuit does this for you; the button is the manual way.',
    html: tryBox('See the boot mode', ['Open a serial monitor at 115200 baud (Arduino IDE, or <code>python -m serial.tools.miniterm /dev/ttyUSB0 115200</code>).', 'Press EN: the ROM prints <code>rst:0x1 (POWERON_RESET),boot:0x13 (SPI_FAST_FLASH_BOOT)</code> and your program runs.', 'Hold BOOT and press EN: it prints <code>boot:0x3 (DOWNLOAD_BOOT(UART0/UART1/SDIO_REI_REO_V2))</code> and waits for esptool.']),
  }),
  capIn: () => ({
    title: 'Capacitors', subtitle: 'local energy stores', badge: 'Illustrative',
    what: 'Small ceramic capacitors beside the regulator and the module hold charge close to where it is needed.',
    why: 'Wi-Fi transmits in bursts: the current jumps by 200 mA in microseconds. The regulator cannot react that fast; the capacitors supply the first moments of each burst.',
  }),
  capEN: () => ({
    title: 'EN capacitor', subtitle: 'slows the rise of EN', badge: 'Standard',
    what: 'A capacitor from EN to ground. With the pull-up resistor it makes EN rise slowly (an RC delay) after power-on or a reset.',
    why: 'The chip must not start before its supply is steady. esptool\'s documentation asks for 1 to 10 µF here; boards without it can fail to reset reliably.',
  }),
  header: (s, hd) => ({
    title: hd.name, subtitle: '19 pins at 2.54 mm · pin 1 at the antenna end', badge: 'Standard',
    what: 'Male pins soldered through the board so the DevKitC can sit in a breadboard. Each pin carries one module pad to the outside world.',
    why: 'The rows are 25.4 mm apart, so on a standard breadboard the board covers all but one column of holes on one side. Many people use two breadboards side by side.',
    html: `<h3>Pins</h3><table>${hd.pins.map((p, i) => `<tr><td>${i + 1} · <b>${p.label}</b></td><td>${p.gpio === p.label ? '' : p.gpio + ' · '}${p.desc}</td></tr>`).join('')}</table>`,
    deeper: ['⚑ marks a strapping pin: read once at reset to choose boot options. Anything you connect to it must not hold it at the wrong level during reset.', 'D0–D3, CLK and CMD are wired inside the module to the flash chip. Using them for anything else stops the program, which runs from that flash.'],
  }),
};
