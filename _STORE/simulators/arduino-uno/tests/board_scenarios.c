/*
 * board_scenarios.c — Phase 2 acceptance tests T16 to T19 (SPEC.md §6): the whole board, as the
 * computer sees it through the USB cable.
 *
 *   T16  an upload by the model of avrdude 6.3 (-v), compared byte for byte with the real avrdude 6.3;
 *        afterwards the L LED blinks Blink's 1 s rhythm
 *   T17  the quiet upload the IDE performs (-q -q); an upload to a chip with no bootloader (it fails as
 *        the real one fails: ten attempts, five seconds each)
 *   T18  the Serial Monitor: opening the port resets the board; text at 9600 baud; the wrong baud rate;
 *        both directions at 115200; the RESET button
 *   T19  the LEDs ON, L, TX and RX
 *
 * Written without the C library, like tests/scenarios.c, so the native and the WebAssembly builds print the
 * same report and can be compared byte for byte. The real avrdude's byte streams come from
 * tests/realhost-logs/ (tools/realhost/ ran the real program against this board model through a
 * pseudo-terminal), embedded by tools/transcript2c.py.
 */
#include "../board/avrdude_model.h"
#include "programs_hex.h"
#include "avrdude_transcripts.h"

static uno_t U;
static avrdude_t AD;
static uint8_t IMG[32768];

/* ---- report (the same small printer as scenarios.c) ------------------------------------------------ */
static char OUT[1 << 15];
static uint32_t OUTN;
static int PASSES, FAILS;
static void s_(const char *s) { while (*s && OUTN < sizeof OUT - 1) OUT[OUTN++] = *s++; }
static void u_(uint64_t v) { char b[24]; int n = 0; do { b[n++] = (char)('0' + v % 10); v /= 10; } while (v); while (n) { char c[2] = { b[--n], 0 }; s_(c); } }
static void ms_(uint64_t cycles) {                       /* cycles as milliseconds with three decimals */
    uint64_t us = (cycles + 8) / 16;
    u_(us / 1000); s_("."); char c[4] = { (char)('0' + us / 100 % 10), (char)('0' + us / 10 % 10), (char)('0' + us % 10), 0 }; s_(c); s_(" ms");
}
static void check(int ok, const char *what) { s_(ok ? "    ok    " : "    FAIL  "); s_(what); s_("\n"); if (ok) PASSES++; else FAILS++; }
static uint32_t len_(const char *s) { uint32_t n = 0; while (s[n]) n++; return n; }
static int contains(const char *hay, const char *needle) {
    for (uint32_t i = 0; hay[i]; i++) { uint32_t k = 0; while (needle[k] && hay[i + k] == needle[k]) k++; if (!needle[k]) return 1; }
    return 0;
}
static void quote(const uint8_t *d, uint32_t n) {        /* text the computer received, as a C string would show it */
    static const char H[] = "0123456789ABCDEF";
    s_("\"");
    for (uint32_t i = 0; i < n; i++) {
        if (d[i] >= 32 && d[i] < 127 && d[i] != '"' && d[i] != '\\') { char c[2] = { (char)d[i], 0 }; s_(c); }
        else { char c[5] = { '\\', 'x', H[d[i] >> 4], H[d[i] & 15], 0 }; s_(c); }
    }
    s_("\"");
}

/* ---- what crosses the cable, and when L changes ------------------------------------------------------ */
static uint8_t SENT[4096];
static uint32_t NSENT;
static uint64_t SENT_FIRST, SENT_LAST;
static void tap(void *ctx, int dir, const uint8_t *d, uint32_t n, uint64_t at) {
    (void)ctx;
    if (dir != 0) return;
    if (!NSENT) SENT_FIRST = at;
    SENT_LAST = at;
    for (uint32_t i = 0; i < n && NSENT < sizeof SENT; i++) SENT[NSENT++] = d[i];
}
static uint64_t LT[64];
static uint32_t NL;
static void on_pin(void *ctx, avr_t *a, int port, int bit, int level, uint64_t at) {
    (void)ctx; (void)a; (void)level;
    if (port == AVR_PORTB && bit == 5 && NL < 64) LT[NL++] = at;
}

