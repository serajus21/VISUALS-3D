/*
 * adc.c — the analog-to-digital converter (DS §24), the analog comparator (DS §23) and the voltage
 * references they use (DS §11.7, §24.5.2).
 *
 * ADC timing (DS pp. 249-251, Table 24-1). The ADC clock comes from a 7-bit prescaler that runs while ADEN
 * is set, reset when ADEN is set (and by an auto trigger). Its rising edges are at base + k·N, N = 2..128.
 *   - Writing ADSC starts a conversion "at the following rising edge of the ADC clock".
 *   - First conversion after ADEN: 25 ADC clocks, sample-and-hold at 13.5.
 *   - Normal conversion: 13 clocks, sample-and-hold at 1.5.
 *   - Auto-triggered: the prescaler is reset by the trigger; sample-and-hold 2 clocks after the trigger,
 *     the conversion takes 13.5 clocks, and "three additional CPU clock cycles are used for synchronization
 *     logic". Interpretation (D25): the conversion starts 3 cycles after the trigger is seen, with the
 *     prescaler reset at that moment.
 *   - Free running (ADATE = 1, ADTS = 000): a new conversion starts at the moment the previous one completes.
 * Channel and reference are locked when a conversion starts (DS p. 251).
 *
 * The result. DS p. 256: ADC = VIN·1024/VREF. The data sheet's accuracy definitions (DS pp. 254-255) place
 * the ideal converter's first transition at 0.5 LSB and its last (0x3FE to 0x3FF) at 1.5 LSB below VREF,
 * so the ideal converter rounds: code = round(VIN·1024/VREF), at most 0x3FF (D26). The real converter's
 * absolute accuracy is ±2 LSB (DS p. 246); its offset and gain errors are not modelled.
 *
 * The sample-and-hold capacitor (14 pF, Figure 24-8) keeps the last voltage it sampled. A channel whose pin
 * floats therefore reads the previous channel's voltage, which is what a real floating input tends to do;
 * the emulator reports it.
 */
#include "avr_internal.h"

#define VBG_MV 1100u   /* bandgap reference, typical; 1.0-1.2 V (DS p. 314, Table 29-11) */

/* Each diagnostic is given once for a configuration; bits of adc.warned: */
#define W_FLOAT(m)   (1u << (m))      /* channel m read while its input floats (cleared when it stops floating) */
#define W_AREF_FLOAT (1u << 16)
#define W_REFS_RES   (1u << 17)
#define W_MUX_RES    (1u << 18)
#define W_ABSENT     (1u << 19)
#define W_SHORTED    (1u << 20)
static void once(avr_t *avr, uint32_t bit, avr_diag_t code, uint32_t arg) {
    if (avr->adc.warned & bit) return;
    avr->adc.warned |= bit;
    avr_diag(avr, code, arg);
}

static inline bool adc_on(const avr_t *avr) {
    return GETBIT(avr->data[R_ADCSRA], 7) && !GETBIT(avr->data[R_PRR], 0);    /* ADEN, PRADC */
}
static inline uint32_t adc_div(const avr_t *avr) {
    static const uint32_t d[8] = { 2, 2, 4, 8, 16, 32, 64, 128 };            /* DS p. 259, Table 24-5 */
    return d[avr->data[R_ADCSRA] & 7];
}

void adc_reset(avr_t *avr) {
    uint32_t aref = avr->adc.aref_mv, sh = avr->adc.sh_mv;   /* charges on capacitors survive a reset */
    avr_memset(&avr->adc, 0, sizeof avr->adc);
    avr->adc.aref_mv = aref; avr->adc.sh_mv = sh;
    avr->adc.first = true;
    acomp_inputs_changed(avr, avr->cycles);
}

/* ---- inputs and references ---------------------------------------------------------------------- */

/* The temperature sensor, typical values: -45 °C 242 mV, +25 °C 314 mV, +85 °C 380 mV (DS p. 256,
 * Table 24-2); straight lines between the points, and beyond them. */
static uint32_t temp_sensor_mv(const avr_t *avr) {
    int32_t t = avr->temp_cc - 2500;                          /* hundredths of a degree from 25 °C */
    int32_t mv = t <= 0 ? 314 + (t * 72 - 3500) / 7000        /* 72 mV over 70 °C, rounded */
                        : 314 + (t * 66 + 3000) / 6000;       /* 66 mV over 60 °C */
    return mv < 0 ? 0u : (uint32_t)mv;
}

