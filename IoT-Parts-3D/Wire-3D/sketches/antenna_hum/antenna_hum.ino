// antenna_hum: a loose wire is an antenna (Wire-3D bench experiment 6).
//
// Wiring: one 30 cm jumper into A0, its other end hanging free. Nothing else on A0.
// Open Tools > Serial Plotter at 115200 baud. Move your hand near the wire, or near a mains cable:
// the trace swings at 50 Hz (the mains frequency in Bangladesh), picked up by capacitive coupling.
//
// Then twist a second jumper from GND around the first, and give A0 a 100 kohm resistor to GND:
// the hum falls. The resistor gives the input a path to ground (a floating input has none); the twisted
// ground wire takes the same pickup and the coupling to the signal wire shrinks.
//
// Sampling: one reading every 1 ms (1 kHz), so one 50 Hz cycle is 20 samples.

void setup() {
  Serial.begin(115200);
}

void loop() {
  static unsigned long next = micros();
  while ((long)(micros() - next) < 0) {}   // wait for the next 1 ms tick
  next += 1000;
  int v = analogRead(A0);                    // about 0.1 ms per conversion
  Serial.println(v);                         // 0..1023 (0..5 V)
}
