# Display-3D: Design (16×2 I2C LCD and 1.3-inch OLED first; more displays later)

Status: **approved 12 December 2026** (Dhaka time) with every recommendation in section 12. All five build steps done (12 December 2026). Not built as designed: the OLED stack's "magnifier slider" became a cut-short / true-thickness switch.
Date: 11 December 2026
Family: the second model in **IoT-Parts-3D**, after Diode-3D. Same look, controls,
accuracy badges, Tour, History and Space notes, so everything you learnt there carries
over. Port **8501**.

Mockups (examples of the look, not final art):
- `design/mockup-lcd-module.png`: the 16×2 I2C LCD exploded, with the **display
  drop-down** open in the header.
- `design/mockup-lcd-cell.png`: the centrepiece of the LCD: one dot of liquid crystal,
  polarizers and light, with a voltage slider (dot OFF beside dot ON).
- `design/mockup-oled-pixel.png`: the centrepiece of the OLED: one pixel's organic
  layer stack beside its energy diagram and the row-by-row scan of the 128×64 matrix.

---

## 1. Purpose, and four gentle corrections

You wire four pins (GND, VCC, SDA, SCL), call `lcd.print("Hello")` or
`display.drawPixel()`, and letters appear. This model opens both modules until you
can see the two quite different physical events that make an image:

> **An LCD makes no light at all. It is a grid of tiny light *valves*: a film of
> liquid crystal, a few micrometres thick, between two polarizing filters, twists the
> light from a lamp behind it, and a voltage untwists it to block the light.**
>
> **An OLED is a grid of tiny light *sources*: at each crossing of a row wire and a
> column wire, a film of organic molecules about a ten-thousandth of a millimetre
> thick glows when current flows through it, exactly as in the LED of Diode-3D, but
> made of carbon-based molecules instead of a crystal.**

If I may offer four corrections at the outset, since the model is built to make them
visible:

1. **The LCD itself is not an I2C device.** The 16×2 glass and its controller speak an
   old *parallel* bus (eight or four data wires plus RS, R/W and E). The small black
   board on its back, the "backpack", carries a **PCF8574** chip that receives I2C
   bytes and sets eight output pins, which the library uses to "wiggle" the LCD's
   parallel pins. Each character is sent as two 4-bit halves, each needing an E pulse,
   so one letter costs **4 data bytes in one I2C message** with the
   LiquidCrystal_PCF8574 library, or **6 separate messages of 1 byte each** with the
   common LiquidCrystal_I2C library (Standard: the two libraries' source code;
   corrected during build step 1, when I read both).
2. **Here, unlike the LED, the RAM picture partly *does* apply.** Both displays are
   *matrices*: the LCD has 80 × 16 = 1 280 dots, the OLED 128 × 64 = 8 192 pixels.
   But a pixel here is **not a cell with its own transistor**, as in RAM or in your
   phone's screen. It is simply the **crossing of a row wire and a column wire**
   ("passive matrix"). Only one row is switched on at a time, very quickly, and your
   eye blends the rows into a picture. The model lets you slow this down until you see
   it.
3. **"1.3 inch" is the diagonal of the glowing area**, not the board. The active area
   is about 29.4 × 14.7 mm (diagonal ≈ 32.9 mm ≈ 1.3 in; derived from the datasheet).
4. **Addresses: 0x27 and 0x3C are the same kind of number written differently from
   0x4E and 0x78.** I2C addresses are 7 bits; some sellers print them shifted left by
   one with the read/write bit (0x3C × 2 = 0x78). Your library wants the 7-bit form.

---

## 2. Facts the model is built on

Badges, as before:
- **Standard**: a manufacturer's datasheet, a published specification, or established
  textbook physics.
- **Typical**: measured, photographed or reported for typical modules by independent
  sources.
- **Illustrative**: not published, or simplified; drawn plausibly and labelled so.

### 2.1 The 16×2 LCD module ("1602") (Standard per named datasheets; your module is a clone of these)

