// droop_ldr: a rough look at how light output follows current, with a light-dependent resistor (LDR).
// Wiring: pin 9 -> resistor R (start with 1 kOhm) -> blue LED anode; cathode -> GND.
//         LDR from 5V to A0; 10 kOhm from A0 to GND. Point the LDR at the LED, a few millimetres away,
//         and shade both from room light (a paper tube helps).
// Part 1 (PWM): the sketch steps the duty from 10% to 100%. The average light should rise in step
//   with the duty, because the current while ON is always the same.
// Part 2 (steady current): set the duty to 100% (send 'f'), and swap R: 1 kOhm, 470, 220, 100 Ohm.
//   Note A0 each time and the current (5 V - about 3 V) / R. Light per milliampere falls slightly
//   at the highest currents: droop plus heating.
// An LDR is neither linear nor calibrated: treat this as a demonstration, not a measurement.

const byte PWM_PIN = 9, SENSE = A0;

int readAvg() { long s = 0; for (int i = 0; i < 64; i++) s += analogRead(SENSE); return s / 64; }

void setup() {
  Serial.begin(115200);
  pinMode(PWM_PIN, OUTPUT);
  Serial.println(F("duty_percent,A0"));
  for (int p = 10; p <= 100; p += 10) {
    analogWrite(PWM_PIN, p * 255 / 100);
    delay(800);
    Serial.print(p); Serial.print(','); Serial.println(readAvg());
  }
  Serial.println(F("Send 'f' for full on (part 2), 'o' for off."));
}

void loop() {
  if (Serial.available()) {
    char c = Serial.read();
    if (c == 'f') analogWrite(PWM_PIN, 255);
    if (c == 'o') analogWrite(PWM_PIN, 0);
  }
  static unsigned long t = 0;
  if (millis() - t > 1000) { t = millis(); Serial.print(F("A0 = ")); Serial.println(readAvg()); }
}
