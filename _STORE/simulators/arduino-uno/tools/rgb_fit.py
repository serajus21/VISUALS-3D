#!/usr/bin/env python3
"""rgb_fit.py — read the three "Forward Current vs. Forward Voltage" curves (data sheet p. 3, Ta 25 °C) of each
Kingbright RGB LED by program, and fit each colour with a diode and a series resistance, as tools/led_fit.py does for
the single-colour LEDs:  V = n Vt ln(I / Is + 1) + I Rs.  The results are the values in board/lab.c (D61).

    python3 tools/rgb_fit.py            (from simulators/arduino-uno/; needs pdftoppm, numpy, scipy, Pillow)

How the curves are read: page 3 is drawn at 400 dpi. Each colour has its own row of four small graphs; the first is
the I-V curve. In a box around it, the graph's frame is found as the two longest dark vertical and horizontal lines;
inside it (12 pixels in from the frame, clear of the ticks, and leaving out the "Ta = 25 °C" label's corner) every
dark pixel column gives one point, at the middle of the curve's stroke. The axes' ranges are the printed ones.
Points under 0.5 mA are left out: there the curve lies within a few pixels of the axis.
"""
import os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
from scipy.optimize import least_squares

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VT = 0.025693
# The box (at 400 dpi) around each colour's I-V graph: red, blue, green, top to bottom of page 3.
BOX = {"red": (150, 1450, 900, 2050), "blue": (150, 2420, 900, 3020), "green": (150, 3390, 900, 3990)}
PARTS = {
    "WP154A4SUREQBFZGC (common cathode)": ("Kingbright-WP154A4SUREQBFZGC.pdf",
        {"red": (1.5, 2.5, 50, (20, 1.9)), "blue": (2.0, 4.0, 50, (20, 3.3)), "green": (2.0, 4.5, 50, (20, 3.3))}),
    "WP154A4SEJ3VBDZGC/CA (common anode)": ("Kingbright-WP154A4SEJ3VBDZGC-CA.pdf",
        {"red": (1.5, 2.5, 50, (20, 2.2)), "blue": (2.0, 4.0, 50, (20, 3.3)), "green": (2.0, 4.5, 50, (20, 3.3))}),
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

def read_curve(img, box, v0, v1, imax):
    a = np.array(img.crop(box)).astype(int)
    dark = a < 110
    h, w = dark.shape
    vc = [x for x in range(w) if maxrun(dark[:, x]) > 250]
    hr = [y for y in range(h) if maxrun(dark[y, :]) > 250]
    gc, gr = groups(vc), groups(hr)
    L, R, T, B = gc[0][1], gc[-1][0], gr[0][1], gr[-1][0]
    pts = []
    for x in range(L + 12, R - 11):
        ys = [y for y in range(T + 12, B - 11) if dark[y, x] and not (x < L + 0.5 * (R - L) and y < T + 0.25 * (B - T))]
        if ys:
            y = float(np.median(ys))
            pts.append((v0 + (x - L) / (R - L) * (v1 - v0), imax * (B - y) / (B - T) / 1e3))
    return np.array(pts), (L, R, T, B)

def fit(pts):
    V, I = pts[:, 0], pts[:, 1]
    keep = I > 0.5e-3
    V, I = V[keep], I[keep]
    model = lambda p, i: p[1] * VT * np.log(i / np.exp(p[0]) + 1) + i * p[2]
    r = least_squares(lambda p: model(p, I) - V, [np.log(1e-18), 2.0, 10.0], bounds=([-120, 1, 0], [-10, 10, 100]))
    err = model(r.x, I) - V
    return r.x, model, err, (I.min(), I.max())

def main():
    with tempfile.TemporaryDirectory() as tmp:
        for name, (f, colours) in PARTS.items():
            stem = os.path.join(tmp, "p")
            subprocess.run(["pdftoppm", "-f", "3", "-l", "3", "-r", "400", "-png",
                            os.path.join(HERE, "references", "parts", f), stem], check=True)
            png = [q for q in os.listdir(tmp) if q.endswith(".png")][0]
            img = Image.open(os.path.join(tmp, png)).convert("L")
            os.remove(os.path.join(tmp, png))
            print(name)
            for col, (v0, v1, imax, (it, vt)) in colours.items():
                pts, frame = read_curve(img, BOX[col], v0, v1, imax)
                (lnis, n, rs), model, err, (ilo, ihi) = fit(pts)
                v_at = model((lnis, n, rs), np.array([it / 1e3]))[0]
                print(f"  {col:6s} Is {np.exp(lnis):.4g} A  n {n:.3f}  Rs {rs:.2f} Ohm   {len(pts)} points, fitted "
                      f"{ilo*1e3:.2f}-{ihi*1e3:.1f} mA, rms {np.sqrt(np.mean(err**2))*1e3:.1f} mV, worst "
                      f"{np.max(abs(err))*1e3:.1f} mV;  VF at {it} mA {v_at:.3f} V (table: {vt} V typ.)")

if __name__ == "__main__":
    sys.exit(main())
