# Provenance

The source of every value cited in SPEC.md. Source keys are defined in SPEC.md, Section 1.
Pages are the documents' own printed page numbers. For DS and ISA these equal the PDF page numbers; for UDS they are PDF page numbers.
"Checked" says how the value was confirmed: **read** (read in the source), **two sources** (two independent sources agree), **computed** (derived from cited values; the calculation is shown), **parsed** (extracted by program from the source file, with the result inspected).

Files referred to as `references/...` are in this project. CORE files are at ArduinoCore-avr commit `11b9130371e8447920edb65a75706a6c951e51fc`.

## Board (Arduino)

| ID | Fact | Value | Source and location | Checked |
|---|---|---|---|---|
| P-001 | Board outline | 68.58 × 53.34 mm, origin lower-left, 12 segments | BRD, `<plain>` wires on layer 20 (Dimension) | parsed; agrees with Arduino's rounded 68.6 × 53.4 mm |
| P-002 | Mounting holes | 4 × Ø3.2 mm at (66.04, 35.56), (66.04, 7.62), (15.24, 50.80), (13.97, 2.54) | BRD, `<plain>` `<hole>` | parsed |
| P-003 | Placed elements | 116; 115 top, 1 bottom (`GROUND`, rotation MR0) | BRD, `<elements>` | parsed |
| P-004 | Schematic and board connectivity agree | 282 pad connections, 0 mismatches; one extra board-only pad (RESET button pad 5, own net `5-GND`) | BRD `<signals>` against SCH `<nets>`/`<pinref>` mapped through each device's `<connect>` | parsed, cross-checked |
| P-005 | Design identity | `UNO-TH_Rev3e`, dated 06/03/19 12:33; Eagle 9.3.1 | SCH PDF title block (p. 1); BRD/SCH XML header | read |
| P-006 | Licence of the design files | CC BY-SA 4.0 | `references/arduino/cad/License.txt`; SCH PDF p. 2 | read |
| P-007 | Part values and packages | e.g. U1 NCP1117ST50T3G SOT223; U5 LMV358IDGKR MSOP08; F1 MF-MSMF050-2 500mA L1812; ZU4 ATMEGA328P-PU DIL28-3 | BRD `<elements>`; `data/official-board/parts.csv` | parsed |
| P-008 | Netlist and pin names | 62 nets; library pin names as stored | BRD `<signals>` and library `<connect>`; `data/official-board/nets.json` | parsed; spot-checked against SCH PDF |
| P-009 | USB power cut-over | VIN ≈ 6.6 V | Computed: RN1A = RN1B = 10 kΩ (BRD values; SCH labels RN1A/RN1B) halve VIN; U5A compares with +3V3; 2 × 3.3 V = 6.6 V. Ignores op-amp offset and tolerances | computed (inference from the circuit; not stated by Arduino) |
| P-010 | Auto-reset time constant | ≈ 1.0 ms | Computed: C5 = 100 nF, RN1 pull-up = 10 kΩ; 10 000 Ω × 100 × 10⁻⁹ F = 1.0 × 10⁻³ s. Ignores the ATmega328P's internal reset pull-up (30–60 kΩ, in parallel) | computed |
| P-011 | ON LED series resistance | 500 Ω | Computed: RN4 pads 3 and 4 on `+5V`, pads 5 and 6 on the LED anode net; pairs 3–6 and 4–5 are two 1 kΩ resistors in parallel | computed from parsed nets; SCH shows RN4C and RN4D |
| P-012 | VIN range | 7–12 V recommended; 20 V absolute maximum | UDS p. 5, §2.2 and note; PIN legend ("VIN 7-12V input to the board") | two sources |
| P-013 | USB voltage | max 5.5 V | UDS p. 5, §2.2 | read |
| P-014 | Current limits stated by Arduino | 20 mA per I/O pin; 50 mA from the 3.3 V pin | PIN legend | read |
| P-015 | UDS board-topology table | U1 SPX1117M3-L-5; U5 LMV358LIST-A.9; D1 CGRA4007-G; Y1 ECS-160-20-4X-DU; PC1/PC2 EEE-1EA470WP 25V; F1 "Chip Capacitor, High Density"; PMax "xx" mA | UDS p. 6 (table), p. 5 (PMax) | read; disagrees with BRD (SPEC 8.2) |

## ATmega328P data sheet (DS40002061B)

