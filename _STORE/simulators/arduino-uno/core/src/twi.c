/*
 * twi.c — the 2-wire Serial Interface (TWI, "I²C"), DS §22, at the level of the SDA (PC4) and SCL (PC5) pins.
 *
 * The bus is wired-AND: every device can only pull a line low or let go; a pull-up makes it high. The TWI
 * pulls through the port override of Table 14-7 (gpio.c); the internal pull-ups stay under PORTC4/5.
 *
 * Structure, following the data sheet's own division of the module (DS p. 221, Figure 22-9):
 *   - a bus monitor that watches both lines and recognises START (SDA falls while SCL is high), STOP (SDA
 *     rises while SCL is high) and data bits (sampled when SCL rises) (DS §22.3);
 *   - the Bus Interface Unit, a byte engine: 8 data bits, MSB first, then the ninth (acknowledge) bit, in
 *     which the receiver pulls SDA low for ACK (DS pp. 217-218);
 *   - the Address Match Unit: TWAR, the general call when TWGCE = 1, and the mask TWAMR (DS p. 222, p. 242);
 *   - the Control Unit: TWINT and the status codes of Tables 22-2 to 22-6 (DS pp. 227-237); while TWINT is
 *     set, SCL is held low (DS p. 222);
 *   - the master's bit-rate generator: SCL period = 16 + 2·TWBR·4^TWPS CPU cycles (DS p. 222).
 *
 * Interpretations (D28), where the data sheet gives no figure:
 *   - SCL's low and high halves are equal: T/2 each. The high half is counted from the moment SCL really is
 *     high, so a slave that stretches the low phase slows the bus, as DS p. 218 describes.
 *   - A device changes SDA one cycle after the SCL falling edge that calls for it, and every line change the
 *     TWI makes in answer to the bus happens one cycle after the bus event.
 *   - A START is followed by SCL falling T/2 later; a STOP releases SDA T/2 after SCL has risen.
 *   - TWINT and TWSR change together (the data sheet updates TWSR "in the next clock cycle").
 *   - After a STOP received as an addressed slave (status 0xA0), and after a lost arbitration (0x38), TWINT is
 *     set but SCL is not held: the TWI is no longer part of a transfer.
 */
#include "avr_internal.h"

enum { ROLE_NONE = 0, ROLE_MT, ROLE_MR, ROLE_SR, ROLE_ST };
enum { LINE_SDA = 0, LINE_SCL = 1 };
enum {                              /* the master's clock generator */
    GEN_NONE = 0,
    GEN_WAIT,                       /* TWINT is set: wait for software */
    GEN_START_SDA,                  /* pull SDA low (the START) */
    GEN_START_SCL,                  /* pull SCL low, then TWINT */
    GEN_RELEASE_SCL,                /* end of a low half: release SCL */
    GEN_WAIT_HIGH,                  /* SCL released; waiting for it to be high */
    GEN_PULL_SCL,                   /* end of a high half: pull SCL low */
    GEN_RS_RELEASE_SDA,             /* repeated START: release SDA while SCL is low */
    GEN_RS_RELEASE_SCL,
    GEN_RS_WAIT_HIGH,
    GEN_STOP_PULL_SDA,              /* STOP: SDA low while SCL is low */
    GEN_STOP_RELEASE_SCL,
    GEN_STOP_WAIT_HIGH,
    GEN_STOP_RELEASE_SDA            /* SDA rises while SCL is high: the STOP */
};

static inline bool twi_on(const avr_t *avr) {
    return GETBIT(avr->data[R_TWCR], 2) && !GETBIT(avr->data[R_PRR], 7);       /* TWEN, PRTWI */
}
static inline uint32_t half_period(const avr_t *avr) {
    static const uint32_t ps[4] = { 1, 4, 16, 64 };                            /* DS p. 241, Table 22-7 */
    return (16u + 2u * avr->data[R_TWBR] * ps[avr->data[R_TWSR] & 3]) / 2u;
}
static inline bool is_master(const avr_t *avr) { return avr->twi.role == ROLE_MT || avr->twi.role == ROLE_MR; }

