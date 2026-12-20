// The Bench: real compiled sketches (.hex) running on avr8js, a cycle-accurate ATmega328P simulator
// (MIT licence, vendored in vendor/avr8js). The Uno model shows the "L" and TX LEDs; a panel over the view
// picks the sketch and shows the pins, the serial output and the speed; the register watch reads the
// simulated registers and the oscilloscope draws the real edges of PB5, PB1 and TXD.
import * as THREE from 'three';
import { CPU, avrInstruction, AVRTimer, timer0Config, timer1Config, timer2Config, AVRIOPort, portBConfig, portCConfig, portDConfig, PinState, AVRUSART, usart0Config, AVRADC, adcConfig } from 'avr8js';
import { buildBoard } from './board.js';

const F = 16e6;
const SKETCHES = {
  blink: { name: 'Blink', file: 'blink', win: 3.0, note: 'digitalWrite(13, …) and delay(1000): the L LED on for a second, off for a second.' },
  fade: { name: 'Fade (PWM)', file: 'fade', win: 0.006, note: 'analogWrite(9, x) on Timer1: pulses at about 490 Hz whose width changes every 30 ms. Watch OCR1A and PB1.' },
  analog: { name: 'AnalogRead', file: 'analog', win: 0.0012, trig: 'tx', note: 'analogRead(A0), printed over Serial. Move the A0 slider; 3.30 V gives 675.' },
  hello: { name: 'Hello (Serial)', file: 'hello', win: 0.0012, trig: 'tx', note: 'Serial.print at 115,200 baud. The TX line carries each character as 10 bits of 8.5 µs (avr8js reports each byte; the frame on TX is drawn from UBRR0 and U2X0).' },
  fastpin: { name: 'digitalWrite vs PORTB', file: 'fastpin', win: 0.00006, trig: 'pb5', note: 'Four pulses with digitalWrite, then four with PORTB |= / &=. The oscilloscope is triggered on the first rising edge: compare the widths.' },
};
const hexOf = (v, w = 2) => '0x' + v.toString(16).toUpperCase().padStart(w, '0');

function loadHex(text) {
  const prog = new Uint16Array(16384); const u8 = new Uint8Array(prog.buffer);
  let base = 0, n = 0;
  for (const line of text.split(/\r?\n/)) {
    if (line[0] !== ':') continue;
    const len = parseInt(line.substr(1, 2), 16), addr = parseInt(line.substr(3, 4), 16), type = parseInt(line.substr(7, 2), 16);
    if (type === 4) base = parseInt(line.substr(9, 4), 16) << 16;
    if (type !== 0) continue;
    for (let i = 0; i < len; i++) { const a = base + addr + i; if (a < u8.length) { u8[a] = parseInt(line.substr(9 + i * 2, 2), 16); n = Math.max(n, a + 1); } }
  }
  if (!n) throw new Error('no data records: is this an Intel HEX file?');
  return { prog, bytes: n };
}

