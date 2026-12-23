// Circuit Lab: an SG90 servo on pin 9, with the Servo library. Build it from the Lab's Examples: "A servo on pin 9".
//
// The servo reads the width of a pulse that comes every 20 ms: about 0.5 ms puts its horn at 0 degrees, 2.4 ms at
// 180 (its data sheet's line). The library makes the pulses with timer 1; write(angle) only changes their width.
// Watch the horn: it does not jump, it travels at about 0.1 s per 60 degrees, so it lags behind each write.
// (The library's own 0 and 180, 544 and 2400 microseconds, are not quite this servo's ends: see the panel.)

#include <Servo.h>

Servo horn;

void setup() {
  horn.attach(9);
}

void loop() {
  for (int a = 0; a <= 180; a += 5) { horn.write(a); delay(30); }
  delay(500);
  for (int a = 180; a >= 0; a -= 5) { horn.write(a); delay(30); }
  delay(500);
}
