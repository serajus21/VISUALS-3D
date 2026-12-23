/*
 * bench.c — speed of the core: Optiboot + Arduino Blink for 60 simulated seconds.
 * Blink's delay() polls micros() in a loop, so the CPU never sleeps: every one of the 960,000,000 cycles
 * is executed, none is skipped. The host measures the wall-clock time (native: clock_gettime; wasm: Node).
 */
#if !defined(__wasm__)
#define _POSIX_C_SOURCE 199309L   /* for clock_gettime under strict -std=c2x */
#endif
#include "../core/include/avr.h"
#include "programs_hex.h"

static avr_t A;
static uint32_t len_(const char *s) { uint32_t n = 0; while (s[n]) n++; return n; }

#ifdef __wasm__
__attribute__((export_name("bench")))
#endif
uint64_t bench(uint32_t seconds) {
    avr_init(&A);
    avr_load_hex(&A, OPTIBOOT, len_(OPTIBOOT));
    avr_load_hex(&A, BLINK, len_(BLINK));
    return avr_run_until(&A, 16000000ull * seconds);
}

#ifndef __wasm__
#include <stdio.h>
#include <time.h>
int main(void) {
    struct timespec a, b;
    clock_gettime(CLOCK_MONOTONIC, &a);
    uint64_t c = bench(60);
    clock_gettime(CLOCK_MONOTONIC, &b);
    double s = (double)(b.tv_sec - a.tv_sec) + (double)(b.tv_nsec - a.tv_nsec) / 1e9;
    printf("native: %llu cycles in %.2f s = %.1f simulated MHz (%.2f x real time)\n",
           (unsigned long long)c, s, (double)c / s / 1e6, (double)c / s / 16e6);
    return 0;
}
#endif
