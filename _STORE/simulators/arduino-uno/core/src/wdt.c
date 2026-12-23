/*
 * wdt.c — the Watchdog Timer (DS §11.8, pp. 60-64).
 *
 * Time-outs (DS p. 64, Table 11-2, typical at VCC = 5 V): 2K cycles of the 128 kHz watchdog oscillator
 * = 16 ms, doubling with each step of WDP3:0 up to 1024K = 8.0 s. Timed here from the 16 MHz source
 * clock as 16 ms x 2^WDP.
 * Modes (Table 11-1): WDE = 0, WDIE = 0 stopped; WDIE only: interrupt; WDE only: reset;
 * both: interrupt first, and if the interrupt has not been executed by the next time-out, reset (DS p. 64).
 * Changing WDP, or clearing WDE, needs the timed sequence: WDCE and WDE written to one together, then
 * the new value with WDCE = 0 within four cycles (DS p. 60). WDRF in MCUSR forces WDE to one (DS p. 64).
 */
#include "avr_internal.h"

static uint64_t timeout_ticks(const avr_t *avr) {
    uint8_t v = avr->data[R_WDTCSR];
    unsigned wdp = (unsigned)((v & 7) | ((v >> 2) & 8));
    if (wdp > 9) wdp = 9;                                 /* 1010-1111 are reserved */
    return MS_TO_TICKS(16) << wdp;
}

static bool enabled(const avr_t *avr) { return (avr->data[R_WDTCSR] & 0x48) != 0; }   /* WDE or WDIE */

void wdt_reset(avr_t *avr) {
    avr->wdt_start_tick = avr->ticks;
    avr->wdt_running = enabled(avr);
}

void wdt_wdr(avr_t *avr) { avr->wdt_start_tick = avr->ticks; }   /* WDR restarts the count */

void wdt_write(avr_t *avr, uint8_t v) {
    uint8_t old = avr->data[R_WDTCSR], nv = old;
    if (v & 0x80) nv &= (uint8_t)~0x80;                   /* WDIF: write one to clear */
    nv = (uint8_t)((nv & ~0x40) | (v & 0x40));            /* WDIE: free to change */
    bool window = avr->cycles < avr->wdce_until && (old & 0x10);
    if ((v & 0x18) == 0x18) {                             /* step 1: WDCE and WDE together */
        nv |= 0x18;
        avr->wdce_until = avr->write_at + 4;
    } else if (window && !(v & 0x10)) {                   /* step 2: new WDE and WDP, WDCE = 0 */
        nv = (uint8_t)((nv & ~0x3F) | (v & 0x2F));
        avr->wdce_until = 0;
    } else if (v & 0x08) {
        nv |= 0x08;                                        /* WDE may always be set */
    }
    if (avr->data[R_MCUSR] & 0x08) nv |= 0x08;            /* WDRF overrides WDE */
    if (!GETBIT(avr->fuse_high, 4)) nv |= 0x08;           /* WDTON programmed */
    avr->data[R_WDTCSR] = nv;
    bool run = enabled(avr);
    if (run && !avr->wdt_running) avr->wdt_start_tick = avr->ticks;
    avr->wdt_running = run;
}

void wdt_tick(avr_t *avr) {
    uint8_t *w = &avr->data[R_WDTCSR];
    if ((*w & 0x10) && avr->cycles >= avr->wdce_until) *w &= (uint8_t)~0x10;   /* WDCE clears after 4 cycles */
    if (!avr->wdt_running) return;
    uint64_t t = timeout_ticks(avr);
    while (avr->wdt_running && avr->ticks >= avr->wdt_start_tick + t) {
        avr->wdt_start_tick += t;
        bool wde = (*w & 0x08) != 0, wdie = (*w & 0x40) != 0;
        if (wdie && !(wde && (*w & 0x80))) {
            *w |= 0x80;                                    /* WDIF */
        } else if (wde) {
            avr_system_reset_now(avr, AVR_RESET_WATCHDOG); /* sets WDRF; WDE is then forced on */
            return;
        }
    }
}

uint64_t wdt_next_event_tick(const avr_t *avr) {
    if (!avr->wdt_running) return UINT64_MAX;
    return avr->wdt_start_tick + timeout_ticks(avr);
}
