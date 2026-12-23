/*
 * lab.c — the Circuit Lab (Phase 4); see lab.h. Every value is cited beside it; values marked ASSUMED have no
 * maker's figure behind them and are shown so on screen (D6).
 */
#include "lab.h"

/* ---- the parts, from their data sheets ---------------------------------------------------------------------------- */

/* Breadboards, BusBoard [BPS-DAT-(BB300+BB400)-0001 Rev 5, p. 2, "Solderless BreadBoard Specifications"]: phosphor
   bronze spring clips, nickel plated; rated 36 V, 2 A; 21 to 26 AWG wire. BB400: 30 columns of 5 + 5 holes, four
   rails of 25; BB830 [BPS-DAT-(BB830-KIT)-0001 Rev 1]: 63 columns, four rails of 50. Neither sheet gives a contact
   resistance (the FAQ calls it "relatively high and not very reproducible"): ASSUMED 20 mOhm per contact. */
#define R_CONTACT   0.020
#define BB_RATED_A  2.0
#define BB_RATED_V  36.0
/* Jumper wire: 22 AWG solid copper (within the 21-26 AWG the breadboard takes). Diameter 0.6438 mm by the AWG rule
   d = 0.127 mm x 92^((36 - 22) / 39); annealed copper 1.7241e-8 Ohm m (IACS): 52.97 mOhm per metre. */
#define R_WIRE_PER_M 0.05297

/* LEDs, Kingbright WP7113 (5 mm), each fitted to its data sheet's Forward Current vs. Forward Voltage curve (Ta 25 °C,
   p. 3), read from the graph by program (tools/led_fit.py) and fitted by least squares with a diode and a series
   resistance, V = n Vt ln(I / Is + 1) + I Rs. Fitted range 0.65-19.4 mA (red, green, yellow) and 1.6-30 mA (blue,
   white); within it the fit is within 27 mV of the curve (rms 4-11 mV). For green and yellow the fit reached n = 1,
   the physical limit (their curves rise more steeply at the knee than an ideal junction; below about 1 mA the fit
   gives a little more current than the curve). Ratings from p. 2 (absolute maximum at Ta 25 °C). */
typedef struct { ckt_diode_t d; double rs, if_max, ifp_max, pd_max, vr_max; } lab_led_t;
static const lab_led_t LED[5] = {
    { { 3.692e-12, 3.280, 0, 0 },  6.12, 30e-3, 160e-3, 75e-3,   5.0 },   /* WP7113ID  high-efficiency red,  V.14A */
    { { 1.025e-34, 1.000, 0, 0 }, 14.30, 25e-3, 140e-3, 62.5e-3, 5.0 },   /* WP7113GD  green,                V.12B */
    { { 6.857e-34, 1.000, 0, 0 }, 11.22, 30e-3, 140e-3, 75e-3,   5.0 },   /* WP7113YD  yellow,               V.11B */
    { { 2.198e-12, 4.915, 0, 0 }, 19.49, 30e-3, 150e-3, 120e-3,  5.0 },   /* WP7113QBC/D blue,               V.18B */
    { { 2.756e-12, 4.963, 0, 0 }, 19.46, 30e-3, 150e-3, 120e-3,  5.0 },   /* WP7113QWC/D white,              V.6B  */
};

/* Resistor, Yageo CFR-25 [CFR data sheet V.2, 2023-09-27, p. 4]: 1/4 W at 70 °C, 250 V maximum working voltage. */
#define RES_P_MAX 0.25
#define RES_V_MAX 250.0
/* Pushbutton, Omron B3F [B3F data sheet, p. 4, Characteristics]: contact resistance printed "100 MΩ max." (read as
   100 mOhm: the same table gives insulation resistance as "100 MΩ min.", and a closed contact of 100 MOhm would be
   an open circuit; SPEC 8.36), insulation resistance 100 MOhm min.; bounce time 5 ms max.; switching capacity 1 to
   50 mA at 5 to 24 V DC (resistive load). The bounce's pattern is not given: within the 5 ms, ASSUMED. */
#define BTN_R_ON   0.100
#define BTN_R_OFF  100e6
#define BTN_I_MAX  50e-3
#define BTN_I_MIN  1e-3
#define BTN_BOUNCE 5e-3
/* Potentiometers. Bourns PTV09 [PTV09 data sheet]: ±20 %, residual resistance "500 ohms or ±1 % max.", 0.05 W,
   20 V DC; mechanical angle 280°. Bourns 3362 [3362 data sheet, REV. 03/25]: ±10 %, absolute minimum resistance
   1 % or 2 Ohm whichever is greater, 0.5 W at 70 °C; adjustment angle 240°. The residual is taken at its stated
   maximum (500 Ohm; 1 % of a 10 kOhm trimmer, 100 Ohm), at each end of the track. */
#define PTV09_RESID 500.0
#define PTV09_P_MAX 0.05
#define PTV09_V_MAX 20.0
#define T3362_P_MAX 0.5
/* Ceramic capacitors, Vishay K series [doc. 45171, rev. 05-Sep-2025, p. 1]: 50 V DC rated; insulation resistance at
   rated voltage 100 GOhm or 1000 Ohm F, whichever is less. */
#define CER_V_MAX 50.0
/* Electrolytic capacitors, Nichicon UVR [CAT.8100M]: ±20 % at 120 Hz; leakage after 2 minutes at rated voltage
   0.01 C V (µA, C in µF); tan δ at 120 Hz by rated voltage (6.3 V 0.28 ... 100 V 0.08; add 0.02 per 1000 µF above
   1000 µF), which gives the series resistance tan δ / (2 π 120 Hz C). A reversed electrolytic is flagged beyond
   0.5 V (ASSUMED: the sheet gives no reverse rating). */
static double uvr_tan_delta(double volts, double farads) {
    static const double V[8] = { 6.3, 10, 16, 25, 35, 50, 63, 100 }, T[8] = { 0.28, 0.24, 0.20, 0.16, 0.14, 0.12, 0.10, 0.08 };
    double t = T[7];
    for (int i = 0; i < 8; i++) if (volts <= V[i] + 1e-9) { t = T[i]; break; }
    double uf = farads * 1e6;
    if (uf > 1000) t += 0.02 * (double)(int)((uf - 1) / 1000);
    return t;
}
#define ELEC_REVERSE 0.5
/* Bench supply: a typical adjustable laboratory supply, constant voltage with a current limit, 1 mOhm output
   resistance (ASSUMED: no particular model). */
#define PSU_ROUT 1e-3
/* The multimeter, as on the Bench (D49), with current ranges: 200 mA through a 1 Ohm shunt, 10 A through 10 mOhm
   (a typical handheld meter's burden; ASSUMED). Volts through 10 MOhm. */
#define METER_RV     10e6
#define METER_R_MA   1.0
#define METER_R_A    0.01


/* ---- Phase 5a parts, from their data sheets (D61-D68) --------------------------------------------------------- */

/* RGB LEDs, Kingbright WP154A4SUREQBFZGC (common cathode, V.11A, 2025-03-25) and WP154A4SEJ3VBDZGC/CA (common anode,
   V.5A, 2024-08-29): each colour fitted to its own Forward Current vs. Forward Voltage curve (p. 3, Ta 25 °C) as the
   single LEDs were (tools/rgb_fit.py; fitted 1.2-30 mA, within 27 mV, rms 5-11 mV; VF at 20 mA within 16 mV of the
   tables' typical values). Pins (p. 1): 1 red, 2 common, 3 blue, 4 green. Ratings p. 2: IF, IFP (1/10 duty, 0.1 ms),
   PD, VR 5 V. Order here: red, green, blue. */
static const lab_led_t RGB[2][3] = {
    { { { 2.280e-17, 2.128, 0, 0 },  0.90, 30e-3, 200e-3, 75e-3,    5.0 },     /* CC red   (AlGaInP) */
      { { 1.353e-13, 4.346, 0, 0 }, 21.44, 25e-3, 150e-3, 102.5e-3, 5.0 },     /* CC green (InGaN)   */
      { { 4.725e-13, 4.584, 0, 0 }, 20.11, 30e-3, 150e-3, 120e-3,   5.0 } },   /* CC blue  (InGaN)   */
    { { { 1.964e-12, 3.606, 0, 0 },  3.13, 30e-3, 150e-3, 84e-3,    5.0 },     /* CA red   */
      { { 1.578e-13, 4.372, 0, 0 }, 21.45, 25e-3, 150e-3, 102.5e-3, 5.0 },     /* CA green */
      { { 6.486e-13, 4.645, 0, 0 }, 20.09, 30e-3, 100e-3, 120e-3,   5.0 } },   /* CA blue  */
};

/* Diodes, fitted to the typical curves (tools/part_fit.py): V = n Vt ln(I/Is + 1) + I Rs.
   1N4148 [onsemi 1N914/D Rev. 6, Figs. 3-5]: 1 µA to 800 mA, within 32 mV; VRRM 100 V (breakdown at 100 V, 100 µA:
   the 100 V at 100 µA of the table), IF 300 mA, IFRM 400 mA, PD 500 mW.
   1N4007 [onsemi 1N4001/D Rev. 18, Fig. 1, TC 25 °C]: 0.1 to 4.5 A, within 1.6 mV (below 0.1 A the fit extrapolates);
   VRRM 1000 V (breakdown taken there, at the 10 µA maximum reverse current), IO 1 A, IFSM 30 A (one cycle).
   1N5231B [onsemi 1N5221B/D Rev. 5, p. 2]: VZ 5.1 V at IZT 20 mA, ZZT 17 Ohm max., ZZK 1600 Ohm max. at 0.25 mA,
   IR 5 µA max. at 2 V (printed "mA": SPEC 8.45), VF 1.2 V max. at 200 mA, PD 500 mW. No curve is given: how ZZT
   divides between the junction and a series resistance is ASSUMED (0.1 V n Vt, 12 Ohm); the forward junction is
   ASSUMED (Is 2 nA, n 1.8, 1 Ohm: 1.05 V at 200 mA, under the maximum). Every limit of the table is met. */
