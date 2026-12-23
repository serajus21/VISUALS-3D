/*
 * uno.c — the Arduino Uno R3 board around the ATmega328P (see uno.h).
 *
 * 1. The 16U2 and its firmware (Arduino-usbserial.c, ArduinoCore-avr 11b9130; P-326 to P-330)
 *    - Main loop: a byte from the host (USB OUT) goes into USBtoUSART_Buffer (128 bytes) and from there into
 *      the USART, which sends it to the 328P's RXD (PD0) through RN4 (1 kOhm). Each byte handed to the USART
 *      lights the RX LED.
 *    - USART receive interrupt: a byte from the 328P's TXD (PD1) goes into USARTtoUSB_Buffer.
 *    - Timer0 runs at clk/256 (TCCR0B = CS02), so it overflows every 65 536 cycles (4.096 ms). On each
 *      overflow, or as soon as USARTtoUSB_Buffer holds more than 96 bytes, the firmware moves the received
 *      bytes to the USB IN endpoint, lights the TX LED if there were any, and counts down both LED pulses.
 *      TX_RX_LED_PULSE_MS = 3 (makefile) is therefore counted in flushes of 4.096 ms, not in milliseconds.
 *    - Baud rate: UBRR1 = (2 000 000 + baud/2) / baud - 1 with U2X1 = 1, except at 57 600 baud: UBRR1 = 16,
 *      U2X1 = 0. Read from the disassembly of the shipped Uno Rev3 16U2 binary (P-327). At 115 200 baud:
 *      UBRR1 = 16, a bit lasts 8 x 17 = 136 cycles (117 647 baud, -2.1 %); at 9600: UBRR1 = 207, 1664 cycles.
 *    - DTR asserted by the host -> PD7 low; released -> PD7 high (EVENT_CDC_Device_ControLineStateChanged).
 *    The 16U2's own receiver is modelled at the level of the line: start bit found on a falling edge,
 *    checked at its middle, then each bit by the majority of three samples around its middle, one sample
 *    period apart, as the AVR USART does (DS p. 193). A frame whose stop bit reads 0 is still forwarded: the
 *    firmware does not look at FE1. So a wrong baud rate gives the same kind of garbage as on a real board.
 *
 * 2. USB (D34, an interpretation). Full-speed USB runs in 1 ms frames. Bytes written by the host reach the
 *    16U2 at the next frame boundary; bytes the 16U2 pushes to its IN endpoint reach the host at the next
 *    frame boundary after the push. Control requests (SET_CONTROL_LINE_STATE for DTR, SET_LINE_CODING for
 *    the baud rate) take effect one per frame, in order: so opening a port, which raises DTR, and then
 *    lowering DTR at once, still gives a pulse of a frame or two, as on a real computer. The host operating
 *    system's own buffering is not modelled further.
 *
 * 3. The RESET node (D35). RN1 10 kOhm to +5 V in parallel with the chip's own pull-up RRST (30-60 kOhm,
 *    DS p. 314; the middle, 45 kOhm, is used) charges C5 (100 nF) from PD7: time constant
 *    (10 k || 45 k) x 100 nF = 0.818 ms. A step on PD7 passes through C5 unchanged; D2 (RESET to +5 V)
 *    clamps the node at 5 V + 0.7 V; the chip's input structure is taken to clamp it at -0.7 V. The reset
 *    button shorts the node to ground. The 328P sees RESET low below 2.1 V and high above 2.2 V at
 *    VCC = 5 V (DS p. 516, Figures 31-359 and 31-360, 25 C), scaled with VCC. So a DTR edge holds RESET low
 *    for about 0.47 ms, well beyond the 2.5 us the data sheet requires.
 */
#include "uno.h"

#define USB_FRAME     16000u          /* 1 ms at 16 MHz */
#define FLUSH_PERIOD  65536u          /* the 16U2's Timer0 at clk/256: 256 x 256 cycles */
#define NEARLY_FULL   96u             /* BUFFER_NEARLY_FULL */
#define LED_PULSE     3u              /* TX_RX_LED_PULSE_MS */
#define VIL_RATIO     0.425           /* 2.1 V / 5 V (rounded from the figure: 2.12) */
#define VIH_RATIO     0.44            /* 2.2 V / 5 V */
#define RESET_STEP    32u             /* 2 us: the RESET node's time step while it changes */
#define LED_LIT       50e-6           /* above 50 uA an LED counts as lit */

static inline double vcc(const uno_t *u) { return u->bc.v5; }

