/*
 * wasm_api.c — the board as the Codespace (web/) sees it: one Arduino Uno on a USB cable, a computer's
 * serial port, and the computer's avrdude. Built into build/uno.wasm (see the Makefile).
 *
 * JavaScript and this module share one scratch buffer: JavaScript writes hex text or bytes for the serial
 * port into it and calls a function with the length; functions that return bytes put them there too.
 * Everything else the page shows (registers, I/O, SRAM, EEPROM) it reads directly from the chip's memory
 * arrays, whose addresses sim_data_ptr() and friends give.
 */
#include "avrdude_model.h"

#define EXPORT(name) __attribute__((export_name(#name)))

static uno_t U;
static avrdude_t AD;
static uint8_t IMG[32768];
static uint8_t BUF[1 << 17];          /* 128 KiB: a hex file of a full 32 KiB flash is about 90 KiB */
static bool uploading;
static uint16_t LEDS[4];
static uint32_t LED_UA[4];
static uint32_t PINS[4];
static avr_diag_entry_t DIAG;

EXPORT(sim_buffer)      uint8_t *sim_buffer(void) { return BUF; }
EXPORT(sim_buffer_size) uint32_t sim_buffer_size(void) { return sizeof BUF; }

/* A board as it leaves the factory: Optiboot in the boot section; the hex files of the sketch are loaded
 * next with sim_flash_hex (new boards usually arrive with Blink in them). */
EXPORT(sim_new_board) void sim_new_board(void) { uno_init(&U); uploading = false; }

/* Write a hex file straight into the flash, as a programmer on the ICSP header would (no bootloader). */
EXPORT(sim_flash_hex) int sim_flash_hex(uint32_t len) { return avr_load_hex(&U.mcu, (const char *)BUF, len) ? 1 : 0; }

/* Run the board (and the upload, while one is in progress) for this many 16 MHz cycles. */
EXPORT(sim_run) void sim_run(uint32_t cycles) {
    uint64_t target = uno_cycles(&U) + cycles;
    while (uno_cycles(&U) < target) {
        uint64_t t = target;
        if (uploading) {
            uint64_t w = avrdude_poll(&AD);
            if (AD.status != AVRDUDE_RUNNING) uploading = false;
            else if (w < t) t = w > uno_cycles(&U) ? w : uno_cycles(&U) + 1;
        }
        uno_run_until(&U, t);
    }
}
EXPORT(sim_cycles) double sim_cycles(void) { return (double)uno_cycles(&U); }

/* ---- the computer's serial port (the Serial Monitor) ------------------------------------------------- */
EXPORT(sim_port_open)  void sim_port_open(uint32_t baud) { uno_host_open(&U, baud); }
EXPORT(sim_port_close) void sim_port_close(void) { uno_host_close(&U); }
EXPORT(sim_port_baud)  void sim_port_baud(uint32_t baud) { uno_host_set_baud(&U, baud); }
EXPORT(sim_port_write) uint32_t sim_port_write(uint32_t n) { return uno_host_write(&U, BUF, n); }
EXPORT(sim_port_read)  uint32_t sim_port_read(void) { return uno_host_read(&U, BUF, sizeof BUF); }

/* ---- upload: avrdude -carduino -b115200 -D -Uflash:w:sketch.hex:i --------------------------------- */
/* hex text in the buffer; returns the image size, or 0 when the file is not valid Intel HEX */
EXPORT(sim_upload) uint32_t sim_upload(uint32_t len, int verbose) {
    uint32_t size = hex_to_image((const char *)BUF, len, IMG, sizeof IMG);
    if (!size) return 0;
    avrdude_start(&AD, &U, IMG, size, verbose != 0, true);
    uploading = true;
    return size;
}
EXPORT(sim_upload_status)   int sim_upload_status(void) { return uploading ? 0 : AD.uno ? (int)AD.status : -1; }
EXPORT(sim_upload_phase)    int sim_upload_phase(void) { return (int)AD.phase; }
EXPORT(sim_upload_progress) uint32_t sim_upload_progress(void) { return AD.progress; }
EXPORT(sim_upload_log)      const char *sim_upload_log(void) { return AD.log; }
EXPORT(sim_upload_log_len)  uint32_t sim_upload_log_len(void) { return AD.log_len; }
EXPORT(sim_upload_ms)       uint32_t sim_upload_ms(void) { return (uint32_t)((AD.finished - AD.started) / 16000u); }

/* ---- the board's controls and lights ---------------------------------------------------------------- */
EXPORT(sim_reset_button) void sim_reset_button(int pressed) { uno_reset_button(&U, pressed != 0); }
EXPORT(sim_usb)          void sim_usb(int on) { uno_usb_power(&U, on != 0); }
EXPORT(sim_leds)         uint16_t *sim_leds(void) { uno_led_take(&U, LEDS, LED_UA); return LEDS; }
EXPORT(sim_led_microamps) uint32_t *sim_led_microamps(void) { return LED_UA; }
EXPORT(sim_reset_volts)  double sim_reset_volts(void) { return uno_reset_volts(&U); }
EXPORT(sim_serial_stats) uint32_t sim_serial_stats(int which) {
    return which == 0 ? U.bytes_to_mcu : which == 1 ? U.bytes_to_host : U.framing_errors;
}