/* The voltage on ADC channel `mux` (DS p. 258, Table 24-4). *fl: nothing defines it. */
static uint32_t channel_mv(avr_t *avr, unsigned mux, bool *fl) {
    *fl = false;
    if (mux <= 5) {
        *fl = avr_pin_floating(avr, AVR_PORTC, (int)mux);
        return avr->port[AVR_PORTC].mv[mux];
    }
    switch (mux) {
    case 6: case 7: once(avr, W_ABSENT, AVR_DIAG_INVALID_CONFIG, AVR_CFG_ADC_CHANNEL_ABSENT); *fl = true; return 0;
    case 8:  return temp_sensor_mv(avr);
    case 14: return VBG_MV;
    case 15: return 0;
    default: once(avr, W_MUX_RES, AVR_DIAG_INVALID_CONFIG, AVR_CFG_ADC_MUX_RESERVED); return 0;
    }
}

/* What is on the AREF pin now. With REFS = 01 or 11 (and the ADC enabled) the chip connects AVCC or the
 * 1.1 V reference to AREF; with 00 the internal reference is off and AREF is whatever is applied to it
 * (DS p. 252, p. 257). On the Uno, AREF has only a 100 nF capacitor to ground (board file: C on AREF), which
 * keeps the last voltage when nothing drives the pin. Simplification: the capacitor charges at once. */
void adc_update_aref(avr_t *avr) {
    unsigned refs = (avr->data[R_ADMUX] >> 6) & 3;
    bool internal = adc_on(avr) && (refs == 1 || refs == 3);
    if (avr->aref_ext_mv != AVR_AREF_NONE) {
        if (internal) once(avr, W_SHORTED, AVR_DIAG_INVALID_CONFIG, AVR_CFG_AREF_SHORTED);
        avr->adc.aref_mv = avr->aref_ext_mv;
    } else if (internal) {
        avr->adc.aref_mv = refs == 1 ? avr->vcc_mv : VBG_MV;
    }
}

static uint32_t reference_mv(avr_t *avr, unsigned refs) {
    adc_update_aref(avr);
    if (refs == 2) once(avr, W_REFS_RES, AVR_DIAG_INVALID_CONFIG, AVR_CFG_ADC_REFS_RESERVED);
    if (avr->aref_ext_mv != AVR_AREF_NONE) return avr->aref_ext_mv;   /* shorted: the source wins (reported) */
    if (refs == 1) return avr->vcc_mv;
    if (refs == 3) return VBG_MV;
    once(avr, W_AREF_FLOAT, AVR_DIAG_FLOATING_INPUT_READ, 0x100);      /* AREF chosen, nothing applied */
    return avr->adc.aref_mv;
}

/* ---- conversions --------------------------------------------------------------------------------- */
enum { CONV_FIRST, CONV_NORMAL, CONV_AUTO };

static void start(avr_t *avr, uint64_t at, int kind) {
    avr_adc_t *a = &avr->adc;
    uint32_t n = adc_div(avr);
    if (kind == CONV_FIRST || (kind != CONV_AUTO && a->first)) kind = CONV_FIRST;
    a->first = false;
    a->converting = true;
    a->sampled = false;
    a->mux = (uint8_t)(avr->data[R_ADMUX] & 0x0F);
    a->refs = (uint8_t)((avr->data[R_ADMUX] >> 6) & 3);
    /* sample-and-hold and length in half ADC clocks (Table 24-1) */
    uint32_t sh2 = kind == CONV_FIRST ? 27 : kind == CONV_AUTO ? 4 : 3;
    uint32_t len2 = kind == CONV_FIRST ? 50 : kind == CONV_AUTO ? 27 : 26;
    a->sh_at = at + (uint64_t)sh2 * n / 2;
    a->done_at = at + (uint64_t)len2 * n / 2;
    avr->data[R_ADCSRA] |= 0x40;                                   /* ADSC reads 1 while converting */
    uint32_t f = (CPU_HZ >> avr->clk_shift) / n;
    if (f < 50000 || f > 200000) avr_spec_warn(avr, AVR_SPEC_ADC_CLOCK);   /* DS p. 249 */
}

static void sample(avr_t *avr) {
    avr_adc_t *a = &avr->adc;
    bool fl;
    uint32_t vin = channel_mv(avr, a->mux, &fl);
    if (fl) { vin = a->sh_mv; once(avr, W_FLOAT(a->mux), AVR_DIAG_FLOATING_INPUT_READ, 0x200u | a->mux); }
    else a->warned &= ~W_FLOAT(a->mux);
    a->sh_mv = vin;
    uint32_t vref = reference_mv(avr, a->refs);
    uint32_t code;
    if (vref == 0) code = vin ? 0x3FF : 0;
    else {
        code = (uint32_t)(((uint64_t)vin * 1024u + vref / 2) / vref);   /* round (D26) */
        if (code > 0x3FF) code = 0x3FF;
    }
    a->code = (uint16_t)code;
    a->sampled = true;
}

