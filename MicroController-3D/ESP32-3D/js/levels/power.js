// Level 8: power domains and sleep modes. Which blocks stay powered in each mode and the currents:
// Standard (ESP32 datasheet, "Power consumption by power modes"). Layout of the domains: Illustrative.
// Battery-life figures are simple arithmetic (current only; real batteries also self-discharge).
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube } from './kit.js';
import { liveBox } from './core.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BLK = [
  { id: 'radio', x: -12, z: -5, w: 9, d: 7, c: '#2f6d8f', t: 'Radio + baseband', dom: 'radio' },
  { id: 'cpu', x: -2, z: -5, w: 9, d: 7, c: '#b7793a', t: 'Two LX6 cores', dom: 'cpu' },
  { id: 'sram', x: 8, z: -5, w: 9, d: 7, c: '#3b9a8f', t: 'SRAM 520 KB', dom: 'sram' },
  { id: 'per', x: -7, z: 4, w: 9, d: 6, c: '#6b7f99', t: 'Peripherals', dom: 'per' },
  { id: 'clk', x: 3, z: 4, w: 9, d: 6, c: '#7c3aed', t: '40 MHz XTAL + PLL', dom: 'clk' },
  { id: 'ulp', x: 18, z: -6, w: 6, d: 4.5, c: '#166534', t: 'ULP coprocessor', dom: 'ulp' },
  { id: 'rtcm', x: 18, z: -0.5, w: 6, d: 4.5, c: '#15803d', t: 'RTC memory 16 KB', dom: 'rtcm' },
  { id: 'rtct', x: 18, z: 5, w: 6, d: 4.5, c: '#22c55e', t: 'RTC timer · PMU', dom: 'rtct' },
];
// mode: [name, current (µA), on-set, text]
const MODES = [
  ['Active: Wi-Fi transmitting', 240000, ['radio', 'cpu', 'sram', 'per', 'clk', 'ulp', 'rtcm', 'rtct'], 'Everything on, and the power amplifier sending at +19.5 dBm: about 240 mA. In short bursts, a few hundred microseconds to milliseconds at a time.'],
  ['Active: Wi-Fi receiving', 100000, ['radio', 'cpu', 'sram', 'per', 'clk', 'ulp', 'rtcm', 'rtct'], 'Listening for packets: about 95–100 mA. A Wi-Fi station that stays connected spends most of its energy here.'],
  ['Modem-sleep', 30000, ['cpu', 'sram', 'per', 'clk', 'rtcm', 'rtct'], 'The radio is off between beacons; the cores run. 30–68 mA at 240 MHz, 20–31 mA at 80 MHz: the CPU clock now dominates. With Wi-Fi connected, ESP-IDF uses this automatically between the access point\'s beacons (every 102.4 ms).'],
  ['Light-sleep', 800, ['sram', 'rtcm', 'rtct'], 'Cores paused, clocks gated, SRAM kept powered: 0.8 mA. Waking takes under a millisecond and the program continues where it stopped, with all its variables. esp_light_sleep_start().'],
  ['Deep-sleep, ULP running', 150, ['ulp', 'rtcm', 'rtct'], 'Only the RTC domain is powered: the cores and the 520 KB of SRAM are off, their contents lost. The ULP coprocessor wakes now and then to read a sensor; 150 µA, or about 100 µA averaged at 1 % duty.'],
  ['Deep-sleep, RTC timer', 10, ['rtcm', 'rtct'], 'Only the RTC timer and the RTC memory: 10 µA. On wake-up the chip reboots from the ROM, runs setup() again, and finds only what was stored in RTC memory (RTC_DATA_ATTR variables). esp_deep_sleep(10e6) sleeps 10 s.'],
  ['Hibernation', 5, ['rtct'], 'Even RTC memory is off; only the slow RTC timer (or a few RTC pins) can wake it: 5 µA. Nothing survives but what is in flash.'],
];

