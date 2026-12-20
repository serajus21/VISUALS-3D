// STM32-3D: every number about the "Blue Pill" board and the STM32F103C8T6 in one place.
// Accuracy badges: Standard = ST datasheet DS5319 (Doc ID 13587) or reference manual RM0008;
// Typical = measured or documented by the community (stm32-base.org, STM32duino);
// Illustrative = not published, drawn plausibly. Blue Pill boards come from many makers
// and differ in small ways, so part positions on the board are Illustrative.

// ---------- The board ----------
// Board coordinates: bx along the board from the micro-USB end (left), by across it from the
// front edge, in mm. The 3D scene puts x along the board and z across it (front = +z).
export const BOARD = { w: 53.0, h: 22.86, t: 1.6 };
export const toX = (bx) => bx - BOARD.w / 2;
export const toZ = (by) => BOARD.h / 2 - by;

// Pin x positions of the two 20-pin rows (0.1 in = 2.54 mm pitch, centred on the board).
const px = (i) => BOARD.w / 2 + (i - 9.5) * 2.54;
const P = (port, fn, kind = 'io') => ({ port, fn, kind });
// Back row (by = 19.05), left to right; front row (by = 3.81), left to right (stm32-base.org pin lists, read
// with USB on the left: pin 1 of each row is at the SWD end).
const BACK = [P('PB12', 'NSS2'), P('PB13', 'SCK2'), P('PB14', 'MISO2'), P('PB15', 'MOSI2'), P('PA8', 'T1C1'), P('PA9', 'TX1'), P('PA10', 'RX1'), P('PA11', 'USB D−'), P('PA12', 'USB D+'), P('PA15', 'JTDI'),
  P('PB3', 'SWO'), P('PB4', 'NJTRST'), P('PB5', 'SMBA1'), P('PB6', 'SCL1'), P('PB7', 'SDA1'), P('PB8', 'T4C3'), P('PB9', 'T4C4'), P('5V', '5V', 'pwr'), P('GND', 'GND', 'gnd'), P('3.3', '3.3', 'pwr')];
const FRONT = [P('GND', 'GND', 'gnd'), P('GND', 'GND', 'gnd'), P('3.3', '3.3', 'pwr'), P('R', 'NRST', 'ctl'), P('PB11', 'RX3'), P('PB10', 'TX3'), P('PB1', 'ADC9'), P('PB0', 'ADC8'), P('PA7', 'ADC7'), P('PA6', 'ADC6'),
  P('PA5', 'ADC5'), P('PA4', 'ADC4'), P('PA3', 'RX2'), P('PA2', 'TX2'), P('PA1', 'ADC1'), P('PA0', 'ADC0'), P('PC15', 'OSC32'), P('PC14', 'OSC32'), P('PC13', 'LED'), P('VB', 'VBAT', 'pwr')];
export const HEADERS = [
  { id: 'hBack', name: 'Pin header (back row)', by: 19.05, labelDy: -1.9, pins: BACK.map((p, i) => ({ ...p, x: px(i), y: 19.05 })) },
  { id: 'hFront', name: 'Pin header (front row)', by: 3.81, labelDy: 1.9, pins: FRONT.map((p, i) => ({ ...p, x: px(i), y: 3.81 })) },
];
export const pinName = (p, names) => (names === 'fn' ? p.fn : p.port);

// The SWD header at the far end: 3V3, SWDIO (PA13), SWCLK (PA14), GND (stm32-base.org).
export const SWD = { bx: 51.6, pins: [['3V3', 15.24], ['DIO', 12.7], ['CLK', 10.16], ['GND', 7.62]] };
// The two boot jumpers: three pins each, the jumper bridging the middle pin to 0 or 1.
export const BOOT = { b0: { bx: 13.6, label: 'BOOT0' }, b1: { bx: 16.14, label: 'BOOT1' }, ys: [13.94, 11.43, 8.89] };

