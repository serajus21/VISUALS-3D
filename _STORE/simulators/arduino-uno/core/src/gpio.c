/*
 * gpio.c — the I/O ports B, C and D (DS §14), and the external and pin-change interrupts (DS §13).
 *
 * Each pin is resolved to a voltage and a logic level from three things:
 *   1. what the chip drives: from DDxn, PORTxn and PUD (DS p. 86, Table 14-1), unless a peripheral has
 *      taken the pin over. The overrides follow the data sheet's tables of overriding signals:
 *      Port B, Tables 14-4 and 14-5 (DS pp. 93-94): SPI, Timer1 OC1A/OC1B, Timer2 OC2A;
 *      Port C, Table 14-7 (DS p. 96): the TWI's open-drain SDA and SCL;
 *      Port D, Tables 14-10 and 14-11 (DS p. 99): USART TXD/RXD, OC0A, OC0B, OC2B.
 *   2. what the outside world does (avr_pin_external, avr_pin_voltage): nothing, a strong source at 0 V,
 *      at VCC or at a given voltage, or only a pull-up resistor;
 *   3. the input thresholds: a voltage up to 0.3 VCC reads 0, from 0.6 VCC reads 1, and between the two the
 *      Schmitt trigger keeps the previous level (DS p. 322, Table 30-1, for VCC 2.4-5.5 V; 0.2 and 0.7 VCC
 *      below 2.4 V).
 * Ideal sources (Phase 1b simplification, stated): a driven pin sits exactly at 0 V or VCC, whatever the load.
 * Phase 4's circuit solver will replace this with output resistance and real currents. A pin that nothing
 * drives and nothing pulls "floats": it keeps its logic level and its last voltage.
 *
 * The synchroniser (DS p. 86-87, Figure 14-2): a level change at cycle t is seen in PINx by a read at
 * cycle t+1 or later. An `out` to PORTx followed directly by an `in` from PINx reads the old value;
 * with one `nop` between them, the new value (DS p. 87).
 */
#include "avr_internal.h"

static const uint8_t DDR_REG[3]  = { R_DDRB, R_DDRC, R_DDRD };
static const uint8_t PORT_REG[3] = { R_PORTB, R_PORTC, R_PORTD };
static const uint8_t PCMSK_REG[3] = { R_PCMSK0, R_PCMSK1, R_PCMSK2 };

void gpio_reset(avr_t *avr) {
    /* "The I/O ports of the AVR are immediately reset to their initial state" (DS p. 56):
     * DDR = PORT = 0, so every pin is an input without pull-up. */
    for (int p = 0; p < AVR_NPORTS; p++) {
        avr_port_t *pt = &avr->port[p];
        pt->usable = (uint8_t)(p == AVR_PORTD ? 0xFF : 0x3F);  /* PB6/PB7: crystal; PC6: RESET */
        pt->floating_warned = 0;
        for (int b = 0; b < 8; b++) pt->change_at[b] = 0;
        gpio_update(avr, p, avr->cycles);
        pt->prev_level = pt->level;
    }
    avr->int_last = (uint8_t)((GETBIT(avr->port[AVR_PORTD].level, 2)) | (GETBIT(avr->port[AVR_PORTD].level, 3) << 1));
}

static inline avr_drive_t as_input(bool pullup) { return pullup ? AVR_DRIVE_PULLUP : AVR_DRIVE_HIZ; }
static inline avr_drive_t as_output(int level) { return level ? AVR_DRIVE_HIGH : AVR_DRIVE_LOW; }

