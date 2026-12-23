/*
 * lab5_scenarios.c — Phase 5a acceptance tests T35 to T42: the new parts in the Circuit Lab. A real sketch
 * (tests/programs/parts_5a.ino, built as the IDE builds it) drives the pins the test asks for. Each figure is set
 * against a calculation written here, apart from the solver: the part's own equations (the fitted diode law, the
 * Gummel-Poon transistor, the level-1 MOSFET, the buzzer's table, the thermistor's law) evaluated afresh and solved by
 * bisection or Newton's method with the circuit's other resistances, as one would by hand.
 *
 *   T35  an RGB LED (common cathode) on D9, D10, D6 at full, half and no PWM; then the common-anode one
 *   T36  1N4148 and 1N4007 forward from D4 through 1 kOhm; the 1N5231B Zener from the bench supply
 *   T37  a BC547B switching a red LED from D4; a 2N3906 high-side switch from D7
 *   T38  a 2N7000 from D8 into 100 Ohm; an IRLZ44N switching 12 V into 10 Ohm from the bench supply
 *   T39  the active buzzer on D12; the passive buzzer driven by tone(5, 2400)
 *   T40  the NTC thermistor in a divider on A0 at 0, 25 and 50 °C, against the sheet's own table
 *   T41  the LM35 on A1 at 25 and 100 °C
 *   T42  the relay driven by a P2N2222A from D7: pull-in time, the contact lighting an LED, release with and
 *        without the 1N4007 across the coil
 */
#include "../board/uno.h"
#include "lab5_programs_hex.h"
#include "programs_hex.h"

static uno_t U;
static char OUT[1 << 15];
static uint32_t OUTN;
static int PASSES, FAILS;
static void s_(const char *s) { while (*s && OUTN < sizeof OUT - 1) OUT[OUTN++] = *s++; }
static void u_(uint64_t v) { char b[24]; int n = 0; do { b[n++] = (char)('0' + v % 10); v /= 10; } while (v); while (n) { char c[2] = { b[--n], 0 }; s_(c); } }
static void f_(double v, int places) {
    uint64_t scale = 1; for (int i = 0; i < places; i++) scale *= 10;
    if (v * (double)scale <= -0.5) s_("-");
    if (v < 0) v = -v;
    uint64_t q = (uint64_t)(v * (double)scale + 0.5);
    u_(q / scale);
    if (places) { s_("."); char b[24]; for (int i = places - 1; i >= 0; i--) { b[i] = (char)('0' + q % 10); q /= 10; } b[places] = 0; s_(b); }
}
static void check(int ok, const char *what) { s_(ok ? "    ok    " : "    FAIL  "); s_(what); s_("\n"); if (ok) PASSES++; else FAILS++; }
static uint32_t len_(const char *s) { uint32_t n = 0; while (s[n]) n++; return n; }
static double fabs_(double x) { return x < 0 ? -x : x; }
static bool eq_(const char *a, const char *b) { while (*a && *a == *b) { a++; b++; } return *a == *b; }

/* ---- the lab's description, built as the page builds it ------------------------------------------------------- */
static char LT[4096];
static uint32_t LN;
static void l_(const char *s) { while (*s && LN < sizeof LT - 1) LT[LN++] = *s++; }
static void ln_(double v) {                     /* a number: integer part and six decimals, enough here */
    if (v < 0) { l_("-"); v = -v; }
    uint64_t ip = (uint64_t)v; double fr = v - (double)ip;
    char b[24]; int n = 0; do { b[n++] = (char)('0' + ip % 10); ip /= 10; } while (ip);
    while (n) { char c[2] = { b[--n], 0 }; l_(c); }
    if (fr > 0) {
        l_(".");
        for (int i = 0; i < 9; i++) { fr *= 10; int d = (int)fr; fr -= d; char c[2] = { (char)('0' + d), 0 }; l_(c); }
    }
}
static int H(int col, char row) { return col * 16 + (row >= 'a' && row <= 'j' ? row - 'a' : row == '-' ? 10 : row == '+' ? 11 : row == 'P' ? 12 : 13); }
static int S(const char *net) { for (int k = 0; k < LAB_SOCKETS; k++) if (eq_(LAB_SOCKET[k], net)) return LAB_HOLE_SOCKET + k; return -1; }
static void part(const char *kind, int n, const int *holes, int nx, const double *x) {
    l_(kind);
    for (int i = 0; i < n; i++) { l_(" "); ln_(holes[i]); }
    for (int i = 0; i < nx; i++) { l_(" "); ln_(x[i]); }
    l_("\n");
}
static void W(int a, int b, double metres) { int h[2] = { a, b }; part("W", 2, h, 1, &metres); }
static void R(int a, int b, double ohms) { int h[2] = { a, b }; part("R", 2, h, 1, &ohms); }
static void LED(int an, int ca, int colour) { int h[2] = { an, ca }; double x = colour; part("L", 2, h, 1, &x); }
static void begin(void) { LN = 0; l_("board 830\n"); }
static int load(void) { LT[LN] = 0; return uno_lab_load(&U, LT, LN); }

/* ---- the board, the sketch, reading its results ---------------------------------------------------------------- */
static void board(void) {
    uno_init(&U);
    avr_load_hex(&U.mcu, OPTIBOOT, len_(OPTIBOOT));
    avr_load_hex(&U.mcu, PARTS_5A, len_(PARTS_5A));
    for (int i = 0x720; i < 0x726; i++) U.mcu.data[i] = 0;        /* the sketch's commands: all off */
}
static void run_ms(double ms) { uno_run_until(&U, uno_cycles(&U) + (uint64_t)(ms * 16000.0)); }
static uint16_t word_(int i) { return (uint16_t)(U.mcu.data[0x700 + 2 * i] | U.mcu.data[0x701 + 2 * i] << 8); }
static double v(const char *net) { return U.bc.ckt.v[ckt_find(&U.bc.ckt, net)]; }
static double REP[1024];
static uint32_t report(void) { return uno_lab_report(&U, REP, 1024); }
static double rp(int part, int field) { return REP[part * LAB_STRIDE + field]; }          /* see lab_report */
static double pin_i(int nparts, int pin, int field) { return REP[nparts * LAB_STRIDE + pin * 3 + field]; }