static void board(const char *const *hexes, int n) {    /* a fresh board on the USB cable */
    uno_init(&U);
    for (int i = 0; i < n; i++) avr_load_hex(&U.mcu, hexes[i], len_(hexes[i]));
    uno_set_observer(&U, 0, on_pin);
    U.tap = tap; U.tap_ctx = 0;
    NSENT = 0; NL = 0;
}
static void run_ms(uint64_t ms) { uno_run_until(&U, uno_cycles(&U) + ms * 16000u); }
static int same_bytes(const uint8_t *a, uint32_t na, const uint8_t *b, uint32_t nb) {
    if (na != nb) return 0;
    for (uint32_t i = 0; i < na; i++) if (a[i] != b[i]) return 0;
    return 1;
}
static uint32_t first_difference(const uint8_t *a, uint32_t na, const uint8_t *b, uint32_t nb) {
    uint32_t i = 0;
    while (i < na && i < nb && a[i] == b[i]) i++;
    return i;
}
static int flash_matches(uint32_t size) {
    for (uint32_t i = 0; i < size; i += 2)
        if (avr_flash_word(&U.mcu, (uint16_t)(i / 2)) != (uint16_t)(IMG[i] | (i + 1 < size ? IMG[i + 1] : 0xFF) << 8)) return 0;
    return 1;
}
static uint64_t absdiff(uint64_t a, uint64_t b) { return a > b ? a - b : b - a; }

/* ---- T16: an upload as the IDE performs it, with -v ------------------------------------------------- */
static void t16_upload(void) {
    s_("T16 upload of Blink through Optiboot by the model of avrdude 6.3 (-v), against the real avrdude 6.3\n");
    const char *h[] = { OPTIBOOT, SERIAL_HELLO };            /* the board arrives with an older sketch in it */
    board(h, 2);
    run_ms(2000);
    uint32_t size = hex_to_image(BLINK, len_(BLINK), IMG, sizeof IMG);
    avrdude_start(&AD, &U, IMG, size, true, true);
    avrdude_status_t st = avrdude_run(&AD);
    uint64_t done = AD.finished;
    NL = 0;
    run_ms(4000);
    s_("    "); u_(size); s_(" bytes; upload took "); ms_(AD.finished - AD.started); s_("; the computer sent "); u_(NSENT);
    s_(" bytes over "); ms_(SENT_LAST - SENT_FIRST); s_(" (the real avrdude: "); u_(sizeof REAL_AVRDUDE63_VERBOSE);
    s_(" bytes over "); u_(REAL_AVRDUDE63_VERBOSE_SPAN_MS); s_(" ms)\n");
    if (!same_bytes(SENT, NSENT, REAL_AVRDUDE63_VERBOSE, sizeof REAL_AVRDUDE63_VERBOSE)) {
        s_("    first difference at byte "); u_(first_difference(SENT, NSENT, REAL_AVRDUDE63_VERBOSE, sizeof REAL_AVRDUDE63_VERBOSE)); s_("\n");
    }
    s_("    L after the upload: first change "); ms_(NL ? LT[0] - done : 0);
    for (uint32_t i = 1; i < NL && i < 4; i++) { s_(i == 1 ? ", then every " : ", "); ms_(LT[i] - LT[i - 1]); }
    s_("\n");
    check(st == AVRDUDE_OK && contains(AD.log, "924 bytes of flash verified") && contains(AD.log, "(probably m328p)"),
          "the upload succeeds: signature 1E 95 0F, 924 bytes written and verified");
    check(same_bytes(SENT, NSENT, REAL_AVRDUDE63_VERBOSE, sizeof REAL_AVRDUDE63_VERBOSE),
          "every byte the model sent is the byte the real avrdude 6.3 sent, in the same order");
    check(absdiff((SENT_LAST - SENT_FIRST) / 16000u, REAL_AVRDUDE63_VERBOSE_SPAN_MS) * 20 <= REAL_AVRDUDE63_VERBOSE_SPAN_MS,
          "the exchange lasts as long as the real one, within 5 %");
    check(flash_matches(size), "the flash holds exactly the bytes of blink.hex");
    uint32_t size2 = hex_to_image(SERIAL_HELLO, len_(SERIAL_HELLO), IMG, sizeof IMG);
    avrdude_start(&AD, &U, IMG, size2, true, true);
    avrdude_status_t st2 = avrdude_run(&AD);
    s_("    a second upload, serial_hello: "); u_(size2); s_(" bytes, "); s_(st2 == AVRDUDE_OK ? "verified" : "FAILED"); s_("\n");
    check(st2 == AVRDUDE_OK && flash_matches(size2),
          "a second upload (1460 bytes: the last page only partly filled) is written and read back correctly");
    int rhythm = NL >= 4;
    for (uint32_t i = 2; i < NL && i < 4; i++) if (absdiff(LT[i] - LT[i - 1], 16000000u) > 16000) rhythm = 0;
    check(rhythm && LT[0] - done < 16000u * 200, "within 0.2 s Blink runs: L changes every 1000 ms (within 1 ms)");
}

