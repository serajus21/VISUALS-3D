/*
 * avr.h — public interface of the ATmega328P emulator core.
 *
 * Part of the Arduino Uno simulator (Unveiling_AI/simulators/arduino-uno).
 * Specification: docs/SPEC.md. Every behaviour cites the data sheet DS40002061B
 * ("DS p. N") or the AVR Instruction Set Manual DS40002198C ("ISA p. N").
 *
 * The core is freestanding C: it uses no C library, no heap and no I/O, so the
 * same source builds natively (gcc/clang) and as WebAssembly (clang, wasm32).
 * The caller owns the memory: declare one `avr_t` (about 37 KB: 32 KB of flash, 2.25 KB of data space,
 * 1 KB of EEPROM and the state) and pass it in. The 64 KB instruction-decoding table is shared by all chips.
 */
#ifndef AVR_H
#define AVR_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

/* ---- sizes (DS p. 26, p. 28, p. 1) --------------------------------------------------- */
#define AVR_FLASH_WORDS   16384u   /* 16K x 16 */
#define AVR_DATA_SIZE     0x0900u  /* registers + I/O + ext I/O + 2048 SRAM; RAMEND = 0x08FF */
#define AVR_RAMEND        0x08FFu
#define AVR_EEPROM_SIZE   1024u
#define AVR_PAGE_WORDS    64u      /* DS p. 294, Table 28-11 */

/* ---- ports and pins ---------------------------------------------------------------- */
enum { AVR_PORTB = 0, AVR_PORTC = 1, AVR_PORTD = 2, AVR_NPORTS = 3 };

/* What something outside the chip does to a pin. Phase 1b adds weak pull-ups and voltage sources;
 * Phase 4's circuit solver will replace these ideal sources with real currents and resistances. */
typedef enum {
    AVR_EXT_NONE = 0,   /* nothing connected: the pin floats unless pulled up */
    AVR_EXT_LOW,        /* driven to 0 V from outside (a strong source) */
    AVR_EXT_HIGH,       /* driven to VCC from outside (a strong source) */
    AVR_EXT_PULLUP,     /* an external pull-up resistor only: high unless something drives the pin */
    AVR_EXT_VOLTAGE,    /* driven to a given voltage (avr_pin_voltage) by a strong source */
    AVR_EXT_CIRCUIT     /* Phase 4: part of a circuit the host solves, the chip's own driver included; the host's
                           circuit callback (avr_set_circuit) gives the pin's voltage, and the level follows from it */
} avr_ext_t;

/* How the chip itself is driving a pin at this moment. */
typedef enum {
    AVR_DRIVE_HIZ = 0,  /* input, no pull-up */
    AVR_DRIVE_PULLUP,   /* input with internal pull-up (20-50 kOhm, DS p. 323) */
    AVR_DRIVE_LOW,
    AVR_DRIVE_HIGH
} avr_drive_t;

/* ---- reset causes (MCUSR bits, DS p. 63) ------------------------------------------- */
typedef enum { AVR_RESET_POWER_ON, AVR_RESET_EXTERNAL, AVR_RESET_WATCHDOG, AVR_RESET_BROWN_OUT } avr_reset_t;

/* ---- run state --------------------------------------------------------------------- */
typedef enum {
    AVR_STATE_RUNNING = 0,
    AVR_STATE_SLEEPING,
    AVR_STATE_IN_RESET,     /* reset source active, or start-up delay counting */
    AVR_STATE_HALTED_SPM,   /* CPU halted while a no-read-while-write page is programmed */
    AVR_STATE_BREAK         /* BREAK executed (on-chip debug only, DS p. 627) */
} avr_state_t;

