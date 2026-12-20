// Level 7: the 2.4 GHz radio, as a signal chain from the MAC to the antenna, with the Wi-Fi and
// Bluetooth LE channel plans below it. Which blocks exist: Standard (ESP32 datasheet, "RF" section).
// Their arrangement and the internal details: Illustrative. Channel frequencies: Standard (IEEE 802.11, Bluetooth Core spec).
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm } from './kit.js';
import { liveBox } from './core.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CHAIN = [
  { id: 'mac', x: -21, t: 'MAC', s: 'frames · ACK · retries · WPA2', c: '#3a5f9a' },
  { id: 'bb', x: -13.5, t: 'Baseband', s: 'OFDM / DSSS · GFSK', c: '#3a5f9a' },
  { id: 'conv', x: -6, t: 'DAC · ADC', s: 'I and Q samples', c: '#4b5563' },
  { id: 'mix', x: 1.5, t: 'Mixers', s: '× LO: up / down', c: '#2f6d8f' },
  { id: 'pa', x: 9, z: -2.4, t: 'PA', s: 'power amp · up to +20.5 dBm', c: '#b45309' },
  { id: 'lna', x: 9, z: 2.4, t: 'LNA', s: 'low-noise amp', c: '#0e7490' },
  { id: 'sw', x: 15.5, t: 'T/R switch', s: 'one pin: LNA_IN', c: '#475569' },
];
const MHZ0 = 2400, MHZ1 = 2485, XA = -22, XB = 22;
const fx = (mhz) => XA + (mhz - MHZ0) / (MHZ1 - MHZ0) * (XB - XA);

