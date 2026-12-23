/*
 * api.c — the core's interface for JavaScript (WebAssembly builds) and for test programs.
 * One emulated chip lives here as a static object; JavaScript reads its memories directly
 * through the pointers these functions return.
 */
#include "../include/avr.h"
#include "../src/avr_internal.h"

#ifdef __wasm__
#define EXPORT(name) __attribute__((export_name(#name)))
#else
#define EXPORT(name)
#endif

static avr_t g_avr;

EXPORT(api_init)        void      api_init(void) { avr_init(&g_avr); }
EXPORT(api_avr)         avr_t    *api_avr(void) { return &g_avr; }
EXPORT(api_sizeof)      uint32_t  api_sizeof(void) { return (uint32_t)sizeof g_avr; }
EXPORT(api_data_ptr)    uint8_t  *api_data_ptr(void) { return g_avr.data; }
EXPORT(api_flash_ptr)   uint16_t *api_flash_ptr(void) { return g_avr.flash; }
EXPORT(api_eeprom_ptr)  uint8_t  *api_eeprom_ptr(void) { return g_avr.eeprom; }
EXPORT(api_get_pc)      uint32_t  api_get_pc(void) { return g_avr.pc; }
EXPORT(api_set_pc)      void      api_set_pc(uint32_t pc) { g_avr.pc = (uint16_t)pc; }
EXPORT(api_cycles_lo)   uint32_t  api_cycles_lo(void) { return (uint32_t)g_avr.cycles; }
EXPORT(api_cycles_hi)   uint32_t  api_cycles_hi(void) { return (uint32_t)(g_avr.cycles >> 32); }
EXPORT(api_state)       uint32_t  api_state(void) { return g_avr.state; }
EXPORT(api_force_running) void    api_force_running(void) { g_avr.state = AVR_STATE_RUNNING; }
EXPORT(api_step)        int32_t   api_step(void) { return avr_step(&g_avr); }
EXPORT(api_run_cycles)  void      api_run_cycles(uint32_t n) { avr_run_until(&g_avr, g_avr.cycles + n); }

/* Executes exactly one instruction, with no interrupt check and no peripheral time:
 * used by the instruction-level tests. Returns the cycles it takes. */
EXPORT(api_exec_one)    int32_t   api_exec_one(void) { return cpu_execute(&g_avr); }

EXPORT(api_diag_count)  uint32_t  api_diag_count(void) { return avr_diag_count(&g_avr); }
EXPORT(api_diag_code)   uint32_t  api_diag_code(uint32_t i) { const avr_diag_entry_t *e = avr_diag_get(&g_avr, i); return e ? e->code : 0; }
EXPORT(api_diag_arg)    uint32_t  api_diag_arg(uint32_t i) { const avr_diag_entry_t *e = avr_diag_get(&g_avr, i); return e ? e->arg : 0; }
EXPORT(api_diag_avail)  uint32_t  api_diag_avail(void) { return avr_diag_available(&g_avr); }

EXPORT(api_pin_external) void     api_pin_external(int port, int bit, int ext) { avr_pin_external(&g_avr, port, bit, (avr_ext_t)ext); }
EXPORT(api_pin_level)   int32_t   api_pin_level(int port, int bit) { return avr_pin_level(&g_avr, port, bit); }
EXPORT(api_reset_pin)   void      api_reset_pin(int level) { avr_reset_pin(&g_avr, level); }
EXPORT(api_pin_voltage) void      api_pin_voltage(int port, int bit, uint32_t mv) { avr_pin_voltage(&g_avr, port, bit, mv); }
EXPORT(api_pin_mv)      uint32_t  api_pin_mv(int port, int bit) { return avr_pin_millivolts(&g_avr, port, bit); }
EXPORT(api_pin_drive)   int32_t   api_pin_drive(int port, int bit) { return avr_pin_drive(&g_avr, port, bit); }
EXPORT(api_set_supply)  void      api_set_supply(uint32_t mv) { avr_set_supply(&g_avr, mv); }
EXPORT(api_set_aref)    void      api_set_aref(uint32_t mv) { avr_set_aref(&g_avr, mv); }
EXPORT(api_set_temperature) void  api_set_temperature(int32_t cc) { avr_set_temperature(&g_avr, cc); }

/* A text buffer for JavaScript to place Intel HEX in. */
static char g_text[256 * 1024];
EXPORT(api_text_ptr)    char     *api_text_ptr(void) { return g_text; }
EXPORT(api_text_cap)    uint32_t  api_text_cap(void) { return sizeof g_text; }
EXPORT(api_load_hex)    int32_t   api_load_hex(uint32_t len) { return avr_load_hex(&g_avr, g_text, len) ? 1 : 0; }
