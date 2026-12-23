// The 16 x 2 character LCD with its PCF8574 I2C backpack: the numbers the model is built from.
// Badges: Standard (datasheet), Typical (measured or common practice), Illustrative.
export const LCD = {
  // Module (Standard: Elecrow LCD1602 and DM-LCD1602-426 datasheets: 80.0 x 36.0 mm PCB, 1.6 mm)
  pcb: { w: 80.0, h: 36.0, t: 1.6, hole: 2.5, holeInset: 2.5 },
  // Bezel and window (Typical: 71 x 24 mm frame, viewing area about 64.5 x 16 mm)
  bezel: { w: 71.2, h: 24.2, t: 7.0, winW: 64.5, winH: 16.4 },
  // Character and dot geometry (Standard for the GDM1602K, an 80 x 36 mm module: viewing area 64.5 x 16.4,
  // character 3.00 x 5.23 mm, dot 0.56 x 0.61 mm; character and line pitch Typical)
  chr: { w: 3.00, h: 5.23, pitchX: 3.55, pitchY: 5.94, dotW: 0.56, dotH: 0.61 },
  pins16: { pitch: 2.54, x0: -27.7, y: 15.3 },   // 16-pin row along the top edge (Typical)
  // Backpack (Typical: about 41.5 x 19 mm, sits behind the LCD on the 16-pin header)
  backpack: { w: 41.5, h: 19.0, t: 1.6, gap: 8.5 },
  // Drive (Standard: HD44780U: 1/16 duty, 1/5 bias, 16 COM + 40 SEG + a 40-output extension driver;
  // GDM1602K: VDD - V0 about 4.5 V at 25 °C)
  drive: { duty: 16, bias: 5, vop: 4.5, fosc: 270e3, frame: 84.4 },
  addr: 0x27,          // A2 A1 A0 all high on a PCF8574 (0x20 + 7); a PCF8574A board answers at 0x3F
  colours: { blue: { bg: '#1c3fd6', dot: '#2f55f0', on: '#eef4ff', name: 'Blue negative (white on blue)' } },
};
