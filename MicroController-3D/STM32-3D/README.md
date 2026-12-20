# STM32-3D

An interactive 3D explorer of the **"Blue Pill" board and its STM32F103C8T6**: the board, the
LQFP48 package, the die, the Cortex-M3 core cycle by cycle, the memory map, the buses and
peripherals at register level, down to gates and transistors. Part of **MicroController-3D**;
same controls and accuracy badges as ArduinoUno-3D and the other explorers.

**Assumption:** the model is the common Blue Pill with a genuine ST STM32F103C8T6 and a micro-USB
socket. Blue Pills are made by many factories with small differences (regulator part, LED colours,
part positions), and many carry a clone chip (CKS32, CS32, GD32) instead; those differences are
noted where they matter.

## Run it (Fedora)

```bash
cd ~/Documents/VISUALS-3D/MicroController-3D/STM32-3D
./run.sh            # then open http://localhost:8202
./run.sh --phone    # also reachable from a phone on the same Wi-Fi
```

`run.sh` starts Python's built-in web server; browsers refuse to load JavaScript modules from
`file://` addresses, so a double-click on index.html will not work. Everything (three.js included)
is in this folder: no internet needed.

## Levels

| Level | What you can do |
|---|---|
| Board | PCB layers, every part, the chip turned 45°; acts: power paths (incl. the no-diode 5 V hazard), signal paths (USB + R10, SWD, BOOT0 serial bootloader, 8 MHz crystal, PC13 LED); PA9 / TX1 pin names |
| STM32F103 | LQFP48 opened (mould, lead frame, die, bond wires) beside the datasheet pinout; pin groups |
| Die | blocks of the F103 (layout Illustrative); the four buses into the bus matrix |
| Cortex-M3 | a real Thumb-2 program stepped cycle by cycle through the 3-stage pipeline; SysTick interrupt with automatic stacking; register watch |
| Memory map | the 4 GB address space; boot modes, bit-banding, the stack, decoding 0x4001_1010 |
| Peripherals | bus matrix, AHB, APB1/APB2; clock enables, DMA, a pin interrupt. Opens: |
| · Clock tree | 8 MHz HSI → HSE → PLL × 9 → 72 MHz, with RCC_CR, RCC_CFGR, FLASH_ACR values |
| · GPIO | PC13 from RCC enable and CRH to BSRR, ODR, the two output transistors and the LED |
| · Timer | TIM2 PWM (1 kHz and 50 Hz servo) with oscilloscope |
| · USART | one byte at 115,200 baud, bit by bit, with oscilloscope |
| · ADC | a 12-bit successive-approximation conversion, decision by decision |
| Gates | one bit of BSRR/ODR as gates and a D flip-flop |
| Transistor | CMOS inverter, flash cell, SRAM cell |

Header buttons: **➜ Light the LED** (from `GPIOC->BSRR = 1 << 29` to photons, 8 steps),
**➜ Reset to main()** (7 steps), **◎ Tour** (10 stops), **❦ History** (6 cards).

## Controls

Left-drag turns the view, right-drag pans, wheel zooms. Click a part to read about it;
double-click to go inside. Keys: E explode, F flip, X X-ray, S section, L labels,
P space notes, R reset, I / M / T inspect / move / rotate, O spin, Z full screen, V sound,
Backspace up a level.

See SOURCES.md for where every number comes from, and DESIGN.md for how it is built.
