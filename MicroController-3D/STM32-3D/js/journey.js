// The two journeys ("Light the LED" and "Reset to main()"), the guided tour and the history,
// in one card docked left of the view (the same card as in the sister models).
import * as THREE from 'three';
import { quietly } from './polish/polish.js';

const badge = (b) => `<span class="badge ${b}">${b}</span>`;
const code = (lines) => `<pre class="lst">${lines.join('\n')}</pre>`;

const HISTORY = [
  { heading: '1 · Cambridge, 1985', html: `<p>At Acorn Computers in Cambridge, <b>Sophie Wilson</b> designed an instruction set and <b>Steve Furber</b> the chip to run it: the <b>Acorn RISC Machine</b>. The first ARM1 silicon worked on 26 April 1985. They chose a simple "reduced instruction set" (RISC) design because a small team could build it, and because it used remarkably little power. ${badge('Standard')}</p>` },
  { heading: '2 · Advanced RISC Machines, 1990', html: `<p>In <b>1990</b> Acorn, Apple and VLSI Technology founded <b>ARM Ltd</b>. Its unusual business: it makes no chips. It designs processors and licenses the designs to companies that do, which is why the core in your Blue Pill was designed by ARM but built by ST. ${badge('Standard')}</p>` },
  { heading: '3 · Thumb and Thumb-2', html: `<p>Embedded products wanted smaller programs. ARM added <b>Thumb</b>, a compact 16-bit encoding (ARM7TDMI, 1994), then <b>Thumb-2</b> (2003), which mixes 16- and 32-bit instructions freely: code nearly as small as Thumb and nearly as fast as full ARM. You saw both sizes in the Cortex-M3 level. ${badge('Standard')}</p>` },
  { heading: '4 · Cortex-M3, 2004', html: `<p>ARM announced the <b>Cortex-M3</b> in <b>2004</b>, its first core designed purely for microcontrollers: Thumb-2 only, interrupts handled in hardware so that handlers are plain C functions, a fixed memory map for every maker, and a 12-cycle interrupt response. Luminary Micro shipped the first Cortex-M3 chips in 2006. ${badge('Standard')}</p>` },
  { heading: '5 · STM32, 2007', html: `<p>STMicroelectronics launched the <b>STM32F1</b> family in <b>2007</b>, the F103 among the first. Its wide range (from 16 KB to 1 MB of flash, all pin-compatible) and low price made it one of the most used 32-bit microcontrollers in the world. In 2010 LeafLabs' Maple board put an STM32F103 into an Arduino-like form; the Arduino_STM32 project and the STM32duino community grew from it. ${badge('Typical')}</p><p>The cheap "Blue Pill" boards appeared from Chinese makers in the mid-2010s; the nickname (with "Red Pill" for the red ones) is a nod to the film The Matrix. ${badge('Typical')}</p>` },
  { heading: '6 · ARM in orbit', html: `<p>Commercial STM32s have flown in many CubeSats, protected by watchdogs, memory checks and current-limit switches. For harsher missions, radiation-hardened Arm microcontrollers exist, such as Microchip's SAMRH71 (Cortex-M7) and Vorago's VA10820 (Cortex-M0), and ST itself sells radiation-hardened parts for space. The instruction set you stepped through in the Cortex-M3 level is the one they run. ${badge('Typical')}</p><p class="note">Background knowledge, not a property of the Blue Pill.</p>` },
];