| ID | Fact | Value | Location | Checked |
|---|---|---|---|---|
| P-101 | Core features | 131 instructions; 32 × 8 registers; 2-cycle multiplier; up to 20 MIPS at 20 MHz | p. 1 | read |
| P-102 | Flash organisation | 16K × 16; PC 14 bits | p. 26, §8.2 | read |
| P-103 | Data memory map | 0x0000–0x001F, 0x0020–0x005F, 0x0060–0x00FF, SRAM 0x0100–0x08FF; extended I/O only by LD/ST/LDS/STS | p. 28, §8.3, Figure 8-3 | read |
| P-104 | Typing error | "2303" where 2304 is meant | p. 28 | computed: 32 + 64 + 160 + 2048 = 2304 |
| P-105 | SRAM access time | 2 clkCPU cycles | p. 29 | read |
| P-106 | CPU halt for EEPROM | 4 cycles after a read; 2 after starting a write | p. 29; p. 33 (EERE) | read |
| P-107 | EEPROM write time | 26,368 calibrated-RC cycles, 3.3 ms typical | p. 33, Table 8-2 | read |
| P-108 | Bit-addressable I/O | 0x00–0x1F (SBI, CBI, SBIS, SBIC) | p. 30 | read |
| P-109 | Interrupt timing | response ≥ 4 cycles; +4 from sleep; vector jump 3; RETI 4; multi-cycle instruction completes first | p. 25, §7.7.1 | read |
| P-110 | Interrupt enable rules | I cleared on interrupt, set by RETI; instruction after SEI runs before pending interrupts | p. 20 (SREG); p. 24 | read |
| P-111 | Vector table | 26 vectors, 0x0000–0x0032; BOOTRST and IVSEL notes | p. 74, Table 12-6 | read |
| P-112 | Flash pages | 64 words per page; 256 pages; PCWORD PC[5:0]; PCPAGE PC[13:6] | p. 294, Table 28-11 | read |
| P-113 | Boot sizes | BOOTSZ 11: 256 words, boot 0x3F00–0x3FFF; 10: 512; 01: 1024; 00: 2048 | p. 286, Table 27-13 | read |
| P-114 | RWW and NRWW sections | RWW 0x0000–0x37FF (224 pages); NRWW 0x3800–0x3FFF (32 pages) | p. 286, Table 27-14 | read |
| P-115 | SPM time | page erase / page write: 3.7 ms min, 4.5 ms max | p. 281, Table 27-6 | read |
| P-116 | Fuse bytes | extended: BODLEVEL2:0; high: RSTDISBL, DWEN, SPIEN, WDTON, EESAVE, BOOTSZ1:0, BOOTRST; low: CKDIV8, CKOUT, SUT1:0, CKSEL3:0; 0 = programmed | pp. 291–293, Tables 28-6, 28-8, 28-9 | read |
| P-117 | Lock bits | bits 5–0: BLB12, BLB11, BLB02, BLB01, LB2, LB1; protection modes | pp. 289–290, Tables 28-1 to 28-3 | read |
| P-118 | Signature | 0x1E 0x95 0x0F (ATmega328 non-P: 0x1E 0x95 0x14) | p. 293, Table 28-10 | read |
| P-119 | Clock selection | CKSEL3:1 = 111 for 8–16 MHz low-power crystal oscillator; CKSEL0 = 1, SUT = 11: 16K CK, 14 CK + 65 ms | p. 39, Tables 9-3 and 9-4 | read |
| P-120 | Brown-out levels | BODLEVEL 101: 2.5 / 2.7 / 2.9 V (min / typ / max) | p. 314, Table 29-12 | read |
| P-121 | Reset characteristics | VRST 0.2 VCC (min) to 0.9 VCC (max); "minimum pulse width on RESET pin" 2.5 µs, given in the Max column, so 2.5 µs or longer is guaranteed to reset; VPOT rising 1.1 / 1.4 / 1.6 V | p. 314, Table 29-11 | read from the page image |
| P-122 | Watchdog time-outs | 2K cycles = 16 ms; 128K cycles = 1.0 s (typical, VCC 5 V) | p. 64 | read |
| P-123 | Port behaviour | pin configuration table; PINxn write toggles PORTxn; synchroniser delay ½–1½ clocks; `nop` needed to read back | pp. 85–87, Table 14-1, Figure 14-2 | read |
| P-124 | Absolute maximum ratings | 40 mA per I/O pin; 200 mA VCC/GND; −0.5 V to VCC + 0.5 V; RESET to 13 V; max operating 6.0 V | p. 308, §29.1 | read |
| P-125 | Common DC characteristics | VIL ≤ 0.3 VCC; VIH ≥ 0.6 VCC (2.4–5.5 V); VOL ≤ 0.9 V at 20 mA, 5 V, 85 °C; VOH ≥ 4.2 V at −20 mA; leakage ≤ 1 µA; RRST 30–60 kΩ; RPU 20–50 kΩ; port group sums | pp. 322–323, Table 30-1 and notes 3–4 | read from the page image (the text extraction scrambles this table). Table 30-1 is in the −40 to 105 °C chapter; the 85 °C rows were used |
| P-126 | Speed grade | 0–20 MHz at 4.5–5.5 V | p. 2 | read |
| P-127 | Baud rates at 16 MHz | 115.2k: UBRR 8, −3.5 % (normal); UBRR 16, +2.1 % (double speed); formulas | p. 182 (formulas); p. 199 (table) | read; computed 16 000 000 / (8 × 17) = 117 647 baud |
| P-128 | Register map | 87 named registers | pp. 621–624, §36; `data/atmega328p/registers-from-datasheet.csv` | parsed; two sources: avr-libc `iom328p.h` gives the same address for every register both define (0 disagreements); names on one side only are explained in SPEC 3.1 |
| P-129 | Instruction summary | 131 rows; 111 distinct mnemonics; cycles | pp. 625–627, §37; `data/atmega328p/instructions-from-datasheet.csv` | parsed |
| P-130 | Read-while-write behaviour | writing RWW: CPU runs, only NRWW readable, RWWSB set; writing NRWW: CPU halted | p. 273, §27.4, Table 27-1 | read |
| P-131 | Interrupt response time | 4 cycles minimum; 4 cycles more when the interrupt wakes the MCU from sleep | p. 25, §7.7.1 | read; T6 |
| P-132 | Instruction after SEI | executed before any pending interrupt | p. 24 | read |
| P-133 | Interrupt vectors | 26 vectors (1 = RESET); a lower number has higher priority | p. 74, Table 12-6 | read |
| P-134 | Wake-up sources in each sleep mode | | p. 48, Table 10-1 | read |
| P-135 | Watchdog time-outs | WDP = 0000: 2K (2048) cycles, 16 ms; WDP = 0110: 128K (131 072) cycles, 1.0 s; "WDE is overridden by WDRF in MCUSR" | pp. 64–65, Table 11-2; p. 64 | read |
| P-136 | EEPROM programming time | Table 8-1: 3.4 ms erase-and-write, 1.8 ms erase only, 1.8 ms write only; Table 8-2: 26 368 cycles, 3.3 ms | p. 32; p. 33 | read; the two disagree (SPEC 8.12) |
| P-137 | CPU halt on EEPROM access | read: 4 cycles; write: 2 cycles | p. 29 | read |
| P-138 | SPM page erase and page write time | 3.7 ms minimum, 4.5 ms maximum | p. 281, Table 27-6 | read; D17 uses 4.1 ms |
| P-139 | Signature row | SIGRD with SPMEN, then LPM within 3 cycles; Z = 0x0000, 0x0002, 0x0004: signature bytes 1–3; Z = 0x0001: RC oscillator calibration byte | p. 280, §27.8.10, Table 27-5 | read |
| P-140 | Timer0 flag timing | TOV0 without and with prescaler (Figures 15-8, 15-9); setting of OCF0x (Figure 15-10); OCF0A and the clearing of TCNT0 in CTC mode (Figure 15-11) | pp. 111–112 | read from the drawings; T6 |
| P-141 | Timer1 modes | 16 waveform generation modes | pp. 141–142, Table 16-4 | read |
| P-142 | USART receiver sampling | samples 8, 9, 10 (normal) or 4, 5, 6 (double speed), majority vote | p. 193 | read |
| P-143 | Baud rate equations | normal: UBRRn = f/(16 BAUD) − 1; double speed: UBRRn = f/(8 BAUD) − 1 | p. 182, Table 20-1 | read |
| P-144 | Timer2 clock select | CS22:0 = 1..7: clk/1, 8, 32, 64, 128, 256, 1024 (Timer0: 1, 8, 64, 256, 1024, T0 falling, T0 rising) | p. 165, Table 18-9; p. 117, Table 15-9 | read; T9 (clk/32) |
| P-145 | Timer/Counter oscillator | shares TOSC1/TOSC2 with XTAL1/XTAL2; "can only be used when the Calibrated Internal RC Oscillator is selected as system clock source"; ASSR bits | p. 45, §9.10; pp. 167–168, §18.11.8 | read |
| P-146 | GTCCR | TSM (bit 7), PSRASY (bit 1, Timer2), PSRSYNC (bit 0, Timer0/1) | p. 149; p. 168 | read |
| P-147 | Pin overrides of the SPI, OC2A/OC2B and the TWI | Port B: Tables 14-4, 14-5; Port C: Table 14-7 (TWEN: DDOV = SDA_OUT/SCL_OUT, PVOV = 0, PUOV = PORTCn·PUD-bar); Port D: Tables 14-10, 14-11 | pp. 93–94, 96, 99 | read from the PDF drawing (the text extraction loses the inversion bars) |
| P-148 | SPI | modes (Table 19-2), SCK rates (Table 19-5), SS in slave and master mode, SPIF/WCOL clearing, slave sampling limits | p. 174; p. 177; p. 174; p. 177; p. 170 | read; T12 |
| P-149 | TWI | SCL = CPU/(16 + 2·TWBR·4^TWPS); prescaler (Table 22-7); TWCR, TWSR, TWDR, TWAR, TWAMR; status codes (Tables 22-2 to 22-6); SCL held low while TWINT is set; slave address match in sleep | p. 222; p. 241; pp. 239–242; pp. 227–237; p. 222; p. 232 | read; T13, T14 |
| P-150 | ADC | prescaler (Table 24-5); conversion times (Table 24-1); start at the following ADC clock edge; result formula; accuracy definitions (first transition at 0.5 LSB); references (Table 24-3); channels (Table 24-4); auto-trigger sources (Table 24-6); temperature sensor (Table 24-2: −45 °C 242 mV, +25 °C 314 mV, +85 °C 380 mV); ADCL before ADCH | p. 259; p. 251; p. 249; p. 256; pp. 254–255; p. 257; p. 258; p. 260; p. 256; p. 247 | read; T10 |
| P-151 | Analog comparator | multiplexed negative input (Table 23-1); ACSR; ACO synchronised with 1–2 cycles of delay; interrupt modes (Table 23-2) | p. 243; pp. 244–245 | read; T11 |
| P-152 | Supply thresholds | VPOT rising 1.1/1.4/1.6 V, falling 0.6/1.3/1.6 V; VHYST 50 mV; tBOD 2 µs; VBG 1.0/1.1/1.2 V; BODLEVEL (Table 29-12): 110 = 1.8 V, 101 = 2.7 V (2.5–2.9), 100 = 4.3 V | p. 314, Tables 29-11, 29-12 | read; T15 |
| P-153 | Input thresholds | VCC 2.4–5.5 V: VIL ≤ 0.3 VCC, VIH ≥ 0.6 VCC; below 2.4 V: 0.2 and 0.7 VCC | p. 322, Table 30-1 | read (the 85 °C edition of this table is not in DS40002061B; the 105 °C one is used) |
| P-154 | Speed grades | maximum frequency linear between 10 MHz at 2.7 V and 20 MHz at 4.5 V | p. 312, Figure 29-1 | read; computed: 16 MHz needs 2.7 + (6/10) × 1.8 = 3.78 V |
| P-155 | BOD disable by software | BODS/BODSE timed sequence; BODS active three cycles; about 60 µs more to wake | p. 49; p. 54 | read |