static void complete(avr_t *avr, uint64_t at) {
    avr_adc_t *a = &avr->adc;
    if (!a->sampled) sample(avr);
    a->converting = false;
    if (!a->locked) a->result = a->code;                           /* ADCL/ADCH follow ADLAR when read */
    avr->data[R_ADCSRA] |= 0x10;                                   /* ADIF */
    bool free_running = GETBIT(avr->data[R_ADCSRA], 5) && (avr->data[R_ADCSRB] & 7) == 0;
    if (free_running) start(avr, at, CONV_NORMAL);                 /* ADSC stays high */
    else avr->data[R_ADCSRA] &= (uint8_t)~0x40;
}

/* The level of the selected auto-trigger source (DS p. 260, Table 24-6). */
static uint8_t trigger_level(const avr_t *avr) {
    const uint8_t *d = avr->data;
    switch (d[R_ADCSRB] & 7) {
    case 1: return GETBIT(d[R_ACSR], 4);    /* analog comparator: ACI */
    case 2: return GETBIT(d[R_EIFR], 0);    /* INTF0 */
    case 3: return GETBIT(d[R_TIFR0], 1);   /* OCF0A */
    case 4: return GETBIT(d[R_TIFR0], 0);   /* TOV0 */
    case 5: return GETBIT(d[R_TIFR1], 2);   /* OCF1B */
    case 6: return GETBIT(d[R_TIFR1], 0);   /* TOV1 */
    case 7: return GETBIT(d[R_TIFR1], 5);   /* ICF1 */
    default: return 0;
    }
}

void adc_tick(avr_t *avr, uint64_t from, uint64_t to) {
    (void)from;
    avr_adc_t *a = &avr->adc;
    if (!adc_on(avr)) return;
    if (GETBIT(avr->data[R_ADCSRA], 5) && (avr->data[R_ADCSRB] & 7)) {   /* auto trigger on a rising edge */
        uint8_t lvl = trigger_level(avr);
        if (lvl && !a->trig_prev && !a->converting) {
            uint64_t t = to + 3;                                    /* synchronisation (D25) */
            a->presc_base = t;
            start(avr, t, CONV_AUTO);
        }
        a->trig_prev = lvl;
    }
    while (a->converting) {
        if (!a->sampled && a->sh_at <= to) sample(avr);
        if (a->done_at <= to) complete(avr, a->done_at);
        else break;
    }
}

uint64_t adc_next_event(const avr_t *avr) {
    const avr_adc_t *a = &avr->adc;
    if (!a->converting || !adc_on(avr)) return UINT64_MAX;
    return a->sampled ? a->done_at : a->sh_at;
}

/* SLEEP in ADC noise reduction mode starts a conversion (DS p. 49). */
void adc_enter_sleep(avr_t *avr, unsigned mode) {
    avr_adc_t *a = &avr->adc;
    if (mode != 1 || !adc_on(avr) || a->converting) return;
    uint32_t n = adc_div(avr);
    uint64_t k = (avr->cycles - a->presc_base) / n + 1;
    start(avr, a->presc_base + k * n, CONV_NORMAL);
}

void adc_write(avr_t *avr, uint16_t addr, uint8_t v) {
    avr_adc_t *a = &avr->adc;
    if (addr == R_ADCSRA) {
        uint8_t old = avr->data[R_ADCSRA];
        uint8_t keep = (uint8_t)(v & 0xAF);                         /* ADEN, ADATE, ADIE, ADPS */
        keep |= (uint8_t)(old & 0x50 & ~(v & 0x10));                /* ADSC kept; ADIF cleared by writing one */
        avr->data[R_ADCSRA] = keep;
        bool was_on = GETBIT(old, 7), now_on = GETBIT(v, 7);
        if (was_on && !now_on) {                                    /* turning the ADC off ends a conversion */
            a->converting = false;
            avr->data[R_ADCSRA] &= (uint8_t)~0x40;
        }
        if (!was_on && now_on) { a->presc_base = avr->write_at; a->first = true; }
        adc_update_aref(avr);
        if ((v & 0x40) && adc_on(avr) && !a->converting) {          /* ADSC: at the next ADC clock edge */
            uint32_t n = adc_div(avr);
            uint64_t k = (avr->write_at - a->presc_base) / n + 1;
            start(avr, a->presc_base + k * n, a->first ? CONV_FIRST : CONV_NORMAL);
        }
        acomp_inputs_changed(avr, avr->write_at);                   /* ADEN decides ACME's effect */
    } else if (addr == R_ADMUX) {
        avr->data[R_ADMUX] = (uint8_t)(v & 0xEF);
        a->warned &= ~(W_AREF_FLOAT | W_REFS_RES | W_MUX_RES | W_ABSENT | W_SHORTED);   /* a new configuration */
        adc_update_aref(avr);
        acomp_inputs_changed(avr, avr->write_at);
    } else if (addr == R_ADCSRB) {
        avr->data[R_ADCSRB] = (uint8_t)(v & 0x47);
        acomp_inputs_changed(avr, avr->write_at);
    } else if (addr == R_DIDR0) {
        avr->data[R_DIDR0] = (uint8_t)(v & 0x3F);
    } else if (addr == R_DIDR1) {
        avr->data[R_DIDR1] = (uint8_t)(v & 0x03);
    }
}