/* ---- hand calculations, independent of the solver ---------------------------------------------------------------- */
/* the same values the lab uses, restated from their sources: */
#define VT       0.025693                  /* kT/q at 25 °C */
#define RC       0.020                     /* breadboard contact, ASSUMED (lab.c) */
#define RWIRE    0.05297                   /* 22 AWG copper, per metre */
#define RSRC     26.0                      /* the 328P's pin, sourcing [DS Figure 31-355] */
#define RSINK    23.5                      /* sinking [DS Figure 31-353] */
#define RPULL    35e3                      /* the pull-up, 20-50 kOhm [DS Table 30-1], taken as 35 kOhm */
#define BTN_R_ON_T 0.100                   /* the B3F's closed contact, 100 mOhm (lab.c) */
static const double RED_IS = 3.692e-12, RED_N = 3.280, RED_RS = 6.12;   /* WP7113ID, fitted (lab.c) */
static double led_v(double i) { return RED_N * VT * c_log(i / RED_IS + 1) + i * RED_RS; }
/* the current where a source V behind R meets the LED: bisection on V - I R - Vled(I) = 0 */
static double led_meet(double V, double R) {
    double lo = 0, hi = V / R;
    for (int k = 0; k < 200; k++) { double m = 0.5 * (lo + hi); if (V - m * R - led_v(m) > 0) lo = m; else hi = m; }
    return 0.5 * (lo + hi);
}
static double wire(double m) { return m * RWIRE + 2 * RC; }

/* the sketch's commands (parts_5a.ino) */
static void outs(uint8_t bits) { U.mcu.data[0x720] = bits; }
static void pwm(int which, uint8_t x) { U.mcu.data[0x721 + which] = x; }      /* 0 D9, 1 D10, 2 D6 */
static void tone_(uint16_t f) { U.mcu.data[0x724] = (uint8_t)f; U.mcu.data[0x725] = (uint8_t)(f >> 8); }
static void run_cyc(uint64_t n) { uno_run_until(&U, uno_cycles(&U) + n); }
static void part2(const char *k, int a, int b, double x) { int h[2] = { a, b }; part(k, 2, h, 1, &x); }
static void part3(const char *k, int a, int b, int c, double x, int nx) { int h[3] = { a, b, c }; part(k, 3, h, nx, &x); }
static void rails(void) { W(S("+5V"), H(1, '+'), 0.10); W(S("GND"), H(1, '-'), 0.10); }
/* bisection: the x in [lo, hi] where f(x) = 0, f decreasing */
typedef double (*fn_t)(double, const double *);
static double bisect(fn_t f, const double *a, double lo, double hi) {
    for (int k = 0; k < 200; k++) { double m = 0.5 * (lo + hi); if (f(m, a) > 0) lo = m; else hi = m; }
    return 0.5 * (lo + hi);
}
/* a diode with series resistance (the lab's model): V(I) = n Vt ln(I/Is + 1) + I Rs */
static double dv(double i, double is, double n, double rs) { return n * VT * c_log(i / is + 1) + i * rs; }
/* the current where V behind R meets a diode (a[0] V, a[1] R, a[2] Is, a[3] n, a[4] Rs) */
static double meet_f(double i, const double *a) { return a[0] - i * a[1] - dv(i, a[2], a[3], a[4]); }
static double meet(double V, double R, double is, double n, double rs) { double a[5] = { V, R, is, n, rs }; return bisect(meet_f, a, 0, V / R); }
static bool near(double x, double hand, double rel) { return fabs_(x - hand) <= rel * fabs_(hand) + 1e-12; }

/* ---- the parts' values, restated from lab.c (each with its source there) ---------------------------------------- */
static const double CC_IS[3] = { 2.280e-17, 1.353e-13, 4.725e-13 }, CC_N[3] = { 2.128, 4.346, 4.584 }, CC_RS[3] = { 0.90, 21.44, 20.11 };
static const double CA_IS = 1.964e-12, CA_N = 3.606, CA_RS = 3.13;                       /* the common-anode red */
static const double D48_IS = 6.1184e-9, D48_N = 2.0102, D48_RS = 0.6334;                /* 1N4148 */
static const double D07_IS = 3.2341e-9, D07_N = 1.7873, D07_RS = 0.0307;                /* 1N4007 */
static const double DZ_IS = 1.573e-23, DZ_N = 3.8921, DZ_RS = 12.0;                      /* 1N5231B's breakdown */
#define REPN(n) ((n) * LAB_STRIDE + 60)

