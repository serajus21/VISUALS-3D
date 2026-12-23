/*
 * irq.c — interrupt sources, priorities and wake-up rules.
 *
 * Vector numbers and priorities: DS p. 74, Table 12-6 (vector 1 = RESET; a lower number wins).
 * Two kinds of source (DS p. 24): flag-type (a flag remembers the event; hardware clears it when the
 * vector is entered) and condition-type (the request lasts while the condition holds; nothing is cleared).
 * Wake-up sources per sleep mode: DS p. 48, Table 10-1.
 */
#include "avr_internal.h"

enum { KIND_FLAG = 0, KIND_COND = 1 };

typedef struct {
    uint8_t flag_reg, flag_bit;   /* where the request lives */
    uint8_t en_reg, en_bit;       /* its individual enable */
    uint8_t kind;                 /* KIND_FLAG: cleared on entry; KIND_COND: left as it is */
    uint8_t wake;                 /* sleep modes it can wake from: bit n = SM value n */
} irq_src_t;

/* Sleep-mode wake masks (SM2:0 values: 0 idle, 1 ADC noise reduction, 2 power-down,
 * 3 power-save, 6 standby, 7 extended standby). */
#define W_ALL   0xFF
#define W_IDLE  0x01
#define W_ADCNR 0x02
#define W_PD    0x04
#define W_PS    0x08
#define W_SB    0x40
#define W_ESB   0x80
#define W_ASYNC (W_IDLE | W_ADCNR | W_PD | W_PS | W_SB | W_ESB)   /* INT level, PCINT, TWI address, WDT */
/* Timer2 wakes the chip from ADC noise reduction, power-save and extended standby only when it runs
 * asynchronously (DS p. 49, note 1; p. 50), which the Uno cannot do (D22). Clocked from clkI/O, it runs in
 * idle mode only. */
#define W_T2    W_IDLE

static const irq_src_t SRC[27] = {
    [2]  = { R_EIFR,   0, R_EIMSK,  0, KIND_FLAG, W_ALL   }, /* INT0: special-cased for level mode */
    [3]  = { R_EIFR,   1, R_EIMSK,  1, KIND_FLAG, W_ALL   }, /* INT1 */
    [4]  = { R_PCIFR,  0, R_PCICR,  0, KIND_FLAG, W_ASYNC }, /* PCINT0 */
    [5]  = { R_PCIFR,  1, R_PCICR,  1, KIND_FLAG, W_ASYNC }, /* PCINT1 */
    [6]  = { R_PCIFR,  2, R_PCICR,  2, KIND_FLAG, W_ASYNC }, /* PCINT2 */
    [7]  = { R_WDTCSR, 7, R_WDTCSR, 6, KIND_FLAG, W_ASYNC }, /* WDT */
    [8]  = { R_TIFR2,  1, R_TIMSK2, 1, KIND_FLAG, W_T2    }, /* TIMER2_COMPA */
    [9]  = { R_TIFR2,  2, R_TIMSK2, 2, KIND_FLAG, W_T2    }, /* TIMER2_COMPB */
    [10] = { R_TIFR2,  0, R_TIMSK2, 0, KIND_FLAG, W_T2    }, /* TIMER2_OVF */
    [11] = { R_TIFR1,  5, R_TIMSK1, 5, KIND_FLAG, W_IDLE  }, /* TIMER1_CAPT */
    [12] = { R_TIFR1,  1, R_TIMSK1, 1, KIND_FLAG, W_IDLE  }, /* TIMER1_COMPA */
    [13] = { R_TIFR1,  2, R_TIMSK1, 2, KIND_FLAG, W_IDLE  }, /* TIMER1_COMPB */
    [14] = { R_TIFR1,  0, R_TIMSK1, 0, KIND_FLAG, W_IDLE  }, /* TIMER1_OVF */
    [15] = { R_TIFR0,  1, R_TIMSK0, 1, KIND_FLAG, W_IDLE  }, /* TIMER0_COMPA */
    [16] = { R_TIFR0,  2, R_TIMSK0, 2, KIND_FLAG, W_IDLE  }, /* TIMER0_COMPB */
    [17] = { R_TIFR0,  0, R_TIMSK0, 0, KIND_FLAG, W_IDLE  }, /* TIMER0_OVF */
    [18] = { R_SPSR,   7, R_SPCR,   7, KIND_FLAG, W_IDLE  }, /* SPI_STC */
    [19] = { R_UCSR0A, 7, R_UCSR0B, 7, KIND_COND, W_IDLE  }, /* USART_RX: cleared by reading UDR0 */
    [20] = { R_UCSR0A, 5, R_UCSR0B, 5, KIND_COND, W_IDLE  }, /* USART_UDRE: while the buffer is empty */
    [21] = { R_UCSR0A, 6, R_UCSR0B, 6, KIND_FLAG, W_IDLE  }, /* USART_TX */
    [22] = { R_ADCSRA, 4, R_ADCSRA, 3, KIND_FLAG, W_IDLE | W_ADCNR }, /* ADC */
    [23] = { 0,        0, R_EECR,   3, KIND_COND, W_IDLE | W_ADCNR }, /* EE_READY: while EEPE = 0 */
    [24] = { R_ACSR,   4, R_ACSR,   3, KIND_FLAG, W_IDLE  }, /* ANALOG_COMP */
    [25] = { R_TWCR,   7, R_TWCR,   0, KIND_COND, W_ASYNC }, /* TWI: TWINT is cleared by software */
    [26] = { 0,        0, R_SPMCSR, 7, KIND_COND, W_IDLE | W_ADCNR }, /* SPM_READY: while SPMEN = 0 */
};

