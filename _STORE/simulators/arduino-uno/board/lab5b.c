/*
 * lab5b.c — Phase 5b: the Circuit Lab's parts that keep time (D69-D78). Included by lab.c, whose statics it uses.
 *
 * Such a part is still made of the solver's elements (its supply current, its outputs as switches or tabulated
 * drivers), but what its outputs do is decided here, by the part's own rules: the edges and levels it senses after
 * every solve (dev_sense, called from present_values), and the moments it chose for itself (dev_due, when the lab's
 * clock reaches d.at). When a part changes one of its outputs it sets L->dev_dirty, and the lab solves again at the
 * same moment (lab_event), so that the chip reads the new level at once.
 *
 * Times are in the chip's clock cycles (16 MHz): US(x) is x microseconds.
 */

#define US(x) ((uint64_t)((x) * 16.0 + 0.5))
#define DEV_NONE UINT64_MAX

/* ---- the parts' values, from their data sheets ---------------------------------------------------------------- */

/* SG90 [P-399]: 4.8 V; 0.1 s/60° at 4.8 V; dead band 10 µs; about 180° of travel. The two versions of TowerPro's
   sheet disagree on the pulse widths (1.0-2.0 ms, and 0.5-2.4 ms for the ends): the second is taken, as the one the
   servo's real travel and Arduino's Servo library (544-2400 µs) agree with (SPEC 8.51). Not given: the current
   (ASSUMED 220 mA moving, 6 mA at rest, both scaled with the supply), the input's load (ASSUMED 100 kOhm), its
   threshold (ASSUMED 1.5 V, between 1.4 and 1.6 V), and the speed's dependence on the supply (ASSUMED in proportion). */
#define SG_PW0      500e-6
#define SG_PW180    2400e-6
#define SG_DEAD     10e-6
#define SG_RATE     600.0           /* degrees per second at 4.8 V */
#define SG_R_MOVE   (4.8 / 0.220)
#define SG_R_HOLD   (4.8 / 0.006)

/* HC-SR04 [P-400]: 5 V, 15 mA; trigger at least 10 µs high; eight 40 kHz cycles, then the echo, high for the
   sound's flight there and back; 2 cm to 4 m. The speed of sound is not the guide's round 340 m/s but
   331.3 sqrt(1 + T/273.15) m/s at the part's temperature (default 20 °C, 343.2 m/s). ASSUMED: the echo rises 200 µs
   after the trigger falls (the eight cycles); with nothing in range it stays high 38 ms; nearer than 2 cm reads as 2
   cm; the echo output is a 5 V driver of 50 Ohm; the trigger input 100 kOhm; it needs 4.5 V. */
#define SR_I        0.015
#define SR_BURST    200e-6
#define SR_TIMEOUT  38e-3
#define SR_R_OUT    50.0

/* HC-SR501 [P-402, P-403]: 5-20 V; output 3.3 V high on motion; delay adjustable (the guide: 3 s to 5 min); after
   the delay the output stays low and blind for about 3 s; repeatable (H) or single (L) trigger; it needs up to 30 s
   or more to settle after power-up. The guide prints "65mA" for its consumption: read as 65 µA (SPEC 8.52).
   ASSUMED: 30 s of warming up, silent; the output a 100 Ohm driver from its own 3.3 V regulator (1 V dropout); it
   works from 4.5 V. */
#define PIR_I       65e-6
#define PIR_WARM    30.0
#define PIR_BLOCK   3.0
#define PIR_R_OUT   100.0

/* DS18B20 [P-404]: 1-Wire. Reset: the master low at least 480 µs; the DS18B20 waits 15-60 µs, then pulls the line
   low 60-240 µs (presence). It samples a write slot 15-60 µs after the master's falling edge (typically 30 µs,
   Fig. 14); in a read slot its 0 is valid for 15 µs. Conversion 93.75 / 187.5 / 375 / 750 ms at 9-12 bits (maximum
   values: taken as the time). Sinks 4 mA at 0.4 V (100 Ohm here). Standby 750 nA, active 1 mA. Power-up register
   85 °C (0550h); scratchpad bytes 5 and 7 FFh and 10h. ASSUMED: presence after 30 µs for 120 µs; a 0 held for 30 µs;
   the line's threshold 1.5 V (VIL 0.8 V max., VIH 2.2 V min.); the factory TH, TL and configuration 4Bh, 46h, 7Fh;
   byte 6 0Ch; the serial number made up per part (family 28h; CRC as the sheet's polynomial). Parasite power is not
   modelled: with VDD under 3 V it does not answer (SPEC 8.53). ASSUMED as well: a low of 400 µs or more is taken as
   a reset. The sheet gives only the master's minimum, 480 µs; OneWire's own reset, delayMicroseconds(480), lasts
   479 µs on a 16 MHz Uno (1915 turns of a 4-cycle loop and the call), so a part must accept a little less. */
#define DS_RST_MIN  400e-6
#define DS_SAMPLE   30e-6
#define DS_HOLD     30e-6
#define DS_PD_WAIT  30e-6
#define DS_PD_LOW   120e-6
#define DS_R_ON     100.0

/* DHT11 [P-405] and DHT22 [P-406]: the host pulls DATA low at least 18 ms (DHT11) or 1 ms (DHT22), then releases it;
   the sensor answers after 20-40 µs: low 80 µs, high 80 µs, then 40 bits, each low 50 µs and high 26-28 µs (0) or
   70 µs (1), the most significant bit first, then low 50 µs. Not more often than every 1 s (DHT11) or 2 s (DHT22).
   DHT11: 20-90 %RH, 0-50 °C, whole units; DHT22: 0-100 %RH, -40 to 80 °C, tenths. The DHT22's sheet describes its
   data as the DHT11's; its true format (humidity x 10 and temperature x 10 as 16-bit values, the top bit for a
   negative temperature) is the one the DHT library decodes (SPEC 8.54). ASSUMED: the answer after 30 µs, a 1 bit
   high 70 µs, a 0 bit 27 µs; 100 Ohm; standby 150 µA (DHT11) and 50 µA (DHT22); no answer within 1 s of power-up;
   asked sooner than its period, it sends its last reading again. */
#define DHT_R_ON    100.0

/* PEC11R-4220F-S0024 [P-407]: 24 pulses and 24 detents per turn; at a detent both contacts open; clockwise, A closes
   first (the Quadrature Output Table); contact bounce 2.0 ms max. at 15 RPM; 10 mA at 5 V; insulation 100 MOhm; the
   push switch 100 mOhm. ASSUMED: the contacts 100 mOhm too; a turn of one detent takes 20 ms (75 RPM), its four
   changes 5 ms apart, each followed by 1-3 bounces within 2 ms from a fixed sequence. */
#define EN_DETENT   20e-3
#define EN_R_ON     0.1
#define EN_R_OFF    100e6

