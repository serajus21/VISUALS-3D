/*
 * circuit.c — see circuit.h. Newton–Raphson on the nodal equations of one group of nodes, with SPICE's
 * junction-voltage limiting (pnjlim) so that exponential parts converge from any starting point.
 *
 * Every element is described by the current it carries from its first node to its second (or, for the
 * three- and five-terminal parts, the currents into its terminals) as a function of node voltages. At each
 * iteration that function is replaced by its tangent at the present voltages (value plus partial derivatives),
 * which is a set of conductances and a constant current: the "companion model". The tangents of all elements
 * together are a linear system, solved by Gaussian elimination; its solution is the next guess.
 */
#include "circuit.h"

static double LIM[CKT_ELEMS];                 /* the junction voltage each nonlinear element was last evaluated at */
static double LIM2[CKT_ELEMS];                /* a BJT's base-collector junction voltage, likewise */
static bool   LIMITED;                         /* an element limited its voltage in this iteration */

static bool same(const char *a, const char *b) { while (*a && *a == *b) { a++; b++; } return *a == *b; }

void ckt_init(ckt_t *c) {
    uint8_t *p = (uint8_t *)c;
    for (uint32_t i = 0; i < sizeof *c; i++) p[i] = 0;
    c->n = 1; c->name[0] = "GND";
    c->gmin = 1e-12;
    for (int i = 0; i < CKT_ELEMS; i++) LIM[i] = LIM2[i] = 0;
}
int ckt_find(const ckt_t *c, const char *name) {
    if (same(name, "0") || same(name, "GND")) return 0;
    for (int i = 1; i < c->n; i++) if (same(c->name[i], name)) return i;
    return -1;
}
int ckt_node(ckt_t *c, const char *name) {
    int i = ckt_find(c, name);
    if (i >= 0) return i;
    if (c->n >= CKT_NODES) return 0;
    c->name[c->n] = name;
    c->v[c->n] = c->vold[c->n] = 0;
    return c->n++;
}
int ckt_add(ckt_t *c, ckt_kind_t kind, int a, int b, double p, double q, const void *model, uint16_t owner) {
    if (c->ne >= CKT_ELEMS) return -1;
    ckt_elem_t *e = &c->e[c->ne];
    e->kind = (uint8_t)kind; e->present = 1; e->a = (uint16_t)a; e->b = (uint16_t)b; e->c = e->d = e->e = 0;
    e->p = p; e->q = q; e->model = model; e->on = 1; e->i = 0; e->owner = owner;
    return c->ne++;
}
int ckt_add5(ckt_t *c, ckt_kind_t kind, int a, int b, int cc, int d, int e5, const void *model, uint16_t owner) {
    int k = ckt_add(c, kind, a, b, 0, 0, model, owner);
    if (k >= 0) { c->e[k].c = (uint16_t)cc; c->e[k].d = (uint16_t)d; c->e[k].e = (uint16_t)e5; }
    return k;
}

/* ---- stamping ------------------------------------------------------------------------------------------ */
/* A current I flows out of node `from` into node `to`. Linearised: I = I0 + sum g[k] * (v[ctl[k]] - v0[ctl[k]]).
 * Row of an unknown node x: (sum of currents leaving x) = 0. */
static void stamp(ckt_t *c, int from, int to, double I0, int n, const int *ctl, const double *g) {
    double k0 = I0;
    for (int k = 0; k < n; k++) if (c->map[ctl[k]] >= 0) k0 -= g[k] * c->v[ctl[k]];
    int rows[2] = { from, to };
    for (int s = 0; s < 2; s++) {
        int r = c->map[rows[s]];
        if (r < 0) continue;
        double sign = s == 0 ? 1.0 : -1.0;
        for (int k = 0; k < n; k++) { int col = c->map[ctl[k]]; if (col >= 0) c->A[r][col] += sign * g[k]; }
        c->A[r][c->m] -= sign * k0;
    }
}
static void conductance(ckt_t *c, int a, int b, double g, double ieq) {   /* I(a->b) = g (va - vb) + ieq */
    int ctl[2] = { a, b }; double gg[2] = { g, -g };
    stamp(c, a, b, g * (c->v[a] - c->v[b]) + ieq, 2, ctl, gg);
}