/* ---- diagnostics: things a learner should see, never silently ignored -------------- */
typedef enum {
    AVR_DIAG_NONE = 0,
    AVR_DIAG_ILLEGAL_OPCODE,        /* encoding not implemented on the ATmega328P */
    AVR_DIAG_UNDEFINED_COMBINATION, /* ISA calls the result undefined, e.g. LD r26,X+ (ISA p. 80) */
    AVR_DIAG_BAD_DATA_ADDRESS,      /* data access above RAMEND */
    AVR_DIAG_NOT_MODELLED,          /* a peripheral was enabled that this phase does not model */
    AVR_DIAG_RWW_READ_DURING_SPM,   /* DS p. 273: "might end up in an unknown state" */
    AVR_DIAG_SPM_OUTSIDE_BOOT,      /* SPM only works from the boot loader section */
    AVR_DIAG_SPM_LOCKED,            /* boot lock bits forbid this write */
    AVR_DIAG_LPM_LOCKED,            /* boot lock bits forbid this read */
    AVR_DIAG_SHORT_RESET_PULSE,     /* RESET low for less than 2.5 us: not guaranteed (DS p. 314) */
    AVR_DIAG_PIN_CONTENTION,        /* chip drives a pin against an external driver */
    AVR_DIAG_FLOATING_INPUT_READ,   /* an input with nothing connected and no pull-up was read */
    AVR_DIAG_STACK_OVERFLOW,        /* SP went below the start of SRAM */
    /* Phase 1b */
    AVR_DIAG_OUT_OF_SPEC,           /* outside the data sheet's guaranteed conditions; arg: AVR_SPEC_* */
    AVR_DIAG_INVALID_CONFIG,        /* a setting that cannot work on this board, or is reserved; arg: AVR_CFG_* */
    AVR_DIAG_COUNT
} avr_diag_t;

/* arguments of AVR_DIAG_OUT_OF_SPEC */
enum { AVR_SPEC_VCC_FOR_16MHZ = 1,  /* VCC below 3.78 V: 16 MHz is outside the safe operating area (DS p. 312) */
       AVR_SPEC_VCC_MAX = 2,        /* VCC above 5.5 V, the top of the operating range (DS p. 308) */
       AVR_SPEC_ADC_CLOCK = 3,      /* ADC clock outside 50-200 kHz: full 10-bit resolution not guaranteed (DS p. 249) */
       AVR_SPEC_ADC_INPUT = 4 };    /* an analog input above VCC or below 0 V */
/* arguments of AVR_DIAG_INVALID_CONFIG */
enum { AVR_CFG_TIMER2_ASYNC = 1,    /* AS2 = 1: TOSC1/TOSC2 are the Uno's crystal pins (DS p. 45) */
       AVR_CFG_ADC_REFS_RESERVED = 2, /* REFS1:0 = 10 is reserved (DS p. 257, Table 24-3) */
       AVR_CFG_ADC_MUX_RESERVED = 3,  /* MUX3:0 = 1001-1101 are reserved (DS p. 258, Table 24-4) */
       AVR_CFG_AREF_SHORTED = 4,      /* internal reference chosen while a voltage drives AREF (DS p. 252) */
       AVR_CFG_ACIS_RESERVED = 5,     /* ACIS1:0 = 01 is reserved (DS p. 245, Table 23-2) */
       AVR_CFG_ADC_CHANNEL_ABSENT = 6 /* ADC6/ADC7 do not exist on the DIP-28 package of the Uno (DS p. 246) */ };

typedef struct {
    uint64_t cycle;
    uint16_t pc;      /* word address of the instruction involved */
    uint16_t code;    /* avr_diag_t */
    uint32_t arg;     /* meaning depends on code: opcode, address, peripheral id... */
} avr_diag_entry_t;

#define AVR_DIAG_RING 64u

/* ---- observers: the core reports events; the host (tests, UI) decides what to do ---- */
typedef struct avr avr_t;
/* pin level changed; at_cycle = first cycle with the new level. The observer may call avr_pin_external or
 * avr_pin_voltage to answer like an external device; such changes are dated at_cycle. */
typedef void (*avr_pin_cb)(void *ctx, avr_t *avr, int port, int bit, int level, uint64_t at_cycle);
typedef void (*avr_irq_cb)(void *ctx, avr_t *avr, int vector);                   /* interrupt entered */
/* Phase 4: the voltage of a pin marked AVR_EXT_CIRCUIT, in millivolts, given how the chip drives it now. The host
 * may read the other pins' drives (avr_pin_drive) and solve them together; when its solution changes the voltage
 * of other circuit pins it calls avr_circuit_changed, and the core asks again. It must not change pins itself. */
