// The light-emitting diode: every number about the LED itself lives here, with its source and badge.
// Units: millimetres, volts, amperes, nanometres. Badges:
//   Standard     = a manufacturer's datasheet, a published specification, or textbook physics
//   Typical      = measured or reported for typical devices by independent sources
//   Illustrative = not published, or simplified, so drawn or fitted to be understood rather than exact
// Sources: see SOURCES.md.

// ---------- The chips offered by the switch at the top right ----------
// Each is anchored to one real datasheet: its typical forward voltage at 20 mA, maximum current,
// reverse voltage and wavelength are Standard. The I-V curve between those points is a fit
// (Shockley's diode law plus a series resistance): Illustrative, but it passes through the datasheet point.
export const CHIPS = {
  red: {
    key: 'red', name: 'Red · AlGaInP', short: 'red AlGaInP',
    ref: 'Kingbright L-7113SURC (Hyper Red)',
    material: 'AlGaInP (InGaAlP) double heterostructure on a GaAs substrate',
    peakNm: 640, domNm: 628, vfTyp: 1.9, vfMax: 2.5, iMaxmA: 30, vr: 5, angle: 20,
    n: 2.0, rs: 8,                       // fit: ideality factor and series resistance (Illustrative)
    glow: 0xff2a1a, lens: 0xff6a5a, lensClear: true,
    eg: 1.94,                            // photon energy at the peak wavelength: 1239.84 / 640 nm = 1.94 eV (derived)
    badge: 'Standard',
  },
  blue: {
    key: 'blue', name: 'Blue · InGaN', short: 'blue InGaN',
    ref: 'Kingbright L-7113PBC-A (Blue)',
    material: 'InGaN quantum wells (this reference part: on a SiC substrate; many blue LEDs use sapphire)',
    peakNm: 468, domNm: 465, vfTyp: 3.2, vfMax: 4.0, iMaxmA: 30, vr: 5, angle: 16,
    n: 3.5, rs: 15,
    glow: 0x2a6bff, lens: 0x8fb0ff, lensClear: true,
    eg: 2.65,                            // 1239.84 / 468 nm (derived)
    badge: 'Standard',
  },
  white: {
    key: 'white', name: 'White', short: 'white (blue + phosphor)',
    ref: 'a blue InGaN die under a yellow Ce:YAG phosphor (no single reference part)',
    material: 'InGaN blue die, coated with cerium-doped YAG phosphor that turns part of the blue into yellow',
    peakNm: 455, domNm: null, vfTyp: 3.2, vfMax: 4.0, iMaxmA: 30, vr: 5, angle: 20,
    n: 3.5, rs: 15,
    glow: 0xf2f6ff, lens: 0xf8fafc, lensClear: true,
    eg: 2.72,                            // the blue die underneath, about 455 nm (Typical)
    badge: 'Typical',
  },
  gaasp: {
    key: 'gaasp', name: 'Red · GaAsP (older)', short: 'older red GaAsP',
    ref: 'Kingbright L-7113ID (High Efficiency Red)',
    material: 'GaAsP on a GaP substrate (the older, simpler red LED)',
    peakNm: 627, domNm: 625, vfTyp: 2.0, vfMax: 2.5, iMaxmA: 30, vr: 5, angle: 30,
    n: 2.0, rs: 10,
    glow: 0xff3a22, lens: 0xd93a2e, lensClear: false,   // a diffused (milky) red lens
    eg: 1.98,                            // 1239.84 / 627 nm (derived)
    badge: 'Standard',
  },
};
export const CHIP_ORDER = ['red', 'blue', 'white', 'gaasp'];

// ---------- The 5 mm (T-1¾) package, as drawn at circuit level ----------
// Lens 5.0 x 8.6 mm (RS Components listing for L-7113QBC-D, Standard); flange 5.8 mm with a flat on the
// cathode side, 1.0 mm thick; leads 0.5 mm square at 2.54 mm pitch (Typical of 5 mm LED drawings).
// Lead lengths (anode longer) and the anvil and post inside are Typical; exact shapes vary by maker.
export const PKG5 = {
  lensD: 5.0, height: 8.6, flangeD: 5.8, flangeT: 1.0, flat: 0.4,
  lead: 0.5, pitch: 2.54, anodeLen: 25.4, cathodeLen: 23.4,
};

// ---------- Inside the package (Typical; exact shapes vary between makers) ----------
// Heights in mm above the flange's underside (y = 0). The die sits low in the dome, roughly where
// the dome's curvature gathers its light into a beam (Illustrative placement).
export const INSIDE = {
  cupTop: 4.0, cupR0: 0.42, cupR1: 0.78, cupDepth: 0.55,  // reflector cup: bottom radius, rim radius, depth
  anvilW: 2.1, anvilH: 1.8, post: { w: 0.75, h: 1.2 },
  wireD: 0.025,                                         // gold bond wire, 25 µm (Typical)
  epoxyN: 1.5,                                          // refractive index of the epoxy (DOE / Weisbuch table, Standard)
};

