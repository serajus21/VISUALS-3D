// One byte, twice: as a full-speed USB packet on D+ and D−, and as UART on the Uno's serial line.
// Standard: USB 2.0 §7.1.7 to §7.1.13 (J/K states, NRZI, bit stuffing, SYNC, EOP), §8.3 (PIDs, CRC16).
// Standard: UART 8N1 (start bit 0, 8 data bits least significant first, stop bit 1), 115 200 bit/s
// for the Uno's bootloader.

export const PID_DATA0 = 0xc3;   // 0011 with its complement 1100 in the upper half

// CRC-16 as USB uses it: polynomial x^16 + x^15 + x^2 + 1 (0x8005), seeded with all ones, bits taken
// least significant first, result inverted and sent least significant bit first. In the reflected form
// below that is the well-known "CRC-16/USB"; its check value for the ASCII string "123456789" is 0xB4C8.
export function crc16usb(bytes) {
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = (crc & 1) ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
  }
  return (crc ^ 0xffff) & 0xffff;
}

const lsbBits = (byte) => Array.from({ length: 8 }, (_, i) => (byte >> i) & 1);

// A DATA0 packet carrying `data` bytes. Returns one entry per bit time on the wire:
// { lvl: 'J' | 'K' | 'SE0', bit: 0 | 1 | null, field: 'sy' | 'pid' | 'dt' | 'crc' | 'st' | 'eop' | 'idle', label }
export function usbPacket(data) {
  const crc = crc16usb(data);
  const fields = [];
  const push = (bits, field, labels) => bits.forEach((b, i) => fields.push({ b, field, label: labels ? labels[i] : String(b) }));
  push([0, 0, 0, 0, 0, 0, 0, 1], 'sy');
  push(lsbBits(PID_DATA0), 'pid');
  data.forEach((d) => push(lsbBits(d), 'dt'));
  push(lsbBits(crc & 0xff), 'crc'); push(lsbBits(crc >> 8), 'crc');

  // bit stuffing: after six 1s in a row, insert a 0 (the receiver removes it)
  const stuffed = []; let ones = 0;
  for (const f of fields) {
    stuffed.push(f);
    ones = f.b ? ones + 1 : 0;
    if (ones === 6) { stuffed.push({ b: 0, field: 'st', label: 'stuff' }); ones = 0; }
  }
  // NRZI: a 0 is sent as a change of line state, a 1 as no change. The line idles in J.
  const out = [{ lvl: 'J', bit: null, field: 'idle', label: 'idle' }, { lvl: 'J', bit: null, field: 'idle', label: '' }];
  let st = 'J';
  for (const f of stuffed) {
    if (f.b === 0) st = st === 'J' ? 'K' : 'J';
    out.push({ lvl: st, bit: f.b, field: f.field, label: f.label });
  }
  out.push({ lvl: 'SE0', bit: null, field: 'eop', label: 'EOP' }, { lvl: 'SE0', bit: null, field: 'eop', label: 'EOP' }, { lvl: 'J', bit: null, field: 'eop', label: 'J' });
  out.push({ lvl: 'J', bit: null, field: 'idle', label: '' });
  return { bits: out, crc, stuffCount: stuffed.length - fields.length };
}

// UART 8N1 frame of one byte: idle high, start bit, data LSB first, stop bit.
export function uartFrame(byte) {
  const out = [{ v: 1, field: 'idle', label: 'idle' }, { v: 0, field: 'sy', label: 'start' }];
  lsbBits(byte).forEach((b, i) => out.push({ v: b, field: 'dt', label: `b${i}` }));
  out.push({ v: 1, field: 'crc', label: 'stop' }, { v: 1, field: 'idle', label: 'idle' });
  return out;
}

export const hex = (v, n = 2) => `0x${v.toString(16).toUpperCase().padStart(n, '0')}`;

// SVG of both lines. `upto` = how many USB bit times have been "sent" so far (for the animation);
// the UART frame starts when the USB packet is finished.
export const STRIP = { cw: 22, x0: 92 };
export function signalSvg(pkt, uart, uptoUsb, uptoUart, opts = {}) {
  const { cw, x0 } = STRIP;
  const n = pkt.bits.length;
  const W = x0 + n * cw + 20;
  const yHi = 26, yLo = 52, yHi2 = 66, yLo2 = 92;          // D+ high/low, D− high/low
  const uy = 150, uHi = 128, uLo = 152;                     // UART
  const uw = (n * cw) / uart.length;
  let dp = '', dm = '', lab = '', top = '', tx = '', ulab = '';
  pkt.bits.forEach((s, i) => {
    if (i >= uptoUsb) return;
    const x = x0 + i * cw;
    const p = s.lvl === 'J' ? yHi : yLo, m = s.lvl === 'K' ? yHi2 : yLo2;
    dp += `${i ? 'L' : 'M'}${x} ${p} L${x + cw} ${p} `;
    dm += `${i ? 'L' : 'M'}${x} ${m} L${x + cw} ${m} `;
    lab += `<text x="${x + cw / 2}" y="110" class="${s.field === 'idle' ? '' : s.field}">${s.label}</text>`;
    top += `<text x="${x + cw / 2}" y="14" style="fill:#475569">${s.lvl === 'SE0' ? 'SE0' : s.lvl}</text>`;
  });
  uart.forEach((s, i) => {
    if (i >= uptoUart) return;
    const x = x0 + i * uw, y = s.v ? uHi : uLo;
    tx += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y} L${(x + uw).toFixed(1)} ${y} `;
    ulab += `<text x="${(x + uw / 2).toFixed(1)}" y="170" class="${s.field === 'idle' ? '' : s.field === 'crc' ? 'crc' : s.field}">${s.label}${s.field === 'dt' ? `=${s.v}` : ''}</text>`;
  });
  const cur = uptoUsb > 0 && uptoUsb < n ? `<rect class="ph" x="${x0 + (uptoUsb - 1) * cw}" y="18" width="${cw}" height="96" rx="3"/>` : '';
  return { w: W, html: `<svg class="sig" width="${W}" height="178" viewBox="0 0 ${W} 178">
    <text x="6" y="${yHi + 12}" class="wl" style="fill:#22c55e">D+</text>
    <text x="6" y="${yHi2 + 12}" class="wl" style="fill:#f1f5f9">D−</text>
    <text x="6" y="${uHi + 14}" class="wl" style="fill:#f59e0b">UART TX</text>
    <text x="6" y="${uHi + 26}" style="text-anchor:start;font-size:9px">16U2 → 328P</text>
    ${cur}${top}
    <path class="w dp" d="${dp}"/><path class="w dm" d="${dm}"/>
    ${lab}
    <line x1="${x0}" y1="118" x2="${W - 10}" y2="118" stroke="#1e293b"/>
    <path class="w tx" d="${tx}"/>${ulab}
    ${opts.silent ? `<text x="${x0 + 260}" y="66" style="fill:#fca5a5;font-size:13px;text-anchor:start">No D+ and D− wires in this cable: nothing to see, and the laptop never finds the Uno.</text>` : ''}
  </svg>` };
}