/* L293D [P-408] and L298 [P-409]: each output a source and a sink, the drop of each tabulated against its current.
   L298 (typical): source 1.35 V at 1 A, 2.0 V at 2 A; sink 1.2 V at 1 A, 1.7 V at 2 A; inputs and enables low
   below 1.5 V, high above 2.3 V; VS quiescent 13 mA (inputs low) to 50 mA (high), 4 mA disabled; VSS 24 to 7 mA;
   no clamp diodes (the sheet asks for external ones). L293D (typical): VOH = VCC2 - 1.4 V and VOL = 1.2 V at
   0.6 A; output clamps 1.3 V at 0.6 A; the same input levels; ICC1 13 to 35 mA, ICC2 14 to 2 mA (outputs high to
   low), 8 and 2 mA disabled. Each drop is a junction and a resistance through the sheet's points: for the L298 the
   two points fix both; for the L293D the split of its one point is ASSUMED (source: two junctions and 0.5 Ohm;
   sink: one and 0.5 Ohm; clamps: n 1.5 and 0.5 Ohm). ASSUMED: the inputs switch with the sheet's limits as
   hysteresis; input loads 167 kOhm (L298, 30 µA) and 25 MOhm (L293D); quiescent currents in between their stated
   states in proportion to the inputs high; the outputs off with the logic supply under 4.5 V. */

/* ULN2003A [P-410]: per channel 2.7 kOhm into a Darlington, 7.2 kOhm and 3 kOhm from each base to its emitter
   (Figure 7-2), a clamp diode to COM (1.7 V typ. at 350 mA). The two transistors are ASSUMED to be the P2N2222A as
   fitted in Phase 5a (lab.c, BJT[1]), without its series resistances; the result is checked against the sheet's
   VCE(sat) and II(on) (T51). Clamp: n 2, 1 Ohm (ASSUMED split). */

/* FA-130RA-18100 [P-411], Mabuchi's table at 3 V: no load 12 300 r/min, 0.15 A; maximum efficiency 9710 r/min,
   0.56 A, 0.74 mN m; stall 3.53 mN m, 2.10 A. The three points lie on straight lines, so: R = 3 V / 2.10 A;
   back-EMF ke = (3 - 0.15 R) / 1288 rad/s; torque (kt) from the stall and the no-load current, which stands for the
   friction. The inertia is not given: ASSUMED so that the mechanical time constant is 20 ms; no inductance. */
#define MO_R    (3.0 / 2.10)
#define MO_KE   ((3.0 - 0.15 * MO_R) / (12300.0 * 6.283185307179586 / 60.0))
#define MO_KT   (3.53e-3 / (2.10 - 0.15))
#define MO_I0   0.15
#define MO_J    (0.020 * MO_KT * MO_KE / MO_R)

/* 28BYJ-48 [P-412]: 5 V, four phases of 50 Ohm, gear 1:64, stride angle 5.625°/64 (a half-step), in-traction (from
   rest) above 600 Hz, out-traction above 1000 Hz. ASSUMED: a coil counts as energised above 30 mA; steps arriving
   faster than 1000 per second are missed, and from rest (no step for 50 ms) faster than 600; no inductance. The
   rotor follows a step of one or two half-steps; a change of three or more is lost. Where the rotor rests before the
   first field holds it is not known: that first field lines it up and is not counted. A pattern of coils acts only
   once it has lasted 100 µs (a sketch switches the four lines one after another). */
#define ST_R        50.0
#define ST_I_ON     0.030
#define ST_OUT_HZ   1000.0
#define ST_IN_HZ    600.0
#define ST_SETTLE   100e-6          /* ASSUMED: a pattern of coils must last this long to act */

/* ---- shared ---------------------------------------------------------------------------------------------------- */

static double tab_v(const double *I, const double *V, int n, double i) { (void)I; (void)V; (void)n; return i; }
/* a drop table built from V(I) = n Vt ln(I / Is + 1) + I R at fixed currents */
typedef struct { double v[12], i[12]; ckt_tab_t t; } drop_tab_t;
static void drop_make(drop_tab_t *d, double is, double n, double r) {
    static const double I[12] = { 0, 1e-4, 1e-3, 0.01, 0.05, 0.1, 0.25, 0.5, 1.0, 1.5, 2.0, 3.0 };
    for (int k = 0; k < 12; k++) { d->i[k] = I[k]; d->v[k] = k ? n * CKT_VT * c_log(I[k] / is + 1) + I[k] * r : 0; }
    d->t.n = 12; d->t.v = d->v; d->t.i = d->i; d->t.rrev = 1e9;
}
static drop_tab_t L298_SRC, L298_SNK, L293_SRC, L293_SNK, L293_CLAMP, ULN_CLAMP;
static bool TABS_MADE;
static void tabs_make(void) {
    if (TABS_MADE) return;
    TABS_MADE = true;
    /* L298: two points each fix the junction (n = 1) and the resistance */
    drop_make(&L298_SRC, 7.39e-13, 1.0, 0.632);
    drop_make(&L298_SNK, 7.39e-13, 1.0, 0.482);
    drop_make(&L293_SRC, 3.0e-10, 2.0, 0.5);
    drop_make(&L293_SNK, 3.7e-16, 1.0, 0.5);
    drop_make(&L293_CLAMP, 3.2e-12, 1.5, 0.5);
    drop_make(&ULN_CLAMP, 1.3e-12, 2.0, 1.0);
    (void)tab_v;
}

/* a pseudo-random sequence that repeats run for run (as D58's bounce) */
static uint32_t dev_rand(uint32_t *s) { *s = *s * 1103515245u + 12345u; return (*s >> 16) & 0x7fff; }

/* queue: output o to level v at time t (kept in time order by construction) */
static void q_push(lab_dev_t *d, uint64_t t, int o, int v) {
    if (d->q_n >= 96) return;
    d->q_t[d->q_n] = t; d->q_o[d->q_n] = (uint8_t)o; d->q_v[d->q_n] = (uint8_t)v; d->q_n++;
}
static void q_clear(lab_dev_t *d) { d->q_n = d->q_i = 0; }
static uint64_t q_next(const lab_dev_t *d) { return d->q_i < d->q_n ? d->q_t[d->q_i] : DEV_NONE; }

static uint8_t crc8(const uint8_t *p, int n) {             /* the DS18B20's CRC: X^8 + X^5 + X^4 + 1 (Fig. 11) */
    uint8_t c = 0;
    for (int k = 0; k < n; k++) {
        uint8_t x = p[k];
        for (int b = 0; b < 8; b++) { uint8_t mix = (c ^ x) & 1; c >>= 1; if (mix) c ^= 0x8C; x >>= 1; }
    }
    return c;
}

/* ---- building the elements ------------------------------------------------------------------------------------- */

static int dev_holes(const lab_part_t *p) {
    switch (p->kind) {
    case LP_SERVO: case LP_PIR: case LP_DS18B20: return 3;
    case LP_SONAR: case LP_DHT: return 4;
    case LP_ENCODER: case LP_STEPPER: return 5;
    case LP_HBRIDGE: return p->model ? 15 : 16;
    case LP_ULN: return 16;
    case LP_MOTOR: return 2;
    default: return 0;
    }
}
static bool dev_kind(int kind) { return kind >= LP_SERVO && kind <= LP_STEPPER; }

