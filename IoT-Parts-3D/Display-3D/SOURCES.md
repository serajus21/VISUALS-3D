# Display-3D: sources

Every figure in the model carries a badge: **Standard** (datasheet, specification, library source
or textbook physics), **Typical** (measured or reported for typical modules), **Illustrative**
(simplified or not published, drawn plausibly). This file lists where each comes from. It grows
with each build step.

## Step 1: the circuit and the I2C bus

| Claim | Badge | Source |
|---|---|---|
| I2C: START/STOP conditions, address + R/W, ACK after each byte, MSB first, SDA stable while SCL high | Standard | NXP UM10204, *I2C-bus specification and user manual* |
| PCF8574: 100 kHz max, 2.5–6 V, address 0100 A2 A1 A0, quasi-bidirectional pins (~100 µA weak pull-up), 25 mA sink, all pins high at power-on | Standard | TI PCF8574 datasheet SCPS068: https://www.ti.com/lit/gpn/pcf8574 |
| Backpack bit map P0 RS, P1 R/W, P2 E, P3 backlight, P4–P7 D4–D7 | Standard | LiquidCrystal_I2C.h (`Rs 0x01`, `Rw 0x02`, `En 0x04`, `LCD_BACKLIGHT 0x08`): https://github.com/johnrickman/LiquidCrystal_I2C |
| LiquidCrystal_I2C: each nibble = 3 separate messages (value, value\|E, value&~E), so 6 messages per character | Standard | same library, `write4bits()`, `expanderWrite()`, `pulseEnable()` |
| LiquidCrystal_PCF8574: one message per character; per nibble data\|E then data, so 4 bytes | Standard | https://github.com/mathertel/LiquidCrystal_PCF8574, `_send()`, `_writeNibble()` |
| HD44780: DDRAM 80 bytes, row 2 at 0x40, 4-bit mode high nibble first, data latched on falling edge of E, 37 µs per instruction, CGROM 208 + 32 patterns, CGRAM 64 bytes | Standard | Hitachi HD44780U datasheet: https://hamblen.ece.gatech.edu/UP3/HD44780u.pdf |
| 16 × 2 module 80.0 × 36.0 mm, ST7066U, STN blue, 1/16 duty, 1/5 bias, side-lit LED | Standard | Elecrow LCD1602 datasheet: https://www.elecrow.com/download/LCD1602.pdf |
| STN negative blue transmissive; white LED backlight 3.4–3.6 V, 32–40 mA | Standard | DM-LCD1602-426 datasheet: https://cdn.shopify.com/s/files/1/0264/7629/files/DM-LCD1602-426_Datasheet.pdf |
| Character ≈ 2.95 × 5.55 mm, dot 0.55 mm | Typical | Vishay LCD-016N002 (a smaller 1602): https://www.vishay.com/docs/37400/lcd016n002v2.pdf; to be confirmed for 80 × 36 mm in step 2 |
| Bezel window 64.5 × 16 mm; blob positions; backpack size ≈ 41.5 × 19 mm | Typical | common module photographs; to be measured in step 2 |
| SH1106: 132 × 64-bit RAM in 8 pages, commands B0–B7 page, 00–0F / 10–1F column, I2C address 0111100/0111101 (0x3C/0x3D), 400 kHz, control byte Co + D/C | Standard | Sino Wealth SH1106 datasheet: https://ssd1306.readthedocs.io/en/1.5.0/_downloads/SH1106.pdf |
| Control byte values 0x00 (commands) and 0x40 (data); bit 0 of a RAM byte is the top pixel of the page | Standard (same layout as SSD1306; the SH1106 text describes Co and D/C, the bit positions are read from its figure) | SH1106 datasheet, I2C section |
| 128-column panel shows RAM columns 2–129 | Typical | widely reported for SH1106 modules (U8g2 and Adafruit SH110x drivers use offset 2) |
| 1.3" panel: PMOLED, active area 29.42 × 14.7 mm, panel 34.5 × 23.0 × 1.4 mm, ≈ 23 mA all on, 100 cd/m², 10 000 h | Standard | DM-OLED13-627 datasheet: https://cdn.shopify.com/s/files/1/0264/7629/files/DM-OLED13-627_Datasheet.pdf |
| OLED board: 3.3 V regulator, 4.7 kΩ pull-ups, address 0x78/0x7A (8-bit form) | Typical | Silicon Chip, "Using Electronic Modules: 1.3-inch monochrome OLED" (2024) |
| OLED board 35.4 × 33.5 mm | Typical | sellers' drawings; to be measured |
| Uno R3: SDA/SCL sockets joined to A4/A5 (PC4/PC5); header positions | Standard | Arduino Uno R3 reference design and pinout |
| Wire.begin() enables the internal pull-ups; ATmega328P pull-ups 20–50 kΩ | Standard | Arduino AVR core `twi.c`; ATmega328P datasheet, DC characteristics |
| Wire's default clock 100 kHz | Standard | Arduino AVR core `twi.h` (TWI_FREQ 100000L) |
| I2C invented by Philips, 1982 | Standard | NXP UM10204, introduction |
| 5 × 7 font | Illustrative | the widely used public 5 × 7 ASCII font; close to, not a copy of, the HD44780 ROM A00 |