// ---------- The dies (chips), in micrometres ----------
// layers: bottom to top; t = thickness in µm; badge per layer. 'mesa' layers are narrowed where the
// n-contact step is etched (sapphire chips). Sources: SOURCES.md, step 2.
export const DIES = {
  red: {
    title: 'Red AlGaInP die', w: 250, d: 250, wires: 1, contacts: 'top pad (anode) + whole underside (cathode)',
    badge: 'Typical', nChip: 3.3,
    layers: [
      { id: 'sub', name: 'n-GaAs substrate', t: 250, c: 0x3b3f46, badge: 'Typical', note: 'absorbs red light: dark' },
      { id: 'ncl', name: 'n-AlGaInP cladding', t: 1.0, c: 0x3b82f6, badge: 'Typical' },
      { id: 'act', name: 'Active region (AlGaInP)', t: 0.5, c: 0xf43f5e, badge: 'Typical', active: true },
      { id: 'pcl', name: 'p-AlGaInP cladding', t: 1.0, c: 0xef4444, badge: 'Typical' },
      { id: 'win', name: 'p-GaP window', t: 10, c: 0xf5c99b, badge: 'Typical', note: 'transparent; spreads current' },
    ],
    topPad: { d: 100, badge: 'Illustrative' }, backMetal: true,
  },
  blueSapphire: {
    title: 'Blue InGaN die on sapphire', w: 233, d: 183, wires: 2, contacts: 'p-pad and n-pad, both on top',
    badge: 'Standard', nChip: 2.5,
    layers: [
      { id: 'sub', name: 'Sapphire substrate (Al₂O₃)', t: 104, c: 0xa5c8e4, badge: 'Standard', clear: true, note: 'transparent, insulating' },
      { id: 'buf', name: 'Undoped GaN buffer', t: 3.0, c: 0x64748b, badge: 'Typical' },
      { id: 'n', name: 'n-GaN (Si-doped)', t: 3.3, c: 0x3b82f6, badge: 'Typical' },
      { id: 'mqw', name: 'MQW: 8 × InGaN / GaN', t: 0.084, c: 0x22d3ee, badge: 'Typical', active: true, mesa: true },
      { id: 'ebl', name: 'p-AlGaN electron blocking layer', t: 0.02, c: 0xa78bfa, badge: 'Typical', mesa: true },
      { id: 'p', name: 'p-GaN (Mg-doped)', t: 0.12, c: 0xef4444, badge: 'Typical', mesa: true },
      { id: 'ito', name: 'ITO transparent contact', t: 0.15, c: 0xe2e8f0, badge: 'Typical', mesa: true, clear: true },
    ],
    pPad: { d: 75 }, nPad: { d: 70 }, mesaCut: 95,   // µm of width removed for the n-contact step (Illustrative)
  },
  blueSiC: {
    title: 'Blue InGaN die on SiC (Cree-style)', w: 190, d: 190, wBottom: 150, wires: 1, contacts: 'top pad (anode) + underside (cathode)',
    badge: 'Standard', nChip: 2.5,
    layers: [
      { id: 'sub', name: 'SiC substrate (conducting)', t: 46, c: 0x4d7c6f, badge: 'Standard', clear: true, note: 'conducts, so current can flow straight down' },
      { id: 'n', name: 'n-GaN', t: 3.0, c: 0x3b82f6, badge: 'Illustrative' },
      { id: 'mqw', name: 'MQW: InGaN / GaN', t: 0.08, c: 0x22d3ee, badge: 'Illustrative', active: true },
      { id: 'p', name: 'p-GaN', t: 0.15, c: 0xef4444, badge: 'Illustrative' },
    ],
    topPad: { d: 85 }, backMetal: true,
  },
  gaasp: {
    title: 'GaAsP red die (older)', w: 300, d: 300, wires: 1, contacts: 'top pad (anode) + underside (cathode)',
    badge: 'Illustrative', nChip: 3.3,
    layers: [
      { id: 'sub', name: 'n-GaP substrate', t: 200, c: 0xb9a27a, badge: 'Typical', note: 'transparent to red light' },
      { id: 'grade', name: 'Graded GaAsP buffer', t: 20, c: 0x9a8a6a, badge: 'Illustrative' },
      { id: 'n', name: 'n-GaAsP', t: 20, c: 0x3b82f6, badge: 'Illustrative' },
      { id: 'p', name: 'p-GaAsP (zinc diffused)', t: 4, c: 0xef4444, badge: 'Illustrative', active: true, note: 'the junction lies at the bottom of the diffused layer' },
    ],
    topPad: { d: 110 }, backMetal: true,
  },
};
// Which die a chip uses: blue offers both substrates (state.blueSub), white is the sapphire die under phosphor.
export const dieFor = (chipKey, blueSub = 'sapphire') => (chipKey === 'red' ? 'red' : chipKey === 'gaasp' ? 'gaasp' : chipKey === 'blue' && blueSub === 'sic' ? 'blueSiC' : 'blueSapphire');
