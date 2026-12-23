/*
 * scenarios.c — Phase 1 acceptance tests T2 to T8 (SPEC.md §6), on real programs.
 *
 * Written without the C library, so the identical file runs natively and as WebAssembly; both builds
 * print the same report, which is compared byte for byte (test of SPEC §6: "identical results").
 * Programs: tests/programs/ (all files), compiled with avr-gcc 7.3.0 (the Arduino IDE's version) and embedded by
 * tools/hex2c.py. Optiboot is Arduino's shipped binary (ArduinoCore-avr 11b9130).
 */
#include "../core/include/avr.h"
#include "programs_hex.h"

static avr_t A;

/* ---- report ------------------------------------------------------------------------------- */
static char OUT[1 << 16];
static uint32_t OUTN;
static int PASSES, FAILS;
static void s_(const char *s) { while (*s && OUTN < sizeof OUT - 1) OUT[OUTN++] = *s++; }
static void u_(uint64_t v) { char b[24]; int n = 0; do { b[n++] = (char)('0' + v % 10); v /= 10; } while (v); while (n) { char c[2] = { b[--n], 0 }; s_(c); } }
static void i_(int64_t v) { if (v < 0) { s_("-"); u_((uint64_t)(-v)); } else u_((uint64_t)v); }
static void x_(uint32_t v, int digits) { static const char H[] = "0123456789ABCDEF"; char c[2] = { 0, 0 }; for (int i = digits - 1; i >= 0; i--) { c[0] = H[(v >> (4 * i)) & 15]; s_(c); } }
static void check(int ok, const char *what) { s_(ok ? "    ok    " : "    FAIL  "); s_(what); s_("\n"); if (ok) PASSES++; else FAILS++; }
static uint32_t len_(const char *s) { uint32_t n = 0; while (s[n]) n++; return n; }

/* ---- pin and interrupt recording ---------------------------------------------------------- */
typedef struct { uint64_t at; uint8_t port, bit, level; } ev_t;
static ev_t EV[1 << 15];
static uint32_t NEV;
static void spi_device(int bit, int level, uint64_t at);   /* external devices of the Phase 1b tests */
static void i2c_device(uint64_t at);
static int SPI_DEV, I2C_DEV;
static void on_pin(void *ctx, avr_t *a, int port, int bit, int level, uint64_t at) {
    (void)ctx; (void)a;
    if (NEV < sizeof EV / sizeof EV[0]) { EV[NEV].at = at; EV[NEV].port = (uint8_t)port; EV[NEV].bit = (uint8_t)bit; EV[NEV].level = (uint8_t)level; NEV++; }
    if (SPI_DEV && port == AVR_PORTB && (bit == 2 || bit == 5)) spi_device(bit, level, at);
    if (I2C_DEV && port == AVR_PORTC && (bit == 4 || bit == 5)) i2c_device(at);
}

/* timed changes the test makes to pins (besides the serial line below) */
typedef struct { uint64_t at; uint8_t port, bit, ext, done; } dq_t;
static dq_t DQ[64];
static uint32_t DQN;
static void later(uint64_t at, int port, int bit, avr_ext_t ext) {
    if (DQN < 64) DQ[DQN++] = (dq_t){ at, (uint8_t)port, (uint8_t)bit, (uint8_t)ext, 0 };
}
static uint32_t TXN, TXI;

static void load(const char *const *hexes, int n, uint8_t high_fuse) {
    avr_init(&A);
    if (high_fuse != 0xDE) { avr_set_fuses(&A, 0xFF, high_fuse, 0xFD, 0x0F); avr_reset(&A, AVR_RESET_POWER_ON); }
    for (int i = 0; i < n; i++) avr_load_hex(&A, hexes[i], len_(hexes[i]));
    NEV = 0; TXN = TXI = 0; DQN = 0; SPI_DEV = I2C_DEV = 0;
    avr_set_observers(&A, 0, on_pin, 0);
}

/* the times at which one pin changed, from event index `from` on */
static uint32_t pin_events(uint32_t from, int port, int bit, uint64_t *t, uint32_t max) {
    uint32_t k = 0;
    for (uint32_t i = from; i < NEV && k < max; i++) if (EV[i].port == port && EV[i].bit == bit) t[k++] = EV[i].at;
    return k;
}
static int level_at(int port, int bit, uint64_t t, int initial) {
    int l = initial;
    for (uint32_t i = 0; i < NEV && EV[i].at <= t; i++) if (EV[i].port == port && EV[i].bit == bit) l = EV[i].level;
    return l;
}

/* ---- the host side of a serial line (the 16U2 in Phase 2) ---------------------------------- */
typedef struct { uint64_t at; uint8_t level; } txe_t;
static txe_t TXQ[1 << 14];
static uint64_t host_send(uint64_t t, const uint8_t *d, int n, uint32_t bitlen) {
    for (int i = 0; i < n; i++) {
        TXQ[TXN++] = (txe_t){ t, 0 };                                    /* start bit */
        for (int b = 0; b < 8; b++) TXQ[TXN++] = (txe_t){ t + (uint64_t)bitlen * (b + 1), (uint8_t)((d[i] >> b) & 1) };
        TXQ[TXN++] = (txe_t){ t + (uint64_t)bitlen * 9, 1 };             /* stop bit */
        t += (uint64_t)bitlen * 10;
    }
    return t;
}
static void run_to(uint64_t target) {
    while (A.cycles < target) {
        uint64_t next = (TXI < TXN && TXQ[TXI].at < target) ? TXQ[TXI].at : target;
        for (uint32_t i = 0; i < DQN; i++) if (!DQ[i].done && DQ[i].at < next) next = DQ[i].at;
        if (next > A.cycles) avr_run_until(&A, next);
        while (TXI < TXN && TXQ[TXI].at <= A.cycles) {
            avr_pin_external(&A, AVR_PORTD, 0, TXQ[TXI].level ? AVR_EXT_HIGH : AVR_EXT_LOW);
            TXI++;
        }
        for (uint32_t i = 0; i < DQN; i++)
            if (!DQ[i].done && DQ[i].at <= A.cycles) { DQ[i].done = 1; avr_pin_external(&A, DQ[i].port, DQ[i].bit, (avr_ext_t)DQ[i].ext); }
    }
}
/* Decode 8N1 frames on PD1 (TX) from event index `from`, sampling at the middle of each bit. */
static uint32_t host_receive(uint32_t from, uint32_t bitlen, uint8_t *out, uint32_t max, uint64_t *last_end) {
    uint64_t t[4096]; uint32_t n = pin_events(from, AVR_PORTD, 1, t, 4096), k = 0;
    uint64_t busy_until = 0;
    for (uint32_t i = 0; i < n && k < max; i++) {
        if (t[i] < busy_until) continue;
        if (level_at(AVR_PORTD, 1, t[i], 1) != 0) continue;              /* a falling edge: start bit */
        uint8_t v = 0;
        for (int b = 0; b < 8; b++) v |= (uint8_t)(level_at(AVR_PORTD, 1, t[i] + bitlen * (b + 1) + bitlen / 2, 1) << b);
        out[k++] = v;
        busy_until = t[i] + bitlen * 9 + bitlen / 2;
        if (last_end) *last_end = t[i] + bitlen * 10;
    }
    return k;
}

