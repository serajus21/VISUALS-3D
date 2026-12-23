/*
 * cpu.c — instruction decoding and execution for the AVRe+ core of the ATmega328P.
 *
 * Sources: AVR Instruction Set Manual DS40002198C (ISA) for encodings, operations and flags;
 * ATmega328P data sheet DS40002061B (DS) §37 for the instruction list and cycle counts
 * (data/atmega328p/instructions-from-datasheet.csv). AVRe+ uses the ISA's "AVRe" timing
 * column (ISA p. 18); the PC is 14 bits, so CALL/RCALL/ICALL/RET/RETI take 4/3/3/4/4 cycles.
 *
 * Flag formulas: the ISA gives each flag as a Boolean formula of the operand bits
 * (Rd7, Rr7, R7, Rd3...). They are written below in the same form, so they can be checked
 * line by line against the manual.
 */
#include "avr_internal.h"

enum {
    OP_ILLEGAL = 0, OP_NOP, OP_MOVW, OP_MULS, OP_MULSU, OP_FMUL, OP_FMULS, OP_FMULSU,
    OP_CPC, OP_SBC, OP_ADD, OP_CPSE, OP_CP, OP_SUB, OP_ADC, OP_AND, OP_EOR, OP_OR, OP_MOV,
    OP_CPI, OP_SBCI, OP_SUBI, OP_ORI, OP_ANDI,
    OP_LDD_Z, OP_LDD_Y, OP_STD_Z, OP_STD_Y,
    OP_LDS, OP_LD_ZP, OP_LD_MZ, OP_LPM_Z, OP_LPM_ZP, OP_LD_YP, OP_LD_MY, OP_LD_X, OP_LD_XP, OP_LD_MX, OP_POP,
    OP_STS, OP_ST_ZP, OP_ST_MZ, OP_ST_YP, OP_ST_MY, OP_ST_X, OP_ST_XP, OP_ST_MX, OP_PUSH,
    OP_COM, OP_NEG, OP_SWAP, OP_INC, OP_ASR, OP_LSR, OP_ROR, OP_DEC, OP_JMP, OP_CALL,
    OP_BSET, OP_BCLR, OP_RET, OP_RETI, OP_SLEEP, OP_BREAK, OP_WDR, OP_LPM_R0, OP_SPM,
    OP_IJMP, OP_ICALL, OP_ADIW, OP_SBIW, OP_CBI, OP_SBIC, OP_SBI, OP_SBIS, OP_MUL,
    OP_IN, OP_OUT, OP_RJMP, OP_RCALL, OP_LDI, OP_BRBS, OP_BRBC, OP_BLD, OP_BST, OP_SBRC, OP_SBRS,
    OP_COUNT
};

static uint8_t g_op[65536];   /* opcode -> OP_*; built once */
static bool    g_built;