/* ADCL then ADCH (DS p. 247, p. 259): reading ADCL blocks updates until ADCH is read. */
uint8_t adc_read(avr_t *avr, uint16_t addr) {
    uint16_t r = avr->adc.result;
    bool left = GETBIT(avr->data[R_ADMUX], 5);                      /* ADLAR acts at once (DS p. 257) */
    if (addr == R_ADCL) {
        avr->adc.locked = true;
        return left ? (uint8_t)((r & 3) << 6) : (uint8_t)r;
    }
    avr->adc.locked = false;
    return left ? (uint8_t)(r >> 2) : (uint8_t)(r >> 8);
}

/* ---- analog comparator ----------------------------------------------------------------------------- */
/* Positive input: AIN0 (PD6) or the bandgap (ACBG). Negative input: AIN1 (PD7), or an ADC channel when
 * ACME = 1, the ADC is off and PRADC = 0 (DS p. 243, Table 23-1). ACO follows after "1 - 2 clock cycles"
 * of synchronisation (DS p. 244); the emulator uses 2 (D27). With ACD = 1 the comparator is off and its
 * output is taken as 0 (D27). */
void acomp_inputs_changed(avr_t *avr, uint64_t at) {
    avr_adc_t *a = &avr->adc;
    uint8_t acsr = avr->data[R_ACSR];
    uint8_t raw = 0;
    if (!GETBIT(acsr, 7)) {
        uint32_t pos = GETBIT(acsr, 6) ? VBG_MV : avr->port[AVR_PORTD].mv[6];
        uint32_t neg;
        bool acme = GETBIT(avr->data[R_ADCSRB], 6) && !GETBIT(avr->data[R_ADCSRA], 7) && !GETBIT(avr->data[R_PRR], 0);
        if (acme) {
            unsigned m = avr->data[R_ADMUX] & 7;
            neg = m <= 5 ? avr->port[AVR_PORTC].mv[m] : 0;
        } else neg = avr->port[AVR_PORTD].mv[7];
        raw = pos > neg;
    }
    if (raw != a->ac_raw) { a->ac_raw = raw; a->ac_at = at + 2; }
}

void acomp_tick(avr_t *avr, uint64_t from, uint64_t to) {
    (void)from;
    avr_adc_t *a = &avr->adc;
    if (!a->ac_at || a->ac_at > to) return;
    a->ac_at = 0;
    if (a->ac_sync == a->ac_raw) return;
    a->ac_sync = a->ac_raw;
    uint8_t acsr = avr->data[R_ACSR];
    avr->data[R_ACSR] = (uint8_t)((acsr & ~0x20) | (a->ac_sync << 5));
    unsigned acis = acsr & 3;                                       /* DS p. 245, Table 23-2 */
    if (acis == 0 || (acis == 2 && !a->ac_sync) || (acis == 3 && a->ac_sync)) avr->data[R_ACSR] |= 0x10;
    timer1_icp_comparator(avr, a->ac_sync);
}

uint64_t acomp_next_event(const avr_t *avr) { return avr->adc.ac_at ? avr->adc.ac_at : UINT64_MAX; }

void acomp_write(avr_t *avr, uint8_t v) {
    uint8_t old = avr->data[R_ACSR];
    uint8_t nv = (uint8_t)((v & 0xCF) | (old & 0x20));             /* ACO is read-only */
    if (!(v & 0x10)) nv |= (uint8_t)(old & 0x10);                  /* ACI: cleared by writing one */
    avr->data[R_ACSR] = nv;
    if ((v & 3) == 1) avr_diag(avr, AVR_DIAG_INVALID_CONFIG, AVR_CFG_ACIS_RESERVED);
    acomp_inputs_changed(avr, avr->write_at);
}
