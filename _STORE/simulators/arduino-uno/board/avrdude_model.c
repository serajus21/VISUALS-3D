/*
 * avrdude_model.c — see avrdude_model.h. Every step cites the avrdude 6.3 function it follows.
 *
 * Simplifications (D36): a reply of STK_NOSYNC (0x15) ends the upload instead of starting avrdude's
 * re-synchronisation loop (Optiboot never sends NOSYNC: it answers a bad command terminator by not
 * answering at all, P-308); only the flash is written (the IDE's -D -U flash:w).
 */
#include "avrdude_model.h"

#define MS(x)        ((uint64_t)(x) * 16000u)
#define RECV_TIMEOUT MS(5000)          /* ser_posix.c: serial_recv_timeout = 5000 ms */
#define DRAIN_TIME   MS(250)           /* ser_posix.c: serial_drain, 250 ms in all (Linux's select counts down) */
#define INSYNC 0x14
#define OK_    0x10
#define NOSYNC 0x15
#define EOP    0x20
#define PAGE   128u
#define WAITING 1000

/* ---- a few text helpers (no C library here) ------------------------------------------------------ */
static void put(avrdude_t *a, const char *s) { while (*s && a->log_len < AVRDUDE_LOG - 1) a->log[a->log_len++] = *s++; a->log[a->log_len] = 0; }
static void put_dec(avrdude_t *a, uint32_t v) { char b[12]; int n = 0; do { b[n++] = (char)('0' + v % 10); v /= 10; } while (v); while (n) { char c[2] = { b[--n], 0 }; put(a, c); } }
static void put_hex(avrdude_t *a, uint32_t v, int digits) {
    static const char H[] = "0123456789abcdef"; char c[2] = { 0, 0 };
    for (int i = digits - 1; i >= 0; i--) { c[0] = H[(v >> (4 * i)) & 15]; put(a, c); }
}
static void put_fixed(avrdude_t *a, uint32_t milli, int places) {   /* milli-units with 1 or 3 decimals */
    put_dec(a, milli / 1000); put(a, ".");
    uint32_t f = milli % 1000;
    if (places == 1) put_dec(a, (f + 50) / 100 % 10);
    else { put_dec(a, f / 100); put_dec(a, f / 10 % 10); put_dec(a, f % 10); }
}

/* ---- protothread machinery ------------------------------------------------------------------------- */
#define PT_BEGIN(lcv)        switch (lcv) { case 0:
#define PT_END(lcv)          } lcv = -1;
#define PT_WAIT(lcv, cond)   do { lcv = __LINE__; /* fallthrough */ case __LINE__: if (!(cond)) return WAITING; } while (0)
#define PT_CALL(lcv, expr)   do { a->sub_lc = 0; lcv = __LINE__; /* fallthrough */ case __LINE__: { int r_ = (expr); if (r_ == WAITING) return WAITING; a->rc = r_; } } while (0)

static inline uint64_t now(const avrdude_t *a) { return uno_cycles(a->uno); }
static void send(avrdude_t *a, const uint8_t *d, uint32_t n) { uno_host_write(a->uno, d, n); }
static void take(avrdude_t *a) { a->got += uno_host_read(a->uno, a->in + a->got, a->want - a->got); }
static void discard(avrdude_t *a) { uint8_t junk[64]; while (uno_host_read(a->uno, junk, sizeof junk)) ; }

/* One STK500 exchange: send out[0..out_n), then INSYNC, `want - 2` data bytes, OK (stk500_cmd and the
 * pattern repeated in stk500_getparm, _loadaddr, _paged_write, _paged_load). Returns 0, or -1 when the
 * board did not answer within serial_recv's 5 s, or -2 on a protocol error. */