/* Decode one 16-bit word (ISA chapter 6, "Opcode" of each instruction). */
static uint8_t decode(uint16_t w) {
    if (w == 0x0000) return OP_NOP;
    switch (w >> 12) {
    case 0x0:
        switch ((w >> 8) & 0xF) {
        case 0x1: return OP_MOVW;
        case 0x2: return OP_MULS;
        case 0x3:
            switch (w & 0x88) {
            case 0x00: return OP_MULSU;
            case 0x08: return OP_FMUL;
            case 0x80: return OP_FMULS;
            default:   return OP_FMULSU;
            }
        case 0x0: return OP_ILLEGAL;                 /* 0000 0000 xxxx xxxx other than NOP */
        }
        switch ((w >> 10) & 3) {
        case 1: return OP_CPC;
        case 2: return OP_SBC;
        case 3: return OP_ADD;
        }
        return OP_ILLEGAL;
    case 0x1:
        switch ((w >> 10) & 3) { case 0: return OP_CPSE; case 1: return OP_CP; case 2: return OP_SUB; default: return OP_ADC; }
    case 0x2:
        switch ((w >> 10) & 3) { case 0: return OP_AND; case 1: return OP_EOR; case 2: return OP_OR; default: return OP_MOV; }
    case 0x3: return OP_CPI;
    case 0x4: return OP_SBCI;
    case 0x5: return OP_SUBI;
    case 0x6: return OP_ORI;
    case 0x7: return OP_ANDI;
    case 0x8: case 0xA:                              /* 10q0 qqsd dddd yqqq : LDD/STD */
        if (w & 0x0200) return (w & 0x8) ? OP_STD_Y : OP_STD_Z;
        return (w & 0x8) ? OP_LDD_Y : OP_LDD_Z;
    case 0x9:
        switch ((w >> 8) & 0xF) {
        case 0x0: case 0x1:
            switch (w & 0xF) {
            case 0x0: return OP_LDS;  case 0x1: return OP_LD_ZP; case 0x2: return OP_LD_MZ;
            case 0x4: return OP_LPM_Z; case 0x5: return OP_LPM_ZP;
            case 0x9: return OP_LD_YP; case 0xA: return OP_LD_MY;
            case 0xC: return OP_LD_X;  case 0xD: return OP_LD_XP; case 0xE: return OP_LD_MX;
            case 0xF: return OP_POP;
            default:  return OP_ILLEGAL;              /* ELPM (0110, 0111): not on this chip */
            }
        case 0x2: case 0x3:
            switch (w & 0xF) {
            case 0x0: return OP_STS;  case 0x1: return OP_ST_ZP; case 0x2: return OP_ST_MZ;
            case 0x9: return OP_ST_YP; case 0xA: return OP_ST_MY;
            case 0xC: return OP_ST_X;  case 0xD: return OP_ST_XP; case 0xE: return OP_ST_MX;
            case 0xF: return OP_PUSH;
            default:  return OP_ILLEGAL;              /* XCH/LAS/LAC/LAT: AVRxm only */
            }
        case 0x4: case 0x5:
            switch (w & 0xF) {
            case 0x0: return OP_COM; case 0x1: return OP_NEG; case 0x2: return OP_SWAP; case 0x3: return OP_INC;
            case 0x5: return OP_ASR; case 0x6: return OP_LSR; case 0x7: return OP_ROR; case 0xA: return OP_DEC;
            case 0xC: case 0xD: return OP_JMP;
            case 0xE: case 0xF: return OP_CALL;
            case 0x8:
                if ((w & 0xFF8F) == 0x9408) return OP_BSET;
                if ((w & 0xFF8F) == 0x9488) return OP_BCLR;
                switch (w) {
                case 0x9508: return OP_RET;   case 0x9518: return OP_RETI;
                case 0x9588: return OP_SLEEP; case 0x9598: return OP_BREAK;
                case 0x95A8: return OP_WDR;   case 0x95C8: return OP_LPM_R0;
                case 0x95E8: return OP_SPM;
                }
                return OP_ILLEGAL;                    /* ELPM R0, SPM Z+: not on this chip */
            case 0x9:
                if (w == 0x9409) return OP_IJMP;
                if (w == 0x9509) return OP_ICALL;
                return OP_ILLEGAL;                    /* EIJMP, EICALL: not on this chip */
            default: return OP_ILLEGAL;               /* DES (1011) and others */
            }
        case 0x6: return OP_ADIW;
        case 0x7: return OP_SBIW;
        case 0x8: return OP_CBI;
        case 0x9: return OP_SBIC;
        case 0xA: return OP_SBI;
        case 0xB: return OP_SBIS;
        default:  return OP_MUL;                      /* 1001 11rd dddd rrrr */
        }
    case 0xB: return (w & 0x0800) ? OP_OUT : OP_IN;
    case 0xC: return OP_RJMP;
    case 0xD: return OP_RCALL;
    case 0xE: return OP_LDI;
    case 0xF:
        switch ((w >> 9) & 7) {
        case 0: case 1: return OP_BRBS;
        case 2: case 3: return OP_BRBC;
        case 4: return (w & 8) ? OP_ILLEGAL : OP_BLD;
        case 5: return (w & 8) ? OP_ILLEGAL : OP_BST;
        case 6: return (w & 8) ? OP_ILLEGAL : OP_SBRC;
        default: return (w & 8) ? OP_ILLEGAL : OP_SBRS;
        }
    }
    return OP_ILLEGAL;
}

void cpu_build_decoder(void) {
    if (g_built) return;
    for (uint32_t w = 0; w < 65536u; w++) g_op[w] = decode((uint16_t)w);
    g_built = true;
}

/* An instruction occupies two words if it is LDS, STS, JMP or CALL (ISA ch. 6). */
static inline bool two_words(uint16_t w) {
    return (w & 0xFE0F) == 0x9000 || (w & 0xFE0F) == 0x9200 || (w & 0xFE0C) == 0x940C;
}

/* ---- data-space access ------------------------------------------------------------- */
uint8_t cpu_read(avr_t *avr, uint16_t a) {
    if (a < 0x20) return avr->data[a];
    if (a >= 0x100) {
        if (a <= AVR_RAMEND) return avr->data[a];
        avr_diag(avr, AVR_DIAG_BAD_DATA_ADDRESS, a);
        return 0;
    }
    return avr_io_read(avr, a);
}

