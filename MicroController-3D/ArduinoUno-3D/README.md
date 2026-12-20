# ArduinoUno-3D

An interactive 3D explorer of the **Arduino Uno R3**: the board, the ATmega328P and its
AVR core, down to gates and transistors, with the ATmega16U2 USB bridge beside it.
Part of **MicroController-3D**; same controls and accuracy badges as RAM-3D, CPU-3D,
GPU-3D, SSD-3D and M1-3D.

## Run it (Fedora)

```bash
cd ~/Documents/MicroController-3D/ArduinoUno-3D
./run.sh            # then open http://localhost:8200
./run.sh --phone    # also reachable from a phone on the same Wi-Fi
```

`run.sh` starts Python's built-in web server (`python3 -m http.server`); the page needs
a server rather than a double-click because browsers refuse to load JavaScript modules
from `file://` addresses. Everything (three.js included) is in this folder: no internet needed.

## Build status

| Step | Content | Status |
|---|---|---|
| 1 | Board: PCB layers, every part, power paths, signal paths, pin names, DIP/TQFP | **built** 11 Dec 2026 |
| 2 | ATmega328P package (DIP/TQFP, pinout, opening it) and die; ATmega16U2 USB bridge | **built** 11 Dec 2026 |
| 3 | AVR core (cycle by cycle, interrupt), memories (address maps, boot, stack/heap, EEPROM, fuses), register watch, oscilloscope | **built** 11 Dec 2026 |
| 4 | Peripherals (GPIO, timers/PWM, USART, ADC, SPI/TWI) and the Bench (avr8js) | **built** 11 Dec 2026 |
| 5 | Gates, transistor, journeys, tour, history, Space notes | **built** 11 Dec 2026 |

The explorer is complete.

## The Bench

Press **⚙ Bench** in the header. It runs real machine code on avr8js, a cycle-accurate
simulation of the ATmega328P, entirely in your browser. Five sketches come with it
(`sketches/`, compiled with avr-gcc 7.3.0 and the Arduino AVR core): Blink, Fade, AnalogRead,
Hello and "digitalWrite vs PORTB". To run your own: in the Arduino IDE choose
*Sketch > Export Compiled Binary*, then press **Load your .hex** and pick the file
**without** `with_bootloader` in its name. Speed 1/1000 lets you watch serial bits crawl
across the oscilloscope. Note: avr8js reports each serial byte but does not move the TX pin,
so the TX trace is drawn from the real UBRR0 and U2X0 settings.

## Journeys

- **➜ digitalWrite**: `digitalWrite(13, HIGH)` from C++ to the real compiled instructions,
  the port register, the pin driver and the voltage on the leg (8 steps).
- **➜ Upload**: from the IDE through USB, the 16U2, the auto-reset and Optiboot into flash (7 steps).
- **◎ Tour** (10 stops) and **❦ History** (6 cards: Bogen and Wollan, AVR, Wiring, Arduino, Uno, space).

## Controls

Left-drag turns the view, right-drag pans, wheel zooms. Click a part to read about it;
double-click to go inside. Keys: E explode, F flip, X X-ray, S section, L labels,
P space notes, R reset, I / M / T inspect / move / rotate, Backspace up a level.

See DESIGN.md for the plan and SOURCES.md for where every number comes from.
