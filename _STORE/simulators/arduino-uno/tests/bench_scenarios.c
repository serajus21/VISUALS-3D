/*
 * bench_scenarios.c — Phase 3a acceptance tests T21 to T23: the board's own circuit, and what follows when a part
 * is taken off. Every consequence here is computed by the circuit solver from Arduino's netlist; none is written
 * into the board model as a rule, except where SPEC 6.6 says so (USB signalling, clocks).
 *
 *   T21  the circuit at rest: the rails, the LEDs' currents, and the switch from USB to the power jack
 *   T22  parts removed: T1, F1, the ATmega328P, its resonator, U5, RN4, RN2, C5 (and the reset-button trick)
 *   T23  D2 removed: how far the RESET node overshoots
 *   T24  the multimeter (Phase 3b, D49): its readings against the node voltages and against hand calculation
 */
#include "../board/avrdude_model.h"
#include "programs_hex.h"

static uno_t U;
static avrdude_t AD;
static uint8_t IMG[32768];

static char OUT[1 << 15];
static uint32_t OUTN;
static int PASSES, FAILS;
static void s_(const char *s) { while (*s && OUTN < sizeof OUT - 1) OUT[OUTN++] = *s++; }
static void u_(uint64_t v) { char b[24]; int n = 0; do { b[n++] = (char)('0' + v % 10); v /= 10; } while (v); while (n) { char c[2] = { b[--n], 0 }; s_(c); } }
static void f_(double v, int places) {
    uint64_t scale = 1; for (int i = 0; i < places; i++) scale *= 10;
    if (v * (double)scale <= -0.5) s_("-");              /* no "-0.000" for a value that rounds to zero */
    if (v < 0) v = -v;
    uint64_t q = (uint64_t)(v * (double)scale + 0.5);
    u_(q / scale);
    if (places) { s_("."); char b[24]; for (int i = places - 1; i >= 0; i--) { b[i] = (char)('0' + q % 10); q /= 10; } b[places] = 0; s_(b); }
}
static void check(int ok, const char *what) { s_(ok ? "    ok    " : "    FAIL  "); s_(what); s_("\n"); if (ok) PASSES++; else FAILS++; }
static uint32_t len_(const char *s) { uint32_t n = 0; while (s[n]) n++; return n; }
static int contains(const char *h, const char *n) { for (uint32_t i = 0; h[i]; i++) { uint32_t k = 0; while (n[k] && h[i + k] == n[k]) k++; if (!n[k]) return 1; } return 0; }
static double fabs_(double x) { return x < 0 ? -x : x; }

static uint32_t NL;
static void on_pin(void *ctx, avr_t *a, int port, int bit, int level, uint64_t at) {
    (void)ctx; (void)a; (void)level; (void)at;
    if (port == AVR_PORTB && bit == 5) NL++;
}
static void board(const char *const *hexes, int n) {
    uno_init(&U);
    for (int i = 0; i < n; i++) avr_load_hex(&U.mcu, hexes[i], len_(hexes[i]));
    uno_set_observer(&U, 0, on_pin);
    NL = 0;
}
static void run_ms(uint64_t ms) { uno_run_until(&U, uno_cycles(&U) + ms * 16000u); }
static double v(const char *net) { return U.bc.ckt.v[ckt_find(&U.bc.ckt, net)]; }
static void leds(void) {
    s_("ON "); f_(U.led_now[0] * 1e3, 2); s_(" mA, L "); f_(U.led_now[1] * 1e3, 2); s_(" mA, TX ");
    f_(U.led_now[2] * 1e3, 2); s_(" mA, RX "); f_(U.led_now[3] * 1e3, 2); s_(" mA");
}
static avrdude_status_t upload(const char *hex, uint64_t *ms) {
    uint32_t size = hex_to_image(hex, len_(hex), IMG, sizeof IMG);
    avrdude_start(&AD, &U, IMG, size, false, true);
    avrdude_status_t st = avrdude_run(&AD);
    if (ms) *ms = (AD.finished - AD.started) / 16000u;
    return st;
}

