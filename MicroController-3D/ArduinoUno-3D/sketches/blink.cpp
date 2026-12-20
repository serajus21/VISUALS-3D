// Blink: the classic first sketch. The "L" LED on pin 13 (PB5) on for 1 s, off for 1 s.
#include <Arduino.h>
void setup() { pinMode(13, OUTPUT); }
void loop() {
  digitalWrite(13, HIGH);
  delay(1000);
  digitalWrite(13, LOW);
  delay(1000);
}
