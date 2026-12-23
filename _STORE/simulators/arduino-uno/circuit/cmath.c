/*
 * cmath.c — the few functions the solver needs, without the C library, so that the native and WebAssembly builds
 * compute bit-for-bit the same numbers. Accuracy: relative error near 1e-15 over the ranges used.
 */
#include "circuit.h"

#define LN2 0.69314718055994530942

double c_exp(double x) {
    if (x > 700.0) x = 700.0;                  /* the solver limits junction voltages long before this */
    if (x < -700.0) return 0.0;
    /* x = k ln2 + r, |r| <= ln2/2; e^r by its series; then scale by 2^k */
    int k = (int)(x / LN2 + (x >= 0 ? 0.5 : -0.5));
    double r = x - k * LN2, term = 1.0, sum = 1.0;
    for (int i = 1; i < 22; i++) { term *= r / i; sum += term; }
    double s = 1.0;
    if (k > 0) for (int i = 0; i < k; i++) s *= 2.0; else for (int i = 0; i < -k; i++) s *= 0.5;
    return sum * s;
}

double c_log(double y) {
    if (y <= 0.0) return -1e300;
    int k = 0;
    while (y > 1.4142135623730951) { y *= 0.5; k++; }
    while (y < 0.7071067811865476) { y *= 2.0; k--; }
    /* ln y = 2 atanh((y-1)/(y+1)) */
    double t = (y - 1.0) / (y + 1.0), t2 = t * t, term = t, sum = 0.0;
    for (int i = 1; i < 60; i += 2) { sum += term / i; term *= t2; }
    return 2.0 * sum + k * LN2;
}

double c_sqrt(double x) {
    if (x <= 0.0) return 0.0;
    double g = x > 1.0 ? x : 1.0;
    for (int i = 0; i < 200; i++) {
        double n = 0.5 * (g + x / g);
        if (n == g) break;
        g = n;
    }
    return g;
}

double c_tanh(double x) {
    if (x > 20.0) return 1.0;
    if (x < -20.0) return -1.0;
    double e = c_exp(2.0 * x);
    return (e - 1.0) / (e + 1.0);
}
