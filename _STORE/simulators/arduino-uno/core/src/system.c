/*
 * system.c — the chip as a whole: initialisation, fuses, reset and start-up delay, the I/O register
 * map, sleep, the run loop, diagnostics and Intel HEX loading.
 */
#include "avr_internal.h"

/* Peripheral ids for AVR_DIAG_NOT_MODELLED. 1-5 and 9 (Timer2, SPI, TWI, ADC, comparator, BOD) were
 * reported in Phase 1 and are modelled since Phase 1b; their numbers stay reserved. */
#define PERIPH_USART_SYNC 6u
#define PERIPH_USART_MPCM 7u
#define PERIPH_CLOCK_SRC  8u

/* ---- diagnostics ---------------------------------------------------------------------- */
void avr_diag(avr_t *avr, avr_diag_t code, uint32_t arg) {
    avr_diag_entry_t *e = &avr->diag[avr->diag_total % AVR_DIAG_RING];
    e->cycle = avr->cycles; e->pc = avr->instr_pc; e->code = (uint16_t)code; e->arg = arg;
    avr->diag_total++;
}
/* An out-of-specification condition, reported once until it ends (avr_spec_clear). */
void avr_spec_warn(avr_t *avr, uint32_t kind) {
    if (avr->spec_warned & BIT(kind)) return;
    avr->spec_warned |= (uint8_t)BIT(kind);
    avr_diag(avr, AVR_DIAG_OUT_OF_SPEC, kind);
}
static void avr_spec_clear(avr_t *avr, uint32_t kind) { avr->spec_warned &= (uint8_t)~BIT(kind); }

void avr_not_modelled(avr_t *avr, uint32_t id) {
    if (avr->not_modelled_warned & BIT(id)) return;
    avr->not_modelled_warned |= BIT(id);
    avr_diag(avr, AVR_DIAG_NOT_MODELLED, id);
}
uint32_t avr_diag_count(const avr_t *avr) { return avr->diag_total; }
uint32_t avr_diag_available(const avr_t *avr) { return avr->diag_total < AVR_DIAG_RING ? avr->diag_total : AVR_DIAG_RING; }
const avr_diag_entry_t *avr_diag_get(const avr_t *avr, uint32_t i) {
    uint32_t n = avr_diag_available(avr);
    if (i >= n) return 0;
    uint32_t first = avr->diag_total - n;
    return &avr->diag[(first + i) % AVR_DIAG_RING];
}

/* ---- fuses ---------------------------------------------------------------------------- */
void avr_set_fuses(avr_t *avr, uint8_t low, uint8_t high, uint8_t ext, uint8_t lock) {
    avr->fuse_low = low; avr->fuse_high = high; avr->fuse_ext = (uint8_t)(ext | 0xF8); avr->lock = (uint8_t)(lock | 0xC0);
    /* BOOTSZ1:0 = high fuse bits 2:1 (DS p. 286, Table 27-13) */
    static const uint16_t starts[4] = { 0x3800, 0x3C00, 0x3E00, 0x3F00 };
    avr->boot_start = starts[(high >> 1) & 3];
    if ((low & 0x0F) < 0x08) avr_not_modelled(avr, PERIPH_CLOCK_SRC);   /* only the crystal options are modelled */
}

/* Start-up delay after reset, in source ticks: start-up clocks + 14 CK + time-out
 * (DS p. 39, Table 9-4, low-power crystal oscillator; time-outs from Table 9-2 at VCC = 5 V). */
static uint64_t reset_delay_ticks(const avr_t *avr) {
    unsigned cksel0 = avr->fuse_low & 1, sut = (avr->fuse_low >> 4) & 3;
    static const uint32_t ck[8]     = { 258, 258, 1024, 1024, 1024, 16384, 16384, 16384 };
    static const uint32_t tout_us[8] = { 4100, 65000, 0, 4100, 65000, 0, 4100, 65000 };
    unsigned i = cksel0 * 4 + sut;
    return (uint64_t)ck[i] + 14u + US_TO_TICKS(tout_us[i]);
}
/* Start-up time when waking from power-down or power-save (Table 9-4, first column). */
static uint64_t wake_delay_ticks(const avr_t *avr) {
    unsigned cksel0 = avr->fuse_low & 1, sut = (avr->fuse_low >> 4) & 3;
    static const uint32_t ck[8] = { 258, 258, 1024, 1024, 1024, 16384, 16384, 16384 };
    return ck[cksel0 * 4 + sut];
}

