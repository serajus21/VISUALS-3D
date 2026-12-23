// I2C at the level of single bits: what actually travels on SDA and SCL when a library
// sends a letter to the LCD backpack or a column of pixels to the OLED.
//
// An I2C "message" (Standard: NXP UM10204, the I2C-bus specification):
//   START (SDA falls while SCL is high)
//   7 address bits + 1 R/W bit (0 = write), most significant bit first
//   ACK: the receiver pulls SDA low for one clock to say "got it"
//   then each data byte: 8 bits + ACK
//   STOP (SDA rises while SCL is high)
// Every bit is read by the receiver while SCL is high; SDA may change only while SCL is low.
import { glyph } from './font5x7.js';

const hex = (v) => `0x${v.toString(16).toUpperCase().padStart(2, '0')}`;
export { hex };

// ---------------- The LCD backpack (PCF8574) ----------------
// Bit map of the common backpacks (Standard: LiquidCrystal_I2C.h: Rs 0x01, Rw 0x02, En 0x04,
// LCD_BACKLIGHT 0x08, data on the upper four bits).
export const PCF_BITS = ['RS', 'R/W', 'E', 'BL', 'D4', 'D5', 'D6', 'D7']; // P0 .. P7

function pcfByte(nibble, rs, e, bl) {
  return (nibble << 4) | (bl ? 0x08 : 0) | (e ? 0x04 : 0) | (rs ? 0x01 : 0);
}

// The messages one library call sends. lib: 'pcf8574' (LiquidCrystal_PCF8574, one message of
// 4 bytes) or 'i2c' (LiquidCrystal_I2C, six messages of 1 byte each). Both: Standard, library source.
export function lcdMessages(code, { lib = 'pcf8574', rs = 1, bl = 1, addr = 0x27 } = {}) {
  const hi = code >> 4, lo = code & 0x0F;
  const nib = (n, half) => [
    { v: pcfByte(n, rs, 0, bl), note: `${half} nibble ${n.toString(2).padStart(4, '0')}, E low` },
    { v: pcfByte(n, rs, 1, bl), note: `E high: the LCD gets ready` },
    { v: pcfByte(n, rs, 0, bl), note: `E falls: the LCD latches D7–D4` },
  ];
  if (lib === 'i2c') {
    // write4bits(): expanderWrite(value), then pulseEnable(): value|En, value&~En; each its own message
    return [...nib(hi, 'high'), ...nib(lo, 'low')].map((b) => ({ addr, bytes: [b] }));
  }
  // LiquidCrystal_PCF8574: one message; per nibble: data|E, then data (E falls)
  const two = (n, half) => [
    { v: pcfByte(n, rs, 1, bl), note: `${half} nibble ${n.toString(2).padStart(4, '0')}, E high` },
    { v: pcfByte(n, rs, 0, bl), note: `E falls: the LCD latches D7–D4` },
  ];
  return [{ addr, bytes: [...two(hi, 'high'), ...two(lo, 'low')] }];
}

// ---------------- The OLED (SH1106) ----------------
// A control byte comes first: 0x00 = "commands follow", 0x40 = "display-RAM data follows"
// (Co and D/C bits; Standard, SH1106 datasheet, I2C interface).
// To draw one character at text column `col` of page `page`:
//   message 1: 0x00, B0+page (set page), low-column, high-column  (+2: the SH1106's 132-wide RAM
//              puts a 128-wide panel two columns in, Typical for these modules)
//   message 2: 0x40, then 6 column bytes (5 of the letter, 1 blank). Each byte lights a column of 8 pixels.
export const SH1106_OFFSET = 2;
export function oledMessages(ch, { page = 0, x = 0, addr = 0x3C, offset = SH1106_OFFSET } = {}) {
  const c = x + offset;
  const cols = [...glyph(ch), 0x00];
  return [
    { addr, bytes: [
      { v: 0x00, note: 'control byte: commands follow' },
      { v: 0xB0 | page, note: `set page ${page} (pixel rows ${page * 8}–${page * 8 + 7})` },
      { v: c & 0x0F, note: `column, low 4 bits (column ${c})` },
      { v: 0x10 | (c >> 4), note: 'column, high 4 bits' },
    ] },
    { addr, bytes: [
      { v: 0x40, note: 'control byte: RAM data follows' },
      ...cols.map((v, i) => ({ v, note: i < 5 ? `column ${i + 1} of "${ch}": ${v.toString(2).padStart(8, '0')} (bit 0 = top pixel)` : 'blank column (letter spacing)', px: i })),
    ] },
  ];
}