static void diag_summary(void) {
    uint32_t n = avr_diag_available(&A);
    s_("    diagnostics: "); u_(avr_diag_count(&A));
    for (uint32_t i = 0; i < n; i++) { const avr_diag_entry_t *e = avr_diag_get(&A, i); s_(i ? ", " : " ("); s_("code "); u_(e->code); s_(" arg "); u_(e->arg); }
    s_(n ? ")\n" : "\n");
}

/* ---- T2: Arduino Blink, with the real bootloader in place ---------------------------------- */
static void t2_blink(void) {
    s_("T2  Arduino Blink (Optiboot + Blink, as on a real Uno)\n");
    const char *h[] = { OPTIBOOT, BLINK };
    load(h, 2, 0xDE);
    avr_run_until(&A, 16000000ull * 6);                                  /* six seconds */
    uint64_t t[16]; uint32_t n = pin_events(0, AVR_PORTB, 5, t, 16);
    s_("    PB5 changes: "); u_(n); s_("\n");
    int ok = n >= 5; int64_t worst = 0;
    for (uint32_t i = 1; i < n; i++) {
        int64_t d = (int64_t)(t[i] - t[i - 1]) - 16000000;
        s_("    interval "); u_(i); s_(": "); u_(t[i] - t[i - 1]); s_(" cycles ("); i_(d); s_(" from 1 s)\n");
        if (d < 0) d = -d;
        if (d > worst) worst = d;
    }
    check(ok, "the LED changes at least five times in six seconds");
    check(ok && worst <= 320, "every interval is 1000 ms within 20 us (320 cycles)");
    diag_summary();
}

/* ---- T3: bare-metal blink, counted by hand -------------------------------------------------- */
static void t3_baremetal(void) {
    s_("T3  bare-metal blink (assembly; expected period 4N+5 = 4005 cycles)\n");
    const char *h[] = { BAREMETAL };
    load(h, 1, 0xDF);                                                    /* BOOTRST unprogrammed: start at 0 */
    avr_run_until(&A, 2000000);
    uint64_t t[64]; uint32_t n = pin_events(0, AVR_PORTB, 5, t, 64);
    int all = n > 10;
    for (uint32_t i = 1; i < n; i++) if (t[i] - t[i - 1] != 4005) all = 0;
    s_("    toggles seen: "); u_(n); s_(", first intervals: ");
    for (uint32_t i = 1; i < n && i < 4; i++) { u_(t[i] - t[i - 1]); s_(" "); }
    s_("\n");
    check(all, "every interval is exactly 4005 cycles");
    diag_summary();
}

/* ---- T4: Serial.print at 9600 baud ---------------------------------------------------------- */
static void t4_serial(void) {
    s_("T4  Serial.begin(9600); Serial.print(\"Hello\")\n");
    const char *h[] = { OPTIBOOT, SERIAL_HELLO };
    load(h, 2, 0xDE);
    avr_pin_external(&A, AVR_PORTD, 0, AVR_EXT_HIGH);                   /* RX idle high (the 16U2 via 1 kOhm) */
    avr_run_until(&A, 16000000ull / 5);                                  /* 200 ms */
    uint32_t ubrr = (uint32_t)(((A.data[R_UBRR0H] & 15) << 8) | A.data[R_UBRR0L]);
    int u2x = (A.data[R_UCSR0A] >> 1) & 1;
    uint32_t bitlen = (ubrr + 1) * (u2x ? 8u : 16u);
    s_("    UBRR0 = "); u_(ubrr); s_(", U2X0 = "); u_((uint64_t)u2x); s_(", bit length = "); u_(bitlen); s_(" cycles\n");
    check(ubrr == 207 && u2x == 1 && bitlen == 1664, "HardwareSerial chose UBRR0 = 207 with U2X0 = 1 (1664 cycles per bit)");
    uint8_t rx[16]; uint64_t end = 0;
    uint32_t n = host_receive(0, bitlen, rx, 16, &end);
    s_("    received: \""); for (uint32_t i = 0; i < n; i++) { char c[2] = { (char)rx[i], 0 }; s_(c); } s_("\"\n");
    check(n == 5 && rx[0] == 'H' && rx[1] == 'e' && rx[2] == 'l' && rx[3] == 'l' && rx[4] == 'o', "the line carries exactly \"Hello\"");
    /* every edge on TX must lie on the bit grid of its frame */
    /* (The first edge on PD1 is the pin becoming an output when TXEN0 is set; frames begin after it.) */
    uint64_t t[512]; uint32_t m = pin_events(0, AVR_PORTD, 1, t, 512); int grid = m > 1; uint64_t start = 0;
    for (uint32_t i = 0; i < m; i++) {
        if (level_at(AVR_PORTD, 1, t[i], 1) == 0 && (start == 0 || t[i] >= start + bitlen * 10)) start = t[i];
        if (start && (t[i] - start) % bitlen) grid = 0;
    }
    check(grid, "every transition on PD1 falls exactly on a bit boundary of its frame");
    diag_summary();
}

/* ---- T5: Optiboot ------------------------------------------------------------------------------- */
#define HOST_BIT 136u   /* the 16U2 at 16 MHz: UBRR1 = 16 with U2X1 -> 8 x 17 cycles per bit (SPEC P-313) */
static int stk(const uint8_t *cmd, int n, uint8_t *resp, uint32_t want, uint64_t timeout, uint32_t *got) {
    uint32_t mark = NEV;
    uint64_t end = host_send(A.cycles + 200, cmd, n, HOST_BIT);
    uint64_t limit = end + timeout + (uint64_t)want * HOST_BIT * 10;   /* the reply needs time on the line too */
    uint32_t k = 0;
    while (A.cycles < limit) {
        run_to(A.cycles + 2000 < limit ? A.cycles + 2000 : limit);
        k = host_receive(mark, HOST_BIT, resp, 300, 0);
        if (k >= want) break;
    }
    run_to(A.cycles + HOST_BIT * 12);                                     /* let the last frame finish */
    k = host_receive(mark, HOST_BIT, resp, 300, 0);
    *got = k;
    return k == want;
}