/* each part's elements; `add` adds an element that the lab's own lists own (lab.c) */
static bool dev_build(lab_t *L, bc_t *b, int i, int *used) {
    ckt_t *k = &b->ckt;
    lab_part_t *p = &L->p[i];
    lab_dev_t *d = &p->d;
    int *n = p->node;
    tabs_make();
    d->at = DEV_NONE;
    switch (p->kind) {
    case LP_SERVO:                                       /* gnd, V+, signal */
        p->el[0] = add(b, CK_R, n[1], n[0], SG_R_HOLD + 2 * R_CONTACT, 0, 0);
        p->el[1] = add(b, CK_R, n[2], n[0], 100e3, 0, 0);
        d->a = d->b = 90.0;                               /* it rests where it was left: the middle (ASSUMED) */
        break;
    case LP_SONAR:                                       /* vcc, trig, echo, gnd */
        p->el[0] = add(b, CK_R, n[0], n[3], 5.0 / SR_I + 2 * R_CONTACT, 0, 0);
        p->el[1] = add(b, CK_R, n[1], n[3], 100e3, 0, 0);
        p->el[2] = add(b, CK_SW, n[0], n[2], SR_R_OUT + 2 * R_CONTACT, 1e9, 0);
        p->el[3] = add(b, CK_SW, n[2], n[3], SR_R_OUT + 2 * R_CONTACT, 1e9, 0);
        k->e[p->el[2]].on = 0; k->e[p->el[3]].on = 1;
        if (d->set[LAB_SET_DISTANCE] <= 0) d->set[LAB_SET_DISTANCE] = 1.0;
        p->temp = 20.0;
        break;
    case LP_PIR: {                                       /* vcc, out, gnd */
        p->inner[0] = ckt_node(k, name_for(L, used, 'I', i, -1));
        p->ldo.vnom = 3.3; p->ldo.vdo = 1.0; p->ldo.rout = 0.1; p->ldo.iq = 0;
        p->el[0] = add(b, CK_R, n[0], n[2], 5.0 / PIR_I + 2 * R_CONTACT, 0, 0);
        p->el[1] = ckt_add5(k, CK_LDO, n[0], p->inner[0], n[2], 0, 0, &p->ldo, 0);
        p->el[2] = add(b, CK_SW, p->inner[0], n[1], PIR_R_OUT + R_CONTACT, 1e9, 0);
        p->el[3] = add(b, CK_SW, n[1], n[2], PIR_R_OUT + R_CONTACT, 1e9, 0);
        k->e[p->el[2]].on = 0; k->e[p->el[3]].on = 1;
        if (d->set[LAB_SET_DELAY] <= 0) d->set[LAB_SET_DELAY] = 5.0;
        d->set[LAB_SET_RETRIGGER] = 1;
        d->state = 0; d->t0 = DEV_NONE;
        break;
    }
    case LP_DS18B20: {                                   /* gnd, dq, vdd */
        p->el[0] = add(b, CK_R, n[2], n[0], 5.0 / 750e-9, 0, 0);
        p->el[1] = add(b, CK_SW, n[1], n[0], DS_R_ON + 2 * R_CONTACT, 1e9, 0);
        k->e[p->el[1]].on = 0;
        /* the ROM: family 28h, a serial number of this lab's own making, its CRC */
        uint8_t ser[6] = { (uint8_t)(0xA1 + i), 0xB2, 0xC3, 0x5E, 0x00, 0x00 };
        d->rom[0] = 0x28;
        for (int q = 0; q < 6; q++) d->rom[1 + q] = ser[q];
        d->rom[7] = crc8(d->rom, 7);
        d->eeprom[0] = 0x4B; d->eeprom[1] = 0x46; d->eeprom[2] = 0x7F;
        d->buf[0] = 0x50; d->buf[1] = 0x05; d->buf[2] = d->eeprom[0]; d->buf[3] = d->eeprom[1]; d->buf[4] = d->eeprom[2];
        d->buf[5] = 0xFF; d->buf[6] = 0x0C; d->buf[7] = 0x10; d->buf[8] = crc8(d->buf, 8);
        d->in[0] = true;
        break;
    }
    case LP_DHT:                                         /* vdd, data, nc, gnd */
        p->el[0] = add(b, CK_R, n[0], n[3], 5.0 / (p->model ? 50e-6 : 150e-6), 0, 0);
        p->el[1] = add(b, CK_SW, n[1], n[3], DHT_R_ON + 2 * R_CONTACT, 1e9, 0);
        k->e[p->el[1]].on = 0;
        if (d->set[LAB_SET_HUMIDITY] <= 0) d->set[LAB_SET_HUMIDITY] = 50.0;
        d->in[0] = true; d->t1 = DEV_NONE;
        break;
    case LP_ENCODER:                                     /* a, c, b, switch, switch */
        p->el[0] = add(b, CK_SW, n[0], n[1], EN_R_ON + 2 * R_CONTACT, EN_R_OFF, 0);
        p->el[1] = add(b, CK_SW, n[2], n[1], EN_R_ON + 2 * R_CONTACT, EN_R_OFF, 0);
        p->el[2] = add(b, CK_SW, n[3], n[4], 0.1 + 2 * R_CONTACT, EN_R_OFF, 0);
        k->e[p->el[0]].on = k->e[p->el[1]].on = k->e[p->el[2]].on = 0;
        d->step = 0x5EED;
        break;
    case LP_HBRIDGE: {
        /* channels: input pin, enable pin, output pin, sink reference pin; supplies: high, logic, ground (indices) */
        static const int8_t L293[4][4] = { { 1, 0, 2, 3 }, { 6, 0, 5, 3 }, { 9, 8, 10, 11 }, { 14, 8, 13, 11 } };
        static const int8_t L298[4][4] = { { 4, 5, 1, 0 }, { 6, 5, 2, 0 }, { 9, 10, 12, 14 }, { 11, 10, 13, 14 } };
        const int8_t (*ch)[4] = p->model ? L298 : L293;
        int vs = p->model ? n[3] : n[7], vl = p->model ? n[8] : n[15], gnd = p->model ? n[7] : n[3];
        const ckt_tab_t *src = p->model ? &L298_SRC.t : &L293_SRC.t, *snk = p->model ? &L298_SNK.t : &L293_SNK.t;
        int e = 0;
        for (int c = 0; c < 4; c++) {
            p->el[e++] = ckt_add(k, CK_TAB, vs, n[ch[c][2]], 0, 0, src, 0);          /* 4c: source, 4c+1: sink */
            p->el[e++] = ckt_add(k, CK_TAB, n[ch[c][2]], n[ch[c][3]], 0, 0, snk, 0);
            p->el[e++] = add(b, CK_R, n[ch[c][0]], gnd, p->model ? 167e3 : 25e6, 0, 0);
            if (!p->model) { p->el[e++] = ckt_add(k, CK_TAB, n[ch[c][2]], vs, 0, 0, &L293_CLAMP.t, 0);
                             p->el[e++] = ckt_add(k, CK_TAB, gnd, n[ch[c][2]], 0, 0, &L293_CLAMP.t, 0); }
            else e += 2;
        }
        p->el[20] = add(b, CK_R, n[ch[0][1]], gnd, p->model ? 167e3 : 25e6, 0, 0);    /* the enables' loads */
        p->el[21] = add(b, CK_R, n[ch[2][1]], gnd, p->model ? 167e3 : 25e6, 0, 0);
        p->el[22] = add(b, CK_R, vs, gnd, 5.0 / 0.013, 0, 0);                         /* quiescent currents */
        p->el[23] = add(b, CK_R, vl, gnd, 5.0 / 0.024, 0, 0);
        if (!p->model) {                                 /* the L293D's four ground pins are one inside */
            p->el[24] = add(b, CK_R, n[3], n[4], 1e-3, 0, 0);
            p->el[25] = add(b, CK_R, n[3], n[11], 1e-3, 0, 0);
            p->el[26] = add(b, CK_R, n[3], n[12], 1e-3, 0, 0);
        }
        for (int c = 0; c < 4; c++) { k->e[p->el[5 * c]].present = false; k->e[p->el[5 * c + 1]].present = false; }
        break;
    }
    case LP_ULN: {
        static const ckt_bjt_t *Q = &BJT[1].m;
        int e = 0;
        for (int c = 0; c < 7; c++) {
            int in = n[c], out = n[15 - c], gnd = n[7], com = n[8];
            int b1 = p->inner[2 * c] = ckt_node(k, name_for(L, used, 'u', i, 2 * c));
            int b2 = p->inner[2 * c + 1] = ckt_node(k, name_for(L, used, 'u', i, 2 * c + 1));
            p->el[e++] = add(b, CK_R, in, b1, 2700 + R_CONTACT, 0, 0);
            p->el[e++] = add(b, CK_R, b1, b2, 7200, 0, 0);
            p->el[e++] = add(b, CK_R, b2, gnd, 3000 + R_CONTACT, 0, 0);
            p->el[e++] = ckt_add5(k, CK_BJT, out, b1, b2, 0, 0, Q, 0);
            p->el[e++] = ckt_add5(k, CK_BJT, out, b2, gnd, 0, 0, Q, 0);
            p->el[e++] = ckt_add(k, CK_TAB, out, com, 0, 0, &ULN_CLAMP.t, 0);
        }
        break;
    }
    case LP_MOTOR:
        p->el[0] = add(b, CK_V, n[0], n[1], 0, MO_R + 2 * R_CONTACT, 0);
        break;
    case LP_STEPPER:
        for (int c = 0; c < 4; c++) p->el[c] = add(b, CK_R, n[0], n[1 + c], ST_R + 2 * R_CONTACT, 0, 0);
        d->state = 8;                                    /* the rotor's electrical position, in half-steps (0-7); 8: not
                                                            yet known. ASSUMED: it rests where the first field to hold it
                                                            lines it up, and that first alignment is not counted */
        break;
    default: return false;
    }
    return true;
}

