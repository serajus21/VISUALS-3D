/*
 * uno.h — the Arduino Uno R3 board around the ATmega328P: the USB bridge (ATmega16U2 running Arduino's
 * usbserial firmware), the auto-reset circuit, the reset button, the power supply from USB and the four
 * LEDs (ON, L, TX, RX). Phase 2.
 *
 * The 16U2 is modelled by its behaviour (D12), from the firmware's source (Arduino-usbserial.c) and from
 * the shipped binary (Arduino-usbserial-atmega16u2-Uno-Rev3.hex), whose disassembly gives the baud rate
 * formula (see uno.c).
 *
 * Phase 3a: the board's own circuit (board_circuit.h) decides the supply voltage, the RESET node, the LEDs'
 * currents and whether the lines between the chips are connected; any part can be removed (uno_part).
 *
 * Time is counted in cycles of 16 MHz (D15); the 16U2's crystal is taken to be exactly 16 MHz too.
 * Freestanding C, like the core: the same code runs natively and in WebAssembly.
 */
#ifndef UNO_H
#define UNO_H
#include "../core/include/avr.h"
#include "board_circuit.h"
#include "lab.h"

#define UNO_RING 128u                 /* the firmware's ring buffers (LightweightRingBuff.h: BUFFER_SIZE) */
#define UNO_HOST_Q 4096u              /* bytes on their way between the host and the 16U2 */
#define UNO_HIST 64u                  /* recent edges on the 328P's TXD (PD1), for the 16U2's receiver */

typedef struct { uint8_t buf[UNO_RING]; uint16_t in, out, count; } uno_ring_t;
typedef struct { uint8_t buf[UNO_HOST_Q]; uint64_t at[UNO_HOST_Q]; uint32_t in, out, count; } uno_timed_q_t;

typedef struct uno {
    avr_t    mcu;

    /* power: the board is powered from USB */
    bool     usb_power;
    uint64_t u2_start;                /* when the 16U2 started: its Timer0 counts from here */

    /* the host (PC) side of the virtual serial port */
    bool     port_open;
    uint32_t baud;                    /* line coding chosen by the host */
    bool     dtr;                     /* DTR asserted by the host */
    uno_timed_q_t usb_out;            /* host -> 16U2, each byte available from its time */
    struct { uint64_t at; uint8_t kind; uint32_t value; } ctrl[16];   /* USB control requests (DTR, baud) */
    uint32_t ctrl_in, ctrl_out, ctrl_count;
    uint64_t ctrl_last;               /* frame of the last control request */
    uno_timed_q_t usb_in;             /* 16U2 -> host, each byte delivered at its time */
    uint8_t  host_buf[UNO_HOST_Q];    /* bytes the host has received and not yet read */
    uint32_t host_in, host_out, host_count;

    /* the 16U2 firmware */
    uno_ring_t to_mcu;                /* USBtoUSART_Buffer */
    uno_ring_t to_host;               /* USARTtoUSB_Buffer */
    uint32_t bit;                     /* its USART's bit time, in cycles */
    bool     u2x;
    bool     tx_busy;                 /* transmitting a frame to the 328P (PD0) */
    uint8_t  tx_byte, tx_n;           /* the frame and the next bit to put out (1..10) */
    uint64_t tx_next;
    uint8_t  pd1;                     /* the 328P's TXD as last seen */
    uint64_t hist_at[UNO_HIST];
    uint8_t  hist_lv[UNO_HIST];
    uint32_t hist_n;
    uint8_t  rx_state;                /* 0 idle, 1 start bit seen, 2 start confirmed */
    uint64_t rx_start, rx_next;
    uint64_t flush_next;              /* Timer0 overflow: the firmware pushes received bytes to USB */
    uint8_t  tx_pulse, rx_pulse;      /* LED pulse counters (TX_RX_LED_PULSE_MS = 3, counted in flushes) */
    bool     led_tx, led_rx;

    /* the RESET node, solved in time by the board circuit after each change of PD7 or the button */
    uint8_t  pd7;                     /* the 16U2's PD7 (DTR line) */
    bool     button;
    bool     reset_low;               /* the level given to the 328P's RESET input */
    uint64_t reset_next;              /* the next time step of the RESET node, while it is changing */

    /* the board's circuit (Phase 3a) and what it decides */
    bc_t     bc;
    bool     u2on;                    /* the 16U2 is running its firmware */
    bool     link;                    /* the computer sees the serial port */
    bool     rx0_ok, tx1_ok;          /* the lines 16U2 TXD1 -> 328P RXD and 328P TXD -> 16U2 RXD1 are connected */

    /* LEDs: the present current of each and what has flowed since the host last asked */
    double   led_now[4];              /* amperes */
    double   led_charge[4];           /* ampere-cycles */
    uint64_t led_lit[4];              /* cycles with more than 50 uA */
    uint64_t led_since[4], led_from;

    /* counters for the user interface */
    uint32_t bytes_to_mcu, bytes_to_host, framing_errors;

    /* Phase 4: the Circuit Lab, in the same circuit as the board */
    lab_t    lab;
    uint8_t  pd0_level;               /* what the 16U2 last put on its TXD1 */

    avr_pin_cb user_pin;              /* an extra observer of the 328P's pins */
    void      *user_ctx;
    /* an observer of the USB traffic: dir 0 = host to board (when written), 1 = board to host (when received) */
    void     (*tap)(void *ctx, int dir, const uint8_t *d, uint32_t n, uint64_t at);
    void      *tap_ctx;
} uno_t;

