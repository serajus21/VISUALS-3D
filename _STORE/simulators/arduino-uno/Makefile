# Makefile — the ATmega328P emulator core (Phases 1 and 1b), the board (Phase 2), and their tests.
#
#   make              build the native test programs (build/scenarios, build/board_scenarios, build/bench)
#   make test         run tests T2-T42 natively
#   make check        run them and compare the reports with tests/expected-*.txt, byte for byte
#   make bench        measure the speed natively (60 simulated seconds of Blink)
#   make wasm         build the WebAssembly modules (needs clang and lld), including build/uno.wasm for the Codespace
#   make test-wasm    run T2-T42 as WebAssembly in Node.js and compare with the native reports, byte for byte
#   make web          bundle the Codespace into web/index.html (needs Node.js and, once, cd web && npm install)
#   make t1           differential test T1 against avr8js (needs Node.js and the corrected avr8js; see README)
#
# Fedora packages: gcc make clang lld nodejs. GCC 14 or newer knows -std=c23; older GCC (and Clang 17 or
# older) call the same standard c2x, so on those run, for example:  make STD=-std=c2x

ifeq ($(origin CC),default)
CC      := gcc
endif
CLANG   ?= clang
STD     ?= -std=c23
CFLAGS  ?= -O2 -Wall -Wextra
CORE    := $(wildcard core/src/*.c)
HDRS    := core/include/avr.h $(wildcard core/src/*.h)
CIRCUIT := circuit/circuit.c circuit/cmath.c
BOARD   := board/uno.c board/avrdude_model.c board/board_circuit.c board/lab.c $(CIRCUIT)
BHDRS   := board/uno.h board/avrdude_model.h board/board_circuit.h board/board_netlist.h board/lab.h board/lab5b.c circuit/circuit.h

WASMFLAGS := --target=wasm32 $(STD) -O2 -ffreestanding -nostdlib -DAVR_FREESTANDING -Wall -Wextra \
             -Wl,--no-entry -Wl,--export-memory

all: build/scenarios build/board_scenarios build/circuit_tests build/bench_scenarios build/lab_scenarios build/lab5_scenarios build/lab5b_scenarios build/bench

build:
	mkdir -p build

build/scenarios: tests/scenarios.c tests/programs_hex.h $(CORE) $(HDRS) | build
	$(CC) $(STD) $(CFLAGS) -I core/include -o $@ tests/scenarios.c $(CORE)

build/board_scenarios: tests/board_scenarios.c tests/programs_hex.h tests/avrdude_transcripts.h $(BOARD) $(BHDRS) $(CORE) $(HDRS) | build
	$(CC) $(STD) $(CFLAGS) -I core/include -o $@ tests/board_scenarios.c $(BOARD) $(CORE)

build/circuit_tests: tests/circuit_tests.c $(CIRCUIT) circuit/circuit.h | build
	$(CC) $(STD) $(CFLAGS) -o $@ tests/circuit_tests.c $(CIRCUIT)

build/bench_scenarios: tests/bench_scenarios.c tests/programs_hex.h $(BOARD) $(BHDRS) $(CORE) $(HDRS) | build
	$(CC) $(STD) $(CFLAGS) -I core/include -o $@ tests/bench_scenarios.c $(BOARD) $(CORE)

build/lab_scenarios: tests/lab_scenarios.c tests/lab_programs_hex.h tests/programs_hex.h $(BOARD) $(BHDRS) $(CORE) $(HDRS) | build
	$(CC) $(STD) $(CFLAGS) -I core/include -o $@ tests/lab_scenarios.c $(BOARD) $(CORE)

build/lab5_scenarios: tests/lab5_scenarios.c tests/lab5_programs_hex.h tests/programs_hex.h $(BOARD) $(BHDRS) $(CORE) $(HDRS) | build
	$(CC) $(STD) $(CFLAGS) -I core/include -o $@ tests/lab5_scenarios.c $(BOARD) $(CORE)

build/lab5b_scenarios: tests/lab5b_scenarios.c tests/lab5b_programs_hex.h tests/lab5_programs_hex.h tests/programs_hex.h $(BOARD) $(BHDRS) $(CORE) $(HDRS) | build
	$(CC) $(STD) $(CFLAGS) -I core/include -o $@ tests/lab5b_scenarios.c $(BOARD) $(CORE)

build/bench: tests/bench.c tests/programs_hex.h $(CORE) $(HDRS) | build
	$(CC) $(STD) $(CFLAGS) -I core/include -o $@ tests/bench.c $(CORE)

test: build/scenarios build/board_scenarios build/circuit_tests build/bench_scenarios build/lab_scenarios build/lab5_scenarios build/lab5b_scenarios
	./build/scenarios | tee build/scenarios-native.txt
	./build/board_scenarios | tee build/board_scenarios-native.txt
	./build/circuit_tests | tee build/circuit_tests-native.txt
	./build/bench_scenarios | tee build/bench_scenarios-native.txt
	./build/lab_scenarios | tee build/lab_scenarios-native.txt
	./build/lab5_scenarios | tee build/lab5_scenarios-native.txt
	./build/lab5b_scenarios | tee build/lab5b_scenarios-native.txt

check: build/scenarios build/board_scenarios build/circuit_tests build/bench_scenarios build/lab_scenarios build/lab5_scenarios build/lab5b_scenarios
	./build/scenarios > build/scenarios-native.txt; cmp build/scenarios-native.txt tests/expected-report.txt && echo "CHECK: the report matches tests/expected-report.txt exactly"
	./build/board_scenarios > build/board_scenarios-native.txt; cmp build/board_scenarios-native.txt tests/expected-board-report.txt && echo "CHECK: the board report matches tests/expected-board-report.txt exactly"
	./build/circuit_tests > build/circuit_tests-native.txt; cmp build/circuit_tests-native.txt tests/expected-circuit-report.txt && echo "CHECK: the circuit report matches tests/expected-circuit-report.txt exactly"
	./build/bench_scenarios > build/bench_scenarios-native.txt; cmp build/bench_scenarios-native.txt tests/expected-bench-report.txt && echo "CHECK: the bench report matches tests/expected-bench-report.txt exactly"
	./build/lab_scenarios > build/lab_scenarios-native.txt; cmp build/lab_scenarios-native.txt tests/expected-lab-report.txt && echo "CHECK: the lab report matches tests/expected-lab-report.txt exactly"
	./build/lab5_scenarios > build/lab5_scenarios-native.txt; cmp build/lab5_scenarios-native.txt tests/expected-lab5-report.txt && echo "CHECK: the Phase 5a report matches tests/expected-lab5-report.txt exactly"
	./build/lab5b_scenarios > build/lab5b_scenarios-native.txt; cmp build/lab5b_scenarios-native.txt tests/expected-lab5b-report.txt && echo "CHECK: the Phase 5b report matches tests/expected-lab5b-report.txt exactly"

bench: build/bench
	./build/bench

wasm: build/avr.wasm build/uno.wasm build/scenarios.wasm build/board_scenarios.wasm build/circuit_tests.wasm build/bench_scenarios.wasm build/lab_scenarios.wasm build/lab5_scenarios.wasm build/lab5b_scenarios.wasm build/bench.wasm

build/avr.wasm: core/wasm/api.c $(CORE) $(HDRS) | build
	$(CLANG) $(WASMFLAGS) -I core/include -o $@ $(CORE) core/wasm/api.c

# The board for the Codespace: the chip, the 16U2 and the USB cable, and the model of avrdude
build/uno.wasm: board/wasm_api.c $(BOARD) $(BHDRS) $(CORE) $(HDRS) | build
	$(CLANG) $(WASMFLAGS) -I core/include -o $@ board/wasm_api.c $(BOARD) $(CORE)

# The tests keep large tables (recorded pin events) on the stack, hence the 1 MiB stack.
build/scenarios.wasm: tests/scenarios.c tests/programs_hex.h $(CORE) $(HDRS) | build
	$(CLANG) $(WASMFLAGS) -Wl,-z,stack-size=1048576 -I core/include -o $@ tests/scenarios.c $(CORE)

build/board_scenarios.wasm: tests/board_scenarios.c tests/programs_hex.h tests/avrdude_transcripts.h $(BOARD) $(BHDRS) $(CORE) $(HDRS) | build
	$(CLANG) $(WASMFLAGS) -Wl,-z,stack-size=1048576 -I core/include -o $@ tests/board_scenarios.c $(BOARD) $(CORE)

build/circuit_tests.wasm: tests/circuit_tests.c $(CIRCUIT) circuit/circuit.h core/src/util.c | build
	$(CLANG) $(WASMFLAGS) -I core/include -o $@ tests/circuit_tests.c $(CIRCUIT) core/src/util.c

build/bench_scenarios.wasm: tests/bench_scenarios.c tests/programs_hex.h $(BOARD) $(BHDRS) $(CORE) $(HDRS) | build
	$(CLANG) $(WASMFLAGS) -Wl,-z,stack-size=1048576 -I core/include -o $@ tests/bench_scenarios.c $(BOARD) $(CORE)

build/lab_scenarios.wasm: tests/lab_scenarios.c tests/lab_programs_hex.h tests/programs_hex.h $(BOARD) $(BHDRS) $(CORE) $(HDRS) | build
	$(CLANG) $(WASMFLAGS) -Wl,-z,stack-size=1048576 -I core/include -o $@ tests/lab_scenarios.c $(BOARD) $(CORE)

build/lab5_scenarios.wasm: tests/lab5_scenarios.c tests/lab5_programs_hex.h tests/programs_hex.h $(BOARD) $(BHDRS) $(CORE) $(HDRS) | build
	$(CLANG) $(WASMFLAGS) -Wl,-z,stack-size=1048576 -I core/include -o $@ tests/lab5_scenarios.c $(BOARD) $(CORE)

build/lab5b_scenarios.wasm: tests/lab5b_scenarios.c tests/lab5b_programs_hex.h tests/lab5_programs_hex.h tests/programs_hex.h $(BOARD) $(BHDRS) $(CORE) $(HDRS) | build
	$(CLANG) $(WASMFLAGS) -Wl,-z,stack-size=1048576 -I core/include -o $@ tests/lab5b_scenarios.c $(BOARD) $(CORE)

build/bench.wasm: tests/bench.c tests/programs_hex.h $(CORE) $(HDRS) | build
	$(CLANG) $(WASMFLAGS) -I core/include -o $@ tests/bench.c $(CORE)

test-wasm: build/scenarios.wasm build/board_scenarios.wasm build/circuit_tests.wasm build/bench_scenarios.wasm build/lab_scenarios.wasm build/lab5_scenarios.wasm build/lab5b_scenarios.wasm test
	node tests/run_scenarios_wasm.mjs
	cmp build/scenarios-native.txt build/scenarios-wasm.txt && echo "IDENTICAL: native and WebAssembly reports match byte for byte"
	node tests/run_scenarios_wasm.mjs board_scenarios
	cmp build/board_scenarios-native.txt build/board_scenarios-wasm.txt && echo "IDENTICAL: the board reports match byte for byte"
	node tests/run_scenarios_wasm.mjs circuit_tests
	cmp build/circuit_tests-native.txt build/circuit_tests-wasm.txt && echo "IDENTICAL: the circuit reports match byte for byte"
	node tests/run_scenarios_wasm.mjs bench_scenarios
	cmp build/bench_scenarios-native.txt build/bench_scenarios-wasm.txt && echo "IDENTICAL: the bench reports match byte for byte"
	node tests/run_scenarios_wasm.mjs lab_scenarios
	cmp build/lab_scenarios-native.txt build/lab_scenarios-wasm.txt && echo "IDENTICAL: the lab reports match byte for byte"
	node tests/run_scenarios_wasm.mjs lab5_scenarios
	cmp build/lab5_scenarios-native.txt build/lab5_scenarios-wasm.txt && echo "IDENTICAL: the Phase 5a reports match byte for byte"
	node tests/run_scenarios_wasm.mjs lab5b_scenarios
	cmp build/lab5b_scenarios-native.txt build/lab5b_scenarios-wasm.txt && echo "IDENTICAL: the Phase 5b reports match byte for byte"

web: build/uno.wasm
	cd web && node build.mjs

bench-wasm: build/bench.wasm
	node tests/run_bench_wasm.mjs

t1: build/avr.wasm
	node tests/t1_diff_avr8js.mjs 6

.PHONY: all test check bench wasm test-wasm bench-wasm t1 web