typedef struct { ckt_diode_t d; double rs; ckt_diode_t z; double rz; double if_max, ifp_max, pd_max, vr_max; } lab_diode_t;
static const lab_diode_t DIODE[3] = {
    { { 6.1184e-9, 2.0102, 100, 100e-6 }, 0.6334, { 0, 0, 0, 0 }, 0,  300e-3, 400e-3, 500e-3, 100 },
    { { 3.2341e-9, 1.7873, 1000, 10e-6 }, 0.0307, { 0, 0, 0, 0 }, 0,  1.0,    30.0,   3.0,    1000 },
    { { 2.0e-9, 1.8, 0, 0 },               1.0,    { 1.573e-23, 3.8921, 0, 0 }, 12.0, 0.2, 0.2, 500e-3, 0 },
};
/* (the 1N4007's PD is not stated; 3 W stands for "beyond 1 A it is flagged by its current") */

/* Transistors: Gummel-Poon, fitted to each sheet's typical hFE, VBE(on), VCE(sat) and VBE(sat) curves
   (tools/part_fit.py, output in tools/part_fit-output.txt).
   BC547B [onsemi BC546/D Rev. 8]: hFE within 9.3 %, VBE within 29 mV, saturation within 48 mV; VAF ASSUMED 80 V
   (no output curve or h-parameter is given). VCEO 45 V (at 1 mA), VEBO 6 V, IC 100 mA, PD 625 mW. Pins C B E.
   P2N2222A [onsemi P2N2222A/D Rev. 7]: hFE within 5.4 %, VBE within 16 mV, saturation within 26 mV; VAF fitted from
   the 1 V and 10 V hFE curves. VCEO 40 V (at 10 mA), VEBO 6 V, IC 600 mA, PD 625 mW. Pins C B E.
   2N3906 [onsemi 2N3906/D Rev. 4]: hFE within 10.2 %, VBE within 15 mV, saturation within 33 mV; VAF 67 V from hoe.
   VCEO 40 V (at 1 mA), VEBO 5 V, IC 200 mA, PD 625 mW. Pins E B C.
   In each fit BF ran to its bound (the recombination term ISE carries the base current at small currents) and BR
   near its bound: the parameters reproduce the curves; they are not to be read one by one as physical (SPEC 8.46).
   Breakdown: a diode from emitter to collector conducting at VCEO with the test current of the table (the
   avalanche the sheets rate). */
typedef struct { ckt_bjt_t m; double rb, rc, re; ckt_diode_t bd; double ic_max, pd_max, vceo, vebo; uint8_t pin_c, pin_b, pin_e; } lab_bjt_t;
static const lab_bjt_t BJT[3] = {
    { { 1.9354e-14, 924.15, 1.0172, 2.9107e-15, 1.2081, 0.2918, 0.9483, 80.0, 19.999, +1 }, 4.28, 1.971, 1.5160,
      { 1e-40, 1, 45, 1e-3 }, 100e-3, 625e-3, 45, 6, 0, 1, 2 },
    { { 5.7418e-14, 1000.0, 1.0231, 3.1459e-14, 1.2622, 0.3064, 0.5167, 65.5, 20.0, +1 }, 2.47, 0.296, 0.0392,
      { 1e-40, 1, 40, 10e-3 }, 600e-3, 625e-3, 40, 6, 0, 1, 2 },
    { { 1.4950e-14, 1000.0, 1.0378, 1.4646e-15, 1.1662, 0.0648, 0.6533, 67.0, 12.365, -1 }, 2.35, 1.586, 0.2497,
      { 1e-40, 1, 40, 1e-3 }, 200e-3, 625e-3, 40, 5, 2, 1, 0 },
};
/* MOSFETs: the solver's level-1 model with theta, and series RS, fitted to the output and transfer curves.
   2N7000 [onsemi 2N7000/D Rev. 8, Figs. 1-2]: within 17 % over 14 points (within 7 % at VGS 5 V); VGS(th) 0.8-3.0 V,
   VDSS 60 V (at 10 mA), VGS ±20 V, ID 200 mA (500 mA pulsed), PD 350 mW. Pins S G D.
   IRLZ44NPbF [Infineon Rev. 2.1, Figs. 1 and 3]: within 16 % over 12 points; RDS(on) 22, 25, 35 mOhm max. at VGS
   10, 5, 4 V; VDSS 55 V (at 250 µA), VGS ±16 V, VSD 1.3 V max. at 25 A. ID 47 A and PD 110 W hold with the case at
   25 °C; standing in a breadboard without a heat sink, RthJA 62 °C/W allows (175 - 25) / 62 = 2.4 W. Pins G D S.
   The body diodes are not characterised by curves: ASSUMED Is 6 nA, n 2.0 (a small-signal junction) for the
   2N7000; Is 88 nA, n 1.5 for the IRLZ44N (1.0 V at 25 A with 10 mOhm, under the 1.3 V maximum); each breaks
   down at its VDSS. */
typedef struct { ckt_mos_t m; double rs, rd; ckt_diode_t body; double body_rs, id_max, idp_max, pd_max, vds_max, vgs_max; uint8_t pin_d, pin_g, pin_s; } lab_mos_t;
static const lab_mos_t MOS[2] = {
    { { 1.8949, 0.10191, 0.0, 0.11311 }, 0.0, 0.0, { 6.1e-9, 2.0, 60, 10e-3 }, 0.6, 200e-3, 500e-3, 350e-3, 60, 20, 2, 1, 0 },
    { { 2.0985, 63.701, 0.02590, 0.0 }, 0.01498, 0.0, { 8.8e-8, 1.5, 55, 250e-6 }, 0.010, 47, 160, 2.4, 55, 16, 1, 0, 2 },
};

/* Buzzers. Same Sky (CUI) CEM-1205-IC, internally driven [04/23/2021]: rated 5.0 V, operating 3.0-6.0 V, 30 mA max.,
   2400 Hz; its current against voltage read from "Voltage vs. Current Consumption" (p. 2) at 0.5 V steps. Below 3 V
   the sheet says nothing: ASSUMED a straight line to 0 at 0 V, and silent. Reversed: ASSUMED 1 MOhm (the sheet marks
   + and - and gives nothing else).
   CEM-1206S, externally driven [02/11/2025]: coil 47 Ohm typ. (40-54), rated 5 V peak, operating 3-8 V peak, 45 mA
   max. at 5 V, 2400 Hz square wave, half duty. Modelled as its coil resistance alone: no inductance is given (SPEC
   8.47: a pure 47 Ohm would draw 53 mA in the sheet's test, above its 45 mA maximum). */
static const double BZ_V[8] = { 0, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0 };
static const double BZ_I[8] = { 0, 13.3e-3, 19.3e-3, 23.2e-3, 25.7e-3, 27.5e-3, 28.9e-3, 30.0e-3 };
static const ckt_tab_t BUZZ_ACTIVE = { 8, BZ_V, BZ_I, 1e6 };
#define BZ_ACTIVE_VMIN 3.0
#define BZ_ACTIVE_VMAX 6.0
#define BZ_PASSIVE_R   47.0
#define BZ_PASSIVE_VMAX 8.0
#define BZ_PASSIVE_DRIVE 1.0          /* a passive buzzer's drive counts as "on" above 1 V (ASSUMED, for the frequency) */

/* NTC thermistor, Vishay NTCLE100E3103 [doc. 29049]: R25 10 kOhm (±2, 3 or 5 %), B25/85 3977 K (±0.75 %); R(T) by
   the sheet's extended Steinhart-Hart law, R = R25 exp(A + B/T + C/T^2 + D/T^3), material 9 [p. 7]: A -14.6337,
   B 4791.842, C -115334, D -3.730535e6. Dissipation factor 7 mW/K; 500 mW at 55 °C; -40 to +125 °C. Its own heating
   (P / 7 mW/K) is reported, not applied (SPEC 8.48). */
#define NTC_R25 10e3
#define NTC_DELTA 7e-3
#define NTC_P_MAX 0.5
static double ntc_r(double celsius) {
    double T = celsius + 273.15;
    return NTC_R25 * c_exp(-14.6337 + 4791.842 / T - 115334.0 / (T * T) - 3.730535e6 / (T * T * T));
}
/* LM35 [TI SNIS159H]: 10 mV/°C; quiescent 56 µA at 5 V; load regulation 0.4 mV/mA typ. (an output resistance of
   0.4 Ohm); output current 10 mA absolute maximum; supply 4-30 V. Its output only sources (the basic circuit cannot go
   below about 2 °C: "minimum temperature for rate accuracy" 1.5 °C typ., so the output's floor is taken as 15 mV).
   It needs 4 V of supply at 1.5 V out: 2.5 V of headroom, taken as its dropout (ASSUMED beyond that). */
#define LM35_RO   0.4
#define LM35_IQ   56e-6
#define LM35_VDO  2.5
#define LM35_FLOOR 0.015
#define LM35_I_MAX 10e-3
#define LM35_VS_MIN 4.0
/* Relay, Songle SRD-05VDC-SL-C ("L", 0.36 W): coil 70 Ohm ±10 %, 71.4 mA, pull-in 75 % max. (3.75 V), drop-out 10 %
   min. (0.5 V), 120 % max. (6 V); contacts 100 mOhm max., 100 MOhm insulation; form C 7 A at 28 V DC (10 A 125 V
   AC); operate 10 ms max., release 5 ms max.; the reference graph gives 6.8 ms and 2.85 ms at 0.36 W. The coil's
   inductance is not given: the armature is taken to travel in 2.85 ms both ways (the release time, when the coil's
   current stops at once), so the 6.8 ms operate time leaves 3.95 ms for the current to reach the pull-in 75 %:
   tau = 3.95 ms / ln 4, L = 70 Ohm x tau = 0.1995 H (DERIVED, D66). Pull-in and drop-out are taken at the sheet's
   limits. A 10 kOhm across the coil (ASSUMED) stands for its losses and capacitance, so that switching it off without
   a diode gives a large but finite spike (about 700 V). */