/* ---- T17: the IDE's quiet upload, and an upload with no bootloader -------------------------------------- */
static void t17_quiet_and_failure(void) {
    s_("T17 the quiet upload (-q -q), and an upload to a chip with no bootloader\n");
    const char *h[] = { OPTIBOOT, SERIAL_HELLO };
    board(h, 2);
    run_ms(2000);
    uint32_t size = hex_to_image(BLINK, len_(BLINK), IMG, sizeof IMG);
    avrdude_start(&AD, &U, IMG, size, false, true);
    avrdude_status_t st = avrdude_run(&AD);
    s_("    quiet: "); s_(st == AVRDUDE_OK ? "succeeded" : "FAILED"); s_(" in "); ms_(AD.finished - AD.started);
    s_(", "); u_(NSENT); s_(" bytes sent, "); u_(AD.log_len); s_(" characters printed\n");
    check(st == AVRDUDE_OK && AD.log_len == 0 && flash_matches(size), "quiet: it succeeds and prints nothing, as the real one");
    check(same_bytes(SENT, NSENT, REAL_AVRDUDE63_QUIET, sizeof REAL_AVRDUDE63_QUIET),
          "quiet: the byte stream equals the real avrdude 6.3's (no parameter display)");

    const char *b[] = { BLINK };                             /* no Optiboot: BOOTRST leads into erased flash */
    board(b, 1);
    run_ms(1500);
    avrdude_start(&AD, &U, IMG, size, true, true);
    st = avrdude_run(&AD);
    s_("    no bootloader: "); s_(st == AVRDUDE_FAILED ? "failed" : "SUCCEEDED"); s_(" after "); ms_(AD.finished - AD.started);
    s_("; "); u_(NSENT); s_(" bytes sent over "); ms_(SENT_LAST - SENT_FIRST); s_(" (real: ");
    u_(REAL_AVRDUDE63_NO_BOOTLOADER_SPAN_MS); s_(" ms)\n");
    check(st == AVRDUDE_FAILED && contains(AD.log, "attempt 10 of 10: not in sync: resp=0x00"),
          "it fails after ten attempts to synchronise, with the real messages");
    check(same_bytes(SENT, NSENT, REAL_AVRDUDE63_NO_BOOTLOADER, sizeof REAL_AVRDUDE63_NO_BOOTLOADER) &&
          absdiff((SENT_LAST - SENT_FIRST) / 16000u, REAL_AVRDUDE63_NO_BOOTLOADER_SPAN_MS) < 100,
          "twelve GET_SYNC commands, spread over the same 45.5 s as the real program's");
    check(AD.finished - AD.started > 16000u * 51000u && AD.finished - AD.started < 16000u * 52000u,
          "the whole failure takes 51 to 52 s: 0.55 s to open, two 0.25 s drains, ten 5 s waits, a final drain");
}

