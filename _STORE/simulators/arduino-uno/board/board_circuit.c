/*
 * board_circuit.c — see board_circuit.h. Every connection comes from board_netlist.h (Arduino's board file);
 * every value is cited beside it. Values marked PROV are provisional: typical figures awaiting the part's own
 * data sheet (SPEC 8.26 lists them), and will be replaced, with the report regenerated, when it arrives.
 */
#include "board_circuit.h"
#include "board_netlist.h"

const char *const BC_PART_NAME[BC_NPARTS] = {
    "C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10", "C11", "D1", "D2", "D3", "F1", "GROUND", "L",
    "L1", "L2", "ON", "PC1", "PC2", "R1", "R2", "RESET", "RN1", "RN2", "RN3", "RN4", "RX", "T1", "TX", "U1",
    "U2", "U3", "U5", "X1", "X2", "Y1", "Y2", "Z1", "Z2", "ZU4" };

/* ---- models --------------------------------------------------------------------------------------------- */
/* LEDs (0805, no part number in Arduino's files): VF 2.0 V (yellow) and 2.1 V (green) at 20 mA with n = 2.
   PROV: typical figures for these colours (D8: generic parts are labelled "typical"). Is = I / e^(VF / (n Vt)). */
static const ckt_diode_t LED_YELLOW = { 2.48e-19, 2.0, 0, 0 };
static const ckt_diode_t LED_GREEN  = { 3.53e-20, 2.0, 0, 0 };
/* D2, D3 CD1206-S01575: VF at most 1.0 V at 50 mA; the 25 °C forward curve passes about 0.75 V at 1 mA and
   0.81 V at 10 mA [Bourns CD1206-S01575, p. 1 table and p. 3 "Forward Characteristics", read from the graph],
   which gives n = 1.01 and Is = 3.1e-16 A. Above 50 mA the curve bends further (series resistance, not modelled). */
static const ckt_diode_t SW_DIODE   = { 3.1e-16, 1.014, 0, 0 };
/* D1 M7, a 1 A, 1000 V rectifier (1N4007 class). PROV: Is 7 nA, n 1.8. */
static const ckt_diode_t RECTIFIER  = { 7e-9, 1.8, 0, 0 };
/* The chips' own protection diodes and the MOSFET's body diode. PROV: a silicon junction, Is 1e-14 A, n 1. */
static const ckt_diode_t JUNCTION   = { 1e-14, 1.0, 0, 0 };
/* T1 FDN340P [onsemi FDN340P/D Rev. 9, May 2025, p. 2]: VGS(th) -0.4 / -0.8 / -1.5 V (min / typ / max), the
   typical taken; RDS(on) 60 mOhm typical (70 max) at VGS -4.5 V, ID -2 A, which gives k = 1 / (0.060 x (4.5 - 0.8))
   = 4.50 A/V^2. A level-1 model cannot also meet the second point, 82 mOhm typical at VGS -2.5 V (it gives 131 mOhm
   there); it is fitted at -4.5 V because the board drives the gate either to about -4.95 V or to off, and passes
   through -2.5 V only while the comparator switches. */
static const ckt_mos_t FDN340P      = { 0.8, 4.50, 0.0, 0.0 };
/* its body diode [same, p. 2: VSD -0.7 V typical, -1.2 V max, at IS -0.42 A; p. 3 Figure 6, 25 °C curve, read from
   the graph: 0.463 V at 1.1 mA, 0.531 V at 10 mA, 0.603 V at 106 mA]: a least-squares fit from 1 to 106 mA gives
   n = 1.19 and Is = 2.9e-10 A, within 3 mV over that range. Above 0.1 A the curve bends further (series
   resistance, not modelled): the fit gives 0.646 V at 0.42 A, against 0.672 V on the graph and 0.70 V in the table. */
static const ckt_diode_t FDN340P_BODY = { 2.9e-10, 1.19, 0, 0 };
/* U5 LMV358 at 5 V, 25 °C [TI SLOS263Y p. 7]: large-signal gain 100 V/mV typical; output VCC - 10 mV with 10 kOhm
   and VCC - 40 mV with 2 kOhm (high), 65 mV and 120 mV (low), which fit an output resistance of 30 Ohm (high) and
   57 Ohm (low) behind swings of VCC - 3 mV and 50 mV; one resistance, 45 Ohm, is used for both. */
static const ckt_opamp_t LMV358     = { 1e5, 45.0, 0.003, 0.05 };
/* U1 NCP1117-5.0 [onsemi NCP1117/D Rev. 31, August 2021]:
   - output 5.000 V typical at Vin 7.0 V, 10 mA, 25 °C (p. 3);
   - load regulation 6.7 mV typical from 0 to 800 mA at Vin 6.5 V (p. 3): rout = 8.4 mOhm while regulating;
   - dropout, measured where the output has fallen 100 mV: 0.95, 1.01 and 1.07 V typical at 100, 500 and 800 mA
     (p. 3); a least-squares line through them gives 0.9305 V + 0.1703 Ohm x I (within 6 mV of each point), and
     p. 5 Figure 5 (25 °C) is indeed a straight line, from about 0.93 V at no load. The 0.1703 Ohm is placed as a
     resistance in front of the regulator's input: while it regulates the drop across it changes nothing at the
     output, and in dropout the output becomes Vin - 0.9305 V - 0.1703 Ohm x I, the line itself;
   - quiescent current 6.0 mA typical at Vin 15 V (p. 4); p. 9 says that in the fixed versions the divider R1 and R2
     is inside the chip and that the ground current, 3.0 to 5.0 mA by the output voltage, flows through it. So the
     ground current is modelled where the text puts it, as the divider from the output to ground (OUT -> GND,
     5.0 V / 6.0 mA = 833 Ohm), not as a draw on the input: an inference from p. 9, and the reason U1 loads the
     +5V rail even when the board runs from USB;
   - p. 10: an internal low-impedance diode path from Vout to Vin (it takes a 15 A surge). Its curve is not given:
     PROV, the silicon junction above. With USB power it lifts VIN to about 4.4 V. */
