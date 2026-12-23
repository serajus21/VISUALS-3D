#!/usr/bin/env python3
"""part_fit.py — fit the Phase 5a semiconductors to their data sheets' typical curves (D62-D64).

    python3 tools/part_fit.py            (from simulators/arduino-uno/; needs numpy, scipy)

The points below were read by eye from the figures named beside them (pages drawn at 250-300 dpi; a reading is good
to about half a minor grid division). Each model is the one board/lab.c uses, restated here in Python:

  diode      I = Is (exp(Vj / (n Vt)) - 1),  V = Vj + I Rs
  BJT        SPICE's Gummel-Poon, DC part (IS, BF, NF, ISE, NE, IKF, NKF, VAF, BR, NR = 1) with series RB, RC, RE
  MOSFET     the solver's level-1 model (smooth overdrive, 20 mV corner; lambda; mobility degradation theta, k / (1 + theta Vov))
             with series RS and RD

The fitted values are printed in the form lab.c takes them; the fit's worst error against each set of points is
printed beside them so that the reader can judge it.
"""
import sys
import numpy as np
from scipy.optimize import least_squares, fsolve

VT = 0.025693

# ---------------------------------------------------------------------------------------------------------------
# Diodes
# ---------------------------------------------------------------------------------------------------------------
DIODES = {
    # 1N4148: onsemi 1N914/D Rev. 6, p. 3, Figures 3, 4 and 5 (Ta 25 °C): (IF in A, VF in V)
    "1N4148": [(1e-6, 0.270), (3e-6, 0.320), (1e-5, 0.385), (3e-5, 0.440), (1e-4, 0.500),
               (3e-4, 0.560), (1e-3, 0.618), (3e-3, 0.675), (1e-2, 0.732),
               (2e-2, 0.775), (5e-2, 0.840), (0.1, 0.910), (0.2, 1.040), (0.3, 1.130), (0.5, 1.290), (0.8, 1.440)],
    # 1N4007: onsemi 1N4001/D Rev. 18, p. 3, Figure 1, TC 25 °C; the table's typical 0.93 V at 1 A agrees
    "1N4007": [(0.1, 0.795), (0.2, 0.830), (0.3, 0.852), (0.5, 0.880), (1.0, 0.930), (2.0, 0.990), (3.0, 1.040),
               (4.5, 1.105)],
}

def diode_v(p, i):
    lnis, n, rs = p
    return n * VT * np.log(i / np.exp(lnis) + 1) + i * rs

def fit_diode(pts):
    I = np.array([q[0] for q in pts]); V = np.array([q[1] for q in pts])
    r = least_squares(lambda p: diode_v(p, I) - V, [np.log(1e-9), 1.8, 0.5], bounds=([-80, 1, 0], [-5, 4, 10]))
    return r.x, diode_v(r.x, I) - V

# ---------------------------------------------------------------------------------------------------------------
# BJTs: Gummel-Poon, DC
# ---------------------------------------------------------------------------------------------------------------
def gp(par, vbe, vbc):
    IS, BF, NF, ISE, NE, IKF, VAF, BR = par[:8]
    NKF = par[11]
    e1 = IS * (np.exp(vbe / (NF * VT)) - 1)
    c1 = IS * (np.exp(vbc / VT) - 1)
    e2 = ISE * (np.exp(vbe / (NE * VT)) - 1)
    q1 = 1 / (1 - vbc / VAF)
    q2 = e1 / IKF
    qb = q1 / 2 * (1 + (1 + 4 * q2) ** NKF)
    ic = (e1 - c1) / qb - c1 / BR
    ib = e1 / BF + e2 + c1 / BR
    return ic, ib

def terminals(par, vbe, vbc):
    """external VBE, VCE and the currents, for internal junction voltages"""
    RB, RC, RE = par[8:11]
    ic, ib = gp(par, vbe, vbc)
    ie = ic + ib
    VBE = vbe + ib * RB + ie * RE
    VCE = (vbe - vbc) + ic * RC + ie * RE
    return VBE, VCE, ic, ib

