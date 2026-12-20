// Level 3: the ESP32 die, 2.96 × 2.85 mm (Typical, Zeptobars die photo), TSMC 40 nm low power (Standard).
// Which blocks exist: Standard (datasheet block diagram). Their positions: Illustrative, drawn after the
// broad look of public die photos (radio along one side, memory arrays filling the middle).
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm } from './kit.js';
import { DIE } from './package.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// die millimetres from the top-left corner: x right, z down
const FLOOR = [
  { id: 'rf', name: 'Radio 2.4 GHz', sub: 'LNA · PA · mixers · PLL', x: 0.1, z: 0.1, w: 0.95, h: 1.2, c: '#2f6d8f', drill: 'radio' },
  { id: 'bb', name: 'Wi-Fi + BT', sub: 'baseband · MAC', x: 0.1, z: 1.35, w: 0.95, h: 0.6, c: '#3a5f9a', drill: 'radio' },
  { id: 'rtc', name: 'RTC domain', sub: 'ULP · 16 KB · PMU', x: 0.1, z: 2.0, w: 0.95, h: 0.75, c: '#4e8a5a', drill: 'power' },
  { id: 'cpu0', name: 'PRO_CPU', sub: 'LX6 core 0', x: 1.12, z: 0.1, w: 0.42, h: 0.55, c: '#b7793a', drill: 'core' },
  { id: 'cpu1', name: 'APP_CPU', sub: 'LX6 core 1', x: 1.58, z: 0.1, w: 0.42, h: 0.55, c: '#b7793a', drill: 'core' },
  { id: 'cache', name: 'Caches + MMU', sub: 'flash window', x: 2.04, z: 0.1, w: 0.82, h: 0.55, c: '#8a5fb0', drill: 'memories' },
  { id: 'sram', name: 'SRAM · 520 KB', sub: 'SRAM0 · SRAM1 · SRAM2', x: 1.12, z: 0.72, w: 1.74, h: 1.05, c: '#3b9a8f', drill: 'memories', grid: [8, 5] },
  { id: 'rom', name: 'ROM · 448 KB', sub: 'boot · libraries', x: 1.12, z: 1.82, w: 0.8, h: 0.45, c: '#4f7cac', drill: 'memories', grid: [4, 2] },
  { id: 'periph', name: 'Peripherals', sub: 'GPIO matrix · UART · SPI · LEDC', x: 1.97, z: 1.82, w: 0.89, h: 0.45, c: '#6b7f99', drill: 'periph' },
  { id: 'analog', name: 'Analog', sub: 'ADC · DAC · touch', x: 1.12, z: 2.32, w: 0.8, h: 0.43, c: '#5c8f5a', drill: 'periph' },
  { id: 'crypto', name: 'Crypto · eFuse', sub: 'AES · SHA · RSA · RNG', x: 1.97, z: 2.32, w: 0.89, h: 0.43, c: '#7a5a5a' },
];
const T = 0.28;