static double pnjlim(double vnew, double vold, double vt, double vcrit) {
    if (vnew > vcrit && c_fabs(vnew - vold) > 2 * vt) {
        if (vold > 0) {
            double arg = 1 + (vnew - vold) / vt;
            vnew = arg > 0 ? vold + vt * c_log(arg) : vcrit;
        } else vnew = vt * c_log(vnew / vt);
        LIMITED = true;
    }
    return vnew;
}
static double softplus(double x, double *d) {          /* log(1 + e^x) and its derivative */
    if (x > 40) { *d = 1; return x; }
    if (x < -40) { double ex = c_exp(x); *d = ex; return ex; }
    double ex = c_exp(x);
    *d = ex / (1 + ex);
    return c_log(1 + ex);
}

static void stamp_diode(ckt_t *c, int idx, const ckt_elem_t *e) {
    const ckt_diode_t *m = e->model;
    double nvt = m->n * CKT_VT;
    double vd = c->v[e->a] - c->v[e->b];
    double vcrit = nvt * c_log(nvt / (1.4142135623730951 * m->is));
    vd = pnjlim(vd, LIM[idx], nvt, vcrit);
    LIM[idx] = vd;
    double ex = c_exp(vd / nvt);
    double i = m->is * (ex - 1), g = m->is * ex / nvt;
    if (m->bv > 0) {                                     /* reverse breakdown: a mirror exponential at -bv */
        double xb = -(vd + m->bv) / nvt;
        if (xb > 40) xb = 40;
        double eb = c_exp(xb);
        i -= m->ibv * eb; g += m->ibv * eb / nvt;
    }
    g += c->gmin;
    /* I = i + g (v - vd), expressed through the node voltages */
    int ctl[2] = { e->a, e->b }; double gg[2] = { g, -g };
    double i0 = i + g * ((c->v[e->a] - c->v[e->b]) - vd);
    stamp(c, e->a, e->b, i0, 2, ctl, gg);
}

/* level-1 MOSFET, symmetric (source and drain swap when the voltage reverses). pol = +1 NMOS, -1 PMOS. */
static void stamp_mos(ckt_t *c, int idx, const ckt_elem_t *e, double pol) {
    const ckt_mos_t *m = e->model;
    int d = e->a, g = e->b, s = e->c;
    double vds = pol * (c->v[d] - c->v[s]);
    if (vds < 0) { int t = d; d = s; s = t; vds = -vds; }     /* the lower (NMOS) or higher (PMOS) terminal is the source */
    double vgs = pol * (c->v[g] - c->v[s]);
    /* limit the gate step: at most 0.5 V per iteration */
    if (c_fabs(vgs - LIM[idx]) > 0.5) { vgs = LIM[idx] + (vgs > LIM[idx] ? 0.5 : -0.5); LIMITED = true; }
    LIM[idx] = vgs;
    double dov, vov = 0.02 * softplus((vgs - m->vth) / 0.02, &dov);   /* smooth overdrive, 20 mV corner */
    double id, gm, gds;
    /* Phase 5: mobility degradation (SPICE level 3's THETA), k / (1 + theta Vov); theta = 0 is plain level 1 */
    double den = 1 + m->theta * vov, kk = m->k / den, dk = -m->k * m->theta / (den * den);   /* dk: d kk / d vov */
    if (vds < vov) {                                      /* triode */
        double f = (vov * vds - 0.5 * vds * vds) * (1 + m->lambda * vds);
        id = kk * f;
        gm = (kk * vds * (1 + m->lambda * vds) + dk * f) * dov;
        gds = kk * (vov - vds) * (1 + m->lambda * vds) + kk * (vov * vds - 0.5 * vds * vds) * m->lambda;
    } else {                                              /* saturation */
        double f = 0.5 * vov * vov * (1 + m->lambda * vds);
        id = kk * f;
        gm = (kk * vov * (1 + m->lambda * vds) + dk * f) * dov;
        gds = kk * 0.5 * vov * vov * m->lambda;
    }
    gds += c->gmin;
    /* the current flows from d to s in the transformed frame; in node terms, pol * id leaves d and enters s */
    int ctl[3] = { g, s, d };
    double vgs_true = pol * (c->v[g] - c->v[s]);
    double i0 = pol * (id + gm * (vgs_true - vgs));      /* correct for the limited gate voltage */
    double gg[3] = { gm, -gm - gds, gds };                /* d(pol*id)/dv: pol*pol = 1 */
    stamp(c, d, s, i0, 3, ctl, gg);
}