export function buildRadio(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.radioUI || (state.radioUI = { a: '', ch: 1 });
  const base = block(52, 0.2, 34, '#0f1828', '', ''); base.position.set(0, -0.1, 4); group.add(base);
  const tops = {};
  for (const b of CHAIN) {
    const m = block(6, 1.2, b.id === 'pa' || b.id === 'lna' ? 3.6 : 6, b.c, b.t, b.s, { ppm: 60 });
    m.position.set(b.x, 0.6, b.z || 0); tops[b.id] = m.userData.topMat;
    add(m, { id: b.id, info: 'rblk', extra: b.id, name: b.t, label: false, explode: V(0, 1.5, 0) });
  }
  const lo = liveBox(6, 1.2, 4, '#7c3aed', { ppu: 60 }); lo.position.set(1.5, 0.6, -7.5);
  add(lo, { id: 'lo', info: 'rblk', extra: 'lo', name: 'PLL / local oscillator' });
  const xt = block(4, 0.8, 3, '#4b5563', '40 MHz', 'crystal'); xt.position.set(-6, 0.4, -7.5);
  add(xt, { id: 'xt', info: 'rblk', extra: 'xt', name: '40 MHz crystal', label: false });
  // antenna: a tall meander on a post
  const ant = new THREE.Group();
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6, 0.6), new THREE.MeshStandardMaterial({ color: 0xd9b46a, metalness: 0.8, roughness: 0.3 })); mast.position.y = 3; ant.add(mast);
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.3, 0.3), mast.material); m.position.set(0.9, 2 + i * 1.2, 0); ant.add(m); }
  ant.position.set(21, 0, 0);
  add(ant, { id: 'ant', info: 'rblk', extra: 'ant', name: 'Antenna' });
  const links = new THREE.Group();
  const L = (a, b, c = 0x22d3ee) => links.add(tube([a, b], 0.13, c, c));
  L(V(-18, 1, 0), V(-16.5, 1, 0)); L(V(-10.5, 1, 0), V(-9, 1, 0)); L(V(-3, 1, 0), V(-1.5, 1, 0));
  L(V(4.5, 1, -0.5), V(6, 1, -2.4)); L(V(4.5, 1, 0.5), V(6, 1, 2.4)); L(V(12, 1, -2.4), V(12.5, 1, -0.5)); L(V(12, 1, 2.4), V(12.5, 1, 0.5));
  L(V(18.5, 1, 0), V(21, 1, 0)); L(V(1.5, 1, -5.5), V(1.5, 1, -3), 0xa78bfa); L(V(-4, 1, -7.5), V(-1.5, 1, -7.5), 0x4ade80);
  group.add(links);

  // channel plan
  const plan = new THREE.Group(); plan.position.set(0, 0, 13); group.add(plan);
  const axis = block(XB - XA, 0.1, 0.6, '#334155', '', ''); axis.position.set(0, 0.05, 4.5); plan.add(axis);
  for (const f of [2400, 2412, 2437, 2462, 2472, 2484]) { const lb = block(3.4, 0.05, 1.1, '#0b1220', `${f}`, '', { ppm: 60 }); lb.position.set(fx(f), 0.06, 5.6); plan.add(lb); }
  const arches = [];
  for (let ch = 1; ch <= 13; ch++) {
    const fc = 2407 + 5 * ch;
    const shape = new THREE.Shape(); shape.moveTo(-fx(MHZ0 + 10) + fx(MHZ0), 0);
    for (let i = 0; i <= 20; i++) { const u = -1 + i / 10; shape.lineTo((fx(MHZ0 + 10 * u) - fx(MHZ0)), Math.cos(u * Math.PI / 2) * 3.2); }
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: [1, 6, 11].includes(ch) ? 0x38bdf8 : 0x64748b, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
    m.position.set(fx(fc), 0.1, 4.2 - ch * 0.05); plan.add(m); arches.push(m);
  }
  const ble = [];
  for (const [n, f] of [[37, 2402], [38, 2426], [39, 2480]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(fx(MHZ0 + 2) - fx(MHZ0), 2.2, 0.2), new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.0 })); m.position.set(fx(f), 1.1, 3.6); plan.add(m); ble.push(m); }
  add(plan, { id: 'plan', info: 'rblk', extra: 'plan', name: 'Channels: 2.400–2.4835 GHz', labelAnchor: V(fx(2400), 0.5, 17.5) });

  // ---------- Acts ----------
  const sw = new Swarm(group, 0xffffff, 10, 0.3);
  const rings = [];
  for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 6, 48), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 })); r.rotation.y = Math.PI / 2; r.position.set(21.5, 4, 0); group.add(r); rings.push(r); }
  const TX = [V(-21, 1.6, 0), V(-13.5, 1.6, 0), V(-6, 1.6, 0), V(1.5, 1.6, 0), V(9, 1.6, -2.4), V(15.5, 1.6, 0), V(21, 4, 0)];
  const RX = [V(21, 4, 0), V(15.5, 1.6, 0), V(9, 1.6, 2.4), V(1.5, 1.6, 0), V(-6, 1.6, 0), V(-13.5, 1.6, 0), V(-21, 1.6, 0)];
  let ringDir = 1;
  function apply(ui) {
    Object.values(tops).forEach((m) => m.emissive.setHex(0)); sw.stop(); rings.forEach((r) => { r.material.opacity = 0; });
    arches.forEach((m, i) => { m.material.opacity = 0.22; m.material.color.setHex([0, 5, 10].includes(i) ? 0x38bdf8 : 0x64748b); });
    ble.forEach((m) => { m.material.opacity = 0; });
    const fc = 2407 + 5 * S.ch;
    lo.userData.text(['local oscillator', S.a === 'ble' ? '2402 / 2426 / 2480 MHz' : `${fc} MHz · ch ${S.ch}`]);
    if (S.a === 'tx') { sw.start(TX, 2.6, true); ['mac', 'bb', 'conv', 'mix', 'pa', 'sw'].forEach((k) => tops[k].emissive.setHex(0x332200)); ringDir = 1; }
    if (S.a === 'rx') { sw.start(RX, 2.6, true); ['sw', 'lna', 'mix', 'conv', 'bb', 'mac'].forEach((k) => tops[k].emissive.setHex(0x002233)); ringDir = -1; }
    if (S.a === 'ch') { arches.forEach((m, i) => { const d = Math.abs(i + 1 - S.ch); m.material.opacity = i + 1 === S.ch ? 0.75 : d < 5 ? 0.35 : 0.1; m.material.color.setHex(i + 1 === S.ch ? 0xfacc15 : d < 5 ? 0xf87171 : 0x64748b); }); }
    if (S.a === 'ble') { ble.forEach((m) => { m.material.opacity = 0.85; }); arches.forEach((m) => { m.material.opacity = 0.08; }); }
    const T = {
      tx: [1, 'Transmit. The MAC builds a frame (addresses, your data encrypted with WPA2, a checksum); the baseband turns its bits into an OFDM signal: 52 sub-carriers, each carrying a few bits per symbol; the DACs make two analog waves, I and Q; the mixers multiply them by the 2.4 GHz local oscillator, shifting the signal up to the channel; the power amplifier raises it to up to about +20 dBm (100 mW) and the T/R switch sends it to the antenna.', 'Standard'],
      rx: [1, 'Receive. The antenna\'s tiny signal (as weak as −98 dBm: about 0.16 picowatts, at 1 Mbit/s) reaches the low-noise amplifier through the same pin. The mixers shift it down to near zero frequency, the ADCs sample I and Q, the baseband decodes the bits, and the MAC checks the address and the checksum, sends an acknowledgement, and copies the frame into SRAM by DMA.', 'Standard'],
    };
    if (T[S.a]) ui?.caption(T[S.a][0], -1, T[S.a][1], T[S.a][2]);
    else if (S.a === 'ch') ui?.caption(S.ch, 13, `Wi-Fi channel ${S.ch}: centre ${fc} MHz. Channels are only 5 MHz apart but each signal is about 20 MHz wide, so neighbours overlap (red): a network on channel ${S.ch} interferes with channels ${Math.max(1, S.ch - 4)}–${Math.min(13, S.ch + 4)}. Only 1, 6 and 11 (blue) do not overlap each other. The PLL retunes the local oscillator in microseconds.`, 'Standard');
    else if (S.a === 'ble') ui?.caption(1, -1, 'Bluetooth LE shares the same band and the same radio. It uses 40 narrow channels, 2 MHz apart. Three of them (pink: 37, 38, 39 at 2402, 2426 and 2480 MHz) are for advertising, placed in the gaps between Wi-Fi channels 1, 6 and 11. When Wi-Fi and Bluetooth are both on, the ESP32 time-shares the one radio ("coexistence"), switching every few milliseconds.', 'Standard');
    else ui?.caption(0);
  }
  const act = (id, ui) => {
    if (id === 'ch') { if (S.a === 'ch') S.ch = S.ch % 13 + 1; else { S.a = 'ch'; S.ch = 1; } }
    else S.a = S.a === id ? '' : id;
    apply(ui);
  };
  let t = 0;
  const update = (dt, viewer) => {
    let m = sw.update(dt);
    if (S.a === 'tx' || S.a === 'rx') {
      t += dt;
      rings.forEach((r, i) => { let k = (t * 0.5 + i / rings.length) % 1; if (ringDir < 0) k = 1 - k; r.scale.setScalar(1 + k * 9); r.material.opacity = 0.7 * (1 - k); });
      m = true;
    }
    if (m) viewer.invalidate();
    return m;
  };
  const init = (ui) => apply(ui);
  return { key: 'radio', group, parts, frameScale: 0.72, viewDir: V(0, 1, 0.8), initialExplode: 0, update, act, init, stop: () => sw.stop() };
}

