// T14: the Wire library as slave at address 0x42. Bytes received go to SRAM 0x0700, their number to
// GPIOR0; GPIOR1 counts requests, each answered with 0x99 0x98.
#include <Wire.h>

volatile uint8_t *out = (volatile uint8_t *)0x0700;

void received(int n) {
  for (int i = 0; i < n; i++) out[i] = Wire.read();
  GPIOR0 = n;
}

void requested() {
  uint8_t d[2] = { 0x99, 0x98 };
  Wire.write(d, 2);
  GPIOR1++;
}

void setup() {
  Wire.begin(0x42);
  Wire.onReceive(received);
  Wire.onRequest(requested);
}

void loop() {
}
