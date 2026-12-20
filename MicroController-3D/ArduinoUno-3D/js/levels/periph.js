// Level 3c: the peripherals of the ATmega328P, as one map around the 8-bit data bus. Each block that has
// its own level (GPIO, timers, USART, ADC) opens with a double-click; SPI is shown here with its own act.
// Which peripherals exist and what they do: Standard (datasheet block diagram). Layout: Illustrative.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm } from './kit.js';
import { liveBox } from './core.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const h2 = (v) => '0x' + (v & 0xff).toString(16).toUpperCase().padStart(2, '0');

const BLOCKS = [
  { id: 'gpio', x: -15, z: -6, w: 8, d: 5, c: '#2563eb', t: 'I/O ports', s: 'B · C · D: 23 legs', drill: 'gpio' },
  { id: 'timer', x: -5, z: -6, w: 8, d: 5, c: '#7c3aed', t: 'Timers', s: 'T0 · T1 (16-bit) · T2', drill: 'timer' },
  { id: 'usart', x: 5, z: -6, w: 8, d: 5, c: '#0e9f9a', t: 'USART0', s: 'Serial: pins 0 and 1', drill: 'usart' },
  { id: 'adc', x: 15, z: -6, w: 8, d: 5, c: '#16a34a', t: 'ADC', s: '10 bit · 6 channels (DIP)', drill: 'adc' },
  { id: 'spi', x: -15, z: 6, w: 8, d: 5, c: '#b45309', t: 'SPI', s: 'pins 10–13 · ICSP' },
  { id: 'twi', x: -5, z: 6, w: 8, d: 5, c: '#a16207', t: 'TWI (I²C)', s: 'A4 SDA · A5 SCL' },
  { id: 'irq', x: 5, z: 6, w: 8, d: 5, c: '#be123c', t: 'Interrupts', s: '26 vectors · INT0/1 · PCINT' },
  { id: 'wdt', x: 15, z: 6, w: 8, d: 5, c: '#475569', t: 'Watchdog', s: '128 kHz oscillator · reset' },
];

