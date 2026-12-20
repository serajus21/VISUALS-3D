# ArduinoUno-3D: Sources

Badges: **Standard** = datasheet, official schematic or specification; **Typical** =
independent measurement or photograph; **Illustrative** = not public, drawn plausibly.

## Board (Standard)
- Arduino Uno Rev3 schematic and product page (parts, 16U2, regulators, limits):
  https://docs.arduino.cc/hardware/uno-rev3/
- All About Circuits, "Understanding Arduino Uno hardware design" (NCP1117, LP2985,
  LMV358 comparator and LED buffer, FDN340P, MF-MSMF050-2 500 mA polyfuse, M7 diode,
  CSTCE16M0V53 resonator, 100 nF auto-reset capacitor, ICSP):
  https://www.allaboutcircuits.com/technical-articles/understanding-arduino-uno-hardware-design/
- Wikipedia, Arduino Uno (68.6 x 53.4 mm, 25 g, 7-12 V recommended / 6-20 V limits,
  20 mA per pin / 40 mA max, 50 mA 3V3, 0.5 KB bootloader, 16U2 on R3, 8U2 before):
  https://en.wikipedia.org/wiki/Arduino_Uno

## ATmega328P (Standard)
- Microchip ATmega328P datasheet / summary (131 instructions, 32 registers, 20 MIPS,
  32 KB / 1 KB / 2 KB, endurance, timers, 6 PWM, 10-bit ADC 6/8 ch, USART/SPI/TWI,
  23 I/O, 1.8-5.5 V, speed grades, sleep modes, 0.2 mA at 1 MHz 1.8 V):
  https://www.microchip.com/en-us/product/atmega328p
  https://robotics.ee.uwa.edu.au/nano/doc/ATmega328P-summary.pdf

## Die (Typical)
- CPU Graveyard die-shot archive, Atmel ATMEGA328P (-AU, marking 1049, 2990 x 2950 um,
  process not stated; photo Andrew Zonenberg, CC-BY):
  https://happytrees.org/dieshots/Atmel_-_ATMEGA328P

## Bootloader and USB bridge (Standard)
- Optiboot (512 bytes, default on the Uno, also supports the 16U2):
  https://github.com/Optiboot/optiboot
- Arduino AVR core, boards.txt (verified in build step 2/3): uno.upload.speed=115200,
  maximum_size=32256, maximum_data_size=2048, low_fuses=0xFF, high_fuses=0xDE,
  extended_fuses=0xFD, unlock_bits=0x3F, lock_bits=0x0F, f_cpu=16000000L:
  https://github.com/arduino/ArduinoCore-avr/blob/master/boards.txt
- ATmega16U2 datasheet (Atmel doc7799): full-speed USB 12 Mbit/s, 48 MHz PLL,
  EP0 + 4 endpoints, 176 B DPRAM, endpoint sizes 8-64 B, USART with SPI master mode,
  QFN-32 5 x 5 mm, 2.7-5.5 V. Microchip product page: 16 KB flash, 512 B SRAM, 512 B EEPROM.
  The factory DFU bootloader size is not stated there (left unstated in the explorer).
- Arduino USB-serial firmware for the 16U2 (built on LUFA, USB class CDC ACM; DTR drives
  PD7 -> 100 nF -> 328P RESET): Arduino Uno Rev3 schematic and ArduinoCore-avr/firmwares.

## AVR core and memories (Standard, build step 3)
- AVR Instruction Set Manual (Microchip DS40002198): encodings of LDI, OUT, ADD, SBI, CBI,
  RCALL, RJMP, NOP, RET; flag equations of ADD (H, S, V, N, Z, C); cycle counts.
- ATmega328P datasheet: memory map (registers 0x00-0x1F, I/O 0x20-0x5F, extended I/O
  0x60-0xFF, SRAM 0x0100-0x08FF), SP reset value, interrupt vectors (TIMER0 OVF =
  vector 17, word 0x0020), interrupt response >= 4 cycles, RETI 4 cycles, boot section
  sizes (BOOTSZ), fuse and lock bit tables, EEPROM registers and write time (26,368
  cycles of the calibrated oscillator, about 3.3 ms), flash pages of 64 words.
