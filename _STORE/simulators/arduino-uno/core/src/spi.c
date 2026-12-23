/*
 * spi.c — the Serial Peripheral Interface (DS §19), master and slave, at the level of the pins.
 *
 * Pins: SS = PB2, MOSI = PB3, MISO = PB4, SCK = PB5 (DS p. 91, Tables 14-3 to 14-5). SCK is also the
 * Uno's pin 13, so the L LED flickers while the SPI works, as on the real board.
 *
 * Data modes (DS p. 174, Table 19-2): CPOL gives SCK's idle level; with CPHA = 0 a bit is sampled on the
 * leading edge and the next one set up on the trailing edge, and the first bit is on the line before the
 * first edge; with CPHA = 1 a bit is set up on the leading edge and sampled on the trailing edge.
 * DORD = 0 sends the MSB first.
 *
 * Master timing (D23, an interpretation): the data sheet gives the SCK frequency (DS p. 177, Table 19-5) but
 * not the delay between writing SPDR and the first edge. The emulator starts the SCK clock at the SPDR write:
 * edge k (k = 1..16) falls k half-periods later, and SPIF rises with the 16th edge. A byte therefore takes
 * 8 SCK periods: 32 cycles at fosc/4. To be checked on the real board (for example with Timer1).
 *
 * Slave: the SPI follows the SCK and SS pins as the outside world (or another chip) drives them. When SS
 * rises, "the SPI slave will immediately reset the send and receive logic, and drop any partially received
 * data" (DS p. 174). A new bit appears on MISO one cycle after the SCK edge that calls for it (D23). There is
 * one shift register for both directions (Figure 19-1): a slave that does not write SPDR again sends back
 * the byte it has just received.
 * MISO while SS is high: the text says "When SS is driven high, all pins are inputs" (DS p. 174), but
 * Table 14-4 (DS p. 93) drives MISO from the SPI in slave mode whenever DDB4 = 1, without SS. The emulator
 * follows the table (SPEC 8.18, open).
 */
#include "avr_internal.h"

static inline bool spi_enabled(const avr_t *avr) {
    return GETBIT(avr->data[R_SPCR], 6) && !GETBIT(avr->data[R_PRR], 2);       /* SPE, PRSPI (D24) */
}
static inline bool master(const avr_t *avr) { return GETBIT(avr->data[R_SPCR], 4); }
static inline bool cpol(const avr_t *avr) { return GETBIT(avr->data[R_SPCR], 3); }
static inline bool cpha(const avr_t *avr) { return GETBIT(avr->data[R_SPCR], 2); }
static inline bool lsb_first(const avr_t *avr) { return GETBIT(avr->data[R_SPCR], 5); }

/* bit i (0 = first on the wire) of a byte */
static inline uint8_t wire_bit(const avr_t *avr, uint8_t byte, int i) {
    return (uint8_t)((byte >> (lsb_first(avr) ? i : 7 - i)) & 1);
}
static inline uint8_t put_bit(const avr_t *avr, uint8_t byte, int i, uint8_t b) {
    return (uint8_t)(byte | (b << (lsb_first(avr) ? i : 7 - i)));
}

void spi_reset(avr_t *avr) {
    avr_memset(&avr->spi, 0, sizeof avr->spi);
    avr->spi.slave_ss = 1;
}

static void finish_byte(avr_t *avr) {
    avr_spi_t *s = &avr->spi;
    s->busy = false;
    s->edges = 0;
    s->rx_buf = s->rx;
    s->tx = s->rx;                    /* the shift register now holds the received byte */
    s->rx = 0;
    avr->data[R_SPSR] |= 0x80;        /* SPIF */
}

/* Master: SS (PB2) is an input and is driven low -> the SPI becomes a slave and SPIF is set (DS p. 174). */
static bool check_master_ss(avr_t *avr) {
    if (!spi_enabled(avr) || !master(avr)) return false;
    if (GETBIT(avr->data[R_DDRB], 2) || GETBIT(avr->port[AVR_PORTB].level, 2)) return false;
    avr->data[R_SPCR] &= (uint8_t)~0x10;
    avr->spi.busy = false;
    avr->spi.edges = 0;
    avr->data[R_SPSR] |= 0x80;
    return true;     /* the caller updates the pins (from a pin change, gpio_update is already running) */
}

/* ---- master ---------------------------------------------------------------------------------------- */
static void master_edge(avr_t *avr, uint64_t at) {
    avr_spi_t *s = &avr->spi;
    int k = ++s->edges;                        /* 1..16 */
    bool leading = k & 1;
    int i = (k - 1) / 2;                       /* the bit this SCK period carries */
    s->sck = (uint8_t)!s->sck;
    bool sample_now = cpha(avr) ? !leading : leading;
    if (sample_now) s->rx = put_bit(avr, s->rx, i, (uint8_t)GETBIT(avr->port[AVR_PORTB].level, 4));
    else if (cpha(avr)) s->mosi = wire_bit(avr, s->tx, i);              /* CPHA = 1: set up on leading edges */
    else if (i + 1 < 8) s->mosi = wire_bit(avr, s->tx, i + 1);         /* CPHA = 0: next bit on trailing edges */
    gpio_update(avr, AVR_PORTB, at);
    if (k == 16) finish_byte(avr);
    else s->next_edge = at + s->half;
}

/* ---- slave ----------------------------------------------------------------------------------------- */
static void slave_present(avr_t *avr, uint8_t bit, uint64_t at) {
    avr->spi.miso_next = bit;
    avr->spi.slave_out_at = at + 1;
}

