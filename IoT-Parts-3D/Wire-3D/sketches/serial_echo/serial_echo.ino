// serial_echo: see the bytes that cross the USB cable (Wire-3D bench, extra).
//
// Every byte the laptop sends arrives at the ATmega328P exactly as during an upload: USB packet to the
// 16U2, then UART at the chosen baud rate. This sketch prints each byte in hexadecimal and binary.
// In the Serial Monitor (115200 baud, "No line ending"), type 0 and press Enter: you sent 0x30, the
// same byte avrdude sends first (STK_GET_SYNC). A space is 0x20 (CRC_EOP).
//
// From a Fedora terminal you can also send raw bytes (close the Serial Monitor first):
//   stty -F /dev/ttyACM0 115200 raw -echo
//   printf '\x30\x20' > /dev/ttyACM0
// (Opening the port resets the Uno; wait two seconds before the printf, or the bytes reach the bootloader.)

void setup() {
  Serial.begin(115200);
  Serial.println(F("serial_echo: type something"));
}

void loop() {
  while (Serial.available()) {
    byte b = Serial.read();
    Serial.print(F("0x"));
    if (b < 0x10) Serial.print('0');
    Serial.print(b, HEX);
    Serial.print(F("  "));
    for (int i = 7; i >= 0; i--) Serial.print((b >> i) & 1);
    Serial.print(F("  on the UART wire (LSB first): start 0 "));
    for (int i = 0; i < 8; i++) Serial.print((b >> i) & 1);
    Serial.println(F(" stop 1"));
  }
}
