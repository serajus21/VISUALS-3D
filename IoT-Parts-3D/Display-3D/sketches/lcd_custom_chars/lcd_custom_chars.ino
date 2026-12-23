// lcd_custom_chars: draw 8 characters of your own in the controller's CGRAM (64 bytes = 8 x 8 rows).
// Needs the "LiquidCrystal I2C" library by Frank de Brabander / johnrickman (Library Manager).
// Each byte is one row of 5 dots: bit 4 is the left dot, bit 0 the right one.
// Codes 0 to 7 in display RAM then show these patterns instead of the ROM's.
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);    // 0x3F if your scanner said so

byte glyphs[8][8] = {
  {0b00100, 0b01110, 0b11111, 0b00100, 0b00100, 0b00100, 0b00100, 0}, // arrow up
  {0b01110, 0b10001, 0b10001, 0b10001, 0b01010, 0b01110, 0b01110, 0}, // light bulb
  {0b01110, 0b11011, 0b10001, 0b10001, 0b10001, 0b11111, 0b11111, 0}, // battery half
  {0b00110, 0b01001, 0b01001, 0b00110, 0, 0, 0, 0},                   // degree sign
  {0b00000, 0b01010, 0b11111, 0b11111, 0b01110, 0b00100, 0, 0},       // heart
  {0b00100, 0b10101, 0b01110, 0b11111, 0b01110, 0b10101, 0b00100, 0}, // sun
  {0b11111, 0b10001, 0b10101, 0b10101, 0b10101, 0b10001, 0b11111, 0}, // box
  {0b00001, 0b00011, 0b00111, 0b01111, 0b11111, 0b11111, 0b11111, 0}, // ramp
};

void setup() {
  lcd.init();
  lcd.backlight();
  for (byte i = 0; i < 8; i++) lcd.createChar(i, glyphs[i]);  // writes CGRAM addresses 8*i .. 8*i+7
  lcd.setCursor(0, 0); lcd.print("CGRAM:");
  lcd.setCursor(0, 1);
  for (byte i = 0; i < 8; i++) { lcd.write(i); lcd.print(' '); }
}

void loop() {}
