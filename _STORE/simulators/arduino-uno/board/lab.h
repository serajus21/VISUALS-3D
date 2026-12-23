/*
 * lab.h — the Circuit Lab (Phase 4): a breadboard beside the Uno, parts plugged into it, wires to the Uno's header
 * sockets, a multimeter and a bench supply. Its parts are elements of the same circuit as the board
 * (board_circuit.c), solved by circuit/circuit.c, so a pin's voltage and current come out of one solution with
 * the chip's own driver in it (D53).
 *
 * The page describes the lab as text, one part per line (lab_load); holes are numbers:
 *   breadboard hole:   column * 16 + row, rows 0-4 = a-e, 5-9 = f-j, 10-13 = the four rails, top to bottom
 *   header socket:     4096 + k, k from LAB_SOCKET below (POWER 1-8, IOH 1-10, IOL 1-8, AD 1-6)
 * Lines:
 *   board 830 | board 400                           which breadboard (BusBoard BB830 or BB400)
 *   R a b ohms                                      resistor, Yageo CFR-25 (1/4 W)
 *   L anode cathode colour                          5 mm LED, Kingbright WP7113: 0 red ID, 1 green GD, 2 yellow YD,
 *                                                   3 blue QBC/D, 4 white QWC/D
 *   B leg1 leg2 leg3 leg4                           pushbutton, Omron B3F (legs 1-2 joined, 3-4 joined)
 *   P pin1 wiper pin3 ohms model                    model 0: Bourns PTV09 potentiometer; 1: Bourns 3362 trimmer
 *   C a b farads                                    ceramic capacitor, Vishay K series (X7R; C0G below 10 nF)
 *   E plus minus farads volts                       electrolytic capacitor, Nichicon UVR
 *   W a b metres                                    jumper wire, 22 AWG solid copper
 *   S plus minus volts amps on                      bench supply (constant voltage, current limit)
 *   M red black mode                                multimeter: 0 V, 1 mA, 2 A, 3 ohms, 4 diode, 5 continuity
 * Phase 5a (legs always in the package's own pin order):
 *   G pin1 pin2 pin3 pin4 type                      RGB LED, 1 red, 2 common, 3 blue, 4 green: 0 Kingbright
 *                                                   WP154A4SUREQBFZGC (common cathode), 1 WP154A4SEJ3VBDZGC/CA (anode)
 *   D anode cathode type                            diode: 0 1N4148, 1 1N4007, 2 1N5231B (Zener, 5.1 V)
 *   Q pin1 pin2 pin3 type                           BJT: 0 BC547B (C B E), 1 P2N2222A (C B E), 2 2N3906 (E B C)
 *   F pin1 pin2 pin3 type                           MOSFET: 0 2N7000 (S G D), 1 IRLZ44N (G D S)
 *   Z plus minus type                               buzzer: 0 CEM-1205-IC (active), 1 CEM-1206S (passive)
 *   N a b                                           NTC thermistor, Vishay NTCLE100E3103 (10 kOhm at 25 °C)
 *   K pin1 pin2 pin3                                LM35 temperature sensor (+VS, VOUT, GND)
 *   Y coil1 coil2 com no nc                         relay, Songle SRD-05VDC-SL-C
 * Phase 5b (parts that keep time; legs in the package's or connector's own order):
 *   J gnd vplus signal                              servo, TowerPro SG90 (its lead: brown, red, orange)
 *   U vcc trig echo gnd                             ultrasonic ranger HC-SR04
 *   I vcc out gnd                                   PIR motion module HC-SR501
 *   O gnd dq vdd                                    temperature sensor DS18B20 (TO-92)
 *   H vdd data nc gnd type                          humidity sensor: 0 DHT11, 1 DHT22 (AM2302)
 *   A a c b sw1 sw2                                 rotary encoder, Bourns PEC11R-4220F-S0024
 *   V pin1 ... pin16 type                           motor driver: 0 L293D (DIP-16), 1 L298 (Multiwatt15: pins 1-15)
 *   u pin1 ... pin16                                Darlington array ULN2003A (DIP-16)
 *   m a b                                           DC motor, Mabuchi FA-130RA-18100
 *   p red orange yellow pink blue                   stepper motor 28BYJ-48
 * Parts are numbered in the order of their lines; the page keeps the same order to read the reports.
 *
 * Freestanding C, like the rest of the board.
 */
#ifndef LAB_H
#define LAB_H
#include "board_circuit.h"

#define LAB_MAX_PARTS  64
#define LAB_MAX_NAMES  200
#define LAB_SOCKETS    32
#define LAB_HOLE_SOCKET 4096
#define LAB_NPINS      20               /* D0-D13, A0-A5 */
#define LAB_CACHE      64

typedef enum { LP_NONE = 0, LP_RES, LP_LED, LP_BUTTON, LP_POT, LP_CER, LP_ELEC, LP_WIRE, LP_PSU, LP_METER,
               LP_RGB, LP_DIODE, LP_BJT, LP_MOS, LP_BUZZ, LP_NTC, LP_LM35, LP_RELAY,
               LP_SERVO, LP_SONAR, LP_PIR, LP_DS18B20, LP_DHT, LP_ENCODER, LP_HBRIDGE, LP_ULN, LP_MOTOR, LP_STEPPER } lab_kind_t;
