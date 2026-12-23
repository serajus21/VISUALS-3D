// T13: the Wire library as master at 100 kHz. Results at SRAM 0x0700; GPIOR0 = 1 when done.
#include <Wire.h>

void setup() {
  volatile uint8_t *out = (volatile uint8_t *)0x0700;
  Wire.begin();
  Wire.beginTransmission(0x48);
  Wire.write(0x11);
  Wire.write(0x22);
  out[0] = Wire.endTransmission();            // 0 = success
  out[1] = Wire.requestFrom(0x48, 2);         // bytes received
  out[2] = Wire.read();
  out[3] = Wire.read();
  Wire.beginTransmission(0x50);               // nobody at 0x50
  out[4] = Wire.endTransmission();            // 2 = address not acknowledged
  GPIOR0 = 1;
}

void loop() {
}
