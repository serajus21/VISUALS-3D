#!/usr/bin/env python3
"""One-time patch of the documents for Phase 3b, the Bench (2026-12-09).

Run from simulators/arduino-uno/:  python3 -I tools/docpatch_phase3b.py
Each edit replaces or follows one exact anchor; if an anchor is missing the script stops before writing anything.
"""
import pathlib, sys

ROOT = pathlib.Path.cwd()
PROGRESS = ROOT.parent.parent / "_claude_data" / "PROGRESS.md"
edits = {}

def edit(path, old, new):
    edits.setdefault(path, []).append((old, new))

def after_line(path, prefix, text):
    """insert text after the single line that starts with prefix"""
    edits.setdefault(path, []).append(("@line", (prefix, text)))

# ---------------------------------------------------------------- PROVENANCE: the bodies
rows = [
 ("P-349", "ZU4: socket and ATmega328P", "socket 35.56 × 10.00 mm, 5.10 mm high (TE 1-2199298-9); chip D 34.67 mm, E1 7.24 mm, A2 3.43 mm, A1 0.38 mm min.",
  "`references/parts/TE-2199298-DIP-socket.pdf` (drawing 2199298 rev. A1); DS40002061B p. 644 (28P3)", "read"),
 ("P-350", "U3 ATmega16U2, QFN32", "5.00 × 5.00 mm, A 0.80–1.00 mm", "doc7799 p. 297", "read"),
 ("P-351", "U5 LMV358, VSSOP-8 (DGK)", "body 2.9–3.1 mm square, span 4.75–5.05 mm, 1.1 mm max", "TI SLOS263Y p. 34 (DGK0008A)", "read"),
 ("P-352", "U2 LP2985, SOT-23-5 (DBV)", "2.75–3.05 × 1.45–1.75 mm, span 2.6–3.0 mm, 1.45 mm max", "TI SLVS522S p. 40 (DBV0005A)", "read"),
 ("P-353", "U1 NCP1117, SOT-223", "D 6.50, E1 3.50, E 7.00 mm; A 1.80 mm max", "`references/parts/onsemi-NCP1117-D.pdf` p. 17 (case 318H)", "read"),
 ("P-354", "T1 FDN340P, SOT-23", "D 2.92, E1 1.40, E 2.51 mm; A 0.95, A1 0.05 mm (nominal)", "`references/parts/onsemi-FDN340P-D.pdf` p. 5 (case 527AG)", "read"),
 ("P-355", "X2 USB-B socket, Amphenol FCI 61729", "16.00 ± 0.3 deep, 12.2 wide, 10.30 ± 0.3 high on a 0.7 mm standoff; opening 8.45 × 7.78 mm",
  "`references/parts/Amphenol-61729.pdf` (drawing 61729 rev. AD, 2022-07-22)", "read"),
 ("P-356", "X1 power jack (stand-in)", "9.00 × 14.40 × 11.00 mm, barrel axis 6.50 mm above the board, opening 6.40 mm, pin 2.0 mm",
  "`references/parts/SameSky-PJ-102A.pdf` p. 2 (2025-03-11); Arduino names no part (UDS: \"power jack 2.1x5.5mm\")", "read; a stand-in"),
 ("P-357", "PC1, PC2 47 µF, Panasonic size D", "ø6.3 mm, L 5.4 mm, base 6.6 mm square (S series)", "`references/parts/Panasonic-AlElectrolytic-SMD-catalog.pdf` p. 19 (dimensions), p. 21 (EEE1EA470WP)", "read"),
 ("P-358", "RN1–RN4 CAY16", "B 3.20, D 1.60, E 0.50 mm (length, width, height); pitch 0.80 mm", "`references/parts/Bourns-CATCAY.pdf` p. 2", "read"),
 ("P-359", "Y1 16 MHz crystal, ECS-160-20-4X-DU", "HC-49USX: 11.35 × 4.65 mm max, 3.5 mm max (-4X), leads 4.88 mm apart", "`references/parts/ECS-HC-49USX.pdf` (Rev. 2017)", "read"),
 ("P-360", "Y2 CSTCE16M0V53-R0", "3.2 × 1.3 mm; height not given there (0.9 mm typical, distributors)", "`references/parts/Murata-CSTCE16M0V53-R0.pdf` p. 1 (printed 2026-12-09)", "read; height typical"),
 ("P-361", "F1 MF-MSMF050-2, 1812", "A 4.37–4.73, B 3.07–3.41, C 0.55–0.85 mm", "`references/parts/Bourns-MF-MSMF.pdf` p. 4", "read"),
 ("P-362", "D2, D3 CD1206-S01575", "3.00–3.40 × 1.30–1.70 × 0.75–0.95 mm, a 1206 moulded body (Arduino's package is named MINIMELF)", "`references/parts/Bourns-CD1206-S01575.pdf` p. 2", "read"),
 ("P-363", "Z1, Z2 CG0603MLC-05E", "L 1.60, W 0.80, A 0.45 mm", "`references/parts/Bourns-CG0402-0603MLC.pdf` p. 2", "read"),
 ("P-364", "Typical bodies", "0603 capacitors 1.6 × 0.8 × 0.8 mm, resistors × 0.45 mm; 0805 parts 2.0 × 1.25 × 0.85 mm, LEDs × 0.8 mm; ICSP headers: 2.54 mm insulator, posts 5.84 mm above it; board 1.6 mm",
  "EIA sizes and common practice; no maker named by Arduino", "typical"),
 ("P-365", "D1 \"M7\", SMB", "4.3 × 3.6 × 2.2 mm", "JEDEC DO-214AA, from general knowledge; no maker named", "typical"),
 ("P-366", "RESET switch TS42031-160R-TR-7260", "outline 5.7 × 4.0 mm from Arduino's footprint; height 2.5 mm", "no maker's drawing found (Arduino forum, 2018: not stocked by major distributors)", "typical; to be measured"),
 ("P-367", "Female headers \"8x1F-H8.5\" and the like", "8.51 mm high, 2.41 mm wide, 2.54 × n + 0.51 mm long", "`references/parts/Samtec-SSW-SSQ-F-226.pdf` (page F-226)", "read"),
 ("P-368", "The board's own geometry for the Bench", "parts, pads with their nets, top copper, vias, silkscreen", "`UNO-TH_Rev3e.brd` through `tools/bench_data.py` (`web/src/bench_data.js`)", "generated"),
]
P348_START = "| P-348 | U1 NCP1117-5.0 |"
after_line("docs/PROVENANCE.md", P348_START, "\n".join(f"| {a} | {b} | {c} | {d} | {e} |" for a, b, c, d, e in rows))

