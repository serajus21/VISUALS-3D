/*
 * timer8.c — the two 8-bit Timer/Counters: Timer/Counter0 (DS §15) and Timer/Counter2 (DS §18).
 *
 * The two are built alike. Their registers have the same layout (compare DS p. 116 with p. 163), the
 * same eight waveform modes (Table 15-8, Table 18-8) and the same compare-output actions (Tables 15-2 to
 * 15-7 and 18-2 to 18-7). They differ in four things, which the table T8 below records:
 *   1. their registers and output pins: OC0A = PD6, OC0B = PD5; OC2A = PB3, OC2B = PD3;
 *   2. their prescalers: Timer0 shares one with Timer1 (DS §17) and offers clk/1, 8, 64, 256, 1024 and the
 *      T0 pin; Timer2 has its own (DS §18.10, Figure 18-12) and offers clk/1, 8, 32, 64, 128, 256, 1024;
 *   3. Timer0 alone can be clocked from a pin (T0, PD4);
 *   4. Timer2 alone has an asynchronous mode (AS2 in ASSR). On the Uno it cannot work: TOSC1 and TOSC2 are
 *      the pins XTAL1 and XTAL2, which carry the 16 MHz resonator, and the timer oscillator "can only be used
 *      when the Calibrated Internal RC Oscillator is selected as system clock source" (DS p. 45). The
 *      emulator reports AS2 = 1 as an invalid configuration and gives Timer2 no clock (D22).
 *
 * Timing model, from DS pp. 110-112 (Figures 15-8 to 15-11; the same figures for Timer2, pp. 158-160): at
 * each timer clock edge,
 *   1. the compare unit looks at the count as it is *before* the edge: if TCNT == OCRx, OCFx is set
 *      (so the flag rises on the edge at which the counter leaves the compare value, Figure 15-10);
 *   2. the counter then moves to its next value; TOV rises on the edge that leaves MAX for BOTTOM
 *      in normal, CTC and fast-PWM mode 3, leaves TOP in mode 7, and reaches BOTTOM in phase-correct modes
 *      (DS p. 115, Table 15-8).
 * A timer clock edge "at cycle c" is the end of system-clock cycle c; its results are visible from c+1.
 * A prescaler is a free-running count of system-clock cycles since its base; with division N, edges
 * fall at the ends of cycles c where (c + 1 - base) is a multiple of N (DS §17, §18.10).
 */
#include "avr_internal.h"

typedef struct {
    uint8_t tccra, tccrb, tcnt, ocra, ocrb, tifr, timsk;
    uint8_t port_a, bit_a, port_b, bit_b;     /* where OCxA and OCxB come out */
    uint32_t div[8];                          /* clock select CS2:0 -> prescaler division (0 = none) */
} t8_desc_t;

static const t8_desc_t T8[2] = {
    /* Timer0: DS p. 117, Table 15-9 (CS 6 and 7: external clock on T0, handled by timer0_t0_pin) */
    { R_TCCR0A, R_TCCR0B, R_TCNT0, R_OCR0A, R_OCR0B, R_TIFR0, R_TIMSK0, AVR_PORTD, 6, AVR_PORTD, 5,
      { 0, 1, 8, 64, 256, 1024, 0, 0 } },
    /* Timer2: DS p. 165, Table 18-9 */
    { R_TCCR2A, R_TCCR2B, R_TCNT2, R_OCR2A, R_OCR2B, R_TIFR2, R_TIMSK2, AVR_PORTB, 3, AVR_PORTD, 3,
      { 0, 1, 8, 32, 64, 128, 256, 1024 } },
};

static inline avr_timer8_t *tim(avr_t *avr, int i) { return i ? &avr->t2 : &avr->t0; }
static inline const avr_timer8_t *ctim(const avr_t *avr, int i) { return i ? &avr->t2 : &avr->t0; }
static inline uint64_t *presc(avr_t *avr, int i) { return i ? &avr->presc2_base : &avr->presc_base; }