/* ---- the parts' rules ------------------------------------------------------------------------------------------ */

static bool level(bool prev, double v, double lo, double hi) { return prev ? v > lo : v > hi; }

static void sw_set(lab_t *L, bc_t *b, int el, bool on) {
    ckt_elem_t *e = &b->ckt.e[el];
    if (e->on != on) { e->on = on; L->dev_dirty = true; }
}
static void pres_set(lab_t *L, bc_t *b, int el, bool on) {
    ckt_elem_t *e = &b->ckt.e[el];
    if (e->present != on) { e->present = on; L->dev_dirty = true; }
}
static void r_set(lab_t *L, bc_t *b, int el, double r) {
    ckt_elem_t *e = &b->ckt.e[el];
    if (e->p != r) { e->p = r; L->dev_dirty = true; }
}

/* servo: the angle at time t, moving from d->a (at t0) towards d->b at d->c degrees per second */
static double servo_angle(const lab_dev_t *d, uint64_t t) {
    if (d->t0 == DEV_NONE || t <= d->t0) return d->a;
    double s = (double)(t - d->t0) / 16e6 * d->c, dist = d->b - d->a;
    return fabs_(dist) <= s ? d->b : d->a + (dist > 0 ? s : -s);
}

/* DS18B20: the bits to send next, LSB first */
static void ds_send(lab_dev_t *d, const uint8_t *bytes, int n) {
    d->nbits = 0; d->bits = 0;
    d->rx = 0; d->rxn = 0;
    for (int q = 0; q < n && q < 8; q++) d->bits |= (uint64_t)bytes[q] << (8 * q);
    d->nbits = 8 * (n < 8 ? n : 8);
}
enum { DS_IDLE, DS_ROMCMD, DS_FUNC, DS_RX, DS_TX, DS_SEARCH, DS_STATUS, DS_POWER };
static uint64_t ds_tconv(const lab_dev_t *d) { return US(93750.0 * (1 << ((d->buf[4] >> 5) & 3))); }
static void ds_convert(lab_part_t *p) {
    lab_dev_t *d = &p->d;
    int r = 9 + ((d->buf[4] >> 5) & 3);
    double t = p->temp < -55 ? -55 : p->temp > 125 ? 125 : p->temp;
    double q = t * (double)(1 << (r - 8));
    long raw = (long)(q < 0 ? q - 0.5 : q + 0.5) << (12 - r);
    d->buf[0] = (uint8_t)(raw & 0xFF); d->buf[1] = (uint8_t)((raw >> 8) & 0xFF);
    d->buf[8] = crc8(d->buf, 8);
}
/* a byte has arrived */
static void ds_byte(lab_t *L, lab_part_t *p, uint8_t x, uint64_t now) {
    lab_dev_t *d = &p->d;
    (void)L;
    switch (d->count) {                                    /* d->count: what the byte is for */
    case DS_ROMCMD:
        if (x == 0x33) { ds_send(d, d->rom, 8); d->state = DS_TX; d->count = DS_FUNC; }
        else if (x == 0xCC) { d->state = DS_RX; d->count = DS_FUNC; }
        else if (x == 0x55) { d->state = DS_RX; d->count = 100; d->rxn = 0; d->step = 0; }
        else if (x == 0xF0 || x == 0xEC) {
            int8_t th = (int8_t)d->buf[2], tl = (int8_t)d->buf[3];
            int16_t raw = (int16_t)(d->buf[0] | d->buf[1] << 8);
            bool alarm = (raw >> 4) >= th || (raw >> 4) <= tl;
            if (x == 0xEC && !alarm) { d->state = DS_IDLE; break; }
            d->state = DS_SEARCH; d->step = 0; d->rxn = 0;     /* rxn: the ROM bit; step: 0 bit, 1 its complement, 2 direction */
        } else d->state = DS_IDLE;
        break;
    case 100:                                              /* Match ROM: eight bytes, compared as they come */
        if (x != d->rom[d->rxn]) d->step = 1;
        if (++d->rxn < 8) { d->state = DS_RX; break; }
        if (!d->step) { d->state = DS_RX; d->count = DS_FUNC; } else d->state = DS_IDLE;
        break;
    case DS_FUNC:
        /* Convert T: the result goes into the scratchpad at once (what is read after the conversion is the same);
           read slots answer 0 until the conversion's time has passed */
        if (x == 0x44) { ds_convert(p); d->t1 = now + ds_tconv(d); d->state = DS_STATUS; d->count = 200; }
        else if (x == 0xBE) { d->state = DS_TX; d->count = 300; d->rxn = 0; ds_send(d, d->buf, 8); }
        else if (x == 0x4E) { d->state = DS_RX; d->count = 400; d->rxn = 0; }
        else if (x == 0x48) { for (int q = 0; q < 3; q++) d->eeprom[q] = d->buf[2 + q]; d->t1 = now + US(10000); d->state = DS_STATUS; d->count = 200; }
        else if (x == 0xB8) { for (int q = 0; q < 3; q++) d->buf[2 + q] = d->eeprom[q]; d->buf[8] = crc8(d->buf, 8); d->t1 = now; d->state = DS_STATUS; d->count = 200; }
        else if (x == 0xB4) { d->state = DS_POWER; }
        else d->state = DS_IDLE;
        break;
    case 400:                                              /* Write Scratchpad: TH, TL, configuration */
        if (d->rxn < 2) d->buf[2 + d->rxn] = x;
        else d->buf[4] = (uint8_t)(0x1F | (x & 0x60));
        d->buf[8] = crc8(d->buf, 8);
        if (++d->rxn < 3) d->state = DS_RX; else d->state = DS_IDLE;
        break;
    default: d->state = DS_IDLE;
    }
}

