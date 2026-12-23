// worker.js — the board's own thread. The page sends commands; every 33 ms the worker sends a frame:
// the LEDs' brightness, bytes for the Serial Monitor, the upload's progress, and (when asked) the chip's state.
import { Engine } from './engine.js';

export function startBoardLoop(post) {
  let eng = null, inspect = false, lastFrame = 0, lastInspect = 0, labOn = false;
  let serial = [];
  let pendingReopen = null;               // the monitor's port, to reopen after an upload (as the IDE does)

  function frame(now) {
    const out = { type: 'frame', leds: eng.leds(), cycles: eng.cycles(), rate: eng.rate, paused: eng.paused, rails: eng.rails() };
    if (labOn) { out.lab = eng.labReport(); out.labStats = eng.labStats(); out.labPins = eng.labPins(); }
    if (serial.length) {
      let n = 0; for (const s of serial) n += s.length;
      const all = new Uint8Array(n); let o = 0;
      for (const s of serial) { all.set(s, o); o += s.length; }
      out.serial = all; serial = [];
    }
    const up = eng.uploadState();
    if (up && (up.status === 'running' || up.log || eng.reportUpload)) {
      out.upload = up;
      if (up.status !== 'running') {
        eng.reportUpload = false;
        if (pendingReopen) { eng.portOpen(pendingReopen); pendingReopen = null; }
      }
    }
    if (inspect && (now - lastInspect > 120 || eng.paused)) { out.inspect = eng.snapshot(); lastInspect = now; }
    post(out);
  }

  function loop() {
    if (!eng) return;
    const now = performance.now();
    eng.tick(now);
    const bytes = eng.portRead();
    if (bytes) serial.push(bytes);
    if (now - lastFrame >= 33) { lastFrame = now; frame(now); }
  }

  async function handle(m) {
    switch (m.type) {
      case 'init':
        eng = new Engine(m.wasm);
        await eng.ready;
        eng.newBoard(m.optiboot, m.sketch);
        setInterval(loop, 4);
        post({ type: 'ready' });
        post({ type: 'parts', parts: eng.parts() });
        break;
      case 'upload': {
        if (m.monitorBaud) { eng.portClose(); pendingReopen = m.monitorBaud; }
        const size = eng.upload(m.hex, m.verbose);
        eng.reportUpload = true;
        if (!size) { post({ type: 'upload-refused' }); if (pendingReopen) { eng.portOpen(pendingReopen); pendingReopen = null; } }
        break;
      }
      case 'port-open': eng.portOpen(m.baud); break;
      case 'port-close': eng.portClose(); break;
      case 'port-baud': eng.portBaud(m.baud); break;
      case 'port-write': eng.portWrite(m.bytes); break;
      case 'reset': eng.resetButton(m.pressed); break;
      case 'usb': eng.usb(m.on); break;
      case 'inspect': inspect = m.on; lastInspect = 0; break;
      case 'pause': eng.paused = m.on; eng.last = null; frame(performance.now()); break;
      case 'step': eng.step(); frame(performance.now()); break;
      case 'speed': eng.speed = m.speed; eng.last = null; break;
      case 'factory': eng.newBoard(m.optiboot, m.sketch); labOn = false; post({ type: 'parts', parts: eng.parts() }); post({ type: 'lab-reset' }); break;
      case 'part': eng.setPart(m.id, m.present); post({ type: 'parts', parts: eng.parts() }); break;
      case 'jack': eng.jack(m.plugged, m.volts); break;
      case 'meter': post({ type: 'meter', id: m.id, reading: eng.meter(m.mode, m.red, m.black) }); break;
      case 'lab-load': { const n = eng.labLoad(m.text); labOn = n > 0; post({ type: 'lab-loaded', n, seq: m.seq }); break; }
      case 'lab-button': eng.labButton(m.part, m.pressed); break;
      case 'lab-pot': eng.labPot(m.part, m.pos); break;
      case 'lab-psu': eng.labPsu(m.part, m.volts, m.amps, m.on); break;
      case 'lab-temp': eng.labTemp(m.part, m.celsius); break;
      case 'lab-set': eng.labSet(m.part, m.key, m.value); break;
    }
  }
  return handle;
}

// When this file runs as a worker, connect it to the page.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  const handle = startBoardLoop((msg) => self.postMessage(msg, msg.inspect ? [] : []));
  self.onmessage = (e) => handle(e.data);
}
