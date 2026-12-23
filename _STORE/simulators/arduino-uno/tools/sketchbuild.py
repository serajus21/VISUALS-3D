"""sketchbuild.py — build an Arduino Uno sketch as the Arduino IDE does, from Python.

Used by tools/codespace_helper.py (the Codespace's Verify and Upload) and by tools/build_examples.py.
It follows the recipes of ArduinoCore-avr's platform.txt and the uno.* entries of boards.txt (SPEC P-317),
like tools/arduino_build.sh, and adds the two things the IDE's sketch preprocessor does:

  1. '#include <Arduino.h>' at the top, with '#line' directives so that error messages keep the
     sketch's own line numbers;
  2. a prototype for every function the sketch defines, inserted before the first function definition,
     so that a function may be used before it is defined (the IDE does this with ctags).

Prototype generation is a simplification of the IDE's (stated, not hidden): it finds definitions at the
outer level of the sketch after removing comments and string literals; it leaves out functions with default
arguments, templates and the ISR() macro, which the sketch must then define before use.

Only the Python standard library is used. Python 3.8 or newer.
"""
import hashlib
import os
import re
import shutil
import subprocess
import tempfile

MCU = "atmega328p"
DEFS = ["-mmcu=atmega328p", "-DF_CPU=16000000L", "-DARDUINO=10819", "-DARDUINO_AVR_UNO", "-DARDUINO_ARCH_AVR"]
CFLAGS = ["-c", "-g", "-Os", "-w", "-std=gnu11", "-ffunction-sections", "-fdata-sections", "-MMD"]
CXXFLAGS = ["-c", "-g", "-Os", "-w", "-std=gnu++11", "-fpermissive", "-fno-exceptions", "-ffunction-sections",
            "-fdata-sections", "-fno-threadsafe-statics", "-Wno-error=narrowing", "-MMD"]
SFLAGS = ["-c", "-g", "-x", "assembler-with-cpp", "-MMD"]
LTO_C = ["-flto", "-fno-fat-lto-objects"]
LTO_CXX = ["-flto"]
LTO_S = ["-flto"]
FLASH_MAX = 32256      # boards.txt: uno.upload.maximum_size (32 KiB less Optiboot's 512 bytes)
RAM_MAX = 2048         # uno.upload.maximum_data_size

KEYWORDS = {"if", "for", "while", "switch", "return", "sizeof", "else", "do", "case", "catch", "ISR", "SIGNAL",
            "EMPTY_INTERRUPT", "ISR_ALIAS", "ISR_ALIASOF", "defined"}


# ---- the sketch preprocessor --------------------------------------------------------------------------
def blank_comments_and_strings(src):
    """The source with comments, strings and character literals replaced by spaces (newlines kept), and
    preprocessor lines blanked, so that only code structure remains."""
    out, i, n = [], 0, len(src)
    while i < n:
        c = src[i]
        if src.startswith("//", i):
            j = src.find("\n", i)
            j = n if j < 0 else j
            out.append(" " * (j - i)); i = j
        elif src.startswith("/*", i):
            j = src.find("*/", i + 2)
            j = n if j < 0 else j + 2
            out.append(re.sub(r"[^\n]", " ", src[i:j])); i = j
        elif c in "\"'":
            j = i + 1
            while j < n and src[j] != c and src[j] != "\n":
                j += 2 if src[j] == "\\" else 1
            j = min(j + 1, n)
            out.append(c + " " * max(0, j - i - 2) + (c if j - i >= 2 else "")); i = j
        else:
            out.append(c); i += 1
    text = "".join(out)
    # preprocessor directives (with backslash continuations) take no part in the structure
    lines = text.split("\n")
    k = 0
    while k < len(lines):
        if lines[k].lstrip().startswith("#"):
            while k < len(lines):
                cont = lines[k].rstrip().endswith("\\")
                lines[k] = " " * len(lines[k])
                k += 1
                if not cont:
                    break
        else:
            k += 1
    return "\n".join(lines)


def find_functions(src):
    """[(line_number, prototype_text)] for the functions defined at the outer level of the sketch."""
    code = blank_comments_and_strings(src)
    found, depth, start = [], 0, 0          # start: index where the present top-level statement begins
    i, n = 0, len(code)
    while i < n:
        c = code[i]
        if c == "{":
            if depth == 0:
                head = code[start:i].strip()
                m = re.match(r"^(?P<sig>(?:[\w:\*&<>,\s]+?)\b(?P<name>[A-Za-z_]\w*)\s*\((?P<params>[^()]*(?:\([^()]*\)[^()]*)*)\)\s*(?:const)?)\s*$",
                             head, re.S)
                if m and m.group("name") not in KEYWORDS and "=" not in m.group("params") \
                        and not head.startswith(("template", "struct", "class", "union", "enum", "namespace")) \
                        and len(re.findall(r"[A-Za-z_]\w*", head[:head.find("(")])) >= 2:
                    first = start + len(code[start:i]) - len(code[start:i].lstrip())
                    found.append((code.count("\n", 0, first) + 1, " ".join(head.split())))
            depth += 1
            if depth == 1:
                start = i + 1
        elif c == "}":
            depth = max(0, depth - 1)
            if depth == 0:
                start = i + 1
        elif c == ";" and depth == 0:
            start = i + 1
        i += 1
    return found


