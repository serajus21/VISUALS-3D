#!/usr/bin/env python3
"""One-time patch of the documents for the end of Phase 3a (2026-12-09).

Run from simulators/arduino-uno/:  python3 -I tools/docpatch_phase3a3.py
Each edit replaces one exact anchor; if an anchor is missing the script stops before writing anything.
"""
import pathlib, sys

ROOT = pathlib.Path.cwd()
PROGRESS = ROOT.parent.parent / "_claude_data" / "PROGRESS.md"

edits = {}   # path -> list of (old, new)

def edit(path, old, new):
    edits.setdefault(path, []).append((old, new))

# ---------------------------------------------------------------- PROVENANCE
P346 = ("| P-346 | U2 LP2985-33 (legacy chip) | dropout 7, 40, 120, 280 mV at 1, 10, 50, 150 mA; ground current 65 µA at no load "
        "| `references/parts/TI-LP2985-SLVS522.pdf` (SLVS522S) p. 6 | read |\n")
edit("docs/PROVENANCE.md", P346, P346 +
     "| P-347 | T1 FDN340P | VGS(th) −0.4 / −0.8 / −1.5 V (min / typ / max); RDS(on) 60 mΩ typ, 70 max, at VGS −4.5 V, ID −2 A; "
     "82 and 110 mΩ at VGS −2.5 V, ID −1.7 A; body diode VSD −0.7 V typ, −1.2 V max, at IS −0.42 A; at 25 °C about 0.463 V at "
     "1.1 mA, 0.531 V at 10 mA, 0.603 V at 106 mA | `references/parts/onsemi-FDN340P-D.pdf` (FDN340P/D Rev. 9, May 2025) p. 2; "
     "p. 3 Figure 6 | read; the diode curve read from the graph |\n"
     "| P-348 | U1 NCP1117-5.0 | 5.000 V typ (4.950–5.050 V) at Vin 7.0 V, 10 mA, 25 °C; load regulation 6.7 mV typ, 15 mV max, "
     "0–800 mA at Vin 6.5 V; dropout (where the output has fallen 100 mV) 0.95, 1.01, 1.07 V typ at 100, 500, 800 mA, a straight "
     "line in Figure 5; quiescent current 6.0 mA typ, 10 mA max, at Vin 15 V; in the fixed versions R1 and R2 are inside the chip "
     "and the ground current, 3.0–5.0 mA, flows through them; an internal low-impedance diode path from Vout to Vin (15 A surge) "
     "| `references/parts/onsemi-NCP1117-D.pdf` (NCP1117/D Rev. 31, August 2021) pp. 3, 4, 5 (Figure 5), 9, 10 | read |\n")

# ---------------------------------------------------------------- SPEC 6.6
edit("docs/SPEC.md", "## 6.6 Phase 3a acceptance tests and results so far (2026-12-08)",
     "## 6.6 Phase 3a acceptance tests and results (2026-12-09)")
edit("docs/SPEC.md",
     "| T21 At rest | USB: +5V 4.989 V, +3V3 3.300 V; ON 5.90 mA, L 2.95 mA (both equal to the hand calculation from the node "
     "voltages); T1 switches off at VIN = 6.58 V (derived: 6.6 V); from a 9 V jack alone the sketch runs and no port appears | 6 checks pass |",
     "| T21 At rest | USB: +5V 4.987 V, +3V3 3.300 V; ON 5.90 mA, L 2.95 mA (both equal to the hand calculation from the node "
     "voltages); T1 switches off at VIN = 6.600 V (derived: 2 × 3.300 V); from a 9 V jack alone the sketch runs, +5V is 5.000 V, "
     "and no port appears | 6 checks pass |")
edit("docs/SPEC.md",
     "| T23 Clamp | Peak on RESET when DTR is released: 5.86 V with D2, 9.81 V without | 1 check passes |\n",
     "| T23 Clamp | Peak on RESET when DTR is released: 5.85 V with D2, 9.81 V without | 1 check passes |\n"
     "\n"
     "When T1 and U1 took their data-sheet values [P-347, P-348] (D48), these figures moved, and only these: on USB, +5V fell "
     "from 4.989 V to 4.987 V, because U1's internal divider now draws its 6 mA from the rail (about 0.3 Ω of cable, F1 and T1 "
     "in front of it); the ON LED and the RESET peak follow +5V; from the jack, +5V rose from 4.998 V to 5.000 V (load "
     "regulation 8.4 mΩ instead of 50 mΩ). The switch-over moved from VIN 6.584 V to 6.600 V: the old figure came from a "
     "solve that had not converged (SPEC 8.28); the new one is where VIN/2 equals +3V3, as the divider says. T16–T20 are "
     "unchanged.\n")