// Component positions (centre, board mm) and sizes. Positions Illustrative (they vary by maker); sizes Typical.
export const COMP = {
  usb: { bx: 2.4, by: 11.43, w: 5.8, d: 7.6, h: 2.7 },          // micro-USB B receptacle, overhangs the edge slightly
  reg: { bx: 9.2, by: 16.3, w: 2.9, d: 1.6, h: 1.1 },           // 3.3 V LDO, SOT-23-5
  reset: { bx: 9.0, by: 6.6, w: 6.0, d: 3.5, h: 1.6 },          // tactile switch
  r10: { bx: 8.6, by: 11.43, w: 1.6, d: 0.8, h: 0.45 },         // the famous USB D+ pull-up
  xtal: { bx: 21.6, by: 11.43, w: 3.8, d: 8.0, h: 3.3 },        // 8 MHz crystal (HSE), along z
  chip: { bx: 31.2, by: 11.43 },                                 // LQFP48, mounted turned 45°
  lse: { bx: 39.6, by: 15.9, r: 1.0, l: 5.6 },                   // 32.768 kHz watch crystal (cylinder)
  ledPwr: { bx: 44.6, by: 14.6 }, ledPc13: { bx: 44.6, by: 8.3 }, // 0603 LEDs
  rPwr: { bx: 46.6, by: 14.6 }, rPc13: { bx: 46.6, by: 8.3 },
  caps: [[26.0, 16.9], [36.4, 16.9], [26.0, 5.9], [36.4, 5.9], [19.0, 16.6], [19.0, 6.3], [11.8, 16.3], [41.6, 11.43]],
};
export const HOLES = [];   // the Blue Pill has no mounting holes: it lives in a breadboard

// LQFP48 pin list, counter-clockwise from pin 1 (datasheet figure 8). kind drives colours in the pinout.
export const LQFP = ['VBAT', 'PC13', 'PC14', 'PC15', 'PD0·OSC_IN', 'PD1·OSC_OUT', 'NRST', 'VSSA', 'VDDA', 'PA0', 'PA1', 'PA2',
  'PA3', 'PA4', 'PA5', 'PA6', 'PA7', 'PB0', 'PB1', 'PB2·BOOT1', 'PB10', 'PB11', 'VSS_1', 'VDD_1',
  'PB12', 'PB13', 'PB14', 'PB15', 'PA8', 'PA9', 'PA10', 'PA11', 'PA12', 'PA13', 'VSS_2', 'VDD_2',
  'PA14', 'PA15', 'PB3', 'PB4', 'PB5', 'PB6', 'PB7', 'BOOT0', 'PB8', 'PB9', 'VSS_3', 'VDD_3'];
export const pinKind = (n) => (/^VSS/.test(n) ? 'gnd' : /^(VDD|VBAT)/.test(n) ? 'pwr' : /OSC|PC14|PC15/.test(n) ? 'clk' : /NRST|BOOT/.test(n) ? 'ctl' : /^PA1[34]$/.test(n) ? 'dbg' : n.startsWith('PA') ? 'pa' : n.startsWith('PB') ? 'pb' : 'pc');
export const KIND_COL = { pwr: '#ef4444', gnd: '#64748b', clk: '#f59e0b', ctl: '#e879f9', dbg: '#22d3ee', pa: '#60a5fa', pb: '#4ade80', pc: '#fbbf24' };

export const PKG = { body: 7.0, span: 9.0, pitch: 0.5, h: 1.4, lead: 0.22 };   // LQFP48: Standard (datasheet table 58)

// Die: the STM32F103C8's die size is not published and no measured photo was found. The size drawn is
// Illustrative; for scale, ST's smallest Cortex-M3 die (STM32F100C4) measures 2.854 × 3.123 mm (Zeptobars, Typical).
export const DIE = { x: 3.6, z: 3.6, mm2: 13 };

