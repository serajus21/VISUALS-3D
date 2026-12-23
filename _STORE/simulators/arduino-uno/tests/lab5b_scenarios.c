/*
 * lab5b_scenarios.c — Phase 5b acceptance tests T43 to T51: the Circuit Lab's parts that keep time, each driven by
 * the library a person would use with it (Servo, OneWire with DallasTemperature, Adafruit's DHT, Stepper, pulseIn),
 * built from vendor/libraries as the IDE builds them. Each figure is set against a calculation written here from the
 * data sheet's own rule (the speed of sound, the servo's pulse-to-angle line, the motor's table), or against the
 * value the library must return when the part speaks its protocol correctly.
 *
 *   T43  SG90 with the Servo library: the pulses it sees, the angles, the time to travel
 *   T44  HC-SR04 with pulseIn: the echo's width at 1 m, 10 cm and 0 °C; nothing in range
 *   T45  HC-SR501: warming up, the delay, retriggering, the blind 3 s, its 3.3 V output
 *   T46  two DS18B20s on one wire with DallasTemperature: found by the ROM search, read at 12 and 9 bits
 *   T47  DHT11 and DHT22 with the DHT library: their values, a reading asked for too soon
 *   T48  PEC11R encoder with bounce, decoded by a state table; its push switch
 *   T49  L293D: a load across a bridge, both ways, and disabled
 *   T50  L298 and the FA-130RA motor: its no-load speed, its time constant, held still
 *   T51  ULN2003A and the 28BYJ-48 with the Stepper library: a quarter turn; too fast to follow
 */
