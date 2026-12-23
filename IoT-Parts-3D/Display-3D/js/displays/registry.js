// The displays offered in the drop-down, and the levels each one shows.
// Both built displays share one six-level shape, so the drop-down can jump between them at any depth.
// Adding a display later: one folder beside these, and one entry here.
const LEVELS = (names) => [
  { key: 'circuit', name: 'Circuit' },
  { key: 'module', name: 'Module', step: names.moduleStep },
  { key: 'electronics', name: 'Electronics', step: names.moduleStep },
  { key: 'matrix', name: 'Pixel matrix', step: names.matrixStep },
  { key: 'pixel', name: 'One pixel', step: names.pixelStep },
  { key: 'molecule', name: 'Molecule', step: names.pixelStep },
];

export const DISPLAYS = {
  lcd: {
    key: 'lcd', name: '16×2 I2C LCD (PCF8574 backpack)', short: '16×2 LCD · I2C backpack',
    levels: LEVELS({ moduleStep: 2, matrixStep: 2, pixelStep: 3 }),
  },
  oled: {
    key: 'oled', name: '1.3" OLED 128×64 (SH1106, I2C)', short: '1.3" OLED · SH1106',
    levels: LEVELS({ moduleStep: 2, matrixStep: 2, pixelStep: 3 }),
  },
  // listed, not yet built
  oled096: { key: 'oled096', name: '0.96" OLED 128×64 (SSD1306)', soon: 'Later: it will reuse almost all of the 1.3-inch OLED.' },
  lcd2004: { key: 'lcd2004', name: '20×4 I2C LCD', soon: 'Later: the same controller and backpack, with four rows.' },
  tft: { key: 'tft', name: '1.8" colour TFT (ST7735)', soon: 'Later: an active matrix, one transistor per sub-pixel.' },
  epaper: { key: 'epaper', name: 'E-paper', soon: 'Later: charged pigment particles that stay put without power.' },
};
export const BUILT = ['lcd', 'oled'];
export const LATER = ['oled096', 'lcd2004', 'tft', 'epaper'];
