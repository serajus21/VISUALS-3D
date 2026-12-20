// Level 4: an Xtensa LX6 core, through its most unusual feature: the windowed register file.
// 64 physical address registers (AR0–AR63) arranged in a ring; a program sees only 16 of them (a0–a15)
// at a time, and a CALL8 rotates the window by 8. Register-window rules: Standard (Xtensa ISA reference).
// The program and the call depth are made up for the demonstration (Illustrative).
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, Swarm } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A box whose top is a canvas we can redraw (text panels in the scene).
export function liveBox(w, h, d, color, opts = {}) {
  const c = document.createElement('canvas');
  const ppu = opts.ppu || 64;
  c.width = Math.round(w * ppu); c.height = Math.round(d * ppu);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
  const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.5), roughness: 0.6 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, top, side, side, side]);
  const ctx = c.getContext('2d');
  m.userData.topMat = top;
  m.userData.draw = (fn) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = color; ctx.fillRect(0, 0, c.width, c.height); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, c.width - 3, c.height - 3); fn(ctx, c.width, c.height); tex.needsUpdate = true; };
  m.userData.text = (lines, ink = '#fff') => m.userData.draw((x, W, H) => {
    const n = lines.length; x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.forEach((l, i) => {
      const big = i === 0 && n > 1 ? 0.8 : 1;
      x.font = `${i === n - 1 && n > 1 ? 'bold ' : ''}${Math.min(H / (n + 0.6) * big, W / Math.max(4, l.length * 0.62))}px DejaVu Sans Mono, monospace`;
      x.fillStyle = i === 0 && n > 1 ? 'rgba(255,255,255,.75)' : ink;
      x.fillText(l, W / 2, H * (i + 0.8) / (n + 0.6));
    });
  });
  return m;
}

const FN = ['main', 'f', 'g', 'h', 'k', 'm', 'n', 'p'];
const FCOL = ['#2563eb', '#0e9f9a', '#16a34a', '#ca8a04', '#c2410c', '#be123c', '#7c3aed', '#db2777'];
// The script: call depth after each step, and what happens.
const STEPS = [
  { depth: 0, text: 'main() is running. Its window is a0–a15 = AR0–AR15 (WindowBase = 0, counted in groups of 4 registers). a1 is the stack pointer, a0 will hold return addresses. 48 more registers wait unused.' },
  { depth: 1, text: 'main puts two arguments in a10 and a11 and executes CALL8 f. WindowBase moves forward by 2 groups (8 registers). Now f sees AR8–AR23 as a0–a15: main\'s a10 is f\'s a2. The arguments arrived without being copied anywhere: the windows overlap.' },
  { depth: 2, text: 'f calls g (CALL8): the window moves 8 more. Each function gets 8 fresh registers for its own use, and shares 8 with its caller. No registers were saved to memory: compare your AVR, where every call PUSHes registers onto the stack in SRAM.' },
  { depth: 3, text: 'g calls h. WindowStart, a 16-bit register, has a 1 at the base group of each live frame, so the hardware knows which registers belong to whom.' },
  { depth: 4, text: 'h calls k. Five frames live in registers at once: main, f, g, h, k.' },
  { depth: 5, text: 'k calls m.' },
  { depth: 6, text: 'm calls n. The window now covers AR48–AR63: the top of the ring.' },
  { depth: 7, overflow: true, text: 'n calls p. p\'s window would be AR56–AR63 plus AR0–AR7 (the ring wraps), but AR0–AR7 still hold main\'s registers. The hardware raises a WINDOW OVERFLOW exception: a short handler stores main\'s registers to main\'s stack frame in SRAM (yellow), clears main\'s WindowStart bit, and returns. p continues as if nothing happened. Deep call chains cost memory traffic; shallow ones cost none.' },
  { depth: 0, underflow: true, text: 'p, n, m, k, h, g and f return one by one with RETW, each moving the window back by the amount in the top two bits of its a0. When f returns to main, main\'s registers are no longer in the ring: a WINDOW UNDERFLOW exception reloads them from the stack, and main carries on.' },
];