static const ckt_ldo_t NCP1117_50   = { 5.000, 0.9305, 0.0084, 0 };
static const double R_NCP1117_DO    = 0.1703;
static const double R_NCP1117_DIV   = 5.0 / 6.0e-3;
/* U2 LP2985-33 (the "legacy chip": the Uno's design predates TI's new one): dropout 7 mV at 1 mA, 40 mV at 10 mA,
   120 mV at 50 mA, 280 mV at 150 mA; ground current 65 uA at no load [TI SLVS522S p. 6]. The 3.3 V pin carries
   almost nothing on a bare board, so the 1 mA dropout is used; the rise with current is not modelled yet. */
static const ckt_ldo_t LP2985_33    = { 3.3, 0.007, 0.05, 65e-6 };

/* The 328P's pins at VCC = 5 V, 25 °C [DS p. 513 Figure 31-353, p. 514 Figure 31-355, read from the graphs]:
   0.47 V when sinking 20 mA, 4.48 V when sourcing 20 mA: about 23.5 and 26 ohms. The pull-up: 20-50 kOhm
   [DS Table 30-1], taken as 35 kOhm. RESET's pull-up 30-60 kOhm [P-337], taken as 45 kOhm (D35). The 16U2's
   pins are taken as the same (PROV: same process, doc7799's curves not yet read). */
#define R_SINK   23.5
#define R_SOURCE 26.0
#define R_PULLUP 35e3
#define R_RRST   45e3
#define R_HIZ    1e12
/* Supply currents, as resistances so that they vanish with the supply:
   328P active at 16 MHz, 5 V: about 9.8 mA [DS p. 502 Figure 31-333, read from the graph] -> 510 Ohm.
   16U2 active at 16 MHz, 5 V, regulator on: 13.5 mA typical [doc7799 p. 265] -> 370 Ohm.
   LMV358 (both halves): 210 uA typical [TI SLOS263] -> 23.8 kOhm. */
#define R_328P_ICC  510.0
#define R_16U2_ICC  370.0
#define R_LMV358_IQ 23.8e3

/* ---- building -------------------------------------------------------------------------------------------- */
static bool eq(const char *a, const char *b) { while (*a && *a == *b) { a++; b++; } return *a == *b; }
static const char *net_of(const char *part, const char *pad) {
    for (int i = 0; i < BN_PADS; i++) if (eq(BN[i].part, part) && eq(BN[i].pad, pad)) return BN[i].net;
    return "GND";                                   /* every pad of the parts used is in the table */
}
static int nd(bc_t *b, const char *part, const char *pad) { return ckt_node(&b->ckt, net_of(part, pad)); }
static int R(bc_t *b, bc_part_t own, const char *pa, const char *pb, double ohms) {
    const char *p = BC_PART_NAME[own];
    return ckt_add(&b->ckt, CK_R, nd(b, p, pa), nd(b, p, pb), ohms, 0, 0, (uint16_t)own);
}
/* a chip's supply current as a load that fades below V_CHIP_ON (D46, D49): an unpowered chip is not a resistor */
#define V_CHIP_ON 1.2     /* PROV: below about 1.2 V a CMOS chip's transistors hardly conduct */
static int LOAD(bc_t *b, bc_part_t own, const char *pa, const char *pb, double ohms) {
    const char *p = BC_PART_NAME[own];
    return ckt_add(&b->ckt, CK_LOAD, nd(b, p, pa), nd(b, p, pb), ohms, V_CHIP_ON, 0, (uint16_t)own);
}
static int C(bc_t *b, bc_part_t own, const char *pa, const char *pb, double farads) {
    const char *p = BC_PART_NAME[own];
    return ckt_add(&b->ckt, CK_C, nd(b, p, pa), nd(b, p, pb), farads, 0, 0, (uint16_t)own);
}
static int D(bc_t *b, bc_part_t own, int anode, int cathode, const ckt_diode_t *m) {
    return ckt_add(&b->ckt, CK_DIODE, anode, cathode, 0, 0, m, (uint16_t)own);
}
/* A chip pin's driver: two switches, one to the chip's supply (R_SOURCE when high, R_PULLUP when pulled up), one
 * to ground (R_SINK when low). Current a pin gives comes from the chip's supply node, as it does in the chip. */
static int PIN(bc_t *b, bc_part_t own, int node, int vcc) {
    int hi = ckt_add(&b->ckt, CK_SW, node, vcc, R_SOURCE, R_HIZ, 0, (uint16_t)own);
    ckt_add(&b->ckt, CK_SW, node, 0, R_SINK, R_HIZ, 0, (uint16_t)own);
    b->ckt.e[hi].on = 0; b->ckt.e[hi + 1].on = 0;
    return hi;
}
static void protect(bc_t *b, bc_part_t own, int pin, int vcc) { /* the pin's diodes to its supply and to ground */
    D(b, own, pin, vcc, &JUNCTION);
    D(b, own, 0, pin, &JUNCTION);
}