| Part | What it is | Why it is there |
|---|---|---|
| **PCB** | 80.0 × 36.0 × 1.6 mm, four mounting holes | carries the controller and holds glass, bezel and backlight together |
| **Metal bezel** | a bent steel frame with tabs twisted through the PCB | clamps the glass onto the PCB |
| **Glass cell** | two glass plates, liquid crystal sealed between | the light valves; viewing area about 64.5 × 16 mm (Typical) |
| **Polarizers** | plastic films on the front and back of the glass | without them the liquid crystal would be invisible |
| **Elastomeric "zebra" strips** | rubber with alternating conducting and insulating layers | press the glass's transparent electrode pads onto the PCB pads, without solder (Typical; to be confirmed on a teardown photo at build) |
| **Controller + driver** | "chip on board": bare silicon dies glued to the PCB, covered by the **two round black epoxy blobs** you see on the back | the HD44780-compatible controller (ST7066U in the datasheets found) and a **40-output extension driver**: one HD44780 drives only 40 columns, and a 16×2 needs 80 (Standard: HD44780U datasheet) |
| **Backlight** | white LED(s) at the edge of a clear acrylic **light guide**, with a reflector behind and a diffuser in front ("side-lit", Elecrow datasheet) | an LCD makes no light; the guide spreads a point of light into an even panel. 3.4 to 3.6 V, 32 to 40 mA (DM-LCD1602-426) |
| **16-pin header** | VSS, VDD, V0, RS, R/W, E, D0–D7, A (LED+), K (LED−) | the parallel bus |
| Electrical | VDD 5 V; controller about 1 mA; LC type **STN, blue, negative, transmissive**; 1/16 duty, 1/5 bias; response 300 to 400 ms (rise + fall) at 25 °C; operating 0 to 50 °C (Elecrow) or −20 to 70 °C (DM) | |

**Dot geometry** (Typical for 80 × 36 modules; one datasheet for a smaller 1602 gives
character 2.95 × 5.55 mm, dot 0.55 × 0.55 mm, pitch 0.60 × 0.70 mm). I shall take the
final numbers from a named 80 × 36 drawing at build, or from your own module if you
measure it with a ruler.

### 2.2 The I2C backpack (Standard: TI PCF8574 datasheet; library sources)

| Part | Fact |
|---|---|
| **PCF8574** | 8-bit "remote I/O expander": one I2C byte in, eight pins out. 2.5 to 6 V; **I2C up to 100 kHz**; address `0100 A2 A1 A0` (0x20 to 0x27; the **PCF8574A** variant uses 0x38 to 0x3F) |
| **Its pins are "quasi-bidirectional"** | writing 1 gives a brief strong pull-up, then only a weak current source (about 100 µA); writing 0 sinks up to 25 mA. All pins are high at power-on |
| **Bit map** used by the common libraries | P0 = RS, P1 = R/W, P2 = E, P3 = backlight transistor, P4–P7 = D4–D7 (Standard: `LiquidCrystal_I2C.h`: `Rs 0x01, Rw 0x02, En 0x04, LCD_BACKLIGHT 0x08`) |
| **A0–A2 solder pads** | change the address so several displays can share one bus |
| **Blue trimmer (10 kΩ, Typical)** | sets V0, the **contrast** voltage: the RMS voltage across the liquid crystal |
| **Two-pin jumper** | connects the backlight; remove it and the backlight is off |
| **Pull-ups** | 4.7 kΩ on SDA/SCL on many boards (Typical; boards differ) |

### 2.3 The character controller (Standard: Hitachi HD44780U datasheet; ST7066U is compatible)

- **16 common + 40 segment drivers**; display RAM (DDRAM) **80 bytes**, one per
  character position. Row 1 starts at address 0x00, row 2 at **0x40** (why
  `setCursor(0,1)` writes 0xC0).
- **Character ROM (CGROM)**: 208 patterns of 5 × 8 dots (and 32 of 5 × 10). The byte
  0x41 is looked up there and becomes the dot pattern of "A".