#define RLY_R      70.0
#define RLY_L      0.1995
#define RLY_RPAR   10e3
#define RLY_I_PULL (0.75 * 5.0 / 70.0)
#define RLY_I_DROP (0.10 * 5.0 / 70.0)
#define RLY_TRANSIT_CYC 45600u          /* 2.85 ms at 16 MHz */
#define RLY_R_ON   0.100
#define RLY_R_OFF  100e6
#define RLY_V_MAX  6.0
#define RLY_A_MAX  7.0

/* ---- the Uno's header sockets and pins ----------------------------------------------------------------------- */
const char *const LAB_SOCKET[LAB_SOCKETS] = {
    /* POWER 1-8 */ "", "+5V", "RESET", "+3V3", "+5V", "GND", "GND", "VIN",
    /* IOH 1-10  */ "IO8", "IO9", "SS", "MOSI", "MISO", "SCK", "GND", "AREF", "AD4/SDA", "AD5/SCL",
    /* IOL 1-8   */ "IO0", "IO1", "IO2", "IO3", "IO4", "IO5", "IO6", "IO7",
    /* AD 1-6    */ "AD0", "AD1", "AD2", "AD3", "AD4/SDA", "AD5/SCL" };
/* port 0 B, 1 C, 2 D; the board's driver: 'K' PB5, '0' PD0, '1' PD1, 'G' a BC_GPIO pin */
const lab_pin_t LAB_PIN[LAB_NPINS] = {
    { 2, 0, '0', -1, "IO0" }, { 2, 1, '1', -1, "IO1" }, { 2, 2, 'G', 0, "IO2" }, { 2, 3, 'G', 1, "IO3" },
    { 2, 4, 'G', 2, "IO4" }, { 2, 5, 'G', 3, "IO5" }, { 2, 6, 'G', 4, "IO6" }, { 2, 7, 'G', 5, "IO7" },
    { 0, 0, 'G', 6, "IO8" }, { 0, 1, 'G', 7, "IO9" }, { 0, 2, 'G', 8, "SS" }, { 0, 3, 'G', 9, "MOSI" },
    { 0, 4, 'G', 10, "MISO" }, { 0, 5, 'K', -1, "SCK" },
    { 1, 0, 'G', 11, "AD0" }, { 1, 1, 'G', 12, "AD1" }, { 1, 2, 'G', 13, "AD2" }, { 1, 3, 'G', 14, "AD3" },
    { 1, 4, 'G', 15, "AD4/SDA" }, { 1, 5, 'G', 16, "AD5/SCL" } };

int lab_pin_of(int port, int bit) {
    for (int i = 0; i < LAB_NPINS; i++) if (LAB_PIN[i].port == port && LAB_PIN[i].bit == bit) return i;
    return -1;
}

/* ---- small helpers -------------------------------------------------------------------------------------------- */
static bool same(const char *a, const char *b) { while (*a && *a == *b) { a++; b++; } return *a == *b; }
static void zero(void *p, uint32_t n) { uint8_t *q = p; while (n--) *q++ = 0; }
static uint32_t xs(lab_t *L) { uint32_t x = L->rng; x ^= x << 13; x ^= x >> 17; x ^= x << 5; return L->rng = x; }
static double fabs_(double x) { return x < 0 ? -x : x; }

void lab_init(lab_t *L) { zero(L, sizeof *L); L->rng = 2463534242u; L->next_step = L->next_bounce = UINT64_MAX; }

/* ---- parsing -------------------------------------------------------------------------------------------------- */
typedef struct { const char *s, *end; } cur_t;
static void skip_space(cur_t *c) { while (c->s < c->end && (*c->s == ' ' || *c->s == '\t' || *c->s == '\r')) c->s++; }
static bool word(cur_t *c, char *out, int max) {
    skip_space(c);
    int n = 0;
    while (c->s < c->end && *c->s != ' ' && *c->s != '\t' && *c->s != '\n' && *c->s != '\r') { if (n < max - 1) out[n++] = *c->s; c->s++; }
    out[n] = 0;
    return n > 0;
}
static bool number(cur_t *c, double *v) {
    char w[40];
    if (!word(c, w, sizeof w)) return false;
    /* a decimal number with an optional exponent, parsed without the C library */
    const char *p = w; double sign = 1, x = 0, frac = 0.1; int e = 0, es = 1; bool any = false;
    if (*p == '-') { sign = -1; p++; } else if (*p == '+') p++;
    while (*p >= '0' && *p <= '9') { x = x * 10 + (*p++ - '0'); any = true; }
    if (*p == '.') { p++; while (*p >= '0' && *p <= '9') { x += (*p++ - '0') * frac; frac *= 0.1; any = true; } }
    if (*p == 'e' || *p == 'E') { p++; if (*p == '-') { es = -1; p++; } else if (*p == '+') p++; while (*p >= '0' && *p <= '9') e = e * 10 + (*p++ - '0'); }
    if (!any || *p) return false;
    while (e-- > 0) x = es > 0 ? x * 10 : x / 10;
    *v = sign * x;
    return true;
}

/* ---- the circuit ------------------------------------------------------------------------------------------- */
static const char *name_for(lab_t *L, int *used, char kind, int a, int b2) {
    if (*used >= LAB_MAX_NAMES) return "LAB?";
    char *s = L->names[(*used)++];
    int n = 0;
    s[n++] = 'L'; s[n++] = kind;
    char d[8]; int k = 0; int x = a < 0 ? 0 : a;
    do { d[k++] = (char)('0' + x % 10); x /= 10; } while (x && k < 7);
    while (k) s[n++] = d[--k];
    if (b2 >= 0) {                                   /* Phase 5b: two digits when needed (a ULN2003A has 14 inner nodes) */
        s[n++] = '.';
        if (b2 >= 10) s[n++] = (char)('0' + b2 / 10 % 10);
        s[n++] = (char)('0' + b2 % 10);
    }
    s[n] = 0;
    return s;
}

/* The node of a hole: a breadboard strip, or the board's net behind a header socket. */
static int node_of(lab_t *L, bc_t *b, int hole, int *used, bool *ok) {
    if (hole >= LAB_HOLE_SOCKET) {
        int k = hole - LAB_HOLE_SOCKET;
        if (k < 0 || k >= LAB_SOCKETS) { *ok = false; return 0; }
        const char *net = LAB_SOCKET[k];
        if (!net[0]) return ckt_node(&b->ckt, name_for(L, used, 'N', k, -1));   /* the unconnected pin */
        int n = ckt_find(&b->ckt, net);
        if (n < 0) { *ok = false; return 0; }
        for (int i = 0; i < LAB_NPINS; i++) if (same(LAB_PIN[i].net, net)) L->touches[i] = true;
        if (same(net, "AREF")) L->touch_aref = true;
        return n;
    }
    int col = hole / 16, row = hole % 16, cols = L->board == 400 ? 30 : 63;
    if (hole < 0 || col >= cols || row > 13) { *ok = false; return 0; }
    if (row >= 10) return ckt_node(&b->ckt, name_for(L, used, 'R', row - 10, -1));     /* the four rails */
    return ckt_node(&b->ckt, name_for(L, used, 'S', col, row < 5 ? 0 : 1));          /* a column's five holes */
}

static int add(bc_t *b, ckt_kind_t k, int a, int c, double p, double q, const void *model) {
    return ckt_add(&b->ckt, k, a, c, p, q, model, 0);
}

void lab_clear(lab_t *L, bc_t *b) {
    bc_lab_reset(b);
    uint32_t rng = L->rng;
    lab_init(L);
    L->rng = rng;
}

static void cache_clear(lab_t *L) { for (int i = 0; i < LAB_CACHE; i++) L->cok[i] = false; }

#include "lab5b.c"