/* Is the request of vector v present and individually enabled? (The I flag is checked by the caller.) */
static bool requested(avr_t *avr, int v) {
    const irq_src_t *s = &SRC[v];
    if (!GETBIT(avr->data[s->en_reg], s->en_bit)) return false;
    switch (v) {
    case 2: case 3: {
        /* ISCn1:0 = 00: the low level itself requests the interrupt; there is no flag (DS p. 80). */
        unsigned isc = (avr->data[R_EICRA] >> (2 * (v - 2))) & 3;
        if (isc == 0) return !GETBIT(avr->port[AVR_PORTD].level, v == 2 ? 2 : 3);
        return GETBIT(avr->data[s->flag_reg], s->flag_bit);
    }
    case 23: return !GETBIT(avr->data[R_EECR], 1);      /* EEPE = 0 */
    case 26: return !GETBIT(avr->data[R_SPMCSR], 0);    /* SPMEN = 0 */
    default: return GETBIT(avr->data[s->flag_reg], s->flag_bit);
    }
}

int irq_pending(avr_t *avr) {
    /* A change of IVSEL blocks interrupts for the four-cycle sequence (DS p. 77). */
    if (avr->cycles < avr->ivce_until) return 0;
    /* Quick refusal, for speed only: every source's request bit ANDed with its enable bit, in one
     * expression. The bit positions line up within each register pair (DS §12-§24). Sources whose request is
     * not a flag in a register (INT0/1 in level mode, EE_READY, SPM_READY) pass whenever enabled; the full
     * search below then decides. */
    const uint8_t *d = avr->data;
    if (!((d[R_EIMSK] & 3) | (d[R_PCICR] & d[R_PCIFR] & 7) | (d[R_WDTCSR] & (uint8_t)(d[R_WDTCSR] << 1) & 0x80) |
          (d[R_TIMSK2] & d[R_TIFR2] & 7) | (d[R_TIMSK1] & d[R_TIFR1] & 0x27) | (d[R_TIMSK0] & d[R_TIFR0] & 7) |
          (d[R_SPCR] & d[R_SPSR] & 0x80) | (d[R_UCSR0B] & d[R_UCSR0A] & 0xE0) |
          (d[R_ADCSRA] & (d[R_ADCSRA] >> 1) & 0x08) | (d[R_EECR] & 0x08) | (d[R_ACSR] & (d[R_ACSR] >> 1) & 0x08) |
          (d[R_TWCR] & (d[R_TWCR] >> 7) & 1) | (d[R_SPMCSR] & 0x80)))
        return 0;
    for (int v = 2; v <= 26; v++)
        if (requested(avr, v)) return v;
    return 0;
}

int irq_wake_source(avr_t *avr, int mode) {
    for (int v = 2; v <= 26; v++) {
        if (!(SRC[v].wake & BIT(mode))) continue;
        if ((v == 2 || v == 3) && mode != 0) {
            /* Outside idle mode the I/O clock is stopped (DS p. 79), and edges on INT0/INT1 are found by
             * sampling the pin (DS p. 80), so only the low-level form wakes the chip.
             * OPEN (SPEC 8.10): DS p. 79 also says edge interrupts on "INT2:0" are detected asynchronously;
             * this chip has no INT2, so that sentence looks copied from another device. To be settled by
             * an experiment on the real board. */
            unsigned isc = (avr->data[R_EICRA] >> (2 * (v - 2))) & 3;
            if (isc != 0) continue;
        }
        if (requested(avr, v)) return v;
    }
    return 0;
}

void irq_acknowledge(avr_t *avr, int v) {
    const irq_src_t *s = &SRC[v];
    if (s->kind != KIND_FLAG) return;
    if (v == 2 || v == 3) {
        if (((avr->data[R_EICRA] >> (2 * (v - 2))) & 3) == 0) return;   /* level mode: no flag */
    }
    avr->data[s->flag_reg] &= (uint8_t)~BIT(s->flag_bit);
    if (v == 7 && GETBIT(avr->data[R_WDTCSR], 3)) {
        /* Interrupt-and-reset mode: hardware clears WDIE when the interrupt is taken, so the next
         * time-out resets the chip (DS p. 61). */
        avr->data[R_WDTCSR] &= (uint8_t)~BIT(6);
    }
}