/* ---- T21 ---------------------------------------------------------------------------------------------------- */
static void t21_rest(void) {
    s_("T21 the board's circuit at rest, on USB and on the power jack\n");
    const char *h[] = { OPTIBOOT, BLINK };
    board(h, 2);
    run_ms(600);                                          /* L is on in Blink's first second */
    double v5 = v("+5V"), vusb = v("USBVCC"), v33 = v("+3V3"), gate = v("GATE_CMD");
    s_("    USB: XUSB "); f_(v("XUSB"), 4); s_(" V, USBVCC "); f_(vusb, 4); s_(" V, +5V "); f_(v5, 4); s_(" V, +3V3 ");
    f_(v33, 4); s_(" V, GATE_CMD "); f_(gate, 3); s_(" V\n    LEDs: "); leds(); s_("\n");
    /* by hand: ON = (V5 - VF) / 500 with VF the green LED's voltage at that current; L = (V5 - drop - VF) / 1k */
    double von = v("N$3");
    double on_hand = (v5 - von) / 500.0;
    s_("    by hand: the ON LED's current (V(+5V) - V(N$3)) / 500 Ohm = "); f_(on_hand * 1e3, 3); s_(" mA\n");
    check(v5 > 4.97 && v5 < 5.0 && fabs_(v33 - 3.3) < 0.002, "USB gives 4.97-5.00 V on +5V (the cable, F1 and T1 drop a few mV) and 3.300 V on +3V3");
    check(gate < 0.1, "with no power at the jack U5A holds T1's gate low: T1 conducts");
    check(fabs_(U.led_now[0] - on_hand) < 1e-6 && U.led_now[0] > 5e-3 && U.led_now[0] < 7e-3,
          "the ON LED draws about 6 mA, through RN4's two 1 kOhm in parallel");
    check(U.led_now[1] > 2.5e-3 && U.led_now[1] < 3.5e-3, "L draws about 3 mA through U5B and 1 kOhm (D13 is high)");
    /* the switch from USB to the jack: VIN / 2 against 3.3 V */
    double lo = 5.0, hi = 9.0;
    for (int i = 0; i < 30; i++) {
        double mid = 0.5 * (lo + hi);
        uno_jack(&U, true, mid);
        if (v("GATE_CMD") > 2.5) hi = mid; else lo = mid;
    }
    uno_jack(&U, true, hi);
    double vin_switch = v("VIN");
    s_("    T1 switches off when the jack gives "); f_(hi, 3); s_(" V: VIN "); f_(vin_switch, 3); s_(" V (D1 drops ");
    f_(hi - vin_switch, 3); s_(" V)\n");
    check(fabs_(vin_switch - 6.6) < 0.02, "T1 turns off when VIN/2 passes 3.3 V: VIN = 6.6 V (SPEC 2.3 B, derived)");
    uno_jack(&U, true, 9.0);
    s_("    9 V jack and USB: +5V "); f_(v("+5V"), 4); s_(" V from U1; USBVCC "); f_(v("USBVCC"), 4); s_(" V, unused\n");
    uno_usb_power(&U, false);
    run_ms(2500);
    uint32_t before = NL;
    run_ms(2000);
    s_("    9 V jack only: +5V "); f_(v("+5V"), 4); s_(" V, the port "); s_(U.link ? "PRESENT" : "absent");
    s_(", L changed "); u_(NL - before); s_(" times in 2 s\n");
    check(!U.link && NL - before == 2 && v("+5V") > 4.99, "from the jack alone the sketch runs (L blinks) and there is no USB port");
}