/* ---- T35 ------------------------------------------------------------------------------------------------------- */
static void t35(void) {
    s_("T35 an RGB LED, common cathode (Kingbright WP154A4SUREQBFZGC): red on D9, green on D10, blue on D6, 220 Ohm each\n");
    board(); run_ms(100);
    begin(); rails();
    int g[4] = { H(20, 'c'), H(21, 'c'), H(22, 'c'), H(23, 'c') }; double ty = 0;
    part("G", 4, g, 1, &ty);                                        /* part 2: pins 1 red, 2 common, 3 blue, 4 green */
    W(H(21, 'a'), S("GND"), 0.10);                                  /* 3: the common cathode to ground */
    W(S("IO9"), H(30, 'a'), 0.10);  R(H(30, 'c'), H(20, 'a'), 220);  /* 4, 5: red */
    W(S("SS"), H(33, 'a'), 0.10); R(H(33, 'c'), H(23, 'a'), 220);  /* 6, 7: green */
    W(S("IO6"), H(36, 'a'), 0.10);  R(H(36, 'c'), H(22, 'a'), 220);  /* 8, 9: blue */
    check(load() == 10, "the lab loads: ten parts");
    pwm(0, 255); pwm(1, 128); pwm(2, 0);
    run_ms(50); report();
    /* a window of exactly 128 Timer1 periods (2 x 255 x 64 cycles each) */
    run_cyc(4177920); report();
    double vcc = v("+5V"), d = 128.0 / 255.0;
    /* by hand: each lit colour is a diode with its series resistance (and two contacts) behind the pin's 26 Ohm, the
       wire and 220 Ohm; the lit colours share the common wire to ground. Red alone, and red with green: the common
       wire's voltage found by repeating the two diode equations until it stops moving. */
    double rpath = RSRC + wire(0.10) + 220 + 2 * RC, rcom = wire(0.10);
    double ir_alone = 0, ir_both = 0, ig_both = 0;
    for (int k = 0; k < 40; k++) { double vc = ir_alone * rcom; ir_alone = meet(vcc - vc, rpath, CC_IS[0], CC_N[0], CC_RS[0] + 2 * RC); }
    for (int k = 0; k < 40; k++) {
        double vc = (ir_both + ig_both) * rcom;
        ir_both = meet(vcc - vc, rpath, CC_IS[0], CC_N[0], CC_RS[0] + 2 * RC);
        ig_both = meet(vcc - vc, rpath, CC_IS[1], CC_N[1], CC_RS[1] + 2 * RC);
    }
    double hr = d * ir_both + (1 - d) * ir_alone, hg = d * ig_both;
    s_("    red (analogWrite 255): "); f_(rp(2, 8) * 1e3, 4); s_(" mA, by hand "); f_(hr * 1e3, 4); s_(" mA\n");
    s_("    green (128, half the time): "); f_(rp(2, 9) * 1e3, 4); s_(" mA on average, by hand 128/255 x "); f_(ig_both * 1e3, 4);
    s_(" mA = "); f_(hg * 1e3, 4); s_(" mA\n    blue (0): "); f_(rp(2, 10) * 1e9, 1); s_(" nA\n");
    check(near(rp(2, 8), hr, 1e-4), "red equals the hand calculation within 0.01 %");
    check(near(rp(2, 9), hg, 2e-3), "green's average equals 128/255 of its lit current within 0.2 %");
    check(fabs_(rp(2, 10)) < 1e-6, "blue is dark");
    check(((int)rp(2, 4)) == 0, "no warning: each colour under its rating");

    s_("T35 the common-anode one (WP154A4SEJ3VBDZGC/CA): the common to 5 V, red on D9 driven LOW\n");
    board(); run_ms(100);
    begin(); rails();
    ty = 1; part("G", 4, g, 1, &ty);                                /* part 2 */
    W(H(21, 'a'), S("+5V"), 0.10);
    W(S("IO9"), H(30, 'a'), 0.10);  R(H(30, 'c'), H(20, 'a'), 220);
    W(S("SS"), H(33, 'a'), 0.10); R(H(33, 'c'), H(23, 'a'), 220);
    W(S("IO6"), H(36, 'a'), 0.10);  R(H(36, 'c'), H(22, 'a'), 220);
    load();
    pwm(0, 0); pwm(1, 255); pwm(2, 255);
    run_ms(50); report(); run_ms(20); report();
    vcc = v("+5V");
    double hca = meet(vcc, wire(0.10) + RSINK + wire(0.10) + 220 + 2 * RC, CA_IS, CA_N, CA_RS + 2 * RC);
    s_("    red (D9 low): "); f_(rp(2, 8) * 1e3, 4); s_(" mA, by hand "); f_(hca * 1e3, 4); s_(" mA; green and blue (pins high): ");
    f_(rp(2, 9) * 1e9, 1); s_(" nA, "); f_(rp(2, 10) * 1e9, 1); s_(" nA\n");
    check(near(rp(2, 8), hca, 1e-4) && fabs_(rp(2, 9)) < 1e-6 && fabs_(rp(2, 10)) < 1e-6,
          "a common-anode colour lights when its pin is LOW: red as by hand, green and blue dark");
}

/* ---- T36 ------------------------------------------------------------------------------------------------------- */
static void t36(void) {
    s_("T36 diodes\n");
    const char *nm[2] = { "1N4148", "1N4007" };
    const double is[2] = { D48_IS, D07_IS }, n[2] = { D48_N, D07_N }, rs[2] = { D48_RS, D07_RS };
    for (int k = 0; k < 2; k++) {
        board(); run_ms(100);
        begin(); rails();
        W(S("IO4"), H(10, 'a'), 0.10);
        R(H(10, 'c'), H(14, 'c'), 1000);
        part2("D", H(14, 'e'), H(14, '-'), k);                       /* part 4: anode in column 14, cathode in the rail */
        load(); outs(1); run_ms(20); report(); run_ms(20); report();
        double vcc = v("+5V");
        double hand = meet(vcc, RSRC + wire(0.10) + 1000 + 2 * RC + wire(0.10), is[k], n[k], rs[k] + 2 * RC);
        double vf = dv(hand, is[k], n[k], rs[k]);
        s_("    "); s_(nm[k]); s_(" forward from D4 through 1 kOhm: "); f_(rp(4, 0) * 1e3, 4); s_(" mA at "); f_(rp(4, 2), 4);
        s_(" V across it; by hand "); f_(hand * 1e3, 4); s_(" mA, VF "); f_(vf, 4); s_(" V\n");
        check(near(rp(4, 0), hand, 1e-4), "its current equals the hand calculation within 0.01 %");
    }
    /* the Zener: 9 V from the bench supply through 1 kOhm into its cathode */
    board(); run_ms(10);
    begin();
    double sx[3] = { 9, 0.1, 1 }; int sh[2] = { H(5, 'a'), H(5, '-') };
    part("S", 2, sh, 3, sx);                                        /* part 0 */
    R(H(5, 'c'), H(9, 'c'), 1000);                                  /* 1 */
    part2("D", H(9, '-'), H(9, 'e'), 2);                            /* 2: anode in the rail, cathode in column 9 */
    load(); run_ms(20); report(); run_ms(20); report();
    /* by hand: the breakdown branch (its junction, 12 Ohm and the contacts) behind 9 V, the supply's 1 mOhm, the
       resistor and its contacts; the forward junction, reversed, takes nanoamperes */
    double hz = meet(9.0, 1e-3 + 2 * RC + 1000 + 2 * RC, DZ_IS, DZ_N, DZ_RS + 2 * RC);
    double vz = 9.0 - hz * (1e-3 + 2 * RC + 1000 + 2 * RC);
    s_("    1N5231B from 9 V through 1 kOhm: "); f_(-rp(2, 0) * 1e3, 4); s_(" mA (cathode to anode) at "); f_(-rp(2, 2), 4);
    s_(" V; by hand "); f_(hz * 1e3, 4); s_(" mA at "); f_(vz, 4); s_(" V; the textbook (9 - 5.1) / 1 kOhm = 3.9 mA\n");
    check(near(-rp(2, 0), hz, 1e-4), "the Zener's current equals the hand calculation within 0.01 %");
    double v20 = dv(0.02, DZ_IS, DZ_N, DZ_RS);
    s_("    at the sheet's IZT, 20 mA, the model gives "); f_(v20, 4); s_(" V (sheet: 5.1 V typ., 4.845-5.355 V); at 4.24 mA it is lower,\n");
    s_("    on the soft knee below IZT (how soft is assumed: SPEC 8.45)\n");
    check(near(v20, 5.1, 1e-3), "at IZT the model gives the sheet's typical 5.1 V");
}