/* What the chip itself does to one pin. */
static avr_drive_t chip_drive(const avr_t *avr, int p, int b) {
    uint8_t ddr = GETBIT(avr->data[DDR_REG[p]], b), prt = GETBIT(avr->data[PORT_REG[p]], b);
    bool pud = GETBIT(avr->data[R_MCUCR], 4);
    bool pull = prt && !pud;
    int lvl;
    if (p == AVR_PORTB) {
        /* SPI (Tables 14-4, 14-5). The PRSPI bit is taken to switch the SPI off entirely (D24). */
        bool spe = GETBIT(avr->data[R_SPCR], 6) && !GETBIT(avr->data[R_PRR], 2);
        bool mstr = GETBIT(avr->data[R_SPCR], 4);
        switch (b) {
        case 1:
            if (ddr && timer1_oc_connected(avr, 0, &lvl)) return as_output(lvl);              /* OC1A */
            break;
        case 2:
            if (spe && !mstr) return as_input(pull);                                          /* SS, slave */
            if (ddr && timer1_oc_connected(avr, 1, &lvl)) return as_output(lvl);              /* OC1B */
            break;
        case 3:                                                                               /* MOSI / OC2A */
            if (spe && !mstr) return as_input(pull);
            if (ddr) {
                /* PVOE = SPE·MSTR + OC2A ENABLE; PVOV = SPI MSTR OUTPUT + OC2A (Table 14-5): the two are ORed */
                bool ov = false; int v = 0;
                if (spe && mstr) { ov = true; v |= avr->spi.mosi; }
                if (timer2_oc_connected(avr, 0, &lvl)) { ov = true; v |= lvl; }
                if (ov) return as_output(v);
            }
            break;
        case 4:                                                                               /* MISO */
            if (spe && mstr) return as_input(pull);
            if (spe && !mstr && ddr) return as_output(avr->spi.miso);
            break;
        case 5:                                                                               /* SCK */
            if (spe && !mstr) return as_input(pull);
            if (spe && mstr && ddr) return as_output(avr->spi.sck);
            break;
        }
    } else if (p == AVR_PORTC) {
        /* TWI (Table 14-7): TWEN takes SDA (PC4) and SCL (PC5); the driver only pulls low (DDOV = SDA_OUT,
         * PVOV = 0); the internal pull-up stays under PORTCn and PUD (PUOV = PORTCn·PUD-bar). */
        if ((b == 4 || b == 5) && GETBIT(avr->data[R_TWCR], 2) && !GETBIT(avr->data[R_PRR], 7)) {
            if (b == 4 ? avr->twi.pull_sda : avr->twi.pull_scl) return AVR_DRIVE_LOW;
            return as_input(pull);
        }
    } else {
        if (b == 1 && usart_drives_txd(avr, &lvl)) return as_output(lvl);                    /* TXEN0 (DS p. 98) */
        if (b == 0 && usart_owns_rxd(avr)) return as_input(pull);                             /* RXEN0 */
        if (b == 6 && ddr && timer0_oc_connected(avr, 0, &lvl)) return as_output(lvl);        /* OC0A */
        if (b == 5 && ddr && timer0_oc_connected(avr, 1, &lvl)) return as_output(lvl);        /* OC0B */
        if (b == 3 && ddr && timer2_oc_connected(avr, 1, &lvl)) return as_output(lvl);        /* OC2B */
    }
    if (ddr) return as_output(prt);
    return as_input(pull);
}

/* A level changed: pin-change and external-interrupt flags, peripherals that watch the pin, observers. */
static void level_changed(avr_t *avr, int p, int b, int level, uint64_t at) {
    if (GETBIT(avr->data[PCMSK_REG[p]], b)) avr->data[R_PCIFR] |= (uint8_t)BIT(p);   /* DS p. 79, 82 */
    if (p == AVR_PORTD && (b == 2 || b == 3)) {
        int n = b - 2;
        bool io_clock = !(avr->state == AVR_STATE_SLEEPING && avr->sleep_mode != 0);
        unsigned isc = (avr->data[R_EICRA] >> (2 * n)) & 3;
        if (io_clock && ((isc == 1) || (isc == 2 && !level) || (isc == 3 && level)))
            avr->data[R_EIFR] |= (uint8_t)BIT(n);                                       /* DS p. 80 */
    }
    if (p == AVR_PORTD && b == 4) timer0_t0_pin(avr, level);
    if (p == AVR_PORTD && b == 5) timer1_t1_pin(avr, level);
    if (p == AVR_PORTB && b == 0) timer1_icp_pin(avr, level);
    if (p == AVR_PORTB && (b == 2 || b == 5)) spi_pin_changed(avr, b, level, at);
    if (p == AVR_PORTC && (b == 4 || b == 5)) twi_bus_changed(avr, at);
    if (avr->on_pin) {
        /* An observer may answer at once (an external device reacting to the pin): changes it makes are
         * dated at this event (avr_pin_external), not at the end of the instruction being executed. */
        uint64_t saved = avr->callback_at;
        avr->in_callback++; avr->callback_at = at;
        avr->on_pin(avr->obs_ctx, avr, p, b, level, at);
        avr->in_callback--; avr->callback_at = saved;
    }
}