// Power and signal paths on the board (board mm), for the two acts.
export const PATHS = {
  vbus: [[2.4, 11.43], [6.0, 13.6], [8.0, 16.3]],                         // USB VBUS to the regulator input
  v5pin: [[6.0, 13.6], [9.0, 18.4], [px(17) - 2, 18.4], [px(17), 19.05]],   // ... and straight to the 5V header pin
  v33: [[10.4, 16.3], [12.0, 18.0], [26.0, 18.0], [28.0, 15.5]],          // regulator output to the chip
  v33led: [[26.0, 18.0], [43.0, 18.0], [44.6, 14.6]],                     // ... and the power LED
  v33pin: [[43.0, 18.0], [px(19), 18.0], [px(19), 19.05]],                 // ... and the 3.3 header pin
  dm: [[2.4, 10.8], [7.0, 10.2], [20.0, 9.6], [28.6, 9.0]],               // USB D− to PA11 (Illustrative route)
  dp: [[2.4, 12.1], [7.0, 11.43], [8.6, 11.43], [20.0, 12.9], [28.6, 13.6]], // USB D+ through R10's node to PA12
  r10: [[8.6, 11.43], [9.8, 14.0], [10.4, 16.3]],                          // R10 pulls D+ up to 3.3 V
  swdio: [[51.6, 12.7], [46.0, 12.0], [36.0, 12.4], [33.6, 13.0]],
  swclk: [[51.6, 10.16], [46.0, 10.8], [36.0, 10.6], [33.6, 10.4]],
  boot0: [[13.6, 11.43], [18.0, 7.6], [27.0, 7.0], [29.0, 8.4]],
  tx1: [[px(5), 19.05], [px(5), 16.6], [31.2, 15.0]],
  rx1: [[px(6), 19.05], [px(6), 17.2], [32.2, 15.2]],
  hse: [[21.6, 8.6], [24.2, 9.2], [27.4, 10.4]],
  hse2: [[21.6, 14.2], [24.2, 13.6], [27.4, 12.4]],
  pc13: [[px(18), 3.81], [px(18), 5.2], [34.0, 8.0]],
  led13: [[44.6, 8.3], [40.0, 8.0], [34.0, 8.0]],
  led13b: [[46.6, 8.3], [48.0, 10.0], [48.0, 16.0], [44.6, 18.0]],
};

// ---------- Panel texts for the board level ----------
const tryIt = (title, items) => `<div class="try"><h3>Try it on your board</h3><b>${title}</b><ol>${items.map((i) => `<li>${i}</li>`).join('')}</ol></div>`;