/* ---- rings and queues ---------------------------------------------------------------------------------- */
static void ring_put(uno_ring_t *r, uint8_t b) {
    /* LightweightRingBuff's Insert does not check for a full buffer: the oldest byte is overwritten */
    r->buf[r->in] = b; r->in = (uint16_t)((r->in + 1) % UNO_RING);
    if (r->count < UNO_RING) r->count++; else r->out = (uint16_t)((r->out + 1) % UNO_RING);
}
static uint8_t ring_get(uno_ring_t *r) {
    uint8_t b = r->buf[r->out]; r->out = (uint16_t)((r->out + 1) % UNO_RING); r->count--; return b;
}
static void q_put(uno_timed_q_t *q, uint8_t b, uint64_t at) {
    if (q->count == UNO_HOST_Q) return;             /* full: dropped (never reached in practice) */
    q->buf[q->in] = b; q->at[q->in] = at; q->in = (q->in + 1) % UNO_HOST_Q; q->count++;
}

static inline uint64_t next_frame(uint64_t t) { return (t / USB_FRAME + 1) * USB_FRAME; }

/* ---- the RESET node: the board circuit solves it in 2 us steps after each change ------------------------ */
static void reset_eval(uno_t *u) {
    if (!u->bc.present[P_ZU4]) return;
    double v = u->bc.reset_v, vc = vcc(u);
    bool low = u->reset_low ? (v < VIH_RATIO * vc) : (v < VIL_RATIO * vc);
    if (low != u->reset_low) {
        u->reset_low = low;
        avr_reset_pin(&u->mcu, low ? 0 : 1);
    }
}
static void reset_kick(uno_t *u, uint64_t t) { if (u->reset_next == UINT64_MAX) u->reset_next = t + RESET_STEP; }
static void reset_tick(uno_t *u, uint64_t t) {
    bool active = bc_reset_step(&u->bc, RESET_STEP / 16e6);
    reset_eval(u);
    u->reset_next = active ? t + RESET_STEP : UINT64_MAX;
}
static void set_pd7(uno_t *u, uint8_t level, uint64_t t) {
    if (level == u->pd7) return;
    u->pd7 = level;
    bc_set_pin(&u->bc, 'D', level ? PIN_HIGH : PIN_LOW);
    reset_kick(u, t);
}

/* ---- LEDs: their currents come from the board circuit ------------------------------------------------ */
static void led_set(uno_t *u, int k, double amps, uint64_t t) {
    uint64_t d = t - u->led_since[k];
    u->led_charge[k] += u->led_now[k] * (double)d;
    if (u->led_now[k] > LED_LIT) u->led_lit[k] += d;
    u->led_now[k] = amps; u->led_since[k] = t;
}
static void leds_refresh(uno_t *u, uint64_t t) { for (int k = 0; k < 4; k++) led_set(u, k, u->bc.i_led[k], t); }
static void led_tx(uno_t *u, bool on, uint64_t t) {          /* the firmware's LEDs: lit when the pin is low */
    if (on == u->led_tx) return;
    u->led_tx = on;
    bc_set_pin(&u->bc, 'T', on ? PIN_LOW : PIN_HIGH);
    led_set(u, 2, u->bc.i_led[2], t);
}
static void led_rx(uno_t *u, bool on, uint64_t t) {
    if (on == u->led_rx) return;
    u->led_rx = on;
    bc_set_pin(&u->bc, 'R', on ? PIN_LOW : PIN_HIGH);
    led_set(u, 3, u->bc.i_led[3], t);
}

/* ---- the 16U2's USART --------------------------------------------------------------------------- */
static void set_baud(uno_t *u, uint32_t baud) {
    if (baud == 0) baud = 9600;
    uint32_t ubrr;
    if (baud == 57600) { ubrr = 16; u->u2x = false; }                      /* the special case */
    else { ubrr = (2000000u + baud / 2) / baud - 1; u->u2x = true; }
    if (ubrr > 4095) ubrr = 4095;
    u->bit = (ubrr + 1) * (u->u2x ? 8u : 16u);
    u->rx_state = 0;                                 /* "turn off USART before reconfiguring it" */
}