/* a falling edge that the master made (the part did not), at time t */
static void ds_fall(lab_t *L, bc_t *b, lab_part_t *p, uint64_t t) {
    lab_dev_t *d = &p->d;
    bool bit = true;                                       /* what the part answers in a read slot: 1 releases */
    switch (d->state) {
    case DS_RX: q_clear(d); q_push(d, t + US(DS_SAMPLE * 1e6), 9, 0); d->at = q_next(d); return;   /* sample */
    case DS_TX:
        bit = (d->bits >> d->rx) & 1;
        if (++d->rx >= d->nbits) {
            if (d->count == 300) {                         /* the scratchpad's last byte, the CRC */
                d->rxn++;
                if (d->rxn == 1) { ds_send(d, d->buf + 8, 1); d->count = 301; }
            } else if (d->count == 301) d->state = DS_IDLE;
            else if (d->count == DS_FUNC) d->state = DS_RX;      /* after Read ROM, a function command */
            else d->state = DS_IDLE;
        }
        break;
    case DS_SEARCH: {
        bool rb = (d->rom[d->rxn >> 3] >> (d->rxn & 7)) & 1;
        if (d->step == 0) { bit = rb; d->step = 1; }
        else if (d->step == 1) { bit = !rb; d->step = 2; }
        else { q_clear(d); q_push(d, t + US(DS_SAMPLE * 1e6), 9, 1); d->at = q_next(d); return; }   /* direction */
        break;
    }
    case DS_STATUS: bit = t >= d->t1; break;
    case DS_POWER: bit = true; break;                     /* powered from VDD: it answers 1 */
    default: return;
    }
    if (!bit) {                                            /* hold the line low through the read slot */
        sw_set(L, b, p->el[1], true); d->out = 1; d->t_edge[0] = 0;
        q_clear(d); q_push(d, t + US(DS_HOLD * 1e6), 0, 0); d->at = q_next(d);
    }
}

/* a sample due: kind 0 a data bit, kind 1 a search direction */
static void ds_sample(lab_t *L, lab_part_t *p, int kind, uint64_t now) {
    lab_dev_t *d = &p->d;
    bool v = d->in[0];
    if (kind == 1) {
        bool rb = (d->rom[d->rxn >> 3] >> (d->rxn & 7)) & 1;
        if (v != rb) { d->state = DS_IDLE; return; }    /* the master chose the other branch: this part drops out */
        d->step = 0;
        if (++d->rxn >= 64) { d->state = DS_RX; d->count = DS_FUNC; d->rx = d->rxn = 0; d->buf[15] = 0; }
        return;
    }
    d->buf[15] = (uint8_t)(d->buf[15] >> 1 | (v ? 0x80 : 0));
    if (++d->rx >= 8) { uint8_t x = d->buf[15]; d->rx = 0; d->buf[15] = 0; ds_byte(L, p, x, now); }
}

/* DHT: the answer, queued as the line's changes from t (output 0: 1 pulls low) */
static void dht_answer(lab_part_t *p, uint64_t t) {
    lab_dev_t *d = &p->d;
    double rh = d->set[LAB_SET_HUMIDITY], tc = p->temp;
    uint8_t x[5];
    if (!p->model) {                                       /* DHT11: whole units, within its range */
        rh = rh < 20 ? 20 : rh > 90 ? 90 : rh; tc = tc < 0 ? 0 : tc > 50 ? 50 : tc;
        x[0] = (uint8_t)(rh + 0.5); x[1] = 0; x[2] = (uint8_t)(tc + 0.5); x[3] = 0;
    } else {                                               /* DHT22: tenths, a sign bit */
        rh = rh < 0 ? 0 : rh > 100 ? 100 : rh; tc = tc < -40 ? -40 : tc > 80 ? 80 : tc;
        int h = (int)(rh * 10 + 0.5), tt = (int)(fabs_(tc) * 10 + 0.5);
        x[0] = (uint8_t)(h >> 8); x[1] = (uint8_t)h; x[2] = (uint8_t)((tt >> 8) | (tc < 0 ? 0x80 : 0)); x[3] = (uint8_t)tt;
    }
    x[4] = (uint8_t)(x[0] + x[1] + x[2] + x[3]);
    bool fresh = d->t1 == DEV_NONE || t - d->t1 >= US(p->model ? 2e6 : 1e6);
    if (fresh) { for (int q = 0; q < 5; q++) d->buf[q] = x[q]; d->t1 = t; }
    q_clear(d);
    uint64_t s = t + US(30);
    q_push(d, s, 0, 1); s += US(80);
    q_push(d, s, 0, 0); s += US(80);
    for (int q = 0; q < 40; q++) {
        bool one = (d->buf[q >> 3] >> (7 - (q & 7))) & 1;
        q_push(d, s, 0, 1); s += US(50);
        q_push(d, s, 0, 0); s += US(one ? 70 : 27);
    }
    q_push(d, s, 0, 1); s += US(50);
    q_push(d, s, 0, 0);
    d->count++;
    d->at = q_next(d);
}

/* encoder: the next detent's four changes and their bounces, from time t */
static void enc_detent(lab_part_t *p, uint64_t t, int dir) {
    lab_dev_t *d = &p->d;
    /* clockwise from a detent (both open): A closes, B closes, A opens, B opens; counter-clockwise B leads */
    static const uint8_t CW[4][2] = { { 0, 1 }, { 1, 1 }, { 0, 0 }, { 1, 0 } };
    q_clear(d);
    for (int s = 0; s < 4; s++) {
        int ch = dir > 0 ? CW[s][0] : !CW[s][0], v = CW[s][1];
        uint64_t at = t + US(EN_DETENT / 4 * 1e6 * s);
        q_push(d, at, ch, v);
        int nb = 1 + (int)(dev_rand(&d->step) % 3);
        uint64_t u = at;
        for (int k2 = 0; k2 < nb; k2++) {
            uint64_t gap = US(100 + dev_rand(&d->step) % (2000 / (2 * nb)));
            u += gap; if (u > at + US(1900)) break;
            q_push(d, u, ch, !v);
            u += US(50 + dev_rand(&d->step) % 150);
            q_push(d, u, ch, v);
        }
    }
    d->at = q_next(d);
}

/* a setting from the page, at time now */
static void dev_setting(lab_t *L, bc_t *b, lab_part_t *p, int key, double v, uint64_t now) {
    lab_dev_t *d = &p->d;
    if (key >= 0 && key < 10) d->set[key] = v;
    switch (p->kind) {
    case LP_PIR:
        if (key == LAB_SET_DELAY) d->set[LAB_SET_DELAY] = v < 3 ? 3 : v > 300 ? 300 : v;
        if (key == LAB_SET_RETRIGGER) d->set[LAB_SET_RETRIGGER] = v;
        if (key == LAB_SET_MOTION && d->state == 2 && v == 0 && d->set[LAB_SET_RETRIGGER] != 0)
            { d->t1 = now + US(d->set[LAB_SET_DELAY] * 1e6); d->at = d->t1; }
        if (key == LAB_SET_MOTION && v != 0 && d->state == 1) d->at = now;     /* detect at once */
        break;
    case LP_SONAR: if (key == LAB_SET_DISTANCE) d->set[LAB_SET_DISTANCE] = v; break;
    case LP_ENCODER:
        if (key == LAB_SET_TURN) { d->c += v; if (q_next(d) == DEV_NONE) { int dir = d->c > 0 ? 1 : -1; d->c -= dir; enc_detent(p, now, dir); } }
        if (key == LAB_SET_PRESS) sw_set(L, b, p->el[2], v != 0);
        break;
    case LP_MOTOR: if (key == LAB_SET_HOLD && v) d->a = 0; break;
    default: break;
    }
}

