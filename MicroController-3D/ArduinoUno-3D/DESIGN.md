# ArduinoUno-3D: Design (Arduino Uno R3, ATmega328P, ATmega16U2)

Status: **approved 11 December 2026** (genuine Uno R3, Bench with avr8js, AVR core and peripherals as centrepiece); build steps 1 (board), 2 (package, die, 16U2) 3 (core, memories, register watch, oscilloscope), 4 (peripherals, Bench) and 5 (gates, transistor, journeys, tour, history) done the same day. **Complete.**
Date: 11 December 2026
Family: the first model in **MicroController-3D**. Same look, controls, accuracy
badges, Tour, History and optional Space notes as RAM-3D, CPU-3D, GPU-3D, SSD-3D and
M1-3D, so that everything you learnt there carries straight over.

Mockups: `design/mockup-board-level.png` (Level 0, exploded, power and signal
paths) and `design/mockup-core-register-watch.png` (the AVR core executing
`SBI PORTB,5`, with the register watch and oscilloscope).

---

## 1. Purpose

You upload sketches to your Uno and watch the LED blink, but between the line
`digitalWrite(13, HIGH);` and the 5 volts on the pin lies a whole machine that is
normally invisible. The earlier explorers were about chips you can only *study*;
this one is about a chip you can *touch, program and measure* on your own desk. So
this model is built around one idea:

> **Every line of Arduino code ends as a bit in a register, and every register bit
> is a wire that drives a transistor that moves a voltage on a pin.**

The model therefore goes deepest exactly where you study: the **registers** (DDRB,
PORTB, PINB, TCCR0A, UBRR0, ADMUX ...) and the **signals** (clock edges, pin
voltages, the serial frame, the reset pulse), and links each one to a small
experiment you can repeat on your real board with your Fedora laptop.

A gentle correction of a common belief, which the model makes visible: the Uno
carries **two** microcontrollers, not one. The big DIP chip (ATmega328P) runs your
sketch; the small square chip near the USB socket (ATmega16U2) is a second AVR
whose only job is to pretend to be a USB serial port. On Fedora it appears as
`/dev/ttyACM0`.

---

## 2. Facts the model is built on

Badges, as before:

- **Standard**: stated in the Microchip (Atmel) datasheet, the official Arduino
  schematic, or a public specification (USB).
- **Typical**: measured or photographed by independent people (die photos, timing
  measurements).
- **Illustrative**: not public; drawn plausibly and labelled so.

### 2.1 The board (Standard: Arduino Uno Rev3 schematic and product page)

| Part | What it is | Why it is there |
|---|---|---|
| Board | 68.6 x 53.4 mm, 2-layer FR-4, about 25 g | |
| **ATmega328P-PU** | 28-pin DIP, in a socket, removable | runs your sketch |
| 16 MHz **ceramic resonator** (CSTCE16M0V53) | clock for the 328P | sets the speed of every instruction |
| **ATmega16U2** | 32-pin QFN, USB-to-serial bridge | turns USB into the 328P's serial port (R1 and R2 used the ATmega8U2) |
| 16 MHz **quartz crystal** | clock for the 16U2 | USB needs a more accurate clock than a resonator gives |
| USB-B socket, **500 mA polyfuse** (MF-MSMF050-2) | USB power and data | the fuse heats up and limits current if you short something |
| DC barrel jack + **M7 diode** | 7 to 12 V recommended (6 to 20 V limits) | the diode blocks reverse polarity |
| **NCP1117** 5 V regulator | low-dropout linear regulator | makes 5 V from the jack |
| **LP2985** 3.3 V regulator | 50 mA available on the 3V3 pin | |
| **LMV358** dual op-amp | half compares VIN/2 with 3.3 V; half buffers pin 13 to the "L" LED | the comparator decides USB or jack power |
| **FDN340P** P-channel MOSFET | the power switch the comparator drives | connects USB 5 V only when no jack supply is present |
| 100 nF capacitor on RESET | from the 16U2's DTR line | turns the PC's "port opened" signal into a short reset pulse (auto-reset for upload) |
| Two **ICSP** headers (6-pin) | SPI programming of each chip | to burn the bootloader or the 16U2 firmware |
| LEDs ON, L, TX, RX; reset button; headers | | |

