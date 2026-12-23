#!/usr/bin/env python3
"""avr8js_corrections.py — apply five corrections to a copy of avr8js before test T1.

Test T1 compares our core with avr8js (github.com/wokwi/avr8js), instruction by instruction. The first
runs (2026-12-08, avr8js 0.20.1; the same lines are in master, 0.21.1) found five faults in avr8js.
Each was settled against the AVR Instruction Set Manual DS40002198C:

  1. H flag (11 places: ADD, ADC, SUB, SUBI, SBC, SBCI, CP, CPC, CPI, NEG, SBIW):
     avr8js computes `1 & (...)`, i.e. the carry out of bit 0. The ISA's formula uses Rd3, Rr3, R3:
     "Set if there was a carry from bit 3" (ISA p. 25, ADD). Corrected to `8 & (...)`.
  2. FMULSU: Z is set when the result is non-zero; the ISA says "Set if the result is 0x0000" (ISA p. 71).
  3. NEG: V is tested as `128 === R` on an unmasked JavaScript number (0 - 0x80 = -128), so it is
     never set; the ISA: V "set if the result is 0x80" (ISA p. 93). Corrected to `128 === (R & 0xff)`.
  4. SBIW: H is cleared and recomputed; the ISA's flag table shows H unaffected (ISA p. 109).
  5. CBI: 1 cycle; on the AVRe core it takes 2 (ISA p. 50, Table 6-33; DS p. 627). (SBI is right: 2.)

Usage: python3 tests/avr8js_corrections.py PATH/TO/COPY/OF/avr8js
"""
import sys, os

root = sys.argv[1]
path = os.path.join(root, "dist", "cjs", "cpu", "instruction.js")
s = open(path).read()

n_h = s.count("sreg |= 1 & (")
s = s.replace("sreg |= 1 & (", "sreg |= 8 & (")                                            # 1

old = "(0xffff & R ? 2 : 0) | ((v1 * v2) & 0x8000 ? 1 : 0);\n        cpu.cycles++;\n    }\n    else if (opcode === 0x9509)"
assert s.count(old) == 1, "FMULSU line not found"
s = s.replace(old, old.replace("(0xffff & R ? 2 : 0)", "(0xffff & R ? 0 : 2)"))         # 2

old = "        sreg |= 128 === R ? 8 : 0;\n        sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;\n        sreg |= R ? 1 : 0;\n        sreg |= 8 & (R | value) ? 0x20 : 0;"
assert s.count(old) == 1, "NEG lines not found"
s = s.replace(old, old.replace("128 === R", "128 === (R & 0xff)"))                        # 3

i = s.find("/* SBIW, 1001 0111 KKdd KKKK */"); j = s.find("cpu.data[95] = sreg;", i)
seg = s[i:j].replace("let sreg = cpu.data[95] & 0xc0;", "let sreg = cpu.data[95] & 0xe0;")
seg = "\n".join(l for l in seg.split("\n") if "? 0x20 : 0" not in l)
s = s[:i] + seg + s[j:]                                                                     # 4

old = "        cpu.writeData((A >> 3) + 32, R & ~mask, mask);\n    }"
assert s.count(old) == 1, "CBI lines not found"
s = s.replace(old, "        cpu.writeData((A >> 3) + 32, R & ~mask, mask);\n        cpu.cycles++;\n    }")  # 5

open(path, "w").write(s)
print(f"avr8js corrected: H in {n_h} places, FMULSU Z, NEG V, SBIW H, CBI cycles")
