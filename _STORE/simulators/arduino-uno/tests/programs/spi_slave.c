/* T12b: SPI slave (mode 0, MSB first). Sends 0x5A first, then each received byte plus one.
 * GPIOR0 = last byte received, GPIOR1 = bytes received. */
#include <avr/io.h>
int main(void) {
    DDRB = _BV(DDB4);                                /* MISO is an output (DS p. 171, Table 19-1) */
    SPCR = _BV(SPE);
    SPDR = 0x5A;
    for (;;) {
        while (!(SPSR & _BV(SPIF))) ;
        uint8_t r = SPDR;
        GPIOR0 = r;
        GPIOR1++;
        SPDR = (uint8_t)(r + 1);
    }
}