static void t5_optiboot(void) {
    s_("T5  Optiboot 4.4 (Arduino's shipped binary at 0x7E00, Uno fuses)\n");
    const char *h[] = { OPTIBOOT, BLINK };

    /* (a) power-on: the bootloader must hand over to the sketch at once (EXTRF not set) */
    load(h, 2, 0xDE);
    avr_run_until(&A, 16000000ull / 10);                                 /* 100 ms */
    uint64_t t[16]; uint32_t n = pin_events(0, AVR_PORTB, 5, t, 16);
    uint64_t release = 16384 + 14 + 65ull * 16000;                       /* start-up delay (SPEC 3.4) */
    s_("    (a) power-on: first PB5 change at cycle "); u_(n ? t[0] : 0); s_(", start-up delay ends at "); u_(release); s_("\n");
    check(n >= 1 && t[0] > release && t[0] < release + 16000, "after power-on the sketch starts within 1 ms of the start-up delay, without LED flashes");

    /* (b) external reset, then an upload conversation */
    load(h, 2, 0xDE);
    avr_pin_external(&A, AVR_PORTD, 0, AVR_EXT_HIGH);
    run_to(16000000ull / 2);                                             /* Blink is running */
    uint32_t mark = NEV;
    avr_reset_pin(&A, 0); run_to(A.cycles + 16000); avr_reset_pin(&A, 1); /* RESET low for 1 ms */
    uint64_t released = A.cycles;
    run_to(released + 16000000ull * 45 / 100);                           /* 450 ms: start-up and the flashes */
    n = pin_events(mark, AVR_PORTB, 5, t, 16);
    /* Optiboot first makes PB5 an output (driven low): if the sketch had left the LED on, that is one
     * change. Then six toggles. The prescaler runs freely and is not reset when Optiboot writes TCNT1, so the
     * first toggle comes after 975 to 976 prescaler periods (998400 to 999424 cycles plus a few); every later
     * toggle exactly 976 x 1024 = 999424 cycles after the one before (the loop rewrites TCNT1 within one period). */
    uint32_t first = (n == 7) ? 1 : 0;
    s_("    (b) after the reset pulse: PB5 changes during start-up: "); u_(n); s_(first ? " (the first: PB5 made an output)\n" : "\n");
    int flash_ok = (n - first) == 6;
    for (uint32_t i = first + 1; i < n; i++) {
        uint64_t d = t[i] - t[i - 1];
        s_("        toggle interval "); u_(i - first); s_(": "); u_(d); s_(" cycles\n");
        if (i == first + 1 && first) { if (d < 998400 || d > 999424 + 64) flash_ok = 0; }
        else if (d != 999424) flash_ok = 0;
    }
    check(flash_ok, "the L LED toggles six times (three flashes), 976 x 1024 = 999424 cycles apart");

    uint8_t r[300]; uint32_t got;
    static const uint8_t sync[] = { 0x30, 0x20 };
    int ok = stk(sync, 2, r, 2, 16000, &got) && r[0] == 0x14 && r[1] == 0x10;
    s_("    GET_SYNC  -> "); for (uint32_t i = 0; i < got; i++) { x_(r[i], 2); s_(" "); } s_("\n");
    check(ok, "GET_SYNC is answered 14 10 (STK_INSYNC, STK_OK)");

    static const uint8_t ver[] = { 0x41, 0x81, 0x20 };
    ok = stk(ver, 3, r, 3, 16000, &got) && r[0] == 0x14 && r[1] == 0x04 && r[2] == 0x10;
    s_("    GET_PARAMETER 0x81 -> "); for (uint32_t i = 0; i < got; i++) { x_(r[i], 2); s_(" "); } s_("\n");
    check(ok, "the major version is reported as 4");

    static const uint8_t sig[] = { 0x75, 0x20 };
    ok = stk(sig, 2, r, 5, 16000, &got) && r[0] == 0x14 && r[1] == 0x1E && r[2] == 0x95 && r[3] == 0x0F && r[4] == 0x10;
    s_("    READ_SIGN -> "); for (uint32_t i = 0; i < got; i++) { x_(r[i], 2); s_(" "); } s_("\n");
    check(ok, "READ_SIGN is answered 14 1E 95 0F 10");

    static const uint8_t prog[] = { 0x50, 0x20 };
    ok = stk(prog, 2, r, 2, 16000, &got) && r[0] == 0x14 && r[1] == 0x10;
    check(ok, "ENTER_PROGMODE is answered 14 10");

    /* write one page at byte address 0x1000 (word 0x0800), then read it back */
    static const uint8_t addr[] = { 0x55, 0x00, 0x08, 0x20 };
    ok = stk(addr, 4, r, 2, 16000, &got) && r[0] == 0x14 && r[1] == 0x10;
    check(ok, "LOAD_ADDRESS (word 0x0800) is answered 14 10");
    uint8_t page[4 + 128 + 1]; page[0] = 0x64; page[1] = 0x00; page[2] = 0x80; page[3] = 'F';
    for (int i = 0; i < 128; i++) page[4 + i] = (uint8_t)(i * 7 + 3);
    page[132] = 0x20;
    uint64_t t0 = A.cycles;
    ok = stk(page, 133, r, 2, 16000 * 30, &got) && r[0] == 0x14 && r[1] == 0x10;
    s_("    PROG_PAGE took "); u_((A.cycles - t0) / 16); s_(" us (128 bytes at 117647 baud, page erase + page write at 4.1 ms each)\n");
    check(ok, "PROG_PAGE is answered 14 10");
    int same = 1;
    for (int i = 0; i < 64; i++) if (avr_flash_word(&A, (uint16_t)(0x0800 + i)) != (uint16_t)(page[4 + 2 * i] | (page[5 + 2 * i] << 8))) same = 0;
    check(same, "the flash now holds the 128 bytes at byte address 0x1000");
    ok = stk(addr, 4, r, 2, 16000, &got);
    static const uint8_t rd[] = { 0x74, 0x00, 0x80, 'F', 0x20 };
    ok = stk(rd, 5, r, 130, 16000 * 10, &got) && r[0] == 0x14 && r[129] == 0x10;
    for (int i = 0; ok && i < 128; i++) if (r[1 + i] != page[4 + i]) ok = 0;
    check(ok, "READ_PAGE returns exactly the 128 bytes written");

    static const uint8_t leave[] = { 0x51, 0x20 };
    ok = stk(leave, 2, r, 2, 16000, &got) && r[0] == 0x14 && r[1] == 0x10;
    check(ok, "LEAVE_PROGMODE is answered 14 10");
    uint32_t mark2 = NEV;
    run_to(A.cycles + 16000000ull / 2);
    n = pin_events(mark2, AVR_PORTB, 5, t, 16);
    s_("    after leaving: MCUSR = 0x"); x_(A.data[R_MCUSR], 2); s_(" (Optiboot clears it), PB5 changes in 500 ms: "); u_(n); s_("\n");
    check(n >= 1, "the 16 ms watchdog resets the chip and the sketch runs again");
    diag_summary();

    /* (c) external reset and no traffic: the 1 s watchdog hands over to the sketch */
    load(h, 2, 0xDE);
    avr_pin_external(&A, AVR_PORTD, 0, AVR_EXT_HIGH);
    run_to(16000000ull / 2);
    avr_reset_pin(&A, 0); run_to(A.cycles + 16000); avr_reset_pin(&A, 1);
    mark = NEV;
    run_to(A.cycles + 16000000ull * 2);
    n = pin_events(mark, AVR_PORTB, 5, t, 16);
    first = (n >= 1 && n != 6 && (t[1] - t[0]) > 990000 && (t[1] - t[0]) < 1000000 && n >= 8) ? 1 : 0;
    { /* the sixth toggle after the optional first change is the last flash */
      uint32_t last_flash = first + 5, app = last_flash + 1;
      uint64_t gap = (n > app) ? t[app] - t[last_flash] : 0;
      s_("    (c) no upload: PB5 changes in 2 s: "); u_(n); s_(", the sketch's first change comes "); u_(gap / 16000); s_(" ms after the last flash\n");
      /* expected: the "1.0 s" time-out is 128K cycles of the 128 kHz watchdog oscillator = 1.024 s (DS p. 64
       * rounds it), after the last WDR (in the last flash); then the 65 ms + 16398-cycle start-up delay, and
       * the sketch's own start. Total about 1090 ms. */
      uint64_t expect = 16384000ull + 16384ull + 14ull + 65ull * 16000ull;
      check(n > app && gap > expect && gap < expect + 16000ull * 2, "after the flashes the 1.024 s watchdog hands over, and the sketch runs (about 1090 ms)");
    }
}