void cpu_write(avr_t *avr, uint16_t a, uint8_t v) {
    if (a < 0x20) { avr->data[a] = v; return; }
    if (a >= 0x100) {
        if (a <= AVR_RAMEND) { avr->data[a] = v; return; }
        avr_diag(avr, AVR_DIAG_BAD_DATA_ADDRESS, a);
        return;
    }
    avr_io_write(avr, a, v);
}

#define R      (avr->data)
#define SREG   (avr->data[R_SREG])

static inline uint16_t sp_get(const avr_t *avr) { return (uint16_t)(avr->data[R_SPL] | (avr->data[R_SPH] << 8)); }
static inline void sp_set(avr_t *avr, uint16_t sp) { avr->data[R_SPL] = (uint8_t)sp; avr->data[R_SPH] = (uint8_t)(sp >> 8); }

static void push8(avr_t *avr, uint8_t v) {
    uint16_t sp = sp_get(avr);
    cpu_write(avr, sp, v);
    sp--;
    sp_set(avr, sp);
    if (sp < 0x00FF) avr_diag(avr, AVR_DIAG_STACK_OVERFLOW, sp);
}
static uint8_t pop8(avr_t *avr) {
    uint16_t sp = (uint16_t)(sp_get(avr) + 1);
    sp_set(avr, sp);
    return cpu_read(avr, sp);
}
/* The return address is pushed low byte first, so the high byte ends at the lower address. */
static void push_pc(avr_t *avr, uint16_t pc) { push8(avr, (uint8_t)pc); push8(avr, (uint8_t)(pc >> 8)); }
static uint16_t pop_pc(avr_t *avr) { uint16_t hi = pop8(avr); uint16_t lo = pop8(avr); return (uint16_t)(((hi << 8) | lo) & 0x3FFF); }

/* ---- flags ----------------------------------------------------------------------------- */
/* NOT of a single bit, as the ISA writes a bar over a bit name */
#define INV(b) ((b) ^ 1u)

static inline void set_flag(avr_t *avr, int f, unsigned v) { if (v) SREG |= (uint8_t)BIT(f); else SREG &= (uint8_t)~BIT(f); }
static inline unsigned flag(const avr_t *avr, int f) { return GETBIT(avr->data[R_SREG], f); }

/* N, Z and S from an 8-bit result, with V already decided (S = N xor V). */
static inline void nzs8(avr_t *avr, uint8_t r, unsigned v) {
    unsigned n = GETBIT(r, 7);
    set_flag(avr, SREG_N, n); set_flag(avr, SREG_V, v); set_flag(avr, SREG_S, n ^ v);
    set_flag(avr, SREG_Z, r == 0);
}

/* ADD/ADC (ISA §6.2, §6.3) */
static uint8_t op_add(avr_t *avr, uint8_t d, uint8_t r, unsigned c) {
    uint8_t res = (uint8_t)(d + r + c);
    unsigned d7 = GETBIT(d, 7), r7 = GETBIT(r, 7), R7 = GETBIT(res, 7);
    unsigned d3 = GETBIT(d, 3), r3 = GETBIT(r, 3), R3 = GETBIT(res, 3);
    set_flag(avr, SREG_H, (d3 & r3) | (r3 & INV(R3)) | (INV(R3) & d3));
    set_flag(avr, SREG_C, (d7 & r7) | (r7 & INV(R7)) | (INV(R7) & d7));
    nzs8(avr, res, (d7 & r7 & INV(R7)) | (INV(d7) & INV(r7) & R7));
    return res;
}

/* SUB/SUBI/CP/CPI and, with keep_z, SBC/SBCI/CPC (ISA §6.11x). For the carry forms
 * Z is cleared if the result is non-zero and otherwise left unchanged. */
static uint8_t op_sub(avr_t *avr, uint8_t d, uint8_t r, unsigned c, bool keep_z) {
    uint8_t res = (uint8_t)(d - r - c);
    unsigned d7 = GETBIT(d, 7), r7 = GETBIT(r, 7), R7 = GETBIT(res, 7);
    unsigned d3 = GETBIT(d, 3), r3 = GETBIT(r, 3), R3 = GETBIT(res, 3);
    unsigned v = (d7 & INV(r7) & INV(R7)) | (INV(d7) & r7 & R7);
    unsigned z = keep_z ? (res == 0 && flag(avr, SREG_Z)) : (res == 0);
    set_flag(avr, SREG_H, (INV(d3) & r3) | (r3 & R3) | (R3 & INV(d3)));
    set_flag(avr, SREG_C, (INV(d7) & r7) | (r7 & R7) | (R7 & INV(d7)));
    set_flag(avr, SREG_N, R7); set_flag(avr, SREG_V, v); set_flag(avr, SREG_S, R7 ^ v);
    set_flag(avr, SREG_Z, z);
    return res;
}

