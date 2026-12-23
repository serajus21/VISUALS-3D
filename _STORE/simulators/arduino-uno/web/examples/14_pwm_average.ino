// Circuit Lab: pin 9 through 10 kOhm into a 10 uF capacitor, the meter (volts) across the capacitor.
// Build it from the Lab's Examples: "Pin 9's PWM through an RC filter".
//
// analogWrite does not give a voltage: it switches the pin on and off 490 times a second, on for
// value/255 of the time. The resistor and the capacitor smooth that square wave to its average, which
// is what the meter reads. Each step waits 3 s: about 30 time constants of 10 kOhm and 10 uF.

void setup() {
  Serial.begin(9600);
}

void loop() {
  for (int value = 0; value <= 255; value += 51) {
    analogWrite(9, value);
    Serial.print("analogWrite(9, ");
    Serial.print(value);
    Serial.print(")   the average should be about ");
    Serial.print(5.0 * value / 255.0, 2);
    Serial.println(" V");
    delay(3000);
  }
}