static inline unsigned wgm(const avr_t *avr, int i) {
    return (unsigned)((avr->data[T8[i].tccra] & 3) | ((avr->data[T8[i].tccrb] >> 1) & 4));
}
static inline bool pwm_mode(unsigned m) { return m == 1 || m == 3 || m == 5 || m == 7; }
static inline uint8_t top_of(const avr_t *avr, int i, unsigned m) {
    return (m == 2 || m == 5 || m == 7) ? ctim(avr, i)->ocra : 0xFF;
}

static void t8_reset(avr_t *avr, int i) {
    avr_memset(tim(avr, i), 0, sizeof(avr_timer8_t));
    tim(avr, i)->dir = 1;
    *presc(avr, i) = avr->cycles;
}

/* Is the OCxA/OCxB output connected to its pin, and at what level? (DS pp. 113-115, Tables 15-2 to 15-7;
 * DS pp. 161-163, Tables 18-2 to 18-7.) The caller checks the pin's DDR bit. */
static int t8_oc_connected(const avr_t *avr, int i, int ch, int *level) {
    uint8_t a = avr->data[T8[i].tccra];
    unsigned com = ch == 0 ? (a >> 6) & 3 : (a >> 4) & 3;
    unsigned m = wgm(avr, i);
    if (com == 0) return 0;
    if (com == 1 && pwm_mode(m)) {
        /* toggle mode exists in PWM only for OCxA with WGMx2 = 1; otherwise "normal port operation" / reserved */
        if (!(ch == 0 && (m == 5 || m == 7))) return 0;
    }
    *level = ch == 0 ? ctim(avr, i)->oca : ctim(avr, i)->ocb;
    return 1;
}

static void set_output(avr_t *avr, int i, int ch, int v, uint64_t at) {
    uint8_t *o = ch == 0 ? &tim(avr, i)->oca : &tim(avr, i)->ocb;
    if (*o == (uint8_t)v) return;
    *o = (uint8_t)v;
    int dummy;
    if (t8_oc_connected(avr, i, ch, &dummy)) gpio_update(avr, ch == 0 ? T8[i].port_a : T8[i].port_b, at);
}

/* The action of COMx1:0 on a compare match (or forced compare), for the current mode. */
static void compare_action(avr_t *avr, int i, int ch, unsigned m, uint64_t at) {
    uint8_t a = avr->data[T8[i].tccra];
    unsigned com = ch == 0 ? (a >> 6) & 3 : (a >> 4) & 3;
    uint8_t cur = ch == 0 ? tim(avr, i)->oca : tim(avr, i)->ocb;
    if (com == 0) return;
    if (!pwm_mode(m)) {                                   /* Table 15-2 / 15-5: toggle, clear, set */
        set_output(avr, i, ch, com == 1 ? !cur : com == 3, at);
    } else if (m == 3 || m == 7) {                        /* fast PWM: Table 15-3 / 15-6 */
        if (com == 1) { if (ch == 0 && m == 7) set_output(avr, i, ch, !cur, at); }
        else set_output(avr, i, ch, com == 3, at);        /* 2: clear on match; 3: set on match */
    } else {                                              /* phase correct: Table 15-4 / 15-7 */
        if (com == 1) { if (ch == 0 && m == 5) set_output(avr, i, ch, !cur, at); }
        else {
            bool up = tim(avr, i)->dir > 0;
            set_output(avr, i, ch, (com == 2) ? !up : up, at); /* 2: clear up-counting, set down-counting */
        }
    }
}

/* What fast PWM does at BOTTOM: the opposite of the compare action (non-inverting sets, inverting clears). */
static void bottom_action(avr_t *avr, int i, int ch, uint64_t at) {
    uint8_t a = avr->data[T8[i].tccra];
    unsigned com = ch == 0 ? (a >> 6) & 3 : (a >> 4) & 3;
    if (com == 2) set_output(avr, i, ch, 1, at);
    else if (com == 3) set_output(avr, i, ch, 0, at);
}

