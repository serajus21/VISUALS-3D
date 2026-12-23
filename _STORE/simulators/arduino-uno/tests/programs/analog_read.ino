// T10a: analogRead() through the Arduino core. Results at SRAM 0x0700 (words), GPIOR0 = 1 when done.
// PB5 (pin 13) is high during the second analogRead, so the test can time one normal conversion.
void setup() {
  volatile uint16_t *out = (volatile uint16_t *)0x0700;
  DDRB |= _BV(5);
  out[0] = analogRead(A0);
  PORTB |= _BV(5);
  out[1] = analogRead(A1);
  PORTB &= ~_BV(5);
  out[2] = analogRead(A5);
  GPIOR0 = 1;
}

void loop() {
}
