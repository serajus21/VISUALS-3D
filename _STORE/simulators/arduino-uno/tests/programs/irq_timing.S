; irq_timing.S -- tests T6 and T7. Written without the C start-up code so that every cycle is known.
;
; T7 (synchroniser, DS p. 87): an OUT to PORTB followed directly by an IN from PINB reads the old pin
;     value; with one NOP between them, the new one. Results are left in r17 (no nop) and r18 (with nop).
; T6 (interrupt response, DS p. 25): Timer0 runs at clk/1 in normal mode with TOIE0 set; the program idles
;     in NOPs. From the cycle at which TOV0 is set to the first instruction at the vector: 4 cycles.
;     The vector holds a JMP (3 cycles) to the handler, which counts overflows in r20.
#include <avr/io.h>
        .section .vectors, "ax"
        .org 0x00
        jmp   start                     ; vector 1: RESET
        .org 0x40                        ; vector 17: TIMER0_OVF, word address 0x20 = byte 0x40
        jmp   t0_ovf

        .text
start:
        ldi   r16, 0x20
        out   _SFR_IO_ADDR(DDRB), r16   ; PB5 output (still low)
        out   _SFR_IO_ADDR(PORTB), r16  ; PB5 high
        in    r17, _SFR_IO_ADDR(PINB)   ; directly after: old value (bit 5 = 0)
        nop
        in    r18, _SFR_IO_ADDR(PINB)   ; one cycle later: new value (bit 5 = 1)
        ldi   r16, hi8(RAMEND)
        out   _SFR_IO_ADDR(SPH), r16
        ldi   r16, lo8(RAMEND)
        out   _SFR_IO_ADDR(SPL), r16
        clr   r20
        ldi   r16, 0xF0
        out   _SFR_IO_ADDR(TCNT0), r16
        ldi   r16, (1 << TOIE0)
        sts   TIMSK0, r16
        ldi   r16, (1 << CS00)          ; clk/1: one count per cycle
        out   _SFR_IO_ADDR(TCCR0B), r16
        sei
idle:
        nop
        rjmp  idle
t0_ovf:
        inc   r20
        reti
