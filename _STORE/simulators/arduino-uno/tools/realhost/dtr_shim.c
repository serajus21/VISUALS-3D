/*
 * dtr_shim.c — lets an unmodified program (avrdude) toggle DTR on a pseudo-terminal.
 *
 * A pseudo-terminal has no modem lines: ioctl(TIOCMSET) on it fails, so the simulated board could never see
 * avrdude's DTR pulse. Loaded with LD_PRELOAD, this library watches the program open the port named in
 * UNO_PORT, and reports to the board bridge (pty_uno), through the FIFO named in UNO_CTL, what a real
 * serial port would do with the lines:
 *   OPEN   when the port is opened (Linux raises DTR and RTS on open),
 *   DTR n  for TIOCMSET / TIOCMBIS / TIOCMBIC,
 *   BAUD n when the program sets the speed with tcsetattr,
 *   CLOSE  when the port is closed (HUPCL drops DTR).
 * Everything else passes to the C library unchanged. Linux only; a test tool, not part of the simulator.
 *
 * Build: gcc -shared -fPIC -O2 -o dtr_shim.so dtr_shim.c -ldl
 */
#define _GNU_SOURCE
#include <dlfcn.h>
#include <fcntl.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <termios.h>
#include <unistd.h>

static int port_fd = -1;
static int modem = 0;

static void report(const char *fmt, int v) {
    const char *path = getenv("UNO_CTL");
    if (!path) return;
    int (*real_open)(const char *, int, ...) = dlsym(RTLD_NEXT, "open");
    int fd = real_open(path, O_WRONLY | O_NONBLOCK);
    if (fd < 0) return;
    char line[64];
    int n = snprintf(line, sizeof line, fmt, v);
    if (write(fd, line, (size_t)n) < 0) { /* the bridge is gone: nothing to do */ }
    close(fd);
}

static int is_port(const char *path) {
    const char *p = getenv("UNO_PORT");
    if (!p) return 0;
    char a[4096], b[4096];
    if (!realpath(path, a) || !realpath(p, b)) return strcmp(path, p) == 0;
    return strcmp(a, b) == 0;
}

static int opened(const char *path, int fd) {
    if (fd >= 0 && is_port(path)) { port_fd = fd; modem = TIOCM_DTR | TIOCM_RTS; report("OPEN %d\n", 1); }
    return fd;
}

int open(const char *path, int flags, ...) {
    int (*real)(const char *, int, ...) = dlsym(RTLD_NEXT, "open");
    mode_t mode = 0;
    if (flags & O_CREAT) { va_list ap; va_start(ap, flags); mode = (mode_t)va_arg(ap, int); va_end(ap); }
    return opened(path, real(path, flags, mode));
}
int open64(const char *path, int flags, ...) {
    int (*real)(const char *, int, ...) = dlsym(RTLD_NEXT, "open64");
    mode_t mode = 0;
    if (flags & O_CREAT) { va_list ap; va_start(ap, flags); mode = (mode_t)va_arg(ap, int); va_end(ap); }
    return opened(path, real(path, flags, mode));
}

int ioctl(int fd, unsigned long req, ...) {
    va_list ap; va_start(ap, req); void *arg = va_arg(ap, void *); va_end(ap);
    int (*real)(int, unsigned long, ...) = dlsym(RTLD_NEXT, "ioctl");
    if (fd == port_fd && (req == TIOCMGET || req == TIOCMSET || req == TIOCMBIS || req == TIOCMBIC)) {
        int old = modem;
        if (req == TIOCMGET) { *(int *)arg = modem; return 0; }
        if (req == TIOCMSET) modem = *(int *)arg;
        if (req == TIOCMBIS) modem |= *(int *)arg;
        if (req == TIOCMBIC) modem &= ~*(int *)arg;
        if ((old ^ modem) & TIOCM_DTR) report("DTR %d\n", (modem & TIOCM_DTR) ? 1 : 0);
        return 0;
    }
    return real(fd, req, arg);
}

int tcsetattr(int fd, int act, const struct termios *t) {
    int (*real)(int, int, const struct termios *) = dlsym(RTLD_NEXT, "tcsetattr");
    if (fd == port_fd) {
        static const struct { speed_t s; int b; } map[] = {
            { B300, 300 }, { B1200, 1200 }, { B2400, 2400 }, { B4800, 4800 }, { B9600, 9600 }, { B19200, 19200 },
            { B38400, 38400 }, { B57600, 57600 }, { B115200, 115200 }, { B230400, 230400 } };
        speed_t s = cfgetospeed(t);
        for (unsigned i = 0; i < sizeof map / sizeof map[0]; i++) if (map[i].s == s) report("BAUD %d\n", map[i].b);
    }
    return real(fd, act, t);
}

int close(int fd) {
    int (*real)(int) = dlsym(RTLD_NEXT, "close");
    if (fd == port_fd && fd >= 0) { port_fd = -1; report("CLOSE %d\n", 0); }
    return real(fd);
}