static void stamp_opamp(ckt_t *c, const ckt_elem_t *e) {
    const ckt_opamp_t *m = e->model;
    double vp = c->v[e->a], vn = c->v[e->b], vo = c->v[e->c], vcc = c->v[e->d], vee = c->v[e->e];
    double hi = vcc - m->drop_hi, lo = vee + m->drop_lo;
    double span = hi - lo;
    if (span < 1e-3) span = 1e-3;
    double x = m->gain * (vp - vn) / (0.5 * span);
    if (x > 40) x = 40;
    if (x < -40) x = -40;
    double t = c_tanh(x), sech2 = 1 - t * t;
    double vt = lo + 0.5 * span * (1 + t);
    /* current into the output node from the output stage: (vt - vo) / rout */
    double dvt_dvp = m->gain * sech2, dvt_dvn = -dvt_dvp;
    double dvt_dvcc = 0.5 * (1 + t) - 0.5 * sech2 * x, dvt_dvee = 1 - dvt_dvcc;   /* span-dependent terms */
    double gr = 1.0 / m->rout;
    double iout = (vt - vo) * gr;                         /* flows from the amplifier (node "supply") into out */
    int ctl[5] = { e->a, e->b, e->c, e->d, e->e };
    double gg[5] = { -dvt_dvp * gr, -dvt_dvn * gr, gr, -dvt_dvcc * gr, -dvt_dvee * gr };
    /* a current leaving the output node of -iout; its source is the positive supply when sourcing, the negative
       when sinking (that is where the output stage takes it from) */
    int src = iout >= 0 ? e->d : e->e;
    stamp(c, e->c, src, -iout, 5, ctl, gg);
}

static void stamp_ldo(ckt_t *c, const ckt_elem_t *e) {
    const ckt_ldo_t *m = e->model;
    double vin = c->v[e->a] - c->v[e->c], vout = c->v[e->b] - c->v[e->c];
    /* target: the smaller of vnom and vin - vdo, smoothly (a 20 mV round corner) */
    double a1 = m->vnom, a2 = vin - m->vdo, dd = a1 - a2, w = 0.02;
    double root = c_sqrt(dd * dd + w * w);
    double vt = 0.5 * (a1 + a2 - root), dvt_dvin = 0.5 * (1 + dd / root);
    /* the pass element only sources: I = (vt - vout) / rout, cut smoothly to zero when the output is above the
       target. The corner is 10 uA wide, so regulation at light load is off by microvolts only. */
    const double IW = 10e-6;
    double dsp, sp = softplus((vt - vout) / (m->rout * IW), &dsp);
    double iout = IW * sp;
    double di_dvt = dsp / m->rout;
    /* the ground current, which the regulator draws while it has input */
    double iq = m->iq * (1 - c_exp(-(vin > 0 ? vin : 0) / 0.5));
    double diq = vin > 0 ? m->iq * c_exp(-vin / 0.5) / 0.5 : 0;
    /* output current: from in to out */
    int ctl[3] = { e->a, e->b, e->c };
    double gg[3] = { di_dvt * dvt_dvin, -di_dvt, -di_dvt * dvt_dvin + di_dvt };
    stamp(c, e->a, e->b, iout, 3, ctl, gg);
    int ctlq[2] = { e->a, e->c }; double gq[2] = { diq, -diq };
    stamp(c, e->a, e->c, iq, 2, ctlq, gq);
}