void twi_reset(avr_t *avr) {
    avr_memset(&avr->twi, 0, sizeof avr->twi);
    avr->twi.scl = 1; avr->twi.sda = 1;
}

/* ---- lines ----------------------------------------------------------------------------------------- */
static void line_now(avr_t *avr, int line, int pull, uint64_t at) {
    uint8_t *p = line == LINE_SDA ? &avr->twi.pull_sda : &avr->twi.pull_scl;
    if (*p == (uint8_t)pull) return;
    *p = (uint8_t)pull;
    gpio_update(avr, AVR_PORTC, at);
}
/* A line change one cycle from now (D28). Later requests for the same line replace earlier ones. */
static void line_later(avr_t *avr, int line, int pull, uint64_t at) {
    avr_twi_t *t = &avr->twi;
    for (int i = 0; i < t->qn; i++)
        if (t->q[i].line == line) { t->q[i].at = at + 1; t->q[i].pull = (uint8_t)pull; return; }
    if (t->qn < AVR_TWI_QUEUE) { t->q[t->qn].at = at + 1; t->q[t->qn].line = (uint8_t)line; t->q[t->qn].pull = (uint8_t)pull; t->qn++; }
}
static void sda_bit_later(avr_t *avr, int bit, uint64_t at) { line_later(avr, LINE_SDA, !bit, at); }

/* ---- the control unit -------------------------------------------------------------------------------- */
static void set_twint(avr_t *avr, uint8_t status, bool hold, uint64_t at) {
    avr->data[R_TWCR] |= 0x80;
    avr->data[R_TWSR] = (uint8_t)((status & 0xF8) | (avr->data[R_TWSR] & 3));
    if (hold) { avr->twi.hold = true; line_later(avr, LINE_SCL, 1, at); }
}

/* Leave the bus alone: no role, both lines released. */
static void drop_out(avr_t *avr, uint64_t at) {
    avr_twi_t *t = &avr->twi;
    t->role = ROLE_NONE; t->sending = false; t->ack_out = false; t->addr_byte = false;
    t->gen = GEN_NONE; t->hold = false;
    line_later(avr, LINE_SDA, 0, at);
    line_later(avr, LINE_SCL, 0, at);
}

static bool address_matches(const avr_t *avr, uint8_t sla, bool *gc) {
    uint8_t twar = avr->data[R_TWAR], mask = (uint8_t)(avr->data[R_TWAMR] & 0xFE);
    *gc = (sla == 0x00) && GETBIT(twar, 0);                    /* general call + write, TWGCE = 1 */
    if (*gc) return true;
    return ((sla ^ twar) & 0xFE & (uint8_t)~mask) == 0;
}

/* ---- the bus monitor -------------------------------------------------------------------------------- */
/* START and STOP happen while SCL is high. The rising edge that began this high phase was counted as a bit
 * in on_scl_rise, but it was not one: the bits completed before it are bits - 1. */
static inline uint8_t bits_done(const avr_twi_t *t) { return t->bits ? (uint8_t)(t->bits - 1) : 0; }

static void on_start(avr_t *avr, uint64_t at) {
    avr_twi_t *t = &avr->twi;
    if ((is_master(avr) || t->role == ROLE_SR || t->role == ROLE_ST) && bits_done(t) != 0) {
        set_twint(avr, 0x00, false, at);                         /* bus error: START inside a byte (DS p. 237) */
        drop_out(avr, at);
    } else if ((t->role == ROLE_SR || t->role == ROLE_ST) && !is_master(avr)) {
        set_twint(avr, 0xA0, false, at);                         /* repeated START while addressed (Table 22-4) */
        t->role = ROLE_NONE;
    }
    t->bus_busy = true;
    t->bits = 0; t->shift = 0;
    t->addr_byte = true;
    t->lost = false;
    if (!is_master(avr)) { t->sending = false; t->ack_out = false; }
}