- Illustrative in the explorer: the core's 3D layout, the die floorplan, the sizes of
  .data/.bss/heap/stack in the "Stack meets heap" act, and the Optiboot time-out
  (about 1 s, from the Optiboot source; Typical).

## Simulator (build step 4)
- avr8js 0.21.1, MIT licence (npm), cycle-accurate ATmega328P simulator.
- Bundled into one ES module (vendor/avr8js/avr8js.js, licence beside it). Source and
  docs: https://github.com/wokwi/avr8js . Peripherals used: CPU, timers 0/1/2, ports B/C/D,
  USART0 (reports bytes only; the TX waveform is drawn from UBRR0/U2X0), ADC.

## Sketches and the Arduino core (Standard, measured in build step 4)
- ArduinoCore-avr at commit 11b9130 (https://github.com/arduino/ArduinoCore-avr), compiled
  with avr-gcc 7.3.0 (Ubuntu gcc-avr), `-Os -flto`, as the Arduino IDE does. Sizes in
  sketches/README.md (Blink 924 bytes of flash, 9 bytes of globals).
- wiring.c: Timer0 fast PWM, prescaler 64 (976.56 Hz, overflow every 1.024 ms drives millis);
  Timer1 and Timer2 phase-correct PWM, prescaler 64 (about 490 Hz).
- wiring_analog.c: analogWrite(0/255) falls back to digitalWrite; analogRead writes
  ADMUX = (1 << 6) | pin (0x40 for A0, AVCC reference), ADC prescaler 128 (125 kHz).
- HardwareSerial.cpp: 64-byte transmit and receive buffers; begin(115200) sets U2X0 and
  UBRR0 = 16, so the real rate is 117,647 baud (+2.1 %), within tolerance.
- SPI library: default clock divider 4 (4 MHz).
- digitalWrite timing (measured on avr8js, Typical): about 51-57 cycles per call against
  2 cycles for SBI/CBI; the listings in the digitalWrite journey are the real disassembly
  (avr-objdump) of the compiled Blink.

## ATmega328P peripherals (Standard)
- Datasheet chapters on I/O ports (DDRx/PORTx/PINx, pull-up 20-50 kOhm, synchroniser),
  Timer/Counter0 (modes, OCR0A, TOV0), USART0 (frame, UCSR0A flags), ADC (successive
  approximation, 13 cycles, 25 for the first, 14 pF sample-and-hold, 10 kOhm source),
  SPI (SPCR/SPSR/SPDR), EEPROM, data retention (20 years at 85 C).
- Illustrative: every 3D layout of these blocks, the gate-level pin and adder drawings
  (the real ALU and port circuits are not published), the transistor proportions.

## History (Typical, from public accounts)
- AVR: Alf-Egil Bogen and Vegard Wollan (NTH, Trondheim; Nordic VLSI), introduced by Atmel
  in 1997; "Alf and Vegard's RISC" is a popular reading that Atmel never confirmed.
  Microchip bought Atmel in 2016. https://en.wikipedia.org/wiki/AVR_microcontrollers
- Wiring (Hernando Barragan, IDII, 2003) and Arduino (2005; Banzi, Cuartielles, Mellis,
  Martino, Igoe; named after the Bar di Re Arduino in Ivrea; target price about $30):
  D. Kushner, "The Making of Arduino", IEEE Spectrum, 2011; https://en.wikipedia.org/wiki/Arduino
- Arduino Uno (2010, "uno" = "one"): https://en.wikipedia.org/wiki/Arduino_Uno
- Space: Atmel ATmegaS128 press release, 21 October 2015 (SEL immune above LET 62.5 MeV,
  30 krad total dose, pin-compatible with the ATmega128, hermetic ceramic package).
