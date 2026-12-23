// serial_echo.ino — T18: the Serial Monitor in both directions at 115200 baud.
// Every byte that arrives goes back, small letters made capital, so the test can tell an echo from a copy.
void setup() {
  Serial.begin(115200);
}

void loop() {
  while (Serial.available()) {
    int c = Serial.read();
    Serial.write(c >= 'a' && c <= 'z' ? c - 32 : c);
  }
}
