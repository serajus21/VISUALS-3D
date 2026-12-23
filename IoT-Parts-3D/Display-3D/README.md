# Display-3D

An interactive 3D explorer of two display modules, from the four wires on your bench down to the
liquid crystal and the organic molecules (see DESIGN.md for the whole plan):

- **16×2 I2C LCD** (HD44780-compatible controller, PCF8574 backpack)
- **1.3-inch 128×64 OLED** (SH1106 controller, I2C)

Choose the display in the **Display** drop-down at the top right.

## Run it (Fedora)

```bash
cd ~/Documents/IoT-Parts-3D/Display-3D
./run.sh            # then open http://localhost:8501
./run.sh --phone    # also reachable from a phone on the same Wi-Fi
```

`run.sh` starts Python's small built-in web server (`python3 -m http.server`) on port 8501.
A server is needed because browsers refuse to load JavaScript modules straight from files.
Everything (three.js included) is in this folder, so no internet is needed. Ctrl+C stops it.

## What is built (all 5 steps)

- The shell: drop-down, breadcrumb, side panel, toolbar, badges (Standard / Typical / Illustrative).
- **Both displays, six levels each**: Circuit › Module › Electronics › Pixel matrix › One pixel › Molecule.
  - **16×2 LCD**: the live I2C strip, the module apart, PCF8574 + HD44780 ("Follow 0x41"), the
    multiplexed dot matrix with contrast slider, the twisted cell (TN, then your blue STN), 5CB.
  - **1.3" OLED**: the live I2C strip, the module apart (glass, organic layers, cap, chip on glass),
    the SH1106 ("Follow one byte", the 2-column offset), the passive matrix with current readout,
    the organic stack with bias slider, energy diagram and true scale, and Alq3 with spin statistics.
- Header buttons: **➜ Journey** (one letter on the LCD, or one pixel on the OLED, from your sketch
  to your eye), **◎ Tour**, **❦ History**, **⚒ Bench**, **⇆ Compare** (both modules side by side).
- **✦ Space notes** (key P) add a note to parts where space conditions matter.
- **sketches/**: six experiments for your Uno (see sketches/README.md).

## Keys

E explode · F flip · X X-ray · S cross-section · L labels · P space notes · R reset ·
I inspect · M move · T rotate · O spin · V sound · Z full screen · Esc deselect · Backspace up a level

## Brought over from RAM-3D (16 December 2026)

- **Sound effects** (js/sound.js), made on the spot with the Web Audio API, so no sound files are needed.
  Each action has its own short sound. The Sound button or V mutes them, and the choice is remembered.
- **Resizable side panel**: drag the bar at its left edge; double-click the bar to reset it. The width is remembered.
- **Full screen** (button or Z): only the model and the toolbar; Esc leaves.
- **Spin** (button or O): the model turns slowly. It pauses while you handle it or a card is open, and resumes 3 s later.
- **Opening motion**: the circuit's module lifts a little and settles back when the page opens.
- **Toolbar** with icons: it tightens in stages as the view narrows, keeping everything on one line.
- **Filled sliders**, and **tooltips that name the exact dot**: hover a dot on either Pixel matrix level to see
  its row, column and (LCD) its rms voltage, or (OLED) its RAM page, bit and column.
