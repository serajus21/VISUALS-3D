/* T10c: ADC auto trigger from Timer0 overflow. Timer0 at clk/64 overflows every 16384 cycles;
 * each overflow flag edge starts one conversion. The flag must be cleared for the next edge (DS p. 248). */
#include <avr/io.h>
int main(void) {
    TCCR0B = _BV(CS01) | _BV(CS00);                  /* clk/64 */
    ADMUX = _BV(REFS0);
    ADCSRB = _BV(ADTS2);                             /* 100: Timer/Counter0 overflow */
    ADCSRA = _BV(ADEN) | _BV(ADATE) | 7;
    for (;;) {
        if (ADCSRA & _BV(ADIF)) { ADCSRA |= _BV(ADIF); TIFR0 = _BV(TOV0); GPIOR1++; }
    }
}