/* A chip's supply current: v / R once the supply is above q, fading smoothly (over about 0.1 V) to nothing
   below it, so that an unpowered chip is not a resistor across its supply. */
static double load_s(double v, double von, double *ds) {
    double x = (v - von) / 0.1;
    if (x > 40) { *ds = 0; return 1; }
    if (x < -40) { *ds = 0; return 0; }
    double ex = c_exp(-x), s = 1 / (1 + ex);
    *ds = s * (1 - s) / 0.1;
    return s;
}
static void stamp_load(ckt_t *c, const ckt_elem_t *e) {
    double v = c->v[e->a] - c->v[e->b], ds, s = load_s(v, e->q, &ds);
    double i = v / e->p * s, g = s / e->p + v / e->p * ds;
    int ctl[2] = { e->a, e->b }; double gg[2] = { g, -g };
    stamp(c, e->a, e->b, i, 2, ctl, gg);
}

/* A bench supply: I = (vset - v) / rout out of its + terminal while it regulates, never above ilim; the corner is
   smooth, 1 mA wide in current. Simplification: below the set voltage it is exact; if something outside drives its
   output above the set voltage it sinks current, as an ideal source would (a real supply cannot). */
static double psu_current(const ckt_psu_t *m, double v, double *di_dv) {
    const double IW = 1e-3;
    double d, iv = (m->vset - v) / m->rout;
    double i = m->ilim - IW * softplus((m->ilim - iv) / IW, &d);
    *di_dv = -(1.0 / m->rout) * d;
    return i;
}
static void stamp_psu(ckt_t *c, const ckt_elem_t *e) {
    double g, i = psu_current(e->model, c->v[e->a] - c->v[e->b], &g);
    /* inside the supply the current runs from - to +: it leaves node b and enters node a */
    int ctl[2] = { e->a, e->b }; double gg[2] = { g, -g };     /* d i / d va = g, d i / d vb = -g */
    stamp(c, e->b, e->a, i, 2, ctl, gg);
}


/* Phase 5: a bipolar transistor, SPICE's Gummel-Poon model without its charges (a DC model; D61). For an NPN,
   vbe = vB - vE and vbc = vB - vC; for a PNP the voltages and currents change sign (pol). The transport current is
   (Ibe1 - Ibc1) / qb, qb the base charge: the Early effect (q1) and high injection (q2, with ngspice's exponent NKF).
   Both junctions are limited as SPICE limits them (pnjlim). */