static void lab_changed(uno_t *u, uint64_t t, bool moved);
static void pd0(uno_t *u, int level) {                     /* through RN4 to the 328P's RXD, when connected */
    u->pd0_level = (uint8_t)level;
    if (u->lab.loaded && u->lab.touches[0]) {               /* Phase 4: D0 is wired into the lab: the 16U2's TXD1 is a
                                                               driver in the circuit, behind RN4's 1 kOhm */
        uint64_t t = u->mcu.cycles;
        lab_advance(&u->lab, &u->bc, t);
        bc_lab_drive(&u->bc, '3', -1, !u->rx0_ok ? PIN_HIZ : level ? PIN_HIGH : PIN_LOW);
        lab_changed(u, t, lab_event(&u->lab, &u->bc, t));
        return;
    }
    if (u->rx0_ok) avr_pin_external(&u->mcu, AVR_PORTD, 0, level ? AVR_EXT_HIGH : AVR_EXT_LOW);
}

static void tx_start(uno_t *u, uint64_t t) {
    if (u->tx_busy || u->to_mcu.count == 0) return;
    u->tx_byte = ring_get(&u->to_mcu);
    u->tx_busy = true; u->tx_n = 1; u->tx_next = t + u->bit;
    u->bytes_to_mcu++;
    led_rx(u, true, t); u->rx_pulse = LED_PULSE;     /* RX LED: a byte for the 328P */
    pd0(u, 0);                                       /* start bit */
}

static void tx_step(uno_t *u, uint64_t t) {
    uint8_t n = u->tx_n++;
    if (n <= 8) pd0(u, (u->tx_byte >> (n - 1)) & 1);        /* data, LSB first */
    else if (n == 9) pd0(u, 1);                             /* stop bit */
    if (n == 10) { u->tx_busy = false; tx_start(u, t); return; }   /* the next byte follows at once */
    u->tx_next = t + u->bit;
}

/* level of the 328P's TXD at time t, from the recorded edges */
static uint8_t pd1_at(const uno_t *u, uint64_t t) {
    uint8_t lv = u->pd1;
    for (uint32_t k = 0; k < UNO_HIST && k < u->hist_n; k++) {
        uint32_t i = (u->hist_n - 1 - k) % UNO_HIST;
        if (u->hist_at[i] <= t) return u->hist_lv[i];
        lv = (uint8_t)!u->hist_lv[i];                        /* before this edge the line was the opposite */
    }
    return lv;
}
static uint8_t vote(const uno_t *u, uint64_t centre) {
    uint64_t s = u->bit / (u->u2x ? 8u : 16u);
    int n = pd1_at(u, centre - s) + pd1_at(u, centre) + pd1_at(u, centre + s);
    return (uint8_t)(n >= 2);
}

static void flush(uno_t *u, uint64_t t) {
    if (u->to_host.count) {
        led_tx(u, true, t); u->tx_pulse = LED_PULSE;
        uint64_t at = next_frame(t);
        while (u->to_host.count) q_put(&u->usb_in, ring_get(&u->to_host), at);
    }
    if (u->tx_pulse && !--u->tx_pulse) led_tx(u, false, t);
    if (u->rx_pulse && !--u->rx_pulse) led_rx(u, false, t);
}

static void rx_step(uno_t *u, uint64_t t) {
    if (u->rx_state == 1) {                                  /* middle of the start bit */
        if (vote(u, u->rx_start + u->bit / 2)) { u->rx_state = 0; return; }   /* a glitch, not a start bit */
        u->rx_state = 2;
        u->rx_next = u->rx_start + 9 * (uint64_t)u->bit + u->bit / 2;           /* middle of the stop bit */
        return;
    }
    uint8_t v = 0;
    for (int k = 0; k < 8; k++) v |= (uint8_t)(vote(u, u->rx_start + (uint64_t)u->bit * (k + 1) + u->bit / 2) << k);
    if (!vote(u, u->rx_next)) u->framing_errors++;          /* FE1: the firmware ignores it */
    u->rx_state = 0;
    if (u->u2on) {
        ring_put(&u->to_host, v);
        u->bytes_to_host++;
        if (u->to_host.count > NEARLY_FULL) flush(u, t);    /* "or the buffer is nearly full" */
    }
    /* a falling edge after the stop bit's middle may already be the next start bit */
    for (uint32_t k = 0; k < UNO_HIST && k < u->hist_n; k++) {
        uint32_t i = (u->hist_n - 1 - k) % UNO_HIST;
        if (u->hist_at[i] <= t) break;
        if (!u->hist_lv[i]) { u->rx_state = 1; u->rx_start = u->hist_at[i]; u->rx_next = u->rx_start + u->bit / 2; }
    }
}

