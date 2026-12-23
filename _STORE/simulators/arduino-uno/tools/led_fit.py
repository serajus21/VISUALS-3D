#!/usr/bin/env python3
"""led_fit.py — read each Kingbright WP7113 LED's "Forward Current vs. Forward Voltage" curve (data sheet p. 3) by
program, and fit a diode with a series resistance to it:  V = n Vt ln(I / Is + 1) + I Rs.  The results are the
values in board/lab.c (D56).

    python3 tools/led_fit.py            (from simulators/arduino-uno/; needs pdftoppm, numpy, scipy, Pillow)

How the curve is read: page 3 is drawn at 400 dpi; the graph's frame is found as the two longest dark vertical and
horizontal lines; inside it (15 pixels in from the frame, to stay clear of the tick marks, and leaving out the
"Ta = 25 °C" label's corner) every dark pixel column gives one point, at the middle of the curve's stroke. The axes'
ranges are the printed ones (below). Points under 0.3 mA are left out: there the curve is a few pixels off the axis.
"""
import json, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
from scipy.optimize import least_squares

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VT = 0.025693                                   # kT/q at 25 °C, as circuit/circuit.h
# part: (file, V axis from, to, I axis top in mA, the table's typical VF and its current)
LEDS = {
    "WP7113ID":    ("Kingbright-WP7113ID.pdf",    1.3, 2.3, 20, (10, 1.90)),
    "WP7113GD":    ("Kingbright-WP7113GD.pdf",    1.5, 2.5, 20, (10, 2.00)),
    "WP7113YD":    ("Kingbright-WP7113YD.pdf",    1.5, 2.5, 20, (10, 1.95)),
    "WP7113QBC/D": ("Kingbright-WP7113QBC-D.pdf", 2.0, 4.0, 50, (20, 3.30)),
    "WP7113QWC/D": ("Kingbright-WP7113QWC-D.pdf", 2.0, 4.0, 50, (20, 3.30)),
}

def maxrun(col):
    best = cur = 0
    for b in col:
        cur = cur + 1 if b else 0
        best = max(best, cur)
    return best

def groups(xs):
    g = [[xs[0]]]
    for x in xs[1:]:
        if x - g[-1][-1] <= 3: g[-1].append(x)
        else: g.append([x])
    return [(min(q), max(q)) for q in g]

def read_curve(pdf, v0, v1, imax, tmp):
    stem = os.path.join(tmp, "p")
    subprocess.run(["pdftoppm", "-f", "3", "-l", "3", "-r", "400", "-png", pdf, stem], check=True)
    png = [f for f in os.listdir(tmp) if f.startswith("p") and f.endswith(".png")][0]
    a = np.array(Image.open(os.path.join(tmp, png)).convert("L").crop((100, 1300, 1100, 2350))).astype(int)
    os.remove(os.path.join(tmp, png))
    dark = a < 110
    h, w = dark.shape
    vc = [x for x in range(w) if maxrun(dark[:, x]) > 300]
    hr = [y for y in range(h) if maxrun(dark[y, :]) > 300]
    gc, gr = groups(vc), groups(hr)
    L, R, T, B = gc[0][1], gc[1][0], gr[0][1], gr[1][0]
    pts = []
    for x in range(L + 16, R - 15):
        ys = [y for y in range(T + 16, B - 15) if dark[y, x] and not (x < L + 0.45 * (R - L) and y < T + 0.22 * (B - T))]
        if ys:
            y = float(np.median(ys))
            pts.append((v0 + (x - L) / (R - L) * (v1 - v0), imax * (B - y) / (B - T) / 1e3))
    return np.array(pts), (L, R, T, B)

def fit(pts):
    V, I = pts[:, 0], pts[:, 1]
    keep = I > 0.3e-3
    V, I = V[keep], I[keep]
    model = lambda p, i: p[1] * VT * np.log(i / np.exp(p[0]) + 1) + i * p[2]
    r = least_squares(lambda p: model(p, I) - V, [np.log(1e-18), 2.0, 10.0], bounds=([-120, 1, 0], [-10, 10, 100]))
    err = model(r.x, I) - V
    return r.x, model, err, (I.min(), I.max())

def main():
    out = {}
    with tempfile.TemporaryDirectory() as tmp:
        for name, (f, v0, v1, imax, (it, vt)) in LEDS.items():
            pts, frame = read_curve(os.path.join(HERE, "references", "parts", f), v0, v1, imax, tmp)
            (lnis, n, rs), model, err, (ilo, ihi) = fit(pts)
            v_at = model((lnis, n, rs), np.array([it / 1e3]))[0]
            print(f"{name:12s} Is {np.exp(lnis):.4g} A  n {n:.3f}  Rs {rs:.2f} Ohm   fitted {ilo*1e3:.2f}-{ihi*1e3:.1f} mA, "
                  f"rms {np.sqrt(np.mean(err**2))*1e3:.1f} mV, worst {np.max(abs(err))*1e3:.1f} mV;  VF at {it} mA {v_at:.3f} V "
                  f"(table: {vt} V typical)   frame {frame}, {len(pts)} points")
            out[name] = {"Is": float(np.exp(lnis)), "n": float(n), "Rs": float(rs)}
    json.dump(out, sys.stdout if "--json" in sys.argv else open(os.devnull, "w"), indent=1)

if __name__ == "__main__":
    main()
