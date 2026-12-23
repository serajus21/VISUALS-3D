/*
 * timer0.c — 8-bit Timer/Counter0 with PWM (DS §15) and the prescaler shared with Timer/Counter1 (DS §17).
 *
 * Timing model, from DS pp. 110-112 (Figures 15-8 to 15-11): at each timer clock edge,
 *   1. the compare unit looks at the count as it is *before* the edge: if TCNT0 == OCR0x, OCF0x is set
 *      (so the flag rises on the edge at which the counter leaves the compare value, Figure 15-10);
 *   2. the counter then moves to its next value; TOV0 rises on the edge that leaves MAX for BOTTOM
 *      in normal, CTC and fast-PWM mode 3, leaves TOP in mode 7, and reaches BOTTOM in phase-correct modes
 *      (DS p. 115, Table 15-8).
 * A timer clock edge "at cycle c" is the end of system-clock cycle c; its results are visible from c+1.
 * The prescaler is a free-running count of system-clock cycles since presc_base; with division N, edges
 * fall at the ends of cycles c where (c + 1 - presc_base) is a multiple of N (DS §17).
 */
#include "avr_internal.h"

static inline unsigned wgm(const avr_t *avr) {
    return (unsigned)((avr->data[R_TCCR0A] & 3) | ((avr->data[R_TCCR0B] >> 1) & 4));
}
static inline bool pwm_mode(unsigned m) { return m == 1 || m == 3 || m == 5 || m == 7; }
static inline uint8_t top_of(const avr_t *avr, unsigned m) { return (m == 2 || m == 5 || m == 7) ? avr->t0.ocra : 0xFF; }

void timer0_reset(avr_t *avr) {
    avr_memset(&avr->t0, 0, sizeof avr->t0);
    avr->t0.dir = 1;
    avr->presc_base = avr->cycles;
}

/* Is the OC0A/OC0B output connected to its pin, and at what level? (DS pp. 113-115, Tables 15-2 to 15-7) */
int timer0_oc_connected(const avr_t *avr, int ch, int *level) {
    unsigned com = ch == 0 ? (avr->data[R_TCCR0A] >> 6) & 3 : (avr->data[R_TCCR0A] >> 4) & 3;
    unsigned m = wgm(avr);
    if (com == 0) return 0;
    if (com == 1 && pwm_mode(m)) {
        /* toggle mode exists in PWM only for OC0A with WGM02 = 1; otherwise "normal port operation" / reserved */
        if (!(ch == 0 && (m == 5 || m == 7))) return 0;
    }
    *level = ch == 0 ? avr->t0.oca : avr->t0.ocb;
    return 1;
}

static void set_output(avr_t *avr, int ch, int v, uint64_t at) {
    uint8_t *o = ch == 0 ? &avr->t0.oca : &avr->t0.ocb;
    if (*o == (uint8_t)v) return;
    *o = (uint8_t)v;
    int dummy;
    if (timer0_oc_connected(avr, ch, &dummy)) gpio_update(avr, AVR_PORTD, at);
}

/* The action of COM0x1:0 on a compare match (or forced compare), for the current mode. */
static void compare_action(avr_t *avr, int ch, unsigned m, uint64_t at) {
    unsigned com = ch == 0 ? (avr->data[R_TCCR0A] >> 6) & 3 : (avr->data[R_TCCR0A] >> 4) & 3;
    uint8_t cur = ch == 0 ? avr->t0.oca : avr->t0.ocb;
    if (com == 0) return;
    if (!pwm_mode(m)) {                                   /* Table 15-2 / 15-5: toggle, clear, set */
        set_output(avr, ch, com == 1 ? !cur : com == 3, at);
    } else if (m == 3 || m == 7) {                        /* fast PWM: Table 15-3 / 15-6 */
        if (com == 1) { if (ch == 0 && m == 7) set_output(avr, ch, !cur, at); }
        else set_output(avr, ch, com == 3, at);           /* 2: clear on match; 3: set on match */
    } else {                                              /* phase correct: Table 15-4 / 15-7 */
        if (com == 1) { if (ch == 0 && m == 5) set_output(avr, ch, !cur, at); }
        else {
            bool up = avr->t0.dir > 0;
            set_output(avr, ch, (com == 2) ? !up : up, at); /* 2: clear up-counting, set down-counting */
        }
    }
}

/* What fast PWM does at BOTTOM: the opposite of the compare action (non-inverting sets, inverting clears). */
static void bottom_action(avr_t *avr, int ch, uint64_t at) {
    unsigned com = ch == 0 ? (avr->data[R_TCCR0A] >> 6) & 3 : (avr->data[R_TCCR0A] >> 4) & 3;
    if (com == 2) set_output(avr, ch, 1, at);
    else if (com == 3) set_output(avr, ch, 0, at);
}