/* AND/OR/EOR family: V cleared (ISA §6.5, §6.95, §6.54) */
static inline uint8_t op_logic(avr_t *avr, uint8_t res) { nzs8(avr, res, 0); return res; }

/* ---- helpers for operand fields -------------------------------------------------------- */
#define D5(w)  (((w) >> 4) & 0x1F)                         /* Rd, 0..31 */
#define R5(w)  ((((w) >> 5) & 0x10) | ((w) & 0x0F))         /* Rr, 0..31 */
#define D4(w)  (16 + (((w) >> 4) & 0x0F))                    /* Rd, 16..31 */
#define K8(w)  ((uint8_t)((((w) >> 4) & 0xF0) | ((w) & 0x0F)))
#define XREG   (uint16_t)(R[26] | (R[27] << 8))
#define YREG   (uint16_t)(R[28] | (R[29] << 8))
#define ZREG   (uint16_t)(R[30] | (R[31] << 8))
static inline void set_pair(avr_t *avr, int lo, uint16_t v) { R[lo] = (uint8_t)v; R[lo + 1] = (uint8_t)(v >> 8); }

/* Undefined register/pointer combinations (ISA pp. 80-81 and the ST, LPM pages): D14 policy:
 * the load or store happens first, the pointer update afterwards, and a warning is raised. */
static inline void undefined_if(avr_t *avr, bool cond, uint16_t w) {
    if (cond) avr_diag(avr, AVR_DIAG_UNDEFINED_COMBINATION, w);
}

static int skip_cycles(avr_t *avr) {     /* skip the next instruction: 1 extra cycle, 2 if it is two words */
    uint16_t next = avr->flash[avr->pc & 0x3FFF];
    int extra = two_words(next) ? 2 : 1;
    avr->pc = (uint16_t)((avr->pc + extra) & 0x3FFF);
    return extra;
}

void cpu_enter_interrupt(avr_t *avr, int vector, int extra_cycles) {
    (void)extra_cycles;
    push_pc(avr, avr->pc);
    SREG &= (uint8_t)~BIT(SREG_I);
    uint16_t base = GETBIT(avr->data[R_MCUCR], 1) ? avr->boot_start : 0;   /* IVSEL (DS p. 77) */
    avr->pc = (uint16_t)((base + (vector - 1) * 2) & 0x3FFF);
    irq_acknowledge(avr, vector);
    if (avr->on_irq) avr->on_irq(avr->obs_ctx, avr, vector);
}