/* ---- the 328P's pins as the board sees them ----------------------------------------------------------- */
static void on_pin(void *ctx, avr_t *a, int port, int bit, int level, uint64_t at) {
    uno_t *u = ctx;
    if (port == AVR_PORTD && bit == 1) {                     /* TXD -> the 16U2's RXD1 */
        uint32_t i = u->hist_n % UNO_HIST;
        u->hist_at[i] = at; u->hist_lv[i] = (uint8_t)level; u->hist_n++;
        u->pd1 = (uint8_t)level;
        if (!level && u->rx_state == 0 && u->u2on && u->tx1_ok) {
            u->rx_state = 1; u->rx_start = at; u->rx_next = at + u->bit / 2;
            avr_stop_at(a, u->rx_next);                      /* the receiver must look at the line then */
        }
    }
    if (port == AVR_PORTB && bit == 5 && !(u->lab.loaded && u->lab.touches[13])) {   /* pin 13 -> U5 -> L LED */
        avr_drive_t d = avr_pin_drive(a, AVR_PORTB, 5);
        bc_set_pin(&u->bc, 'K', d == AVR_DRIVE_HIGH ? PIN_HIGH : d == AVR_DRIVE_LOW ? PIN_LOW :
                                 d == AVR_DRIVE_PULLUP ? PIN_PULLUP : PIN_HIZ);
        led_set(u, 1, u->bc.i_led[1], at);
    }
    if (u->user_pin) u->user_pin(u->user_ctx, a, port, bit, level, at);
}

/* ---- Phase 4: the Circuit Lab ------------------------------------------------------------------------ */
static bc_drive_t as_bc(avr_drive_t d) {
    return d == AVR_DRIVE_HIGH ? PIN_HIGH : d == AVR_DRIVE_LOW ? PIN_LOW : d == AVR_DRIVE_PULLUP ? PIN_PULLUP : PIN_HIZ;
}
/* after the lab was solved: the chip looks at its pins again, the L LED's current, AREF */
static void lab_changed(uno_t *u, uint64_t t, bool moved) {
    if (u->bc.absorb_l || u->bc.absorb_s0 || u->bc.absorb_s1) { bc_refresh(&u->bc); led_set(u, 1, u->bc.i_led[1], t); }
    if (u->lab.touch_aref) {
        double v = u->bc.ckt.v[ckt_find(&u->bc.ckt, "AREF")];
        avr_set_aref(&u->mcu, v < 0 ? 0 : (uint32_t)(v * 1000.0 + 0.5));
    }
    if (moved) avr_circuit_changed(&u->mcu);
}
/* the core asks for a lab pin's voltage: the drives of all the lab's pins are read from the chip, and when one of
   them changed the lab is carried to this moment as it was, then solved as it is now */
static uint32_t on_circuit(void *ctx, avr_t *a, int port, int bit, avr_drive_t d, uint64_t at) {
    uno_t *u = ctx;
    (void)d;
    int k = lab_pin_of(port, bit);
    if (k < 0 || !u->lab.loaded) return 0;
    bool changed = false;
    for (int i = 0; i < LAB_NPINS; i++) {
        if (!u->lab.touches[i]) continue;
        bc_drive_t want = as_bc(avr_pin_drive(a, LAB_PIN[i].port, LAB_PIN[i].bit));
        if (bc_drive_of(&u->bc, LAB_PIN[i].which, LAB_PIN[i].gpio) != want) {
            if (!changed) { lab_advance(&u->lab, &u->bc, at); changed = true; }
            bc_lab_drive(&u->bc, LAB_PIN[i].which, LAB_PIN[i].gpio, want);
        }
    }
    if (changed) {
        bool moved = lab_event(&u->lab, &u->bc, at);
        if (u->bc.absorb_l) { bc_refresh(&u->bc); led_set(u, 1, u->bc.i_led[1], at); }
        if (u->lab.touch_aref) {
            double v = u->bc.ckt.v[ckt_find(&u->bc.ckt, "AREF")];
            avr_set_aref(&u->mcu, v < 0 ? 0 : (uint32_t)(v * 1000.0 + 0.5));
        }
        if (moved) avr_circuit_changed(a);                     /* other pins of the lab may have moved */
        /* Phase 5b: the change may have set a part's own timer (an echo 200 µs on): the run in progress must
           stop for it, not at the moment it was planned to stop before the change. (Only the parts' timers: the
           time steps of Phase 4's capacitors keep the timing they had.) */
        uint64_t nx = lab_dev_next(&u->lab);
        if (nx != UINT64_MAX) avr_stop_at(a, nx > at ? nx : at);
    }
    double v = lab_pin_volts(&u->lab, &u->bc, k);
    return v <= 0 ? 0 : (uint32_t)(v * 1000.0 + 0.5);
}