/* ---- reset (DS §11) -------------------------------------------------------------------- */
static uint32_t prng_state = 0x2545F491u;
static uint8_t prng8(void) { /* xorshift32: a fixed, repeatable stand-in for SRAM's random power-up contents */
    uint32_t x = prng_state; x ^= x << 13; x ^= x >> 17; x ^= x << 5; prng_state = x; return (uint8_t)x;
}

void avr_system_reset_now(avr_t *avr, avr_reset_t cause) {
    uint8_t mcusr = avr->data[R_MCUSR];
    if (cause == AVR_RESET_POWER_ON) {
        /* SRAM and registers hold no defined value after power-on (D18): filled with a repeatable pattern. */
        prng_state = 0x2545F491u;
        for (unsigned a = 0; a < 0x20; a++) avr->data[a] = prng8();
        for (unsigned a = 0x100; a < AVR_DATA_SIZE; a++) avr->data[a] = prng8();
        mcusr = 0x01;                                     /* PORF; the other flags are cleared (DS p. 63) */
    } else {
        mcusr |= cause == AVR_RESET_EXTERNAL ? 0x02 : cause == AVR_RESET_BROWN_OUT ? 0x04 : 0x08;
    }
    /* "During reset, all I/O Registers are set to their initial values" (DS p. 56) */
    for (unsigned a = 0x20; a < 0x100; a++) avr->data[a] = 0;
    avr->data[R_MCUSR] = (uint8_t)(mcusr & 0x0F);
    avr->data[R_SPL] = (uint8_t)AVR_RAMEND; avr->data[R_SPH] = (uint8_t)(AVR_RAMEND >> 8); /* SP = RAMEND (DS p. 22) */
    avr->data[R_UCSR0A] = 0x20;                           /* UDRE0 = 1 (DS p. 200) */
    avr->data[R_UCSR0C] = 0x06;                           /* 8 data bits (DS p. 202) */
    avr->data[R_TWSR] = 0xF8; avr->data[R_TWAR] = 0xFE; avr->data[R_TWDR] = 0xFF;   /* DS pp. 240-241 */
    avr->data[R_OSCCAL] = 0x80;                           /* real value comes from the signature row; D18 */
    avr->data[R_CLKPR] = GETBIT(avr->fuse_low, 7) ? 0x00 : 0x03;   /* CKDIV8 sets CLKPS = 0011 (DS p. 47) */
    avr->clk_shift = (uint8_t)(avr->data[R_CLKPR] & 0x0F);
    if (avr->data[R_MCUSR] & 0x08) avr->data[R_WDTCSR] = 0x08;      /* WDRF forces WDE (DS p. 63) */
    if (!GETBIT(avr->fuse_high, 4)) avr->data[R_WDTCSR] |= 0x08;    /* WDTON programmed */

    avr->pc = GETBIT(avr->fuse_high, 0) ? 0 : avr->boot_start;      /* BOOTRST (DS p. 74, note 1) */
    avr->irq_inhibit = false;
    avr->ivce_until = avr->clkpce_until = avr->wdce_until = avr->eempe_until = avr->spm_until = avr->spm_lpm_until = 0;
    avr->spm_op = 0;
    avr->bodse_until = avr->bods_until = 0;
    avr->bod_sleep_off = false;
    spi_reset(avr);
    twi_reset(avr);
    timer0_reset(avr);
    timer1_reset(avr);
    timer2_reset(avr);
    usart_reset(avr);
    gpio_reset(avr);
    adc_reset(avr);
    wdt_reset(avr);
    nvm_reset(avr);
    avr->state = AVR_STATE_IN_RESET;
    avr->reset_release_tick = avr->ticks + reset_delay_ticks(avr);
}

void avr_reset(avr_t *avr, avr_reset_t cause) { avr->reset_from_pin = false; avr_system_reset_now(avr, cause); }

