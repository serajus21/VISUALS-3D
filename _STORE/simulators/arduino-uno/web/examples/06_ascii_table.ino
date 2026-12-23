// ASCII table
// Prints every printable character with its value in decimal, hexadecimal, octal and binary.
// Set the Serial Monitor to 9600 baud.

void setup() {
  Serial.begin(9600);
  Serial.println("ASCII table");
  for (int c = 33; c <= 126; c++) {
    Serial.write(c);
    Serial.print("   dec: "); Serial.print(c);
    Serial.print(", hex: "); Serial.print(c, HEX);
    Serial.print(", oct: "); Serial.print(c, OCT);
    Serial.print(", bin: "); Serial.println(c, BIN);
  }
}

void loop() {
}