static void gpio_update_port(avr_t *avr, int p, uint64_t at);
void gpio_update(avr_t *avr, int p, uint64_t at) {
    avr->gpio_depth++;
    gpio_update_port(avr, p, at);
    avr->gpio_depth--;
    /* Phase 4: the host's circuit moved other pins while this port was resolved: resolve them all again (bounded:
       the host's solution settles, because it solves all its pins together) */
    for (int k = 0; k < 4 && avr->circuit_dirty && !avr->gpio_depth; k++) {
        avr->circuit_dirty = 0;
        avr->gpio_depth++;
        for (int q = 0; q < AVR_NPORTS; q++) gpio_update_port(avr, q, at);
        avr->gpio_depth--;
    }
}
static void gpio_update_port(avr_t *avr, int p, uint64_t at) {
    avr_port_t *pt = &avr->port[p];
    uint32_t vcc = avr->vcc_mv;
    /* input thresholds (DS p. 322, Table 30-1), in tenths of VCC */
    uint32_t vil10 = vcc < 2400 ? 2 : 3, vih10 = vcc < 2400 ? 7 : 6;
    bool analog_changed = false;
    for (int b = 0; b < 8; b++) {
        if (!GETBIT(pt->usable, b)) continue;
        avr_drive_t d = chip_drive(avr, p, b);
        avr_ext_t e = (avr_ext_t)pt->ext[b];
        if (e == AVR_EXT_CIRCUIT && avr->on_circuit) {
            /* Phase 4: the host's circuit solver gives the voltage, with the chip's own driver in its circuit;
               the input buffer reads that voltage, whoever drives the pin (DS p. 86, Figure 14-2: the input
               path is always connected) */
            uint32_t v = avr->on_circuit(avr->ckt_ctx, avr, p, b, d, at);
            int old = GETBIT(pt->level, b), lvl = old;
            if (v * 10u <= vil10 * vcc) lvl = 0;
            else if (v * 10u >= vih10 * vcc) lvl = 1;
            if (v != pt->mv[b] || GETBIT(pt->floating, b)) analog_changed = true;
            pt->mv[b] = v;
            pt->floating = (uint8_t)(pt->floating & ~BIT(b));
            if (lvl != old) {
                pt->prev_level = (uint8_t)((pt->prev_level & ~BIT(b)) | (old << b));
                pt->level = (uint8_t)((pt->level & ~BIT(b)) | (lvl << b));
                pt->change_at[b] = at;
                level_changed(avr, p, b, lvl, at);
            }
            continue;
        }
        bool ext_strong = e == AVR_EXT_LOW || e == AVR_EXT_HIGH || e == AVR_EXT_VOLTAGE;
        uint32_t vext = e == AVR_EXT_LOW ? 0 : e == AVR_EXT_HIGH ? vcc : pt->ext_mv[b];
        int old = GETBIT(pt->level, b), lvl = old;
        uint32_t v = pt->mv[b];
        bool fl = false;
        if (d == AVR_DRIVE_HIGH || d == AVR_DRIVE_LOW) {
            lvl = d == AVR_DRIVE_HIGH;
            v = lvl ? vcc : 0;
            if (ext_strong && vext != v) avr_diag(avr, AVR_DIAG_PIN_CONTENTION, (uint32_t)(p * 8 + b));
        } else if (ext_strong) {
            v = vext;
            if (v * 10u <= vil10 * vcc) lvl = 0;
            else if (v * 10u >= vih10 * vcc) lvl = 1;          /* in between: the Schmitt trigger keeps it */
        } else if (d == AVR_DRIVE_PULLUP || e == AVR_EXT_PULLUP) {
            lvl = 1; v = vcc;
        } else {
            fl = true;                                          /* floating: keeps level and voltage */
        }
        if (v != pt->mv[b] || fl != (bool)GETBIT(pt->floating, b)) analog_changed = true;
        pt->mv[b] = v;
        pt->floating = (uint8_t)((pt->floating & ~BIT(b)) | ((unsigned)fl << b));
        if (lvl != old) {
            pt->prev_level = (uint8_t)((pt->prev_level & ~BIT(b)) | (old << b));
            pt->level = (uint8_t)((pt->level & ~BIT(b)) | (lvl << b));
            pt->change_at[b] = at;
            level_changed(avr, p, b, lvl, at);
        }
    }
    if (analog_changed) acomp_inputs_changed(avr, at);
}

