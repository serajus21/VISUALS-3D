// Blink without delay
// The same rhythm as Blink, but loop() never stops to wait: it looks at the clock (millis)
// and acts only when the time has come. The processor stays free for other work.

const unsigned long interval = 500;   // milliseconds between changes
unsigned long previous = 0;
bool lit = false;

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  unsigned long now = millis();
  if (now - previous >= interval) {   // subtraction stays correct even when millis() wraps around
    previous = now;
    lit = !lit;
    digitalWrite(LED_BUILTIN, lit ? HIGH : LOW);
  }
  // other work could be done here, without waiting
}
