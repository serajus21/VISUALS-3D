/*
 * avr_state.h — the complete state of one emulated ATmega328P.
 * Included by avr.h; the fields are public so that tools (inspector, tests) can read them,
 * but only the core's functions should change them.
 */
#ifndef AVR_STATE_H
#define AVR_STATE_H

/* SREG bit positions (DS p. 19) */
enum { SREG_C = 0, SREG_Z, SREG_N, SREG_V, SREG_S, SREG_H, SREG_T, SREG_I };

/* Data-space addresses of the I/O registers used by the core (DS pp. 621-624).
 * Data address = I/O address + 0x20. Checked against avr-libc iom328p.h (SPEC P-128). */
enum {
    R_PINB = 0x23, R_DDRB, R_PORTB, R_PINC, R_DDRC, R_PORTC, R_PIND, R_DDRD, R_PORTD,
    R_TIFR0 = 0x35, R_TIFR1, R_TIFR2,
    R_PCIFR = 0x3B, R_EIFR, R_EIMSK, R_GPIOR0,
    R_EECR = 0x3F, R_EEDR, R_EEARL, R_EEARH,
    R_GTCCR = 0x43, R_TCCR0A, R_TCCR0B, R_TCNT0, R_OCR0A, R_OCR0B,
    R_GPIOR1 = 0x4A, R_GPIOR2, R_SPCR, R_SPSR, R_SPDR,
    R_ACSR = 0x50, R_SMCR = 0x53, R_MCUSR, R_MCUCR, R_SPMCSR = 0x57,
    R_SPL = 0x5D, R_SPH, R_SREG,
    R_WDTCSR = 0x60, R_CLKPR, R_PRR = 0x64, R_OSCCAL = 0x66,
    R_PCICR = 0x68, R_EICRA, R_PCMSK0 = 0x6B, R_PCMSK1, R_PCMSK2,
    R_TIMSK0 = 0x6E, R_TIMSK1, R_TIMSK2,
    R_ADCL = 0x78, R_ADCH, R_ADCSRA, R_ADCSRB, R_ADMUX, R_DIDR0 = 0x7E, R_DIDR1,
    R_TCCR1A = 0x80, R_TCCR1B, R_TCCR1C,
    R_TCCR2A = 0xB0, R_TCCR2B, R_TCNT2, R_OCR2A, R_OCR2B, R_ASSR = 0xB6,
    R_TWBR = 0xB8, R_TWSR, R_TWAR, R_TWDR, R_TWCR, R_TWAMR,
    R_UCSR0A = 0xC0, R_UCSR0B, R_UCSR0C, R_UBRR0L = 0xC4, R_UBRR0H, R_UDR0
};

/* One I/O port's pins (DS §14). */
typedef struct {
    uint8_t  level;          /* resolved logic level of each pin right now */
    uint8_t  prev_level;     /* level before the most recent change of each bit */
    uint64_t change_at[8];   /* first cycle at which each bit had its present level */
    uint8_t  ext[8];         /* avr_ext_t: what the outside world does to each pin */
    uint32_t ext_mv[8];      /* the voltage of an AVR_EXT_VOLTAGE source */
    uint32_t mv[8];          /* each pin's voltage now, in millivolts (valid unless the pin floats) */
    uint8_t  floating;       /* pins whose voltage nothing defines at present */
    uint8_t  floating_warned;/* floating inputs already reported (cleared when they stop floating) */
    uint8_t  usable;         /* pins that exist as I/O on the Uno (PB6/PB7 = crystal, PC6 = RESET) */
} avr_port_t;

/* An 8-bit Timer/Counter: Timer/Counter0 (DS §15) or Timer/Counter2 (DS §18). Timer0 shares its
 * prescaler with Timer1 (DS §17); Timer2 has its own (DS §18.10). */