#include "../board/uno.h"
#include "lab5_programs_hex.h"
#include "lab5b_programs_hex.h"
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
static const char *HEX = 0;
static void board(void) {
    uno_init(&U);
    avr_load_hex(&U.mcu, OPTIBOOT, len_(OPTIBOOT));
    avr_load_hex(&U.mcu, HEX ? HEX : PARTS_5A, len_(HEX ? HEX : PARTS_5A));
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

static void set_(int part, int key, double v) { uno_lab_set(&U, part, key, v); }
static float fl_(int addr) { float f; uint8_t *q = (uint8_t *)&f; for (int i = 0; i < 4; i++) q[i] = U.mcu.data[addr + i]; return f; }
static uint32_t u32_(int addr) { return (uint32_t)U.mcu.data[addr] | (uint32_t)U.mcu.data[addr + 1] << 8 | (uint32_t)U.mcu.data[addr + 2] << 16 | (uint32_t)U.mcu.data[addr + 3] << 24; }
static double sec_(void) { return (double)uno_cycles(&U) / 16e6; }
/* a part line with its type first (the motor driver) */
static void partv(const char *kind, int type, int n, const int *holes) {
    l_(kind); l_(" "); ln_(type);
    for (int i = 0; i < n; i++) { l_(" "); ln_(holes[i]); }
    l_("\n");
}
/* run in steps of `step` ms until f() is true, at most `limit` ms; the time taken in ms, or -1 */
typedef bool (*cond_t)(void);
static double until_(cond_t f, double step, double limit) {
    double t0 = sec_();
    for (double t = 0; t <= limit; t += step) { if (f()) return (sec_() - t0) * 1e3; run_ms(step); }
    return -1;
}

/* ---- T43 -------------------------------------------------------------------------------------------------------- */
static int SV;
static bool servo_still(void) { report(); return rp(SV, 11) == 0; }
static void t43(void) {
    s_("T43 an SG90 on pin 9 with the Servo library (brown to ground, red to 5 V, orange to pin 9)\n");
    HEX = SERVO; board(); U.mcu.data[0x720] = 0;
    begin(); rails();
    int h[3] = { H(20, 'c'), H(21, 'c'), H(22, 'c') };
    part("J", 3, h, 0, 0);                                          /* part 2 */
    W(H(20, 'a'), H(20, '-'), 0.03); W(H(21, 'a'), H(21, '+'), 0.03); W(S("IO9"), H(22, 'a'), 0.10);
    SV = 2;
    check(load() == 6, "the lab loads");
    run_ms(1000); report();
    double pw0 = rp(2, 10), a0 = rp(2, 8);
    double h0 = (pw0 * 1e-6 - 500e-6) / 1900e-6 * 180;
    s_("    write(0): the servo sees "); f_(pw0, 1); s_(" µs (the library: 544 µs, less its 2-tick trim); at rest at ");
    f_(a0, 3); s_("°, by the sheet's line (0.5 ms 0°, 2.4 ms 180°) "); f_(h0, 3); s_("°\n");
    check(fabs_(pw0 - 544) < 6, "write(0) gives a pulse within 6 µs of 544 µs");
    check(fabs_(a0 - h0) < 1e-6, "it rests at the angle the sheet's line gives for that pulse");
    /* to 180: it starts at the next pulse and moves at 600°/s x (supply / 4.8 V) */
    U.mcu.data[0x720] = 180;
    double tmove = until_(servo_still, 0.5, 1000);
    (void)tmove;
    double tstart = -1, vs = 0;
    U.mcu.data[0x720] = 0; run_ms(600); report();
    U.mcu.data[0x720] = 180;
    for (int k = 0; k < 2000; k++) {
        run_ms(0.5); report();
        if (tstart < 0 && rp(2, 11) != 0) { tstart = sec_(); vs = rp(2, 7); }
        if (tstart >= 0 && rp(2, 11) == 0) break;
    }
    double dur = (sec_() - tstart) * 1e3;
    double i_move = rp(2, 0); run_ms(50); report(); double i_rest = rp(2, 0);
    double from = h0, hand = (180 - from) / (600 * vs / 4.8) * 1e3;
    s_("    write(180): moving "); f_(dur, 1); s_(" ms at "); f_(vs, 3); s_(" V; by hand "); f_(180 - from, 2); s_("° / (600°/s x ");
    f_(vs, 3); s_(" / 4.8) = "); f_(hand, 1); s_(" ms\n    drawing "); f_(i_move * 1e3, 1); s_(" mA in the last 0.5 ms report, which ends as it arrives; "); f_(i_rest * 1e3, 2);
    s_(" mA at rest (ASSUMED: 220 mA moving, 6 mA holding, at 4.8 V)\n");
    check(tstart > 0 && fabs_(dur - hand) < 1.0, "it takes the hand-calculated time to travel, within the 0.5 ms of this test's steps");
        U.mcu.data[0x720] = 90; run_ms(500); report();
    double pw9 = rp(2, 10), h9 = (pw9 - 500) / 1900 * 180;
    s_("    write(90): "); f_(pw9, 1); s_(" µs, at "); f_(rp(2, 8), 3); s_("° (the library's 90 is 1472 µs, the servo's middle 1450 µs)\n");
    check(fabs_(pw9 - 1472) < 6 && fabs_(rp(2, 8) - h9) < 1e-6, "write(90): 1472 µs within 6 µs, and the angle the line gives");
}

/* pulseIn counts turns of a 16-cycle loop (countPulseASM); timer 0's overflow interrupt (every 1024 µs, 99 cycles
   with its entry and vector: 4 + 3 + 92 from the listing) stops the count but not the pulse. So a pulse of width w
   reads as w less 99/16 µs for each overflow inside it: floor(w/1024) or one more. */
static bool pulse_ok(double got, double w) {
    double isr = 99.0 / 16.0, nlo = (double)(uint64_t)(w / 1024.0), nhi = nlo + 1;
    return got <= w - nlo * isr + 3 && got >= w - nhi * isr - 3;
}
/* ---- T44 -------------------------------------------------------------------------------------------------------- */
static void t44(void) {
    s_("T44 an HC-SR04 (trigger on 7, echo on 8) read with pulseIn\n");
    HEX = SONAR; board();
    begin(); rails();
    int h[4] = { H(30, 'c'), H(31, 'c'), H(32, 'c'), H(33, 'c') };
    part("U", 4, h, 0, 0);                                          /* part 2 */
    W(H(30, 'a'), H(30, '+'), 0.03); W(H(33, 'a'), H(33, '-'), 0.03);
    W(S("IO7"), H(31, 'a'), 0.10); W(S("IO8"), H(32, 'a'), 0.10);
    load();
    const double D[3] = { 1.0, 0.10, 1.0 }, T[3] = { 20, 20, 0 };
    int ok = 1;
    for (int k = 0; k < 3; k++) {
        set_(2, LAB_SET_DISTANCE, D[k]); uno_lab_temp(&U, 2, T[k]);
        run_ms(300);
        double c = 331.3 * c_sqrt(1 + T[k] / 273.15), hand = 2 * D[k] / c * 1e6;
        double got = u32_(0x700);
        s_("    "); f_(D[k] * 100, 0); s_(" cm at "); f_(T[k], 0); s_(" °C: pulseIn "); u_((uint64_t)got); s_(" µs; by hand 2d / c = ");
        f_(hand, 1); s_(" µs (c = "); f_(c, 2); s_(" m/s); distance by the guide's uS / 58: "); f_(got / 58, 1); s_(" cm\n");
        if (!pulse_ok(got, hand)) ok = 0;
    }
    check(ok, "pulseIn reads the echo's width as by hand, less 6.2 µs for each timer 0 interrupt inside it, within 3 µs");
    set_(2, LAB_SET_DISTANCE, 5.0); uno_lab_temp(&U, 2, 20); run_ms(300);
    s_("    5 m (out of range): pulseIn "); u_(u32_(0x700)); s_(" µs\n");
    check(pulse_ok((double)u32_(0x700), 38000), "nothing in range: the echo stays high 38 ms (assumed), read as above");
}

/* ---- T45 -------------------------------------------------------------------------------------------------------- */
static bool pir_hi(void) { return v("IO2") > 1.65; }
static bool pir_lo(void) { return v("IO2") < 1.65; }
static void t45(void) {
    s_("T45 an HC-SR501 (output on pin 2), delay 5 s, repeatable trigger\n");
    HEX = SONAR; board();                                           /* any sketch: pin 2 is an input */
    begin(); rails();
    int h[3] = { H(40, 'c'), H(41, 'c'), H(42, 'c') };
    part("I", 3, h, 0, 0);                                          /* part 2 */
    W(H(40, 'a'), H(40, '+'), 0.03); W(H(42, 'a'), H(42, '-'), 0.03); W(S("IO2"), H(41, 'a'), 0.10);
    load();
    double t_on = sec_();
    run_ms(10000); set_(2, LAB_SET_MOTION, 1);
    double up = until_(pir_hi, 10, 30000);
    double at = sec_() - t_on;
    s_("    motion from 10 s; the output rises at "); f_(at, 2); s_(" s after power (the warm-up, 30 s); at "); f_(v("IO2"), 3); s_(" V\n");
    check(up >= 0 && fabs_(at - 30.0) <= 0.011, "silent while warming up: the output rises at 30 s");
    check(fabs_(v("IO2") - 3.3) < 1e-3, "its high level is 3.3 V");
    run_ms(2000); set_(2, LAB_SET_MOTION, 0);
    double t_stop = sec_();
    until_(pir_lo, 10, 10000);
    double held = sec_() - t_stop;
    set_(2, LAB_SET_MOTION, 1);                                     /* motion again, inside the blind time */
    double t_m = sec_();
    until_(pir_hi, 10, 10000);
    double blind = sec_() - t_m;
    s_("    motion ends: the output falls "); f_(held, 2); s_(" s later (the delay); motion at once again: it rises "); f_(blind, 2);
    s_(" s later (blind 3 s)\n");
    check(fabs_(held - 5.0) <= 0.011, "repeatable: the delay runs from the end of the motion, 5 s");
    check(fabs_(blind - 3.0) <= 0.011, "after the delay it is blind for 3 s");
}

/* ---- T46 -------------------------------------------------------------------------------------------------------- */
static void t46(void) {
    s_("T46 two DS18B20s on pin 2, 4.7 kOhm to 5 V, with OneWire and DallasTemperature\n");
    HEX = DS18; board();
    U.mcu.data[0x720] = 12; U.mcu.data[0x721] = 0;
    begin(); rails();
    int a[3] = { H(20, 'c'), H(21, 'c'), H(22, 'c') }, b[3] = { H(25, 'c'), H(26, 'c'), H(27, 'c') };
    part("O", 3, a, 0, 0); part("O", 3, b, 0, 0);                   /* parts 2, 3 */
    W(H(20, 'a'), H(20, '-'), 0.03); W(H(22, 'a'), H(22, '+'), 0.03);
    W(H(25, 'a'), H(25, '-'), 0.03); W(H(27, 'a'), H(27, '+'), 0.03);
    W(H(21, 'a'), H(26, 'a'), 0.06); R(H(21, 'b'), H(21, '+'), 4700); W(S("IO2"), H(21, 'e'), 0.10);
    load();
    uno_lab_temp(&U, 2, 25.0625); uno_lab_temp(&U, 3, -10.125);
    run_ms(300);
    s_("    found "); u_(U.mcu.data[0x700]); s_(" devices\n");
    check(U.mcu.data[0x700] == 2, "the ROM search finds both");
    /* the search takes the 0 branch first at a discrepancy: of the two serial numbers (first byte A3h and A4h), bit 0
       is 1 and 0, so the second part (A4h) is index 0 */
    U.mcu.data[0x721] = 1; run_ms(2000);
    float t0 = fl_(0x704), t1 = fl_(0x708);
    s_("    12 bits: index 0 "); f_(t0, 4); s_(" °C, index 1 "); f_(t1, 4); s_(" °C (set: -10.125 and 25.0625)\n");
    check(t0 == -10.125f && t1 == 25.0625f, "12-bit readings exact, the CRC accepted (the library gives -127 otherwise)");
    U.mcu.data[0x720] = 9; U.mcu.data[0x721] = 2; run_ms(2000);
    t0 = fl_(0x704); t1 = fl_(0x708);
    s_("    9 bits: "); f_(t0, 4); s_(" °C and "); f_(t1, 4); s_(" °C (by hand: to the nearest 0.5 °C, -10.0 and 25.0)\n");
    check(t0 == -10.0f && t1 == 25.0f, "9-bit readings, rounded to 0.5 °C");
    U.mcu.data[0x720] = 12; U.mcu.data[0x721] = 3; uno_lab_temp(&U, 3, 85.5); run_ms(2000);
    s_("    index 0 at 85.5 °C: "); f_(fl_(0x704), 4); s_(" °C\n");
    check(fl_(0x704) == 85.5f && fl_(0x708) == 25.0625f, "after a change of resolution and temperature, read again: 85.5 °C");
}

/* ---- T47 -------------------------------------------------------------------------------------------------------- */
static void t47(void) {
    s_("T47 a DHT11 on pin 2 and a DHT22 on pin 3, 10 kOhm pull-ups, with Adafruit's DHT library\n");
    HEX = DHTS; board();
    begin(); rails();
    int a[4] = { H(20, 'c'), H(21, 'c'), H(22, 'c'), H(23, 'c') }, b[4] = { H(30, 'c'), H(31, 'c'), H(32, 'c'), H(33, 'c') };
    double t11 = 0, t22 = 1;
    part("H", 4, a, 1, &t11); part("H", 4, b, 1, &t22);              /* parts 2, 3 */
    W(H(20, 'a'), H(20, '+'), 0.03); W(H(23, 'a'), H(23, '-'), 0.03); R(H(21, 'a'), H(21, '+'), 10e3); W(S("IO2"), H(21, 'e'), 0.10);
    W(H(30, 'a'), H(30, '+'), 0.03); W(H(33, 'a'), H(33, '-'), 0.03); R(H(31, 'a'), H(31, '+'), 10e3); W(S("IO3"), H(31, 'e'), 0.10);
    load();
    uno_lab_temp(&U, 2, 23.4); set_(2, LAB_SET_HUMIDITY, 47.6);
    uno_lab_temp(&U, 3, -5.3); set_(3, LAB_SET_HUMIDITY, 61.7);
    run_ms(2500);
    U.mcu.data[0x720] = 1; run_ms(200);
    s_("    DHT11: "); f_(fl_(0x700), 2); s_(" %RH, "); f_(fl_(0x704), 2); s_(" °C (set 47.6 and 23.4: whole units, 48 and 23)\n");
    s_("    DHT22: "); f_(fl_(0x708), 2); s_(" %RH, "); f_(fl_(0x70C), 2); s_(" °C (set 61.7 and -5.3)\n");
    check(fl_(0x700) == 48.0f && fl_(0x704) == 23.0f, "DHT11: rounded to whole units");
    check(fabs_(fl_(0x708) - 61.7) < 1e-4 && fabs_(fl_(0x70C) + 5.3) < 1e-4, "DHT22: tenths, and the sign of a temperature below zero");
    uno_lab_temp(&U, 3, 30.1); set_(3, LAB_SET_HUMIDITY, 40.0);
    run_ms(500); U.mcu.data[0x720] = 2; run_ms(200);
    s_("    asked again 0.7 s later, after a change: DHT22 "); f_(fl_(0x70C), 2); s_(" °C\n");
    check(fabs_(fl_(0x70C) + 5.3) < 1e-4, "within its 2 s it sends its last reading again (assumed)");
    run_ms(2500); U.mcu.data[0x720] = 3; run_ms(200);
    s_("    after 2 s more: "); f_(fl_(0x70C), 2); s_(" °C, "); f_(fl_(0x708), 2); s_(" %RH\n");
    check(fabs_(fl_(0x70C) - 30.1) < 1e-4 && fabs_(fl_(0x708) - 40.0) < 1e-4, "then the new values");
}

/* ---- T48 -------------------------------------------------------------------------------------------------------- */
static void t48(void) {
    s_("T48 a PEC11R encoder: A on pin 2, B on pin 3, C to ground, its switch on pin 4\n");
    HEX = ENC; board();
    begin(); rails();
    int h[5] = { H(20, 'c'), H(21, 'c'), H(22, 'c'), H(20, 'h'), H(22, 'h') };
    part("A", 5, h, 0, 0);                                          /* part 2 */
    W(S("IO2"), H(20, 'a'), 0.10); W(S("IO3"), H(22, 'a'), 0.10); W(H(21, 'a'), H(21, '-'), 0.03);
    W(S("IO4"), H(20, 'j'), 0.10); W(H(22, 'j'), S("GND"), 0.10);
    load(); run_ms(100);
    set_(2, LAB_SET_TURN, 5); run_ms(300);
    int16_t c1 = (int16_t)word_(0);
    set_(2, LAB_SET_TURN, -3); run_ms(300);
    int16_t c2 = (int16_t)word_(0);
    report();
    s_("    turned 5 clockwise: count "); f_(c1, 0); s_("; then 3 back: "); f_(c2, 0); s_(" (the lab's position "); f_(rp(2, 8), 0); s_(")\n");
    check(c1 == 5 && c2 == 2 && rp(2, 8) == 2, "through the bounce, the state table counts every detent, both ways");
    set_(2, LAB_SET_PRESS, 1); run_ms(20);
    int down = U.mcu.data[0x702];
    set_(2, LAB_SET_PRESS, 0); run_ms(20);
    s_("    pressed: pin 4 reads "); u_((uint64_t)down); s_(", released: "); u_(U.mcu.data[0x702]); s_("\n");
    check(down == 0 && U.mcu.data[0x702] == 1, "its push switch pulls pin 4 low");
}

/* ---- the drivers' drop tables, restated: V(I) = n Vt ln(I/Is + 1) + I R at the same twelve currents, between
   which the lab interpolates in straight lines (lab5b.c) ---------------------------------------------------------- */
static const double GRID[12] = { 0, 1e-4, 1e-3, 0.01, 0.05, 0.1, 0.25, 0.5, 1.0, 1.5, 2.0, 3.0 };
static double tabv(double is, double n, double r, double i) {
    int k = 1;
    while (k < 11 && i > GRID[k]) k++;
    double v0 = k - 1 ? n * VT * c_log(GRID[k - 1] / is + 1) + GRID[k - 1] * r : 0, v1 = n * VT * c_log(GRID[k] / is + 1) + GRID[k] * r;
    return v0 + (v1 - v0) * (i - GRID[k - 1]) / (GRID[k] - GRID[k - 1]);
}
static double BR_V;       /* the supply minus the ground, measured */
static int BR_L298;
static double bridge_f(double i, const double *a) {
    double src = BR_L298 ? tabv(7.39e-13, 1, 0.632, i) : tabv(3.0e-10, 2, 0.5, i);
    double snk = BR_L298 ? tabv(7.39e-13, 1, 0.482, i) : tabv(3.7e-16, 1, 0.5, i);
    return BR_V - src - snk - i * a[0] - a[1];
}

/* ---- T49 -------------------------------------------------------------------------------------------------------- */
static void dip16(int col, int *h) { for (int k = 1; k <= 8; k++) h[k - 1] = H(col + k - 1, 'f'); for (int k = 9; k <= 16; k++) h[k - 1] = H(col + 16 - k, 'e'); }
static void t49(void) {
    s_("T49 an L293D: 9 V on VCC2, 5 V on VCC1, 100 Ohm between 1Y and 2Y; 1A on D4, 2A on D7, 1,2EN on D8\n");
    HEX = 0; board();
    begin(); rails();
    int h[16]; dip16(20, h);
    partv("V", 0, 16, h);                                           /* part 2 */
    W(H(20, 'a'), H(20, '+'), 0.03);                                /* VCC1 (pin 16) */
    W(H(23, 'j'), S("GND"), 0.10);                                  /* the ground pins 4, 5 (and 12, 13 inside) */
    double sx[3] = { 9, 1, 1 }; int sh[2] = { H(27, 'j'), H(27, '-') };
    part("S", 2, sh, 3, sx);                                        /* VCC2 (pin 8) */
    W(S("IO4"), H(21, 'j'), 0.10); W(S("IO7"), H(26, 'j'), 0.10); W(S("IO8"), H(20, 'j'), 0.10);
    R(H(22, 'h'), H(25, 'h'), 100);                                 /* part 9: the load */
    load();
    outs(1 | 4); run_ms(150); report(); run_ms(50); report();        /* the sketch starts after the 65 ms start-up delay */
    BR_L298 = 0; BR_V = v("+5V") * 0;                               /* set below from the chip's own nodes */
    ckt_t *k = &U.bc.ckt;
    int vcc2 = U.lab.p[2].node[7], gnd = U.lab.p[2].node[3];
    BR_V = k->v[vcc2] - k->v[gnd];
    double a[2] = { 100 + 2 * RC, 0 };
    double hand = bisect(bridge_f, a, 0, 1);
    double fwd = rp(9, 0);
    s_("    forward: "); f_(fwd * 1e3, 4); s_(" mA; by hand, VCC2 - GND = "); f_(BR_V, 4); s_(" V less the source and sink drops: ");
    f_(hand * 1e3, 4); s_(" mA; 1Y "); f_(rp(2, 8), 3); s_(" V, 2Y "); f_(rp(2, 9), 3); s_(" V\n");
    check(near(fwd, hand, 1e-4), "the load's current equals the hand calculation within 0.01 %");
    outs(2 | 4); run_ms(50); report(); run_ms(50); report();
    s_("    reversed: "); f_(rp(9, 0) * 1e3, 4); s_(" mA\n");
    check(near(-rp(9, 0), fwd, 1e-3), "reversed: the same current the other way");
    outs(2); run_ms(50); report(); run_ms(50); report();
    s_("    disabled: "); f_(rp(9, 0) * 1e9, 2); s_(" nA\n");
    check(fabs_(rp(9, 0)) < 1e-6, "1,2EN low: both outputs off");
}

/* ---- T50 -------------------------------------------------------------------------------------------------------- */
static void t50(void) {
    s_("T50 an L298 driving the FA-130RA from a 5 V bench supply; IN1 on D4, IN2 on D7, ENA on D8\n");
    HEX = 0; board();
    begin(); rails();
    int h[15]; for (int q = 0; q < 15; q++) h[q] = H(20 + q, 'c');
    partv("V", 1, 15, h);                                           /* part 2 */
    W(H(20, 'a'), H(20, '-'), 0.03);                                /* sense A (pin 1) to ground */
    double sx[3] = { 5, 3, 1 }; int sh[2] = { H(23, 'a'), H(23, '-') };
    part("S", 2, sh, 3, sx);                                        /* 4: VS (pin 4) */
    W(H(27, 'a'), H(27, '-'), 0.03);                                /* GND (pin 8) */
    W(H(28, 'a'), H(28, '+'), 0.03);                                /* VSS (pin 9) */
    W(S("IO4"), H(24, 'e'), 0.10); W(S("IO8"), H(25, 'e'), 0.10); W(S("IO7"), H(26, 'e'), 0.10);
    int m[2] = { H(21, 'a'), H(22, 'a') };
    part("m", 2, m, 0, 0);                                          /* part 10: the motor */
    load();
    run_ms(150);                                                    /* past the 65 ms start-up delay: the sketch runs */
    outs(1 | 4);
    double t63 = -1, w_end;
    /* the speed's rise: when it passes 63.2 % of the final speed */
    static double WS[1000];
    for (int q = 0; q < 1000; q++) { run_ms(0.25); report(); WS[q] = rp(10, 8); }
    run_ms(500); report(); report();
    w_end = rp(10, 8);
    for (int q = 0; q < 1000 && t63 < 0; q++) if (WS[q] >= 0.632 * w_end) t63 = (q + 1) * 0.25;
    ckt_t *k = &U.bc.ckt;
    BR_L298 = 1;
    BR_V = k->v[U.lab.p[2].node[3]] - k->v[U.lab.p[2].node[0]];
    /* by hand: at no load the torque balances the friction when the current is the no-load 0.15 A; the motor's
       voltage is then what the bridge leaves at 0.15 A; its speed (V - 0.15 A x R) / ke */
    double R = 3.0 / 2.10, ke = (3.0 - 0.15 * R) / (12300 * 6.283185307179586 / 60);
    double vm = BR_V - tabv(7.39e-13, 1, 0.632, 0.15) - tabv(7.39e-13, 1, 0.482, 0.15);    /* between OUT1 and OUT2 */
    double rpm = (vm - 0.15 * (R + 2 * RC)) / ke * 60 / 6.283185307179586;
    s_("    running: "); f_(w_end, 1); s_(" r/min at "); f_(rp(10, 9) * 1e3, 2); s_(" mA; by hand "); f_(rpm, 1); s_(" r/min (OUT1 - OUT2 "); f_(vm, 3);
    s_(" V, less 0.15 A through the winding and the two contacts); Mabuchi at 3 V: 12 300 r/min\n");
    check(near(w_end, rpm, 1e-3) && near(rp(10, 9), 0.15, 1e-3), "no load: 0.15 A, and the speed the table gives for its voltage, within 0.1 %");
    /* by hand: J dw/dt = kt (i - I0), i = (V - ke w) / Rt, a first-order rise with tau = J Rt / (kt ke) = 20 ms x Rt / R.
       Rt: the winding, its two contacts, and the bridge's two ohmic parts (0.632 and 0.482 Ohm); the bridge's junction
       drops fall a little as the current falls, which the straight line leaves out: allowed up to 15 % more */
    double tau = 20.0 * (R + 2 * RC + 0.632 + 0.482) / R;
    s_("    the speed passed 63.2 % of its final speed after "); f_(t63, 2); s_(" ms; by hand 20 ms x (R + contacts + bridge) / R = ");
    f_(tau, 2); s_(" ms (20 ms: the winding alone, assumed)\n");
    check(t63 >= tau && t63 <= 1.15 * tau, "it spins up with the time constant its whole circuit gives (to 15 % over, the junctions' share)");
    set_(10, LAB_SET_HOLD, 1); run_ms(50); report(); report();

    double a2[2] = { R + 2 * RC, 0 };
    BR_V = k->v[U.lab.p[2].node[3]] - k->v[U.lab.p[2].node[0]];
    double ist = bisect(bridge_f, a2, 0, 3);
    s_("    held still: "); f_(rp(10, 9), 4); s_(" A; by hand (no back-EMF) "); f_(ist, 4); s_(" A\n");
    check(near(rp(10, 9), ist, 1e-3) && rp(10, 8) == 0, "held: it stands, and draws its stall current through the bridge");
}

/* ---- T51 -------------------------------------------------------------------------------------------------------- */
static void t51(void) {
    s_("T51 a 28BYJ-48 through a ULN2003A from pins 8-11, with the Stepper library (2048 steps per turn)\n");
    HEX = STEP; board();
    U.mcu.data[0x720] = 10; U.mcu.data[0x721] = 0;
    begin(); rails();
    int h[16]; dip16(40, h);
    part("u", 16, h, 0, 0);                                         /* part 2 */
    W(S("IO8"), H(40, 'j'), 0.10); W(S("IO9"), H(41, 'j'), 0.10); W(S("SS"), H(42, 'j'), 0.10); W(S("MOSI"), H(43, 'j'), 0.10);
    W(H(47, 'j'), S("GND"), 0.10);                                  /* pin 8, E */
    W(H(47, 'a'), H(47, '+'), 0.03);                                /* pin 9, COM */
    int s[5] = { H(52, 'c'), H(53, 'c'), H(54, 'c'), H(55, 'c'), H(56, 'c') };
    part("p", 5, s, 0, 0);                                          /* part 9: red, orange, yellow, pink, blue */
    W(H(52, 'a'), H(52, '+'), 0.03);
    /* as on the usual module: OUT1 to blue, OUT2 to pink, OUT3 to yellow, OUT4 to orange */
    W(H(40, 'a'), H(56, 'a'), 0.08); W(H(41, 'a'), H(55, 'a'), 0.08); W(H(42, 'a'), H(54, 'a'), 0.08); W(H(43, 'a'), H(53, 'a'), 0.08);
    load();
    run_ms(100);
    U.mcu.data[0x721] = 1;
    run_ms(2500); report(); report();
    double ang = rp(9, 8);
    /* the library's first step only lines the rotor up with the first field (where it rests before is not known);
       the other 511 each move it one full step, two half-steps of 5.625° / 64 */
    double hand = 511 * 2 * 5.625 / 64;
    s_("    setSpeed(10), step(512): requests done "); u_(U.mcu.data[0x700]); s_("; the shaft turned "); f_(ang, 4); s_("°, steps lost ");
    f_(rp(9, 10), 0); s_("; by hand 511 x 2 x 5.625° / 64 = "); f_(hand, 4); s_("° (the first step lines the rotor up)\n");
    check(U.mcu.data[0x700] == 1 && fabs_(fabs_(ang) - hand) < 1e-9 && rp(9, 10) == 0, "511 full steps exactly, none lost");
    ckt_t *k = &U.bc.ckt;
    int gnd = U.lab.p[2].node[7];
    double vce = 0, ic = 0;
    for (int c = 0; c < 4; c++) { double x = k->v[U.lab.p[2].node[15 - c]] - k->v[gnd]; if (rp(2, 8 + c) > ic) { ic = rp(2, 8 + c); vce = x; } }
    s_("    a coil on: "); f_(ic * 1e3, 2); s_(" mA through the ULN2003A at VCE(sat) "); f_(vce, 3); s_(" V (the sheet: 0.9 V typ., 1.1 V max. at 100 mA)\n");
    check(vce > 0.7 && vce < 1.1, "its saturation voltage lies within the sheet's at this current");
    U.mcu.data[0x720] = 40; U.mcu.data[0x721] = 2;
    run_ms(1500); report(); report();
    s_("    setSpeed(40): 1365 steps a second, above out-traction (1000 Hz): the shaft at "); f_(rp(9, 8), 4); s_("°, steps lost "); f_(rp(9, 10), 0); s_("\n");
    /* from rest the first step is taken; after it every field comes too soon: one in four falls on the rotor's own
       position and leaves it there, the other three are lost */
    check(fabs_(rp(9, 8) - ang) <= 2 * 5.625 / 64 + 1e-9 && rp(9, 10) >= 383, "too fast: after its first step it does not follow (it only hums)");
}

#ifdef __wasm__
__attribute__((export_name("run_all")))
#endif
uint32_t run_all(void) {
    OUTN = 0; PASSES = FAILS = 0;
    (void)led_meet; (void)pin_i; (void)wire; (void)tone_; (void)pwm; (void)LED; (void)meet; (void)part2; (void)part3; (void)run_cyc;
    t43(); t44(); t45(); t46(); t47(); t48(); t49(); t50(); t51();
    s_("SUMMARY: "); u_((uint64_t)PASSES); s_(" passed, "); u_((uint64_t)FAILS); s_(" failed\n");
    OUT[OUTN] = 0;
    return OUTN;
}
#ifdef __wasm__
__attribute__((export_name("out_ptr"))) char *out_ptr(void) { return OUT; }
#else
#include <stdio.h>
int main(void) {
    run_all(); fputs(OUT, stdout); return FAILS ? 1 : 0; }
#endif