typedef struct { double ic, ib, dic_be, dic_bc, dib_be, dib_bc; } bjt_out_t;
static bjt_out_t bjt_eval(const ckt_bjt_t *m, double vbe, double vbc, double gmin) {
    bjt_out_t o;
    double nvf = m->nf * CKT_VT, nve = m->ne * CKT_VT;
    double xe = vbe / nvf, xc = vbc / CKT_VT, x2 = vbe / nve;
    if (xe > 80) xe = 80;
    if (xc > 80) xc = 80;
    if (x2 > 80) x2 = 80;
    double ee = c_exp(xe), ec = c_exp(xc), e2x = c_exp(x2);
    double e1 = m->is * (ee - 1), de1 = m->is * ee / nvf;
    double c1 = m->is * (ec - 1), dc1 = m->is * ec / CKT_VT;
    double e2 = m->ise * (e2x - 1), de2 = m->ise * e2x / nve;
    double inv = 1 - (m->vaf > 0 ? vbc / m->vaf : 0);
    if (inv < 0.05) inv = 0.05;                             /* reach-through: keep q1 finite */
    double q1 = 1 / inv, dq1_bc = m->vaf > 0 && inv > 0.05 ? q1 * q1 / m->vaf : 0;
    double q2 = m->ikf > 0 ? e1 / m->ikf : 0, dq2_be = m->ikf > 0 ? de1 / m->ikf : 0;
    if (q2 < -0.24) q2 = -0.24;
    double base = 1 + 4 * q2, s = c_exp(m->nkf * c_log(base)), ds = m->nkf * s / base * 4;   /* (1 + 4 q2)^NKF */
    double qb = q1 * (1 + s) / 2;
    double dqb_be = q1 * ds * dq2_be / 2, dqb_bc = dq1_bc * (1 + s) / 2;
    double it = (e1 - c1) / qb;
    double dit_be = de1 / qb - it / qb * dqb_be, dit_bc = -dc1 / qb - it / qb * dqb_bc;
    o.ic = it - c1 / m->br - gmin * vbc;
    o.dic_be = dit_be;
    o.dic_bc = dit_bc - dc1 / m->br - gmin;
    o.ib = e1 / m->bf + e2 + c1 / m->br + gmin * (vbe + vbc);
    o.dib_be = de1 / m->bf + de2 + gmin;
    o.dib_bc = dc1 / m->br + gmin;
    return o;
}
static void stamp_bjt(ckt_t *c, int idx, const ckt_elem_t *e) {
    const ckt_bjt_t *m = e->model;
    double pol = m->pol < 0 ? -1.0 : 1.0;
    int nc = e->a, nb = e->b, ne = e->c;
    double vbe = pol * (c->v[nb] - c->v[ne]), vbc = pol * (c->v[nb] - c->v[nc]);
    double vt0 = m->nf * CKT_VT, vcrit = vt0 * c_log(vt0 / (1.4142135623730951 * m->is));
    double vbe_l = pnjlim(vbe, LIM[idx], vt0, vcrit), vbc_l = pnjlim(vbc, LIM2[idx], CKT_VT, CKT_VT * c_log(CKT_VT / (1.4142135623730951 * m->is)));
    LIM[idx] = vbe_l; LIM2[idx] = vbc_l;
    bjt_out_t o = bjt_eval(m, vbe_l, vbc_l, c->gmin);
    /* the currents at the true voltages, to first order from the limited ones */
    double ic = o.ic + o.dic_be * (vbe - vbe_l) + o.dic_bc * (vbc - vbc_l);
    double ib = o.ib + o.dib_be * (vbe - vbe_l) + o.dib_bc * (vbc - vbc_l);
    /* in node terms: pol * ic flows into C (out of node C into the device) and pol * ib into B; both leave by E.
       d(pol * ic)/d vB = dic_be + dic_bc, / d vE = -dic_be, / d vC = -dic_bc (pol * pol = 1) */
    int ctl[3] = { nb, ne, nc };
    double gc[3] = { o.dic_be + o.dic_bc, -o.dic_be, -o.dic_bc };
    double gb[3] = { o.dib_be + o.dib_bc, -o.dib_be, -o.dib_bc };
    stamp(c, nc, ne, pol * ic, 3, ctl, gc);
    stamp(c, nb, ne, pol * ib, 3, ctl, gb);
}
static double tab_current(const ckt_tab_t *m, double v, double *g) {
    if (v <= 0) { *g = 1.0 / m->rrev; return v / m->rrev; }
    int k = 1;
    while (k < m->n - 1 && v > m->v[k]) k++;
    double s = (m->i[k] - m->i[k - 1]) / (m->v[k] - m->v[k - 1]);
    *g = s;
    return m->i[k - 1] + s * (v - m->v[k - 1]);
}