/* ---- running --------------------------------------------------------------------------------------- */
/* The 16U2 takes bytes from its OUT endpoint only while its ring has room (otherwise the endpoint
 * refuses the host's packets, and they wait). A byte held back that way is taken when room appears. */
static uint64_t usb_out_due(const uno_t *u) {
    uint64_t at = u->usb_out.at[u->usb_out.out];
    return at > u->mcu.cycles ? at : u->mcu.cycles;
}

static uint64_t next_event(const uno_t *u) {
    uint64_t t = UINT64_MAX;
    if (u->reset_next < t) t = u->reset_next;
    uint64_t l = lab_next(&u->lab);
    if (l < t) t = l > u->mcu.cycles ? l : u->mcu.cycles;
    if (!u->u2on) return t;
    if (u->tx_busy && u->tx_next < t) t = u->tx_next;
    if (u->rx_state && u->rx_next < t) t = u->rx_next;
    if (u->flush_next < t) t = u->flush_next;
    if (u->usb_out.count && u->to_mcu.count < UNO_RING && usb_out_due(u) < t) t = usb_out_due(u);
    if (u->usb_in.count && u->usb_in.at[u->usb_in.out] < t) t = u->usb_in.at[u->usb_in.out];
    if (u->ctrl_count && u->ctrl[u->ctrl_out].at < t) t = u->ctrl[u->ctrl_out].at;
    return t;
}

static void apply_ctrl(uno_t *u, uint64_t t);

static void process(uno_t *u, uint64_t now) {
    for (int guard = 0; guard < 4096; guard++) {
        uint64_t t = next_event(u);
        if (t > now) return;
        if (t == u->reset_next) { reset_tick(u, t); continue; }
        if (lab_next(&u->lab) <= t) { lab_changed(u, t, lab_tick(&u->lab, &u->bc, t)); continue; }
        if (u->tx_busy && t == u->tx_next) { tx_step(u, t); continue; }
        if (u->rx_state && t == u->rx_next) { rx_step(u, t); continue; }
        if (t == u->flush_next) { flush(u, t); u->flush_next += FLUSH_PERIOD; continue; }
        if (u->usb_out.count && u->to_mcu.count < UNO_RING && t == usb_out_due(u)) {   /* the firmware reads the OUT endpoint */
            while (u->usb_out.count && u->usb_out.at[u->usb_out.out] <= t && u->to_mcu.count < UNO_RING) {
                ring_put(&u->to_mcu, u->usb_out.buf[u->usb_out.out]);
                u->usb_out.out = (u->usb_out.out + 1) % UNO_HOST_Q; u->usb_out.count--;
            }
            tx_start(u, t);
            continue;
        }
        if (u->ctrl_count && t == u->ctrl[u->ctrl_out].at) { apply_ctrl(u, t); continue; }
        if (u->usb_in.count && t == u->usb_in.at[u->usb_in.out]) {       /* the host's IN transfer */
            while (u->usb_in.count && u->usb_in.at[u->usb_in.out] <= t) {
                uint8_t b = u->usb_in.buf[u->usb_in.out];
                u->usb_in.out = (u->usb_in.out + 1) % UNO_HOST_Q; u->usb_in.count--;
                if (u->port_open && u->host_count < UNO_HOST_Q) {           /* nobody reads a closed port */
                    u->host_buf[u->host_in] = b; u->host_in = (u->host_in + 1) % UNO_HOST_Q; u->host_count++;
                }
            }
            continue;
        }
        return;                                                            /* should not happen */
    }
}

void uno_run_until(uno_t *u, uint64_t target) {
    while (u->mcu.cycles < target) {
        uint64_t next = next_event(u);
        if (next > target) next = target;
        if (next > u->mcu.cycles) avr_run_until(&u->mcu, next);
        process(u, u->mcu.cycles);
    }
}

uint64_t uno_cycles(const uno_t *u) { return u->mcu.cycles; }

