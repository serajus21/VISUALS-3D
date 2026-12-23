// SOS in Morse code
// Three short flashes, three long, three short: ... --- ...
// A dot lasts one unit, a dash three; one unit between signals, three between letters.

const int unit = 150;   // milliseconds

void signal(int units) {
  digitalWrite(LED_BUILTIN, HIGH);
  delay(units * unit);
  digitalWrite(LED_BUILTIN, LOW);
  delay(unit);
}

void letter(const char *code) {
  for (int i = 0; code[i]; i++) signal(code[i] == '.' ? 1 : 3);
  delay(2 * unit);       // with the unit after the last signal: three units between letters
}

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  letter("...");
  letter("---");
  letter("...");
  delay(7 * unit);       // a pause between words
}
