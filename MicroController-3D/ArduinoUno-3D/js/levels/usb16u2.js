// Side level: the ATmega16U2, the Uno's USB-to-serial bridge. Functional layout (blocks Standard from the
// datasheet's block diagram; their arrangement Illustrative). Acts: one byte from your laptop to the 328P,
// the DTR reset line, and DFU mode.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BYTE = 0x41; // 'A'

// UART frame of one byte, LSB first, as scope levels (two entries per bit).
export function uartLevels(byte, idleBefore = 2, idleAfter = 2) {
  const bits = [...Array(idleBefore).fill(1), 0, ...Array.from({ length: 8 }, (_, i) => (byte >> i) & 1), 1, ...Array(idleAfter).fill(1)];
  return bits.flatMap((b) => [b, b]);
}

export function buildUsb16u2(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.u2UI || (state.u2UI = { step: 0 });
  S.step = 0;

  const base = block(42, 0.2, 22, '#111a2b', '', ''); base.position.set(0, -0.1, 0); group.add(base);
  const B = (id, x, z, w, d, color, text, sub, info, opts = {}) => {
    const m = block(w, opts.h || 0.8, d, color, text, sub, opts);
    m.position.set(x, (opts.h || 0.8) / 2, z);
    add(m, { id, info: info || 'u2Block', extra: id, name: text, label: false, explode: opts.explode || V(0, 1.5, 0) });
    return m.userData.topMat; // only its top material is needed (highlighting)
  };
  const tops = {};
  tops.usb = B('usb', -18, 0, 4, 6, '#9ca3af', 'USB', 'D+ · D− · 5 V', 'u2Block', { h: 2.5 });
  tops.phy = B('phy', -12.5, 0, 4, 6, '#0e7490', 'Transceiver', 'pad drivers');
  tops.xtal = B('xtal', -12.5, -7.5, 4, 3, '#94a3b8', '16 MHz', 'crystal');
  tops.pll = B('pll', -6.5, -7.5, 5, 3, '#7c3aed', 'PLL', '16 → 48 MHz');
  tops.sie = B('sie', -6.5, 0, 5, 6, '#0891b2', 'SIE', 'NRZI · bit stuff · CRC');
  tops.dpram = B('dpram', 0.5, 0, 5, 7.5, '#155e75', 'DPRAM', '176 B · 5 endpoints', 'u2Block', { grid: [1, 5] });
  tops.core = B('core', 7.5, 0, 6, 7.5, '#b45309', 'AVR core', '16 KB flash · 512 B SRAM');
  tops.fw = B('fw', 7.5, -7.5, 6, 3, '#78350f', 'Firmware', 'usbserial (LUFA) + DFU', 'u2Block', { h: 0.5 });
  tops.usart = B('usart', 14, 0, 4, 6, '#0e9f9a', 'USART1', 'TXD1 · RXD1');
  tops.dtr = B('dtr', 14, 7, 4, 3, '#6d28d9', 'PD7', 'DTR → reset');
  tops.leds = B('leds', 7.5, 7, 6, 3, '#a16207', 'TX · RX LEDs', 'port D', 'u2Block', { h: 0.5 });
  tops.m328 = B('m328', 19.5, 0, 3, 9, '#1f2937', '328P', 'RXD · TXD', 'u2Block', { h: 1.4 });

  // wires
  const y = 0.95;
  const W = (pts, r, col) => { const t = tube(pts.map(([x, z]) => V(x, y, z)), r, col, new THREE.Color(col).multiplyScalar(0.35)); group.add(t); return pts.map(([x, z]) => V(x, y + 0.25, z)); };
  const pUsb = W([[-16, 2.4], [-10.5, 2.4], [-9, 2.4], [-2, 2.4], [3, 2.4], [4.5, 2.4]], 0.2, 0x22d3ee);
  const pUart = W([[10.5, -2.2], [12, -2.2], [16, -2.2], [18, -2.2]], 0.16, 0x22d3ee);
  W([[18, 2.2], [16, 2.2], [12, 2.2], [10.5, 2.2]], 0.16, 0x22d3ee);
  W([[-12.5, -6], [-9, -7.5]], 0.12, 0xa78bfa);
  const pClk = W([[-6.5, -6], [-6.5, -3]], 0.12, 0xa78bfa);
  const pDtr = W([[10.5, 3], [12, 7], [16, 7], [19.5, 4.5]], 0.14, 0xa78bfa);
  const swarm = new Swarm(group, 0xffffff, 8, 0.35);
  const swarm2 = new Swarm(group, 0xffffff, 8, 0.3);
  void pClk;

  const STEPS = [null,
    ['USB packet', 'Your laptop sends the letter "A" (0x41). It travels as a USB full-speed packet at 12 Mbit/s on the twisted pair D+ and D−: a sync pattern, a packet id, the data byte(s) and a 16-bit CRC (a checksum). The transceiver turns the two small differential voltages into one clean digital stream.', 'Standard', [pUsb.slice(0, 3), 0.9]],
    ['Serial interface engine', 'The SIE undoes USB\'s line coding in hardware: NRZI (a 0 is sent as a change of level, a 1 as no change), bit stuffing (a 0 forced in after six 1s so the receiver\'s clock stays locked), and checks the CRC. Its clock is the 48 MHz made by the PLL from the 16 MHz crystal: USB needs that accuracy.', 'Standard', [pUsb.slice(2, 4), 0.8]],
    ['Endpoint buffer', 'The byte lands in the DPRAM, 176 bytes of memory shared by the USB hardware and the core, split into endpoints: endpoint 0 for control requests (such as "set baud rate" or "DTR off"), and others for the data going each way. The core is told by an interrupt.', 'Standard', [pUsb.slice(3), 0.6]],
    ['Firmware', 'Arduino\'s usbserial firmware (built on the LUFA USB library) copies the byte into a small ring buffer, and from there into UDR1, the USART\'s data register. It also flashes the RX LED. This is ordinary AVR code, like your sketch, running on the 16U2\'s own core.', 'Standard', [[V(4.5, 1.2, 2.4), V(7.5, 1.2, 0), V(10.5, 1.2, -2.2)], 0.6]],
    ['UART frame', 'USART1 shifts the byte out on TXD1, least significant bit first: one start bit (0), eight data bits, one stop bit (1). At 115,200 baud each bit lasts 8.68 µs, so the frame takes 86.8 µs. It arrives at the 328P\'s RXD pin (leg 2, Arduino pin 0). The oscilloscope below shows exactly this waveform for 0x41.', 'Standard', [pUart, 1.4]],
  ];

  const act = (id, ui) => {
    if (id === 'byte') {
      S.step = (S.step + 1) % STEPS.length;
      Object.values(tops).forEach((t) => t.emissive?.setHex(0));
      if (!S.step) { ui.caption(0); ui.scope.hide(); swarm.stop(); ui.toast('Back to the overview.'); return; }
      const [name, text, badge, [pts, dur]] = STEPS[S.step];
      const hi = { 1: ['usb', 'phy'], 2: ['sie', 'pll'], 3: ['dpram'], 4: ['core', 'fw', 'leds'], 5: ['usart', 'm328'] }[S.step];
      hi.forEach((k) => tops[k].emissive.setHex(0x2a2a10));
      swarm.start(pts, dur, true);
      ui.caption(S.step, 5, `${name}. ${text}`, badge);
      ui.scope.show({ title: 'TXD1 of the 16U2 → RXD of the 328P · byte 0x41 "A"', unit: '8.68 µs per bit (115,200 baud)', channels: [{ name: 'TXD1', color: '#22d3ee', levels: uartLevels(BYTE), hi: '5 V' }],
        marks: [{ from: 4, to: 6, label: 'start' }, { from: 6, to: 22, label: 'data 1 0 0 0 0 0 1 0 (LSB first)', color: 'rgba(34,211,238,.08)' }, { from: 22, to: 24, label: 'stop' }] });
      ui.watch.show([{ name: 'UDR1', addr: '0xCE', value: S.step >= 4 ? BYTE : 0, note: S.step >= 4 ? 'the byte being sent: 0x41 = "A"' : '' }, { name: 'UBRR1', addr: '0xCC', width: 16, value: 16, note: '16 MHz / (8 × 115,200) − 1 ≈ 16 (double-speed mode U2X1 = 1)' }], 'Registers of the 16U2');
    } else if (id === 'dtr') {
      S.step = 0; ui.scope.hide(); ui.watch.hide();
      swarm2.start(pDtr, 1.2, true);
      ui.caption(1, -1, 'DTR. When a program on your laptop opens /dev/ttyACM0, Linux sends a USB control request ("SET_CONTROL_LINE_STATE") on endpoint 0 with DTR set. The firmware drives PD7 low; through the 100 nF capacitor on the board this becomes a short low pulse on the 328P\'s RESET, and the 328P restarts in its bootloader.', 'Standard');
    } else if (id === 'dfu') {
      S.step = 0; ui.scope.hide(); ui.watch.hide(); swarm2.stop();
      Object.values(tops).forEach((t) => t.emissive?.setHex(0)); tops.fw.emissive.setHex(0x3a2a00);
      ui.caption(1, -1, 'DFU mode. The 16U2 also holds a small bootloader from Atmel that speaks USB\'s Device Firmware Upgrade class. Briefly shorting the two pins of its ICSP header nearest the USB socket (RESET to GND) restarts it in DFU mode; on Fedora, dfu-programmer can then replace its firmware, for example to make the Uno appear as a USB keyboard or MIDI device. Its firmware and the DFU bootloader share the 16 KB flash.', 'Standard');
    }
  };
  const update = (dt, viewer) => { const a = swarm.update(dt), b = swarm2.update(dt); if (a || b) viewer.invalidate(); return a || b; };
  return { key: 'usb16u2', group, parts, frameScale: 0.8, viewDir: V(0, 1, 0.7), initialExplode: 0, update, act, stop: () => { swarm.stop(); swarm2.stop(); } };
}

