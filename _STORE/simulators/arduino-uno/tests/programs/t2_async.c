/* T9c: Timer2's asynchronous mode cannot work on the Uno (TOSC1/TOSC2 are the crystal pins).
 * Timer2 runs at clk/1 until GPIOR0 is set by the test; then AS2 is written. */
#include <avr/io.h>
int main(void) {
    TCCR2B = _BV(CS20);
    while (!GPIOR0) ;
    ASSR = _BV(AS2);
    GPIOR1 = 1;
    for (;;) ;
}
