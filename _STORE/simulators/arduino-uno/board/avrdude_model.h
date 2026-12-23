/*
 * avrdude_model.h — the computer's side of an upload: what `avrdude -c arduino` does, modelled step by step
 * in simulated time against the board model (uno.h). Phase 2.
 *
 * It follows avrdude 6.3 (the version family the Arduino IDE ships, 6.3.0-arduino17), for the IDE's command
 *   avrdude -patmega328p -carduino -P PORT -b115200 -D -Uflash:w:SKETCH.hex:i     (with -v, or -q -q)
 * as read in avrdude 6.3's source (arduino.c, stk500.c, ser_posix.c) and checked against the real program:
 * tools/realhost/ runs the real avrdude against the board model through a pseudo-terminal, and the byte
 * streams agree (test T16).
 *
 * The model is a stackless coroutine ("protothread"): avrdude_poll() runs until it must wait for time to
 * pass or for bytes to arrive, and returns the cycle at which it wants to be called again. The caller runs
 * the board until then: the upload therefore happens in simulated time, at the board's real speed.
 */
#ifndef AVRDUDE_MODEL_H
#define AVRDUDE_MODEL_H
#include "uno.h"

#define AVRDUDE_LOG 16384u

typedef enum { AVRDUDE_RUNNING = 0, AVRDUDE_OK = 1, AVRDUDE_FAILED = 2 } avrdude_status_t;
typedef enum { PHASE_CONNECT = 0, PHASE_SYNC, PHASE_INIT, PHASE_WRITE, PHASE_VERIFY, PHASE_DONE } avrdude_phase_t;

typedef struct {
    uno_t   *uno;
    bool     verbose, verify;
    const uint8_t *image;             /* bytes 0 .. size-1 of flash, as read from the hex file */
    uint32_t size;

    avrdude_status_t status;
    avrdude_phase_t  phase;
    uint32_t progress;                /* 0..1000 within the phase */
    char     log[AVRDUDE_LOG];
    uint32_t log_len;
    uint64_t started, finished;

    /* coroutine state */
    int      lc, sub_lc;
    uint64_t until;                   /* a deadline or a wake-up time */
    uint8_t  out[160], in[160];
    uint32_t out_n, want, got;
    int      attempt, tries, rc;
    uint32_t addr, maj, min, parm_value, parm_i;
    uint8_t  parm;
} avrdude_t;

void     avrdude_start(avrdude_t *a, uno_t *u, const uint8_t *image, uint32_t size, bool verbose, bool verify);
uint64_t avrdude_poll(avrdude_t *a);  /* returns when to call again; a->status tells when it has ended */

/* Convenience for tests: run the board and the upload together until the upload ends. */
avrdude_status_t avrdude_run(avrdude_t *a);

/* Intel HEX text -> flash image (0xFF where the file has no data). Returns the image size, 0 on error. */
uint32_t hex_to_image(const char *text, uint32_t len, uint8_t *image, uint32_t cap);

#endif