/* ---- T22 ---------------------------------------------------------------------------------------------------- */
static void t22_removals(void) {
    s_("T22 parts removed, and what follows\n");
    const char *h[] = { OPTIBOOT, BLINK };
    uint64_t ms;

    board(h, 2); run_ms(500);
    uno_part(&U, P_T1, false); run_ms(100);
    s_("    T1 removed: +5V "); f_(v("+5V"), 3); s_(" V, USBVCC "); f_(v("USBVCC"), 3); s_(" V; "); leds();
    s_("; the port "); s_(U.link ? "PRESENT" : "absent"); s_("\n");
    avrdude_status_t st = upload(BLINK, &ms);
    check(v("+5V") < 0.1 && v("USBVCC") > 4.9 && !U.link && st == AVRDUDE_FAILED && contains(AD.log, "can't open device"),
          "without T1 the 5 V rail has no source: everything is dark, the computer finds no port");

    board(h, 2); run_ms(500);
    uno_part(&U, P_F1, false); run_ms(100);
    s_("    F1 removed: XUSB "); f_(v("XUSB"), 3); s_(" V, USBVCC "); f_(v("USBVCC"), 3); s_(" V, +5V "); f_(v("+5V"), 3); s_(" V\n");
    check(v("+5V") < 0.1 && v("USBVCC") < 0.1 && !U.link, "without F1 the USB supply stops at the connector");

    board(h, 2); run_ms(500);
    uno_part(&U, P_ZU4, false); run_ms(100);
    s_("    ATmega328P taken out of its socket: +5V "); f_(v("+5V"), 3); s_(" V; "); leds(); s_("; the port ");
    s_(U.link ? "present" : "ABSENT"); s_("\n");
    st = upload(BLINK, &ms);
    s_("    an upload: "); s_(st == AVRDUDE_OK ? "SUCCEEDED" : "failed"); s_(" after "); u_(ms); s_(" ms\n");
    check(U.link && U.led_now[0] > 5e-3 && st == AVRDUDE_FAILED && contains(AD.log, "attempt 10 of 10: not in sync: resp=0x00"),
          "without the 328P the board still has power and a port, and avrdude finds nobody to talk to");
    uno_part(&U, P_ZU4, true); run_ms(3000);
    uint32_t b2 = NL; run_ms(2000);
    s_("    put back: L changed "); u_(NL - b2); s_(" times in 2 s\n");
    check(NL - b2 == 2, "put back, the chip starts again with its program still in it");

    board(h, 2); run_ms(1500);
    uno_part(&U, P_Y2, false);
    uint32_t b3 = NL; run_ms(3000);
    s_("    resonator Y2 removed: L changed "); u_(NL - b3); s_(" times in 3 s\n");
    check(NL - b3 == 0, "without its resonator the 328P has no clock: the program stops where it was");
    uno_part(&U, P_Y2, true); b3 = NL; run_ms(2100);
    check(NL - b3 >= 2, "with the resonator back it carries on");

    board(h, 2); run_ms(600);
    double l_before = U.led_now[1];
    uno_part(&U, P_U5, false); run_ms(10);
    s_("    U5 removed: L "); f_(U.led_now[1] * 1e3, 3); s_(" mA (was "); f_(l_before * 1e3, 3);
    s_(" mA); T1's gate, now floating, taken as "); f_(v("GATE_CMD"), 3); s_(" V; +5V "); f_(v("+5V"), 3); s_(" V\n");
    check(U.led_now[1] < 1e-6 && l_before > 2e-3 && v("+5V") > 4.9,
          "without U5 the L LED has no driver; T1's gate floats (the solver holds it at 0 V: D45), so T1 stays on");

    const char *e[] = { OPTIBOOT, SERIAL_HELLO };
    board(e, 2); run_ms(500);
    uno_part(&U, P_RN4, false);
    uno_host_open(&U, 9600); run_ms(3000);
    uint8_t rx[64]; uint32_t n = uno_host_read(&U, rx, sizeof rx);
    s_("    RN4 removed: ON "); f_(U.led_now[0] * 1e3, 3); s_(" mA; the monitor received "); u_(n); s_(" bytes\n");
    check(U.led_now[0] < 1e-6 && n == 0, "without RN4 the ON LED is dark and the serial lines are cut: the monitor hears nothing");

    board(h, 2); run_ms(600);
    uno_part(&U, P_RN2, false); run_ms(10);
    s_("    RN2 removed: "); leds(); s_("\n");
    check(U.led_now[1] < 1e-6 && U.led_now[0] > 5e-3, "without RN2 the L, TX and RX LEDs have no resistor, so no current");

    board(h, 2); run_ms(500);
    uno_part(&U, P_C5, false);
    st = upload(BLINK, &ms);
    s_("    C5 removed: an upload "); s_(st == AVRDUDE_OK ? "SUCCEEDED" : "fails"); s_(" ("); u_(ms); s_(" ms)\n");
    check(st == AVRDUDE_FAILED, "without C5, DTR no longer reaches RESET: Optiboot is never started, and the upload fails");
    /* the trick people use: press RESET and let go just as the upload begins */
    uint32_t size = hex_to_image(SERIAL_HELLO, len_(SERIAL_HELLO), IMG, sizeof IMG);
    avrdude_start(&AD, &U, IMG, size, false, true);
    uint64_t t0 = uno_cycles(&U);
    bool pressed = false, released = false;
    for (;;) {
        uint64_t t = avrdude_poll(&AD);
        if (AD.status != AVRDUDE_RUNNING) break;
        uint64_t now = uno_cycles(&U);
        if (!pressed) { uno_reset_button(&U, true); pressed = true; }
        if (!released && now - t0 >= 16000u * 300) { uno_reset_button(&U, false); released = true; }
        if (t <= now) t = now + 1;
        if (!released && t > t0 + 16000u * 300) t = t0 + 16000u * 300;
        uno_run_until(&U, t);
    }
    s_("    with RESET held for the first 0.3 s of the upload: "); s_(AD.status == AVRDUDE_OK ? "succeeded" : "FAILED"); s_("\n");
    check(AD.status == AVRDUDE_OK, "pressing RESET by hand as the upload starts makes it succeed: the button does C5's work");
}