uint8_t gpio_read_pin_register(avr_t *avr, int p) {
    avr_port_t *pt = &avr->port[p];
    uint8_t v = 0;
    uint64_t k = avr->read_at;
    for (int b = 0; b < 8; b++) {
        if (!GETBIT(pt->usable, b)) continue;
        int now = GETBIT(pt->level, b), before = GETBIT(pt->prev_level, b);
        int seen = (k >= pt->change_at[b] + 1) ? now : before;    /* the synchroniser's delay */
        v |= (uint8_t)(seen << b);
    }
    /* Digital input disable: the PIN bit reads 0 (DS p. 245, p. 261), unless the pin-change interrupt of
     * that pin is enabled, which keeps the input buffer on (DIEOE/DIEOV, Tables 14-7, 14-8, 14-11). */
    uint8_t off = 0;
    if (p == AVR_PORTC) off = (uint8_t)(avr->data[R_DIDR0] & 0x3F);
    if (p == AVR_PORTD) off = (uint8_t)((avr->data[R_DIDR1] & 0x03) << 6);
    if (off) {
        uint8_t pc_on = GETBIT(avr->data[R_PCICR], p) ? avr->data[PCMSK_REG[p]] : 0;
        v &= (uint8_t)~(off & ~pc_on);
    }
    return v;
}

void gpio_update_all(avr_t *avr, uint64_t at) {
    for (int p = 0; p < AVR_NPORTS; p++) gpio_update(avr, p, at);
}

/* ---- public API ------------------------------------------------------------------------- */
static inline uint64_t host_now(avr_t *avr) {
    if (avr->in_callback) return avr->callback_at;
    avr->read_at = avr->cycles;
    return avr->cycles;
}

void avr_pin_external(avr_t *avr, int p, int b, avr_ext_t ext) {
    if (p < 0 || p >= AVR_NPORTS || b < 0 || b > 7) return;
    avr->port[p].ext[b] = (uint8_t)ext;
    gpio_update(avr, p, host_now(avr));
}

void avr_pin_voltage(avr_t *avr, int p, int b, uint32_t mv) {
    if (p < 0 || p >= AVR_NPORTS || b < 0 || b > 7) return;
    if (mv > avr->vcc_mv + 500u) avr_spec_warn(avr, AVR_SPEC_ADC_INPUT);   /* above VCC + 0.5 V: DS p. 308 */
    avr->port[p].ext_mv[b] = mv;
    avr->port[p].ext[b] = AVR_EXT_VOLTAGE;
    gpio_update(avr, p, host_now(avr));
}

void avr_set_circuit(avr_t *avr, void *ctx, avr_circuit_cb cb) { avr->ckt_ctx = ctx; avr->on_circuit = cb; }

void avr_circuit_changed(avr_t *avr) {
    avr->circuit_dirty = 1;
    if (avr->gpio_depth) return;                              /* the update in progress resolves them again */
    uint64_t at = host_now(avr);
    avr->circuit_dirty = 0;
    gpio_update_all(avr, at);
}

uint32_t avr_pin_millivolts(const avr_t *avr, int p, int b) {
    if (p < 0 || p >= AVR_NPORTS || b < 0 || b > 7) return 0;
    return avr->port[p].mv[b];
}

bool avr_pin_floating(const avr_t *avr, int p, int b) {
    if (p < 0 || p >= AVR_NPORTS || b < 0 || b > 7) return true;
    return GETBIT(avr->port[p].floating, b);
}

avr_drive_t avr_pin_drive(const avr_t *avr, int p, int b) {
    if (p < 0 || p >= AVR_NPORTS || b < 0 || b > 7 || !GETBIT(avr->port[p].usable, b)) return AVR_DRIVE_HIZ;
    return chip_drive(avr, p, b);
}

int avr_pin_level(const avr_t *avr, int p, int b) {
    if (p < 0 || p >= AVR_NPORTS || b < 0 || b > 7) return 0;
    return GETBIT(avr->port[p].level, b);
}
