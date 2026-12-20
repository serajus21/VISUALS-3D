// Level 6: the ESP32's peripherals around the bus, and the GPIO matrix that joins them to any pin.
// Which peripherals exist and how many: Standard (ESP32 datasheet). Layout: Illustrative.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

const BLOCKS = [
  { id: 'gpio', x: -18, z: -7, c: '#2563eb', t: 'GPIO matrix + IO MUX', s: '34 pads · any signal to any pin', drill: 'gpio' },
  { id: 'ledc', x: -9, z: -7, c: '#7c3aed', t: 'LEDC (PWM)', s: '16 channels · up to 20 bits', drill: 'ledc' },
  { id: 'touch', x: 0, z: -7, c: '#0e9f9a', t: 'Touch sensors', s: '10 pads · charge counting', drill: 'touch' },
  { id: 'adc', x: 9, z: -7, c: '#16a34a', t: 'ADC × 2 · DAC × 2', s: '12-bit SAR · 18 ch · 8-bit DAC', drill: 'touch' },
  { id: 'uart', x: 18, z: -7, c: '#0891b2', t: 'UART × 3', s: 'UART0 = your Serial' },
  { id: 'spi', x: -18, z: 7, c: '#b45309', t: 'SPI × 4', s: 'SPI0/1 = flash · HSPI · VSPI' },
  { id: 'i2c', x: -9, z: 7, c: '#a16207', t: 'I²C × 2 · I²S × 2', s: 'sensors · audio' },
  { id: 'rmt', x: 0, z: 7, c: '#be123c', t: 'RMT · PCNT · MCPWM', s: 'pulse trains · counters · motors' },
  { id: 'timers', x: 9, z: 7, c: '#475569', t: 'Timers · watchdogs', s: '4 × 64-bit · 3 watchdogs' },
  { id: 'net', x: 18, z: 7, c: '#3f6212', t: 'TWAI · Ethernet · SDIO', s: 'CAN bus · MAC · SD cards' },
];

export function buildPeriph(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const base = block(48, 0.2, 26, '#0f1828', '', ''); base.position.set(0, -0.1, 0); group.add(base);
  const core = block(22, 1.0, 2.8, '#b7793a', 'Two LX6 cores', 'read and write every block through memory-mapped registers (0x3FF0_0000 …)');
  core.position.set(0, 0.5, 0);
  add(core, { id: 'core', info: 'pblk', extra: 'core', name: 'Cores', drill: 'core', label: false });
  const bus = new THREE.Group();
  bus.add(tube([V(-23, 1.1, 0), V(23, 1.1, 0)], 0.25, 0x22d3ee, 0x0a4050));
  for (const b of BLOCKS) bus.add(tube([V(b.x, 1.1, b.z + (b.z < 0 ? 2.5 : -2.5)), V(b.x, 1.1, 0)], 0.14, 0x22d3ee, 0x0a4050));
  add(bus, { id: 'bus', info: 'pblk', extra: 'bus', name: 'APB peripheral bus', labelAnchor: V(-22, 1.1, 0) });
  for (const b of BLOCKS) {
    const m = block(8.2, 1.2, 5, b.c, b.t, b.s);
    m.position.set(b.x, 0.6, b.z);
    add(m, { id: b.id, info: 'pblk', extra: b.id, name: b.t, drill: b.drill, label: false, explode: V(0, 1.5, b.z < 0 ? -2 : 2) });
  }
  const sw = new Swarm(group, 0xa5f3fc, 10, 0.35);
  sw.start([V(-22, 1.6, 0), V(22, 1.6, 0)], 2.4, true);
  const update = (dt, viewer) => { const m = sw.update(dt); if (m) viewer.invalidate(); return m; };
  return { key: 'periph', group, parts, frameScale: 0.8, viewDir: V(0, 1, 0.75), initialExplode: 0, update, stop: () => sw.stop() };
}

