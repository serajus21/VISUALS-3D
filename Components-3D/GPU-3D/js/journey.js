// Step 5: the Kernel journey and the guided tour, in one card docked left of the view.
// Latencies are orders of magnitude (Typical) unless marked; see SOURCES.md.
import { GPU, PCIE } from './data/gp108.js';
import { SAXPY } from './data/levels2.js';

const RAM_URL = `${location.protocol}//${location.hostname}:8000/`, CPU_URL = `${location.protocol}//${location.hostname}:8001/`;  // same computer as this page (also from a phone)

export function initJourney(app) {
  const { viewer, goTo, state, $, levelUI } = app;
  const card = $('card');
  let steps = [], idx = 0, title = '';

  function open(t, s) {
    title = t; steps = s; idx = 0;
    $('cardPrev').classList.remove('hidden');
    $('cardPrev').onclick = () => { if (idx > 0) { idx--; show(); } };
    $('cardNext').onclick = () => { if (idx < steps.length - 1) { idx++; show(); } else close(); };
    $('cardClose').onclick = close;
    card.classList.remove('hidden');
    show();
  }
  function close() { card.classList.add('hidden'); steps = []; levelUI.caption(0); }
  function show() {
    const s = steps[idx];
    $('cardTitle').textContent = title;
    $('cardStep').textContent = `${idx + 1} / ${steps.length}`;
    $('cardPrev').disabled = idx === 0;
    $('cardNext').textContent = idx === steps.length - 1 ? 'Finish' : 'Next ›';
    $('cardBody').innerHTML = `<h4>${s.heading}</h4>${s.html}`;
    $('cardBody').scrollTop = 0;
    levelUI.caption(0);
    s.enter?.();
  }
  const part = (id) => viewer.level.parts.find((p) => p.userData.part.id === id);
  const at = (level, sel, explode = 0, before) => {
    before?.();
    goTo(level);
    viewer.setExplode(explode, true);
    viewer.select(sel ? part(sel) || null : null);
  };
  const badge = (b) => `<span class="badge ${b}">${b}</span>`;
  const v = () => state.variant;

  // ---------- Kernel journey: one SAXPY launch, y[i] = a·x[i] + y[i] ----------
  function journey() {
    const nsPerCycle = (1000 / v().boostMHz);
    open('KERNEL JOURNEY', [
      { heading: '1 · The CPU asks', enter: () => at('board', 'cpuGhost', 0.8),
        html: `<p>A program on your i5 calls <code>saxpy&lt;&lt;&lt;${SAXPY.blocks}, ${SAXPY.block}&gt;&gt;&gt;(n, a, x, y)</code>: run a small function on ${SAXPY.n.toLocaleString('en-GB')} numbers, in ${SAXPY.blocks} blocks of ${SAXPY.block} threads.</p><p>The NVIDIA driver writes a launch command into memory and writes to one of the GPU's registers across PCIe, its "doorbell". ${badge('Standard')}</p><p class="note">Before this, x and y must already be in the GPU's GDDR5: 8 MB copied across PCIe at ≈ ${PCIE.gbsPerDir} GB/s takes ≈ 2 ms, longer than the computation itself.</p>` },
      { heading: '2 · Across PCIe', enter: () => { at('board', 'pcie', 0.8); if (!state.board?.busy) levelUI.act('link'); },
        html: `<p>The link wakes from 2.5 to 8 GT/s, as your <code>lspci</code> showed it can. A write takes on the order of a microsecond to arrive and be acted upon. ${badge('Typical')}</p>` },
      { heading: '3 · The work is dealt out', enter: () => at('die', 'host', 0),
        html: `<p>The host interface fetches the launch command. The GigaThread engine deals blocks to the 3 SMs: up to 8 blocks of 256 threads each (2048 threads) at once, 24 blocks on the chip, the next one dealt as each finishes. ${badge('Standard')}</p>` },
      { heading: '4 · Inside an SM', enter: () => { state.regs = 32; at('sm', 'sched0', 0); },
        html: `<p>The block's 256 threads become 8 warps of 32, shared among the four partitions. SAXPY needs few registers, so all 64 warp slots can be full. Each scheduler picks one ready warp per cycle. ${badge('Standard')}</p>` },
      { heading: '5 · One warp loads x and y', enter: () => { state.warpView = 'coalesce'; state.coPattern = 'seq'; at('warp', null, 0); },
        html: `<p>Thread <code>i</code> reads <code>x[i]</code>. Neighbouring threads read neighbouring floats, so the warp's 32 loads become one 128-byte request: perfectly coalesced. ${badge('Typical')}</p>` },
      { heading: '6 · L2, then the memory controller', enter: () => at('die', 'l2a', 0.4),
        html: `<p>The request crosses the crossbar to the L2 slice owning that address. It is not there (this data is used once), so the memory controller sends ACTIVATE and READ to its GDDR5 chip. ${badge('Typical')}</p>` },
      { heading: '7 · The GDDR5 chip answers', enter: () => at('gddr5', 'bank5', 0.6),
        html: `<p>A row opens in one bank; 256 bits leave it at once and cross 32 pins in 8 beats, about 1.14 ns, followed by a CRC check. ${badge('Standard')}</p><p>From the SM's request to the data's return is roughly 400 to 500 GPU cycles, about ${Math.round(450 * nsPerCycle)} ns at ${v().boostMHz} MHz. ${badge('Typical')}</p>` },
      { heading: '8 · Meanwhile: latency hiding', enter: () => { state.warpView = 'hide'; state.hideWarps = 8; at('warp', null, 0); },
        html: '<p>While this warp waits hundreds of cycles, the scheduler issues instructions from the others. With enough warps, the lanes never idle. This, not a big cache, is the GPU\'s answer to slow memory.</p>' },
      { heading: '9 · One lane computes a·x + y', enter: () => { state.fmaPreset = 'saxpy'; at('cuda', null, 0); setTimeout(() => levelUI.act('run'), 200); },
        html: `<p>When the data is back, each of the 32 lanes performs one fused multiply-add on its own x and y, rounding once. ${badge('Standard')}</p>` },
      { heading: '10 · Down to the switches', enter: () => { state.node = 'samsung'; at('transistor', null, 0); },
        html: '<p>The FMA is a few thousand transistors switching, each a gate over silicon fins 48 nm apart. In one cycle every lane of the GPU switches tens of millions of them, which is where the 10 to 25 W goes.</p>' },
      { heading: '11 · Results go home', enter: () => at('board', 'pcie', 0.8),
        html: `<p>y is written back to GDDR5. When the program needs it, it is copied across PCIe into system RAM, the DDR4 of RAM-3D. ${badge('Standard')}</p><p><b>The lesson:</b> SAXPY moves 12 bytes for 2 operations. Its speed is set by memory (56 GB/s ÷ 12 B ≈ 4.7 billion elements/s), and for a single small job, by the PCIe copies. The 384 lanes are mostly waiting.</p><p><a class="btnlink" href="${RAM_URL}" target="_blank">Open RAM-3D ↗</a> <a class="btnlink" href="${CPU_URL}" target="_blank">Open CPU-3D ↗</a></p><p class="note">Run <code>./run.sh --with-ram</code> to serve RAM-3D on port 8000; CPU-3D runs from its own folder on port 8001.</p>` },
    ]);
  }

  // ---------- Guided tour: one stop per level ----------
  function tour() {
    open('TOUR', [
      { heading: 'The board', enter: () => at('board', 'gpuPkg', 0.8), html: `<p>Your MX330 is a chip soldered on the motherboard, with 2 GB of GDDR5 beside it and a PCIe x4 link to the i5. It does not drive the screen: Iris Xe does (Optimus). Try "Follow one frame" in the side panel.</p>` },
      { heading: 'Two GPUs', enter: () => at('board', 'cpuGhost', 0.8), html: '<p>Only the MX330 has memory of its own; Iris Xe borrows system RAM. Press "Two GPUs" at the top for the side-by-side table.</p>' },
      { heading: 'The package', enter: () => at('package', 'die', 1), html: `<p>One die, face down on its bumps, on a substrate with ${GPU.balls} solder balls. Press F to turn it over.</p>` },
      { heading: 'The die', enter: () => at('die', 'sm1', 0.3), html: '<p>Three SMs do the arithmetic; a crossbar joins them to two L2 slices, each beside a memory controller. Try "Launch a kernel".</p>' },
      { heading: 'A GDDR5 chip', enter: () => at('gddr5', null, 0.6), html: '<p>16 banks in 4 groups, 32 data pins, two clocks. Try "Read 32 bytes" and look at the timing panel.</p>' },
      { heading: 'Inside an SM', enter: () => at('sm', 'rf0', 0), html: '<p>Four partitions, each with a scheduler, a 64 KB register file and 32 lanes. Try the registers-per-thread buttons.</p>' },
      { heading: 'Warps', enter: () => { state.warpView = 'diverge'; at('warp', null, 0); }, html: '<p>Three demonstrations: latency hiding, branch divergence and memory coalescing. Choose them in the side panel.</p>' },
      { heading: 'One CUDA core', enter: () => { state.fmaPreset = 'fused'; at('cuda', null, 0); setTimeout(() => levelUI.act('run'), 200); }, html: '<p>One lane computing a × b + c with a single rounding. This example shows why "fused" matters: separate rounding would give 0.</p>' },
      { heading: 'The transistor', enter: () => { state.node = 'samsung'; at('transistor', 'fins', 0); }, html: '<p>Samsung 14 nm FinFETs, to scale. Switch to Intel 10 nm to compare with your i5 at the same scale.</p>' },
    ]);
  }

  return { journey, tour };
}