/* ---- power ------------------------------------------------------------------------------------------- */
static void u2_boot(uno_t *u, uint64_t t) {
    /* the 16U2 starts: rings empty, USART at 9600 baud (Serial_Init(9600)), PD7 an output, high */
    u->to_mcu.in = u->to_mcu.out = u->to_mcu.count = 0;
    u->to_host.in = u->to_host.out = u->to_host.count = 0;
    u->usb_out.in = u->usb_out.out = u->usb_out.count = 0;
    u->usb_in.in = u->usb_in.out = u->usb_in.count = 0;
    u->ctrl_in = u->ctrl_out = u->ctrl_count = 0;
    u->tx_busy = false; u->rx_state = 0; u->tx_pulse = u->rx_pulse = 0;
    led_tx(u, false, t); led_rx(u, false, t);
    set_baud(u, 9600);
    u->u2_start = t;
    u->flush_next = t + FLUSH_PERIOD;
    pd0(u, 1);                                               /* TXD1 idles high */
    u->pd7 = 1;
}

static void u2_stop(uno_t *u, uint64_t t) {             /* the 16U2 loses power or its clock */
    u->tx_busy = false; u->rx_state = 0; u->tx_pulse = u->rx_pulse = 0;
    u->to_mcu.count = u->to_host.count = 0;
    u->led_tx = u->led_rx = false;
    u->flush_next = UINT64_MAX;
    (void)t;
}

/* After the board circuit has been solved again: give the chips their supply and clock, start or stop the 16U2,
 * connect or cut the serial lines and the computer's port, and update the LEDs and the RESET input. */
static void apply_board(uno_t *u, uint64_t t) {
    bc_t *b = &u->bc;
    avr_set_supply(&u->mcu, b->present[P_ZU4] ? (uint16_t)(b->v5 * 1000.0 + 0.5) : 0);
    avr_set_clock(&u->mcu, b->mcu_clock);
    bool was = u->u2on;
    u->u2on = b->u2_runs;
    if (u->u2on && !was) u2_boot(u, t);
    if (!u->u2on && was) u2_stop(u, t);
    u->link = b->usb_link;
    if (!u->link) u->port_open = false;                       /* the computer's port disappears */
    u->rx0_ok = b->present[P_RN4] && u->u2on;
    u->tx1_ok = b->present[P_RN4] && b->present[P_ZU4];
    if (!u->rx0_ok) avr_pin_external(&u->mcu, AVR_PORTD, 0, AVR_EXT_NONE);
    else if (!u->tx_busy) pd0(u, 1);
    leds_refresh(u, t);
    if (b->power_changed) { b->reset_transient = true; b->reset_settle = 0; reset_kick(u, t); }
    reset_eval(u);
    if (u->lab.loaded) {                                      /* Phase 4: the rails moved; the lab follows */
        lab_advance(&u->lab, &u->bc, t);
        u->lab.cnext = 0;
        for (int i = 0; i < LAB_CACHE; i++) u->lab.cok[i] = false;
        lab_changed(u, t, lab_event(&u->lab, &u->bc, t) || true);
    }
}

void uno_usb_power(uno_t *u, bool on) {
    if (on == u->usb_power) return;
    u->usb_power = on;
    u->bc.usb_plugged = on;
    bc_solve_static(&u->bc);
    apply_board(u, u->mcu.cycles);
}
void uno_part(uno_t *u, bc_part_t p, bool present) {
    if (u->bc.present[p] == present) return;
    bc_set_present(&u->bc, p, present);
    bc_solve_static(&u->bc);
    apply_board(u, u->mcu.cycles);
}
bool uno_part_present(const uno_t *u, bc_part_t p) { return u->bc.present[p]; }
void uno_jack(uno_t *u, bool plugged, double volts) {
    u->bc.jack_plugged = plugged; u->bc.jack_volts = volts;
    bc_solve_static(&u->bc);
    apply_board(u, u->mcu.cycles);
}

void uno_init(uno_t *u) {
    uint8_t *p = (uint8_t *)u;
    for (uint32_t i = 0; i < sizeof *u; i++) p[i] = 0;
    avr_init(&u->mcu);
    avr_set_observers(&u->mcu, u, on_pin, 0);
    avr_set_circuit(&u->mcu, u, on_circuit);
    lab_init(&u->lab);
    u->usb_power = true;
    u->reset_next = UINT64_MAX;
    u->pd7 = 1;
    bc_init(&u->bc);                                         /* the circuit, solved with the USB cable in */
    u->bc.power_changed = false;                             /* start as if long powered: the RESET node at 5 V */
    apply_board(u, 0);
}

void uno_set_observer(uno_t *u, void *ctx, avr_pin_cb cb) { u->user_ctx = ctx; u->user_pin = cb; }