static int xfer(avrdude_t *a, uint32_t data_n) {
    PT_BEGIN(a->sub_lc)
    send(a, a->out, a->out_n);
    a->want = 1; a->got = 0; a->until = now(a) + RECV_TIMEOUT;
    PT_WAIT(a->sub_lc, (take(a), a->got == a->want) || now(a) >= a->until);
    if (a->got < 1) { put(a, "avrdude: stk500_recv(): programmer is not responding\n"); return -1; }
    if (a->in[0] == NOSYNC) { put(a, "avrdude: programmer not in sync, resp=0x15\n"); return -2; }
    if (a->in[0] != INSYNC) {
        put(a, "avrdude: (a) protocol error, expect=0x14, resp=0x"); put_hex(a, a->in[0], 2); put(a, "\n");
        return -2;
    }
    a->want = data_n + 1; a->got = 0; a->until = now(a) + RECV_TIMEOUT;
    PT_WAIT(a->sub_lc, (take(a), a->got == a->want) || now(a) >= a->until);
    if (a->got < a->want) { put(a, "avrdude: stk500_recv(): programmer is not responding\n"); return -1; }
    if (a->in[data_n] != OK_) {
        put(a, "avrdude: (b) protocol error, expect=0x10, resp=0x"); put_hex(a, a->in[data_n], 2); put(a, "\n");
        return -2;
    }
    PT_END(a->sub_lc)
    return 0;
}

/* stk500_getsync(): send GET_SYNC and drain twice "to get rid of line noise", then up to 10 attempts */
static int getsync(avrdude_t *a) {
    static const uint8_t sync[2] = { 0x30, EOP };
    PT_BEGIN(a->sub_lc)
    send(a, sync, 2); a->until = now(a) + DRAIN_TIME;
    PT_WAIT(a->sub_lc, (discard(a), now(a) >= a->until));
    send(a, sync, 2); a->until = now(a) + DRAIN_TIME;
    PT_WAIT(a->sub_lc, (discard(a), now(a) >= a->until));
    for (a->attempt = 0; a->attempt < 10; a->attempt++) {
        send(a, sync, 2);
        a->want = 1; a->got = 0; a->in[0] = 0; a->until = now(a) + RECV_TIMEOUT;
        PT_WAIT(a->sub_lc, (take(a), a->got == 1) || now(a) >= a->until);
        if (a->got == 1 && a->in[0] == INSYNC) break;
        if (a->got == 0) put(a, "avrdude: stk500_recv(): programmer is not responding\n");
        put(a, "avrdude: stk500_getsync() attempt "); put_dec(a, (uint32_t)a->attempt + 1);
        put(a, " of 10: not in sync: resp=0x"); put_hex(a, a->in[0], 2); put(a, "\n");
        a->progress = (uint32_t)(a->attempt + 1) * 100;
    }
    if (a->attempt == 10) {
        a->until = now(a) + DRAIN_TIME;
        PT_WAIT(a->sub_lc, (discard(a), now(a) >= a->until));
        return -1;
    }
    a->want = 1; a->got = 0; a->until = now(a) + RECV_TIMEOUT;
    PT_WAIT(a->sub_lc, (take(a), a->got == 1) || now(a) >= a->until);
    if (a->got < 1) { put(a, "avrdude: stk500_recv(): programmer is not responding\n"); return -1; }
    if (a->in[0] != OK_) {
        put(a, "avrdude: stk500_getsync(): can't communicate with device: resp=0x"); put_hex(a, a->in[0], 2); put(a, "\n");
        return -1;
    }
    PT_END(a->sub_lc)
    return 0;
}

static void cmd(avrdude_t *a, const uint8_t *d, uint32_t n) { for (uint32_t i = 0; i < n; i++) a->out[i] = d[i]; a->out_n = n; }
static void getparm_cmd(avrdude_t *a, uint8_t parm) { uint8_t c[3] = { 0x41, parm, EOP }; cmd(a, c, 3); }
static void loadaddr_cmd(avrdude_t *a, uint32_t byte_addr) {
    uint32_t w = byte_addr / 2;                                      /* STK500 addresses flash in words */
    uint8_t c[4] = { 0x55, (uint8_t)(w & 0xFF), (uint8_t)(w >> 8), EOP }; cmd(a, c, 4);
}

/* stk500_display() and stk500_print_parms1(), for -v: the parameters in the order avrdude asks for them */
static const uint8_t DISPLAY_PARMS[9] = { 0x80, 0x81, 0x82, 0x98, 0x84, 0x85, 0x86, 0x87, 0x89 };

/* stk500_initialize() for the ATmega328P, as avrdude.conf describes it: SET_DEVICE, then
 * SET_DEVICE_EXT with 4 extended parameters (Optiboot reports software version 4.4 > 1.10) */
