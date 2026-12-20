// Teaching simulations for the controller level (build step 4). All Illustrative: the real
// firmware of the 660p is Intel's own and unpublished. The mechanisms are the standard ones.
import { rng } from '../util/textures.js';

// ---------------------------------------------------------------------------------------
// 1 and 2. A tiny flash: 12 blocks x 8 pages = 96 physical pages, holding 64 logical pages.
//    The 32 spare pages (33 %) are far more than a real drive's (about 7 % plus the SLC
//    cache), so that garbage collection is easy to watch.
// ---------------------------------------------------------------------------------------
export const SIM = { NB: 12, PP: 8, L: 64 };
const FREE = 0, VALID = 1, STALE = 2;
export const PAGE = { FREE, VALID, STALE };

export function newFlash() {
  const n = SIM.NB * SIM.PP;
  return {
    st: new Array(n).fill(FREE), own: new Array(n).fill(-1), map: new Array(SIM.L).fill(-1),
    wp: new Array(SIM.NB).fill(0), erases: new Array(SIM.NB).fill(0),
    free: Array.from({ length: SIM.NB }, (_, i) => i), active: -1,
    hostW: 0, flashW: 0, gcRuns: 0, copies: 0, victim: -1,
    files: [], nextL: 0, touched: new Set(), staled: new Set(), log: '', r: rng(7),
  };
}

// Where a physical page lives. Each column is a "superblock": one block on each of the four
// channels, written in turn, so consecutive pages fall on different channels (Illustrative).
export function where(p) {
  const b = Math.floor(p / SIM.PP), k = p % SIM.PP;
  return { ch: k % 4, plane: b % 4, block: b, page: Math.floor(k / 4) };
}

function nextPage(F) {
  if (F.active < 0 || F.wp[F.active] >= SIM.PP) F.active = F.free.shift();
  return F.active * SIM.PP + F.wp[F.active]++;
}
function program(F, l) {
  const p = nextPage(F);
  F.st[p] = VALID; F.own[p] = l; F.map[l] = p; F.flashW++; F.touched.add(p);
  return p;
}
const validIn = (F, b) => { let n = 0; for (let k = 0; k < SIM.PP; k++) if (F.st[b * SIM.PP + k] === VALID) n++; return n; };

// Garbage collection, greedy: the full block with the fewest valid pages is the victim.
function gc(F) {
  let best = -1, bv = SIM.PP;
  for (let b = 0; b < SIM.NB; b++) {
    if (b === F.active || F.free.includes(b) || F.wp[b] < SIM.PP) continue;
    const v = validIn(F, b);
    if (v < bv) { bv = v; best = b; }
  }
  if (best < 0) return false;
  for (let k = 0; k < SIM.PP; k++) {
    const p = best * SIM.PP + k;
    if (F.st[p] === VALID) { program(F, F.own[p]); F.copies++; }
  }
  for (let k = 0; k < SIM.PP; k++) { const p = best * SIM.PP + k; F.st[p] = FREE; F.own[p] = -1; F.touched.delete(p); F.staled.delete(p); }
  F.wp[best] = 0; F.erases[best]++; F.free.push(best); F.gcRuns++; F.victim = best;
  return true;
}

export function hostWrite(F, l) {
  const old = F.map[l];
  if (old >= 0) { F.st[old] = STALE; F.staled.add(old); }
  program(F, l); F.hostW++;
  let guard = 0;
  while (F.free.length < 2 && guard++ < 20) if (!gc(F)) break;
}

export function trim(F, l) {
  const p = F.map[l];
  if (p >= 0) { F.st[p] = STALE; F.staled.add(p); F.map[l] = -1; }
}

export function clearMarks(F) { F.touched.clear(); F.staled.clear(); F.victim = -1; }

// Demonstration steps, each returning a sentence for the toast.
export function ftlStep(F, id) {
  clearMarks(F);
  if (id === 'file') {
    let start = -1;
    for (let l = 0; l + 4 <= SIM.L; l += 4) if ([0, 1, 2, 3].every((k) => F.map[l + k] < 0)) { start = l; break; }
    if (start < 0) return 'Every logical address is in use. Use "Delete the oldest file (TRIM)" first, or Reset.';
    const name = String.fromCharCode(65 + (F.files.length % 26));
    for (let k = 0; k < 4; k++) hostWrite(F, start + k);
    F.files.push({ name, l: start });
    return `File ${name} written: logical pages ${start} to ${start + 3} went to the next free physical pages.`;
  }
  const f = F.files[F.files.length - 1];
  if (id === 'over') {
    if (!f) return 'Write a file first.';
    hostWrite(F, f.l + 2);
    return `Page ${f.l + 2} of file ${f.name} rewritten: the new data went to a fresh page; the old copy is now stale (red).`;
  }
  if (id === 'read') {
    if (!f) return 'Write a file first.';
    for (let k = 0; k < 4; k++) if (F.map[f.l + k] >= 0) F.touched.add(F.map[f.l + k]);
    return `Reading file ${f.name}: four look-ups in the map give four physical places, possibly on different channels, read in parallel.`;
  }
  if (id === 'trim') {
    const g = F.files.shift();
    if (!g) return 'There is no file to delete.';
    for (let k = 0; k < 4; k++) trim(F, g.l + k);
    return `File ${g.name} deleted. TRIM told the drive its 4 pages are no longer needed: they turn stale, so garbage collection need not copy them.`;
  }
  return '';
}

