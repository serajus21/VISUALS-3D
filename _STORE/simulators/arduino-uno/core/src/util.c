/* util.c — the two library functions the core needs, written out so it can run freestanding.
 * The compiler may also call memset/memcpy for struct copies, so those names are provided too. */
#include "avr_internal.h"

void *avr_memset(void *d, int c, size_t n) {
    unsigned char *p = (unsigned char *)d;
    while (n--) *p++ = (unsigned char)c;
    return d;
}

void *avr_memcpy(void *d, const void *s, size_t n) {
    unsigned char *p = (unsigned char *)d;
    const unsigned char *q = (const unsigned char *)s;
    while (n--) *p++ = *q++;
    return d;
}

#ifdef AVR_FREESTANDING
void *memset(void *d, int c, size_t n) { return avr_memset(d, c, n); }
void *memcpy(void *d, const void *s, size_t n) { return avr_memcpy(d, s, n); }
#endif
