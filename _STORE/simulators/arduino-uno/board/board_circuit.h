/*
 * board_circuit.h — the Uno's own circuit (Phase 3a): every part of Arduino's board file, connected as the
 * board file connects it (board_netlist.h), each modelled from its data sheet, solved by circuit/circuit.c.
 *
 * Removing a part removes its elements from the circuit; what follows (no 5 V, no reset on upload, a dark LED)
 * is computed, not scripted. See SPEC 6.6 and D42 to D47.
 *
 * Groups. The board's nodes fall into a static group (the supply rails and everything that changes only when
 * the power or the parts change) and small dynamic groups, each driven by chip pins that switch often: the
 * RESET node with C5 (solved in time steps), the TX, RX and L LEDs, and the two serial lines. A dynamic group's
 * answers are kept for each state of its driving pins, so a pin change costs a table look-up, not a solve.
 */
#ifndef BOARD_CIRCUIT_H
#define BOARD_CIRCUIT_H
#include "../circuit/circuit.h"

/* the parts that carry electrical elements, by index */
typedef enum {
    P_C1, P_C2, P_C3, P_C4, P_C5, P_C6, P_C7, P_C8, P_C9, P_C10, P_C11, P_D1, P_D2, P_D3, P_F1, P_GROUND, P_L,
    P_L1, P_L2, P_ON, P_PC1, P_PC2, P_R1, P_R2, P_RESET, P_RN1, P_RN2, P_RN3, P_RN4, P_RX, P_T1, P_TX, P_U1,
    P_U2, P_U3, P_U5, P_X1, P_X2, P_Y1, P_Y2, P_Z1, P_Z2, P_ZU4, BC_NPARTS
} bc_part_t;
extern const char *const BC_PART_NAME[BC_NPARTS];

#define BC_NGPIO 17                        /* the 328P's other port pins, see bc_set_gpio */

/* how a chip is driving one of its pins */
typedef enum { PIN_HIZ = 0, PIN_PULLUP, PIN_LOW, PIN_HIGH } bc_drive_t;

typedef struct {
    ckt_t ckt;
    bool  present[BC_NPARTS];
    bool  usb_plugged, jack_plugged;
    double jack_volts;
    bool  button;

    /* drives of the chip pins the board circuit listens to */
    uint8_t pd7, pd5, pd4, pd3;            /* 16U2: DTR, TX LED, RX LED, TXD1 */
    uint8_t pb5, pd0, pd1;                 /* 328P: D13 (SCK), RXD, TXD */

    /* results */
    double v5, vusb, v33, vin, reset_v, reset2_v;
    double i_led[4];                       /* ON, L, TX, RX: present current in amperes */
    bool  u2_runs, usb_link, mcu_clock, u2_clock;
    bool  rx0_floating, tx1_floating;      /* the serial lines between the chips */
    double v_io0, v_m8txd;                 /* the voltage each receiving pin sees */
    bool  power_changed;                   /* set when the static solution moved by more than 1 mV */

    /* internals */
    int n[48];                             /* node indices, see board_circuit.c */
    int el[48];                            /* element indices of the chip pins and sources */
    int gpio_el[BC_NGPIO];                 /* the driver pairs of the other 328P pins */
    uint8_t m_static[CKT_NODES], m_reset[CKT_NODES], m_tx[CKT_NODES], m_rx[CKT_NODES], m_l[CKT_NODES],
            m_s0[CKT_NODES], m_s1[CKT_NODES];
    double cache_l[4][2], cache_tx[2], cache_rx[2], cache_s0[4][2][2], cache_s1[4][2];
    bool  cache_ok;
    bool  reset_transient;
    double reset_settle;                   /* seconds of quiet so far */

    /* Phase 4: the Circuit Lab's elements follow the board's in the same circuit */
    int   n_board, ne_board;               /* the board's own nodes and elements (the lab's come after) */
    uint8_t gpio_drive[BC_NGPIO];          /* the drives of the other port pins, kept while the lab uses them */
    bool  gpio_lab[BC_NGPIO];              /* this pin is wired into the lab: its driver follows the chip */
    const uint8_t *hold;                   /* nodes the static solve keeps (the lab's, while it is solved in time) */
    bool  absorb_l, absorb_s0, absorb_s1;  /* the lab reaches D13 / D0 / D1: that small group is solved with it */
    uint8_t m_lrest[CKT_NODES];            /* D13's group less the pin itself: U5B's output and L (bc_lab_after) */
} bc_t;