void avr_reset_pin(avr_t *avr, int level) {
    if (!GETBIT(avr->fuse_high, 7)) return;                /* RSTDISBL programmed: PC6 is an I/O pin */
    if (!level && !avr->reset_pin_low) {
        avr->reset_pin_low = true;
        avr->reset_pin_low_since = avr->ticks;
    } else if (level && avr->reset_pin_low) {
        avr->reset_pin_low = false;
        if (avr->reset_from_pin) {                         /* release: the delay counter starts now (DS p. 58) */
            avr->reset_from_pin = false;
            avr->reset_release_tick = avr->ticks + reset_delay_ticks(avr);
        } else if (avr->ticks - avr->reset_pin_low_since < US_TO_TICKS(25) / 10) {
            avr_diag(avr, AVR_DIAG_SHORT_RESET_PULSE, (uint32_t)(avr->ticks - avr->reset_pin_low_since));
        }
    }
}

/* A RESET-pin pulse of 2.5 us or longer is guaranteed to reset (DS p. 314). D: shorter pulses do not. */
static void check_reset_pin(avr_t *avr) {
    if (avr->reset_pin_low && !avr->reset_from_pin &&
        avr->ticks - avr->reset_pin_low_since >= US_TO_TICKS(25) / 10) {
        avr_system_reset_now(avr, AVR_RESET_EXTERNAL);
        avr->reset_from_pin = true;
    }
}

/* ---- supply voltage, power-on reset and brown-out detection (DS §11.3-11.5) -------------------- */
#define VPOT_RISE_MV      1400u    /* power-on reset threshold, rising, typical (DS p. 314, Table 29-11) */
#define VPOT_FALL_MV      1300u    /* falling, typical */
#define BOD_HYST_MV         50u    /* VHYST (Table 29-11) */
#define BOD_PULSE_CYCLES    32u    /* tBOD = 2 us at 16 MHz: shorter dips are ignored (Table 29-11, DS p. 58) */
#define VCC_16MHZ_MV      3780u    /* 16 MHz needs VCC >= 2.7 + (16-10)/(20-10) x 1.8 V (DS p. 312, Figure 29-1) */

/* VBOT for the BODLEVEL fuses (extended fuse bits 2:0; DS p. 314, Table 29-12, typical values); 0 = off */
static uint32_t bod_level_mv(const avr_t *avr) {
    switch (avr->fuse_ext & 7) { case 6: return 1800; case 5: return 2700; case 4: return 4300; default: return 0; }
}

/* A dip below VBOT- that lasts tBOD resets the chip and holds it (DS p. 58, Figure 11-5). */
static void check_bod(avr_t *avr) {
    if (!avr->bod_low_since || avr->bod_holding || avr->bod_sleep_off) return;
    if (avr->cycles - avr->bod_low_since < BOD_PULSE_CYCLES) return;
    avr_system_reset_now(avr, AVR_RESET_BROWN_OUT);
    avr->bod_holding = true;
}

void avr_set_supply(avr_t *avr, uint32_t mv) {
    avr->vcc_mv = mv;
    if (!avr->powered) {
        if (mv < VPOT_RISE_MV) return;
        avr->powered = true;                                    /* power-on reset (DS p. 57) */
        avr->bod_low_since = 0; avr->bod_holding = false;
        avr_system_reset_now(avr, AVR_RESET_POWER_ON);
    } else if (mv < VPOT_FALL_MV) {
        avr->powered = false;                                   /* the chip is off; it restarts with a POR */
        avr->state = AVR_STATE_IN_RESET;
        return;
    }
    uint32_t vbot = bod_level_mv(avr);
    if (vbot) {
        if (mv < vbot - BOD_HYST_MV / 2) {                      /* below VBOT- */
            if (!avr->bod_low_since) avr->bod_low_since = avr->cycles ? avr->cycles : 1;
        } else if (mv > vbot + BOD_HYST_MV / 2) {               /* above VBOT+: the delay counter starts */
            avr->bod_low_since = 0;
            if (avr->bod_holding) {
                avr->bod_holding = false;
                avr->reset_release_tick = avr->ticks + reset_delay_ticks(avr);
            }
        }
    }
    if (mv < VCC_16MHZ_MV) avr_spec_warn(avr, AVR_SPEC_VCC_FOR_16MHZ); else avr_spec_clear(avr, AVR_SPEC_VCC_FOR_16MHZ);
    if (mv > 5500) avr_spec_warn(avr, AVR_SPEC_VCC_MAX); else avr_spec_clear(avr, AVR_SPEC_VCC_MAX);
    avr->read_at = avr->cycles;
    gpio_update_all(avr, avr->cycles);                          /* outputs and thresholds follow VCC */
    adc_update_aref(avr);
    acomp_inputs_changed(avr, avr->cycles);
}

