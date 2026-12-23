#!/usr/bin/env bash
# build_test_programs.sh — rebuild every program the tests run, then regenerate tests/programs_hex.h.
#
# Usage (from simulators/arduino-uno/):
#   ARDUINO_CORE=/path/to/ArduinoCore-avr tools/build_test_programs.sh BUILD_DIR
#
# Needs avr-gcc, avr-objcopy and avr-libc (Fedora: avr-gcc avr-gcc-c++ avr-binutils avr-libc), and an
# ArduinoCore-avr checkout for the two sketches. The embedded hex in tests/programs_hex.h was made with
# avr-gcc 7.3.0, the version the Arduino IDE ships; a newer avr-gcc gives working but different code, so
# the cycle counts printed by T2 and T4 will differ slightly (the tests themselves still pass).
set -euo pipefail
out="${1:?give a build directory}"
here="$(cd "$(dirname "$0")/.." && pwd)"
p="$here/tests/programs"
mkdir -p "$out"

# 1. The Arduino sketches, built as the IDE builds them
for n in blink serial_hello serial_echo pwm_pins tone_1k analog_read spi_master wire_master wire_slave; do
  "$here/tools/arduino_build.sh" "$p/$n.ino" "$out/$n"
done

# 2. The bare-metal programs.
#    baremetal_blink.S uses avr-libc's start-up code (vector table, then main);
#    irq_timing.S brings its own vector table, so the start-up files are left out (-nostartfiles);
#    eeprom_rw.c is ordinary C with avr-libc's EEPROM routines.
avr-gcc -mmcu=atmega328p -o "$out/baremetal_blink.elf" "$p/baremetal_blink.S"
avr-gcc -mmcu=atmega328p -nostartfiles -o "$out/irq_timing.elf" "$p/irq_timing.S"
for n in eeprom_rw adc_regs adc_autotrig acomp spi_slave bod_test t2_async; do
  avr-gcc -mmcu=atmega328p -Os -o "$out/$n.elf" "$p/$n.c"
done
for n in baremetal_blink irq_timing eeprom_rw adc_regs adc_autotrig acomp spi_slave bod_test t2_async; do
  avr-objcopy -O ihex -R .eeprom "$out/$n.elf" "$out/$n.hex"
done

# 3. Optiboot: the binary Arduino ships, unmodified (SPEC D13)
optiboot="${ARDUINO_CORE:?}/bootloaders/optiboot/optiboot_atmega328.hex"

python3 "$here/tools/hex2c.py" \
  OPTIBOOT="$optiboot" \
  BLINK="$out/blink/blink.hex" \
  BAREMETAL="$out/baremetal_blink.hex" \
  SERIAL_HELLO="$out/serial_hello/serial_hello.hex" \
  SERIAL_ECHO="$out/serial_echo/serial_echo.hex" \
  IRQ_TIMING="$out/irq_timing.hex" \
  EEPROM_RW="$out/eeprom_rw.hex" \
  PWM_PINS="$out/pwm_pins/pwm_pins.hex" \
  TONE_1K="$out/tone_1k/tone_1k.hex" \
  ANALOG_READ="$out/analog_read/analog_read.hex" \
  ADC_REGS="$out/adc_regs.hex" \
  ADC_AUTOTRIG="$out/adc_autotrig.hex" \
  ACOMP="$out/acomp.hex" \
  SPI_MASTER="$out/spi_master/spi_master.hex" \
  SPI_SLAVE="$out/spi_slave.hex" \
  WIRE_MASTER="$out/wire_master/wire_master.hex" \
  WIRE_SLAVE="$out/wire_slave/wire_slave.hex" \
  BOD_TEST="$out/bod_test.hex" \
  T2_ASYNC="$out/t2_async.hex" > "$here/tests/programs_hex.h.new"
echo "wrote tests/programs_hex.h.new; compare it with tests/programs_hex.h, then rename it"

# 4. Phase 4: the Circuit Lab's test program, in a header of its own
"$here/tools/arduino_build.sh" "$p/lab_io.ino" "$out/lab_io"
python3 "$here/tools/hex2c.py" LAB_IO="$out/lab_io/lab_io.hex" > "$here/tests/lab_programs_hex.h.new"
echo "wrote tests/lab_programs_hex.h.new; compare it with tests/lab_programs_hex.h, then rename it"

# 5. Phase 5a: the parts' test program
"$here/tools/arduino_build.sh" "$p/parts_5a.ino" "$out/parts_5a"
python3 "$here/tools/hex2c.py" PARTS_5A="$out/parts_5a/parts_5a.hex" > "$here/tests/lab5_programs_hex.h.new"
echo "wrote tests/lab5_programs_hex.h.new; compare it with tests/lab5_programs_hex.h, then rename it"

# 6. Phase 5b: one sketch per part that keeps time, built with the libraries in vendor/libraries
for n in p5b_servo p5b_sonar p5b_ds18b20 p5b_dht p5b_encoder p5b_stepper; do
  "$here/tools/arduino_build.sh" "$p/$n.ino" "$out/$n"
done
python3 "$here/tools/hex2c.py" \
  SERVO="$out/p5b_servo/p5b_servo.hex" \
  SONAR="$out/p5b_sonar/p5b_sonar.hex" \
  DS18="$out/p5b_ds18b20/p5b_ds18b20.hex" \
  DHTS="$out/p5b_dht/p5b_dht.hex" \
  ENC="$out/p5b_encoder/p5b_encoder.hex" \
  STEP="$out/p5b_stepper/p5b_stepper.hex" > "$here/tests/lab5b_programs_hex.h.new"
echo "wrote tests/lab5b_programs_hex.h.new; compare it with tests/lab5b_programs_hex.h, then rename it"