typedef struct {
    uint8_t  ocra, ocrb;     /* compare values in use (the CPU writes a buffer in PWM modes) */
    int8_t   dir;            /* +1 counting up, -1 counting down (phase-correct PWM) */
    bool     block_compare;  /* a TCNT0 write blocks the compare in the next timer clock (DS p. 106) */
    uint8_t  oca, ocb;       /* output-compare values: OC0A (PD6), OC0B (PD5); OC2A (PB3), OC2B (PD3) */
    uint8_t  t0_pin_last;    /* Timer0 only: last level of T0 (PD4), for external clocking */
    /* Speed only (no behaviour): the next prescaler edge, valid while the divider and presc_base are
     * those it was computed for. Lets a tick with no edge in it return without a 64-bit division. */
    uint64_t     next_edge, edge_base;
    uint32_t     edge_n;
} avr_timer8_t;

/* Timer/Counter1 (DS §16). */
typedef struct {
    uint16_t ocra, ocrb;     /* compare values in use (double-buffered in PWM modes) */
    int8_t   dir;
    bool     block_compare;
    uint8_t  oca, ocb;       /* OC1A (PB1), OC1B (PB2) */
    uint8_t  temp;           /* the shared TEMP register for 16-bit access (DS p. 122) */
    /* Speed only (no behaviour): the next prescaler edge, valid while the divider and presc_base are
     * those it was computed for. Lets a tick with no edge in it return without a 64-bit division. */
    uint64_t     next_edge, edge_base;
    uint32_t     edge_n;
} avr_timer1_t;

/* USART0, asynchronous mode (DS §20). */
typedef struct {
    /* transmitter */
    bool     tx_active;      /* a frame is in the shift register */
    bool     tx_buf_full;    /* UDR0 holds a byte waiting for the shift register */
    uint8_t  tx_buf;         /* the waiting byte */
    bool     tx_buf_b8;      /* its ninth bit (TXB80 when it was written) */
    uint16_t tx_frame;       /* bits of the frame in progress, LSB first, start bit included */
    uint8_t  tx_nbits;       /* total bits in that frame */
    uint8_t  tx_bitpos;      /* index of the bit now on the line */
    uint64_t tx_next_edge;   /* cycle at which the next bit starts */
    uint8_t  tx_level;       /* level the transmitter drives on PD1 (1 = idle) */
    /* baud-rate generator: its clock edges are at base + k * (UBRR+1) */
    uint64_t baud_base;
    /* receiver */
    uint8_t  rx_state;       /* 0 idle, 1 checking start bit, 2 receiving bits */
    uint8_t  rx_prev;        /* previous sample, so that only a high-to-low change starts a frame */
    uint8_t  rx_sample;      /* sample number within the current bit (1..16 or 1..8) */
    uint8_t  rx_votes;       /* majority-vote accumulator for the current bit */
    uint8_t  rx_bit;         /* index of the bit being received (0 = first data bit) */
    uint16_t rx_shift;       /* bits received so far */
    uint64_t rx_next_sample; /* cycle of the next sample tick */
    uint8_t  fifo_data[2], fifo_flags[2], fifo_n; /* two-level receive buffer (DS p. 190) */
} avr_usart_t;

/* SPI (DS §19). */
typedef struct {
    bool     busy;           /* a byte is being shifted */
    uint8_t  tx, rx;         /* byte being sent; bits received so far */
    uint8_t  rx_buf;         /* the receive buffer read through SPDR */
    uint8_t  edges;          /* SCK edges done in this byte (0..16) */
    uint32_t half;           /* master: half an SCK period, in cycles */
    uint64_t next_edge;      /* master: cycle of the next SCK edge */
    uint8_t  sck, mosi, miso;/* levels the SPI drives: SCK and MOSI as master, MISO as slave */
    uint8_t  armed;          /* SPSR flags seen by a read of SPSR; an SPDR access then clears them */
    uint8_t  slave_sck;      /* slave: last level seen on SCK */
    uint8_t  slave_ss;       /* slave: last level seen on SS */
    uint64_t slave_out_at;   /* slave: when MISO takes its next bit (0 = nothing pending) */
    uint8_t  miso_next;      /* slave: that bit */
} avr_spi_t;