static void on_stop(avr_t *avr, uint64_t at) {
    avr_twi_t *t = &avr->twi;
    t->bus_busy = false;
    if (is_master(avr)) {
        if (bits_done(t) != 0) { set_twint(avr, 0x00, false, at); drop_out(avr, at); }
    } else if (t->role == ROLE_SR || t->role == ROLE_ST) {
        if (bits_done(t) != 0) { set_twint(avr, 0x00, false, at); drop_out(avr, at); }
        else set_twint(avr, 0xA0, false, at);                    /* STOP while addressed (Table 22-4) */
        t->role = ROLE_NONE;
    }
    t->addr_byte = false; t->bits = 0;
    if (t->want_start && twi_on(avr)) {                          /* TWSTA waits for the bus to be free */
        t->want_start = false;
        t->repeated = false;
        t->gen = GEN_START_SDA; t->gen_at = at + half_period(avr);   /* bus free time before the START */
    }
}

static void on_scl_rise(avr_t *avr, uint64_t at) {
    avr_twi_t *t = &avr->twi;
    /* the master's generator: SCL really is high now; the high half starts */
    if (t->gen == GEN_WAIT_HIGH)    { t->gen = GEN_PULL_SCL;         t->gen_at = at + half_period(avr); }
    if (t->gen == GEN_RS_WAIT_HIGH) { t->gen = GEN_START_SDA;        t->gen_at = at + half_period(avr); }
    if (t->gen == GEN_STOP_WAIT_HIGH) { t->gen = GEN_STOP_RELEASE_SDA; t->gen_at = at + half_period(avr); }
    if (!t->bus_busy) return;
    if (t->bits < 8) {
        uint8_t b = t->sda;
        /* arbitration: we let SDA go (sending a 1) but it is low: another master sends a 0 (DS p. 220) */
        if (t->sending && is_master(avr) && !t->pull_sda && !b && GETBIT(t->out, 7 - t->bits)) {
            t->lost = true;
            t->sending = false;
            t->role = ROLE_NONE;
            t->gen = GEN_NONE;
            line_later(avr, LINE_SDA, 0, at);
            line_later(avr, LINE_SCL, 0, at);
        }
        t->shift = (uint8_t)((t->shift << 1) | b);
        t->bits++;
        if (t->bits == 8) avr->data[R_TWDR] = t->shift;          /* TWDR holds the last byte on the bus */
    } else if (t->bits == 8) {
        t->ack_seen = !t->sda;
        t->bits = 9;
    }
}

