// Register blink (no Arduino functions)
// The same blink, written to the hardware directly. Pin 13 is bit 5 of port B:
//   DDRB  (Data Direction Register B): a 1 in bit 5 makes PB5 an output
//   PORTB: a 1 in bit 5 drives the pin high (5 V), a 0 drives it low
// Defining main() replaces the Arduino core's own main(): no setup(), no loop(), no timers started.
// Open the Inspector to watch DDRB and PORTB change.

#include <avr/io.h>
#include <util/delay.h>

int main(void) {
  DDRB |= (1 << DDB5);          // PB5 output
  for (;;) {
    PORTB ^= (1 << PORTB5);     // flip PB5 (read PORTB, exclusive-or bit 5, write back)
    _delay_ms(500);             // a counted busy loop: F_CPU is 16000000, so 8 million cycles
  }
}
