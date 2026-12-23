#!/usr/bin/env bash
# arduino_build.sh — build an Arduino Uno sketch exactly as the Arduino IDE does,
# following the recipes in ArduinoCore-avr's platform.txt (SPEC P-317).
#
# Usage:
#   tools/arduino_build.sh SKETCH.ino OUTPUT_DIR
# Environment:
#   ARDUINO_CORE   path to an ArduinoCore-avr checkout (required)
#   AVR_GCC_DIR    directory holding avr-gcc etc. (optional; default: from PATH)
#
# Output: OUTPUT_DIR/SKETCH.elf, .hex, .lst (disassembly) and size.txt
#
# Simplification (stated, not hidden): the IDE's sketch preprocessor also generates
# function prototypes. This script only prepends '#include <Arduino.h>' and a #line
# directive, so functions must be defined before they are used.
# Libraries: like the IDE, a library (ArduinoCore-avr's libraries/, then vendor/libraries/) is used when the sketch,
# or a library it uses, includes one of its headers; its sources are compiled and linked as object files.
set -euo pipefail

ino="$1"; out="$2"
core="${ARDUINO_CORE:?set ARDUINO_CORE to an ArduinoCore-avr checkout}"
bin="${AVR_GCC_DIR:+$AVR_GCC_DIR/}"
name="$(basename "$ino" .ino)"
mkdir -p "$out/core"

# Values from boards.txt (uno.*) and platform.txt
MCU=atmega328p
F_CPU=16000000L
DEFS="-mmcu=$MCU -DF_CPU=$F_CPU -DARDUINO=10819 -DARDUINO_AVR_UNO -DARDUINO_ARCH_AVR"
INC="-I$core/cores/arduino -I$core/variants/standard"
CFLAGS="-c -g -Os -w -std=gnu11 -ffunction-sections -fdata-sections -MMD -flto -fno-fat-lto-objects"
CXXFLAGS="-c -g -Os -w -std=gnu++11 -fpermissive -fno-exceptions -ffunction-sections -fdata-sections -fno-threadsafe-statics -Wno-error=narrowing -MMD -flto"
SFLAGS="-c -g -x assembler-with-cpp -flto -MMD"

# 1. The core, compiled once into core.a
if [ ! -f "$out/core/core.a" ]; then
  for f in "$core"/cores/arduino/*.c; do
    "${bin}avr-gcc" $CFLAGS $DEFS $INC "$f" -o "$out/core/$(basename "$f").o"; done
  for f in "$core"/cores/arduino/*.cpp; do
    "${bin}avr-g++" $CXXFLAGS $DEFS $INC "$f" -o "$out/core/$(basename "$f").o"; done
  for f in "$core"/cores/arduino/*.S; do
    "${bin}avr-gcc" $SFLAGS $DEFS $INC "$f" -o "$out/core/$(basename "$f").o"; done
  for o in "$out"/core/*.o; do "${bin}avr-gcc-ar" rcs "$out/core/core.a" "$o"; done
fi

# 2. Libraries the sketch includes, found as the IDE finds them (tools/sketchbuild.py: ArduinoCore-avr's own, then
#    vendor/libraries; src/ compiled recursively, or an older library's root and utility/; followed transitively)
libobjs=()
libs="$(python3 "$(dirname "$0")/sketchbuild.py" --libs "$core" "$ino")"
while IFS=$'\t' read -r lib libinc files; do
  [ -n "$lib" ] && INC="$INC -I$libinc -I$libinc/utility"
done <<< "$libs"
while IFS=$'\t' read -r -a f; do
  [ "${#f[@]}" -ge 2 ] || continue
  lib="${f[0]}"; mkdir -p "$out/libraries/$lib"
  for src in "${f[@]:2}"; do
    rel="${src#"${f[1]}"/}"; o="$out/libraries/$lib/${rel//\//_}.o"   # src/avr/Servo.cpp and src/sam/Servo.cpp apart
    case "$src" in
      *.c)   "${bin}avr-gcc" $CFLAGS $DEFS $INC -I"$(dirname "$src")" "$src" -o "$o" ;;
      *.cpp) "${bin}avr-g++" $CXXFLAGS $DEFS $INC -I"$(dirname "$src")" "$src" -o "$o" ;;
      *.S)   "${bin}avr-gcc" $SFLAGS $DEFS $INC "$src" -o "$o" ;;
    esac
    libobjs+=("$o"); done
done <<< "$libs"

# 3. The sketch
{ echo '#include <Arduino.h>'; echo "#line 1 \"$(basename "$ino")\""; cat "$ino"; } > "$out/$name.ino.cpp"
"${bin}avr-g++" $CXXFLAGS $DEFS $INC "$out/$name.ino.cpp" -o "$out/$name.ino.cpp.o"

# 4. Link, then convert (recipe.c.combine.pattern, recipe.objcopy.hex.pattern)
"${bin}avr-gcc" -w -Os -g -flto -fuse-linker-plugin -Wl,--gc-sections -mmcu=$MCU \
  -o "$out/$name.elf" "$out/$name.ino.cpp.o" "${libobjs[@]}" "$out/core/core.a" "-L$out" -lm
"${bin}avr-objcopy" -O ihex -R .eeprom "$out/$name.elf" "$out/$name.hex"
"${bin}avr-objdump" -d "$out/$name.elf" > "$out/$name.lst"
"${bin}avr-size" -A "$out/$name.elf" > "$out/size.txt"
text=$(awk '$1==".text"{print $2}' "$out/size.txt"); data=$(awk '$1==".data"{print $2}' "$out/size.txt")
echo "Sketch uses $((text + data)) bytes of program storage space. Maximum is 32256 bytes."
