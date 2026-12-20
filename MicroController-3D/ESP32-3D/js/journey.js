// The two journeys ("digitalWrite(23, HIGH)" and "Upload"), the guided tour and the history,
// in one card docked left of the view (the same card as in the sister models).
import * as THREE from 'three';
import { quietly } from './polish/polish.js';

const badge = (b) => `<span class="badge ${b}">${b}</span>`;
const code = (lines) => `<pre class="lst">${lines.join('\n')}</pre>`;

const HISTORY = [
  { heading: '1 · A configurable processor', html: `<p><b>Tensilica</b> was founded in <b>1997</b> by Chris Rowen, one of the early MIPS engineers, to sell a processor design that customers could configure: choose the options, add their own instructions, and a tool generates the hardware and the compiler to match. The result is the <b>Xtensa</b> family; the LX6 in your ESP32 is one generation of it. Cadence bought Tensilica in <b>2013</b>. ${badge('Standard')}</p>` },
  { heading: '2 · Shanghai, 2008', html: `<p><b>Espressif Systems</b> was founded in <b>April 2008</b> in Shanghai by <b>Teo Swee Ann</b>, an engineer from Singapore who had designed radio chips. Its first products were Wi-Fi chips for other companies' devices. ${badge('Standard')}</p>` },
  { heading: '3 · The ESP8266, 2014', html: `<p>In <b>May 2014</b> Espressif launched the <b>ESP8266EX</b>: a Wi-Fi radio with a 32-bit Tensilica core, sold on tiny modules for about the price of a coffee. ${badge('Standard')} It was meant to be a Wi-Fi add-on driven by AT commands, but hobbyists found they could program the chip itself; documentation was at first mostly in Chinese and the community translated it and built an Arduino core for it. ${badge('Typical')}</p>` },
  { heading: '4 · The ESP32, 2016', html: `<p>In <b>September 2016</b> came the <b>ESP32</b>: two cores instead of one, Bluetooth beside Wi-Fi, far more RAM, touch, ADCs, CAN, Ethernet, hardware cryptography and secure boot, on TSMC's 40 nm process. Espressif published the full technical reference manual in English and its own open-source framework, ESP-IDF, built on FreeRTOS. ${badge('Standard')}</p>` },
  { heading: '5 · A billion chips', html: `<p>Espressif shipped its <b>100-millionth</b> IoT chip in December 2017, listed on Shanghai's STAR Market in July 2019, and by <b>September 2023</b> had shipped over <b>one billion</b> Wi-Fi and Bluetooth chips since the ESP8266. Later chips moved from Xtensa to <b>RISC-V</b> cores (ESP32-C3, C6, H2, P4): an open instruction set any company may implement. ${badge('Standard')}</p>` },
  { heading: '6 · Your two boards', html: `<p>Set your Uno and your ESP32 side by side: an 8-bit AVR from 1997's design ideas at 16 MHz with 2 KB of RAM, and a dual-core 32-bit chip at 240 MHz with 520 KB of RAM and a radio, for a similar price. Both teach the same lessons (registers, clocks, pins, memory maps), at different scales. ${badge('Illustrative')}</p><p class="note">The comparison is a summary, not a measurement.</p>` },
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
  const fresh = () => { for (const k of ['board', 'modUI', 'pkgUI', 'dieUI', 'coreUI', 'memUI', 'gpioUI', 'ledcUI', 'touchUI', 'radioUI', 'powUI', 'trUI']) state[k] = null; };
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

  // ---------- Journey 1: digitalWrite(23, HIGH) ----------
  function journey() {
    open('➜ digitalWrite(23, HIGH)', [
      { heading: '1 · One line of C++', enter: () => at('core', null, 0),
        html: `<p>In your sketch, <code>digitalWrite(23, HIGH);</code>. The Arduino core for the ESP32 (arduino-esp32) passes it to ESP-IDF\'s GPIO driver, which ends in one line of C: ${badge('Standard')}</p>${code(['GPIO.out_w1ts = (1 << 23);   // 0x0080_0000'])}<p><code>GPIO</code> is a C struct laid over the GPIO registers at address 0x3FF4_4000; <code>out_w1ts</code> is the field at offset 0x8.</p>` },
      { heading: '2 · A store instruction', enter: () => at('core', null, 0),
        html: `<p>The compiler turns that line into a few Xtensa instructions: load the address 0x3FF4_4008 and the value 0x0080_0000 into two registers of the current window, then one store: ${badge('Illustrative')}</p>${code(['L32R  a8, .LC_addr   ; a8 = 0x3FF44008', 'L32R  a9, .LC_bit    ; a9 = 0x00800000', 'S32I  a9, a8, 0      ; *(a8) = a9'])}<p>(The exact instructions depend on the compiler version and options.) The registers a8 and a9 are two of the 16 in the window on this level.</p>` },
      { heading: '3 · An address that is not memory', enter: () => { at('memories', null, 0); },
        html: '<p>0x3FF4_4008 lies in the peripheral region of the data bus (0x3FF0_0000 onward). No RAM answers there: the GPIO block does. The store goes out over the peripheral bus, which runs at 80 MHz whatever the CPU clock, so a register write to a peripheral takes several CPU cycles at 240 MHz.</p>' },
      { heading: '4 · Write 1 to set', enter: () => { at('gpio', null, 0); later('route', 5); },
        html: '<p>GPIO_OUT_W1TS ("write 1 to set") sets every bit that is 1 in the value, and leaves the others alone. So bit 23 of GPIO_OUT_REG becomes 1, in one write, with no read-modify-write: another task or an interrupt changing pin 22 at the same moment cannot be undone by this write.</p><p>pinMode(23, OUTPUT) had already set GPIO23\'s selector to 256 ("simple GPIO") and bit 23 of GPIO_ENABLE_REG.</p>' },
      { heading: '5 · The pad driver', enter: () => { at('transistor', null, 0); later('switch', 1); },
        html: '<p>At the pad, a large CMOS pair (with thicker oxide, made for 3.3 V) switches: the PMOS connects the pin to the 3.3 V supply. The drive strength (FUN_DRV in the IO MUX register) chooses how many parallel transistors take part: by default about 20 mA.</p>' },
      { heading: '6 · Out of the chip', enter: () => at('package', null, 0.6),
        html: '<p>GPIO23 is pin 36 of the QFN-48: from the pad on the die, through its bond wire, to the lead frame and the module\'s copper.</p>' },
      { heading: '7 · The header pin', enter: () => at('board', 'j3', 0.3),
        html: '<p>On the module, pad 37 (IO23); on the DevKitC, pin 2 of header J3, labelled "23". The pin rises to 3.3 V. With an LED and a 330 Ω resistor to GND, about 4 mA flows and the LED lights.</p><p>For speed, write the register yourself: <code>GPIO.out_w1ts = 1 &lt;&lt; 23;</code> skips the checks digitalWrite makes, like the AVR\'s SBI shortcut.</p>' },
    ]);
  }

  // ---------- Journey 2: Upload ----------
  function upload() {
    open('➜ UPLOAD', [
      { heading: '1 · Compile', enter: () => at('memories', 'flashchip', 0),
        html: `<p>The Arduino IDE compiles with <b>xtensa-esp32-elf-gcc</b> and produces four binaries: the second-stage bootloader, the partition table, boot_app0 (initial otadata) and your sketch. Then it runs <b>esptool</b>, roughly: ${badge('Typical')}</p>${code(['esptool.py --chip esp32 --port /dev/ttyUSB0 --baud 921600 \\', '  write_flash -z 0x1000 bootloader.bin 0x8000 partitions.bin \\', '  0xe000 boot_app0.bin 0x10000 sketch.ino.bin'])}` },
      { heading: '2 · Reset into the ROM', enter: () => { at('board', null, 0.3); later('signal', 4); },
        html: '<p>esptool opens /dev/ttyUSB0 and toggles RTS and DTR through the CP2102N. Q1 pulls EN low (reset); then Q2 holds GPIO0 low while EN rises. The ROM reads the strapping pins, finds GPIO0 = 0 and starts its serial bootloader. On the serial line: <code>boot:0x3 (DOWNLOAD_BOOT(...))</code>, then "waiting for download".</p>' },
      { heading: '3 · Talking to the ROM', enter: () => at('memories', 'rom0', 0),
        html: '<p>esptool and the ROM exchange short commands framed with SLIP (a simple way to mark where each packet starts and ends on a serial line), first at 115,200 baud. esptool then uploads a small "stub" program into SRAM and runs it; the stub is faster than the ROM and switches to 921,600 baud.</p>' },
      { heading: '4 · Erasing and writing flash', enter: () => { at('module', 'flash', 0.6); later('flash', 1); },
        html: '<p>The data travel compressed (-z, zlib); the stub expands them, erases 4 KB sectors of the flash, and programs them 256 bytes at a time over SPI. NOR flash can only change bits from 1 to 0; erasing sets a whole sector back to all 1s.</p>' },
      { heading: '5 · Verify and reset', enter: () => { at('board', null, 0.3); later('signal', 3); },
        html: '<p>esptool asks the stub for an MD5 hash of each written region and compares it with its own: "Hash of data verified". Then it pulses RTS alone: a plain reset, with GPIO0 high this time.</p>' },
      { heading: '6 · Boot', enter: () => { at('memories', null, 0); later('boot', 5); },
        html: '<p>The ROM sees GPIO0 = 1 and boots from flash: bootloader at 0x1000, partition table at 0x8000, your program at 0x10000, mapped through the MMU. setup() runs, then loop() forever.</p>' },
    ]);
  }

  // ---------- Guided tour ----------
  function tour() {
    open('TOUR', [
      { heading: 'The board', enter: () => at('board', null, 0.3), html: '<p>The DevKitC V4: a module, a USB bridge, a regulator and two buttons. Try "Power paths" and "Signal paths" in the side panel, and the Silkscreen/Functions switch at the top.</p>' },
      { heading: 'The module', enter: () => at('module', null, 0.55), html: '<p>Under the can: the ESP32, its 4 MB of flash, the 40 MHz crystal and the antenna. Try the flash read and the radio.</p>' },
      { heading: 'The package', enter: () => at('package', null, 0.6), html: '<p>QFN-48: no legs, 48 pads, an exposed ground pad. "Find the pin groups" shows how the pins are arranged.</p>' },
      { heading: 'The die', enter: () => at('die', null, 0), html: '<p>8.4 mm² holding two cores, half a megabyte of SRAM and a radio. Double-click a block to go into it.</p>' },
      { heading: 'The core', enter: () => at('core', null, 0), html: '<p>The Xtensa register window: 64 registers seen 16 at a time. Step the program and watch the window move, overflow and underflow.</p>' },
      { heading: 'The memories', enter: () => at('memories', null, 0), html: '<p>One address map, two buses, flash through a cache. Follow the boot from reset to setup().</p>' },
      { heading: 'The GPIO matrix', enter: () => at('gpio', null, 0), html: '<p>Any signal to any pin, by writing a number into a register.</p>' },
      { heading: 'LEDC', enter: () => at('ledc', null, 0), html: '<p>Hardware PWM: a counter, a comparator, and the rule frequency × 2^bits ≤ clock.</p>' },
      { heading: 'Touch and ADC', enter: () => at('touch', null, 0), html: '<p>A finger is a capacitor. Touch the pad and watch the count fall.</p>' },
      { heading: 'The radio', enter: () => at('radio', null, 0), html: '<p>From frames to waves: MAC, baseband, mixers, amplifiers, antenna, and the 13 Wi-Fi channels.</p>' },
      { heading: 'Power', enter: () => at('power', null, 0), html: '<p>From 240 mA to 5 µA: what stays on in each sleep mode.</p>' },
      { heading: 'The transistor', enter: () => at('transistor', null, 0), html: '<p>A 40 nm CMOS pair. Then try the journeys at the top (➜ digitalWrite, ➜ Upload), the History (❦), and the Space notes (✦, key P).</p>' },
    ]);
  }
  function history() { open('HISTORY', HISTORY); }
  return { journey, upload, tour, history };
}
