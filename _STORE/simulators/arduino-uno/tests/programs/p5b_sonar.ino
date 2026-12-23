// T44: an HC-SR04, trigger on 7, echo on 8, read with pulseIn as the usual examples do.
// Results: 0x0700 the echo's width in microseconds (32 bits), 0x0704 the number of readings.
volatile uint32_t *const out = (volatile uint32_t *)0x0700;
void setup() { pinMode(7, OUTPUT); pinMode(8, INPUT); }
void loop() {
  digitalWrite(7, LOW); delayMicroseconds(2);
  digitalWrite(7, HIGH); delayMicroseconds(10);
  digitalWrite(7, LOW);
  out[0] = pulseIn(8, HIGH);
  out[1]++;
  delay(60);
}