/* TWI, the 2-wire serial interface (DS §22). */
#define AVR_TWI_QUEUE 8
typedef struct {
    uint8_t  scl, sda;       /* bus levels last seen */
    uint8_t  pull_scl, pull_sda; /* 1 = the TWI pulls the line low */
    bool     bus_busy;       /* a START has been seen and no STOP since */
    /* the byte engine (the data sheet's Bus Interface Unit) */
    uint8_t  role;           /* see twi.c: none, master transmitter/receiver, slave receiver/transmitter */
    bool     addr_byte;      /* the byte on the bus is an address byte */
    uint8_t  bits;           /* SCL rising edges seen in this byte (0..9) */
    uint8_t  shift;          /* bits shifted in */
    uint8_t  out;            /* byte being sent */
    bool     sending;        /* we drive SDA with this byte's data bits */
    bool     ack_out;        /* we drive ACK in this byte's ninth bit */
    bool     ack_seen;       /* the ninth bit was ACK (SDA low) */
    bool     last_byte;      /* slave transmitter: TWEA was 0 when this byte was loaded */
    bool     general_call;   /* addressed by the general call */
    bool     lost;           /* arbitration lost in this byte */
    bool     hold;           /* SCL is held low because TWINT is set */
    /* the master's clock generator */
    uint8_t  gen;            /* see twi.c */
    uint64_t gen_at;         /* when the generator acts next */
    bool     want_start;     /* TWSTA: start as soon as the bus is free */
    bool     repeated;       /* the START being generated is a repeated START */
    /* timed line changes */
    struct { uint64_t at; uint8_t line, pull; } q[AVR_TWI_QUEUE];
    uint8_t  qn;
} avr_twi_t;

/* ADC (DS §24) and analog comparator (DS §23). */
typedef struct {
    uint64_t presc_base;     /* ADC prescaler reset here (ADEN set, or auto trigger) */
    bool     converting;
    bool     first;          /* the next conversion is the first after ADEN: 25 ADC clocks */
    bool     sampled;        /* sample-and-hold done for the conversion in progress */
    uint64_t sh_at, done_at; /* sample-and-hold and completion cycles */
    uint8_t  mux, refs;      /* channel and reference locked for the conversion */
    uint16_t code;           /* result of the conversion in progress */
    uint32_t sh_mv;          /* voltage held on the sample-and-hold capacitor */
    uint32_t aref_mv;        /* voltage on the AREF pin (its capacitor keeps it when nothing drives it) */
    bool     locked;         /* ADCL was read: ADCL/ADCH are not updated until ADCH is read */
    uint8_t  trig_prev;      /* last level of the auto-trigger source */
    uint16_t result;         /* the 10-bit result held in ADCH:ADCL */
    uint32_t warned;         /* diagnostics already given for the present configuration (see adc.c) */
    /* comparator */
    uint8_t  ac_raw;         /* comparator output before synchronisation */
    uint8_t  ac_sync;        /* ACO as the CPU sees it */
    uint64_t ac_at;          /* when ac_raw reaches ACO (0 = nothing pending) */
} avr_adc_t;

struct avr {
    /* ---- memories ---- */
    uint16_t flash[AVR_FLASH_WORDS];
    uint8_t  data[AVR_DATA_SIZE];        /* R0-R31, I/O, extended I/O, SRAM */
    uint8_t  eeprom[AVR_EEPROM_SIZE];
    uint16_t spm_buffer[AVR_PAGE_WORDS]; /* the temporary page buffer (DS §27.6) */

    /* ---- fuses and lock bits (DS §28.1-28.2); 0 = programmed ---- */
    uint8_t  fuse_low, fuse_high, fuse_ext, lock;
    uint16_t boot_start;                 /* word address of the boot section, from BOOTSZ */

    /* ---- CPU ---- */
    uint16_t pc;                         /* word address of the next instruction */
    uint64_t cycles;                     /* system-clock cycles since avr_init */
    uint64_t ticks;                      /* 16 MHz source-oscillator ticks (differs only if CLKPR divides) */
    uint8_t  clk_shift;                  /* system clock = source / 2^clk_shift (CLKPR, DS p. 46) */
    uint8_t  state;                      /* avr_state_t */
    bool     irq_inhibit;                /* one more instruction must run first (after SEI, RETI: DS p. 24) */
    uint16_t stall;                      /* extra cycles the current instruction costs (EEPROM halts) */
    uint64_t write_at;                   /* cycle at which the current instruction's writes take effect */
    uint64_t read_at;                    /* cycle at which the current instruction samples I/O */
    uint16_t instr_pc;                   /* word address of the instruction being executed */
    uint64_t run_limit;                  /* avr_run_until's target: idle skipping never passes it */
    bool     clock_stopped;              /* no oscillator (Phase 3: the resonator taken off the board) */

