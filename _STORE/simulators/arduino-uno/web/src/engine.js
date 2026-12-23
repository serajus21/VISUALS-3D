// engine.js — the board in WebAssembly (build/uno.wasm), paced to the wall clock.
// Runs inside a Web Worker (worker.js), or on the page itself where workers are not allowed.

const HZ = 16e6;
const PHASES = ['Resetting the board', 'Synchronising with Optiboot', 'Reading the chip', 'Writing',
                'Verifying', 'Done'];

export class Engine {
  constructor(wasmBytes) {
    this.ready = WebAssembly.instantiate(wasmBytes, {}).then(({ instance }) => {
      this.x = instance.exports;
      this.enc = new TextEncoder();
      this.speed = 1;            // simulated seconds per real second
      this.paused = false;
      this.last = null;          // performance.now() of the previous tick
      this.rate = 1;             // speed achieved, smoothed
      this.uploadSeen = -1;
    });
  }
  mem() { return new Uint8Array(this.x.memory.buffer); }
  put(data) {
    const b = typeof data === 'string' ? this.enc.encode(data) : data;
    const n = Math.min(b.length, this.x.sim_buffer_size());
    this.mem().set(b.subarray(0, n), this.x.sim_buffer());
    return n;
  }

  newBoard(optiboot, sketchHex) {
    this.x.sim_new_board();
    this.x.sim_flash_hex(this.put(optiboot));
    if (sketchHex) this.x.sim_flash_hex(this.put(sketchHex));
    this.last = null;
  }

  // Run as much simulated time as the wall clock asks for, within a budget of real milliseconds.
  tick(now, budgetMs = 12) {
    if (this.last === null) { this.last = now; return; }
    const wall = Math.min(now - this.last, 100);       // after a pause in the tab, do not try to catch up
    this.last = now;
    if (this.paused) { this.rate = 0; return; }
    let want = Math.round(wall * 1e-3 * HZ * this.speed);
    const t0 = performance.now();
    let done = 0;
    while (done < want) {
      const chunk = Math.min(want - done, 32000);      // 2 ms of board time per call
      this.x.sim_run(chunk);
      done += chunk;
      if (performance.now() - t0 > budgetMs) break;    // the machine is slower than the board: fall behind gracefully
    }
    const achieved = wall > 0 ? done / (wall * 1e-3 * HZ) : this.speed;
    this.rate = this.rate * 0.85 + achieved * 0.15;
  }

  step() { this.x.sim_step(); }
  cycles() { return this.x.sim_cycles(); }

  // ---- the serial port ----
  portOpen(baud) { this.x.sim_port_open(baud); }
  portClose() { this.x.sim_port_close(); }
  portBaud(baud) { this.x.sim_port_baud(baud); }
  portWrite(bytes) { return this.x.sim_port_write(this.put(bytes)); }
  portRead() {
    const n = this.x.sim_port_read();
    return n ? this.mem().slice(this.x.sim_buffer(), this.x.sim_buffer() + n) : null;
  }

  // ---- upload ----
  upload(hexText, verbose) {
    const size = this.x.sim_upload(this.put(hexText), verbose ? 1 : 0);
    this.uploadSeen = 0;
    return size;
  }
  uploadState() {
    const s = this.x.sim_upload_status();
    if (s < 0) return null;
    const ptr = this.x.sim_upload_log(), len = this.x.sim_upload_log_len();
    const log = len > this.uploadSeen ? new TextDecoder().decode(this.mem().subarray(ptr + this.uploadSeen, ptr + len)) : '';
    this.uploadSeen = len;
    const phase = this.x.sim_upload_phase();
    return { status: s === 0 ? 'running' : s === 1 ? 'ok' : 'failed', phase, phaseName: PHASES[phase] || '',
             progress: this.x.sim_upload_progress() / 1000, log, ms: this.x.sim_upload_ms() };
  }