export const PARTS = {
  mask: () => ({ title: 'Solder mask and silkscreen', subtitle: 'the blue lacquer that gave the board its name', badge: 'Typical', what: 'A thin layer of blue polymer over the copper, with white printing (silkscreen) naming every pin. The mask leaves only the pads bare, so that solder sticks there and nowhere else.', why: 'Without it, solder would flow along every copper trace and bridge neighbouring pins. The colour is only a choice: the red version of the same board is called the "Red Pill", a nod to the film The Matrix.' }),
  topCu: () => ({ title: 'Top copper', subtitle: 'the traces that join the parts', badge: 'Illustrative', what: 'Copper foil, about 35 µm thick, etched into traces. The routes drawn here are plausible, not copied from a particular maker\'s file.', why: 'A trace is a wire printed onto the board: cheap, repeatable and flat.' }),
  core: () => ({ title: 'FR-4 core', subtitle: 'woven glass and epoxy, about 1.6 mm', badge: 'Typical', what: 'The board\'s stiff insulating body: glass-fibre cloth soaked in epoxy resin.', why: 'It holds the copper layers apart and keeps them from touching, and it is strong enough to be pushed into a breadboard a thousand times.' }),
  botCu: () => ({ title: 'Bottom copper', subtitle: 'mostly a ground plane', badge: 'Illustrative', what: 'The second copper layer. Most of it is one large area joined to GND.', why: 'A solid ground gives every signal a short return path, which keeps the 72 MHz chip\'s fast edges from radiating noise.' }),
  usb: () => ({ title: 'Micro-USB receptacle', subtitle: 'power and, with the right firmware, USB data', badge: 'Typical',
    what: 'Five contacts: VBUS (+5 V), D−, D+, ID (unused) and GND. D− and D+ go straight to the chip\'s PA11 and PA12, because the STM32F103 has a USB 2.0 full-speed interface of its own.',
    why: 'Compare your Uno: its ATmega328P has no USB, so a second chip (the 16U2) translates. Here no bridge chip is needed. But the factory bootloader in the STM32F103 does not use USB, so a fresh board cannot be programmed through this socket until you install a USB bootloader yourself.',
    deeper: ['On many Blue Pills the socket is soldered only at its surface pads and breaks off easily: support the board when you pull the cable out.', 'There is no diode between VBUS and the 5V header pin (see the Power paths act).'],
    facts: [['USB speed', '12 Mbit/s full speed (Standard)'], ['D−, D+', 'PA11, PA12'], ['Packet memory', '512 bytes, shared with CAN']] }),
  reg: () => ({ title: '3.3 V regulator', subtitle: 'a small linear regulator (LDO), SOT-23-5', badge: 'Typical',
    what: 'It turns the 5 V from USB into the 3.3 V the STM32 needs. The part varies by maker; one documented board uses a TX6211B rated 300 mA. Others report much weaker parts.',
    why: 'The STM32F103 runs from 2.0 to 3.6 V (Standard). A linear regulator simply burns the difference as heat: at 50 mA it turns (5 − 3.3) × 0.05 = 0.085 W into warmth.',
    deeper: ['Draw no more than about 100 mA from the 3.3 pins for your own circuits; the tiny regulator gets hot.', '"LDO" (low drop-out) means it still regulates when its input is only a little above its output.'],
    facts: [['Input', '+3.6 to +5.5 V (TX6211B)'], ['Output', '3.3 V'], ['Rated', '300 mA (TX6211B; other makers less)']] }),
  reset: () => ({ title: 'Reset button', subtitle: 'pulls NRST to 0 V', badge: 'Standard',
    what: 'Pressing it joins the chip\'s NRST pin to ground. Inside, a pull-up resistor holds NRST high the rest of the time.',
    why: 'A low pulse on NRST restarts the processor: it reads the stack pointer from address 0x0000_0000 and the start address of your program from 0x0000_0004.',
    html: tryIt('Watch a reset', ['Upload Blink (the LED on PC13 flashes).', 'Hold the button down: the LED stops in whatever state it was, because every pin returns to its reset state (floating input).', 'Let go: the program starts again from the reset vector.']) }),
  r10: () => ({ title: 'R10: the USB pull-up resistor', subtitle: 'should be 1.5 kΩ, is often 10 kΩ', badge: 'Typical',
    what: 'A resistor from the D+ line to 3.3 V. A full-speed USB device announces itself to the computer by pulling D+ up through 1.5 kΩ (USB 2.0 specification, Standard).',
    why: 'Many Blue Pills were built with 10 kΩ (or 4.7 kΩ) instead. With 10 kΩ, D+ rises too weakly; some computers then fail to see the board at all. The cure is to replace R10 with 1.5 kΩ, or to add about 1.8 kΩ from PA12 to 3.3 V in parallel.',
    deeper: ['This is a fine first lesson in engineering: one wrong resistor value, copied by many factories, made a whole family of boards unreliable on USB.', 'Measure it: with the board unpowered, a multimeter between PA12 and 3.3 reads the resistor\'s value.'],
    html: tryIt('Check your R10', ['Unplug the board.', 'Set a multimeter to resistance; touch PA12 and a 3.3 pin.', 'About 1.5 kΩ: fine. About 10 kΩ or 4.7 kΩ: the common fault.']) }),
  xtal: () => ({ title: '8 MHz crystal', subtitle: 'the high-speed external clock (HSE)', badge: 'Typical',
    what: 'A thin slice of quartz that vibrates mechanically at 8,000,000 times a second when the chip\'s oscillator drives it. It connects to OSC_IN and OSC_OUT (pins 5 and 6).',
    why: 'The chip has its own 8 MHz RC oscillator (HSI), but it drifts with temperature, about ±1 % (Standard: factory-trimmed to 1 % at 25 °C). A crystal holds its frequency to some tens of parts per million, which USB demands. The PLL multiplies these 8 MHz by 9 to make 72 MHz.',
    deeper: ['Open the Clock tree (Peripherals > RCC) to follow these 8 MHz through the PLL to every part of the chip.'], drill: 'clock' }),
  lse: () => ({ title: '32.768 kHz crystal', subtitle: 'the low-speed external clock (LSE), for the real-time clock', badge: 'Typical',
    what: 'A tiny tuning-fork crystal on PC14 and PC15.',
    why: '32,768 = 2¹⁵. A 15-bit counter fed by it overflows exactly once per second, which is why every watch uses this frequency. The STM32\'s real-time clock can keep counting from the VBAT pin while the rest of the chip is off.' }),
  ledPwr: () => ({ title: 'Power LED', subtitle: 'lit whenever 3.3 V is present', badge: 'Typical', what: 'An LED with a series resistor from 3.3 V to ground.', why: 'A glance tells you the regulator is working.' }),
  ledPc13: () => ({ title: 'PC13 LED', subtitle: 'the "user" LED, lit when PC13 is LOW', badge: 'Standard',
    what: 'The LED and its resistor run from 3.3 V into the PC13 pin. When PC13 drives 0 V, current flows and the LED lights; when it drives 3.3 V, both ends are at 3.3 V and it is dark. This is called an active-low or "sink" connection.',
    why: 'PC13 sits in the chip\'s backup domain and may only sink about 3 mA, at no more than 2 MHz (datasheet note 5, Standard). That is enough for an LED, but never use PC13 to drive anything that needs current.',
    html: tryIt('Prove it is active-low', ['In the Arduino IDE with the STM32 core, write <code>pinMode(PC13, OUTPUT); digitalWrite(PC13, LOW);</code>', 'The LED lights on LOW, the opposite of your Uno\'s pin-13 LED.']) }),
  caps: () => ({ title: 'Decoupling capacitors', subtitle: '100 nF beside each supply pin pair', badge: 'Typical', what: 'Small ceramic capacitors from each VDD to its VSS, as close to the chip as possible.', why: 'When millions of transistors switch on the same clock edge, they draw current in sharp spikes. The capacitors supply those spikes locally, so the 3.3 V rail does not dip.' }),
  boot: (s, id) => id === 'b0'
    ? { title: 'BOOT0 jumper', subtitle: 'chooses what the chip runs after reset', badge: 'Standard',
      what: 'The jumper joins the chip\'s BOOT0 pin to 0 (GND) or 1 (3.3 V). The chip samples it on the fourth rising edge of the system clock after reset.',
      why: 'BOOT0 = 0: run your program from flash (normal use). BOOT0 = 1 (with BOOT1 = 0): run ST\'s built-in bootloader from "system memory", which waits for a new program on USART1 (PA9/PA10). This is how a brand-new board, or one with a broken program, can always be rescued.',
      html: tryIt('Upload over serial, without a programmer', ['Set BOOT0 to 1; press reset.', 'Wire a 3.3 V USB-serial adapter: its RX to PA9, its TX to PA10, GND to GND.', 'Upload with "Serial" as the upload method (or stm32flash on Fedora: <code>sudo dnf install stm32flash</code>).', 'Set BOOT0 back to 0 and press reset to run it.']) }
    : { title: 'BOOT1 jumper', subtitle: 'the second boot pin, shared with PB2', badge: 'Standard',
      what: 'BOOT1 is the pin PB2. It matters only when BOOT0 = 1: then BOOT1 = 0 means the system-memory bootloader, BOOT1 = 1 means boot from SRAM.',
      why: 'Booting from SRAM lets a debugger load and run code without wearing out flash. After boot, PB2 is an ordinary I/O pin again.' },
  swd: () => ({ title: 'SWD header', subtitle: '3V3 · SWDIO · SWCLK · GND', badge: 'Standard',
    what: 'Serial Wire Debug: two wires into the processor\'s debug port, on PA13 (SWDIO) and PA14 (SWCLK).',
    why: 'Through these two wires an ST-Link (about the price of the board itself) can write flash, stop the processor, read and change any register or memory location, and step through your code one instruction at a time. The Uno has nothing like it.',
    html: tryIt('Look inside a running chip (Fedora)', ['<code>sudo dnf install openocd</code>', 'Connect an ST-Link: 3V3, SWDIO, SWCLK, GND.', '<code>openocd -f interface/stlink.cfg -f target/stm32f1x.cfg</code>', 'In another terminal: <code>telnet localhost 4444</code>, then <code>halt</code>, <code>reg</code> (every core register), <code>mdw 0x40011008</code> (GPIOC input register).']) }),
  header: (s, id) => ({ title: id === 'hBack' ? 'Pin header, back row' : 'Pin header, front row', subtitle: '20 pins at 2.54 mm, soldered so the board stands in a breadboard', badge: 'Standard',
    what: 'Each pin is wired directly to a chip pin (or to a power rail). The labels name the port and bit, as in "PA9" = port A, bit 9. Switch the header names to "Function" to see one important job of each pin.',
    why: 'All I/O pins work at 3.3 V. Most are "5 V tolerant" (FT in the datasheet): they survive 5 V as an input. The analogue pins PA0 to PA7, PB0 and PB1 are not: never connect 5 V to them.',
    deeper: ['Each I/O pin may sink or source 8 mA with full logic levels, 20 mA with relaxed levels, 25 mA absolute maximum (Standard).', 'The chip as a whole: 150 mA total into VDD, 150 mA out of VSS (Standard).'] }),
  chip: () => ({ title: 'STM32F103C8T6', subtitle: 'ARM Cortex-M3, 72 MHz, 64 KB flash, 20 KB SRAM, LQFP48', badge: 'Standard',
    what: 'The microcontroller: a 32-bit processor, its memories and dozens of peripherals on one die, in a 7 × 7 mm package with 48 leads at 0.5 mm. On the Blue Pill it sits turned 45°, so that its four rows of leads reach both headers.',
    why: 'Against your Uno\'s ATmega328P: 32-bit registers instead of 8, 72 MHz instead of 16, 64 KB flash instead of 32 and 20 KB SRAM instead of 2, two 12-bit ADCs instead of one 10-bit, USB built in. It costs about the same.',
    deeper: ['Part number decoded: STM32 F1 03 C 8 T 6 = family STM32, F1 series, "performance line" 103, C = 48 pins, 8 = 64 KB flash, T = LQFP, 6 = −40 to 85 °C.', 'Many C8T6 chips actually contain 128 KB of flash, the same die as the CB; ST guarantees only 64 KB (community measurement, Typical). Many cheap boards carry a clone (CKS32, CS32, GD32) instead of a genuine ST part.'],
    facts: [['Core', 'Cortex-M3 (ARMv7-M), 1.25 DMIPS/MHz'], ['Clock', '72 MHz max'], ['Flash / SRAM', '64 KB / 20 KB'], ['GPIO', '37 (LQFP48)'], ['Supply', '2.0 to 3.6 V'], ['Run current', '≈ 33 mA max at 72 MHz, peripherals off']],
    drill: 'package' }),
};