Electrical limits (Standard, product page and datasheet): **20 mA** recommended
per I/O pin, **40 mA** absolute maximum.

### 2.2 The ATmega328P (Standard: Microchip datasheet DS40002061)

| Property | Value |
|---|---|
| Architecture | 8-bit **AVR**, modified **Harvard** (separate program and data memories) |
| Instructions | **131**, mostly 1 clock cycle; 16-bit (some 32-bit) instruction words |
| Pipeline | **2 stages**: fetch the next instruction while executing this one |
| Registers | **32 x 8-bit** general registers R0 to R31; R26 to R31 pair up as the **X, Y, Z** pointers |
| Speed | 1 MIPS per MHz; up to 20 MHz at 4.5 to 5.5 V; the Uno runs it at **16 MHz** (62.5 ns per cycle) |
| Flash | **32 KB** (16 K x 16-bit words), 128-byte pages, 10,000 write cycles; Optiboot bootloader uses the top **512 bytes** |
| SRAM | **2 KB** |
| EEPROM | **1 KB**, 100,000 write cycles |
| Data address map | 0x0000 to 0x001F registers, 0x0020 to 0x005F I/O registers, 0x0060 to 0x00FF extended I/O, 0x0100 to 0x08FF SRAM |
| I/O | **23** lines in ports B, C, D |
| Timers | Timer0 (8-bit), Timer1 (16-bit, input capture), Timer2 (8-bit, asynchronous); **6 PWM** outputs |
| ADC | **10-bit** successive approximation, 6 inputs on the DIP (8 on TQFP), plus temperature sensor |
| Serial | 1 **USART**, 1 **SPI**, 1 **TWI** (I2C) |
| Other | watchdog timer, 26 interrupt vectors, brown-out detector, 6 sleep modes |
| Power | 1.8 to 5.5 V; 0.2 mA active at 1 MHz and 1.8 V; 0.1 uA power-down |

### 2.3 The die (Typical: Andrew Zonenberg's die photo, via the CPU Graveyard die-shot archive)

- ATMEGA328P-AU die, marked "MEGA328P AU 1049": about **2.99 x 2.95 mm (8.8 mm2)**.
- Visible regions: the regular **flash array**, **SRAM**, **EEPROM**, a sea of
  standard-cell **logic** (CPU and peripherals), **analogue** blocks (ADC, oscillators,
  brown-out, bandgap) and the ring of **bond pads**.
- **Not public**: the manufacturing process (the archive lists it as "?"), transistor
  count and the exact boundaries of the logic blocks. These are **Illustrative** and
  labelled so. For scale: the M1 die you just studied is about 13 times larger in
  area (119 vs 8.8 mm2).

### 2.4 The ATmega16U2 (Standard: datasheet and Arduino firmware)

- AVR core like the 328P, **16 KB flash**, **512 B SRAM**, a **full-speed USB
  device** controller (12 Mbit/s) with its own transceiver.
- Runs Arduino's **USB-serial firmware** (built on the LUFA USB library): it
  presents itself as a **CDC ACM** device (Linux: `/dev/ttyACM0`), passes bytes to
  and from the 328P's USART, and drops the **DTR** line when your PC opens the port.
- Its own **DFU** bootloader lets its firmware be replaced over USB.

### 2.5 The bootloader (Standard: Optiboot source and Arduino boards file)

- **Optiboot**, 512 bytes at the top of flash. The **BOOTRST** fuse makes the chip
  start there after reset.
- It speaks a small subset of the **STK500** protocol at **115,200 baud**; `avrdude`
  on your laptop is the other side.
- If the reset came from the reset pin and bytes arrive, it writes your program
  page by page (128 bytes per page) with the **SPM** instruction; otherwise it jumps
  to address 0 and runs your sketch.

