/* T11: the analog comparator. GPIOR0 counts comparator interrupts (on every toggle). Timer1 runs at clk/1
 * and captures on the comparator's rising output (ACIC). GPIOR2 tells the test which stage is set up. */
#include <avr/io.h>
#include <avr/interrupt.h>
ISR(ANALOG_COMP_vect) { GPIOR0++; }
int main(void) {
    DIDR1 = _BV(AIN1D) | _BV(AIN0D);
    TCCR1B = _BV(ICES1) | _BV(CS10);
    ACSR = _BV(ACIE) | _BV(ACIC);                    /* AIN0 against AIN1, interrupt on toggle */
    sei();
    GPIOR2 = 1;
    while (GPIOR0 < 2) ;
    ACSR |= _BV(ACBG);                               /* bandgap (1.1 V) against AIN1 */
    GPIOR2 = 2;
    while (GPIOR0 < 4) ;
    ACSR &= ~_BV(ACBG);
    ADCSRB = _BV(ACME);                              /* ADC off: ADMUX chooses the negative input */
    ADMUX = 3;                                       /* ADC3 = PC3 */
    GPIOR2 = 3;
    for (;;) ;
}