void avr_set_aref(avr_t *avr, uint32_t mv) {
    avr->aref_ext_mv = mv;
    adc_update_aref(avr);
}

void avr_set_temperature(avr_t *avr, int32_t cc) { avr->temp_cc = cc; }

/* Called by the SLEEP instruction once the sleep mode is known. */
void avr_enter_sleep(avr_t *avr) {
    unsigned m = avr->sleep_mode;
    /* BOD disable applies in power-down, power-save, standby and extended standby (DS p. 48, Table 10-1) */
    avr->bod_sleep_off = avr->cycles <= avr->bods_until && (m == 2 || m == 3 || m == 6 || m == 7);
    adc_enter_sleep(avr, m);
}

/* ---- initialisation --------------------------------------------------------------------- */
void avr_flash_erase(avr_t *avr) { for (unsigned i = 0; i < AVR_FLASH_WORDS; i++) avr->flash[i] = 0xFFFF; }

void avr_init(avr_t *avr) {
    cpu_build_decoder();
    avr_memset(avr, 0, sizeof *avr);
    avr_flash_erase(avr);
    avr_memset(avr->eeprom, 0xFF, AVR_EEPROM_SIZE);
    for (unsigned i = 0; i < AVR_PAGE_WORDS; i++) avr->spm_buffer[i] = 0xFFFF;
    avr_set_fuses(avr, 0xFF, 0xDE, 0xFD, 0x0F);           /* the Uno's fuses (SPEC P-302) */
    avr->vcc_mv = 5000;                                   /* the Uno's 5 V rail */
    avr->aref_ext_mv = AVR_AREF_NONE;                     /* nothing on the AREF pin */
    avr->temp_cc = 2500;                                  /* 25 °C */
    avr->powered = true;
    avr_system_reset_now(avr, AVR_RESET_POWER_ON);
}

/* ---- I/O register map ------------------------------------------------------------------- */
uint8_t avr_io_read(avr_t *avr, uint16_t a) {
    switch (a) {
    case R_PINB: return gpio_read_pin_register(avr, AVR_PORTB);
    case R_PINC: return gpio_read_pin_register(avr, AVR_PORTC);
    case R_PIND: return gpio_read_pin_register(avr, AVR_PORTD);
    case R_UDR0: return usart_read_udr(avr);
    case R_SPSR: case R_SPDR: return spi_read(avr, a);
    case R_ADCL: case R_ADCH: return adc_read(avr, a);
    case 0x84: case 0x85: case 0x86: case 0x87: return timer1_read(avr, a);   /* TCNT1, ICR1 via TEMP */
    default:     return avr->data[a];
    }
}

static void write_mcucr(avr_t *avr, uint8_t v) {
    uint8_t old = avr->data[R_MCUCR];
    uint8_t keep = (uint8_t)(v & 0x10);                    /* PUD */
    /* IVSEL may only change within four cycles after IVCE was written to one (DS p. 77) */
    if (v & 0x01) { avr->ivce_until = avr->cycles + 4; keep |= (uint8_t)((old & 0x02) | 0x01); }
    else if (avr->cycles < avr->ivce_until) { keep |= (uint8_t)(v & 0x02); avr->ivce_until = avr->cycles + 1; }
    else keep |= (uint8_t)(old & 0x02);
    /* BODS: write BODS = BODSE = 1, then BODS = 1 and BODSE = 0 within four cycles; BODS is then active for
     * three cycles, and a SLEEP in that time turns the BOD off for that sleep (DS p. 49, p. 54). */
    if ((v & 0x60) == 0x60) { avr->bodse_until = avr->cycles + 4; keep |= 0x20; }
    else if ((v & 0x60) == 0x40 && avr->cycles < avr->bodse_until) {
        keep |= 0x40; avr->bods_until = avr->write_at + 3; avr->bodse_until = 0;
    }
    avr->data[R_MCUCR] = keep;
    if ((old ^ keep) & 0x10) for (int p = 0; p < AVR_NPORTS; p++) gpio_update(avr, p, avr->write_at);
}