/* ---- T6, T7: interrupt timing and the port synchroniser ---------------------------------------- */
static void t6_t7(void) {
    s_("T6  interrupt response   T7  port synchroniser   (irq_timing.S)\n");
    const char *h[] = { IRQ_TIMING };
    load(h, 1, 0xDF);
    avr_run_until(&A, 1100000);                                          /* past the start-up delay */
    uint64_t flag_seen = 0, vector_at = 0, handler_at = 0;
    for (int i = 0; i < 4000 && !handler_at; i++) {
        uint64_t before = A.cycles;
        avr_step(&A);
        if (!flag_seen && (A.data[R_TIFR0] & 1)) flag_seen = A.cycles;
        if (flag_seen && !vector_at && A.pc == 0x0020) vector_at = A.cycles;
        else if (vector_at && !handler_at && A.pc == 0x0037) handler_at = A.cycles;
        (void)before;
    }
    s_("    TOV0 visible at cycle "); u_(flag_seen); s_(", vector reached at "); u_(vector_at); s_(", handler at "); u_(handler_at); s_("\n");
    check(vector_at - flag_seen == 4, "from the flag to the vector: 4 cycles (DS p. 25)");
    check(handler_at - vector_at == 3, "the vector's JMP takes 3 cycles");
    avr_step(&A);                                                       /* execute the handler's INC first */
    uint8_t r20_before = A.data[20];
    avr_run_until(&A, A.cycles + 256 * 100);
    uint8_t gained = (uint8_t)(A.data[20] - r20_before);               /* r20 is 8 bits: count modulo 256 */
    s_("    overflows counted in 100 x 256 cycles: "); u_(gained); s_("\n");
    check(gained == 100, "Timer0 at clk/1 overflows every 256 cycles");
    s_("    r17 (IN right after OUT) = 0x"); x_(A.data[17], 2); s_(", r18 (after one NOP) = 0x"); x_(A.data[18], 2); s_("\n");
    check((A.data[17] & 0x20) == 0, "T7: reading PINB directly after writing PORTB returns the old value");
    check((A.data[18] & 0x20) == 0x20, "T7: after one NOP the new value is seen");
    diag_summary();
}

/* ---- T8: EEPROM ---------------------------------------------------------------------------------- */
static void t8_eeprom(void) {
    s_("T8  EEPROM write and read (avr-libc)\n");
    const char *h[] = { EEPROM_RW };
    load(h, 1, 0xDF);
    while (A.state == AVR_STATE_IN_RESET) avr_step(&A);
    uint64_t start = A.cycles;                                           /* the program starts here */
    while (A.data[R_GPIOR1] != 1 && A.cycles < start + 1000000) avr_step(&A);
    uint64_t took = A.cycles - start;
    s_("    EEPROM[10] = 0x"); x_(A.eeprom[10], 2); s_(", GPIOR0 = 0x"); x_(A.data[R_GPIOR0], 2); s_(", done after "); u_(took); s_(" cycles\n");
    check(A.eeprom[10] == 0x5A && A.data[R_GPIOR0] == 0x5A, "the byte is written and read back");
    check(took >= 54400 && took < 54400 + 2000, "the write takes 3.4 ms (54400 cycles) plus the program's own few cycles");
    diag_summary();
}

/* =================================================================================================
 * Phase 1b: Timer2, ADC, analog comparator, SPI, TWI, brown-out
 * ================================================================================================= */
static void zero(void *p, uint32_t n) { uint8_t *b = p; while (n--) *b++ = 0; }
static uint16_t mem16(uint16_t a) { return (uint16_t)(A.data[a] | (A.data[a + 1] << 8)); }
static int run_until_reg(uint16_t addr, uint8_t want, uint64_t max) {
    uint64_t end = A.cycles + max;
    while (A.data[addr] != want && A.cycles < end) run_to(A.cycles + 500 < end ? A.cycles + 500 : end);
    return A.data[addr] == want;
}
static int has_diag(uint16_t code, uint32_t arg) {
    uint32_t n = avr_diag_available(&A);
    for (uint32_t i = 0; i < n; i++) { const avr_diag_entry_t *e = avr_diag_get(&A, i); if (e->code == code && e->arg == arg) return 1; }
    return 0;
}
/* the last whole PWM period of a pin: rising edge, falling edge, next rising edge */
static int pwm_measure(int port, int bit, uint64_t *period, uint64_t *high) {
    uint64_t r2 = 0, f = 0, r1 = 0; int stage = 0;
    for (uint32_t i = NEV; i-- > 0;) {
        if (EV[i].port != port || EV[i].bit != bit) continue;
        if (stage == 0 && EV[i].level) { r2 = EV[i].at; stage = 1; }
        else if (stage == 1 && !EV[i].level) { f = EV[i].at; stage = 2; }
        else if (stage == 2 && EV[i].level) { r1 = EV[i].at; stage = 3; break; }
    }
    if (stage != 3) return 0;
    *period = r2 - r1; *high = f - r1;
    return 1;
}