- **Character RAM (CGRAM)**: 64 bytes, room for **8 custom characters** of your own.
- Supply 2.7 to 5.5 V; oscillator 270 kHz typ; most instructions take **37 µs**.
- Frame rate 59 to 110 Hz at 1/16 duty.
- 4-bit mode: each byte is sent as two halves (high nibble first).

### 2.4 The 1.3-inch OLED module (Standard: DM-OLED13-627 datasheet, SH1106 datasheet)

| Part | Fact |
|---|---|
| **Panel** | 128 × 64, **passive-matrix OLED (PMOLED)**, monochrome white; active area **29.42 × 14.7 mm**; pixel pitch ≈ 0.23 mm (derived); panel 34.5 × 23.0 × 1.4 mm |
| **Controller: SH1106** (Sino Wealth) | 132 segment + 64 common drivers; RAM **132 × 64 bits** (so a 128-wide panel sits **2 columns in**, the classic "my picture is shifted" puzzle); I2C at up to **400 kHz**; address **0x3C** or 0x3D (pin SA0) |
| **Mounting** | the controller is a thin bare die bonded straight onto the glass ledge ("chip on glass", Typical) with a flexible printed ribbon folded behind to the PCB (visible in your photo as the amber strip) |
| **Panel voltage** | the organic layers need about 8 V; SH1106 can make 6.4 to 9.0 V itself (internal DC-DC, default 8.0 V), or take 6.4 to 14 V from outside. Which your module uses is decided by its back-side parts: to be checked at build |
| **Pixel current** | each column (segment) is a **current source**, at most 200 µA, set in 256 contrast steps |
| **Board** | a 3.3 V regulator and 4.7 kΩ pull-ups (Silicon Chip, 2024) |
| **Performance** | about 23 mA with all pixels on; 100 cd/m²; 10 000 h lifetime (datasheet); frame ≈ 104 Hz |
| **Caution** | many sellers ship *either* SH1106 *or* SSD1306 under the same title; the model explains how to tell (decision 2) |

### 2.5 The physics of the LCD (Standard, textbook)

| Idea | In one line | Real-world meaning |
|---|---|---|
| Liquid crystal | a liquid whose rod-shaped molecules (about 2 nm long, Typical) line up like logs on a river | flows like water, but bends light like a crystal |
| Polarized light | light whose electric field swings in one plane only | a polarizer passes one plane and absorbs the other |
| Alignment layer | rubbed polyimide on each glass, pre-tilt 1° to 6° (Typical) | combs the molecules next to the glass into one direction |
| Twist | the two glasses are rubbed at an angle, so the molecular "logs" twist through the gap: 90° in TN, **180° to 270° in STN** (Kent State notes) | the twist carries the light's plane round with it |
| Voltage | a field makes the molecules stand up (they respond to the field because they are electrically lopsided) and the twist vanishes | the light's plane no longer turns. With the polarizers crossed ("positive" mode) the dot goes dark. **Your blue module is "negative" mode**: its polarizers are set the other way, so the *background* is dark and the ON dots let light through, giving white letters on blue |
| Why STN for a 16-row display | the steeper the off-to-on curve, the more rows you can share by multiplexing (Alt and Pleshko) | TN manages about 10 rows comfortably; STN many more |
| Why blue | STN cells colour the light by birefringence; "blue negative" mode gives white letters on blue | the reason your module is blue |
| AC drive only | a steady (DC) voltage would slowly drag ions and destroy the cell, so the controller flips polarity every frame | the reason the V0 pin is "contrast" and not "on/off" |
| Cold | response 300 to 400 ms at 25 °C, far slower when cold (viscosity) | relevant to space and to winter |

### 2.6 The physics of the OLED (Standard: Tang and VanSlyke 1987; Typical layer data)

