/*
 * usart.c — USART0 in asynchronous mode (DS §20), modelled at the pin.
 *
 * Baud-rate generator (DS p. 180-182): a counter reloaded from UBRR0 gives one pulse every (UBRR0 + 1)
 * system-clock cycles; a bit lasts 16 of those pulses (U2X0 = 0) or 8 (U2X0 = 1). Writing UBRR0L restarts
 * the generator. Here its pulses fall at baud_base + k * (UBRR0 + 1).
 *
 * Transmitter (DS pp. 185-189): UDR0 -> buffer -> shift register -> TXD (PD1), LSB first:
 * start bit 0, 5 to 9 data bits, optional parity, 1 or 2 stop bits. Bits begin on boundaries of the
 * transmit clock, baud_base + k * bit_length.
 *
 * Receiver (DS pp. 192-194): the line is sampled once per generator pulse. A high-to-low change starts the
 * start-bit check; sample 1 is the first low sample; samples 8, 9, 10 (normal) or 4, 5, 6 (double speed)
 * decide each bit by majority. Only the first stop bit is checked; a 0 there sets FE0. The next start bit
 * may be detected right after the stop bit's last voting sample (Figure 20-7).
 */
#include "avr_internal.h"

enum { RX_IDLE = 0, RX_START = 1, RX_DATA = 2 };
enum { F_FE = 0x10, F_DOR = 0x08, F_UPE = 0x04, F_B8 = 0x01 };

static inline uint32_t ubrr(const avr_t *avr) { return (uint32_t)(((avr->data[R_UBRR0H] & 0x0F) << 8) | avr->data[R_UBRR0L]); }
static inline bool u2x(const avr_t *avr) { return GETBIT(avr->data[R_UCSR0A], 1); }
static inline uint32_t sample_len(const avr_t *avr) { return ubrr(avr) + 1; }
static inline uint32_t spb(const avr_t *avr) { return u2x(avr) ? 8u : 16u; }          /* samples per bit */
static inline uint32_t bit_len(const avr_t *avr) { return sample_len(avr) * spb(avr); }
static inline bool txen(const avr_t *avr) { return GETBIT(avr->data[R_UCSR0B], 3); }
static inline bool rxen(const avr_t *avr) { return GETBIT(avr->data[R_UCSR0B], 4); }

static unsigned data_bits(const avr_t *avr) {          /* UCSZ02:0 (DS p. 203, Table 20-11) */
    unsigned z = (unsigned)(((avr->data[R_UCSR0B] >> 2) & 1) << 2 | ((avr->data[R_UCSR0C] >> 1) & 3));
    switch (z) { case 0: return 5; case 1: return 6; case 2: return 7; case 7: return 9; default: return 8; }
}
static unsigned parity_mode(const avr_t *avr) { return (avr->data[R_UCSR0C] >> 4) & 3; }   /* 0 off, 2 even, 3 odd */
static unsigned stop_bits(const avr_t *avr) { return GETBIT(avr->data[R_UCSR0C], 3) ? 2u : 1u; }

void usart_reset(avr_t *avr) {
    avr_memset(&avr->usart, 0, sizeof avr->usart);
    avr->usart.tx_level = 1;
    avr->usart.rx_prev = 1;
    avr->usart.baud_base = avr->cycles;
}

/* ---- pins ---------------------------------------------------------------------------------- */
int usart_drives_txd(const avr_t *avr, int *level) {
    /* While TXEN0 is set, or a frame is still going out after TXEN0 was cleared (DS p. 186). */
    if (!txen(avr) && !avr->usart.tx_active) return 0;
    *level = avr->usart.tx_level;
    return 1;
}
int usart_owns_rxd(const avr_t *avr) { return rxen(avr); }

static void tx_line(avr_t *avr, int level, uint64_t at) {
    if (avr->usart.tx_level == (uint8_t)level) return;
    avr->usart.tx_level = (uint8_t)level;
    gpio_update(avr, AVR_PORTD, at);
}

/* ---- transmitter ----------------------------------------------------------------------------- */
static uint64_t next_boundary(const avr_t *avr, uint64_t t) {     /* first transmit-clock boundary >= t */
    uint64_t L = bit_len(avr);
    uint64_t rel = (t - avr->usart.baud_base) % L;
    return t + (rel ? L - rel : 0);
}

static void tx_load(avr_t *avr, uint64_t t) {
    avr_usart_t *u = &avr->usart;
    unsigned nd = data_bits(avr), pm = parity_mode(avr), ns = stop_bits(avr);
    uint16_t d = (uint16_t)(u->tx_buf | (u->tx_buf_b8 ? 0x100 : 0));
    uint16_t frame = 0; unsigned n = 0, ones = 0;
    n++;                                                  /* start bit: 0 */
    for (unsigned i = 0; i < nd; i++) { unsigned b = (d >> i) & 1; ones += b; frame |= (uint16_t)(b << n); n++; }
    if (pm >= 2) { unsigned par = (ones & 1) ^ (pm == 3); frame |= (uint16_t)(par << n); n++; }  /* even: XOR; odd: inverted */
    for (unsigned i = 0; i < ns; i++) { frame |= (uint16_t)(1u << n); n++; }
    u->tx_frame = frame; u->tx_nbits = (uint8_t)n; u->tx_bitpos = 0xFF;
    u->tx_active = true; u->tx_buf_full = false;
    avr->data[R_UCSR0A] |= 0x20;                          /* UDRE0: the buffer is free again */
    u->tx_next_edge = next_boundary(avr, t);
}

