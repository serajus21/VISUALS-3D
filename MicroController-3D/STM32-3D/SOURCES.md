# STM32-3D: sources

Badges in the explorer: **Standard** (datasheet, reference manual, specification),
**Typical** (measured or documented independently), **Illustrative** (not published; drawn plausibly).

## Standard
- ST, *STM32F103x8 / STM32F103xB datasheet*, DS5319 (Doc ID 13587 Rev 14, 2012):
  features (72 MHz, 1.25 DMIPS/MHz, 64/128 KB flash, 20 KB SRAM, 2.0-3.6 V, 2 × 12-bit 1 µs ADC,
  7-channel DMA, timers, 37 GPIO on LQFP48), LQFP48 pinout (figure 8) and package (7 × 7 mm, 0.5 mm pitch),
  memory map (figure 11), clock tree (figure 2: AHB/APB2 72 MHz, APB1 36 MHz, ADC 14 MHz),
  43 maskable interrupt channels and 16 priority levels, I/O current (25 mA abs. max, 150 mA total),
  ±8 mA / ±20 mA drive, PC13-PC15 limited to 3 mA and 2 MHz, flash wait states (0 / 1 / 2 above 24 / 48 MHz),
  run current (32.8 mA max at 72 MHz, peripherals off), Stop mode 14 µA typ, flash endurance 10 kcycles
  and retention 30 years at 85 °C after 1 kcycle.
- ST, *RM0008 reference manual*: register addresses and bit fields used (RCC_CR, RCC_CFGR, RCC_APB2ENR,
  FLASH_ACR, GPIOx_CRH/IDR/ODR/BSRR, TIM2_CR1/CCMR1/CNT/PSC/ARR/CCR1, USART1_SR/DR/BRR/CR1,
  ADC1_SR/CR2/DR), boot modes and the BOOT pin latch, bit-band formula, USARTDIV, timer clock × 2 rule.
- Arm, *Cortex-M3 Technical Reference Manual* and *ARMv7-M Architecture Reference Manual*: 3-stage pipeline,
  register set, exception entry (8 registers stacked, 12 cycles), EXC_RETURN 0xFFFF_FFF9, tail-chaining 6 cycles,
  instruction timings (cycle counts shown are Typical: flash wait states can add cycles).
- Machine code: the core-level program and SysTick handler were assembled with GNU as 2.42
  (binutils-arm-none-eabi) for `-mcpu=cortex-m3`; every encoding shown is the assembler's output.
- USB 2.0 specification: 1.5 kΩ D+ pull-up for full-speed devices; 48 MHz ± 0.25 %.

## Typical
- stm32-base.org, *STM32F103C8T6 Blue Pill*: board 23 × 53 mm, TX6211B regulator (300 mA), crystals,
  LED on PC13 (sink), header pin order, SWD header pinout, USB pins, the D+ resistor fault, no protection on +5V.
- deskthority.net wiki, *Blue Pill*: R10 10 kΩ / 4.7 kΩ fault, no VBUS diode, regulator weakness,
  Red Pill / Matrix naming, variants (RobotDyn, WeAct).
- Zeptobars, *STM32F100C4T6B* die shot (2012): 2.854 × 3.123 mm, used only for scale.
- Community reports (STM32duino, mecrisp-stellaris docs): many C8T6 parts contain 128 KB of usable flash.
- History: Acorn ARM1 (1985), ARM Ltd (1990), Thumb (1994), Thumb-2 (2003), Cortex-M3 (2004),
  Luminary Micro (2006), STM32F1 (2007), LeafLabs Maple (2010): widely documented; dates of the
  Blue Pill's appearance and nickname are community history.

## Illustrative
- Positions of parts on the Blue Pill (they vary by maker), copper routes, the R10 position.
- The die size (3.6 × 3.6 mm drawn; not published) and every block's position on the die.
- The gate arrangement of the BSRR bit (behaviour is Standard).
- Transistor proportions; the manufacturing process is not stated in the datasheet (often reported as 180 nm).

## Not modelled
- Clone chips (CKS32, CS32, GD32) and their differences; the factory USB bootloaders some boards ship with.
- A runnable simulator of the whole chip (the Uno explorer's Bench has no Cortex-M3 equivalent here).