/* after every solve: the inputs, and what follows from them now */
static void dev_sense(lab_t *L, bc_t *b, lab_part_t *p) {
    ckt_t *k = &b->ckt;
    lab_dev_t *d = &p->d;
    const double *v = k->v;
    int *n = p->node;
    uint64_t t = L->t_now;
    switch (p->kind) {
    case LP_SERVO: {
        double vs = v[n[1]] - v[n[0]], sig = v[n[2]] - v[n[0]];
        bool hi = level(d->in[0], sig, 1.4, 1.6);
        if (hi && !d->in[0]) d->t_edge[0] = t;
        if (!hi && d->in[0]) {                            /* a pulse has ended: its width sets the target */
            double pw = (double)(t - d->t_edge[0]) / 16e6;
            if (pw > 300e-6 && pw < 3000e-6) {
                d->x1 = pw;
                double tg = (pw - SG_PW0) / (SG_PW180 - SG_PW0) * 180.0;
                tg = tg < 0 ? 0 : tg > 180 ? 180 : tg;
                if (fabs_(pw - d->x2) > SG_DEAD || d->x2 == 0) {
                    d->x2 = pw;
                    double now_a = servo_angle(d, t);
                    d->a = now_a; d->b = tg; d->t0 = t;
                    d->c = SG_RATE * (vs > 0 ? vs : 0) / 4.8;
                    if (fabs_(tg - now_a) > 1e-9 && d->c > 0) {
                        d->at = t + (uint64_t)(fabs_(tg - now_a) / d->c * 16e6) + 1;
                        r_set(L, b, p->el[0], SG_R_MOVE + 2 * R_CONTACT);
                    }
                }
            }
        }
        d->in[0] = hi;
        if (d->at != DEV_NONE) {                          /* moving: its speed follows the supply it has now (the
                                                             supply sags once the motor draws its running current) */
            double rate = SG_RATE * (vs > 0 ? vs : 0) / 4.8;
            if (fabs_(rate - d->c) > 1e-9 * SG_RATE) {
                double now_a = servo_angle(d, t);
                d->a = now_a; d->t0 = t; d->c = rate;
                d->at = rate > 0 ? t + (uint64_t)(fabs_(d->b - now_a) / rate * 16e6) + 1 : DEV_NONE;
                if (d->at == DEV_NONE) r_set(L, b, p->el[0], SG_R_HOLD + 2 * R_CONTACT);
            }
        }
        p->now_i = k->e[p->el[0]].i; p->now_v = vs;
        /* the pulse it follows: the last one more than its dead band away from the one before (x1 is the latest) */
        p->x_now[0] = servo_angle(d, t); p->x_now[1] = d->b; p->x_now[2] = d->x2 * 1e6; p->x_now[3] = d->at != DEV_NONE;
        break;
    }
    case LP_SONAR: {
        double vcc = v[n[0]] - v[n[3]], tr = v[n[1]] - v[n[3]];
        bool hi = level(d->in[0], tr, 0.8, 2.0);
        if (hi && !d->in[0]) d->t_edge[0] = t;
        if (!hi && d->in[0] && d->state == 0 && vcc >= 4.5 && t - d->t_edge[0] >= US(10)) {
            double dist = d->set[LAB_SET_DISTANCE];
            double c = 331.3 * c_sqrt(1 + p->temp / 273.15);
            double fl = dist > 4.0 ? SR_TIMEOUT : 2 * (dist < 0.02 ? 0.02 : dist) / c;
            q_clear(d);
            q_push(d, t + US(SR_BURST * 1e6), 0, 1);
            q_push(d, t + US(SR_BURST * 1e6) + (uint64_t)(fl * 16e6 + 0.5), 0, 0);
            d->at = q_next(d); d->state = 1; d->c = fl; d->b = c;
        }
        d->in[0] = hi;
        p->now_i = k->e[p->el[0]].i; p->now_v = vcc;
        p->x_now[0] = d->set[LAB_SET_DISTANCE]; p->x_now[1] = d->c * 1e6; p->x_now[2] = d->b; p->x_now[3] = d->state;
        break;
    }
    case LP_PIR: {
        double vcc = v[n[0]] - v[n[2]];
        if (vcc >= 4.5 && d->t0 == DEV_NONE) { d->t0 = t; d->state = 0; d->at = t + US(PIR_WARM * 1e6); }
        if (vcc < 4.5 && d->t0 != DEV_NONE) {               /* power lost: it starts over */
            d->t0 = DEV_NONE; d->state = 0; d->at = DEV_NONE;
            sw_set(L, b, p->el[2], false); sw_set(L, b, p->el[3], true);
        }
        p->now_i = k->e[p->el[0]].i + k->e[p->el[1]].i; p->now_v = vcc;
        p->x_now[0] = d->state == 2; p->x_now[1] = d->state == 0 && d->t0 != DEV_NONE ? (double)(d->t0 + US(PIR_WARM * 1e6) - (t < d->t0 + US(PIR_WARM * 1e6) ? t : d->t0 + US(PIR_WARM * 1e6))) / 16e6 : 0;
        p->x_now[2] = d->set[LAB_SET_DELAY]; p->x_now[3] = d->state;
        break;
    }
    case LP_DS18B20: {
        double vdd = v[n[2]] - v[n[0]], dq = v[n[1]] - v[n[0]];
        bool hi = level(d->in[0], dq, 1.2, 1.8);
        bool powered = vdd >= 3.0;
        /* t_edge[1]: when the line last fell, whoever pulled it; t_edge[0]: when the master last pulled it (a fall the
           part did not make itself). A reset is the line low long enough, timed from its fall: the master may begin
           one inside a read slot in which this part is holding a 0 */
        if (powered && !hi && d->in[0]) d->t_edge[1] = t;
        if (powered && !hi && d->in[0] && !d->out) { d->t_edge[0] = t; ds_fall(L, b, p, t); }
        if (powered && hi && !d->in[0]) {
            if (!d->out && d->t_edge[1] && t - d->t_edge[1] >= US(DS_RST_MIN * 1e6)) {    /* a reset: presence follows */
                d->state = DS_ROMCMD; d->count = DS_ROMCMD; d->rx = 0; d->buf[15] = 0;
                q_clear(d);
                q_push(d, t + US(DS_PD_WAIT * 1e6), 0, 1);
                q_push(d, t + US((DS_PD_WAIT + DS_PD_LOW) * 1e6), 0, 0);
                d->at = q_next(d);
                d->state = DS_RX;
            }
        }
        d->in[0] = hi;
        r_set(L, b, p->el[0], d->t1 != 0 && d->count == 200 && t < d->t1 ? 5.0 / 1e-3 : 5.0 / 750e-9);
        p->now_i = k->e[p->el[0]].i; p->now_v = vdd;
        int16_t raw = (int16_t)(d->buf[0] | d->buf[1] << 8);
        p->x_now[0] = raw / 16.0; p->x_now[1] = 9 + ((d->buf[4] >> 5) & 3); p->x_now[2] = d->count == 200 && t < d->t1; p->x_now[3] = powered;
        break;
    }
    case LP_DHT: {
        double vdd = v[n[0]] - v[n[3]], dv = v[n[1]] - v[n[3]];
        bool hi = level(d->in[0], dv, 1.2, 1.8);
        if (!d->t0) d->t0 = t;
        if (!hi && d->in[0] && !d->out) d->t_edge[0] = t;
        if (hi && !d->in[0] && !d->out && vdd >= 3.0 && d->t_edge[0]) {
            uint64_t low = t - d->t_edge[0];
            if (low >= US(p->model ? 1000 : 18000) && t - d->t0 >= US(1e6) && q_next(d) == DEV_NONE) dht_answer(p, t);
        }
        d->in[0] = hi;
        p->now_i = k->e[p->el[0]].i; p->now_v = vdd;
        p->x_now[0] = d->set[LAB_SET_HUMIDITY]; p->x_now[1] = p->temp; p->x_now[2] = d->count; p->x_now[3] = q_next(d) != DEV_NONE;
        break;
    }
    case LP_ENCODER:
        p->now_i = k->e[p->el[0]].i; p->now_v = v[n[0]] - v[n[1]];
        p->x_now[0] = (double)(int32_t)d->count; p->x_now[1] = k->e[p->el[0]].on; p->x_now[2] = k->e[p->el[1]].on; p->x_now[3] = k->e[p->el[2]].on;
        break;
    case LP_HBRIDGE: {
        static const int8_t IN[2][4] = { { 1, 6, 9, 14 }, { 4, 6, 9, 11 } }, EN[2][4] = { { 0, 0, 8, 8 }, { 5, 5, 10, 10 } },
                            OUT[2][4] = { { 2, 5, 10, 13 }, { 1, 2, 12, 13 } };
        int m = p->model, gnd = m ? n[7] : n[3], vl = m ? n[8] : n[15], vs = m ? n[3] : n[7];
        bool logic = v[vl] - v[gnd] >= 4.5;
        int nhigh = 0, nen = 0;
        for (int c = 0; c < 4; c++) {
            bool in = level((d->out >> c) & 1, v[n[IN[m][c]]] - v[gnd], 1.5, 2.3);
            bool en = level((d->out >> (4 + c)) & 1, v[n[EN[m][c]]] - v[gnd], 1.5, 2.3);
            d->out = (uint8_t)((d->out & ~(1u << c) & ~(1u << (4 + c))) | (in << c) | (en << (4 + c)));
            pres_set(L, b, p->el[5 * c], logic && en && in);
            pres_set(L, b, p->el[5 * c + 1], logic && en && !in);
            nhigh += en && in; nen += en;
            p->x_now[c] = v[n[OUT[m][c]]] - v[gnd];
        }
        /* quiescent currents between the sheet's states, in proportion (ASSUMED) */
        double fh = nen ? (double)nhigh / 4 : 0;
        double ivs = nen == 0 ? (m ? 4e-3 : 2e-3) : m ? 13e-3 + 37e-3 * fh : 2e-3 + 12e-3 * fh;
        double ivl = nen == 0 ? (m ? 7e-3 : 8e-3) : m ? 24e-3 - 17e-3 * fh : 35e-3 - 22e-3 * fh;
        double vvs = v[vs] - v[gnd], vvl = v[vl] - v[gnd];
        if (vvs > 0.5) r_set(L, b, p->el[22], vvs / ivs);
        if (vvl > 0.5) r_set(L, b, p->el[23], vvl / ivl);
        p->now_i = k->e[p->el[22]].i; p->now_v = vvs;
        break;
    }
    case LP_ULN:
        for (int c = 0; c < 4; c++) p->x_now[c] = k->e[p->el[6 * c + 3]].i + k->e[p->el[6 * c + 4]].i;
        p->now_i = p->x_now[0]; p->now_v = v[n[15]] - v[n[7]];
        break;
    case LP_MOTOR: {
        p->now_i = k->e[p->el[0]].i; p->now_v = v[n[0]] - v[n[1]];
        p->x_now[0] = d->a * 60.0 / 6.283185307179586; p->x_now[1] = p->now_i; p->x_now[2] = MO_KE * d->a; p->x_now[3] = d->set[LAB_SET_HOLD];
        break;
    }
    case LP_STEPPER: {
        int pat = 0;
        for (int c = 0; c < 4; c++) if (fabs_(k->e[p->el[c]].i) > ST_I_ON) pat |= 1 << c;
        /* a new pattern of coils acts only if it lasts: a sketch switches the four lines one after another, and the
           patterns between them last microseconds, too short to move the rotor (ASSUMED: ST_SETTLE) */
        if (pat != (int)d->out) { d->out = (uint8_t)pat; d->at = t + US(ST_SETTLE * 1e6); }
        p->now_i = k->e[p->el[0]].i + k->e[p->el[1]].i + k->e[p->el[2]].i + k->e[p->el[3]].i;
        p->now_v = v[n[0]] - v[n[1]];
        p->x_now[0] = (int32_t)d->count * 5.625 / 64.0; p->x_now[1] = (int32_t)d->count; p->x_now[2] = d->rxn; p->x_now[3] = pat;
        break;
    }
    default: break;
    }
}