/* ---- what the Inspector shows ----------------------------------------------------------------------- */
EXPORT(sim_data_ptr)   uint8_t *sim_data_ptr(void) { return U.mcu.data; }      /* R0-R31, I/O, SRAM */
EXPORT(sim_eeprom_ptr) uint8_t *sim_eeprom_ptr(void) { return U.mcu.eeprom; }
EXPORT(sim_flash_ptr)  uint16_t *sim_flash_ptr(void) { return U.mcu.flash; }
EXPORT(sim_pc)         uint32_t sim_pc(void) { return U.mcu.pc; }
EXPORT(sim_state)      int sim_state(void) { return U.mcu.state; }
/* the level each pin of ports B, C and D has now, as bit masks (index 0, 1, 2) */
EXPORT(sim_pins) uint32_t *sim_pins(void) {
    for (int p = 0; p < AVR_NPORTS; p++) {
        uint32_t m = 0;
        for (int b = 0; b < 8; b++) if (avr_pin_level(&U.mcu, p, b)) m |= 1u << b;
        PINS[p] = m;
    }
    return PINS;
}
EXPORT(sim_diag_count) uint32_t sim_diag_count(void) { return avr_diag_available(&U.mcu); }
EXPORT(sim_diag_total) double sim_diag_total(void) { return (double)avr_diag_count(&U.mcu); }
EXPORT(sim_diag)       avr_diag_entry_t *sim_diag(uint32_t i) { const avr_diag_entry_t *e = avr_diag_get(&U.mcu, i); if (e) DIAG = *e; return &DIAG; }

/* One instruction (or, while the chip sleeps or is held in reset, one step of the clock), for the
 * Inspector's Step button. */
EXPORT(sim_step) void sim_step(void) { uno_run_until(&U, uno_cycles(&U) + 1); }

/* ---- Phase 3a: parts and the board's circuit ---------------------------------------------------------------- */
EXPORT(sim_part_count)   int sim_part_count(void) { return BC_NPARTS; }
EXPORT(sim_part_name)    const char *sim_part_name(int i) { return i >= 0 && i < BC_NPARTS ? BC_PART_NAME[i] : ""; }
EXPORT(sim_part_present) int sim_part_present(int i) { return i >= 0 && i < BC_NPARTS && uno_part_present(&U, (bc_part_t)i); }
EXPORT(sim_part)         void sim_part(int i, int present) { if (i >= 0 && i < BC_NPARTS) uno_part(&U, (bc_part_t)i, present != 0); }
EXPORT(sim_jack)         void sim_jack(int plugged, uint32_t millivolts) { uno_jack(&U, plugged != 0, millivolts / 1000.0); }
/* The multimeter (D49): the two net names are in the buffer, each ending in a zero byte (red first).
 * Returns 6 doubles: value, amps, range, over, beep, converged. */
static double METER[6];
EXPORT(sim_meter) double *sim_meter(int mode) {
    const char *red = (const char *)BUF, *black = red;
    while (*black) black++;
    black++;
    bc_reading_t r = uno_meter(&U, (bc_meter_mode_t)mode, red, black);
    METER[0] = r.value; METER[1] = r.amps; METER[2] = r.range; METER[3] = r.over; METER[4] = r.beep; METER[5] = r.ok;
    return METER;
}
static double RAILS[8];
/* +5V, USBVCC, +3V3, VIN, RESET, GATE_CMD, then 1 if the computer sees the port, 1 if the 16U2 runs */
EXPORT(sim_rails) double *sim_rails(void) {
    const ckt_t *c = &U.bc.ckt;
    RAILS[0] = U.bc.v5; RAILS[1] = U.bc.vusb; RAILS[2] = U.bc.v33; RAILS[3] = U.bc.vin; RAILS[4] = U.bc.reset_v;
    RAILS[5] = c->v[ckt_find(c, "GATE_CMD")]; RAILS[6] = U.link; RAILS[7] = U.u2on;
    return RAILS;
}

/* ---- Phase 4: the Circuit Lab ------------------------------------------------------------------------------- */
/* The lab's description (lab.h) in the buffer; returns the number of parts, or -1 when a line is wrong. */
EXPORT(sim_lab_load)   int sim_lab_load(uint32_t len) { return uno_lab_load(&U, (const char *)BUF, len); }
EXPORT(sim_lab_button) void sim_lab_button(int part, int pressed) { uno_lab_button(&U, part, pressed != 0); }
EXPORT(sim_lab_pot)    void sim_lab_pot(int part, uint32_t permille) { uno_lab_pot(&U, part, permille / 1000.0); }
EXPORT(sim_lab_set)    void sim_lab_set(int part, int key, double value) { uno_lab_set(&U, part, key, value); }
EXPORT(sim_lab_temp)   void sim_lab_temp(int part, int millidegrees) { uno_lab_temp(&U, part, millidegrees / 1000.0); }
EXPORT(sim_lab_psu)    void sim_lab_psu(int part, uint32_t millivolts, uint32_t milliamps, int on) {
    uno_lab_psu(&U, part, millivolts / 1000.0, milliamps / 1000.0, on != 0);
}
/* Per part LAB_STRIDE (12) doubles, then per pin (D0-D13, A0-A5) 3 (see lab_report); returns how many. */
static double LABREP[LAB_MAX_PARTS * LAB_STRIDE + LAB_NPINS * 3];
EXPORT(sim_lab_report) uint32_t sim_lab_report(void) { return uno_lab_report(&U, LABREP, sizeof LABREP / sizeof LABREP[0]); }
EXPORT(sim_lab_report_ptr) double *sim_lab_report_ptr(void) { return LABREP; }
/* the pins wired into the lab, as a bit mask (D0 = bit 0 ... A5 = bit 19), and the lab's solver counters */
EXPORT(sim_lab_pins) uint32_t sim_lab_pins(void) {
    uint32_t m = 0;
    for (int i = 0; i < LAB_NPINS; i++) if (U.lab.loaded && U.lab.touches[i]) m |= 1u << i;
    return m;
}
EXPORT(sim_lab_stats) double sim_lab_stats(int which) {
    return which == 0 ? U.lab.solves : which == 1 ? U.lab.steps : U.lab.unconverged;
}