export const U2INFO = {
  levelInfo(level) {
    if (level !== 'usb16u2') return null;
    return {
      title: 'ATmega16U2', subtitle: 'USB-to-serial bridge · QFN-32, 5 × 5 mm · blocks Standard, layout Illustrative', badge: 'Standard', noScale: true,
      what: 'A second AVR microcontroller, the same family as the 328P, with a full-speed USB device controller built in. It runs one program: Arduino\'s usbserial firmware, which makes it look to your laptop like a serial port (USB class CDC ACM).',
      why: 'The 328P has no USB. Rather than a fixed-function USB chip, Arduino used a programmable one, so that it can be reprogrammed to be a keyboard, a MIDI device or anything else USB allows.',
      deeper: [
        'Press "One byte from your laptop" five times to follow the letter A from USB to the 328P\'s RX leg, with its waveform on the oscilloscope.',
        'Why 115,200 baud and not exactly: at 16 MHz the USART can make 16,000,000 / (8 × 17) = 117,647 baud, 2.1 % fast. Both chips use the same clock rate, so they agree with each other; this small error is why odd baud rates sometimes garble text on other boards.',
        'On Fedora, your user must be in the "dialout" group to open /dev/ttyACM0 (sudo usermod -aG dialout $USER, then log out and in).',
      ],
      facts: [['Flash · SRAM · EEPROM', '16 KB · 512 B · 512 B'], ['USB', 'full speed, 12 Mbit/s'], ['USB clock', '48 MHz PLL from 16 MHz crystal'], ['Endpoints', 'EP0 control + 4 programmable'], ['Endpoint memory', '176 B DPRAM'], ['Endpoint size', '8 to 64 bytes'], ['Package', 'QFN-32, 5 × 5 mm']],
      actions: [['byte', '➜ One byte from your laptop (5 steps)'], ['dtr', '⏻ DTR: how the laptop resets the 328P'], ['dfu', '⇪ DFU: replacing the 16U2\'s firmware']],
      space: 'USB is rare on spacecraft: its connectors and its demand for a precise 48 MHz clock suit desks better than satellites. Spacecraft buses use simpler, sturdier serial links such as UART, SPI, I²C, CAN and SpaceWire, often duplicated for redundancy.',
    };
  },
  PARTS: {
    u2Block: (s, id) => {
      const T = {
        usb: ['USB connector', 'D+, D−, VBUS, GND', 'The four wires from the cable.', 'Data travels as a differential pair: D+ and D− always move in opposite directions, so noise that hits both equally cancels out.'],
        phy: ['USB transceiver', 'built into the 16U2', 'The analogue circuits that drive and sense D+ and D−, including the 1.5 kΩ pull-up that tells the laptop "a full-speed device is here".', 'USB signals are small and fast; turning them into clean logic levels needs analogue care.'],
        xtal: ['16 MHz crystal', 'on the board', 'The quartz crystal beside the 16U2 (the board level shows it).', 'A crystal is accurate to a few hundredths of a percent; USB demands better than 0.25 %.'],
        pll: ['PLL', '16 MHz × 3 = 48 MHz', 'A phase-locked loop: an oscillator steered until its output, divided by three, keeps exact step with the crystal.', 'USB full speed needs 48 MHz for sampling the 12 Mbit/s line four times per bit.'],
        sie: ['Serial interface engine', 'USB protocol in hardware', 'Decodes NRZI, removes stuffed bits, checks CRCs, recognises its own address and endpoint, and answers handshakes (ACK, NAK) within microseconds.', 'An 8-bit core at 16 MHz could never do this in software at 12 Mbit/s.'],
        dpram: ['DPRAM: endpoint buffers', '176 bytes', 'Dual-ported RAM: the USB hardware fills it from one side while the core reads it from the other. Divided into endpoint 0 (control) and up to four data endpoints.', 'So that a whole packet can arrive while the core is busy, without losing bytes.'],
        core: ['AVR core of the 16U2', '16 KB flash, 512 B SRAM', 'The same kind of AVR core as in the 328P (the AVR core level opens it).', 'Running firmware rather than fixed logic makes the bridge reprogrammable.'],
        fw: ['Firmware', 'Arduino usbserial (LUFA) + Atmel DFU bootloader', 'The program in the 16U2\'s flash: about 4 KB of USB-serial code, plus the factory DFU bootloader at the top of flash.', 'You can rebuild or replace it; its source is in Arduino\'s GitHub repository.'],
        usart: ['USART1', 'TXD1, RXD1', 'The 16U2\'s serial port, wired to the 328P\'s USART through 1 kΩ resistors.', 'The resistors protect both chips if something else (a shield on pins 0 and 1) drives the same wires.'],
        dtr: ['PD7 → DTR', 'reset line for the 328P', 'A port pin that the firmware drives low when the laptop asserts DTR.', 'Auto-reset: uploading without pressing the reset button.'],
        leds: ['TX and RX LEDs', 'two pins of port D', 'The firmware flashes them when bytes pass.', 'They show USB traffic, not the state of the 328P\'s pins 0 and 1.'],
        m328: ['ATmega328P', 'RXD (leg 2), TXD (leg 3)', 'The other end of the serial link: your sketch\'s Serial object.', 'Go back to the board, then into the 328P, to follow the byte further.'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: id === 'fw' || id === 'leds' ? 'Standard' : 'Standard', what: T[2], why: T[3] };
    },
  },
};
