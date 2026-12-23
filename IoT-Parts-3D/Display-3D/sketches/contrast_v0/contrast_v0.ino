// contrast_v0: measure the LCD's contrast voltage V0 while you turn the backpack's blue trimmer.
// Wiring: the LCD as usual. With the module powered, touch a jumper from the Uno's A0 to the LCD's
// pin 3 (V0) on the 16-pin header (the third pin from the end marked VSS/GND). No resistor is needed:
// V0 always lies between 0 and 5 V. (Or use a multimeter between pin 3 and GND.)
// The liquid crystal feels VDD - V0. The GDM1602K datasheet gives about 4.5 V at 25 °C as the good
// value; the Pixel matrix level shows why the good window is narrow.
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);

void setup() {
  Serial.begin(115200);
  lcd.init(); lcd.backlight();
  lcd.print("Contrast test");
  lcd.setCursor(0, 1); lcd.print("ABCDEFGH 0123456");
}

void loop() {
  long vcc = 5000;                                   // mV; measure your 5V pin for better accuracy
  long v0 = analogRead(A0) * vcc / 1023;
  Serial.print(F("V0 = ")); Serial.print(v0); Serial.print(F(" mV   VDD - V0 = "));
  Serial.print(vcc - v0); Serial.println(F(" mV"));
  delay(500);
}