def solve(par, cond):
    """cond: ('hfe', IC, VCE) -> (hFE, VBE);  ('sat', IC, IB) -> (VCE, VBE)"""
    kind, a, b = cond
    def f(x):
        VBE, VCE, ic, ib = terminals(par, x[0], x[1])
        if kind == 'hfe': return [np.log(max(ic, 1e-30) / a), VCE - b]
        return [np.log(max(ic, 1e-30) / a), np.log(max(ib, 1e-30) / b)]
    guess = [0.65, 0.65 - b] if kind == 'hfe' else [0.7, 0.6]
    x, info, ok, msg = fsolve(f, guess, full_output=True, xtol=1e-12)
    VBE, VCE, ic, ib = terminals(par, x[0], x[1])
    return (ic / ib, VBE) if kind == 'hfe' else (VCE, VBE)

# Each transistor: data (kind, IC, VCE or IB, measured hFE / VBE / VCE(sat) / VBE(sat)) and its fixed values.
BJTS = {
    # BC547B: onsemi BC546/D Rev. 8. Table p. 2: hFE typ 290 at 2 mA (VCE 5 V), 180 at 100 mA (5 V), and 150 in the
    # row printed "IC = 10 mA" (read as 10 µA: SPEC 8.44). Fig. 1 (normalised hFE, VCE 10 V) gives the shape between,
    # scaled so that 2 mA is 290. Fig. 2: VBE(on) at VCE 10 V; VCE(sat) and VBE(sat) at IC/IB = 10.
    "BC547B": dict(
        hfe=[(10e-6, 5, 150), (0.2e-3, 10, 290 * 0.62 / 0.90), (0.5e-3, 10, 290 * 0.72 / 0.90), (1e-3, 10, 290 * 0.82 / 0.90),
             (2e-3, 5, 290), (5e-3, 10, 290 * 0.98 / 0.90), (10e-3, 10, 290 * 1.02 / 0.90), (20e-3, 10, 290 * 1.04 / 0.90),
             (50e-3, 10, 290 * 0.92 / 0.90), (100e-3, 5, 180)],
        vbe=[(0.1e-3, 10, 0.570), (1e-3, 10, 0.615), (10e-3, 10, 0.715), (30e-3, 10, 0.795), (100e-3, 10, 0.935)],
        sat=[(1e-3, 0.060, 0.645), (10e-3, 0.070, 0.780), (30e-3, 0.110, 0.870), (50e-3, 0.170, 0.920), (100e-3, 0.450, 1.0)],
        vaf=80.0, pol=+1),
    # P2N2222A: onsemi P2N2222A/D Rev. 7. Fig. 3 (hFE at VCE 1 V and 10 V, 25 °C), Fig. 11 (VBE(on) at 10 V,
    # VCE(sat) and VBE(sat) at IC/IB = 10). VAF is fitted from the two hFE curves.
    "P2N2222A": dict(
        hfe=[(0.1e-3, 10, 107), (1e-3, 10, 145), (10e-3, 10, 210), (50e-3, 10, 255), (100e-3, 10, 250), (150e-3, 10, 235),
             (0.1e-3, 1, 95), (1e-3, 1, 135), (10e-3, 1, 200), (50e-3, 1, 220), (100e-3, 1, 210)],
        vbe=[(0.1e-3, 10, 0.545), (1e-3, 10, 0.600), (10e-3, 10, 0.665), (100e-3, 10, 0.760), (500e-3, 10, 0.830)],
        sat=[(1e-3, 0.020, 0.635), (10e-3, 0.030, 0.720), (100e-3, 0.070, 0.830), (200e-3, 0.110, 0.880), (500e-3, 0.220, 0.960)],
        vaf=None, pol=+1),
    # 2N3906: onsemi 2N3906/D Rev. 4. Fig. 9 (hFE at VCE 10 V: 125, 150, 160 at 0.1, 1, 10 mA); Fig. 13 (normalised
    # hFE at VCE 1 V; 1.0 taken as 160 x (1 + 1/77) / (1 + 10/77)); Fig. 15 (VBE at VCE 1 V; VCE(sat), VBE(sat) at
    # IC/IB = 10). VAF from Fig. 10: hoe 13 µS at IC 1 mA, VCE 10 V, so VAF + VCE = 1 mA / 13 µS, VAF = 67 V.
    "2N3906": dict(
        hfe=[(0.1e-3, 10, 125), (1e-3, 10, 150), (10e-3, 10, 160)] +
            [(ic, 1, 143.3 * k) for ic, k in [(0.1e-3, 0.80), (1e-3, 0.88), (5e-3, 0.97), (10e-3, 1.0), (20e-3, 0.95),
                                               (30e-3, 0.85), (50e-3, 0.55), (100e-3, 0.27), (200e-3, 0.12)]],
        vbe=[(1e-3, 1, 0.680), (10e-3, 1, 0.730), (20e-3, 1, 0.755), (50e-3, 1, 0.800), (100e-3, 1, 0.865), (200e-3, 1, 0.970)],
        sat=[(1e-3, 0.075, 0.680), (10e-3, 0.085, 0.755), (50e-3, 0.135, 0.845), (100e-3, 0.245, 0.900), (200e-3, 0.530, 0.980)],
        vaf=67.0, pol=-1),
}
BR_FIXED = None