void spi_pin_changed(avr_t *avr, int b, int level, uint64_t at) {
    avr_spi_t *s = &avr->spi;
    if (b == 2) {
        s->slave_ss = (uint8_t)level;
        if (spi_enabled(avr) && master(avr)) { if (!level) check_master_ss(avr); return; }
        if (!spi_enabled(avr)) return;
        s->edges = 0; s->rx = 0;               /* SS high resets the logic; SS low starts a byte */
        s->busy = !level;
        if (!level && !cpha(avr)) slave_present(avr, wire_bit(avr, s->tx, 0), at);
        return;
    }
    /* b == 5: SCK */
    uint8_t prev = s->slave_sck;
    s->slave_sck = (uint8_t)level;
    if (!spi_enabled(avr) || master(avr) || s->slave_ss || prev == level) return;
    bool leading = level != cpol(avr);
    int k = ++s->edges;
    int i = (k - 1) / 2;
    bool sample_now = cpha(avr) ? !leading : leading;
    if (sample_now) s->rx = put_bit(avr, s->rx, i, (uint8_t)GETBIT(avr->port[AVR_PORTB].level, 3));
    else if (cpha(avr)) slave_present(avr, wire_bit(avr, s->tx, i), at);
    else if (i + 1 < 8) slave_present(avr, wire_bit(avr, s->tx, i + 1), at);
    if (k == 16) {
        finish_byte(avr);
        s->busy = true;                        /* SS is still low: ready for the next byte */
        if (!cpha(avr)) slave_present(avr, wire_bit(avr, s->tx, 0), at);
    }
}

/* ---- time ------------------------------------------------------------------------------------------- */
void spi_tick(avr_t *avr, uint64_t from, uint64_t to) {
    (void)from;
    avr_spi_t *s = &avr->spi;
    if (s->slave_out_at && s->slave_out_at <= to) {
        uint64_t at = s->slave_out_at;
        s->slave_out_at = 0;
        s->miso = s->miso_next;
        gpio_update(avr, AVR_PORTB, at);
    }
    while (s->busy && master(avr) && spi_enabled(avr) && s->next_edge <= to) master_edge(avr, s->next_edge);
}

uint64_t spi_next_event(const avr_t *avr) {
    const avr_spi_t *s = &avr->spi;
    uint64_t t = UINT64_MAX;
    if (s->busy && master(avr) && spi_enabled(avr)) t = s->next_edge;
    if (s->slave_out_at && s->slave_out_at < t) t = s->slave_out_at;
    return t;
}

/* ---- registers --------------------------------------------------------------------------------------- */
uint8_t spi_read(avr_t *avr, uint16_t a) {
    if (a == R_SPSR) {                          /* reading SPSR with SPIF or WCOL set arms their clearing */
        avr->spi.armed = (uint8_t)(avr->data[R_SPSR] & 0xC0);
        return avr->data[R_SPSR];
    }
    /* SPDR: the receive buffer; the access clears the flags armed by a read of SPSR (DS p. 177) */
    avr->data[R_SPSR] &= (uint8_t)~avr->spi.armed;
    avr->spi.armed = 0;
    return avr->spi.rx_buf;
}

void spi_write(avr_t *avr, uint16_t a, uint8_t v) {
    avr_spi_t *s = &avr->spi;
    if (a == R_SPCR) {
        uint8_t old = avr->data[R_SPCR];
        avr->data[R_SPCR] = v;
        if (!GETBIT(v, 6) || ((old ^ v) & 0x10)) { s->busy = false; s->edges = 0; s->rx = 0; }
        if (!s->busy) s->sck = cpol(avr);       /* SCK rests at CPOL (DS p. 176, Table 19-3) */
        if (spi_enabled(avr) && !master(avr)) {
            s->busy = !GETBIT(avr->port[AVR_PORTB].level, 2);
            s->slave_ss = (uint8_t)GETBIT(avr->port[AVR_PORTB].level, 2);
            s->slave_sck = (uint8_t)GETBIT(avr->port[AVR_PORTB].level, 5);
        }
        check_master_ss(avr);
        gpio_update(avr, AVR_PORTB, avr->write_at);
        return;
    }
    if (a == R_SPSR) {
        avr->data[R_SPSR] = (uint8_t)((avr->data[R_SPSR] & 0xC0) | (v & 0x01));   /* only SPI2X is writable */
        return;
    }
    /* SPDR */
    avr->data[R_SPSR] &= (uint8_t)~s->armed;
    s->armed = 0;
    bool in_byte = master(avr) ? s->busy : (s->busy && s->edges > 0);
    if (in_byte) { avr->data[R_SPSR] |= 0x40; return; }                         /* WCOL; the write is lost */
    s->tx = v;
    if (!spi_enabled(avr)) return;
    if (master(avr)) {
        static const uint32_t div[8] = { 4, 16, 64, 128, 2, 8, 32, 64 };          /* DS p. 177, Table 19-5 */
        uint32_t d = div[(avr->data[R_SPCR] & 3) | ((avr->data[R_SPSR] & 1) << 2)];
        s->busy = true; s->edges = 0; s->rx = 0;
        s->half = d / 2;
        s->sck = cpol(avr);
        if (!cpha(avr)) s->mosi = wire_bit(avr, v, 0);                            /* first bit before the first edge */
        s->next_edge = avr->write_at + s->half;
        gpio_update(avr, AVR_PORTB, avr->write_at);
    } else if (s->busy && !cpha(avr)) {
        slave_present(avr, wire_bit(avr, v, 0), avr->write_at);                   /* SS already low */
    }
}