# ---------------------------------------------------------------- DECISIONS
after_line("docs/DECISIONS.md", "| D48 |",
 "| D49 | The Bench's multimeter | The meter is part of the circuit while it measures: one element between the two probed nets, and one "
 "solve of the whole board with the pins as they are driven at that moment; the board's own state is put back afterwards. Its "
 "specification is a typical handheld 3½-digit meter, stated here, not a particular model: volts through 10 MΩ; ohms from 1.0 V "
 "behind a resistor equal to the range (200 Ω to 20 MΩ), the reading V/I on the lowest range that holds it; diode test 3.0 V "
 "behind 2.2 kΩ, OL above 2.0 V; continuity on the 200 Ω range, sounding below 50 Ω. So that every header pin can be probed, the "
 "328P's other 17 port pins (drivers and protection diodes, driven from the emulator only while the meter measures) and the "
 "16U2's 7 spare pins (protection diodes) join the circuit. The chips' supply currents become loads that fade below 1.2 V "
 "(PROV), so an unpowered chip is no longer a resistor across its supply; every report at 5 V is unchanged. |\n"
 "| D50 | The Bench's drawing | three.js 0.187.0 (MIT), bundled into the one offline page. The board's geometry comes from "
 "UNO-TH_Rev3e.brd (`tools/bench_data.py`); each body's size from the maker's drawing (`web/src/bodies.js`, P-349 to P-367), "
 "marked typical on screen where none exists. Parts that carry no element of the circuit (headers, the DIP socket, the ICSP "
 "headers, solder jumpers) stay on the board. Tools: the hand (look, press RESET, plug and unplug), the soldering iron, the IC "
 "extractor (the 328P only), the multimeter, the magnifier; the USB cable and a 9 V adapter. The bottom side (the GROUND "
 "jumper) and the copper pours are not drawn. |")