export function buildPower(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.powUI || (state.powUI = { m: 0 });
  const main = block(31, 0.2, 21, '#111827', '', ''); main.position.set(-2, -0.1, -0.5);
  add(main, { id: 'dmain', info: 'wblk', extra: 'dmain', name: 'Digital + RF domains', labelAnchor: V(-17, 0, -10.5) });
  const rtc = block(9, 0.2, 21, '#0b2a1a', '', ''); rtc.position.set(18, -0.1, -0.5);
  add(rtc, { id: 'drtc', info: 'wblk', extra: 'drtc', name: 'RTC domain (always on)', labelAnchor: V(18, 0, -10.5) });
  const tops = {}, meshes = {};
  for (const b of BLK) {
    const m = block(b.w, 1.2, b.d, b.c, b.t, '', { ppm: 60 });
    m.position.set(b.x, 0.6, b.z); tops[b.id] = m.userData.topMat; meshes[b.id] = m;
    add(m, { id: b.id, info: 'wblk', extra: b.id, name: b.t, label: false });
  }
  const meter = liveBox(14, 0.6, 5.5, '#0f172a', { ppu: 60 }); meter.position.set(-2, 0.3, 14.5);
  add(meter, { id: 'meter', info: 'wblk', extra: 'meter', name: 'Current and battery life' });
  const supply = tube([V(-17, 0.4, 11), V(23, 0.4, 11)], 0.2, 0xf43f5e, 0x4a0010); group.add(supply);

  function apply(ui) {
    const [name, uA, on, text] = MODES[S.m];
    for (const b of BLK) {
      const lit = on.includes(b.id);
      tops[b.id].color.setScalar(lit ? 1 : 0.18); tops[b.id].emissive.setHex(lit ? 0x111111 : 0);
      meshes[b.id].position.y = lit ? 0.6 : 0.2; meshes[b.id].scale.y = lit ? 1 : 0.35;
    }
    const mA = uA / 1000;
    const hours = 2000 / mA; // 2000 mAh cell
    const life = hours < 48 ? `${hours.toFixed(1)} hours` : hours < 24 * 365 ? `${(hours / 24).toFixed(0)} days` : `${(hours / 24 / 365).toFixed(1)} years*`;
    meter.userData.text([name, `${uA >= 1000 ? (uA / 1000).toFixed(uA >= 10000 ? 0 : 1) + ' mA' : uA + ' µA'}   ·   2000 mAh lasts ${life}`]);
    ui?.caption(S.m + 1, MODES.length, text + (hours > 24 * 365 ? ' (*In practice a battery\'s own self-discharge, a few percent a year, and the board\'s regulator and LED end it much sooner.)' : ''), 'Standard');
  }
  const act = (id, ui) => {
    if (id === 'mode') { S.m = (S.m + 1) % MODES.length; apply(ui); }
    if (id === 'devkit') ui.caption(1, -1, 'A catch on your DevKitC: in deep sleep the ESP32 draws 10 µA, but the board does not. The AMS1117 regulator alone takes about 5 mA of its own (its "quiescent current"), the red LED a further milliamp or so, and the CP2102N stays powered from USB. Measured from the 5V pin, a sleeping DevKitC draws milliamps, not microamps. Battery products use a bare module with a low-quiescent regulator (1–5 µA) and no power LED.', 'Typical');
  };
  const init = (ui) => apply(ui);
  return { key: 'power', group, parts, frameScale: 0.72, viewDir: V(0, 1, 0.7), initialExplode: 0, act, init };
}

