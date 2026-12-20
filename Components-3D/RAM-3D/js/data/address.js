// How a physical address in the 8 GB module is split up. Illustrative: real memory
// controllers mix (XOR) higher bits into the bank bits to spread traffic across banks, and
// the exact scheme is the CPU maker's choice. The field sizes are fixed by the DDR4 parts.
//
//   bits  2..0   byte within one 8-byte transfer   (which chip, which byte lane)
//   bits  5..3   beat within the burst of 8        (column address A2..A0)
//   bits 12..6   column group                      (column address A9..A3)
//   next 1 or 2  bank group                        (BG)
//   next 2       bank within the group             (BA)
//   the rest     row                               (17 bits for Build A, 16 for Build B)

export function splitAddress(addr, b) {
  const bgBits = Math.log2(b.bankGroups);
  const a = BigInt(addr);
  const take = (lo, n) => Number((a >> BigInt(lo)) & ((1n << BigInt(n)) - 1n));
  const byte = take(0, 3);
  const beat = take(3, 3);
  const colHi = take(6, 7);
  const bg = take(13, bgBits);
  const ba = take(13 + bgBits, 2);
  const row = take(15 + bgBits, b.rowBits);
  const bytesPerChip = b.width / 8;
  const chip = Math.floor(byte / bytesPerChip);
  return {
    byte, beat, colHi, column: (colHi << 3) | beat, bg, ba, row, chip,
    laneInChip: byte % bytesPerChip,
    fields: [
      { name: 'Row', bits: b.rowBits, value: row, color: '#fbbf24' },
      { name: 'Bank', bits: 2, value: ba, color: '#f472b6' },
      { name: 'Bank group', bits: bgBits, value: bg, color: '#a78bfa' },
      { name: 'Column A9–A3', bits: 7, value: colHi, color: '#7dd3fc' },
      { name: 'Beat (A2–A0)', bits: 3, value: beat, color: '#34d399' },
      { name: 'Byte', bits: 3, value: byte, color: '#e2e8f0' },
    ],
  };
}

export const ADDRESS_BITS = 33; // 8 GB = 2^33 bytes

export function randomAddress() {
  // a random 64-byte-aligned address is typical of a cache-line fill; keep the byte random too
  const hi = Math.floor(Math.random() * 2 ** 21), lo = Math.floor(Math.random() * 2 ** 12);
  return (BigInt(hi) << 12n) | BigInt(lo);
}

export const hex = (a) => '0x' + BigInt(a).toString(16).toUpperCase().padStart(9, '0');