### 2.6 Timing facts used in the journeys (Standard, derived from the datasheet)

- `SBI PORTB,5` (set one I/O bit): **2 cycles = 125 ns**.
- Arduino's `digitalWrite()`: table look-ups, PWM switched off, interrupts paused,
  read-modify-write: **a few microseconds** (Typical; I shall give the cycle count
  from the actual compiled code, and suggest you measure it yourself).
- `millis()`: Timer0, prescaler 64, overflows every **1.024 ms**.
- `analogRead()`: ADC clock 16 MHz / 128 = 125 kHz, **13 ADC cycles = 104 us**.
- `Serial.begin(9600)`: UBRR0 = 16 MHz / (16 x 9600) - 1 = **103**; one byte frame
  (start + 8 data + stop) = 10 bits = **1.04 ms**.

---

## 3. The levels (drill-down path)

Double-click descends; the breadcrumb returns:
`Board > { ATmega328P package > Die > { AVR core | Memories | Peripherals } > Gates > Transistor | ATmega16U2 }`

### Level 0: The Uno R3 board
- Every part from 2.1 modelled at true size, with real silkscreen, header labels
  and the pin-13 "L" LED.
- **Exploded view**: the 328P lifts out of its socket; the PCB separates into
  silkscreen, solder mask, top copper, FR-4 core, bottom copper; components rise
  above their footprints so the traces beneath are seen.
- **Power paths** act: USB only, jack only, both; the comparator and MOSFET decide,
  current shown flowing (red), the polyfuse warms if you "short" 5 V.
- **Signal paths** act: USB D+/D- into the 16U2, TX/RX between the chips (LEDs
  flash), DTR through the 100 nF capacitor to RESET.
- **Your bench** switch: pin labels show both Arduino names (D13) and true port
  names (PB5), the single most useful habit for register-level work.

### Level 1: ATmega328P package (DIP-28; TQFP-32 switch)
- Cutaway: black epoxy mould, copper **lead frame**, the die on its paddle, the
  hair-thin gold **bond wires** from die pads to legs.
- Pinout coloured by port (B, C, D) and by alternative function (PWM, ADC, UART,
  SPI, I2C, crystal, reset).

### Level 2: The die (layout Typical from the die photo; small blocks Illustrative)
- Flash, SRAM, EEPROM, CPU core, peripherals, analogue, pads, with the die photo
  as an optional texture.
- **Bus traffic**: the 8-bit data bus and the separate 16-bit program bus shown
  as two roads, to make "Harvard" a thing you can see.

### Level 3a: AVR core (the centrepiece, with Level 3c)
- Program counter, flash, instruction register and decoder, the **32-register
  file**, **ALU**, **SREG** (flags I T H S V N Z C, each explained), stack pointer,
  X/Y/Z pointers, data bus to SRAM and I/O.
- **Step the machine**: a short program (`LDI`, `ADD`, `SBI`, `RJMP`, a `CALL` and
  `RET`) runs one clock at a time; the two-stage pipeline, the bits in each register
  and every flag change are visible; a **clock trace** ticks below.
- **Interrupt** act: Timer0 overflows, the CPU finishes its instruction, pushes the
  PC on the stack, jumps through the vector table, and returns with `RETI`.

### Level 3b: Memories
- Flash (pages, boot section, fuses), SRAM (globals, heap, stack growing down and
  how they collide), EEPROM, and the **data address map** as a 3D strip you can walk.

### Level 3c: Peripherals (each opens to its own register-level view)
- **GPIO port**: DDRx, PORTx, PINx as rows of 8 bits wired to 8 pins; flip a bit,
  see the pin change; the "write 1 to PINx toggles" trick.
- **Timer/Counter**: the counter climbing, compare match, overflow, **PWM** waveform
  on the pin for the chosen TCCR settings; why `analogWrite()` on pins 5 and 6 uses
  Timer0 and therefore shares it with `millis()`.
- **USART**: baud generator from UBRR0, shift register, the start/data/stop frame
  as a waveform, the TX/RX LEDs.