export const POWINFO = {
  levelInfo(level) {
    if (level !== 'power') return null;
    return {
      title: 'Power domains and sleep', subtitle: 'from 240 mA to 5 µA · domain layout Illustrative', badge: 'Standard', noScale: true,
      what: 'The chip is divided into power domains that can be switched off separately. The always-on RTC domain (a slow timer, 16 KB of RTC memory, the ULP coprocessor and the power-management unit) keeps watch while everything else is turned off.',
      why: 'A sensor that wakes once a minute, measures, sends and sleeps can run for months on a battery only if it sleeps at microamps. The range here is 48,000 to one, from transmitting to hibernating.',
      deeper: [
        'Press "Step through the modes" (7 steps): watch which blocks stay powered and how long a 2000 mAh battery would last.',
        'Deep sleep is a power cut, not a pause: the cores and SRAM lose power, and waking is a reboot. Keep what must survive in RTC_DATA_ATTR variables (RTC memory) or in flash (Preferences).',
        'Wake sources: the RTC timer, an RTC GPIO level (ext0, ext1), a touch pad, the ULP, and in light-sleep also UART and GPIO.',
        'The ULP coprocessor is a tiny processor (four 16-bit registers, a few dozen instructions) that runs from RTC slow memory at about 8 MHz while the main cores sleep. It can read the ADC and wake the chip only when something has changed.',
      ],
      facts: [['TX burst', '≈ 240 mA'], ['RX', '≈ 95–100 mA'], ['Modem-sleep', '20–68 mA (by CPU clock)'], ['Light-sleep', '0.8 mA'], ['Deep-sleep', '150 µA (ULP on) · 10 µA (RTC timer + memory)'], ['Hibernation', '5 µA'], ['Power off (CHIP_PU low)', '1 µA']],
      actions: [['mode', '⏾ Step through the modes (7 steps)'], ['devkit', '⚠ Why your DevKitC still draws milliamps']],
      space: 'Power is the scarcest resource on a small satellite: a 1U CubeSat\'s solar cells give a few watts in sunlight and nothing in eclipse, about a third of each 90-minute orbit. Every subsystem is duty-cycled exactly like this, and the battery is sized for the eclipse. A latch-up (a radiation-induced short) shows up as a sudden jump in current; current monitors that cut power within milliseconds save the chip.',
    };
  },
  PARTS: {
    wblk: (s, id) => {
      const T = {
        dmain: ['Digital and RF domains', 'switched off in deep sleep', 'The cores, SRAM, radio, peripherals and the fast clocks.', 'Most of the chip, and most of the leakage current: off when not needed.'],
        drtc: ['RTC domain', 'the always-on island', 'Its own supply pin (VDD3P3_RTC), its own slow clocks (150 kHz RC or a 32.768 kHz crystal), its own memory and GPIOs.', 'So something is awake to wake the rest.'],
        radio: ['Radio and baseband', 'the biggest consumer', 'Off except while sending or listening.', 'Wi-Fi power-save modes exist to keep this off as much as possible.'],
        cpu: ['Cores', '80 / 160 / 240 MHz', 'Their current scales with clock: dynamic power ∝ C·V²·f.', 'setCpuFrequencyMhz(80) saves a lot when speed is not needed.'],
        sram: ['SRAM', 'kept in light-sleep, lost in deep-sleep', 'Holding SRAM needs power: every cell is a pair of cross-coupled inverters.', 'The difference between a pause and a reboot.'],
        per: ['Peripherals', 'clock-gated in light-sleep', 'Most stop when their clock stops.', 'No clock, almost no dynamic power.'],
        clk: ['40 MHz crystal oscillator and PLLs', 'off in light- and deep-sleep', 'Starting a crystal takes about a millisecond, which is part of the wake-up time.', 'The fast clocks are expensive to keep running.'],
        ulp: ['ULP coprocessor', 'runs during deep sleep', 'A small state-machine processor with R0–R3 and a stage counter; programs live in RTC slow memory.', 'Measure without waking the main cores.'],
        rtcm: ['RTC memory', '8 KB fast + 8 KB slow', 'Kept powered in deep sleep (unless you choose hibernation).', 'Where a sleeping program keeps its counters.'],
        rtct: ['RTC timer and PMU', 'the alarm clock', 'A counter on the slow clock and the power-management unit that switches the domains.', 'Wakes the chip on time.'],
        meter: ['Current and battery life', '2000 mAh example', 'Battery life ≈ capacity ÷ current. 2000 mAh ÷ 10 µA = 200,000 hours.', 'Shows why sleep modes matter far more than CPU speed for battery devices.'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: id === 'meter' ? 'Illustrative' : 'Standard', what: T[2], why: T[3] };
    },
  },
};