| Layer (bottom to top) | Typical thickness | Job |
|---|---|---|
| Glass | 0.5 to 0.7 mm | the substrate you look through |
| **ITO anode** stripes (columns) | ~100 nm | transparent metal-like oxide; injects holes |
| Hole injection / transport (HIL, HTL) | 10 to 20 nm, 40 to 60 nm | carry holes forwards, block electrons |
| **Emissive layer (EML)** | 20 to 40 nm; host plus 1 to 5 % dye | electron and hole meet on one molecule, form an **exciton**, and it emits light |
| Electron injection (LiF) | ~1 nm | helps electrons leave the metal |
| **Aluminium cathode** stripes (rows) | 100 to 200 nm | injects electrons; patterned by tiny overhanging ribs, not by etching |
| Sealed glass lid + desiccant | | water and oxygen make growing black spots |

- The whole organic stack is about **0.1 to 0.2 µm**: one five-hundredth of a hair.
- Like an LED, current rises steeply with voltage (the source quoted gives roughly
  doubling per 0.1 V), so pixels are driven by **current**, not voltage.
- Passive matrix: each of 64 rows is lit for only **1/64 of the frame**, so each pixel
  must flash about 64 times brighter than it appears (Typical). This is why PMOLED
  stops at about 128 rows and a few inches, and why your phone uses a transistor per
  pixel (AMOLED).
- **Which molecules your panel uses is not published.** The model shows **Alq₃**, the
  green emitter of the first efficient OLED (Tang and VanSlyke, 1987: ITO and Mg:Ag
  electrodes, under 10 V, over 1000 cd/m², about 1 % efficiency) as the historical
  example, badged Illustrative for your white panel.

---

## 3. The selector

A **drop-down in the header**, always visible, on every level:

```
Display: [ 16×2 I2C LCD (PCF8574 backpack) ▾ ]
           16×2 I2C LCD (PCF8574 backpack)
           1.3" OLED 128×64 (SH1106, I2C)
           ── later ──
           0.96" OLED (SSD1306)        (greyed)
           20×4 I2C LCD                (greyed)
           1.8" colour TFT (ST7735)    (greyed)
           E-paper                     (greyed)
```

Changing it keeps you at the **matching level** where one exists (for example, from
the LCD's "Pixel matrix" to the OLED's "Pixel matrix"), so you can flip between the two
and compare. A second small drop-down appears only where a display has variants
(LCD: blue / yellow-green; OLED: SH1106 / SSD1306).

---

## 4. The levels (drill-down path)

Double-click descends; the breadcrumb returns. Both displays share the same six-step
shape, so the drop-down can jump across at any depth:

`Circuit > Module > Electronics > Pixel matrix > One pixel > Molecule`

### 4A. 16×2 I2C LCD

**L0 Circuit.** Uno, breadboard, four wires (5 V, GND, A4 = SDA, A5 = SCL), the module
at true size. A **live I2C strip** shows the bits of `lcd.print("A")`: address 0x27,
then the four bytes that carry 0x41 in two halves with E high and E low. Slow motion
lets you read each bit on SDA as SCL ticks.

**L1 Module (mockup 1).** Every part of 2.1 and 2.2 exploded: backpack lifts off its
header; PCB; blobs; zebra strips; bezel; glass; polarizers; light guide; LEDs. Cross-
section and X-ray. Light rays from the LED through the guide.

**L2 Electronics.** Two stations:
- *Backpack*: the PCF8574 as a block (I2C shift register, 8 latches, quasi-
  bidirectional pins), the trimmer as a voltage divider feeding V0, the backlight
  transistor.
- *Controller*: HD44780 block diagram as 3D tiles: instruction register, data
  register, address counter, DDRAM (the 80 boxes), CGROM, CGRAM, the 16 + 80 driver
  outputs. Follow 0x41 through to the five-by-eight "A".

**L3 Pixel matrix.** The glass seen from inside: 16 horizontal **common** electrodes on
one plate, 80 vertical **segment** electrodes on the other, all transparent ITO. A dot
exists only where they cross. Scan slider: from real speed down to one row per second;
graph of the RMS voltage that an ON dot and an OFF dot receive, and why the gap
between them (and so contrast) shrinks with more rows. Your contrast trimmer is a
slider here too.