typedef enum { LM_VOLTS = 0, LM_MA, LM_AMPS, LM_OHMS, LM_DIODE, LM_CONT } lab_meter_t;

/* warning flags in a part's report */
enum {
    LF_OVER_CURRENT = 1,      /* above the part's continuous current rating */
    LF_OVER_PEAK    = 2,      /* above its peak current rating */
    LF_OVER_POWER   = 4,      /* above its power rating */
    LF_REVERSE      = 8,      /* reverse voltage beyond its rating (LED), or a reversed electrolytic */
    LF_OVER_VOLTAGE = 16,     /* above its voltage rating */
    LF_CC           = 32,     /* the supply is limiting its current */
    LF_LOW_SWITCH   = 64,     /* a button switching less than its rated minimum current (1 mA) */
    LF_OVERRANGE    = 128,    /* the meter reads OL */
    LF_BEEP         = 256,    /* continuity: the meter sounds */
    LF_CONTACT      = 512,    /* more than the breadboard contact's 2 A rating */
    LF_BREAKDOWN    = 1024,   /* Phase 5: a junction in breakdown (a transistor above VCEO, a MOSFET above VDSS) */
    LF_UNDER        = 2048,   /* below the part's operating voltage (buzzer, relay coil short of pull-in, LM35 supply) */
    LF_SELFHEAT     = 4096,   /* the thermistor's own heating would move its reading by more than 0.5 °C */
    LF_GATE         = 8192,   /* a MOSFET's gate or a BJT's emitter-base junction beyond its rating */
};

/* Phase 5b: what a part that keeps time remembers (board/lab5b.c) */
typedef struct {
    uint64_t at;                  /* its next event, UINT64_MAX if none */
    uint64_t t_edge[4];           /* when each sensed input last changed */
    bool     in[4];               /* each sensed input's logic level */
    double   set[10];             /* settings from the page, by key (lab_set): distance, humidity, delay, ... */
    double   x1, x2;              /* servo: the last pulse's width and the width that set the target */
    uint32_t state, count, step;
    double   a, b, c;             /* servo: angle, target, speed; motor: omega; stepper: shaft angle */
    uint64_t t0, t1;
    /* a queue of output changes: at time q_t[i], output q_o[i] takes level q_v[i] */
    uint64_t q_t[96];
    uint8_t  q_o[96], q_v[96];
    int      q_n, q_i;
    uint8_t  out;                 /* the outputs' present levels, one bit each */
    uint8_t  buf[16];             /* DS18B20: scratchpad and ROM work; DHT: the five bytes */
    uint8_t  rom[8];
    uint64_t bits;                /* DS18B20: bits to send, LSB first */
    int      nbits, rx, rxn;
    uint8_t  eeprom[3];
} lab_dev_t;

typedef struct {
    uint8_t  kind, colour, model, mode;
    int16_t  hole[16];
    int      node[16];            /* circuit nodes of the holes */
    double   value, volts, amps;  /* ohms, farads, metres; rated or set volts; set amps */
    double   pos;                 /* potentiometer: 0 (fully anticlockwise) to 1 */
    bool     on;                  /* supply output on */
    bool     want;                /* button: held by the user */
    bool     closed;              /* button: its contact now (bounce included) */
    uint32_t presses;
    int      el[48];              /* its elements; el[0] carries the current reported */
    int      inner[16];
    ckt_psu_t psu;
    ckt_ldo_t ldo;                /* Phase 5: the LM35's output, its target set by the temperature */
    double   temp;                /* Phase 5: the part's temperature, °C (thermistor, LM35) */
    /* Phase 5: four more values per part, averaged in time like the others (see lab_report) */
    double   x_now[4], x_sum[4];
    /* Phase 5: buzzers: rising crossings of the drive, the time spent sounding; relays: the contacts */
    uint32_t crossings;
    uint64_t t_first, t_last;
    bool     low;
    double   on_sum, on_v_sum, peak_x;
    bool     energised;           /* relay: the armature is pulled in */
    uint64_t relay_at;            /* relay: when the armature arrives, if it is moving (UINT64_MAX: at rest) */
    lab_dev_t d;                  /* Phase 5b: the state of a part that keeps time (lab5b.c) */
    /* time sums since the page last read them */
    double   si, sv, sp, peak_i, peak_v, min_v;
    double   now_i, now_v, now_p;
    uint32_t flags;
    double   reading;             /* meter: ohms, diode, continuity readings (one-off solves) */
} lab_part_t;