- **ADC**: input multiplexer, sample-and-hold capacitor, the **successive
  approximation** search done bit by bit (10 steps), AREF and the result in ADCH:ADCL.
- **SPI and TWI**: shift registers and clock line, briefly, with the ICSP link.

### Level 4: Gates (Standard: the datasheet's own I/O pin diagram)
- The **pin circuit** exactly as the datasheet draws it: the DDxn and PORTxn
  flip-flops, the output driver, the pull-up transistor, the input synchroniser
  (two flip-flops: why reading PINx is one cycle late), the Schmitt trigger.
- An **8-bit ALU slice**: a 1-bit full adder built from gates, chained eight times,
  with the carry rippling into SREG's C flag.

### Level 5: Transistor (planar CMOS; process Illustrative)
- A flat (planar) **MOSFET** pair forming the CMOS inverter that drives the pin,
  beside **CPU-3D's FinFET** for contrast (same idea, 3D gate).
- The **flash cell** (floating gate: electrons trapped to store a bit, why it wears
  out after about 10,000 erases) and the **SRAM 6-transistor cell**, linking to
  RAM-3D's 1T1C DRAM cell.

### Side level: ATmega16U2
- Package and die (Illustrative), the USB transceiver, the endpoint buffers, the
  firmware path from USB packet to UART byte, and DFU mode.

---

## 4. Cross-level tools

### Journey 1: "`digitalWrite(13, HIGH)` down to the voltage"
C++ line > avr-gcc's machine code (real listing) > bytes in flash > fetch > decode >
the core library's steps (look-up tables, PWM off, `cli`, read-modify-write
PORTB) > bit 5 of PORTB's flip-flop flips on a clock edge > the output driver's
transistor turns on > PB5 rises from 0 to 5 V (shown on a scope) > LMV358 buffer >
the "L" LED lights. A second pass does the same with one `SBI PORTB,5` and shows
the time saved.

### Journey 2: "Upload: from your Fedora laptop into flash"
`avrdude` opens `/dev/ttyACM0` > USB packets > 16U2 firmware > DTR falls > the
100 nF capacitor makes a short pulse on RESET > the 328P restarts at the
**bootloader** (BOOTRST fuse) > STK500 exchange at 115,200 baud on TX/RX > each
128-byte page erased and written with SPM (charge onto floating gates) > the
bootloader jumps to 0x0000 > your sketch runs.

### Register watch and oscilloscope (new in this model)
A small panel beside the 3D view shows the live bits of the registers that matter
at the current level (for example DDRB, PORTB, PINB, SREG, TCNT0, UDR0) and a
two-channel **oscilloscope** (clock, a chosen pin, TX, RESET). Both follow the
journeys and the acts, so the register, the signal and the 3D picture are always
seen together.

### Bench: run real programs (decision 2)
I propose to include **avr8js** (MIT licence, a cycle-accurate ATmega328P
simulator written in JavaScript by the makers of Wokwi), vendored offline. Then
the explorer runs **real compiled machine code**: a few prepared sketches (Blink,
Fade with PWM, analogRead, Serial "Hello"), compiled with avr-gcc, and also **your
own `.hex` files** (Arduino IDE: Sketch > Export Compiled Binary). Registers,
pins and the scope then show what the actual chip would do, cycle by cycle. Without
it, the acts use scripted (pre-calculated) animations, as in the earlier models.

### Try it on your board
Each peripheral level ends with a short, safe experiment for your real Uno and
Fedora laptop (for example: toggle PB5 with direct register writes and compare the
blink speed with `digitalWrite`; read the bootloader's fuse settings with
`avrdude -v`; watch `/dev/ttyACM0` appear with `dmesg`).

### Guided tour, History, Space notes
- **Tour**: about ten stops from the board inwards to the transistor.
- **History**: Atmel's AVR (designed by two Norwegian students, Alf-Egil Bogen and
  Vegard Wollan, around 1996, and designed from the start for C compilers: hence
  32 registers); the Arduino project at Ivrea, Italy (2005), and the Uno (2010,
  "uno" = "one"); Microchip's purchase of Atmel (2016).