def preprocess(src, name):
    """The .ino.cpp the compiler sees."""
    lines = src.split("\n")
    funcs = find_functions(src)
    out = ["#include <Arduino.h>"]
    if not funcs:
        out.append(f'#line 1 "{name}"')
        out.extend(lines)
        return "\n".join(out) + "\n"
    first = funcs[0][0]
    out.append(f'#line 1 "{name}"')
    out.extend(lines[:first - 1])
    for line, sig in funcs:
        out.append(f'#line {line} "{name}"')
        out.append(sig + ";")
    out.append(f'#line {first} "{name}"')
    out.extend(lines[first - 1:])
    return "\n".join(out) + "\n"


# ---- the build -------------------------------------------------------------------------------------------
class BuildError(Exception):
    pass


class Builder:
    def __init__(self, core_dir, gcc_dir="", cache_dir=None):
        self.core = os.path.abspath(core_dir)
        self.gcc_dir = gcc_dir
        self.cache = cache_dir or os.path.join(os.path.expanduser("~"), ".cache", "uno-codespace")
        self.lto = True
        for sub in ("cores/arduino", "variants/standard"):
            if not os.path.isdir(os.path.join(self.core, sub)):
                raise BuildError(f"{self.core} has no {sub}: give the path of ArduinoCore-avr")

    def tool(self, name):
        return os.path.join(self.gcc_dir, name) if self.gcc_dir else name

    def version(self):
        try:
            r = subprocess.run([self.tool("avr-gcc"), "-dumpversion"], capture_output=True, text=True, timeout=10)
            return r.stdout.strip() or None
        except (OSError, subprocess.TimeoutExpired):
            return None

    def run(self, cmd, cwd=None):
        r = subprocess.run(cmd, capture_output=True, text=True, cwd=cwd, timeout=120)
        return r.returncode, r.stdout + r.stderr

    def flags(self, kind):
        base = {"c": CFLAGS, "cpp": CXXFLAGS, "S": SFLAGS}[kind]
        lto = {"c": LTO_C, "cpp": LTO_CXX, "S": LTO_S}[kind] if self.lto else []
        return base + lto + DEFS

    def compile_one(self, src, obj, includes):
        kind = "cpp" if src.endswith(".cpp") else "S" if src.endswith(".S") else "c"
        cc = self.tool("avr-g++" if kind == "cpp" else "avr-gcc")
        rc, out = self.run([cc] + self.flags(kind) + [f"-I{d}" for d in includes] + [src, "-o", obj])
        if rc:
            raise BuildError(out)

    def core_archive(self):
        """core.a, built once per compiler version and core, then reused (the IDE caches it too)."""
        key = hashlib.sha256(f"{self.version()}|{self.core}|{self.lto}".encode()).hexdigest()[:16]
        d = os.path.join(self.cache, "core-" + key)
        a = os.path.join(d, "core.a")
        if os.path.exists(a):
            return a
        os.makedirs(d, exist_ok=True)
        inc = [os.path.join(self.core, "cores/arduino"), os.path.join(self.core, "variants/standard")]
        objs = []
        src_dir = os.path.join(self.core, "cores/arduino")
        for f in sorted(os.listdir(src_dir)):
            if f.endswith((".c", ".cpp", ".S")):
                o = os.path.join(d, f + ".o")
                self.compile_one(os.path.join(src_dir, f), o, inc)
                objs.append(o)
        ar = self.tool("avr-gcc-ar" if self.lto else "avr-ar")
        tmp = a + ".tmp"
        for o in objs:
            rc, out = self.run([ar, "rcs", tmp, o])
            if rc:
                raise BuildError(out)
        os.replace(tmp, a)
        return a

    def library_roots(self):
        """ArduinoCore-avr's own libraries, then the third-party ones kept beside it (vendor/libraries, Phase 5b)."""
        roots = [os.path.join(self.core, "libraries"), os.path.join(os.path.dirname(self.core), "libraries")]
        return [r for r in roots if os.path.isdir(r)]

    @staticmethod
    def library_layout(lib_dir):
        """The folder that holds a library's headers, and its source files, as the IDE finds them: a library with
        src/ compiles everything under src/ (recursively, so src/avr/ too); an older one keeps its sources at its
        root and in utility/ (library specification 1.5)."""
        src = os.path.join(lib_dir, "src")
        files = []
        if os.path.isdir(src):
            for d, _, fs in sorted(os.walk(src)):
                files += [os.path.join(d, f) for f in sorted(fs) if f.endswith((".c", ".cpp", ".S"))]
            return src, files
        for d in (lib_dir, os.path.join(lib_dir, "utility")):
            if os.path.isdir(d):
                files += [os.path.join(d, f) for f in sorted(os.listdir(d)) if f.endswith((".c", ".cpp", ".S"))]
        return lib_dir, files

    def libraries_used(self, src):
        """The libraries whose headers the sketch includes, and those their own sources include, as the IDE resolves
        them (DallasTemperature brings OneWire; the DHT library brings Adafruit's Unified Sensor)."""
        found = {}
        for root in self.library_roots():
            for lib in sorted(os.listdir(root)):
                d = os.path.join(root, lib)
                if not os.path.isdir(d) or lib in found:
                    continue
                inc, files = self.library_layout(d)
                headers = [h for h in os.listdir(inc) if h.endswith(".h")]
                if headers:
                    found[lib] = (inc, files, headers)
        used, texts = [], [src]
        while True:
            new = [lib for lib, (inc, files, headers) in found.items() if lib not in [u[0] for u in used]
                   and any(re.search(r'#\s*include\s*[<"]' + re.escape(h) + r'[>"]', t) for t in texts for h in headers)]
            if not new:
                return [(lib, found[lib][0], found[lib][1]) for lib, _ in used]
            for lib in new:
                used.append((lib, found[lib][0]))
                for f in found[lib][1] + [os.path.join(found[lib][0], h) for h in found[lib][2]]:
                    with open(f, errors="replace") as fh:
                        texts.append(fh.read())

    def build(self, source, name="sketch.ino"):
        """Compile and link. Returns a dict: hex (text), size message, flash and ram use, the .ino.cpp."""
        with tempfile.TemporaryDirectory(prefix="uno-sketch-") as tmp:
            core_a = self.core_archive()
            inc = [os.path.join(self.core, "cores/arduino"), os.path.join(self.core, "variants/standard")]
            objs = []
            used = self.libraries_used(source)
            for lib, s, files in used:
                inc.append(s)
            for lib, s, files in used:
                for f in files:
                    o = os.path.join(tmp, f"{lib}_{os.path.relpath(f, s).replace(os.sep, '_')}.o")
                    self.compile_one(f, o, inc + [os.path.join(s, "utility"), os.path.dirname(f)])
                    objs.append(o)
            cpp = os.path.join(tmp, name + ".cpp")
            with open(cpp, "w") as f:
                f.write(preprocess(source, name))
            sketch_o = cpp + ".o"
            try:
                self.compile_one(cpp, sketch_o, inc)
            except BuildError as e:
                raise BuildError(str(e).replace(tmp + os.sep, ""))
            elf = os.path.join(tmp, "sketch.elf")
            link = [self.tool("avr-gcc"), "-w", "-Os", "-g"] + (["-flto", "-fuse-linker-plugin"] if self.lto else []) + \
                   ["-Wl,--gc-sections", f"-mmcu={MCU}", "-o", elf, sketch_o] + objs + [core_a, f"-L{tmp}", "-lm"]
            rc, out = self.run(link)
            if rc:
                raise BuildError(out.replace(tmp + os.sep, ""))
            hexf = os.path.join(tmp, "sketch.hex")
            rc, out = self.run([self.tool("avr-objcopy"), "-O", "ihex", "-R", ".eeprom", elf, hexf])
            if rc:
                raise BuildError(out)
            rc, out = self.run([self.tool("avr-size"), "-A", elf])
            sec = {m.group(1): int(m.group(2)) for m in re.finditer(r"^(\.\w+)\s+(\d+)", out, re.M)}
            flash = sec.get(".text", 0) + sec.get(".data", 0)
            ram = sec.get(".data", 0) + sec.get(".bss", 0)
            with open(hexf) as f:
                hex_text = f.read()
            msg = (f"Sketch uses {flash} bytes ({flash * 100 // FLASH_MAX}%) of program storage space. "
                   f"Maximum is {FLASH_MAX} bytes.\n"
                   f"Global variables use {ram} bytes ({ram * 100 // RAM_MAX}%) of dynamic memory, leaving "
                   f"{RAM_MAX - ram} bytes for local variables. Maximum is {RAM_MAX} bytes.")
            if flash > FLASH_MAX:
                raise BuildError(msg + "\nSketch too big; see https://support.arduino.cc/hc/en-us/articles/"
                                       "360013825179 for tips on reducing it.")
            return {"hex": hex_text, "message": msg, "flash": flash, "ram": ram,
                    "compiler": self.version(), "lto": self.lto}

    def check_lto(self):
        """Some packaged toolchains lack the LTO plugin for 'ar'. Try once; without it, build without LTO."""
        try:
            self.core_archive()
        except BuildError:
            self.lto = False
            self.core_archive()
        return self.lto


if __name__ == "__main__":
    # tools/arduino_build.sh asks which libraries a sketch uses:  python3 sketchbuild.py --libs CORE SKETCH.ino
    # One line per library: its name, its include folder, then its source files, separated by tabs.
    import sys
    if len(sys.argv) == 4 and sys.argv[1] == "--libs":
        with open(sys.argv[3]) as fh:
            for lib, inc, files in Builder(sys.argv[2]).libraries_used(fh.read()):
                print("\t".join([lib, inc] + files))