export function initJourney(app) {
  const { viewer, goTo, state, $, levelUI } = app;
  const card = $('card');
  let steps = [], idx = 0, title = '';
  const timers = [];

  function open(t, s) {
    title = t; steps = s; idx = 0;
    $('cardPrev').onclick = () => { if (idx > 0) { idx--; show(); } };
    $('cardNext').onclick = () => { if (idx < steps.length - 1) { idx++; show(); } else close(); };
    $('cardClose').onclick = close;
    card.classList.remove('hidden');
    show();
  }
  function close() { clear(); card.classList.add('hidden'); steps = []; levelUI.caption(0); }
  function clear() { while (timers.length) clearTimeout(timers.pop()); }
  function show() {
    clear();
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
  const fresh = () => { for (const k of ['board', 'pkgUI', 'dieUI', 'coreUI', 'memUI', 'perUI', 'clkUI', 'gpioUI', 'tmUI', 'usUI', 'adcUI', 'gUI', 'trUI']) state[k] = null; };
  const part = (id) => viewer.level.parts.find((p) => p.userData.part.id === id);
  const at = (level, sel, explode = 0, preset) => {
    fresh();
    if (preset) Object.assign(state, preset);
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
  // run a level's act later (several times, spaced), cancelled if the card moves on
  const later = (id, times = 1, ms = 350, gap = 140) => { for (let i = 0; i < times; i++) timers.push(setTimeout(() => levelUI.act(id), ms + i * gap)); };

  // ---------- Journey 1: GPIOC->BSRR = 1 << 29, down to the LED ----------
  function journey() {
    open('➜ Light the LED (PC13)', [
      { heading: '1 · One line of C', enter: () => at('core', 'flash'),
        html: `<p>With ST's register names, lighting the Blue Pill's LED is one assignment: ${badge('Standard')}</p>${code(['GPIOC->BSRR = 1 << 29;   // reset PC13: LED on (active-low)'])}<p>GCC turns it into three Thumb-2 instructions, much like these (registers and order vary with the compiler): ${badge('Typical')}</p>${code(['LDR   r3, =0x40011010   ; address of GPIOC_BSRR', 'MOV.W r2, #0x20000000   ; 1 << 29', 'STR   r2, [r3]          ; one store'])}<p>No library, no function call: a constant address and a constant value.</p>` },
      { heading: '2 · Through the pipeline', enter: () => { at('core'); later('step', 8, 400, 260); },
        html: `<p>Watch the same pattern run in the core: fetch, decode, execute. LDR takes 2 cycles (address, then data from flash over D-Code); STR takes 2 (address, then the write over the System bus). ${badge('Standard')}</p><p>After the second STR, GPIOC_ODR in the watch shows bit 13 = 0 and the little LED on the right lights. Cycle counts: Cortex-M3 TRM. ${badge('Typical')}</p>` },
      { heading: '3 · Out of the core', enter: () => { at('die'); later('buses', 3, 300, 120); },
        html: `<p>The store leaves the core on the <b>System bus</b> (cyan), crosses the <b>bus matrix</b>, travels the AHB, and reaches the <b>APB2 bridge</b>, which turns it into an APB write at PCLK2 = 72 MHz. ${badge('Standard')}</p>` },
      { heading: '4 · Which register?', enter: () => { at('memories'); later('find'); },
        html: `<p>The address alone decides where the data goes: ${badge('Standard')}</p>${code(['0x4000_0000  peripherals', '+0x0001_0000  APB2', '+0x0000_1000  GPIOC', '+0x0000_0010  BSRR'])}<p>Every bridge and decoder on the way compares address bits and opens one path.</p>` },
      { heading: '5 · Bit 29 resets bit 13', enter: () => { at('gates', null, 0, { gUI: { c: 2, q: 1 } }); later('edge', 1, 1100); },
        html: `<p>Inside GPIOC, bit 29 of the written word is BR13, "reset pin 13". The gates compute the next ODR13 = BS13 OR (ODR13 AND NOT BR13) = 0, and on the next APB2 clock edge the flip-flop stores it. ${badge('Standard')} (gate arrangement ${badge('Illustrative')})</p><p>No read-modify-write: an interrupt arriving at any moment cannot undo it.</p>` },
      { heading: '6 · The N-MOS turns on', enter: () => { at('gpio', null, 0, { gpioUI: { k: 3 } }); later('next', 1, 600); },
        html: `<p>ODR13 = 0 in push-pull mode: the output control turns the P-MOS off and the N-MOS on. The pin is joined to ground. ${badge('Standard')}</p><p>Current now flows from 3.3 V, through the board's resistor and the LED, into PC13 and down through the N-MOS. The watch shows ODR13 = 0 and IDR13 = 0.</p>` },
      { heading: '7 · Electrons in a channel', enter: () => { at('transistor'); later('inv', 2, 400, 600); },
        html: `<p>That N-MOS is a wide version of the transistor on the left: its gate voltage draws electrons up under the gate and forms a channel (blue glow) between the pin and ground. ${badge('Standard')}</p>` },
      { heading: '8 · Light', enter: () => { at('board', 'ledPc13', 0, { board: { power: 0, signal: 4 } }); later('signal', 1, 500); },
        html: `<p>On the board the green LED lights. From the C assignment to photons: three instructions, about five core cycles, one bus write, one flip-flop edge, one transistor. At 72 MHz, well under 100 ns. ${badge('Typical')}</p><p>Try it: the same line in an Arduino sketch with the STM32 core, or <code>digitalWrite(PC13, LOW)</code>, which ends in exactly this store.</p>` },
    ]);
  }

  // ---------- Journey 2: from reset to the first line of main() ----------
  function boot() {
    open('➜ Reset to main()', [
      { heading: '1 · Power and reset', enter: () => { at('board', null, 0, { board: { power: 1, signal: 0 } }); later('power', 1, 500); },
        html: `<p>USB brings 5 V; the regulator makes 3.3 V; the chip's own regulator makes 1.8 V for its core. While the supply rises, the power-on reset (POR) holds the chip in reset; then NRST is released. ${badge('Standard')}</p>` },
      { heading: '2 · BOOT0 is read', enter: () => { at('memories'); later('boot'); },
        html: `<p>On the fourth rising edge of the clock after reset, the chip samples BOOT0 (the jumper: 0) and BOOT1. With BOOT0 = 0, address 0x0000_0000 becomes a window onto main flash at 0x0800_0000. ${badge('Standard')}</p>` },
      { heading: '3 · Two words from the vector table', enter: () => at('memories', 'flashMem'),
        html: `<p>The Cortex-M3 does exactly two reads, with no instruction at all: ${badge('Standard')}</p>${code(['0x0000_0000 → SP = 0x2000_5000   (top of SRAM)', '0x0000_0004 → PC = Reset_Handler (an odd address:', '                bit 0 = 1 means Thumb code)'])}<p>The rest of the table follows: one address per exception and interrupt (SysTick at 0x3C).</p>` },
      { heading: '4 · Reset_Handler prepares C', enter: () => at('memories', 'sramMem'),
        html: `<p>C expects its global variables ready. The start-up code (written in assembly or C) copies initial values of <code>.data</code> from flash into SRAM and fills <code>.bss</code> with zeros. Only then may C code run. ${badge('Standard')}</p><p>The chip is still running on HSI at 8 MHz.</p>` },
      { heading: '5 · SystemInit: 8 → 72 MHz', enter: () => { at('clock'); later('start', 5, 500, 900); },
        html: `<p>Before main(), SystemInit (or SystemClock_Config) starts the crystal, sets two flash wait states, programs the PLL for × 9, starts it, and switches the system clock to it. Watch the RCC registers change. ${badge('Standard')}</p>` },
      { heading: '6 · main()', enter: () => { at('core'); later('step', 3, 400, 400); },
        html: `<p>Reset_Handler finally branches to <code>main</code>. From here, your program: fetch, decode, execute, at 72 million cycles per second. ${badge('Standard')}</p>` },
      { heading: '7 · Your first line', enter: () => { at('periph'); later('enable', 2, 400, 600); },
        html: `<p>Almost every STM32 program begins by switching on the clocks of the peripherals it needs: ${badge('Standard')}</p>${code(['RCC->APB2ENR |= RCC_APB2ENR_IOPCEN;   // GPIOC on'])}<p>The Arduino STM32 core does all of steps 4 to 7 for you before setup() is called.</p>` },
    ]);
  }

  // ---------- Tour ----------
  function tour() {
    const T = [
      ['board', 'Blue Pill board', 'A 53 × 23 mm board: regulator, two crystals, two LEDs, boot jumpers, SWD header, 40 pins. Press the two acts in the panel.', 0.0],
      ['package', 'LQFP48', 'The chip opened: mould, lead frame, die, bond wires. 48 leads at 0.5 mm.', 0.55],
      ['die', 'The die', 'Flash, SRAM, the Cortex-M3, the bus matrix, two peripheral buses, the analogue corner.', 0],
      ['core', 'Cortex-M3', 'Step a real Thumb-2 program through the 3-stage pipeline, and fire an interrupt.', 0],
      ['memories', 'Memory map', 'Everything has an address: flash, SRAM, every peripheral register.', 0],
      ['periph', 'Peripherals', 'Two bus masters, two peripheral buses, a clock gate for each peripheral.', 0],
      ['clock', 'Clock tree', 'From 8 MHz to 72 MHz, register by register.', 0],
      ['gpio', 'GPIO', 'Registers to transistors to the LED.', 0],
      ['gates', 'Gates', 'One bit of BSRR as gates and a flip-flop.', 0],
      ['transistor', 'Transistors', 'The CMOS pair, the flash cell, the SRAM cell.', 0],
    ];
    open('◎ Tour', T.map(([lv, h, t, ex], i) => ({ heading: `${i + 1} · ${h}`, enter: () => at(lv, null, ex), html: `<p>${t}</p>` })));
  }
  function history() { open('❦ History', HISTORY.map((h) => ({ ...h, enter: () => {} }))); }

  return { journey, boot, tour, history };
}