/* ---- T9: Timer/Counter2 ------------------------------------------------------------------------- */
static void t9_timer2(void) {
    s_("T9  Timer/Counter2 (analogWrite on pins 3 and 11; tone(8, 1000); asynchronous mode)\n");
    const char *h[] = { OPTIBOOT, PWM_PINS };
    load(h, 2, 0xDE);
    avr_run_until(&A, 16000000ull / 5);
    uint64_t p3, h3, p11, h11;
    int ok3 = pwm_measure(AVR_PORTD, 3, &p3, &h3), ok11 = pwm_measure(AVR_PORTB, 3, &p11, &h11);
    s_("    pin 3 (PD3, OC2B, value 64):  period "); u_(ok3 ? p3 : 0); s_(", high "); u_(ok3 ? h3 : 0); s_(" cycles\n");
    s_("    pin 11 (PB3, OC2A, value 191): period "); u_(ok11 ? p11 : 0); s_(", high "); u_(ok11 ? h11 : 0); s_(" cycles\n");
    check(ok3 && ok11 && p3 == 32640 && p11 == 32640, "phase-correct PWM at clk/64: period 2 x 255 x 64 = 32640 cycles (490 Hz)");
    check(ok3 && ok11 && h3 == 8192 && h11 == 24448, "high time 2 x value x 64: 8192 and 24448 cycles");
    diag_summary();

    const char *h2[] = { OPTIBOOT, TONE_1K };
    load(h2, 2, 0xDE);
    avr_run_until(&A, 16000000ull / 5);
    uint64_t t[64]; uint32_t n = pin_events(0, AVR_PORTB, 0, t, 64);
    /* the pin is toggled by the interrupt routine, which starts only when the instruction in progress has
     * finished (DS p. 25): each interval may differ from 8000 by a cycle or two, never on average */
    int all = n > 10;
    for (uint32_t i = 2; i < n; i++) if (t[i] - t[i - 1] < 8000 - 3 || t[i] - t[i - 1] > 8000 + 3) all = 0;
    if (n > 10 && t[n - 1] - t[1] != 8000ull * (n - 2) && (t[n - 1] - t[1] + 3 < 8000ull * (n - 2) || t[n - 1] - t[1] > 8000ull * (n - 2) + 3)) all = 0;
    s_("    tone: TCCR2B = 0x"); x_(A.data[R_TCCR2B], 2); s_(", OCR2A = "); u_(A.data[R_OCR2A]); s_(", PB0 changes: "); u_(n);
    s_(", intervals "); u_(n > 3 ? t[2] - t[1] : 0); s_(" "); u_(n > 3 ? t[3] - t[2] : 0); s_("\n");
    check((A.data[R_TCCR2B] & 7) == 3 && A.data[R_OCR2A] == 249, "tone() chose clk/32 and OCR2A = 249 (Timer2's own prescaler)");
    s_("    "); u_(n - 2); s_(" intervals together: "); u_(n > 2 ? t[n - 1] - t[1] : 0); s_(" cycles\n");
    check(all, "pin 8 changes every 250 x 32 = 8000 cycles (1000 Hz), give or take the interrupt's wait for an instruction");

    const char *h3_[] = { T2_ASYNC };
    load(h3_, 1, 0xDF);
    avr_run_until(&A, 1100000);
    uint8_t a1 = A.data[R_TCNT2]; avr_run_until(&A, A.cycles + 100); uint8_t a2 = A.data[R_TCNT2];
    A.data[R_GPIOR0] = 1;
    run_until_reg(R_GPIOR1, 1, 1000);
    uint8_t b1 = A.data[R_TCNT2]; avr_run_until(&A, A.cycles + 100); uint8_t b2 = A.data[R_TCNT2];
    s_("    asynchronous mode: TCNT2 moves "); u_((uint8_t)(a2 - a1)); s_(" in 100 cycles before AS2 = 1, "); u_((uint8_t)(b2 - b1)); s_(" after\n");
    check(a1 != a2 && b1 == b2 && has_diag(AVR_DIAG_INVALID_CONFIG, AVR_CFG_TIMER2_ASYNC),
          "AS2 = 1 is reported (TOSC1/TOSC2 are the crystal pins) and Timer2 gets no clock");
}

/* ---- T10: the ADC --------------------------------------------------------------------------------- */
static void t10_adc(void) {
    s_("T10 ADC (analogRead; registers; free running; auto trigger)\n");
    const char *h[] = { OPTIBOOT, ANALOG_READ };
    load(h, 2, 0xDE);
    avr_pin_voltage(&A, AVR_PORTC, 0, 2500);
    avr_pin_voltage(&A, AVR_PORTC, 1, 1000);
    avr_pin_voltage(&A, AVR_PORTC, 5, 3300);
    run_until_reg(R_GPIOR0, 1, 16000000ull / 5);
    uint16_t r0 = mem16(0x700), r1 = mem16(0x702), r5 = mem16(0x704);
    s_("    analogRead: A0 (2.500 V) = "); u_(r0); s_(", A1 (1.000 V) = "); u_(r1); s_(", A5 (3.300 V) = "); u_(r5); s_("\n");
    check(r0 == 512 && r1 == 205 && r5 == 676, "results round(V x 1024 / 5 V): 512, 205 (204.8), 676 (675.8)");
    uint64_t t[8]; uint32_t n = pin_events(0, AVR_PORTB, 5, t, 8);
    uint64_t w = n >= 2 ? t[n - 1] - t[n - 2] : 0;
    s_("    one analogRead (a normal conversion, 13 ADC clocks of 128 cycles = 1664): "); u_(w); s_(" cycles including the call\n");
    check(w >= 1664 && w <= 1664 + 128 + 120, "it lasts 1664 cycles plus waiting for the ADC clock edge and the call");
    diag_summary();

    const char *h2[] = { ADC_REGS };
    load(h2, 1, 0xDF);
    avr_pin_voltage(&A, AVR_PORTC, 0, 2500);
    avr_pin_voltage(&A, AVR_PORTC, 1, 1000);
    run_until_reg(R_GPIOR0, 1, 1200000);
    s_("    registers: ADC0 "); u_(mem16(0x700)); s_(", ADC1 "); u_(mem16(0x702)); s_(", ADC2 (floating) "); u_(mem16(0x704));
    s_(", temperature "); u_(mem16(0x706)); s_(", bandgap "); u_(mem16(0x708)); s_(", GND "); u_(mem16(0x70A));
    s_(", ADCH left-adjusted "); u_(mem16(0x70C)); s_("\n");
    s_("    first conversion took "); u_(mem16(0x70E)); s_(" cycles, the next "); u_(mem16(0x710)); s_("\n");
    check(mem16(0x700) == 512 && mem16(0x702) == 205, "ADC0 = 512, ADC1 = 205");
    check(mem16(0x704) == 205 && has_diag(AVR_DIAG_FLOATING_INPUT_READ, 0x202),
          "a floating ADC2 reads what ADC1 left on the sample-and-hold capacitor, and is reported");
    check(mem16(0x706) == 292, "temperature sensor at 25 C: 314 mV against 1.1 V = 292");
    check(mem16(0x708) == 225 && mem16(0x70A) == 0, "bandgap against AVCC: 1100 x 1024 / 5000 = 225; GND = 0");
    check(mem16(0x70C) == 128, "ADLAR = 1: ADCH = 512 >> 2 = 128");
    check(mem16(0x70E) >= 3200 && mem16(0x70E) <= 3200 + 128 + 40, "the first conversion takes 25 ADC clocks (3200 cycles) plus the edge wait");
    check(mem16(0x710) >= 1664 && mem16(0x710) <= 1664 + 128 + 40, "a normal conversion takes 13 ADC clocks (1664 cycles) plus the edge wait");
    /* free running: the moments ADIF rises */
    uint64_t f[12]; int k = 0, prev = 0;
    for (uint64_t end = A.cycles + 40000; k < 12 && A.cycles < end;) {
        avr_step(&A);
        int now = (A.data[R_ADCSRA] >> 4) & 1;
        if (now && !prev) f[k++] = A.cycles;
        prev = now;
    }
    int fr = k == 12; for (int i = 2; i < k; i++) if (f[i] - f[i - 1] < 1661 || f[i] - f[i - 1] > 1667) fr = 0;
    s_("    free running: ADIF every "); u_(k > 3 ? f[3] - f[2] : 0); s_(" cycles; 10 periods = "); u_(k == 12 ? f[11] - f[1] : 0); s_("\n");
    check(fr && f[11] - f[1] >= 16640 - 4 && f[11] - f[1] <= 16640 + 4, "free running: a conversion every 1664 cycles");

    const char *h3[] = { ADC_AUTOTRIG };
    load(h3, 1, 0xDF);
    avr_run_until(&A, 1100000);
    k = 0; prev = 0;
    for (uint64_t end = A.cycles + 120000; k < 6 && A.cycles < end;) {
        avr_step(&A);
        int now = (A.data[R_ADCSRA] >> 4) & 1;
        if (now && !prev) f[k++] = A.cycles;
        prev = now;
    }
    int at = k == 6; for (int i = 1; i < k; i++) if (f[i] - f[i - 1] < 16384 - 3 || f[i] - f[i - 1] > 16384 + 3) at = 0;
    s_("    auto trigger (Timer0 overflow at clk/64): conversions "); u_(k > 2 ? f[2] - f[1] : 0); s_(" cycles apart\n");
    check(at, "each Timer0 overflow starts one conversion: 16384 cycles apart");
}