enum { N_5V, N_USBVCC, N_RESET, N_DTR, N_RESET2, N_N36, N_TXLED, N_N35, N_RXLED, N_SCK, N_L13, N_N1, N_IO0, N_M8RXD,
       N_IO1, N_M8TXD, N_3V3, N_VIN, N_GATE, N_CMP, N_XUSB };
enum { E_VBUS, E_JACK, E_PD7, E_PD5, E_PD4, E_PD3, E_PB5, E_PD0, E_PD1, E_BUTTON, E_LON, E_LL, E_LTX, E_LRX, E_METER, E_U5B };

void bc_init(bc_t *b) {
    uint8_t *p = (uint8_t *)b;
    for (uint32_t i = 0; i < sizeof *b; i++) p[i] = 0;
    ckt_init(&b->ckt);
    /* Phase 5b: every net of the board is made here, in the table's order, before any element. The elements below
       name two nets in one call (ckt_add(..., nd(...), nd(...), ...)), and C leaves the order in which a call's
       arguments are worked out to the compiler: GCC took them right to left, Clang left to right, so the native and
       WebAssembly builds numbered the nodes differently and their sums differed in the last bit. */
    for (int i = 0; i < BN_PADS; i++) ckt_node(&b->ckt, BN[i].net);
    b->ckt.gmin = 1e-9;     /* 1 GOhm to ground on every node: nA, far below any current that matters on the board,
                               and it gives a floating node (an input nothing drives) a defined voltage, 0 V (D45) */
    for (int i = 0; i < BC_NPARTS; i++) b->present[i] = true;
    b->usb_plugged = true; b->jack_volts = 9.0;

    /* sources: the computer's USB port (PROV: 5.00 V behind 0.1 Ohm of cable and port), a 9 V adapter at the jack */
    b->el[E_VBUS] = ckt_add(&b->ckt, CK_V, nd(b, "X2", "1"), nd(b, "X2", "4"), 5.0, 0.1, 0, P_X2);
    b->el[E_JACK] = ckt_add(&b->ckt, CK_V, nd(b, "X1", "2"), nd(b, "X1", "1"), 9.0, 0.5, 0, P_X1);

    /* capacitors, with the values in the board file */
    C(b, P_C1, "2", "1", 100e-9); C(b, P_C2, "2", "1", 100e-9); C(b, P_C3, "2", "1", 1e-6);
    C(b, P_C4, "2", "1", 100e-9); C(b, P_C5, "1", "2", 100e-9); C(b, P_C6, "2", "1", 100e-9);
    C(b, P_C7, "1", "2", 100e-9); C(b, P_C8, "1", "2", 1e-6);  C(b, P_C9, "1", "2", 22e-12);
    C(b, P_C10, "2", "1", 100e-9); C(b, P_C11, "1", "2", 22e-12);
    C(b, P_PC1, "+", "-", 47e-6); C(b, P_PC2, "+", "-", 47e-6);
    /* diodes */
    D(b, P_D1, nd(b, "D1", "A"), nd(b, "D1", "C"), &RECTIFIER);
    D(b, P_D2, nd(b, "D2", "A"), nd(b, "D2", "C"), &SW_DIODE);
    D(b, P_D3, nd(b, "D3", "A"), nd(b, "D3", "C"), &SW_DIODE);
    /* F1 MF-MSMF050-2: hold 0.50 A, trip 1.00 A, resistance 0.15 Ohm (Rmin) to 1.0 Ohm (R1max, one hour after a trip
       or after soldering) [Bourns MF-MSMF, Electrical Characteristics]: a new fuse, 0.15 Ohm. Tripping: Phase 4. */
    R(b, P_F1, "1", "2", 0.15);
    R(b, P_GROUND, "1", "2", 1e-3);                 /* the closed solder jumper joining USB ground to GND */
    R(b, P_L1, "1", "2", 0.1);                      /* BLM21 ferrite bead: PROV DC resistance 0.1 Ohm */
    R(b, P_L2, "1", "2", 0.5);                      /* 10 uH, 0805: PROV DC resistance 0.5 Ohm */
    b->el[E_LON] = D(b, P_ON, nd(b, "ON", "A"), nd(b, "ON", "C"), &LED_GREEN);
    b->el[E_LL]  = D(b, P_L,  nd(b, "L", "A"),  nd(b, "L", "C"),  &LED_YELLOW);
    b->el[E_LTX] = D(b, P_TX, nd(b, "TX", "A"), nd(b, "TX", "C"), &LED_YELLOW);
    b->el[E_LRX] = D(b, P_RX, nd(b, "RX", "A"), nd(b, "RX", "C"), &LED_YELLOW);
    R(b, P_R1, "1", "2", 1e6); R(b, P_R2, "1", "2", 1e6);
    b->el[E_BUTTON] = ckt_add(&b->ckt, CK_SW, nd(b, "RESET", "3"), nd(b, "RESET", "1"), 0.1, 1e12, 0, P_RESET);
    b->ckt.e[b->el[E_BUTTON]].on = 0;
    /* resistor arrays: four resistors each, between pads 1-8, 2-7, 3-6 and 4-5 (SPEC 2.3) */
    static const char *const PAIRS[4][2] = { { "1", "8" }, { "2", "7" }, { "3", "6" }, { "4", "5" } };
    for (int k = 0; k < 4; k++) {
        R(b, P_RN1, PAIRS[k][0], PAIRS[k][1], 10e3);
        R(b, P_RN2, PAIRS[k][0], PAIRS[k][1], 1e3);
        R(b, P_RN4, PAIRS[k][0], PAIRS[k][1], 1e3);
    }
    R(b, P_RN3, "1", "8", 22); R(b, P_RN3, "4", "5", 22);   /* pads 2, 3, 6, 7 are unconnected */
    /* T1 and its body diode (drain is the anode: P-channel, body tied to the source) */
    ckt_add5(&b->ckt, CK_PMOS, nd(b, "T1", "1"), nd(b, "T1", "3"), nd(b, "T1", "2"), 0, 0, &FDN340P, P_T1);
    D(b, P_T1, nd(b, "T1", "1"), nd(b, "T1", "2"), &FDN340P_BODY);
    /* regulators; U1 with its dropout resistance (to an inner node), its internal divider (its ground current)
       and its output-to-input diode */
    int u1pass = ckt_node(&b->ckt, "U1.PASS");
    ckt_add(&b->ckt, CK_R, nd(b, "U1", "3"), u1pass, R_NCP1117_DO, 0, 0, P_U1);
    ckt_add5(&b->ckt, CK_LDO, u1pass, nd(b, "U1", "2"), nd(b, "U1", "1"), 0, 0, &NCP1117_50, P_U1);
    R(b, P_U1, "2", "1", R_NCP1117_DIV);
    D(b, P_U1, nd(b, "U1", "2"), nd(b, "U1", "3"), &JUNCTION);
    ckt_add5(&b->ckt, CK_LDO, nd(b, "U2", "1"), nd(b, "U2", "5"), nd(b, "U2", "2"), 0, 0, &LP2985_33, P_U2);
    /* U5 LMV358: A compares VIN/2 with 3.3 V; B buffers D13 for the L LED */
    int v5 = nd(b, "U5", "8"), gnd = 0;
    ckt_add5(&b->ckt, CK_OPAMP, nd(b, "U5", "3"), nd(b, "U5", "2"), nd(b, "U5", "1"), v5, gnd, &LMV358, P_U5);
    b->el[E_U5B] = ckt_add5(&b->ckt, CK_OPAMP, nd(b, "U5", "5"), nd(b, "U5", "6"), nd(b, "U5", "7"), v5, gnd, &LMV358, P_U5);
    LOAD(b, P_U5, "8", "4", R_LMV358_IQ);
    R(b, P_Z1, "1", "2", 1e9); R(b, P_Z2, "1", "2", 1e9);   /* leakage at most 5 nA at 5 V [Bourns CG0402/0603MLC]: 1 GOhm */

    /* the 16U2 */
    LOAD(b, P_U3, "4", "3", R_16U2_ICC);
    LOAD(b, P_U3, "31", "3", 5e3);                     /* UVCC, its USB pad regulator: PROV 1 mA */
    ckt_add(&b->ckt, CK_R, nd(b, "U3", "24"), nd(b, "U3", "4"), R_RRST, 0, 0, P_U3);   /* RESET2 pull-up */
    b->el[E_PD7] = PIN(b, P_U3, nd(b, "U3", "13"), nd(b, "U3", "4"));
    b->el[E_PD5] = PIN(b, P_U3, nd(b, "U3", "11"), nd(b, "U3", "4"));
    b->el[E_PD4] = PIN(b, P_U3, nd(b, "U3", "10"), nd(b, "U3", "4"));
    b->el[E_PD3] = PIN(b, P_U3, nd(b, "U3", "9"), nd(b, "U3", "4"));
    protect(b, P_U3, nd(b, "U3", "8"), nd(b, "U3", "4"));          /* PD2, the receiving pin */
    /* the ATmega328P */
    int vcc = nd(b, "ZU4", "7");
    LOAD(b, P_ZU4, "7", "8", R_328P_ICC);
    LOAD(b, P_ZU4, "20", "8", 25e3);                   /* AVCC: PROV 0.2 mA */
    ckt_add(&b->ckt, CK_R, nd(b, "ZU4", "1"), vcc, R_RRST, 0, 0, P_ZU4);   /* RESET pull-up */
    D(b, P_ZU4, 0, nd(b, "ZU4", "1"), &JUNCTION);   /* RESET has a diode to ground only: it takes 13 V [DS Table 29-1] */
    b->el[E_PB5] = PIN(b, P_ZU4, nd(b, "ZU4", "19"), vcc);
    b->el[E_PD0] = PIN(b, P_ZU4, nd(b, "ZU4", "2"), vcc);
    b->el[E_PD1] = PIN(b, P_ZU4, nd(b, "ZU4", "3"), vcc);
    protect(b, P_ZU4, nd(b, "ZU4", "19"), vcc);
    protect(b, P_ZU4, nd(b, "ZU4", "2"), vcc);
    protect(b, P_ZU4, nd(b, "ZU4", "3"), vcc);
    for (int i = 0; i < BC_NGPIO; i++) {                         /* the other port pins (D49) */
        int node = nd(b, "ZU4", BC_GPIO[i].pad);
        b->gpio_el[i] = PIN(b, P_ZU4, node, vcc);
        protect(b, P_ZU4, node, vcc);
    }
    /* the 16U2's spare pins (ICSP1, JP2): inputs as the firmware leaves them, with their diodes */
    static const char *const U2SPARE[] = { "15", "16", "17", "18", "19", "20", "21" };
    for (int i = 0; i < 7; i++) protect(b, P_U3, nd(b, "U3", U2SPARE[i]), nd(b, "U3", "4"));

    /* the multimeter's own element, connected only while it measures */
    b->el[E_METER] = ckt_add(&b->ckt, CK_V, 0, 0, 0.0, 1e7, 0, 0);

    /* the nodes the board reads */
    static const char *const NAMES[] = { "+5V", "USBVCC", "RESET", "DTR", "RESET2", "N$36", "TXLED", "N$35", "RXLED",
        "SCK", "L13", "N$1", "IO0", "M8RXD", "IO1", "M8TXD", "+3V3", "VIN", "GATE_CMD", "CMP", "XUSB" };
    for (int i = 0; i <= N_XUSB; i++) b->n[i] = ckt_find(&b->ckt, NAMES[i]);
    /* groups */
    for (int i = 0; i < CKT_NODES; i++) b->m_static[i] = 1;
    static const int RESETG[] = { N_RESET, N_DTR }, TXG[] = { N_N36, N_TXLED }, RXG[] = { N_N35, N_RXLED },
                     LG[] = { N_SCK, N_L13, N_N1 }, S0[] = { N_IO0, N_M8RXD }, S1[] = { N_IO1, N_M8TXD };
    for (int i = 0; i < 2; i++) { b->m_reset[b->n[RESETG[i]]] = 1; b->m_tx[b->n[TXG[i]]] = 1; b->m_rx[b->n[RXG[i]]] = 1;
                                  b->m_s0[b->n[S0[i]]] = 1; b->m_s1[b->n[S1[i]]] = 1; }
    for (int i = 0; i < 3; i++) b->m_l[b->n[LG[i]]] = 1;
    for (int i = 0; i < CKT_NODES; i++)
        if (b->m_reset[i] || b->m_tx[i] || b->m_rx[i] || b->m_l[i] || b->m_s0[i] || b->m_s1[i]) b->m_static[i] = 0;
    b->pd7 = PIN_HIGH; b->pd5 = b->pd4 = PIN_HIGH; b->pd3 = PIN_HIGH; b->pb5 = PIN_HIZ; b->pd0 = PIN_HIZ; b->pd1 = PIN_HIZ;
    b->n_board = b->ckt.n; b->ne_board = b->ckt.ne;
    bc_solve_static(b);
}

