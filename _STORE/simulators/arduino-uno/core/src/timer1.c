/*
 * timer1.c — 16-bit Timer/Counter1 with PWM and input capture (DS §16).
 *
 * Moved from Phase 1b into Phase 1: Optiboot times its LED flashes with Timer1's overflow flag
 * (optiboot.c, flash_led: TCNT1 = -(F_CPU/(1024*16)); ... while(!(TIFR1 & _BV(TOV1)));), so uploads need it.
 *
 * Same timing model as Timer0 (DS pp. 133-139): at each timer clock edge the compare units look at the count
 * before the edge, then the counter moves. TOP and the moment OCR1x is updated come from DS pp. 141-142,
 * Table 16-4. When ICR1 or OCR1A defines TOP, ICF1 or OCF1A is set as the counter reaches TOP (DS p. 145).
 * 16-bit access (DS p. 122): writes go high byte first into the shared TEMP register, and the low-byte write
 * transfers both at once; a low-byte read of TCNT1 or ICR1 copies the high byte into TEMP for the following
 * high-byte read. "Reading the OCR1A/B 16-bit registers does not involve using the temporary register."
 * Input capture (DS p. 125-127): an edge on ICP1 (PB0) chosen by ICES1 copies TCNT1 into ICR1 and sets
 * ICF1; disabled while ICR1 defines TOP. The noise canceller (ICNC1) adds four cycles of delay (not modelled
 * in Phase 1; the capture happens at the edge).
 */
#include "avr_internal.h"

enum { R_TCNT1L = 0x84, R_TCNT1H, R_ICR1L, R_ICR1H, R_OCR1AL, R_OCR1AH, R_OCR1BL, R_OCR1BH };

static inline unsigned wgm1(const avr_t *avr) {
    return (unsigned)((avr->data[R_TCCR1A] & 3) | ((avr->data[R_TCCR1B] >> 1) & 0x0C));
}
static inline uint16_t get16(const avr_t *avr, uint16_t lo) { return (uint16_t)(avr->data[lo] | (avr->data[lo + 1] << 8)); }
static inline void set16(avr_t *avr, uint16_t lo, uint16_t v) { avr->data[lo] = (uint8_t)v; avr->data[lo + 1] = (uint8_t)(v >> 8); }

/* Classification of the 16 modes (Table 16-4). */
static inline bool is_fast(unsigned m)  { return m == 5 || m == 6 || m == 7 || m == 14 || m == 15; }
static inline bool is_pc(unsigned m)    { return m == 1 || m == 2 || m == 3 || m == 10 || m == 11; }   /* phase correct */
static inline bool is_pfc(unsigned m)   { return m == 8 || m == 9; }                                     /* phase and frequency correct */
static inline bool is_pwm(unsigned m)   { return is_fast(m) || is_pc(m) || is_pfc(m); }
static inline bool top_icr(unsigned m)  { return m == 8 || m == 10 || m == 12 || m == 14; }
static uint16_t top1(const avr_t *avr, unsigned m) {
    switch (m) {
    case 1: case 5: return 0x00FF;
    case 2: case 6: return 0x01FF;
    case 3: case 7: return 0x03FF;
    case 4: case 9: case 11: case 15: return avr->t1.ocra;
    case 8: case 10: case 12: case 14: return get16(avr, R_ICR1L);
    default: return 0xFFFF;
    }
}

void timer1_reset(avr_t *avr) {
    avr_memset(&avr->t1, 0, sizeof avr->t1);
    avr->t1.dir = 1;
}

int timer1_oc_connected(const avr_t *avr, int ch, int *level) {
    unsigned com = ch == 0 ? (avr->data[R_TCCR1A] >> 6) & 3 : (avr->data[R_TCCR1A] >> 4) & 3;
    unsigned m = wgm1(avr);
    if (com == 0) return 0;
    if (com == 1 && is_pwm(m)) {
        /* toggle exists in PWM only for OC1A in modes 9, 11, 14, 15 (Tables 16-2 to 16-3) */
        if (!(ch == 0 && (m == 9 || m == 11 || m == 14 || m == 15))) return 0;
    }
    *level = ch == 0 ? avr->t1.oca : avr->t1.ocb;
    return 1;
}

