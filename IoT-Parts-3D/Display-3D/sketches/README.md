# Try it on your bench: the sketches

Open a sketch's folder in the Arduino IDE (File > Open), choose Board: Arduino Uno, upload, and open
the Serial Monitor at 115200 baud. Each sketch's first lines give its wiring.

| Sketch | What it shows | Level |
|---|---|---|
| `i2c_scanner` | Find your displays' addresses (0x27 or 0x3F; 0x3C) | Circuit |
| `lcd_raw` | Drive the LCD with no library: four bus bytes per character, E falling | Electronics (LCD) |
| `lcd_custom_chars` | Eight characters of your own in CGRAM | Electronics (LCD) |
| `contrast_v0` | Measure V0 while you turn the contrast trimmer | Pixel matrix (LCD) |
| `oled_raw` | Drive the OLED with no library: one byte lights 8 pixels | Electronics (OLED) |
| `oled_current` | Module current with no, a quarter, half and all pixels lit | Pixel matrix (OLED) |

Libraries (Arduino IDE > Library Manager): "LiquidCrystal I2C" (Frank de Brabander) and "U8g2" (olikraus).

All are safe with the wiring given. These sketches have been checked by reading, not yet compiled and
run on a board: if one misbehaves, the comment at its top says what it should do. In `oled_raw` the
initialisation values follow the SH1106 datasheet and common driver code; if your module shows
nothing, try removing the 0xAD, 0x8B pair (some boards supply the panel voltage externally).

On Fedora, if the IDE cannot open the port: `sudo usermod -aG dialout $USER`, then log out and in.