static void write_clkpr(avr_t *avr, uint8_t v) {
    /* CLKPCE, then CLKPS within four cycles (DS p. 46) */
    if (v == 0x80) { avr->clkpce_until = avr->cycles + 4; avr->data[R_CLKPR] = (uint8_t)(avr->data[R_CLKPR] | 0x80); return; }
    if (!(v & 0x80) && avr->cycles < avr->clkpce_until) {
        uint8_t s = (uint8_t)(v & 0x0F);
        if (s > 8) s = 8;                                  /* 1001-1111 reserved */
        avr->data[R_CLKPR] = s; avr->clk_shift = s; avr->clkpce_until = 0;
    }
}

void avr_io_write(avr_t *avr, uint16_t a, uint8_t v) {
    switch (a) {
    case R_PINB: avr->data[R_PORTB] ^= v; gpio_update(avr, AVR_PORTB, avr->write_at); return;   /* DS p. 85 */
    case R_PINC: avr->data[R_PORTC] ^= v; gpio_update(avr, AVR_PORTC, avr->write_at); return;
    case R_PIND: avr->data[R_PORTD] ^= v; gpio_update(avr, AVR_PORTD, avr->write_at); return;
    case R_DDRB: case R_PORTB: avr->data[a] = v; gpio_update(avr, AVR_PORTB, avr->write_at); return;
    case R_DDRC: case R_PORTC: avr->data[a] = (uint8_t)(v & 0x7F); gpio_update(avr, AVR_PORTC, avr->write_at); return;
    case R_DDRD: case R_PORTD: avr->data[a] = v; gpio_update(avr, AVR_PORTD, avr->write_at); return;
    /* flag registers: writing one clears (DS pp. 81-82, 118) */
    case R_TIFR0: avr->data[a] &= (uint8_t)~(v & 0x07); return;
    case R_TIFR1: avr->data[a] &= (uint8_t)~(v & 0x27); return;
    case R_TIFR2: avr->data[a] &= (uint8_t)~(v & 0x07); return;
    case R_PCIFR: avr->data[a] &= (uint8_t)~(v & 0x07); return;
    case R_EIFR:  avr->data[a] &= (uint8_t)~(v & 0x03); return;
    case R_EIMSK: avr->data[a] = (uint8_t)(v & 0x03); return;
    case R_EICRA: avr->data[a] = (uint8_t)(v & 0x0F); return;
    case R_PCICR: avr->data[a] = (uint8_t)(v & 0x07); return;
    case R_PCMSK1: avr->data[a] = (uint8_t)(v & 0x7F); return;
    case R_EECR:  nvm_write_eecr(avr, v); return;
    case R_EEARH: avr->data[a] = (uint8_t)(v & 0x03); return;
    case R_SPMCSR: nvm_write_spmcsr(avr, v); return;
    case R_GTCCR: case R_TCCR0A: case R_TCCR0B: case R_TCNT0: case R_OCR0A: case R_OCR0B: case R_TIMSK0:
        timer0_write(avr, a, v); return;
    case R_UDR0: case R_UCSR0A: case R_UCSR0B: case R_UCSR0C: case R_UBRR0L: case R_UBRR0H:
        usart_write(avr, a, v); return;
    case R_WDTCSR: wdt_write(avr, v); return;
    case R_MCUSR: avr->data[a] &= (uint8_t)(v | 0xF0); return;   /* flags clear only by writing 0 (DS p. 63) */
    case R_MCUCR: write_mcucr(avr, v); return;
    case R_SMCR:  avr->data[a] = (uint8_t)(v & 0x0F); return;
    case R_CLKPR: write_clkpr(avr, v); return;
    case R_PRR:
        avr->data[a] = (uint8_t)(v & 0xEF);
        gpio_update_all(avr, avr->write_at);
        acomp_inputs_changed(avr, avr->write_at);
        return;
    case R_TCCR1A: case R_TCCR1B: case R_TCCR1C: case 0x84: case 0x85: case 0x86: case 0x87:
    case 0x88: case 0x89: case 0x8A: case 0x8B: case R_TIMSK1:
        timer1_write(avr, a, v); return;
    case R_TCCR2A: case R_TCCR2B: case R_TCNT2: case R_OCR2A: case R_OCR2B: case R_TIMSK2: case R_ASSR:
        timer2_write(avr, a, v); return;
    case R_SPCR: case R_SPSR: case R_SPDR:
        spi_write(avr, a, v); return;
    case R_TWBR: case R_TWSR: case R_TWAR: case R_TWDR: case R_TWCR: case R_TWAMR:
        twi_write(avr, a, v); return;
    case R_ADCSRA: case R_ADCSRB: case R_ADMUX: case R_DIDR0: case R_DIDR1:
        adc_write(avr, a, v); return;
    case R_ADCL: case R_ADCH: return;                      /* read-only (DS p. 259) */
    case R_ACSR: acomp_write(avr, v); return;
    default: avr->data[a] = v; return;
    }
}