/* ---- T11: the analog comparator -------------------------------------------------------------------- */
static void t11_acomp(void) {
    s_("T11 analog comparator (AIN0/AIN1, bandgap, ADC multiplexer, input capture)\n");
    const char *h[] = { ACOMP };
    load(h, 1, 0xDF);
    run_until_reg(R_GPIOR2, 1, 1200000);
    avr_pin_voltage(&A, AVR_PORTD, 7, 1000);
    uint64_t t = A.cycles;
    avr_pin_voltage(&A, AVR_PORTD, 6, 2000);                 /* AIN0 > AIN1: the output rises at t */
    run_to(t + 400);
    uint16_t icr = mem16(0x86), tcnt = mem16(0x84);
    uint16_t expect = (uint16_t)(tcnt - (A.cycles - (t + 2)));
    int aco1 = (A.data[R_ACSR] >> 5) & 1;
    s_("    AIN0 2.0 V, AIN1 1.0 V: ACO = "); u_((uint64_t)aco1); s_(", interrupts "); u_(A.data[R_GPIOR0]);
    s_(", ICR1 - TCNT1(t+2) = "); u_((uint16_t)(icr - expect)); s_("\n");
    check(aco1 && A.data[R_GPIOR0] == 1, "ACO = 1 and the comparator interrupt ran once");
    check((A.data[R_TIFR1] & 0x20) && (uint16_t)(icr - expect) <= 4,
          "the rising output captured TCNT1 two cycles after the change (ACIC, input capture)");
    avr_pin_voltage(&A, AVR_PORTD, 7, 2500);
    run_until_reg(R_GPIOR2, 2, 4000);
    int aco2 = (A.data[R_ACSR] >> 5) & 1;
    avr_pin_voltage(&A, AVR_PORTD, 7, 1000); run_to(A.cycles + 400);
    int bg1 = (A.data[R_ACSR] >> 5) & 1;
    avr_pin_voltage(&A, AVR_PORTD, 7, 1200);
    avr_run_until(&A, A.cycles + 3);                         /* ACO after its 2-cycle synchronisation */
    int bg2 = (A.data[R_ACSR] >> 5) & 1;
    run_until_reg(R_GPIOR2, 3, 4000);
    avr_pin_voltage(&A, AVR_PORTC, 3, 1500); run_to(A.cycles + 400);
    int m1 = (A.data[R_ACSR] >> 5) & 1;
    avr_pin_voltage(&A, AVR_PORTC, 3, 2200); run_to(A.cycles + 400);
    int m2 = (A.data[R_ACSR] >> 5) & 1;
    s_("    AIN1 2.5 V: ACO = "); u_((uint64_t)aco2); s_("; bandgap vs AIN1 1.0 V: "); u_((uint64_t)bg1); s_(", vs 1.2 V: "); u_((uint64_t)bg2);
    s_("; AIN0 2.0 V vs ADC3 1.5 V: "); u_((uint64_t)m1); s_(", vs 2.2 V: "); u_((uint64_t)m2); s_("; interrupts "); u_(A.data[R_GPIOR0]); s_("\n");
    check(!aco2 && bg1 && !bg2, "the output follows AIN0 > AIN1, and the 1.1 V bandgap replaces AIN0 with ACBG");
    check(m1 && !m2 && A.data[R_GPIOR0] == 6, "with ACME and the ADC off, ADC3 replaces AIN1; one interrupt per change");
    diag_summary();
}

/* ---- T12: SPI ------------------------------------------------------------------------------------------- */
static struct { int byte, bit, sel; uint8_t rx, got[8]; uint64_t last_edge, min_gap[8], max_gap[8]; } SD;
static const uint8_t SD_REPLY[3] = { 0x3C, 0xC3, 0x5A }, SD_MODE[3] = { 0, 0, 3 }, SD_LSB[3] = { 0, 0, 1 };
static void sd_present(uint64_t at) {
    (void)at;
    int b = SD.byte < 3 ? SD.byte : 2, i = SD.bit;
    int v = (SD_REPLY[b] >> (SD_LSB[b] ? i : 7 - i)) & 1;
    avr_pin_external(&A, AVR_PORTB, 4, v ? AVR_EXT_HIGH : AVR_EXT_LOW);
}
static void spi_device(int bit, int level, uint64_t at) {      /* an SPI slave that follows SD_MODE per byte */
    int b = SD.byte < 3 ? SD.byte : 2;
    int cpol = SD_MODE[b] >> 1, cpha = SD_MODE[b] & 1;
    if (bit == 2) {
        SD.sel = !level; SD.bit = 0; SD.rx = 0; SD.last_edge = 0;
        if (SD.sel && !cpha) sd_present(at);
        return;
    }
    if (!SD.sel) return;
    if (SD.last_edge) {
        uint64_t g = at - SD.last_edge;
        if (!SD.min_gap[b] || g < SD.min_gap[b]) SD.min_gap[b] = g;
        if (g > SD.max_gap[b]) SD.max_gap[b] = g;
    }
    SD.last_edge = at;
    int leading = level != cpol;
    int sample = cpha ? !leading : leading;
    if (sample) {
        int m = avr_pin_level(&A, AVR_PORTB, 3);
        SD.rx = (uint8_t)(SD.rx | (m << (SD_LSB[b] ? SD.bit : 7 - SD.bit)));
        if (++SD.bit == 8) { SD.got[SD.byte] = SD.rx; SD.byte++; SD.bit = 0; SD.rx = 0; SD.last_edge = 0; }
    } else if (SD.bit < 8) {
        if (cpha || SD.bit > 0 || !leading) sd_present(at);
    }
}