export function buildBench(s, state) {
  const L = buildBoard(s, state);
  const S = state.benchUI || (state.benchUI = { sketch: 'blink', speed: 1, a0: 3.3 });
  let ui = null, el = null, sim = null, running = true, serial = '', txFlash = 0, wAcc = 0;

  function boot(prog, label) {
    const cpu = new CPU(prog);
    const t0 = new AVRTimer(cpu, timer0Config), t1 = new AVRTimer(cpu, timer1Config), t2 = new AVRTimer(cpu, timer2Config);
    const pb = new AVRIOPort(cpu, portBConfig), pc = new AVRIOPort(cpu, portCConfig), pd = new AVRIOPort(cpu, portDConfig);
    const us = new AVRUSART(cpu, usart0Config, F);
    const adc = new AVRADC(cpu, adcConfig); adc.channelValues[0] = S.a0;
    let txEnd = 0;
    us.onByteTransmit = (b) => { // avr8js reports the byte but does not move PD1, so draw its frame from UBRR0 and U2X0
      serial += String.fromCharCode(b); if (serial.length > 4000) serial = serial.slice(-3000); txFlash = 0.04;
      const ubrr = cpu.data[0xc4] | (cpu.data[0xc5] << 8), bit = ((cpu.data[0xc0] & 2) ? 8 : 16) * (ubrr + 1);
      let t = Math.max(cpu.cycles, txEnd); const a = ch.tx;
      const put = (v) => { if (a[a.length - 1][1] !== v) a.push([t, v]); t += bit; };
      put(0); for (let i = 0; i < 8; i++) put((b >> i) & 1); put(1); txEnd = t;
      if (a.length > 6000) a.splice(0, 3000);
    };
    const ch = { pb5: [[0, 0]], pb1: [[0, 0]], tx: [[0, 1]] };
    const rec = (k, v) => { const a = ch[k]; if (a[a.length - 1][1] !== v) { a.push([cpu.cycles, v]); if (a.length > 6000) a.splice(0, 3000); } };
    pb.addListener(() => { rec('pb5', pb.pinState(5) === PinState.High ? 1 : 0); rec('pb1', pb.pinState(1) === PinState.High ? 1 : 0); });
    void t0; void t1; void t2; void pc;
    serial = ''; running = true;
    sim = { cpu, pb, pd, adc, ch, label, simT: 0, wallT: 0, highAcc: { pb5: 0, pb1: 0 }, samples: 0 };
    paintPanel();
  }
  async function loadSketch(k) {
    S.sketch = k;
    try {
      const r = await fetch(`sketches/${SKETCHES[k].file}.hex`);
      boot(loadHex(await r.text()).prog, SKETCHES[k].name);
      ui?.caption(1, -1, `${SKETCHES[k].name}: ${SKETCHES[k].note}`, 'Standard');
    } catch (e) { ui?.toast(`Could not load the sketch: ${e.message}. Is the page served by run.sh?`); }
  }
  function loadFile(file) {
    const rd = new FileReader();
    rd.onload = () => { try { const { prog, bytes } = loadHex(rd.result); S.sketch = 'own'; boot(prog, file.name); ui?.toast(`${file.name}: ${bytes.toLocaleString('en')} bytes loaded into flash. Running.`); ui?.caption(1, -1, `Your sketch, ${file.name}, ${bytes.toLocaleString('en')} bytes, running on the simulated ATmega328P. Pins, registers and the oscilloscope show what your real Uno would do.`, 'Standard'); } catch (e) { ui?.toast(`Not loaded: ${e.message}`); } };
    rd.readAsText(file);
  }

  // ---------- The panel over the view ----------
  function makePanel() {
    el = document.createElement('div');
    el.className = 'bench';
    el.innerHTML = `<div class="bt">BENCH · avr8js · real machine code</div>
      <div class="brow"><select id="bSketch">${Object.entries(SKETCHES).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}<option value="own" disabled>your .hex</option></select>
      <label class="bfile">Load your .hex<input type="file" id="bFile" accept=".hex,.ihex,.txt"></label></div>
      <div class="brow"><button id="bRun">⏸ Pause</button><button id="bReset">⟲ Reset</button>
      <select id="bSpeed"><option value="1">real time</option><option value="0.1">1/10 speed</option><option value="0.001">1/1000 speed</option></select></div>
      <div class="brow"><span>A0</span><input type="range" id="bA0" min="0" max="500" value="${Math.round(S.a0 * 100)}"><b id="bA0v">${S.a0.toFixed(2)} V</b></div>
      <div class="bpins" id="bPins"></div>
      <div class="bstat" id="bStat"></div>
      <pre class="bser" id="bSer"></pre>`;
    document.getElementById('view').appendChild(el);
    const $ = (id) => el.querySelector('#' + id);
    $('bSketch').value = S.sketch === 'own' ? 'blink' : S.sketch;
    $('bSketch').onchange = (e) => loadSketch(e.target.value);
    $('bFile').onchange = (e) => e.target.files[0] && loadFile(e.target.files[0]);
    $('bRun').onclick = () => { running = !running; $('bRun').textContent = running ? '⏸ Pause' : '▶ Run'; };
    $('bReset').onclick = () => (S.sketch === 'own' ? ui?.toast('Load your .hex again to restart it.') : loadSketch(S.sketch));
    $('bSpeed').value = String(S.speed);
    $('bSpeed').onchange = (e) => { S.speed = +e.target.value; };
    $('bA0').oninput = (e) => { S.a0 = e.target.value / 100; $('bA0v').textContent = `${S.a0.toFixed(2)} V`; if (sim) sim.adc.channelValues[0] = S.a0; };
  }
  function paintPanel() {
    if (!el || !sim) return;
    const { cpu } = sim;
    const pins = [];
    const portd = cpu.data[0x2b], ddrd = cpu.data[0x2a], portb = cpu.data[0x25], ddrb = cpu.data[0x24];
    for (let p = 0; p <= 13; p++) {
      const [port, ddr, b] = p < 8 ? [portd, ddrd, p] : [portb, ddrb, p - 8];
      const out = (ddr >> b) & 1, hi = (port >> b) & 1;
      const duty = p === 13 ? sim.highAcc.pb5 : p === 9 ? sim.highAcc.pb1 : hi;
      pins.push(`<span class="${out ? 'out' : ''}" style="--d:${out ? duty : 0}" title="${out ? 'output' : 'input'}">${p}</span>`);
    }
    el.querySelector('#bPins').innerHTML = `<i>D</i>${pins.join('')}`;
    const ratio = sim.wallT ? sim.simT / sim.wallT : 0;
    el.querySelector('#bStat').textContent = `${sim.label} · ${(cpu.cycles / F).toFixed(3)} s simulated · ${(cpu.cycles / 1e6).toFixed(1)} M cycles · speed ${(ratio * 100).toFixed(0)} % of a real Uno${S.speed < 1 ? ` (asked ${S.speed * 100} %)` : ''}`;
    const ser = el.querySelector('#bSer');
    ser.textContent = serial ? serial.slice(-600) : '(serial monitor: nothing received yet)';
    ser.scrollTop = ser.scrollHeight;
  }
  function stateAt(arr, t) { let lo = 0, hi = arr.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (arr[m][0] <= t) lo = m; else hi = m - 1; } return arr[lo][1]; }
  function scope() {
    if (!sim || !ui) return;
    const sk = SKETCHES[S.sketch] || { win: 0.002 };
    const W = sk.win * F, N = 240;
    let start = Math.max(0, sim.cpu.cycles - W);
    if (sk.trig) { // PB5: first rising edge after a long low; TX: first start bit (falling) after a long idle high
      const a = sim.ch[sk.trig], lvl = sk.trig === 'tx' ? 0 : 1;
      for (let i = a.length - 1; i > 0; i--) if (a[i][1] === lvl && a[i][0] - a[i - 1][0] > 8000 && a[i][0] + W <= sim.cpu.cycles) { start = a[i][0] - W * 0.05; break; }
    }
    const lv = { pb5: [], pb1: [], tx: [] };
    for (let i = 0; i < N; i++) { const t = start + (i + 0.5) * W / N; for (const k of Object.keys(lv)) lv[k].push(stateAt(sim.ch[k], t)); }
    const us = W / 16; // µs
    const unit = us >= 1000 ? `${(us / 1000 / 10).toPrecision(3)} ms per division` : `${(us / 10).toPrecision(3)} µs per division`;
    ui.scope.show({ title: sk.trig === 'tx' ? 'triggered on TX start bit ↓' : sk.trig ? 'triggered on PB5 ↑' : 'free-running, newest at the right', unit, grid: N / 10, channels: [{ name: 'D13 · PB5', color: '#facc15', levels: lv.pb5, hi: '5 V' }, { name: 'D9 · PB1', color: '#4ade80', levels: lv.pb1, hi: '5 V' }, { name: 'TX · PD1', color: '#22d3ee', levels: lv.tx, hi: '5 V' }], marks: [] });
  }
  function watch() {
    if (!sim || !ui) return;
    const d = sim.cpu.data;
    ui.watch.show([
      { name: 'PC', width: 16, value: sim.cpu.pc, note: `byte address ${hexOf(sim.cpu.pc * 2, 4)}` },
      { name: 'SP', addr: '0x5E:5D', width: 16, value: d[0x5d] | (d[0x5e] << 8) },
      { name: 'SREG', addr: '0x5F', value: d[0x5f], bits: ['I', 'T', 'H', 'S', 'V', 'N', 'Z', 'C'] },
      { name: 'PORTB', addr: '0x25', value: d[0x25] }, { name: 'TCNT0', addr: '0x46', value: d[0x46] },
      { name: 'OCR1A', addr: '0x89:88', width: 16, value: d[0x88] | (d[0x89] << 8), note: 'PWM width on pin 9' },
      { name: 'ADC', addr: '0x79:78', width: 16, value: d[0x78] | (d[0x79] << 8) },
    ], 'Register watch · Bench (live)');
  }

  const boardUpdate = L.update;
  L.key = 'bench';
  L.initialExplode = 0;
  L.update = (dt, viewer) => {
    boardUpdate?.(dt, viewer);
    if (!sim) return false;
    if (running) {
      const target = Math.min(dt, 0.05) * F * S.speed;
      const t0 = performance.now(), end = sim.cpu.cycles + target;
      const c0 = sim.cpu.cycles, hi = { pb5: 0, pb1: 0 }; let n = 0;
      const { cpu, pb } = sim;
      while (cpu.cycles < end) {
        for (let i = 0; i < 400 && cpu.cycles < end; i++) { avrInstruction(cpu); cpu.tick(); }
        n++; if (pb.pinState(5) === PinState.High) hi.pb5++; if (pb.pinState(1) === PinState.High) hi.pb1++;
        if (performance.now() - t0 > 12) break; // keep the page responsive on a slow laptop
      }
      sim.simT += (cpu.cycles - c0) / F; sim.wallT += Math.min(dt, 0.05) * S.speed;
      if (n) { sim.highAcc.pb5 = hi.pb5 / n; sim.highAcc.pb1 = hi.pb1 / n; }
    }
    const lit = sim.highAcc.pb5;
    L.leds.ledL.emissive.setRGB(0.98 * lit, 0.8 * lit, 0);
    txFlash -= dt; L.leds.ledTX.emissive.setHex(txFlash > 0 ? 0xfacc15 : 0);
    L.leds.ledON.emissive.setHex(0x22c55e);
    wAcc += dt; if (wAcc > 0.15) { wAcc = 0; paintPanel(); watch(); scope(); }
    viewer.invalidate();
    return true;
  };
  const boardStop = L.stop;
  L.stop = () => { boardStop?.(); running = false; sim = null; el?.remove(); el = null; };
  const boardInit = L.init;
  L.init = (u) => { boardInit?.(u); ui = u; makePanel(); if (S.sketch === 'own') S.sketch = 'blink'; loadSketch(S.sketch); };
  L.act = (id, u) => { ui = u; if (SKETCHES[id]) { if (el) el.querySelector('#bSketch').value = id; loadSketch(id); } };
  return L;
}