edit("docs/DECISIONS.md",
 "What stays provisional: SPEC 8.26. Next: 3b, the Bench in 3D, after Serajus's review; its drawings are listed in `references/DOWNLOADS.md`.",
 "What stays provisional: SPEC 8.26. Next: 3b, the Bench in 3D, after Serajus's review; its drawings are listed in `references/DOWNLOADS.md`.\n"
 "- 2026-12-09: Phase 3 complete (3b, the Bench). The Uno in 3D in the Codespace page (a Bench view): built from Arduino's board "
 "file and the makers' drawings (P-349 to P-368), with the hand, soldering iron, IC extractor, multimeter and magnifier, the USB "
 "cable and a 9 V adapter. Every tool acts through the circuit: a part taken off leaves the solve, and the meter is a solve with "
 "the meter in it (D49, D50). T24 adds 7 checks of the meter against the node voltages and hand calculation; T16–T23 unchanged; "
 "all reports identical natively and as WebAssembly. Next: Phase 4, the Circuit Lab.")

edit("docs/DECISIONS.md", "| 3 Bench | 3D Uno,", "| 3 Bench (done 2026-12-09: 3a the circuit, 3b the Bench) | 3D Uno,")

# ---------------------------------------------------------------- SPEC: 6.7, 7.4, 8.30-8.34
edit("docs/SPEC.md", "\n## 7. Phase 0 outputs",
 "\n## 6.7 Phase 3b acceptance tests and results (2026-12-09)\n\n"
 "| Test | What is checked | Result |\n|---|---|---|\n"
 "| T24 Meter | On USB: the 5V and 3.3V pins against a solve of the whole board, by hand (the kept rail less L's 2.95 mA through "
 "0.3037 Ω: 4.9865 V); D13 high and low with Blink; an idle input reads 0 V; measuring leaves the board as it was. Unplugged: "
 "RN1's 10 kΩ in circuit, 9999.60 Ω, equal to the hand calculation with the solver's 1 nS shunts; F1 0.1500 Ω; the diode test "
 "on D1, 0.5538 V by bisection on its model, OL reversed; continuity through L2 and not across the supply. From a 9 V jack: "
 "the Vin pin 8.259 V | 7 checks pass (`tests/expected-bench-report.txt`, with T21–T23) |\n"
 "| Bench (visual) | The board drawn from the board file in Chromium (software WebGL) at 1400 × 860 and 820 × 1180: probes "
 "placed on the POWER header read 4.99 V; the iron takes C5 off, the extractor lifts the 328P, the USB plug comes out, and "
 "each change reaches the circuit | checked by hand on screenshots |\n"
 "\n## 7. Phase 0 outputs")
edit("docs/SPEC.md", "\n## 8. Discrepancies and open questions",
 "\n## 7.4 Phase 3 outputs\n\n| File | What it is |\n|---|---|\n"
 "| `circuit/` | The circuit solver (D43); from 3b also `CK_LOAD`, a chip's supply current that fades below 1.2 V (D49) |\n"
 "| `board/board_circuit.h`, `board/board_circuit.c`, `board/board_netlist.h` | The Uno's circuit (D44–D49), the multimeter (`bc_meter`) |\n"
 "| `board/uno.c` | `uno_part`, `uno_jack`, `uno_meter` |\n"
 "| `tests/circuit_tests.c`, `tests/bench_scenarios.c` and their expected reports | T20; T21–T24 |\n"
 "| `web/src/bench.js`, `web/src/bodies.js`, `web/src/bench_data.js` | The Bench: the 3D board and its tools; the bodies' sizes "
 "with their sources; the geometry from the board file |\n"
 "| `tools/board_netlist.py`, `tools/bench_data.py` | The netlist and the Bench's geometry, from Arduino's files |\n"
 "| `references/parts/` | The makers' data sheets and drawings (DOWNLOADS.md) |\n"
 "\n## 8. Discrepancies and open questions")
