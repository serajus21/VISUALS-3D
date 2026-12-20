// Step 5: the Instruction journey and the guided tour.
// Both use one card (left of the view) that walks through the levels, step by step.
// Latency figures: AnandTech, Tiger Lake i7-1185G7 review (2020), Typical.
import { CPU, LAT } from './data/tgl.js';

const GHZ = CPU.turboGHz;                    // 4.2 GHz, the i5's highest turbo clock
const ns = (cycles) => (cycles / GHZ).toFixed(cycles < 20 ? 1 : 0);
const hex = (n) => '0x' + n.toString(16).toUpperCase();
const RAM_URL = `${location.protocol}//${location.hostname}:8000/`;    // RAM-3D runs on port 8000 (see run.sh)

// An example operand address: rbx holds a virtual address; the page tables map its 4 KB page
// to some physical page (Illustrative). The low 12 bits (offset inside the page) never change.
function makeAddress(rnd = false) {
  const r = (n) => BigInt(Math.floor(Math.random() * n));
  const off = rnd ? r(4096) & ~7n : 0xF48n;                      // 8-byte aligned, as for a 64-bit load
  const vpage = rnd ? (0x7FF000000n + r(0xFFFFFF)) : 0x7FFDA3C21n;  // user stack region, top of 48-bit space
  const ppage = rnd ? (0x10000n + r(0x1F0000 - 0x10000)) : 0x13A6C1n; // below 8 GB, your RAM size
  const virt = (vpage << 12n) | off, phys = (ppage << 12n) | off;
  const line = phys & ~63n, byte = Number(phys & 63n);
  // L3 slice: real hardware hashes many address bits (undisclosed); here an XOR fold (Illustrative).
  let h = phys >> 6n, s = 0n; while (h) { s ^= h & 3n; h >>= 2n; }
  return { virt, phys, line, byte, off, slice: Number(s) };
}