static const uint8_t SET_DEVICE[22] = { 0x42, 0x86, 0x00, 0x00, 0x01, 0x01, 0x01, 0x01, 0x03, 0xFF, 0xFF, 0xFF, 0xFF,
                                        0x00, 0x80, 0x04, 0x00, 0x00, 0x00, 0x80, 0x00, EOP };
static const uint8_t SET_DEVICE_EXT[7] = { 0x45, 0x05, 0x04, 0xD7, 0xC2, 0x00, EOP };

static void fail(avrdude_t *a) {
    uno_host_close(a->uno);                                          /* arduino_close(): DTR off, close */
    a->status = AVRDUDE_FAILED; a->finished = now(a);
    put(a, "\navrdude done.  Thank you.\n\n");
}

static int run(avrdude_t *a) {
    PT_BEGIN(a->lc)
    a->started = now(a);
    if (a->verbose) {
        put(a, "avrdude: Version 6.3 (the simulator's model of it)\n");
        put(a, "         Using Port                    : /dev/ttyACM0\n");
        put(a, "         Using Programmer              : arduino\n");
        put(a, "         Overriding Baud Rate          : 115200\n");
        put(a, "         AVR Part                      : ATmega328P\n");
    }
    if (!a->uno->link) {                                              /* no port: no cable, or the board cannot enumerate */
        put(a, "avrdude: ser_open(): can't open device \"/dev/ttyACM0\": No such file or directory\n");
        a->status = AVRDUDE_FAILED; a->finished = now(a);
        return 0;
    }
    /* arduino_open(): open (the system raises DTR), 115200 baud, DTR off, 250 ms, DTR on, 50 ms, drain */
    a->phase = PHASE_CONNECT;
    uno_host_open(a->uno, 115200);
    uno_host_set_dtr(a->uno, false);
    a->until = now(a) + MS(250);
    PT_WAIT(a->lc, now(a) >= a->until);
    uno_host_set_dtr(a->uno, true);
    a->until = now(a) + MS(50);
    PT_WAIT(a->lc, now(a) >= a->until);
    a->until = now(a) + DRAIN_TIME;
    PT_WAIT(a->lc, (discard(a), now(a) >= a->until));
    a->phase = PHASE_SYNC;
    PT_CALL(a->lc, getsync(a));
    if (a->rc < 0) { fail(a); return 0; }

    a->phase = PHASE_INIT;
    if (a->verbose) {
        for (a->parm_i = 0; a->parm_i < 9; a->parm_i++) {
            getparm_cmd(a, DISPLAY_PARMS[a->parm_i]);
            PT_CALL(a->lc, xfer(a, 1));
            if (a->rc < 0) { fail(a); return 0; }
            a->out[40 + a->parm_i] = a->in[0];                       /* keep the answers for the printout */
        }
        put(a, "         Programmer Type : Arduino\n         Description     : Arduino\n");
        put(a, "         Hardware Version: "); put_dec(a, a->out[40]); put(a, "\n");
        put(a, "         Firmware Version: "); put_dec(a, a->out[41]); put(a, "."); put_dec(a, a->out[42]); put(a, "\n");
        put(a, "         Vtarget         : "); put_fixed(a, a->out[44] * 100u, 1); put(a, " V\n");
        put(a, "         Varef           : "); put_fixed(a, a->out[45] * 100u, 1); put(a, " V\n");
        {   /* STK500_XTAL / 2 / prescale / (cmatch + 1), as stk500_print_parms1 computes it */
            static const uint32_t ps[8] = { 0, 1, 8, 32, 64, 128, 256, 1024 };
            uint32_t p = ps[a->out[46] & 7], f = p ? 3686400u / p / (a->out[47] + 1u) : 0;
            put(a, "         Oscillator      : ");
            if (!p) put(a, "Off\n");
            else if (f >= 1000000) { put_fixed(a, f / 1000, 3); put(a, " MHz\n"); }
            else if (f >= 1000) { put_fixed(a, f, 3); put(a, " kHz\n"); }
            else { put_dec(a, f); put(a, " Hz\n"); }
            put(a, "         SCK period      : ");                       /* duration x 8e6 / 7372800 + 0.05 */
            put_fixed(a, (uint32_t)((uint64_t)a->out[48] * 8000000000ull / 7372800u + 50), 1); put(a, " us\n\n");
        }
    }
    getparm_cmd(a, 0x81); PT_CALL(a->lc, xfer(a, 1)); if (a->rc < 0) { fail(a); return 0; } a->maj = a->in[0];
    getparm_cmd(a, 0x82); PT_CALL(a->lc, xfer(a, 1)); if (a->rc < 0) { fail(a); return 0; } a->min = a->in[0];
    cmd(a, SET_DEVICE, 22);     PT_CALL(a->lc, xfer(a, 0)); if (a->rc < 0) { fail(a); return 0; }
    cmd(a, SET_DEVICE_EXT, 7);  PT_CALL(a->lc, xfer(a, 0)); if (a->rc < 0) { fail(a); return 0; }
    { static const uint8_t pe[2] = { 0x50, EOP }; cmd(a, pe, 2); }
    PT_CALL(a->lc, xfer(a, 0)); if (a->rc < 0) { fail(a); return 0; }
    if (a->verbose) put(a, "avrdude: AVR device initialized and ready to accept instructions\n\n");

    /* arduino_read_sig_bytes() */
    { static const uint8_t rs[2] = { 0x75, EOP }; cmd(a, rs, 2); }
    PT_CALL(a->lc, xfer(a, 3)); if (a->rc < 0) { fail(a); return 0; }
    if (a->verbose) {
        put(a, "avrdude: Device signature = 0x"); put_hex(a, a->in[0], 2); put_hex(a, a->in[1], 2); put_hex(a, a->in[2], 2);
        put(a, (a->in[0] == 0x1E && a->in[1] == 0x95 && a->in[2] == 0x0F) ? " (probably m328p)\n" : "\n");
    }
    if (!(a->in[0] == 0x1E && a->in[1] == 0x95 && a->in[2] == 0x0F)) {
        put(a, "avrdude: Expected signature for ATmega328P is 1E 95 0F\n         Double check chip, or use -F to override this check.\n");
        fail(a); return 0;
    }

    /* stk500_paged_write(): LOAD_ADDRESS and PROG_PAGE for every page of the image */
    a->phase = PHASE_WRITE;
    if (a->verbose) { put(a, "avrdude: reading input file \"sketch.hex\"\navrdude: writing flash ("); put_dec(a, a->size); put(a, " bytes):\n"); }
    for (a->addr = 0; a->addr < a->size; a->addr += PAGE) {
        loadaddr_cmd(a, a->addr);
        PT_CALL(a->lc, xfer(a, 0)); if (a->rc < 0) { fail(a); return 0; }
        a->out[0] = 0x64; a->out[1] = 0x00; a->out[2] = PAGE; a->out[3] = 'F';
        for (uint32_t i = 0; i < PAGE; i++) a->out[4 + i] = a->addr + i < a->size ? a->image[a->addr + i] : 0xFF;
        a->out[4 + PAGE] = EOP; a->out_n = 5 + PAGE;
        PT_CALL(a->lc, xfer(a, 0)); if (a->rc < 0) { fail(a); return 0; }
        a->progress = (a->addr + PAGE) * 1000u / ((a->size + PAGE - 1) / PAGE * PAGE);
    }
    if (a->verbose) { put(a, "avrdude: "); put_dec(a, a->size); put(a, " bytes of flash written\n"); }

    /* stk500_paged_load() and the comparison in avr_verify() */
    if (a->verify) {
        a->phase = PHASE_VERIFY; a->progress = 0;
        if (a->verbose) put(a, "avrdude: verifying flash memory against sketch.hex:\navrdude: reading on-chip flash data:\n");
        for (a->addr = 0; a->addr < a->size; a->addr += PAGE) {
            loadaddr_cmd(a, a->addr);
            PT_CALL(a->lc, xfer(a, 0)); if (a->rc < 0) { fail(a); return 0; }
            { uint8_t rp[5] = { 0x74, 0x00, PAGE, 'F', EOP }; cmd(a, rp, 5); }
            PT_CALL(a->lc, xfer(a, PAGE)); if (a->rc < 0) { fail(a); return 0; }
            for (uint32_t i = 0; i < PAGE && a->addr + i < a->size; i++)
                if (a->in[i] != a->image[a->addr + i]) {
                    put(a, "avrdude: verification error, first mismatch at byte 0x"); put_hex(a, a->addr + i, 4);
                    put(a, "\n         0x"); put_hex(a, a->in[i], 2); put(a, " != 0x"); put_hex(a, a->image[a->addr + i], 2);
                    put(a, "\navrdude: verification error; content mismatch\n");
                    fail(a); return 0;
                }
            a->progress = (a->addr + PAGE) * 1000u / ((a->size + PAGE - 1) / PAGE * PAGE);
        }
        if (a->verbose) { put(a, "avrdude: verifying ...\navrdude: "); put_dec(a, a->size); put(a, " bytes of flash verified\n"); }
    }

    /* stk500_disable(): LEAVE_PROGMODE; then arduino_close() */
    { static const uint8_t lp[2] = { 0x51, EOP }; cmd(a, lp, 2); }
    PT_CALL(a->lc, xfer(a, 0)); if (a->rc < 0) { fail(a); return 0; }
    uno_host_close(a->uno);
    if (a->verbose) put(a, "\navrdude done.  Thank you.\n\n");
    a->phase = PHASE_DONE; a->status = AVRDUDE_OK; a->finished = now(a);
    PT_END(a->lc)
    return 0;
}

