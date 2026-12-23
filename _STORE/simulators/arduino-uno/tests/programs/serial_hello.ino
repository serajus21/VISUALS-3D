// Test T4: the hardware serial port at 9600 baud. HardwareSerial chooses U2X0 = 1 and UBRR0 = 207,
// so each bit should last 8 x (207 + 1) = 1664 cycles. The test decodes the waveform on PD1 (TX).
void setup() {
  Serial.begin(9600);
  Serial.print("Hello");
}

void loop() {
}
