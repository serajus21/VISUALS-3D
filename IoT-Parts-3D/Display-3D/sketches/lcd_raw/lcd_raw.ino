// lcd_raw: drive the 16x2 LCD through its PCF8574 backpack WITHOUT any LCD library,
// writing every byte yourself, to see exactly what a library does (Display-3D, Electronics level).
// Wiring: as i2c_scanner. Change LCD_ADDR to 0x3F if your scanner found that.
// Backpack bit map (the common boards): P0 RS, P1 R/W, P2 E, P3 backlight, P4..P7 = D4..D7.
// Each half-byte (nibble) costs two bus bytes here: one with E = 1, one with E = 0. The LCD takes
// D4..D7 at the FALL of E (HD44780U datasheet). So one character = 4 data bytes after the address.
#include <Wire.h>

const byte LCD_ADDR = 0x27;
const byte RS = 0x01, EN = 0x04, BL = 0x08;

void pcf(byte v) { Wire.beginTransmission(LCD_ADDR); Wire.write(v); Wire.endTransmission(); }

void nibble(byte n, byte rs) {          // n in the high 4 bits
  byte v = (n & 0xF0) | rs | BL;
  Wire.beginTransmission(LCD_ADDR);
  Wire.write(v | EN);                   // E high: data on D4..D7
  Wire.write(v);                        // E low: the LCD latches now
  Wire.endTransmission();
  delayMicroseconds(50);                // > 37 us, the time most instructions take
}

void send(byte b, byte rs) { nibble(b & 0xF0, rs); nibble(b << 4, rs); }
void command(byte c) { send(c, 0); if (c <= 0x03) delay(2); }   // clear and home take 1.52 ms
void character(char c) { send(c, RS); }

void setup() {
  Serial.begin(115200);
  Wire.begin();
  delay(50);                            // the LCD needs > 40 ms after power-up
  pcf(BL);
  // Reset into 4-bit mode (HD44780U datasheet, "Initializing by Instruction", 4-bit interface)
  nibble(0x30, 0); delay(5);
  nibble(0x30, 0); delayMicroseconds(150);
  nibble(0x30, 0);
  nibble(0x20, 0);                      // from now on: 4-bit, two nibbles per byte
  command(0x28);                        // function set: 4-bit, 2 lines, 5x8 dots
  command(0x0C);                        // display on, cursor off, blink off
  command(0x01);                        // clear
  command(0x06);                        // entry mode: move right after each character
  for (const char *p = "Hello, by hand"; *p; p++) character(*p);
  command(0xC0);                        // set DDRAM address 0x40: the start of row 2
  character('A');                       // 0x41: bus bytes 0x4D 0x49 0x1D 0x19
  Serial.println(F("Done. Row 2 should show A."));
}

void loop() {}
