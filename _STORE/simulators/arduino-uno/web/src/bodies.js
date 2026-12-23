// bodies.js — the size of every part's body on the Bench, with where each figure comes from (D6, PROVENANCE
// P-349 to P-367). Millimetres. "L" runs along the package's own x axis as Arduino's board file draws it, "W" along
// its y axis, "H" is the height of the body's top above the board (standoff included). A figure marked typical has
// no maker's drawing behind it and is shown as such on screen.
//
// Outline frames (from the board file, package coordinates): the parts below are placed by each part's position and
// rotation in UNO-TH_Rev3e.brd, so only the body's size and its offset inside the package come from here.

export const BODIES = {
  'DIL28-3': { kind: 'dip', L: 35.56, W: 10.0, H: 5.10, chip: { L: 34.67, W: 7.24, A1: 0.38, A2: 3.43, row: 7.62, pitch: 2.54, n: 28 },
    src: 'Socket: TE 1-2199298-9, customer drawing 2199298 rev. A1: 35.56 × 10.00 mm, 5.10 mm high. ' +
         'Chip: Microchip DS40002061B p. 644, 28P3: D 1.365 in (34.67 mm), E1 0.285 in (7.24 mm), A2 0.135 in (3.43 mm), A1 0.015 in min. (0.38 mm).',
    pid: 'P-349' },
  'MLF32': { kind: 'qfn', L: 5.0, W: 5.0, H: 0.90, color: 0x1c1d20,
    src: 'Atmel doc7799 p. 297 (QFN32): D/E 5.00 mm, A 0.80–1.00 mm (0.90 drawn).', pid: 'P-350' },
  'MSOP08': { kind: 'gull', L: 3.0, W: 3.0, H: 1.10, span: 4.90, leads: 'y', color: 0x1c1d20,
    src: 'TI SLOS263Y p. 34 (DGK0008A): body 2.9–3.1 mm, span 4.75–5.05 mm, 1.1 mm max.', pid: 'P-351' },
  'SOT23-DBV': { kind: 'gull', L: 2.90, W: 1.60, H: 1.45, span: 2.80, leads: 'y', color: 0x1c1d20,
    src: 'TI SLVS522S p. 40 (DBV0005A): 2.75–3.05 × 1.45–1.75 mm, span 2.6–3.0 mm, 1.45 mm max.', pid: 'P-352' },
  'SOT223': { kind: 'gull', L: 6.50, W: 3.50, H: 1.80, span: 7.00, leads: 'y', tab: true, color: 0x1c1d20,
    src: 'onsemi NCP1117/D Rev. 31 p. 17 (case 318H): D 6.50, E1 3.50, E 7.00 mm; A 1.80 mm max.', pid: 'P-353' },
  'SOT-23': { kind: 'gull', L: 2.92, W: 1.40, H: 1.00, span: 2.51, leads: 'y', color: 0x1c1d20,
    src: 'onsemi FDN340P/D Rev. 9 p. 5 (case 527AG): D 2.92, E1 1.40, E 2.51 mm nominal; A 0.95 + A1 0.05 mm.', pid: 'P-354' },
  'PN61729': { kind: 'usb', L: 12.2, W: 16.0, H: 11.0, standoff: 0.7, cy: -2.275,
    src: 'Amphenol FCI drawing 61729 rev. AD (2022): 16.00 deep, 12.2 wide, 10.30 high above a 0.7 mm standoff.', pid: 'P-355' },
  'POWERSUPPLY_DC-21MM': { kind: 'jack', L: 9.0, W: 14.4, H: 11.0, barrel: 6.5, hole: 6.4, pin: 2.0, cx: -0.585, ymax: 7.14,
    src: 'Neither Arduino\'s CAD file nor its data sheet names the jack ("power jack 2.1 × 5.5 mm"). Stand-in: Same Sky PJ-102A ' +
         'drawing (2025-03-11) p. 2: 9.00 × 14.40 × 11.00 mm, barrel axis 6.50 mm above the board, opening 6.40 mm.', pid: 'P-356', typical: true },
  'PANASONIC_D': { kind: 'can', D: 6.3, H: 5.4, base: 6.6,
    src: 'Panasonic aluminium electrolytic catalogue, S series p. 19, size D: ø6.3 mm, L 5.4 mm, base 6.6 mm square ' +
         '(EEE-1EA470WP, p. 21, as Arduino\'s data sheet names it).', pid: 'P-357' },
  'CAY16': { kind: 'array', L: 3.2, W: 1.6, H: 0.50,
    src: 'Bourns CAT/CAY16 data sheet p. 2: B 3.20, D 1.60, E 0.50 mm.', pid: 'P-358' },
  'QS': { kind: 'hc49', L: 11.35, W: 4.65, H: 3.5,
    src: 'Arduino\'s data sheet names ECS-160-20-4X-DU; ECS HC-49USX (Rev. 2017): 11.35 × 4.65 mm max, 3.5 mm max for -4X.', pid: 'P-359' },
  'RESONATOR': { kind: 'chipcap', L: 3.2, W: 1.3, H: 0.9, color: 0xc9ccc9, ends: false,
    src: 'Murata product data sheet CSTCE16M0V53-R0 (2026-12-09): 3.2 × 1.3 mm. Height not given there: 0.9 mm typical (distributors\' listing).',
    pid: 'P-360', typical: true },
  'L1812': { kind: 'chip', L: 4.55, W: 3.24, H: 0.70, color: 0x6b5b3e,
    src: 'Bourns MF-MSMF data sheet p. 4, MF-MSMF050: A 4.37–4.73, B 3.07–3.41, C 0.55–0.85 mm (middles drawn).', pid: 'P-361' },
  'MINIMELF': { kind: 'chip', L: 3.2, W: 1.5, H: 0.85, color: 0x202022, band: true,
    src: 'Bourns CD1206-S01575 p. 2: 3.00–3.40 × 1.30–1.70 × 0.75–0.95 mm, a 1206 moulded body (Arduino\'s package is named MINIMELF).',
    pid: 'P-362' },
  'CT/CN0603': { kind: 'chip', L: 1.6, W: 0.8, H: 0.45, color: 0x8a7a5a,
    src: 'Bourns ChipGuard data sheet p. 2, CG0603: L 1.60, W 0.80, A 0.45 mm.', pid: 'P-363' },
  'C0603-ROUND': { kind: 'chip', L: 1.6, W: 0.8, H: 0.80, color: 0xb9a27c,
    src: 'EIA 0603 capacitor, typical: 1.6 × 0.8 × 0.8 mm (Arduino names no maker).', pid: 'P-364', typical: true },
  'R0603-ROUND': { kind: 'chip', L: 1.6, W: 0.8, H: 0.45, color: 0x1e1e20,
    src: 'EIA 0603 resistor, typical: 1.6 × 0.8 × 0.45 mm (Arduino names no maker).', pid: 'P-364', typical: true },
  '0805': { kind: 'chip', L: 2.0, W: 1.25, H: 0.85, color: 0x2a2a2c,
    src: 'EIA 0805, typical: 2.0 × 1.25 × 0.85 mm (L1 "BLM21" names a family, L2 no part).', pid: 'P-364', typical: true },
  'CHIP-LED0805': { kind: 'led', L: 2.0, W: 1.25, H: 0.80,
    src: 'EIA 0805 LED, typical: 2.0 × 1.25 × 0.8 mm (Arduino names no maker).', pid: 'P-364', typical: true },
  'SMB': { kind: 'chip', L: 4.3, W: 3.6, H: 2.2, color: 0x202022, band: 'C',
    src: 'JEDEC DO-214AA (SMB), typical: 4.3 × 3.6 × 2.2 mm; "M7" names no maker.', pid: 'P-365', typical: true },
  'TS42': { kind: 'switch', L: 5.7, W: 4.0, H: 2.5, cap: 1.6,
    src: 'TS42031-160R-TR-7260: no maker\'s drawing found. Outline from Arduino\'s footprint (5.7 × 4.0 mm); height 2.5 mm typical, to be measured.',
    pid: 'P-366', typical: true },
  '1X06': { kind: 'socket', H: 8.51, W: 2.41,
    src: 'Arduino: "6x1F-H8.5". Samtec SSW/SSQ catalogue page F-226: 8.51 mm high, 2.41 mm wide, length 2.54 × n + 0.51 mm.', pid: 'P-367' },
  '1X08': { kind: 'socket', H: 8.51, W: 2.41, src: 'Arduino: "8x1F-H8.5". Samtec F-226: 8.51 mm high, 2.41 mm wide, 2.54 × n + 0.51 mm long.', pid: 'P-367' },
  '1X10': { kind: 'socket', H: 8.51, W: 2.41, src: 'Arduino: "10x1F-H8.5". Samtec F-226: 8.51 mm high, 2.41 mm wide, 2.54 × n + 0.51 mm long.', pid: 'P-367' },
  '2X03': { kind: 'pins', base: 2.54, post: 5.84, src: 'Arduino: "3x2 M". Typical 2.54 mm header: insulator 2.54 mm, posts 5.84 mm above it.',
    pid: 'P-364', typical: true },
  '2X02': { kind: 'none', src: 'JP2 is not mounted ("NM" in Arduino\'s CAD file): only its holes.' },
  'SJ': { kind: 'none', src: 'A solder jumper: copper only.' },
};

export const PCB = { thickness: 1.6, src: 'Board thickness 1.6 mm, typical: not stated by Arduino (the 61729 drawing is made for 1.57 mm boards).',
                     pid: 'P-364', typical: true };

// LED colours as on the board (Arduino's CAD values): GREEN for ON, YELLOW for L, TX, RX
export const LED_COLOR = { GREEN: 0x3cff6a, YELLOW: 0xffb21e };
