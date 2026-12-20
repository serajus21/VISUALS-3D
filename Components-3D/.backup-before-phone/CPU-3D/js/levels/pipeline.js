// Level 3: a tiny out-of-order pipeline, simulated cycle by cycle (Illustrative).
// Rows = instructions in program order (oldest at the back). Columns = stage groups.
// The machine: 4-wide fetch/decode/rename/retire, 4 ALU ports, 2 load ports, 1 store port.
import * as THREE from 'three';
import { makePart, MAT } from './common.js';
import { mmTexture } from '../util/textures.js';

const STAGE_KEYS = ['F', 'D', 'R', 'S', 'X', 'C', 'T'];
const STAGE_NAMES = { F: 'FETCH', D: 'DECODE', R: 'RENAME', S: 'WAIT', X: 'EXECUTE', C: 'DONE', T: 'RETIRE' };
const COLX = { F: -9, D: -6, R: -3, S: 0, X: 3, C: 6, T: 9 };
const ROW = 0.85, Z0 = -5.6, ROWS = 14;
const WINDOW = 13; // instructions in flight drawn (a real core holds up to 352)
const WIDTH = 4;

// The program: sum three array elements, then store the sum.
const CODE = [
  { text: 'mov rax, [rsi]', kind: 'load', dst: ['rax'], src: ['rsi'] },
  { text: 'add rbx, rax', kind: 'alu', dst: ['rbx', 'flags'], src: ['rbx', 'rax'] },
  { text: 'add rsi, 8', kind: 'alu', dst: ['rsi', 'flags'], src: ['rsi'] },
  { text: 'dec rcx', kind: 'alu', dst: ['rcx', 'flags'], src: ['rcx'] },
  { text: 'jnz loop', kind: 'branch', dst: [], src: ['flags'] },
  { text: 'mov [rdi], rbx', kind: 'store', dst: [], src: ['rdi', 'rbx'] },
  { text: 'xor eax, eax', kind: 'alu', dst: ['rax', 'flags'], src: [] },
  { text: 'ret', kind: 'branch', dst: [], src: [] },
];
const ITERATIONS = 3;

const STATE_COLOUR = {
  front: new THREE.Color(0xf5a524), wait: new THREE.Color(0x64748b), ready: new THREE.Color(0xa78bfa),
  exec: new THREE.Color(0x22d3ee), done: new THREE.Color(0x22c55e), retired: new THREE.Color(0x94a3b8), wrong: new THREE.Color(0xef4444),
};

function tileTexture(text, tag) {
  return mmTexture(2.5, 0.62, 110, (ctx, W, H) => {
    ctx.fillStyle = '#d9dee6'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, 0, 0.5, H);
    ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 0.22px "DejaVu Sans Mono", monospace';
    ctx.textAlign = 'center'; ctx.fillText(tag, 0.25, H / 2);
    ctx.textAlign = 'left'; ctx.fillStyle = '#0b1220';
    ctx.font = 'bold 0.205px "DejaVu Sans Mono", monospace';
    ctx.fillText(text, 0.6, H / 2);
  });
}

function stripTexture(name) {
  return mmTexture(2.7, ROWS * ROW + 1.4, 40, (ctx, W, H) => {
    ctx.fillStyle = '#152033'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(148,163,184,.18)'; ctx.lineWidth = 0.02;
    for (let r = 0; r <= ROWS; r++) { const y = 1.4 + r * ROW - ROW / 2; ctx.beginPath(); ctx.moveTo(0.1, y); ctx.lineTo(W - 0.1, y); ctx.stroke(); }
    ctx.fillStyle = '#e2e8f0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 0.42px "DejaVu Sans", sans-serif';
    ctx.fillText(name, W / 2, 0.6);
  });
}