export function initJourney(app) {
  const { viewer, goTo, state, $, levelUI } = app;
  const card = $('card');
  let steps = [], idx = 0, title = '';

  function open(newTitle, newSteps, start = 0) {
    title = newTitle; steps = newSteps; idx = start;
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
    if (s.enter) s.enter();
    if (s.bind) s.bind();
  }
  $('cardPrev').onclick = () => { if (idx > 0) { idx--; show(); } };
  $('cardNext').onclick = () => { if (idx < steps.length - 1) { idx++; show(); } else close(); };
  $('cardClose').onclick = close;

  const part = (id) => viewer.level.parts.find((p) => p.userData.part.id === id);
  const at = (level, sel, explode = 0) => {
    if (state.level !== level) goTo(level);
    viewer.setExplode(explode, true);
    const p = sel && part(sel);
    viewer.select(p || null);
  };
  const badge = (b) => `<span class="badge ${b}">${b}</span>`;

  // ---------- Instruction journey ----------
  const choice = { ins: 'mem', where: 'ram', addr: makeAddress() };
  const WHERE = [['l1', 'L1 data cache'], ['l2', 'L2 cache'], ['l3', 'L3 cache'], ['ram', 'RAM (DDR4)']];
  const depth = (w) => WHERE.findIndex(([k]) => k === w);

  function journeySteps() {
    const { ins, where } = choice, a = choice.addr;
    const mem = ins === 'mem', d = depth(where);
    const text = mem ? 'add rax, [rbx]' : 'add rax, rcx';
    const bytes = mem
      ? `<table><tr><td><code>48</code> REX.W prefix</td><td>use 64-bit operands</td></tr>
         <tr><td><code>03</code> opcode</td><td>ADD register ← register + r/m</td></tr>
         <tr><td><code>03</code> ModRM = 00 000 011</td><td>mod 00: memory; reg 000: rax; r/m 011: [rbx]</td></tr></table>`
      : `<table><tr><td><code>48</code> REX.W prefix</td><td>use 64-bit operands</td></tr>
         <tr><td><code>01</code> opcode</td><td>ADD r/m ← r/m + register</td></tr>
         <tr><td><code>C8</code> ModRM = 11 001 000</td><td>mod 11: register; reg 001: rcx; r/m 000: rax</td></tr></table>`;
    const radios = (name, list, cur) => list.map(([k, l]) =>
      `<label class="opt"><input type="radio" name="${name}" value="${k}" ${k === cur ? 'checked' : ''}> ${l}</label>`).join('');

    const lat = [LAT.l1, LAT.l2, LAT.l3, Math.round(LAT.ramNs * GHZ)];
    const total = mem ? lat[d] + 1 : 1;
    const S = [];

    S.push({
      heading: `<code>${text}</code>`,
      html: `<p>One instruction: ${mem ? 'fetch the 8-byte number stored at the address held in <b>rbx</b>, and add it to <b>rax</b>' : 'add the number in <b>rcx</b> to the number in <b>rax</b>'}. In memory it is three bytes, which is all the core ever sees:</p>
        ${bytes}
        <div class="pick"><b>Instruction</b>${radios('jIns', [['mem', '<code>add rax, [rbx]</code> (needs memory)'], ['reg', '<code>add rax, rcx</code> (registers only)']], ins)}</div>
        ${mem ? `<div class="pick"><b>Where the number is found</b>${radios('jWhere', WHERE, where)}</div>` : ''}
        <p class="note">Press Next to follow it. Every step moves the model to the right level and highlights the part involved.</p>`,
      enter: () => at('package', null, 0),
      bind: () => {
        document.querySelectorAll('input[name=jIns],input[name=jWhere]').forEach((r) => r.onchange = () => {
          if (r.name === 'jIns') choice.ins = r.value; else choice.where = r.value;
          open('Instruction journey', journeySteps());
        });
      },
    });
    S.push({
      heading: 'Inside the package, on the CPU die',
      html: `<p>The three bytes were copied from RAM into the caches long before, when the program started. Everything that follows happens on the CPU die, inside a space of 13.6 × 10.7 mm.</p>`,
      enter: () => at('package', 'cpuDie', 0.35),
    });
    S.push({
      heading: 'The die: core 0',
      html: `<p>The operating system scheduled this program on core 0. The other three cores, the L3 slices and the graphics carry on with their own work.</p>`,
      enter: () => at('die', 'core0', 0),
    });
    S.push({
      heading: 'Fetch from the L1 instruction cache',
      html: `<p>The branch predictor has already guessed where the program goes next; the fetch unit reads 16 bytes at a time from the <b>32 KB L1 instruction cache</b> ${badge('Standard')}. If this instruction ran recently, its decoded form comes straight from the <b>micro-op cache</b> instead, and the decoders rest.</p>`,
      enter: () => at('core', 'l1i'),
    });
    S.push({
      heading: 'Decode into micro-operations',
      html: mem
        ? `<p>x86 instructions are too varied to execute directly. The decoders translate this one into <b>one fused micro-op</b> that carries two jobs: a <i>load</i> (read memory at rbx) and an <i>add</i>. Keeping them fused saves space in the queues; they separate only in the scheduler ${badge('Standard')}.</p>`
        : `<p>x86 instructions are too varied to execute directly. The decoders translate this one into a single simple micro-op: <i>add two registers</i> ${badge('Standard')}.</p>`,
      enter: () => at('core', 'decode'),
    });
    S.push({
      heading: 'Rename and reserve a place in the ROB',
      html: `<p>The program says "rax", but the core has some 280 physical integer registers ${badge('Typical')}. The renamer gives the <b>result</b> a fresh physical register, so that older instructions still reading the old rax are not disturbed. The instruction also takes a slot in the <b>reorder buffer</b> (352 entries), which remembers program order.</p>`,
      enter: () => at('core', 'rename'),
    });
    S.push({
      heading: 'Wait in the scheduler',
      html: mem
        ? `<p>The two jobs now separate. The <b>load</b> can start at once, because rbx is ready. The <b>add</b> must wait until the loaded number arrives. The scheduler watches for that moment and will wake the add up.</p>`
        : `<p>Both inputs, rax and rcx, are ready, so the scheduler sends the add to the first free ALU port in the very next cycle.</p>`,
      enter: () => at('core', 'sched'),
    });
    if (mem) {
      S.push({
        heading: 'Load port: from virtual to physical address',
        html: `<p>Port 2 computes the address: rbx = <code>${hex(a.virt)}</code>. That is a <b>virtual</b> address (48 bits). The <b>data TLB</b>, a small table of recent page translations, turns it into the <b>physical</b> address the hardware uses (39 bits on your i5, as lscpu reported):</p>
          <table><tr><td>Virtual (rbx)</td><td>${hex(a.virt)}</td></tr><tr><td>Physical</td><td>${hex(a.phys)}</td></tr><tr><td>Unchanged page offset (low 12 bits)</td><td>${hex(a.off)}</td></tr></table>
          <div class="tryrow"><button id="jRnd">Another address</button></div>
          <p class="note">Which physical page backs it is chosen by Fedora's page tables: the page numbers here are Illustrative. Only the page offset is certain to stay the same.</p>`,
        enter: () => at('core', 'dtlb'),
        bind: () => { $('jRnd').onclick = () => { choice.addr = makeAddress(true); open('Instruction journey', journeySteps(), idx); }; },
      });
      S.push({
        heading: `L1 data cache: ${d === 0 ? 'hit' : 'miss'}`,
        html: `<p>The 48 KB L1D is searched: the address picks one of 64 sets, and the 12 ways of that set compare their tags. ${d === 0
          ? `<b>Hit.</b> The number is here, after <b>${LAT.l1} cycles</b> (${ns(LAT.l1)} ns at ${GHZ} GHz) ${badge('Typical')}.`
          : `<b>Miss.</b> The line is not here. A <i>fill buffer</i> records the request and asks the next level, while the core carries on with other instructions.`}</p>`,
        enter: () => at('core', 'l1d'),
      });
      if (d >= 1) S.push({
        heading: `L2 cache: ${d === 1 ? 'hit' : 'miss'}`,
        html: `<p>The private 1.25 MB L2 of core 0 is searched (20 ways). ${d === 1
          ? `<b>Hit</b>, after about <b>${LAT.l2} cycles</b> (${ns(LAT.l2)} ns) in all ${badge('Typical')}. The 64-byte line is copied into L1D.`
          : '<b>Miss.</b> The request leaves the core and goes out onto the ring.'}</p>`,
        enter: () => at('core', 'l2'),
      });
      if (d >= 2) S.push({
        heading: `The ring and L3 slice ${a.slice}: ${d === 2 ? 'hit' : 'miss'}`,
        html: `<p>The L3 is shared by all cores and split into slices. A hash of the physical address chooses <b>slice ${a.slice}</b> (the real hash is not published; this choice is Illustrative), and the request travels there on the ring at 32 bytes per cycle. ${d === 2
          ? `<b>Hit</b>, after about <b>${LAT.l3} cycles</b> (${ns(LAT.l3)} ns) in all ${badge('Typical')}.`
          : `<b>Miss.</b> No core holds the line either, so the request goes on to the memory controller.`}</p>
          <div class="tryrow"><button id="jRoute">▶ Watch the route on the ring</button></div>`,
        enter: () => at('die', `l3_${a.slice}`),
        bind: () => { $('jRoute').onclick = () => { viewer.select(null); viewer.level.act?.('demo', levelUI); }; },
      });
      if (d >= 3) {
        S.push({
          heading: 'Memory controller → RAM',
          html: `<p>The memory controller turns the physical line address <code>${hex(a.line)}</code> into DDR4 commands: ACTIVATE a row, then READ a column. It sends them through the DDR PHY on the left edge of the die, out through the package balls, across the motherboard, to your memory.</p>
            <p>The whole round trip takes about <b>${LAT.ramNs} ns</b>, which is some <b>${lat[3]} cycles</b> at ${GHZ} GHz ${badge('Typical')}. That is why caches exist.</p>
            <p class="note">With two memory channels, the controller also picks a channel from address bits; RAM-3D shows one 8 GB module, so this mapping is simplified.</p>`,
          enter: () => at('die', 'imc'),
        });
        S.push({
          heading: 'Continue in RAM-3D',
          html: `<p>Here the journey crosses into your RAM. Open RAM-3D, press <b>➜ Address journey</b>, and paste this address to watch the same request open a row and read the cells:</p>
            <div class="tryrow"><input id="jPhys" value="${hex(a.phys)}" readonly><button id="jCopy">Copy</button><a class="btnlink" href="${RAM_URL}" target="_blank" rel="noopener">Open RAM-3D ↗</a></div>
            <p>RAM returns not 8 bytes but the whole <b>64-byte line</b> <code>${hex(a.line)}</code> to <code>${hex(a.line + 63n)}</code>, in one burst; our number is bytes ${a.byte} to ${a.byte + 7}.</p>
            <p class="note">RAM-3D must be running: start it with its own <code>./run.sh</code>, or start both at once with <code>./run.sh --with-ram</code> here.</p>`,
          enter: () => at('die', 'phy'),
          bind: () => { $('jCopy').onclick = () => { navigator.clipboard?.writeText(hex(a.phys)).then(() => levelUI.toast('Address copied.'), () => $('jPhys').select()); }; },
        });
      }
      if (d >= 1) S.push({
        heading: 'While it waits: out-of-order execution',
        html: `<p>The core does not stop for the ${d >= 3 ? `${lat[3]}-cycle` : 'missing'} load. Instructions that do not depend on it keep executing and wait to retire, until the reorder buffer fills.</p><p>The pipeline is now playing its own small example: a load that misses and takes about 40 cycles (an L3 hit), so that you can watch it in a few seconds. Watch the add that needs the load wait in grey, while the instructions around it run ahead. ${d >= 3 ? 'A RAM miss looks the same, only ten times longer, and the reorder buffer (352 entries) fills before the data comes back.' : ''}</p>`,
        enter: () => { at('pipeline', null); const L = viewer.level; L.act?.('miss', levelUI); L.act?.('play', levelUI); },
      });
      S.push({
        heading: 'The number arrives',
        html: `<p>The line is written into L1D (and ${d >= 2 ? 'L2' : 'kept in L2'}${d >= 3 ? ' and L3' : ''}), so the next access to it will be fast. The loaded number is forwarded straight to the waiting add, and the scheduler wakes it up.</p>`,
        enter: () => at('core', 'l1d'),
      });
    }
    S.push({
      heading: 'Execute on an ALU port',
      html: `<p>The add goes to port 0, 1, 5 or 6, each of which has an integer ALU. It takes <b>1 cycle</b> (${ns(1)} ns) ${badge('Standard')}. The result goes to rax's new physical register, and the flags (carry, zero, sign, overflow) are set.</p>`,
      enter: () => at('core', 'port0'),
    });
    S.push({
      heading: 'Inside the ALU: adder circuits',
      html: `<p>A 64-bit add is 64 bit positions, each a full adder like this one, with the carry passing from bit to bit. Try the inputs. A simple chain like this would be too slow for 64 bits in one cycle, so real ALUs compute the carries in parallel (carry-lookahead); Intel's exact circuit is not published ${badge('Illustrative')}.</p>`,
      enter: () => { state.logicView = 'adder'; goTo('logic'); viewer.setExplode(0, true); },
    });
    S.push({
      heading: 'Inside a gate: transistors',
      html: `<p>Each gate is a handful of FinFETs like these. Two in series, as here, conduct only when both gates are on: the heart of a NAND gate. The 64-bit adder alone uses thousands of them, switching within a fraction of the 0.24 ns cycle.</p>`,
      enter: () => at('transistor', null, 0),
    });
    S.push({
      heading: 'Retire',
      html: `<p>When every older instruction has finished, this one reaches the head of the reorder buffer and <b>retires</b>: its result becomes the official rax, and its ROB slot is freed. Several instructions can retire each cycle, always in program order, so the program sees a tidy, one-at-a-time machine.</p>`,
      enter: () => at('core', 'rob'),
    });
    const rows = mem ? WHERE.slice(0, d + 1).map(([, l], i) => `<tr><td>${l}${i === d ? ' (found)' : ''}</td><td>${i === 3 ? `~${lat[3]} cycles · ${LAT.ramNs} ns` : `${lat[i]} cycles · ${ns(lat[i])} ns`}</td></tr>`).join('') : '';
    S.push({
      heading: 'The cost of this instruction',
      html: `<p>From the moment the add was ready to issue, its answer was ready after about <b>${total} cycle${total > 1 ? 's' : ''}</b> (${mem && d === 3 ? `about ${LAT.ramNs} ns` : `${ns(total)} ns`}).</p>
        ${mem ? `<table><tr><td colspan="2"><b>Time to get the number, if found in:</b></td></tr>${rows}<tr><td><b>then</b> the add on the ALU</td><td>1 cycle · ${ns(1)} ns</td></tr></table>` : ''}
        <p>${mem ? (d === 3 ? 'In the time one RAM access takes, an ALU port could have done about 400 additions. Programs that walk through memory in order are fast because each 64-byte line serves eight 8-byte numbers, and the core fetches the next lines before they are asked for.' : 'Choose a deeper level on the first card to compare.') : 'Registers are the fastest storage there is. Try <code>add rax, [rbx]</code> on the first card to see what memory costs.'}</p>
        ${mem ? `<p class="note">Cache latencies are measured on the i7-1185G7, the same Tiger Lake die (AnandTech, 2020); the RAM figure was measured with LPDDR4X-4266 and is similar for DDR4-3200 ${badge('Typical')}. At lower clock speeds the cycle counts for RAM fall, because RAM time is fixed in nanoseconds.</p>` : ''}`,
      enter: () => at('core', null),
    });
    return S;
  }

  // ---------- Guided tour ----------
  const tourSteps = () => [
    { heading: 'Welcome', html: '<p>This tour takes you from the package in your laptop down to a single transistor, in ten stops. Use Next and Back, or close the card at any time and explore freely.</p><p class="note">At every stop you can drag, turn and click; the panel on the right explains whatever you select.</p>', enter: () => at('package', null, 0) },
    { heading: 'Take the package apart', html: '<p>Two silicon dies sit on a three-layer substrate: the CPU die and the smaller chipset (PCH) die. Below them, 1,449 solder balls. Click any part to read about it, or press Flip to see the underside.</p>', enter: () => at('package', null, 1) },
    { heading: 'The CPU die', html: '<p>Four cores along the top and bottom, L3 slices in between, the ring that joins them, and the Xe graphics on the right. Switch between <b>Your i5</b> and <b>Full die</b> at the top right to see what is fused off in your chip.</p>', enter: () => at('die', null, 0) },
    { heading: 'Follow a cache miss', html: '<p>A request leaves core 0, misses in L3, and travels to the memory controller and back. Watch the white probe on the ring.</p>', enter: () => { at('die', null, 0); viewer.level.act?.('demo', levelUI); } },
    { heading: 'One core', html: '<p>The front end (fetch, decode, micro-op cache), the out-of-order engine (rename, reorder buffer, scheduler), and ten execution ports. The two coloured dots are the two threads sharing the core.</p>', enter: () => at('core', null, 0) },
    { heading: 'The pipeline', html: '<p>A loop runs three times. The predictor always guesses "taken", so the third pass is mispredicted and flushed. Instructions finish out of order but retire in order.</p>', enter: () => { at('pipeline', null); viewer.level.act?.('hit', levelUI); viewer.level.act?.('play', levelUI); } },
    { heading: 'An adder from gates', html: '<p>Click A, B and Carry-in. The XOR, AND and OR gates compute the sum and the carry. Double-click a gate to see its transistors.</p>', enter: () => { state.logicView = 'adder'; goTo('logic'); } },
    { heading: 'The clock and a flip-flop', html: '<p>Q copies D only at the rising edge of the clock. Rows of these between the pipeline stages are what make the core move in lock-step.</p>', enter: () => { state.logicView = 'ff'; goTo('logic'); } },
    { heading: 'SRAM against DRAM', html: '<p>The caches use six transistors per bit; your RAM uses one transistor and a capacitor that leaks. Try Read and Refresh in the panel.</p>', enter: () => { state.logicView = 'cell'; goTo('logic'); } },
    { heading: 'A FinFET', html: '<p>Intel 10 nm, to scale: fins 7 nm wide, 34 nm apart. Switch Gate A and Gate B in the panel and watch when electrons can flow.</p>', enter: () => at('transistor', null, 0) },
    { heading: 'Where next?', html: '<p>Try the <b>Instruction journey</b> to follow <code>add rax, [rbx]</code> through every level, into RAM-3D and back. Turn on <b>Space notes</b> to read how each part behaves in orbit.</p>', enter: () => at('package', null, 0) },
  ];

  return {
    journey: () => open('Instruction journey', journeySteps()),
    tour: () => open('Guided tour', tourSteps()),
    close,
  };
}
