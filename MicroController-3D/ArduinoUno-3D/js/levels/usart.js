// Peripheral level: USART0, the Serial port. Baud generator, transmit buffer and shift register, the TX leg
// (to the 16U2), and the receive side. Serial.begin(115200) settings and frame timing Standard
// (ArduinoCore-avr HardwareSerial.cpp; datasheet "USART0"). Layout Illustrative.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm } from './kit.js';
import { liveBox } from './core.js';
import { uartLevels } from './usb16u2.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BYTE = 0x48; // 'H'

export function buildUsart(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.usUI || (state.usUI = { step: 0 });
  S.step = 0;
  const base = block(44, 0.2, 22, '#0f1828', '', ''); base.position.set(0, -0.1, 0); group.add(base);
  const tops = {};
  const B = (id, x, z, w, d, c, t, sub) => { const m = block(w, 1, d, c, t, sub); m.position.set(x, 0.5, z); tops[id] = m.userData.topMat; add(m, { id, info: 'upart', extra: id, name: t, label: false }); return m; };
  B('clk', -18, -6.5, 5, 3, '#475569', '16 MHz', 'clock');
  B('ubrr', -11, -6.5, 7, 3, '#0f766e', 'UBRR0 = 16', 'baud generator ÷ 17 · U2X0');
  B('core', -18, 1.5, 5, 4, '#b7793a', 'Core', 'Serial.write()');
  const udr = liveBox(7, 1, 4, '#155e75', { ppu: 60 }); udr.position.set(-9, 0.5, 1.5);
  add(udr, { id: 'udr', info: 'upart', extra: 'udr', name: 'UDR0 transmit buffer', labelAnchor: V(-3.5, 0.5, -2) });
  const shift = liveBox(11, 1, 4, '#0e7490', { ppu: 60 }); shift.position.set(2.5, 0.5, 1.5);
  add(shift, { id: 'shift', info: 'upart', extra: 'shift', name: 'Transmit shift register', labelAnchor: V(-5.5, 0.5, -2) });
  const tx = liveBox(4, 1, 4, '#9ca3af', { ppu: 60 }); tx.position.set(12, 0.5, 1.5);
  add(tx, { id: 'tx', info: 'upart', extra: 'tx', name: 'Pin 1: TXD (PD1)', labelAnchor: V(2, 0.5, -2) });
  B('u2', 19, 1.5, 4, 8, '#1f2937', '16U2', 'to USB');
  B('rx', 12, 7.5, 4, 3, '#9ca3af', 'Pin 0', 'RXD (PD0)');
  B('rxs', 2.5, 7.5, 11, 3, '#0e7490', 'Receive shift register', 'samples each bit 8 times (U2X)');
  B('rxb', -9, 7.5, 7, 3, '#155e75', 'UDR0 (receive)', '2-byte FIFO');
  const g = new THREE.Group();
  for (const p of [[[-15.5, -6.5], [-14.5, -6.5]], [[-7.5, -6.5], [2.5, -6.5], [2.5, -0.5]], [[-15.5, 1.5], [-12.5, 1.5]], [[-5.5, 1.5], [-3, 1.5]], [[8, 1.5], [10, 1.5]], [[14, 1.5], [17, 1.5]], [[17, 6.5], [14, 7.5]], [[10, 7.5], [8, 7.5]], [[-3, 7.5], [-5.5, 7.5]]]) g.add(tube(p.map(([x, z]) => V(x, 1.1, z)), 0.14, 0x22d3ee, 0x0a4050));
  group.add(g);
  const sw = new Swarm(group, 0xffffff, 8, 0.35);

  const bitsOf = (v) => v.toString(2).padStart(8, '0');
  function paint(st) {
    udr.userData.text(['UDR0 (0xC6)', st.udr === null ? 'empty' : `0x${st.udr.toString(16).toUpperCase()} '${String.fromCharCode(st.udr)}'`]);
    shift.userData.text(['shift register: stop · data (LSB first) · start', st.sh ?? 'idle']);
    tx.userData.text(['TX', st.line ? '5 V' : '0 V'], st.line ? '#facc15' : '#fff');
  }
  const frame = `1 ${bitsOf(BYTE)} 0`;
  const STEPS = [null,
    ['Serial.write(\'H\')', 'HardwareSerial puts the byte into its 64-byte software ring buffer and, if UDR0 is free (flag UDRE0 = 1), writes it straight into UDR0. The core returns to your program at once.', { udr: BYTE, sh: null, line: 1, ucsra: 0x02 }, ['core', 'udr']],
    ['Into the shift register', 'In the next clock the hardware moves the byte into the transmit shift register and adds the frame: a start bit 0 in front, a stop bit 1 behind. UDRE0 = 1 again, so the next byte may be written already, while this one is still going out.', { udr: null, sh: frame, line: 1, ucsra: 0x22 }, ['shift']],
    ['The baud clock', 'Serial.begin(115200) set U2X0 = 1 and UBRR0 = (16,000,000 / 4 / 115,200 − 1) / 2 = 16 (integer arithmetic). Each bit then lasts 8 × (16 + 1) = 136 clock cycles: 117,647 bits per second, 2.1 % faster than 115,200. The receiver tolerates a few percent.', { udr: null, sh: frame, line: 1, ucsra: 0x22 }, ['clk', 'ubrr']],
    ['Out on the TX leg', 'Every 136 cycles one bit leaves on TXD, least significant bit first: start 0, then 0 0 0 1 0 0 1 0 (0x48 = "H" read backwards), then stop 1. Ten bits for one byte, 85 µs. The 16U2 receives them, turns them into a USB packet, and flashes the TX LED.', { udr: null, sh: '→ on the line', line: 0, ucsra: 0x22 }, ['shift', 'tx', 'u2']],
    ['Done', 'The stop bit has left; the line rests at 1 (idle high). TXC0 = 1 says "transmit complete". The 64-byte buffer is why Serial.print() returns quickly, until you print more than 64 bytes faster than 11,764 bytes a second can drain: then it waits.', { udr: null, sh: null, line: 1, ucsra: 0x62 }, ['tx']],
  ];
  const act = (id, ui) => {
    if (id !== 'send') return;
    S.step = (S.step + 1) % STEPS.length;
    Object.values(tops).forEach((t) => t.emissive.setHex(0));
    [udr, shift, tx].forEach((m) => m.userData.topMat.emissive.setHex(0));
    if (!S.step) { ui.caption(0); paint({ udr: null, sh: null, line: 1 }); ui.watch.hide(); ui.scope.hide(); return; }
    const [n, t, st, hi] = STEPS[S.step];
    paint(st);
    for (const k of hi) (tops[k] || { udr, shift, tx }[k].userData.topMat).emissive.setHex(0x23331a);
    if (S.step === 1) sw.start([V(-15.5, 1.6, 1.5), V(-9, 1.6, 1.5)], 0.6);
    if (S.step === 2) sw.start([V(-5.5, 1.6, 1.5), V(2.5, 1.6, 1.5)], 0.6);
    if (S.step === 4) sw.start([V(8, 1.6, 1.5), V(17, 1.6, 1.5)], 1.0, true);
    ui.caption(S.step, STEPS.length - 1, `${n}. ${t}`, 'Standard');
    ui.watch.show([
      { name: 'UDR0', addr: '0xC6', value: st.udr ?? 0, note: st.udr === null ? 'empty' : 'waiting to be sent' },
      { name: 'UCSR0A', addr: '0xC0', value: st.ucsra, bits: ['RXC0', 'TXC0', 'UDRE0', 'FE0', 'DOR0', 'UPE0', 'U2X0', 'MPCM0'] },
      { name: 'UBRR0', addr: '0xC5:C4', width: 16, value: 16, note: '16 MHz / (8 × 17) = 117,647 baud' },
    ], 'Register watch · USART0');
    if (S.step >= 4) ui.scope.show({ title: 'TXD of the 328P · 0x48 "H"', unit: '8.5 µs per bit (117,647 baud)', channels: [{ name: 'TXD', color: '#22d3ee', levels: uartLevels(BYTE), hi: '5 V' }], marks: [{ from: 4, to: 6, label: 'start' }, { from: 6, to: 22, label: 'data 0 0 0 1 0 0 1 0 (LSB first)', color: 'rgba(34,211,238,.08)' }, { from: 22, to: 24, label: 'stop' }] });
    else ui.scope.hide();
  };
  const update = (dt, viewer) => { const m = sw.update(dt); if (m) viewer.invalidate(); return m; };
  const init = () => paint({ udr: null, sh: null, line: 1 });
  return { key: 'usart', group, parts, frameScale: 0.8, viewDir: V(0, 1, 0.8), initialExplode: 0, update, act, init, stop: () => sw.stop() };
}