int lab_load(lab_t *L, bc_t *b, const char *text, uint32_t len) {
    lab_clear(L, b);
    L->board = 830;
    cur_t c = { text, text + len };
    int used = 0;
    bool ok = true;
    while (c.s < c.end && ok) {
        char w[16];
        skip_space(&c);
        if (c.s < c.end && *c.s == '\n') { c.s++; continue; }
        if (!word(&c, w, sizeof w)) break;
        if (same(w, "board")) {
            double v; if (!number(&c, &v)) ok = false; else L->board = v < 600 ? 400 : 830;
        } else {
            if (L->n >= LAB_MAX_PARTS) { ok = false; break; }
            lab_part_t *p = &L->p[L->n];
            zero(p, sizeof *p);
            int nh = 2; double x[5] = { 0 }; int nx = 0;
            switch (w[0]) {
            case 'R': p->kind = LP_RES;    nx = 1; break;
            case 'L': p->kind = LP_LED;    nx = 1; break;
            case 'B': p->kind = LP_BUTTON; nh = 4; break;
            case 'P': p->kind = LP_POT;    nh = 3; nx = 2; break;
            case 'C': p->kind = LP_CER;    nx = 1; break;
            case 'E': p->kind = LP_ELEC;   nx = 2; break;
            case 'W': p->kind = LP_WIRE;   nx = 1; break;
            case 'S': p->kind = LP_PSU;    nx = 3; break;
            case 'M': p->kind = LP_METER;  nx = 1; break;
            case 'G': p->kind = LP_RGB;    nh = 4; nx = 1; break;
            case 'D': p->kind = LP_DIODE;  nx = 1; break;
            case 'Q': p->kind = LP_BJT;    nh = 3; nx = 1; break;
            case 'F': p->kind = LP_MOS;    nh = 3; nx = 1; break;
            case 'Z': p->kind = LP_BUZZ;   nx = 1; break;
            case 'N': p->kind = LP_NTC;    break;
            case 'K': p->kind = LP_LM35;   nh = 3; break;
            case 'Y': p->kind = LP_RELAY;  nh = 5; break;
            case 'J': p->kind = LP_SERVO;  nh = 3; break;
            case 'U': p->kind = LP_SONAR;  nh = 4; break;
            case 'I': p->kind = LP_PIR;    nh = 3; break;
            case 'O': p->kind = LP_DS18B20; nh = 3; break;
            case 'H': p->kind = LP_DHT;    nh = 4; nx = 1; break;
            case 'A': p->kind = LP_ENCODER; nh = 5; break;
            case 'V': {                                  /* the type comes first: it decides the number of pins */
                double ty; p->kind = LP_HBRIDGE;
                if (!number(&c, &ty)) { ok = false; break; }
                p->model = (uint8_t)(ty != 0); nh = p->model ? 15 : 16; break;
            }
            case 'u': p->kind = LP_ULN;     nh = 16; break;
            case 'm': p->kind = LP_MOTOR;   break;
            case 'p': p->kind = LP_STEPPER; nh = 5; break;
            default: ok = false;
            }
            if (!ok || w[1]) { ok = false; break; }
            for (int i = 0; i < nh; i++) { double h; if (!number(&c, &h)) { ok = false; break; } p->hole[i] = (int16_t)h; }
            for (int i = 0; i < nx && ok; i++) if (!number(&c, &x[i])) ok = false;
            if (!ok) break;
            switch (p->kind) {
            case LP_RES:  p->value = x[0]; if (p->value <= 0) ok = false; break;
            case LP_LED:  p->colour = (uint8_t)(x[0] < 0 ? 0 : x[0] > 4 ? 4 : x[0]); break;
            case LP_POT:  p->value = x[0]; p->model = (uint8_t)(x[1] != 0); p->pos = 0.5; if (p->value <= 0) ok = false; break;
            case LP_CER:  p->value = x[0]; if (p->value <= 0) ok = false; break;
            case LP_ELEC: p->value = x[0]; p->volts = x[1]; if (p->value <= 0 || p->volts <= 0) ok = false; break;
            case LP_WIRE: p->value = x[0] < 0 ? 0 : x[0]; break;
            case LP_PSU:  p->volts = x[0]; p->amps = x[1]; p->on = x[2] != 0; break;
            case LP_METER: p->mode = (uint8_t)(x[0] < 0 ? 0 : x[0] > 5 ? 5 : x[0]); break;
            case LP_RGB:  p->model = (uint8_t)(x[0] != 0); break;
            case LP_DIODE: p->model = (uint8_t)(x[0] < 0 ? 0 : x[0] > 2 ? 2 : x[0]); break;
            case LP_BJT:  p->model = (uint8_t)(x[0] < 0 ? 0 : x[0] > 2 ? 2 : x[0]); break;
            case LP_MOS:  p->model = (uint8_t)(x[0] != 0); break;
            case LP_BUZZ: p->model = (uint8_t)(x[0] != 0); break;
            case LP_DHT:  p->model = (uint8_t)(x[0] != 0); break;
            default: break;
            }
            p->temp = 25.0;
            p->relay_at = UINT64_MAX;
            p->low = true;
            L->n++;
        }
        while (c.s < c.end && *c.s != '\n') c.s++;
    }
    if (!ok) { lab_clear(L, b); return -1; }

    /* the elements, part by part (D56) */
    ckt_t *k = &b->ckt;
    for (int i = 0; i < L->n && ok; i++) {
        lab_part_t *p = &L->p[i];
        int nh = dev_kind(p->kind) ? dev_holes(p) : p->kind == LP_BUTTON || p->kind == LP_RGB ? 4
                 : p->kind == LP_POT || p->kind == LP_BJT || p->kind == LP_MOS || p->kind == LP_LM35 ? 3 : p->kind == LP_RELAY ? 5 : 2;
        for (int h = 0; h < nh; h++) p->node[h] = node_of(L, b, p->hole[h], &used, &ok);
        if (!ok) break;
        int a = p->node[0], c2 = p->node[1];
        double rc2 = 2 * R_CONTACT;
        switch (p->kind) {
        case LP_RES:
            p->el[0] = add(b, CK_R, a, c2, p->value + rc2, 0, 0);
            break;
        case LP_LED: {
            const lab_led_t *m = &LED[p->colour];
            p->inner[0] = ckt_node(k, name_for(L, &used, 'D', i, -1));
            p->el[0] = ckt_add(k, CK_DIODE, a, p->inner[0], 0, 0, &m->d, 0);
            p->el[1] = add(b, CK_R, p->inner[0], c2, m->rs + rc2, 0, 0);
            break;
        }
        case LP_BUTTON:
            /* legs 1 and 2 are one conductor, 3 and 4 the other; the contact joins the two */
            p->inner[0] = ckt_node(k, name_for(L, &used, 'B', i, 0));
            p->inner[1] = ckt_node(k, name_for(L, &used, 'B', i, 1));
            p->el[0] = add(b, CK_SW, p->inner[0], p->inner[1], BTN_R_ON, BTN_R_OFF, 0);
            k->e[p->el[0]].on = 0;
            add(b, CK_R, p->node[0], p->inner[0], R_CONTACT, 0, 0); add(b, CK_R, p->node[1], p->inner[0], R_CONTACT, 0, 0);
            add(b, CK_R, p->node[2], p->inner[1], R_CONTACT, 0, 0); add(b, CK_R, p->node[3], p->inner[1], R_CONTACT, 0, 0);
            break;
        case LP_POT:
            /* the track from pin 1 to the wiper and from the wiper to pin 3; then the wiper to pin 2 */
            p->inner[0] = ckt_node(k, name_for(L, &used, 'W', i, -1));
            p->el[0] = add(b, CK_R, p->node[0], p->inner[0], 1, 0, 0);
            p->el[1] = add(b, CK_R, p->inner[0], p->node[2], 1, 0, 0);
            p->el[2] = add(b, CK_R, p->inner[0], p->node[1], R_CONTACT, 0, 0);
            break;
        case LP_CER: {
            double ir = 1000.0 / p->value; if (ir > 100e9) ir = 100e9;
            p->el[0] = add(b, CK_CS, a, c2, p->value, 0, 0);
            p->el[1] = add(b, CK_R, a, c2, ir, 0, 0);
            break;
        }
        case LP_ELEC: {
            double esr = uvr_tan_delta(p->volts, p->value) / (2 * 3.141592653589793 * 120.0 * p->value);
            double leak = p->volts / (0.01 * (p->value * 1e6) * p->volts * 1e-6);      /* V / (0.01 C V µA) */
            p->inner[0] = ckt_node(k, name_for(L, &used, 'E', i, -1));
            p->el[0] = add(b, CK_R, a, p->inner[0], esr + rc2, 0, 0);
            p->el[1] = add(b, CK_CS, p->inner[0], c2, p->value, 0, 0);
            p->el[2] = add(b, CK_R, a, c2, leak, 0, 0);
            break;
        }
        case LP_WIRE: {
            double rc = (p->hole[0] >= LAB_HOLE_SOCKET ? R_CONTACT : R_CONTACT) + R_CONTACT;   /* one contact at each end */
            p->el[0] = add(b, CK_R, a, c2, p->value * R_WIRE_PER_M + rc, 0, 0);
            break;
        }
        case LP_PSU:
            p->psu.vset = p->volts; p->psu.ilim = p->amps; p->psu.rout = PSU_ROUT + rc2;
            p->el[0] = ckt_add(k, CK_PSU, a, c2, 0, 0, &p->psu, 0);
            k->e[p->el[0]].present = p->on && p->amps > 0;
            break;
        case LP_METER:
            if (p->mode == LM_VOLTS) p->el[0] = add(b, CK_R, a, c2, METER_RV, 0, 0);
            else if (p->mode == LM_MA) p->el[0] = add(b, CK_R, a, c2, METER_R_MA + rc2, 0, 0);
            else if (p->mode == LM_AMPS) p->el[0] = add(b, CK_R, a, c2, METER_R_A + rc2, 0, 0);
            else p->el[0] = -1;                                  /* ohms, diode, continuity: one-off solves */
            break;
        case LP_RGB: {
            /* pins 1 red, 2 common, 3 blue, 4 green; each colour a diode and its series resistance, as the LEDs */
            static const uint8_t PIN_OF[3] = { 0, 3, 2 };         /* red, green, blue -> pin index */
            for (int c = 0; c < 3; c++) {
                const lab_led_t *m = &RGB[p->model][c];
                int pin = p->node[PIN_OF[c]], com = p->node[1];
                int an = p->model ? com : pin, ca = p->model ? pin : com;
                p->inner[c] = ckt_node(k, name_for(L, &used, 'G', i, c));
                p->el[2 * c] = ckt_add(k, CK_DIODE, an, p->inner[c], 0, 0, &m->d, 0);
                p->el[2 * c + 1] = add(b, CK_R, p->inner[c], ca, m->rs + rc2, 0, 0);
            }
            break;
        }
        case LP_DIODE: {
            const lab_diode_t *m = &DIODE[p->model];
            p->inner[0] = ckt_node(k, name_for(L, &used, 'D', i, -1));
            p->el[0] = ckt_add(k, CK_DIODE, a, p->inner[0], 0, 0, &m->d, 0);
            p->el[1] = add(b, CK_R, p->inner[0], c2, m->rs + rc2, 0, 0);
            if (m->rz > 0) {                                   /* the Zener's breakdown: cathode to anode */
                p->inner[1] = ckt_node(k, name_for(L, &used, 'Z', i, -1));
                p->el[2] = ckt_add(k, CK_DIODE, c2, p->inner[1], 0, 0, &m->z, 0);
                p->el[3] = add(b, CK_R, p->inner[1], a, m->rz + rc2, 0, 0);
            }
            break;
        }
        case LP_BJT: {
            const lab_bjt_t *m = &BJT[p->model];
            int nc = p->node[m->pin_c], nb = p->node[m->pin_b], ne = p->node[m->pin_e];
            p->inner[0] = ckt_node(k, name_for(L, &used, 'Q', i, 0));     /* C', B', E' inside the series resistances */
            p->inner[1] = ckt_node(k, name_for(L, &used, 'Q', i, 1));
            p->inner[2] = ckt_node(k, name_for(L, &used, 'Q', i, 2));
            p->el[0] = ckt_add5(k, CK_BJT, p->inner[0], p->inner[1], p->inner[2], 0, 0, &m->m, 0);
            p->el[1] = add(b, CK_R, nc, p->inner[0], m->rc + R_CONTACT, 0, 0);
            p->el[2] = add(b, CK_R, nb, p->inner[1], m->rb + R_CONTACT, 0, 0);
            p->el[3] = add(b, CK_R, ne, p->inner[2], m->re + R_CONTACT, 0, 0);
            /* the avalanche at VCEO: NPN, from emitter to collector; PNP, from collector to emitter */
            if (m->m.pol > 0) p->el[4] = ckt_add(k, CK_DIODE, p->inner[2], p->inner[0], 0, 0, &m->bd, 0);
            else p->el[4] = ckt_add(k, CK_DIODE, p->inner[0], p->inner[2], 0, 0, &m->bd, 0);
            break;
        }
        case LP_MOS: {
            const lab_mos_t *m = &MOS[p->model];
            int nd = p->node[m->pin_d], ng = p->node[m->pin_g], ns = p->node[m->pin_s];
            p->inner[0] = ckt_node(k, name_for(L, &used, 'F', i, 0));     /* D', S' */
            p->inner[1] = ckt_node(k, name_for(L, &used, 'F', i, 1));
            p->inner[2] = ckt_node(k, name_for(L, &used, 'F', i, 2));     /* the body diode's inside */
            p->el[0] = ckt_add5(k, CK_NMOS, p->inner[0], ng, p->inner[1], 0, 0, &m->m, 0);
            p->el[1] = add(b, CK_R, nd, p->inner[0], m->rd + R_CONTACT, 0, 0);
            p->el[2] = add(b, CK_R, ns, p->inner[1], m->rs + R_CONTACT, 0, 0);
            p->el[3] = ckt_add(k, CK_DIODE, p->inner[1], p->inner[2], 0, 0, &m->body, 0);
            p->el[4] = add(b, CK_R, p->inner[2], p->inner[0], m->body_rs, 0, 0);
            break;
        }
        case LP_BUZZ:
            if (p->model == 0) p->el[0] = ckt_add(k, CK_TAB, a, c2, 0, 0, &BUZZ_ACTIVE, 0);
            else p->el[0] = add(b, CK_R, a, c2, BZ_PASSIVE_R + rc2, 0, 0);
            break;
        case LP_NTC:
            p->el[0] = add(b, CK_R, a, c2, ntc_r(p->temp) + rc2, 0, 0);
            break;
        case LP_LM35:
            /* +VS, VOUT, GND: the output as a source-only regulator whose target is the temperature */
            p->ldo.vnom = 0.01 * p->temp; p->ldo.vdo = LM35_VDO; p->ldo.rout = LM35_RO + R_CONTACT; p->ldo.iq = LM35_IQ;
            p->el[0] = ckt_add5(k, CK_LDO, p->node[0], p->node[1], p->node[2], 0, 0, &p->ldo, 0);
            break;
        case LP_RELAY: {
            /* coil1 - 70 Ohm - L - coil2, 10 kOhm across; COM-NO closes when energised, COM-NC when not */
            p->inner[0] = ckt_node(k, name_for(L, &used, 'Y', i, -1));
            p->el[0] = ckt_add(k, CK_L, p->inner[0], p->node[1], RLY_L, 0, 0, 0);
            p->el[1] = add(b, CK_R, p->node[0], p->inner[0], RLY_R + rc2, 0, 0);
            p->el[2] = add(b, CK_R, p->node[0], p->node[1], RLY_RPAR, 0, 0);
            p->el[3] = add(b, CK_SW, p->node[2], p->node[3], RLY_R_ON + rc2, RLY_R_OFF, 0);
            p->el[4] = add(b, CK_SW, p->node[2], p->node[4], RLY_R_ON + rc2, RLY_R_OFF, 0);
            k->e[p->el[3]].on = 0; k->e[p->el[4]].on = 1;
            break;
        }
        default:
            if (dev_kind(p->kind) && !dev_build(L, b, i, &used)) ok = false;
            break;
        }
        if (k->n >= CKT_NODES || k->ne >= CKT_ELEMS - 4) ok = false;
    }
    if (!ok) { lab_clear(L, b); return -1; }

    /* the mask: the lab's own nodes, the board nets it reaches (except the rails, which the board keeps), and the
       board's small groups those nets belong to */
    zero(L->mask, sizeof L->mask);
    for (int i = b->n_board; i < k->n; i++) L->mask[i] = 1;
    for (int i = 0; i < LAB_NPINS; i++) if (L->touches[i]) L->mask[ckt_find(k, LAB_PIN[i].net)] = 1;
    if (L->touch_aref) L->mask[ckt_find(k, "AREF")] = 1;
    bc_lab_mask(b, L->mask);
    L->nm = 0;
    for (int i = 1; i < k->n; i++) if (L->mask[i]) L->mnodes[L->nm++] = i;
    for (int i = 0; i < LAB_NPINS; i++) if (L->touches[i] && LAB_PIN[i].which == 'G') b->gpio_lab[LAB_PIN[i].gpio] = true;
    L->dynamic = false;
    for (int e = b->ne_board; e < k->ne; e++) if (k->e[e].kind == CK_CS || k->e[e].kind == CK_L) L->dynamic = true;
    for (int i = 0; i < L->n; i++) if (L->p[i].kind == LP_MOTOR) L->dynamic = true;     /* its speed is a state */
    L->hmax = 10e-3;
    zero(L->hold, sizeof L->hold);                   /* (the static solve sees the lab's capacitors as they are) */
    L->loaded = L->n > 0;
    L->t_acc = L->t_sum = L->t_acc_sum = UINT64_MAX;   /* set by the first event */
    L->next_step = L->next_bounce = UINT64_MAX;
    cache_clear(L);
    return L->n;
}

