# Bench sketches

Compiled on 11 December 2026 for the Bench (`js/levels/bench.js`), with avr-gcc 7.3.0 (Atmel 3.7.0, Ubuntu
package `gcc-avr`) and the Arduino AVR core (github.com/arduino/ArduinoCore-avr, commit 11b9130),
with the same options as the Arduino IDE for the Uno (`-mmcu=atmega328p -DF_CPU=16000000L -Os -flto`, ...).

| Sketch | What it shows | Flash | Globals |
|---|---|---|---|
| blink.cpp | pin 13 (PB5) on and off each second | 924 B | 9 B |
| fade.cpp | analogWrite on pin 9 (PB1, Timer1 PWM, about 490 Hz) | 1,122 B | 13 B |
| analog.cpp | analogRead(A0) printed over Serial at 115,200 baud | 1,876 B | 194 B |
| hello.cpp | Serial.print at 115,200 baud | 1,808 B | 224 B |
| fastpin.cpp | digitalWrite against direct PORTB writes, on the oscilloscope | 860 B | 9 B |

Your own sketch: in the Arduino IDE choose Sketch > Export Compiled Binary, then load the `.hex`
(the one without "with_bootloader") with the Bench's "Load your .hex" button.