- **Space notes**: why small, simple microcontrollers are trusted in spacecraft
  (few transistors, large features, predictable timing, low power), how radiation
  flips bits (single-event upsets) and latches up CMOS, the watchdog and
  brown-out detector as first defences, and Microchip's radiation-tolerant AVR
  parts (for example ATmegaS128) for comparison. Marked as background knowledge.

---

## 5. Interactions (identical to the sister models)

1. Orbit / zoom / pan with mouse, touchpad or stylus.
2. Grab and move any part; rotate freely; flip to see the underside.
3. Explode slider: assembled to fully exploded, animated.
4. Double-click to dive in; Backspace or breadcrumb to rise.
5. Hover shows a name; click opens the side panel: what it is, why it exists,
   real numbers, badge.
6. Cross-section, X-ray, labels, reset; the same keys as before.
7. Header switches: **Arduino names / port names** for pins, and **DIP / TQFP** for
   the 328P package.

---

## 6. Visual style

- Same dark slate background, lighting, side panel and typography.
- Real materials: the Uno's **blue solder mask** with white silkscreen, tinned
  copper pads, black epoxy chips, the silver USB socket and black jack.
- Shared colour code: **instructions = amber**, **data = cyan**, **control /
  clock = violet**, **power = red**, **memory traffic = yellow**; new for this model,
  **register bit set = green**, cleared = dark, so a register is read at a glance.

---

## 7. Technology and performance (8 GB laptop, Fedora)

- Plain HTML + JavaScript, three.js vendored (copied, the other folders left
  untouched), no build step, no internet needed; avr8js vendored too if approved.
- engine.js and common.js reused from the sister models; one level in memory at a
  time; instancing for header pins, bond wires and register bits.
- Run: `cd ~/Documents/MicroController-3D/ArduinoUno-3D && ./run.sh`, then open
  **http://localhost:8200** (a new port range, 82xx, for MicroController-3D, so all
  earlier explorers can run at the same time). `./run.sh --phone` for your phone.
- Phone layout: the shared phone.css / phone.js pattern from the start.

---

## 8. File layout (the folder root stays tidy)

```
MicroController-3D/
  ArduinoUno-3D/
    DESIGN.md  README.md  SOURCES.md  index.html  run.sh
    design/                       mockups and step screenshots
    css/style.css  css/phone.css
    js/main.js  js/engine.js  js/journey.js  js/phone.js
    js/data/uno.js                every number and explanation, with source and badge
    js/levels/                    board, package, die, core, memories, gpio, timer,
                                  usart, adc, gates, transistor, usb16u2
    js/sim/                       register watch, scope, avr8js bridge
    sketches/                     the prepared .hex programs and their .c sources
    vendor/three/  vendor/avr8js/
```

---

## 9. Build plan after approval (I shall ask before each step)

1. Board level: all parts, PCB layers, power and signal paths, pin-name switch.
2. ATmega328P package and die; ATmega16U2 side level.
3. AVR core with step-through, pipeline, interrupts; memories; register watch and scope.
4. Peripherals: GPIO, Timer/PWM, USART, ADC, SPI/TWI; Bench (if approved).
5. Gates, transistor, both journeys, Tour, History, Space notes, phone layout check.

Each step ends with a working index.html for you to try.

---

## 10. Decisions for you

1. **Basis**: the genuine **Arduino Uno R3** with the DIP ATmega328P-PU, as on the
   official schematic. If your board is a clone (often a CH340 USB chip instead of
   the 16U2, and a surface-mount 328P), tell me and I shall add it as a switch.
2. **Bench with avr8js** (real machine code running in the page): recommended.
   The alternative is scripted animations only.
3. **Centrepiece**: the AVR core with the peripherals at register and signal level
   (my recommendation, as it is how you study). If you would rather the upload /
   bootloader story lead, say so.
