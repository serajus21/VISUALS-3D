// Hello: Serial at 115200 baud. Each line counts up; the TX LED flickers on a real board.
#include <Arduino.h>
unsigned long n = 0;
void setup() { Serial.begin(115200); }
void loop() {
  Serial.print("Hello from the ATmega328P, line ");
  Serial.println(n++);
  delay(500);
}