/* ---- running ---------------------------------------------------------------------------- */
uint64_t avr_ticks_to_cycles_ceil(const avr_t *avr, uint64_t ticks_ahead) {
    uint64_t div = 1ull << avr->clk_shift;
    return (ticks_ahead + div - 1) / div;
}

static void advance(avr_t *avr, uint64_t n) {
    uint64_t from = avr->cycles;
    avr->cycles += n;
    avr->ticks += n << avr->clk_shift;
    if (avr->state == AVR_STATE_IN_RESET) return;          /* everything is held in reset */
    /* The I/O clock runs except in sleep modes other than idle (DS p. 48, Table 10-1). */
    bool io_clock = !(avr->state == AVR_STATE_SLEEPING && avr->sleep_mode != 0);
    uint8_t prr = avr->data[R_PRR];
    uint64_t to = avr->cycles;
    if (io_clock) {
        if (!GETBIT(prr, 5)) timer0_tick(avr, from, to);   /* PRTIM0 */
        if (!GETBIT(prr, 3)) timer1_tick(avr, from, to);   /* PRTIM1 */
        if (!GETBIT(prr, 6)) timer2_tick(avr, from, to);   /* PRTIM2 (synchronous only: D22) */
        if (!GETBIT(prr, 1)) usart_tick(avr, from, to);    /* PRUSART0 */
        if (!GETBIT(prr, 2)) spi_tick(avr, from, to);      /* PRSPI */
        acomp_tick(avr, from, to);
    }
    /* The TWI's answers to the bus run in every mode (address match wakes the chip, DS p. 232); its
     * master clock generator needs the I/O clock. */
    if (!GETBIT(prr, 7) && (avr->twi.qn || avr->twi.gen > 1)) twi_tick(avr, from, to, io_clock);   /* only when busy */
    /* clkADC runs in active, idle and ADC noise reduction modes (DS p. 48, Table 10-1) */
    if (!GETBIT(prr, 0) && (avr->data[R_ADCSRA] & 0x80) && (avr->state != AVR_STATE_SLEEPING || avr->sleep_mode <= 1))
        adc_tick(avr, from, to);
    wdt_tick(avr);
    nvm_tick(avr);
    /* BODS and BODSE clear themselves (DS p. 54) */
    if ((avr->data[R_MCUCR] & 0x60) && to > avr->bods_until && to > avr->bodse_until) avr->data[R_MCUCR] &= (uint8_t)~0x60;
}