void uno_reset_button(uno_t *u, bool pressed) {
    if (pressed == u->button) return;
    u->button = pressed;
    bc_set_button(&u->bc, pressed);
    reset_kick(u, u->mcu.cycles);
}

/* ---- the host's side ---------------------------------------------------------------------------- */
enum { CTRL_DTR = 1, CTRL_BAUD = 2 };
static void ctrl_put(uno_t *u, uint8_t kind, uint32_t value) {
    if (!u->link || u->ctrl_count == 16) return;
    uint64_t at = next_frame(u->mcu.cycles);
    if (at <= u->ctrl_last) at = u->ctrl_last + USB_FRAME;          /* one control request per frame */
    u->ctrl_last = at;
    u->ctrl[u->ctrl_in].at = at; u->ctrl[u->ctrl_in].kind = kind; u->ctrl[u->ctrl_in].value = value;
    u->ctrl_in = (u->ctrl_in + 1) % 16; u->ctrl_count++;
}
static void apply_ctrl(uno_t *u, uint64_t t) {
    uint8_t kind = u->ctrl[u->ctrl_out].kind; uint32_t v = u->ctrl[u->ctrl_out].value;
    u->ctrl_out = (u->ctrl_out + 1) % 16; u->ctrl_count--;
    if (kind == CTRL_DTR) set_pd7(u, v ? 0 : 1, t);                 /* DTR asserted -> PD7 low */
    else set_baud(u, v);
}
void uno_host_set_dtr(uno_t *u, bool asserted) { u->dtr = asserted; ctrl_put(u, CTRL_DTR, asserted); }
void uno_host_set_baud(uno_t *u, uint32_t baud) { u->baud = baud; ctrl_put(u, CTRL_BAUD, baud); }
void uno_host_open(uno_t *u, uint32_t baud) {
    if (!u->link) return;                                     /* no port: avrdude's open() fails */
    u->port_open = true;
    u->host_in = u->host_out = u->host_count = 0;
    uno_host_set_dtr(u, true);                               /* the operating system raises DTR and RTS */
    uno_host_set_baud(u, baud);
}
void uno_host_close(uno_t *u) {
    uno_host_set_dtr(u, false);                              /* HUPCL: DTR dropped on the last close */
    u->port_open = false;
}
uint32_t uno_host_write(uno_t *u, const uint8_t *d, uint32_t n) {
    if (!u->link || !u->port_open) return 0;
    uint64_t at = next_frame(u->mcu.cycles);
    for (uint32_t i = 0; i < n; i++) q_put(&u->usb_out, d[i], at);
    if (u->tap) u->tap(u->tap_ctx, 0, d, n, u->mcu.cycles);
    return n;
}
uint32_t uno_host_read(uno_t *u, uint8_t *d, uint32_t max) {
    uint32_t n = 0;
    while (n < max && u->host_count) { d[n++] = u->host_buf[u->host_out]; u->host_out = (u->host_out + 1) % UNO_HOST_Q; u->host_count--; }
    if (n && u->tap) u->tap(u->tap_ctx, 1, d, n, u->mcu.cycles);
    return n;
}
uint32_t uno_host_available(const uno_t *u) { return u->host_count; }
uint64_t uno_next_usb_frame(const uno_t *u) { return next_frame(u->mcu.cycles); }

/* ---- LEDs ---------------------------------------------------------------------------------------------- */
int uno_led(const uno_t *u, uno_led_t w) { return u->led_now[w] > LED_LIT; }

void uno_led_take(uno_t *u, uint16_t permille[4], uint32_t microamps[4]) {
    uint64_t t = u->mcu.cycles, span = t - u->led_from;
    for (int k = 0; k < 4; k++) {
        led_set(u, k, u->led_now[k], t);                    /* bring the sums up to now */
        if (span) {
            permille[k] = (uint16_t)(u->led_lit[k] * 1000 / span);
            microamps[k] = (uint32_t)(u->led_charge[k] / (double)span * 1e6 + 0.5);
        } else {
            permille[k] = u->led_now[k] > LED_LIT ? 1000 : 0;
            microamps[k] = (uint32_t)(u->led_now[k] * 1e6 + 0.5);
        }
        u->led_lit[k] = 0; u->led_charge[k] = 0;
    }
    u->led_from = t;
}

double uno_reset_volts(const uno_t *u) { return u->bc.reset_v; }