static void set_out1(avr_t *avr, int ch, int v, uint64_t at) {
    uint8_t *o = ch == 0 ? &avr->t1.oca : &avr->t1.ocb;
    if (*o == (uint8_t)v) return;
    *o = (uint8_t)v;
    int dummy;
    if (timer1_oc_connected(avr, ch, &dummy)) gpio_update(avr, AVR_PORTB, at);
}

static void compare_action1(avr_t *avr, int ch, unsigned m, uint64_t at) {
    unsigned com = ch == 0 ? (avr->data[R_TCCR1A] >> 6) & 3 : (avr->data[R_TCCR1A] >> 4) & 3;
    uint8_t cur = ch == 0 ? avr->t1.oca : avr->t1.ocb;
    if (com == 0) return;
    if (!is_pwm(m)) { set_out1(avr, ch, com == 1 ? !cur : com == 3, at); return; }
    if (com == 1) { if (ch == 0 && (m == 9 || m == 11 || m == 14 || m == 15)) set_out1(avr, ch, !cur, at); return; }
    if (is_fast(m)) set_out1(avr, ch, com == 3, at);
    else { bool up = avr->t1.dir > 0; set_out1(avr, ch, com == 2 ? !up : up, at); }
}

static void bottom_action1(avr_t *avr, int ch, uint64_t at) {   /* fast PWM at BOTTOM */
    unsigned com = ch == 0 ? (avr->data[R_TCCR1A] >> 6) & 3 : (avr->data[R_TCCR1A] >> 4) & 3;
    if (com == 2) set_out1(avr, ch, 1, at);
    else if (com == 3) set_out1(avr, ch, 0, at);
}

static void update_ocr(avr_t *avr) { avr->t1.ocra = get16(avr, R_OCR1AL); avr->t1.ocrb = get16(avr, R_OCR1BL); }

static void clock_edge1(avr_t *avr, uint64_t c) {
    unsigned m = wgm1(avr);
    uint16_t t = get16(avr, R_TCNT1L);
    uint16_t top = top1(avr, m);
    uint64_t at = c + 1;

    if (!avr->t1.block_compare) {
        if (t == avr->t1.ocra) { avr->data[R_TIFR1] |= 0x02; compare_action1(avr, 0, m, at); }
        if (t == avr->t1.ocrb) { avr->data[R_TIFR1] |= 0x04; compare_action1(avr, 1, m, at); }
    }
    avr->t1.block_compare = false;

    if (m == 0 || m == 13) {                                   /* normal (13 reserved: counts like normal) */
        if (t == 0xFFFF) avr->data[R_TIFR1] |= 0x01;
        t++;
    } else if (m == 4 || m == 12) {                            /* CTC */
        if (t == top) { t = 0; if (m == 12) avr->data[R_TIFR1] |= 0x20; }   /* ICF1 at TOP when ICR1 is TOP */
        else { if (t == 0xFFFF) avr->data[R_TIFR1] |= 0x01; t++; }
    } else if (is_fast(m)) {
        if (t == top) {
            t = 0;
            avr->data[R_TIFR1] |= 0x01;                        /* TOV1 at TOP */
            if (top_icr(m)) avr->data[R_TIFR1] |= 0x20;
            update_ocr(avr);                                   /* OCR1x updated at BOTTOM */
            bottom_action1(avr, 0, at); bottom_action1(avr, 1, at);
        } else t++;
    } else {                                                   /* phase correct, phase and frequency correct */
        if (avr->t1.dir > 0) {
            if (t >= top) { avr->t1.dir = -1; t--; }
            else {
                t++;
                if (t == top) {
                    if (top_icr(m)) avr->data[R_TIFR1] |= 0x20;
                    if (is_pc(m)) update_ocr(avr);             /* phase correct: OCR1x updated at TOP */
                }
            }
        } else {
            if (t == 0) { avr->t1.dir = 1; t++; }
            else {
                t--;
                if (t == 0) {
                    avr->data[R_TIFR1] |= 0x01;                /* TOV1 at BOTTOM */
                    if (is_pfc(m)) update_ocr(avr);            /* phase and frequency correct: at BOTTOM */
                }
            }
        }
    }
    set16(avr, R_TCNT1L, t);
}

static uint32_t divider1(const avr_t *avr) {
    static const uint32_t d[8] = { 0, 1, 8, 64, 256, 1024, 0, 0 };
    return d[avr->data[R_TCCR1B] & 7];
}