    /* ---- timed sequences: the change-enable window closes at this cycle (all four cycles) ---- */
    uint64_t ivce_until, clkpce_until, wdce_until, eempe_until, spm_until, spm_lpm_until;
    uint8_t  spm_op;                     /* SPMCSR operation bits latched when SPMEN was written */

    /* ---- reset (DS §11) ---- */
    bool     reset_pin_low;
    uint64_t reset_pin_low_since;        /* in ticks */
    bool     reset_from_pin;             /* the present reset is held by the RESET pin */
    uint64_t reset_release_tick;         /* the start-up delay ends here */

    /* ---- sleep (DS §10) ---- */
    uint8_t  sleep_mode;                 /* SM2:0 at the moment SLEEP executed */
    uint64_t wake_ready_tick;            /* oscillator start-up after power-down */

    /* ---- peripherals ---- */
    avr_port_t   port[AVR_NPORTS];
    avr_timer8_t t0, t2;
    avr_timer1_t t1;
    uint64_t     presc_base;             /* cycle at which the Timer0/1 prescaler was last reset */
    uint64_t     presc2_base;            /* the same for Timer2's own prescaler */
    avr_spi_t    spi;
    avr_twi_t    twi;
    avr_adc_t    adc;
    avr_usart_t  usart;
    uint64_t     wdt_start_tick;         /* when the watchdog counter last restarted */
    bool         wdt_running;
    uint64_t     ee_done_tick;           /* EEPROM write in progress until this tick (0 = idle) */
    uint16_t     ee_addr; uint8_t ee_data, ee_mode;
    uint64_t     spm_done_tick;          /* page erase/write in progress until this tick (0 = idle) */
    uint8_t      spm_busy_op;            /* 1 = page erase, 2 = page write */
    uint16_t     spm_busy_page;          /* word address of the page */
    bool         spm_busy_nrww;          /* the page is in the no-read-while-write section */
    uint8_t      int_last;               /* last synchronised levels of INT0 (bit 0) and INT1 (bit 1) */

    /* ---- supply and analog environment (Phase 1b) ---- */
    uint32_t     vcc_mv;                 /* supply voltage (AVCC is tied to it on the Uno) */
    uint32_t     aref_ext_mv;            /* voltage applied to AREF from outside, or AVR_AREF_NONE */
    int32_t      temp_cc;                /* die temperature, hundredths of a degree Celsius */
    bool         powered;                /* VCC has risen above the power-on threshold */
    uint64_t     bod_low_since;          /* VCC below VBOT- since this cycle (0 = not below) */
    bool         bod_holding;            /* a brown-out reset holds the chip */
    uint64_t     bodse_until;            /* BODS may be set until this cycle (MCUCR timed sequence) */
    uint64_t     bods_until;             /* BODS is active until this cycle: a SLEEP then turns the BOD off */
    bool         bod_sleep_off;          /* BOD switched off for the present sleep */
    uint8_t      spec_warned;            /* out-of-spec conditions already reported */

    /* ---- diagnostics ---- */
    avr_diag_entry_t diag[AVR_DIAG_RING];
    uint32_t     diag_total;
    uint32_t     not_modelled_warned;    /* one bit per peripheral, so each is reported once */

    /* ---- observers ---- */
    uint8_t      in_callback;            /* inside an observer: pin changes the host makes happen at callback_at */
    uint64_t     callback_at;
    void        *obs_ctx;
    avr_pin_cb   on_pin;
    avr_irq_cb   on_irq;
    /* ---- the host's circuit (Phase 4) ---- */
    void        *ckt_ctx;
    avr_circuit_cb on_circuit;
    uint8_t      gpio_depth;             /* gpio_update calls in progress */
    uint8_t      circuit_dirty;          /* the circuit's voltages changed during an update: resolve again */
};

#endif
