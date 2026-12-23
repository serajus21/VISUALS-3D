/*
 * lab_scenarios.c — Phase 4 acceptance tests T25 to T33: the Circuit Lab. A real sketch (tests/programs/lab_io.ino,
 * built as the IDE builds it) runs on the board while parts on the breadboard load its pins. Each current and voltage
 * is set against a hand calculation written here, apart from the solver: Ohm's law, the LED's fitted equation solved
 * by bisection, the RC charging law.
 *
 *   T25  an LED and 220 Ohm on D12: the current, against the textbook estimate and the exact hand calculation
 *   T26  a divider of two 10 kOhm on A0: analogRead
 *   T27  a potentiometer on A0 at five positions: analogRead, with the track's residual resistance
 *   T28  a pushbutton on D2 with INPUT_PULLUP: the pin's voltage, the edges the bounce gives, the current
 *   T29  D8 charging 100 uF through 10 kOhm: the RC law at 0.5, 1 and 3 time constants
 *   T30  D9's PWM (25 %) through an RC filter: the meter reads the average
 *   T31  the bench supply: current limit into 47 Ohm, constant voltage into 470 Ohm
 *   T32  the meter: milliamperes in series (with its burden), ohms, diode test
 *   T33  D12 shorted to ground while high: the pin's current and what the chip reads
 *   T34  Blink with an LED on D13: the lab's LED and the board's own L both follow the pin
 */
#include "../board/uno.h"
#include "lab_programs_hex.h"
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
    avr_load_hex(&U.mcu, LAB_IO, len_(LAB_IO));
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

/* ---- T25 ------------------------------------------------------------------------------------------------------- */
static void t25(void) {
    s_("T25 a red LED and 220 Ohm on D12 (D12 high)\n");
    board(); run_ms(200);
    begin();
    W(S("MISO"), H(10, 'a'), 0.10);          /* D12 is the header's MISO socket (IOH 5) */
    LED(H(10, 'c'), H(13, 'c'), 0);          /* anode in column 10, cathode in column 13 */
    R(H(13, 'e'), H(13, '-'), 220);          /* to the top ground rail */
    W(H(20, '-'), S("GND"), 0.10);
    int n = load();
    check(n == 4, "the lab loads: four parts");
    run_ms(100); report(); run_ms(100); report();
    double i = rp(1, 0), vcc = v("+5V");
    double textbook = (5.0 - 1.9) / 220.0;
    double hand = led_meet(vcc, RSRC + wire(0.10) + 2 * RC + 220 + 2 * RC + wire(0.10));
    s_("    the textbook estimate (5 V - 1.9 V) / 220 Ohm = "); f_(textbook * 1e3, 2);
    s_(" mA\n    by hand (VCC "); f_(vcc, 4); s_(" V, the pin's 26 Ohm, the LED's fitted curve, wires and contacts) = "); f_(hand * 1e3, 4);
    s_(" mA\n    the lab: LED "); f_(i * 1e3, 4); s_(" mA, at "); f_(led_v(i), 3); s_(" V; D12 at "); f_(v("MISO"), 3);
    s_(" V, sourcing "); f_(pin_i(4, 12, 0) * 1e3, 4); s_(" mA\n");
    check(fabs_(i - hand) / hand < 1e-4, "the LED's current equals the hand calculation within 0.01 %");
    check(fabs_(pin_i(4, 12, 0) - i) < 1e-6, "the pin sources exactly the LED's current");
    check(word_(4) == 1, "the chip still reads D12 as high");
    check(rp(1, 4) == 0, "no warning: under the LED's 30 mA and 75 mW");
}

/* ---- T26 ------------------------------------------------------------------------------------------------------- */
static void rails(void) {
    W(S("+5V"), H(1, '+'), 0.10);
    W(S("GND"), H(1, '-'), 0.10);
}
static void t26(void) {
    s_("T26 two 10 kOhm resistors from 5 V to ground, the middle to A0\n");
    board(); run_ms(100);
    begin(); rails();
    R(H(5, '+'), H(20, 'a'), 10e3);
    R(H(20, 'b'), H(5, '-'), 10e3);
    W(H(20, 'e'), S("AD0"), 0.10);
    load(); run_ms(50);
    s_("    A0 at "); f_(v("AD0"), 4); s_(" V of "); f_(v("+5V"), 4); s_(" V; analogRead(A0) = "); u_(word_(0)); s_("\n");
    s_("    by hand: VCC x 10 kOhm / 20 kOhm = VCC / 2, so 1024 / 2 = 512\n");
    check(word_(0) == 512, "analogRead(A0) gives 512");
}

