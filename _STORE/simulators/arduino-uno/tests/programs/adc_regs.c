/* T10b: the ADC at register level (avr-libc only). Results at SRAM 0x0700 (words); GPIOR0 = 1 when
 * the single conversions are done; then free running, counting completions in GPIOR1. */
#include <avr/io.h>
#define OUT ((volatile uint16_t *)0x0700)

static uint16_t conv(uint8_t admux) {
    ADMUX = admux;
    ADCSRA |= _BV(ADSC);
    while (ADCSRA & _BV(ADSC)) ;
    uint8_t lo = ADCL;                 /* ADCL first, then ADCH (DS p. 247) */
    uint8_t hi = ADCH;
    return (uint16_t)((hi << 8) | lo);
}

int main(void) {
    TCCR1B = _BV(CS10);                              /* Timer1 at clk/1: a cycle counter */
    ADCSRA = _BV(ADEN) | 7;                          /* clk/128 = 125 kHz */
    uint16_t t0 = TCNT1;
    OUT[0] = conv(_BV(REFS0) | 0);                   /* ADC0, the first conversion: 25 ADC clocks */
    uint16_t t1 = TCNT1;
    OUT[1] = conv(_BV(REFS0) | 1);                   /* ADC1: 13 ADC clocks */
    uint16_t t2 = TCNT1;
    OUT[2] = conv(_BV(REFS0) | 2);                   /* ADC2 floats: the S/H capacitor keeps ADC1's charge */
    OUT[3] = conv(_BV(REFS1) | _BV(REFS0) | 8);      /* temperature sensor, 1.1 V reference */
    OUT[4] = conv(_BV(REFS0) | 14);                  /* the bandgap, AVCC reference */
    OUT[5] = conv(_BV(REFS0) | 15);                  /* GND */
    ADMUX = _BV(REFS0) | _BV(ADLAR);                 /* ADC0, left adjusted: ADCH alone holds 8 bits */
    ADCSRA |= _BV(ADSC);
    while (ADCSRA & _BV(ADSC)) ;
    OUT[6] = ADCH;
    OUT[7] = (uint16_t)(t1 - t0);
    OUT[8] = (uint16_t)(t2 - t1);
    GPIOR0 = 1;
    ADMUX = _BV(REFS0);                              /* free running on ADC0 */
    ADCSRB = 0;
    ADCSRA = _BV(ADEN) | _BV(ADATE) | _BV(ADSC) | 7;
    for (;;) {
        if (ADCSRA & _BV(ADIF)) { ADCSRA |= _BV(ADIF); GPIOR1++; }
    }
}
