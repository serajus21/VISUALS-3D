// Commands
// Talk to the board through the Serial Monitor (9600 baud, line ending "Newline").
//   on        L on
//   off       L off
//   blink 5   blink five times
//   time      how long the board has been running

char line[32];
int length = 0;

void blinkTimes(int n) {
  for (int i = 0; i < n; i++) {
    digitalWrite(LED_BUILTIN, HIGH); delay(200);
    digitalWrite(LED_BUILTIN, LOW);  delay(200);
  }
}

void obey(const char *cmd) {
  if (strcmp(cmd, "on") == 0)       { digitalWrite(LED_BUILTIN, HIGH); Serial.println("L is on."); }
  else if (strcmp(cmd, "off") == 0) { digitalWrite(LED_BUILTIN, LOW);  Serial.println("L is off."); }
  else if (strncmp(cmd, "blink ", 6) == 0) {
    int n = atoi(cmd + 6);
    Serial.print("Blinking "); Serial.print(n); Serial.println(" times.");
    blinkTimes(n);
  }
  else if (strcmp(cmd, "time") == 0) {
    Serial.print("Running for "); Serial.print(millis() / 1000.0, 3); Serial.println(" s.");
  }
  else { Serial.print("I do not know \""); Serial.print(cmd); Serial.println("\". Try on, off, blink 3 or time."); }
}

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
  Serial.begin(9600);
  Serial.println("Ready. Commands: on, off, blink N, time");
}

void loop() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\r') continue;
    if (c == '\n') { line[length] = 0; if (length) obey(line); length = 0; }
    else if (length < (int)sizeof line - 1) line[length++] = c;
  }
}
