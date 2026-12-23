// Echo
// Type into the Serial Monitor (115200 baud) and press Send.
// Every character comes back, small letters made capital, so you can tell the reply from your text.

void setup() {
  Serial.begin(115200);
  Serial.println("Type something and press Send.");
}

void loop() {
  while (Serial.available()) {
    int c = Serial.read();
    if (c >= 'a' && c <= 'z') c -= 'a' - 'A';
    Serial.write(c);
  }
}
