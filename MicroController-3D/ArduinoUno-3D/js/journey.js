// Build step 5: the two journeys ("digitalWrite(13, HIGH)" and "Upload"), the guided tour and the history,
// in one card docked left of the view (the same card as in the sister models).
// The machine code quoted is from a real compile of blink.cpp (sketches/README.md); the cycle counts were
// measured on the Bench's simulator (avr8js) with fastpin.cpp.
import * as THREE from 'three';
import { quietly } from './polish/polish.js';

const badge = (b) => `<span class="badge ${b}">${b}</span>`;
const code = (lines) => `<pre class="lst">${lines.join('\n')}</pre>`;

const HISTORY = [
  { heading: '1 · Two students in Trondheim', html: `<p>The AVR was conceived by <b>Alf-Egil Bogen and Vegard Wollan</b>, students at the Norwegian Institute of Technology (NTH) in Trondheim, while working at Nordic VLSI. Atmel took the design on and set up Atmel Norway to develop it; the 8-bit AVR family was introduced in <b>1997</b>. ${badge('Standard')}</p><p>Atmel says the name does not stand for anything; it is commonly read as "Alf and Vegard's RISC". ${badge('Typical')}</p>` },
  { heading: '2 · Designed for C', html: `<p>Unusually for its time, the AVR was designed together with a compiler company (IAR Systems), so that compiled C would run well: hence 32 general registers, pointer registers X, Y and Z, and simple instructions that mostly take one cycle. Its flash could be rewritten in the circuit, which was new for small microcontrollers. ${badge('Typical')}</p><p>IEEE Spectrum later placed the ATmega8, an ancestor of the 328P, in its Chip Hall of Fame. ${badge('Typical')}</p>` },
  { heading: '3 · Ivrea, 2003–2005', html: `<p>At the Interaction Design Institute Ivrea in Italy, student <b>Hernando Barragán</b> created <b>Wiring</b> (2003), a board and a simple programming environment for artists and designers. <b>Massimo Banzi</b>, David Cuartielles, David Mellis, Gianluca Martino and Tom Igoe built on that idea with a cheaper AVR, the ATmega8, and in <b>2005</b> released it as <b>Arduino</b>, named after the Bar di Re Arduino in Ivrea, itself named after King Arduin. The aim was a board a student could afford: about the price of a pizza dinner. ${badge('Standard')}</p>` },
  { heading: '4 · "Uno" = one', html: `<p>The <b>Arduino Uno</b> came in <b>2010</b>; "uno" is Italian for "one", marking a new reference design (and Arduino 1.0 software). It replaced the FTDI USB chip with a programmable ATmega8U2, later the 16U2 of the R3 in your model. Its schematic is published under an open licence, which is why so many clones exist. ${badge('Standard')}</p>` },
  { heading: '5 · Microchip, 2016', html: `<p>In <b>2016</b> Microchip Technology, maker of the rival PIC microcontrollers, bought Atmel. The AVR line continues under Microchip, including the ATmega328P in your Uno and newer AVR families. ${badge('Standard')}</p>` },
  { heading: '6 · AVR in orbit', html: `<p>In 2015 Atmel announced the <b>ATmegaS128</b>, a radiation-tolerant AVR for space: pin-compatible with the ATmega128, immune to latch-up up to an LET of 62.5 MeV·cm²/mg, tolerant of 30 krad total dose, in a hermetic ceramic package. The same instruction set as your 328P, made for orbit. ${badge('Standard')}</p><p class="note">Background knowledge, not a property of the Uno.</p>` },
];

