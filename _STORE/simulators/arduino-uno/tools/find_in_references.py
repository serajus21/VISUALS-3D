#!/usr/bin/env python3
"""find_in_references.py DOC PATTERN [context_lines]
Run from anywhere; texts are read from references/text/ next to this tools/ folder.
DOC is one of: m328 (ATmega328P data sheet), isa (instruction set manual), u2 (16U2 data sheet),
uds (Arduino board datasheet), pin (Arduino pinout), sch (Arduino schematic).
Search an extracted PDF text (split on form feeds) for a regex.
Prints: pdf page number, the document's own printed page label if found, and the matching lines."""
import os, re, sys, signal
TEXT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "references", "text")
signal.signal(signal.SIGPIPE, signal.SIG_DFL)

DOCS = {
    "m328": ("ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.txt", r"DS40002061B-page\s+(\d+)"),
    "isa":  ("AVR-InstructionSet-Manual-DS40002198.txt", r"DS40002198[A-Z]?\s*-\s*(\d+)"),
    "u2":   ("ATmega8U2-16U2-32U2-doc7799.txt", r"(\d+)\s*\n\s*7799"),
    "uds":  ("A000066-datasheet.txt", r"(\d+)\s*/\s*\d+"),
    "pin":  ("A000066-full-pinout.txt", None),
    "sch":  ("A000066-schematics.txt", None),
}

def pages(doc):
    path, _ = DOCS[doc]
    path = os.path.join(TEXT, path)
    return open(path, encoding="utf-8", errors="replace").read().split("\f")

def label(doc, text):
    pat = DOCS[doc][1]
    if not pat:
        return "-"
    m = re.findall(pat, text)
    return m[-1] if m else "?"

if __name__ == "__main__":
    doc, pat = sys.argv[1], sys.argv[2]
    ctx = int(sys.argv[3]) if len(sys.argv) > 3 else 0
    rx = re.compile(pat, re.I)
    for i, p in enumerate(pages(doc), 1):
        lines = p.split("\n")
        hits = [k for k, l in enumerate(lines) if rx.search(l)]
        if not hits:
            continue
        print(f"=== pdf p.{i}  (printed p.{label(doc, p)})")
        shown = set()
        for k in hits:
            for j in range(max(0, k - ctx), min(len(lines), k + ctx + 1)):
                if j not in shown:
                    print(f"  {lines[j].rstrip()}")
                    shown.add(j)