export function buildCore(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.coreUI || (state.coreUI = { step: 0, cores: 0 });
  const R = 9.5;
  const regs = [];
  const ring = new THREE.Group();
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 - Math.PI / 2;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.4, 0.7), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }));
    m.position.set(Math.cos(a) * R, 0.2, Math.sin(a) * R); m.rotation.y = -a; ring.add(m); regs.push(m);
  }
  // group ticks every 4 registers and AR numbers every 8
  for (let gI = 0; gI < 16; gI++) {
    const a = (gI * 4 / 64) * Math.PI * 2 - Math.PI / 2 - Math.PI / 64;
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 1.3), new THREE.MeshBasicMaterial({ color: 0x64748b })); t.position.set(Math.cos(a) * R, 0.3, Math.sin(a) * R); t.rotation.y = -a; ring.add(t);
  }
  add(ring, { id: 'ring', info: 'cring', name: '64 physical registers AR0–AR63', labelAnchor: V(0, 0.4, -R) });
  for (let k = 0; k < 8; k++) {
    const a = (k * 8 / 64) * Math.PI * 2 - Math.PI / 2;
    const lb = block(2.2, 0.05, 0.9, '#0f172a', `AR${k * 8}`, '', { ppm: 60 }); lb.position.set(Math.cos(a) * (R + 1.9), 0.03, Math.sin(a) * (R + 1.9)); group.add(lb);
  }

  const panel = liveBox(12, 0.3, 7.5, '#0f1a2e', { ppu: 70 }); panel.position.set(0, 0.15, 0);
  add(panel, { id: 'panel', info: 'cpanel', name: 'Window registers', label: false });
  const stack = liveBox(7, 0.6, 3.2, '#3f3a1e', { ppu: 70 }); stack.position.set(R + 9, 0.3, 4);
  add(stack, { id: 'stack', info: 'cstack', name: 'Stack in SRAM' });
  const cores = [liveBox(6.5, 0.6, 3, '#78350f', { ppu: 70 }), liveBox(6.5, 0.6, 3, '#78350f', { ppu: 70 })];
  cores[0].position.set(-R - 9, 0.3, -3); cores[1].position.set(-R - 9, 0.3, 2);
  add(cores[0], { id: 'pro', info: 'ccore', extra: 0, name: 'PRO_CPU' });
  add(cores[1], { id: 'app', info: 'ccore', extra: 1, name: 'APP_CPU' });
  const units = [['Fetch · decode', '24- and 16-bit instructions'], ['ALU · shifter', '32-bit'], ['MUL · MAC16', 'multiply'], ['FPU', 'single-precision float'], ['Load/store', 'to cache and SRAM']];
  units.forEach(([t, sub], i) => { const b = block(5.2, 0.5, 1.9, '#334155', t, sub, { ppm: 60 }); b.position.set(-8 + i * 4, 0.25, R + 4.2); b.scale.x = 0.7; add(b, { id: 'u' + i, info: 'cunit', extra: i, name: t, label: false }); });

  const spill = new Swarm(group, 0xfacc15, 8, 0.3);

  const hex = (v) => '0x' + v.toString(16).toUpperCase().padStart(4, '0');
  function draw(ui) {
    const st = STEPS[S.step];
    const d = st.depth;
    const wb = (d * 2) % 16;
    // which function owns each physical register (live frames only)
    const owner = new Array(64).fill(-1);
    const frames = st.underflow ? [0] : Array.from({ length: d + 1 }, (_, i) => i);
    for (const f of frames) {
      if (st.overflow && f === 0) continue;
      const base = (f * 8) % 64;
      const len = f === d ? 16 : 8;
      for (let r = 0; r < len; r++) owner[(base + r) % 64] = f;
    }
    let ws = 0; for (const f of frames) if (!(st.overflow && f === 0)) ws |= 1 << ((f * 2) % 16);
    regs.forEach((m, i) => {
      const inWin = ((i - wb * 4 + 64) % 64) < 16;
      const o = owner[i];
      m.material.color.set(o < 0 ? '#334155' : FCOL[o]);
      m.material.emissive.set(inWin ? '#333' : '#000');
      m.position.y = inWin ? 0.55 : 0.2; m.scale.y = inWin ? 1.8 : 1;
    });
    const top = d;
    panel.userData.draw((x, W, H) => {
      x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillStyle = '#e2e8f0'; x.font = `bold ${H * 0.075}px DejaVu Sans Mono, monospace`;
      x.fillText(`running: ${FN[top]}()   WindowBase = ${wb}`, W * 0.05, H * 0.1);
      x.font = `${H * 0.058}px DejaVu Sans Mono, monospace`; x.fillStyle = 'rgba(226,232,240,.75)';
      x.fillText(`WindowStart = ${ws.toString(2).padStart(16, '0')}`, W * 0.05, H * 0.2);
      for (let r = 0; r < 16; r++) {
        const phys = (wb * 4 + r) % 64; const o = owner[phys];
        const col = r < 8 ? 0 : 1, row = r % 8;
        x.fillStyle = o < 0 ? '#64748b' : FCOL[o];
        x.fillRect(W * (0.05 + col * 0.47), H * (0.28 + row * 0.085), W * 0.03, H * 0.06);
        x.fillStyle = '#e2e8f0';
        const role = r === 0 ? ' ret addr' : r === 1 ? ' stack ptr' : (r >= 2 && r <= 7 && top > 0) ? ' arg/local' : r >= 8 ? ' → next call' : '';
        x.fillText(`a${r}`.padEnd(4) + `= AR${phys}`.padEnd(7) + role, W * (0.1 + col * 0.47), H * (0.31 + row * 0.085));
      }
    });
    stack.userData.text(['main()\'s stack frame in SRAM', st.overflow ? 'holds main\'s a0–a7 (spilled)' : st.underflow ? 'reloaded into AR0–AR7' : 'not needed yet'], st.overflow ? '#fde047' : '#fff');
    spill.stop();
    if (st.overflow) spill.start([regs[3].position.clone().setY(1.2), V(R + 3, 2.5, 3), stack.position.clone().setY(1)], 1.6, true);
    if (st.underflow) spill.start([stack.position.clone().setY(1), V(R + 3, 2.5, 3), regs[3].position.clone().setY(1.2)], 1.6, true);
    const c = S.cores;
    cores[0].userData.text(['PRO_CPU · core 0', c ? 'Wi-Fi task (lwIP, driver)' : 'idle task']);
    cores[1].userData.text(['APP_CPU · core 1', c ? 'loopTask: your loop()' : 'this ring: your code']);
    ui?.watch.show([
      { name: 'WindowBase', addr: 'SR 72', value: wb, width: 16, note: 'which group of 4 is a0' },
      { name: 'WindowStart', addr: 'SR 73', value: ws, width: 16, note: 'one bit per live frame' },
      { name: 'a1 (SP)', value: 0xFFB0 - top * 0x20, width: 16, note: `stack pointer of ${FN[top]}() (low half, Illustrative)` },
    ], `Register watch · ${FN[top]}()`);
    ui?.caption(S.step + 1, STEPS.length, st.text, 'Standard');
  }
  const act = (id, ui) => {
    if (id === 'step') { S.step = (S.step + 1) % STEPS.length; draw(ui); }
    else if (id === 'reset') { S.step = 0; draw(ui); }
    else if (id === 'cores') {
      S.cores = S.cores ? 0 : 1; draw(ui);
      if (S.cores) ui.caption(1, -1, 'Two cores, two rings. Each LX6 core has its own 64 registers, its own window, its own caches and interrupt controller; they share SRAM, flash and peripherals. FreeRTOS decides which task runs on which core: in the Arduino core, your loop() is pinned to core 1 and the Wi-Fi stack mostly runs on core 0, so a slow Wi-Fi operation does not stall your loop. Use xTaskCreatePinnedToCore() to place your own tasks.', 'Standard');
    }
  };
  const update = (dt, viewer) => { const m = spill.update(dt); if (m) viewer.invalidate(); return m; };
  const init = (ui) => draw(ui);
  return { key: 'core', group, parts, frameScale: 0.78, viewDir: V(0, 1, 0.5), initialExplode: 0, update, act, init, stop: () => spill.stop() };
}

