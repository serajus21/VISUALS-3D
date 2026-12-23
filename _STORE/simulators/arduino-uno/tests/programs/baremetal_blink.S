; baremetal_blink.S -- test T3: toggles PB5 (Arduino pin 13, the L LED) at an interval
; that can be counted by hand from the instruction timings (DS p. 625-627):
;
;   loop:  sbi  PINB,5      2 cycles   writing 1 to PINB5 toggles PORTB5 (DS p. 85)
;          ldi  r24,lo8(N)  1
;          ldi  r25,hi8(N)  1
;   delay: sbiw r24,1       2          } N times; brne taken N-1 times (2 cycles),
;          brne delay       2 / 1      } not taken once (1 cycle)
;          rjmp loop        2
;
;   period = 2 + 1 + 1 + (2 + 2) * (N - 1) + (2 + 1) + 2 = 4N + 5 cycles
;   with N = 1000: 4005 cycles between toggles.
#include <avr/io.h>
.global main
main:
        sbi   _SFR_IO_ADDR(DDRB), 5     ; PB5 as output
loop:
        sbi   _SFR_IO_ADDR(PINB), 5
        ldi   r24, lo8(1000)
        ldi   r25, hi8(1000)
delay:
        sbiw  r24, 1
        brne  delay
        rjmp  loop