/* ---- presence, drives, solving ----------------------------------------------------------------------------- */
static void apply_presence(bc_t *b) {
    for (int k = 0; k < b->ne_board; k++) b->ckt.e[k].present = b->present[b->ckt.e[k].owner];
    b->ckt.e[b->el[E_VBUS]].present = b->present[P_X2] && b->usb_plugged;
    b->ckt.e[b->el[E_JACK]].present = b->present[P_X1] && b->jack_plugged;
    b->ckt.e[b->el[E_JACK]].p = b->jack_volts;
    b->ckt.e[b->el[E_METER]].present = 0;
}
static void drive(bc_t *b, int el, bc_drive_t d, double vcc, bool chip_on) {
    (void)vcc;
    ckt_elem_t *hi = &b->ckt.e[el], *lo = &b->ckt.e[el + 1];
    if (!chip_on) d = PIN_HIZ;
    hi->on = d == PIN_HIGH || d == PIN_PULLUP;
    hi->p = d == PIN_PULLUP ? R_PULLUP : R_SOURCE;
    lo->on = d == PIN_LOW;
}
static bool u2_on(const bc_t *b) { return b->present[P_U3] && b->v5 > 2.0; }    /* drives its pins at all */
static bool mcu_on(const bc_t *b) { return b->present[P_ZU4] && b->v5 > 1.4; }   /* power-on threshold [D30] */
static void drive_all(bc_t *b) {
    drive(b, b->el[E_PD7], b->pd7, b->v5, u2_on(b) && b->u2_runs);
    drive(b, b->el[E_PD5], b->pd5, b->v5, u2_on(b) && b->u2_runs);
    drive(b, b->el[E_PD4], b->pd4, b->v5, u2_on(b) && b->u2_runs);
    drive(b, b->el[E_PD3], b->pd3, b->v5, u2_on(b) && b->u2_runs);
    drive(b, b->el[E_PB5], b->pb5, b->v5, mcu_on(b));
    drive(b, b->el[E_PD0], b->pd0, b->v5, mcu_on(b));
    drive(b, b->el[E_PD1], b->pd1, b->v5, mcu_on(b));
    for (int i = 0; i < BC_NGPIO; i++)                     /* the port pins the lab uses follow the chip */
        if (b->gpio_lab[i]) drive(b, b->gpio_el[i], (bc_drive_t)b->gpio_drive[i], b->v5, mcu_on(b));
}
static double led_current(bc_t *b, int el) { return b->ckt.e[el].present ? ckt_branch_current(&b->ckt, el) : 0; }

