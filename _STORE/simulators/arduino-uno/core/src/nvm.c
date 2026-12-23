/*
 * nvm.c — EEPROM (DS §8.4, pp. 29-34) and self-programming of the flash (DS §27, pp. 272-288).
 *
 * EEPROM: EEMPE opens a four-cycle window in which EEPE starts a write; the write takes 3.4 ms
 * (erase+write), 1.8 ms (erase only) or 1.8 ms (write only) by EEPM1:0 (DS p. 32, Table 8-1).
 * The CPU halts 2 cycles after EEPE is set and 4 cycles after a read (DS p. 29).
 *
 * SPM: writing SPMEN (with the operation bits) to SPMCSR allows one SPM within four cycles
 * (DS p. 287). SPM works only from the boot loader section. Page erase / page write take 3.7-4.5 ms
 * (DS p. 281, Table 27-6); D17: modelled as 4.1 ms, the middle of that range. Programming a page in the
 * read-while-write section (words 0x0000-0x37FF) lets the CPU continue in the NRWW section and sets RWWSB;
 * programming a page in the NRWW section (0x3800-0x3FFF) halts the CPU (DS p. 273, Table 27-1).
 * Boot lock bits (DS pp. 289-290, Tables 28-2, 28-3) restrict SPM writes and LPM reads.
 */
#include "avr_internal.h"

#define NRWW_START   0x3800u                 /* words; DS p. 286, Table 27-14 */
#define SPM_TICKS    US_TO_TICKS(4100)       /* D17 */

void nvm_reset(avr_t *avr) {
    /* A write already in progress completes in hardware; this model abandons it on reset (simplification). */
    avr->ee_done_tick = 0;
    avr->spm_done_tick = 0;
    avr->spm_op = 0;
}

/* ---- EEPROM ------------------------------------------------------------------------------------ */
void nvm_write_eecr(avr_t *avr, uint8_t v) {
    uint8_t old = avr->data[R_EECR], nv = old;
    bool busy = (old & 0x02) != 0;
    if (!busy) nv = (uint8_t)((nv & ~0x30) | (v & 0x30));            /* EEPM1:0 only while EEPE = 0 */
    nv = (uint8_t)((nv & ~0x08) | (v & 0x08));                        /* EERIE */
    if (v & 0x04) { nv |= 0x04; avr->eempe_until = avr->write_at + 4; } /* EEMPE */
    if ((v & 0x02) && !busy && (old & 0x04) && avr->cycles < avr->eempe_until && !avr->spm_done_tick) {
        unsigned mode = (nv >> 4) & 3;
        if (mode != 3) {
            avr->ee_addr = (uint16_t)((avr->data[R_EEARL] | (avr->data[R_EEARH] << 8)) & 0x3FF);
            avr->ee_data = avr->data[R_EEDR];
            avr->ee_mode = (uint8_t)mode;
            avr->ee_done_tick = avr->ticks + (mode == 0 ? US_TO_TICKS(3400) : US_TO_TICKS(1800));
            nv |= 0x02;
            avr->stall = (uint16_t)(avr->stall + 2);
        }
    }
    if ((v & 0x01) && !busy) {                                         /* EERE: read now */
        avr->data[R_EEDR] = avr->eeprom[(avr->data[R_EEARL] | (avr->data[R_EEARH] << 8)) & 0x3FF];
        avr->stall = (uint16_t)(avr->stall + 4);
    }
    avr->data[R_EECR] = nv;
}

/* ---- SPM ------------------------------------------------------------------------------------------ */
void nvm_write_spmcsr(avr_t *avr, uint8_t v) {
    uint8_t keep_rwwsb = (uint8_t)(avr->data[R_SPMCSR] & 0x40);
    if (avr->spm_done_tick) {                       /* busy: only SPMIE may change */
        avr->data[R_SPMCSR] = (uint8_t)((avr->data[R_SPMCSR] & 0x7F) | (v & 0x80));
        return;
    }
    avr->data[R_SPMCSR] = (uint8_t)(keep_rwwsb | (v & 0xBF));
    if (v & 0x01) {
        avr->spm_op = (uint8_t)(v & 0x3F);
        avr->spm_until = avr->write_at + 4;
        if (v & 0x28) avr->spm_lpm_until = avr->write_at + 3;   /* SIGRD or BLBSET: LPM within 3 cycles */
    }
}

