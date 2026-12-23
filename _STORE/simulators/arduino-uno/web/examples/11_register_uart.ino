// UART by registers
// Serial output without the Serial library. Open the Serial Monitor at 9600 baud.
//   UBRR0  sets the rate: 16 000 000 / (16 x 9600) - 1 = 103.17, so 103
//   UCSR0B: TXEN0 turns the transmitter on
//   UCSR0A: UDRE0 is 1 when the data register is empty and ready for the next byte
//   UDR0:   writing a byte here sends it

#include <avr/io.h>
#include <util/delay.h>

void uart_put(char c) {
  while (!(UCSR0A & (1 << UDRE0))) { }   // wait until the transmitter can take a byte
  UDR0 = c;
}

void uart_print(const char *s) {
  while (*s) uart_put(*s++);
}

int main(void) {
  UBRR0 = 103;
  UCSR0B = (1 << TXEN0);
  UCSR0C = (1 << UCSZ01) | (1 << UCSZ00);   // 8 data bits, no parity, 1 stop bit
  unsigned char n = 0;
  for (;;) {
    uart_print("Hello from the registers, line ");
    uart_put('0' + n / 100); uart_put('0' + n / 10 % 10); uart_put('0' + n % 10);
    uart_print("\r\n");
    n++;
    _delay_ms(1000);
  }
}