/* ---- T27 ------------------------------------------------------------------------------------------------------- */
static void t27(void) {
    s_("T27 a 10 kOhm potentiometer (Bourns PTV09) between ground and 5 V, the wiper on A0\n");
    board(); run_ms(100);
    begin(); rails();
    int h[3] = { H(30, 'a'), H(32, 'a'), H(34, 'a') };
    double x[2] = { 10e3, 0 };
    part("P", 3, h, 2, x);                    /* part 2 */
    W(H(30, 'e'), H(30, '-'), 0.05);          /* pin 1 to ground */
    W(H(34, 'e'), H(34, '+'), 0.05);          /* pin 3 to 5 V */
    W(H(32, 'e'), S("AD0"), 0.10);
    load();
    const double pos[5] = { 0, 0.25, 0.5, 0.75, 1 };
    int ok = 1;
    for (int k = 0; k < 5; k++) {
        uno_lab_pot(&U, 2, pos[k]); run_ms(20);
        /* by hand: the wiper's resistance from pin 1 is r + pos (R - 2 r), r = 500 Ohm (residual, PTV09); the
           code is round(VIN x 1024 / VCC); the wires' milliohms change nothing at this resolution */
        double r = 500, R = 10e3, xr = r + pos[k] * (R - 2 * r);
        double frac = (xr + RC) / (R + 2 * RC);
        int hand = (int)(frac * 1024 + 0.5); if (hand > 1023) hand = 1023;
        s_("    at "); f_(pos[k], 2); s_(" of its travel: A0 "); f_(v("AD0"), 4); s_(" V, analogRead "); u_(word_(0));
        s_(", by hand "); u_((uint64_t)hand); s_("\n");
        if (word_(0) != hand) ok = 0;
    }
    check(ok, "analogRead equals the hand calculation at every position");
    s_("    (at either end the residual 500 Ohm keeps the wiper from 0 V and 5 V: 51 and 973, not 0 and 1023)\n");
}

/* ---- T28 ------------------------------------------------------------------------------------------------------- */
static void t28(void) {
    s_("T28 a pushbutton (Omron B3F) from D2 to ground, D2 with INPUT_PULLUP and an interrupt on falling edges\n");
    board(); run_ms(100);
    begin(); rails();
    int h[4] = { H(40, 'e'), H(40, 'f'), H(42, 'e'), H(42, 'f') };    /* across the centre channel */
    part("B", 4, h, 0, 0);                                              /* part 2 */
    W(S("IO2"), H(40, 'a'), 0.10);
    W(H(42, 'j'), H(42, '-'), 0.05);
    load(); run_ms(20);
    uint16_t e0 = word_(1);
    s_("    released: D2 at "); f_(v("IO2"), 4); s_(" V, digitalRead "); u_(word_(3)); s_("\n");
    check(word_(3) == 1 && v("IO2") > 4.9, "released, the pull-up holds D2 high");
    uno_lab_button(&U, 2, true);
    run_ms(20); report(); run_ms(30); report();
    uint16_t e1 = word_(1);
    double i = rp(2, 0), hand = v("+5V") / (RPULL + BTN_R_ON_T + 4 * RC + wire(0.10) + wire(0.05));
    s_("    pressed: D2 at "); f_(v("IO2") * 1e3, 3); s_(" mV, digitalRead "); u_(word_(3)); s_(", falling edges "); u_(e1 - e0);
    s_("\n    the button carries "); f_(i * 1e3, 4); s_(" mA; by hand VCC / (35 kOhm + contacts) = "); f_(hand * 1e3, 4); s_(" mA\n");
    check(word_(3) == 0, "pressed, D2 reads low");
    check(e1 - e0 >= 2 && e1 - e0 <= 5, "the contact bounces: 2 to 5 falling edges for one press (1 to 4 bounces within 5 ms)");
    check(fabs_(i - hand) / hand < 1e-4, "its current equals the hand calculation");
    check(((int)rp(2, 4) & LF_LOW_SWITCH) != 0, "flagged: 0.14 mA is below the B3F's rated 1 mA minimum switching current");
    uno_lab_button(&U, 2, false);
    run_ms(20);
    s_("    released again: digitalRead "); u_(word_(3)); s_(", falling edges in all "); u_(word_(1) - e0); s_("\n");
    check(word_(3) == 1, "released, D2 reads high again");
}