export const USARTINFO = {
  levelInfo(level) {
    if (level !== 'usart') return null;
    return {
      title: 'USART0: the Serial port', subtitle: '115,200 baud as Serial.begin sets it · layout Illustrative', badge: 'Standard', noScale: true,
      what: 'A Universal Synchronous/Asynchronous Receiver-Transmitter. To send, it takes a byte from UDR0 into a shift register and pushes it out one bit at a time on TXD, framed by a start and a stop bit, at a rate set by UBRR0. To receive, it samples RXD, finds the start bit, and assembles the byte in UDR0.',
      why: '"Asynchronous" means no clock wire: both ends agree on the rate in advance and resynchronise on every start bit. Two wires (plus ground) are enough to talk to your laptop, through the 16U2.',
      deeper: ['Press "Send one byte" and follow \'H\' from Serial.write() to the TX leg, with its waveform on the oscilloscope.', 'Your laptop never sees this waveform directly: the 16U2 converts it into USB packets (see the 16U2 level).', 'At 9600 baud UBRR0 = 207 and the error is only 0.16 %; at 115,200 it is 2.1 %, still within tolerance.', 'Receiving uses an interrupt (USART_RX) that moves each byte into a 64-byte buffer for Serial.read().'],
      facts: [['UBRR0 at 115,200', '16 (U2X0 = 1)'], ['Real rate', '117,647 baud (+2.1 %)'], ['Frame', '1 start, 8 data, 1 stop (8N1)'], ['One byte', '10 bits = 85 µs'], ['Software buffers', '64 B transmit, 64 B receive']],
      html: '<div class="try"><b>Try it on your board</b><br>Upload a sketch that prints, then on Fedora run <code>stty -F /dev/ttyACM0 115200 raw; cat /dev/ttyACM0</code>. Opening the port resets the board (DTR): you will see setup()\'s output from the start.</div>',
      actions: [['send', '✉ Send one byte, \'H\' (5 steps)']],
      space: 'Spacecraft buses use the same idea with more protection: a parity bit or a CRC per frame, and standards such as RS-422 or SpaceWire that use differential pairs to resist interference. A flipped bit in a command could otherwise be obeyed.',
    };
  },
  PARTS: {
    upart: (s, id) => {
      const T = {
        clk: ['Clock', '16 MHz', 'The baud generator divides it.', 'The bit timing comes from the crystal-accurate clock.'],
        ubrr: ['UBRR0 and the baud generator', '0xC4–0xC5', 'A down-counter reloaded with UBRR0; with U2X0 = 1 a bit lasts 8 × (UBRR0 + 1) cycles.', 'One register sets the speed for both directions.'],
        core: ['Core', 'running Serial.write()', 'Writes the byte to UDR0 when UDRE0 says it is free, or to the software buffer otherwise.', 'The core does not wait for the bits to go out.'],
        udr: ['UDR0 (transmit)', '0xC6', 'A one-byte holding register in front of the shift register.', 'Lets the next byte be written while the current one is still shifting out.'],
        shift: ['Transmit shift register', '10 bits with the frame', 'Each baud tick moves it one place; the bit falling out of the end is the TX line.', 'Turns parallel bits into a time sequence.'],
        tx: ['Pin 1: TXD (PD1)', 'to the 16U2 through a 1 kΩ resistor', 'While the transmitter is enabled (TXEN0), the USART drives this leg instead of PORTD.', 'Idle high; a falling edge marks a start bit.'],
        u2: ['ATmega16U2', 'the USB bridge', 'Receives the bits and forwards them over USB to /dev/ttyACM0.', 'See the 16U2 level.'],
        rx: ['Pin 0: RXD (PD0)', 'from the 16U2', 'Data from your laptop arrives here, also during uploads.', 'Pins 0 and 1 are busy whenever the USB serial is used.'],
        rxs: ['Receive shift register', 'with a majority vote', 'Samples the middle of each bit three times and takes the majority, which rejects short noise spikes.', 'Asynchronous reception must find the middle of each bit on its own.'],
        rxb: ['UDR0 (receive)', 'two-level FIFO', 'Holds received bytes until the core reads them; RXC0 = 1 says one is waiting.', 'A small cushion before the interrupt handler copies it out.'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: 'Standard', what: T[2], why: T[3] };
    },
  },
};
