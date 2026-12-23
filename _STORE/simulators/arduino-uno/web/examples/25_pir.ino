// Circuit Lab: an HC-SR501 motion sensor on pin 2, an LED on pin 13. Build it from the Lab's Examples:
// "A motion sensor and an LED". Press "Someone moves" in the Lab's panel.
//
// The sensor needs about 30 s after power to settle; then motion turns its output on (3.3 V, read as HIGH) for the
// time set on its delay knob. With its jumper on H ("repeatable") motion keeps it on; afterwards it ignores
// motion for about 3 s.

void setup() {
  pinMode(2, INPUT);
  pinMode(13, OUTPUT);
}

void loop() {
  digitalWrite(13, digitalRead(2));
}
