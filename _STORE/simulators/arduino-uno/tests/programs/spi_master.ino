// T12a: the SPI library as master. Results at SRAM 0x0700; GPIOR0 = 1 when done.
#include <SPI.h>

void setup() {
  volatile uint8_t *out = (volatile uint8_t *)0x0700;
  SPI.begin();                                // master, mode 0, MSB first, fosc/4
  digitalWrite(SS, LOW);
  out[0] = SPI.transfer(0xA5);
  out[1] = SPI.transfer(0x0F);
  digitalWrite(SS, HIGH);
  SPI.beginTransaction(SPISettings(1000000, LSBFIRST, SPI_MODE3));   // fosc/16
  digitalWrite(SS, LOW);
  out[2] = SPI.transfer(0x81);
  digitalWrite(SS, HIGH);
  SPI.endTransaction();
  GPIOR0 = 1;
}

void loop() {
}
