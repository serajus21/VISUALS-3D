# ArduinoCore-avr (vendored)

The part of Arduino's AVR core that the Codespace's compile helper (`tools/codespace_helper.py`) needs to build
a sketch as the Arduino IDE builds it: `cores/arduino`, `variants/standard`, `libraries` (EEPROM, HID, SPI,
SoftwareSerial, Wire), `boards.txt` and `platform.txt` (the recipes), and the shipped Optiboot binary.

- Source: https://github.com/arduino/ArduinoCore-avr
- Commit: 11b9130371e8447920edb65a75706a6c951e51fc (2026-07-01), the same checkout the tests were built from
- Files are copied unchanged. Nothing else of the repository is included.
- Licence: the core's source files carry the GNU Lesser General Public License, version 2.1 or later, in
  their own headers (for example `cores/arduino/wiring.c`); the libraries carry theirs in their files.