export function buildDie(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.dieUI || (state.dieUI = { a: 0 });
  const W = DIE.x, D = DIE.z;
  const at = (x, z) => V(x - W / 2, 0, z - D / 2);

  const slab = new THREE.Mesh(new THREE.BoxGeometry(W, T, D), new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.5, roughness: 0.3 }));
  slab.position.y = -T / 2;
  add(slab, { id: 'slab', info: 'dslab', name: 'Silicon substrate', labelMinExplode: 0.3, labelAnchor: V(W / 2, -T / 2, D / 2), explode: V(0, -0.6, 0) });
  const padMat = new THREE.MeshStandardMaterial({ color: 0xd6dbe4, metalness: 0.9, roughness: 0.3 });
  const pads = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const o = 0.15 + i * 0.235;
    for (const [x, z] of [[Math.min(o, W - 0.15), 0.04], [Math.min(o, W - 0.15), D - 0.04], [0.04, Math.min(o, D - 0.15)], [W - 0.04, Math.min(o, D - 0.15)]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.06), padMat); p.position.copy(at(x, z)).setY(0.01); pads.add(p); }
  }
  add(pads, { id: 'pads', info: 'dpads', name: 'Bond pads', labelAnchor: V(-W / 2 + 0.04, 0.02, 0) });
  const tops = {};
  for (const b of FLOOR) {
    const m = block(b.w, 0.03, b.h, b.c, b.name, b.sub, { grid: b.grid, ppm: 500 });
    const c = at(b.x + b.w / 2, b.z + b.h / 2);
    m.position.set(c.x, 0.015, c.z);
    tops[b.id] = m.userData.topMat;
    add(m, { id: b.id, info: 'dblk', extra: b.id, name: b.name, drill: b.drill, label: false, explode: V(0, 0.35, 0) });
  }

  // ---------- Acts: the two cores' road to memory, and a Wi-Fi packet arriving ----------
  const y = 0.09;
  const roads = {
    bus: [[[1.33, 0.4], [1.33, 0.68], [1.6, 1.2]], [[1.79, 0.4], [1.79, 0.68], [2.0, 1.2]], [[2.45, 0.4], [2.45, 0.6], [2.2, 0.7]]],
    packet: [[[0.55, 0.5], [0.55, 1.6]], [[0.6, 1.65], [1.2, 1.5], [1.9, 1.3]], [[1.9, 1.3], [1.6, 0.4]]],
  };
  const fx = new THREE.Group(); group.add(fx);
  const made = {};
  for (const [k, list] of Object.entries(roads)) {
    made[k] = list.map((pl, i) => {
      const pts = pl.map(([x, z]) => at(x, z).setY(y));
      const col = k === 'bus' ? (i === 2 ? 0xa78bfa : 0xf59e0b) : (i === 0 ? 0x38bdf8 : 0x22d3ee);
      const t = tube(pts, 0.025, col, col); t.visible = false; fx.add(t);
      const sw = new Swarm(fx, 0xffffff, 6, 0.035);
      return { t, sw, pts };
    });
  }
  const TEXT = {
    bus: 'Two cores, one memory. PRO_CPU and APP_CPU (amber) each fetch instructions and data through their own path into the shared SRAM, and code from the external flash through the cache (violet). They are a symmetric pair: either can reach every address. When both want the same SRAM bank at the same moment, an arbiter makes one wait a cycle.',
    packet: 'A Wi-Fi packet arrives. The radio (blue) amplifies, mixes down and digitises the 2.4 GHz signal; the baseband decodes the bits; the MAC checks the address and the checksum; then DMA copies the packet straight into SRAM, without either core doing the copying. Only then does an interrupt tell the Wi-Fi task that a packet is waiting.',
  };
  function apply(ui) {
    for (const list of Object.values(made)) list.forEach((r) => { r.t.visible = false; r.sw.stop(); });
    Object.values(tops).forEach((m) => m.emissive?.setHex(0));
    const k = ['bus', 'packet'][S.a - 1];
    if (!k) { ui?.caption(0); return; }
    made[k].forEach((r, i) => { r.t.visible = true; r.sw.start(r.pts, 1.2 + i * 0.3, true); });
    (k === 'bus' ? ['cpu0', 'cpu1', 'sram', 'cache'] : ['rf', 'bb', 'sram']).forEach((id) => tops[id].emissive.setHex(0x222222));
    ui?.caption(S.a, 2, TEXT[k], 'Illustrative');
  }
  const act = (id, ui) => { const k = { bus: 1, packet: 2 }[id]; S.a = S.a === k ? 0 : k; if (S.a) ui.setExplode(0); apply(ui); };
  const update = (dt, viewer) => { let m = false; for (const list of Object.values(made)) for (const r of list) m = r.sw.update(dt) || m; if (m) viewer.invalidate(); return m; };
  const init = (ui) => apply(ui);
  return { key: 'die', group, parts, frameScale: 0.88, viewDir: V(0, 1, 0.55), initialExplode: 0, update, act, init };
}

