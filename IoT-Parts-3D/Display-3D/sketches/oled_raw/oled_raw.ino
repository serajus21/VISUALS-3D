// oled_raw: light pixels on the 1.3" SH1106 OLED WITHOUT any display library.
// Wiring: GND, VCC, SCL, SDA to GND, 5V, A5, A4 (check the order printed on YOUR board).
// Every message is: address 0x3C, a CONTROL byte (0x00 = commands follow, 0x40 = RAM data follows),
// then the bytes. One data byte = a vertical column of 8 pixels, bit 0 at the top (SH1106 datasheet).
// The SH1106 RAM is 132 columns wide; a 128-pixel panel shows columns 2..129.
// Note: the Uno's Wire buffer holds 32 bytes, so long writes are split.
#include <Wire.h>

const byte OLED = 0x3C;

void cmd(byte c) { Wire.beginTransmission(OLED); Wire.write(0x00); Wire.write(c); Wire.endTransmission(); }
void at(byte page, byte col) { cmd(0xB0 | page); cmd(col & 0x0F); cmd(0x10 | (col >> 4)); }
void data(const byte *b, byte n) { Wire.beginTransmission(OLED); Wire.write(0x40); Wire.write(b, n); Wire.endTransmission(); }

void setup() {
  Serial.begin(115200);
  Wire.begin();
  delay(100);
  const byte init[] = {
    0xAE,             // display off
    0xD5, 0x80,       // clock divide / oscillator
    0xA8, 0x3F,       // multiplex: 64 rows
    0xD3, 0x00,       // display offset 0
    0x40,             // start line 0
    0xAD, 0x8B,       // DC-DC converter on
    0x32,             // pump voltage 8.0 V
    0xA1,             // segment remap (mirror left-right, as most modules are mounted)
    0xC8,             // COM scan direction (mirror top-bottom)
    0xDA, 0x12,       // COM pins
    0x81, 0x80,       // contrast = 128 of 255 (segment current)
    0xD9, 0x22,       // pre-charge / discharge periods
    0xDB, 0x35,       // VCOM deselect level
    0xA4,             // show RAM (not all-on)
    0xA6,             // normal (not inverted)
  };
  for (byte c : init) cmd(c);
  // clear all 8 pages x 132 columns, 16 bytes at a time
  byte zero[16] = {0};
  for (byte p = 0; p < 8; p++) { at(p, 0); for (byte k = 0; k < 132 / 16 + 1; k++) data(zero, 16); }
  cmd(0xAF);        // display on
  // one byte = 8 pixels: 0xFF lights a column of 8 at page 3, panel column 60 (RAM column 62)
  byte col[] = {0xFF};
  at(3, 60 + 2); data(col, 1);
  // and a pattern: bits 0..7 one at a time, to see which bit is the top pixel
  byte stair[8]; for (byte i = 0; i < 8; i++) stair[i] = 1 << i;
  at(5, 20 + 2); data(stair, 8);
  Serial.println(F("A vertical bar at page 3, and a staircase at page 5 (bit 0 at the top)."));
}

void loop() {}
