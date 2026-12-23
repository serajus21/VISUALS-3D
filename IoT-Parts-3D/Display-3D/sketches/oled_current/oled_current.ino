// oled_current: see that an OLED draws current only for the pixels it lights.
// Needs the "U8g2" library by olikraus (Library Manager).
// Measuring: put a multimeter (mA range) in series with the module's VCC wire, between the Uno's 5V
// and the module. The sketch cycles every 6 s: all off, a quarter on, half on, all on.
// Expect (Typical): a few mA with all off, rising roughly in proportion to the lit pixels, to about
// 20-30 mA with all on (DM-OLED13-627 datasheet: about 23 mA). Write your readings down; compare with
// the Pixel matrix level's estimate: lit x I_seg / 64.
#include <Wire.h>
#include <U8g2lib.h>

U8G2_SH1106_128X64_NONAME_F_HW_I2C u8g2(U8G2_R0, U8X8_PIN_NONE);

void show(byte step) {
  u8g2.clearBuffer();
  if (step == 1) u8g2.drawBox(0, 0, 64, 32);        // 2 048 pixels
  if (step == 2) u8g2.drawBox(0, 0, 128, 32);       // 4 096
  if (step == 3) u8g2.drawBox(0, 0, 128, 64);       // 8 192
  u8g2.sendBuffer();
}

void setup() { Serial.begin(115200); u8g2.begin(); u8g2.setContrast(255); }

void loop() {
  const char *names[] = {"all off", "a quarter on", "half on", "all on"};
  for (byte s = 0; s < 4; s++) {
    show(s);
    Serial.print(F("Now: ")); Serial.print(names[s]); Serial.println(F(". Read the meter."));
    delay(6000);
  }
}