/* One timer clock edge at the end of cycle c. */
static void clock_edge(avr_t *avr, uint64_t c) {
    unsigned m = wgm(avr);
    uint8_t t = avr->data[R_TCNT0];
    uint8_t top = top_of(avr, m);
    uint64_t at = c + 1;

    if (!avr->t0.block_compare) {
        if (t == avr->t0.ocra) { avr->data[R_TIFR0] |= 0x02; compare_action(avr, 0, m, at); }
        if (t == avr->t0.ocrb) { avr->data[R_TIFR0] |= 0x04; compare_action(avr, 1, m, at); }
    }
    avr->t0.block_compare = false;

    switch (m) {
    case 0:                                                /* normal */
        if (t == 0xFF) avr->data[R_TIFR0] |= 0x01;
        t++;
        break;
    case 2:                                                /* CTC: cleared after TOP = OCR0A */
        if (t == top) t = 0;
        else { if (t == 0xFF) avr->data[R_TIFR0] |= 0x01; t++; }
        break;
    case 3: case 7:                                        /* fast PWM */
        if (t == top) {
            t = 0;
            avr->data[R_TIFR0] |= 0x01;                    /* mode 3: at MAX (= TOP); mode 7: at TOP */
            avr->t0.ocra = avr->data[R_OCR0A];             /* double buffer: updated at BOTTOM */
            avr->t0.ocrb = avr->data[R_OCR0B];
            bottom_action(avr, 0, at);
            bottom_action(avr, 1, at);
        } else t++;
        break;
    case 1: case 5:                                        /* phase correct: up to TOP, down to BOTTOM */
        if (avr->t0.dir > 0) {
            if (t >= top) { avr->t0.dir = -1; t--; }
            else {
                t++;
                if (t == top) { avr->t0.ocra = avr->data[R_OCR0A]; avr->t0.ocrb = avr->data[R_OCR0B]; } /* update at TOP */
            }
        } else {
            if (t == 0) { avr->t0.dir = 1; t++; }
            else { t--; if (t == 0) avr->data[R_TIFR0] |= 0x01; }   /* TOV0 when BOTTOM is reached */
        }
        break;
    default:                                               /* 4 and 6 are reserved: counts like normal */
        t++;
        break;
    }
    avr->data[R_TCNT0] = t;
}

static uint32_t divider(const avr_t *avr) {
    static const uint32_t d[8] = { 0, 1, 8, 64, 256, 1024, 0, 0 };
    return d[avr->data[R_TCCR0B] & 7];
}

void timer0_tick(avr_t *avr, uint64_t from, uint64_t to) {
    if (GETBIT(avr->data[R_GTCCR], 7) && GETBIT(avr->data[R_GTCCR], 0)) {   /* TSM + PSRSYNC: held in reset */
        avr->presc_base = to;
        return;
    }
    uint32_t n = divider(avr);
    if (!n) return;                                        /* stopped, or clocked from T0 */
    avr_timer0_t *t = &avr->t0;
    if (t->edge_n == n && t->edge_base == avr->presc_base && to <= t->next_edge) return;   /* no edge yet */
    /* first cycle c >= from with (c + 1 - base) % n == 0 */
    uint64_t rel = (from + 1 - avr->presc_base) % n;
    uint64_t c = from + (rel ? n - rel : 0);
    for (; c < to; c += n) clock_edge(avr, c);
    t->next_edge = c; t->edge_n = n; t->edge_base = avr->presc_base;
}

uint64_t timer0_next_event(const avr_t *avr) {
    uint32_t n = divider(avr);
    if (!n) return UINT64_MAX;
    uint64_t from = avr->cycles;
    uint64_t rel = (from + 1 - avr->presc_base) % n;
    return from + (rel ? n - rel : 0) + 1;
}

void timer0_t0_pin(avr_t *avr, int level) {
    unsigned cs = avr->data[R_TCCR0B] & 7;
    /* CS = 6: falling edge on T0; 7: rising edge (DS p. 117). The synchroniser's delay is not modelled here. */
    if ((cs == 6 && !level) || (cs == 7 && level)) clock_edge(avr, avr->cycles);
    avr->t0.t0_pin_last = (uint8_t)level;
}

void timer0_write(avr_t *avr, uint16_t a, uint8_t v) {
    unsigned m;
    switch (a) {
    case R_GTCCR:
        avr->data[a] = (uint8_t)(v & 0x83);
        if ((v & 0x01) && !(v & 0x80)) {                   /* PSRSYNC without TSM: reset, then cleared by hardware */
            avr->presc_base = avr->write_at;
            avr->data[a] &= (uint8_t)~0x01;
        }
        if (v & 0x02) avr->data[a] &= (uint8_t)~0x02;      /* PSRASY: Timer2, not modelled in Phase 1 */
        return;
    case R_TCCR0A:
        avr->data[a] = (uint8_t)(v & 0xF3);
        gpio_update(avr, AVR_PORTD, avr->write_at);        /* COM bits may connect or free a pin */
        return;
    case R_TCCR0B:
        m = (unsigned)((avr->data[R_TCCR0A] & 3) | ((v >> 1) & 4));
        if (!pwm_mode(m)) {                                /* FOC0A/B: strobes, only in non-PWM modes (DS p. 116) */
            if (v & 0x80) compare_action(avr, 0, m, avr->write_at);
            if (v & 0x40) compare_action(avr, 1, m, avr->write_at);
        }
        avr->data[a] = (uint8_t)(v & 0x0F);                /* FOC bits always read as zero */
        gpio_update(avr, AVR_PORTD, avr->write_at);
        return;
    case R_TCNT0:
        avr->data[a] = v;
        avr->t0.block_compare = true;                      /* DS p. 105 */
        return;
    case R_OCR0A: case R_OCR0B:
        avr->data[a] = v;
        if (!pwm_mode(wgm(avr))) {                         /* non-PWM: no double buffering */
            if (a == R_OCR0A) avr->t0.ocra = v; else avr->t0.ocrb = v;
        }
        return;
    case R_TIMSK0:
        avr->data[a] = (uint8_t)(v & 0x07);
        return;
    }
}