/* ---- T29 ------------------------------------------------------------------------------------------------------- */
static void t29(void) {
    s_("T29 D8 (high) charging a 100 uF, 16 V electrolytic (Nichicon UVR) through 10 kOhm\n");
    board(); run_ms(100);
    begin(); rails();
    W(S("IO8"), H(50, 'a'), 0.10);
    R(H(50, 'c'), H(54, 'c'), 10e3);
    int h[2] = { H(54, 'e'), H(54, '-') }; double x[2] = { 100e-6, 16 };
    part("E", 2, h, 2, x);                                              /* part 4 */
    load();
    uint64_t t0 = uno_cycles(&U);
    /* by hand: Thevenin seen by the capacitor: VCC through the pin (26 Ohm), the wire, the resistor and its
       contacts; the leakage resistance 16 V / (0.01 x 100 x 16 µA) = 1 MOhm across it; the series resistance
       tan δ / (2 π 120 Hz C) = 0.20 / (2 π 120 x 100 µF) = 2.653 Ohm, plus its two contacts */
    double vcc = v("+5V");
    double rs = RSRC + wire(0.10) + 10e3 + 2 * RC, rl = 1e6;
    double esr = 0.20 / (2 * 3.141592653589793 * 120 * 100e-6) + 2 * RC;
    double vth = vcc * rl / (rs + rl), rth = rs * rl / (rs + rl);
    double tau = (rth + esr) * 100e-6;
    s_("    by hand: VCC "); f_(vcc, 4); s_(" V, Vth "); f_(vth, 4); s_(" V, tau = (Rth + ESR) C = "); f_(tau, 5); s_(" s\n");
    const double at[3] = { 0.5, 1, 3 };
    int ok = 1;
    for (int k = 0; k < 3; k++) {
        uint64_t t = t0 + (uint64_t)(at[k] * tau * 16e6);
        uno_run_until(&U, t);
        report();
        double vt = rp(4, 7);
        double tt = (double)(uno_cycles(&U) - t0) / 16e6;
        double vc = vth * (1 - c_exp(-tt / tau));                         /* the capacitor's own voltage */
        double hand = vc + (vth - vc) * esr / (rth + esr);                 /* at its leads: plus the ESR's share */
        s_("    at "); f_(at[k], 1); s_(" tau: the capacitor's leads at "); f_(vt, 4); s_(" V, by hand "); f_(hand, 4);
        s_(" V (difference "); f_((vt - hand) * 1e3, 2); s_(" mV)\n");
        if (fabs_(vt - hand) > 0.005 * vth) ok = 0;
    }
    check(ok, "the charging curve follows Vth (1 - e^(-t/tau)) within 0.5 % at 0.5, 1 and 3 time constants");
    s_("    time steps taken: "); u_(U.lab.steps); s_(", solves "); u_(U.lab.solves); s_("\n");
}

/* ---- T30 ------------------------------------------------------------------------------------------------------- */
static void t30(void) {
    s_("T30 D9's PWM, analogWrite(9, 64), through 10 kOhm into 10 uF; the meter (volts) across the capacitor\n");
    board(); run_ms(100);
    begin(); rails();
    W(S("IO9"), H(50, 'a'), 0.10);
    R(H(50, 'c'), H(54, 'c'), 10e3);
    int h[2] = { H(54, 'e'), H(54, '-') }; double x[2] = { 10e-6, 16 };
    part("E", 2, h, 2, x);                                              /* part 4 */
    int m[2] = { H(54, 'd'), H(60, '-') }; double mode = LM_VOLTS;
    part("M", 2, m, 1, &mode);                                          /* part 5 */
    load();
    run_ms(1200); report();                                             /* 12 time constants */
    run_ms(1000); report();
    double vm = rp(5, 2), vcc = v("+5V");
    /* by hand: the average of the pin's square wave is VCC x 64 / 255 (Timer1, 8-bit phase-correct PWM: the pin is
       high for 64 of every 255 counts, each way); the filter passes the average; the leakage (10 MOhm) and the
       meter (10 MOhm) divide it a little with the 10 kOhm */
    double rs = RSRC + wire(0.10) + 10e3 + 2 * RC, rl = 1.0 / (1.0 / 10e6 + 1.0 / 10e6);
    double hand = vcc * 64.0 / 255.0 * rl / (rs + rl);
    s_("    the meter reads "); f_(vm, 4); s_(" V on average; by hand VCC x 64/255, divided by the 5 MOhm load: "); f_(hand, 4); s_(" V\n");
    check(fabs_(vm - hand) / hand < 0.01, "the average equals the hand calculation within 1 %");
    s_("    time steps taken: "); u_(U.lab.steps); s_("\n");
}