/* a moment the part chose has come */
static void dev_due(lab_t *L, bc_t *b, lab_part_t *p, uint64_t now) {
    lab_dev_t *d = &p->d;
    d->at = DEV_NONE;
    switch (p->kind) {
    case LP_STEPPER: {                                     /* a pattern has lasted: the rotor follows it, or not */
        /* the field's direction in half-steps: A 0, B 2, C 4, D 6; two neighbours between them */
        static const int8_t POS[16] = { -1, 0, 2, 1, 4, -1, 3, -1, 6, 7, -1, -1, 5, -1, -1, -1 };
        int tg = POS[d->out & 15];
        if (tg >= 0 && d->state == 8) { d->state = (uint32_t)tg; d->t1 = now; }
        else if (tg >= 0 && tg != (int)d->state) {
            int diff = (tg - (int)d->state + 8) % 8;
            if (diff > 4) diff -= 8;
            double gap = d->t1 ? (double)(now - d->t1) / 16e6 : 1;
            if (gap > 0.05) d->step = 0;                   /* from rest */
            /* faster than out-traction always loses the step; in the first eight after rest, faster than in-traction */
            bool fast = gap < 1.0 / ST_OUT_HZ || (d->step < 8 && gap < 1.0 / ST_IN_HZ);
            if (diff >= -2 && diff <= 2 && !fast) {
                d->state = (uint32_t)tg; d->count = (uint32_t)((int32_t)d->count + diff); if (d->step < 1000) d->step++;
            } else d->rxn++;                               /* a step lost */
            d->t1 = now;
        }
        p->x_now[0] = (int32_t)d->count * 5.625 / 64.0; p->x_now[1] = (int32_t)d->count; p->x_now[2] = d->rxn;
        break;
    }
    case LP_SERVO:                                         /* arrived */
        d->a = d->b; d->t0 = DEV_NONE;
        r_set(L, b, p->el[0], SG_R_HOLD + 2 * R_CONTACT);
        break;
    case LP_SONAR:
        while (q_next(d) <= now) {
            bool hi = d->q_v[d->q_i++];
            sw_set(L, b, p->el[2], hi); sw_set(L, b, p->el[3], !hi);
            if (!hi) d->state = 0;
        }
        d->at = q_next(d);
        break;
    case LP_PIR: {
        double delay = d->set[LAB_SET_DELAY];
        bool motion = d->set[LAB_SET_MOTION] != 0;
        if (d->state == 0 && d->t0 != DEV_NONE && now >= d->t0 + US(PIR_WARM * 1e6)) d->state = 1;
        if (d->state == 2 && now >= d->t1) {
            if (motion && d->set[LAB_SET_RETRIGGER] != 0) d->t1 = now + US(delay * 1e6);
            else { d->state = 3; d->t1 = now + US(PIR_BLOCK * 1e6); sw_set(L, b, p->el[2], false); sw_set(L, b, p->el[3], true); }
        } else if (d->state == 3 && now >= d->t1) d->state = 1;
        if (d->state == 1 && motion) {
            d->state = 2; d->t1 = now + US(delay * 1e6);
            sw_set(L, b, p->el[2], true); sw_set(L, b, p->el[3], false);
        }
        if (d->state == 2 && motion && d->set[LAB_SET_RETRIGGER] != 0) d->t1 = now + US(delay * 1e6);
        d->at = d->state == 2 || d->state == 3 ? d->t1 : d->state == 0 && d->t0 != DEV_NONE ? d->t0 + US(PIR_WARM * 1e6) : DEV_NONE;
        if (d->state == 2 && motion && d->set[LAB_SET_RETRIGGER] != 0) d->at = DEV_NONE;  /* waits for the motion to end */
        break;
    }
    case LP_DS18B20:
        while (q_next(d) <= now) {
            int o = d->q_o[d->q_i], val = d->q_v[d->q_i]; d->q_i++;
            if (o == 0) { sw_set(L, b, p->el[1], val); d->out = (uint8_t)val; if (val) d->t_edge[0] = 0; }
            else ds_sample(L, p, val, now);
        }
        d->at = q_next(d);
        if (d->count == 200 && d->t1 && now >= d->t1 && d->state == DS_STATUS) { /* conversion done: the value */ }
        break;
    case LP_DHT:
        while (q_next(d) <= now) { int val = d->q_v[d->q_i++]; sw_set(L, b, p->el[1], val); d->out = (uint8_t)val; if (val) d->t_edge[0] = 0; }
        d->at = q_next(d);
        break;
    case LP_ENCODER:
        while (q_next(d) <= now) {
            int ch = d->q_o[d->q_i], val = d->q_v[d->q_i]; d->q_i++;
            sw_set(L, b, p->el[ch], val);
            if (d->q_i == d->q_n) d->count = (uint32_t)((int32_t)d->count + (d->q_o[0] == 0 ? 1 : -1));   /* a detent completed */
        }
        if (q_next(d) == DEV_NONE && fabs_(d->c) >= 1) { int dir = d->c > 0 ? 1 : -1; d->c -= dir; enc_detent(p, now + US(1), dir); }
        else d->at = q_next(d);
        break;
    default: break;
    }
}