/* ---- the multimeter (D49) -------------------------------------------------------------------------- */
bc_reading_t uno_meter(uno_t *u, bc_meter_mode_t mode, const char *red, const char *black) {
    for (int i = 0; i < BC_NGPIO; i++) {
        avr_drive_t d = avr_pin_drive(&u->mcu, BC_GPIO[i].port, BC_GPIO[i].bit);
        bc_set_gpio(&u->bc, i, d == AVR_DRIVE_HIGH ? PIN_HIGH : d == AVR_DRIVE_LOW ? PIN_LOW :
                               d == AVR_DRIVE_PULLUP ? PIN_PULLUP : PIN_HIZ);
    }
    return bc_meter(&u->bc, mode, ckt_find(&u->bc.ckt, red), ckt_find(&u->bc.ckt, black));
}

/* ---- Phase 4: the Circuit Lab ------------------------------------------------------------------------------- */
int uno_lab_load(uno_t *u, const char *text, uint32_t len) {
    uint64_t t = u->mcu.cycles;
    bool was[LAB_NPINS];
    for (int i = 0; i < LAB_NPINS; i++) was[i] = u->lab.loaded && u->lab.touches[i];
    int n = lab_load(&u->lab, &u->bc, text, len);
    /* the pins wired into the lab now belong to the circuit; the others are left as they were before Phase 4 */
    for (int i = 0; i < LAB_NPINS; i++) {
        const lab_pin_t *p = &LAB_PIN[i];
        if (u->lab.loaded && u->lab.touches[i]) {
            bc_lab_drive(&u->bc, p->which, p->gpio, as_bc(avr_pin_drive(&u->mcu, p->port, p->bit)));
            avr_pin_external(&u->mcu, p->port, p->bit, AVR_EXT_CIRCUIT);
        } else if (was[i]) {
            avr_pin_external(&u->mcu, p->port, p->bit, AVR_EXT_NONE);
            if (i == 0 && u->rx0_ok) avr_pin_external(&u->mcu, AVR_PORTD, 0, u->pd0_level ? AVR_EXT_HIGH : AVR_EXT_LOW);
        }
    }
    if (u->lab.loaded && u->lab.touches[0]) bc_lab_drive(&u->bc, '3', -1, !u->rx0_ok ? PIN_HIZ : u->pd0_level ? PIN_HIGH : PIN_LOW);
    if (!u->lab.touch_aref) avr_set_aref(&u->mcu, AVR_AREF_NONE);
    bc_solve_static(&u->bc);
    apply_board(u, t);
    if (u->lab.loaded) lab_changed(u, t, true);
    else { bc_refresh(&u->bc); leds_refresh(u, t); }
    return n;
}
static void lab_control(uno_t *u) {
    uint64_t t = u->mcu.cycles;
    /* a control moves currents the rails carry: the board is solved again with the lab as it now is */
    if (!u->lab.dynamic) { bc_solve_static(&u->bc); apply_board(u, t); }
    else lab_changed(u, t, lab_event(&u->lab, &u->bc, t));
}
void uno_lab_button(uno_t *u, int part, bool pressed) {
    if (!u->lab.loaded) return;
    uint64_t t = u->mcu.cycles;
    lab_advance(&u->lab, &u->bc, t);
    lab_button(&u->lab, part, pressed, t);
    lab_changed(u, t, lab_event(&u->lab, &u->bc, t));
}
void uno_lab_pot(uno_t *u, int part, double pos) {
    if (!u->lab.loaded) return;
    lab_advance(&u->lab, &u->bc, u->mcu.cycles);
    lab_pot(&u->lab, part, pos);
    lab_control(u);
}
void uno_lab_psu(uno_t *u, int part, double volts, double amps, bool on) {
    if (!u->lab.loaded) return;
    lab_advance(&u->lab, &u->bc, u->mcu.cycles);
    lab_psu(&u->lab, part, volts, amps, on);
    lab_control(u);
}
void uno_lab_temp(uno_t *u, int part, double celsius) {
    if (!u->lab.loaded) return;
    lab_advance(&u->lab, &u->bc, u->mcu.cycles);
    lab_temp(&u->lab, part, celsius);
    lab_control(u);
}
void uno_lab_set(uno_t *u, int part, int key, double value) {
    if (!u->lab.loaded) return;
    lab_advance(&u->lab, &u->bc, u->mcu.cycles);
    lab_set(&u->lab, &u->bc, part, key, value);
    lab_control(u);
}
uint32_t uno_lab_report(uno_t *u, double *out, uint32_t max) { return lab_report(&u->lab, &u->bc, u->mcu.cycles, out, max); }
