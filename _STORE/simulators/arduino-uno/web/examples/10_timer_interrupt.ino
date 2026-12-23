// Timer interrupt blink (registers)
// Timer1 counts the 16 MHz clock divided by 256: 62 500 counts a second. When it reaches
// OCR1A it starts again from 0 and raises an interrupt; the interrupt routine flips PB5.
// The main loop does nothing at all: the hardware keeps the time, exactly.

#include <avr/io.h>
#include <avr/interrupt.h>

ISR(TIMER1_COMPA_vect) {
  PINB = (1 << PINB5);          // writing a 1 to PINx flips that pin (ATmega328P data sheet, 14.2.2)
}

int main(void) {
  DDRB |= (1 << DDB5);
  TCCR1A = 0;
  TCCR1B = (1 << WGM12) | (1 << CS12);   // CTC mode (clear on compare match), clock / 256
  OCR1A = 62500 - 1;                     // 62 500 counts = 1 second
  TIMSK1 = (1 << OCIE1A);                // enable the compare-match A interrupt
  sei();                                 // global interrupt enable (the I bit in SREG)
  for (;;) { }
}
