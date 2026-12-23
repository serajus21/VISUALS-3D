// Hello, Serial
// Open the Serial Monitor at 9600 baud. Once a second the board says hello and counts.
// Opening the monitor restarts the board, as on a real Uno, so the count starts again at 1.

unsigned long count = 0;

void setup() {
  Serial.begin(9600);
  Serial.println("Hello! I am an ATmega328P, running at 16 MHz.");
}

void loop() {
  count++;
  Serial.print("Second ");
  Serial.print(count);
  Serial.print(": millis() says ");
  Serial.println(millis());
  delay(1000);
}
