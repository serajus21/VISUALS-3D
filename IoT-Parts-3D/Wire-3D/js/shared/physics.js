// Numbers shared by every wire: the AWG sizes, the conductor materials and the electron physics.
// Every value carries its badge; sources are listed in SOURCES.md.

// ---------- American Wire Gauge (Standard: ASTM B258) ----------
// Each gauge is one more drawing step; d(36) = 0.005 in = 0.127 mm, d(0000) = 0.46 in = 11.684 mm,
// with 39 equal ratio steps between them: d(n) = 0.127 mm × 92^((36 − n) / 39).
export const awgD = (n) => 0.127 * Math.pow(92, (36 - n) / 39);            // mm
export const awgArea = (n) => Math.PI * awgD(n) ** 2 / 4;                    // mm²

// ---------- Conductor materials ----------
// rho in ohm·metre at 20 °C; alpha = temperature coefficient per °C.
export const RHO_CU = 1.7241e-8;  // Standard: International Annealed Copper Standard (IACS), 1913
export const MATERIALS = {
  cu: { name: 'Annealed copper', rho: RHO_CU, alpha: 0.00393, badge: 'Standard', magnetic: false },
  al: { name: 'Aluminium (electrical grade, 61 % IACS)', rho: 2.826e-8, alpha: 0.00403, badge: 'Standard', magnetic: false },
  // Copper-clad aluminium: about 10 % copper by volume (Typical, ASTM B566 class A). The two metals
  // share the current in parallel, so the conductivities add in proportion to area.
  cca: { name: 'Copper-clad aluminium (10 % Cu)', rho: 1 / (0.10 / RHO_CU + 0.90 / 2.826e-8), alpha: 0.0040, badge: 'Typical', magnetic: false },
  // Copper-clad steel: steel core with a copper skin; 30 % IACS grade (Typical, ASTM B452 family).
  // A thinly copper-PLATED steel wire, as in the cheap leads Hackaday measured, can be worse still.
  ccs: { name: 'Copper-clad steel (≈ 30 % IACS)', rho: RHO_CU / 0.30, alpha: 0.0038, badge: 'Typical', magnetic: true },
};

// ---------- The conductors this model shows ----------
// Jumper: 26 AWG, 7 strands of 34 AWG (the usual 26 AWG stranding, Typical) in PVC.
export const CONDUCTORS = {
  cu: { key: 'cu', name: 'Stranded copper, 26 AWG (7 × 34 AWG)', short: 'Stranded copper', awg: 26, strands: 7, strandAwg: 34, mat: 'cu', tinned: true },
  solid: { key: 'solid', name: 'Solid copper, 22 AWG (hook-up wire)', short: 'Solid copper', awg: 22, strands: 1, strandAwg: 22, mat: 'cu', tinned: true },
  cca: { key: 'cca', name: 'Copper-clad aluminium, 26 AWG, stranded', short: 'Copper-clad aluminium', awg: 26, strands: 7, strandAwg: 34, mat: 'cca', tinned: false },
  ccs: { key: 'ccs', name: 'Copper-clad steel, 26 AWG, stranded', short: 'Copper-clad steel', awg: 26, strands: 7, strandAwg: 34, mat: 'ccs', tinned: false },
};
// Copper area actually present in a stranded conductor (mm²).
export const condArea = (c) => c.strands * awgArea(c.strandAwg);
// Resistance of a length (m) of conductor c at temperature T (°C), in ohms.
export function resistance(c, lengthM, T = 20) {
  const m = MATERIALS[c.mat];
  return m.rho * (1 + m.alpha * (T - 20)) * lengthM / (condArea(c) * 1e-6);
}

// ---------- Electrons in copper (Standard: Ashcroft and Mermin, Table 2.1; Gall 2016) ----------
export const E = 1.602176634e-19;    // coulomb, exact (SI 2019)
export const N_CU = 8.47e28;         // free electrons per m³ (one per atom)
export const V_FERMI = 1.57e6;       // m/s
export const MFP_CU = 39.9e-9;       // m, mean free path at room temperature (Gall 2016)
export const A_CU = 0.3615e-9;       // m, face-centred cubic cube edge
export const drift = (I, areaMM2) => I / (N_CU * E * areaMM2 * 1e-6);   // m/s

// ---------- Skin depth (Standard: δ = √(ρ / (π f μ0))) ----------
export const MU0 = 4e-7 * Math.PI;
export const skinDepth = (f, rho = RHO_CU) => Math.sqrt(rho / (Math.PI * f * MU0)); // m

// ---------- USB 2.0 cable (Standard: USB 2.0 §6; Typical values from cable datasheets) ----------
export const USB = {
  zDiff: 90, zTol: 0.15,          // Ω, ±15 % (Standard)
  vf: 0.66,                       // velocity factor in PE (Typical)
  fsRate: 12e6, lsRate: 1.5e6, hsRate: 480e6,
  dataAwg: 28, powerAwgRange: [20, 28],
  pullup: 1500, pulldown: 15000,  // Ω (Standard)
  powerLen: { 28: 0.81, 26: 1.31, 24: 2.08, 22: 3.33, 20: 5.0 },   // m at 500 mA (Standard)
  uart: 115200,                   // Uno bootloader baud rate (Standard: Arduino boards.txt)
};
export const C = 299792458;

// Number formatting
export function si(v, unit, digits = 3) {
  const a = Math.abs(v);
  const P = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
  for (const [s, p] of P) if (a >= s * 0.9995) return `${+(v / s).toPrecision(digits)} ${p}${unit}`;
  return `${+(v / 1e-12).toPrecision(digits)} p${unit}`;
}
export const fmtTime = (s) => (s >= 3600 ? `${(s / 3600).toFixed(1)} h` : s >= 60 ? `${(s / 60).toFixed(1)} min` : si(s, 's'));