// ---------------- Bits ----------------
// Flatten messages into "slots": one clock each (plus START and STOP), for drawing and animation.
export function toSlots(msgs) {
  const slots = [];
  msgs.forEach((m, mi) => {
    slots.push({ k: 'S', mi });
    const a = (m.addr << 1) | 0;
    for (let b = 7; b >= 0; b--) slots.push({ k: 'bit', v: (a >> b) & 1, role: b ? 'addr' : 'rw', mi, bi: -1 });
    slots.push({ k: 'ack', mi, bi: -1 });
    m.bytes.forEach((by, bi) => {
      for (let b = 7; b >= 0; b--) slots.push({ k: 'bit', v: (by.v >> b) & 1, role: 'data', mi, bi, bitNo: b });
      slots.push({ k: 'ack', mi, bi, done: true });
    });
    slots.push({ k: 'P', mi });
  });
  return slots;
}

// Clock ticks of the whole sequence (9 per byte, address included), and the time at a bus speed.
export function busTime(msgs, hz = 100000) {
  const clocks = msgs.reduce((n, m) => n + 9 * (1 + m.bytes.length), 0);
  return { clocks, us: clocks / hz * 1e6, bytes: msgs.reduce((n, m) => n + 1 + m.bytes.length, 0) };
}

// ---------------- Drawing the two wires ----------------
const CW = 15; // pixels per clock
export function stripSvg(msgs, slots, play = -1) {
  const H = 112, ySCLh = 18, ySCLl = 36, ySDAh = 58, ySDAl = 76, x0 = 52;
  const W = x0 + slots.length * CW + 20;
  let scl = `M${x0} ${ySCLh}`, sda = `M${x0} ${ySDAh}`;
  let marks = '', labels = '';
  let sdaLevel = 1;
  slots.forEach((s, i) => {
    const x = x0 + i * CW, xm = x + CW / 2, xe = x + CW;
    if (s.k === 'S') {
      // SCL stays high; SDA falls in the middle; then SCL falls
      sda += ` L${xm} ${ySDAh} L${xm} ${ySDAl} L${xe} ${ySDAl}`; sdaLevel = 0;
      scl += ` L${xe - 3} ${ySCLh} L${xe - 3} ${ySCLl} L${xe} ${ySCLl}`;
      labels += `<text x="${xm}" y="100" class="st">S</text>`;
    } else if (s.k === 'P') {
      // SDA low, SCL rises, then SDA rises while SCL is high
      sda += ` L${x + 2} ${sdaLevel ? ySDAh : ySDAl} L${x + 2} ${ySDAl} L${xm + 2} ${ySDAl} L${xm + 2} ${ySDAh} L${xe} ${ySDAh}`; sdaLevel = 1;
      scl += ` L${x + 4} ${ySCLl} L${x + 4} ${ySCLh} L${xe} ${ySCLh}`;
      labels += `<text x="${xm}" y="100" class="st">P</text>`;
    } else {
      const v = s.k === 'ack' ? 0 : s.v;
      const y = v ? ySDAh : ySDAl;
      // SDA changes just after the clock falls, then holds while the clock is high
      sda += ` L${x + 2} ${sdaLevel ? ySDAh : ySDAl} L${x + 2} ${y} L${xe} ${y}`; sdaLevel = v;
      scl += ` L${x + 4} ${ySCLl} L${x + 4} ${ySCLh} L${xe - 3} ${ySCLh} L${xe - 3} ${ySCLl} L${xe} ${ySCLl}`;
      const cls = s.k === 'ack' ? 'ak' : s.role === 'data' ? 'dt' : s.role === 'rw' ? 'rw' : 'ad';
      labels += `<text x="${xm}" y="100" class="${cls}">${s.k === 'ack' ? 'A' : v}</text>`;
    }
  });
  // byte brackets
  let i = 0;
  msgs.forEach((m, mi) => {
    i += 1; // START
    const group = (n, text, cls) => { const xa = x0 + i * CW, xb = x0 + (i + n) * CW; marks += `<path d="M${xa + 1} 6 L${xa + 1} 2 L${xb - 1} 2 L${xb - 1} 6" class="br ${cls}"/><text x="${(xa + xb) / 2}" y="-2" class="bl ${cls}">${text}</text>`; i += n; };
    group(9, `address ${hex(m.addr)} + write`, 'ad');
    m.bytes.forEach((b) => group(9, hex(b.v), 'dt'));
    i += 1; // STOP
  });
  const ph = play >= 0 ? `<rect x="${x0 + play * CW}" y="8" width="${CW}" height="76" class="ph"/>` : '';
  return `<svg class="i2c" width="${W}" height="${H + 14}" viewBox="0 -14 ${W} ${H + 14}">
    <text x="4" y="${(ySCLh + ySCLl) / 2 + 4}" class="wl scl">SCL</text><text x="4" y="${(ySDAh + ySDAl) / 2 + 4}" class="wl sda">SDA</text>
    ${ph}<path d="${scl}" class="w scl"/><path d="${sda}" class="w sda"/>${marks}${labels}</svg>`;
}
export const STRIP_CW = CW;
export const STRIP_X0 = 52;
