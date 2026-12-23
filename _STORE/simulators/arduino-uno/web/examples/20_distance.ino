// Circuit Lab: an HC-SR04 ultrasonic sensor, Trig on pin 7, Echo on pin 8. Build it from the Lab's Examples:
// "An ultrasonic distance sensor". Move the distance slider in the Lab's panel.
//
// A 10 microsecond pulse on Trig makes it send eight cycles of 40 kHz sound; Echo then stays high for as long as
// the sound took to go to the object and come back. Sound travels about 343 m/s at 20 degrees, 0.0343 cm per
// microsecond, and the time covers the distance twice: cm = microseconds x 0.0343 / 2, about microseconds / 58.
// Nothing within 4 m: Echo stays high about 38 ms. pulseIn's own count also misses a few microseconds each time
// timer 0's interrupt runs during the pulse (it counts turns of a loop, not time).

void setup() {
  Serial.begin(9600);
  pinMode(7, OUTPUT);
  pinMode(8, INPUT);
}

void loop() {
  digitalWrite(7, LOW);
  delayMicroseconds(2);
  digitalWrite(7, HIGH);
  delayMicroseconds(10);
  digitalWrite(7, LOW);
  unsigned long us = pulseIn(8, HIGH, 60000UL);
  Serial.print(us);
  Serial.print(" us   ");
  if (us == 0 || us > 30000) Serial.println("nothing in range");
  else { Serial.print(us / 58.0, 1); Serial.println(" cm"); }
  delay(200);
}
