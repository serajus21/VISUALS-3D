/*
 * circuit.h — a small circuit solver: modified nodal analysis with Newton–Raphson for the nonlinear parts and
 * backward-Euler steps in time. Phase 3 uses it for the Uno's own circuit; Phase 4 will use it for the breadboard.
 *
 * Every element is stamped in the plain nodal form (voltage sources carry a series resistance, so they become
 * Norton equivalents); the matrix therefore has one row per unknown node and nothing else.
 *
 * Groups ("islands"). A solve works on the nodes named in a mask; every other node keeps its present voltage and
 * acts on the group like an ideal source. The board solves its supply rails once, then each small branch (the
 * RESET node, an LED, a serial line) with the rails held, which keeps a solve per pin change to a few microseconds.
 *
 * Freestanding C (no C library), deterministic: the native and WebAssembly builds give identical numbers.
 */
#ifndef CIRCUIT_H
#define CIRCUIT_H
#include <stdbool.h>
#include <stdint.h>

#define CKT_NODES 320           /* the board's 62 nodes, and the Circuit Lab's strips and inner nodes (Phase 5b: 320, for the driver chips) */
#define CKT_ELEMS 1024
#define CKT_VT    0.025693    /* thermal voltage kT/q at 25 °C (298.15 K), volts */

typedef enum { CK_R = 1, CK_C, CK_V, CK_I, CK_DIODE, CK_PMOS, CK_NMOS, CK_OPAMP, CK_LDO, CK_SW, CK_LOAD,
               CK_CS,    /* Phase 4: a capacitor that keeps its own voltage (q), so a new one starts uncharged */
               CK_PSU,   /* Phase 4: a bench supply, constant voltage with a current limit (model ckt_psu_t) */
               CK_BJT,   /* Phase 5: a bipolar transistor, Gummel-Poon DC (model ckt_bjt_t); C B E = a b c */
               CK_L,     /* Phase 5: an inductor that keeps its own current (q), so a new one starts at 0 A */
               CK_TAB    /* Phase 5: a current read from a table of (V, I) points, a to b (model ckt_tab_t) */
} ckt_kind_t;

typedef struct { double is, n, bv, ibv; } ckt_diode_t;    /* Shockley; bv > 0 adds reverse breakdown at bv */
typedef struct { double vth, k, lambda, theta; } ckt_mos_t; /* level 1; vth positive for both polarities; theta: k / (1 + theta Vov) */
typedef struct { double gain, rout, drop_hi, drop_lo; } ckt_opamp_t; /* output swing: drop_* from the rails */
typedef struct { double vnom, vdo, rout, iq; } ckt_ldo_t; /* fixed output, dropout, output resistance, ground current */
typedef struct { double vset, ilim, rout; } ckt_psu_t;    /* a = +, b = -; it only sources, up to ilim */
/* SPICE's Gummel-Poon, DC part (no charges): IS BF NF ISE NE IKF NKF VAF BR (NR = 1, no ISC); pol +1 NPN, -1 PNP */
typedef struct { double is, bf, nf, ise, ne, ikf, nkf, vaf, br; int pol; } ckt_bjt_t;
/* a piecewise-linear I(V), V ascending from 0, I from 0; beyond the last point the last slope; below 0 V, V / rrev */
typedef struct { int n; const double *v, *i; double rrev; } ckt_tab_t;

typedef struct {
    uint8_t  kind, present;
    uint16_t a, b, c, d, e;   /* nodes, by kind: R/C/V/I/SW a-b; DIODE anode a cathode b; MOS d g s = a b c;
                                 OPAMP in+ a, in- b, out c, supply + d, supply - e; LDO in a, out b, gnd c */
    double   p, q;            /* R: ohms; C: farads; V: volts (a is +) and q = series ohms; I: amps a->b;
                                 SW: p = on resistance, q = off resistance;
                                 LOAD: p = ohms above the turn-on voltage q, fading to nothing below it;
                                 CS: p = farads, q = its voltage (a minus b) at the last accepted time point;
                                 L: p = henries, q = its current (a to b) at the last accepted time point */
    const void *model;
    double   on;              /* SW: 1 closed, 0 open */
    double   i;               /* the current through it after the last solve (a to b; MOS source to drain; BJT into C) */
    double   i2;              /* BJT: the current into the base after the last solve */
    uint16_t owner;           /* the part it belongs to, for removal and for reports */
} ckt_elem_t;

typedef struct ckt {
    int      n;                        /* nodes 0..n-1; node 0 is ground */
    const char *name[CKT_NODES];
    double   v[CKT_NODES];             /* present solution */
    double   vold[CKT_NODES];          /* at the previous time point (capacitors) */
    int      ne;
    ckt_elem_t e[CKT_ELEMS];
    double   gmin;                     /* a small conductance from every node to ground, as SPICE does (1 pS by default) */
    double   max_step;                 /* the most a node may move in one Newton step (0: the default, 2 V) */
    int      last_iters;
    bool     last_ok;
    /* work space */
    int      map[CKT_NODES], unk[CKT_NODES], m;
    double   A[CKT_NODES][CKT_NODES + 1];
} ckt_t;

void ckt_init(ckt_t *c);
int  ckt_node(ckt_t *c, const char *name);              /* finds or adds; "0" and "GND" are ground */
int  ckt_find(const ckt_t *c, const char *name);        /* -1 if absent */
int  ckt_add(ckt_t *c, ckt_kind_t kind, int a, int b, double p, double q, const void *model, uint16_t owner);
int  ckt_add5(ckt_t *c, ckt_kind_t kind, int a, int b, int cc, int d, int e, const void *model, uint16_t owner);

/* Solve the nodes in `mask` (mask[node] != 0); h > 0 is a time step in seconds (capacitors active), h = 0 a DC
 * operating point (capacitors open). Returns true when Newton converged. */
bool ckt_solve(ckt_t *c, const uint8_t *mask, double h);
void ckt_accept(ckt_t *c, const uint8_t *mask);         /* this time point becomes the previous one */
void ckt_truncate(ckt_t *c, int nodes, int elems);      /* forget the nodes and elements added after these counts */
double ckt_branch_current(const ckt_t *c, int elem);    /* recomputed from the present voltages */
void ckt_bjt_currents(ckt_t *c);                        /* Phase 5: the BJTs' e->i and e->i2, likewise */

/* mathematics without the C library (cmath.c) */
double c_exp(double x);
double c_log(double x);
double c_sqrt(double x);
double c_tanh(double x);
static inline double c_fabs(double x) { return x < 0 ? -x : x; }

#endif
