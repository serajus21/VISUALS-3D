/*
 * circuit_tests.c — T20: the circuit solver against calculations done independently (by hand, or by a separate
 * bisection written here), before it is trusted with the board. Freestanding, like the other tests, so the
 * native and WebAssembly reports can be compared byte for byte.
 */
#include "../circuit/circuit.h"

static char OUT[1 << 14];
static unsigned OUTN;
static int PASSES, FAILS;
static void s_(const char *s) { while (*s && OUTN < sizeof OUT - 1) OUT[OUTN++] = *s++; }
static void u_(unsigned long long v) { char b[24]; int n = 0; do { b[n++] = (char)('0' + v % 10); v /= 10; } while (v); while (n) { char c[2] = { b[--n], 0 }; s_(c); } }
static void f_(double v, int places) {                 /* fixed-point printing, rounded half away from zero */
    unsigned long long scale = 1; for (int i = 0; i < places; i++) scale *= 10;
    if (v * (double)scale <= -0.5) s_("-");              /* no "-0.000" for a value that rounds to zero */
    if (v < 0) v = -v;
    unsigned long long q = (unsigned long long)(v * scale + 0.5);
    u_(q / scale);
    if (places) { s_("."); char b[24]; for (int i = places - 1; i >= 0; i--) { b[i] = (char)('0' + q % 10); q /= 10; } b[places] = 0; s_(b); }
}
static void check(int ok, const char *what) { s_(ok ? "    ok    " : "    FAIL  "); s_(what); s_("\n"); if (ok) PASSES++; else FAILS++; }

static ckt_t C;
static uint8_t ALL[CKT_NODES];
static void all(void) { for (int i = 0; i < CKT_NODES; i++) ALL[i] = 1; }

/* an independent root finder: f decreasing in x */
static double bisect(double (*f)(double), double lo, double hi) {
    for (int i = 0; i < 200; i++) { double m = 0.5 * (lo + hi); if (f(m) > 0) lo = m; else hi = m; }
    return 0.5 * (lo + hi);
}

static const ckt_diode_t D1N = { 1e-14, 1.0, 0, 0 };
static double f_diode(double vd) { return (5.0 - vd) / 1000.0 - 1e-14 * (c_exp(vd / CKT_VT) - 1); }

static const ckt_mos_t PM = { 0.8, 2.0, 0.0 };      /* k = 2 A/V^2: a few tens of milliohms when fully on */
static double f_pmos(double vs) {                    /* node S: 5 V source with 0.1 ohm feeds the drain... */
    /* source at vs (the high side is the supply-side terminal here: see the test), load 100 ohm to ground */
    double vd = 5.0, vsg = vd - 0.0, vsd = vd - vs;  /* the supply side is the electrical source */
    double vov = vsg - 0.8, i = vsd < vov ? 2.0 * (vov * vsd - 0.5 * vsd * vsd) : 1.0 * vov * vov;
    return i - vs / 100.0;
}

static const ckt_opamp_t OA = { 1e5, 50.0, 0.01, 0.01 };
static const ckt_ldo_t LDO5 = { 5.0, 1.1, 0.05, 5e-3 };

