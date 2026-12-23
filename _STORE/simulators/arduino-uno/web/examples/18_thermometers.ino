// Circuit Lab: two thermometers. An LM35 with its output on A0; a 10 kohm NTC thermistor under
// 10 kohm from 5 V, the middle on A1. Build it from the Lab's Examples: "Two thermometers".
// Set each part's temperature in the Lab's panel and compare the two readings.
//
// LM35: 10 mV per degree, so degrees = volts x 100.
// NTC: its resistance falls as it warms. From the divider, R = 10 k x code / (1024 - code);
// then the "B equation", 1/T = 1/T25 + ln(R / R25) / B, with B = 3977 K from its data sheet.
// (The B equation is a simplification of the sheet's own law: about 0.3 degrees out at 0 and 50.)

void setup() {
  Serial.begin(9600);
}

void loop() {
  int a0 = analogRead(A0), a1 = analogRead(A1);
  float lm35 = a0 * 5.0 / 1024.0 * 100.0;
  float r = 10000.0 * a1 / (1024.0 - a1);
  float t = 1.0 / (1.0 / 298.15 + log(r / 10000.0) / 3977.0) - 273.15;
  Serial.print("LM35 ");
  Serial.print(lm35, 1);
  Serial.print(" C    NTC ");
  Serial.print(r, 0);
  Serial.print(" ohm, ");
  Serial.print(t, 1);
  Serial.println(" C");
  delay(500);
}
