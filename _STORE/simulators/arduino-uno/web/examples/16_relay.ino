// Circuit Lab: a relay driven by a P2N2222A transistor from pin 7, a 1N4007 across its coil,
// and an LED on its NO contact. Build it from the Lab's Examples: "A relay switched by a transistor".
//
// The pin cannot drive the coil itself: the coil wants 71 mA, a pin gives 20 mA at most.
// So the pin drives the transistor's base through 1 kohm, and the transistor carries the coil's current.
// Listen for the click, and watch the coil's current rise slowly (its inductance) before the contacts move.
// Then take the diode out and look at the transistor's warning when the coil is switched off.

void setup() {
  pinMode(7, OUTPUT);
}

void loop() {
  digitalWrite(7, HIGH);   // the coil on: after about 7 ms the armature is in, the LED lights
  delay(1000);
  digitalWrite(7, LOW);    // the coil off
  delay(1000);
}