/* ---- the transistors, evaluated afresh: SPICE's Gummel-Poon equations ------------------------------------------- */
typedef struct { double is, bf, nf, ise, ne, ikf, nkf, vaf, br, rb, rc, re; int pol; } gp_t;
static const gp_t BC547B = { 1.9354e-14, 924.15, 1.0172, 2.9107e-15, 1.2081, 0.2918, 0.9483, 80.0, 19.999, 4.28, 1.971, 1.5160, +1 };
static const gp_t Q2222 = { 5.7418e-14, 1000.0, 1.0231, 3.1459e-14, 1.2622, 0.3064, 0.5167, 65.5, 20.0, 2.47, 0.296, 0.0392, +1 };
static const gp_t Q3906 = { 1.4950e-14, 1000.0, 1.0378, 1.4646e-15, 1.1662, 0.0648, 0.6533, 67.0, 12.365, 2.35, 1.586, 0.2497, -1 };
static void gp_eval(const gp_t *m, double vbe, double vbc, double *ic, double *ib) {
    double e1 = m->is * (c_exp(vbe / (m->nf * VT)) - 1), c1 = m->is * (c_exp(vbc / VT) - 1);
    double e2 = m->ise * (c_exp(vbe / (m->ne * VT)) - 1);
    double q1 = 1 / (1 - vbc / m->vaf), q2 = e1 / m->ikf;
    double qb = q1 / 2 * (1 + c_exp(m->nkf * c_log(1 + 4 * q2)));
    *ic = (e1 - c1) / qb - c1 / m->br;
    *ib = e1 / m->bf + e2 + c1 / m->br;
}
/* Newton's method on two loop equations in the inner junction voltages (vbe, vbc), with a numerical Jacobian */
typedef void (*loops_t)(const gp_t *, double, double, double *, double *, const double *);
static void newton2(loops_t f, const gp_t *m, const double *a, double *x0, double *x1) {
    for (int it = 0; it < 200; it++) {
        double f0, f1, g0, g1, h0, h1, d = 1e-7;
        f(m, *x0, *x1, &f0, &f1, a); f(m, *x0 + d, *x1, &g0, &g1, a); f(m, *x0, *x1 + d, &h0, &h1, a);
        double j00 = (g0 - f0) / d, j10 = (g1 - f1) / d, j01 = (h0 - f0) / d, j11 = (h1 - f1) / d, det = j00 * j11 - j01 * j10;
        double s0 = (f0 * j11 - f1 * j01) / det, s1 = (j00 * f1 - j10 * f0) / det;
        if (s0 > 0.05) s0 = 0.05;
        if (s0 < -0.05) s0 = -0.05;
        if (s1 > 0.05) s1 = 0.05;
        if (s1 < -0.05) s1 = -0.05;
        *x0 -= s0; *x1 -= s1;
        if (fabs_(s0) < 1e-12 && fabs_(s1) < 1e-12) break;
    }
}
/* the NPN switch of T37: a[0] VCC, a[1] base resistance, a[2] collector resistance (outside the transistor),
   a[3] emitter resistance (outside); the LED in the collector: a[4] Is, a[5] n, a[6] its series resistance */
static void npn_led(const gp_t *m, double vbe, double vbc, double *e0, double *e1, const double *a) {
    double ic, ib; gp_eval(m, vbe, vbc, &ic, &ib);
    double ie = ic + ib, re = (m->re + RC + a[3]) * ie;
    *e0 = a[0] - ib * (a[1] + m->rb + RC) - vbe - re;
    *e1 = a[0] - ic * (a[2] + m->rc + RC) - dv(ic > 1e-15 ? ic : 1e-15, a[4], a[5], a[6]) - (vbe - vbc) - re;
}
/* the PNP high-side switch: a[0] VCC at the emitter's wire, a[1] base resistance to the low pin, a[2] the collector's
   load to ground, a[3] the emitter's wire */
static void pnp_hi(const gp_t *m, double vbe, double vbc, double *e0, double *e1, const double *a) {
    double ic, ib; gp_eval(m, vbe, vbc, &ic, &ib);
    double ie = ic + ib, re = (m->re + RC + a[3]) * ie;
    *e0 = a[0] - re - vbe - ib * (m->rb + RC + a[1]);
    *e1 = a[0] - re - (vbe - vbc) - ic * (m->rc + RC + a[2]);
}