static uint64_t next_event_cycles(avr_t *avr) {
    uint64_t best = UINT64_MAX, c;
    if (!(avr->state == AVR_STATE_SLEEPING && avr->sleep_mode != 0)) {
        c = timer0_next_event(avr); if (c < best) best = c;
        c = timer1_next_event(avr); if (c < best) best = c;
        c = timer2_next_event(avr); if (c < best) best = c;
        c = usart_next_event(avr);  if (c < best) best = c;
        c = spi_next_event(avr);    if (c < best) best = c;
        c = acomp_next_event(avr);  if (c < best) best = c;
    }
    c = twi_next_event(avr, !(avr->state == AVR_STATE_SLEEPING && avr->sleep_mode != 0)); if (c < best) best = c;
    c = adc_next_event(avr);    if (c < best) best = c;
    if (avr->bod_low_since && !avr->bod_holding) { c = avr->bod_low_since + BOD_PULSE_CYCLES; if (c < best) best = c; }
    uint64_t t = wdt_next_event_tick(avr);
    if (t != UINT64_MAX) { c = avr->cycles + avr_ticks_to_cycles_ceil(avr, t > avr->ticks ? t - avr->ticks : 0); if (c < best) best = c; }
    t = nvm_next_event_tick(avr);
    if (t != UINT64_MAX) { c = avr->cycles + avr_ticks_to_cycles_ceil(avr, t > avr->ticks ? t - avr->ticks : 0); if (c < best) best = c; }
    return best;
}

/* Advance up to the next event, but never more than `cap` cycles and at least one. */
static int idle_advance(avr_t *avr, uint64_t cap) {
    uint64_t next = next_event_cycles(avr);
    uint64_t n = next > avr->cycles ? next - avr->cycles : 1;
    if (n > cap) n = cap;
    if (avr->run_limit > avr->cycles && n > avr->run_limit - avr->cycles) n = avr->run_limit - avr->cycles;
    if (n == 0) n = 1;
    advance(avr, n);
    return (int)n;
}

/* Never let a long wait (reset, start-up) carry time past avr_run_until's target. */
static uint64_t clamp_to_limit(const avr_t *avr, uint64_t n) {
    if (avr->run_limit > avr->cycles && n > avr->run_limit - avr->cycles) n = avr->run_limit - avr->cycles;
    return n ? n : 1;
}

int avr_step(avr_t *avr) {
    check_reset_pin(avr);
    check_bod(avr);
    switch (avr->state) {
    case AVR_STATE_IN_RESET: {
        if (avr->reset_from_pin || avr->bod_holding || !avr->powered) {     /* held in reset */
            uint64_t n = clamp_to_limit(avr, 64); advance(avr, n); return (int)n;
        }
        if (avr->ticks >= avr->reset_release_tick) {
            avr->state = AVR_STATE_RUNNING;
            /* The watchdog counts from the moment the internal reset is released. Were it counting during
             * the 65 ms start-up delay, a watchdog reset (which leaves the WDT on at 16 ms, DS p. 64) could
             * never be left: the chip would reset again the instant it woke. */
            wdt_reset(avr);
            return 0;
        }
        uint64_t n = avr_ticks_to_cycles_ceil(avr, avr->reset_release_tick - avr->ticks);
        if (n > 65536) n = 65536;
        n = clamp_to_limit(avr, n);
        advance(avr, n); return (int)n;
    }
    case AVR_STATE_HALTED_SPM:
        return idle_advance(avr, 65536);                    /* nvm_tick returns the CPU to RUNNING */
    case AVR_STATE_BREAK:
        return 0;
    case AVR_STATE_SLEEPING: {
        if (avr->wake_ready_tick) {                         /* oscillator restarting after power-down */
            if (avr->ticks < avr->wake_ready_tick) {
                uint64_t n = avr_ticks_to_cycles_ceil(avr, avr->wake_ready_tick - avr->ticks);
                if (n > 65536) n = 65536;
                n = clamp_to_limit(avr, n);
                advance(avr, n); return (int)n;
            }
            avr->wake_ready_tick = 0;
        } else if (irq_wake_source(avr, avr->sleep_mode)) {
            unsigned m = avr->sleep_mode;
            if (m == 2 || m == 3 || avr->bod_sleep_off) {
                /* main oscillator was stopped (power-down, power-save); with the BOD switched off for the
                 * sleep, waking takes about 60 us more (DS p. 49) */
                avr->wake_ready_tick = avr->ticks + ((m == 2 || m == 3) ? wake_delay_ticks(avr) : 0)
                                     + (avr->bod_sleep_off ? US_TO_TICKS(60) : 0) + 1;
                avr->bod_sleep_off = false;
                return 0;
            }
        } else {
            return idle_advance(avr, 65536);
        }
        /* Awake: "halted for four cycles in addition to the start-up time" (DS p. 48) */
        avr->state = AVR_STATE_RUNNING;
        advance(avr, 4);
        return 4;
    }
    default: break;
    }

    /* Running: first see whether an interrupt is due (DS p. 24: never directly after SEI or RETI). */
    bool inhibit = avr->irq_inhibit;
    avr->irq_inhibit = false;
    if (!inhibit && GETBIT(avr->data[R_SREG], SREG_I)) {
        int v = irq_pending(avr);
        if (v) {
            cpu_enter_interrupt(avr, v, 0);
            advance(avr, 4);                                 /* response time: four cycles (DS p. 25) */
            return 4;
        }
    }
    int n = cpu_execute(avr);
    advance(avr, (uint64_t)n);
    return n;
}