/* ---- T23 ---------------------------------------------------------------------------------------------------- */
static double reset_peak(void) {                     /* DTR off (PD7 high): the RESET node's highest voltage */
    uno_host_open(&U, 9600); run_ms(5);
    double peak = 0;
    uno_host_close(&U);
    for (int i = 0; i < 2000; i++) { uno_run_until(&U, uno_cycles(&U) + 32); if (U.bc.reset_v > peak) peak = U.bc.reset_v; }
    return peak;
}
static void t23_clamp(void) {
    s_("T23 D2 clamps the RESET node when DTR is released\n");
    const char *h[] = { OPTIBOOT, BLINK };
    board(h, 2); run_ms(2000);
    double with = reset_peak();
    run_ms(2000);
    uno_part(&U, P_D2, false);
    double without = reset_peak();
    s_("    peak on RESET when PD7 rises: with D2 "); f_(with, 2); s_(" V; without D2 "); f_(without, 2); s_(" V\n");
    check(with < v("+5V") + 0.9 && without > 8.0 && without < 10.5,
          "with D2 the node stays within a diode drop of +5V; without it, C5 lifts it towards 10 V (the RESET pin takes 13 V)");
}

/* ---- T24 ---------------------------------------------------------------------------------------------------- */
static bc_reading_t meter(bc_meter_mode_t m, const char *red, const char *black) { return uno_meter(&U, m, red, black); }
static double ln_(double x) {                         /* natural logarithm, by halving and a series (no libm) */
    int k = 0; while (x > 1.5) { x /= 2.718281828459045; k++; } while (x < 0.5) { x *= 2.718281828459045; k--; }
    double y = (x - 1) / (x + 1), y2 = y * y, t = y, sum = 0;
    for (int i = 1; i < 60; i += 2) { sum += t / i; t *= y2; }
    return 2 * sum + k;
}
static void t24_meter(void) {
    s_("T24 the multimeter (Phase 3b)\n");
    const char *h[] = { OPTIBOOT, BLINK };
    board(h, 2);
    run_ms(600);                                           /* Blink: D13 high in its first second */
    bc_reading_t a = meter(BC_METER_VOLTS, "+5V", "GND"), b3 = meter(BC_METER_VOLTS, "+3V3", "GND");
    bc_reading_t d13 = meter(BC_METER_VOLTS, "SCK", "GND"), d2 = meter(BC_METER_VOLTS, "IO2", "GND");
    s_("    on USB, volts: 5V pin "); f_(a.value, 4); s_(" V (node "); f_(v("+5V"), 4); s_(" V); 3.3V pin "); f_(b3.value, 4);
    s_(" V; D13 "); f_(d13.value, 4); s_(" V; D2 (an input, nothing on it) "); f_(d2.value, 4); s_(" V\n");
    /* The rails the board keeps were solved when the power came on, with D13 still an input (D44); the meter solves
       the whole board as it is now, so it also sees L's current through the cable (0.1 Ohm), F1 (0.15 Ohm) and T1
       (1 / (4.50 x (4.94 - 0.8)) = 0.0537 Ohm). By hand: 5V pin = node - I(L) x 0.3037 Ohm. */
    double by_hand = v("+5V") - U.bc.i_led[1] * 0.3037;
    s_("    by hand, with L's "); f_(U.bc.i_led[1] * 1e3, 3); s_(" mA through the supply path: "); f_(by_hand, 4); s_(" V\n");
    check(fabs_(a.value - by_hand) < 2e-4 && fabs_(b3.value - v("+3V3")) < 1e-4,
          "the meter reads the rails as a solve of the whole board gives them now (its 10 MOhm takes 0.5 uA)");
    check(fabs_(d13.value - a.value) < 0.002 && fabs_(d2.value) < 0.01,
          "D13, driven high, reads within 2 mV of the 5V pin; D2, an input with no pull-up, reads 0 V through the meter's 10 MOhm");
    double before = v("+5V");
    meter(BC_METER_OHMS, "+5V", "GND");
    bool kept = v("+5V") == before;
    run_ms(1000);
    bc_reading_t d13b = meter(BC_METER_VOLTS, "SCK", "GND");
    s_("    a second later D13 reads "); f_(d13b.value, 4); s_(" V\n");
    check(d13b.value < 0.01 && kept, "and 0 V a second later, when Blink drives it low; measuring changed nothing on the board");

    /* unpowered: resistance, diode test, continuity */
    uno_usb_power(&U, false); run_ms(10);
    bc_reading_t r1 = meter(BC_METER_OHMS, "CMP", "GND");
    /* by hand: RN1's 10 kOhm (CMP-GND) in parallel with its other 10 kOhm (CMP-VIN) leading to VIN, which has nothing
       to ground but the solver's 1 nS (D45) on three nodes: VIN itself, U1's inner node (0.17 Ohm away) and PWRIN,
       which D1's 7 nA reverse current ties to VIN; and 1 nS on CMP itself */
    double g = 1e-9, rvin = 1.0 / (3 * g), r_hand = 1.0 / (1.0 / 10e3 + 1.0 / (10e3 + rvin) + g);
    s_("    unplugged, ohms CMP to GND: "); f_(r1.value, 2); s_(" Ohm on the "); f_(r1.range / 1e3, 0); s_(" k range (by hand ");
    f_(r_hand, 2); s_(" Ohm)\n");
    check(!r1.over && fabs_(r1.value - r_hand) < 0.05 && r1.range == 20e3, "RN1 measured in circuit: 10 kOhm and its paths, as by hand");
    bc_reading_t f1 = meter(BC_METER_OHMS, "USBVCC", "XUSB");
    s_("    ohms across F1: "); f_(f1.value, 4); s_(" Ohm\n");
    check(!f1.over && fabs_(f1.value - 0.15) < 1e-3 && f1.range == 200, "F1 reads its 0.15 Ohm (P-342) on the 200 Ohm range");
    bc_reading_t dd = meter(BC_METER_DIODE, "PWRIN", "VIN");
    /* by hand: 1 mA-class source, 3.0 V behind 2.2 kOhm, into D1 (the RECTIFIER model, Is 7 nA, n 1.8): solve
       V = n Vt ln(I / Is + 1) with I = (3 - V) / 2200 by bisection */
    double lo = 0, hi = 2;
    for (int i = 0; i < 80; i++) {
        double m = 0.5 * (lo + hi), I = (3.0 - m) / 2200.0, vd = 1.8 * 0.025693 * ln_(I / 7e-9 + 1);
        if (vd > m) lo = m; else hi = m;
    }
    bc_reading_t ddr = meter(BC_METER_DIODE, "VIN", "PWRIN");
    s_("    diode test on D1: forward "); f_(dd.value, 4); s_(" V (by hand "); f_(lo, 4); s_(" V), reversed ");
    if (ddr.over) s_("OL"); else f_(ddr.value, 3);
    s_("\n");
    check(fabs_(dd.value - lo) < 1e-3 && ddr.over, "the diode test shows D1's drop at about 1 mA, and OL the other way");
    bc_reading_t on = meter(BC_METER_DIODE, "N$3", "GND");
    s_("    diode test on the ON LED, in circuit: "); f_(on.value, 3); s_(" V (U1's divider and RN4 share the current)\n");
    bc_reading_t c1 = meter(BC_METER_CONTINUITY, "+5V", "AVCC"), c2 = meter(BC_METER_CONTINUITY, "+5V", "GND");
    s_("    continuity +5V to AVCC (through L2): "); f_(c1.value, 2); s_(c1.beep ? " Ohm, sounds" : " Ohm, silent");
    s_("; +5V to GND: "); if (c2.over) s_("OL"); else f_(c2.value, 1); s_(c2.beep ? ", sounds\n" : ", silent\n");
    check(c1.beep && !c2.beep, "continuity sounds through L2 and not between +5V and GND");

    /* powered from the jack: VIN */
    uno_jack(&U, true, 9.0); run_ms(10);
    bc_reading_t vin = meter(BC_METER_VOLTS, "VIN", "GND");
    s_("    9 V at the jack, the Vin pin reads "); f_(vin.value, 3); s_(" V\n");
    check(fabs_(vin.value - v("VIN")) < 1e-4 && vin.value > 8.0 && vin.value < 8.5, "the Vin pin reads 9 V less D1's drop");
}

#ifdef __wasm__
__attribute__((export_name("run_all")))
#endif
uint32_t run_all(void) {
    OUTN = 0; PASSES = FAILS = 0;
    t21_rest(); t22_removals(); t23_clamp(); t24_meter();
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