static void fill_caches(bc_t *b) {
    uint8_t save[3] = { b->pd5, b->pd4, b->pb5 };
    for (int d = 0; d < 4; d++) {
        if (d < 2) {
            b->pd5 = d ? PIN_HIGH : PIN_LOW; b->pd4 = b->pd5; drive_all(b);
            ckt_solve(&b->ckt, b->m_tx, 0); b->cache_tx[d] = led_current(b, b->el[E_LTX]);
            ckt_solve(&b->ckt, b->m_rx, 0); b->cache_rx[d] = led_current(b, b->el[E_LRX]);
        }
        if (b->absorb_l) continue;                        /* the lab solves this group (Phase 4) */
        b->pb5 = (uint8_t)d; drive_all(b);
        ckt_solve(&b->ckt, b->m_l, 0);
        b->cache_l[d][0] = led_current(b, b->el[E_LL]);
        b->cache_l[d][1] = b->ckt.v[b->n[N_SCK]];
    }
    b->pd5 = save[0]; b->pd4 = save[1]; b->pb5 = save[2];
    uint8_t s3 = b->pd3, s0 = b->pd0, s1 = b->pd1;
    for (int a = 0; a < 4; a++) {
        for (int c = 0; c < 4 && !b->absorb_s0; c++) {
            b->pd3 = (uint8_t)a; b->pd0 = (uint8_t)c; drive_all(b);
            ckt_solve(&b->ckt, b->m_s0, 0);
            b->cache_s0[a][c & 1][0] = b->ckt.v[b->n[N_IO0]];       /* (indexed by PD0 pulled up or not) */
            b->cache_s0[a][c & 1][1] = b->ckt.v[b->n[N_M8RXD]];
        }
        if (b->absorb_s1) continue;
        b->pd1 = (uint8_t)a; drive_all(b);
        ckt_solve(&b->ckt, b->m_s1, 0);
        b->cache_s1[a][0] = b->ckt.v[b->n[N_M8TXD]];
        b->cache_s1[a][1] = b->ckt.v[b->n[N_IO1]];
    }
    b->pd3 = s3; b->pd0 = s0; b->pd1 = s1;
    drive_all(b);
    /* put each group back at its present state */
    ckt_solve(&b->ckt, b->m_tx, 0); ckt_solve(&b->ckt, b->m_rx, 0);
    if (!b->absorb_l) ckt_solve(&b->ckt, b->m_l, 0);
    if (!b->absorb_s0) ckt_solve(&b->ckt, b->m_s0, 0);
    if (!b->absorb_s1) ckt_solve(&b->ckt, b->m_s1, 0);
    b->cache_ok = true;
}

