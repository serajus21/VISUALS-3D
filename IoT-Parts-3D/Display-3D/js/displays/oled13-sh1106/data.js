// The 1.3-inch 128 x 64 OLED with the SH1106 controller: the numbers the model is built from.
export const OLED = {
  // Board (Typical: 35.4 x 33.5 mm for the 4-pin I2C boards; sellers' drawings differ by a fraction of a mm)
  pcb: { w: 35.4, h: 33.5, t: 1.2, hole: 3.0, holeInset: 2.4 },
  // Panel glass (Standard: DM-OLED13-627 datasheet: 34.5 x 23.0 x 1.4 mm; active area 29.42 x 14.7 mm)
  panel: { w: 34.5, h: 23.0, t: 1.4, aw: 29.42, ah: 14.7 },
  px: { cols: 128, rows: 64, ramCols: 132 },  // SH1106: 132 x 64 RAM (Standard); panel 128 wide
  pins: { pitch: 2.54, y: 14.6, names: ['GND', 'VCC', 'SCL', 'SDA'] }, // order as printed on the board in your photo
  addr: 0x3C,  // 7-bit; printed on some boards as 0x78 (= 0x3C shifted left with the R/W bit)
};
