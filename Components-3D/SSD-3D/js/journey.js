// Step 5: the "Read a file" journey and the guided tour, in one card docked left of the view.
// Times are orders of magnitude (Typical or Illustrative, as marked); see SOURCES.md.
import { READ_STEPS_US as T, PCIE } from './data/ssd.js';

const RAM_URL = `${location.protocol}//${location.hostname}:8000/`, CPU_URL = `${location.protocol}//${location.hostname}:8001/`;  // same computer as this page

export function initJourney(app) {
  const { viewer, goTo, state, $, levelUI } = app;
  const quietExplode = app.setExplodeQuiet || ((v) => viewer.setExplode(v, true)); // moving between stops is silent
  const card = $('card');
  let steps = [], idx = 0, title = '';

  function open(t, s) {
    title = t; steps = s; idx = 0;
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
    $('cardBody').innerHTML = `<h4>${s.heading}</h4>${typeof s.html === 'function' ? s.html() : s.html}`;
    $('cardBody').scrollTop = 0;
    levelUI.caption(0);
    s.enter?.();
  }
  const part = (id) => viewer.level.parts.find((p) => p.userData.part.id === id);
  const at = (level, sel, explode = 0) => {
    goTo(level);
    quietExplode(explode);
    viewer.select(sel ? part(sel) || null : null);
  };
  const later = (id, ms = 250) => setTimeout(() => levelUI.act(id), ms);
  const badge = (b) => `<span class="badge ${b}">${b}</span>`;
  const v = () => state.variant;
  const ctrlDemo = (d) => { state.ctrl = state.ctrl || {}; state.ctrl.demo = d; };

  // ---------- "Read a file": one 4 KiB read, from your program to a cell and back ----------
  function journey() {
    const mine = v().dram;
    const SW = 2; // Linux system call and driver, each way (Typical order)
    const rows = [
      ['Linux: system call, NVMe driver', SW, 'Typical'],
      ['Doorbell write across PCIe', T.doorbell, 'Typical'],
      ['Controller fetches the command', T.fetch, 'Typical'],
      [mine ? 'Map look-up in the drive\'s DRAM' : 'Map look-up in your RAM (HMB)', mine ? T.mapDram : T.mapHmb, 'Illustrative'],
      ['The die senses the page', T.sense, 'Illustrative'],
      ['Page out over the channel', T.channel, 'Illustrative'],
      ['Error correction', T.ecc, 'Illustrative'],
      ['DMA into your RAM', T.dma, 'Typical'],
      ['Completion entry and interrupt', T.complete, 'Typical'],
      ['Linux wakes your program', SW, 'Typical'],
    ];
    let run = 0;
    const cum = rows.map((r) => (run += r[1]));
    const tally = (upto) => `<table>${rows.slice(0, upto + 1).map((r, i) => `<tr><td>${r[0]}</td><td>${r[1] < 1 ? r[1].toFixed(1) : r[1]} µs</td></tr>`).join('')}<tr><td><b>So far</b></td><td><b>${cum[upto].toFixed(1)} µs</b></td></tr></table>`;
    const total = cum[cum.length - 1];
    open('READ A FILE', [
      { heading: '1 · Your program asks', enter: () => at('drive', 'cpuGhost', 0.7),
        html: () => `<p>A program on your i5 calls <code>read(fd, buf, 4096)</code> for 4 KiB of a file that is not in Linux\'s page cache. The file system turns "byte 1,000,000 of this file" into a logical block address on the drive. ${badge('Standard')}</p><p>The NVMe driver writes a <b>64-byte command</b> ("read 8 sectors from LBA n into this address of RAM") into a <b>submission queue</b>, a ring of slots in your RAM. ${badge('Standard')}</p>${tally(0)}` },
      { heading: '2 · The queue lives in RAM', enter: () => at('drive', 'ramGhost', 0.7),
        html: () => `<p>The command is just 64 bytes written to DDR4: a row is opened in a bank and the bytes are stored in its capacitor cells, as RAM-3D shows. Nothing has reached the SSD yet.</p><p><a class="btnlink" href="${RAM_URL}" target="_blank">Open RAM-3D ↗</a></p><p class="note">Run <code>./run.sh --with-ram</code> to serve RAM-3D on port 8000 as well.</p>` },
      { heading: '3 · Ringing the doorbell', enter: () => { at('drive', 'lanes', 0.7); },
        html: () => `<p>The driver writes the queue\'s new tail position into a <b>doorbell register</b> in the drive\'s memory-mapped space (from offset 0x1000 of BAR0). That small write travels across your <b>PCIe 3.0 x${v().lanes}</b> link. ${badge('Standard')}</p><p>Your CPU core is now free; it does not wait for the drive.</p>${tally(1)}` },
      { heading: '4 · The controller fetches the command', enter: () => { ctrlDemo('ftl'); at('controller', 'nvme', 0); },
        html: () => `<p>The NVMe front end reads the 64-byte command out of your RAM by DMA, across PCIe. ${badge('Standard')}</p>${tally(2)}` },
      { heading: '5 · Looking up the map', enter: () => { ctrlDemo('ftl'); at('controller', mine ? 'dramc' : 'dramc', 0); },
        html: () => `<p>The firmware turns the logical address into a physical one: channel, die, plane, block, page. ${mine ? 'Your 660p keeps the map in its own 256 MB DRAM: a look-up takes about 0.1 µs.' : 'This DRAM-less drive keeps it in your RAM (HMB): a miss in its SRAM costs a round trip across PCIe, about 2 µs.'} ${badge('Illustrative')}</p><p class="note">Try demonstration ① in the side panel to watch the map change as files are written.</p>${tally(3)}` },
      { heading: '6 · Down a channel to one die', enter: () => at('package', 'die1', 0.8),
        html: () => `<p>The controller sends a READ command and the address over one of its four 8-bit channels, and pulls that die\'s chip-enable line low; the other dies on the channel ignore it. ${badge('Standard')}</p>` },
      { heading: '7 · Inside the die', enter: () => at('die', 'plane1', 0),
        html: () => `<p>The die\'s own logic decodes the address: plane, block, word line. The charge pumps prepare the read voltages. ${badge('Typical')}</p>` },
      { heading: '8 · Sensing a page', enter: () => { at('block', null, 0); later('read'); },
        html: () => `<p>One word line is set to a reference voltage, the others to a "pass" voltage that turns their cells fully on. Each string conducts or not, depending on its one selected cell, and every bit line is sensed at once. ${badge('Typical')}</p><p>${v().cell} needs ${v().cell === 'QLC' ? '15' : '7'} reference voltages in all, applied in turn, which is why ${v().cell === 'QLC' ? 'QLC is the slowest' : 'TLC is slower than SLC'} to read. About ${T.sense} µs here; the reference TLC die takes 51 to 88 µs, and data still in the SLC cache reads faster. ${badge('Illustrative')}</p>${tally(4)}` },
      { heading: '9 · One cell answers', enter: () => { at('cell', null, 0); later('read'); },
        html: () => `<p>Whether a cell conducts at a reference voltage depends on how many electrons sit in its ${v().key === 'p660' ? 'floating gate' : 'charge-trap film'}. Comparing against several references finds its window, and the Gray code gives its bits.</p>` },
      { heading: '10 · Out of the page buffer', enter: () => at('die', 'pageBuf', 0.3),
        html: () => `<p>The sensed page sits in the plane\'s page buffer, then streams out over the 8-bit channel to the controller. ${badge('Illustrative')}</p>${tally(5)}` },
      { heading: '11 · Error correction', enter: () => { ctrlDemo('ecc'); at('controller', 'ecc', 0); later('readp', 300); },
        html: () => `<p>The LDPC decoder checks each 2 KiB codeword against its parity and flips back the wrong bits. Usually this takes a couple of microseconds; an old, worn page may need a read retry or soft decoding, each costing another full page read. ${badge('Typical')}</p>${tally(6)}` },
      { heading: '12 · Into your RAM, and done', enter: () => at('drive', 'lanes', 0.7),
        html: () => `<p>The DMA engine writes the 4 KiB straight into your program\'s buffer in RAM across PCIe (about ${(4096 / (PCIE.x2 * 1000)).toFixed(1)} µs at ${PCIE.x2} GB/s). Then it writes a <b>16-byte completion entry</b> into the completion queue and raises an interrupt (MSI-X). ${badge('Standard')}</p>${tally(8)}` },
      { heading: '13 · Your program continues', enter: () => at('drive', 'cpuGhost', 0.7),
        html: () => `<p>The interrupt wakes a core of your i5; Linux finds the completion, marks the request done and returns from <code>read()</code>. ${badge('Typical')}</p>${tally(9)}<p><b>About ${Math.round(total)} µs in all, and the flash itself took ${Math.round((T.sense + T.channel) / total * 100)} % of it.</b> Compare a DRAM read, about 0.1 µs (RAM-3D), and a hard disc\'s seek, about 10,000 µs. Measured random 4 KiB reads on drives of this class take about 80 to 120 µs (Typical).</p><p><a class="btnlink" href="${CPU_URL}" target="_blank">Open CPU-3D ↗</a> <a class="btnlink" href="${RAM_URL}" target="_blank">Open RAM-3D ↗</a></p><p class="note">The four channels and four planes let the drive serve many such reads at once: that, not a single read\'s speed, is how ${v().readMBs ? `it reaches ${v().readMBs.toLocaleString('en-GB')} MB/s` : 'such drives reach well over 1,000 MB/s'}.</p>` },
    ]);
  }

  // ---------- Guided tour: one stop per level ----------
  function tour() {
    open('TOUR', [
      { heading: 'The drive', enter: () => at('drive', 'controller', 0.7), html: `<p>Your Intel 660p: a controller, a DRAM chip for its map and one package of flash, on a board 22 × 80 mm. Your laptop gives it two of its four PCIe lanes. Try "Read 4 KiB" in the side panel.</p>` },
      { heading: 'The flash package', enter: () => at('package', 'die0', 1), html: '<p>Four dies of 1 Tbit each, stacked as a staircase and wired to the substrate. Try "Choose a die" to see chip enable at work.</p>' },
      { heading: 'The die', enter: () => at('die', 'plane0', 0.4), html: '<p>Four planes of memory, each with its page buffer; circuits built underneath. Try the four-planes button.</p>' },
      { heading: 'A block', enter: () => at('block', null, 0), html: '<p>64 layers of word lines pierced by vertical strings. The buttons show what a cell, a page and a block are, and how reading, programming and erasing work.</p>' },
      { heading: 'A string', enter: () => at('string', null, 0), html: '<p>Cells in series, one per layer. Compare the floating gate (yours) with the charge trap used by most other makers.</p>' },
      { heading: 'A cell', enter: () => at('cell', null, 0), html: '<p>The electrons themselves. Store values pulse by pulse, switch between SLC and QLC, and age or wear the cell to watch its windows blur.</p>' },
      { heading: 'The controller', enter: () => { ctrlDemo('ftl'); at('controller', null, 0); }, html: '<p>The small computer that hides flash\'s nature: the address map, garbage collection, wear levelling and error correction, one demonstration each.</p>' },
      { heading: 'Read a file', enter: () => at('drive', null, 0.7), html: '<p>Press <b>➜ Read a file</b> at the top to follow one 4 KiB read through every level, with the time it takes at each step.</p><p>Press <b>✦ Space notes</b> (key P) to add, at the foot of the side panel, how radiation and orbit affect each part.</p>' },
    ]);
  }

  return { journey, tour };
}
