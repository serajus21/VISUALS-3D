// A small teaching model of a flash cell's threshold voltage (Vth).
// The physics is real (more stored electrons -> higher Vth; more levels -> narrower windows;
// leakage shifts levels down; wear widens them). The numbers are Illustrative: makers do not
// publish their exact voltage windows, and they differ from die to die.

export const MODES = {
  SLC: { bits: 1, sigma: 0.32, cycles: '50,000 to 100,000' },
  MLC: { bits: 2, sigma: 0.24, cycles: '3,000 to 10,000' },
  TLC: { bits: 3, sigma: 0.16, cycles: '≈ 3,000' },
  QLC: { bits: 4, sigma: 0.10, cycles: '≈ 1,000' },
};
export const MODE_ORDER = ['SLC', 'MLC', 'TLC', 'QLC'];

// Gray codes: neighbouring levels differ in one bit, so a small drift costs one bit, not several.
const GRAY = {
  1: ['1', '0'],
  2: ['11', '01', '00', '10'],
  3: ['111', '011', '001', '000', '010', '110', '100', '101'],
  4: Array.from({ length: 16 }, (_, i) => (i ^ (i >> 1)).toString(2).padStart(4, '0')).map((s) => s.split('').map((c) => (c === '0' ? '1' : '0')).join('')),
};
export const gray = (bits, level) => GRAY[bits][level];

export const ERASED = { mean: -2.5, sigma: 0.45 };
export const VMAX = 5.0, VMIN1 = 0.6;          // programmed levels from 0.6 V to 5.0 V
export const MAX_ELECTRONS = 300;              // order of magnitude for a cell of this size (Illustrative)

export function levelsOf(mode) { return 2 ** MODES[mode].bits; }

// Mean and spread of each level, after `years` of storage and `kcycles` thousand program/erase cycles.
export function levels(mode, years = 0, kcycles = 0) {
  const n = levelsOf(mode), s0 = MODES[mode].sigma;
  const out = [];
  for (let i = 0; i < n; i++) {
    if (i === 0) { out.push({ mean: ERASED.mean + 0.05 * kcycles, sigma: ERASED.sigma + 0.03 * kcycles }); continue; }
    const frac = (i - 1) / Math.max(1, n - 2);
    const mean0 = n === 2 ? 2.2 : VMIN1 + frac * (VMAX - VMIN1);
    const leak = years * (0.05 + 0.10 * (mean0 / VMAX)) * (1 + 0.25 * kcycles); // higher levels and worn oxide leak faster
    out.push({ mean: mean0 - leak, sigma: s0 + 0.012 * years + 0.035 * kcycles });
  }
  return out;
}

// Read references: midway between the fresh levels (a real drive can shift them: "read retry").
export function refs(mode) {
  const L = levels(mode);
  return L.slice(1).map((l, i) => (L[i].mean + l.mean) / 2);
}

const erf = (x) => { // Abramowitz-Stegun 7.1.26
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x >= 0 ? y : -y;
};
const tail = (z) => 0.5 * (1 - erf(z / Math.SQRT2)); // P(X > mean + z sigma)

// Fraction of cells read as the wrong level (each such error costs one bit, thanks to Gray coding).
export function rawBitErrorRate(mode, years, kcycles) {
  const L = levels(mode, years, kcycles), R = refs(mode), n = L.length, bits = MODES[mode].bits;
  let p = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) p += tail((L[i].mean - R[i - 1]) / L[i].sigma);         // fell below its lower reference
    if (i < n - 1) p += tail((R[i] - L[i].mean) / L[i].sigma);         // rose above its upper reference
  }
  return p / n / bits;
}

export function electronsFor(mode, level) {
  const n = levelsOf(mode);
  return level === 0 ? 0 : Math.round(MAX_ELECTRONS * (0.12 + 0.88 * (level / (n - 1))));
}

// An SVG chart of the Vth distributions, for the side panel.
export function chartSvg(mode, years, kcycles, stored = -1, showRefs = true) {
  const W = 330, H = 150, x0 = 8, x1 = W - 8, y0 = H - 26;
  const vA = -4.5, vB = 6.2;
  const X = (v) => x0 + (v - vA) / (vB - vA) * (x1 - x0);
  const L = levels(mode, years, kcycles), R = refs(mode), bits = MODES[mode].bits;
  const fresh = levels(mode);
  let peak = 0;
  for (const l of L) peak = Math.max(peak, 1 / l.sigma);
  const path = (l) => {
    let d = '';
    for (let k = 0; k <= 80; k++) {
      const v = l.mean - 4 * l.sigma + k * 8 * l.sigma / 80;
      const y = y0 - (Math.exp(-0.5 * ((v - l.mean) / l.sigma) ** 2) / l.sigma) / peak * (y0 - 14);
      d += `${k ? 'L' : 'M'}${X(v).toFixed(1)},${y.toFixed(1)}`;
    }
    return d;
  };
  let s = `<svg class="vth" viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg">`;
  s += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y0}" stroke="#475569"/>`;
  for (let v = -4; v <= 6; v += 2) s += `<line x1="${X(v)}" y1="${y0}" x2="${X(v)}" y2="${y0 + 4}" stroke="#475569"/><text x="${X(v)}" y="${y0 + 15}" fill="#94a3b8" font-size="9" text-anchor="middle">${v} V</text>`;
  if (years || kcycles) fresh.forEach((l) => { s += `<path d="${path(l)}" fill="none" stroke="#64748b" stroke-dasharray="3 3" stroke-width="1"/>`; });
  L.forEach((l, i) => {
    const on = i === stored;
    s += `<path d="${path(l)}" fill="${on ? 'rgba(74,222,128,.35)' : 'rgba(86,204,242,.18)'}" stroke="${on ? '#4ade80' : '#56ccf2'}" stroke-width="${on ? 1.8 : 1.1}"/>`;
    if (bits <= 3 || i % 2 === 0 || on) s += `<text x="${X(l.mean)}" y="10" fill="${on ? '#4ade80' : '#cbd5e1'}" font-size="${bits === 4 ? 7 : 9}" text-anchor="middle">${gray(bits, i)}</text>`;
  });
  if (showRefs) R.forEach((r) => { s += `<line x1="${X(r)}" y1="14" x2="${X(r)}" y2="${y0}" stroke="#f2c94c" stroke-width=".8" stroke-dasharray="2 2"/>`; });
  s += `<text x="${x1}" y="${H - 1}" fill="#64748b" font-size="8.5" text-anchor="end">threshold voltage Vth → (yellow: read references)</text></svg>`;
  return s;
}
