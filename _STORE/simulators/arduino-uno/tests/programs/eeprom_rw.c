/* eeprom_rw.c -- test T8: write one EEPROM byte and read it back, through avr-libc.
 * Expected: EEPROM[10] = 0x5A, GPIOR0 = 0x5A, and the write takes 3.4 ms (atomic mode, DS p. 32). */
#include <avr/io.h>
#include <avr/eeprom.h>
int main(void) {
    eeprom_write_byte((uint8_t *)10, 0x5A);
    GPIOR0 = eeprom_read_byte((const uint8_t *)10);   /* waits for the write to finish first */
    GPIOR1 = 1;                                      /* done marker */
    for (;;) { }
}