typedef struct {
    int     n;                     /* parts */
    lab_part_t p[LAB_MAX_PARTS];
    int     board;                 /* 830 or 400 */
    bool    loaded;
    /* the circuit */
    int     nodes_lab, elems_lab;  /* counts in the board's circuit after the lab was added */
    char    names[LAB_MAX_NAMES][12];
    uint8_t mask[CKT_NODES];       /* nodes the lab solve works on */
    uint8_t hold[CKT_NODES];       /* nodes the board's static solve keeps as they are (the lab's, when it has time) */
    int     mnodes[CKT_NODES], nm; /* the mask's nodes, listed */
    bool    dynamic;               /* it has capacitors: it is solved in time */
    bool    touches[LAB_NPINS];    /* which Arduino pins are wired into it */
    bool    touch_aref;
    /* time */
    uint64_t t_acc;                /* the last accepted time point, cycles */
    uint64_t t_sum;                /* the time sums run from here */
    uint64_t t_acc_sum;            /* and have been carried up to here */
    uint64_t next_step;            /* next time step, or UINT64_MAX */
    double   dt;                   /* seconds */
    uint64_t next_bounce;          /* next contact change of a bouncing button */
    /* bounce schedules */
    uint64_t bounce_at[LAB_MAX_PARTS][12];
    uint8_t  bounce_lv[LAB_MAX_PARTS][12];
    uint8_t  bounce_n[LAB_MAX_PARTS], bounce_k[LAB_MAX_PARTS];
    uint32_t rng;
    /* DC answers kept by the drive of the pins (when the lab has no time) */
    uint64_t ckey[LAB_CACHE];
    bool     cok[LAB_CACHE];
    double   cv[LAB_CACHE][CKT_NODES / 2];
    int      cnext;
    /* the pins' currents */
    double   pin_si[LAB_NPINS], pin_peak[LAB_NPINS], pin_now[LAB_NPINS];
    uint32_t solves, steps, unconverged;
    uint64_t t_now;                /* Phase 5: the time of the solve being looked at */
    bool     dev_dirty;            /* Phase 5b: a part changed one of its outputs: solve again at the same time */
    double   hmax;                 /* Phase 5b: the longest time step allowed now (a motor accelerating) */
} lab_t;

extern const char *const LAB_SOCKET[LAB_SOCKETS];   /* the net of each header socket ("" for the unconnected one) */
typedef struct { uint8_t port, bit; char which; int8_t gpio; const char *net; } lab_pin_t;
extern const lab_pin_t LAB_PIN[LAB_NPINS];          /* D0-D13, A0-A5: the chip's port and bit, the board's driver */

void   lab_init(lab_t *L);
/* Replace the lab by the description (see above); returns the number of parts, or -1 when a line is wrong.
 * The board's circuit is rebuilt with the lab's elements (bc_solve_static follows, by the caller). */
int    lab_load(lab_t *L, bc_t *b, const char *text, uint32_t len);
void   lab_clear(lab_t *L, bc_t *b);

/* the page's controls; each takes effect at `now` through lab_event */
void   lab_button(lab_t *L, int part, bool pressed, uint64_t now);
void   lab_pot(lab_t *L, int part, double pos);
void   lab_psu(lab_t *L, int part, double volts, double amps, bool on);
void   lab_temp(lab_t *L, int part, double celsius);   /* Phase 5: a thermistor's or LM35's temperature */
/* Phase 5b: a part's setting from the page: LAB_SET_TEMP (°C), DISTANCE (m), HUMIDITY (%RH), MOTION (0/1),
   DELAY (s), TURN (detents to turn, + clockwise), PRESS (0/1), HOLD (0/1: hold the motor's shaft), RETRIGGER (0/1) */
enum { LAB_SET_TEMP = 0, LAB_SET_DISTANCE, LAB_SET_HUMIDITY, LAB_SET_MOTION, LAB_SET_DELAY, LAB_SET_TURN, LAB_SET_PRESS,
       LAB_SET_HOLD, LAB_SET_RETRIGGER };
void   lab_set(lab_t *L, bc_t *b, int part, int key, double value);

/* Solving. lab_event: something changed at `now` (a pin's drive, a control, the board's rails): the lab is
 * carried in time up to `now` as it was, then solved as it is. lab_tick: a scheduled time step or bounce. Both
 * return true when the voltage of a pin wired into the lab moved (the chip must look again). */
void   lab_advance(lab_t *L, bc_t *b, uint64_t now);
bool   lab_event(lab_t *L, bc_t *b, uint64_t now);
bool   lab_tick(lab_t *L, bc_t *b, uint64_t now);
uint64_t lab_next(const lab_t *L);
uint64_t lab_dev_next(const lab_t *L);   /* Phase 5b: the earliest of the parts' own timers alone */

/* the pin drives, from the chip */
void   lab_set_drive(lab_t *L, bc_t *b, int pin, bc_drive_t d);
double lab_pin_volts(const lab_t *L, const bc_t *b, int pin);
int    lab_pin_of(int port, int bit);                 /* -1 when not one of D0-D13, A0-A5 */

/* Reports for the page: per part LAB_STRIDE doubles (average current, peak current, average voltage, average power,
 * flags, reading, present current, present voltage, then four values of its own: see lab.c, lab_report), then per
 * pin 3 (average, peak, present current); the sums restart. */
#define LAB_STRIDE 12
uint32_t lab_report(lab_t *L, bc_t *b, uint64_t now, double *out, uint32_t max);

#endif