export function buildPeriph(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.perUI || (state.perUI = {});
  S.spi = 0;
  const base = block(44, 0.2, 24, '#0f1828', '', ''); base.position.set(0, -0.1, 0); group.add(base);

  const core = block(18, 1.0, 2.6, '#b7793a', 'AVR core', 'reads and writes every block through its I/O registers');
  core.position.set(0, 0.5, 0);
  add(core, { id: 'core', info: 'pblk', extra: 'core', name: 'AVR core', drill: 'core', label: false });
  const bus = new THREE.Group();
  bus.add(tube([V(-21, 1.1, 0), V(21, 1.1, 0)], 0.25, 0x22d3ee, 0x0a4050));
  for (const b of BLOCKS) bus.add(tube([V(b.x, 1.1, b.z + (b.z < 0 ? b.d / 2 : -b.d / 2)), V(b.x, 1.1, 0)], 0.14, 0x22d3ee, 0x0a4050));
  add(bus, { id: 'bus', info: 'pblk', extra: 'bus', name: '8-bit data bus', labelAnchor: V(-20, 1.1, 0) });
  const tops = {};
  for (const b of BLOCKS) {
    const m = block(b.w, 1.2, b.d, b.c, b.t, b.s);
    m.position.set(b.x, 0.6, b.z);
    tops[b.id] = m.userData.topMat;
    add(m, { id: b.id, info: 'pblk', extra: b.id, name: b.t, drill: b.drill, label: false, explode: V(0, 1.5, b.z < 0 ? -2 : 2) });
  }
  const sw = new Swarm(group, 0xa5f3fc, 10, 0.35);
  sw.start([V(-20, 1.6, 0), V(20, 1.6, 0)], 2.4, true);

  // ---------- SPI act: two shift registers in a ring (master in the 328P, slave outside) ----------
  const spiG = new THREE.Group(); spiG.visible = false; group.add(spiG);
  const regM = liveBox(8, 0.6, 1.6, '#78350f', { ppu: 70 }); regM.position.set(-15, 1.6, 10.2); spiG.add(regM);
  const regS = liveBox(8, 0.6, 1.6, '#334155', { ppu: 70 }); regS.position.set(-3, 1.6, 10.2); spiG.add(regS);
  const bits = (v) => v.toString(2).padStart(8, '0').split('').join(' ');
  const MASTER = 0xa5, SLAVE = 0x3c;
  function drawSpi(k) {
    const m = ((MASTER << k) | (SLAVE >> (8 - k))) & 0xff, sl = ((SLAVE << k) | (MASTER >> (8 - k))) & 0xff;
    regM.userData.text(['SPDR of the 328P (master)', bits(m)]); regS.userData.text(['slave shift register', bits(sl)]);
    return [m, sl];
  }
  const update = (dt, viewer) => { const m = sw.update(dt); if (m) viewer.invalidate(); return m; };
  const act = (id, ui) => {
    if (id !== 'spi') return;
    S.spi = (S.spi + 1) % 10;
    if (!S.spi) { spiG.visible = false; ui.caption(0); ui.scope.hide(); ui.watch.hide(); tops.spi.emissive.setHex(0); return; }
    spiG.visible = true; tops.spi.emissive.setHex(0x3a2a00);
    const k = S.spi - 1; // bits already shifted
    const [m] = drawSpi(Math.min(8, k));
    const sck = [], mosi = [], miso = [];
    for (let i = 0; i < 8; i++) { const on = i < k; sck.push(0, on ? 1 : 0); mosi.push((MASTER >> (7 - i)) & 1, (MASTER >> (7 - i)) & 1); miso.push((SLAVE >> (7 - i)) & 1, (SLAVE >> (7 - i)) & 1); }
    ui.scope.show({ title: 'SPI mode 0 · MSB first · 0xA5 out, 0x3C in', unit: 'one clock per bit (4 MHz with the Arduino default divider of 4)', channels: [{ name: 'SCK', color: '#a78bfa', levels: sck, hi: '5 V' }, { name: 'MOSI', color: '#f59e0b', levels: mosi, hi: '5 V' }, { name: 'MISO', color: '#22d3ee', levels: miso, hi: '5 V' }], marks: k ? [{ from: 0, to: 2 * k, label: `${k} bit${k > 1 ? 's' : ''}` }] : [] });
    ui.watch.show([{ name: 'SPDR', addr: '0x4E', value: m, note: k === 8 ? 'now holds the byte received: 0x3C' : 'shifting' }, { name: 'SPCR', addr: '0x4C', value: 0x50, bits: ['SPIE', 'SPE', 'DORD', 'MSTR', 'CPOL', 'CPHA', 'SPR1', 'SPR0'], note: 'SPE = 1 enable, MSTR = 1 master' }, { name: 'SPSR', addr: '0x4D', value: k === 8 ? 0x80 : 0, bits: ['SPIF', 'WCOL', '–', '–', '–', '–', '–', 'SPI2X'] }], 'Register watch · SPI');
    const T = k === 0 ? 'Writing 0xA5 to SPDR starts a transfer. SPI has no start bit and no agreed speed: the master drives the clock line SCK (pin 13), and each clock pulse moves one bit out on MOSI (pin 11) and one bit in on MISO (pin 12). Pin 10 (SS) selects which device listens.'
      : k < 8 ? `Clock pulse ${k}: the master's leftmost bit leaves on MOSI while the slave's leftmost bit arrives on MISO. The two 8-bit shift registers form one 16-bit ring.`
        : 'After 8 pulses the bytes have swapped places: the 328P now holds 0x3C, the slave 0xA5, and SPIF is set. Sending and receiving are the same act. This is how the ICSP header programs the chip, and how SD cards and displays talk to it.';
    ui.caption(S.spi, 9, T, 'Standard');
  };
  return { key: 'periph', group, parts, frameScale: 0.8, viewDir: V(0, 1, 0.75), initialExplode: 0, update, act, stop: () => sw.stop() };
}