/* One timer clock edge at the end of cycle c. */
static void clock_edge(avr_t *avr, int i, uint64_t c) {
    const t8_desc_t *d = &T8[i];
    avr_timer8_t *T = tim(avr, i);
    unsigned m = wgm(avr, i);
    uint8_t t = avr->data[d->tcnt];
    uint8_t top = top_of(avr, i, m);
    uint64_t at = c + 1;

    if (!T->block_compare) {
        if (t == T->ocra) { avr->data[d->tifr] |= 0x02; compare_action(avr, i, 0, m, at); }
        if (t == T->ocrb) { avr->data[d->tifr] |= 0x04; compare_action(avr, i, 1, m, at); }
    }
    T->block_compare = false;

    switch (m) {
    case 0:                                                /* normal */
        if (t == 0xFF) avr->data[d->tifr] |= 0x01;
        t++;
        break;
    case 2:                                                /* CTC: cleared after TOP = OCRxA */
        if (t == top) t = 0;
        else { if (t == 0xFF) avr->data[d->tifr] |= 0x01; t++; }
        break;
    case 3: case 7:                                        /* fast PWM */
        if (t == top) {
            t = 0;
            avr->data[d->tifr] |= 0x01;                    /* mode 3: at MAX (= TOP); mode 7: at TOP */
            T->ocra = avr->data[d->ocra];                  /* double buffer: updated at BOTTOM */
            T->ocrb = avr->data[d->ocrb];
            bottom_action(avr, i, 0, at);
            bottom_action(avr, i, 1, at);
        } else t++;
        break;
    case 1: case 5:                                        /* phase correct: up to TOP, down to BOTTOM */
        if (T->dir > 0) {
            if (t >= top) { T->dir = -1; t--; }
            else {
                t++;
                if (t == top) { T->ocra = avr->data[d->ocra]; T->ocrb = avr->data[d->ocrb]; } /* update at TOP */
            }
        } else {
            if (t == 0) { T->dir = 1; t++; }
            else { t--; if (t == 0) avr->data[d->tifr] |= 0x01; }   /* TOV when BOTTOM is reached */
        }
        break;
    default:                                               /* 4 and 6 are reserved: counts like normal */
        t++;
        break;
    }
    avr->data[d->tcnt] = t;
}

static uint32_t divider(const avr_t *avr, int i) {
    if (i == 1 && GETBIT(avr->data[R_ASSR], 5)) return 0;  /* AS2: no clock on the Uno (D22) */
    return T8[i].div[avr->data[T8[i].tccrb] & 7];
}

static void t8_tick(avr_t *avr, int i, uint64_t from, uint64_t to) {
    /* TSM with PSRSYNC (Timer0) or PSRASY (Timer2): the prescaler is held in reset (DS p. 149, p. 168) */
    if (GETBIT(avr->data[R_GTCCR], 7) && GETBIT(avr->data[R_GTCCR], i ? 1 : 0)) {
        *presc(avr, i) = to;
        return;
    }
    uint32_t n = divider(avr, i);
    if (!n) return;                                        /* stopped, or Timer0 clocked from T0 */
    avr_timer8_t *T = tim(avr, i);
    uint64_t base = *presc(avr, i);
    if (T->edge_n == n && T->edge_base == base && to <= T->next_edge) return;   /* no edge yet */
    /* first cycle c >= from with (c + 1 - base) % n == 0 */
    uint64_t rel = (from + 1 - base) % n;
    uint64_t c = from + (rel ? n - rel : 0);
    for (; c < to; c += n) clock_edge(avr, i, c);
    T->next_edge = c; T->edge_n = n; T->edge_base = base;
}

static uint64_t t8_next_event(const avr_t *avr, int i) {
    uint32_t n = divider(avr, i);
    if (!n) return UINT64_MAX;
    uint64_t from = avr->cycles, base = i ? avr->presc2_base : avr->presc_base;
    uint64_t rel = (from + 1 - base) % n;
    return from + (rel ? n - rel : 0) + 1;
}

