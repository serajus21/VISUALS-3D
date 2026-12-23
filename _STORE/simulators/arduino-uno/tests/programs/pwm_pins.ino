// T9a: analogWrite on the two Timer2 pins. Pin 3 = PD3 = OC2B, pin 11 = PB3 = OC2A.
// Arduino's init() runs Timer2 in phase-correct PWM at clk/64 (wiring.c), so each period is
// 2 x 255 x 64 = 32640 cycles (490 Hz) and the high time is 2 x value x 64 cycles.
void setup() {
  analogWrite(3, 64);
  analogWrite(11, 191);
}

void loop() {
}
