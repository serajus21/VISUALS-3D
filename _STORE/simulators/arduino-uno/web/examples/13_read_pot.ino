// Circuit Lab: a potentiometer between 5 V and ground, its middle pin (the wiper) on A0.
// Build it from the Lab's Examples: "A potentiometer on A0".
//
// analogRead compares the pin's voltage with the supply: code = voltage x 1024 / supply, at most 1023.
// Turn the knob (drag it up or down) and watch the numbers.

void setup() {
  Serial.begin(9600);
}

void loop() {
  int code = analogRead(A0);
  float volts = code * 5.0 / 1024.0;              // back from the code to volts, taking the supply as 5 V
  Serial.print(code);
  Serial.print("   about ");
  Serial.print(volts, 2);
  Serial.println(" V");
  delay(200);
}