/* ---- controls ------------------------------------------------------------------------------------------------ */
void lab_pot(lab_t *L, int i, double pos) {
    if (i < 0 || i >= L->n || L->p[i].kind != LP_POT) return;
    L->p[i].pos = pos < 0 ? 0 : pos > 1 ? 1 : pos;
    cache_clear(L);
}
void lab_set(lab_t *L, bc_t *b, int i, int key, double v) {
    if (i < 0 || i >= L->n || key < 0 || key > 9) return;
    lab_part_t *p = &L->p[i];
    if (key == LAB_SET_TEMP) { lab_temp(L, i, v); return; }
    uint64_t now = L->t_acc == UINT64_MAX ? 0 : L->t_acc;
    if (dev_kind(p->kind)) dev_setting(L, b, p, key, v, now);
    cache_clear(L);
}
void lab_temp(lab_t *L, int i, double celsius) {
    if (i < 0 || i >= L->n || (L->p[i].kind != LP_NTC && L->p[i].kind != LP_LM35 && L->p[i].kind != LP_DS18B20
        && L->p[i].kind != LP_DHT && L->p[i].kind != LP_SONAR)) return;
    L->p[i].temp = celsius < -55 ? -55 : celsius > 150 ? 150 : celsius;
    cache_clear(L);
}
void lab_psu(lab_t *L, int i, double volts, double amps, bool on) {
    if (i < 0 || i >= L->n || L->p[i].kind != LP_PSU) return;
    lab_part_t *p = &L->p[i];
    p->volts = volts < 0 ? 0 : volts; p->amps = amps < 0 ? 0 : amps; p->on = on;
    cache_clear(L);
}
/* The contact bounces when the button is pressed and when it is released: a few closings and openings within the
 * data sheet's 5 ms (their number and spacing ASSUMED: 1 to 4 bounces, spread at random over 0.5-5 ms, from a
 * fixed pseudo-random sequence so that a run can be repeated exactly). */
void lab_button(lab_t *L, int i, bool pressed, uint64_t now) {
    if (i < 0 || i >= L->n || L->p[i].kind != LP_BUTTON) return;
    lab_part_t *p = &L->p[i];
    if (p->want == pressed) return;
    p->want = pressed;
    p->presses++;
    uint32_t total = 8000u + xs(L) % 72001u;                    /* 0.5 to 5 ms, in cycles */
    int bounces = 1 + (int)(xs(L) % 4u), n = 2 * bounces;         /* each bounce: away from the new state, and back */
    uint64_t at[12]; int k = 0;
    for (int j = 0; j < n; j++) at[j] = now + 16u + xs(L) % total;
    for (int a = 0; a < n; a++) for (int c = a + 1; c < n; c++) if (at[c] < at[a]) { uint64_t t = at[a]; at[a] = at[c]; at[c] = t; }
    /* first contact change at once, then the bounces; it ends in the new state */
    L->bounce_at[i][k] = now; L->bounce_lv[i][k++] = pressed;
    for (int j = 0; j < n; j++) { L->bounce_at[i][k] = at[j] + (uint64_t)j; L->bounce_lv[i][k++] = (uint8_t)(j % 2 == 0 ? !pressed : pressed); }
    L->bounce_n[i] = (uint8_t)k; L->bounce_k[i] = 0;
}

