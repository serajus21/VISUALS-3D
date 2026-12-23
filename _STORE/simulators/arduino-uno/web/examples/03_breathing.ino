// Breathing light
// Pin 13 has no hardware PWM, so this sketch makes its own: within every 2 ms it keeps L on
// for a part of the time and off for the rest. The eye sees the average as brightness.
// Watch L fade in and out on the board: the simulator shows the average, as your eye does.

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  for (int level = 0; level <= 100; level++) breathe(level);
  for (int level = 100; level >= 0; level--) breathe(level);
}

// defined after loop(): the Codespace writes the prototype for you, as the Arduino IDE does
void breathe(int percent) {
  for (int k = 0; k < 10; k++) {              // ten periods of 2 ms at each level
    unsigned int on = percent * 20;           // microseconds on, out of 2000
    if (on) { digitalWrite(LED_BUILTIN, HIGH); delayMicroseconds(on); }
    digitalWrite(LED_BUILTIN, LOW);
    delayMicroseconds(2000 - on);
  }
}