export const PERINFO = {
  levelInfo(level) {
    if (level !== 'periph') return null;
    return {
      title: 'Peripherals', subtitle: 'hardware that works beside the core · layout Illustrative', badge: 'Standard', noScale: true,
      what: 'Circuits that do one job on their own: drive and read pins, count time, send and receive serial bytes, measure voltages. The core gives them orders and reads their results by writing and reading their I/O registers over the 8-bit data bus; they tell it about events by raising interrupt flags.',
      why: 'A core alone would have to toggle a pin in software to make PWM, or time every serial bit with a loop. A peripheral does it in hardware, exactly on time, while the core runs your program.',
      deeper: ['Double-click I/O ports, Timers, USART0 or ADC to open each one at register level.', 'Press "SPI: swap one byte" to see how SPI moves a byte in both directions at once.', 'TWI (I²C) uses two shared wires with pull-up resistors and addresses, so up to 127 devices can share A4 and A5.', 'The watchdog has its own 128 kHz oscillator: if your program stops resetting it (WDR instruction), it resets the chip.'],
      facts: [['Ports', 'B (8), C (7), D (8)'], ['Timers', '2 × 8-bit, 1 × 16-bit'], ['PWM outputs', '6 (pins 3, 5, 6, 9, 10, 11)'], ['Serial', '1 USART, 1 SPI, 1 TWI'], ['ADC', '10 bit, 6 inputs on DIP, 8 on TQFP']],
      actions: [['spi', '⇄ SPI: swap one byte (9 steps)']],
      space: 'A watchdog is the first line of defence in a satellite: if a radiation-induced bit flip sends the program astray, the watchdog notices the missing "kick" and resets the processor. Many missions add an external watchdog chip as well, since the internal one shares the same silicon.',
    };
  },
  PARTS: {
    pblk: (s, id) => {
      const T = {
        core: ['AVR core', 'talks to every peripheral', 'The core sees each peripheral as a few registers in its data space (0x20 to 0xFF).', 'One uniform way to control very different hardware.'],
        bus: ['8-bit data bus', 'between the core and every register', 'Eight wires plus address and control lines. A peripheral register is selected by its address and read or written in one cycle.', 'Keeping all peripherals on one bus keeps the core simple.'],
        gpio: ['I/O ports B, C and D', 'DDRx · PORTx · PINx', 'Three registers per port control direction, output level or pull-up, and read the pins. Double-click to open.', 'The most basic peripheral: a bit becomes a voltage.'],
        timer: ['Timer/Counters', 'Timer0 (8-bit), Timer1 (16-bit), Timer2 (8-bit)', 'Counters clocked from the system clock through a prescaler. They make PWM, measure time and wake the core. Double-click to open Timer0.', 'Precise timing without the core counting cycles.'],
        usart: ['USART0', 'the Serial port: RX pin 0, TX pin 1', 'Turns a byte into a timed sequence of bits and back. Double-click to open.', 'Serial.print() and every upload go through it.'],
        adc: ['ADC', '10-bit successive approximation', 'Measures a voltage on A0–A5 as a number from 0 to 1023. Double-click to open.', 'The bridge from the analogue world to numbers.'],
        spi: ['SPI', 'MOSI 11 · MISO 12 · SCK 13 · SS 10', 'A fast synchronous serial link: the master supplies the clock, and one byte goes each way per eight clocks.', 'Programming over ICSP, SD cards, displays.'],
        twi: ['TWI (I²C)', 'SDA A4 · SCL A5', 'Two open-drain wires shared by many devices, each with a 7-bit address; pull-up resistors make the high level.', 'Sensors and small displays on just two wires.'],
        irq: ['Interrupt logic', '26 vectors', 'Collects the flags of all peripherals and external pins (INT0, INT1, pin-change) and, if enabled, makes the core jump to the right vector.', 'So the core can react to events without polling.'],
        wdt: ['Watchdog timer', 'own 128 kHz oscillator', 'Counts on its own clock; resets the chip (or interrupts it) unless the program executes WDR in time.', 'Recovers a program that has hung.'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: 'Standard', what: T[2], why: T[3] };
    },
  },
};