/* ---- solving -------------------------------------------------------------------------------------------------- */
static void apply_inputs(lab_t *L, bc_t *b) {
    ckt_t *k = &b->ckt;
    for (int i = 0; i < L->n; i++) {
        lab_part_t *p = &L->p[i];
        if (p->kind == LP_POT) {
            double r = p->model ? (p->value * 0.01 > 2 ? p->value * 0.01 : 2)
                                : (PTV09_RESID > p->value * 0.01 ? PTV09_RESID : p->value * 0.01);
            if (2 * r > p->value) r = p->value / 2;
            double x = r + p->pos * (p->value - 2 * r);
            k->e[p->el[0]].p = x + R_CONTACT;
            k->e[p->el[1]].p = (p->value - x) + R_CONTACT;
        } else if (p->kind == LP_BUTTON) {
            k->e[p->el[0]].on = p->closed ? 1 : 0;
        } else if (p->kind == LP_PSU) {
            p->psu.vset = p->volts; p->psu.ilim = p->amps;
            k->e[p->el[0]].present = p->on && p->amps > 0;
        } else if (p->kind == LP_NTC) {
            k->e[p->el[0]].p = ntc_r(p->temp) + 2 * R_CONTACT;
        } else if (p->kind == LP_LM35) {
            double v = 0.01 * p->temp;
            p->ldo.vnom = v < LM35_FLOOR ? LM35_FLOOR : v;
        } else if (p->kind == LP_RELAY) {
            k->e[p->el[3]].on = p->energised ? 1 : 0;
            k->e[p->el[4]].on = p->energised ? 0 : 1;
        }
    }
}

static uint64_t key_of(const lab_t *L, const bc_t *b) {
    uint64_t h = 1469598103934665603ull;
    for (int i = 0; i < LAB_NPINS; i++) if (L->touches[i]) { h ^= (uint64_t)bc_drive_of(b, LAB_PIN[i].which, LAB_PIN[i].gpio) + 1; h *= 1099511628211ull; }
    if (b->absorb_s0) { h ^= (uint64_t)b->pd3 + 7; h *= 1099511628211ull; }
    if (b->absorb_l)  { h ^= (uint64_t)b->pb5 + 11; h *= 1099511628211ull; }
    for (int i = 0; i < L->n; i++) if (L->p[i].kind == LP_BUTTON) { h ^= (uint64_t)L->p[i].closed + 13; h *= 1099511628211ull; }
    for (int i = 0; i < L->n; i++) if (L->p[i].kind == LP_RELAY) { h ^= (uint64_t)L->p[i].energised + 17; h *= 1099511628211ull; }
    /* Phase 5b: what the parts that keep time have set: their switches, drivers present or not, their loads */
    for (int i = 0; i < L->n; i++) if (dev_kind(L->p[i].kind)) {
        const lab_part_t *p = &L->p[i];
        for (int e = 0; e < 48; e++) {
            const ckt_elem_t *x = &b->ckt.e[p->el[e]];
            if (!p->el[e]) continue;
            h ^= (uint64_t)x->on * 3u + (uint64_t)x->present * 5u + (uint64_t)(x->p * 1e3); h *= 1099511628211ull;
        }
    }
    h ^= (uint64_t)(b->v5 * 1e6); h *= 1099511628211ull;       /* the rails it was solved with */
    return h;
}

static void pin_currents(lab_t *L, bc_t *b) {
    for (int i = 0; i < LAB_NPINS; i++) {
        if (!L->touches[i]) { L->pin_now[i] = 0; continue; }
        int e = bc_pin_driver(b, LAB_PIN[i].which, LAB_PIN[i].gpio);
        /* out of the pin: from the supply switch (node -> vcc, so negated) and into the ground switch */
        L->pin_now[i] = e < 0 ? 0 : -ckt_branch_current(&b->ckt, e) - ckt_branch_current(&b->ckt, e + 1);
    }
}

static void present_values(lab_t *L, bc_t *b) {
    ckt_t *k = &b->ckt;
    const double *v = k->v;
    for (int i = 0; i < L->n; i++) {
        lab_part_t *p = &L->p[i];
        double vi = v[p->node[0]] - v[p->node[1]], ii = 0, pp = 0;
        switch (p->kind) {
        case LP_RES: case LP_WIRE: ii = k->e[p->el[0]].i; pp = ii * vi; break;
        case LP_LED:    ii = k->e[p->el[0]].i; pp = ii * vi; break;
        case LP_BUTTON: ii = k->e[p->el[0]].i; vi = v[p->inner[0]] - v[p->inner[1]]; pp = ii * vi; break;
        case LP_POT: {
            double i1 = k->e[p->el[0]].i, i2 = k->e[p->el[1]].i;
            ii = i1; vi = v[p->node[0]] - v[p->node[2]];
            pp = i1 * i1 * k->e[p->el[0]].p + i2 * i2 * k->e[p->el[1]].p;
            break;
        }
        case LP_CER:  ii = k->e[p->el[0]].i + k->e[p->el[1]].i; pp = 0; break;
        case LP_ELEC: ii = k->e[p->el[0]].i + k->e[p->el[2]].i; pp = 0; break;
        case LP_PSU:  ii = k->e[p->el[0]].present ? -k->e[p->el[0]].i : 0; pp = ii * vi; break;
        case LP_METER: ii = p->el[0] >= 0 ? k->e[p->el[0]].i : 0; break;
        case LP_RGB: {
            /* reported: the red diode in the main fields; the three colours' currents in x (red, green, blue) */
            pp = 0;
            for (int c = 0; c < 3; c++) {
                double ic = k->e[p->el[2 * c]].i;
                p->x_now[c] = ic;
                pp += ic * (v[k->e[p->el[2 * c]].a] - v[k->e[p->el[2 * c + 1]].b]);
            }
            ii = p->x_now[0]; vi = v[k->e[p->el[0]].a] - v[k->e[p->el[1]].b];
            p->x_now[3] = 0;
            break;
        }
        case LP_DIODE:
            ii = k->e[p->el[0]].i - (DIODE[p->model].rz > 0 ? k->e[p->el[2]].i : 0);      /* anode to cathode */
            pp = ii * vi;
            break;
        case LP_BJT: {
            const lab_bjt_t *m = &BJT[p->model];
            double pol = m->m.pol;
            double inc = k->e[p->el[1]].i, inb = k->e[p->el[2]].i;   /* into the collector pin, into the base pin */
            double vc = v[p->node[m->pin_c]], vbb = v[p->node[m->pin_b]], ve = v[p->node[m->pin_e]];
            /* shown in the sense of use: positive collector current, VCE and VBE for both NPN and PNP */
            ii = pol * inc; vi = pol * (vc - ve);
            pp = (vc - ve) * inc + (vbb - ve) * inb;
            double ib = inb;
            p->x_now[0] = pol * ib; p->x_now[1] = pol * (vbb - ve); p->x_now[2] = vi; p->x_now[3] = pol * (ve - vbb);
            break;
        }
        case LP_MOS: {
            const lab_mos_t *m = &MOS[p->model];
            double vd = v[p->node[m->pin_d]], vg = v[p->node[m->pin_g]], vs = v[p->node[m->pin_s]];
            double id = k->e[p->el[1]].i;                        /* into the drain pin, through RD */
            ii = id; vi = vd - vs; pp = id * vi;
            p->x_now[0] = vg - vs; p->x_now[1] = vd - vs; p->x_now[2] = id; p->x_now[3] = 0;
            break;
        }
        case LP_BUZZ: {
            ii = k->e[p->el[0]].i; pp = ii * vi;
            double thr = p->model ? BZ_PASSIVE_DRIVE : BZ_ACTIVE_VMIN;
            if (vi >= thr && p->low) {                          /* a rising edge of the drive */
                if (!p->crossings) p->t_first = L->t_now;
                p->t_last = L->t_now; p->crossings++;
            }
            p->low = vi < thr;
            p->x_now[3] = vi;
            break;
        }
        case LP_NTC:
            ii = k->e[p->el[0]].i; pp = ii * vi;
            p->x_now[0] = ntc_r(p->temp); p->x_now[1] = pp / NTC_DELTA; p->x_now[2] = p->temp;
            break;
        case LP_LM35:
            ii = k->e[p->el[0]].i;                               /* out of VOUT */
            vi = v[p->node[1]] - v[p->node[2]];
            p->x_now[0] = vi; p->x_now[1] = ii; p->x_now[2] = v[p->node[0]] - v[p->node[2]]; p->x_now[3] = p->temp;
            pp = (p->x_now[2] - vi) * ii;
            break;
        case LP_RELAY: {
            double icoil = k->e[p->el[0]].i, inc = k->e[p->el[3]].i + k->e[p->el[4]].i;
            ii = icoil; pp = icoil * icoil * RLY_R;
            p->x_now[0] = p->energised; p->x_now[1] = icoil; p->x_now[2] = inc; p->x_now[3] = vi;
            /* the armature: it starts to move when the coil's current crosses pull-in or drop-out, and arrives 2.85 ms
               later; if the current goes back before then, it stays (D66) */
            double ia = icoil < 0 ? -icoil : icoil;
            bool want = p->energised ? ia > RLY_I_DROP : ia >= RLY_I_PULL;
            if (want != p->energised) { if (p->relay_at == UINT64_MAX) p->relay_at = L->t_now + RLY_TRANSIT_CYC; }
            else p->relay_at = UINT64_MAX;
            break;
        }
        default: break;
        }
        p->now_i = ii; p->now_v = vi; p->now_p = pp;
        if (dev_kind(p->kind)) { dev_sense(L, b, p); p->now_p = p->now_i * p->now_v; }
    }
    pin_currents(L, b);
}