export const COREINFO = {
  levelInfo(level) {
    if (level !== 'core') return null;
    return {
      title: 'Xtensa LX6 core', subtitle: 'two of them · 32-bit · up to 240 MHz · windowed registers', badge: 'Standard', noScale: true,
      what: 'A 32-bit processor core designed by Tensilica (now part of Cadence) and configured by Espressif: 32-bit ALU, multiplier and multiply-accumulate unit, single-precision floating-point unit, and an instruction set with both 24-bit and 16-bit ("narrow") instructions to keep code small. Its most unusual feature is shown here: a ring of 64 registers seen through a sliding window of 16.',
      why: 'Function calls are the most common thing a program does, and saving and restoring registers on every call costs memory traffic. A register window makes most calls cost nothing: the callee simply looks at fresh registers. The idea comes from the Berkeley RISC project and Sun\'s SPARC.',
      deeper: [
        'Press "Step the program" nine times: watch the window move, overflow and underflow.',
        'Your Uno\'s AVR has 32 fixed 8-bit registers; avr-gcc saves the ones a function needs with PUSH and POP, about 2 cycles each.',
        'Tensilica cores are configurable: a chip designer chooses options (FPU, MAC, number of registers, caches) and can even add custom instructions. The ESP32\'s choice of options is documented in ESP-IDF\'s toolchain (xtensa-esp32-elf).',
        'Instruction set facts: Standard. Pipeline depth and internal layout of Espressif\'s configuration are not published (the unit blocks shown are Illustrative).',
      ],
      facts: [['Cores', '2 (PRO_CPU, APP_CPU), symmetric'], ['Clock', '80, 160 or 240 MHz'], ['Address registers', '64 physical, 16 visible (a0–a15)'], ['Calls', 'CALL0 / CALL4 / CALL8 / CALL12 rotate by 0, 4, 8, 12'], ['Instructions', '24-bit, plus 16-bit "narrow" forms'], ['CoreMark per MHz', '2.25 per core']],
      actions: [['step', '▶ Step the program (CALL8, overflow, RETW)'], ['reset', '↺ Back to main()'], ['cores', '⇉ Two cores, two tasks']],
      space: 'Register files are made of flip-flops and SRAM-like cells, and a single particle can flip one bit. Processors for space use triple modular redundancy (three copies of each bit and a vote) or run two cores in lock-step and compare every result. The ESP32\'s two cores are independent, not lock-stepped, but the idea of a second core checking the first is common in space and car electronics.',
    };
  },
  PARTS: {
    cring: () => ({ title: 'Physical register file', subtitle: 'AR0–AR63, 32 bits each', badge: 'Standard', what: '64 general registers arranged as 16 groups of 4. The raised, lit ones are the 16 your current function can use, a0 to a15. Colours show which function owns which registers.', why: 'More registers than an instruction can name: instructions have 4-bit register fields (16 names), and the window decides which physical registers those names mean.' }),
    cpanel: () => ({ title: 'The current window', subtitle: 'a0–a15 → AR numbers', badge: 'Standard', what: 'How each name your code uses maps to a physical register right now. By the Xtensa calling convention a0 holds the return address, a1 the stack pointer, a2–a7 incoming arguments; a8–a15 become the next callee\'s a0–a7.', why: 'This mapping is the whole trick: overlapping windows pass arguments and results without copying.' }),
    cstack: () => ({ title: 'The stack in SRAM', subtitle: 'used only on overflow', badge: 'Standard', what: 'Each function reserves a small save area on its stack. It is written only when the ring runs out (window overflow) and read back on underflow.', why: 'So that recursion and deep call chains still work, at a cost only when they happen.' }),
    ccore: (s, i) => ({ title: i ? 'APP_CPU (core 1)' : 'PRO_CPU (core 0)', subtitle: 'identical Xtensa LX6 cores', badge: 'Standard', what: i ? 'In the Arduino core, setup() and loop() run here, in a FreeRTOS task called loopTask.' : 'Starts first after reset and, by default, runs the Wi-Fi and Bluetooth stacks.', why: 'Two cores let radio software and your code run side by side.' }),
    cunit: (s, i) => ({ title: ['Fetch and decode', 'ALU and shifter', 'Multiplier and MAC16', 'Floating-point unit', 'Load/store unit'][i], subtitle: 'part of each core · layout Illustrative', badge: 'Illustrative', what: ['Reads instructions (from the instruction cache or internal SRAM) and works out what each one asks for; instructions are 24 or 16 bits long.', 'Adds, subtracts, compares, shifts and does logic on 32-bit values in one cycle.', '32 × 32-bit multiply, and a 16-bit multiply-accumulate unit for signal processing.', 'Single-precision (32-bit float) add, multiply and fused multiply-add in hardware. double is done in software: much slower.', 'Moves data between registers and memory: internal SRAM directly, flash through the cache.'][i], why: 'The parts every processor has; the ESP32\'s choice of options (FPU, MAC16) is Standard.' }),
  },
};