export function initJourney(app) {
  const { viewer, goTo, state, $, levelUI } = app;
  const card = $('card');
  let steps = [], idx = 0, title = '';

  function open(t, s) {
    title = t; steps = s; idx = 0;
    $('cardPrev').onclick = () => { if (idx > 0) { idx--; show(); } };
    $('cardNext').onclick = () => { if (idx < steps.length - 1) { idx++; show(); } else close(); };
    $('cardClose').onclick = close;
    card.classList.remove('hidden');
    show();
  }
  function close() { card.classList.add('hidden'); steps = []; levelUI.caption(0); }
  function show() {
    const s = steps[idx];
    $('cardTitle').textContent = title;
    $('cardStep').textContent = `${idx + 1} / ${steps.length}`;
    $('cardPrev').disabled = idx === 0;
    $('cardNext').textContent = idx === steps.length - 1 ? 'Finish' : 'Next ›';
    $('cardBody').innerHTML = `<h4>${s.heading}</h4>${typeof s.html === 'function' ? s.html() : s.html}`;
    $('cardBody').scrollTop = 0;
    levelUI.caption(0);
    s.enter?.();
  }
  // Every demonstration starts from its beginning when the card calls it.
  const fresh = () => { for (const k of ['board', 'pkgUI', 'dieUI', 'u2UI', 'coreUI', 'memUI', 'perUI', 'gpioUI', 'tmUI', 'usUI', 'adcUI', 'gUI', 'trUI']) state[k] = null; };
  const part = (id) => viewer.level.parts.find((p) => p.userData.part.id === id);
  const at = (level, sel, explode = 0) => {
    fresh();
    goTo(level);
    quietly(() => viewer.setExplode(explode, true));
    viewer.select(sel ? part(sel) || null : null);
    clearOfCard();
  };
  function clearOfCard() {
    if (document.documentElement.matches('.phone-ui:not(.phone-land)')) return;
    const cam = viewer.camera, ctl = viewer.controls;
    const back = cam.position.clone().sub(ctl.target).multiplyScalar(0.3);
    cam.position.add(back);
    cam.updateMatrixWorld();
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const d = (card.offsetWidth + 24) / 2 * viewer.mmPerPixel();
    cam.position.addScaledVector(right, -d); ctl.target.addScaledVector(right, -d);
    ctl.update(); viewer.invalidate();
  }
  const later = (id, times = 1, ms = 350) => { for (let i = 0; i < times; i++) setTimeout(() => levelUI.act(id), ms + i * 120); };
  const bench = (sk) => { state.benchUI = { ...(state.benchUI || { speed: 1, a0: 3.3 }), sketch: sk }; };

  // ---------- Journey 1: digitalWrite(13, HIGH) down to the voltage ----------
  function journey() {
    open('➜ digitalWrite(13, HIGH)', [
      { heading: '1 · One line of C++', enter: () => at('memories', 'text', 0),
        html: `<p>In Blink, <code>digitalWrite(13, HIGH);</code> is compiled by avr-gcc into a single call. In the real compiled Blink (924 bytes) it is the 4 bytes at flash address 0x037C: ${badge('Standard')}</p>${code(['037C: 0E 94 70 00   CALL 0x00E0   ; digitalWrite'])}<p>CALL pushes the return address on the stack and jumps to the function at 0x00E0. The compiler has already specialised it for pin 13 (its name ends in <code>.constprop</code>).</p>` },
      { heading: '2 · Three table look-ups', enter: () => at('core', null, 0),
        html: `<p>Pin 13 must be translated into hardware: which timer, which bit, which port. The Arduino core keeps three tables in flash and reads them with <b>LPM</b> through the Z pointer (r31:r30): ${badge('Standard')}</p>${code(['00E0: LDI r30,0xB1 ; LDI r31,0  ; LPM r18,Z  ; timer = none', '00E6: LDI r30,0x9D ; LDI r31,0  ; LPM r25,Z  ; bit mask = 0x20', '00EC: LDI r30,0x89 ; LDI r31,0  ; LPM r30,Z  ; port = B', '00F2: AND r30,r30 ; BREQ      ; not a pin? return', '00F6: AND r18,r18 ; BREQ      ; no PWM timer: skip turnOffPWM'])}<p>LPM takes 3 cycles: flash is a separate memory (Harvard), so reading data from it needs its own instruction.</p>` },
      { heading: '3 · The safe write', enter: () => at('core', null, 0),
        html: `<p>Then the address of PORTB is read from a fourth table, and the bit is set with interrupts briefly off, so that an interrupt cannot change PORTB half-way: ${badge('Standard')}</p>${code(['0112: LPM r26,Z+ ; LPM r27,Z ; X = &PORTB (0x0025)', '0116: IN  r18,0x3F          ; save SREG', '0118: CLI                   ; interrupts off', '011A: LD  r30,X             ; read PORTB', '016C: OR  r25,r30           ; set bit 5', '0124: ST  X,r25             ; write PORTB', '0126: OUT 0x3F,r18          ; restore SREG', '0128: RET'])}<p>Measured on the Bench: from one edge to the next, a digitalWrite takes about <b>51 cycles = 3.2 µs</b>. ${badge('Typical')}</p>` },
      { heading: '4 · A bit in PORTB', enter: () => { at('gpio', null, 0); later('output', 2); },
        html: '<p>The ST instruction writes 0x20 into PORTB (data address 0x25). DDRB bit 5 was already 1 from pinMode(13, OUTPUT), so the pin\'s driver is on and follows the new bit. PINB bit 5 also becomes 1, a cycle later.</p>' },
      { heading: '5 · Flip-flop and driver', enter: () => { at('gates', null, 0); later('pin', 2); },
        html: '<p>Inside port B, bit 5 of PORTB is one D flip-flop. On the clock edge after the write, it stores 1. Its output, gated by the DDxn flip-flop, reaches the output driver of leg 19.</p>' },
      { heading: '6 · The transistor switches', enter: () => { at('transistor', 'inv', 0); later('inv', 1); },
        html: '<p>The driver is a large CMOS pair. Its PMOS transistor turns on and connects the leg to 5 V, while the NMOS turns off. In a few nanoseconds the leg rises from 0 to 5 V.</p>' },
      { heading: '7 · Leg 19, the board, the LED', enter: () => { at('board', 'ledL', 0.3); later('signal', 4); },
        html: '<p>Leg 19 (PB5) is pin 13 on the header. A board trace takes it also to one half of the LMV358 op-amp, which copies the voltage and lights the "L" LED, so the LED\'s current does not load your pin.</p>' },
      { heading: '8 · The shortcut', enter: () => { bench('fastpin'); at('bench', null, 0); },
        html: `<p>Write the register yourself and the compiler emits <b>one instruction</b>: ${badge('Standard')}</p>${code(['0328: 2D 9A   SBI 0x05,5   ; PORTB |= _BV(5)   2 cycles', '032A: 2D 98   CBI 0x05,5   ; PORTB &= ~_BV(5)  2 cycles'])}<p>On the oscilloscope (D13), the first four pulses are digitalWrite: each high time about 51 cycles. The last four are SBI/CBI: <b>2 cycles = 125 ns</b>, about 25 times shorter. digitalWrite is slower because it is general and safe: any pin, any time, PWM switched off, interrupts respected. ${badge('Typical')}</p>` },
    ]);
  }

  // ---------- Journey 2: Upload ----------
  function upload() {
    open('➜ UPLOAD', [
      { heading: '1 · avrdude on Fedora', enter: () => at('board', null, 0.3),
        html: `<p>When you press Upload, the Arduino IDE runs <b>avrdude</b>, roughly: ${badge('Standard')}</p>${code(['avrdude -p atmega328p -c arduino -P /dev/ttyACM0 \\', '        -b 115200 -U flash:w:Blink.ino.hex:i'])}<p><code>-c arduino</code> is the STK500 version 1 protocol; 115200 is the speed from boards.txt.</p>` },
      { heading: '2 · Opening the port resets the 328P', enter: () => { at('usb16u2', null, 0); later('dtr', 1); },
        html: '<p>avrdude opens /dev/ttyACM0 and toggles DTR. Linux sends that over USB to the 16U2, whose firmware drives its PD7 low.</p>' },
      { heading: '3 · A pulse on RESET', enter: () => { at('board', null, 0.3); later('signal', 3); },
        html: '<p>The DTR line reaches the 328P\'s RESET leg through a 100 nF capacitor, so a steady low becomes a short low pulse: the 328P restarts. (A capacitor passes changes, not steady levels.)</p>' },
      { heading: '4 · Optiboot wakes', enter: () => { at('memories', null, 0); later('boot', 3); },
        html: '<p>The BOOTRST fuse makes the chip start at byte 0x7E00, the boot section, not at 0. Optiboot sees an external reset in MCUSR, so it stays and listens on the USART at 115,200 baud, with a watchdog time-out of about one second.</p>' },
      { heading: '5 · STK500 over the serial line', enter: () => { at('usart', null, 0); later('send', 4); },
        html: '<p>avrdude and Optiboot exchange short STK500 messages: "get in sync", "load address", then "program page" with 128 bytes of your sketch. Every byte crosses the 16U2 and travels as a 10-bit UART frame, like the one on the oscilloscope.</p>' },
      { heading: '6 · Writing a page', enter: () => { at('transistor', 'flash', 0); later('flash', 3); },
        html: '<p>For each 128-byte page Optiboot fills the page buffer with SPM, erases the page, and writes it. A charge pump makes the high voltage that pushes electrons onto the floating gates of the cells that must read 0. About 4 ms per page; Blink is 8 pages.</p>' },
      { heading: '7 · Verify and run', enter: () => { bench('blink'); at('bench', null, 0); },
        html: '<p>avrdude reads the flash back to verify it, then tells Optiboot to leave. Optiboot jumps to address 0x0000: the reset vector of your sketch. The start-up code sets the stack, copies .data, clears .bss, calls main(), setup() and loop(). The L LED starts blinking, here on the Bench\'s simulated chip.</p>' },
    ]);
  }

  // ---------- Guided tour ----------
  function tour() {
    open('TOUR', [
      { heading: 'The board', enter: () => at('board', null, 0.3), html: '<p>The Uno R3: two microcontrollers, two voltage regulators, a fuse, a resonator and headers. Try "Power paths" and "Signal paths" in the side panel, and the Arduino/port-name switch at the top.</p>' },
      { heading: 'The ATmega328P package', enter: () => at('package', null, 0.7), html: '<p>A DIP-28: a 3 mm die on a copper lead frame, joined by gold wires to 28 legs. "Find PB5" shows how one leg has several names.</p>' },
      { heading: 'The die', enter: () => at('die', null, 0), html: '<p>8.8 mm² of silicon, mostly memory. The program road and the data road are separate: a Harvard machine.</p>' },
      { heading: 'The AVR core', enter: () => at('core', null, 0), html: '<p>The centrepiece: step a real program one clock cycle at a time, with the register watch and the oscilloscope following every change. Then try the Timer0 interrupt.</p>' },
      { heading: 'The memories', enter: () => at('memories', null, 0), html: '<p>Flash, SRAM, EEPROM and the fuses. Follow the boot into Optiboot, watch the stack meet the heap, and write one EEPROM byte.</p>' },
      { heading: 'The peripherals', enter: () => at('periph', null, 0), html: '<p>Ports, timers, USART, ADC, SPI, TWI and the watchdog around the data bus. Double-click a block to open it.</p>' },
      { heading: 'Timer and PWM', enter: () => at('timer', null, 0), html: '<p>analogWrite made visible: a counter, a comparator and a pin. Change the value and watch the pulse width.</p>' },
      { heading: 'The ADC', enter: () => at('adc', null, 0), html: '<p>A binary search in hardware: ten comparisons give ten bits.</p>' },
      { heading: 'Gates and transistors', enter: () => at('gates', null, 0), html: '<p>The circuit behind a pin, and an adder whose carries become the flags. One level further down, the CMOS inverter, the flash cell and the SRAM cell.</p>' },
      { heading: 'The Bench', enter: () => { bench('blink'); at('bench', null, 0); }, html: '<p>Real compiled sketches on a cycle-accurate simulator, including your own .hex files. Then try the two journeys at the top (➜ digitalWrite, ➜ Upload), the History (❦), and the Space notes (✦, key P).</p>' },
    ]);
  }
  function history() { open('HISTORY', HISTORY); }
  return { journey, upload, tour, history };
}