def fit_bjt(d):
    fixed_vaf = d['vaf']
    # x: log IS, log BF, NF, log ISE, NE, log IKF, VAF, log BR, RB, RC, RE, NKF
    def unpack(x):
        vaf = fixed_vaf if fixed_vaf else x[6]
        return [np.exp(x[0]), np.exp(x[1]), x[2], np.exp(x[3]), x[4], np.exp(x[5]), vaf, np.exp(x[7]), x[8], x[9], x[10], x[11]]
    def res(x):
        par = unpack(x)
        r = []
        for ic, vce, h in d['hfe']:
            hh, _ = solve(par, ('hfe', ic, vce)); r.append(np.log(hh / h) / 0.03)          # 3 % of hFE weighs as 1
        for ic, vce, v in d['vbe']:
            _, vb = solve(par, ('hfe', ic, vce)); r.append((vb - v) / 0.01)                  # 10 mV weighs as 1
        for ic, vcs, vbs in d['sat']:
            vc, vb = solve(par, ('sat', ic, ic / 10)); r.append((vc - vcs) / 0.01); r.append((vb - vbs) / 0.01)
        return np.array(r)
    x0 = [np.log(1e-14), np.log(300), 1.0, np.log(1e-14), 1.5, np.log(0.1), 80, np.log(5), 10, 1, 0.1, 0.5]
    lo = [np.log(1e-17), np.log(50), 1.0, np.log(1e-18), 1.1, np.log(1e-3), 15, np.log(0.5), 0, 0, 0, 0.5]
    hi = [np.log(1e-12), np.log(1000), 1.3, np.log(1e-9), 4.0, np.log(5), 400, np.log(20), 300, 20, 3, 1.0]
    r = least_squares(res, x0, bounds=(lo, hi), x_scale='jac', max_nfev=4000)
    return unpack(r.x), res(r.x)

# ---------------------------------------------------------------------------------------------------------------
# MOSFETs: the solver's level-1 model with series RS, RD
# ---------------------------------------------------------------------------------------------------------------
def mos_id(p, vgs, vds):
    vth, k, lam, th = p[0], p[1], p[2], p[5]
    x = (vgs - vth) / 0.02
    vov = 0.02 * np.logaddexp(0, x)
    k = k / (1 + th * vov)
    if vds < vov: return k * (vov * vds - 0.5 * vds * vds) * (1 + lam * vds)
    return 0.5 * k * vov * vov * (1 + lam * vds)

def mos_ext(p, VGS, VDS):
    rs, rd = p[3], p[4]
    def f(i):
        vgs = VGS - i * rs; vds = VDS - i * (rs + rd)
        return mos_id(p, vgs, max(vds, 0)) - i
    lo, hi = 0.0, VDS / max(rs + rd, 1e-9)
    for _ in range(200):
        m = 0.5 * (lo + hi)
        if f(m) > 0: lo = m
        else: hi = m
    return 0.5 * (lo + hi)

MOSFETS = {
    # 2N7000: onsemi 2N7000/D Rev. 8 (2N7000G), p. 3. Fig. 1 (Ta 25 °C): the plateaus at VDS 10 V, and points on the
    # 10 V and 5 V curves in the ohmic region; Fig. 2 (VDS 10 V, 25 °C). (VGS, VDS, ID)
    "2N7000": [(3, 10, 0.06), (4, 10, 0.16), (5, 10, 0.375), (6, 10, 0.56), (7, 10, 0.79), (8, 10, 1.05), (9, 10, 1.31),
               (10, 10, 1.48), (10, 1, 0.47), (10, 2, 0.84), (10, 3, 1.12), (10, 4, 1.33), (5, 1, 0.21), (5, 2, 0.33)],
    # IRLZ44NPbF: Infineon Rev. 2.1, p. 3. Fig. 1 (25 °C): plateaus 4.2 A at 2.5 V, 18 A at 3.0 V, 60 A at 4.0 V; at
    # VDS 0.1 V: 1.5, 3.1, 4.3 A (2.5, 3, 4 V) and 6 A for 10 V; Fig. 3 (VDS 25 V, 25 °C): 1, 20, 56, 95, 128 A at
    # 2.25, 3, 4, 5, 6 V.
    "IRLZ44N": [(2.5, 10, 4.2), (3.0, 10, 18), (4.0, 10, 60), (2.5, 0.1, 1.5), (3.0, 0.1, 3.1), (4.0, 0.1, 4.3),
                (10, 0.1, 6.0), (2.25, 25, 1.0), (3.0, 25, 20), (4.0, 25, 56), (5.0, 25, 95), (6.0, 25, 128)],
}

