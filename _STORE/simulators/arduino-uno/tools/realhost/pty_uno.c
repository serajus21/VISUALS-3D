/*
 * pty_uno.c — the simulated Uno on a virtual serial port, in real time, for real host programs.
 *
 *   pty_uno PORT_LINK CTL_FIFO LOG_FILE [hex files for the 328P...]
 *
 * Creates a pseudo-terminal, links PORT_LINK to it (for example /tmp/ttyUNO), and runs the board model
 * (board/uno.c with the core) paced to the wall clock, 16 000 000 cycles per second. Bytes the host program
 * writes to the port go into the 16U2 model's USB side; bytes the 16U2 model delivers come out of the port.
 * DTR, baud rate, open and close arrive through CTL_FIFO from dtr_shim.so (LD_PRELOAD in the host program).
 * Every byte, in both directions, and every line change is logged with its simulated time to LOG_FILE.
 * Ctrl-C (or SIGTERM) ends it, after writing the 328P's flash to LOG_FILE.flash.hex for comparison.
 *
 * Linux test tool: uses the C library, unlike the simulator itself.
 */
#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <termios.h>
#include <time.h>
#include <unistd.h>
#include "../../board/uno.h"

static uno_t U;
static volatile sig_atomic_t stop;
static void on_signal(int s) { (void)s; stop = 1; }

static double now_s(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec + t.tv_nsec / 1e9; }

static int load_file(const char *path) {
    FILE *f = fopen(path, "rb");
    if (!f) { perror(path); return 0; }
    static char buf[1 << 18];
    size_t n = fread(buf, 1, sizeof buf - 1, f);
    fclose(f);
    return avr_load_hex(&U.mcu, buf, n);
}

static FILE *logf_;
static uint64_t l_last;
static int l_count;
static void pin(void *ctx, avr_t *a, int port, int bit, int level, uint64_t at) {
    (void)ctx; (void)a;
    if (port == AVR_PORTB && bit == 5) {
        if (l_count < 200) fprintf(logf_, "%12.6f L %d (%.3f ms after the previous change)\n", at / 16e6, level, (at - l_last) / 16e3);
        l_last = at; l_count++;
    }
}

int main(int argc, char **argv) {
    if (argc < 4) { fprintf(stderr, "usage: %s PORT_LINK CTL_FIFO LOG [hex...]\n", argv[0]); return 2; }
    uno_init(&U);
    for (int i = 4; i < argc; i++) if (!load_file(argv[i])) return 1;
    logf_ = fopen(argv[3], "w");
    uno_set_observer(&U, 0, pin);

    int m = posix_openpt(O_RDWR | O_NOCTTY);
    if (m < 0 || grantpt(m) || unlockpt(m)) { perror("pty"); return 1; }
    const char *slave = ptsname(m);
    int s = open(slave, O_RDWR | O_NOCTTY);              /* keep the slave open, so the master never reads EOF */
    struct termios t; tcgetattr(s, &t); cfmakeraw(&t); tcsetattr(s, TCSANOW, &t);
    unlink(argv[1]);
    if (symlink(slave, argv[1])) { perror("symlink"); return 1; }
    fcntl(m, F_SETFL, O_NONBLOCK);
    unlink(argv[2]);
    if (mkfifo(argv[2], 0600)) { perror("mkfifo"); return 1; }
    int ctl = open(argv[2], O_RDONLY | O_NONBLOCK);
    int ctl_w = open(argv[2], O_WRONLY | O_NONBLOCK);    /* keeps the FIFO from reporting EOF */
    (void)ctl_w;
    signal(SIGINT, on_signal); signal(SIGTERM, on_signal);
    fprintf(stderr, "pty_uno: %s -> %s; control %s\n", argv[1], slave, argv[2]);

    double t0 = now_s();
    char cbuf[256]; size_t cn = 0;
    bool reset_seen = false;
    while (!stop) {
        uint64_t target = (uint64_t)((now_s() - t0) * 16e6);
        /* line changes from the shim */
        ssize_t r = read(ctl, cbuf + cn, sizeof cbuf - 1 - cn);
        if (r > 0) cn += (size_t)r;
        char *nl;
        while ((nl = memchr(cbuf, '\n', cn))) {
            *nl = 0;
            char what[16]; int v = 0;
            if (sscanf(cbuf, "%15s %d", what, &v) >= 1) {
                double ts = U.mcu.cycles / 16e6;
                if (!strcmp(what, "OPEN"))  { uno_host_open(&U, U.baud ? U.baud : 9600); fprintf(logf_, "%12.6f OPEN (DTR on)\n", ts); }
                if (!strcmp(what, "CLOSE")) { uno_host_close(&U); fprintf(logf_, "%12.6f CLOSE (DTR off)\n", ts); }
                if (!strcmp(what, "DTR"))   { uno_host_set_dtr(&U, v); fprintf(logf_, "%12.6f DTR %d\n", ts, v); }
                if (!strcmp(what, "BAUD"))  { uno_host_set_baud(&U, (uint32_t)v); fprintf(logf_, "%12.6f BAUD %d\n", ts, v); }
            }
            size_t used = (size_t)(nl - cbuf) + 1;
            memmove(cbuf, cbuf + used, cn - used); cn -= used;
        }
        /* host -> board */
        uint8_t b[512];
        ssize_t n = read(m, b, sizeof b);
        if (n > 0) {
            uno_host_write(&U, b, (uint32_t)n);
            fprintf(logf_, "%12.6f H>B", U.mcu.cycles / 16e6);
            for (ssize_t i = 0; i < n; i++) fprintf(logf_, " %02X", b[i]);
            fprintf(logf_, "\n");
        }
        if (target > U.mcu.cycles) uno_run_until(&U, target);
        if (U.reset_low != reset_seen) {             /* polled, so the time is good to the loop's 0.2 ms */
            reset_seen = U.reset_low;
            fprintf(logf_, "%12.6f RESET %s\n", U.mcu.cycles / 16e6, reset_seen ? "low (the 328P is held in reset)" : "released");
        }
        /* board -> host */
        uint32_t k = uno_host_read(&U, b, sizeof b);
        if (k) {
            if (write(m, b, k) < 0 && errno != EAGAIN) perror("write");
            fprintf(logf_, "%12.6f B>H", U.mcu.cycles / 16e6);
            for (uint32_t i = 0; i < k; i++) fprintf(logf_, " %02X", b[i]);
            fprintf(logf_, "\n");
        }
        usleep(200);
    }
    /* the flash as it is now */
    char path[4200]; snprintf(path, sizeof path, "%s.flash.hex", argv[3]);
    FILE *f = fopen(path, "w");
    for (unsigned a = 0; a < 0x8000; a += 16) {
        unsigned sum = 16 + (a >> 8) + (a & 0xFF);
        fprintf(f, ":10%04X00", a);
        for (unsigned i = 0; i < 16; i += 2) {
            uint16_t w = avr_flash_word(&U.mcu, (uint16_t)((a + i) / 2));
            fprintf(f, "%02X%02X", w & 0xFF, w >> 8); sum += (w & 0xFF) + (w >> 8);
        }
        fprintf(f, "%02X\n", (unsigned)(-sum) & 0xFF);
    }
    fprintf(f, ":00000001FF\n");
    fclose(f);
    fprintf(logf_, "end at %.6f s; bytes to 328P %u, to host %u, framing errors %u\n", U.mcu.cycles / 16e6, U.bytes_to_mcu, U.bytes_to_host, U.framing_errors);
    fclose(logf_);
    unlink(argv[1]); unlink(argv[2]);
    return 0;
}