/* the sums run on: the present values held from the last time point to t */
static void sum_to(lab_t *L, uint64_t t) {
    if (L->t_acc_sum == UINT64_MAX || t <= L->t_acc_sum) return;
    double d = (double)(t - L->t_acc_sum);
    for (int i = 0; i < L->n; i++) {
        lab_part_t *p = &L->p[i];
        p->si += p->now_i * d; p->sv += p->now_v * d; p->sp += p->now_p * d;
        for (int j = 0; j < 4; j++) p->x_sum[j] += p->x_now[j] * d;
        if (p->kind == LP_BUZZ && p->now_v >= (p->model ? BZ_PASSIVE_DRIVE : BZ_ACTIVE_VMIN)) { p->on_sum += d; p->on_v_sum += p->now_v * d; }
    }
    for (int i = 0; i < LAB_NPINS; i++) L->pin_si[i] += L->pin_now[i] * d;
    L->t_acc_sum = t;
}
static void peaks(lab_t *L) {
    for (int i = 0; i < L->n; i++) {
        lab_part_t *p = &L->p[i];
        if (fabs_(p->now_i) > p->peak_i) p->peak_i = fabs_(p->now_i);
        if (p->now_v > p->peak_v) p->peak_v = p->now_v;
        if (p->now_v < p->min_v) p->min_v = p->now_v;
        if (p->kind == LP_BJT || p->kind == LP_MOS) { double x = fabs_(p->x_now[p->kind == LP_BJT ? 3 : 0]); if (x > p->peak_x) p->peak_x = x; }
        if (p->kind == LP_RGB) for (int c = 0; c < 3; c++) if (fabs_(p->x_now[c]) > p->peak_x) p->peak_x = fabs_(p->x_now[c]);
    }
    for (int i = 0; i < LAB_NPINS; i++) if (fabs_(L->pin_now[i]) > fabs_(L->pin_peak[i])) L->pin_peak[i] = L->pin_now[i];
}

static double PINV[LAB_NPINS];
static bool pins_moved(lab_t *L, bc_t *b) {
    bool moved = false;
    for (int i = 0; i < LAB_NPINS; i++) {
        if (!L->touches[i]) continue;
        double v = b->ckt.v[ckt_find(&b->ckt, LAB_PIN[i].net)];
        if (fabs_(v - PINV[i]) >= 0.5e-3) moved = true;
        PINV[i] = v;
    }
    return moved;
}

/* the lab's group, solved now: an operating point (h = 0; without capacitors kept by the pins' drives; with them,
   the capacitors holding their charge: "just after a change"), or a time step of h seconds */
static double SAVEV[CKT_NODES];
static bool solve(lab_t *L, bc_t *b, double h) {
    ckt_t *k = &b->ckt;
    apply_inputs(L, b);
    L->solves++;
    bool ok;
    if (!L->dynamic && L->nm <= CKT_NODES / 2) {
        uint64_t key = key_of(L, b);
        for (int c = 0; c < LAB_CACHE; c++) if (L->cok[c] && L->ckey[c] == key) {
            for (int j = 0; j < L->nm; j++) k->v[L->mnodes[j]] = L->cv[c][j];
            for (int e = 0; e < k->ne; e++) k->e[e].i = ckt_branch_current(k, e);
            ckt_bjt_currents(k);
            bc_lab_after(b);
            return true;
        }
        ok = ckt_solve(k, L->mask, 0);
        int c = L->cnext; L->cnext = (L->cnext + 1) % LAB_CACHE;
        L->ckey[c] = key; L->cok[c] = ok;
        for (int j = 0; j < L->nm; j++) L->cv[c][j] = k->v[L->mnodes[j]];
    } else if (!L->dynamic) {
        ok = ckt_solve(k, L->mask, 0);
    } else {
        ok = ckt_solve(k, L->mask, h);
        if (h > 0) ckt_accept(k, L->mask);
    }
    if (!ok) L->unconverged++;
    bc_lab_after(b);                                  /* L, behind U5B, when D13 is in the lab */
    (void)SAVEV;
    return ok;
}

/* contact changes due by t */
static bool bounces_due(lab_t *L, uint64_t t) {
    bool any = false;
    L->next_bounce = UINT64_MAX;
    for (int i = 0; i < L->n; i++) {
        while (L->bounce_k[i] < L->bounce_n[i] && L->bounce_at[i][L->bounce_k[i]] <= t) {
            L->p[i].closed = L->bounce_lv[i][L->bounce_k[i]++];
            any = true;
        }
        if (L->bounce_k[i] < L->bounce_n[i] && L->bounce_at[i][L->bounce_k[i]] < L->next_bounce)
            L->next_bounce = L->bounce_at[i][L->bounce_k[i]];
    }
    return any;
}

/* Carry the lab in time to `now`, as it is: the sums, and with capacitors a time step from the last point. */
static double DV;
void lab_advance(lab_t *L, bc_t *b, uint64_t now) {
    if (!L->loaded) return;
    if (L->t_acc == UINT64_MAX) { L->t_acc = now; L->t_sum = now; L->t_acc_sum = now; return; }
    if (now <= L->t_acc) return;
    sum_to(L, now);
    if (L->dynamic) {
        double before[CKT_NODES / 2 + 1];
        int nb = L->nm < CKT_NODES / 2 ? L->nm : CKT_NODES / 2;
        for (int j = 0; j < nb; j++) before[j] = b->ckt.v[L->mnodes[j]];
        L->t_now = now;
        double h = (double)(now - L->t_acc) / 16e6;
        L->dev_dirty = false;
        solve(L, b, h);
        L->steps++;
        DV = 0;
        for (int j = 0; j < nb; j++) { double d = fabs_(b->ckt.v[L->mnodes[j]] - before[j]); if (d > DV) DV = d; }
        L->hmax = 10e-3;
        for (int i = 0; i < L->n; i++) if (L->p[i].kind == LP_MOTOR) dev_step(L, b, &L->p[i], h);
        present_values(L, b);
        for (int pass = 0; pass < 8 && L->dev_dirty; pass++) { L->dev_dirty = false; solve(L, b, 0); present_values(L, b); }
        peaks(L);
    }
    L->t_acc = now;
}

bool lab_event(lab_t *L, bc_t *b, uint64_t now) {
    if (!L->loaded) return false;
    if (L->t_acc == UINT64_MAX || now > L->t_acc) lab_advance(L, b, now);
    bounces_due(L, now);
    L->t_now = now;
    /* Phase 5b: a part that changes an output on what it sensed is solved again at the same moment, a few times */
    for (int pass = 0; pass < 8; pass++) {
        L->dev_dirty = false;
        solve(L, b, 0);
        present_values(L, b);
        if (!L->dev_dirty) break;
    }
    peaks(L);
    if (L->dynamic) { L->dt = 1e-6; L->next_step = now + 16u; }
    return pins_moved(L, b);
}

static uint64_t relay_next(const lab_t *L) {
    uint64_t t = UINT64_MAX;
    for (int i = 0; i < L->n; i++) if (L->p[i].kind == LP_RELAY && L->p[i].relay_at < t) t = L->p[i].relay_at;
    return t;
}
bool lab_tick(lab_t *L, bc_t *b, uint64_t now) {
    if (!L->loaded) return false;
    bool moved = false;
    if (relay_next(L) <= now) {                       /* an armature arrives: its contacts change */
        lab_advance(L, b, now);
        for (int i = 0; i < L->n; i++) {
            lab_part_t *p = &L->p[i];
            if (p->kind == LP_RELAY && p->relay_at <= now) { p->energised = !p->energised; p->relay_at = UINT64_MAX; }
        }
        moved = lab_event(L, b, now);
    }
    if (L->next_bounce <= now) {
        lab_advance(L, b, now);
        if (bounces_due(L, now)) moved = lab_event(L, b, now);
    }
    if (dev_next(L) <= now) {                          /* Phase 5b: a part's own moment */
        lab_advance(L, b, now);
        for (int i = 0; i < L->n; i++) if (dev_kind(L->p[i].kind) && L->p[i].d.at <= now) dev_due(L, b, &L->p[i], now);
        moved = lab_event(L, b, now) || moved;
    }
    if (L->dynamic && L->next_step <= now) {
        lab_advance(L, b, now);
        moved = pins_moved(L, b) || moved;
        /* the next step: about 5 mV of change per step, between 1 µs and 10 ms; quiet (under 10 µV in a 10 ms
           step, that is under 1 mV/s) means settled until the next change */
        double f = DV > 0 ? 5e-3 / DV : 2;
        if (f > 2) f = 2;
        if (f < 0.5) f = 0.5;
        L->dt *= f;
        if (L->dt < 1e-6) L->dt = 1e-6;
        if (L->dt > L->hmax) L->dt = L->hmax;
        if (DV < 10e-6 && L->dt >= 10e-3) L->next_step = UINT64_MAX;
        else L->next_step = now + (uint64_t)(L->dt * 16e6 + 0.5);
    }
    return moved;
}

uint64_t lab_dev_next(const lab_t *L) { return L->loaded ? dev_next(L) : UINT64_MAX; }
uint64_t lab_next(const lab_t *L) {
    if (!L->loaded) return UINT64_MAX;
    uint64_t t = L->next_bounce;
    if (L->dynamic && L->next_step < t) t = L->next_step;
    uint64_t r = relay_next(L), dv = dev_next(L);
    if (dv < t) t = dv;
    return r < t ? r : t;
}

void lab_set_drive(lab_t *L, bc_t *b, int pin, bc_drive_t d) {
    if (pin < 0 || pin >= LAB_NPINS || !L->touches[pin]) return;
    if (bc_lab_drive(b, LAB_PIN[pin].which, LAB_PIN[pin].gpio, d)) { /* the next lab_event solves with it */ }
}
double lab_pin_volts(const lab_t *L, const bc_t *b, int pin) {
    (void)L;
    if (pin < 0 || pin >= LAB_NPINS) return 0;
    return b->ckt.v[ckt_find(&b->ckt, LAB_PIN[pin].net)];
}