## Steps 2 and 3: the LCD module, electronics, dot matrix, liquid-crystal cell and molecule

| Claim | Badge | Source |
|---|---|---|
| 80 × 36 mm module: viewing area 64.5 × 16.4 mm, character 3.00 × 5.23 mm, dot 0.56 × 0.61 mm, VDD − V0 ≈ 4.5 V at 25 °C | Standard (for the GDM1602K; Typical for your clone) | Xiamen Ocular GDM1602K datasheet: https://cdn.sparkfun.com/assets/5/7/d/0/3/GDM1602K.pdf |
| Character and line pitch (3.55 mm, 5.94 mm) | Typical | derived from the GDM1602K viewing area and character size |
| COB construction: dies under epoxy blobs; glass joined to the board by elastomeric (zebra) connectors, pins or heat-seal | Typical | Focus LCDs, "The anatomy of a COB character LCD": https://focuslcds.com/journals/the-anatomy-of-a-cob-character-lcd/ |
| Zebra strips used in YOUR module | not confirmed | no teardown found; drawn as Typical |
| Light guide with reflector and diffuser, side-lit LEDs | Typical (side-lit: Standard, Elecrow datasheet) | Elecrow LCD1602 datasheet (above); general backlight practice |
| HD44780 block diagram (I/O buffer, IR, DR, AC, DDRAM, CGROM, CGRAM, oscillator, divider, 16 COM + 40 SEG), 40-output extension driver, frame ≈ 84 Hz at 270 kHz and 1/16 duty, 37 µs and 1.52 ms instruction times | Standard | Hitachi HD44780U datasheet (above) |
| Follow-0x41 byte order 0x4D, 0x49, 0x1D, 0x19 | Standard | LiquidCrystal_PCF8574 `_writeNibble()` (above) |
| rms ON/OFF voltages and the best ratio √((√N+1)/(√N−1)) = 1.291 for N = 16 | Standard | P. Alt and P. Pleshko, "Scanning limitations of liquid-crystal displays", IEEE Trans. Electron Devices ED-21, 146 (1974) |
| Which plate carries rows and which columns | Illustrative | not published for these modules |
| Liquid-crystal threshold 1.18–1.40 V rms, TN curve 1.0–2.6 V | Illustrative | chosen so the datasheet's 4.5 V gives good contrast |
| Twisted nematic cell, Mauguin waveguiding, crossed polarizers | Standard | M. Schadt and W. Helfrich, Appl. Phys. Lett. 18, 127 (1971) |
| STN 180–270°, birefringence colours, blue negative mode | Standard (principle); Illustrative (the model's optics) | T. Scheffer and J. Nehring, Appl. Phys. Lett. 45, 1021 (1984); Kent State notes: https://www.personal.kent.edu/~mgu/LCD/stn.htm |
| Cell gap ≈ 6 µm; glass ≈ 0.7 mm; polarizer ≈ 0.2 mm; ITO and polyimide ≈ 0.1 µm; pre-tilt a few degrees | Typical | general LCD manufacturing practice |
| AC drive because DC degrades the cell | Standard | HD44780U datasheet (frame inversion, M signal); textbook |
| 5CB, C18H19N, Gray's group at Hull, 1972 (published 1973); crystal → nematic 22.5 °C, nematic → isotropic 35.0 °C; n∥ ≈ 1.71, n⊥ ≈ 1.53 | Standard | G. W. Gray, K. J. Harrison, J. A. Nash, Electronics Letters 9, 130 (1973); summary: https://en.wikipedia.org/wiki/4-Cyano-4%27-pentylbiphenyl |
| Order parameter S = ⟨(3cos²θ − 1)/2⟩, nematics about 0.3–0.7 | Standard (definition); Illustrative (values shown) | textbook (de Gennes and Prost, *The Physics of Liquid Crystals*) |
| Alignment in an AC field from positive dielectric anisotropy (torque ∝ E²), not from flipping permanent dipoles | Standard | textbook continuum theory of nematics |
| Bond lengths (aromatic C–C 1.39 Å, C≡N 1.16 Å, C–C 1.53 Å, C–H ≈ 1.09 Å); ring twist and tail shape | Standard; Illustrative | standard bond-length tables |
| Your module's actual liquid-crystal mixture | Illustrative | not published; 5CB stands for the family |

## Step 4: the OLED module, SH1106, passive matrix, organic stack and molecule

| Claim | Badge | Source |
|---|---|---|
| Panel 34.5 × 23.0 × 1.4 mm, active area 29.42 × 14.7 mm, PMOLED, ≈ 23 mA all on, 100 cd/m², 10 000 h | Standard | DM-OLED13-627 datasheet (above) |
| Split of the 1.4 mm into substrate and cap; desiccant; UV epoxy seal; bottom emission | Typical | general PMOLED construction; DisplayModule, "How PMOLED works": https://www.displaymodule.com/blogs/knowledge/how-pmoled-works-structure-driving-method-pixel-control |
| Controller as chip on glass with folded FPC | Typical | module photographs; Silicon Chip 2024 (above) |
| Board regulator and 4.7 kΩ pull-ups | Typical | Silicon Chip 2024 (above) |
| Which board capacitors serve the DC-DC converter | Illustrative | not documented |
| SH1106 blocks; control byte Co and D/C; commands B0–B7, 00–0F, 10–1F, 81 (contrast), AD/8B (DC-DC on), 30–33 (pump 6.4/7.4/8.0/9.0 V); 132 SEG current sources up to 200 µA, 256 steps; 64 COM; 132 × 64 RAM | Standard | SH1106 datasheet (above) |
| Frame rate ≈ 104 Hz by default | Typical | derived from the datasheet's default clock settings; sellers quote similar |
| Average panel current = lit × I_seg ÷ 64; all on at 200 µA gives 25.6 mA | Standard (arithmetic) | from the SH1106 maximum segment current and 1/64 duty |
| Contrast value to current drawn linear | Illustrative | simplification |
| Cathode separator (overhanging) ribs split the aluminium into rows | Typical | standard PMOLED patterning practice (DisplayModule, above) |
| Layer thicknesses (ITO 100, HIL 10–20, HTL 40–60, EML 20–40 with 1–5 % dye, LiF ≈ 1, Al 100–200 nm) | Typical | general OLED device practice |
| Energy levels: ITO 4.7 eV; NPB HOMO 5.4 / LUMO 2.4; Alq3 HOMO 5.7 / LUMO 3.0; Al 4.2 eV | Typical | commonly quoted literature values; measurements vary by ±0.2 eV |
| LiF/Al cathode improves electron injection | Standard | L. S. Hung, C. W. Tang, M. G. Mason, Appl. Phys. Lett. 70, 152 (1997) |
| Current-voltage curve of the model | Illustrative | shape only (exponential above ≈ 2.6 V) |
| Your panel's materials (white emitters) | Illustrative | not published |
| First efficient OLED: ITO / diamine / Alq3 / Mg:Ag, > 1 000 cd/m² under 10 V | Standard | C. W. Tang, S. A. VanSlyke, Appl. Phys. Lett. 51, 913 (1987): https://ui.adsabs.harvard.edu/abs/1987ApPhL..51..913T/abstract |
| Alq3 = Al(C9H6NO)3, 459.4 g/mol, mer isomer usual; emission ≈ 520 nm | Standard | standard chemical data |
| Alq3 bond lengths and shape in the model | Illustrative | built from regular hexagons and typical bond lengths |
| HOMO on the phenoxide ring, LUMO on the pyridyl ring | Typical | A. Curioni, M. Boero, W. Andreoni, Chem. Phys. Lett. 294, 263 (1998) |
| Spin statistics: 1 singlet to 3 triplets, so ≤ 25 % for simple fluorescent emitters | Standard | textbook |
| Phosphorescent emitters harvest triplets | Standard | M. A. Baldo et al., Nature 395, 151 (1998) |

## Step 5: journeys, compare, history, space notes, bench sketches

| Claim | Badge | Source |
|---|---|---|
| Reinitzer 1888 (cholesteryl benzoate, 145.5 and 178.5 °C); Lehmann named "liquid crystals" | Standard | history of liquid crystals (e.g. Kent State LCI notes, above) |
| RCA: Williams 1962, Heilmeier, first LCDs announced 1968 (dynamic scattering) | Standard | as above |
| Twisted nematic, Schadt and Helfrich 1971; Fergason in the USA | Standard | Appl. Phys. Lett. 18, 127 (1971) |
| Gray's cyanobiphenyls, 1973, MoD funding | Standard | Electronics Letters 9, 130 (1973) |
| Sharp EL-805, 1973, first pocket calculator with an LCD | Standard | Computer History Museum: https://www.computerhistory.org/revolution/calculators/1/63/262 |
| HD44780 developed by Hitachi in the 1980s | Standard | https://en.wikipedia.org/wiki/Hitachi_HD44780_LCD_controller |
| Supertwist, Scheffer and Nehring 1984 | Standard | Appl. Phys. Lett. 45, 1021 (1984) |
| Pope, organic electroluminescence in anthracene, 1963 | Standard | M. Pope, H. Kallmann, P. Magnante, J. Chem. Phys. 38, 2042 (1963) |
| First commercial OLED: Pioneer car stereo, 1997 | Typical | widely reported; not checked against a primary source |
| Compare: LCD backlight 32–40 mA; OLED ≈ 23 mA all on; LCD response 300–400 ms | Standard | datasheets above |
| Sunlight readability and wear comparison | Typical | general display engineering |
| Space notes: liquid-crystal viscosity rises in cold; single-event upsets flip RAM bits; vacuum removes convection; UV and heat speed OLED ageing | Standard (physics); the habit of rewriting display memory is my inference | background knowledge, marked in the panel |
| Sketch command values (SH1106 init, HD44780 4-bit reset sequence) | Standard | SH1106 and HD44780U datasheets; sketches checked by reading only, not compiled |