# ---------------------------------------------------------------- SPEC 8.26 to 8.29
edit("docs/SPEC.md",
     "26. **Provisional values (Phase 3a).** Until their data sheets are read, these are typical figures, marked PROV in "
     "`board/board_circuit.c`: the LEDs (VF 2.0 V yellow, 2.1 V green at 20 mA), D1 (1N4007 parameters), T1 (VGS(th) −0.8 V, "
     "70 mΩ), U1 (dropout 1.0 V, ground current 5 mA), L1 and L2 resistances, the USB port (5.00 V behind 0.1 Ω), the 16U2's "
     "pins (taken as the 328P's), AVCC and UVCC currents.",
     "26. **Provisional values (Phase 3a).** Typical figures, marked PROV in `board/board_circuit.c`, where no data sheet in "
     "hand gives them: the LEDs (VF 2.0 V yellow, 2.1 V green at 20 mA; the CAD names no part), D1 (1N4007 class; \"M7\" names "
     "no maker), the chips' protection diodes and U1's output-to-input diode (a silicon junction; NCP1117/D p. 10 states the path "
     "but not its curve), L1 and L2 resistances, the USB port (5.00 V behind 0.1 Ω), the 16U2's pins (taken as the 328P's), "
     "AVCC and UVCC currents. T1 and U1 now come from their data sheets [P-347, P-348]. Two simplifications remain in them: "
     "T1's level-1 model meets RDS(on) at VGS −4.5 V but gives 131 mΩ instead of 82 mΩ at −2.5 V (the board drives the gate "
     "only to about −4.95 V or to off); the body diode follows its curve from 1 to 106 mA, and reads 26 mV low at 0.42 A.")
edit("docs/SPEC.md",
     "27. **The oscillators without their passives.** Whether the 328P's resonator circuit starts without R2, and the 16U2's "
     "crystal without C9, C11 or R1, is not settled by the data sheets read so far (D47, *open*).\n",
     "27. **The oscillators without their passives.** Whether the 328P's resonator circuit starts without R2, and the 16U2's "
     "crystal without C9, C11 or R1, is not settled by the data sheets read so far (D47, *open*).\n"
     "28. **The switch-over point.** Within about a millivolt of VIN = 6.600 V, U5A works in its linear region, and the loop "
     "through T1, the rails and D1 makes Newton's method oscillate between the rails: in T21's bisection 2 of about 30 000 board "
     "solves end unconverged (with the old U1 values, 19; one of them gave the old figure 6.584 V). Away from that point every "
     "solve converges (T16–T19: 71 288 solves, at most 53 iterations). A damped second attempt did not help. A real board is in "
     "its linear region there too and may oscillate; whether it does is *open* (a scope on GATE_CMD while the jack voltage is "
     "raised slowly).\n"
     "29. **U1's ground current.** NCP1117/D gives 6.0 mA typical at Vin 15 V (p. 4), and, in its application notes, 3.0 to "
     "5.0 mA \"depending upon the output voltage\", flowing through the internal divider of the fixed versions (p. 9). The model "
     "takes the 6.0 mA and places it where p. 9 puts it, from the output to ground. Consequence: a board on USB also feeds U1's "
     "divider, about 6 mA, and VIN rises to about 4.4 V through U1's output-to-input path. Both are inferences from the text "
     "(*open*: measure the USB current and the VIN pin of a real board with the jack empty).\n")

# ---------------------------------------------------------------- DECISIONS
D47 = ("| D47 | Rules, not solutions | USB signalling is not solved electrically: the port exists when RN3, X2, C8 and the GROUND "
       "jumper are on the board, the 16U2 runs (from 4.5 V, with its crystal, RESET2 high) and UVCC is above 4.0 V. The clocks: "
       "the 328P runs while Y2 is present, the 16U2 while Y1 is present; R1, R2, C9 and C11 are not required (*open*: whether "
       "the oscillators start without them). |\n")
edit("docs/DECISIONS.md", D47, D47 +
     "| D48 | The regulator from its data sheet | U1's dropout grows with the current (0.9305 V + 0.1703 Ω × I, a line through "
     "three typical points [P-348]). It is modelled as a 0.1703 Ω resistance in front of the regulator's input: no change to the "
     "solver, nothing changes at the output while it regulates, and in dropout the output follows the line. U1's ground current "
     "is its internal divider, from the output to ground (SPEC 8.29), and its output-to-input diode is included. T1 is fitted at "
     "VGS −4.5 V, where the board drives it [P-347]. |\n")
edit("docs/DECISIONS.md",
     "Several part values are provisional until their data sheets arrive (SPEC 8.26). D43–D47.",
     "Several part values are provisional until their data sheets arrive (SPEC 8.26). D43–D47.\n"
     "- 2026-12-09: Phase 3a complete. T1 (FDN340P) and U1 (NCP1117-5.0) from their onsemi data sheets [P-347, P-348]; D48. "
     "On USB, +5V 4.987 V (U1's divider now draws from the rail); the switch-over at VIN 6.600 V, where the divider puts it "
     "(the old 6.584 V came from an unconverged solve, SPEC 8.28). T20–T23 pass (28 checks), T16–T19 unchanged; all four "
     "reports identical natively and as WebAssembly. What stays provisional: SPEC 8.26. Next: 3b, the Bench in 3D, after "
     "Serajus's review; its drawings are listed in `references/DOWNLOADS.md`.")