/* The 328P's other port pins (Phase 3b, D49): each a node with its driver and protection diodes, so that a
 * probe on any header pin measures the pin. Their drives are set from the emulator only while the meter
 * measures (bc_set_gpio); otherwise they stay in high impedance, which changes nothing in the rest of the board. */
typedef struct { const char *pad; uint8_t port, bit; } bc_gpio_t;      /* port 0 B, 1 C, 2 D */
extern const bc_gpio_t BC_GPIO[BC_NGPIO];
void bc_set_gpio(bc_t *b, int i, bc_drive_t d);

/* Phase 4: the lab's side. bc_lab_reset forgets the lab's nodes and elements; bc_lab_mask adds to the lab's mask
 * the board's small groups it reaches (and marks them absorbed); bc_lab_drive sets a pin's drive without a solve
 * (which: 'K' PB5, '0' PD0, '1' PD1, '3' the 16U2's TXD1, 'G' a port pin of BC_GPIO, index gpio), returning true
 * when it changed; bc_pin_driver gives the element index of a pin's driver (the switch to its supply; the
 * switch to ground follows it); bc_refresh reads the results again (the LEDs) after a lab solve; bc_lab_after solves
 * what hangs on D13 behind U5B (L and its resistor) once the lab has given D13 its voltage. */
void bc_lab_reset(bc_t *b);
void bc_lab_mask(bc_t *b, uint8_t *mask);
bool bc_lab_drive(bc_t *b, char which, int gpio, bc_drive_t d);
void bc_lab_after(bc_t *b);
int  bc_pin_driver(const bc_t *b, char which, int gpio);
bc_drive_t bc_drive_of(const bc_t *b, char which, int gpio);
void bc_refresh(bc_t *b);

void bc_init(bc_t *b);
void bc_set_present(bc_t *b, bc_part_t p, bool present);   /* then bc_solve_static() */
void bc_solve_static(bc_t *b);                              /* the rails and the slow nodes, then the caches */

/* pin changes; each returns quickly from the caches */
void bc_set_pin(bc_t *b, int which, bc_drive_t d);          /* which: 'D' PD7, 'T' PD5, 'R' PD4, '3' PD3, 'K' PB5, '0' PD0, '1' PD1 */
void bc_set_button(bc_t *b, bool pressed);

/* the RESET node in time: advance by dt seconds (returns true while it is still changing) */
bool bc_reset_step(bc_t *b, double dt);

/* A multimeter between two nodes (red, black), as part of the circuit (D49). The meter is a typical handheld
 * 3 1/2-digit instrument, specified here, not a particular model:
 *   volts:      10 MOhm input; reads V(red) - V(black)
 *   ohms:       a 1.0 V source behind a reference resistor equal to the range (200 Ohm to 20 MOhm), the reading
 *               V/I on the lowest range that holds it; over 20 MOhm reads OL. Measured in circuit, as a real
 *               meter measures: parallel paths and junctions count, and a powered board gives nonsense.
 *   diode:      3.0 V behind 2.2 kOhm (about 1 mA); reads the voltage, OL above 2.0 V
 *   continuity: the 200 Ohm range; sounds below 50 Ohm
 * The board's own state (supplies, pin drives, the RESET node in a pulse) is left exactly as it was. */
typedef enum { BC_METER_VOLTS = 0, BC_METER_OHMS, BC_METER_DIODE, BC_METER_CONTINUITY } bc_meter_mode_t;
typedef struct {
    double value;      /* volts or ohms, as displayed before rounding */
    double amps;       /* the current the meter drives into red (0 for volts beyond its 10 MOhm) */
    double range;      /* ohms: the range used */
    int    over;       /* 1: OL */
    int    beep;       /* continuity */
    int    ok;         /* 0: the solve did not converge */
} bc_reading_t;
bc_reading_t bc_meter(bc_t *b, bc_meter_mode_t mode, int red, int black);

#endif