/* ---- T37 ------------------------------------------------------------------------------------------------------- */
static void t37(void) {
    s_("T37 a BC547B (C B E) switching a red LED and 220 Ohm from 5 V; its base from D4 through 4.7 kOhm\n");
    board(); run_ms(100);
    begin(); rails();
    part3("Q", H(20, 'c'), H(21, 'c'), H(22, 'c'), 0, 1);             /* part 2 */
    W(H(22, 'a'), S("GND"), 0.10);                                  /* 3 */
    W(S("IO4"), H(30, 'a'), 0.10); R(H(30, 'c'), H(21, 'a'), 4700);  /* 4, 5 */
    LED(H(25, 'a'), H(20, 'a'), 0);                                 /* 6: anode in 25, cathode on the collector */
    R(H(25, 'c'), H(25, '+'), 220);                                 /* 7 */
    load();
    run_ms(20); report();
    double off = rp(2, 0);
    outs(1); run_ms(20); report(); run_ms(20); report();
    double vcc = v("+5V");
    double a[7] = { vcc, RSRC + wire(0.10) + 4700 + 2 * RC, wire(0.10) + 220 + 2 * RC, wire(0.10), RED_IS, RED_N, RED_RS + 2 * RC };
    double x0 = 0.7, x1 = 0.6, ic, ib;
    newton2(npn_led, &BC547B, a, &x0, &x1); gp_eval(&BC547B, x0, x1, &ic, &ib);
    s_("    D4 low: IC "); f_(off * 1e9, 2); s_(" nA\n    D4 high: IC "); f_(rp(2, 0) * 1e3, 4); s_(" mA, IB "); f_(rp(2, 8) * 1e3, 4);
    s_(" mA, VBE "); f_(rp(2, 9), 4); s_(" V, VCE "); f_(rp(2, 10), 4); s_(" V\n    by hand (Gummel-Poon, Newton): IC ");
    f_(ic * 1e3, 4); s_(" mA, IB "); f_(ib * 1e3, 4); s_(" mA; the textbook (5 - 1.9 - 0.2) / 220 = 13.18 mA\n");
    check(off < 1e-6, "D4 low: the transistor is off");
    check(near(rp(2, 0), ic, 1e-4) && near(rp(2, 8), ib, 1e-4), "IC and IB equal the hand calculation within 0.01 %");
    check(rp(2, 10) < 0.2 && rp(2, 0) / rp(2, 8) < 50, "it is saturated: VCE under 0.2 V, IC / IB far below hFE");

    s_("T37 a 2N3906 (E B C) as a high-side switch: emitter to 5 V, 1 kOhm to ground in its collector, its base to D7 through 1 kOhm\n");
    board(); run_ms(100);
    begin(); rails();
    part3("Q", H(40, 'c'), H(41, 'c'), H(42, 'c'), 2, 1);             /* part 2 */
    W(H(40, 'a'), S("+5V"), 0.10);                                  /* 3 */
    W(S("IO7"), H(45, 'a'), 0.10); R(H(45, 'c'), H(41, 'a'), 1000);  /* 4, 5 */
    R(H(42, 'a'), H(42, '-'), 1000);                                /* 6 */
    load();
    outs(2); run_ms(20); report(); run_ms(20); report();
    double off2 = rp(2, 0);
    outs(0); run_ms(20); report(); run_ms(20); report();
    vcc = v("+5V");
    double b[4] = { vcc, 1000 + 2 * RC + wire(0.10) + RSINK, 1000 + 2 * RC + wire(0.10), wire(0.10) };
    x0 = 0.7; x1 = 0.6;
    newton2(pnp_hi, &Q3906, b, &x0, &x1); gp_eval(&Q3906, x0, x1, &ic, &ib);
    s_("    D7 high: IC "); f_(off2 * 1e9, 2); s_(" nA\n    D7 low: IC "); f_(rp(2, 0) * 1e3, 4); s_(" mA out of the collector, IB ");
    f_(rp(2, 8) * 1e3, 4); s_(" mA, VEB "); f_(rp(2, 9), 4); s_(" V, VEC "); f_(rp(2, 10), 4); s_(" V; by hand IC "); f_(ic * 1e3, 4);
    s_(" mA, IB "); f_(ib * 1e3, 4); s_(" mA\n");
    check(off2 < 1e-6, "D7 high: off");
    check(near(rp(2, 0), ic, 1e-4) && near(rp(2, 8), ib, 1e-4), "IC and IB equal the hand calculation within 0.01 %");
}

/* ---- the MOSFETs, evaluated afresh: the level-1 law with theta ------------------------------------------------- */
typedef struct { double vth, k, lambda, theta, rs, rd; } mos_t_;
static const mos_t_ M7000 = { 1.8949, 0.10191, 0.0, 0.11311, 0.0, 0.0 }, MZ44 = { 2.0985, 63.701, 0.02590, 0.0, 0.01498, 0.0 };
static double mos_id(const mos_t_ *m, double vgs, double vds) {
    double x = (vgs - m->vth) / 0.02, vov = x > 40 ? 0.02 * x : 0.02 * c_log(1 + c_exp(x));
    double k = m->k / (1 + m->theta * vov);
    if (vds < vov) return k * (vov * vds - 0.5 * vds * vds) * (1 + m->lambda * vds);
    return 0.5 * k * vov * vov * (1 + m->lambda * vds);
}
/* a[0] the supply behind a[1] (load and wires), a[2] the gate's voltage, a[3] the source's resistance outside */
static const mos_t_ *MM;
static double mos_f(double i, const double *a) {
    double rs = MM->rs + RC + a[3], vgs = a[2] - i * rs, vds = a[0] - i * (a[1] + MM->rd + RC) - i * rs;
    return mos_id(MM, vgs, vds < 0 ? 0 : vds) - i;
}