/* ---- T31 ------------------------------------------------------------------------------------------------------- */
static void t31(void) {
    s_("T31 the bench supply: 9.00 V with its current limit at 100 mA\n");
    board(); run_ms(10);
    begin();
    int h[2] = { H(1, '+'), H(1, '-') }; double x[3] = { 9.0, 0.100, 1 };
    part("S", 2, h, 3, x);                                              /* part 0 */
    R(H(10, '+'), H(10, '-'), 47);                                      /* part 1 */
    load(); run_ms(10); report(); run_ms(10); report();
    s_("    into 47 Ohm: "); f_(rp(0, 0) * 1e3, 2); s_(" mA at "); f_(rp(0, 2), 3); s_(" V");
    s_("; by hand the limit, 100 mA, through 47 Ohm and its two contacts: 100 mA x 47.04 Ohm = 4.704 V\n");
    check(fabs_(rp(0, 0) - 0.100) < 0.001 && fabs_(rp(0, 2) - 0.100 * 47.04) < 0.002 && ((int)rp(0, 4) & LF_CC),
          "the supply limits the current to 100 mA (CC shown), and the voltage follows from it");
    check(((int)rp(1, 4) & LF_OVER_POWER) != 0, "the 47 Ohm resistor is flagged: 0.47 W in a 1/4 W part");
    begin();
    part("S", 2, h, 3, x);
    R(H(10, '+'), H(10, '-'), 470);
    load(); run_ms(10); report(); run_ms(10); report();
    double hand = 9.0 / (470 + 4 * RC + 1e-3);
    s_("    into 470 Ohm: "); f_(rp(0, 0) * 1e3, 3); s_(" mA at "); f_(rp(0, 2), 4); s_(" V; by hand 9 V / 470.08 Ohm = "); f_(hand * 1e3, 3); s_(" mA\n");
    check(fabs_(rp(0, 0) - hand) / hand < 1e-4 && !((int)rp(0, 4) & LF_CC), "under the limit it holds 9 V: the current is 9 V / R");
}

/* ---- T32 ------------------------------------------------------------------------------------------------------- */
static void t32(void) {
    s_("T32 the multimeter in the lab\n");
    board(); run_ms(10);
    begin(); rails();
    int m[2] = { H(5, '+'), H(5, 'a') }; double mode = LM_MA;
    part("M", 2, m, 1, &mode);                                          /* part 2: in series, from the 5 V rail */
    R(H(5, 'c'), H(8, 'c'), 1e3);
    LED(H(8, 'e'), H(8, '-'), 0);
    load(); run_ms(10); report(); run_ms(10); report();
    double hand = led_meet(v("+5V"), wire(0.10) + 1.0 + 2 * RC + 1e3 + 2 * RC + 2 * RC + wire(0.10));
    s_("    milliamperes, in series with 1 kOhm and a red LED: "); f_(rp(2, 0) * 1e3, 4); s_(" mA; by hand, with its 1 Ohm burden, ");
    f_(hand * 1e3, 4); s_(" mA\n");
    check(fabs_(rp(2, 0) - hand) / hand < 1e-4, "the meter reads the hand-calculated current");
    begin();
    R(H(10, 'a'), H(14, 'a'), 4.7e3);
    int o[2] = { H(10, 'e'), H(14, 'e') }; double om = LM_OHMS;
    part("M", 2, o, 1, &om);
    load(); run_ms(5); report();
    /* by hand: 4700 Ohm and two contacts, 4700.04 Ohm; in parallel the circuit's 1 nS from each node to ground
       (D45), 2 GOhm in series between the probes */
    double rh = 1.0 / (1.0 / 4700.04 + 1.0 / 2e9);
    s_("    ohms, across a lone 4.7 kOhm: "); f_(rp(1, 5), 3); s_(" Ohm; by hand 4700.04 Ohm (two contacts) in parallel with 2 GOhm = ");
    f_(rh, 3); s_(" Ohm\n");
    check(fabs_(rp(1, 5) - rh) < 0.002, "it reads the resistor and its contacts");
    begin();
    LED(H(10, 'a'), H(14, 'a'), 0);
    double dm = LM_DIODE;
    part("M", 2, o, 1, &dm);
    load(); run_ms(5); report();
    double id = led_meet(3.0, 2.2e3 + 4 * RC);
    s_("    diode test on a red LED (3.0 V behind 2.2 kOhm): "); f_(rp(1, 5), 4); s_(" V; by hand "); f_(led_v(id) + id * 4 * RC, 4);
    s_(" V at "); f_(id * 1e3, 3); s_(" mA\n");
    check(fabs_(rp(1, 5) - (led_v(id) + id * 4 * RC)) < 1e-4, "it reads the LED's voltage at the meter's test current");
}

