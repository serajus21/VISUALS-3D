// Electrical model of a DRAM read, used by the subarray and cell animations.
// Values are representative orders of magnitude (Illustrative); exact figures are proprietary.

export const PHYS = {
  VARRAY: 1.1,      // array voltage for a stored "1" (V), Typical
  VPP: 2.5,         // wordline high voltage (V), Standard external supply in DDR4
  CS: 10e-15,       // cell capacitance (F), order of magnitude
  CB: 60e-15,       // bitline capacitance (F), order of magnitude
  Q_E: 1.602e-19,   // charge of one electron (C)
};
PHYS.VH = PHYS.VARRAY / 2;                       // bitline precharge and cell-plate voltage
PHYS.K = PHYS.CS / (PHYS.CS + PHYS.CB);          // charge-sharing ratio
PHYS.DV = PHYS.VH * PHYS.K;                      // bitline swing for a full 0 or 1 (≈ 79 mV)

// Number of electrons by which a cell at voltage v differs from the half-level.
export const electrons = (v) => Math.round((PHYS.CS * (v - PHYS.VH)) / PHYS.Q_E);

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const smooth = (x) => x * x * (3 - 2 * x);

// Timeline of one ACTIVATE → READ → PRECHARGE, in nanoseconds (drawn approximately).
export const READ_PHASES = [
  { t: 0, id: 'idle', name: 'Precharged', text: 'All bitlines are held at half the array voltage (0.55 V). The wordline is low, so every access transistor is off and every cell is sealed.' },
  { t: 1, id: 'wl', name: 'ACTIVATE: wordline rises', text: 'The row decoder and the sub-wordline drivers raise the chosen wordline to VPP (2.5 V). Every access transistor on that row switches on.' },
  { t: 3, id: 'share', name: 'Charge sharing', text: 'Each cell now shares its charge with its bitline. The bitline holds about six times more charge than the cell, so it moves only a little: about +79 mV for a 1 or −79 mV for a 0.' },
  { t: 6, id: 'sense', name: 'Sensing', text: 'The sense amplifiers switch on. Each compares its bitline with a reference bitline from the neighbouring mat (still at 0.55 V) and drives the difference to a full 0 V or 1.1 V. The reference is driven the opposite way.' },
  { t: 9, id: 'restore', name: 'Restore', text: 'The wordline is still high, so the full voltage flows back into the cells. Reading destroyed their charge; this step puts it back.' },
  { t: 14, id: 'read', name: 'READ: column select', text: 'The column decoder raises one column select line. The chosen sense amplifiers copy their values onto the local I/O lines, on their way to the serialiser and the pins.' },
  { t: 19, id: 'pre', name: 'PRECHARGE: wordline falls', text: 'The wordline falls and seals the cells, now holding their restored charge. Then the bitlines are equalised back to 0.55 V, ready for another row.' },
  { t: 23, id: 'done', name: 'Ready for the next row', text: 'The bank is precharged again. In DDR4-3200, opening a row to the first READ (tRCD) takes about 13.75 ns.' },
];
export const READ_DURATION = 25;

export function phaseAt(t) {
  let p = READ_PHASES[0];
  for (const q of READ_PHASES) if (t >= q.t) p = q;
  return p;
}

// Voltages at time t for a cell that stored `bit` before the read, on the selected row.
// Returns wordline, bitline, reference bitline and cell voltages, plus flags.
export function readState(t, bit) {
  const v0 = bit ? PHYS.VARRAY : 0;
  const target = bit ? PHYS.VARRAY : 0;
  const wlUp = smooth(ramp(t, 1, 3)) * (1 - smooth(ramp(t, 19, 20)));
  const share = smooth(ramp(t, 3, 5.5));
  const sense = smooth(ramp(t, 6, 9));
  const eq = smooth(ramp(t, 20.5, 22.5));
  const vShared = PHYS.VH + (v0 - PHYS.VH) * PHYS.K;
  let bl = PHYS.VH + (vShared - PHYS.VH) * share;
  bl = bl + (target - bl) * sense;
  let ref = PHYS.VH + ((PHYS.VARRAY - target) - PHYS.VH) * sense;
  // the cell follows the bitline while the wordline is open
  let cell = v0;
  if (t >= 3) cell = v0 + (vShared - v0) * share;
  if (t >= 6) cell = cell + (target - cell) * smooth(ramp(t, 7, 12));
  if (t >= 19) cell = target;
  if (t >= 20.5) { bl = bl + (PHYS.VH - bl) * eq; ref = ref + (PHYS.VH - ref) * eq; }
  const csl = t >= 14 && t < 18 ? smooth(ramp(t, 14, 14.6)) * (1 - smooth(ramp(t, 17.4, 18))) : 0;
  return { wl: wlUp * PHYS.VPP, bl, ref, cell, saOn: t >= 6 && t < 20.5, csl };
}

// Bitline voltage for a cell on a row that is NOT selected: only precharge level.
export const idleBitline = () => PHYS.VH;
