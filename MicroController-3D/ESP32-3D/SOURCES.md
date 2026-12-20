# ESP32-3D: sources

Badges used in the explorer: **Standard** (Espressif datasheet, technical reference manual, ESP-IDF or
esptool documentation, official schematic, a published specification), **Typical** (measured or
photographed independently), **Illustrative** (not published, or simplified on purpose).

## Espressif documents (Standard)
- ESP32 Series Datasheet (documentation.espressif.com/esp32_datasheet_en.pdf): 2 × Xtensa LX6 up to
  240 MHz; CoreMark 539.98 (one core) / 1079.96 (two); ROM 448 KB; SRAM 520 KB; RTC 8 KB fast + 8 KB slow;
  eFuse 1024 bits; memory map (ROM0 0x4000_0000, ROM1 0x3FF9_0000, SRAM0 0x4007_0000, SRAM1 0x3FFE_0000 and
  0x400A_0000, SRAM2 0x3FFA_E000, RTC FAST 0x3FF8_0000 and 0x400C_0000, RTC SLOW 0x5000_0000, external flash
  0x3F40_0000, external RAM 0x3F80_0000); 34 GPIO; 2 × 12-bit SAR ADC, 18 channels; 2 × 8-bit DAC; 10 touch;
  3 UART, 4 SPI, 2 I²C, 2 I²S; LEDC 16 channels; RMT 8; MCPWM; PCNT; TWAI; Ethernet MAC; Wi-Fi 802.11 b/g/n
  up to 150 Mbit/s, TX up to 20.5 dBm, sensitivity −98 dBm (11b 1 Mbit/s), −73 dBm (HT20 MCS7); Bluetooth 4.2
  BR/EDR + LE; QFN 5 × 5 and 6 × 6 packages; power modes (TX ≈ 240 mA, RX 95–100 mA, modem-sleep 20–68 mA,
  light-sleep 0.8 mA, deep-sleep 150 µA ULP / 10 µA RTC timer, hibernation 5 µA, power-off 1 µA);
  "TSMC low-power 40 nm"; supply 2.3–3.6 V. QFN-48 pin layout.
- ESP32-WROOM-32 Datasheet v3.8 (NRND): 18.00 × 25.50 × 3.10 mm; ESP32-D0WDQ6; 4 MB SPI flash; 40 MHz ± 10 ppm
  crystal; PCB antenna; 38 pins and their order; 3.0–3.6 V; strapping pins; TX power figures.
- ESP32 Technical Reference Manual: ULP coprocessor (R0–R3, 8 MHz RTC_FAST_CLK, RTC slow memory);
  GPIO matrix and IO MUX; LEDC; touch sensor principle; SRAM1 aliasing.
- ESP32-DevKitC V4 Getting Started Guide (ESP-IDF docs): components, header J1/J3 pin lists, three
  exclusive power options, GPIO6–11 warning, GPIO16/17 note.
- ESP32-DevKitC V4 schematic (dl.espressif.com/dl/schematics/esp32_devkitc_v4_sch.pdf): CP2102N-A02-GQFN28,
  AMS1117-3.3, SS8050 × 2 (auto-program DTR/RTS → EN/IO0), red LED with 2 kΩ, BAT760 diode, LESD5D5.0 ESD.
- esptool documentation, "Boot Mode Selection": DTR/RTS wiring and the two-transistor circuit, GPIO0 / GPIO2 /
  MTDI / MTDO strapping, 1–10 µF on EN, boot messages (rst:0x1, boot:0x3 DOWNLOAD_BOOT).
- ESP-IDF GPIO docs (ESP32): input-only GPIO34–39, strapping pins, RTC GPIOs, ADC2 unavailable with Wi-Fi.
- ESP-IDF LEDC docs (ESP32): 8 high-speed + 8 low-speed channels, 4 timers per group, APB 80 MHz / REF_TICK
  1 MHz / RC_FAST 8 MHz, 5 kHz allows 13 bits, hardware fade.
- ESP-IDF source, components/soc/esp32: gpio_reg.h (GPIO_OUT_REG +0x4, W1TS +0x8, W1TC +0xC, ENABLE +0x20,
  IN +0x3C, FUNC0_IN_SEL_CFG +0x130, FUNC0_OUT_SEL_CFG +0x530), reg_base.h (GPIO 0x3FF4_4000, IO MUX 0x3FF4_9000),
  gpio_sig_map.h (U0TXD 14, I2CEXT0_SCL 29, VSPID 65, LEDC_HS_SIG_OUT0 71, U2TXD 198, SIG_GPIO_OUT 256),
  io_mux_reg.h (IO_MUX_GPIO1 = +0x88, MCU_SEL bits 14:12, FUN_DRV bits 11:10).
- ESP-IDF ADC docs (v4.x): attenuation ranges 0 / 2.5 / 6 / 11 dB; reference 1.0–1.2 V between chips; eFuse calibration.
- Espressif milestones page: founded April 2008 (Shanghai); ESP8266EX May 2014; ESP32 September 2016;
  100 million chips December 2017; STAR Market IPO July 2019; 1 billion chips September 2023.

## Independent (Typical)
- Zeptobars, "Espressif ESP32" (2017): die 2960 × 2850 µm, TSMC 40 nm ULP.
- Board outline ≈ 54.4 × 27.9 mm and part positions: photographs of DevKitC V4 boards.
- Module internals (flash and crystal package sizes, positions under the can): teardown photographs.
- Arduino-esp32 default partition table (default.csv): nvs 0x9000, otadata 0xE000, app0 0x10000, app1 0x150000,
  spiffs 0x290000 (sizes vary with the core version).
- AMS1117 quiescent current ≈ 5 mA (manufacturer datasheet, typical value).

## Illustrative
- Die floorplan (block positions), the radio chain's arrangement, power-domain layout, unit blocks inside the core,
  the 40 nm transistor geometry, touch capacitances and counts, the module's antenna shape, copper routing.
- The register-window program in the core level (made up to show the mechanism; the mechanism itself is Standard,
  Xtensa ISA). The Xtensa instructions in the digitalWrite journey are representative, not from a specific compile.

## Background (not about the ESP32)
- Space notes: general knowledge of small-satellite practice (radiation effects, ECC, CAN, power budgets).
  Free-space loss figure computed: 20·log10(500 km) + 20·log10(2400 MHz) + 32.44 ≈ 154 dB.