export function levelInfo(level, s, state) {
  if (level !== 'board') return null;
  return {
    title: 'Blue Pill board', subtitle: `${BOARD.w} × ${BOARD.h} mm · STM32F103C8T6 · 3.3 V`, badge: 'Typical',
    what: 'A small, very cheap development board around ST\'s STM32F103C8T6: a regulator, two crystals, two LEDs, a reset button, two boot jumpers, a debug header and 40 pins that plug into a breadboard. No official design exists: it is built by many Chinese makers to a common pattern.',
    why: 'It became the most common way for learners to move from 8-bit AVR to 32-bit ARM: the same breadboard habits as the Uno, but a processor of the kind found in drones, printers and satellites.',
    deeper: ['This model assumes the common genuine-ST version with a micro-USB socket. Part positions vary from maker to maker: Illustrative.',
      'Double-click the chip to open it. Press the two acts below to see power and signals flow.'],
    facts: [['Board', `${BOARD.w} × ${BOARD.h} mm (Typical)`], ['Logic level', '3.3 V'], ['Clock', '8 MHz crystal × 9 = 72 MHz'], ['Headers', '2 × 20 + 4-pin SWD'], ['Programming', 'SWD (ST-Link), or serial with BOOT0 = 1']],
    hint: 'Double-click the chip to go inside it.',
    actions: [['power', '⚡ Power paths'], ['signal', '⇄ Signal paths']],
    space: 'Commercial parts like this one have flown in CubeSats, accepting the risk that radiation will upset or damage them. Missions protect them with a watchdog, error-checking codes for memory, current-limit switches that cut power on latch-up, and several redundant boards.',
  };
}