/* ---- T38 ------------------------------------------------------------------------------------------------------- */
static void t38(void) {
    s_("T38 a 2N7000 (S G D), its gate on D8, 100 Ohm from 5 V in its drain\n");
    board(); run_ms(100);
    begin(); rails();
    part3("F", H(20, 'c'), H(21, 'c'), H(22, 'c'), 0, 1);             /* part 2 */
    W(H(20, 'a'), S("GND"), 0.10);                                  /* 3 */
    W(S("IO8"), H(21, 'a'), 0.10);                                  /* 4 */
    R(H(22, 'a'), H(22, '+'), 100);                                 /* 5 */
    load(); outs(4); run_ms(20); report(); run_ms(20); report();
    double vcc = v("+5V"), vg = v("IO8");
    MM = &M7000;
    double a[4] = { vcc, wire(0.10) + 100 + 2 * RC, vg, wire(0.10) };
    double hand = bisect(mos_f, a, 0, vcc / 100);
    s_("    ID "); f_(rp(2, 0) * 1e3, 4); s_(" mA at VGS "); f_(rp(2, 8), 4); s_(" V, VDS "); f_(rp(2, 9), 4); s_(" V; by hand "); f_(hand * 1e3, 4);
    s_(" mA (RDS(on) about "); f_(rp(2, 9) / rp(2, 0), 2); s_(" Ohm; the sheet: 6 Ohm max. at 4.5 V)\n");
    check(near(rp(2, 0), hand, 1e-4), "the drain current equals the hand calculation within 0.01 %");

    s_("T38 an IRLZ44N (G D S), its gate on D8, switching the bench supply's 12 V into 10 Ohm\n");
    board(); run_ms(100);
    begin(); rails();
    part3("F", H(40, 'c'), H(41, 'c'), H(42, 'c'), 1, 1);             /* part 2 */
    W(S("IO8"), H(40, 'a'), 0.10);                                  /* 3 */
    double sx[3] = { 12, 3, 1 }; int sh[2] = { H(46, 'a'), H(46, '-') };
    part("S", 2, sh, 3, sx);                                        /* 4 */
    R(H(46, 'c'), H(41, 'a'), 10);                                  /* 5 */
    W(H(42, 'a'), H(42, '-'), 0.03);                                /* 6: the source to the rail, the supply's minus */
    load(); outs(4); run_ms(20); report(); run_ms(20); report();
    vg = v("IO8");
    MM = &MZ44;
    double b[4] = { 12.0, 1e-3 + 2 * RC + 10 + 2 * RC, vg, wire(0.03) };
    hand = bisect(mos_f, b, 0, 1.3);
    s_("    ID "); f_(rp(2, 0), 5); s_(" A at VGS "); f_(rp(2, 8), 4); s_(" V, VDS "); f_(rp(2, 9) * 1e3, 2); s_(" mV ("); f_(rp(2, 9) / rp(2, 0) * 1e3, 1);
    s_(" mOhm); by hand "); f_(hand, 5); s_(" A\n");
    check(near(rp(2, 0), hand, 1e-4), "the drain current equals the hand calculation within 0.01 %");
    check(((int)rp(5, 4) & LF_OVER_POWER) != 0 && ((int)rp(2, 4) & LF_OVER_POWER) == 0,
          "the 10 Ohm resistor is flagged (14 W in a 1/4 W part); the MOSFET is not (it dissipates milliwatts)");
}

/* ---- T39 ------------------------------------------------------------------------------------------------------- */
static const double BZV[8] = { 0, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0 }, BZI[8] = { 0, 13.3e-3, 19.3e-3, 23.2e-3, 25.7e-3, 27.5e-3, 28.9e-3, 30.0e-3 };
static double bz_i(double v) { int k = 1; while (k < 7 && v > BZV[k]) k++; return BZI[k - 1] + (BZI[k] - BZI[k - 1]) / (BZV[k] - BZV[k - 1]) * (v - BZV[k - 1]); }
static double bz_f(double vb, const double *a) { return (a[0] - vb) / a[1] - bz_i(vb); }
static void t39(void) {
    s_("T39 the active buzzer (CEM-1205-IC) on D12\n");
    board(); run_ms(100);
    begin();
    W(S("MISO"), H(10, 'a'), 0.10);                                 /* 0: D12 */
    part2("Z", H(10, 'c'), H(11, 'c'), 0);                          /* 1 */
    W(H(11, 'a'), S("GND"), 0.10);                                  /* 2 */
    load(); outs(8); run_ms(20); report(); run_ms(50); report();
    double a[2] = { v("+5V"), RSRC + wire(0.10) + wire(0.10) };
    double vb = bisect(bz_f, a, 0, a[0]), hand = bz_i(vb);
    s_("    "); f_(rp(1, 0) * 1e3, 4); s_(" mA at "); f_(rp(1, 2), 4); s_(" V; by hand, where the pin's line meets the sheet's curve: ");
    f_(hand * 1e3, 4); s_(" mA at "); f_(vb, 4); s_(" V; sounding "); f_(rp(1, 9) * 100, 1); s_(" % of the time\n");
    check(near(rp(1, 0), hand, 1e-4), "its current equals the hand calculation within 0.01 %");
    check(rp(1, 9) > 0.999 && rp(1, 8) == 0, "it sounds all the time (its own oscillator: no drive frequency)");

    s_("T39 the passive buzzer (CEM-1206S) on D5, tone(5, 2400)\n");
    board(); run_ms(100);
    begin();
    W(S("IO5"), H(10, 'a'), 0.10);
    part2("Z", H(10, 'c'), H(11, 'c'), 1);
    W(H(11, 'a'), S("GND"), 0.10);
    load(); tone_(2400); run_ms(20); report(); run_ms(100); report();
    /* by hand: tone() takes Timer2 with the prescaler 32 and OCR2A 103: f = 16 MHz / (2 x 32 x 104) */
    double fh = 16e6 / (2.0 * 32 * 104), ih = 0.5 * v("+5V") / (RSRC + 47 + 2 * RC + 2 * wire(0.10));
    s_("    the drive at "); f_(rp(1, 8), 2); s_(" Hz (by hand "); f_(fh, 2); s_(" Hz), on "); f_(rp(1, 9) * 100, 2); s_(" % of the time; ");
    f_(rp(1, 0) * 1e3, 3); s_(" mA on average, by hand half of VCC / (26 + 47 Ohm + wires) = "); f_(ih * 1e3, 3); s_(" mA\n");
    check(near(rp(1, 8), fh, 2e-4), "the frequency it reports is tone()'s own, within 0.02 %");
    check(near(rp(1, 0), ih, 5e-3), "its average current is half the on-current within 0.5 %");
}