int run(void) {
    OUTN = 0; PASSES = FAILS = 0; all();
    s_("T20 the circuit solver against independent calculations\n");

    /* 1. a divider */
    ckt_init(&C);
    int a = ckt_node(&C, "A"), m = ckt_node(&C, "M");
    ckt_add(&C, CK_V, a, 0, 5.0, 1e-3, 0, 0);
    ckt_add(&C, CK_R, a, m, 10e3, 0, 0, 0);
    ckt_add(&C, CK_R, m, 0, 10e3, 0, 0, 0);
    bool ok = ckt_solve(&C, ALL, 0);
    double exp1 = 5.0 * 10e3 / (20e3 + 1e-3) * (20e3 / (20e3 + 1e-3)) ;  /* the source's 1 milliohm, to first order */
    (void)exp1;
    s_("    divider 10k/10k from 5 V: "); f_(C.v[m], 7); s_(" V in "); u_((unsigned)C.last_iters); s_(" iterations\n");
    check(ok && c_fabs(C.v[m] - 2.5) < 1e-6, "a 10k/10k divider gives 2.5 V (within 1 uV)");

    /* 2. an RC charge, compared with backward Euler's own closed form, and with the true exponential */
    ckt_init(&C);
    a = ckt_node(&C, "A"); int n = ckt_node(&C, "N");
    ckt_add(&C, CK_V, a, 0, 5.0, 1e-6, 0, 0);
    ckt_add(&C, CK_R, a, n, 10e3, 0, 0, 0);
    ckt_add(&C, CK_C, n, 0, 100e-9, 0, 0, 0);
    C.v[a] = 5.0; ckt_accept(&C, ALL);
    double h = 1e-6, be = 1.0;
    for (int i = 0; i < 1000; i++) { ckt_solve(&C, ALL, h); ckt_accept(&C, ALL); be /= 1.0 + h / 1e-3; }
    double vbe = 5.0 * (1 - be), vtrue = 5.0 * (1 - c_exp(-1.0));
    s_("    RC 10k x 100nF after 1 ms: "); f_(C.v[n], 6); s_(" V (backward Euler's formula "); f_(vbe, 6);
    s_(" V, the exponential "); f_(vtrue, 6); s_(" V)\n");
    check(c_fabs(C.v[n] - vbe) < 1e-6, "the steps follow backward Euler exactly (within 1 uV)");
    double predicted = 5.0 * (h / 2e-3) * 1.0 * c_exp(-1.0);   /* backward Euler's error: V (h / 2 tau) (t / tau) e^(-t/tau) */
    s_("    error against the exponential: "); f_((vtrue - C.v[n]) * 1e6, 0); s_(" uV; predicted for backward Euler: "); f_(predicted * 1e6, 0); s_(" uV\n");
    check(c_fabs((vtrue - C.v[n]) - predicted) < 0.05 * predicted, "its error from the exponential is the one theory predicts for backward Euler (within 5 %)");

    /* 3. a diode and a resistor */
    ckt_init(&C);
    a = ckt_node(&C, "A"); n = ckt_node(&C, "K");
    ckt_add(&C, CK_V, a, 0, 5.0, 1e-9, 0, 0);
    ckt_add(&C, CK_R, a, n, 1000, 0, 0, 0);
    ckt_add(&C, CK_DIODE, n, 0, 0, 0, &D1N, 0);
    ok = ckt_solve(&C, ALL, 0);
    double vd = bisect(f_diode, 0, 1.0);
    s_("    diode (Is 1e-14 A) with 1k from 5 V: "); f_(C.v[n], 6); s_(" V; bisection "); f_(vd, 6); s_(" V; ");
    u_((unsigned)C.last_iters); s_(" iterations from 0 V\n");
    check(ok && c_fabs(C.v[n] - vd) < 1e-6, "the junction voltage matches an independent bisection (within 1 uV)");

    /* 4. a P-channel MOSFET switching a load, as T1 does on the Uno */
    ckt_init(&C);
    int sup = ckt_node(&C, "SUP"), out = ckt_node(&C, "OUT"), gate = ckt_node(&C, "G");
    ckt_add(&C, CK_V, sup, 0, 5.0, 1e-9, 0, 0);
    ckt_add(&C, CK_V, gate, 0, 0.0, 1e-9, 0, 0);
    ckt_add5(&C, CK_PMOS, out, gate, sup, 0, 0, &PM, 0);     /* drain OUT, gate G, source SUP */
    ckt_add(&C, CK_R, out, 0, 100, 0, 0, 0);
    ok = ckt_solve(&C, ALL, 0);
    double vs = bisect(f_pmos, 0, 5.0);
    s_("    PMOS, gate at 0 V, 100 ohm load: "); f_(C.v[out], 6); s_(" V; bisection "); f_(vs, 6); s_(" V\n");
    check(ok && c_fabs(C.v[out] - vs) < 2e-4, "the load voltage matches the level-1 equations (within 0.2 mV; the model rounds its threshold by 20 mV)");
    C.e[1].p = 5.0; ok = ckt_solve(&C, ALL, 0);
    s_("    gate at 5 V: "); f_(C.v[out] * 1e3, 3); s_(" mV on the load\n");
    check(ok && C.v[out] < 1e-3, "with the gate at the source voltage it is off");

    /* 5. an op-amp: follower and comparator */
    ckt_init(&C);
    int vcc = ckt_node(&C, "VCC"), inp = ckt_node(&C, "INP"), o = ckt_node(&C, "O");
    ckt_add(&C, CK_V, vcc, 0, 5.0, 1e-9, 0, 0);
    int src = ckt_add(&C, CK_V, inp, 0, 3.0, 1e-9, 0, 0);
    ckt_add5(&C, CK_OPAMP, inp, o, o, vcc, 0, &OA, 0);       /* follower: in- tied to the output */
    ckt_add(&C, CK_R, o, 0, 1000, 0, 0, 0);
    ok = ckt_solve(&C, ALL, 0);
    s_("    follower at 3 V with 1k load: "); f_(C.v[o], 6); s_(" V\n");
    check(ok && c_fabs(C.v[o] - 3.0) < 1e-3, "a follower repeats its input (within 1 mV, from the open-loop gain)");
    ckt_init(&C);
    vcc = ckt_node(&C, "VCC"); inp = ckt_node(&C, "INP"); int inn = ckt_node(&C, "INN"); o = ckt_node(&C, "O");
    ckt_add(&C, CK_V, vcc, 0, 5.0, 1e-9, 0, 0);
    src = ckt_add(&C, CK_V, inp, 0, 2.5, 1e-9, 0, 0);
    ckt_add(&C, CK_V, inn, 0, 3.3, 1e-9, 0, 0);
    ckt_add5(&C, CK_OPAMP, inp, inn, o, vcc, 0, &OA, 0);
    ckt_add(&C, CK_R, o, 0, 100e3, 0, 0, 0);
    ckt_solve(&C, ALL, 0); double lo = C.v[o];
    C.e[src].p = 4.0; ckt_solve(&C, ALL, 0); double hi = C.v[o];
    s_("    comparator 2.5 V against 3.3 V: "); f_(lo, 4); s_(" V; 4.0 V against 3.3 V: "); f_(hi, 4); s_(" V\n");
    check(lo < 0.02 && hi > 4.98, "as a comparator it swings to within its stated drop of each rail");

    /* 6. a fixed regulator: in regulation, and in dropout */
    ckt_init(&C);
    int vin = ckt_node(&C, "VIN"), vo = ckt_node(&C, "VO");
    src = ckt_add(&C, CK_V, vin, 0, 9.0, 1e-6, 0, 0);
    ckt_add5(&C, CK_LDO, vin, vo, 0, 0, 0, &LDO5, 0);
    ckt_add(&C, CK_R, vo, 0, 100, 0, 0, 0);
    ckt_solve(&C, ALL, 0); double v9 = C.v[vo];
    C.e[src].p = 5.5; ckt_solve(&C, ALL, 0); double v55 = C.v[vo];
    C.e[src].p = 0.0; ckt_solve(&C, ALL, 0); double v0 = C.v[vo];
    s_("    regulator 5.0 V, 50 mA load: from 9 V "); f_(v9, 4); s_(" V; from 5.5 V "); f_(v55, 4); s_(" V; from 0 V "); f_(v0, 4); s_(" V\n");
    check(c_fabs(v9 - 5.0) < 0.01 && c_fabs(v55 - (5.5 - 1.1)) < 0.03 && v0 < 0.01,
          "regulates at 5 V, follows the input less the dropout below that, and gives nothing from nothing");

    /* 7. a group: solving part of a circuit with the rest held */
    ckt_init(&C);
    a = ckt_node(&C, "RAIL"); m = ckt_node(&C, "M");
    ckt_add(&C, CK_R, a, m, 1000, 0, 0, 0);
    ckt_add(&C, CK_R, m, 0, 3000, 0, 0, 0);
    C.v[a] = 4.0;
    uint8_t only[CKT_NODES] = { 0 }; only[m] = 1;
    ckt_solve(&C, only, 0);
    s_("    a group with its rail held at 4 V: "); f_(C.v[m], 6); s_(" V\n");
    check(c_fabs(C.v[m] - 3.0) < 1e-6 && C.v[a] == 4.0, "a node outside the group acts as an ideal source and is left alone");

    s_("SUMMARY: "); u_((unsigned)PASSES); s_(" passed, "); u_((unsigned)FAILS); s_(" failed\n");
    OUT[OUTN] = 0;
    return FAILS;
}

#ifdef __wasm__
__attribute__((export_name("run_all"))) unsigned run_all(void) { run(); return OUTN; }
__attribute__((export_name("out_ptr"))) char *out_ptr(void) { return OUT; }
#else
#include <stdio.h>
int main(void) { int f = run(); fputs(OUT, stdout); return f ? 1 : 0; }
#endif