export const RADIOINFO = {
  levelInfo(level) {
    if (level !== 'radio') return null;
    return {
      title: 'The 2.4 GHz radio', subtitle: 'Wi-Fi 802.11 b/g/n · Bluetooth 4.2 BR/EDR + LE · chain Illustrative', badge: 'Standard', noScale: true,
      what: 'A complete radio transceiver on the die: digital blocks that build and decode frames, converters between numbers and waveforms, mixers that shift signals up to 2.4 GHz and down again, a power amplifier for sending and a low-noise amplifier for receiving, all sharing one pin to the antenna.',
      why: 'A radio is how the ESP32 reaches the internet or your phone with no wires. Building it into the same chip as the processor, instead of a separate chip, is what made the ESP family so cheap and popular.',
      deeper: [
        'Press Transmit and Receive to follow a frame through the chain, Wi-Fi channels to step through all 13, and Bluetooth LE for its advertising channels.',
        'dBm is power on a logarithmic scale relative to 1 mW: +20 dBm = 100 mW, 0 dBm = 1 mW, −90 dBm = 1 picowatt. A receiver must recover signals 10¹¹ times weaker than what a transmitter sends.',
        'Why I and Q? Two copies of the signal, mixed with the oscillator and with the oscillator shifted by a quarter cycle, let the baseband see both the amplitude and the phase of each sub-carrier: that is where the bits are.',
        'The radio calibrates itself at every boot (that is part of why Wi-Fi start-up draws a burst of current).',
      ],
      facts: [['Band', '2.400–2.4835 GHz'], ['Wi-Fi', '802.11 b/g/n, up to 150 Mbit/s'], ['TX power', 'up to +20.5 dBm (802.11b)'], ['Sensitivity', '−98 dBm (11b, 1 Mbit/s) · −73 dBm (11n MCS7)'], ['Bluetooth', '4.2 BR/EDR and LE; LE TX up to +9 dBm'], ['TX current', 'about 240 mA at +19.5 dBm']],
      actions: [['tx', '↗ Transmit a frame'], ['rx', '↙ Receive a frame'], ['ch', '▤ Wi-Fi channels (click again to step)'], ['ble', '✱ Bluetooth LE advertising channels']],
      space: 'Satellites talk to the ground over hundreds or thousands of kilometres, not tens of metres: link budgets are dominated by distance (free-space loss at 2.4 GHz over 500 km is about 154 dB). Small satellites use the S-band (around 2.2 and 2.4 GHz) with directional antennas, licensed frequencies and far slower data rates. The same physics applies: mixers, PLLs, LNAs and PAs, at higher reliability.',
    };
  },
  PARTS: {
    rblk: (s, id) => {
      const T = {
        mac: ['MAC (medium access control)', 'digital', 'Builds and checks frames: addresses, sequence numbers, CRC, encryption (WPA2/WPA3 in hardware), acknowledgements and retries; decides when the channel is free to send.', 'Rules that let many devices share one channel.'],
        bb: ['Baseband processor', 'digital signal processing', 'For Wi-Fi: DSSS/CCK (802.11b) or OFDM (g and n) modulation, error-correcting codes. For Bluetooth: GFSK and friends.', 'Turns bits into a pattern of amplitudes and phases that survives a noisy channel.'],
        conv: ['DACs and ADCs', 'I and Q', 'Fast converters between the digital baseband and the analog radio.', 'The border between numbers and waves.'],
        mix: ['Mixers', 'multiply by the local oscillator', 'Multiplying two sine waves gives their sum and difference frequencies: that is how a signal is shifted up to 2.4 GHz to send and down to near zero to receive.', 'Lets the baseband work at low frequency.'],
        pa: ['Power amplifier', 'up to about 100 mW', 'Raises the transmit signal to the antenna\'s power level. It is the radio\'s biggest power consumer.', 'Range: every 6 dB more power roughly doubles the distance in free space.'],
        lna: ['Low-noise amplifier', 'the first stage of the receiver', 'Amplifies the very weak incoming signal while adding as little noise of its own as possible.', 'The first amplifier sets the noise floor for everything after it.'],
        sw: ['T/R switch and matching', 'pin 2, LNA_IN', 'Connects the antenna to the PA when sending and to the LNA when receiving.', 'One antenna, one pin, both directions.'],
        lo: ['PLL and local oscillator', 'from 40 MHz to 2.4 GHz', 'A phase-locked loop multiplies the crystal frequency to exactly the channel frequency (60.3 × 40 MHz for channel 1).', 'Accurate frequency from a cheap crystal; retunes in microseconds.'],
        xt: ['40 MHz crystal', 'on the module', 'The reference for the PLL.', 'Its ±10 ppm sets the radio\'s frequency accuracy: ±24 kHz at 2.4 GHz.'],
        ant: ['Antenna', 'the module\'s printed trace', 'Turns current into an electromagnetic wave and back.', 'The only part that touches the outside world.'],
        plan: ['The 2.4 GHz band', 'ISM band: licence-free', 'Wi-Fi channels 1–13 at 2412 + 5(n−1) MHz (14 at 2484 MHz in Japan, 802.11b only); BLE channels every 2 MHz from 2402 to 2480.', 'Licence-free, so everyone shares it: microwave ovens too.'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: ['plan', 'xt', 'lo'].includes(id) ? 'Standard' : 'Illustrative', what: T[2], why: T[3] };
    },
  },
};