/* ---- the page's reports --------------------------------------------------------------------------------------- */
static void meter_oneoff(lab_t *L, bc_t *b, lab_part_t *p) {
    static const bc_meter_mode_t M[3] = { BC_METER_OHMS, BC_METER_DIODE, BC_METER_CONTINUITY };
    bc_reading_t r = bc_meter(b, M[p->mode - LM_OHMS], p->node[0], p->node[1]);
    p->reading = r.value;
    p->flags |= (r.over ? LF_OVERRANGE : 0) | (r.beep ? LF_BEEP : 0);
    (void)L;
}

uint32_t lab_report(lab_t *L, bc_t *b, uint64_t now, double *out, uint32_t max) {
    uint32_t n = 0;
    if (!L->loaded) return 0;
    if (L->t_acc == UINT64_MAX) lab_event(L, b, now);
    sum_to(L, now);
    double span = (double)(now - L->t_sum);
    for (int i = 0; i < L->n; i++) {
        lab_part_t *p = &L->p[i];
        double ai = span > 0 ? p->si / span : p->now_i, av = span > 0 ? p->sv / span : p->now_v, ap = span > 0 ? p->sp / span : p->now_p;
        uint32_t f = 0;
        switch (p->kind) {
        case LP_RES:
            if (ap > RES_P_MAX) f |= LF_OVER_POWER;
            if (p->peak_v > RES_V_MAX || -p->min_v > RES_V_MAX) f |= LF_OVER_VOLTAGE;
            break;
        case LP_LED: {
            const lab_led_t *m = &LED[p->colour];
            if (ai > m->if_max) f |= LF_OVER_CURRENT;
            if (p->peak_i > m->ifp_max) f |= LF_OVER_PEAK;
            if (ap > m->pd_max) f |= LF_OVER_POWER;
            if (-p->min_v > m->vr_max) f |= LF_REVERSE;
            break;
        }
        case LP_BUTTON:
            if (p->peak_i > BTN_I_MAX) f |= LF_OVER_CURRENT;
            if (p->closed && fabs_(ai) > 1e-7 && fabs_(ai) < BTN_I_MIN) f |= LF_LOW_SWITCH;
            break;
        case LP_POT:
            if (ap > (p->model ? T3362_P_MAX : PTV09_P_MAX)) f |= LF_OVER_POWER;
            if (!p->model && (p->peak_v > PTV09_V_MAX || -p->min_v > PTV09_V_MAX)) f |= LF_OVER_VOLTAGE;
            break;
        case LP_CER:
            if (p->peak_v > CER_V_MAX || -p->min_v > CER_V_MAX) f |= LF_OVER_VOLTAGE;
            break;
        case LP_ELEC:
            if (p->peak_v > p->volts) f |= LF_OVER_VOLTAGE;
            if (-p->min_v > ELEC_REVERSE) f |= LF_REVERSE;
            break;
        case LP_PSU:
            if (p->on && p->amps > 0 && p->now_i > p->amps - 2e-3) f |= LF_CC;
            break;
        case LP_METER:
            if (p->mode == LM_MA && fabs_(ai) > 0.1999) f |= LF_OVERRANGE;
            if (p->mode == LM_AMPS && fabs_(ai) > 19.99) f |= LF_OVERRANGE;
            p->flags = 0;
            if (p->mode >= LM_OHMS) { meter_oneoff(L, b, p); f |= p->flags; }
            break;
        default: break;
        }
        double xa[4];
        for (int j = 0; j < 4; j++) xa[j] = span > 0 ? p->x_sum[j] / span : p->x_now[j];
        switch (p->kind) {
        case LP_RGB: {
            /* fields 8-10: each colour's average current; 11: 0 */
            const lab_led_t *m = RGB[p->model];
            double ifp = m[0].ifp_max;                 /* one peak is kept for the three: set against the lowest rating */
            for (int c = 0; c < 3; c++) { if (xa[c] > m[c].if_max) f |= LF_OVER_CURRENT; if (m[c].ifp_max < ifp) ifp = m[c].ifp_max; }
            if (p->peak_x > ifp) f |= LF_OVER_PEAK;
            if (-p->min_v > m[0].vr_max) f |= LF_REVERSE;
            break;
        }
        case LP_DIODE: {
            /* fields 8-11 unused */
            const lab_diode_t *m = &DIODE[p->model];
            if (ai > m->if_max) f |= LF_OVER_CURRENT;
            if (p->peak_i > m->ifp_max) f |= LF_OVER_PEAK;
            if (ap > m->pd_max) f |= LF_OVER_POWER;
            if (m->vr_max > 0 && -p->min_v > m->vr_max) f |= LF_REVERSE;
            break;
        }
        case LP_BJT: {
            /* fields 8-11: IB, VBE, VCE (in the sense of use), and VEB (reverse) */
            const lab_bjt_t *m = &BJT[p->model];
            if (ai > m->ic_max) f |= LF_OVER_CURRENT;
            if (ap > m->pd_max) f |= LF_OVER_POWER;
            if (p->peak_v > m->vceo) f |= LF_BREAKDOWN;
            if (p->peak_x > m->vebo) f |= LF_GATE;
            break;
        }
        case LP_MOS: {
            /* fields 8-10: VGS, VDS, ID */
            const lab_mos_t *m = &MOS[p->model];
            if (ai > m->id_max) f |= LF_OVER_CURRENT;
            if (p->peak_i > m->idp_max) f |= LF_OVER_PEAK;
            if (ap > m->pd_max) f |= LF_OVER_POWER;
            if (p->peak_v > m->vds_max) f |= LF_BREAKDOWN;
            if (p->peak_x > m->vgs_max) f |= LF_GATE;
            break;
        }
        case LP_BUZZ: {
            /* field 8: the drive's frequency (Hz) over the report, 9: the fraction of time driven (active: at 3 V or
               more), 10: the average voltage while driven, 11: the peak voltage */
            double fr = p->crossings >= 2 && p->t_last > p->t_first ? (double)(p->crossings - 1) * 16e6 / (double)(p->t_last - p->t_first) : 0;
            xa[0] = fr;
            xa[1] = span > 0 ? p->on_sum / span : (p->now_v >= (p->model ? BZ_PASSIVE_DRIVE : BZ_ACTIVE_VMIN));
            xa[2] = p->on_sum > 0 ? p->on_v_sum / p->on_sum : (xa[1] > 0 ? p->now_v : 0);
            xa[3] = p->peak_v;
            if (p->peak_v > (p->model ? BZ_PASSIVE_VMAX : BZ_ACTIVE_VMAX)) f |= LF_OVER_VOLTAGE;
            if (!p->model && xa[2] > 0 && xa[2] < BZ_ACTIVE_VMIN) f |= LF_UNDER;
            if (!p->model && p->peak_v > 0.5 && p->peak_v < BZ_ACTIVE_VMIN) f |= LF_UNDER;
            if (-p->min_v > 0.5) f |= LF_REVERSE;
            p->crossings = 0; p->on_sum = p->on_v_sum = 0;
            break;
        }
        case LP_NTC:
            /* fields 8-10: its resistance, its own heating (°C) from the average power, its temperature */
            xa[0] = p->x_now[0]; xa[1] = ap / NTC_DELTA; xa[2] = p->temp;
            if (ap > NTC_P_MAX) f |= LF_OVER_POWER;
            if (xa[1] > 0.5) f |= LF_SELFHEAT;
            break;
        case LP_LM35:
            /* fields 8-11: VOUT, its current, the supply, the temperature */
            xa[3] = p->temp;
            if (p->peak_i > LM35_I_MAX) f |= LF_OVER_CURRENT;
            if (xa[2] < LM35_VS_MIN) f |= LF_UNDER;
            if (xa[2] > 30.0) f |= LF_OVER_VOLTAGE;
            break;
        case LP_RELAY:
            /* fields 8-11: the armature (1 pulled in), the coil's current, the contacts' current, the coil's voltage */
            xa[0] = p->energised;
            if (p->peak_v > RLY_V_MAX) f |= LF_OVER_VOLTAGE;
            if (fabs_(xa[1]) > 1e-4 && fabs_(xa[1]) < RLY_I_PULL && !p->energised) f |= LF_UNDER;
            if (fabs_(xa[2]) > RLY_A_MAX) f |= LF_OVER_CURRENT;
            break;
        default:
            if (dev_kind(p->kind)) dev_report(p, xa, &f, span, now);
            break;
        }
        if (p->peak_i > BB_RATED_A) f |= LF_CONTACT;
        if (p->peak_v > BB_RATED_V || -p->min_v > BB_RATED_V) f |= LF_OVER_VOLTAGE * (p->kind == LP_PSU);
        double row[LAB_STRIDE] = { ai, p->peak_i, av, ap, (double)f, p->reading, p->now_i, p->now_v, xa[0], xa[1], xa[2], xa[3] };
        for (int j = 0; j < LAB_STRIDE; j++) if (n < max) out[n++] = row[j];
        p->si = p->sv = p->sp = 0; p->peak_i = fabs_(p->now_i); p->peak_v = p->min_v = p->now_v;
        for (int j = 0; j < 4; j++) p->x_sum[j] = 0;
        p->peak_x = 0;
    }
    for (int i = 0; i < LAB_NPINS; i++) {
        double row[3] = { span > 0 ? L->pin_si[i] / span : L->pin_now[i], L->pin_peak[i], L->pin_now[i] };
        for (int j = 0; j < 3; j++) if (n < max) out[n++] = row[j];
        L->pin_si[i] = 0; L->pin_peak[i] = L->pin_now[i];
    }
    L->t_sum = now;
    return n;
}
