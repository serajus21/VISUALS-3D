#!/usr/bin/env python3
"""codespace_helper.py — serves the Codespace on this computer and compiles its sketches with this
computer's avr-gcc, so that Verify and Upload work on code you write (SPEC D2).

    cd ~/Documents/Unveiling_AI/simulators/arduino-uno
    python3 tools/codespace_helper.py            then open http://127.0.0.1:8080

Options: --port 8080, --core vendor/ArduinoCore-avr, --gcc-dir DIR (where avr-gcc is, if not on PATH).

Safety. A compiler reads files: a sketch that writes  #include "/home/you/.ssh/id_ed25519"  would see
that file's text come back in the error messages. So the helper compiles only for the Codespace it serves
itself, and refuses everyone else:
  * it listens on 127.0.0.1 only, never on the network;
  * the Host header must name 127.0.0.1 or localhost on this port (a page from another site that renames
    itself to 127.0.0.1 through its own DNS, "DNS rebinding", still sends its own name and is refused);
  * an Origin header, when present, must be this helper's own address;
  * every request to /api/ must carry the token written into the page it served, which a page from any
    other origin cannot read.
Only the Python standard library is used. Python 3.8 or newer.
"""
import argparse
import hmac
import json
import os
import secrets
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sketchbuild  # noqa: E402

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOKEN = secrets.token_urlsafe(24)
MAX_BODY = 512 * 1024
build_lock = threading.Lock()


def make_handler(builder, port, page_path):
    allowed_hosts = {f"127.0.0.1:{port}", f"localhost:{port}"}
    allowed_origins = {f"http://127.0.0.1:{port}", f"http://localhost:{port}"}

    class Handler(BaseHTTPRequestHandler):
        server_version = "UnoCodespaceHelper/1"

        def log_message(self, fmt, *args):
            sys.stderr.write("helper: " + (fmt % args) + "\n")

        def send(self, code, body, ctype="application/json; charset=utf-8"):
            data = body if isinstance(body, bytes) else body.encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            self.end_headers()
            self.wfile.write(data)

        def trusted(self, api):
            if self.headers.get("Host", "") not in allowed_hosts:
                return False
            origin = self.headers.get("Origin")
            if origin is not None and origin not in allowed_origins:
                return False
            if api:
                given = self.headers.get("X-Codespace-Token", "")
                if not hmac.compare_digest(given.encode(), TOKEN.encode()):
                    return False
            return True

        def do_GET(self):
            path = self.path.split("?", 1)[0]
            if not self.trusted(path.startswith("/api/")):
                return self.send(403, json.dumps({"ok": False, "error": "refused"}))
            if path in ("/", "/index.html"):
                try:
                    page = open(page_path, encoding="utf-8").read()
                except OSError:
                    return self.send(500, "web/index.html is missing: build it (cd web && node build.mjs).", "text/plain")
                page = page.replace('<meta name="codespace-token" content="">',
                                    f'<meta name="codespace-token" content="{TOKEN}">', 1)
                return self.send(200, page, "text/html; charset=utf-8")
            if path == "/api/health":
                return self.send(200, json.dumps({"ok": True, "compiler": builder.version(), "lto": builder.lto}))
            return self.send(404, json.dumps({"ok": False, "error": "not found"}))

        def do_POST(self):
            path = self.path.split("?", 1)[0]
            if path != "/api/compile" or not self.trusted(True):
                return self.send(403, json.dumps({"ok": False, "error": "refused"}))
            if self.headers.get("Content-Type", "").split(";")[0].strip() != "application/json":
                return self.send(415, json.dumps({"ok": False, "error": "expected JSON"}))
            n = int(self.headers.get("Content-Length", "0") or 0)
            if n <= 0 or n > MAX_BODY:
                return self.send(413, json.dumps({"ok": False, "error": "sketch too large"}))
            try:
                src = json.loads(self.rfile.read(n).decode("utf-8"))["source"]
                if not isinstance(src, str):
                    raise ValueError
            except (ValueError, KeyError, UnicodeDecodeError):
                return self.send(400, json.dumps({"ok": False, "error": "bad request"}))
            with build_lock:                              # one build at a time
                try:
                    r = builder.build(src, "sketch.ino")
                except sketchbuild.BuildError as e:
                    return self.send(200, json.dumps({"ok": False, "errors": str(e)}))
                except Exception as e:  # a missing tool, a timeout: say what happened
                    return self.send(200, json.dumps({"ok": False, "errors": f"The build could not run: {e}"}))
            return self.send(200, json.dumps({"ok": True, "hex": r["hex"], "message": r["message"],
                                              "compiler": r["compiler"]}))

        def do_OPTIONS(self):                             # no cross-origin requests, so no preflight answers
            self.send(403, json.dumps({"ok": False, "error": "refused"}))

    return Handler


def main():
    ap = argparse.ArgumentParser(description="Serve the Codespace and compile its sketches with avr-gcc.")
    ap.add_argument("--port", type=int, default=8080)
    ap.add_argument("--core", default=os.path.join(HERE, "vendor", "ArduinoCore-avr"))
    ap.add_argument("--gcc-dir", default="")
    args = ap.parse_args()
    try:
        builder = sketchbuild.Builder(args.core, args.gcc_dir)
    except sketchbuild.BuildError as e:
        sys.exit(f"helper: {e}")
    ver = builder.version()
    if not ver:
        sys.exit("helper: avr-gcc was not found. On Fedora: sudo dnf install avr-gcc avr-gcc-c++ avr-libc avr-binutils")
    print(f"helper: avr-gcc {ver}; preparing the Arduino core (once)...", flush=True)
    try:
        lto = builder.check_lto()
    except sketchbuild.BuildError as e:
        sys.exit("helper: the Arduino core does not compile with this avr-gcc:\n" + str(e))
    if not lto:
        print("helper: this avr-gcc cannot archive LTO objects; building without link-time optimisation "
              "(programs are a little larger than the IDE's).", flush=True)
    srv = ThreadingHTTPServer(("127.0.0.1", args.port), make_handler(builder, args.port, os.path.join(HERE, "web", "index.html")))
    print(f"helper: open http://127.0.0.1:{args.port}   (Ctrl+C stops the helper)", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nhelper: stopped.")


if __name__ == "__main__":
    main()
