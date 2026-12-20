// Side level (Peripherals > USART): USART1 sending one byte on PA9 at 115,200 baud, 8N1.
// Registers and the baud-rate formula: Standard (RM0008 section 27). Slowed down to be watched.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, liveBox, tube, framePad } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CHARS = [[0x41, "'A'"], [0x55, "'U'"], [0x0A, "'\\n'"], [0x33, "'3'"]];

export function buildUsart(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.usUI || (state.usUI = { c: 0, t: -1 });
  let ui = null;
  const base = block(58, 0.2, 24, '#0f1828', '', ''); base.position.set(2, -0.1, 0); group.add(base);
  framePad(group, -27, 37, 12, 25); // keep the model clear of the register watch and the oscilloscope
  const put = (m, x, z, h, opts) => { m.position.set(x, h / 2, z); add(m, opts); return m; };

  const core = put(block(7, 0.8, 4, '#b7793a', 'Core', 'STR to USART1_DR'), -23, -4, 0.8, { id: 'core', info: 'us', extra: 'core', name: 'Core', drill: 'core' });
  const dr = put(liveBox(7, 0.8, 4, '#1d3557', { ppu: 56 }), -13, -4, 0.8, { id: 'dr', info: 'us', extra: 'dr', name: 'USART1_DR (TDR)' });
  // shift register: 10 cells (start, d0..d7, stop), the cell on the right leaves first
  const cells = [];
  const cellG = new THREE.Group();
  for (let i = 0; i < 10; i++) { const m = liveBox(2.2, 0.6, 3, '#243247', { ppu: 60 }); m.position.set(-5 + i * 2.4, 0.3, -4); cellG.add(m); cells.push(m); }
  add(cellG, { id: 'shift', info: 'us', extra: 'shift', name: 'Shift register', labelAnchor: V(-5, 0.6, -5.5) });
  const brr = put(liveBox(9, 0.8, 4, '#4b6584', { ppu: 56 }), -13, 5, 0.8, { id: 'brr', info: 'us', extra: 'brr', name: 'Baud-rate generator (BRR)' });
  const pin = put(liveBox(5, 1.2, 4, '#9ca3af', { ppu: 60 }), 23, -4, 1.2, { id: 'pin', info: 'us', extra: 'pin', name: 'PA9 (TX)' });
  const sr = put(liveBox(9, 0.8, 4, '#2f4f3f', { ppu: 56 }), 5, 5, 0.8, { id: 'sr', info: 'us', extra: 'sr', name: 'USART1_SR flags' });
  const W = (pts) => group.add(tube(pts.map(([x, z]) => V(x, 0.8, z)), 0.14, 0x475569));
  W([[-19.5, -4], [-16.5, -4]]); W([[-9.5, -4], [-6.2, -4]]); W([[17.3, -4], [20.5, -4]]); W([[-8.5, 5], [-3, 5], [-3, -2.5]]);

  const ch = () => CHARS[S.c];
  const frame = () => { const b = ch()[0]; return [0, ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (b >> i) & 1), 1]; };
  const LBL = ['start', 'd0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'stop'];
  const draw = () => {
    const f = frame(), sent = S.t < 0 ? -1 : Math.floor(S.t);
    // after k bits have left, the frame has moved k cells to the right
    cells.forEach((c, i) => {
      // cell 9 (rightmost) holds the next bit to leave; cell i holds frame bit sent + (9 - i)
      const b = S.t < 0 ? null : (sent + (9 - i) <= 9 ? sent + (9 - i) : null);
      if (b === null || b > 9) c.userData.text(['', '·'], '#475569');
      else c.userData.text([LBL[b], String(f[b])], f[b] ? '#fde68a' : '#93c5fd');
    });
    dr.userData.text(['USART1_DR', `0x${ch()[0].toString(16).toUpperCase().padStart(2, '0')} ${ch()[1]}`, S.t < 0 ? 'waiting' : 'moved to shift reg.'], '#bfdbfe');
    brr.userData.text(['BRR = 0x271', '72 MHz ÷ (16 × 39.0625)', '= 115,200 baud exactly'], '#e2e8f0');
    const level = S.t < 0 || sent > 9 ? 1 : f[Math.min(9, sent)];
    pin.userData.text(['PA9 TX', level ? '3.3 V (1)' : '0 V (0)'], '#0f172a');
    const txe = S.t < 0 || S.t >= 0.2 ? 1 : 0, tc = S.t < 0 || sent > 9 ? 1 : 0;
    sr.userData.text(['USART1_SR', `TXE = ${txe}   TC = ${tc}`, txe && !tc ? 'DR free: next byte may be written' : tc ? 'transmission complete' : 'DR full'], '#bbf7d0');
    ui?.watch.set({ USART1_SR: (txe << 7) | (tc << 6), USART1_DR: ch()[0] });
  };
  const scope = () => {
    const f = frame(), lev = [1, 1, 1, ...f.flatMap((b) => [b, b, b, b]), 1, 1, 1];
    ui?.scope.show({ title: `${ch()[1]} = 0x${ch()[0].toString(16).toUpperCase().padStart(2, '0')} = ${ch()[0].toString(2).padStart(8, '0')}b, sent least significant bit first`, unit: '8.68 µs per bit', grid: 4,
      channels: [{ name: 'PA9 TX', color: '#22d3ee', levels: lev, hi: '3.3 V' }], marks: [{ from: 3, to: 7, label: 'start' }, ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ from: 7 + i * 4, to: 11 + i * 4, label: `d${i}`, color: 'rgba(34,211,238,.06)' })), { from: 39, to: 43, label: 'stop' }] });
  };
  let acc = 0;
  const update = (dt, viewer) => {
    if (S.t < 0) return false;
    acc += dt; if (acc < 0.5) return true; acc = 0;
    S.t += 1; draw(); viewer.invalidate();
    if (S.t > 10) { S.t = -1; draw(); ui?.caption(-1, -1, `Done: 10 bits in 86.8 µs at 115,200 baud. TC = 1. A terminal on your laptop now shows ${ch()[1]}.`, 'Standard'); }
    return true;
  };
  const rows = () => [
    { name: 'USART1_CR1', addr: '0x4001_380C', value: 0x200C, width: 32, fields: [['UE', 13], ['M', 12], ['PCE', 10], ['TE', 3], ['RE', 2]] },
    { name: 'USART1_BRR', addr: '0x4001_3808', value: 0x271, width: 16, note: 'mantissa 39 (0x27), fraction 1/16' },
    { name: 'USART1_SR', addr: '0x4001_3800', value: 0xC0, width: 32, fields: [['TXE', 7], ['TC', 6], ['RXNE', 5]] },
    { name: 'USART1_DR', addr: '0x4001_3804', value: ch()[0], width: 16 },
  ];
  const act = (id, u) => {
    ui = u;
    if (id === 'send') { S.t = 0; acc = 0; draw(); scope(); u.caption(-1, -1, `STR writes ${ch()[1]} into USART1_DR. The hardware copies it into the shift register at once (TXE returns to 1: the next byte may already be written), adds a start bit (0) and a stop bit (1), and shifts the ten bits out, least significant first, one every 1 / 115,200 s = 8.68 µs.`, 'Standard'); }
    if (id === 'char') { S.c = (S.c + 1) % CHARS.length; S.t = -1; draw(); scope(); }
  };
  const init = (u) => { ui = u; u.watch.show(rows(), 'USART1 registers'); draw(); scope(); };
  return { key: 'usart', group, parts, frameScale: 0.8, viewDir: V(0, 1, 0.6), initialExplode: 0, act, init, update, stop: () => { S.t = -1; } };
}

