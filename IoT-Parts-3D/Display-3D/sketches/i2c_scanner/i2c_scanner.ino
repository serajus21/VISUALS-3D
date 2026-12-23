// i2c_scanner: list every device that answers on the I2C bus.
// Wiring: the display's GND, VCC, SDA, SCL to the Uno's GND, 5V, A4 (SDA), A5 (SCL).
// Expect 0x27 (or 0x3F) for the LCD backpack, 0x3C (or 0x3D) for the OLED.
// How it works: for each address the Uno sends START + address + write bit + STOP. A device that
// recognises its address pulls SDA low for the ninth clock (ACK); endTransmission() then returns 0.
#include <Wire.h>

void setup() {
  Serial.begin(115200);
  Wire.begin();                       // also switches on the Uno's weak internal pull-ups
  Serial.println(F("Scanning 0x01 to 0x7E ..."));
  byte found = 0;
  for (byte a = 1; a < 0x7F; a++) {
    Wire.beginTransmission(a);
    byte err = Wire.endTransmission(); // 0 = ACK, 2 = NACK on address
    if (err == 0) {
      Serial.print(F("Device at 0x")); if (a < 16) Serial.print('0'); Serial.println(a, HEX);
      found++;
    }
  }
  Serial.print(found); Serial.println(F(" device(s) found."));
}

void loop() {}
