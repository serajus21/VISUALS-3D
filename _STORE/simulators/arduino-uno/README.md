# Arduino Uno simulator

A browser-based simulator of the Arduino Uno R3, built from the official reference design: Bench, Codespace and Circuit Lab, sharing one space (one board, three views). Goals, decisions and phases: `docs/DECISIONS.md`. The specification, with a source for every value: `docs/SPEC.md` and `docs/PROVENANCE.md`.

## Layout

| Folder | What it holds |
|---|---|
| `docs/` | DECISIONS, SPEC, PROVENANCE, COMPONENTS |
| `references/` | Arduino's and Microchip's documents, the CAD files, ArduinoCore-avr extracts, photographs |
| `data/` | Values extracted by program from the references (board, registers, instructions) |
| `core/` | The ATmega328P emulator, in freestanding C (no C library): `include/avr.h` is its public interface; `src/` the chip; `wasm/api.c` the functions the browser calls |
| `board/` | The board around the chip: the 16U2, USB, RESET, the LEDs; the model of avrdude; the Circuit Lab (`lab.c`); the browser's interface (`wasm_api.c`) |
| `tests/` | T1 (instruction-by-instruction comparison with avr8js), T2–T15 (`scenarios.c`), T16–T19 (`board_scenarios.c`), T20 (`circuit_tests.c`), T21–T24 (`bench_scenarios.c`), T25–T34 (`lab_scenarios.c`), the real avrdude's logs (`realhost-logs/`), the speed test (`bench.c`), the test programs and their embedded hex |
| `tools/` | Board-data extraction, reference search, the Arduino build recipe, test-program rebuild; the compile helper (`codespace_helper.py`, `sketchbuild.py`); `realhost/` for running the real avrdude against the board |
| `vendor/` | The Arduino core the compile helper uses (unchanged copy; see its `SOURCE.md`) |
| `build/` | The WebAssembly modules (kept in git); native test programs appear here when built |
| `web/` | The Codespace: `index.html` (one offline file), its sources in `src/`, the example sketches in `examples/` |

## The Codespace

Two ways to open it:

- **To write your own code**: start the compile helper, then open http://127.0.0.1:8080 in a browser. The helper compiles with this laptop's avr-gcc and the Arduino core in `vendor/`. Stop it with Ctrl+C.

  ```
  sudo dnf install avr-gcc avr-gcc-c++ avr-libc avr-binutils
  python3 tools/codespace_helper.py
  ```

- **Just to try it**: open `web/index.html` by double-click (or the published artifact, on the tablet). The examples and any .hex file upload and run; your own code cannot be compiled there.

Verify (Ctrl+R) compiles; Upload (Ctrl+U) compiles and sends the program through Optiboot as the IDE does. The Serial Monitor resets the board when it connects, as a real Uno does. The Inspector shows registers, pins, I/O registers and memory, and can pause, step and slow the chip.

To rebuild the page after changing anything in `web/src/`, `board/` or `core/` (needs Node.js; `npm install` only once):

```
cd web && npm install && cd ..
make wasm
make web
```

## The Circuit Lab

The third view of the same page: a breadboard (BusBoard BB830 or BB400) beside the Uno. Choose a part above it and click holes to place it; wires also go into the Uno's header sockets. The Hand presses buttons and turns knobs (drag up or down), and a click on a part shows its current, voltage and warnings in the Lab tab. Every part comes from its maker's data sheet (`board/lab.c`); what no maker states is marked "assumed". The lab is part of the same circuit as the board, so a sketch uploaded in the Codespace drives it, and analogRead and digitalRead read it. Examples: the Lab's "Examples" button builds four circuits, and the sketch menu has three sketches for them (group "Circuit Lab").

## Running the tests on Fedora

All commands are run from this folder, `~/Documents/Unveiling_AI/simulators/arduino-uno`.

1. Install the tools once. `gcc` and `make` build and run the native tests; `clang` and `lld` build WebAssembly (`lld` provides the linker `wasm-ld`); `nodejs` runs WebAssembly outside the browser.

   ```
   sudo dnf install gcc make clang lld nodejs
   ```

2. Build the native test programs and run tests T2 to T34. The reports are printed and saved in `build/scenarios-native.txt` and `build/board_scenarios-native.txt`. T17 simulates a failed upload of 51 seconds, so the board tests take about half a minute.

   ```
   make test
   ```

3. Run them again and compare the reports with the recorded ones (`tests/expected-report.txt`, `tests/expected-board-report.txt`). Any change in behaviour, even one cycle, shows here.

   ```
   make check
   ```

4. Build the WebAssembly modules, run the same tests in Node.js, and compare the two reports byte for byte.

   ```
   make wasm
   make test-wasm
   ```

5. Measure the speed: 60 simulated seconds of Blink, natively and in WebAssembly.

   ```
   make bench
   make bench-wasm
   ```

6. Test T1 needs avr8js (MIT licence, the processor core of Wokwi) with the five corrections described in `tests/avr8js_corrections.py`. Install it in a folder of its own, copy it, correct the copy, and point the test at it:

   ```
   mkdir -p $HOME/avr8js-test
   cd $HOME/avr8js-test
   npm install avr8js@0.20.1
   cp -r node_modules/avr8js avr8js-corrected
   python3 $HOME/Documents/Unveiling_AI/simulators/arduino-uno/tests/avr8js_corrections.py avr8js-corrected
   cd $HOME/Documents/Unveiling_AI/simulators/arduino-uno
   AVR8JS=$HOME/avr8js-test/avr8js-corrected make t1
   ```

GCC 14 and newer accept `-std=c23`, the Makefile's default. An older compiler calls the same standard `c2x`: `make STD=-std=c2x test`.

## Rebuilding the test programs

`tests/programs_hex.h` embeds the compiled test programs, so the tests need no files at run time (WebAssembly has no file system). To rebuild them from `tests/programs/`:

```
ARDUINO_CORE=$HOME/path/to/ArduinoCore-avr tools/build_test_programs.sh /tmp/test-programs
```

The embedded hex was made with avr-gcc 7.3.0, the version the Arduino IDE ships, and the script reproduces it byte for byte with that compiler. Fedora's avr-gcc 15.3 produces different (working) code, so several cycle counts in the report would differ slightly from `tests/expected-report.txt`. The library sketches (SPI, Wire) are built from the same ArduinoCore-avr commit.