const UT = {
  core: ['The core', 'writes one byte', 'Serial.write(\'A\') ends in a store to USART1_DR at 0x4001_3804.', 'After that store the core is free; the USART sends on its own.'],
  dr: ['Data register', 'USART1_DR, 0x4001_3804', 'Writing it fills the transmit data register (TDR); reading it gives the last received byte.', 'A one-byte buffer: while one byte is being shifted out, the next can wait here.'],
  shift: ['Shift register', '10 bits: start, 8 data, stop', 'Moves the frame one bit to the right every bit time; the rightmost bit drives the TX pin.', 'Turns a parallel byte into a serial stream on one wire.'],
  brr: ['Baud-rate generator', 'USART1_BRR', 'Divides the 72 MHz PCLK2 by 16 × USARTDIV. For 115,200 baud: USARTDIV = 72,000,000 / (16 × 115,200) = 39.0625 = 39 + 1/16, so BRR = 0x271 and the rate is exact.', 'Your Uno at 16 MHz cannot hit 115,200 exactly: 117,647 baud, 2.1 % fast. The fractional divider here does better.'],
  pin: ['PA9 as USART1_TX', 'alternate-function push-pull', 'Idle level is 1 (3.3 V). A start bit is a 0, so the receiver sees the falling edge and samples each following bit in its middle.', 'PA9 and PA10 are five-volt tolerant: a 5 V USB-serial adapter\'s TX will not harm PA10, though its RX may not read 3.3 V reliably.'],
  sr: ['Status register', 'USART1_SR', 'TXE: the data register is empty (write the next byte). TC: the last stop bit has left the pin. RXNE: a byte has arrived.', 'Polling TXE, or letting it raise an interrupt or DMA request, is how bytes are streamed.'],
};

export const USARTINFO = {
  levelInfo(level) {
    if (level !== 'usart') return null;
    return {
      title: 'USART1: one byte on the wire', subtitle: '115,200 baud, 8 data bits, no parity, 1 stop bit (8N1)', badge: 'Standard',
      what: 'A universal synchronous/asynchronous receiver-transmitter. It frames each byte with a start and a stop bit and shifts it out on TX (PA9) at a rate both ends agree on; the receiver on RX (PA10) does the reverse.',
      why: 'Two wires and an agreed speed are all it needs: the simplest way for two chips, or a chip and your laptop, to talk. The STM32 bootloader uses USART1.',
      deeper: ['Press "Send" and watch the ten bits leave right to left; the oscilloscope shows the frame.', '"Next character" tries others: \'U\' = 0x55 = 01010101 makes a perfect square wave, handy for checking baud rates.', 'On Fedora: sudo dnf install picocom, then picocom -b 115200 /dev/ttyUSB0 to see what a USB-serial adapter on PA9 receives.'],
      facts: [['USARTs', '3 (USART1 on APB2)'], ['Max rate', '4.5 Mbit/s (USART1)'], ['Bit time at 115,200', '8.68 µs'], ['Frame', '10 bits = 86.8 µs']],
      actions: [['send', '▸ Send'], ['char', '⇄ Next character']],
      space: 'Long serial lines in a spacecraft are usually RS-422 or RS-485 (the same UART frames, sent as a difference between two wires) because a differential signal rejects the noise picked up from power systems. A parity bit, or better a CRC per packet, catches flipped bits.',
      noScale: true,
    };
  },
  PARTS: { us: (s, id) => { const T = UT[id]; return { title: T[0], subtitle: T[1], badge: 'Standard', what: T[2], why: T[3] }; } },
};