static void read_results(bc_t *b) {
    const double *v = b->ckt.v;
    b->vusb = v[b->n[N_USBVCC]]; b->v33 = v[b->n[N_3V3]]; b->vin = v[b->n[N_VIN]];
    b->reset_v = v[b->n[N_RESET]]; b->reset2_v = v[b->n[N_RESET2]];
    b->mcu_clock = b->present[P_ZU4] && b->present[P_Y2];
    b->u2_clock = b->present[P_U3] && b->present[P_Y1];
    /* the 16U2 runs at 16 MHz only from 4.5 V [doc7799 p. 1: 0-16 MHz at 4.5-5.5 V], with its clock, out of reset */
    b->u2_runs = b->present[P_U3] && b->v5 >= 4.5 && b->u2_clock && b->reset2_v > 0.44 * b->v5;
    /* USB is not simulated electrically: the link needs the data lines (RN3, X2), the 16U2 running, its pad
       regulator's supply (UVCC) and capacitor (C8, which the data sheet requires), and the ground return */
    b->usb_link = b->usb_plugged && b->present[P_X2] && b->present[P_RN3] && b->present[P_C8] &&
                  b->present[P_GROUND] && b->u2_runs && b->vusb >= 4.0;
    b->i_led[0] = led_current(b, b->el[E_LON]);
    b->i_led[1] = b->absorb_l ? led_current(b, b->el[E_LL]) : b->cache_l[b->pb5][0];
    b->i_led[2] = b->cache_tx[b->pd5 == PIN_LOW ? 0 : 1];
    b->i_led[3] = b->cache_rx[b->pd4 == PIN_LOW ? 0 : 1];
    /* floating lines: no driver and no resistor path to one */
    bool rn4 = b->present[P_RN4];
    bool d3 = u2_on(b) && b->u2_runs && b->pd3 != PIN_HIZ, d0 = mcu_on(b) && b->pd0 != PIN_HIZ;
    bool d1 = mcu_on(b) && b->pd1 != PIN_HIZ;
    b->rx0_floating = !d0 && !(rn4 && d3);
    b->tx1_floating = !(rn4 && d1);
    b->v_io0 = b->absorb_s0 ? v[b->n[N_IO0]] : b->cache_s0[b->pd3][b->pd0 == PIN_PULLUP][0];
    b->v_m8txd = b->absorb_s1 ? v[b->n[N_M8TXD]] : b->cache_s1[b->pd1][0];
}

void bc_solve_static(bc_t *b) {
    apply_presence(b);
    double before = b->v5;
    /* One operating point for the whole board, every node unknown (except the RESET node while it is in the
       middle of a pulse: then it keeps its own time course). The chips' supply decides whether they drive their
       pins, and the solution decides the supply, so this is repeated until the two agree. */
    uint8_t all[CKT_NODES];
    for (int i = 0; i < CKT_NODES; i++) all[i] = (uint8_t)((b->reset_transient ? !b->m_reset[i] : 1) && !(b->hold && b->hold[i]));
    for (int pass = 0; pass < 6; pass++) {
        drive_all(b);
        ckt_solve(&b->ckt, all, 0);
        double v5 = b->ckt.v[b->n[N_5V]];
        bool same = c_fabs(v5 - b->v5) < 1e-6;
        b->v5 = v5;
        read_results(b);
        if (same && pass > 0) break;
    }
    fill_caches(b);
    read_results(b);
    ckt_accept(&b->ckt, all);
    b->power_changed = c_fabs(b->v5 - before) > 1e-3;
}

void bc_set_present(bc_t *b, bc_part_t p, bool present) { b->present[p] = present; }

void bc_set_pin(bc_t *b, int which, bc_drive_t d) {
    switch (which) {
    case 'D': if (b->pd7 != d) { b->pd7 = (uint8_t)d; drive_all(b); b->reset_transient = true; b->reset_settle = 0; } break;
    case 'T': b->pd5 = (uint8_t)d; break;
    case 'R': b->pd4 = (uint8_t)d; break;
    case '3': b->pd3 = (uint8_t)d; break;
    case 'K': b->pb5 = (uint8_t)d; break;
    case '0': b->pd0 = (uint8_t)d; break;
    case '1': b->pd1 = (uint8_t)d; break;
    }
    read_results(b);
}
void bc_set_button(bc_t *b, bool pressed) {
    b->button = pressed;
    b->ckt.e[b->el[E_BUTTON]].on = pressed ? 1 : 0;
    b->reset_transient = true; b->reset_settle = 0;
}