static bool spm_write_allowed(const avr_t *avr, uint16_t page_word) {
    if (page_word >= avr->boot_start) return GETBIT(avr->lock, 4);   /* BLB11 = 0: no SPM into the boot section */
    return GETBIT(avr->lock, 2);                                      /* BLB01 = 0: no SPM into the application */
}

int nvm_spm(avr_t *avr) {
    uint8_t s = avr->data[R_SPMCSR];
    if (!(s & 0x01) || avr->cycles >= avr->spm_until) return 0;       /* not enabled: SPM does nothing */
    if (avr->instr_pc < avr->boot_start) {                            /* only from the boot loader section */
        avr_diag(avr, AVR_DIAG_SPM_OUTSIDE_BOOT, avr->instr_pc);
        avr->data[R_SPMCSR] &= (uint8_t)~0x3F;
        return 0;
    }
    uint16_t z = (uint16_t)(avr->data[30] | (avr->data[31] << 8));
    uint8_t op = (uint8_t)(avr->spm_op & 0x3E);
    if (op == 0) {                                                    /* fill the temporary buffer */
        avr->spm_buffer[(z >> 1) & (AVR_PAGE_WORDS - 1)] = (uint16_t)(avr->data[0] | (avr->data[1] << 8));
        avr->data[R_SPMCSR] &= (uint8_t)~0x3F;
        return 0;
    }
    if (op == 0x02 || op == 0x04) {                                   /* PGERS or PGWRT */
        uint16_t page = (uint16_t)((z >> 1) & 0x3FC0);
        if (!spm_write_allowed(avr, page)) {
            avr_diag(avr, AVR_DIAG_SPM_LOCKED, page);
            avr->data[R_SPMCSR] &= (uint8_t)~0x3F;
            return 0;
        }
        avr->spm_busy_op = op == 0x02 ? 1 : 2;
        avr->spm_busy_page = page;
        avr->spm_busy_nrww = page >= NRWW_START;
        avr->spm_done_tick = avr->ticks + SPM_TICKS;
        if (avr->spm_busy_nrww) avr->state = AVR_STATE_HALTED_SPM;
        else avr->data[R_SPMCSR] |= 0x40;                              /* RWWSB */
        return 0;
    }
    if (op == 0x10) {                                                 /* RWWSRE: read-while-write section enable */
        avr->data[R_SPMCSR] &= (uint8_t)~(0x40 | 0x3F);
        for (unsigned i = 0; i < AVR_PAGE_WORDS; i++) avr->spm_buffer[i] = 0xFFFF;   /* buffer erased too */
        return 0;
    }
    if (op == 0x08) {                                                 /* BLBSET: program boot lock bits from R0 */
        avr->lock = (uint8_t)(avr->lock & (avr->data[0] | 0xC0));   /* bits 5..0 that are 0 get programmed (DS p. 279) */
        avr->data[R_SPMCSR] &= (uint8_t)~0x3F;
        return 0;
    }
    avr->data[R_SPMCSR] &= (uint8_t)~0x3F;                            /* SIGRD with SPM: no effect */
    return 0;
}