# ---------------------------------------------------------------- DOWNLOADS
edit("references/DOWNLOADS.md",
     "1. NCP1117 (onsemi): https://www.onsemi.com/pdf/datasheet/ncp1117-d.pdf (*awaited*)\n"
     "2. FDN340P (onsemi): https://www.onsemi.com/pdf/datasheet/fdn340p-d.pdf (*awaited*)\n",
     "1. NCP1117 (onsemi): https://www.onsemi.com/download/data-sheet/pdf/ncp1117-d.pdf: received 2026-12-08, filed as "
     "`parts/onsemi-NCP1117-D.pdf` (NCP1117/D Rev. 31)\n"
     "2. FDN340P (onsemi): https://www.onsemi.com/download/data-sheet/pdf/fdn340p-d.pdf: received 2026-12-08, filed as "
     "`parts/onsemi-FDN340P-D.pdf` (FDN340P/D Rev. 9)\n")
edit("references/DOWNLOADS.md",
     "7. CG0603MLC-05E (Bourns): received",
     "7. CG0603MLC-05E (Bourns): received\n"
     "\n"
     "## Phase 3b (bodies for the Bench in 3D), to save in `references/parts/`\n"
     "\n"
     "The CAD files name these parts; where they name no maker, a part of the same outline is given as a stand-in.\n"
     "\n"
     "1. X2, USB-B (Amphenol FCI 61729): https://www.amphenol-cs.com/media/wysiwyg/files/drawing/61729.pdf\n"
     "2. X1, power jack 2.1 × 5.5 mm (no part number in the CAD or the UDS); stand-in, Same Sky PJ-102A: "
     "https://www.sameskydevices.com/product/resource/pj-102a.pdf\n"
     "3. Y2, Murata CSTCE16M0V53-R0 (obsolete): https://www.murata.com/en-us/products/productdetail?partno=CSTCE16M0V53-R0 "
     "(its Data Sheet button)\n"
     "4. PC1, PC2, Panasonic EEE-1EA470WP, size D (UDS; the CAD says PANASONIC_D, 47u): "
     "https://industrial.panasonic.com/ww/products/pt/aluminum-cap-smd/documents (Products Catalog)\n"
     "5. RESET, TS42031-160R-TR-7260: no maker's data sheet could be found; outline from the CAD (package TS42), height to be "
     "measured on a real board\n"
     "6. RN1 to RN4, Bourns CAY16: https://www.bourns.com/docs/product-datasheets/catcay.pdf\n"
     "7. ZU4's socket, DIP-28, 0.3 in (not named in the CAD); stand-in, TE 1-2199298-9: "
     "https://www.te.com/en/product-1-2199298-9.html (Customer Drawing)\n"
     "8. POWER, IOH, IOL, AD, female headers 2.54 mm, 8.5 mm high (\"8x1F-H8.5\"); Samtec SSW: "
     "https://suddendocs.samtec.com/catalog_english/ssw_th.pdf\n"
     "9. Y1, ECS-160-20-4X-DU (UDS; the CAD says package QS, through-hole): https://ecsxtal.com/store/pdf/hc-49usx.pdf\n"
     "\n"
     "Status: *awaited*.")

# ---------------------------------------------------------------- PROGRESS
PROG_ANCHOR = ("- 2026-12-08: Simulator Phase 3 begun; 3a in progress: circuit solver (circuit/, T20) and the Uno's own circuit "
               "under the board (board/board_circuit.c; T21-T23); Parts tab in the Codespace. Waiting for 7 part data sheets "
               "(list in the chat) to replace provisional values. Pending for Serajus: the new Makefile (sent again). Next: read "
               "the data sheets, then 3b (the Bench in 3D).")
edit(PROGRESS, PROG_ANCHOR, PROG_ANCHOR + "\n"
     "- 2026-12-09: Simulator Phase 3a complete: T1 and U1 from their onsemi data sheets (P-347, P-348, D48); T20-T23 pass, "
     "T16-T19 unchanged, native and WebAssembly identical; Codespace republished. What stays provisional: SPEC 8.26; new open "
     "points SPEC 8.28-8.29. Next: 3b (the Bench in 3D) after Serajus's review; drawings to download listed in "
     "references/DOWNLOADS.md.")

# ---------------------------------------------------------------- apply
texts = {}
for path, pairs in edits.items():
    p = pathlib.Path(path) if not isinstance(path, pathlib.Path) else path
    t = p.read_text(encoding="utf-8")
    for old, new in pairs:
        n = t.count(old)
        if n != 1:
            sys.exit(f"anchor found {n} times in {p}: {old[:70]!r}... nothing written")
        t = t.replace(old, new)
    texts[p] = t
for p, t in texts.items():
    p.write_text(t, encoding="utf-8")
    print("patched", p)