uint64_t avr_run_until(avr_t *avr, uint64_t target) {
    avr->run_limit = target;
    if (avr->clock_stopped) {                          /* no clock: nothing in the chip moves; time still passes */
        if (avr->cycles < target) avr->cycles = target;
        return avr->cycles;
    }
    while (avr->cycles < avr->run_limit) {             /* an observer may bring the limit forward (avr_stop_at) */
        if (avr->state == AVR_STATE_BREAK) break;
        uint64_t before = avr->cycles;
        avr_step(avr);
        if (avr->cycles == before && avr->state == AVR_STATE_RUNNING) continue;
    }
    return avr->cycles;
}

void avr_set_clock(avr_t *avr, bool running) { avr->clock_stopped = !running; }
void avr_stop_at(avr_t *avr, uint64_t cycle) { if (cycle < avr->run_limit) avr->run_limit = cycle; }
uint64_t avr_cycles(const avr_t *avr) { return avr->cycles; }
uint16_t avr_flash_word(const avr_t *avr, uint16_t w) { return avr->flash[w & 0x3FFF]; }
uint8_t  avr_data_peek(const avr_t *avr, uint16_t a) { return a < AVR_DATA_SIZE ? avr->data[a] : 0; }
void     avr_data_poke(avr_t *avr, uint16_t a, uint8_t v) { if (a < AVR_DATA_SIZE) avr->data[a] = v; }
void     avr_set_observers(avr_t *avr, void *ctx, avr_pin_cb pin_cb, avr_irq_cb irq_cb) {
    avr->obs_ctx = ctx; avr->on_pin = pin_cb; avr->on_irq = irq_cb;
}

/* ---- Intel HEX ------------------------------------------------------------------------------ */
static int hexval(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    return -1;
}
bool avr_load_hex(avr_t *avr, const char *t, size_t len) {
    size_t i = 0; uint32_t base = 0;
    while (i < len) {
        while (i < len && t[i] != ':') i++;
        if (i >= len) break;
        i++;
        uint8_t rec[260]; int n = 0; uint8_t sum = 0;
        while (i + 1 < len && hexval(t[i]) >= 0 && hexval(t[i + 1]) >= 0 && n < 260) {
            rec[n] = (uint8_t)(hexval(t[i]) * 16 + hexval(t[i + 1])); sum = (uint8_t)(sum + rec[n]); n++; i += 2;
        }
        if (n < 5 || n != rec[0] + 5 || sum != 0) return false;   /* length or checksum wrong */
        uint8_t type = rec[3]; uint32_t addr = (uint32_t)((rec[1] << 8) | rec[2]);
        if (type == 0) {
            for (int j = 0; j < rec[0]; j++) {
                uint32_t b = base + addr + (uint32_t)j;
                if (b >= AVR_FLASH_WORDS * 2u) return false;
                uint16_t *wp = &avr->flash[b >> 1];
                if (b & 1) *wp = (uint16_t)((*wp & 0x00FF) | (rec[4 + j] << 8));
                else       *wp = (uint16_t)((*wp & 0xFF00) | rec[4 + j]);
            }
        } else if (type == 1) break;
        else if (type == 2) base = (uint32_t)((rec[4] << 8) | rec[5]) << 4;
        else if (type == 4) base = (uint32_t)((rec[4] << 8) | rec[5]) << 16;
        /* types 3 and 5 (start addresses) carry no data for the AVR */
    }
    return true;
}