static void stamp_all(ckt_t *c, double h) {
    for (int k = 0; k < c->ne; k++) {
        const ckt_elem_t *e = &c->e[k];
        if (!e->present) continue;
        /* skip elements none of whose terminals is unknown */
        int nodes[5] = { e->a, e->b, e->c, e->d, e->e }, any = 0;
        int nt = (e->kind == CK_OPAMP) ? 5 : (e->kind == CK_PMOS || e->kind == CK_NMOS || e->kind == CK_LDO || e->kind == CK_BJT) ? 3 : 2;
        for (int i = 0; i < nt; i++) if (c->map[nodes[i]] >= 0) any = 1;
        if (!any) continue;
        switch (e->kind) {
        case CK_R:  conductance(c, e->a, e->b, 1.0 / e->p, 0); break;
        case CK_SW: conductance(c, e->a, e->b, 1.0 / (e->on ? e->p : e->q), 0); break;
        case CK_LOAD: stamp_load(c, e); break;
        case CK_C:
            if (h > 0) { double g = e->p / h; conductance(c, e->a, e->b, g, -g * (c->vold[e->a] - c->vold[e->b])); }
            break;
        case CK_V:  conductance(c, e->a, e->b, 1.0 / e->q, -e->p / e->q); break;   /* I(a->b) = (va - vb - V)/Rs */
        case CK_CS:
            /* in a time step, the backward-Euler companion; in an operating point (h = 0), the capacitor keeps the
               charge it has: a voltage q behind 0.1 mOhm (the lab solves itself in time; the board's operating
               point, and the meter's one-off solves, see the lab's capacitors as they are at that moment) */
            if (h > 0) { double g = e->p / h; conductance(c, e->a, e->b, g, -g * e->q); }
            else conductance(c, e->a, e->b, 1e4, -1e4 * e->q);
            break;
        case CK_PSU: stamp_psu(c, e); break;
        case CK_BJT: stamp_bjt(c, k, e); break;
        case CK_L:
            /* backward Euler: i = q + (h / L) v; in an operating point (h = 0) the inductor keeps the current it has,
               a current source (the parts around it must give that current a path: the lab puts the coil's own
               capacitance across it) */
            if (h > 0) { double g = h / e->p; conductance(c, e->a, e->b, g, e->q); }
            else { int ctl[1] = { 0 }; double g0[1] = { 0 }; stamp(c, e->a, e->b, e->q, 0, ctl, g0); }
            break;
        case CK_TAB: { double g, i = tab_current(e->model, c->v[e->a] - c->v[e->b], &g);
            int ctl[2] = { e->a, e->b }; double gg[2] = { g, -g }; stamp(c, e->a, e->b, i, 2, ctl, gg); } break;
        case CK_I:  { int ctl[1] = { 0 }; double g[1] = { 0 }; stamp(c, e->a, e->b, e->p, 0, ctl, g); } break;
        case CK_DIODE: stamp_diode(c, k, e); break;
        case CK_PMOS: stamp_mos(c, k, e, -1.0); break;
        case CK_NMOS: stamp_mos(c, k, e, +1.0); break;
        case CK_OPAMP: stamp_opamp(c, e); break;
        case CK_LDO: stamp_ldo(c, e); break;
        }
    }
}

static bool gauss(ckt_t *c) {
    int m = c->m;
    for (int col = 0; col < m; col++) {
        int piv = col; double best = c_fabs(c->A[col][col]);
        for (int r = col + 1; r < m; r++) if (c_fabs(c->A[r][col]) > best) { best = c_fabs(c->A[r][col]); piv = r; }
        if (best < 1e-300) return false;
        if (piv != col) for (int k = 0; k <= m; k++) { double t = c->A[col][k]; c->A[col][k] = c->A[piv][k]; c->A[piv][k] = t; }
        for (int r = col + 1; r < m; r++) {
            double f = c->A[r][col] / c->A[col][col];
            if (f == 0) continue;
            for (int k = col; k <= m; k++) c->A[r][k] -= f * c->A[col][k];
        }
    }
    for (int r = m - 1; r >= 0; r--) {
        double s = c->A[r][m];
        for (int k = r + 1; k < m; k++) s -= c->A[r][k] * c->A[k][m];
        c->A[r][m] = s / c->A[r][r];
    }
    return true;
}

