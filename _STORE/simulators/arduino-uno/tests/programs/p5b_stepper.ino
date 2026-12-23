// T51: the Stepper library driving a 28BYJ-48 through a ULN2003A from pins 8, 9, 10, 11 (IN1-IN4).
// As in the usual example, Stepper(2048, 8, 10, 9, 11): the library's coil order for this motor.
// The test writes the speed in r/min into 0x0720 and a request counter into 0x0721; each request turns 512 steps.
// Results: 0x0700 the requests done.
#include <Stepper.h>
volatile uint8_t *const cmd = (volatile uint8_t *)0x0720;
volatile uint8_t *const done = (volatile uint8_t *)0x0700;
Stepper motor(2048, 8, 10, 9, 11);
uint8_t req = 0;
void setup() { *done = 0; }
void loop() {
  if (cmd[1] == req) return;
  req = cmd[1];
  motor.setSpeed(cmd[0]);
  motor.step(512);
  (*done)++;
}