static void t12_spi(void) {
    s_("T12 SPI (the SPI library as master; a bare-metal slave)\n");
    const char *h[] = { OPTIBOOT, SPI_MASTER };
    load(h, 2, 0xDE);
    zero(&SD, sizeof SD);
    SPI_DEV = 1;
    run_until_reg(R_GPIOR0, 1, 16000000ull / 5);
    s_("    master sent "); for (int i = 0; i < SD.byte && i < 3; i++) { x_(SD.got[i], 2); s_(" "); }
    s_("and received "); x_(A.data[0x700], 2); s_(" "); x_(A.data[0x701], 2); s_(" "); x_(A.data[0x702], 2);
    s_("; SCK edges "); u_(SD.min_gap[0]); s_("-"); u_(SD.max_gap[0]); s_(" cycles apart at fosc/4, "); u_(SD.min_gap[2]); s_("-"); u_(SD.max_gap[2]); s_(" at fosc/16\n");
    check(SD.byte == 3 && SD.got[0] == 0xA5 && SD.got[1] == 0x0F && SD.got[2] == 0x81, "the device received A5 0F (mode 0, MSB first) and 81 (mode 3, LSB first)");
    check(A.data[0x700] == 0x3C && A.data[0x701] == 0xC3 && A.data[0x702] == 0x5A, "SPI.transfer returned the device's answers 3C C3 5A");
    check(SD.min_gap[0] == 2 && SD.max_gap[0] == 2 && SD.min_gap[2] == 8 && SD.max_gap[2] == 8, "SCK half-periods: 2 cycles at fosc/4, 8 at fosc/16");

    const char *h2[] = { SPI_SLAVE };
    load(h2, 1, 0xDF);
    avr_pin_external(&A, AVR_PORTB, 2, AVR_EXT_HIGH);
    avr_pin_external(&A, AVR_PORTB, 5, AVR_EXT_LOW);
    run_to(1100000);
    uint8_t got[2] = { 0, 0 }; const uint8_t send[2] = { 0x11, 0x22 };
    avr_pin_external(&A, AVR_PORTB, 2, AVR_EXT_LOW); run_to(A.cycles + 16);
    for (int byte = 0; byte < 2; byte++) {
        for (int i = 0; i < 8; i++) {
            avr_pin_external(&A, AVR_PORTB, 3, (send[byte] >> (7 - i)) & 1 ? AVR_EXT_HIGH : AVR_EXT_LOW);
            run_to(A.cycles + 16);
            avr_pin_external(&A, AVR_PORTB, 5, AVR_EXT_HIGH);
            got[byte] = (uint8_t)((got[byte] << 1) | avr_pin_level(&A, AVR_PORTB, 4));
            run_to(A.cycles + 16);
            avr_pin_external(&A, AVR_PORTB, 5, AVR_EXT_LOW);
        }
        run_to(A.cycles + 400);                                    /* time for the program to answer */
    }
    avr_pin_external(&A, AVR_PORTB, 2, AVR_EXT_HIGH); run_to(A.cycles + 100);
    s_("    slave: sent 11 22, got back "); x_(got[0], 2); s_(" "); x_(got[1], 2); s_("; GPIOR0 = "); x_(A.data[R_GPIOR0], 2);
    s_(", bytes "); u_(A.data[R_GPIOR1]); s_("\n");
    check(got[0] == 0x5A && got[1] == 0x12 && A.data[R_GPIOR0] == 0x22 && A.data[R_GPIOR1] == 2,
          "the slave answered 5A, then the first byte plus one; it received 11 and 22");
    diag_summary();
}

/* ---- T13, T14: TWI ------------------------------------------------------------------------------------------ */
/* An I2C slave at 0x48: acknowledges its address and data, answers reads with BE EF, and holds SCL low
 * for 2000 cycles after acknowledging the first data byte (clock stretching). */
static struct { uint8_t scl, sda, bits, byte, addr, sel, rd, tx, ack_m, stretch; uint8_t got[8]; int n; uint64_t rise[64]; int nrise; } ID;
static const uint8_t ID_REPLY[2] = { 0xBE, 0xEF };
static void id_sda(int low) { avr_pin_external(&A, AVR_PORTC, 4, low ? AVR_EXT_LOW : AVR_EXT_PULLUP); }
static void id_present(void) { id_sda(!((ID_REPLY[ID.tx & 1] >> (7 - ID.bits)) & 1)); }
static void i2c_device(uint64_t at) {
    uint8_t scl = (uint8_t)avr_pin_level(&A, AVR_PORTC, 5), sda = (uint8_t)avr_pin_level(&A, AVR_PORTC, 4);
    uint8_t oscl = ID.scl, osda = ID.sda;
    ID.scl = scl; ID.sda = sda;
    if (scl != oscl) {
        if (scl) {
            if (ID.nrise < 64) ID.rise[ID.nrise++] = at;
            if (ID.bits < 8) { ID.byte = (uint8_t)((ID.byte << 1) | sda); ID.bits++; }
            else if (ID.bits == 8) { ID.ack_m = !sda; ID.bits = 9; }
        } else {
            if (ID.bits == 8) {
                if (ID.addr) {
                    ID.sel = (ID.byte >> 1) == 0x48; ID.rd = ID.byte & 1;
                    if (ID.sel) id_sda(1);
                } else if (ID.sel && !ID.rd) {
                    if (ID.n < 8) ID.got[ID.n++] = ID.byte;
                    id_sda(1);
                    if (ID.n == 1) ID.stretch = 1;
                } else id_sda(0);
            } else if (ID.bits == 9) {
                ID.bits = 0; ID.byte = 0;
                if (ID.addr) { ID.addr = 0; if (ID.sel && ID.rd) { ID.tx = 0; id_present(); } else id_sda(0); }
                else if (ID.sel && ID.rd) { if (ID.ack_m) { ID.tx++; id_present(); } else { id_sda(0); ID.sel = 0; } }
                else id_sda(0);
                if (ID.stretch == 1) {
                    ID.stretch = 2;
                    avr_pin_external(&A, AVR_PORTC, 5, AVR_EXT_LOW);
                    later(at + 2000, AVR_PORTC, 5, AVR_EXT_PULLUP);
                }
            } else if (ID.sel && ID.rd && ID.bits >= 1 && ID.bits <= 7) id_present();
        }
    } else if (sda != osda && scl) {
        if (!sda) { ID.bits = 0; ID.byte = 0; ID.addr = 1; ID.sel = 0; }   /* START */
        else { ID.sel = 0; ID.addr = 0; ID.bits = 0; }                     /* STOP */
    }
}

static void t13_wire_master(void) {
    s_("T13 TWI master (the Wire library; a device at 0x48 that stretches SCL once)\n");
    const char *h[] = { OPTIBOOT, WIRE_MASTER };
    load(h, 2, 0xDE);
    zero(&ID, sizeof ID); ID.scl = ID.sda = 1;
    avr_pin_external(&A, AVR_PORTC, 4, AVR_EXT_PULLUP);           /* the module's pull-up resistors */
    avr_pin_external(&A, AVR_PORTC, 5, AVR_EXT_PULLUP);
    I2C_DEV = 1;
    run_until_reg(R_GPIOR0, 1, 16000000ull / 5);
    s_("    endTransmission = "); u_(A.data[0x700]); s_(", requestFrom = "); u_(A.data[0x701]); s_(", read "); x_(A.data[0x702], 2); s_(" ");
    x_(A.data[0x703], 2); s_(", to 0x50: "); u_(A.data[0x704]); s_("; device got ");
    for (int i = 0; i < ID.n; i++) { x_(ID.got[i], 2); s_(" "); }
    s_("\n    SCL rising edges "); u_(ID.nrise > 3 ? ID.rise[2] - ID.rise[1] : 0); s_(" cycles apart within the address byte\n");
    check(A.data[0x700] == 0 && ID.n == 2 && ID.got[0] == 0x11 && ID.got[1] == 0x22, "write: the device received 11 22, endTransmission() = 0");
    check(A.data[0x701] == 2 && A.data[0x702] == 0xBE && A.data[0x703] == 0xEF, "read: requestFrom() = 2, the bytes BE EF");
    check(A.data[0x704] == 2, "an absent address is not acknowledged: endTransmission() = 2");
    check(ID.nrise > 3 && ID.rise[2] - ID.rise[1] == 160, "SCL period 16 + 2 x 72 = 160 cycles (100 kHz)");
    check(ID.stretch == 2, "the master waited while the device held SCL low");
    diag_summary();
}