/* Newton-Raphson from the present voltages; true when it converged */
static bool newton(ckt_t *c, double h, int maxit) {
    for (int k = 0; k < c->ne; k++) {                     /* start the junction limits from the present voltages */
        ckt_elem_t *e = &c->e[k];
        if (e->kind == CK_DIODE) LIM[k] = c->v[e->a] - c->v[e->b];
        if (e->kind == CK_BJT) {
            double pol = ((const ckt_bjt_t *)e->model)->pol < 0 ? -1.0 : 1.0;
            LIM[k] = pol * (c->v[e->b] - c->v[e->c]); LIM2[k] = pol * (c->v[e->b] - c->v[e->a]);
        }
    }
    for (int it = 1; it <= maxit; it++) {
        for (int r = 0; r < c->m; r++) for (int k = 0; k <= c->m; k++) c->A[r][k] = 0;
        for (int r = 0; r < c->m; r++) c->A[r][r] += c->gmin;          /* gmin to ground on every unknown node */
        LIMITED = false;
        stamp_all(c, h);
        if (!gauss(c)) { c->last_iters += it; return false; }
        double dmax = 0;
        for (int r = 0; r < c->m; r++) {
            int node = c->unk[r];
            double nv = c->A[r][c->m], dv = nv - c->v[node];
            double ms = c->max_step > 0 ? c->max_step : 2.0;                /* no node moves more than 2 V per step */
            if (dv > ms) dv = ms;
            if (dv < -ms) dv = -ms;
            if (c_fabs(dv) > dmax) dmax = c_fabs(dv);
            c->v[node] += dv;
        }
        if (dmax < 1e-7 && !LIMITED) { c->last_iters += it; return true; }
    }
    c->last_iters += maxit;
    return false;
}

bool ckt_solve(ckt_t *c, const uint8_t *mask, double h) {
    c->m = 0;
    for (int i = 0; i < c->n; i++) {
        c->map[i] = (i != 0 && mask[i]) ? c->m : -1;
        if (c->map[i] >= 0) c->unk[c->m++] = i;
    }
    if (!c->m) { c->last_ok = true; c->last_iters = 0; return true; }
    c->last_iters = 0;
    double v0[CKT_NODES];
    for (int r = 0; r < c->m; r++) v0[r] = c->v[c->unk[r]];
    c->last_ok = newton(c, h, 400);
    if (!c->last_ok) {
        /* Phase 5b: gmin stepping, as SPICE does when Newton fails from where it stands (a Darlington switched on hard
           can send it away): start again from the voltages it began with, with a large conductance from every node to
           ground, and take that away a decade at a time, each answer the start of the next */
        double g0 = c->gmin, v1[CKT_NODES];
        for (int r = 0; r < c->m; r++) { v1[r] = c->v[c->unk[r]]; c->v[c->unk[r]] = v0[r]; }
        bool ok = true;
        for (double g = 1e-2; g > g0 * 5 && ok; g *= 0.1) { c->gmin = g; ok = newton(c, h, 200); }
        c->gmin = g0;
        c->last_ok = ok && newton(c, h, 200);
        /* when that fails too, the first attempt's last point is kept, as before Phase 5b (some of the board's own
           solves end there, a hair from settled, and are counted as unsettled) */
        if (!c->last_ok) for (int r = 0; r < c->m; r++) c->v[c->unk[r]] = v1[r];
    }
    goto done;
done:
    for (int k = 0; k < c->ne; k++) {
        ckt_elem_t *e = &c->e[k];
        if (e->kind == CK_CS) e->i = !e->present ? 0 : h > 0 ? e->p / h * ((c->v[e->a] - c->v[e->b]) - e->q)
                                                     : 1e4 * ((c->v[e->a] - c->v[e->b]) - e->q);
        else if (e->kind == CK_L) e->i = !e->present ? 0 : h > 0 ? e->q + h / e->p * (c->v[e->a] - c->v[e->b]) : e->q;
        else if (e->kind == CK_BJT) {
            const ckt_bjt_t *m = e->model; double pol = m->pol < 0 ? -1.0 : 1.0;
            bjt_out_t o = bjt_eval(m, pol * (c->v[e->b] - c->v[e->c]), pol * (c->v[e->b] - c->v[e->a]), c->gmin);
            e->i = e->present ? pol * o.ic : 0; e->i2 = e->present ? pol * o.ib : 0;
        }
        else e->i = ckt_branch_current(c, k);
    }
    return c->last_ok;
}

