// T43: the Servo library on pin 9. The test writes the angle into SRAM at 0x0720; the sketch passes it on.
#include <Servo.h>
volatile uint8_t *const cmd = (volatile uint8_t *)0x0720;
Servo s;
uint8_t last = 255;
void setup() { s.attach(9); }
void loop() { if (cmd[0] != last) { last = cmd[0]; s.write(last); } }
