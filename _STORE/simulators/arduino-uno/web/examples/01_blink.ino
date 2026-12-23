// Blink
// The L light on the board turns on for one second, then off for one second, for ever.
// L is wired to pin 13 (PB5 inside the ATmega328P) through a small amplifier on the board.

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);     // LED_BUILTIN is 13 on the Uno
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);  // L on
  delay(1000);                      // wait 1000 milliseconds
  digitalWrite(LED_BUILTIN, LOW);   // L off
  delay(1000);
}