/* ---- T33 ------------------------------------------------------------------------------------------------------- */
static void t33(void) {
    s_("T33 D12 (high) wired straight to ground\n");
    board(); run_ms(100);
    begin();
    W(S("MISO"), H(10, 'a'), 0.10);
    W(H(10, 'e'), S("GND"), 0.10);
    load(); run_ms(10); report(); run_ms(10); report();
    double i = pin_i(2, 12, 0), hand = v("+5V") / (RSRC + wire(0.10) + wire(0.10));
    s_("    D12 sources "); f_(i * 1e3, 2); s_(" mA at "); f_(v("MISO") * 1e3, 2); s_(" mV; by hand VCC / (26 Ohm + wires) = "); f_(hand * 1e3, 2);
    s_(" mA; digitalRead(12) = "); u_(word_(4)); s_("\n");
    check(fabs_(i - hand) / hand < 1e-3, "the pin's current is VCC over its own 26 Ohm and the wires");
    check(i > 0.040, "above the absolute maximum, 40 mA per pin (the page warns)");
    check(word_(4) == 0, "the chip reads its own high output as low: the pin's voltage is near 0 V");
    begin(); load();
    run_ms(5);
    check(word_(4) == 1 && avr_pin_millivolts(&U.mcu, AVR_PORTB, 4) > 4900,
          "with the lab cleared, D12 is high again, at the supply");
}

/* ---- T34 ------------------------------------------------------------------------------------------------------- */
static void t34(void) {
    s_("T34 Blink, with a red LED and 220 Ohm on D13 (the pin the board's own L hangs on, behind U5B)\n");
    uno_init(&U);
    avr_load_hex(&U.mcu, OPTIBOOT, len_(OPTIBOOT));
    avr_load_hex(&U.mcu, BLINK, len_(BLINK));
    run_ms(100);
    begin();
    W(S("SCK"), H(10, 'a'), 0.12);
    LED(H(10, 'c'), H(13, 'c'), 0);
    R(H(13, 'e'), H(13, '-'), 220);
    W(S("GND"), H(3, '-'), 0.10);
    load();
    run_ms(400); report(); run_ms(100); report();             /* Blink's first second: D13 high */
    double on_lab = rp(1, 0), on_l = U.led_now[1], sck = v("SCK");
    double hand = led_meet(v("+5V"), RSRC + wire(0.12) + 2 * RC + 220 + 2 * RC + wire(0.10));
    s_("    D13 high: the LED "); f_(on_lab * 1e3, 4); s_(" mA (by hand "); f_(hand * 1e3, 4); s_(" mA), D13 at "); f_(sck, 3);
    s_(" V; the board's L "); f_(on_l * 1e3, 3); s_(" mA\n");
    run_ms(500); report(); run_ms(100); report();             /* the second second: low */
    double off_lab = rp(1, 0), off_l = U.led_now[1];
    s_("    D13 low: the LED "); f_(off_lab * 1e3, 4); s_(" mA, L "); f_(off_l * 1e3, 3); s_(" mA; unsettled solves "); u_(U.lab.unconverged); s_("\n");
    check(fabs_(on_lab - hand) / hand < 1e-4 && off_lab < 1e-6, "the lab's LED follows D13, with the hand-calculated current");
    check(on_l > 2.0e-3 && on_l < 3.5e-3 && off_l < 1e-6, "L follows too (about 2.8 mA through U5B and RN2's 1 kOhm, a little less than at 5 V)");
    check(U.lab.unconverged == 0, "every solve of the lab settled");
}

#ifdef __wasm__
__attribute__((export_name("run_all")))
#endif
uint32_t run_all(void) {
    OUTN = 0; PASSES = FAILS = 0;
    t25(); t26(); t27(); t28(); t29(); t30(); t31(); t32(); t33(); t34();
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