export function buildPipeline() {
  const group = new THREE.Group();
  const parts = [];

  // Stage columns (clickable for explanations).
  for (const k of STAGE_KEYS) {
    const h = ROWS * ROW + 1.4;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.06, h), [0, 0, 0, 0, 0, 0].map((_, i) => (i === 2 ? MAT.textured(stripTexture(STAGE_NAMES[k]), { roughness: 0.9 }) : new THREE.MeshStandardMaterial({ color: 0x0f172a }))));
    strip.position.set(COLX[k], -0.03, Z0 - 1.4 + h / 2 - ROW / 2);
    group.add(strip);
    parts.push(makePart(strip, { id: `stage-${k}`, info: 'stage', extra: k, name: STAGE_NAMES[k][0] + STAGE_NAMES[k].slice(1).toLowerCase(), label: false }));
  }
  // The span covered by the reorder buffer: from rename to retire.
  const robMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.08, depthWrite: false });
  const rob = new THREE.Mesh(new THREE.BoxGeometry(COLX.T - COLX.R + 2.9, 0.02, ROWS * ROW + 1.6), robMat);
  rob.position.set((COLX.R + COLX.T) / 2, 0.005, Z0 - 1.4 + (ROWS * ROW + 1.4) / 2 - ROW / 2);
  group.add(rob);

  const tileGeo = new THREE.BoxGeometry(2.5, 0.22, 0.62);
  const tiles = new Map(); // seq -> mesh
  let sim, playing = false, acc = 0, ui = null, missMode = false;

  function reset() {
    for (const m of tiles.values()) { group.remove(m); m.geometry !== tileGeo && m.geometry.dispose(); m.material.forEach?.((x) => x.dispose()); }
    tiles.clear();
    sim = { cycle: 0, seq: 0, pc: 0, iter: 1, list: [], retired: 0, fetchStall: 0, finished: false, wrongMode: false, loadsFetched: 0 };
  }

  // ---------- The simulator ----------
  function fetch(events) {
    if (sim.fetchStall > 0) { sim.fetchStall--; return; }
    let n = 0;
    const inFlight = sim.list.filter((d) => d.stage !== 'gone' && d.stage !== 'T' && !d.flushed).length;
    if (inFlight >= WINDOW) { if (!sim.saidFull) { events.push(`The window is full: ${WINDOW} instructions are in flight, so fetching pauses until the oldest retire. (A real Willow Cove holds up to 352.)`); sim.saidFull = true; } return; }
    while (n < WIDTH && sim.pc < CODE.length && inFlight + n < WINDOW) {
      const c = CODE[sim.pc];
      const live = sim.list.filter((d) => !d.flushed);
      const deps = c.src.map((r) => { for (let i = live.length - 1; i >= 0; i--) if (live[i].dst.includes(r)) return live[i]; return null; }).filter(Boolean);
      let lat = 1;
      if (c.kind === 'load') { sim.loadsFetched++; lat = missMode && !sim.wrongMode && sim.iter === 2 ? 40 : 5; }
      const d = { seq: sim.seq++, pc: sim.pc, text: c.text, kind: c.kind, dst: c.dst, deps, lat, stage: 'F', iter: sim.iter, wrong: sim.wrongMode, miss: lat > 5 };
      sim.list.push(d);
      n++;
      if (sim.pc === 4) {
        // Predictor: "it jumped back before, so it will again". True for passes 1 and 2, false on pass 3.
        d.mispredicted = !sim.wrongMode && sim.iter === ITERATIONS;
        if (d.mispredicted) sim.wrongMode = true;
        sim.pc = 0; sim.iter++;
        break; // a taken branch ends this cycle's fetch group
      }
      sim.pc++;
      if (sim.pc === CODE.length) break;
    }
  }

  function step() {
    if (sim.finished) return;
    sim.cycle++;
    const t = sim.cycle;
    const ev = [];
    const live = sim.list.filter((d) => !d.flushed && d.stage !== 'gone');

    // 1. Retire, oldest first, in order.
    let r = 0;
    for (const d of live) {
      if (d.stage === 'T') continue;
      if (d.stage === 'C' && r < WIDTH) { d.stage = 'T'; d.retiredAt = t; r++; sim.retired++; continue; }
      if (d.stage !== 'C' && r === 0 && live.some((x) => x.seq > d.seq && x.stage === 'C')) ev.push(`Retirement waits: "${d.text}" (row ${rowOf(d) + 1}) is the oldest and not finished, so the finished younger instructions behind it must wait. Results become official only in program order.`);
      break;
    }
    // 2. Finish execution; a mispredicted branch flushes everything younger.
    for (const d of live) {
      if (d.stage === 'X' && d.doneAt <= t) {
        d.stage = 'C';
        if (d.mispredicted) {
          const gone = sim.list.filter((x) => x.seq > d.seq && !x.flushed);
          gone.forEach((x) => { x.flushed = true; x.flushedAt = t; });
          sim.pc = 5; sim.wrongMode = false; sim.fetchStall = 1;
          ev.push(`Branch misprediction! "jnz loop" on pass ${ITERATIONS} does NOT jump (rcx reached 0), but the predictor guessed it would. The ${gone.length} red instructions fetched after it are thrown away, and fetching restarts at "mov [rdi], rbx".`);
        }
      }
    }
    // 3. Issue ready micro-ops to free ports, oldest first.
    const free = { alu: 4, branch: 4, load: 2, store: 1 };
    const waiting = live.filter((d) => d.stage === 'S' && !d.flushed);
    for (const d of waiting) {
      const ready = d.deps.every((p) => !p.flushed && (p.stage === 'gone' || ((p.stage === 'X' || p.stage === 'C' || p.stage === 'T') && p.doneAt <= t)));
      const pool = d.kind === 'branch' ? 'alu' : d.kind;
      if (ready && free[pool] > 0) {
        free[pool]--;
        d.stage = 'X'; d.issuedAt = t; d.doneAt = t + d.lat;
        const older = waiting.filter((o) => o.seq < d.seq && o.stage === 'S');
        if (older.length && !d.wrong) ev.push(`Out of order: "${d.text}" starts executing before the older "${older[0].text}", which is still waiting for its input.`);
        if (d.kind === 'load') ev.push(d.miss ? `"${d.text}" misses the L1 and L2 caches: about ${d.lat} cycles to fetch the line from L3.` : `"${d.text}" starts: an L1 cache hit takes ${d.lat} cycles.`);
      }
    }
    // 4-6. Advance the front end, back to front.
    const fe = live.filter((d) => !d.flushed);
    for (const d of fe) if (d.stage === 'R') d.stage = 'S';
    let k = 0; for (const d of fe) if (d.stage === 'D' && k < WIDTH) { d.stage = 'R'; k++; }
    k = 0; for (const d of fe) if (d.stage === 'F' && k < WIDTH) { d.stage = 'D'; k++; }
    // 7. Fetch new instructions.
    const before = sim.seq;
    fetch(ev);
    if (sim.seq > before && sim.list[sim.list.length - 1].wrong && !ev.some((e) => e.includes('predicted'))) {
      if (!sim.saidWrong) { ev.push('The predictor guessed "jnz loop" will jump back again, so fetching continues with another pass. Red tiles mark this guessed path: it is wrong, but the core does not know yet.'); sim.saidWrong = true; }
    }
    // Remove instructions that retired or were flushed a while ago.
    for (const d of sim.list) {
      if ((d.stage === 'T' && t - d.retiredAt >= 2) || (d.flushed && t - d.flushedAt >= 1)) d.stage = 'gone';
    }
    if (sim.pc >= CODE.length && sim.list.every((d) => d.stage === 'gone' || d.stage === 'T' || d.flushed)) {
      sim.finished = true; playing = false;
      const n = sim.retired;
      ev.push(`Finished: ${n} instructions retired in ${t} cycles, ${(n / t).toFixed(2)} per cycle. ${missMode ? 'The cache miss cost most of that time, even though the core worked around it.' : 'Try "A load misses the cache" to see the core work around a long wait.'}`);
    }
    if (!ev.length) ev.push(defaultLine(live));
    sim.lastEvents = ev;
    // Show the most instructive event of this cycle.
    const rank = (e) => ['misprediction', 'Finished', 'misses', 'Out of order', 'guessed', 'window', 'Retirement waits', 'hit takes'].findIndex((k) => e.includes(k));
    const best = ev.slice().sort((a, b) => ((rank(a) + 99) % 99) - ((rank(b) + 99) % 99))[0];
    say(best);
  }

  function defaultLine(live) {
    const ex = live.filter((d) => d.stage === 'X').length;
    return `${ex} executing · ${live.filter((d) => d.stage === 'S').length} waiting · ${sim.retired} retired so far.`;
  }
  function rowOf(d) { return visible().indexOf(d); }
  function visible() { return sim.list.filter((d) => d.stage !== 'gone'); }
  function say(text) {
    if (!ui) return;
    const ipc = sim.cycle ? (sim.retired / sim.cycle).toFixed(2) : '0.00';
    ui.caption(sim.cycle, null, `${text}  [retired ${sim.retired}, ${ipc} per cycle]`);
  }

  // ---------- Drawing ----------
  const target = new THREE.Vector3();
  function colourOf(d) {
    if (d.flushed || d.wrong) return STATE_COLOUR.wrong;
    if (d.stage === 'F' || d.stage === 'D' || d.stage === 'R') return STATE_COLOUR.front;
    if (d.stage === 'S') return STATE_COLOUR.wait;
    if (d.stage === 'X') return STATE_COLOUR.exec;
    if (d.stage === 'C') return STATE_COLOUR.done;
    return STATE_COLOUR.retired;
  }
  function draw(dt) {
    const vis = visible();
    const keep = new Set(vis.map((d) => d.seq));
    for (const [seq, m] of tiles) if (!keep.has(seq)) { group.remove(m); m.material.forEach((x) => { x.map?.dispose(); x.dispose(); }); tiles.delete(seq); }
    let moving = false;
    vis.forEach((d, row) => {
      let m = tiles.get(d.seq);
      if (!m) {
        const top = new THREE.MeshStandardMaterial({ map: tileTexture(d.text, d.pc < 5 ? String(d.iter) : 'E'), roughness: 0.5 });
        const side = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
        m = new THREE.Mesh(tileGeo, [side, side, top, side, side, side]);
        m.position.set(COLX.F - 2.6, 0.12, Z0 + row * ROW);
        group.add(m); tiles.set(d.seq, m);
      }
      const st = d.stage === 'gone' ? 'T' : d.stage;
      target.set(COLX[st], d.stage === 'X' ? 0.3 : 0.12, Z0 + row * ROW);
      if (m.position.distanceTo(target) > 0.01) { m.position.lerp(target, Math.min(1, dt * 7)); moving = true; }
      const top = m.material[2];
      top.color.lerp(colourOf(d), Math.min(1, dt * 6));
      const fade = d.flushed || d.stage === 'T';
      top.transparent = fade; top.opacity = fade ? 0.55 : 1;
      top.emissive = top.emissive || new THREE.Color();
      top.emissive.copy(d.stage === 'X' ? STATE_COLOUR.exec : STATE_COLOUR.retired).multiplyScalar(d.stage === 'X' ? 0.25 : 0);
    });
    return moving;
  }

  reset();

  return {
    key: 'pipeline', group, parts, frameScale: 0.74, viewDir: new THREE.Vector3(0, 1.6, 0.75),
    update(dt, viewer) {
      let busy = false;
      if (playing) { acc += dt; busy = true; if (acc > 0.75) { acc = 0; step(); } }
      if (draw(dt)) busy = true;
      return busy;
    },
    act(id, u) {
      ui = u;
      if (id === 'step') { playing = false; step(); }
      else if (id === 'play') { playing = !playing; if (playing && sim.finished) { reset(); } u.toast(playing ? 'Playing: one cycle every 0.75 s.' : 'Paused.'); }
      else if (id === 'hit' || id === 'miss') { missMode = id === 'miss'; reset(); playing = false; u.caption(0); u.toast(missMode ? 'The second load will miss the cache. Press Step or Play.' : 'All loads will hit the L1 cache. Press Step or Play.'); }
      else if (id === 'restart') { reset(); playing = false; u.caption(0); u.toast('Restarted. Press Step or Play.'); }
    },
    stop() { playing = false; },
    _sim: () => sim, _step: step, // for testing
  };
}