void     uno_init(uno_t *u);                         /* board powered from USB, port closed */
void     uno_usb_power(uno_t *u, bool on);           /* plug or unplug the USB cable */
void     uno_run_until(uno_t *u, uint64_t cycle);
uint64_t uno_cycles(const uno_t *u);
void     uno_reset_button(uno_t *u, bool pressed);
void     uno_set_observer(uno_t *u, void *ctx, avr_pin_cb cb);

/* the host's side of the serial port, as an operating system offers it */
void     uno_host_open(uno_t *u, uint32_t baud);     /* opening asserts DTR and RTS (Linux) */
void     uno_host_close(uno_t *u);                   /* closing drops DTR (HUPCL) */
void     uno_host_set_baud(uno_t *u, uint32_t baud);
void     uno_host_set_dtr(uno_t *u, bool asserted);
uint32_t uno_host_write(uno_t *u, const uint8_t *d, uint32_t n);
uint32_t uno_host_read(uno_t *u, uint8_t *d, uint32_t max);
uint32_t uno_host_available(const uno_t *u);
uint64_t uno_next_usb_frame(const uno_t *u);         /* when the host can next see new bytes */

/* LEDs: 1 = lit now; uno_led_take() gives, since the last call, the fraction of time each was lit (in 1/1000)
 * and its average current (in microamperes), which is what its brightness follows */
typedef enum { UNO_LED_ON = 0, UNO_LED_L, UNO_LED_TX, UNO_LED_RX } uno_led_t;
int      uno_led(const uno_t *u, uno_led_t which);
void     uno_led_take(uno_t *u, uint16_t out_permille[4], uint32_t out_microamps[4]);
double   uno_reset_volts(const uno_t *u);

/* Phase 3a: parts on and off the board, and a power adapter at the jack */
void     uno_part(uno_t *u, bc_part_t part, bool present);
bool     uno_part_present(const uno_t *u, bc_part_t part);
void     uno_jack(uno_t *u, bool plugged, double volts);
/* the multimeter between two nets of the board (names as in Arduino's board file; "GND" for ground) */
bc_reading_t uno_meter(uno_t *u, bc_meter_mode_t mode, const char *red, const char *black);

/* Phase 4: the Circuit Lab (lab.h gives the text that describes it). uno_lab_load returns the number of parts, or
 * -1 when the text is wrong (the lab is then empty). The controls take effect at once, at the present cycle. */
int      uno_lab_load(uno_t *u, const char *text, uint32_t len);
void     uno_lab_button(uno_t *u, int part, bool pressed);
void     uno_lab_pot(uno_t *u, int part, double pos);
void     uno_lab_psu(uno_t *u, int part, double volts, double amps, bool on);
void     uno_lab_temp(uno_t *u, int part, double celsius);
void     uno_lab_set(uno_t *u, int part, int key, double value);   /* Phase 5b: lab_set */   /* Phase 5: a thermistor's or LM35's temperature */
uint32_t uno_lab_report(uno_t *u, double *out, uint32_t max);

#endif
