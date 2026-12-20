// AnalogRead: read A0 (PC0) with the 10-bit ADC and print the value over Serial.
#include <Arduino.h>
void setup() { Serial.begin(115200); }
void loop() {
  int v = analogRead(A0);
  Serial.print("A0 = ");
  Serial.println(v);
  delay(200);
}