  // ---- the board ----
  resetButton(pressed) { this.x.sim_reset_button(pressed ? 1 : 0); }
  usb(on) { this.x.sim_usb(on ? 1 : 0); this.last = null; }
  leds() {
    this.x.sim_leds();
    return Array.from(new Uint32Array(this.x.memory.buffer, this.x.sim_led_microamps(), 4));   // average current, µA
  }

  // ---- parts (Phase 3a) ----
  parts() {
    const n = this.x.sim_part_count(), m = new Uint8Array(this.x.memory.buffer), out = [];
    for (let i = 0; i < n; i++) {
      let p = this.x.sim_part_name(i), name = '';
      while (m[p]) name += String.fromCharCode(m[p++]);
      out.push({ id: i, name, present: !!this.x.sim_part_present(i) });
    }
    return out;
  }
  setPart(id, present) { this.x.sim_part(id, present ? 1 : 0); }
  jack(plugged, volts) { this.x.sim_jack(plugged ? 1 : 0, Math.round(volts * 1000)); }
  rails() { return Array.from(new Float64Array(this.x.memory.buffer, this.x.sim_rails(), 8)); }

  // ---- the multimeter (Phase 3b, D49): mode 0 volts, 1 ohms, 2 diode, 3 continuity; nets by name ----
  meter(mode, red, black) {
    this.put(red + '\0' + black + '\0');
    const r = new Float64Array(this.x.memory.buffer, this.x.sim_meter(mode), 6);
    return { value: r[0], amps: r[1], range: r[2], over: !!r[3], beep: !!r[4], ok: !!r[5] };
  }

  // ---- the Circuit Lab (Phase 4) ----
  labLoad(text) { return this.x.sim_lab_load(this.put(text + '\n')); }
  labButton(part, pressed) { this.x.sim_lab_button(part, pressed ? 1 : 0); }
  labPot(part, pos) { this.x.sim_lab_pot(part, Math.round(Math.max(0, Math.min(1, pos)) * 1000)); }
  labTemp(part, celsius) { this.x.sim_lab_temp(part, Math.round(celsius * 1000)); }
  labSet(part, key, value) { this.x.sim_lab_set(part, key, value); }      // Phase 5b: LAB_SET_* in lab.h
  labPsu(part, volts, amps, on) { this.x.sim_lab_psu(part, Math.round(volts * 1000), Math.round(amps * 1000), on ? 1 : 0); }
  labReport() {
    const n = this.x.sim_lab_report();
    return n ? Array.from(new Float64Array(this.x.memory.buffer, this.x.sim_lab_report_ptr(), n)) : null;
  }
  labStats() { return [this.x.sim_lab_stats(0), this.x.sim_lab_stats(1), this.x.sim_lab_stats(2)]; }
  labPins() { return this.x.sim_lab_pins(); }

  // ---- the Inspector ----
  snapshot() {
    const m = this.x.memory.buffer;
    const pins = new Uint32Array(m, this.x.sim_pins(), 3);
    const diags = [];
    const nd = this.x.sim_diag_count();
    for (let i = Math.max(0, nd - 8); i < nd; i++) {
      const p = this.x.sim_diag(i);
      const dv = new DataView(m, p, 16);
      diags.push({ cycle: Number(dv.getBigUint64(0, true)), pc: dv.getUint16(8, true), code: dv.getUint16(10, true),
                   arg: dv.getUint32(12, true) });
    }
    return {
      data: new Uint8Array(m, this.x.sim_data_ptr(), 0x900).slice(),
      eeprom: new Uint8Array(m, this.x.sim_eeprom_ptr(), 1024).slice(),
      pc: this.x.sim_pc(), state: this.x.sim_state(), cycles: this.cycles(),
      pins: [pins[0], pins[1], pins[2]], resetVolts: this.x.sim_reset_volts(),
      opcode: new Uint16Array(m, this.x.sim_flash_ptr(), 16384)[this.x.sim_pc() & 0x3fff],
      serial: [this.x.sim_serial_stats(0), this.x.sim_serial_stats(1), this.x.sim_serial_stats(2)],
      diagTotal: this.x.sim_diag_total(), diags,
    };
  }
}
