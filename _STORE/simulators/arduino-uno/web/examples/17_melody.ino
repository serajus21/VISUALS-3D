// Circuit Lab: a passive buzzer (CEM-1206S) on pin 8, through 150 ohm.
// Build it from the Lab's Examples: "A passive buzzer and 150 ohm on pin 8".
//
// Why the resistor: the buzzer's coil is only 47 ohm. Straight on the pin it would take
// 5 V / (26 + 47) ohm = 68 mA while the pin is high, above the pin's 40 mA absolute maximum.
// With 150 ohm: about 22 mA. (Take the resistor out and watch the Lab's warning.)
//
// tone(pin, frequency) makes a square wave on the pin with Timer2; the buzzer's coil follows it.
// The same buzzer is far louder near 2.4 kHz, its resonance, than elsewhere: listen to the scale.
// An ACTIVE buzzer would sound its own 2400 Hz at any drive: it only needs HIGH.

const int notes[] = { 523, 587, 659, 698, 784, 880, 988, 1047, 2400 };   // C5 .. C6, then the resonance

void setup() {}

void loop() {
  for (int i = 0; i < 9; i++) {
    tone(8, notes[i]);
    delay(300);
  }
  noTone(8);
  delay(1000);
}