/* ---- T40 ------------------------------------------------------------------------------------------------------- */
static double ntc(double c) { double T = c + 273.15; return 10e3 * c_exp(-14.6337 + 4791.842 / T - 115334.0 / (T * T) - 3.730535e6 / (T * T * T)); }
static void t40(void) {
    s_("T40 the NTC thermistor (NTCLE100E3103) under 10 kOhm from 5 V, the middle on A0\n");
    s_("    the sheet's law against its own table: R(0 °C) "); f_(ntc(0), 1); s_(" Ohm (table 32 554), R(50 °C) "); f_(ntc(50), 1); s_(" Ohm (table 3605)\n");
    check(near(ntc(0), 32554, 5e-4) && near(ntc(50), 3605, 5e-4), "the law agrees with the table within 0.05 %");
    board(); run_ms(100);
    begin(); rails();
    R(H(20, '+'), H(20, 'a'), 10e3);                                /* 2 */
    part2("N", H(20, 'e'), H(20, '-'), 0);                          /* 3 */
    W(H(20, 'c'), S("AD0"), 0.10);                                  /* 4 */
    load();
    const double T[3] = { 0, 25, 50 };
    int ok = 1;
    for (int k = 0; k < 3; k++) {
        uno_lab_temp(&U, 3, T[k]); run_ms(20); report(); run_ms(20); report();
        double rn = ntc(T[k]) + 2 * RC, rt = wire(0.10) + 10e3 + 2 * RC;
        double vin = v("+5V") * (rn + wire(0.10)) / (rt + rn + wire(0.10));
        int hand = (int)(vin / v("+5V") * 1024 + 0.5);
        s_("    "); f_(T[k], 0); s_(" °C: "); f_(rp(3, 8), 1); s_(" Ohm, A0 "); f_(v("AD0"), 4); s_(" V, analogRead "); u_(word_(0));
        s_(", by hand "); u_((uint64_t)hand); s_("; its own heating "); f_(rp(3, 9), 3); s_(" °C\n");
        if (word_(0) != hand) ok = 0;
    }
    check(ok, "analogRead equals the hand calculation at 0, 25 and 50 °C");
}

/* ---- T41 ------------------------------------------------------------------------------------------------------- */
static void t41(void) {
    s_("T41 the LM35 (+VS, VOUT, GND) from 5 V, its output on A1\n");
    board(); run_ms(100);
    begin(); rails();
    part3("K", H(30, 'c'), H(31, 'c'), H(32, 'c'), 0, 0);             /* part 2 */
    W(H(30, 'a'), H(30, '+'), 0.03); W(H(32, 'a'), H(32, '-'), 0.03); W(H(31, 'a'), S("AD1"), 0.10);
    load();
    const double T[2] = { 25, 100 };
    int ok = 1;
    for (int k = 0; k < 2; k++) {
        uno_lab_temp(&U, 2, T[k]); run_ms(20); report(); run_ms(20); report();
        double vo = 0.01 * T[k];
        int hand = (int)(vo / v("+5V") * 1024 + 0.5);
        s_("    "); f_(T[k], 0); s_(" °C: VOUT "); f_(rp(2, 8) * 1e3, 3); s_(" mV (10 mV/°C: "); f_(vo * 1e3, 1); s_(" mV); analogRead(A1) ");
        u_(word_(1)); s_(", by hand "); u_((uint64_t)hand); s_("; it draws "); f_(-rp(0, 0) * 1e6, 1); s_(" µA from the rail\n");
        if (word_(1) != hand || fabs_(rp(2, 8) - vo) > 1e-4) ok = 0;
    }
    check(ok, "VOUT is 10 mV/°C within 0.1 mV, and analogRead equals the hand figure, at 25 and 100 °C");
}

/* ---- T42 ------------------------------------------------------------------------------------------------------- */
static double D_IS, D_N, D_RS;
static int relay_rig(bool diode) {
    board(); run_ms(100);
    begin(); rails();
    part3("Q", H(20, 'c'), H(21, 'c'), H(22, 'c'), 1, 1);             /* 2: P2N2222A */
    W(H(22, 'a'), S("GND"), 0.10);                                  /* 3 */
    W(S("IO7"), H(26, 'a'), 0.10); R(H(26, 'c'), H(21, 'a'), 1000);  /* 4, 5 */
    int y[5] = { H(30, 'c'), H(34, 'c'), H(30, 'h'), H(34, 'h'), H(32, 'h') };
    part("Y", 5, y, 0, 0);                                          /* 6: the relay */
    W(H(30, 'a'), H(30, '+'), 0.05);                                /* 7: coil 1 to 5 V */
    W(H(34, 'a'), H(20, 'a'), 0.06);                                /* 8: coil 2 to the collector */
    W(S("+5V"), H(30, 'j'), 0.10);                                  /* 9: COM to 5 V */
    LED(H(34, 'i'), H(38, 'i'), 1);                                 /* 10: a green LED on NO */
    R(H(38, 'j'), H(40, 'j'), 220);                                 /* 11 */
    W(H(40, 'f'), S("GND"), 0.10);                                  /* 12 */
    if (diode) part2("D", H(34, 'b'), H(30, 'b'), 1);              /* 13: 1N4007 across the coil, cathode to 5 V */
    return load();
}
/* the time until the relay's report says `want`, in steps of 10 µs; the transistor's flags and the coil's lowest
   voltage are gathered on the way (each report starts its peaks afresh) */