static void tx_edge(avr_t *avr, uint64_t e) {
    avr_usart_t *u = &avr->usart;
    if (u->tx_bitpos == 0xFF) u->tx_bitpos = 0;
    else u->tx_bitpos++;
    if (u->tx_bitpos >= u->tx_nbits) {                    /* the last stop bit has ended */
        if (u->tx_buf_full && txen(avr)) {                /* next frame follows at once (DS p. 186) */
            tx_load(avr, e);
            u->tx_bitpos = 0;
        } else {
            u->tx_active = false;
            avr->data[R_UCSR0A] |= 0x40;                  /* TXC0 */
            tx_line(avr, 1, e);
            if (!txen(avr)) gpio_update(avr, AVR_PORTD, e); /* release PD1 if the transmitter was disabled */
            return;
        }
    }
    tx_line(avr, (u->tx_frame >> u->tx_bitpos) & 1, e);
    u->tx_next_edge = e + bit_len(avr);
}

/* ---- receiver --------------------------------------------------------------------------------- */
static int rx_level_at(const avr_t *avr, uint64_t s) {
    const avr_port_t *pt = &avr->port[AVR_PORTD];
    return s >= pt->change_at[0] ? GETBIT(pt->level, 0) : GETBIT(pt->prev_level, 0);
}

static void rx_update_flags(avr_t *avr) {
    avr_usart_t *u = &avr->usart;
    uint8_t a = (uint8_t)(avr->data[R_UCSR0A] & ~(0x80 | F_FE | F_DOR | F_UPE));
    uint8_t b = (uint8_t)(avr->data[R_UCSR0B] & ~0x02);
    if (u->fifo_n) {
        a |= (uint8_t)(0x80 | (u->fifo_flags[0] & (F_FE | F_DOR | F_UPE)));
        if (u->fifo_flags[0] & F_B8) b |= 0x02;           /* RXB80 */
    }
    avr->data[R_UCSR0A] = a; avr->data[R_UCSR0B] = b;
}

static void rx_complete(avr_t *avr, int stop) {
    avr_usart_t *u = &avr->usart;
    unsigned nd = data_bits(avr), pm = parity_mode(avr);
    uint16_t v = u->rx_shift;
    uint8_t flags = 0;
    if (!stop) flags |= F_FE;
    if (pm >= 2) {
        unsigned ones = 0;
        for (unsigned i = 0; i <= nd; i++) ones += (v >> i) & 1;      /* data bits plus the parity bit */
        if ((ones & 1) != (pm == 3)) flags |= F_UPE;
    }
    if (nd == 9 && ((v >> 8) & 1)) flags |= F_B8;
    if (u->fifo_n < 2) {
        u->fifo_data[u->fifo_n] = (uint8_t)v; u->fifo_flags[u->fifo_n] = flags; u->fifo_n++;
    } else {
        u->fifo_flags[1] |= F_DOR;                        /* data overrun: the new frame is lost (DS p. 201) */
    }
    rx_update_flags(avr);
}

/* One sample of the line at cycle s. */
static void rx_sample(avr_t *avr, uint64_t s, int lvl) {
    avr_usart_t *u = &avr->usart;
    uint32_t n = spb(avr);
    uint32_t v1 = n == 16 ? 8 : 4;                        /* first voting sample */
    switch (u->rx_state) {
    case RX_IDLE:
        if (!lvl && u->rx_prev) { u->rx_state = RX_START; u->rx_sample = 1; u->rx_votes = 0; }   /* high-to-low */
        u->rx_prev = (uint8_t)lvl;
        return;
    case RX_START:
        u->rx_sample++;
        if (u->rx_sample >= v1 && u->rx_sample <= v1 + 2) u->rx_votes = (uint8_t)(u->rx_votes + lvl);
        if (u->rx_sample == v1 + 2 && u->rx_votes >= 2) { u->rx_state = RX_IDLE; return; }   /* noise spike */
        if (u->rx_sample == n) { u->rx_state = RX_DATA; u->rx_sample = 0; u->rx_bit = 0; u->rx_shift = 0; u->rx_votes = 0; }
        return;
    case RX_DATA: {
        u->rx_sample++;
        if (u->rx_sample >= v1 && u->rx_sample <= v1 + 2) u->rx_votes = (uint8_t)(u->rx_votes + lvl);
        unsigned nbits = data_bits(avr) + (parity_mode(avr) >= 2 ? 1u : 0u);
        if (u->rx_sample == v1 + 2) {
            int bit = u->rx_votes >= 2;
            if (u->rx_bit < nbits) {
                u->rx_shift |= (uint16_t)(bit << u->rx_bit);
            } else {                                      /* first stop bit decided: frame complete */
                rx_complete(avr, bit);
                u->rx_state = RX_IDLE;
                u->rx_prev = (uint8_t)lvl;
                return;
            }
        }
        if (u->rx_sample == n) { u->rx_bit++; u->rx_sample = 0; u->rx_votes = 0; }
        return; }
    }
    (void)s;
}