## AVR Instruction Set Manual (DS40002198C)

| ID | Fact | Value | Location | Checked |
|---|---|---|---|---|
| P-201 | AVRe+ timing | same as AVRe; tables use "AVRe" for both | p. 18 | read |
| P-202 | Cycle counts | LD/ST 2; PUSH/POP 2; RCALL/ICALL 3; CALL 4; RET/RETI 4; JMP 3; LPM 3; SBI/CBI 2; MUL 2; ADIW 2 (AVRe column, 16-bit PC) | pp. 18–23 (summary); pp. 80–81 (LD detail, Tables 6-66, 6-67) | two sources: agrees with DS pp. 625–627 |
| P-203 | Undefined combinations | e.g. `LD r26, X+`, `LD r27, X+`, `LD r26, -X`, `LD r27, -X` | pp. 80–81 | read |
| P-204 | Footer oddity | every page footed "Migration Guide" | all pages | read |

## ArduinoCore-avr (commit 11b9130)

| ID | Fact | Value | File and lines | Checked |
|---|---|---|---|---|
| P-301 | Uno build and upload settings | protocol `arduino`; maximum_size 32256; maximum_data_size 2048; speed 115200; mcu atmega328p; f_cpu 16000000 | `boards.txt` lines 88–91, 102–103 | read |
| P-302 | Uno fuses and lock | low 0xFF; high 0xDE; extended 0xFD; unlock 0x3F; lock 0x0F; bootloader `optiboot/optiboot_atmega328.hex` | `boards.txt` lines 95–100 | read. The Optiboot Makefile's ISP target writes EFUSE = 05; it differs from 0xFD only in the unused bits 7–3 |
| P-303 | Optiboot version | 4.4 | `optiboot.c` lines 146–147; version word at byte 0x7FFE in the hex = 04 04 | two sources |
| P-304 | Bootloader runs only after external reset | `ch = MCUSR; MCUSR = 0; if (!(ch & _BV(EXTRF))) appStart();` | `optiboot.c` lines 288–290; hex begins `clr r1; in r24,MCUSR; out MCUSR,r1; sbrs r24,1; rcall` | two sources (source and disassembly by hand) |
| P-305 | Bootloader USART setting | U2X0 set; UBRR0L = (F_CPU + BAUD × 4) / (BAUD × 8) − 1 = 16 | `optiboot.c` lines 303–306; hex `ldi r24,0x10; sts 0xC4` | two sources; computed (16 000 000 + 460 800) / 921 600 − 1 = 16 (integer division) |
| P-306 | Bootloader watchdog | `watchdogConfig(WATCHDOG_1S)` under a comment saying 500 ms | `optiboot.c` lines 310–311 | read |
| P-307 | Signature answer | `putch(SIGNATURE_0..2)`: compiled constants | `optiboot.c` lines 483–488 | read |
| P-308 | Leaving and errors | 'Q' (LEAVE_PROGMODE) → 16 ms watchdog; wrong CRC_EOP → 16 ms watchdog and wait | `optiboot.c` lines 490–493; 621–627 | read |
| P-309 | Optiboot build for the Uno | target `atmega328`: LED_START_FLASHES=3, BAUD_RATE=115200, 16 MHz, `.text` at 0x7e00 | `bootloaders/optiboot/Makefile` lines 219–223 | read |
| P-310 | Shipped bootloader binary | 502 bytes, byte addresses 0x7E00–0x7FFF; every record checksum valid | `optiboot_atmega328.hex` | parsed |
| P-311 | STK500 constants | STK_OK 0x10, STK_INSYNC 0x14, CRC_EOP 0x20, GET_SYNC 0x30, GET_PARAMETER 0x41, SET_DEVICE 0x42, SET_DEVICE_EXT 0x45, ENTER_PROGMODE 0x50, LEAVE_PROGMODE 0x51, LOAD_ADDRESS 0x55, UNIVERSAL 0x56, PROG_PAGE 0x64, READ_PAGE 0x74, READ_SIGN 0x75 | `bootloaders/optiboot/stk500.h` | read |
| P-312 | 16U2 reset line and LEDs | DTR asserted → PORTD bit 7 low; released → high; reset line PORTD/DDRD mask (1 << 7); TX_RX_LED_PULSE_MS = 3; makefile `MCU = atmega8u2` | `Arduino-usbserial.c` lines 234–242; usbserial `makefile` lines 65, 211–214 | read; PD7 agrees with BRD net `DTR` at U3 pin 13 (two sources) |
| P-313 | 16U2 baud rule | double speed (U2X1) except at 57 600 baud | `Arduino-usbserial.c` lines 209–215 | read |
| P-314 | 16U2 serial at start | 9600 baud | `Arduino-usbserial.c` line 146 | read |
| P-315 | `millis()` time base | Timer0, prescaler 64; one overflow per 64 × 256 cycles | `cores/arduino/wiring.c` lines 27, 250–265 | read |
| P-316 | Sketch structure | `init(); setup(); for (;;) { loop(); serialEventRun… }` | `cores/arduino/main.cpp` lines 35–47 | read |
| P-317 | Compiler flags | C: `-c -g -Os … -std=gnu11 -ffunction-sections -fdata-sections -MMD -flto -fno-fat-lto-objects`; C++: `-c -g -Os … -std=gnu++11 -fpermissive -fno-exceptions … -flto` | `platform.txt` lines 23, 28 | read |
| P-318 | 16U2 fuses (as documented) | lfuse 0xFF, hfuse 0xD9, efuse 0xF4, lock 0x0F | `firmwares/atmegaxxu2/README.txt` | read |
| P-319 | Optiboot LED flashes | Timer1 at clk/1024 (`TCCR1B = _BV(CS12) \| _BV(CS10)`); `flash_led(LED_START_FLASHES * 2)`; each toggle waits for TOV1 after `TCNT1 = -(F_CPU/(1024*16))` | `bootloaders/optiboot/optiboot.c` lines 292–294, 321–323, 631–639 | read; computed: 16 000 000 / 16 384 = 976 (integer division); 976 × 1024 = 999 424 cycles; confirmed by T5 |
| P-320 | `Serial.begin` baud setting | first U2X0 = 1 with UBRR = (F_CPU / 4 / baud − 1) / 2; normal speed only at 57 600 baud or if UBRR would exceed 4095 | `cores/arduino/HardwareSerial.cpp` lines 120–136 | read; computed for 9600: 4 000 000 / 9600 = 416, (416 − 1) / 2 = 207; confirmed by T4 |
| P-322 | Arduino's `init()` for Timer2 and the ADC | Timer2: CS22 (clk/64), WGM20 (phase-correct PWM); ADC: prescaler 128, ADEN | `cores/arduino/wiring.c` lines 308–324, 353–381 | read; T9, T10 |
| P-323 | `tone()` on Timer2 | ocr = F_CPU/f/2 − 1; if above 255, clk/8; on Timer2, if still above 255, clk/32 | `cores/arduino/Tone.cpp` lines 258–271 | read; computed for 1000 Hz: 7999, 999, then 249 at clk/32; T9 |
| P-324 | The Wire library | `twi_init`: pull-ups on SDA/SCL, TWBR = (F_CPU/100000 − 16)/2 = 72, TWCR = TWEN·TWIE·TWEA; everything else in `ISR(TWI_vect)` | `libraries/Wire/src/utility/twi.c` lines 88–102, 503 on | read; T13, T14 |
| P-325 | The SPI library | `begin()`: SS high and output, MSTR, SPE, SCK and MOSI outputs; `transfer()`: SPDR, a NOP, wait for SPIF | `libraries/SPI/src/SPI.cpp` lines 39–60; `SPI.h` lines 208–220 | read; T12 |
| P-326 | 16U2 ring buffers | 128 bytes each (`BUFFER_SIZE`); "nearly full" at 96 (`BUFFER_NEARLY_FULL`); inserting into a full ring overwrites | `firmwares/atmegaxxu2/arduino-usbserial/Lib/LightweightRingBuff.h` lines 47, 52, 158–170 | read |
| P-327 | 16U2 flush to the computer | Timer0 at clk/256 (`TCCR0B = (1 << CS02)`), so an overflow every 256 × 256 cycles (4.096 ms); the ring is flushed on that overflow or when more than 96 bytes wait | `Arduino-usbserial.c` lines 102–115, 151 | read; computed |
| P-328 | 16U2 LED pulses | TX lit when bytes are flushed to the computer, RX when a byte is sent to the 328P; each pulse counter (TX_RX_LED_PULSE_MS = 3) is decremented once per flush | `Arduino-usbserial.c` lines 107–122, 126–131 | read; T19 |
| P-329 | 16U2 flow control | A byte is read from USB only while the ring towards the 328P is not full | `Arduino-usbserial.c` line 92 | read; T18 |
| P-330 | 16U2 baud rule (compiled) | UBRR1 = (2 000 000 + baud/2) / baud − 1 with U2X1, except at 57 600 baud: U2X1 = 0, UBRR1 = 16 | disassembly of `Arduino-COMBINED-dfu-usbserial-atmega16u2-Uno-Rev3.hex` (the LUFA 100807 source of `Serial.h` is not on GitHub) | disassembled; agrees with P-313 |
| P-331 | avrdude's arduino programmer | open; DTR and RTS off; 250 ms; on; 50 ms; drain; on close, DTR and RTS off | avrdude 6.3 `arduino.c` lines 83–100, 113 | read; observed with the real avrdude 6.3 and 7.1 |
| P-332 | avrdude's serial timeouts | receive: 5000 ms; drain: select() with 250 000 µs (Linux counts the timeout down, so a drain lasts 250 ms in all) | avrdude 6.3 `ser_posix.c` lines 48, 430–439 | read |
| P-333 | avrdude's synchronisation | GET_SYNC sent and drained twice "to get rid of line noise", then up to MAX_SYNC_ATTEMPTS = 10 attempts | avrdude 6.3 `stk500.c` lines 46, 95–107 | read; T17 |
| P-334 | avrdude's paged write | every page holding data is written whole (page_size bytes, 0xFF where the file has none); verification compares the file's bytes only | avrdude 6.3 `avr.c` lines 343 on; `stk500.c` lines 758–851 (`stk500_paged_write`) | read; T16 |
| P-335 | The real avrdude 6.3's byte streams | Blink with -v: 1242 bytes over 0.938 s; with -q -q: 1215 bytes; with no bootloader: 24 bytes over 45.535 s | `tests/realhost-logs/` (avrdude 6.3 built from its source, run against the board model by `tools/realhost/`) | measured |
| P-336 | RESET thresholds | VIH about 0.44 VCC and VIL about 0.425 VCC (2.2 V and 2.1 V at 5 V), typical | DS p. 516, Figures 31-359 and 31-360 | read from the graphs |
| P-337 | RESET pull-up | RRST 30–60 kΩ | DS p. 323, Table 30-1 (continued) | read |
| P-338 | 328P supply current at 16 MHz | about 9.8 mA at 5.0 V, 8.6 mA at 4.5 V (all I/O modules off) | DS p. 502, Figure 31-333 | read from the graph; Table 30-5 (p. 325) gives 5.2 mA typical at 8 MHz, 5 V |
| P-339 | 328P pin drive at 5 V, 25 °C | 0.47 V sinking 20 mA; 4.48 V sourcing 20 mA (about 23.5 Ω and 26 Ω) | DS p. 513 Figure 31-353, p. 514 Figure 31-355 | read from the graphs |
| P-340 | 16U2 supply current | 13.5 mA typical, 21 mA maximum, active at 16 MHz, 5 V, regulator enabled | doc7799 p. 265 (DC characteristics) | read |
| P-341 | The board's circuit | every connection of `board/board_circuit.c` | `data/official-board/nets.json` through `tools/board_netlist.py` (`board/board_netlist.h`) | generated |
| P-342 | F1 MF-MSMF050-2 | 15 V; hold 0.50 A, trip 1.00 A; resistance 0.15 Ω minimum, 1.0 Ω maximum one hour after a trip or soldering; 8 A trips it within 0.15 s | `references/parts/Bourns-MF-MSMF.pdf`, Electrical Characteristics | read |
| P-343 | D2, D3 CD1206-S01575 | VF at most 1.0 V at 50 mA; at 25 °C about 0.75 V at 1 mA and 0.81 V at 10 mA | `references/parts/Bourns-CD1206-S01575.pdf` p. 1 table, p. 3 Forward Characteristics | read; the curve read from the graph |
| P-344 | Z1, Z2 CG0603MLC-05E | leakage at most 5 nA at the maximum working voltage (5 V) | `references/parts/Bourns-CG0402-0603MLC.pdf`, Electrical Characteristics | read |
| P-345 | U5 LMV358 at 5 V, 25 °C | gain 100 V/mV typical; output VCC − 10 mV (10 kΩ), VCC − 40 mV (2 kΩ) high; 65 mV and 120 mV low; short-circuit 40 mA; both amplifiers 210 µA | `references/parts/TI-LMV358-SLOS263.pdf` (SLOS263Y) p. 7, section 6.8 | read |
| P-346 | U2 LP2985-33 (legacy chip) | dropout 7, 40, 120, 280 mV at 1, 10, 50, 150 mA; ground current 65 µA at no load | `references/parts/TI-LP2985-SLVS522.pdf` (SLVS522S) p. 6 | read |
| P-347 | T1 FDN340P | VGS(th) −0.4 / −0.8 / −1.5 V (min / typ / max); RDS(on) 60 mΩ typ, 70 max, at VGS −4.5 V, ID −2 A; 82 and 110 mΩ at VGS −2.5 V, ID −1.7 A; body diode VSD −0.7 V typ, −1.2 V max, at IS −0.42 A; at 25 °C about 0.463 V at 1.1 mA, 0.531 V at 10 mA, 0.603 V at 106 mA | `references/parts/onsemi-FDN340P-D.pdf` (FDN340P/D Rev. 9, May 2025) p. 2; p. 3 Figure 6 | read; the diode curve read from the graph |
| P-348 | U1 NCP1117-5.0 | 5.000 V typ (4.950–5.050 V) at Vin 7.0 V, 10 mA, 25 °C; load regulation 6.7 mV typ, 15 mV max, 0–800 mA at Vin 6.5 V; dropout (where the output has fallen 100 mV) 0.95, 1.01, 1.07 V typ at 100, 500, 800 mA, a straight line in Figure 5; quiescent current 6.0 mA typ, 10 mA max, at Vin 15 V; in the fixed versions R1 and R2 are inside the chip and the ground current, 3.0–5.0 mA, flows through them; an internal low-impedance diode path from Vout to Vin (15 A surge) | `references/parts/onsemi-NCP1117-D.pdf` (NCP1117/D Rev. 31, August 2021) pp. 3, 4, 5 (Figure 5), 9, 10 | read |
| P-349 | ZU4: socket and ATmega328P | socket 35.56 × 10.00 mm, 5.10 mm high (TE 1-2199298-9); chip D 34.67 mm, E1 7.24 mm, A2 3.43 mm, A1 0.38 mm min. | `references/parts/TE-2199298-DIP-socket.pdf` (drawing 2199298 rev. A1); DS40002061B p. 644 (28P3) | read |
| P-350 | U3 ATmega16U2, QFN32 | 5.00 × 5.00 mm, A 0.80–1.00 mm | doc7799 p. 297 | read |
| P-351 | U5 LMV358, VSSOP-8 (DGK) | body 2.9–3.1 mm square, span 4.75–5.05 mm, 1.1 mm max | TI SLOS263Y p. 34 (DGK0008A) | read |
| P-352 | U2 LP2985, SOT-23-5 (DBV) | 2.75–3.05 × 1.45–1.75 mm, span 2.6–3.0 mm, 1.45 mm max | TI SLVS522S p. 40 (DBV0005A) | read |
| P-353 | U1 NCP1117, SOT-223 | D 6.50, E1 3.50, E 7.00 mm; A 1.80 mm max | `references/parts/onsemi-NCP1117-D.pdf` p. 17 (case 318H) | read |
| P-354 | T1 FDN340P, SOT-23 | D 2.92, E1 1.40, E 2.51 mm; A 0.95, A1 0.05 mm (nominal) | `references/parts/onsemi-FDN340P-D.pdf` p. 5 (case 527AG) | read |
| P-355 | X2 USB-B socket, Amphenol FCI 61729 | 16.00 ± 0.3 deep, 12.2 wide, 10.30 ± 0.3 high on a 0.7 mm standoff; opening 8.45 × 7.78 mm | `references/parts/Amphenol-61729.pdf` (drawing 61729 rev. AD, 2022-07-22) | read |
| P-356 | X1 power jack (stand-in) | 9.00 × 14.40 × 11.00 mm, barrel axis 6.50 mm above the board, opening 6.40 mm, pin 2.0 mm | `references/parts/SameSky-PJ-102A.pdf` p. 2 (2025-03-11); Arduino names no part (UDS: "power jack 2.1x5.5mm") | read; a stand-in |
| P-357 | PC1, PC2 47 µF, Panasonic size D | ø6.3 mm, L 5.4 mm, base 6.6 mm square (S series) | `references/parts/Panasonic-AlElectrolytic-SMD-catalog.pdf` p. 19 (dimensions), p. 21 (EEE1EA470WP) | read |
| P-358 | RN1–RN4 CAY16 | B 3.20, D 1.60, E 0.50 mm (length, width, height); pitch 0.80 mm | `references/parts/Bourns-CATCAY.pdf` p. 2 | read |
| P-359 | Y1 16 MHz crystal, ECS-160-20-4X-DU | HC-49USX: 11.35 × 4.65 mm max, 3.5 mm max (-4X), leads 4.88 mm apart | `references/parts/ECS-HC-49USX.pdf` (Rev. 2017) | read |
| P-360 | Y2 CSTCE16M0V53-R0 | 3.2 × 1.3 mm; height not given there (0.9 mm typical, distributors) | `references/parts/Murata-CSTCE16M0V53-R0.pdf` p. 1 (printed 2026-12-09) | read; height typical |
| P-361 | F1 MF-MSMF050-2, 1812 | A 4.37–4.73, B 3.07–3.41, C 0.55–0.85 mm | `references/parts/Bourns-MF-MSMF.pdf` p. 4 | read |
| P-362 | D2, D3 CD1206-S01575 | 3.00–3.40 × 1.30–1.70 × 0.75–0.95 mm, a 1206 moulded body (Arduino's package is named MINIMELF) | `references/parts/Bourns-CD1206-S01575.pdf` p. 2 | read |
| P-363 | Z1, Z2 CG0603MLC-05E | L 1.60, W 0.80, A 0.45 mm | `references/parts/Bourns-CG0402-0603MLC.pdf` p. 2 | read |
| P-364 | Typical bodies | 0603 capacitors 1.6 × 0.8 × 0.8 mm, resistors × 0.45 mm; 0805 parts 2.0 × 1.25 × 0.85 mm, LEDs × 0.8 mm; ICSP headers: 2.54 mm insulator, posts 5.84 mm above it; board 1.6 mm | EIA sizes and common practice; no maker named by Arduino | typical |
| P-365 | D1 "M7", SMB | 4.3 × 3.6 × 2.2 mm | JEDEC DO-214AA, from general knowledge; no maker named | typical |
| P-366 | RESET switch TS42031-160R-TR-7260 | outline 5.7 × 4.0 mm from Arduino's footprint; height 2.5 mm | no maker's drawing found (Arduino forum, 2018: not stocked by major distributors) | typical; to be measured |
| P-367 | Female headers "8x1F-H8.5" and the like | 8.51 mm high, 2.41 mm wide, 2.54 × n + 0.51 mm long | `references/parts/Samtec-SSW-SSQ-F-226.pdf` (page F-226) | read |
| P-368 | The board's own geometry for the Bench | parts, pads with their nets, top copper, vias, silkscreen | `UNO-TH_Rev3e.brd` through `tools/bench_data.py` (`web/src/bench_data.js`) | generated |
| P-321 | Optiboot's order of work in PROG_PAGE | in the RWW section the page erase is started before the data are read ("While that is going on, read in page contents"); the page write follows the command terminator | `bootloaders/optiboot/optiboot.c` lines 376–402 | read; confirmed by T5's timing |

## Circuit Lab parts (Phase 4)

Files are in `references/parts/`.

| ID | Fact | Value | Source and location | Checked |
|---|---|---|---|---|
| P-369 | The pins' output curves | straight lines 0–20 mA at 25 °C: VOL 0.47 V at 20 mA, VOH 4.48 V at 20 mA, VCC 5 V | DS Figures 31-353 and 31-355 (pp. 513–514) | read from the graphs |
| P-370 | BusBoard breadboards | phosphor bronze clips, nickel plated; 50,000 insertions; 36 V, 2 A; 21–26 AWG (0.4–0.7 mm); BB400: 60 columns of 5 in the circuit area and 4 rails; no contact resistance given | `BusBoard-BB400.pdf` (BPS-DAT-(BB300+BB400)-0001 Rev 5) pp. 1–3 | read |
| P-371 | WP7113ID, high-efficiency red | VF 1.9 V typ, 2.3 max at 10 mA; IR 10 µA max at 5 V; PD 75 mW; IF 30 mA; IFP 160 mA; I–V curve p. 3 | `Kingbright-WP7113ID.pdf` (DSAF0012, V.14A, 2026-01-08) | read; curve parsed (`tools/led_fit.py`) |
| P-372 | WP7113GD, green | VF 2.0 typ, 2.4 max at 10 mA; PD 62.5 mW; IF 25 mA; IFP 140 mA | `Kingbright-WP7113GD.pdf` (DSAE9335, V.12B, 2019-04-02) | read; curve parsed |
| P-373 | WP7113YD, yellow | VF 1.95 typ, 2.4 max at 10 mA; PD 75 mW; IF 30 mA; IFP 140 mA | `Kingbright-WP7113YD.pdf` (DSAF2448, V.11B, 2026-01-08) | read; curve parsed |
| P-374 | WP7113QBC/D, blue | VF 3.3 typ, 4.0 max at 20 mA; IR 50 µA max; PD 120 mW; IF 30 mA; IFP 150 mA | `Kingbright-WP7113QBC-D.pdf` (DSAG3481, V.18B, 2025-03-26) | read; curve parsed |
| P-375 | WP7113QWC/D, white | VF 3.3 typ, 4.0 max at 20 mA; PD 120 mW; IF 30 mA; IFP 150 mA | `Kingbright-WP7113QWC-D.pdf` (DSAI6407, V.6B, 2023-10-09) | read; curve parsed |
| P-376 | Yageo CFR-25 | 1/4 W at 70 °C; 250 V maximum working voltage; E24, 1 Ω–10 MΩ; ±5 % (J) | `Yageo-CFR.pdf` (V.2, 2023-09-27) p. 4 | read |
| P-377 | Omron B3F | contact resistance printed "100 MΩ max." (read as 100 mΩ, SPEC 8.36); insulation 100 MΩ min.; bounce 5 ms max.; 1–50 mA at 5–24 V DC | `Omron-B3F.pdf` p. 4 | read |
| P-378 | Bourns PTV09 | 1 kΩ–1 MΩ, ±20 %; residual 500 Ω or ±1 % max.; 0.05 W; 20 V DC; mechanical angle 280° | `Bourns-PTV09.pdf` p. 1 | read |
| P-379 | Bourns 3362 | ±10 %; absolute minimum resistance 1 % or 2 Ω, whichever is greater; contact resistance variation 1 % or 3 Ω; 0.5 W at 70 °C; 240° adjustment | `Bourns-3362.pdf` (REV. 03/25) p. 1 | read |
| P-380 | Vishay K series | X7R 100 pF–1 µF and C0G 10 pF–10 nF at 50 V; ±5/10/20 %; insulation resistance 100 GΩ or 1000 ΩF, whichever is less; DF X7R 2.5 % max. | `Vishay-K-Series.pdf` (doc. 45171, rev. 05-Sep-2025) p. 1 | read |
| P-381 | Nichicon UVR | ±20 % at 120 Hz; leakage after 2 minutes 0.01 CV µA (6.3–100 V); tan δ 0.28, 0.24, 0.20, 0.16, 0.14, 0.12, 0.10, 0.08 at 6.3–100 V, +0.02 per 1000 µF above 1000 µF | `Nichicon-UVR.pdf` (CAT.8100M) p. 1 | read |
| P-383 | BusBoard BB830 | 830 tie points: 630 in the IC area and four 50-point power rails; phosphor bronze contacts, plated nickel; white ABS; no current, voltage or contact-resistance figure | `BusBoard-BB830-KIT.pdf` (BPS-DAT-(BB830-KIT)-0001 Rev 1) p. 1 | read |
| P-382 | 22 AWG copper | 0.6438 mm (AWG rule d = 0.127 mm × 92^((36 − n)/39)); 1.7241 × 10⁻⁸ Ω m (IACS annealed copper): 52.97 mΩ/m | standard definitions, from general knowledge | computed |

## Circuit Lab parts, Phase 5a

Files are in `references/parts/`. "Read by eye" means points read from the figure drawn at 250-300 dpi, listed in `tools/part_fit.py`.

| ID | Fact | Value | Source and location | Checked |
|---|---|---|---|---|
| P-384 | WP154A4SUREQBFZGC, RGB common cathode | pins 1 R, 2 common, 3 B, 4 G; VF 1.9 / 3.3 / 3.3 V typ. at 20 mA (R, B, G); IF 30 / 30 / 25 mA; IFP 200 / 150 / 150 mA; PD 75 / 120 / 102.5 mW; VR 5 V; I-V curves p. 3 | `Kingbright-WP154A4SUREQBFZGC.pdf` (DSAJ8687, V.11A, 2025-03-25) | read; curves parsed (`tools/rgb_fit.py`) |
| P-385 | WP154A4SEJ3VBDZGC/CA, RGB common anode | same pins; VF 2.2 / 3.3 / 3.3 V typ.; IFP 150 / 100 / 150 mA; PD 84 / 120 / 102.5 mW | `Kingbright-WP154A4SEJ3VBDZGC-CA.pdf` (DSAO0224, V.5A, 2024-08-29) | read; curves parsed |
| P-386 | 1N4148 | VRRM 100 V; IO 200 mA; IF 300 mA; IFRM 400 mA; PD 500 mW; VF curves Figs. 3-5 | `onsemi-1N914-1N4148.pdf` (1N914/D Rev. 6, 2024-09) pp. 2-3 | read; curves read by eye |
| P-387 | 1N4007 | VRRM 1000 V; IO 1 A; IFSM 30 A; vF 0.93 typ., 1.1 max. at 1 A; IR 0.05 typ., 10 µA max.; Fig. 1 | `onsemi-1N4001-1N4007.pdf` (1N4001/D Rev. 18, 2024-06) pp. 2-3 | read; curve read by eye |
| P-388 | 1N5231B | VZ 5.1 V typ. (4.845-5.355) at IZT 20 mA; ZZT 17 Ohm; ZZK 1600 Ohm at 0.25 mA; IR 5 (µA, printed mA) at 2 V; VF 1.2 V max. at 200 mA; PD 500 mW | `onsemi-1N5221B-series.pdf` (1N5221B/D Rev. 5, 2023-11) p. 2 | read; SPEC 8.45 |
| P-389 | BC547B | VCEO 45 V, VCBO 50, VEBO 6; IC 100 mA; PD 625 mW; hFE typ. 290 at 2 mA, 180 at 100 mA, 150 at "10 mA" (10 µA); Figs. 1-2; pins C B E (style 17) | `onsemi-BC546-BC547.pdf` (BC546/D Rev. 8, 2021-08) pp. 1-3 | read; curves read by eye; SPEC 8.44 |
| P-390 | P2N2222A | VCEO 40 V, VEBO 6; IC 600 mA; PD 625 mW; Figs. 3 and 11; pins C B E (style 17) | `onsemi-P2N2222A.pdf` (P2N2222A/D Rev. 7, 2013-01) pp. 1-5 | read; curves read by eye |
| P-391 | 2N3906 | VCEO 40 V, VEBO 5; IC 200 mA; PD 625 mW; Figs. 9, 10, 13, 15; pins E B C (style 1) | `onsemi-2N3906.pdf` (2N3906/D Rev. 4, 2010-02) pp. 1, 5-6, 9 | read; curves read by eye |
| P-392 | 2N7000 | VDSS 60 V; VGS ±20 V; ID 200 mA (500 pulsed); PD 350 mW; VGS(th) 0.8-3.0 V; rDS(on) 5 Ohm max. at 10 V, 6 at 4.5 V; Figs. 1-2; pins S G D (style 22) | `onsemi-2N7000.pdf` (2N7000/D Rev. 8, 2011-04) pp. 2-3 | read; curves read by eye |
| P-393 | IRLZ44NPbF | VDSS 55 V; VGS ±16 V; RDS(on) 22 / 25 / 35 mOhm max. at 10 / 5 / 4 V; VGS(th) 1-2 V; VSD 1.3 V max. at 25 A; RthJA 62 °C/W; Figs. 1 and 3; pins G D S | `Infineon-IRLZ44NPbF.pdf` (Rev. 2.1) pp. 1-3 | read; curves read by eye |
| P-394 | CEM-1205-IC, active buzzer | 5.0 V rated, 3.0-6.0 V; 30 mA max.; 2250-2550 Hz; 92 dBA typ. at 10 cm; voltage-current and voltage-SPL curves p. 2 | `SameSky-CEM-1205-IC.pdf` (04/23/2021) pp. 1-2 | read; curves read by eye |
| P-395 | CEM-1206S, passive buzzer | 5 V0-p rated, 3-8 V0-p; 45 mA max. at 5 V, 2400 Hz square, half duty; coil 40 / 47 / 54 Ohm; frequency response p. 2 | `SameSky-CEM-1206S.pdf` (02/11/2025) pp. 1-2 | read; curve read by eye (SPEC 8.47) |
| P-396 | NTCLE100E3103 | R25 10 kOhm; B25/85 3977 K ±0.75 %; material 9: A -14.6337, B 4791.842, C -115334, D -3.730535e6; 7 mW/K; 500 mW at 55 °C; table of R(T) | `Vishay-NTCLE100E3.pdf` (doc. 29049) pp. 1, 7, 13 | read; law checked against the table (T40) |
| P-397 | LM35 | 10 mV/°C; 56 µA quiescent at 5 V; load regulation 0.4 mV/mA typ.; output current 10 mA abs. max.; 4-30 V; minimum temperature for rate accuracy 1.5 °C typ. | `TI-LM35.pdf` (SNIS159H, 2017-12) §6.1, 6.7 | read |
| P-398 | SRD-05VDC-SL-C | coil 70 Ohm ±10 %, 71.4 mA, 0.36 W; pull-in 75 % max., drop-out 10 % min., 120 % max.; contacts 100 mOhm max.; form C 7 A 28 V DC; operate 10 ms max., release 5 ms max.; reference graph: 6.8 and 2.85 ms at 0.36 W | `Songle-SRD-05VDC-SL-C.pdf` pp. 1-2 | read; graph read by eye (D66) |

## Circuit Lab parts, Phase 5b

Files are in `references/parts/` unless a web address is given. P-401 is taken (avr8js, below); this section skips it.

| ID | Fact | Value | Source and location | Checked |
|---|---|---|---|---|
| P-399 | SG90 servo | 60° in 0.1 s at 4.8 V; 5 V. Two versions of TowerPro's sheet: 1 / 1.5 / 2 ms for -90 / 0 / +90°; and about 0.5 / 1.45 / 2.4 ms. Dead band 10 µs in one, 1 µs in the other | `SG90-Soldered.pdf` p. 1 (speed only); https://tams.informatik.uni-hamburg.de/lehre/2023ss/vorlesung/es/doc/sg90.pdf (1-2 ms); https://wiki.cis.iwate-u.ac.jp/~toy/EXP/hardware/SG90.pdf and https://www.brain.rcast.u-tokyo.ac.jp/aad/wp-content/uploads/2024/12/SG90_a.pdf (0.5-2.4 ms) | read; SPEC 8.51 |
| P-400 | HC-SR04 | 5 V, 15 mA; trigger 10 µs; 8 cycles of 40 kHz; echo width = the flight there and back; 2 cm-4 m; uS / 58 = cm | `HC-SR04.pdf` (Elecfreaks guide) pp. 1-2 | read |
| P-402 | HC-SR501 | 5-20 V; "Power Consumption: 65mA" (read as µA); output 3.3 V / 0 V; delay "0.3 ~ 5 mins", "5 seconds to 5 minutes", "about 3 seconds to five minutes"; lock "0.2sec", and in its text about 3 s blind after the delay; L single, H repeatable | `HC-SR501.pdf` (Handsontec) pp. 1, 3-5 | read; SPEC 8.52 |
| P-403 | BISS0001 | retriggerable and non-retriggerable modes; output current 10 mA at 5 V | `BISS0001.pdf` pp. 1-3 | read |
| P-404 | DS18B20 | reset 480 µs min.; presence 60-240 µs after 15-60 µs; write slot sampled 15-60 µs; read 0 valid 15 µs; conversion 93.75 / 187.5 / 375 / 750 ms max. at 9-12 bits; sinks 4 mA; power-up 85 °C (0550h); ROM and function commands; CRC X⁸+X⁵+X⁴+1 | `ADI-DS18B20.pdf` (19-7487 Rev 6) pp. 2-3, 6-10, 15 | read |
| P-405 | DHT11 | start low 18 ms min.; answer 80 + 80 µs; bits 50 µs low, 26-28 µs (0) or 70 µs (1) high; 20-90 %RH, 0-50 °C | `DHT11.pdf` (translated, OSEPP) pp. 4, 6-9 | read |
| P-406 | DHT22 / AM2302 | start low 1 ms; the same bit timing; 0-100 %RH, -40-80 °C, tenths; every 2 s at most; its worked example in 16-bit tenths with a sign bit | `Aosong-DHT22.pdf` pp. 2, 4-7 | read; SPEC 8.54 |
| P-407 | PEC11R-4220F-S0024 | 24 pulses and detents a turn; both contacts open at a detent; quadrature table (A leads clockwise); bounce 2.0 ms max. at 15 RPM; 10 mA at 5 V; switch 100 mΩ | `Bourns-PEC11R.pdf` (REV. 04/26) pp. 1, 3 | read |
| P-408 | L293D | VOH = VCC2 - 1.4 V typ. (-1.8 max.) and VOL 1.2 V typ. (1.8 max.) at 0.6 A; clamp diodes; VIL 1.5 V max., VIH 2.3 V min.; ICC1 and ICC2 by state | `TI-L293D.pdf` (SLRS008D) pp. 1, 5 | read |
| P-409 | L298 | source drop 1.35 V typ. at 1 A, 2.0 V at 2 A; sink 1.2 V at 1 A, 1.7 V at 2 A; inputs low 1.5 V, high 2.3 V; quiescent VS and VSS currents by state; external diodes required | `ST-L298.pdf` (DS0218 Rev 5) pp. 3, 5, 13 | read |
| P-410 | ULN2003A | 2.7 kΩ input, 7.2 kΩ and 3 kΩ base-emitter resistors (schematic); VCE(sat) 0.9 V typ., 1.1 V max. at 100 mA; clamp VF 1.7 V typ. at 350 mA | `TI-ULN2003A.pdf` (SLRS027T) pp. 1-2, 5-8 | read |
| P-411 | Mabuchi FA-130RA-18100 | 1.5-3.0 V, nominal 3 V; no load 12 300 r/min, 0.15 A; maximum efficiency 9710 r/min, 0.56 A, 0.74 mN m; stall 3.53 mN m, 2.10 A | https://forums.parallax.com/uploads/attachments/53807/56129.pdf (Mabuchi's sheet, as hosted by Parallax) | read; SPEC 8.56 |
| P-412 | 28BYJ-48 | 5 V; four phases; 50 Ω per phase; gear 1:64 (stride angle 5.625° / 64); in-traction > 600 Hz, out-traction > 1000 Hz | `28BYJ-48.pdf` (Kiatronics) p. 1 | read |
| P-413 | The libraries | Servo 1.3.0, Stepper 1.1.3 (Arduino), OneWire 2.3.8 (Paul Stoffregen), DallasTemperature 4.0.6 (Miles Burton), DHT sensor library 1.4.7 and Adafruit Unified Sensor 1.1.15 (Adafruit): their release tags; each one's licence file | `vendor/libraries/VERSIONS.txt` and the libraries' own files | read; SPEC 9 |

## avr8js (used only as a comparison in test T1)

| ID | Fact | Value | Location | Checked |
|---|---|---|---|---|
| P-401 | Version and faults | avr8js 0.20.1 (npm), MIT licence; five faults corrected for the test, each against the ISA | `package.json`; `dist/cjs/cpu/instruction.js`; corrections in `tests/avr8js_corrections.py` | read; SPEC 8.15 |