export const DIEINFO = {
  levelInfo(level) {
    if (level !== 'die') return null;
    return {
      title: 'The ESP32 die', subtitle: '2.96 × 2.85 mm ≈ 8.4 mm² · TSMC 40 nm low power · floorplan Illustrative', badge: 'Typical', unitMM: 1,
      what: 'One piece of silicon about the size of your Uno\'s 328P die, but made with transistors about ten times smaller in each direction (40 nm against the AVR\'s older process), so it holds two 32-bit cores, over half a megabyte of RAM and a complete radio.',
      why: 'Putting the radio on the same die as the processor is what made the ESP8266 and then the ESP32 cheap: one chip, one package, a few parts around it. Before them, a Wi-Fi product needed a microcontroller plus a separate radio chip.',
      deeper: [
        'Double-click any block: the cores, the memories, the peripherals, the radio, or the RTC domain (the part that stays awake in deep sleep).',
        'The radio occupies a large share of the die even though it is "one function": analog circuits do not shrink like logic, and inductors on a chip are big spirals of metal.',
        'Block positions are drawn plausibly, not traced from a photo. The die size is measured (Zeptobars, 2017).',
      ],
      facts: [['Area', '≈ 8.4 mm² (Uno\'s 328P: ≈ 8.8 mm²)'], ['Process', 'TSMC 40 nm low power'], ['Cores', '2 × Xtensa LX6, up to 240 MHz'], ['On-chip memory', 'ROM 448 KB · SRAM 520 KB · RTC 16 KB'], ['eFuse', '1024 bits (768 for the user)'], ['CoreMark', '539.98 one core, 1079.96 both, at 240 MHz']],
      actions: [['bus', '⇄ Two cores, one memory'], ['packet', '〰 A Wi-Fi packet arrives']],
      space: 'Small transistors are more sensitive to single-event upsets: the charge left by one particle is enough to flip an SRAM bit. The ESP32\'s SRAM has no error-correcting code, so in orbit a flipped bit is simply wrong until something checks. Space processors add ECC (an extra 7 or 8 bits per word that let hardware detect and correct a single flip).',
    };
  },
  PARTS: {
    dslab: () => ({ title: 'Silicon substrate', subtitle: 'the wafer piece under the circuits', badge: 'Standard', what: 'Crystalline silicon. The transistors are made in its top micrometre; above them, about ten layers of copper wiring.', why: 'Silicon\'s properties can be changed precisely by doping, which is what makes transistors.' }),
    dpads: () => ({ title: 'Bond pads', subtitle: 'one per package pin', badge: 'Typical', what: 'Square aluminium pads at the die\'s edge where the bond wires land, each with protection diodes against static discharge.', why: 'The only way in and out of the die.' }),
    dblk: (s, id) => {
      const T = {
        rf: ['2.4 GHz radio', 'analog front end', 'Low-noise amplifier, power amplifier, mixers, filters, ADCs and DACs, and the PLL that makes the 2.4 GHz carrier from the 40 MHz crystal.', 'Turns bits into radio waves and back. Double-click to open.'],
        bb: ['Wi-Fi and Bluetooth baseband + MAC', 'digital', 'The baseband does the signal processing (OFDM for Wi-Fi, GFSK for Bluetooth); the MAC handles addresses, acknowledgements, retries and encryption.', 'The radio only sees waves; this block sees frames.'],
        rtc: ['RTC domain', 'stays on in deep sleep', 'A small always-on area: the RTC timer, 8 KB of RTC fast and 8 KB of RTC slow memory, the ULP coprocessor, the power management unit, and the RTC GPIOs.', 'So the chip can sleep at 10 µA and still wake on a timer, a pin or a touch. Double-click to open.'],
        cpu0: ['PRO_CPU (core 0)', 'Xtensa LX6', 'The "protocol" core: by default ESP-IDF runs the Wi-Fi and Bluetooth stacks here.', 'Two cores let the radio\'s software run beside yours. Double-click to open.'],
        cpu1: ['APP_CPU (core 1)', 'Xtensa LX6', 'The "application" core: the Arduino loop() runs here by default.', 'Your program keeps its timing while Wi-Fi works on the other core. Double-click to open.'],
        cache: ['Caches and MMU', 'a window onto flash', 'Each core has a cache that holds recently used pieces of the external flash; the MMU maps 64 KB pages of flash into the address space.', 'Lets a program stored in flash run as if it were memory. Double-click for the memory map.'],
        sram: ['Internal SRAM', '520 KB in three blocks', 'SRAM0 (192 KB), SRAM1 (128 KB) and SRAM2 (200 KB). Part of it holds code that must run fast or while flash is busy; the rest is data and heap.', 'Your variables, stacks, Wi-Fi buffers. Double-click to open.'],
        rom: ['Mask ROM', '448 KB', 'Fixed at manufacture: the first-stage bootloader, the serial download protocol esptool speaks, and libraries (C library, Wi-Fi helpers) that programs call to save flash.', 'Cannot be changed, so the chip can always be recovered over UART.'],
        periph: ['Digital peripherals', 'GPIO matrix, UART × 3, SPI × 4, I²C × 2, I²S × 2, LEDC, RMT, MCPWM, PCNT, TWAI, Ethernet MAC', 'Circuits that do one job each, controlled through memory-mapped registers.', 'Double-click to open.'],
        analog: ['Analog peripherals', 'ADC · DAC · touch · Hall', 'Two 12-bit SAR ADCs (18 channels), two 8-bit DACs, 10 capacitive touch sensors.', 'The bridge between voltages and numbers.'],
        crypto: ['Crypto accelerators and eFuse', 'AES · SHA · RSA · random numbers', 'Hardware for encryption, hashing, big-number arithmetic, a true random number generator, and 1024 one-time-programmable fuse bits (MAC address, keys, security settings).', 'TLS for HTTPS and secure boot without slowing the cores.'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: 'Standard', what: T[2], why: T[3] };
    },
  },
};
