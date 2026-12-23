// Circuit Lab: a 28BYJ-48 stepper through a ULN2003A from pins 8 to 11, with the Stepper library. Build it from
// the Lab's Examples: "A stepper motor through a ULN2003A".
//
// The ULN2003A's Darlington pairs switch the motor's four coils to ground; the motor's red wire is at 5 V. Each
// step moves the magnetic field; the rotor follows, and a 1:64 gearbox turns 2048 steps into one turn of the shaft.
// The library's pin order (8, 10, 9, 11) is the one this motor needs. Try setSpeed(40): the steps come faster
// than the rotor can follow (about 1000 a second), and the shaft stands still, humming.

#include <Stepper.h>

Stepper motor(2048, 8, 10, 9, 11);

void setup() {
  motor.setSpeed(10);       // revolutions a minute: 10 x 2048 / 60, about 341 steps a second
}

void loop() {
  motor.step(512);          // a quarter turn one way
  delay(500);
  motor.step(-512);         // and back
  delay(500);
}