/* ---- T18: the Serial Monitor -------------------------------------------------------------------------- */
static uint64_t RESET_LOW_FOR;                           /* how long the RESET node stayed below VIL */
static void watch_reset(uint64_t ms) {                   /* run, sampling the RESET node every 5 us */
    uint64_t end = uno_cycles(&U) + ms * 16000u;
    RESET_LOW_FOR = 0;
    while (uno_cycles(&U) < end) {
        uno_run_until(&U, uno_cycles(&U) + 80);
        if (U.reset_low) RESET_LOW_FOR += 80;
    }
}
static void t18_serial_monitor(void) {
    s_("T18 the Serial Monitor: opening resets the board; 9600 baud; the wrong rate; 115200 both ways; RESET button\n");
    uint8_t rx[512]; uint32_t n;
    const char *h[] = { OPTIBOOT, SERIAL_HELLO };
    board(h, 2);
    run_ms(3000);
    n = uno_host_read(&U, rx, sizeof rx);                    /* the port is closed: the computer hears nothing */
    uint64_t opened = uno_cycles(&U);
    uno_host_open(&U, 9600);                                 /* what the IDE does when the monitor opens */
    watch_reset(10);
    uint64_t first = 0; uint32_t got = 0;
    while (uno_cycles(&U) - opened < 16000u * 3000) {
        run_ms(1);
        uint32_t k = uno_host_read(&U, rx + got, sizeof rx - got);
        if (k && !got) first = uno_cycles(&U);
        got += k;
    }
    s_("    before opening: "); u_(n); s_(" bytes; on opening, RESET low for "); ms_(RESET_LOW_FOR);
    s_("; then "); quote(rx, got); s_(", first byte "); ms_(first - opened); s_(" after opening\n");
    check(n == 0, "while the port is closed the board's output goes nowhere");
    check(RESET_LOW_FOR > 16000u * 3 / 10 && RESET_LOW_FOR < 16000u * 7 / 10, "opening the port pulls RESET low for about half a millisecond (C5 and the pull-ups)");
    check(got == 5 && same_bytes(rx, 5, (const uint8_t *)"Hello", 5), "the sketch starts again and the monitor shows \"Hello\"");
    check(first - opened > 16000u * 1500 && first - opened < 16000u * 1560,
          "it arrives 1.5 s later: start-up 65 ms, Optiboot's three flashes of L 375 ms, its 1 s wait, start-up 65 ms");

    uno_host_close(&U); run_ms(100);
    uno_host_open(&U, 115200);                               /* the wrong rate */
    run_ms(3000);
    uint32_t fe = U.framing_errors;
    got = uno_host_read(&U, rx, sizeof rx);
    s_("    at 115200 baud: "); quote(rx, got); s_(", "); u_(fe); s_(" framing errors at the 16U2\n");
    check(got > 0 && !same_bytes(rx, got, (const uint8_t *)"Hello", 5) && fe > 0, "at the wrong rate the monitor shows other bytes, and the 16U2 sees framing errors");

    const char *e[] = { OPTIBOOT, SERIAL_ECHO };
    board(e, 2);
    run_ms(1000);
    uno_host_open(&U, 115200);
    run_ms(2000);                                            /* past Optiboot, which the opening started (1.53 s) */
    uint8_t msg[300];
    for (uint32_t i = 0; i < sizeof msg; i++) msg[i] = (uint8_t)('a' + i % 26);
    uint32_t w = uno_host_write(&U, msg, sizeof msg);
    got = 0;
    for (int i = 0; i < 200 && got < sizeof msg; i++) { run_ms(1); got += uno_host_read(&U, rx + got, sizeof rx - got); }
    int echo_ok = got == sizeof msg;
    for (uint32_t i = 0; i < got && echo_ok; i++) if (rx[i] != msg[i] - 32) echo_ok = 0;
    s_("    echo at 115200: wrote "); u_(w); s_(" bytes in one go, read back "); u_(got); s_(", first 26: "); quote(rx, got < 26 ? got : 26); s_("\n");
    check(echo_ok, "300 bytes sent in one write come back, all of them, in order (the 16U2 holds back what its ring cannot take)");

    const char *h2[] = { OPTIBOOT, SERIAL_HELLO };
    board(h2, 2);
    uno_host_open(&U, 9600);
    run_ms(3000);
    got = uno_host_read(&U, rx, sizeof rx);
    uno_reset_button(&U, true); run_ms(5);
    int held = U.mcu.state == AVR_STATE_IN_RESET;
    uno_reset_button(&U, false);
    run_ms(3000);
    uint32_t again = uno_host_read(&U, rx, sizeof rx);
    s_("    RESET button held 5 ms: the 328P "); s_(held ? "was held in reset" : "KEPT RUNNING"); s_("; afterwards "); quote(rx, again); s_("\n");
    check(got == 5 && held && again == 5 && same_bytes(rx, 5, (const uint8_t *)"Hello", 5), "the RESET button restarts the sketch, which greets the monitor again");
}

