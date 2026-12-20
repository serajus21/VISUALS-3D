// Fade: analogWrite on pin 9 (PB1, Timer1 PWM). Brightness rises and falls.
#include <Arduino.h>
int brightness = 0, step = 5;
void setup() { pinMode(9, OUTPUT); }
void loop() {
  analogWrite(9, brightness);
  brightness += step;
  if (brightness <= 0 || brightness >= 255) step = -step;
  delay(30);
}
