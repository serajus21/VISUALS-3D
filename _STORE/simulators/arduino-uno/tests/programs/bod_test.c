/* T15: reset sources. GPIOR0 = MCUSR as found after each reset; then PB5 toggles. */
#include <avr/io.h>
int main(void) {
    GPIOR0 = MCUSR;
    MCUSR = 0;
    DDRB = _BV(DDB5);
    for (;;) PINB = _BV(PINB5);
}