void avrdude_start(avrdude_t *a, uno_t *u, const uint8_t *image, uint32_t size, bool verbose, bool verify) {
    uint8_t *p = (uint8_t *)a;
    for (uint32_t i = 0; i < sizeof *a; i++) p[i] = 0;
    a->uno = u; a->image = image; a->size = size; a->verbose = verbose; a->verify = verify;
    a->status = AVRDUDE_RUNNING;
}

uint64_t avrdude_poll(avrdude_t *a) {
    if (a->status != AVRDUDE_RUNNING) return 0;
    if (run(a) != WAITING || a->status != AVRDUDE_RUNNING) return 0;
    /* waiting: for a time, or for bytes, which can only arrive at a USB frame boundary */
    uint64_t f = uno_next_usb_frame(a->uno);
    return a->until < f ? a->until : f;
}

avrdude_status_t avrdude_run(avrdude_t *a) {
    for (;;) {
        uint64_t t = avrdude_poll(a);
        if (a->status != AVRDUDE_RUNNING) return a->status;
        if (t <= uno_cycles(a->uno)) t = uno_cycles(a->uno) + 1;
        uno_run_until(a->uno, t);
    }
}

/* ---- Intel HEX ------------------------------------------------------------------------------------- */
static int hexv(char c) { return c >= '0' && c <= '9' ? c - '0' : c >= 'A' && c <= 'F' ? c - 'A' + 10 : c >= 'a' && c <= 'f' ? c - 'a' + 10 : -1; }
uint32_t hex_to_image(const char *t, uint32_t len, uint8_t *img, uint32_t cap) {
    for (uint32_t i = 0; i < cap; i++) img[i] = 0xFF;
    uint32_t size = 0, base = 0, i = 0;
    while (i < len) {
        while (i < len && t[i] != ':') i++;
        if (i >= len) break;
        i++;
        uint8_t rec[300]; uint32_t n = 0; uint8_t sum = 0;
        while (i + 1 < len && hexv(t[i]) >= 0 && hexv(t[i + 1]) >= 0 && n < sizeof rec) {
            rec[n] = (uint8_t)(hexv(t[i]) * 16 + hexv(t[i + 1])); sum = (uint8_t)(sum + rec[n]); n++; i += 2;
        }
        if (n < 5 || sum != 0 || n != (uint32_t)rec[0] + 5) return 0;   /* bad record or checksum */
        uint32_t addr = base + ((uint32_t)rec[1] << 8 | rec[2]);
        if (rec[3] == 0x00) {
            for (uint32_t k = 0; k < rec[0]; k++) {
                if (addr + k >= cap) return 0;
                img[addr + k] = rec[4 + k];
                if (addr + k + 1 > size) size = addr + k + 1;
            }
        } else if (rec[3] == 0x01) break;
        else if (rec[3] == 0x02) base = ((uint32_t)rec[4] << 8 | rec[5]) << 4;
        else if (rec[3] == 0x04) base = ((uint32_t)rec[4] << 8 | rec[5]) << 16;
    }
    return size;
}
