# STM32-3D: design record

Built 18 Dec 2026 in one pass at the user's request ("No design needed, as you we've done several
models, so I know your pattern"), following ArduinoUno-3D's pattern; no separate design approval.

## Basis
Blue Pill board, genuine STM32F103C8T6 (LQFP48), micro-USB. Port 8202 (MicroController-3D uses 82xx).

## Structure (same as ArduinoUno-3D)
- `index.html`, `run.sh`, `css/` (style, phone, polish: copies), `vendor/three` (r187, copy).
- `js/engine.js`, `js/phone.js`, `js/polish/` (copies); `js/watch.js` (copy, extended for 32-bit rows with bit fields).
- `js/data/bluepill.js`: board geometry, header pin lists, LQFP48 pin names, paths, board-level texts.
- `js/util/textures.js`: canvas textures (solder mask with PA9/TX1 names, copper, LQFP pinout, chip tops).
- `js/levels/`: board, package, die, core, memories, periph, clock, gpio, timer, usart, adc, gates, transistor;
  `kit.js` adds `liveBox`, `hex32` and `framePad` (an invisible box that keeps models clear of the watch/scope).
- `js/journey.js`: Light the LED (8), Reset to main() (7), Tour (10), History (6).
- `js/main.js`: level list, panel, toolbar, keys; polish with prefix `stm3d`, labels off at start,
  Spin paused on flat levels (core, memories, periph, clock, gpio, timer, usart, adc, gates).

## Differences from the Uno explorer
- No Bench: no maintained in-browser Cortex-M3 simulator was vendored; the core level runs its own
  small, exact simulation of a 9-instruction program and a 5-instruction SysTick handler.
- One header switch (PA9 / TX1) instead of two.
- Clock tree is a level of its own (the Uno has a single 16 MHz clock).