static void on_scl_fall(avr_t *avr, uint64_t at) {
    avr_twi_t *t = &avr->twi;
    if (!t->bus_busy) return;
    if (t->bits >= 1 && t->bits <= 7) {
        if (t->sending) sda_bit_later(avr, GETBIT(t->out, 7 - t->bits), at);
        return;
    }
    if (t->bits == 8) {                                          /* the acknowledge bit comes next */
        if (t->addr_byte && !is_master(avr) && GETBIT(avr->data[R_TWCR], 6)) {   /* TWEA: answer our address */
            bool gc;
            if (address_matches(avr, t->shift, &gc)) {
                t->general_call = gc;
                t->role = (t->shift & 1) && !gc ? ROLE_ST : ROLE_SR;
                t->ack_out = true;
            }
        }
        if (!t->addr_byte && t->role == ROLE_SR) t->ack_out = GETBIT(avr->data[R_TWCR], 6);   /* TWEA decides */
        if (t->sending) { t->sending = false; line_later(avr, LINE_SDA, 0, at); }   /* let the receiver answer */
        if (t->ack_out) line_later(avr, LINE_SDA, 1, at);
        return;
    }
    if (t->bits != 9) return;
    /* the byte, with its acknowledge, is complete */
    bool acked = t->ack_seen;
    bool was_addr = t->addr_byte;
    if (t->ack_out) { t->ack_out = false; line_later(avr, LINE_SDA, 0, at); }
    t->bits = 0; t->shift = 0; t->addr_byte = false;
    uint8_t twdr = avr->data[R_TWDR];
    switch (t->role) {
    case ROLE_MT: case ROLE_MR:
        if (was_addr) {
            bool read = twdr & 1;
            t->role = read ? ROLE_MR : ROLE_MT;
            set_twint(avr, read ? (acked ? 0x40 : 0x48) : (acked ? 0x18 : 0x20), true, at);
        } else if (t->role == ROLE_MT) set_twint(avr, acked ? 0x28 : 0x30, true, at);
        else                           set_twint(avr, acked ? 0x50 : 0x58, true, at);
        t->gen = GEN_WAIT;
        break;
    case ROLE_SR:
        if (was_addr) {
            uint8_t st = t->general_call ? (t->lost ? 0x78 : 0x70) : (t->lost ? 0x68 : 0x60);
            set_twint(avr, st, true, at);
        } else {
            uint8_t st = t->general_call ? (acked ? 0x90 : 0x98) : (acked ? 0x80 : 0x88);
            set_twint(avr, st, true, at);
            if (!acked) t->role = ROLE_NONE;                     /* NACK returned: no longer addressed */
        }
        break;
    case ROLE_ST:
        if (was_addr) set_twint(avr, t->lost ? 0xB0 : 0xA8, true, at);
        else {
            uint8_t st = !acked ? 0xC0 : t->last_byte ? 0xC8 : 0xB8;
            set_twint(avr, st, true, at);
            if (st != 0xB8) t->role = ROLE_NONE;                 /* Table 22-5: switched to not addressed */
        }
        break;
    default:
        if (t->lost) set_twint(avr, 0x38, false, at);            /* arbitration lost, not addressed */
        break;
    }
    t->lost = false;
}

void twi_bus_changed(avr_t *avr, uint64_t at) {
    avr_twi_t *t = &avr->twi;
    uint8_t scl = (uint8_t)GETBIT(avr->port[AVR_PORTC].level, 5), sda = (uint8_t)GETBIT(avr->port[AVR_PORTC].level, 4);
    uint8_t oscl = t->scl, osda = t->sda;
    t->scl = scl; t->sda = sda;
    if (!twi_on(avr)) return;
    if (scl != oscl) { if (scl) on_scl_rise(avr, at); else on_scl_fall(avr, at); }
    if (sda != osda && scl && oscl) { if (!sda) on_start(avr, at); else on_stop(avr, at); }
}