/* after each time step of h seconds: the motor's speed */
static void dev_step(lab_t *L, bc_t *b, lab_part_t *p, double h) {
    if (p->kind != LP_MOTOR) return;
    lab_dev_t *d = &p->d;
    ckt_elem_t *e = &b->ckt.e[p->el[0]];
    double i = e->i, w = d->a, w0 = w;
    if (d->set[LAB_SET_HOLD] != 0) w = 0;                  /* held */
    else {
        double tq = MO_KT * i, fr = MO_KT * MO_I0;         /* friction: the no-load current's torque */
        if (w == 0 && fabs_(tq) <= fr) w = 0;
        else {
            double s = w > 0 ? 1 : w < 0 ? -1 : (tq > 0 ? 1 : -1);
            double nw = w + h * (tq - s * fr) / MO_J;
            if ((w > 0 && nw < 0) || (w < 0 && nw > 0) || (w == 0 && nw * s < 0)) nw = 0;
            w = nw;
        }
    }
    d->a = w;
    double emf = MO_KE * w;
    if (e->p != emf) { e->p = emf; }
    double ref = fabs_(w) > 10 ? fabs_(w) : 10;
    if (fabs_(w - w0) > 0.002 * ref) L->hmax = 1e-3;
    /* still settling: the lab must not stop stepping (it stops once its nodes are quiet and its step has reached
       10 ms; the speed is not a node). 5 ms steps until the speed changes by less than a millionth a step */
    else if (fabs_(w - w0) > 1e-6 * ref && L->hmax > 5e-3) L->hmax = 5e-3;
    (void)b;
}

static uint64_t dev_next(const lab_t *L) {
    uint64_t t = UINT64_MAX;
    for (int i = 0; i < L->n; i++) if (dev_kind(L->p[i].kind) && L->p[i].d.at < t) t = L->p[i].d.at;
    return t;
}

static void dev_report(lab_part_t *p, double *xa, uint32_t *f, double span, uint64_t now) {
    (void)span;
    lab_dev_t *d = &p->d;
    for (int j = 0; j < 4; j++) xa[j] = p->x_now[j];
    /* the PIR's time left to settle, at the report's own moment (nothing is solved while it waits) */
    if (p->kind == LP_PIR) {
        uint64_t ready = d->t0 == DEV_NONE ? 0 : d->t0 + US(PIR_WARM * 1e6);
        xa[1] = d->state == 0 && d->t0 != DEV_NONE && now < ready ? (double)(ready - now) / 16e6 : 0;
    }
    switch (p->kind) {
    case LP_SERVO: if (p->now_v < 4.0) *f |= LF_UNDER; if (p->now_v > 6.0) *f |= LF_OVER_VOLTAGE; break;
    case LP_SONAR: if (p->now_v < 4.5) *f |= LF_UNDER; if (p->now_v > 5.5) *f |= LF_OVER_VOLTAGE; break;
    case LP_PIR: if (p->now_v < 4.5) *f |= LF_UNDER; if (p->now_v > 20) *f |= LF_OVER_VOLTAGE; break;
    case LP_DS18B20: if (p->now_v < 3.0) *f |= LF_UNDER; if (p->now_v > 5.5) *f |= LF_OVER_VOLTAGE; break;
    case LP_DHT: if (p->now_v < (p->model ? 3.3 : 3.0)) *f |= LF_UNDER; if (p->now_v > (p->model ? 6.0 : 5.5)) *f |= LF_OVER_VOLTAGE; break;
    case LP_ENCODER: if (fabs_(p->now_i) > 10e-3) *f |= LF_OVER_CURRENT; break;
    case LP_HBRIDGE: if (p->now_v > (p->model ? 46 : 36)) *f |= LF_OVER_VOLTAGE; break;
    case LP_MOTOR: if (fabs_(p->now_v) > 3.0 * 1.05) *f |= LF_OVER_VOLTAGE; break;
    case LP_STEPPER: if (fabs_(p->now_v) > 5.5) *f |= LF_OVER_VOLTAGE; break;
    default: break;
    }
    (void)d;
}