/* Phase 5: the BJTs' currents from the present voltages (after a kept answer is put back without a solve) */
void ckt_bjt_currents(ckt_t *c) {
    for (int k = 0; k < c->ne; k++) {
        ckt_elem_t *e = &c->e[k];
        if (e->kind != CK_BJT) continue;
        const ckt_bjt_t *m = e->model; double pol = m->pol < 0 ? -1.0 : 1.0;
        bjt_out_t o = bjt_eval(m, pol * (c->v[e->b] - c->v[e->c]), pol * (c->v[e->b] - c->v[e->a]), c->gmin);
        e->i = e->present ? pol * o.ic : 0; e->i2 = e->present ? pol * o.ib : 0;
    }
}

void ckt_accept(ckt_t *c, const uint8_t *mask) {
    for (int i = 0; i < c->n; i++) if (mask[i] || i == 0) c->vold[i] = c->v[i];
    for (int k = 0; k < c->ne; k++) {
        ckt_elem_t *e = &c->e[k];
        if (e->kind == CK_CS && e->present && (mask[e->a] || mask[e->b])) e->q = c->v[e->a] - c->v[e->b];
        if (e->kind == CK_L && e->present && (mask[e->a] || mask[e->b])) e->q = e->i;      /* set by the last solve */
    }
}
void ckt_truncate(ckt_t *c, int nodes, int elems) {
    if (nodes < c->n) c->n = nodes;
    if (elems < c->ne) c->ne = elems;
}

/* The current through a two-terminal element, from a to b, at the present voltages (for reports and for the
 * loads one group places on another). MOS: source to drain; LDO: input to output; op-amp: into the output. */
double ckt_branch_current(const ckt_t *c, int k) {
    const ckt_elem_t *e = &c->e[k];
    if (!e->present) return 0;
    double va = c->v[e->a], vb = c->v[e->b];
    switch (e->kind) {
    case CK_R: return (va - vb) / e->p;
    case CK_SW: return (va - vb) / (e->on ? e->p : e->q);
    case CK_LOAD: { double ds, sv = load_s(va - vb, e->q, &ds); return (va - vb) / e->p * sv; }
    case CK_V: return (va - vb - e->p) / e->q;
    case CK_I: return e->p;
    case CK_C: return 0;                                   /* only meaningful inside a time step */
    case CK_CS: return e->i;
    case CK_PSU: { double g; return -psu_current(e->model, va - vb, &g); }   /* a to b: negative while it sources */
    case CK_TAB: { double g; return tab_current(e->model, va - vb, &g); }
    case CK_L: return e->i;
    case CK_DIODE: {
        const ckt_diode_t *m = e->model; double nvt = m->n * CKT_VT, x = (va - vb) / nvt;
        double i = x > 80 ? m->is * c_exp(80) * (1 + x - 80) : m->is * (c_exp(x) - 1);   /* linear beyond e^80 */
        double vd = va - vb;
        if (m->bv > 0) { double xb = -(vd + m->bv) / nvt; if (xb > 40) xb = 40; i -= m->ibv * c_exp(xb); }
        return i;
    }
    default: return e->i;
    }
}
