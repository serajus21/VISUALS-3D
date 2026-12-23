// Compare mode: the two modules side by side, at true size, facing you. Units: mm.
// The figures in the side panel are listed in SOURCES.md (each with its badge).
import * as THREE from 'three';
import { makePart } from './common.js';
import { buildLcdModule } from '../displays/lcd1602-i2c/module.js';
import { buildOledModule } from '../displays/oled13-sh1106/module.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildCompare() {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const lcd = buildLcdModule();
  lcd.group.add(lcd.backpack);
  lcd.lcd.ddram.fill(0x20); lcd.lcd.print('Light valve', 0x00); lcd.lcd.print('backlight 35 mA', 0x40); lcd.refresh();
  lcd.group.position.set(-45, 0, 0);
  add(lcd.group, { id: 'cmpLcd', info: 'cmpLcd', name: '16×2 LCD: 80 × 36 mm', drill: 'module', labelAnchor: V(0, 19, 8) });
  const oled = buildOledModule();
  oled.group.position.set(42, 0, 0);
  add(oled.group, { id: 'cmpOled', info: 'cmpOled', name: '1.3" OLED: 35.4 × 33.5 mm', drill: 'module', labelAnchor: V(0, 17, 3) });
  // a 100 mm ruler
  const r = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(100, 0.4, 0.4), m); r.add(bar);
  for (let i = 0; i <= 10; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.3, i % 5 ? 1.5 : 3, 0.3), m); t.position.set(-50 + i * 10, 0.8, 0); r.add(t); }
  r.position.set(-2, -26, 0); group.add(r);
  return { group, parts, frameCenter: V(-12, -3, 0), frameSize: 175, viewDir: V(0, 0.15, 1), frameScale: 0.8, hudShift: 0 };
}

const ROWS = [
  ['How it makes an image', 'a light VALVE: blocks or passes a backlight', 'a light SOURCE: each pixel glows'],
  ['Picture elements', '32 characters of 5 × 8 dots (1 280)', '128 × 64 pixels (8 192)'],
  ['Controller stores', 'character codes (80 bytes) + a font in ROM', 'pixels (1 056 bytes), no font'],
  ['Bus bytes for one letter', '4 (LiquidCrystal_PCF8574) + address', '13 in 2 messages'],
  ['Drive', 'AC voltage, rms; 1/16 duty', 'current, up to 200 µA a column; 1/64 duty'],
  ['Current', '≈ 35 mA always (backlight)', 'a few mA dark, ≈ 23 mA all on'],
  ['Black', 'dark blue (light leaks past)', 'truly black (pixel off)'],
  ['Response', '300–400 ms (25 °C), slower when cold', 'microseconds'],
  ['In sunlight', 'readable; the backlight competes with the sun', 'washes out; light only from the pixels'],
  ['Wear', 'liquid crystal hardly ages; LEDs slowly dim', 'organic films dim with use (≈ 10 000 h)'],
];
export function compareInfo() {
  return {
    title: 'Compare: LCD and OLED', subtitle: 'side by side at true size', badge: 'Typical',
    what: 'The two modules you chose, the same scale, facing you. The grey ruler is 100 mm.',
    why: 'They solve the same problem in opposite ways. The LCD only lets light through or not, and the backlight burns power whatever is shown. The OLED makes light where it is needed, so dark pixels cost almost nothing, but its organic films wear and its matrix limits its size.',
    deeper: [...ROWS.map(([k, a, b]) => `${k}. LCD: ${a}. OLED: ${b}.`),
      'Badges: the electrical figures are Standard (datasheets); the sunlight and wear comparisons are Typical.'],
    space: 'Both technologies have flown. Cold is the LCD\'s enemy (slow, then frozen), water and oxygen the OLED\'s (hence the hermetic seal, tested in vacuum). Radiation slowly darkens glass and plastics in both: a reason spacecraft keep displays, where they have any, inside shielded and heated cabins.',
  };
}
