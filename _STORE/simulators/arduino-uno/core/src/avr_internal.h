/* avr_internal.h — declarations shared between the core's source files. Not for users of the core. */
#ifndef AVR_INTERNAL_H
#define AVR_INTERNAL_H
#include "../include/avr.h"

#define BIT(n)            (1u << (n))
#define GETBIT(v, n)      (((v) >> (n)) & 1u)
#define CPU_HZ            16000000u        /* D15: source clock, exactly 16 MHz */
#define US_TO_TICKS(us)   ((uint64_t)(us) * 16u)
#define MS_TO_TICKS(ms)   ((uint64_t)(ms) * 16000u)

/* freestanding helpers (util.c) */
void *avr_memset(void *d, int c, size_t n);
void *avr_memcpy(void *d, const void *s, size_t n);

/* system.c */
void    avr_diag(avr_t *avr, avr_diag_t code, uint32_t arg);
void    avr_not_modelled(avr_t *avr, uint32_t peripheral_id);
uint8_t avr_io_read(avr_t *avr, uint16_t addr);
void    avr_io_write(avr_t *avr, uint16_t addr, uint8_t v);
void    avr_system_reset_now(avr_t *avr, avr_reset_t cause);
uint64_t avr_ticks_to_cycles_ceil(const avr_t *avr, uint64_t ticks_ahead);

/* cpu.c */
void    cpu_build_decoder(void);
int     cpu_execute(avr_t *avr);                 /* executes the instruction at pc; returns cycles */
void    cpu_enter_interrupt(avr_t *avr, int vector, int extra_cycles);
uint8_t cpu_read(avr_t *avr, uint16_t addr);     /* data space, with side effects */
void    cpu_write(avr_t *avr, uint16_t addr, uint8_t v);

/* irq.c */
int     irq_pending(avr_t *avr);                 /* highest-priority vector ready to run, 0 if none */
int     irq_wake_source(avr_t *avr, int mode);   /* enabled interrupt that wakes from this sleep mode */
void    irq_acknowledge(avr_t *avr, int vector); /* hardware clears the flag on entry, where it does */

/* gpio.c */
void    gpio_reset(avr_t *avr);
void    gpio_update(avr_t *avr, int port, uint64_t at); /* recompute drivers and levels; changes take effect at cycle `at` */
void    gpio_update_all(avr_t *avr, uint64_t at);
uint8_t gpio_read_pin_register(avr_t *avr, int port);

/* system.c (Phase 1b) */
void    avr_spec_warn(avr_t *avr, uint32_t kind);
void    avr_enter_sleep(avr_t *avr);

/* timer8.c: Timer/Counter0 and Timer/Counter2 */
void     timer0_reset(avr_t *avr);
void     timer0_write(avr_t *avr, uint16_t addr, uint8_t v);
void     timer0_tick(avr_t *avr, uint64_t from, uint64_t to);
uint64_t timer0_next_event(const avr_t *avr);    /* cycle of next timer clock, UINT64_MAX if stopped */
void     timer0_t0_pin(avr_t *avr, int level);   /* T0 (PD4) level changed: external clock */
int      timer0_oc_connected(const avr_t *avr, int ch, int *level); /* 1 if OC0A (ch 0) / OC0B (ch 1) owns its pin */
void     timer2_reset(avr_t *avr);
void     timer2_write(avr_t *avr, uint16_t addr, uint8_t v);
void     timer2_tick(avr_t *avr, uint64_t from, uint64_t to);
uint64_t timer2_next_event(const avr_t *avr);
int      timer2_oc_connected(const avr_t *avr, int ch, int *level); /* OC2A (ch 0, PB3) / OC2B (ch 1, PD3) */

/* timer1.c */
void     timer1_reset(avr_t *avr);
int      timer1_oc_connected(const avr_t *avr, int ch, int *level);
void     timer1_tick(avr_t *avr, uint64_t from, uint64_t to);
uint64_t timer1_next_event(const avr_t *avr);
void     timer1_t1_pin(avr_t *avr, int level);
void     timer1_icp_pin(avr_t *avr, int level);
void     timer1_icp_comparator(avr_t *avr, int level);   /* comparator output, used when ACIC = 1 */
uint8_t  timer1_read(avr_t *avr, uint16_t addr);
void     timer1_write(avr_t *avr, uint16_t addr, uint8_t v);

/* usart.c */
void     usart_reset(avr_t *avr);
void     usart_write(avr_t *avr, uint16_t addr, uint8_t v);
uint8_t  usart_read_udr(avr_t *avr);
void     usart_tick(avr_t *avr, uint64_t from, uint64_t to);
uint64_t usart_next_event(const avr_t *avr);
int      usart_drives_txd(const avr_t *avr, int *level); /* 1 if TXEN0 overrides PD1 */
int      usart_owns_rxd(const avr_t *avr);               /* 1 if RXEN0 overrides PD0 */

/* wdt.c */
void     wdt_reset(avr_t *avr);
void     wdt_write(avr_t *avr, uint8_t v);
void     wdt_wdr(avr_t *avr);
void     wdt_tick(avr_t *avr);
uint64_t wdt_next_event_tick(const avr_t *avr);

/* nvm.c: EEPROM, self-programming (SPM), LPM */
void     nvm_reset(avr_t *avr);
void     nvm_write_eecr(avr_t *avr, uint8_t v);
void     nvm_write_spmcsr(avr_t *avr, uint8_t v);
int      nvm_spm(avr_t *avr);                     /* executes SPM; returns extra cycles */
uint8_t  nvm_lpm(avr_t *avr, uint16_t z);          /* the byte LPM reads at byte address z */
void     nvm_tick(avr_t *avr);
uint64_t nvm_next_event_tick(const avr_t *avr);
void     nvm_check_fetch(avr_t *avr, uint16_t word_addr); /* RWW read during programming? */

/* spi.c */
void     spi_reset(avr_t *avr);
void     spi_write(avr_t *avr, uint16_t addr, uint8_t v);
uint8_t  spi_read(avr_t *avr, uint16_t addr);
void     spi_tick(avr_t *avr, uint64_t from, uint64_t to);
uint64_t spi_next_event(const avr_t *avr);
void     spi_pin_changed(avr_t *avr, int bit, int level, uint64_t at);   /* SS (PB2) or SCK (PB5) */

/* twi.c */
void     twi_reset(avr_t *avr);
void     twi_write(avr_t *avr, uint16_t addr, uint8_t v);
void     twi_tick(avr_t *avr, uint64_t from, uint64_t to, bool io_clock);
uint64_t twi_next_event(const avr_t *avr, bool io_clock);
void     twi_bus_changed(avr_t *avr, uint64_t at);

/* adc.c: ADC, analog comparator, references */
void     adc_reset(avr_t *avr);
void     adc_write(avr_t *avr, uint16_t addr, uint8_t v);
uint8_t  adc_read(avr_t *avr, uint16_t addr);
void     adc_tick(avr_t *avr, uint64_t from, uint64_t to);
uint64_t adc_next_event(const avr_t *avr);
void     adc_enter_sleep(avr_t *avr, unsigned mode);
void     adc_update_aref(avr_t *avr);
void     acomp_write(avr_t *avr, uint8_t v);
void     acomp_tick(avr_t *avr, uint64_t from, uint64_t to);
uint64_t acomp_next_event(const avr_t *avr);
void     acomp_inputs_changed(avr_t *avr, uint64_t at);

#endif