void timer1_tick(avr_t *avr, uint64_t from, uint64_t to) {
    if (GETBIT(avr->data[R_GTCCR], 7) && GETBIT(avr->data[R_GTCCR], 0)) return;   /* prescaler held (TSM) */
    uint32_t n = divider1(avr);
    if (!n) return;
    avr_timer1_t *t = &avr->t1;
    if (t->edge_n == n && t->edge_base == avr->presc_base && to <= t->next_edge) return;   /* no edge yet */
    uint64_t rel = (from + 1 - avr->presc_base) % n;
    uint64_t c = from + (rel ? n - rel : 0);
    for (; c < to; c += n) clock_edge1(avr, c);
    t->next_edge = c; t->edge_n = n; t->edge_base = avr->presc_base;
}

uint64_t timer1_next_event(const avr_t *avr) {
    uint32_t n = divider1(avr);
    if (!n) return UINT64_MAX;
    uint64_t from = avr->cycles, rel = (from + 1 - avr->presc_base) % n;
    return from + (rel ? n - rel : 0) + 1;
}

void timer1_t1_pin(avr_t *avr, int level) {                  /* T1 = PD5: external clock (CS = 6, 7) */
    unsigned cs = avr->data[R_TCCR1B] & 7;
    if ((cs == 6 && !level) || (cs == 7 && level)) clock_edge1(avr, avr->cycles);
}

static void capture_input(avr_t *avr, int level) {
    if (top_icr(wgm1(avr))) return;                            /* capture disabled while ICR1 is TOP */
    bool rising = GETBIT(avr->data[R_TCCR1B], 6);
    if ((rising && level) || (!rising && !level)) {
        set16(avr, R_ICR1L, get16(avr, R_TCNT1L));
        avr->data[R_TIFR1] |= 0x20;
    }
}

/* The capture input is ICP1 (PB0), or the analog comparator's output when ACIC is set (DS p. 245,
 * Figure 16-3 on p. 127). */
void timer1_icp_pin(avr_t *avr, int level) {                   /* ICP1 = PB0 */
    if (!GETBIT(avr->data[R_ACSR], 2)) capture_input(avr, level);
}
void timer1_icp_comparator(avr_t *avr, int level) {
    if (GETBIT(avr->data[R_ACSR], 2)) capture_input(avr, level);
}

uint8_t timer1_read(avr_t *avr, uint16_t a) {
    switch (a) {
    case R_TCNT1L: avr->t1.temp = avr->data[R_TCNT1H]; return avr->data[R_TCNT1L];
    case R_ICR1L:  avr->t1.temp = avr->data[R_ICR1H];  return avr->data[R_ICR1L];
    case R_TCNT1H: case R_ICR1H: return avr->t1.temp;
    default: return avr->data[a];                              /* OCR1A/B: read directly (DS p. 122) */
    }
}

void timer1_write(avr_t *avr, uint16_t a, uint8_t v) {
    unsigned m;
    switch (a) {
    case R_TCCR1A: avr->data[a] = (uint8_t)(v & 0xF3); gpio_update(avr, AVR_PORTB, avr->write_at); return;
    case R_TCCR1B: avr->data[a] = (uint8_t)(v & 0xDF); gpio_update(avr, AVR_PORTB, avr->write_at); return;
    case R_TCCR1C:
        m = wgm1(avr);
        if (!is_pwm(m)) {                                      /* FOC1A/B: strobes in non-PWM modes */
            if (v & 0x80) compare_action1(avr, 0, m, avr->write_at);
            if (v & 0x40) compare_action1(avr, 1, m, avr->write_at);
        }
        avr->data[a] = 0;
        return;
    case R_TCNT1H: case R_ICR1H: case R_OCR1AH: case R_OCR1BH:
        avr->t1.temp = v;                                      /* high byte waits in TEMP */
        return;
    case R_TCNT1L:
        avr->data[R_TCNT1L] = v; avr->data[R_TCNT1H] = avr->t1.temp;
        avr->t1.block_compare = true;
        return;
    case R_ICR1L:
        avr->data[R_ICR1L] = v; avr->data[R_ICR1H] = avr->t1.temp;
        return;
    case R_OCR1AL: case R_OCR1BL:
        avr->data[a] = v; avr->data[a + 1] = avr->t1.temp;
        if (!is_pwm(wgm1(avr))) update_ocr(avr);               /* no double buffering outside PWM */
        return;
    case R_TIMSK1: avr->data[a] = (uint8_t)(v & 0x27); return;
    }
}