bool bc_reset_step(bc_t *b, double dt) {
    if (!b->reset_transient) return false;
    double before = b->ckt.v[b->n[N_RESET]];
    drive_all(b);
    ckt_solve(&b->ckt, b->m_reset, dt);
    ckt_accept(&b->ckt, b->m_reset);
    b->reset_v = b->ckt.v[b->n[N_RESET]];
    if (c_fabs(b->reset_v - before) < 1e-6) b->reset_settle += dt; else b->reset_settle = 0;
    if (b->reset_settle > 200e-6) b->reset_transient = false;      /* quiet for 0.2 ms: settled */
    return b->reset_transient;
}

const bc_gpio_t BC_GPIO[BC_NGPIO] = {
    { "4", 2, 2 }, { "5", 2, 3 }, { "6", 2, 4 }, { "11", 2, 5 }, { "12", 2, 6 }, { "13", 2, 7 },
    { "14", 0, 0 }, { "15", 0, 1 }, { "16", 0, 2 }, { "17", 0, 3 }, { "18", 0, 4 },
    { "23", 1, 0 }, { "24", 1, 1 }, { "25", 1, 2 }, { "26", 1, 3 }, { "27", 1, 4 }, { "28", 1, 5 } };

void bc_set_gpio(bc_t *b, int i, bc_drive_t d) {
    if (i >= 0 && i < BC_NGPIO) drive(b, b->gpio_el[i], d, b->v5, mcu_on(b));
}

/* ---- Phase 4: the Circuit Lab's side ---------------------------------------------------------------------------- */
void bc_lab_reset(bc_t *b) {
    ckt_truncate(&b->ckt, b->n_board, b->ne_board);
    for (int i = b->n_board; i < CKT_NODES; i++) { b->ckt.v[i] = b->ckt.vold[i] = 0; }
    for (int i = 0; i < BC_NGPIO; i++) {
        if (b->gpio_lab[i]) drive(b, b->gpio_el[i], PIN_HIZ, 0, false);
        b->gpio_lab[i] = false;
    }
    b->hold = 0;
    b->absorb_l = b->absorb_s0 = b->absorb_s1 = false;
}
void bc_lab_mask(bc_t *b, uint8_t *mask) {
    if (mask[b->n[N_SCK]]) {
        /* D13: U5B's input takes no current, so the lab needs only the pin; L behind the op-amp is solved after it
           (bc_lab_after), on its own, as the board solves it (a high-gain stage and an LED in one Newton solve
           with the whole lab converge badly) */
        b->absorb_l = true;
        for (int i = 0; i < CKT_NODES; i++) b->m_lrest[i] = (uint8_t)(b->m_l[i] && i != b->n[N_SCK]);
    }
    if (mask[b->n[N_IO0]] || mask[b->n[N_M8RXD]]) {
        b->absorb_s0 = true;
        for (int i = 0; i < CKT_NODES; i++) if (b->m_s0[i]) mask[i] = 1;
    }
    if (mask[b->n[N_IO1]] || mask[b->n[N_M8TXD]]) {
        b->absorb_s1 = true;
        for (int i = 0; i < CKT_NODES; i++) if (b->m_s1[i]) mask[i] = 1;
    }
}
bool bc_lab_drive(bc_t *b, char which, int gpio, bc_drive_t d) {
    uint8_t *slot = which == 'K' ? &b->pb5 : which == '0' ? &b->pd0 : which == '1' ? &b->pd1 : which == '3' ? &b->pd3 :
                    (gpio >= 0 && gpio < BC_NGPIO) ? &b->gpio_drive[gpio] : 0;
    if (!slot || *slot == d) return false;
    *slot = (uint8_t)d;
    drive_all(b);
    return true;
}
int bc_pin_driver(const bc_t *b, char which, int gpio) {
    switch (which) {
    case 'K': return b->el[E_PB5];
    case '0': return b->el[E_PD0];
    case '1': return b->el[E_PD1];
    case '3': return b->el[E_PD3];
    default:  return (gpio >= 0 && gpio < BC_NGPIO) ? b->gpio_el[gpio] : -1;
    }
}
bc_drive_t bc_drive_of(const bc_t *b, char which, int gpio) {
    switch (which) {
    case 'K': return (bc_drive_t)b->pb5;
    case '0': return (bc_drive_t)b->pd0;
    case '1': return (bc_drive_t)b->pd1;
    case '3': return (bc_drive_t)b->pd3;
    default:  return (gpio >= 0 && gpio < BC_NGPIO) ? (bc_drive_t)b->gpio_drive[gpio] : PIN_HIZ;
    }
}
void bc_refresh(bc_t *b) { read_results(b); }
/* U5B's output current into L13 at a given L13, from the same law as circuit.c's op-amp (a tanh between its swing
   limits behind its output resistance) */