**L4 One pixel: the liquid-crystal cell (mockup 2, the LCD centrepiece).** One dot
in true layer order: back polarizer, glass, ITO, alignment layer, about 6 µm of liquid
crystal (Typical), alignment layer, ITO, glass, front polarizer. Molecules drawn as
rods twisting through the gap. Light from the backlight shown as a wave whose plane of
swing is visible. **Voltage slider**: the rods tilt up, the twist unwinds, and the
light's plane is no longer turned. The model first teaches the simple 90° twisted cell
with crossed polarizers (the dot goes dark), then switches to your blue STN cell in
negative mode, where it is the other way round (the dot lets light through). Beside it,
the transmission-versus-voltage curve, TN versus STN.

**L5 Molecule.** A nematic liquid: a few thousand rods (instanced), first random
(heated, "isotropic"), then cooling into order. One molecule enlarged: a
cyanobiphenyl (5CB, George Gray's family) as the historical example; the actual
mixture in your module is not published (Illustrative). Its electric dipole and why it
turns in a field.

### 4B. 1.3-inch OLED

**L0 Circuit.** Same Uno; four wires. The live I2C strip shows a control byte and a
page write: one byte lights a **vertical column of 8 pixels**.

**L1 Module.** PCB, header, regulator, pull-ups, panel glass, cover glass, desiccant,
the controller on the glass ledge, the folded ribbon.

**L2 Electronics.** SH1106 block diagram: I2C interface, command decoder, the **display
RAM as 8 pages × 132 columns** (the 2-column offset drawn plainly), DC-DC converter,
current-source column drivers, row scanner.

**L3 Pixel matrix.** 128 ITO anode columns crossing 64 aluminium cathode rows. One row
pulled low at a time; columns push current into the pixels that should glow. Slow
motion shows the scanning; a readout gives the peak-versus-average brightness, and a
counter shows current drawn as you light more pixels.

**L4 One pixel: the organic stack (mockup 3, the OLED centrepiece).** The layers of
2.6 to scale (with a magnifier slider, as the stack is a thousandth of the glass's
thickness). Holes enter from the ITO, electrons from the aluminium; they meet in the
emissive layer, form an exciton, a photon leaves downwards through the glass. Beside
it, the energy diagram (the molecular equivalent of the LED's band diagram, with
HOMO and LUMO levels explained from first principles) and a bias slider with a live
current-voltage curve.

**L5 Molecule.** Alq₃ in ball-and-stick; an exciton spread over it; why only some
excitons can give light in simple fluorescent materials (spin statistics, explained
plainly, Standard textbook), and how phosphorescent materials recover the rest.

---

## 5. Cross-level tools

- **Journey (LCD): "One letter, from `lcd.print('A')` to your eye."** Sketch >
  Wire library > SDA bits > PCF8574 pins > E pulse > HD44780 DDRAM > CGROM pattern >
  segment and common voltages > liquid crystal untwists > light blocked > dark dot.
- **Journey (OLED): "One pixel, from a byte to a photon."** Byte > page RAM > column
  current source > ITO > hole meets electron > exciton > photon > glass > eye.
- **Compare mode**: both displays side by side, same scale: light valve versus light
  source; power (backlight ~35 mA always versus OLED current only for lit pixels);
  contrast; viewing angle; behaviour in cold and in sunlight.
- **Try it on your bench** (all safe, Uno and Fedora laptop; sketches included):
  1. I2C scanner: find your two addresses (0x27 or 0x3F; 0x3C).
  2. Drive the LCD **without any library**, writing the four bytes per character
     yourself, to prove correction 1.
  3. Design 8 custom characters in CGRAM.
  4. OLED without a library: write one page byte and see 8 pixels light.
  5. Measure the OLED module's current with all pixels off, half on, all on.
  6. Turn the contrast trimmer and measure V0 with a multimeter.
- **Tour** (about ten stops per display), **History** (Reinitzer's liquid crystal,
  1888; RCA and Heilmeier's first LCDs, 1960s; the twisted nematic of Schadt and
  Helfrich, 1970 to 1971; Gray's cyanobiphenyls; Sharp's calculator, 1973; Hitachi's
  HD44780 in the 1980s; the supertwist, Scheffer and Nehring, 1984; Tang and
  VanSlyke's OLED at Kodak, 1987; dates to be confirmed against primary sources at
  build), and **Space notes** (cold and liquid-crystal response; OLED sensitivity to
  water and oxygen and why sealing matters in vacuum testing; marked as background
  knowledge, each claim with a source or omitted).

---

## 6. Interactions (identical to the sister models)

1. Orbit / zoom / pan with mouse, touchpad or stylus.
2. Grab and move any part; rotate; flip to see the underside.
3. Explode slider; double-click to dive; Backspace or breadcrumb to rise.
4. Hover shows a name; click opens the side panel: what it is, why it exists, real
   numbers, badge.
5. Cross-section, X-ray, labels, reset; the same keys (E, F, X, S, L, P, R).
6. **Display drop-down** (section 3) and, where relevant, the variant drop-down.
7. **Slow motion** for I2C bits, row scanning, light waves and charges.

## 7. Visual style

Same dark slate theme as Diode-3D. Colour code shared with Diode-3D: **electrons blue,
holes red outline, photons in their true colour**; new for this model: **polarization
plane = yellow arrows**, **I2C SDA = green, SCL = amber**, ITO = faint cyan glass.

## 8. Technology and performance (8 GB laptop, Fedora)

- Plain HTML + JavaScript, three.js r187 vendored (copied from Diode-3D), no build
  step, no internet.
- One display and one level in memory at a time; instancing for the 8 192 pixels, the
  1 280 dots and the liquid-crystal molecules.
- Run: `cd ~/Documents/IoT-Parts-3D/Display-3D && ./run.sh`, then open
  **http://localhost:8501**. `./run.sh --phone` for your phone.

## 9. File layout, designed to grow

```
IoT-Parts-3D/Display-3D/
  DESIGN.md  README.md  SOURCES.md  index.html  run.sh
  design/                       mockups and step screenshots
  css/style.css  css/phone.css
  js/main.js  js/engine.js  js/journey.js  js/phone.js
  js/shared/                    used by every display
    circuit.js   (Uno + breadboard + 4 wires)   i2c.js (bit-level strip)
    matrix.js    (passive-matrix scanning)      kit.js  common.js
  js/displays/
    registry.js                 the drop-down list and each display's levels
    lcd1602-i2c/  data.js module.js backpack.js controller.js matrix.js lc-cell.js molecule.js
    oled13-sh1106/ data.js module.js controller.js matrix.js stack.js molecule.js
    (later) oled096-ssd1306/  lcd2004-i2c/  tft-st7735/  epaper/
  sketches/                     the bench sketches
  vendor/three/
```

Adding a display later means one folder and one line in `registry.js`; the 0.96-inch
SSD1306 will reuse almost all of the 1.3-inch OLED.

## 10. Build plan after approval (I shall ask before each step)

1. Shell, engine, drop-down, registry, L0 circuit and the I2C strip for both displays.
2. LCD L1 to L3 (module, backpack and controller, dot matrix).
3. LCD L4 and L5 (liquid-crystal cell, molecule): the LCD centrepiece.
4. OLED L1 to L5 (module, SH1106, matrix, organic stack, molecule).
5. Journeys, Compare mode, Tour, History, Space notes, bench sketches, phone check,
   SOURCES.md complete with every number traced.

## 11. Sources consulted for this proposal (full SOURCES.md at build)

- Hitachi HD44780U datasheet: https://hamblen.ece.gatech.edu/UP3/HD44780u.pdf
- Elecrow LCD1602 datasheet (80 × 36 mm, ST7066U, STN blue, side-lit LED, 1/16 duty,
  1/5 bias): https://www.elecrow.com/download/LCD1602.pdf
- DM-LCD1602-426 datasheet (STN negative blue transmissive, white LED 3.4–3.6 V
  32–40 mA, response 300–400 ms):
  https://cdn.shopify.com/s/files/1/0264/7629/files/DM-LCD1602-426_Datasheet.pdf
- Vishay LCD-016N002 datasheet (dot and character size of a smaller 1602):
  https://www.vishay.com/docs/37400/lcd016n002v2.pdf
- TI PCF8574 datasheet SCPS068: https://www.ti.com/lit/gpn/pcf8574
- LiquidCrystal_I2C library header (bit map):
  https://github.com/johnrickman/LiquidCrystal_I2C
- Focus LCDs, "The Anatomy of a COB Character LCD":
  https://focuslcds.com/journals/the-anatomy-of-a-cob-character-lcd/
- Sino Wealth SH1106 datasheet: https://ssd1306.readthedocs.io/en/1.5.0/_downloads/SH1106.pdf
- DM-OLED13-627 datasheet (1.3", SH1106, PMOLED, 29.42 × 14.7 mm, 23 mA, 100 cd/m²):
  https://cdn.shopify.com/s/files/1/0264/7629/files/DM-OLED13-627_Datasheet.pdf
- Silicon Chip, "Using Electronic Modules: 1.3-inch monochrome OLED" (2024; regulator,
  4.7 kΩ pull-ups, 0x78/0x7A):
  https://siliconchip.com.au/Issue/PE/2024/September/Using+Electronic+Modules+%E2%80%93+1.3-inch+monochrome+OLED
- Display Module, "How PMOLED works" (layer thicknesses, current drive, 1/N duty,
  separators, desiccant):
  https://www.displaymodule.com/blogs/knowledge/how-pmoled-works-structure-driving-method-pixel-control
- C. W. Tang and S. A. VanSlyke, "Organic electroluminescent diodes", *Applied Physics
  Letters* 51, 913 (1987): https://ui.adsabs.harvard.edu/abs/1987ApPhL..51..913T/abstract
- M. Gu, Kent State University, STN notes (twist 210–270°, multiplexing):
  https://www.personal.kent.edu/~mgu/LCD/stn.htm
- J. C. Jones, "The fiftieth anniversary of the liquid crystal display" / LCD handbook
  chapter (Reinitzer 1888, Helfrich and Schadt TN, polyimide alignment, pre-tilt, cell
  gaps): https://eprints.whiterose.ac.uk/120360/

**Still to be verified during the build** (not to be presented as fact until sourced):
the dot and character geometry of an 80 × 36 module; whether common 1602 clones use
zebra strips or heat-seal connectors; the exact STN twist and cell gap of blue-mode
1602 glass; whether 4-pin 1.3-inch modules use the SH1106's internal DC-DC or an
external boost; the white OLED's emitter design; the history dates in section 5;
every Space-notes claim.

## 12. Decisions for you

1. **Both displays from the start, sharing one six-level shape** (recommended), so the
   drop-down can compare them at any depth. The alternative is the LCD alone first.
2. **OLED controller**: I recommend **SH1106** as the main model, since your module's
   size makes it the most likely, with an SSD1306 note. If you can tell me which
   library makes your module show a clean picture (for example the U8g2 constructor
   name, or whether Adafruit_SSD1306 shows a shifted, noisy edge), I shall model your
   exact chip.
3. **LCD colour**: **blue negative**, as in the photograph you sent (recommended), with
   yellow-green as a variant in the second drop-down.
4. **Centrepieces**: the liquid-crystal cell (LCD) and the organic stack (OLED), as in
   mockups 2 and 3 (recommended). The alternative is to lead with the pixel matrix.
5. **Bench sketches**: include the six experiments in section 5 (recommended).
