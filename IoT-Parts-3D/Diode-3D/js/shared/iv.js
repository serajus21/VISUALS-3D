// The electrical model shared by every diode: Shockley's diode law with a series resistance,
// and the little circuit "pin -> resistor -> diode -> ground" solved for its current.
//
// Why a formula at all? A diode is not a resistor. Its current grows exponentially with voltage:
//   I = Is * (exp(Vj / (n * Vt)) - 1)
// where Vj is the voltage across the junction itself, Vt = kT/q (about 25.85 mV at 300 K, the
// "thermal voltage"), Is a tiny leakage current set by the material and area, and n the "ideality
// factor" (1 for a perfect junction, larger when other effects take part). On top of that the
// chip's layers, contacts and wire add a plain resistance Rs. So the LED's total voltage is
//   V = n * Vt * ln(1 + I / Is) + I * Rs.

export const VT = 0.025852;            // kT/q at 300 K, volts (Standard physics: k = 1.380649e-23 J/K, q = 1.602177e-19 C)
export const Q = 1.602177e-19;         // charge of one electron, coulombs (Standard, exact in SI since 2019)
export const HC_EVNM = 1239.84;        // h*c in eV·nm, so lambda(nm) = 1239.84 / E(eV) (Standard)

// The ATmega328P's output pin, seen from outside: 5 V behind a small resistance (its P-channel transistor).
// The datasheet guarantees VOH >= 4.2 V at 20 mA, VCC = 5 V, 85 °C: an equivalent resistance of at most
// (5 - 4.2) / 0.020 = 40 ohms (Standard, derived). At room temperature it is lower; 25 ohms is used
// here as an estimate (Illustrative).
export const PIN = { vcc: 5.0, rOn: 25, rOnMax: 40, recmA: 20, absMaxmA: 40 };

// Fit Is so that the curve passes through the datasheet's typical forward voltage at 20 mA.
export function diodeModel(chip) {
  const i0 = 0.020;
  const vj0 = chip.vfTyp - i0 * chip.rs;
  const is = i0 / (Math.exp(vj0 / (chip.n * VT)) - 1);
  const v = (i) => (i <= 0 ? 0 : chip.n * VT * Math.log(1 + i / is) + i * chip.rs);
  return { is, n: chip.n, rs: chip.rs, v };
}

// Solve  Vsrc = I * (Rpin + R) + Vled(I)  for I by bisection (the left side grows steadily with I,
// so there is exactly one answer).
export function solveLoop(chip, rOhm, { vsrc = PIN.vcc, rPin = PIN.rOn } = {}) {
  const m = diodeModel(chip);
  if (vsrc <= 0) return { i: 0, vLed: 0, vR: 0, vPin: 0, pLed: 0, pR: 0, model: m };
  let lo = 0, hi = 2;
  for (let k = 0; k < 80; k++) {
    const mid = (lo + hi) / 2;
    if (mid * (rPin + rOhm) + m.v(mid) > vsrc) hi = mid; else lo = mid;
  }
  const i = lo;
  const vLed = m.v(i), vR = i * rOhm;
  return { i, vLed, vR, vPin: vsrc - i * rPin, pLed: vLed * i, pR: i * i * rOhm, model: m };
}

// Drift speed of the electrons in a copper wire: v = I / (n * q * A).
// Copper has about 8.5e28 free electrons per cubic metre (one per atom, Standard).
// A 22 AWG solid jumper wire is 0.644 mm across: A = 0.326 mm² (Standard wire table).
export const CU = { nPerM3: 8.5e28, awg22mm2: 0.326 };
export const driftSpeed = (iAmp, areaMm2 = CU.awg22mm2) => iAmp / (CU.nPerM3 * Q * areaMm2 * 1e-6); // metres per second

// Resistor colour code (Standard, IEC 60062): digit colours.
export const BAND = ['#111111', '#7a4a20', '#d62a1e', '#f07a14', '#f2d21c', '#2a9d3c', '#2357c9', '#7d3cb8', '#8a8a8a', '#f4f4f4'];
export const BAND_NAMES = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white'];
export function colourCode(ohm) {
  const e = Math.floor(Math.log10(ohm)) - 1;
  const two = Math.round(ohm / 10 ** e);
  return { d1: Math.floor(two / 10), d2: two % 10, mult: e };
}
export const RESISTORS = [0, 100, 150, 220, 330, 470, 680, 1000, 2200, 4700, 10000]; // the E12 values a kit usually holds, plus "none"
export const fmtOhm = (r) => (r === 0 ? 'none' : r >= 1000 ? `${r / 1000} kΩ` : `${r} Ω`);