def fit_mos(pts):
    def unpack(x): return [x[0], np.exp(x[1]), x[2], x[3], x[4], x[5]]
    def res(x):
        p = unpack(x)
        return np.array([np.log(mos_ext(p, g, d) / i) / 0.05 for g, d, i in pts])   # 5 % weighs as 1
    best = None
    for vth0 in (1.0, 1.5, 2.0, 2.5):
        r = least_squares(res, [vth0, np.log(0.5), 0.01, 0.1, 0.1, 0.1], bounds=([0.3, np.log(1e-3), 0, 0, 0, 0], [4, np.log(1e3), 0.2, 10, 10, 5]))
        if best is None or r.cost < best.cost: best = r
    return unpack(best.x), res(best.x) * 0.05

def main():
    print("Diodes:  V = n Vt ln(I/Is + 1) + I Rs")
    for name, pts in DIODES.items():
        (lnis, n, rs), err = fit_diode(pts)
        print(f"  {name:8s} Is {np.exp(lnis):.4e} A  n {n:.4f}  Rs {rs:.4f} Ohm   worst {np.max(np.abs(err))*1e3:.1f} mV, "
              f"rms {np.sqrt(np.mean(err**2))*1e3:.1f} mV over {len(pts)} points")
    print("BJTs: Gummel-Poon DC (IS BF NF ISE NE IKF VAF BR; RB RC RE)")
    for name, d in BJTS.items():
        par, r = fit_bjt(d)
        nh = len(d['hfe']); nv = len(d['vbe'])
        eh = np.abs(r[:nh]) * 3; ev = np.abs(r[nh:nh + nv]) * 10; es = np.abs(r[nh + nv:]) * 10
        print(f"  {name:8s} IS {par[0]:.4e} BF {par[1]:.2f} NF {par[2]:.4f} ISE {par[3]:.4e} NE {par[4]:.4f} IKF {par[5]:.4f} "
              f"VAF {par[6]:.1f} BR {par[7]:.3f} RB {par[8]:.2f} RC {par[9]:.3f} RE {par[10]:.4f} NKF {par[11]:.4f}")
        print(f"           hFE worst {eh.max():.1f} %, VBE(on) worst {ev.max():.0f} mV, saturation worst {es.max():.0f} mV")
        for ic, vce, h in d['hfe']:
            hh, vb = solve(par, ('hfe', ic, vce))
            print(f"             IC {ic*1e3:8.3f} mA VCE {vce:4.1f} V: hFE {hh:6.1f} (sheet {h:6.1f})  VBE {vb:.3f} V")
        for ic, vcs, vbs in d['sat']:
            vc, vb = solve(par, ('sat', ic, ic / 10))
            print(f"             IC {ic*1e3:8.3f} mA, IC/IB 10: VCE {vc:.3f} V (sheet {vcs:.3f})  VBE {vb:.3f} V (sheet {vbs:.3f})")
    print("MOSFETs: level 1 (vth, k, lambda) with RS, RD")
    for name, pts in MOSFETS.items():
        p, err = fit_mos(pts)
        print(f"  {name:8s} vth {p[0]:.4f} V  k {p[1]:.5g} A/V2  lambda {p[2]:.5f} /V  theta {p[5]:.5f} /V  RS {p[3]:.5f} RD {p[4]:.5f} Ohm   "
              f"worst {np.max(np.abs(err))*100:.0f} % over {len(pts)} points")
        for g, d, i in pts: print(f"             VGS {g:4.1f} VDS {d:5.1f}: {mos_ext(p, g, d):8.4f} A (sheet {i})")

if __name__ == "__main__":
    sys.exit(main())