edit("docs/SPEC.md",
 "(*open*: measure the USB current and the VIN pin of a real board with the jack empty).\n",
 "(*open*: measure the USB current and the VIN pin of a real board with the jack empty).\n"
 "30. **The kept rails and the meter.** The rails the board keeps are solved when the power or the parts change; later pin "
 "changes update only the small groups (D44). The meter solves the whole board as it is, so it sees, for instance, L's 3 mA "
 "through the cable, F1 and T1: on USB the 5V pin reads 0.8 mV below the kept rail while L is lit. The meter is the more "
 "faithful of the two; the difference stays below a millivolt on the bare board.\n"
 "31. **The meter's specification.** D49's figures are those of a typical handheld meter, not of a named instrument; a real "
 "meter's ohms test voltage, diode-test current and continuity threshold differ from model to model, and in-circuit readings "
 "with them.\n"
 "32. **Bodies without a drawing.** The reset button (no maker's drawing; height 2.5 mm typical), D1, the 0603 and 0805 parts, "
 "the LEDs, the ICSP headers, the board's thickness and the resonator's height are typical (P-364 to P-366), and marked so on "
 "screen (*open*: measure the reset button and the board on a real Uno with calipers).\n"
 "33. **Chips below their supply.** The 1.2 V at which a chip's supply current is taken to fade (D49) is a typical figure for "
 "CMOS, not read from the 328P's or 16U2's data sheets.\n"
 "34. **Not drawn.** The bottom side (the GROUND solder jumper is there; it can still be cut in the Parts tab) and the copper "
 "pours, which the board file stores only as outlines.\n")

# ---------------------------------------------------------------- DOWNLOADS
edit("references/DOWNLOADS.md", "Status: *awaited*.",
 "Status: received 2026-12-09 and filed in `parts/`: Amphenol-61729, SameSky-PJ-102A, Murata-CSTCE16M0V53-R0, "
 "Panasonic-AlElectrolytic-SMD-catalog, Bourns-CATCAY, TE-2199298-DIP-socket, Samtec-SSW-SSQ-F-226, ECS-HC-49USX (their text in "
 "`text/`). The reset switch has no drawing (P-366).")

# ---------------------------------------------------------------- PROGRESS
after_line(PROGRESS, "- 2026-12-09: Simulator Phase 3a complete:",
 "- 2026-12-09: Simulator Phase 3 complete with 3b, the Bench: the Uno in 3D in the Codespace page (Bench view), bodies from "
 "the makers' drawings, tools (hand, iron, IC extractor, multimeter, magnifier, USB cable, 9 V adapter) acting through the "
 "circuit; T24 (meter) passes, all reports identical natively and as WebAssembly; artifact republished. Next: Phase 4, the "
 "Circuit Lab. Open for a real board: the reset button's height, the USB current and VIN with the jack empty (SPEC 8.29, 8.32).")

# ---------------------------------------------------------------- apply
texts = {}
for path, pairs in edits.items():
    p = pathlib.Path(path) if not isinstance(path, pathlib.Path) else path
    t = p.read_text(encoding="utf-8")
    for old, new in pairs:
        if old == "@line":
            prefix, text = new
            lines = t.split("\n")
            idx = [i for i, l in enumerate(lines) if l.startswith(prefix)]
            if len(idx) != 1:
                sys.exit(f"line {prefix!r} found {len(idx)} times in {p}; nothing written")
            lines.insert(idx[0] + 1, text)
            t = "\n".join(lines)
            continue
        if t.count(old) != 1:
            sys.exit(f"anchor found {t.count(old)} times in {p}: {old[:70]!r}... nothing written")
        t = t.replace(old, new)
    texts[p] = t
for p, t in texts.items():
    p.write_text(t, encoding="utf-8")
    print("patched", p)