/* ---- LPM ------------------------------------------------------------------------------------------- */
uint8_t nvm_lpm(avr_t *avr, uint16_t z) {
    uint8_t s = avr->data[R_SPMCSR];
    if ((s & 0x01) && avr->cycles < avr->spm_lpm_until) {
        uint8_t v = 0xFF;
        if (avr->spm_op & 0x20) {                                     /* SIGRD: signature row (DS p. 280, Table 27-5) */
            switch (z) { case 0: v = 0x1E; break; case 2: v = 0x95; break; case 4: v = 0x0F; break;
                         case 1: v = 0x80; break; default: v = 0x00; }   /* byte 1: RC calibration (D18) */
        } else if (avr->spm_op & 0x08) {                              /* BLBSET: fuses and lock bits (DS pp. 279-280) */
            switch (z) { case 0: v = avr->fuse_low; break; case 1: v = avr->lock; break;
                         case 2: v = avr->fuse_ext; break; case 3: v = avr->fuse_high; break; }
        }
        avr->data[R_SPMCSR] &= (uint8_t)~0x3F;
        return v;
    }
    uint16_t word = (uint16_t)((z >> 1) & 0x3FFF);
    if ((avr->data[R_SPMCSR] & 0x40) && word < NRWW_START) {
        avr_diag(avr, AVR_DIAG_RWW_READ_DURING_SPM, z);
        return 0xFF;
    }
    bool from_boot = avr->instr_pc >= avr->boot_start, to_boot = word >= avr->boot_start;
    if (!from_boot && to_boot && !GETBIT(avr->lock, 5)) { avr_diag(avr, AVR_DIAG_LPM_LOCKED, z); return 0xFF; } /* BLB12 = 0 */
    if (from_boot && !to_boot && !GETBIT(avr->lock, 3)) { avr_diag(avr, AVR_DIAG_LPM_LOCKED, z); return 0xFF; } /* BLB02 = 0 */
    uint16_t wv = avr->flash[word];
    return (uint8_t)((z & 1) ? (wv >> 8) : wv);
}

void nvm_check_fetch(avr_t *avr, uint16_t word) {
    if ((avr->data[R_SPMCSR] & 0x40) && word < NRWW_START)
        avr_diag(avr, AVR_DIAG_RWW_READ_DURING_SPM, word);
}

/* ---- time ------------------------------------------------------------------------------------------- */
void nvm_tick(avr_t *avr) {
    uint8_t *ee = &avr->data[R_EECR];
    if ((*ee & 0x04) && avr->cycles >= avr->eempe_until) *ee &= (uint8_t)~0x04;   /* EEMPE: four cycles */
    if (avr->ee_done_tick && avr->ticks >= avr->ee_done_tick) {
        uint8_t *cell = &avr->eeprom[avr->ee_addr];
        if (avr->ee_mode == 0) *cell = avr->ee_data;                  /* erase and write */
        else if (avr->ee_mode == 1) *cell = 0xFF;                     /* erase only */
        else *cell &= avr->ee_data;                                   /* write only: bits can only be cleared */
        avr->ee_done_tick = 0;
        *ee &= (uint8_t)~0x02;                                         /* EEPE */
    }
    uint8_t *sp = &avr->data[R_SPMCSR];
    if ((*sp & 0x01) && !avr->spm_done_tick && avr->cycles >= avr->spm_until && avr->cycles >= avr->spm_lpm_until)
        *sp &= (uint8_t)~0x3F;                                        /* SPMEN window closed */
    if (avr->spm_done_tick && avr->ticks >= avr->spm_done_tick) {
        uint16_t p = avr->spm_busy_page;
        for (unsigned i = 0; i < AVR_PAGE_WORDS; i++) {
            if (avr->spm_busy_op == 1) avr->flash[p + i] = 0xFFFF;
            else avr->flash[p + i] &= avr->spm_buffer[i];             /* programming can only clear bits */
        }
        if (avr->spm_busy_op == 2) for (unsigned i = 0; i < AVR_PAGE_WORDS; i++) avr->spm_buffer[i] = 0xFFFF;
        avr->spm_done_tick = 0;
        *sp &= (uint8_t)~0x3F;                                        /* SPMEN cleared: operation complete */
        if (avr->state == AVR_STATE_HALTED_SPM) avr->state = AVR_STATE_RUNNING;
    }
}

uint64_t nvm_next_event_tick(const avr_t *avr) {
    uint64_t best = UINT64_MAX;
    if (avr->ee_done_tick && avr->ee_done_tick < best) best = avr->ee_done_tick;
    if (avr->spm_done_tick && avr->spm_done_tick < best) best = avr->spm_done_tick;
    return best;
}