static void t8_write(avr_t *avr, int i, uint16_t a, uint8_t v) {
    const t8_desc_t *d = &T8[i];
    unsigned m;
    if (a == d->tccra) {
        avr->data[a] = (uint8_t)(v & 0xF3);
        gpio_update(avr, d->port_a, avr->write_at);       /* COM bits may connect or free a pin */
        if (d->port_b != d->port_a) gpio_update(avr, d->port_b, avr->write_at);
    } else if (a == d->tccrb) {
        m = (unsigned)((avr->data[d->tccra] & 3) | ((v >> 1) & 4));
        if (!pwm_mode(m)) {                                /* FOCxA/B: strobes, only in non-PWM modes (DS p. 116) */
            if (v & 0x80) compare_action(avr, i, 0, m, avr->write_at);
            if (v & 0x40) compare_action(avr, i, 1, m, avr->write_at);
        }
        avr->data[a] = (uint8_t)(v & 0x0F);                /* FOC bits always read as zero */
        gpio_update(avr, d->port_a, avr->write_at);
        if (d->port_b != d->port_a) gpio_update(avr, d->port_b, avr->write_at);
    } else if (a == d->tcnt) {
        avr->data[a] = v;
        tim(avr, i)->block_compare = true;                 /* DS p. 105 (Timer0), p. 153 (Timer2) */
    } else if (a == d->ocra || a == d->ocrb) {
        avr->data[a] = v;
        if (!pwm_mode(wgm(avr, i))) {                      /* non-PWM: no double buffering */
            if (a == d->ocra) tim(avr, i)->ocra = v; else tim(avr, i)->ocrb = v;
        }
    } else if (a == d->timsk) {
        avr->data[a] = (uint8_t)(v & 0x07);
    }
}

/* ---- Timer/Counter0 --------------------------------------------------------------------------- */
void     timer0_reset(avr_t *avr) { t8_reset(avr, 0); }
int      timer0_oc_connected(const avr_t *avr, int ch, int *level) { return t8_oc_connected(avr, 0, ch, level); }
void     timer0_tick(avr_t *avr, uint64_t from, uint64_t to) { t8_tick(avr, 0, from, to); }
uint64_t timer0_next_event(const avr_t *avr) { return t8_next_event(avr, 0); }

void timer0_t0_pin(avr_t *avr, int level) {
    unsigned cs = avr->data[R_TCCR0B] & 7;
    /* CS = 6: falling edge on T0; 7: rising edge (DS p. 117). The synchroniser's delay is not modelled here. */
    if ((cs == 6 && !level) || (cs == 7 && level)) clock_edge(avr, 0, avr->cycles);
    avr->t0.t0_pin_last = (uint8_t)level;
}

void timer0_write(avr_t *avr, uint16_t a, uint8_t v) {
    if (a == R_GTCCR) {
        /* GTCCR: TSM (bit 7), PSRASY (bit 1, Timer2's prescaler), PSRSYNC (bit 0, Timer0/1's) (DS p. 149, p. 168).
         * Without TSM, a prescaler reset happens at once and the bit is cleared by hardware. */
        avr->data[a] = (uint8_t)(v & 0x83);
        if (!(v & 0x80)) {
            if (v & 0x01) { avr->presc_base = avr->write_at;  avr->data[a] &= (uint8_t)~0x01; }
            if (v & 0x02) { avr->presc2_base = avr->write_at; avr->data[a] &= (uint8_t)~0x02; }
        }
        return;
    }
    t8_write(avr, 0, a, v);
}

/* ---- Timer/Counter2 --------------------------------------------------------------------------- */
void     timer2_reset(avr_t *avr) { t8_reset(avr, 1); }
int      timer2_oc_connected(const avr_t *avr, int ch, int *level) { return t8_oc_connected(avr, 1, ch, level); }
void     timer2_tick(avr_t *avr, uint64_t from, uint64_t to) { t8_tick(avr, 1, from, to); }
uint64_t timer2_next_event(const avr_t *avr) { return t8_next_event(avr, 1); }

void timer2_write(avr_t *avr, uint16_t a, uint8_t v) {
    if (a == R_ASSR) {
        /* EXCLK (bit 6) and AS2 (bit 5) are writable; the five update-busy flags only rise in asynchronous
         * operation (DS p. 167), which the Uno cannot use (D22). */
        avr->data[a] = (uint8_t)(v & 0x60);
        if (v & 0x20) avr_diag(avr, AVR_DIAG_INVALID_CONFIG, AVR_CFG_TIMER2_ASYNC);
        return;
    }
    t8_write(avr, 1, a, v);
}