export function gcStep(F, id) {
  clearMarks(F);
  if (id === 'fill') {
    for (let l = 0; l < SIM.L; l++) if (F.map[l] < 0) hostWrite(F, l);
    F.files = [];
    return 'Every logical page has been written once: the drive is "full" from Linux\'s point of view, though a third of the flash is still spare.';
  }
  if (id === 'rand') {
    for (let l = 0; l < SIM.L; l++) if (F.map[l] < 0) hostWrite(F, l);
    clearMarks(F);
    const g0 = F.gcRuns;
    for (let k = 0; k < 40; k++) hostWrite(F, Math.floor(F.r() * SIM.L));
    return `40 random overwrites: ${F.gcRuns - g0} garbage collections ran to make room.`;
  }
  if (id === 'trim') {
    let n = 0;
    for (let l = 0; l < 16; l++) if (F.map[l] >= 0) { trim(F, l); n++; }
    return n ? `TRIM: ${n} logical pages deleted by the file system are now stale. Later collections copy less.` : 'Those pages are already free.';
  }
  return '';
}

// ---------------------------------------------------------------------------------------
// 3. Wear levelling: 2016 blocks (one die's worth, as in the reference die), erase counts.
// ---------------------------------------------------------------------------------------
export const WEAR = { NB: 2016, COLS: 48, ROWS: 42, perYear: 80, hotFrac: 0.1, hotShare: 0.9 };

export function newWear(limit) {
  const r = rng(99);
  const hot = Array.from({ length: WEAR.NB }, () => r() < WEAR.hotFrac);
  return { years: 0, level: true, limit, counts: new Array(WEAR.NB).fill(0), hot, r: rng(5) };
}

// One year: about 20 TB written (100 TBW over 5 years), about 40 full-drive writes,
// with write amplification ≈ 2: about 80 erases per block on average (Illustrative).
export function wearYear(W) {
  W.years++;
  const nh = W.hot.filter(Boolean).length, nc = WEAR.NB - nh;
  const tot = WEAR.perYear * WEAR.NB;
  for (let b = 0; b < WEAR.NB; b++) {
    const jitter = 0.85 + 0.3 * W.r();
    if (W.level) W.counts[b] += WEAR.perYear * 1.05 * jitter;       // the 5 %: moving cold data now and then
    else W.counts[b] += (W.hot[b] ? tot * WEAR.hotShare / nh : tot * (1 - WEAR.hotShare) / nc) * jitter;
  }
}

export function wearStats(W) {
  let max = 0, sum = 0, dead = 0;
  for (const c of W.counts) { max = Math.max(max, c); sum += c; if (c >= W.limit) dead++; }
  return { max, avg: sum / WEAR.NB, dead, spare: Math.round(WEAR.NB * 0.07) };
}

// ---------------------------------------------------------------------------------------
// 4. ECC on one 16 KiB page = 8 codewords of 2 KiB (LDPC; SM2263 uses 2 KB codewords, Typical).
//    Error rates and limits are Illustrative orders of magnitude.
// ---------------------------------------------------------------------------------------
export const ECC = { CW: 8, BITS: 2048 * 8, HARD: 65, SOFT: 165 };

export function rber(mode, years, kc) {
  const base = mode === 'QLC' ? 1e-3 : 1.5e-4;
  const wear = mode === 'QLC' ? 2.0 : 0.7;
  return base * (1 + 0.8 * years) * (1 + wear * kc);
}

export function newEcc(mode) { return { mode, years: 0, kc: 0, last: null, r: rng(3) }; }

export function eccRead(E) {
  const mean = rber(E.mode, E.years, E.kc) * ECC.BITS;
  const gauss = () => { let s = 0; for (let k = 0; k < 6; k++) s += E.r(); return s - 3; };
  const errs = Array.from({ length: ECC.CW }, () => Math.max(0, Math.round(mean * (0.75 + 0.5 * E.r()) + gauss() * Math.sqrt(mean))));
  const worst = Math.max(...errs);
  let stage, reads, after = errs;
  if (worst <= ECC.HARD) { stage = 'hard'; reads = 1; }
  else {
    after = errs.map((e) => Math.round(e * 0.5));                   // read retry: shifted references
    const w2 = Math.max(...after);
    if (w2 <= ECC.HARD) { stage = 'retry'; reads = 2; }
    else if (w2 <= ECC.SOFT) { stage = 'soft'; reads = 4; }
    else { stage = 'raid'; reads = 16; }
  }
  E.last = { errs, after, stage, reads, rate: rber(E.mode, E.years, E.kc) };
  return E.last;
}