static int QFLAGS;
static double COIL_MIN;
static double until(int want, double limit_ms) {
    uint64_t t0 = uno_cycles(&U);
    QFLAGS = 0; COIL_MIN = 0;
    for (int k = 0; k < (int)(limit_ms * 100); k++) {
        run_cyc(160);
        double lo = U.lab.p[6].min_v;
        report();
        QFLAGS |= (int)rp(2, 4);
        if (lo < COIL_MIN) COIL_MIN = lo;
        if ((int)rp(6, 8) == want) return (double)(uno_cycles(&U) - t0) / 16e3;
    }
    return -1;
}
static void t42(void) {
    s_("T42 the relay (SRD-05VDC-SL-C) switched by a P2N2222A from D7, a 1N4007 across its coil; its NO contact lights an LED\n");
    relay_rig(true);
    run_ms(20); report();
    s_("    at rest: armature "); f_(rp(6, 8), 0); s_(", coil "); f_(rp(6, 9) * 1e3, 4); s_(" mA; IC "); f_(rp(2, 0) * 1e3, 4); s_(" mA, IB ");
    f_(rp(2, 8) * 1e6, 3); s_(" uA, D7 "); f_(v("IO7"), 3); s_(" V, VCE "); f_(rp(2, 10), 3); s_(" V\n");
    outs(2);
    double t_on = until(1, 30);
    run_ms(50); report(); run_ms(10); report();
    double icoil = rp(6, 9), iled = rp(10, 0), vce = rp(2, 10);
    /* by hand: the coil's current rises as I (1 - e^(-t/tau)), tau = L / R with R its 70 Ohm, its two contacts and the
       two wires; it pulls in when the current reaches 75 % of the rated 71.4 mA, and the armature arrives 2.85 ms later */
    double rcoil = 70 + 2 * RC + wire(0.05) + wire(0.06), tau = 0.1995 / rcoil, ipull = 0.75 * 5.0 / 70.0;
    double hand_on = 2.85 + tau * 1e3 * c_log(icoil / (icoil - ipull));
    s_("    D7 high: pulled in after "); f_(t_on, 2); s_(" ms; by hand 2.85 ms + tau ln(I / (I - Ipull)) = "); f_(hand_on, 2);
    s_(" ms (tau "); f_(tau * 1e3, 3); s_(" ms, I "); f_(icoil * 1e3, 3); s_(" mA, VCE "); f_(vce * 1e3, 1); s_(" mV)\n");
    s_("    the LED on NO: "); f_(iled * 1e3, 3); s_(" mA\n");
    check(t_on > 0 && near(t_on, hand_on, 0.03), "it pulls in at the hand-calculated time within 3 %");
    check(iled > 5e-3, "its NO contact lights the LED");
    /* release with the diode: the coil's current goes round through the 1N4007, L di/dt = -(R i + VF(i)); by hand, the
       time for it to fall to 10 % of 71.4 mA, integrated in 1 µs steps with the diode's fitted law, then 2.85 ms */
    outs(0);
    double t_off = until(0, 40);
    double i = icoil, t = 0, idrop = 0.10 * 5.0 / 70.0, rl = 70 + 2 * RC + 0.0307 + 2 * RC;
    while (i > idrop && t < 0.1) { double vf = D07_N * VT * c_log(i / D07_IS + 1); i -= (rl * i + vf) / 0.1995 * 1e-6; t += 1e-6; }
    double hand_off = 2.85 + t * 1e3;
    run_ms(5); report();
    s_("    D7 low, with the diode: released after "); f_(t_off, 2); s_(" ms; by hand "); f_(hand_off, 2); s_(" ms; the LED "); f_(rp(10, 0) * 1e6, 2); s_(" µA\n");
    check(t_off > 0 && near(t_off, hand_off, 0.05), "it releases at the hand-calculated time within 5 % (the diode slows it)");
    (void)D_IS; (void)D_N; (void)D_RS;

    s_("T42 the same without the diode\n");
    relay_rig(false);
    run_ms(20); report(); outs(2); until(1, 30); run_ms(30); report();
    outs(0);
    double t_off2 = until(0, 20);
    int f = QFLAGS;
    s_("    released after "); f_(t_off2, 2); s_(" ms; the coil's spike reached "); f_(-COIL_MIN, 1);
    s_(" V; the transistor's flags "); u_((uint64_t)f); s_("\n");
    /* by hand: the coil drives the collector up until the transistor avalanches; the coil then sees a nearly fixed
       Vclamp (its lowest voltage, measured above) against its current: L di/dt = -(R i + Vclamp), so the current
       falls to the drop-out 7.14 mA in tau ln((I + Vclamp / R) / (Idrop + Vclamp / R)), then 2.85 ms of travel */
    double vcl = -COIL_MIN, rr = 70 + 2 * RC;
    double hand2 = 2.85 + 0.1995 / rr * 1e3 * c_log((icoil + vcl / rr) / (0.1 * 5.0 / 70.0 + vcl / rr));
    s_("    by hand, with the clamp at "); f_(vcl, 1); s_(" V: "); f_(hand2, 2); s_(" ms, against "); f_(hand_off, 2); s_(" ms with the diode\n");
    check(t_off2 > 0 && near(t_off2, hand2, 0.03), "without the diode the current dies in a fraction of a millisecond: it releases at the hand-calculated time within 3 %");
    check((f & LF_BREAKDOWN) != 0, "the transistor is flagged: the coil drove its collector past VCEO (40 V)");
}

#ifdef __wasm__
__attribute__((export_name("run_all")))
#endif
uint32_t run_all(void) {
    OUTN = 0; PASSES = FAILS = 0;
    (void)led_meet; (void)pin_i; (void)Q2222;
    t35(); t36(); t37(); t38(); t39(); t40(); t41(); t42();
    s_("SUMMARY: "); u_((uint64_t)PASSES); s_(" passed, "); u_((uint64_t)FAILS); s_(" failed\n");
    OUT[OUTN] = 0;
    return OUTN;
}
#ifdef __wasm__
__attribute__((export_name("out_ptr"))) char *out_ptr(void) { return OUT; }
#else
#include <stdio.h>
int main(void) { run_all(); fputs(OUT, stdout); return FAILS ? 1 : 0; }
#endif
