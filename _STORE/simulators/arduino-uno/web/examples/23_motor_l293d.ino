// Circuit Lab: a DC motor (Mabuchi FA-130, rated 1.5-3 V) through an L293D, from a 5 V bench supply.
// 1A on pin 4, 2A on pin 7, the enable 1,2EN on pin 9 (PWM). Build it from the Lab's Examples: "A DC motor through an L293D".
//
// A pin gives 20 mA at most; the motor wants 0.15 A running and more than 1 A to start. The L293D's two halves put
// the supply across the motor one way or the other (an H-bridge); the enable switches both on and off, so PWM on
// it sets the average voltage. The two transistors in the path lose about 2 V together at the running current,
// so from 5 V the motor sees about 3 V, its rating; a higher supply would push it past that.

void setup() {
  pinMode(4, OUTPUT);
  pinMode(7, OUTPUT);
}

void run(int a, int b, int duty, int ms) {
  digitalWrite(4, a);
  digitalWrite(7, b);
  analogWrite(9, duty);
  delay(ms);
}

void loop() {
  run(HIGH, LOW, 255, 2000);   // forward, full
  run(HIGH, LOW, 128, 2000);   // forward, half the time
  run(LOW, LOW, 255, 1000);    // both low: the motor's ends joined, a brake
  run(LOW, HIGH, 255, 2000);   // backward
  run(LOW, LOW, 0, 1000);      // off: it coasts
}