/* a master on the test's side, bit by bit, at about 100 kHz; it waits while a slave holds SCL low */
static uint32_t STRETCH_MAX;
static void m_line(int bit, int high) { avr_pin_external(&A, AVR_PORTC, bit, high ? AVR_EXT_PULLUP : AVR_EXT_LOW); }
static void m_wait(uint64_t n) { run_to(A.cycles + n); }
static void m_scl_high(void) {
    m_line(5, 1);
    uint64_t t0 = A.cycles;
    while (!avr_pin_level(&A, AVR_PORTC, 5) && A.cycles < t0 + 200000) m_wait(4);
    if (A.cycles - t0 > STRETCH_MAX) STRETCH_MAX = (uint32_t)(A.cycles - t0);
}
static int m_bit(int out) {
    m_line(4, out); m_wait(80);
    m_scl_high(); m_wait(40);
    int in = avr_pin_level(&A, AVR_PORTC, 4);
    m_wait(40); m_line(5, 0); m_wait(4);
    return in;
}
static int m_byte(uint8_t v) { for (int i = 7; i >= 0; i--) m_bit((v >> i) & 1); return !m_bit(1); }   /* 1 = ACK */
static uint8_t m_read(int ack) { uint8_t v = 0; for (int i = 0; i < 8; i++) v = (uint8_t)((v << 1) | m_bit(1)); m_bit(!ack); return v; }
static void m_start(void) { m_line(4, 1); m_line(5, 1); m_wait(80); m_line(4, 0); m_wait(80); m_line(5, 0); m_wait(40); }
static void m_stop(void) { m_line(4, 0); m_wait(80); m_scl_high(); m_wait(80); m_line(4, 1); m_wait(80); }

static void t14_wire_slave(void) {
    s_("T14 TWI slave (the Wire library at 0x42; the test is the master)\n");
    const char *h[] = { OPTIBOOT, WIRE_SLAVE };
    load(h, 2, 0xDE);
    avr_pin_external(&A, AVR_PORTC, 4, AVR_EXT_PULLUP);
    avr_pin_external(&A, AVR_PORTC, 5, AVR_EXT_PULLUP);
    run_to(1200000);
    STRETCH_MAX = 0;
    m_start(); int a1 = m_byte(0x84); int d1 = m_byte(0x55); int d2 = m_byte(0xAA); m_stop();
    m_wait(4000);
    m_start(); int a2 = m_byte(0x85); uint8_t r1 = m_read(1); uint8_t r2 = m_read(0); m_stop();
    m_wait(4000);
    m_start(); int a3 = m_byte(0x86); m_stop();
    m_wait(1000);
    s_("    write to 0x42: ACKs "); u_((uint64_t)a1); u_((uint64_t)d1); u_((uint64_t)d2); s_(", received "); x_(A.data[0x700], 2); s_(" ");
    x_(A.data[0x701], 2); s_(" (count "); u_(A.data[R_GPIOR0]); s_("); read: ACK "); u_((uint64_t)a2); s_(", bytes "); x_(r1, 2); s_(" "); x_(r2, 2);
    s_("; address 0x43 ACK "); u_((uint64_t)a3); s_("; longest SCL hold by the slave "); u_(STRETCH_MAX); s_(" cycles\n");
    check(a1 && d1 && d2 && A.data[R_GPIOR0] == 2 && A.data[0x700] == 0x55 && A.data[0x701] == 0xAA, "onReceive() got 55 AA; address and data acknowledged");
    check(a2 && r1 == 0x99 && r2 == 0x98 && A.data[R_GPIOR1] == 1, "onRequest() answered 99 98");
    check(!a3, "another address (0x43) is not acknowledged");
    check(STRETCH_MAX > 0, "the slave held SCL low while its interrupt routine ran (TWINT set)");
    diag_summary();
}

/* ---- T15: supply, brown-out and power-on reset -------------------------------------------------------------- */
static void t15_bod(void) {
    s_("T15 brown-out detector (BODLEVEL 2.7 V) and power-on reset\n");
    const char *h[] = { BOD_TEST };
    load(h, 1, 0xDF);
    run_to(1200000);
    uint8_t m0 = A.data[R_GPIOR0];
    avr_set_supply(&A, 2600); run_to(A.cycles + 16); avr_set_supply(&A, 5000);  /* a 1 us dip: shorter than tBOD */
    run_to(A.cycles + 1000);
    int short_ok = A.state == AVR_STATE_RUNNING && A.data[R_GPIOR0] == m0;
    avr_set_supply(&A, 2700); run_to(A.cycles + 1000);                           /* inside the hysteresis band */
    int hyst_ok = A.state == AVR_STATE_RUNNING;
    avr_set_supply(&A, 5000);
    avr_set_supply(&A, 2600); run_to(A.cycles + 160);                            /* 10 us: a brown-out */
    int in_reset = A.state == AVR_STATE_IN_RESET;
    run_to(A.cycles + 1000);
    NEV = 0;                                                     /* the event record filled long ago: start afresh */
    uint32_t mark = 0;
    uint64_t t_up = A.cycles;
    avr_set_supply(&A, 5000);
    run_to(t_up + 1200000);
    uint64_t t[4]; uint32_t n = pin_events(mark, AVR_PORTB, 5, t, 4);
    uint8_t m1 = A.data[R_GPIOR0];
    avr_set_supply(&A, 0); run_to(A.cycles + 1000);
    avr_set_supply(&A, 5000); run_to(A.cycles + 1200000);
    uint8_t m2 = A.data[R_GPIOR0];
    s_("    MCUSR at start 0x"); x_(m0, 2); s_("; 1 us dip: "); s_(short_ok ? "no reset" : "RESET"); s_("; 2.70 V: "); s_(hyst_ok ? "no reset" : "RESET");
    s_("; 10 us at 2.60 V: "); s_(in_reset ? "reset" : "no reset"); s_(", MCUSR 0x"); x_(m1, 2); s_(", running again "); u_(n ? t[0] - t_up : 0);
    s_(" cycles after VCC rose; after 0 V: MCUSR 0x"); x_(m2, 2); s_("\n");
    check(m0 == 0x01 && short_ok && hyst_ok, "a dip shorter than 2 us and a level inside the 50 mV hysteresis do not reset");
    check(in_reset && m1 == 0x04, "10 us below VBOT- resets the chip; BORF is set");
    check(n && t[0] - t_up >= 1056398 && t[0] - t_up <= 1056398 + 20, "it restarts 16K CK + 14 CK + 65 ms (1056398 cycles) after VCC rises above VBOT+");
    check(m2 == 0x01, "after the supply has been off, a power-on reset (PORF)");
    check(has_diag(AVR_DIAG_OUT_OF_SPEC, AVR_SPEC_VCC_FOR_16MHZ), "below 3.78 V the 16 MHz clock is outside the safe operating area, and that is reported");
}

/* ---- entry points ------------------------------------------------------------------------------- */
#ifdef __wasm__
__attribute__((export_name("run_all")))
#endif
uint32_t run_all(void) {
    OUTN = 0; PASSES = FAILS = 0;
    t2_blink(); t3_baremetal(); t4_serial(); t5_optiboot(); t6_t7(); t8_eeprom();
    t9_timer2(); t10_adc(); t11_acomp(); t12_spi(); t13_wire_master(); t14_wire_slave(); t15_bod();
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