export const BENCHINFO = {
  levelInfo(level) {
    if (level !== 'bench') return null;
    return {
      title: 'Bench: real programs', subtitle: 'avr8js 0.21.1 · cycle-accurate ATmega328P · runs offline', badge: 'Standard', noScale: false, unitMM: 1,
      what: 'The machine code of real compiled sketches (Arduino core, avr-gcc, the same options as the Arduino IDE) runs here on avr8js, a JavaScript simulation of the ATmega328P\'s core, timers, ports, USART and ADC, instruction by instruction. The L and TX LEDs on the model, the pins in the panel, the register watch and the oscilloscope all read the simulated chip.',
      why: 'The scripted acts of the other levels show ideas; the Bench shows the real thing: your sketch\'s actual instructions, actual register values and actual signal timing. It is the closest you can come to probing the chip without an oscilloscope on the desk.',
      deeper: ['"digitalWrite vs PORTB" puts the two ways of driving pin 13 side by side: about 51 cycles (3.2 µs) for each digitalWrite against 2 cycles (125 ns) for a direct register write. The ➜ digitalWrite journey explains the difference instruction by instruction.', 'Load your own sketch: Arduino IDE, Sketch > Export Compiled Binary, then "Load your .hex" (the file without "with_bootloader").', 'Speed: a modest laptop usually keeps up with real time; the status line says how close it is. 1/1000 speed lets you see the serial bits crawl across the oscilloscope.', 'The simulator is very accurate for the core and timers; the analogue parts (ADC noise, pin currents) are idealised.'],
      facts: [['Simulator', 'avr8js 0.21.1 (MIT), Wokwi'], ['Clock', '16 MHz'], ['Sketches', 'Blink, Fade, AnalogRead, Hello, digitalWrite vs PORTB'], ['Compiler', 'avr-gcc 7.3.0, Arduino AVR core'], ['Blink', '924 bytes of flash']],
      hint: 'Pick a sketch in the Bench panel (top left) or load your own .hex.',
      actions: [['blink', '▶ Blink'], ['fade', '▶ Fade (PWM)'], ['analog', '▶ AnalogRead'], ['hello', '▶ Hello (Serial)'], ['fastpin', '▶ digitalWrite vs PORTB']],
      space: 'Flight software is tested for months on simulators and "flat-sats" (the spacecraft\'s electronics laid out on a table) before launch, because after launch the only way to fix it is a software upload through a slow radio link. Instruction-accurate simulators like this one let engineers inject faults, such as a flipped register bit, and check that the software recovers.',
    };
  },
  PARTS: {},
};