export const PERINFO = {
  levelInfo(level) {
    if (level !== 'periph') return null;
    return {
      title: 'Peripherals', subtitle: 'about forty hardware blocks · layout Illustrative', badge: 'Standard', noScale: true,
      what: 'Circuits that each do one job on their own: generate PWM, count pulses, send serial bytes, measure voltages and touches. The cores give them orders by writing their registers, which sit at ordinary memory addresses from 0x3FF0_0000.',
      why: 'Your Uno has a dozen peripherals; the ESP32 has about forty, because it is meant to be the only chip in a product: a lamp, a sensor node, a motor controller, an audio player.',
      deeper: [
        'Double-click "GPIO matrix" to see the ESP32\'s most distinctive idea: almost any peripheral signal can be sent to almost any pin.',
        'Double-click "LEDC" for PWM at register level, and "Touch" (or the ADC) for the analog side.',
        'Registers are 32 bits wide, so many settings fit in one register; the AVR\'s were 8 bits.',
        'SPI0 and SPI1 are taken by the flash; HSPI and VSPI are yours. VSPI is the Arduino default (GPIO23, 19, 18, 5).',
      ],
      facts: [['GPIO', '34 (6 input-only, 6 for flash)'], ['UART · SPI · I²C · I²S', '3 · 4 · 2 · 2'], ['PWM', 'LEDC 16 channels; MCPWM 2 units'], ['ADC · DAC · touch', '18 ch 12-bit · 2 × 8-bit · 10'], ['RMT · PCNT', '8 channels · 8 units'], ['Also', 'TWAI (CAN 2.0), Ethernet MAC, SD/SDIO host, Hall sensor']],
      space: 'CAN (here "TWAI") is the bus many small satellites use to join their subsystems, because it was designed for cars: noisy, safety-critical, with built-in error checking and automatic retransmission. An ESP32 can sit on such a bus with only an external transceiver chip.',
    };
  },
  PARTS: {
    pblk: (s, id) => {
      const T = {
        core: ['The two cores', 'masters of the bus', 'Every peripheral is a set of 32-bit registers in the address space. A store to 0x3FF4_4008 sets GPIO outputs; a load from 0x3FF4_403C reads the input pins.', 'One uniform way to control very different hardware. Double-click to open a core.'],
        bus: ['Peripheral bus', 'APB, 80 MHz', 'The cores reach the peripherals over a slower bus clocked at 80 MHz (the APB clock) regardless of the CPU speed.', 'Peripherals keep their timing when the CPU clock changes.'],
        gpio: ['GPIO matrix and IO MUX', 'the switchboard between signals and pins', 'Each pad has an IO MUX with a few fixed functions; behind it, a matrix lets any of over a hundred peripheral signals reach any pad. Double-click to open.', 'Board designers route traces freely; you choose pins in software.'],
        ledc: ['LED Control (LEDC)', '8 high-speed + 8 low-speed channels, 8 timers', 'Hardware PWM with up to 20 bits of resolution and automatic fading. Double-click to open.', 'Dimming LEDs, driving servos, analogWrite().'],
        touch: ['Touch sensors', '10 capacitive inputs', 'Measure how much charge a pad holds; a finger adds capacitance. Double-click to open.', 'Buttons with no moving parts, through glass or plastic.'],
        adc: ['ADCs and DACs', 'ADC1: 8 ch, ADC2: 10 ch, 12-bit · DAC: GPIO25, 26', 'Successive-approximation converters, like your Uno\'s but with 12 bits. ADC2 cannot be used while Wi-Fi is on (the radio driver uses it). Double-click to open, with touch.', 'Reading sensors; making a simple analog voltage.'],
        uart: ['UARTs', 'UART0, 1, 2', 'Serial ports with 128-byte FIFOs. UART0 is wired to the CP2102N on the DevKitC; UART2 defaults to GPIO16/17.', 'Serial, GPS modules, other microcontrollers.'],
        spi: ['SPI controllers', 'SPI0, SPI1, HSPI (SPI2), VSPI (SPI3)', 'SPI0/1 talk to the flash (and PSRAM). HSPI and VSPI are free for displays, SD cards, sensors.', 'Fast synchronous serial: up to 80 MHz through the IO MUX pins.'],
        i2c: ['I²C and I²S', '2 + 2 controllers', 'I²C: two wires, many addressed devices. I²S: continuous audio sample streams for microphones and amplifiers.', 'Sensors and sound.'],
        rmt: ['RMT, PCNT, MCPWM', 'remote control · pulse counter · motor PWM', 'RMT sends and receives arbitrary pulse trains (infrared remotes, WS2812 LED strips); PCNT counts edges (encoders); MCPWM makes complementary PWM with dead time for motor bridges.', 'Exact timing in hardware.'],
        timers: ['Timers and watchdogs', '4 × 64-bit general timers, 2 main-system watchdogs, 1 RTC watchdog', 'Counters with alarms; watchdogs that reset the chip if the software stops feeding them.', 'Periodic interrupts, and recovery from hangs: "Task watchdog got triggered" is one of them speaking.'],
        net: ['TWAI, Ethernet MAC, SD/SDIO', 'wired networks and storage', 'A CAN 2.0 controller (Espressif calls it TWAI), an Ethernet MAC that needs an external PHY chip, and an SD card host.', 'Industrial and wired uses.'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: 'Standard', what: T[2], why: T[3] };
    },
  },
};
