// Fast pin: the same pin 13 toggled two ways. First with digitalWrite (the library's many checks),
// then with direct register writes (one SBI or CBI instruction each). Compare on the oscilloscope.
#include <Arduino.h>
void setup() { pinMode(13, OUTPUT); }
void loop() {
  for (int i = 0; i < 4; i++) { digitalWrite(13, HIGH); digitalWrite(13, LOW); }
  for (int i = 0; i < 4; i++) { PORTB |= _BV(5); PORTB &= ~_BV(5); }
  delay(1);
}