/* ---- time ------------------------------------------------------------------------------------- */
void usart_tick(avr_t *avr, uint64_t from, uint64_t to) {
    avr_usart_t *u = &avr->usart;
    while (u->tx_active && u->tx_next_edge < to) tx_edge(avr, u->tx_next_edge < from ? from : u->tx_next_edge);

    if (!rxen(avr)) return;
    uint64_t L = sample_len(avr);
    const avr_port_t *pt = &avr->port[AVR_PORTD];
    uint64_t start = from;
    if (u->rx_state == RX_IDLE) {
        /* Idle and the line high throughout: nothing can start. Otherwise begin where it went low. */
        if (GETBIT(pt->level, 0)) { u->rx_prev = 1; return; }
        if (pt->change_at[0] > start) start = pt->change_at[0];
    }
    uint64_t rel = (start - u->baud_base) % L;
    uint64_t s = start + (rel ? L - rel : 0);
    for (; s < to; s += L) {
        rx_sample(avr, s, rx_level_at(avr, s));
        if (u->rx_state == RX_IDLE && rx_level_at(avr, s)) break;   /* back to idle with the line high */
    }
}

uint64_t usart_next_event(const avr_t *avr) {
    const avr_usart_t *u = &avr->usart;
    uint64_t best = UINT64_MAX;
    if (u->tx_active) best = u->tx_next_edge + 1;
    if (rxen(avr) && (u->rx_state != RX_IDLE || !GETBIT(avr->port[AVR_PORTD].level, 0))) {
        uint64_t L = sample_len(avr), t = avr->cycles;
        uint64_t rel = (t - u->baud_base) % L;
        uint64_t s = t + (rel ? L - rel : 0) + 1;
        if (s < best) best = s;
    }
    return best;
}

/* ---- registers --------------------------------------------------------------------------------- */
uint8_t usart_read_udr(avr_t *avr) {
    avr_usart_t *u = &avr->usart;
    if (!u->fifo_n) return 0;
    uint8_t v = u->fifo_data[0];
    u->fifo_data[0] = u->fifo_data[1]; u->fifo_flags[0] = u->fifo_flags[1];
    u->fifo_n--;
    rx_update_flags(avr);
    return v;
}

void usart_write(avr_t *avr, uint16_t a, uint8_t v) {
    avr_usart_t *u = &avr->usart;
    switch (a) {
    case R_UDR0:
        if (!GETBIT(avr->data[R_UCSR0A], 5)) return;      /* UDRE0 = 0: "will be ignored" (DS p. 200) */
        u->tx_buf = v; u->tx_buf_b8 = GETBIT(avr->data[R_UCSR0B], 0); u->tx_buf_full = true;
        avr->data[R_UCSR0A] &= (uint8_t)~0x20;
        if (txen(avr) && !u->tx_active) tx_load(avr, avr->write_at);
        return;
    case R_UCSR0A:
        if (v & 0x40) avr->data[a] &= (uint8_t)~0x40;     /* TXC0: write one to clear */
        avr->data[a] = (uint8_t)((avr->data[a] & ~0x03) | (v & 0x03));   /* U2X0, MPCM0 */
        if (v & 0x01) avr_not_modelled(avr, 7);
        return;
    case R_UCSR0B: {
        bool was_rx = rxen(avr);
        avr->data[a] = (uint8_t)((avr->data[a] & 0x02) | (v & 0xFD));     /* RXB80 is read-only */
        if (was_rx && !rxen(avr)) { u->fifo_n = 0; u->rx_state = RX_IDLE; rx_update_flags(avr); }  /* flushed */
        if (txen(avr) && u->tx_buf_full && !u->tx_active) tx_load(avr, avr->write_at);
        gpio_update(avr, AVR_PORTD, avr->write_at);
        return; }
    case R_UCSR0C:
        avr->data[a] = v;
        if (v & 0xC0) avr_not_modelled(avr, 6);           /* synchronous and master-SPI modes: Phase 1b */
        return;
    case R_UBRR0H:
        avr->data[a] = (uint8_t)(v & 0x0F);
        return;
    case R_UBRR0L:
        avr->data[a] = v;
        u->baud_base = avr->write_at;                     /* "immediate update of the baud rate prescaler" (DS p. 204) */
        return;
    }
}