/* ---- execute one instruction ----------------------------------------------------------- */
int cpu_execute(avr_t *avr) {
    const uint64_t c0 = avr->cycles;
    uint16_t pc = avr->pc & 0x3FFF;
    if (avr->data[R_SPMCSR] & 0x40) nvm_check_fetch(avr, pc);   /* RWWSB set: is code fetched from RWW? */
    const uint16_t w = avr->flash[pc];
    avr->instr_pc = pc;
    avr->pc = (uint16_t)((pc + 1) & 0x3FFF);
    avr->write_at = c0 + 1;
    avr->read_at = c0;
    avr->stall = 0;
    int cyc = 1;
    uint8_t d, r, res;
    uint16_t a, k;

    switch (g_op[w]) {
    case OP_NOP: break;
    case OP_ILLEGAL:
        avr_diag(avr, AVR_DIAG_ILLEGAL_OPCODE, w);   /* executed as a NOP; real silicon is undefined */
        break;

    /* ---- arithmetic and logic ---- */
    case OP_ADD: d = D5(w); R[d] = op_add(avr, R[d], R[R5(w)], 0); break;
    case OP_ADC: d = D5(w); R[d] = op_add(avr, R[d], R[R5(w)], flag(avr, SREG_C)); break;
    case OP_SUB: d = D5(w); R[d] = op_sub(avr, R[d], R[R5(w)], 0, false); break;
    case OP_SBC: d = D5(w); R[d] = op_sub(avr, R[d], R[R5(w)], flag(avr, SREG_C), true); break;
    case OP_SUBI: d = D4(w); R[d] = op_sub(avr, R[d], K8(w), 0, false); break;
    case OP_SBCI: d = D4(w); R[d] = op_sub(avr, R[d], K8(w), flag(avr, SREG_C), true); break;
    case OP_CP:  op_sub(avr, R[D5(w)], R[R5(w)], 0, false); break;
    case OP_CPC: op_sub(avr, R[D5(w)], R[R5(w)], flag(avr, SREG_C), true); break;
    case OP_CPI: op_sub(avr, R[D4(w)], K8(w), 0, false); break;
    case OP_AND: d = D5(w); R[d] = op_logic(avr, (uint8_t)(R[d] & R[R5(w)])); break;
    case OP_OR:  d = D5(w); R[d] = op_logic(avr, (uint8_t)(R[d] | R[R5(w)])); break;
    case OP_EOR: d = D5(w); R[d] = op_logic(avr, (uint8_t)(R[d] ^ R[R5(w)])); break;
    case OP_ANDI: d = D4(w); R[d] = op_logic(avr, (uint8_t)(R[d] & K8(w))); break;
    case OP_ORI:  d = D4(w); R[d] = op_logic(avr, (uint8_t)(R[d] | K8(w))); break;
    case OP_COM:  /* C = 1, V = 0 (ISA §6.44) */
        d = D5(w); R[d] = op_logic(avr, (uint8_t)~R[d]); set_flag(avr, SREG_C, 1); break;
    case OP_NEG: { /* R = 0x00 - Rd. H = R3 | Rd3; V = (R == 0x80); C = (R != 0) (ISA §6.89) */
        d = D5(w); uint8_t v0 = R[d]; res = (uint8_t)(0 - v0);
        set_flag(avr, SREG_H, GETBIT(res, 3) | GETBIT(v0, 3));
        set_flag(avr, SREG_C, res != 0);
        nzs8(avr, res, res == 0x80); R[d] = res; break; }
    case OP_INC: d = D5(w); res = (uint8_t)(R[d] + 1); nzs8(avr, res, res == 0x80); R[d] = res; break;
    case OP_DEC: d = D5(w); res = (uint8_t)(R[d] - 1); nzs8(avr, res, res == 0x7F); R[d] = res; break;
    case OP_ASR: { d = D5(w); uint8_t v0 = R[d]; res = (uint8_t)((v0 >> 1) | (v0 & 0x80));
        unsigned c = v0 & 1, n = GETBIT(res, 7);
        set_flag(avr, SREG_C, c); nzs8(avr, res, n ^ c); R[d] = res; break; }
    case OP_LSR: { d = D5(w); uint8_t v0 = R[d]; res = (uint8_t)(v0 >> 1);
        unsigned c = v0 & 1;
        set_flag(avr, SREG_C, c); nzs8(avr, res, c); R[d] = res; break; }   /* N = 0, so V = C */
    case OP_ROR: { d = D5(w); uint8_t v0 = R[d]; res = (uint8_t)((v0 >> 1) | (flag(avr, SREG_C) << 7));
        unsigned c = v0 & 1, n = GETBIT(res, 7);
        set_flag(avr, SREG_C, c); nzs8(avr, res, n ^ c); R[d] = res; break; }
    case OP_SWAP: d = D5(w); R[d] = (uint8_t)((R[d] << 4) | (R[d] >> 4)); break;
    case OP_ADIW: case OP_SBIW: {
        int lo = 24 + 2 * ((w >> 4) & 3);
        uint16_t K = (uint16_t)(((w >> 2) & 0x30) | (w & 0x0F));
        uint16_t v0 = (uint16_t)(R[lo] | (R[lo + 1] << 8)), rr;
        unsigned dh7 = GETBIT(v0, 15), r15, v, c;
        if (g_op[w] == OP_ADIW) { rr = (uint16_t)(v0 + K); r15 = GETBIT(rr, 15); v = INV(dh7) & r15; c = INV(r15) & dh7; }
        else                    { rr = (uint16_t)(v0 - K); r15 = GETBIT(rr, 15); v = dh7 & INV(r15); c = r15 & INV(dh7); }
        set_flag(avr, SREG_N, r15); set_flag(avr, SREG_V, v); set_flag(avr, SREG_S, r15 ^ v);
        set_flag(avr, SREG_Z, rr == 0); set_flag(avr, SREG_C, c);
        set_pair(avr, lo, rr); cyc = 2; break; }
    case OP_MUL: {   /* C = R15, Z = (R == 0) (ISA §6.84) */
        uint16_t p = (uint16_t)(R[D5(w)] * R[R5(w)]);
        set_pair(avr, 0, p); set_flag(avr, SREG_C, GETBIT(p, 15)); set_flag(avr, SREG_Z, p == 0); cyc = 2; break; }
    case OP_MULS: {
        int16_t p = (int16_t)((int8_t)R[D4(w)] * (int8_t)R[16 + (w & 0xF)]);
        set_pair(avr, 0, (uint16_t)p); set_flag(avr, SREG_C, GETBIT((uint16_t)p, 15)); set_flag(avr, SREG_Z, p == 0); cyc = 2; break; }
    case OP_MULSU: {
        int16_t p = (int16_t)((int8_t)R[16 + ((w >> 4) & 7)] * (uint8_t)R[16 + (w & 7)]);
        set_pair(avr, 0, (uint16_t)p); set_flag(avr, SREG_C, GETBIT((uint16_t)p, 15)); set_flag(avr, SREG_Z, p == 0); cyc = 2; break; }
    case OP_FMUL: case OP_FMULS: case OP_FMULSU: {   /* product shifted left one place; C = bit 15 before the shift */
        int a1 = 16 + ((w >> 4) & 7), b1 = 16 + (w & 7);
        int32_t p;
        if (g_op[w] == OP_FMUL)       p = (int32_t)R[a1] * (int32_t)R[b1];
        else if (g_op[w] == OP_FMULS) p = (int32_t)(int8_t)R[a1] * (int32_t)(int8_t)R[b1];
        else                          p = (int32_t)(int8_t)R[a1] * (int32_t)R[b1];
        uint16_t p16 = (uint16_t)p, res16 = (uint16_t)(p16 << 1);
        set_pair(avr, 0, res16); set_flag(avr, SREG_C, GETBIT(p16, 15)); set_flag(avr, SREG_Z, res16 == 0); cyc = 2; break; }

    /* ---- moves and immediates ---- */
    case OP_MOV:  R[D5(w)] = R[R5(w)]; break;
    case OP_MOVW: { int dd = ((w >> 4) & 0xF) * 2, rr = (w & 0xF) * 2; R[dd] = R[rr]; R[dd + 1] = R[rr + 1]; break; }
    case OP_LDI:  R[D4(w)] = K8(w); break;

    /* ---- loads (all 2 cycles on AVRe: DS p. 626, ISA pp. 18-23) ---- */
    case OP_LDS:
        k = avr->flash[avr->pc]; avr->pc = (uint16_t)((avr->pc + 1) & 0x3FFF);
        avr->read_at = c0 + 1; R[D5(w)] = cpu_read(avr, k); cyc = 2; break;
    case OP_LD_X: avr->read_at = c0 + 1; R[D5(w)] = cpu_read(avr, XREG); cyc = 2; break;
    case OP_LD_XP: d = D5(w); undefined_if(avr, d == 26 || d == 27, w);
        a = XREG; avr->read_at = c0 + 1; R[d] = cpu_read(avr, a); set_pair(avr, 26, (uint16_t)(a + 1)); cyc = 2; break;
    case OP_LD_MX: d = D5(w); undefined_if(avr, d == 26 || d == 27, w);
        a = (uint16_t)(XREG - 1); set_pair(avr, 26, a); avr->read_at = c0 + 1; R[d] = cpu_read(avr, a); cyc = 2;
        if (d == 26 || d == 27) set_pair(avr, 26, a);
        break;
    case OP_LD_YP: d = D5(w); undefined_if(avr, d == 28 || d == 29, w);
        a = YREG; avr->read_at = c0 + 1; R[d] = cpu_read(avr, a); set_pair(avr, 28, (uint16_t)(a + 1)); cyc = 2; break;
    case OP_LD_MY: d = D5(w); undefined_if(avr, d == 28 || d == 29, w);
        a = (uint16_t)(YREG - 1); set_pair(avr, 28, a); avr->read_at = c0 + 1; R[d] = cpu_read(avr, a); cyc = 2;
        if (d == 28 || d == 29) set_pair(avr, 28, a);
        break;
    case OP_LD_ZP: d = D5(w); undefined_if(avr, d == 30 || d == 31, w);
        a = ZREG; avr->read_at = c0 + 1; R[d] = cpu_read(avr, a); set_pair(avr, 30, (uint16_t)(a + 1)); cyc = 2; break;
    case OP_LD_MZ: d = D5(w); undefined_if(avr, d == 30 || d == 31, w);
        a = (uint16_t)(ZREG - 1); set_pair(avr, 30, a); avr->read_at = c0 + 1; R[d] = cpu_read(avr, a); cyc = 2;
        if (d == 30 || d == 31) set_pair(avr, 30, a);
        break;
    case OP_LDD_Y: case OP_LDD_Z: {
        uint16_t q = (uint16_t)(((w >> 8) & 0x20) | ((w >> 7) & 0x18) | (w & 7));
        a = (uint16_t)((g_op[w] == OP_LDD_Y ? YREG : ZREG) + q);
        avr->read_at = c0 + 1; R[D5(w)] = cpu_read(avr, a); cyc = 2; break; }
    case OP_POP: R[D5(w)] = pop8(avr); cyc = 2; break;

    /* ---- stores (2 cycles on AVRe) ---- */
    case OP_STS:
        k = avr->flash[avr->pc]; avr->pc = (uint16_t)((avr->pc + 1) & 0x3FFF);
        avr->write_at = c0 + 2; cpu_write(avr, k, R[D5(w)]); cyc = 2; break;
    case OP_ST_X: avr->write_at = c0 + 2; cpu_write(avr, XREG, R[D5(w)]); cyc = 2; break;
    case OP_ST_XP: r = D5(w); undefined_if(avr, r == 26 || r == 27, w);
        a = XREG; avr->write_at = c0 + 2; cpu_write(avr, a, R[r]); set_pair(avr, 26, (uint16_t)(a + 1)); cyc = 2; break;
    case OP_ST_MX: { r = D5(w); undefined_if(avr, r == 26 || r == 27, w);
        uint8_t v = R[r]; a = (uint16_t)(XREG - 1); set_pair(avr, 26, a); avr->write_at = c0 + 2; cpu_write(avr, a, v); cyc = 2; break; }
    case OP_ST_YP: r = D5(w); undefined_if(avr, r == 28 || r == 29, w);
        a = YREG; avr->write_at = c0 + 2; cpu_write(avr, a, R[r]); set_pair(avr, 28, (uint16_t)(a + 1)); cyc = 2; break;
    case OP_ST_MY: { r = D5(w); undefined_if(avr, r == 28 || r == 29, w);
        uint8_t v = R[r]; a = (uint16_t)(YREG - 1); set_pair(avr, 28, a); avr->write_at = c0 + 2; cpu_write(avr, a, v); cyc = 2; break; }
    case OP_ST_ZP: r = D5(w); undefined_if(avr, r == 30 || r == 31, w);
        a = ZREG; avr->write_at = c0 + 2; cpu_write(avr, a, R[r]); set_pair(avr, 30, (uint16_t)(a + 1)); cyc = 2; break;
    case OP_ST_MZ: { r = D5(w); undefined_if(avr, r == 30 || r == 31, w);
        uint8_t v = R[r]; a = (uint16_t)(ZREG - 1); set_pair(avr, 30, a); avr->write_at = c0 + 2; cpu_write(avr, a, v); cyc = 2; break; }
    case OP_STD_Y: case OP_STD_Z: {
        uint16_t q = (uint16_t)(((w >> 8) & 0x20) | ((w >> 7) & 0x18) | (w & 7));
        a = (uint16_t)((g_op[w] == OP_STD_Y ? YREG : ZREG) + q);
        avr->write_at = c0 + 2; cpu_write(avr, a, R[D5(w)]); cyc = 2; break; }
    case OP_PUSH: avr->write_at = c0 + 2; push8(avr, R[D5(w)]); cyc = 2; break;

    /* ---- program memory ---- */
    case OP_LPM_R0: R[0] = nvm_lpm(avr, ZREG); cyc = 3; break;
    case OP_LPM_Z:  R[D5(w)] = nvm_lpm(avr, ZREG); cyc = 3; break;
    case OP_LPM_ZP: d = D5(w); undefined_if(avr, d == 30 || d == 31, w);
        a = ZREG; R[d] = nvm_lpm(avr, a); set_pair(avr, 30, (uint16_t)(a + 1)); cyc = 3; break;
    case OP_SPM: cyc = 1 + nvm_spm(avr); break;

    /* ---- I/O ---- */
    case OP_IN:  R[D5(w)] = cpu_read(avr, (uint16_t)(0x20 + ((((w >> 5) & 0x30) | (w & 0xF))))); break;
    case OP_OUT: cpu_write(avr, (uint16_t)(0x20 + ((((w >> 5) & 0x30) | (w & 0xF)))), R[D5(w)]); break;
    case OP_SBI: case OP_CBI: {   /* read-modify-write of one bit, 2 cycles (DS p. 627) */
        uint16_t io = (uint16_t)(0x20 + ((w >> 3) & 0x1F)); uint8_t b = (uint8_t)BIT(w & 7);
        avr->write_at = c0 + 2;
        if (io == R_PINB || io == R_PINC || io == R_PIND) {   /* writing 1 to PINxn toggles; other bits are written 0 */
            if (g_op[w] == OP_SBI) cpu_write(avr, io, b);
        } else if (io == R_TIFR0 || io == R_TIFR1 || io == R_TIFR2 || io == R_PCIFR || io == R_EIFR) {
            /* "unlike most other AVRs, the CBI and SBI instructions will only operate on the specified bit,
             * and can therefore be used on registers containing such Status Flags" (DS p. 30, p. 624 note 3).
             * So SBI clears exactly the addressed flag, and CBI (writing 0) changes nothing. */
            if (g_op[w] == OP_SBI) cpu_write(avr, io, b);
        } else {
            uint8_t v = cpu_read(avr, io);
            cpu_write(avr, io, (uint8_t)(g_op[w] == OP_SBI ? (v | b) : (v & ~b)));
        }
        cyc = 2; break; }
    case OP_SBIC: case OP_SBIS: {
        uint8_t v = cpu_read(avr, (uint16_t)(0x20 + ((w >> 3) & 0x1F)));
        unsigned bit = GETBIT(v, w & 7);
        if ((g_op[w] == OP_SBIS) == (bit != 0)) cyc += skip_cycles(avr);
        break; }

    /* ---- jumps, calls, returns ---- */
    case OP_RJMP: { int16_t off = (int16_t)(w << 4) >> 4; avr->pc = (uint16_t)((pc + 1 + off) & 0x3FFF); cyc = 2; break; }
    case OP_RCALL: { int16_t off = (int16_t)(w << 4) >> 4; push_pc(avr, avr->pc); avr->write_at = c0 + 3;
        avr->pc = (uint16_t)((pc + 1 + off) & 0x3FFF); cyc = 3; break; }
    case OP_JMP:
        k = avr->flash[avr->pc]; avr->pc = (uint16_t)(k & 0x3FFF); cyc = 3; break;   /* upper address bits beyond 14 are ignored */
    case OP_CALL:
        k = avr->flash[avr->pc]; push_pc(avr, (uint16_t)((avr->pc + 1) & 0x3FFF));
        avr->pc = (uint16_t)(k & 0x3FFF); cyc = 4; break;
    case OP_IJMP: avr->pc = (uint16_t)(ZREG & 0x3FFF); cyc = 2; break;
    case OP_ICALL: push_pc(avr, avr->pc); avr->pc = (uint16_t)(ZREG & 0x3FFF); cyc = 3; break;
    case OP_RET:  avr->pc = pop_pc(avr); cyc = 4; break;
    case OP_RETI: avr->pc = pop_pc(avr); SREG |= (uint8_t)BIT(SREG_I);
        avr->irq_inhibit = true;    /* one more instruction before any pending interrupt (DS p. 24) */
        cyc = 4; break;

    /* ---- skips and branches ---- */
    case OP_CPSE: if (R[D5(w)] == R[R5(w)]) cyc += skip_cycles(avr); break;
    case OP_SBRC: if (!GETBIT(R[D5(w)], w & 7)) cyc += skip_cycles(avr); break;
    case OP_SBRS: if (GETBIT(R[D5(w)], w & 7)) cyc += skip_cycles(avr); break;
    case OP_BRBS: case OP_BRBC: {
        unsigned f = flag(avr, w & 7);
        if ((g_op[w] == OP_BRBS) == (f != 0)) {
            int8_t off = (int8_t)(((w >> 3) & 0x7F) << 1) >> 1;
            avr->pc = (uint16_t)((pc + 1 + off) & 0x3FFF); cyc = 2;
        }
        break; }

    /* ---- bits and flags ---- */
    case OP_BSET: {
        int s = (w >> 4) & 7;
        if (s == SREG_I && !flag(avr, SREG_I)) avr->irq_inhibit = true;   /* SEI: next instruction first (DS p. 24) */
        SREG |= (uint8_t)BIT(s); break; }
    case OP_BCLR: SREG &= (uint8_t)~BIT((w >> 4) & 7); break;
    case OP_BST: set_flag(avr, SREG_T, GETBIT(R[D5(w)], w & 7)); break;
    case OP_BLD: d = D5(w); if (flag(avr, SREG_T)) R[d] |= (uint8_t)BIT(w & 7); else R[d] &= (uint8_t)~BIT(w & 7); break;

    /* ---- MCU control ---- */
    case OP_SLEEP:
        if (avr->data[R_SMCR] & 1) {                 /* SE must be set (DS p. 53) */
            avr->sleep_mode = (uint8_t)((avr->data[R_SMCR] >> 1) & 7);
            avr->state = AVR_STATE_SLEEPING;
            avr_enter_sleep(avr);
        }
        break;
    case OP_WDR: wdt_wdr(avr); break;
    case OP_BREAK:
        /* With debugWIRE not enabled (DWEN unprogrammed on the Uno), BREAK acts as a NOP. */
        if (!GETBIT(avr->fuse_high, 6)) avr->state = AVR_STATE_BREAK;
        break;
    }
    return cyc + avr->stall;
}