typedef uint32_t (*avr_circuit_cb)(void *ctx, avr_t *avr, int port, int bit, avr_drive_t drive, uint64_t at_cycle);

#include "../src/avr_state.h"   /* the struct itself; see that file for the meaning of every field */

/* ---- life cycle ---------------------------------------------------------------------- */
void     avr_init(avr_t *avr);                       /* clears everything, programs Uno fuses, power-on */
void     avr_set_fuses(avr_t *avr, uint8_t low, uint8_t high, uint8_t ext, uint8_t lock);
void     avr_reset(avr_t *avr, avr_reset_t cause);   /* begins a reset of the given kind */

/* ---- memories ------------------------------------------------------------------------ */
void     avr_flash_erase(avr_t *avr);                /* all words 0xFFFF, like a chip erase */
bool     avr_load_hex(avr_t *avr, const char *text, size_t len); /* Intel HEX into flash */
uint16_t avr_flash_word(const avr_t *avr, uint16_t word_addr);
uint8_t  avr_data_peek(const avr_t *avr, uint16_t addr);  /* raw data space, no side effects */
void     avr_data_poke(avr_t *avr, uint16_t addr, uint8_t v);

/* ---- running ------------------------------------------------------------------------- */
int      avr_step(avr_t *avr);                       /* one instruction (or one idle step); returns cycles */
uint64_t avr_run_until(avr_t *avr, uint64_t cycle);  /* runs until avr->cycles >= cycle */
/* Called by an observer during avr_run_until: return earlier, at the first instruction boundary at or after
 * `cycle`, because something outside the chip must act then (Phase 2: the 16U2 sampling the TXD line). */
void     avr_stop_at(avr_t *avr, uint64_t cycle);
/* The system clock's source present or not (Phase 3: the resonator removed). Without it the chip is frozen:
 * no instruction, no timer, no start-up count; time still passes for the world outside. */
void     avr_set_clock(avr_t *avr, bool running);
uint64_t avr_cycles(const avr_t *avr);

/* ---- the outside world --------------------------------------------------------------- */
void        avr_pin_external(avr_t *avr, int port, int bit, avr_ext_t ext);
avr_drive_t avr_pin_drive(const avr_t *avr, int port, int bit);
int         avr_pin_level(const avr_t *avr, int port, int bit);  /* resolved logic level now */
void        avr_reset_pin(avr_t *avr, int level);                /* RESET pin (PC6) from outside */
void        avr_pin_voltage(avr_t *avr, int port, int bit, uint32_t millivolts); /* AVR_EXT_VOLTAGE source */
uint32_t    avr_pin_millivolts(const avr_t *avr, int port, int bit);           /* the pin's voltage now */
bool        avr_pin_floating(const avr_t *avr, int port, int bit);             /* nothing defines its voltage */

/* ---- supply, reference and temperature (Phase 1b) ------------------------------------------ */
#define AVR_AREF_NONE 0xFFFFFFFFu
void        avr_set_supply(avr_t *avr, uint32_t vcc_millivolts);  /* default 5000; may cause brown-out or POR */
void        avr_set_aref(avr_t *avr, uint32_t millivolts);        /* a voltage applied to AREF, or AVR_AREF_NONE */
void        avr_set_temperature(avr_t *avr, int32_t centi_celsius); /* default 2500 (25.00 °C) */
void        avr_set_observers(avr_t *avr, void *ctx, avr_pin_cb pin_cb, avr_irq_cb irq_cb);
/* Phase 4: the host's circuit (see avr_circuit_cb). avr_circuit_changed: the voltages of circuit pins may have
 * changed; every circuit pin is resolved again, at once (from inside a callback: as soon as the present update
 * ends; changes are dated as avr_pin_external dates them). */
void        avr_set_circuit(avr_t *avr, void *ctx, avr_circuit_cb cb);
void        avr_circuit_changed(avr_t *avr);

/* ---- diagnostics --------------------------------------------------------------------- */
uint32_t avr_diag_count(const avr_t *avr);           /* total ever raised */
const avr_diag_entry_t *avr_diag_get(const avr_t *avr, uint32_t index_from_oldest);
uint32_t avr_diag_available(const avr_t *avr);        /* how many are still in the ring */

#endif