/* ---- T19: the four LEDs ------------------------------------------------------------------------------- */
static void t19_leds(void) {
    s_("T19 the LEDs: ON, L, TX and RX\n");
    uint16_t b[4]; uint32_t UA[4];
    const char *h[] = { OPTIBOOT, BLINK };
    board(h, 2);
    run_ms(1500);
    uno_led_take(&U, b, UA);
    run_ms(4000);
    uno_led_take(&U, b, UA);
    s_("    Blink, 4 s: ON "); u_(b[0]); s_(", L "); u_(b[1]); s_(", TX "); u_(b[2]); s_(", RX "); u_(b[3]); s_(" (thousandths of the time lit)\n");
    check(b[0] == 1000 && b[1] >= 495 && b[1] <= 505 && b[2] == 0 && b[3] == 0, "Blink: ON steady, L lit half the time, TX and RX dark");

    uint32_t size = hex_to_image(BLINK, len_(BLINK), IMG, sizeof IMG);
    avrdude_start(&AD, &U, IMG, size, false, true);
    uno_led_take(&U, b, UA);
    avrdude_run(&AD);
    uno_led_take(&U, b, UA);
    s_("    during an upload: TX "); u_(b[2]); s_(", RX "); u_(b[3]); s_("\n");
    check(b[2] > 100 && b[3] > 100, "during an upload TX and RX flicker (each lit more than a tenth of the time)");

    const char *e[] = { OPTIBOOT, SERIAL_ECHO };
    board(e, 2);
    uno_host_open(&U, 115200);
    run_ms(2000);
    uno_led_take(&U, b, UA);
    uint8_t one = 'x';
    uno_host_write(&U, &one, 1);
    uint64_t t0 = uno_cycles(&U), rx_on = 0, rx_off = 0, tx_on = 0;
    for (int i = 0; i < 4000; i++) {
        uno_run_until(&U, uno_cycles(&U) + 160);              /* every 10 us */
        if (!rx_on && uno_led(&U, UNO_LED_RX)) rx_on = uno_cycles(&U);
        if (rx_on && !rx_off && !uno_led(&U, UNO_LED_RX)) rx_off = uno_cycles(&U);
        if (!tx_on && uno_led(&U, UNO_LED_TX)) tx_on = uno_cycles(&U);
    }
    s_("    one byte echoed: RX lit "); ms_(rx_on - t0); s_(" after the write, for "); ms_(rx_off - rx_on);
    s_("; TX lit "); ms_(tx_on - t0); s_(" after the write\n");
    check(rx_on && rx_off - rx_on >= 16000u * 8 && rx_off - rx_on <= 16000u * 17,
          "RX (the 328P receiving) stays lit for 2 to 3 flush periods of 4.096 ms: TX_RX_LED_PULSE_MS counts flushes");
    check(tx_on > rx_on, "TX lights when the reply is flushed towards the computer, after RX");

    uno_usb_power(&U, false); run_ms(10);
    int dark = !uno_led(&U, UNO_LED_ON) && !uno_led(&U, UNO_LED_L);
    uno_usb_power(&U, true); run_ms(10);
    check(dark && uno_led(&U, UNO_LED_ON), "unplugged, every LED is dark; plugged in again, ON lights");
}

/* ---- entry points ------------------------------------------------------------------------------- */
#ifdef __wasm__
__attribute__((export_name("run_all")))
#endif
uint32_t run_all(void) {
    OUTN = 0; PASSES = FAILS = 0;
    t16_upload(); t17_quiet_and_failure(); t18_serial_monitor(); t19_leds();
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