/* ---- the master's clock generator ---------------------------------------------------------------- */
static void generator_step(avr_t *avr) {
    avr_twi_t *t = &avr->twi;
    uint64_t now = t->gen_at;
    uint32_t h = half_period(avr);
    switch (t->gen) {
    case GEN_START_SDA:
        if (!t->repeated && (t->bus_busy || !t->scl || !t->sda)) {    /* bus taken meanwhile: wait for STOP */
            t->want_start = true; t->gen = GEN_NONE; return;
        }
        t->role = ROLE_MT;                                        /* until SLA+R/W says otherwise */
        line_now(avr, LINE_SDA, 1, now);                          /* START: SDA falls while SCL is high */
        t->gen = GEN_START_SCL; t->gen_at = now + h;
        return;
    case GEN_START_SCL:
        t->gen = GEN_WAIT;
        line_now(avr, LINE_SCL, 1, now);
        set_twint(avr, t->repeated ? 0x10 : 0x08, false, now);   /* Table 22-2: START / repeated START sent */
        t->hold = true;
        return;
    case GEN_RELEASE_SCL:
        t->gen = GEN_WAIT_HIGH;                                   /* set first: on_scl_rise continues */
        line_now(avr, LINE_SCL, 0, now);
        return;
    case GEN_PULL_SCL:
        t->gen = GEN_RELEASE_SCL; t->gen_at = now + h;            /* may become GEN_WAIT in on_scl_fall */
        line_now(avr, LINE_SCL, 1, now);
        return;
    case GEN_RS_RELEASE_SDA:
        line_now(avr, LINE_SDA, 0, now);
        t->gen = GEN_RS_RELEASE_SCL; t->gen_at = now + h;
        return;
    case GEN_RS_RELEASE_SCL:
        t->gen = GEN_RS_WAIT_HIGH;
        line_now(avr, LINE_SCL, 0, now);
        return;
    case GEN_STOP_PULL_SDA:
        line_now(avr, LINE_SDA, 1, now);
        t->gen = GEN_STOP_RELEASE_SCL; t->gen_at = now + h;
        return;
    case GEN_STOP_RELEASE_SCL:
        t->gen = GEN_STOP_WAIT_HIGH;
        line_now(avr, LINE_SCL, 0, now);
        return;
    case GEN_STOP_RELEASE_SDA:
        t->gen = GEN_NONE;
        t->role = ROLE_NONE;
        avr->data[R_TWCR] &= (uint8_t)~0x10;                     /* TWSTO cleared when the STOP is done */
        avr->data[R_TWSR] = (uint8_t)(0xF8 | (avr->data[R_TWSR] & 3));
        line_now(avr, LINE_SDA, 0, now);                          /* SDA rises: STOP (on_stop runs) */
        return;
    default:
        return;
    }
}

static bool generator_timed(const avr_twi_t *t) {
    return t->gen == GEN_START_SDA || t->gen == GEN_START_SCL || t->gen == GEN_RELEASE_SCL || t->gen == GEN_PULL_SCL ||
           t->gen == GEN_RS_RELEASE_SDA || t->gen == GEN_RS_RELEASE_SCL || t->gen == GEN_STOP_PULL_SDA ||
           t->gen == GEN_STOP_RELEASE_SCL || t->gen == GEN_STOP_RELEASE_SDA;
}

void twi_tick(avr_t *avr, uint64_t from, uint64_t to, bool io_clock) {
    (void)from;
    avr_twi_t *t = &avr->twi;
    for (int guard = 0; guard < 64; guard++) {
        uint64_t best = UINT64_MAX; int which = -1;
        for (int i = 0; i < t->qn; i++) if (t->q[i].at < best) { best = t->q[i].at; which = i; }
        bool gen_due = io_clock && generator_timed(t) && t->gen_at <= to && t->gen_at < best;
        if (gen_due) { generator_step(avr); continue; }
        if (which < 0 || best > to) return;
        uint8_t line = t->q[which].line, pull = t->q[which].pull;
        t->q[which] = t->q[--t->qn];
        line_now(avr, line, pull, best);
    }
}

uint64_t twi_next_event(const avr_t *avr, bool io_clock) {
    const avr_twi_t *t = &avr->twi;
    uint64_t best = UINT64_MAX;
    for (int i = 0; i < t->qn; i++) if (t->q[i].at < best) best = t->q[i].at;
    if (io_clock && generator_timed(t) && t->gen_at < best) best = t->gen_at;
    return best;
}