static double u5b_out(const bc_t *b, double vo) {
    const ckt_t *c = &b->ckt;
    const ckt_elem_t *e = &c->e[b->el[E_U5B]];
    const ckt_opamp_t *m = e->model;
    double vp = c->v[e->a], vn = vo, vcc = c->v[e->d], vee = c->v[e->e];
    double hi = vcc - m->drop_hi, lo = vee + m->drop_lo, span = hi - lo;
    if (span < 1e-3) span = 1e-3;
    double x = m->gain * (vp - vn) / (0.5 * span);
    if (x > 40) x = 40;
    if (x < -40) x = -40;
    return (lo + 0.5 * span * (1 + c_tanh(x)) - vo) / m->rout;
}
void bc_lab_after(bc_t *b) {
    if (!b->absorb_l) return;
    drive_all(b);
    if (ckt_solve(&b->ckt, b->m_lrest, 0)) return;
    /* U5B is a follower with a gain of 1e5: its linear region is 25 µV wide, and Newton's steps can jump across it
       from one saturation to the other for ever. Then L13 is found by bisection instead: for each trial voltage the
       rest (L behind RN2) is solved, and the op-amp's output current is set against what flows away from L13; the
       difference falls as L13 rises, so one root lies between the op-amp's swing limits. */
    ckt_t *c = &b->ckt;
    int l13 = b->n[N_L13];
    uint8_t rest[CKT_NODES];
    for (int i = 0; i < CKT_NODES; i++) rest[i] = (uint8_t)(b->m_lrest[i] && i != l13);
    double lo = -0.5, hi = c->v[b->ckt.e[b->el[E_U5B]].d] + 0.5;
    for (int it = 0; it < 60; it++) {
        double mid = 0.5 * (lo + hi);
        c->v[l13] = mid;
        ckt_solve(c, rest, 0);
        double away = c->gmin * mid;
        for (int k = 0; k < c->ne; k++) {
            const ckt_elem_t *e = &c->e[k];
            if (!e->present || k == b->el[E_U5B] || e->kind == CK_OPAMP) continue;
            if (e->a == l13) away += ckt_branch_current(c, k);
            else if (e->b == l13) away -= ckt_branch_current(c, k);
        }
        if (u5b_out(b, mid) - away > 0) lo = mid; else hi = mid;
    }
    c->v[l13] = 0.5 * (lo + hi);
    ckt_solve(c, rest, 0);
    for (int k = 0; k < c->ne; k++) c->e[k].i = ckt_branch_current(c, k);
}

/* ---- the multimeter (D49) ------------------------------------------------------------------------------------ */
static double SAVE_V[CKT_NODES], SAVE_VOLD[CKT_NODES], SAVE_I[CKT_ELEMS];

static bool meter_solve(bc_t *b, int red, int black, double volts, double ohms, double *vx, double *ix) {
    ckt_elem_t *m = &b->ckt.e[b->el[E_METER]];
    m->a = (uint16_t)red; m->b = (uint16_t)black; m->p = volts; m->q = ohms; m->present = 1;
    uint8_t all[CKT_NODES];
    for (int i = 0; i < CKT_NODES; i++) all[i] = (uint8_t)(b->reset_transient ? !b->m_reset[i] : 1);
    drive_all(b);
    bool ok = ckt_solve(&b->ckt, all, 0);
    *vx = b->ckt.v[red] - b->ckt.v[black];
    *ix = -ckt_branch_current(&b->ckt, b->el[E_METER]);      /* out of the meter at red */
    m->present = 0;
    return ok;
}

bc_reading_t bc_meter(bc_t *b, bc_meter_mode_t mode, int red, int black) {
    bc_reading_t r = { 0, 0, 0, 0, 0, 1 };
    if (red < 0 || black < 0) { r.ok = 0; return r; }
    for (int i = 0; i < CKT_NODES; i++) { SAVE_V[i] = b->ckt.v[i]; SAVE_VOLD[i] = b->ckt.vold[i]; }
    for (int k = 0; k < b->ckt.ne; k++) SAVE_I[k] = b->ckt.e[k].i;
    apply_presence(b);
    double vx = 0, ix = 0;
    if (red == black) {
        r.value = 0;                                          /* both probes on one node */
    } else if (mode == BC_METER_VOLTS) {
        r.ok = meter_solve(b, red, black, 0.0, 10e6, &vx, &ix);
        r.value = vx; r.amps = ix;
    } else if (mode == BC_METER_DIODE) {
        r.ok = meter_solve(b, red, black, 3.0, 2.2e3, &vx, &ix);
        r.value = vx; r.amps = ix; r.over = vx > 2.0;
    } else {
        static const double RANGES[6] = { 200, 2e3, 20e3, 200e3, 2e6, 20e6 };
        int last = mode == BC_METER_CONTINUITY ? 1 : 6;
        r.over = 1;
        for (int k = 0; k < last; k++) {
            r.ok = meter_solve(b, red, black, 1.0, RANGES[k], &vx, &ix);
            r.range = RANGES[k];
            double R = ix != 0 ? vx / ix : 1e30;
            r.value = R; r.amps = ix;
            if (R < RANGES[k]) { r.over = 0; break; }
        }
        if (mode == BC_METER_CONTINUITY) r.beep = !r.over && r.value >= 0 && r.value < 50.0;
    }
    if (red == black) { r.over = 0; r.beep = mode == BC_METER_CONTINUITY; }
    for (int i = 0; i < CKT_NODES; i++) { b->ckt.v[i] = SAVE_V[i]; b->ckt.vold[i] = SAVE_VOLD[i]; }
    for (int k = 0; k < b->ckt.ne; k++) b->ckt.e[k].i = SAVE_I[k];
    for (int i = 0; i < BC_NGPIO; i++) if (!b->gpio_lab[i]) drive(b, b->gpio_el[i], PIN_HIZ, 0, false);
    drive_all(b);
    return r;
}