/* ---- registers ----------------------------------------------------------------------------------------- */
void twi_write(avr_t *avr, uint16_t a, uint8_t v) {
    avr_twi_t *t = &avr->twi;
    switch (a) {
    case R_TWBR:  avr->data[a] = v; return;
    case R_TWSR:  avr->data[a] = (uint8_t)((avr->data[a] & 0xF8) | (v & 3)); return;   /* TWPS only */
    case R_TWAR:  avr->data[a] = v; return;
    case R_TWAMR: avr->data[a] = (uint8_t)(v & 0xFE); return;
    case R_TWDR:
        /* writable only while TWINT is set; otherwise TWWC (DS p. 240) */
        if (GETBIT(avr->data[R_TWCR], 7)) { avr->data[a] = v; avr->data[R_TWCR] &= (uint8_t)~0x08; }
        else avr->data[R_TWCR] |= 0x08;
        return;
    case R_TWCR: break;
    default: return;
    }
    /* TWCR */
    uint8_t old = avr->data[R_TWCR];
    bool was_on = twi_on(avr);
    uint8_t nv = (uint8_t)((v & 0x75) | (old & 0x08));            /* TWEA TWSTA TWSTO TWEN TWIE; TWWC kept */
    if (!(v & 0x80)) nv |= (uint8_t)(old & 0x80);                 /* TWINT: cleared by writing one */
    avr->data[R_TWCR] = nv;
    uint64_t at = avr->write_at;
    if (!twi_on(avr)) {                                           /* TWEN = 0 ends everything (DS p. 240) */
        if (was_on) { uint8_t scl = t->scl, sda = t->sda; twi_reset(avr); t->scl = scl; t->sda = sda; }
        gpio_update(avr, AVR_PORTC, at);
        return;
    }
    if (!was_on) {
        t->scl = (uint8_t)GETBIT(avr->port[AVR_PORTC].level, 5);
        t->sda = (uint8_t)GETBIT(avr->port[AVR_PORTC].level, 4);
        gpio_update(avr, AVR_PORTC, at);
    }
    if (!(v & 0x80)) return;                                      /* TWINT not written: nothing starts */

    uint32_t h = half_period(avr);
    bool sta = GETBIT(nv, 5), sto = GETBIT(nv, 4);
    if (is_master(avr)) {
        t->hold = false;
        if (sto) {                                                /* STOP (then START if TWSTA too) */
            t->gen = GEN_STOP_PULL_SDA; t->gen_at = at + 1;
            if (sta) t->want_start = true;
        } else if (sta) {                                         /* repeated START */
            t->repeated = true;
            t->gen = GEN_RS_RELEASE_SDA; t->gen_at = at + 1;
        } else {                                                  /* the next byte */
            bool addr = (avr->data[R_TWSR] & 0xF8) == 0x08 || (avr->data[R_TWSR] & 0xF8) == 0x10;
            t->addr_byte = addr;
            if (addr || t->role == ROLE_MT) {
                t->out = avr->data[R_TWDR];
                t->sending = true;
                sda_bit_later(avr, GETBIT(t->out, 7), at);
            } else {                                              /* master receiver: ACK if TWEA */
                t->sending = false;
                t->ack_out = GETBIT(nv, 6);
                line_later(avr, LINE_SDA, 0, at);
            }
            t->gen = GEN_RELEASE_SCL; t->gen_at = at + h;
        }
        return;
    }
    /* not master */
    if (sto) {                                                    /* slave recovery: unaddressed, lines released */
        avr->data[R_TWCR] &= (uint8_t)~0x10;
        drop_out(avr, at);
    } else if (t->hold) {                                         /* addressed slave: carry on */
        t->hold = false;
        if (t->role == ROLE_ST) {
            t->out = avr->data[R_TWDR];
            t->sending = true;
            t->last_byte = !GETBIT(nv, 6);
            sda_bit_later(avr, GETBIT(t->out, 7), at);
        } else if (t->role == ROLE_SR) {
            t->ack_out = false;                                  /* decided at the end of the byte by TWEA */
        }
        line_later(avr, LINE_SCL, 0, at);
    }
    if (sta) {                                                    /* become master as soon as the bus is free */
        t->repeated = false;
        if (!t->bus_busy && t->scl && t->sda) { t->gen = GEN_START_SDA; t->gen_at = at + 1; }
        else t->want_start = true;
    }
}
